// ================= LOGIKA LIGI DWÓJEK (2v2) =================
function normalizePlayerName2v2(rawName) {
  if (!rawName) return '';
  const trimmed = rawName.trim();
  const lower = trimmed.toLowerCase();
  if (ALIAS_MAP_2V2[lower]) return ALIAS_MAP_2V2[lower];
  const existingKey = Object.keys(appState.league2v2.players).find(k => k.toLowerCase() === lower);
  if (existingKey) return existingKey;
  const byMemberAlias = appState.members.find(m => m.alias2v2 && m.alias2v2.toLowerCase() === lower);
  if (byMemberAlias) return byMemberAlias.alias2v2;
  return trimmed;
}

function updatePlayers2v2Datalist() {
  const dl = document.getElementById('players2v2Datalist');
  const names = new Set([
    ...Object.keys(appState.league2v2.players || {}),
    ...appState.members.map(m => m.alias2v2 || m.name)
  ]);
  dl.innerHTML = [...names].filter(Boolean).map(p => `<option value="${escapeHtml(p)}"></option>`).join('');
}

function checkNewPlayersNotice2v2() {
  const ids = ['w1_name', 'w2_name', 'l1_name', 'l2_name'];
  const newNames = [];
  ids.forEach(id => {
    const val = normalizePlayerName2v2(document.getElementById(id).value);
    if (val && !appState.league2v2.players[val]) newNames.push(val);
  });
  const notice = document.getElementById('newPlayerNotice2v2');
  if (newNames.length > 0) {
    notice.textContent = `Nowi gracze w tabeli 2v2: ${newNames.join(', ')} (Startują z 1000 ELO w Lidze 2v2)`;
    notice.classList.remove('hidden');
  } else {
    notice.classList.add('hidden');
  }
  update2v2LiveDeltaPreview();
}

function update2v2LiveDeltaPreview() {
  const pMap = appState.league2v2.players || {};
  const getElo = (id) => {
    const name = normalizePlayerName2v2(document.getElementById(id).value);
    return pMap[name]?.elo || 1000;
  };
  const winTeamElo = (getElo('w1_name') + getElo('w2_name')) / 2;
  const loseTeamElo = (getElo('l1_name') + getElo('l2_name')) / 2;
  const expectedWin = 1 / (1 + Math.pow(10, (loseTeamElo - winTeamElo) / 400));
  const k2v2 = Number(appState?.multipliers?.kFactor2v2 ?? 32);
  const delta = Math.round(k2v2 * (1 - expectedWin));

  document.getElementById('preview2v2WinDelta').textContent = `+${delta} Sezon ELO`;
  document.getElementById('preview2v2LoseDelta').textContent = `-${delta} Sezon ELO`;
}

function swapTeams2v2() {
  const fields = ['name', 'champ', 'dmg'];
  fields.forEach(f => {
    const t1 = document.getElementById(`w1_${f}`).value;
    const t2 = document.getElementById(`w2_${f}`).value;
    document.getElementById(`w1_${f}`).value = document.getElementById(`l1_${f}`).value;
    document.getElementById(`w2_${f}`).value = document.getElementById(`l2_${f}`).value;
    document.getElementById(`l1_${f}`).value = t1;
    document.getElementById(`l2_${f}`).value = t2;
  });
  checkNewPlayersNotice2v2();
}

function openManualMatch2v2() {
  document.getElementById('w1_name').value = 'Cancer';
  document.getElementById('w1_champ').value = 'Xerath';
  document.getElementById('w1_dmg').value = '64200';

  document.getElementById('w2_name').value = 'Jargolek';
  document.getElementById('w2_champ').value = 'Ivern';
  document.getElementById('w2_dmg').value = '28900';

  document.getElementById('l1_name').value = 'Firstu';
  document.getElementById('l1_champ').value = 'Samira';
  document.getElementById('l1_dmg').value = '51400';

  document.getElementById('l2_name').value = 'SPICYBob';
  document.getElementById('l2_champ').value = 'Shyvana';
  document.getElementById('l2_dmg').value = '58300';

  document.getElementById('match_duration').value = '19:45';
  document.getElementById('match_trivia').value = 'Dominacja zasięgowa Xeratha i tarcze Iverna przesądziły o końcówce.';
  document.getElementById('verifyPanel2v2').classList.remove('hidden');
  checkNewPlayersNotice2v2();
}

function closeVerifyPanel2v2() {
  document.getElementById('verifyPanel2v2').classList.add('hidden');
}

function ensurePlayer2v2Exists(name) {
  if (!appState.league2v2.players[name]) {
    appState.league2v2.players[name] = { name, elo: 1000, w: 0, l: 0, form: [], streak: 0 };
  }
  return appState.league2v2.players[name];
}

async function confirmMatch2v2() {
  const w1Name = normalizePlayerName2v2(document.getElementById('w1_name').value);
  const w2Name = normalizePlayerName2v2(document.getElementById('w2_name').value);
  const l1Name = normalizePlayerName2v2(document.getElementById('l1_name').value);
  const l2Name = normalizePlayerName2v2(document.getElementById('l2_name').value);

  const chosen = new Set([w1Name.toLowerCase(), w2Name.toLowerCase(), l1Name.toLowerCase(), l2Name.toLowerCase()].filter(Boolean));
  if (chosen.size !== 4) {
    showToast('Musisz podać 4 różnych graczy w meczu 2v2!', 'warn');
    return;
  }

  await ensureFreshStateBeforeWrite();
  const l2v2 = appState.league2v2;
  if (!l2v2.seasonRecords || typeof l2v2.seasonRecords !== 'object') {
    l2v2.seasonRecords = {
      maxElo: { value: 0, player: '' },
      maxDmg: { value: 0, player: '', champion: '' },
      maxWinStreak: { value: 0, player: '' }
    };
  }
  const snapshot = JSON.parse(JSON.stringify({
    players: l2v2.players,
    records: l2v2.records,
    seasonRecords: l2v2.seasonRecords,
    lastMatchReport: l2v2.lastMatchReport,
    currentSessionMatches: l2v2.currentSessionMatches
  }));

  const pW1 = ensurePlayer2v2Exists(w1Name);
  const pW2 = ensurePlayer2v2Exists(w2Name);
  const pL1 = ensurePlayer2v2Exists(l1Name);
  const pL2 = ensurePlayer2v2Exists(l2Name);

  const winTeamElo = (pW1.elo + pW2.elo) / 2;
  const loseTeamElo = (pL1.elo + pL2.elo) / 2;
  const expectedWin = 1 / (1 + Math.pow(10, (loseTeamElo - winTeamElo) / 400));
  const k2v2 = Number(appState?.multipliers?.kFactor2v2 ?? 32);
  const delta = Math.round(k2v2 * (1 - expectedWin));

  const report = {
    w1: { name: pW1.name, oldElo: pW1.elo, newElo: pW1.elo + delta, champ: document.getElementById('w1_champ').value || '-', dmg: Number(document.getElementById('w1_dmg').value) || 0 },
    w2: { name: pW2.name, oldElo: pW2.elo, newElo: pW2.elo + delta, champ: document.getElementById('w2_champ').value || '-', dmg: Number(document.getElementById('w2_dmg').value) || 0 },
    l1: { name: pL1.name, oldElo: pL1.elo, newElo: pL1.elo - delta, champ: document.getElementById('l1_champ').value || '-', dmg: Number(document.getElementById('l1_dmg').value) || 0 },
    l2: { name: pL2.name, oldElo: pL2.elo, newElo: pL2.elo - delta, champ: document.getElementById('l2_champ').value || '-', dmg: Number(document.getElementById('l2_dmg').value) || 0 },
    delta,
    duration: document.getElementById('match_duration').value || '20:00',
    trivia: document.getElementById('match_trivia').value || 'Zarejestrowano mecz Ligi 2v2'
  };

  [pW1, pW2].forEach(p => {
    p.elo += delta;
    p.w += 1;
    p.form.unshift('W');
    p.form = p.form.slice(0, 5);
    p.streak = p.streak > 0 ? p.streak + 1: 1;
    if (p.elo > l2v2.records.maxElo.value) l2v2.records.maxElo = { value: p.elo, player: p.name };
    if (p.streak > l2v2.records.maxWinStreak.value) l2v2.records.maxWinStreak = { value: p.streak, player: p.name };
    if (p.elo > (l2v2.seasonRecords.maxElo?.value || 0)) l2v2.seasonRecords.maxElo = { value: p.elo, player: p.name };
    if (p.streak > (l2v2.seasonRecords.maxWinStreak?.value || 0)) l2v2.seasonRecords.maxWinStreak = { value: p.streak, player: p.name };
  });

  [pL1, pL2].forEach(p => {
    p.elo -= delta;
    p.l += 1;
    p.form.unshift('L');
    p.form = p.form.slice(0, 5);
    p.streak = p.streak < 0 ? p.streak - 1: -1;
    if (p.elo < l2v2.records.minElo.value) l2v2.records.minElo = { value: p.elo, player: p.name };
  });

  [report.w1, report.w2, report.l1, report.l2].forEach(entry => {
    if (entry.dmg > l2v2.records.maxDmg.value) {
      l2v2.records.maxDmg = { value: entry.dmg, player: entry.name, champion: entry.champ };
    }
    if (entry.dmg > (l2v2.seasonRecords.maxDmg?.value || 0)) {
      l2v2.seasonRecords.maxDmg = { value: entry.dmg, player: entry.name, champion: entry.champ };
    }
  });

  const nowIso = new Date().toISOString();
  const matchId2v2 = 'm2v2_' + Date.now();
  l2v2.lastMatchReport = report;
  l2v2.currentSessionMatches.push(report);
  l2v2.history.push({ id: matchId2v2, snapshot, report, timestamp: nowIso });
  if (!Array.isArray(l2v2.matchLog)) l2v2.matchLog = [];
  l2v2.matchLog.unshift({
    id: matchId2v2,
    season: l2v2.seasonNumber || 1,
    timestamp: nowIso,
    date: nowIso.slice(0, 10),
    ...report
  });

  const bountyAwarded = (typeof evaluateAndAwardBountiesInMemory === 'function') ? evaluateAndAwardBountiesInMemory() : [];
  closeVerifyPanel2v2();
  await persistState();
  renderAll();
  showToast(`Zatwierdzono mecz 2v2! Wygrani +${delta} ELO, Przegrani -${delta} ELO.`, 'success');
  if (bountyAwarded.length > 0 && typeof notifyCompletedBounties === 'function') {
    notifyCompletedBounties(bountyAwarded);
  }
}

function undoLastMatch2v2() {
  const l2v2 = appState.league2v2;
  if (!l2v2.history || l2v2.history.length === 0) {
    showToast('Brak meczów 2v2 w tym sezonie do cofnięcia.', 'warn');
    return;
  }
  askConfirmation(
    'Cofnij ostatni mecz 2v2',
    'Czy na pewno chcesz cofnąć ostatni zatwierdzony mecz w Lidze Dwójek?',
    async () => {
      await ensureFreshStateBeforeWrite();
      const l2v2 = appState.league2v2;
      if (!l2v2.history || l2v2.history.length === 0) return;
      const last = l2v2.history.pop();
      l2v2.players = last.snapshot.players;
      l2v2.records = last.snapshot.records;
      if (last.snapshot.seasonRecords) l2v2.seasonRecords = last.snapshot.seasonRecords;
      l2v2.lastMatchReport = last.snapshot.lastMatchReport;
      l2v2.currentSessionMatches = last.snapshot.currentSessionMatches;
      if (Array.isArray(l2v2.matchLog) && l2v2.matchLog.length > 0) {
        if (last.id) {
          l2v2.matchLog = l2v2.matchLog.filter(m => m.id !== last.id);
        } else {
          l2v2.matchLog.shift();
        }
      }
      await persistState();
      renderAll();
      showToast('Cofnięto ostatni mecz 2v2.', 'info');
    }
 );
}

// ================= ZAKOŃCZENIE SEZONU LIGI 2V2 -> TRANSFER DO GŁÓWNEGO RANKINGU =================
function openEndSeasonModal() {
  const sNum = appState.league2v2.seasonNumber || 1;
  document.getElementById('seasonTransferTitle').value = `Koniec Sezonu #${sNum} Ligi Dwójek (2v2)`;
  const defaultPct = Number(appState?.multipliers?.season2v2TransferPct ?? 10);
  document.getElementById('seasonTransferPercent').value = defaultPct;
  renderEndSeasonPreviewTable();
  document.getElementById('endSeasonModal').classList.remove('hidden');
}

function closeEndSeasonModal() {
  document.getElementById('endSeasonModal').classList.add('hidden');
}

function setSeasonPercent(val) {
  document.getElementById('seasonTransferPercent').value = val;
  renderEndSeasonPreviewTable();
}

function setSeasonGameBonus(val) {
  document.getElementById('seasonPerGameBonus').value = val;
  renderEndSeasonPreviewTable();
}

function computeSeasonTransferRows() {
  const { ratingsMap } = runChronologicalSimulation();
  const pct = Number(document.getElementById('seasonTransferPercent').value) || 10;
  const perGame = Number(document.getElementById('seasonPerGameBonus').value) || 0;

  const players2v2 = Object.values(appState.league2v2.players || {}).sort((a, b) => b.elo - a.elo);

  return players2v2.map(p => {
    const linkedMember = findMemberFor2v2Nick(p.name);
    const currentMainElo = linkedMember ? (ratingsMap[linkedMember.id] || START_ELO): START_ELO;
    const totalGames = (p.w || 0) + (p.l || 0);
    const diffFrom1000 = (p.elo || 1000) - 1000;
    const skillTransfer = diffFrom1000 * (pct / 100);
    const activityBonus = totalGames * perGame;
    const totalDelta = Math.round((skillTransfer + activityBonus) * 10) / 10;
    const newMainElo = Math.round((currentMainElo + totalDelta) * 10) / 10;

    return {
      player2v2: p,
      linkedMember,
      currentMainElo,
      totalGames,
      totalDelta,
      newMainElo
    };
  });
}

async function link2v2PlayerToMember(nick2v2, targetMemberId) {
  const cleanNick = String(nick2v2 || '').trim();
  if (!cleanNick) return;
  // Usuń ten alias z innych osób w ekipie
  appState.members.forEach(m => {
    if (m.alias2v2 && m.alias2v2.trim().toLowerCase() === cleanNick.toLowerCase()) {
      m.alias2v2 = '';
    }
  });
  if (targetMemberId) {
    const target = appState.members.find(m => m.id === targetMemberId);
    if (target) target.alias2v2 = cleanNick;
  }
  await persistState();
  renderEndSeasonPreviewTable();
  renderAll();
}

function renderEndSeasonPreviewTable() {
  const rows = computeSeasonTransferRows();
  const tbody = document.getElementById('endSeasonPreviewBody');

  tbody.innerHTML = rows.map(r => {
    const p = r.player2v2;
    const sign = r.totalDelta >= 0 ? '+': '';
    const deltaColor = r.totalDelta > 0 ? 'text-emerald-400': r.totalDelta < 0 ? 'text-rose-400': 'text-zinc-400';

    const memberSelectHtml = `
      <select onchange="link2v2PlayerToMember('${escapeHtml(p.name)}', this.value)" class="bg-zinc-900 border ${r.linkedMember ? 'border-emerald-500/40 text-white': 'border-amber-500/40 text-amber-300'} rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none">
        <option value="">— Pomiń (brak w Głównym) —</option>
        ${appState.members.map(m => `<option value="${m.id}" ${r.linkedMember?.id === m.id ? 'selected': ''}>${escapeHtml(m.name)}</option>`).join('')}
      </select>
    `;

    return `
      <tr class="hover:bg-zinc-900/60">
        <td class="py-2.5 px-3 font-mono font-bold text-purple-300">${escapeHtml(p.name)}</td>
        <td class="py-2.5 px-3">${memberSelectHtml}</td>
        <td class="py-2.5 px-3 text-center font-mono text-zinc-300">${r.totalGames} (${p.w}W-${p.l}L)</td>
        <td class="py-2.5 px-3 text-right font-mono font-bold text-indigo-300">${Math.round(p.elo)}</td>
        <td class="py-2.5 px-3 text-right font-mono text-zinc-300">${r.linkedMember ? r.currentMainElo.toFixed(1): '—'}</td>
        <td class="py-2.5 px-3 text-right font-mono font-extrabold ${r.linkedMember ? deltaColor: 'text-zinc-600'}">${r.linkedMember ? (sign + r.totalDelta.toFixed(1) + ' PC'): 'Pomiń'}</td>
        <td class="py-2.5 px-3 text-right font-mono font-extrabold text-white">${r.linkedMember ? r.newMainElo.toFixed(1): '—'}</td>
      </tr>
    `;
  }).join('');

  renderEndSeasonCrateAwardsPreview();
}

function computeCurrentSeason2v2Awards() {
  const l2v2 = appState.league2v2 || {};
  const curSeason = Number(l2v2.seasonNumber) || 1;
  const log = Array.isArray(l2v2.matchLog) ? l2v2.matchLog : [];
  const seasonMatches = log
    .filter(m => m && Number(m.season || 1) === curSeason)
    .slice()
    .reverse(); // chronologicznie: najstarszy -> najnowszy

  const peakEloByNick = {};
  const maxDmgByNick = {};
  const curStreakByNick = {};
  const maxWinStreakByNick = {};

  seasonMatches.forEach(m => {
    [m.w1, m.w2].forEach(p => {
      if (!p || !p.name) return;
      const n = p.name;
      const eloVal = Number(p.newElo) || 0;
      if (eloVal > (peakEloByNick[n] || 0)) peakEloByNick[n] = eloVal;
      const dmgVal = Number(p.dmg) || 0;
      if (dmgVal > (maxDmgByNick[n]?.value || 0)) {
        maxDmgByNick[n] = { value: dmgVal, champion: p.champ || '-' };
      }
      curStreakByNick[n] = (curStreakByNick[n] || 0) + 1;
      if (curStreakByNick[n] > (maxWinStreakByNick[n] || 0)) {
        maxWinStreakByNick[n] = curStreakByNick[n];
      }
    });
    [m.l1, m.l2].forEach(p => {
      if (!p || !p.name) return;
      const n = p.name;
      const eloVal = Number(p.newElo) || 0;
      if (eloVal > (peakEloByNick[n] || 0)) peakEloByNick[n] = eloVal;
      const dmgVal = Number(p.dmg) || 0;
      if (dmgVal > (maxDmgByNick[n]?.value || 0)) {
        maxDmgByNick[n] = { value: dmgVal, champion: p.champ || '-' };
      }
      curStreakByNick[n] = 0;
    });
  });

  // Uzupełnij aktualną tabelą sezonu (dla graczy, którzy rozegrali mecze w tym sezonie)
  Object.values(l2v2.players || {}).forEach(p => {
    if (!p || !p.name) return;
    const games = (Number(p.w) || 0) + (Number(p.l) || 0);
    if (games <= 0) return;
    const n = p.name;
    const curElo = Number(p.elo) || 0;
    if (curElo > (peakEloByNick[n] || 0)) peakEloByNick[n] = curElo;
    const curStreak = Number(p.streak) || 0;
    if (curStreak > (maxWinStreakByNick[n] || 0)) maxWinStreakByNick[n] = curStreak;
  });

  // Uzupełnij bieżącymi seasonRecords (rejestrowane przy każdym confirmMatch2v2)
  const sr = l2v2.seasonRecords || {};
  if (sr.maxElo?.player && Number(sr.maxElo.value) > (peakEloByNick[sr.maxElo.player] || 0)) {
    peakEloByNick[sr.maxElo.player] = Number(sr.maxElo.value);
  }
  if (sr.maxDmg?.player && Number(sr.maxDmg.value) > (maxDmgByNick[sr.maxDmg.player]?.value || 0)) {
    maxDmgByNick[sr.maxDmg.player] = { value: Number(sr.maxDmg.value), champion: sr.maxDmg.champion || '-' };
  }
  if (sr.maxWinStreak?.player && Number(sr.maxWinStreak.value) > (maxWinStreakByNick[sr.maxWinStreak.player] || 0)) {
    maxWinStreakByNick[sr.maxWinStreak.player] = Number(sr.maxWinStreak.value);
  }

  // Fallback wyłącznie dla Sezonu #1, gdy mecze były rozegrane przed wprowadzeniem matchLog
  let usedLegacyS1Fallback = false;
  if (curSeason === 1 && seasonMatches.length === 0) {
    const rec = l2v2.records || {};
    if (rec.maxElo?.player && Number(rec.maxElo.value) > (peakEloByNick[rec.maxElo.player] || 0)) {
      peakEloByNick[rec.maxElo.player] = Number(rec.maxElo.value);
      usedLegacyS1Fallback = true;
    }
    if (rec.maxDmg?.player && Number(rec.maxDmg.value) > (maxDmgByNick[rec.maxDmg.player]?.value || 0)) {
      maxDmgByNick[rec.maxDmg.player] = { value: Number(rec.maxDmg.value), champion: rec.maxDmg.champion || '-' };
      usedLegacyS1Fallback = true;
    }
    if (rec.maxWinStreak?.player && Number(rec.maxWinStreak.value) > (maxWinStreakByNick[rec.maxWinStreak.player] || 0)) {
      maxWinStreakByNick[rec.maxWinStreak.player] = Number(rec.maxWinStreak.value);
      usedLegacyS1Fallback = true;
    }
  }

  const pickBest = (mapObj, getValue, getExtra = () => '') => {
    let bestVal = 0;
    Object.values(mapObj).forEach(v => {
      const num = Number(getValue(v)) || 0;
      if (num > bestVal) bestVal = num;
    });
    if (bestVal <= 0) return { value: 0, winners: [] };
    const winners = Object.entries(mapObj)
      .filter(([, v]) => (Number(getValue(v)) || 0) === bestVal)
      .map(([nick, v]) => ({
        nick,
        member: findMemberFor2v2Nick(nick),
        extra: getExtra(v)
      }));
    return { value: bestVal, winners };
  };

  const streakAward = pickBest(maxWinStreakByNick, v => v);
  const dmgAward = pickBest(maxDmgByNick, v => v.value, v => v.champion || '');
  const eloAward = pickBest(peakEloByNick, v => v);

  return {
    seasonNumber: curSeason,
    cratesPerAward: 3,
    usedLegacyS1Fallback,
    categories: [
      {
        key: 'maxWinStreak',
        title: 'Najdłuższa seria wygranych',
        accentCls: 'border-emerald-500/35 text-emerald-300',
        valueText: streakAward.value > 0 ? `${streakAward.value}W` : 'Brak danych',
        value: streakAward.value,
        winners: streakAward.winners
      },
      {
        key: 'maxDmg',
        title: 'Max DMG w sezonie',
        accentCls: 'border-amber-500/35 text-amber-300',
        valueText: dmgAward.value > 0 ? `${Math.round(dmgAward.value).toLocaleString('pl-PL')} DMG` : 'Brak danych',
        value: dmgAward.value,
        winners: dmgAward.winners
      },
      {
        key: 'maxElo',
        title: 'Max ELO w sezonie',
        accentCls: 'border-indigo-500/35 text-indigo-300',
        valueText: eloAward.value > 0 ? `${Math.round(eloAward.value)} ELO` : 'Brak danych',
        value: eloAward.value,
        winners: eloAward.winners
      }
    ]
  };
}

function renderEndSeasonCrateAwardsPreview() {
  const box = document.getElementById('endSeasonCrateAwardsPreview');
  if (!box) return;
  const awards = computeCurrentSeason2v2Awards();
  box.innerHTML = awards.categories.map(cat => {
    const winnersHtml = cat.winners.length === 0
      ? `<div class="text-[11px] text-zinc-500">Brak rozegranych meczów w tym sezonie</div>`
      : cat.winners.map(w => `
          <div class="flex flex-wrap items-center justify-between gap-1 text-[11px]">
            <span class="font-mono font-bold text-white">${escapeHtml(w.nick)}${w.extra ? ` <span class="text-zinc-400 font-normal">(${escapeHtml(w.extra)})</span>` : ''}</span>
            ${w.member
              ? `<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-bold">→ ${escapeHtml(w.member.name)} (+3)</span>`
              : `<span class="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 font-mono">Niepowiązany!</span>`
            }
          </div>
        `).join('');

    return `
      <div class="bg-zinc-950/90 border ${cat.accentCls.split(' ')[0]} rounded-xl p-3 space-y-1.5">
        <div class="flex items-center justify-between gap-1">
          <span class="text-[10px] font-bold uppercase ${cat.accentCls.split(' ')[1]}">${escapeHtml(cat.title)}</span>
          <span class="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">3× Skrzynka</span>
        </div>
        <div class="text-sm font-extrabold font-mono text-white">${escapeHtml(cat.valueText)}</div>
        <div class="space-y-1 pt-1 border-t border-zinc-800/80">${winnersHtml}</div>
      </div>
    `;
  }).join('');
}

async function confirmEndSeasonTransfer() {
  await ensureFreshStateBeforeWrite();
  const rows = computeSeasonTransferRows();
  const pct = Number(document.getElementById('seasonTransferPercent').value) || 10;
  const perGame = Number(document.getElementById('seasonPerGameBonus').value) || 0;
  const title = document.getElementById('seasonTransferTitle').value.trim() || `Koniec Sezonu #${appState.league2v2.seasonNumber} Ligi Dwójek`;

  const customDeltas = {};
  const winners = [];
  const losers = [];

  rows.forEach(r => {
    // Przelewamy punkty TYLKO dla graczy powiązanych z członkiem Głównego Rankingu (NIGDY nie tworzymy nowych graczy 2v2 w Głównym Rankingu!)
    const member = r.linkedMember;
    if (member && (r.totalDelta !== 0 || r.totalGames > 0)) {
      customDeltas[member.id] = Math.round(((customDeltas[member.id] || 0) + r.totalDelta) * 10) / 10;
      if (r.totalDelta >= 0 && !winners.includes(member.id)) winners.push(member.id);
      else if (r.totalDelta < 0 && !losers.includes(member.id)) losers.push(member.id);
    }
  });

  const finishedSeasonNum = Number(appState.league2v2.seasonNumber) || 1;
  const nowStamp = formatNowTimestamp();
  const seasonAwards = computeCurrentSeason2v2Awards();
  const crateSummaryParts = [];
  let totalSeasonCratesGranted = 0;

  // Przyznaj po 3 skrzynki za: najdłuższą serię win, max DMG i max ELO w tym sezonie
  seasonAwards.categories.forEach(cat => {
    cat.winners.forEach(w => {
      if (!w.member) return;
      const pid = w.member.id;
      const sourceLabel = `Sezon #${finishedSeasonNum} 2v2 — ${cat.title} (${cat.valueText})`;
      for (let i = 1; i <= 3; i++) {
        const grantKey = `s2v2_s${finishedSeasonNum}_${cat.key}_${pid}_${i}`;
        const crate = createCrateInventoryItem('season_2v2_award', sourceLabel, nowStamp, { grantKey });
        grantInventoryItemToMember(pid, crate);
        totalSeasonCratesGranted++;
      }
      crateSummaryParts.push(`${cat.title}: ${w.member.name} [${cat.valueText}] (+3 skrzynki)`);
      pushInventoryFeedEntry(pid, w.member.name, `3× Skrzynka 2v2 (${cat.title}: ${cat.valueText})`, 'SEASON_2V2_CRATES');
    });
  });

  const crateNote = crateSummaryParts.length > 0 ? ` | Skrzynki sezonowe: ${crateSummaryParts.join('; ')}` : '';
  const seasonEvent = {
    id: 'ev_season_' + Date.now(),
    title,
    category: 'SEASON_2V2',
    mode: 'SEASON_TRANSFER',
    date: new Date().toISOString().split('T')[0],
    duration: rows.reduce((acc, r) => acc + r.totalGames * 20, 0) || 120,
    aiBonus: 0,
    winners,
    losers,
    customDeltas,
    comment: `Oficjalny transfer po zakończeniu Sezonu #${finishedSeasonNum} Ligi Dwójek (Przelicznik: ${pct}% od 1000 ELO${perGame > 0 ? ` + ${perGame} pkt/mecz`: ''}).${crateNote}`
  };

  // 1. Dodaj wydarzenie do Głównego Rankingu
  appState.events.unshift(seasonEvent);

  // 2. Zresetuj tabelę sezonową i rekordy bieżącego sezonu Ligi Dwójek na nowy sezon
  Object.values(appState.league2v2.players).forEach(p => {
    p.elo = 1000;
    p.w = 0;
    p.l = 0;
    p.streak = 0;
    p.form = [];
  });
  appState.league2v2.seasonNumber = finishedSeasonNum + 1;
  appState.league2v2.seasonRecords = {
    maxElo: { value: 0, player: '' },
    maxDmg: { value: 0, player: '', champion: '' },
    maxWinStreak: { value: 0, player: '' }
  };
  appState.league2v2.lastMatchReport = null;
  appState.league2v2.currentSessionMatches = [];
  appState.league2v2.slides = [];
  appState.league2v2.history = [];

  closeEndSeasonModal();
  await persistState();
  renderAll();
  showToast(`Sezon #${finishedSeasonNum} zakończony! Przelano punkty PC, rozdano ${totalSeasonCratesGranted} skrzynek sezonowych i rozpoczęto Sezon #${appState.league2v2.seasonNumber}.`, 'success');
  if (crateSummaryParts.length > 0) {
    sendDiscordWebhookNotification(
      `Koniec Sezonu #${finishedSeasonNum} Ligi 2v2 — Skrzynki rozdane!`,
      crateSummaryParts.join('\n'),
      0x6366f1
    );
  }
}

// ================= OBSŁUGA ZRZUTÓW EKRANU (VISION 2v2) =================
window.addEventListener('paste', e => {
  const items = e.clipboardData?.items;
  if (!items) return;
  for (let item of items) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      const adminModalOpen = !document.getElementById('tab-admin')?.classList.contains('hidden');
      const adminBetsTabOpen = !document.getElementById('admTab-bets')?.classList.contains('hidden');
      const betsTabVisible = !document.getElementById('tab-bets')?.classList.contains('hidden');
      if (adminModalOpen && adminBetsTabOpen) {
        processSofaFlashscoreScreenshot(file);
      } else if (betsTabVisible) {
        loadBetAiImageFile(file);
      } else {
        switchTab('league2v2');
        processScreenshot2v2(file);
      }
      break;
    }
  }
});

function handleFileSelect2v2(e) {
  const file = e.target.files?.[0];
  if (file) {
    processScreenshot2v2(file);
  }
  e.target.value = '';
}

function abortScreenshotProcessing2v2() {
  if (currentVisionAbortController) {
    currentVisionAbortController.abort();
    currentVisionAbortController = null;
  }
  document.getElementById('dropzoneContent2v2').classList.remove('hidden');
  document.getElementById('loadingOverlay2v2').classList.add('hidden');
  openManualMatch2v2();
  showToast('Przerwano analizę obrazu – otwarto formularz ręcznego wpisania meczu.', 'info');
}

// Szybka kompresja dużych zrzutów ekranu (np. 4K PNG 8MB -> JPEG ~180KB),
// dzięki czemu wysyłka do Gemini trwa ułamek sekundy zamiast 30 sekund!
async function compressImageForVision(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Nie udało się odczytać pliku obrazu.'));
    reader.onload = () => {
      const dataUrl = reader.result;
      const img = new Image();
      img.onload = () => {
        try {
          const MAX_DIM = 1600;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > MAX_DIM || h > MAX_DIM) {
            if (w >= h) {
              h = Math.round((h * MAX_DIM) / w);
              w = MAX_DIM;
            } else {
              w = Math.round((w * MAX_DIM) / h);
              h = MAX_DIM;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const compressedUrl = canvas.toDataURL('image/jpeg', 0.84);
          resolve({
            mimeType: 'image/jpeg',
            base64Data: compressedUrl.split(',')[1]
          });
        } catch (err) {
          resolve({
            mimeType: file.type || 'image/png',
            base64Data: String(dataUrl).split(',')[1]
          });
        }
      };
      img.onerror = () => {
        resolve({
          mimeType: file.type || 'image/png',
          base64Data: String(dataUrl).split(',')[1]
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

async function processScreenshot2v2(file) {
  if (!appConfig.geminiKey || appConfig.geminiKey.trim().length < 10) {
    openConfigModal();
    showToast('Wklej klucz API Gemini w zakładce Konfiguracja, aby automatycznie odczytywać zrzuty ekranu (lub kliknij "Dodaj mecz ręcznie").', 'warn');
    return;
  }

  document.getElementById('dropzoneContent2v2').classList.add('hidden');
  document.getElementById('loadingOverlay2v2').classList.remove('hidden');
  const statusEl = document.getElementById('loadingStatusText2v2');
  if (statusEl) statusEl.textContent = 'Optymalizacja zrzutu ekranu...';

  currentVisionAbortController = new AbortController();

  try {
    const { mimeType, base64Data } = await compressImageForVision(file);

    const knownPlayersList = Object.keys(appState.league2v2.players || {}).join(', ');
    const prompt = `Przeanalizuj zrzut ekranu z podsumowania meczu 2v2 (League of Legends).
Znani gracze w lidze: [${knownPlayersList}].
Odczytaj 2 graczy zwycięskiej drużyny (winners) oraz 2 graczy przegranej drużyny (losers), ich bohaterów (champion), zadane obrażenia bohaterom (dmg jako liczba całkowita) oraz czas trwania meczu (duration MM:SS).
Zwróć WYŁĄCZNIE czysty JSON:
{
  "winners": [{"name": "Nick1", "champion": "Bohater1", "dmg": 23332}, {"name": "Nick2", "champion": "Bohater2", "dmg": 50900}],
  "losers": [{"name": "Nick3", "champion": "Bohater3", "dmg": 30299}, {"name": "Nick4", "champion": "Bohater4", "dmg": 54734}],
  "duration": "17:33",
  "trivia": "Krótki, jednozdaniowy opis przebiegu meczu bez emoji."
}`;

    const data = await callGeminiWithFallback(
      appConfig.geminiKey.trim(),
      {
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType, data: base64Data } }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
      },
      'loadingStatusText2v2',
      currentVisionAbortController
   );

    const rawResponseText = extractTextFromGeminiData(data);
    const parsed = parseJsonFromGeminiText(rawResponseText);

    const parseDmgNum = (val) => {
      if (typeof val === 'number') return Math.round(val);
      return parseInt(String(val || '0').replace(/[^0-9]/g, ''), 10) || 0;
    };

    document.getElementById('w1_name').value = normalizePlayerName2v2(parsed.winners?.[0]?.name);
    document.getElementById('w1_champ').value = parsed.winners?.[0]?.champion || '';
    document.getElementById('w1_dmg').value = parseDmgNum(parsed.winners?.[0]?.dmg);

    document.getElementById('w2_name').value = normalizePlayerName2v2(parsed.winners?.[1]?.name);
    document.getElementById('w2_champ').value = parsed.winners?.[1]?.champion || '';
    document.getElementById('w2_dmg').value = parseDmgNum(parsed.winners?.[1]?.dmg);

    document.getElementById('l1_name').value = normalizePlayerName2v2(parsed.losers?.[0]?.name);
    document.getElementById('l1_champ').value = parsed.losers?.[0]?.champion || '';
    document.getElementById('l1_dmg').value = parseDmgNum(parsed.losers?.[0]?.dmg);

    document.getElementById('l2_name').value = normalizePlayerName2v2(parsed.losers?.[1]?.name);
    document.getElementById('l2_champ').value = parsed.losers?.[1]?.champion || '';
    document.getElementById('l2_dmg').value = parseDmgNum(parsed.losers?.[1]?.dmg);

    document.getElementById('match_duration').value = parsed.duration || '20:00';
    document.getElementById('match_trivia').value = parsed.trivia || '';

    checkNewPlayersNotice2v2();
    document.getElementById('verifyPanel2v2').classList.remove('hidden');
    showToast('Zrzut ekranu odczytany błyskawicznie! Zweryfikuj dane i zatwierdź wynik.', 'success');
  } catch (err) {
    if (err.message !== 'Anulowano analizę zrzutu.') {
      showToast('Błąd analizy obrazu: ' + err.message, 'error');
    }
  } finally {
    currentVisionAbortController = null;
    document.getElementById('dropzoneContent2v2').classList.remove('hidden');
    document.getElementById('loadingOverlay2v2').classList.add('hidden');
  }
}



function renderLeague2v2Tab() {
  updatePlayers2v2Datalist();
  const l2v2 = appState.league2v2;

  const tbody = document.getElementById('standings2v2Body');
  const sorted = Object.values(l2v2.players || {}).sort((a, b) => b.elo - a.elo || b.w - a.w);

  tbody.innerHTML = sorted.map((p, idx) => {
    const total = p.w + p.l;
    const wr = total > 0 ? Math.round((p.w / total) * 100): 0;

    const formHTML = (p.form || []).slice(0, 5).map(f => {
      if (f === 'W') return `<span class="w-4 h-4 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold inline-flex items-center justify-center mx-0.5">W</span>`;
      return `<span class="w-4 h-4 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-bold inline-flex items-center justify-center mx-0.5">L</span>`;
    }).join('');

    let streakBadge = '<span class="text-xs text-zinc-500">—</span>';
    if (p.streak > 0) streakBadge = `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">${p.streak}W</span>`;
    else if (p.streak < 0) streakBadge = `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">${Math.abs(p.streak)}L</span>`;

    const medal = idx === 0 ? '<span class="text-amber-400 font-mono">01</span>': idx === 1 ? '<span class="text-zinc-300 font-mono">02</span>': idx === 2 ? '<span class="text-orange-400 font-mono">03</span>': `<span class="text-zinc-500 font-mono">${String(idx + 1).padStart(2, '0')}</span>`;

    const sPct = (Number(appState?.multipliers?.season2v2TransferPct ?? 10)) / 100;
    const projectedTransfer = Math.round(((p.elo - 1000) * sPct) * 10) / 10;
    const projSign = projectedTransfer >= 0 ? '+': '';
    const projClass = projectedTransfer > 0 ? 'text-emerald-400': projectedTransfer < 0 ? 'text-rose-400': 'text-zinc-400';

    return `
      <tr class="hover:bg-zinc-800/40 transition">
        <td class="py-3 px-2.5 font-bold text-zinc-300">${medal}</td>
        <td class="py-3 px-2.5 font-bold text-white font-mono"><div class="flex items-center gap-2">${renderAvatarHtml(findMemberFor2v2Nick(p.name) || { id: '', name: p.name, color: '#7c3aed' }, { size: 'xs', showFrame: true })}<span>${escapeHtml(p.name)}</span></div></td>
        <td class="py-3 px-2.5 text-right font-mono font-extrabold text-indigo-400 text-base">${Math.round(p.elo)}</td>
        <td class="ui-detailed-only py-3 px-2.5 text-right font-mono font-bold ${projClass}">${projSign}${projectedTransfer.toFixed(1)} PC</td>
        <td class="py-3 px-2.5 text-center text-xs font-mono">
          <span class="text-emerald-400 font-semibold">${p.w}</span>-<span class="text-rose-400 font-semibold">${p.l}</span>
        </td>
        <td class="ui-detailed-only py-3 px-2.5 text-center text-xs font-bold text-zinc-200">${wr}%</td>
        <td class="ui-detailed-only py-3 px-2.5 text-center">${streakBadge}</td>
        <td class="ui-detailed-only py-3 px-2.5 text-center">${formHTML || '—'}</td>
      </tr>
    `;
  }).join('');

  const r = l2v2.records;
  document.getElementById('records2v2Grid').innerHTML = `
    <div class="bg-zinc-900/90 border border-emerald-500/30 p-3.5 rounded-xl">
      <div class="text-[10px] uppercase font-bold text-emerald-400">Max 2v2 ELO</div>
      <div class="text-base font-extrabold text-white font-mono mt-1">${r.maxElo.value} <span class="text-xs font-sans font-normal text-zinc-400">(${escapeHtml(r.maxElo.player)})</span></div>
    </div>
    <div class="bg-zinc-900/90 border border-rose-500/30 p-3.5 rounded-xl">
      <div class="text-[10px] uppercase font-bold text-rose-400">Min 2v2 ELO</div>
      <div class="text-base font-extrabold text-white font-mono mt-1">${r.minElo.value} <span class="text-xs font-sans font-normal text-zinc-400">(${escapeHtml(r.minElo.player)})</span></div>
    </div>
    <div class="bg-zinc-900/90 border border-amber-500/30 p-3.5 rounded-xl">
      <div class="text-[10px] uppercase font-bold text-amber-400">Rekord Obrażeń</div>
      <div class="text-base font-extrabold text-white font-mono mt-1">${Number(r.maxDmg.value).toLocaleString('pl-PL')} <span class="text-xs font-sans font-normal text-zinc-400">(${escapeHtml(r.maxDmg.player)} • ${escapeHtml(r.maxDmg.champion)})</span></div>
    </div>
    <div class="bg-zinc-900/90 border border-indigo-500/30 p-3.5 rounded-xl">
      <div class="text-[10px] uppercase font-bold text-indigo-400">Najdłuższa Seria</div>
      <div class="text-base font-extrabold text-white font-mono mt-1">${r.maxWinStreak.value}W <span class="text-xs font-sans font-normal text-zinc-400">(${escapeHtml(r.maxWinStreak.player)})</span></div>
    </div>
  `;

  document.getElementById('protocolOutput2v2').textContent = generateMarkdownProtocol2v2();
  renderMatches2v2History();
}

function renderMatches2v2History() {
  const container = document.getElementById('matches2v2HistoryContainer');
  const countBadge = document.getElementById('matches2v2CountBadge');
  const playerSel = document.getElementById('filter2v2Player');
  const seasonSel = document.getElementById('filter2v2Season');
  if (!container) return;

  const log = Array.isArray(appState.league2v2?.matchLog) ? appState.league2v2.matchLog : [];

  // Aktualizuj filtry graczy i sezonów
  if (playerSel) {
    const curP = playerSel.value || 'ALL';
    const pSet = new Set(Object.keys(appState.league2v2?.players || {}));
    log.forEach(m => {
      [m.w1?.name, m.w2?.name, m.l1?.name, m.l2?.name].filter(Boolean).forEach(n => pSet.add(n));
    });
    playerSel.innerHTML = `<option value="ALL">Wszyscy gracze 2v2</option>` +
      [...pSet].sort().map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
    playerSel.value = (curP !== 'ALL' && pSet.has(curP)) ? curP : 'ALL';
  }

  if (seasonSel) {
    const curS = seasonSel.value || 'ALL';
    const sSet = new Set();
    log.forEach(m => { if (m.season) sSet.add(String(m.season)); });
    const seasonsSorted = [...sSet].sort((a, b) => Number(b) - Number(a));
    seasonSel.innerHTML = `<option value="ALL">Wszystkie sezony</option>` +
      seasonsSorted.map(s => `<option value="${s}">Sezon #${s}</option>`).join('');
    seasonSel.value = (curS !== 'ALL' && sSet.has(curS)) ? curS : 'ALL';
  }

  const fPlayer = playerSel?.value || 'ALL';
  const fSeason = seasonSel?.value || 'ALL';

  const filtered = log.filter(m => {
    if (fSeason !== 'ALL' && String(m.season || 1) !== fSeason) return false;
    if (fPlayer !== 'ALL') {
      const names = [m.w1?.name, m.w2?.name, m.l1?.name, m.l2?.name];
      if (!names.includes(fPlayer)) return false;
    }
    return true;
  });

  if (countBadge) countBadge.textContent = filtered.length;

  if (filtered.length === 0) {
    container.innerHTML = `<div class="text-center py-6 text-xs text-zinc-500">Brak zapisanych meczów 2v2 dla wybranych filtrów. Nowe mecze będą pojawiać się tutaj automatycznie.</div>`;
    return;
  }

  const fmtDmg = (d) => d ? `${Math.round(Number(d) / 1000)}k` : '0k';

  container.innerHTML = filtered.slice(0, 60).map(m => {
    const dateTxt = m.date || (m.timestamp ? String(m.timestamp).slice(0, 10) : '');
    const sTag = m.season ? `S${m.season}` : 'S1';
    return `
      <div class="bg-zinc-900/80 border border-zinc-800 rounded-xl p-3.5 space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div class="flex items-center gap-1.5 font-mono">
            <span class="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-bold">${sTag}</span>
            <span class="text-zinc-400">${escapeHtml(dateTxt)}</span>
            ${m.duration ? `<span class="text-zinc-500">• ${escapeHtml(m.duration)}</span>` : ''}
          </div>
          <span class="font-mono font-bold text-emerald-400">±${m.delta || 0} ELO</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div class="bg-emerald-950/25 border border-emerald-500/25 rounded-lg px-2.5 py-1.5 space-y-0.5">
            <div class="text-[10px] font-bold uppercase text-emerald-400">Wygrani (+${m.delta || 0})</div>
            <div class="text-white font-semibold truncate">${escapeHtml(m.w1?.name || '?')} <span class="text-zinc-400 font-normal">(${escapeHtml(m.w1?.champ || '-')} · ${fmtDmg(m.w1?.dmg)})</span></div>
            <div class="text-white font-semibold truncate">${escapeHtml(m.w2?.name || '?')} <span class="text-zinc-400 font-normal">(${escapeHtml(m.w2?.champ || '-')} · ${fmtDmg(m.w2?.dmg)})</span></div>
          </div>
          <div class="bg-rose-950/25 border border-rose-500/25 rounded-lg px-2.5 py-1.5 space-y-0.5">
            <div class="text-[10px] font-bold uppercase text-rose-400">Przegrani (-${m.delta || 0})</div>
            <div class="text-zinc-200 font-semibold truncate">${escapeHtml(m.l1?.name || '?')} <span class="text-zinc-400 font-normal">(${escapeHtml(m.l1?.champ || '-')} · ${fmtDmg(m.l1?.dmg)})</span></div>
            <div class="text-zinc-200 font-semibold truncate">${escapeHtml(m.l2?.name || '?')} <span class="text-zinc-400 font-normal">(${escapeHtml(m.l2?.champ || '-')} · ${fmtDmg(m.l2?.dmg)})</span></div>
          </div>
        </div>
        ${m.trivia ? `<div class="text-[11px] text-zinc-400 italic">${escapeHtml(m.trivia)}</div>` : ''}
      </div>
    `;
  }).join('');
}

function generateMarkdownProtocol2v2() {
  const l2v2 = appState.league2v2;
  const allRows = Object.values(l2v2.players || {}).sort((a, b) => b.elo - a.elo);
  const tableLines = [
    `--- TABELA LIGI DWÓJEK (SEZON #${l2v2.seasonNumber || 1}) ---`,
    `| Gracz 2v2 | 2v2 ELO | W-L | WR % |`,
    `|:--- |:---: |:---: |:---: |`
  ];
  allRows.forEach(p => {
    const total = p.w + p.l;
    const wr = total > 0 ? Math.round((p.w / total) * 100): 0;
    tableLines.push(`| ${p.name} | ${Math.round(p.elo)} | ${p.w}-${p.l} | ${wr}% |`);
  });

  if (!l2v2.lastMatchReport) return tableLines.join('\n');

  const m = l2v2.lastMatchReport;
  const matchBlock = [
    'OSTATNI WYNIK MECZU 2v2:',
    `Wygrani: ${m.w1.name} (${m.w1.champ}, ${m.w1.dmg} DMG), ${m.w2.name} (${m.w2.champ}, ${m.w2.dmg} DMG)`,
    `Przegrani: ${m.l1.name} (${m.l1.champ}, ${m.l1.dmg} DMG), ${m.l2.name} (${m.l2.champ}, ${m.l2.dmg} DMG)`,
    '',
    'ZMIANY SEZONOWE ELO:',
    `${m.w1.name}: ${m.w1.oldElo} -> ${m.w1.newElo} (+${m.delta})`,
    `${m.w2.name}: ${m.w2.oldElo} -> ${m.w2.newElo} (+${m.delta})`,
    `${m.l1.name}: ${m.l1.oldElo} -> ${m.l1.newElo} (-${m.delta})`,
    `${m.l2.name}: ${m.l2.oldElo} -> ${m.l2.newElo} (-${m.delta})`,
    ''
  ];
  return [...matchBlock, ...tableLines].join('\n');
}

function copyProtocol2v2() {
  copyTextToClipboard(document.getElementById('protocolOutput2v2').textContent, 'Skopiowano raport Ligi Dwójek do schowka!');
}

// ================= POWIĄZANIE GRACZY LIGI 2V2 Z GŁÓWNYM RANKINGIEM =================
function findMemberFor2v2Nick(nick2v2) {
  if (!nick2v2) return null;
  const clean = nick2v2.trim().toLowerCase();
  return appState.members.find(m =>
    (m.alias2v2 && m.alias2v2.trim().toLowerCase() === clean) ||
    m.name.trim().toLowerCase() === clean
 ) || null;
}

// ================= SILNIK MATEMATYCZNY: INFLATIONARY ELO + TRANSFERY SEZONOWE 2V2 =================
function computeMatchDelta(ev, currentRatingsMap) {
  // Specjalny tryb: Zamknięcie Sezonu Ligi Dwójek 2v2 lub Rozliczenie Zakładu Punktowego ELO
  if (ev.mode === 'SEASON_TRANSFER' || ev.category === 'SEASON_2V2' || ev.mode === 'BET_TRANSFER' || ev.category === 'BET_ELO' || ev.mode === 'ADVENT_TRANSFER' || ev.category === 'ADVENT_2026' || ev.mode === 'SPOTIFY_TRANSFER' || ev.category === 'SPOTIFY_WRAPPED_2026') {
    return {
      winnerDelta: 0,
      loserDelta: 0,
      eloSwing: 0,
      shield: 0,
      winProb: 1.0,
      isCoop: false,
      isSeasonTransfer: (ev.mode === 'SEASON_TRANSFER' || ev.category === 'SEASON_2V2'),
      isBetTransfer: (ev.mode === 'BET_TRANSFER' || ev.category === 'BET_ELO'),
      isAdventTransfer: (ev.mode === 'ADVENT_TRANSFER' || ev.category === 'ADVENT_2026' || ev.mode === 'SPOTIFY_TRANSFER' || ev.category === 'SPOTIFY_WRAPPED_2026'),
      customDeltas: ev.customDeltas || {}
    };
  }

  const cat = CATEGORIES[ev.category] || CATEGORIES.IRL_SPORT;
  const winners = (ev.winners || []).filter(id => currentRatingsMap[id] !== undefined);
  const losers = (ev.losers || []).filter(id => currentRatingsMap[id] !== undefined);
  const totalParticipants = winners.length + losers.length;

  if (totalParticipants === 0) {
    return { winnerDelta: 0, loserDelta: 0, eloSwing: 0, shield: 0, winProb: 0.5, isCoop: true };
  }

  const synPct = (Number(appState?.multipliers?.synergyBonusPct ?? 10)) / 100;
  const synergyMultiplier = cat.isIrl ? (1 + synPct * Math.max(0, totalParticipants - 2)): 1.0;
  const shield = Math.round((cat.baseShield * synergyMultiplier + (Number(ev.aiBonus) || 0)) * 10) / 10;

  if (ev.mode === 'COOP' || losers.length === 0 || winners.length === 0) {
    const coopGain = Math.round(shield * 10) / 10;
    return {
      winnerDelta: coopGain,
      loserDelta: coopGain,
      eloSwing: 0,
      shield: coopGain,
      winProb: 1.0,
      isCoop: true
    };
  }

  const avgWinElo = winners.reduce((s, id) => s + currentRatingsMap[id], 0) / winners.length;
  const avgLoseElo = losers.reduce((s, id) => s + currentRatingsMap[id], 0) / losers.length;

  const expectedWin = 1 / (1 + Math.pow(10, (avgLoseElo - avgWinElo) / 400));
  const eloSwing = Math.round(cat.kFactor * (1 - expectedWin) * 10) / 10;

  const winnerDelta = Math.round((eloSwing + shield) * 10) / 10;
  const loserDelta = Math.round((-eloSwing + shield) * 10) / 10;

  return {
    winnerDelta,
    loserDelta,
    eloSwing,
    shield,
    winProb: expectedWin,
    avgWinElo: Math.round(avgWinElo),
    avgLoseElo: Math.round(avgLoseElo),
    isCoop: false
  };
}

let _simCacheKey = '';
let _simCacheResult = null;
let _memberMapCacheKey = '';
let _memberMapCache = new Map();

function getMemberMap() {
  const members = appState.members || [];
  const key = `${appState.lastUpdated || 0}|${members.length}`;
  if (key === _memberMapCacheKey && _memberMapCache.size === members.length) {
    return _memberMapCache;
  }
  const map = new Map();
  for (let i = 0; i < members.length; i++) {
    map.set(members[i].id, members[i]);
  }
  _memberMapCacheKey = key;
  _memberMapCache = map;
  return map;
}

function invalidateSimulationCache() {
  _simCacheKey = '';
  _simCacheResult = null;
  _memberMapCacheKey = '';
}

function runChronologicalSimulation() {
  const cacheKey = `${appState.lastUpdated || 0}|${(appState.members || []).length}|${(appState.events || []).length}`;
  if (_simCacheResult && _simCacheKey === cacheKey) {
    return _simCacheResult;
  }

  const statsMap = {};
  const ratingsMap = {};

  for (let i = 0; i < appState.members.length; i++) {
    const m = appState.members[i];
    const offset = Number(m.eloOffset) || 0;
    const initialElo = Math.round((START_ELO + offset) * 10) / 10;
    ratingsMap[m.id] = initialElo;
    statsMap[m.id] = {
      member: m,
      elo: initialElo,
      adminOffset: offset,
      wins: 0,
      losses: 0,
      coops: 0,
      skillEloNet: 0,
      betsEloNet: 0,
      creatorCommissionNet: 0,
      adventEloNet: 0,
      shieldEloNet: 0,
      season2v2Net: 0,
      irlCount: 0,
      onlineCount: 0,
      totalMinutes: 0,
      form: []
    };
  }

  const chronologicalEvents = [...appState.events].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return String(a.id).localeCompare(String(b.id));
  });

  const eventComputedMap = {};

  for (let i = 0; i < chronologicalEvents.length; i++) {
    const ev = chronologicalEvents[i];
    const calc = computeMatchDelta(ev, ratingsMap);
    eventComputedMap[ev.id] = calc;
    const cat = CATEGORIES[ev.category] || CATEGORIES.IRL_SPORT;

    if ((calc.isSeasonTransfer || calc.isBetTransfer || calc.isAdventTransfer) && (ev.customDeltas || ev.creatorCommission)) {
      for (const [pid, rawDelta] of Object.entries(ev.customDeltas || {})) {
        const delta = Math.round((Number(rawDelta) || 0) * 10) / 10;
        const st = statsMap[pid];
        if (st !== undefined) {
          ratingsMap[pid] = Math.round((ratingsMap[pid] + delta) * 10) / 10;
          st.elo = ratingsMap[pid];
          if (calc.isBetTransfer) {
            st.betsEloNet = Math.round((st.betsEloNet + delta) * 10) / 10;
            if (delta > 0) { st.wins += 1; st.form.push('W'); }
            else if (delta < 0) { st.losses += 1; st.form.push('L'); }
          } else if (calc.isAdventTransfer) {
            st.adventEloNet = Math.round(((st.adventEloNet || 0) + delta) * 10) / 10;
          } else {
            st.season2v2Net = Math.round((st.season2v2Net + delta) * 10) / 10;
            st.onlineCount += 1;
            if (delta > 0) st.form.push('W');
            else if (delta < 0) st.form.push('L');
            else st.form.push('C');
          }
        }
      }
      // Prowizja twórcy zakładu: doliczana osobno do PC i betsEloNet, BEZ zmiany wins/losses/form
      if (calc.isBetTransfer && ev.creatorCommission && ev.creatorCommission.memberId) {
        const commPid = String(ev.creatorCommission.memberId);
        const commSt = statsMap[commPid];
        const commAmt = Math.round((Number(ev.creatorCommission.amount) || 0) * 10) / 10;
        if (commSt !== undefined && commAmt > 0) {
          ratingsMap[commPid] = Math.round((ratingsMap[commPid] + commAmt) * 10) / 10;
          commSt.elo = ratingsMap[commPid];
          commSt.betsEloNet = Math.round((commSt.betsEloNet + commAmt) * 10) / 10;
          commSt.creatorCommissionNet = Math.round(((commSt.creatorCommissionNet || 0) + commAmt) * 10) / 10;
        }
      }
      continue;
    }

    const winners = (ev.winners || []).filter(id => statsMap[id]);
    const losers = (ev.losers || []).filter(id => statsMap[id]);

    const doubleWinSet = new Set(Array.isArray(ev.doubleWinPlayerIds) ? ev.doubleWinPlayerIds : []);
    if (calc.isCoop) {
      const allP = winners.concat(losers);
      for (let j = 0; j < allP.length; j++) {
        const pid = allP[j];
        const is2x = doubleWinSet.has(pid) && calc.winnerDelta > 0;
        const appliedDelta = is2x ? Math.round(calc.winnerDelta * 2 * 10) / 10 : calc.winnerDelta;
        ratingsMap[pid] = Math.round((ratingsMap[pid] + appliedDelta) * 10) / 10;
        const st = statsMap[pid];
        st.elo = ratingsMap[pid];
        st.coops += 1;
        st.shieldEloNet += calc.shield;
        if (is2x) st.adventEloNet = Math.round(((st.adventEloNet || 0) + calc.winnerDelta) * 10) / 10;
        if (cat.isIrl) st.irlCount += 1; else st.onlineCount += 1;
        st.totalMinutes += Number(ev.duration) || 0;
        st.form.push('C');
      }
    } else {
      for (let j = 0; j < winners.length; j++) {
        const pid = winners[j];
        const is2x = doubleWinSet.has(pid) && calc.winnerDelta > 0;
        const appliedDelta = is2x ? Math.round(calc.winnerDelta * 2 * 10) / 10 : calc.winnerDelta;
        ratingsMap[pid] = Math.round((ratingsMap[pid] + appliedDelta) * 10) / 10;
        const st = statsMap[pid];
        st.elo = ratingsMap[pid];
        st.wins += 1;
        st.skillEloNet += calc.eloSwing;
        st.shieldEloNet += calc.shield;
        if (is2x) st.adventEloNet = Math.round(((st.adventEloNet || 0) + calc.winnerDelta) * 10) / 10;
        if (cat.isIrl) st.irlCount += 1; else st.onlineCount += 1;
        st.totalMinutes += Number(ev.duration) || 0;
        st.form.push('W');
      }
      for (let j = 0; j < losers.length; j++) {
        const pid = losers[j];
        ratingsMap[pid] = Math.round((ratingsMap[pid] + calc.loserDelta) * 10) / 10;
        const st = statsMap[pid];
        st.elo = ratingsMap[pid];
        st.losses += 1;
        st.skillEloNet -= calc.eloSwing;
        st.shieldEloNet += calc.shield;
        if (cat.isIrl) st.irlCount += 1; else st.onlineCount += 1;
        st.totalMinutes += Number(ev.duration) || 0;
        st.form.push('L');
      }
    }
  }

  const sortedLeaderboard = Object.values(statsMap).sort((a, b) => b.elo - a.elo || b.wins - a.wins);
  _simCacheKey = cacheKey;
  _simCacheResult = { sortedLeaderboard, ratingsMap, eventComputedMap };
  return _simCacheResult;
}

// ================= PODGLĄD KALKULATORA ELO W FORMULARZU GŁÓWNYM =================
function recalculatePreview() {
  const { ratingsMap } = runChronologicalSimulation();
  const catKey = document.getElementById('evCategory').value;
  const mode = document.getElementById('evMode').value;
  const aiBonus = Number(document.getElementById('evAiBonus').value) || 0;

  const winners = Object.keys(participantRoles).filter(id => participantRoles[id] === 'WIN' || participantRoles[id] === 'COOP');
  const losers = Object.keys(participantRoles).filter(id => participantRoles[id] === 'LOSE');

  const sim = computeMatchDelta({ category: catKey, mode, aiBonus, winners, losers }, ratingsMap);

  const winDeltaEl = document.getElementById('previewWinnersDelta');
  const loseDeltaEl = document.getElementById('previewLosersDelta');
  const winSubEl = document.getElementById('previewWinnersSub');
  const loseSubEl = document.getElementById('previewLosersSub');
  const probBadge = document.getElementById('eloWinProbBadge');
  const avgNetEl = document.getElementById('avgNetGainText');

  if (sim.isCoop) {
    probBadge.textContent = 'Tryb Kooperacji / Wszyscy zyskują';
    winDeltaEl.textContent = `+${sim.winnerDelta.toFixed(1)} PC`;
    winSubEl.textContent = `Tarcza Aktywności (+${sim.shield.toFixed(1)})`;
    loseDeltaEl.textContent = `Brak przegranych`;
    loseDeltaEl.className = 'text-base font-bold text-zinc-400 mt-1';
    loseSubEl.textContent = 'Każdy obecny dostaje bonus';
    avgNetEl.textContent = `+${sim.shield.toFixed(1)} PC`;
  } else {
    const winPct = Math.round(sim.winProb * 100);
    probBadge.textContent = `Śr. PC: ${sim.avgWinElo} vs ${sim.avgLoseElo} (${winPct}%)`;

    winDeltaEl.textContent = `+${sim.winnerDelta.toFixed(1)} PC`;
    winSubEl.textContent = `+${sim.eloSwing.toFixed(1)} (Mecz) + ${sim.shield.toFixed(1)} (Tarcza)`;

    const loseSign = sim.loserDelta >= 0 ? '+': '';
    loseDeltaEl.textContent = `${loseSign}${sim.loserDelta.toFixed(1)} PC`;
    loseDeltaEl.className = sim.loserDelta >= 0
      ? 'text-xl font-extrabold text-amber-400 mt-0.5 font-mono'
     : 'text-xl font-extrabold text-rose-400 mt-0.5 font-mono';
    loseSubEl.textContent = `-${sim.eloSwing.toFixed(1)} (Strata) + ${sim.shield.toFixed(1)} (Tarcza)`;

    avgNetEl.textContent = `+${sim.shield.toFixed(1)} PC`;
  }
}

function handleModeChange() {
  const mode = document.getElementById('evMode').value;
  Object.keys(participantRoles).forEach(id => {
    if (mode === 'COOP') participantRoles[id] = 'COOP';
    else if (participantRoles[id] === 'COOP') participantRoles[id] = 'WIN';
  });
  renderParticipantsSelector();
  recalculatePreview();
}

function cycleParticipantRole(memberId) {
  const mode = document.getElementById('evMode').value;
  const current = participantRoles[memberId];

  if (mode === 'COOP') {
    if (current) delete participantRoles[memberId];
    else participantRoles[memberId] = 'COOP';
  } else {
    if (!current) participantRoles[memberId] = 'WIN';
    else if (current === 'WIN') participantRoles[memberId] = 'LOSE';
    else delete participantRoles[memberId];
  }
  renderParticipantsSelector();
  recalculatePreview();
}

function clearParticipantRoles() {
  participantRoles = {};
  renderParticipantsSelector();
  recalculatePreview();
}

function renderParticipantsSelector() {
  const container = document.getElementById('participantsSelector');
  const { ratingsMap } = runChronologicalSimulation();

  if (appState.members.length === 0) {
    container.innerHTML = `<span class="text-xs text-zinc-500 py-2">Brak osób w ekipie – dodaj kogoś poniżej!</span>`;
    return;
  }

  container.innerHTML = appState.members.map(m => {
    const role = participantRoles[m.id];
    const elo = Math.round(ratingsMap[m.id] || START_ELO);
    let styleClass = 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600';
    let badgeIcon = '';

    if (role === 'WIN') {
      styleClass = 'role-win';
      badgeIcon = 'Wygrany';
    } else if (role === 'LOSE') {
      styleClass = 'role-lose';
      badgeIcon = 'Przegrany';
    } else if (role === 'COOP') {
      styleClass = 'role-coop';
      badgeIcon = 'Obecny';
    }

    return `
      <button type="button" onclick="cycleParticipantRole('${m.id}')"
        class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 ${styleClass}">
        <span class="w-2 h-2 rounded-full" style="background:${m.color}"></span>
        <span>${escapeHtml(m.name)}</span>
        <span class="text-[10px] opacity-80 font-mono">(${elo})</span>
        ${hasArmedAdventItem(m.id, 'DOUBLE_WIN') ? `<span class="text-[9px] font-mono font-extrabold px-1 rounded bg-emerald-500/25 text-emerald-300 border border-emerald-500/40" title="Aktywny mnożnik 2x na 2 kolejne gry/zakłady">2x (${getArmedDoubleWinChargesText(m.id)})</span>` : ''}
        ${badgeIcon ? `<span class="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-black/25">${badgeIcon}</span>`: ''}
      </button>
    `;
  }).join('');
}

// ================= ZARZĄDZANIE CZŁONKAMI EKIPY =================
async function addMemberCore(name, role = 'Gracz Ekipy', alias2v2 = '') {
  const cleanName = (name || '').trim();
  if (!cleanName) return null;
  await ensureFreshStateBeforeWrite();

  const exists = appState.members.find(m => m.name.toLowerCase() === cleanName.toLowerCase());
  if (exists) {
    showToast(`Osoba "${cleanName}" już znajduje się w Ekipie!`, 'warn');
    return exists;
  }

  const newMember = {
    id: 'm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    name: cleanName,
    role: (role || 'Gracz Ekipy').trim(),
    alias2v2: (alias2v2 || '').trim(),
    color: AVATAR_COLORS[appState.members.length % AVATAR_COLORS.length]
  };

  appState.members.push(newMember);
  const mode = document.getElementById('evMode').value;
  participantRoles[newMember.id] = mode === 'COOP' ? 'COOP': 'WIN';
  await persistState();
  renderAll();
  showToast(`Dodano gracza "${cleanName}" do Ekipy!`, 'success');
  return newMember;
}

async function quickAddMember() {
  const input = document.getElementById('quickMemberInput');
  const added = await addMemberCore(input.value, 'Gracz Ekipy');
  if (added) input.value = '';
}

async function handleAddMemberTab(e) {
  e.preventDefault();
  const nameInput = document.getElementById('newMemberNameInput');
  const roleInput = document.getElementById('newMemberRoleInput');
  const aliasInput = document.getElementById('newMemberAliasInput');
  const added = await addMemberCore(nameInput.value, roleInput.value || 'Gracz Ekipy', aliasInput.value || '');
  if (added) {
    nameInput.value = '';
    roleInput.value = '';
    aliasInput.value = '';
  }
}

function removeMember(memberId) {
  const member = appState.members.find(m => m.id === memberId);
  if (!member) return;

  askConfirmation(
    'Usuwanie gracza z Ekipy',
    `Czy na pewno chcesz usunąć gracza "${member.name}"? Historia Głównego Rankingu ELO zostanie automatycznie przeliczona.`,
    async () => {
      await ensureFreshStateBeforeWrite();
      appState.members = appState.members.filter(m => m.id !== memberId);
      delete participantRoles[memberId];

      appState.events = appState.events
        .map(ev => {
          const nextCustom = { ...(ev.customDeltas || {}) };
          delete nextCustom[memberId];
          return {
            ...ev,
            winners: (ev.winners || []).filter(id => id !== memberId),
            losers: (ev.losers || []).filter(id => id !== memberId),
            customDeltas: nextCustom
          };
        })
        .filter(ev => {
          if (ev.mode === 'SEASON_TRANSFER') return Object.keys(ev.customDeltas || {}).length > 0;
          return (ev.winners.length + ev.losers.length) > 0;
        });

      await persistState();
      renderAll();
      showToast(`Usunięto gracza "${member.name}".`, 'info');
    }
 );
}

function openEditMemberModal(memberId) {
  const member = appState.members.find(m => m.id === memberId);
  if (!member) return;
  document.getElementById('editMemberId').value = member.id;
  document.getElementById('editMemberName').value = member.name;
  document.getElementById('editMemberRole').value = member.role || '';
  document.getElementById('editMemberAlias').value = member.alias2v2 || '';
  document.getElementById('editMemberModal').classList.remove('hidden');
}

function closeEditMemberModal() {
  document.getElementById('editMemberModal').classList.add('hidden');
}

async function saveEditMember() {
  await ensureFreshStateBeforeWrite();
  const memberId = document.getElementById('editMemberId').value;
  const member = appState.members.find(m => m.id === memberId);
  if (!member) return;

  const newName = document.getElementById('editMemberName').value.trim();
  if (!newName) {
    showToast('Imię gracza nie może być puste!', 'error');
    return;
  }
  member.name = newName;
  member.role = document.getElementById('editMemberRole').value.trim() || 'Gracz Ekipy';
  member.alias2v2 = document.getElementById('editMemberAlias').value.trim();

  closeEditMemberModal();
  await persistState();
  renderAll();
  showToast('Zaktualizowano profil gracza!', 'success');
}

// ================= ZAPISYWANIE I USUWANIE MECZÓW GŁÓWNEGO RANKINGU =================
async function handleSaveEvent(e) {
  e.preventDefault();
  const mode = document.getElementById('evMode').value;
  const winners = Object.keys(participantRoles).filter(id => participantRoles[id] === 'WIN' || participantRoles[id] === 'COOP');
  const losers = Object.keys(participantRoles).filter(id => participantRoles[id] === 'LOSE');

  if (winners.length === 0 && losers.length === 0) {
    showToast('Zaznacz uczestników wydarzenia!', 'warn');
    return;
  }

  if (mode === 'VERSUS' && (winners.length === 0 || losers.length === 0)) {
    showToast('W trybie Rywalizacji wskaż minimum 1 Wygranego i 1 Przegranego (lub wybierz Kooperację)!', 'warn');
    return;
  }

  const newEvent = {
    id: 'ev_' + Date.now(),
    title: document.getElementById('evTitle').value.trim(),
    category: document.getElementById('evCategory').value,
    mode,
    date: document.getElementById('evDate').value,
    duration: Number(document.getElementById('evDuration').value) || 90,
    aiBonus: Number(document.getElementById('evAiBonus').value) || 0,
    winners,
    losers: mode === 'COOP' ? []: losers,
    comment: document.getElementById('evComment').value.trim() || 'Zarejestrowano wynik w systemie ELO.'
  };

  await ensureFreshStateBeforeWrite();
  const { ratingsMap: freshRatings } = runChronologicalSimulation();
  const simCheck = computeMatchDelta(newEvent, freshRatings);
  const doubleWinIds = [];
  const doubleWinNotes = [];

  const matchWinners = mode === 'COOP' ? [...winners, ...losers] : winners;
  const matchLosers = mode === 'COOP' ? [] : losers;

  matchWinners.forEach(pid => {
    if (!hasArmedAdventItem(pid, 'DOUBLE_WIN')) return;
    const mObj = appState.members.find(x => x.id === pid);
    const pName = mObj ? mObj.name : 'Gracz';
    if (simCheck.winnerDelta > 0) {
      const doubledVal = (simCheck.winnerDelta * 2).toFixed(1);
      const consumed = consumeArmedDoubleWin(pid, `Podwojono wygraną w meczu: ${newEvent.title} (+${doubledVal} PC)`);
      if (consumed) {
        doubleWinIds.push(pid);
        const remTxt = getArmedDoubleWinChargesText(pid);
        doubleWinNotes.push(`${pName}: +${doubledVal} PC${remTxt ? ` (pozostało ${remTxt})` : ' (zużyto 2/2)'}`);
        appState.advent2026.feed.unshift({
          id: 'af_' + Date.now() + '_' + pid,
          memberId: pid,
          memberName: pName,
          day: new Date().getDate(),
          rewardName: `2x PC w meczu "${newEvent.title}" (+${doubledVal} PC)`,
          action: 'USED',
          timestamp: formatNowTimestamp()
        });
      }
    } else {
      const consumed = consumeArmedDoubleWin(pid, `Spalono ładunek w meczu: ${newEvent.title} (${simCheck.winnerDelta.toFixed(1)} PC)`);
      if (consumed) {
        const remTxt = getArmedDoubleWinChargesText(pid);
        doubleWinNotes.push(`${pName}: spalono ładunek${remTxt ? ` (pozostało ${remTxt})` : ' (zużyto 2/2)'}`);
      }
    }
  });

  matchLosers.forEach(pid => {
    if (!hasArmedAdventItem(pid, 'DOUBLE_WIN')) return;
    const mObj = appState.members.find(x => x.id === pid);
    const pName = mObj ? mObj.name : 'Gracz';
    const consumed = consumeArmedDoubleWin(pid, `Spalono ładunek przy przegranej w meczu: ${newEvent.title}`);
    if (consumed) {
      const remTxt = getArmedDoubleWinChargesText(pid);
      doubleWinNotes.push(`${pName}: spalono ładunek przy porażce${remTxt ? ` (pozostało ${remTxt})` : ' (zużyto 2/2)'}`);
      appState.advent2026.feed.unshift({
        id: 'af_' + Date.now() + '_' + pid,
        memberId: pid,
        memberName: pName,
        day: new Date().getDate(),
        rewardName: `Spalono ładunek 2x przy porażce w "${newEvent.title}"`,
        action: 'USED',
        timestamp: formatNowTimestamp()
      });
    }
  });

  if (doubleWinIds.length > 0) {
    newEvent.doubleWinPlayerIds = doubleWinIds;
  }
  if (doubleWinNotes.length > 0) {
    newEvent.comment = `${newEvent.comment} [Mnożnik 2x: ${doubleWinNotes.join('; ')}]`;
    appState.advent2026.feed = appState.advent2026.feed.slice(0, 60);
  }

  appState.events.unshift(newEvent);
  await persistState();

  document.getElementById('evTitle').value = '';
  document.getElementById('evAiBonus').value = '0';
  document.getElementById('evComment').value = '';
  document.getElementById('aiPromptInput').value = '';

  renderAll();
  showToast('Zapisano wydarzenie i przeliczono Punkty Chwały (PC)!', 'success');
  sendDiscordWebhookNotification(`Nowe spotkanie: ${newEvent.title}`, `${newEvent.comment || ''}`, 0x6366f1);
}

function deleteEvent(eventId) {
  askConfirmation(
    'Usuwanie wpisu z historii ELO',
    'Czy na pewno chcesz usunąć to wydarzenie z historii? Cały Główny Ranking ELO zostanie natychmiast przeliczony na nowo.',
    async () => {
      await ensureFreshStateBeforeWrite();
      appState.events = appState.events.filter(ev => ev.id !== eventId);
      await persistState();
      renderAll();
      showToast('Usunięto wydarzenie i przeliczono ranking.', 'info');
    }
 );
}



// ================= SĘDZIA AI (GŁÓWNY RANKING) =================
async function analyzeWithAI() {
  const rawText = document.getElementById('aiPromptInput').value.trim();
  if (!rawText) {
    showToast('Wpisz krótki opis meczu (kto grał i kto wygrał)!', 'warn');
    return;
  }

  const btn = document.getElementById('aiAnalyzeBtn');
  const orig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Sędzia analizuje wynik...</span>';

  try {
    if (appConfig.geminiKey && appConfig.geminiKey.trim().length > 10) {
      await runGeminiEloJudge(rawText);
    } else {
      runLocalEloHeuristicJudge(rawText);
    }
    showToast('Sędzia AI rozstrzygnął składy i parametry meczu!', 'success');
  } catch (err) {
    console.warn('Fallback do lokalnego parsera:', err);
    runLocalEloHeuristicJudge(rawText);
    showToast('Użyto lokalnego Sędziego AI.', 'info');
  } finally {
    btn.disabled = false;
    btn.innerHTML = orig;
    recalculatePreview();
  }
}

async function runGeminiEloJudge(text) {
  const memberNames = appState.members.map(m => `${m.name}${m.alias2v2 ? ` (${m.alias2v2})`: ''}`).join(', ');
  const preWinners = Object.keys(participantRoles).filter(id => participantRoles[id] === 'WIN').map(id => appState.members.find(m => m.id === id)?.name).filter(Boolean);
  const preLosers = Object.keys(participantRoles).filter(id => participantRoles[id] === 'LOSE').map(id => appState.members.find(m => m.id === id)?.name).filter(Boolean);
  const preCoop = Object.keys(participantRoles).filter(id => participantRoles[id] === 'COOP').map(id => appState.members.find(m => m.id === id)?.name).filter(Boolean);

  const prompt = `Jesteś Sędzią Głównego Rankingu (Punkty Chwały – PC) dla grupy znajomych.
WAŻNE: Główny Ranking używa wyłącznie PUNKTÓW CHWAŁY (PC), a NIE punktów ELO z Ligi 2v2!
Lista członków ekipy w Głównym Rankingu: [${memberNames}].
Już zaznaczeni ręcznie przez użytkownika w formularzu poniżej: Wygrani=[${preWinners.join(', ')}], Przegrani=[${preLosers.join(', ')}], Obecni=[${preCoop.join(', ')}].
Opis wydarzenia: "${text}".
WAŻNA ZASADA: Jeśli użytkownik już zaznaczył poniżej osoby biorące udział i kto wygrał, a w tekście napisał tylko co robili (np. "byliśmy na kręglach"), ZACHOWAJ zaznaczonych wygranych i przegranych oraz tryb "VERSUS"! Jeśli zaznaczył np. 3 osoby, a w tekście dopisał kto wygrał, przypisz zwycięzcę do winnersNames, a pozostałych zaznaczonych do losersNames.
Zwróć WYŁĄCZNIE czysty JSON:
{
  "title": "Krótka nazwa meczu/aktywności",
  "category": "IRL_SPORT" | "ONLINE_GAMING" | "IRL_CHILL" | "IRL_TRIP",
  "mode": "VERSUS" | "COOP",
  "duration": int_minuty,
  "aiBonus": int_od_-5_do_15_za_pogode_zaangazowanie_lub_organizacje,
  "winnersNames": ["ImięWygranego1"],
  "losersNames": ["ImięPrzegranego1"],
  "comment": "Krótki komentarz sportowy po polsku (1 zdanie)"
}`;

  const data = await callGeminiWithFallback(appConfig.geminiKey.trim(), {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json' }
  });
  const parsed = parseJsonFromGeminiText(extractTextFromGeminiData(data));
  applyJudgeToForm(parsed);
}

function runLocalEloHeuristicJudge(text) {
  const lower = text.toLowerCase();
  let category = 'IRL_SPORT';
  if (/(lol|2v2|cs|valorant|discord|online|komp|custom)/.test(lower)) category = 'ONLINE_GAMING';
  else if (/(wyjazd|góry|mazury|weekend|wypad|namiot)/.test(lower)) category = 'IRL_TRIP';
  else if (/(kręgl|kregl|bilard|dart|grill|piwo|pizza|plansz|kino|chill|ognisko)/.test(lower)) category = 'IRL_CHILL';

  let duration = category === 'ONLINE_GAMING' ? 60: 120;
  const hourMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(h|godz)/);
  if (hourMatch) duration = Math.round(parseFloat(hourMatch[1].replace(',', '.')) * 60);

  const existingWinIds = Object.keys(participantRoles).filter(id => participantRoles[id] === 'WIN');
  const existingLoseIds = Object.keys(participantRoles).filter(id => participantRoles[id] === 'LOSE');
  const existingAllIds = Object.keys(participantRoles);

  const findMembersInText = (segment) => {
    const segLow = (segment || '').toLowerCase();
    const found = [];
    appState.members.forEach(m => {
      const stem = m.name.toLowerCase().slice(0, Math.max(3, m.name.length - 1));
      const aliasLow = (m.alias2v2 || '').toLowerCase();
      if (segLow.includes(stem) || (aliasLow && segLow.includes(aliasLow))) found.push(m.id);
    });
    return found;
  };

  let mode = document.getElementById('evMode').value || 'VERSUS';
  let winnersIds = [];
  let losersIds = [];
  const textDetected = findMembersInText(text);

  // Gdy użytkownik zaznaczył już ręcznie skład na dole, a w polu AI wpisał tylko opis (np. "byliśmy na kręglach")
  if (existingWinIds.length > 0 && existingLoseIds.length > 0 && textDetected.length === 0) {
    mode = 'VERSUS';
    winnersIds = existingWinIds;
    losersIds = existingLoseIds;
  } else if (existingAllIds.length >= 2 && textDetected.length >= 1 && textDetected.length < existingAllIds.length && /(wygra|1 miejsce|pierwsz|najlepsz|zwycięż)/i.test(lower)) {
    // Np. zaznaczono 3 osoby A, B, C na dole, a w tekście napisano "wygrał C"
    mode = 'VERSUS';
    winnersIds = textDetected;
    losersIds = existingAllIds.filter(id => !winnersIds.includes(id));
  } else if (/(wygra|pokona|ogra|przegra|vs|\d+:\d+)/i.test(lower)) {
    const vsSplit = text.split(/ (?:z|ze|vs|przeciwko) /i);
    if (vsSplit.length >= 2) {
      winnersIds = findMembersInText(vsSplit[0]);
      losersIds = findMembersInText(vsSplit.slice(1).join(' ')).filter(id => !winnersIds.includes(id));
      mode = 'VERSUS';
    }
  }

  if (winnersIds.length === 0 && losersIds.length === 0) {
    if (existingAllIds.length > 0) {
      winnersIds = existingWinIds.length > 0 ? existingWinIds: existingAllIds;
      losersIds = existingLoseIds;
      mode = existingLoseIds.length > 0 ? 'VERSUS': (existingWinIds.length > 0 ? mode: 'COOP');
    } else if (textDetected.length > 0) {
      if (category === 'IRL_CHILL' || category === 'IRL_TRIP' || textDetected.length < 2) {
        mode = 'COOP';
        winnersIds = textDetected;
        losersIds = [];
      } else {
        mode = 'VERSUS';
        const half = Math.ceil(textDetected.length / 2);
        winnersIds = textDetected.slice(0, half);
        losersIds = textDetected.slice(half);
      }
    }
  }

  let aiBonus = 0;
  if (/(deszcz|ulew|śnieg|mróz)/.test(lower)) aiBonus += 4;
  if (/(transport|ogarnął|kierowc)/.test(lower)) aiBonus += 3;

  applyJudgeToForm({
    title: text.length > 55 ? text.slice(0, 55).trim() + '...': text,
    category,
    mode,
    duration,
    aiBonus,
    winnersIds,
    losersIds,
    comment: `Sędzia AI: Rozpoznano ${mode === 'VERSUS' ? 'pojedynek ELO': 'wspólne wyjście'} (${CATEGORIES[category].label}).`
  });
}

function applyJudgeToForm(res) {
  const titleEl = document.getElementById('evTitle');
  if (res.title && !titleEl.value.trim()) titleEl.value = res.title;
  else if (res.title) titleEl.value = res.title;

  if (res.category && CATEGORIES[res.category]) document.getElementById('evCategory').value = res.category;
  if (res.duration) document.getElementById('evDuration').value = res.duration;
  if (typeof res.aiBonus === 'number') document.getElementById('evAiBonus').value = res.aiBonus;
  const commentEl = document.getElementById('evComment');
  if (res.comment && !commentEl.value.trim()) commentEl.value = res.comment;
  else if (res.comment) commentEl.value = res.comment;

  const existingWinIds = Object.keys(participantRoles).filter(id => participantRoles[id] === 'WIN');
  const existingLoseIds = Object.keys(participantRoles).filter(id => participantRoles[id] === 'LOSE');
  const existingAllIds = Object.keys(participantRoles);

  const matchName = (name) => {
    const clean = String(name).toLowerCase().trim();
    if (!clean) return null;
    return appState.members.find(m =>
      m.name.toLowerCase() === clean ||
      m.name.toLowerCase().includes(clean.slice(0, Math.max(3, clean.length - 1))) ||
      (m.alias2v2 && m.alias2v2.toLowerCase() === clean)
   );
  };

  let resolvedWinIds = [];
  let resolvedLoseIds = [];

  if (Array.isArray(res.winnersIds) && res.winnersIds.length > 0) {
    resolvedWinIds = res.winnersIds;
  } else if (Array.isArray(res.winnersNames) && res.winnersNames.length > 0) {
    res.winnersNames.forEach(n => { const m = matchName(n); if (m) resolvedWinIds.push(m.id); });
  }

  if (Array.isArray(res.losersIds) && res.losersIds.length > 0) {
    resolvedLoseIds = res.losersIds;
  } else if (Array.isArray(res.losersNames) && res.losersNames.length > 0) {
    res.losersNames.forEach(n => { const m = matchName(n); if (m && !resolvedWinIds.includes(m.id)) resolvedLoseIds.push(m.id); });
  }

  // Jeżeli użytkownik miał zaznaczonych np. 3 graczy [A, B, C], a AI wykryło tylko zwycięzcę [C], to A i B automatycznie stają się przegranymi!
  if (resolvedWinIds.length > 0 && resolvedLoseIds.length === 0 && existingAllIds.length >= 2) {
    const remaining = existingAllIds.filter(id => !resolvedWinIds.includes(id));
    if (remaining.length > 0) {
      resolvedLoseIds = remaining;
      res.mode = 'VERSUS';
    }
  }

  // Nadpisujemy participantRoles tylko wtedy, gdy faktycznie ustalono nowych graczy; w przeciwnym razie zachowujemy 100% tego, co użytkownik wyklikał na dole!
  if (resolvedWinIds.length > 0 && resolvedLoseIds.length > 0) {
    participantRoles = {};
    document.getElementById('evMode').value = 'VERSUS';
    resolvedWinIds.forEach(id => { participantRoles[id] = 'WIN'; });
    resolvedLoseIds.forEach(id => { if (!participantRoles[id]) participantRoles[id] = 'LOSE'; });
  } else if (existingWinIds.length > 0 && existingLoseIds.length > 0) {
    // Użytkownik już sam zaznaczył na dole Wygranych i Przegranych (np. A, B i wygraną C) – zachowujemy ich bez zmian!
    document.getElementById('evMode').value = 'VERSUS';
  } else if (resolvedWinIds.length > 0 && existingAllIds.length === 0) {
    participantRoles = {};
    const finalMode = res.mode || 'COOP';
    document.getElementById('evMode').value = finalMode;
    resolvedWinIds.forEach(id => { participantRoles[id] = finalMode === 'COOP' ? 'COOP': 'WIN'; });
  }

  renderParticipantsSelector();
}



// ================= RENDEROWANIE CAŁEGO WIDOKU =================
let currentActiveTab = 'dashboard';

function updateNavBadgesOnly() {
  const navCount = document.getElementById('navMemberCount');
  if (navCount) navCount.textContent = appState.members.length;
  const sNum = appState.league2v2.seasonNumber || 1;
  const navSeason = document.getElementById('navSeasonBadge');
  if (navSeason) navSeason.textContent = `S${sNum}`;
  const leagueSeason = document.getElementById('leagueSeasonHeaderBadge');
  if (leagueSeason) leagueSeason.textContent = `SEZON #${sNum}`;

  const totalOpen = (appState.bets || []).filter(b => b.status === 'ACTIVE').length +
                    (appState.markets || []).filter(m => m.status === 'ACTIVE').length;
  const navBets = document.getElementById('navBetsBadge');
  if (navBets) navBets.textContent = totalOpen;
  const dashBets = document.getElementById('dashBetsBadge');
  if (dashBets) dashBets.textContent = totalOpen;

  const activeId = getAdventActiveMemberId();
  const openedCnt = getOpenedAdventDaysCount(activeId);
  const navAdvent = document.getElementById('navAdventBadge');
  if (navAdvent) {
    navAdvent.textContent = `${openedCnt}/24`;
    navAdvent.className = openedCnt >= 24
      ? 'text-[10px] px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-300 border border-amber-400/60 font-mono font-bold'
      : 'text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono';
  }
  const unusedItemsCnt = getPlayerInventory(activeId).filter(it => it && !it.used).length;
  const navInv = document.getElementById('navInventoryBadge');
  if (navInv) navInv.textContent = unusedItemsCnt;


}

function renderAll() {
  applyMultipliersToRuntime(appState.multipliers);
  renderMyIdentitySelectors();
  updateNavBadgesOnly();

  const simData = runChronologicalSimulation();

  if (isWidgetModeActive) {
    renderWidgetView(simData.sortedLeaderboard);
    return;
  }

  if (currentActiveTab === 'dashboard') {
    renderParticipantsSelector();
    recalculatePreview();
    renderMemberFilterDropdown();
    renderLeaderboard(simData.sortedLeaderboard, simData);
    renderEventsLog(simData.eventComputedMap);
  } else if (currentActiveTab === 'bets') {
    renderActiveBetsSection(simData.ratingsMap);
  } else if (currentActiveTab === 'league2v2') {
    renderLeague2v2Tab();
  } else if (currentActiveTab === 'inventory') {
    renderInventoryTab();
  } else if (currentActiveTab === 'advent') {
    renderAdventCalendarTab();
  } else if (currentActiveTab === 'wrapped') {
    renderWrappedStats(simData.sortedLeaderboard);
  } else if (currentActiveTab === 'config') {
    renderMembersManagementTab(simData.sortedLeaderboard);
    renderSettingsBadgeSelector(null, simData);
  }

  const adminOpen = !document.getElementById('adminEditorModal')?.classList.contains('hidden');
  if (adminOpen) renderAdminBetsManager();
}



function renderMemberFilterDropdown() {
  const sel = document.getElementById('filterMember');
  const current = sel.value || 'ALL';
  sel.innerHTML = `<option value="ALL">Wszyscy gracze (${appState.members.length})</option>` +
    appState.members.map(m => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join('');
  sel.value = appState.members.some(m => m.id === current) ? current: 'ALL';
}

const RANK_TIERS = [
  { min: 1550, name: 'Challenger', dot: 'bg-amber-400', cls: 'bg-amber-500/10 text-amber-300 border-amber-500/30 font-bold' },
  { min: 1400, name: 'Grandmaster', dot: 'bg-rose-400', cls: 'bg-rose-500/10 text-rose-300 border-rose-500/30 font-bold' },
  { min: 1300, name: 'Master', dot: 'bg-purple-400', cls: 'bg-purple-500/10 text-purple-300 border-purple-500/30 font-semibold' },
  { min: 1210, name: 'Diamond', dot: 'bg-sky-400', cls: 'bg-sky-500/10 text-sky-300 border-sky-500/30 font-semibold' },
  { min: 1130, name: 'Emerald', dot: 'bg-emerald-400', cls: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 font-semibold' },
  { min: 1060, name: 'Platinum', dot: 'bg-teal-400', cls: 'bg-teal-500/10 text-teal-300 border-teal-500/30 font-semibold' },
  { min: 1000, name: 'Gold', dot: 'bg-yellow-400', cls: 'bg-yellow-500/10 text-yellow-300 border-yellow-500/30 font-semibold' },
  { min: 960,  name: 'Silver', dot: 'bg-zinc-300', cls: 'bg-zinc-800 text-zinc-300 border-zinc-700 font-medium' },
  { min: 900,  name: 'Bronze', dot: 'bg-orange-400', cls: 'bg-orange-950/60 text-orange-300 border-orange-800/60 font-medium' },
  { min: -9999, name: 'Iron', dot: 'bg-stone-500', cls: 'bg-zinc-900 text-zinc-400 border-zinc-800 font-medium' }
];

function getRankTierBadge(elo) {
  const val = Number(elo) || 1000;
  let tierIdx = RANK_TIERS.findIndex(t => val >= t.min);
  if (tierIdx === -1) tierIdx = RANK_TIERS.length - 1;
  const tier = RANK_TIERS[tierIdx];
  const nextTier = tierIdx > 0 ? RANK_TIERS[tierIdx - 1]: null;
  const tooltip = nextTier
    ? `Ranga: ${tier.name} • Do rangi ${nextTier.name} (${nextTier.min} PC) brakuje: ${(nextTier.min - val).toFixed(1)} PC`
   : `Najwyższa ranga w lidze (${tier.name} 1550+ PC)`;
  return `<span title="${tooltip}" class="text-[10px] px-1.5 py-0.5 rounded border cursor-help inline-flex items-center gap-1 ${tier.cls}"><span class="w-1.5 h-1.5 rounded-full ${tier.dot}"></span>${tier.name}</span>`;
}

function renderLeaderboard(rows, simData = null) {
  const tbody = document.getElementById('leaderboardBody');
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-zinc-500">Brak graczy w ekipie. Dodaj kogoś w zakładce "Ekipa"!</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((row, idx) => {
    const medal = idx === 0 ? '<span class="text-amber-400 font-mono">01</span>': idx === 1 ? '<span class="text-zinc-300 font-mono">02</span>': idx === 2 ? '<span class="text-orange-400 font-mono">03</span>': `<span class="text-zinc-500 font-mono">${String(idx + 1).padStart(2, '0')}</span>`;
    const totalCompetitive = row.wins + row.losses;
    const winRate = totalCompetitive > 0 ? Math.round((row.wins / totalCompetitive) * 100) + '%': '—';
    const diffFromStart = Math.round((row.elo - START_ELO) * 10) / 10;
    const diffStr = diffFromStart >= 0 ? `+${diffFromStart.toFixed(1)}`: `${diffFromStart.toFixed(1)}`;
    const muscleNet = Math.round((row.skillEloNet + row.season2v2Net) * 10) / 10;
    const muscleSign = muscleNet >= 0 ? '+': '';
    const betsNet = Math.round((row.betsEloNet || 0) * 10) / 10;
    const betsSign = betsNet >= 0 ? '+': '';
    const skillSign = row.skillEloNet >= 0 ? '+': '';
    const s2v2Sign = row.season2v2Net >= 0 ? '+': '';

    const last5 = row.form.slice(-5).map(f => {
      if (f === 'W') return `<span class="w-5 h-5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold inline-flex items-center justify-center">W</span>`;
      if (f === 'L') return `<span class="w-5 h-5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-bold inline-flex items-center justify-center">L</span>`;
      return `<span class="w-5 h-5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[10px] font-bold inline-flex items-center justify-center">C</span>`;
    }).join(' ');

    const isAdvent24 = hasCompletedAdvent2026(row.member.id);
    const frameMeta = getAvatarFrameRenderMeta(row.member.id);
    const avatarFrameCls = frameMeta ? frameMeta.cssClasses : '';
    const nameAccentCls = frameMeta
      ? (frameMeta.accent === 'amber' ? 'decoration-amber-400 text-amber-200'
        : (frameMeta.accent === 'emerald' ? 'decoration-emerald-400 text-emerald-200'
          : (frameMeta.accent === 'rose' ? 'decoration-rose-400 text-rose-200'
            : 'decoration-indigo-400 text-indigo-200')))
      : (isAdvent24 ? 'decoration-amber-400 text-amber-200' : 'decoration-zinc-700 group-hover:decoration-indigo-400');
    const frameChipCls = frameMeta
      ? (frameMeta.accent === 'amber' ? 'bg-amber-400/20 text-amber-300 border-amber-400/60'
        : (frameMeta.accent === 'emerald' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
          : (frameMeta.accent === 'rose' ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
            : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/50')))
      : '';
    return `
      <tr class="hover:bg-zinc-800/40 transition ${isAdvent24 ? 'advent-gold-row' : ''}">
        <td class="py-3 px-2 font-bold text-zinc-300">${medal}</td>
        <td class="py-3 px-2">
          <div onclick="openPlayerProfileModal('${row.member.id}')" class="flex items-center gap-2.5 cursor-pointer group" title="Kliknij, aby zobaczyć pełny profil i wszystkie odznaki gracza">
            <span class="w-8 h-8 rounded-full flex items-center justify-center shadow shrink-0 group-hover:scale-105 transition ${avatarFrameCls}" style="background:${row.member.color}">
              ${renderPlayerAvatarSvg(row.member.id, 'rounded-full')}
            </span>
            <div>
              <div class="font-bold text-white group-hover:text-indigo-300 transition flex flex-wrap items-center gap-1.5">
                <span class="underline ${nameAccentCls} underline-offset-2">${escapeHtml(row.member.name)}</span>
                ${isAdvent24 && frameMeta?.frameKey !== 'advent_gold_2026' ? '<span title="Ukończono 24/24 dni Kalendarza Adwentowego 2026" class="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/60 font-mono font-extrabold">24/24</span>' : ''}
                ${frameMeta ? `<span title="${escapeHtml(frameMeta.badgeTitle)}" class="text-[10px] px-1.5 py-0.5 rounded border font-mono font-extrabold ${frameChipCls}">${escapeHtml(frameMeta.badgeLabel)}</span>` : ''}
                ${hasArmedAdventItem(row.member.id, 'DOUBLE_WIN') ? `<span title="Aktywne Podwojenie Wygranej (2x PC) na 2 kolejne gry/zakłady" class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-extrabold">2x (${getArmedDoubleWinChargesText(row.member.id)})</span>` : ''}
                ${getRankTierBadge(row.elo)}
                ${renderMemberMiniBadgesHtml(row.member.id, simData)}
              </div>
              <div class="text-[11px] text-zinc-400">${escapeHtml(row.member.role || 'Gracz Ekipy')} • ${row.irlCount} IRL / ${row.onlineCount} Online</div>
            </div>
          </div>
        </td>
        <td class="py-3 px-2 text-right font-mono">
          <div class="font-extrabold text-indigo-400 text-base">${row.elo.toFixed(1)}</div>
          <div class="text-[10px] ${diffFromStart >= 0 ? 'text-emerald-400': 'text-rose-400'}">(${diffStr})</div>
        </td>
        <td class="py-3 px-2 text-center text-xs font-semibold font-mono">
          <span class="text-emerald-400">${row.wins}W</span>-<span class="text-rose-400">${row.losses}L</span>
          ${row.coops > 0 ? `<span class="text-indigo-300">(${row.coops}C)</span>`: ''}
        </td>
        <td class="py-3 px-2 text-center text-xs font-bold text-zinc-200">${winRate}</td>
        <td class="py-3 px-2 text-right text-xs font-mono">
          <span class="${muscleNet >= 0 ? 'text-emerald-400': 'text-rose-400'} font-semibold" title="Mięśnie: Wydarzenia (${skillSign}${row.skillEloNet.toFixed(1)}) + Liga 2v2 (${s2v2Sign}${row.season2v2Net.toFixed(1)})">${muscleSign}${muscleNet.toFixed(0)}</span>
          <span class="text-zinc-600">/</span>
          <span class="${betsNet >= 0 ? 'text-amber-300': 'text-rose-400'} font-bold" title="Mózg: Zakłady (${betsSign}${betsNet.toFixed(1)} PC)">${betsSign}${betsNet.toFixed(0)}</span>
          <span class="text-zinc-600">/</span>
          <span class="text-indigo-300 font-semibold" title="Tarcza Aktywności IRL">+${row.shieldEloNet.toFixed(0)}</span>
        </td>
        <td class="py-3 px-2 text-center">${last5 || '<span class="text-xs text-zinc-500">—</span>'}</td>
      </tr>
    `;
  }).join('');
}

function renderEventsLog(eventComputedMap) {
  const container = document.getElementById('eventsLogContainer');
  const catFilter = document.getElementById('filterCategory').value;
  const memFilter = document.getElementById('filterMember').value;

  const filtered = appState.events.filter(ev => {
    if (catFilter !== 'ALL' && ev.category !== catFilter) return false;
    const customIds = Object.keys(ev.customDeltas || {});
    const commMemberId = ev.creatorCommission?.memberId ? [String(ev.creatorCommission.memberId)] : [];
    const allInEv = [...(ev.winners || []), ...(ev.losers || []), ...customIds, ...commMemberId];
    if (memFilter !== 'ALL' && !allInEv.includes(memFilter)) return false;
    return true;
  });

  document.getElementById('eventsCountBadge').textContent = filtered.length;

  if (filtered.length === 0) {
    container.innerHTML = `<div class="text-center py-8 text-sm text-zinc-500">Brak zarejestrowanych wydarzeń dla wybranych filtrów.</div>`;
    return;
  }

  container.innerHTML = filtered.map(ev => {
    const cat = CATEGORIES[ev.category] || CATEGORIES.IRL_SPORT;
    const calc = eventComputedMap[ev.id] || { winnerDelta: 0, loserDelta: 0, eloSwing: 0, shield: 0, isCoop: true };

    // Specjalny wygląd dla karty Zakończenia Sezonu Ligi 2v2 oraz Rozstrzygniętego Zakładu Punktowego ELO
    if (ev.mode === 'SEASON_TRANSFER' || ev.category === 'SEASON_2V2' || ev.mode === 'BET_TRANSFER' || ev.category === 'BET_ELO' || ev.mode === 'ADVENT_TRANSFER' || ev.category === 'ADVENT_2026' || ev.mode === 'SPOTIFY_TRANSFER' || ev.category === 'SPOTIFY_WRAPPED_2026') {
      const badges = Object.entries(ev.customDeltas || {}).map(([pid, rawDelta]) => {
        const m = getMemberMap().get(pid);
        if (!m) return '';
        const d = Number(rawDelta) || 0;
        const sign = d >= 0 ? '+': '';
        const cls = d >= 0
          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
         : 'bg-rose-500/15 text-rose-300 border-rose-500/30';
        return `<span class="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border ${cls}">${escapeHtml(m.name)}: ${sign}${d.toFixed(1)} PC</span>`;
      }).join('');

      let commBadgeHtml = '';
      if (ev.creatorCommission && ev.creatorCommission.memberId && Number(ev.creatorCommission.amount) > 0) {
        const cm = getMemberMap().get(String(ev.creatorCommission.memberId));
        const cmAmt = Math.round((Number(ev.creatorCommission.amount) || 0) * 10) / 10;
        const cmName = cm ? cm.name : 'Usunięty gracz';
        const bonusNote = Number(ev.creatorCommission.crewBonusAmount) > 0 ? ' + bonus Ekipy' : '';
        commBadgeHtml = `<span class="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold border bg-amber-500/15 text-amber-300 border-amber-500/40" title="Obrót innych graczy: ${Number(ev.creatorCommission.turnover || 0).toFixed(0)} PC • Marża bazowa: ${Number(ev.creatorCommission.marginPctUsed || 0)}%${bonusNote}">Twórca (${escapeHtml(cmName)}): +${cmAmt.toFixed(1)} PC (prowizja)</span>`;
      }

      return `
        <div class="bg-zinc-900/80 border border-amber-500/40 rounded-xl p-4 transition">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[11px] px-2.5 py-0.5 rounded-full border font-bold ${cat.badge}">${cat.label}</span>
                <span class="text-xs text-zinc-400">${ev.date}</span>
              </div>
              <h3 class="text-sm font-extrabold text-white mt-1.5">${escapeHtml(ev.title)}</h3>
            </div>
            <div class="text-right shrink-0">
              <span class="text-xs font-bold text-amber-300">${(ev.mode === 'SPOTIFY_TRANSFER' || ev.category === 'SPOTIFY_WRAPPED_2026') ? 'Spotify Wrapped 2026' : ((ev.mode === 'ADVENT_TRANSFER' || ev.category === 'ADVENT_2026') ? 'Kalendarz Adwentowy 2026' : (ev.mode === 'BET_TRANSFER' || ev.category === 'BET_ELO' ? 'Rozliczenie Zakładu (PC)': 'Transfer Sezonu 2v2 → PC'))}</span>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5 mt-3">${badges}${commBadgeHtml}</div>
          <div class="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-300">
            <span class="italic">${escapeHtml(ev.comment || '')}</span>
            <button onclick="deleteEvent('${ev.id}')" class="text-rose-400 hover:text-rose-300 font-semibold ml-3">Cofnij transfer</button>
          </div>
        </div>
      `;
    }

    const doubleWinLogSet = new Set(Array.isArray(ev.doubleWinPlayerIds) ? ev.doubleWinPlayerIds : []);
    const winBadges = (ev.winners || []).map(pid => {
      const m = getMemberMap().get(pid);
      if (!m) return '';
      const is2x = doubleWinLogSet.has(pid) && calc.winnerDelta > 0;
      const shownDelta = is2x ? (calc.winnerDelta * 2) : calc.winnerDelta;
      return `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">${escapeHtml(m.name)} (+${shownDelta.toFixed(1)}${is2x ? ' • 2x' : ''})</span>`;
    }).join('');

    const loseBadges = (ev.losers || []).map(pid => {
      const m = getMemberMap().get(pid);
      if (!m) return '';
      const sign = calc.loserDelta >= 0 ? '+': '';
      return `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">${escapeHtml(m.name)} (${sign}${calc.loserDelta.toFixed(1)})</span>`;
    }).join('');

    return `
      <div class="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4 hover:border-zinc-700 transition">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-[11px] px-2 py-0.5 rounded-full border font-semibold ${cat.badge}">${cat.label}</span>
              <span class="text-xs text-zinc-400">${ev.date} • ${ev.duration} min</span>
            </div>
            <h3 class="text-sm font-bold text-white mt-1.5">${escapeHtml(ev.title)}</h3>
          </div>
          <div class="text-right shrink-0 font-mono">
            <div class="text-xs font-bold text-emerald-400">Wygrani: +${calc.winnerDelta.toFixed(1)} PC</div>
            ${!calc.isCoop ? `<div class="text-xs font-bold text-rose-400">Przegrani: ${calc.loserDelta >= 0 ? '+': ''}${calc.loserDelta.toFixed(1)} PC</div>`: ''}
            <div class="text-[10px] text-zinc-400">Tarcza: +${calc.shield.toFixed(1)}</div>
          </div>
        </div>

        <div class="flex flex-wrap gap-1.5 mt-3">
          ${winBadges}
          ${loseBadges}
        </div>

        <div class="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
          <span class="italic">${escapeHtml(ev.comment || '')}</span>
          <button onclick="deleteEvent('${ev.id}')" class="text-rose-400 hover:text-rose-300 font-medium ml-3">Usuń</button>
        </div>
      </div>
    `;
  }).join('');
}

function renderMembersManagementTab(stats) {
  const container = document.getElementById('membersManagementList');
  if (stats.length === 0) {
    container.innerHTML = `<div class="col-span-2 text-center py-8 text-zinc-500">Brak graczy w ekipie. Dodaj pierwszą osobę powyżej!</div>`;
    return;
  }

  container.innerHTML = stats.map(st => {
    const m = st.member;
    return `
      <div class="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-full flex items-center justify-center shadow shrink-0 ${getAvatarFrameRenderMeta(m.id)?.cssClasses || ''}" style="background:${m.color}">
            ${renderPlayerAvatarSvg(m.id, 'rounded-full')}
          </div>
          <div>
            <div class="font-bold text-white text-sm flex items-center gap-2">
              <span>${escapeHtml(m.name)}</span>
              ${m.alias2v2 ? `<span class="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">2v2: ${escapeHtml(m.alias2v2)}</span>`: '<span class="text-[10px] text-zinc-500">Brak nicku 2v2</span>'}
            </div>
            <div class="text-xs text-zinc-400 mt-0.5">${escapeHtml(m.role || 'Gracz Ekipy')} • <span class="text-indigo-400 font-bold font-mono">${st.elo.toFixed(1)} PC</span> (${st.wins}W-${st.losses}L)</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button onclick="openPlayerProfileModal('${m.id}')" class="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-xs text-amber-300 border border-amber-500/40 font-semibold transition">
            Odznaki
          </button>
          <button onclick="openEditMemberModal('${m.id}')" class="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 border border-zinc-700 transition">
            Edytuj
          </button>
          <button onclick="removeMember('${m.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-xs text-rose-300 border border-rose-800/60 transition">
            Usuń
          </button>
        </div>
      </div>
    `;
  }).join('');
}

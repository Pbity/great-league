// ================= SYSTEM 30 ODZNAK & ZJEDNOCZONA ZAKŁADKA PROFIL / EKWIPUNEK =================
let currentProfileTabMemberId = '';
let currentProfileTabBadgeFilter = 'ALL';

function getActiveBadgesConfig() {
  const custom = appState?.badgeThresholds || {};
  return DEFAULT_BADGES_CONFIG.map(b => {
    const overrides = custom[b.id];
    if (Array.isArray(overrides) && overrides.length === 3) {
      return {
        ...b,
        tiers: [
          Number(overrides[0]) || b.tiers[0],
          Number(overrides[1]) || b.tiers[1],
          Number(overrides[2]) || b.tiers[2]
        ]
      };
    }
    return b;
  });
}

function computeMemberBadgesData(memberId, simData = null) {
  const sim = simData || runChronologicalSimulation();
  const row = sim.sortedLeaderboard.find(r => r.member.id === memberId);
  const member = row ? row.member: appState.members.find(m => m.id === memberId);
  if (!member) return [];

  let betsCount = 0, betsWins = 0, betsNetProfit = 0, betsWinStreak = 0, maxBetsWinStreak = 0, betsLoseStreak = 0, maxBetsLoseStreak = 0;
  let sportCount = 0, chillCount = 0, tripCount = 0, coopCount = 0, savedByShieldCount = 0;
  let mainWinStreak = 0, maxMainWinStreak = 0;
  const duoWinsMap = {};
  const nemesisWinsMap = {};

  const chronological = [...(appState.events || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  chronological.forEach(ev => {
    const isWin = (ev.winners || []).includes(memberId);
    const isLose = (ev.losers || []).includes(memberId);
    const inRanking = ev.mode === 'RANKING' && Array.isArray(ev.rankingOrder) && ev.rankingOrder.includes(memberId);
    if (!isWin && !isLose && !inRanking) return;

    if (ev.category === 'BET_ELO' || ev.mode === 'BET_TRANSFER') {
      betsCount++;
      const d = Number(ev.customDeltas?.[memberId] || 0);
      betsNetProfit += d;
      if (d > 0 || isWin) {
        betsWins++;
        betsWinStreak++;
        betsLoseStreak = 0;
        if (betsWinStreak > maxBetsWinStreak) maxBetsWinStreak = betsWinStreak;
      } else if (d < 0 || isLose) {
        betsLoseStreak++;
        betsWinStreak = 0;
        if (betsLoseStreak > maxBetsLoseStreak) maxBetsLoseStreak = betsLoseStreak;
      }
      return;
    }

    if (ev.mode === 'SEASON_TRANSFER' || ev.category === 'SEASON_2V2') return;

    if (ev.category === 'IRL_SPORT') sportCount++;
    if (ev.category === 'IRL_CHILL') chillCount++;
    if (ev.category === 'IRL_TRIP') tripCount++;

    if (ev.mode === 'COOP') {
      coopCount++;
    } else if (ev.mode === 'RANKING') {
      const calc = sim.eventComputedMap?.[ev.id];
      const sk = calc?.rankingSkillDeltas?.[memberId] || 0;
      if (sk > 0) {
        mainWinStreak++;
        if (mainWinStreak > maxMainWinStreak) maxMainWinStreak = mainWinStreak;
      } else if (sk < 0) {
        mainWinStreak = 0;
        if ((calc?.rankingDeltas?.[memberId] || 0) >= -5) savedByShieldCount++;
      }
    } else {
      if (isWin) {
        mainWinStreak++;
        if (mainWinStreak > maxMainWinStreak) maxMainWinStreak = mainWinStreak;
        (ev.winners || []).forEach(otherId => {
          if (otherId !== memberId) duoWinsMap[otherId] = (duoWinsMap[otherId] || 0) + 1;
        });
        (ev.losers || []).forEach(enemyId => {
          nemesisWinsMap[enemyId] = (nemesisWinsMap[enemyId] || 0) + 1;
        });
      } else if (isLose) {
        mainWinStreak = 0;
        const calc = sim.eventComputedMap?.[ev.id];
        if (calc && calc.loserDelta >= -5) savedByShieldCount++;
      }
    }
  });

  let betsVolume = 0, maxUnderdogOdds = 0, sportsBetsCount = 0, ourBetsCount = 0;
  (appState.markets || []).forEach(mkt => {
    const w = (mkt.wagers || []).find(x => x.memberId === memberId);
    if (w) {
      const stake = mkt.mode === 'PARIMUTUEL' ? (Number(mkt.defaultStake) || 20): (Number(w.stake) || 20);
      betsVolume += stake;
      if (getEffectiveBetType(mkt) === 'SPORTS') sportsBetsCount++;
      else ourBetsCount++;
      if (mkt.status === 'RESOLVED' && mkt.winningOptionId === w.optionId && mkt.mode === 'AI_HOUSE') {
        const opt = (mkt.options || []).find(o => o.id === w.optionId);
        if (opt && Number(opt.odds) > maxUnderdogOdds) maxUnderdogOdds = Number(opt.odds);
      }
    }
  });
  (appState.bets || []).forEach(b => {
    if ((b.participantIds || []).includes(memberId)) {
      betsVolume += Number(b.stakes) || 20;
      ourBetsCount++;
    }
  });

  const nick2v2 = (member.alias2v2 || member.name || '').trim().toLowerCase();
  const p2v2 = Object.values(appState.league2v2?.players || {}).find(p => p.name.toLowerCase() === nick2v2);
  const games2v2 = p2v2 ? ((p2v2.w || 0) + (p2v2.l || 0)): 0;
  const elo2v2 = p2v2 ? Math.round(p2v2.elo): 1000;
  let maxStreak2v2 = p2v2 && p2v2.streak > 0 ? p2v2.streak: 0;
  let maxDmg2v2 = 0;
  const champsSet = new Set();

  if (appState.league2v2?.records?.maxDmg?.player?.toLowerCase() === nick2v2) {
    maxDmg2v2 = Number(appState.league2v2.records.maxDmg.value) || 0;
  }
  if (appState.league2v2?.records?.maxWinStreak?.player?.toLowerCase() === nick2v2) {
    maxStreak2v2 = Math.max(maxStreak2v2, Number(appState.league2v2.records.maxWinStreak.value) || 0);
  }
  (appState.league2v2?.history || []).forEach(h => {
    const rep = h.report;
    if (!rep) return;
    [rep.w1, rep.w2, rep.l1, rep.l2].forEach(slot => {
      if (slot && slot.name && slot.name.toLowerCase() === nick2v2) {
        if (Number(slot.dmg) > maxDmg2v2) maxDmg2v2 = Number(slot.dmg);
        if (slot.champ && slot.champ !== '-') champsSet.add(slot.champ.toLowerCase());
      }
    });
  });

  const bestDuoWins = Math.max(0, ...Object.values(duoWinsMap));
  const bestNemesisWins = Math.max(0, ...Object.values(nemesisWinsMap));
  const betsWinrateVal = betsCount >= 5 ? Math.round((betsWins / betsCount) * 100): 0;

  const metricValues = {
    b_bets_count: Math.max(betsCount, sportsBetsCount + ourBetsCount),
    b_bets_volume: Math.round(betsVolume),
    b_bets_winrate: betsWinrateVal,
    b_bets_underdog: Math.round(maxUnderdogOdds * 100) / 100,
    b_bets_profit: Math.max(0, Math.round(betsNetProfit * 10) / 10),
    b_bets_loss: Math.max(0, Math.round(-betsNetProfit * 10) / 10),
    b_bets_winstreak: maxBetsWinStreak,
    b_bets_losestreak: maxBetsLoseStreak,
    b_bets_sports: sportsBetsCount,
    b_bets_our: ourBetsCount,
    b_irl_count: row ? row.irlCount: 0,
    b_irl_shield: row ? Math.round(row.shieldEloNet): 0,
    b_irl_sport: sportCount,
    b_irl_chill: chillCount,
    b_irl_trip: tripCount,
    b_irl_hours: row ? row.totalMinutes: 0,
    b_irl_coop: coopCount,
    b_vs_wins: row ? row.wins: 0,
    b_vs_skillnet: row ? Math.max(0, Math.round(row.skillEloNet + row.season2v2Net)): 0,
    b_vs_streak: maxMainWinStreak,
    b_vs_saved: savedByShieldCount,
    b_vs_peakpc: row ? Math.round(row.elo): 1000,
    b_2v2_games: games2v2,
    b_2v2_dmg: maxDmg2v2,
    b_2v2_streak: maxStreak2v2,
    b_2v2_elo: elo2v2,
    b_2v2_champs: champsSet.size,
    b_2v2_transfer: row ? Math.max(0, Math.round(row.season2v2Net * 10) / 10): 0,
    b_soc_duo: bestDuoWins,
    b_soc_nemesis: bestNemesisWins,
    b_advent_2026: getOpenedAdventDaysCount(memberId),
    b_spotify_wrapped_2026: getSpotifyWrappedPhasesCompletedCount(memberId)
  };

  return getActiveBadgesConfig().map(cfg => {
    const val = Number(metricValues[cfg.id] || 0);
    const [t1, t2, t3] = cfg.tiers;
    let level = 0;
    if (val >= t3) level = 3;
    else if (val >= t2) level = 2;
    else if (val >= t1) level = 1;

    const nextTarget = level === 0 ? t1: (level === 1 ? t2: (level === 2 ? t3: t3));
    const progressPct = Math.min(100, Math.max(0, Math.round((val / (nextTarget || 1)) * 100)));

    return {
      ...cfg,
      currentValue: val,
      level,
      nextTarget,
      progressPct
    };
  });
}

function getMemberDisplayBadges(memberId, simData = null) {
  const member = appState.members.find(m => m.id === memberId);
  const allBadges = computeMemberBadgesData(memberId, simData);
  const unlocked = allBadges.filter(b => b.level > 0);
  if (unlocked.length === 0) return [];

  const pinnedIds = Array.isArray(member?.pinnedBadges) ? member.pinnedBadges: [];
  if (pinnedIds.length > 0) {
    const pinnedFound = pinnedIds
      .map(id => unlocked.find(b => b.id === id))
      .filter(Boolean)
      .slice(0, 3);
    if (pinnedFound.length > 0) return pinnedFound;
  }
  return [...unlocked].sort((a, b) => b.level - a.level || b.progressPct - a.progressPct).slice(0, 3);
}

function getBadgeTierMeta(level) {
  if (level === 3) return { roman: 'III', label: 'Złoto', medal: 'III', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40' };
  if (level === 2) return { roman: 'II', label: 'Srebro', medal: 'II', cls: 'bg-zinc-700/40 text-zinc-200 border-zinc-500/50' };
  if (level === 1) return { roman: 'I', label: 'Brąz', medal: 'I', cls: 'bg-orange-950/60 text-orange-300 border-orange-700/50' };
  return { roman: '-', label: 'Zablokowana', medal: '-', cls: 'bg-zinc-900 text-zinc-500 border-zinc-800' };
}

function renderMemberMiniBadgesHtml(memberId, simData = null) {
  const displayBadges = getMemberDisplayBadges(memberId, simData);
  if (displayBadges.length === 0) return '';
  return displayBadges.map(b => {
    const tm = getBadgeTierMeta(b.level);
    const tooltip = `${b.name} (Poziom ${tm.roman} – ${tm.label}) • ${b.desc}: ${b.currentValue} ${b.unit}`;
    return `<span title="${escapeHtml(tooltip)}" class="text-[10px] px-1.5 py-0.5 rounded border font-semibold inline-flex items-center gap-1 ${tm.cls}"><span>${escapeHtml(b.name.split(' ')[0])}</span><span class="text-[9px] font-mono opacity-75">${tm.roman}</span></span>`;
  }).join('');
}

// ================= WYBÓR WŁASNYCH ODZNAK W PANELU USTAWIEŃ ORAZ MODAL PROFILU GRACZA =================

function getProfileViewMemberId() {
  if (currentProfileTabMemberId && (appState.members || []).some(m => m.id === currentProfileTabMemberId)) {
    return currentProfileTabMemberId;
  }
  return getAdventActiveMemberId();
}

function setProfileViewMember(memberId) {
  currentProfileTabMemberId = String(memberId || '');
  renderProfileInventoryTab();
}

function setProfileTabBadgeFilter(cat) {
  currentProfileTabBadgeFilter = cat || 'ALL';
  ['ALL', 'UNLOCKED', 'BETS', 'IRL', 'VERSUS', 'L2V2', 'SOCIAL'].forEach(k => {
    const btn = document.getElementById(`profTabFilterBtn-${k}`);
    if (!btn) return;
    btn.className = k === currentProfileTabBadgeFilter
      ? 'px-2.5 py-1 rounded-lg font-bold bg-zinc-100 text-zinc-950 transition'
      : 'px-2.5 py-1 rounded-lg font-semibold text-zinc-400 hover:text-white transition';
  });
  renderProfileInventoryTab();
}

function renderBadgesGridCardsHtml(member, allBadges, filterKey) {
  const pinnedIds = Array.isArray(member.pinnedBadges) ? member.pinnedBadges : [];
  const filteredBadges = allBadges.filter(b => {
    if (filterKey === 'UNLOCKED') return b.level > 0;
    if (filterKey !== 'ALL') return b.cat === filterKey;
    return true;
  });

  return filteredBadges.map(b => {
    const tm = getBadgeTierMeta(b.level);
    const isPinned = pinnedIds.includes(b.id);
    const [t1, t2, t3] = b.tiers;
    const canPinAttr = b.level > 0 ? `onclick="togglePinBadge('${member.id}', '${b.id}')" class="cursor-pointer` : `class="opacity-65`;

    return `
      <div ${canPinAttr} bg-zinc-900/90 border ${b.level === 3 ? 'border-amber-400/60' : (b.level === 2 ? 'border-zinc-400/50' : (b.level === 1 ? 'border-orange-600/50' : 'border-zinc-800'))} rounded-xl p-3.5 flex flex-col justify-between gap-2.5 transition hover:border-indigo-500/50">
        <div class="space-y-1.5">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="w-7 h-7 rounded-md bg-zinc-950 border border-zinc-800 flex items-center justify-center text-[10px] font-mono font-bold text-zinc-400 shrink-0">${b.icon}</span>
              <div>
                <h5 class="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1">
                  <span>${escapeHtml(b.name)}</span>
                  ${isPinned ? '<span class="text-[10px] text-amber-300 font-mono">★</span>' : ''}
                </h5>
                <span class="text-[10px] text-zinc-400">${escapeHtml(b.desc)}</span>
              </div>
            </div>
            <span class="text-[10px] px-2 py-0.5 rounded-full border font-mono font-bold shrink-0 ${tm.cls}">
              ${b.level > 0 ? 'Poz. ' + tm.roman : 'Brak'}
            </span>
          </div>
        </div>

        <div class="space-y-1.5 pt-1">
          <div class="flex items-center justify-between text-[11px] font-mono">
            <span class="text-zinc-300">Postęp: <strong class="text-white">${b.currentValue} ${b.unit}</strong></span>
            <span class="text-zinc-400">Progi: <span class="${b.level >= 1 ? 'text-orange-300 font-bold' : ''}">${t1}</span> / <span class="${b.level >= 2 ? 'text-zinc-200 font-bold' : ''}">${t2}</span> / <span class="${b.level >= 3 ? 'text-amber-300 font-bold' : ''}">${t3}</span></span>
          </div>
          <div class="w-full bg-zinc-950 rounded-full h-2 overflow-hidden border border-zinc-800">
            <div class="${b.level === 3 ? 'bg-amber-400' : (b.level === 2 ? 'bg-zinc-300' : (b.level === 1 ? 'bg-orange-500' : 'bg-indigo-600'))} h-full rounded-full transition-all" style="width:${b.progressPct}%"></div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderProfileInventoryTab(simData = null) {
  const sim = simData || runChronologicalSimulation();
  const memberId = getProfileViewMemberId();
  const member = (appState.members || []).find(m => m.id === memberId);

  const playerSel = document.getElementById('profileTabPlayerSelect');
  if (playerSel) {
    playerSel.innerHTML = (appState.members || []).map(m =>
      `<option value="${m.id}" ${m.id === memberId ? 'selected' : ''}>${escapeHtml(m.name)}${isMyOwnMemberProfile(m.id) ? ' (Ja)' : ''}</option>`
    ).join('');
  }

  if (!member) return;
  const row = sim.sortedLeaderboard.find(r => r.member.id === member.id);
  const rankBadgeEl = document.getElementById('profileTabRankBadge');
  if (rankBadgeEl) rankBadgeEl.innerHTML = getRankTierBadge(row ? row.elo : 1000);
  const eloTxt = document.getElementById('profileTabEloText');
  if (eloTxt) eloTxt.textContent = `${row ? row.elo.toFixed(1) : '1000.0'} PC • ${row ? row.wins : 0}W-${row ? row.losses : 0}L`;

  renderProfileWardrobeSection(member, 'profTab');
  renderInventoryTab(member.id);

  const allBadges = computeMemberBadgesData(member.id, sim);
  const unlockedCount = allBadges.filter(b => b.level > 0).length;
  const cntBadge = document.getElementById('profTabUnlockedCountBadge');
  if (cntBadge) cntBadge.innerHTML = `Zdobyto: <strong>${unlockedCount}/30</strong>`;

  const displayBadges = getMemberDisplayBadges(member.id, sim);
  const pinnedIds = Array.isArray(member.pinnedBadges) ? member.pinnedBadges : [];
  const pinnedBar = document.getElementById('profTabPinnedBadgesBar');
  if (pinnedBar) {
    pinnedBar.innerHTML = displayBadges.length === 0
      ? `<span class="text-xs text-zinc-500">Brak odblokowanych odznak do przypięcia w tabeli.</span>`
      : displayBadges.map(b => {
          const tm = getBadgeTierMeta(b.level);
          const isManual = pinnedIds.includes(b.id);
          return `
            <span onclick="togglePinBadge('${member.id}', '${b.id}')" class="cursor-pointer px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${tm.cls}">
              <span>${b.icon}</span>
              <span>${escapeHtml(b.name)}</span>
              <span class="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/30">Poz. ${tm.roman}</span>
              ${isManual ? '<span class="text-[10px] text-amber-300">★</span>' : '<span class="text-[10px] opacity-60">(Auto)</span>'}
            </span>
          `;
        }).join('');
  }

  const gridEl = document.getElementById('profTabAllBadgesGrid');
  if (gridEl) {
    gridEl.innerHTML = renderBadgesGridCardsHtml(member, allBadges, currentProfileTabBadgeFilter);
  }
}

async function togglePinBadge(memberId, badgeId) {
  await ensureFreshStateBeforeWrite();
  const member = appState.members.find(m => m.id === memberId);
  if (!member) return;
  if (!Array.isArray(member.pinnedBadges)) member.pinnedBadges = [];

  const idx = member.pinnedBadges.indexOf(badgeId);
  if (idx !== -1) {
    member.pinnedBadges.splice(idx, 1);
  } else {
    if (member.pinnedBadges.length >= 3) {
      showToast('Możesz przypiąć maksymalnie 3 odznaki jednocześnie! Odepnij najpierw jedną z obecnych.', 'warn');
      return;
    }
    member.pinnedBadges.push(badgeId);
  }

  await persistState();
  renderAll();
  if (currentProfileMemberId === memberId && !document.getElementById('playerProfileModal')?.classList.contains('hidden')) {
    renderPlayerProfileModalContent(memberId);
  }
}

async function clearPinnedBadges(memberId) {
  await ensureFreshStateBeforeWrite();
  const member = appState.members.find(m => m.id === memberId);
  if (!member) return;
  member.pinnedBadges = [];
  await persistState();
  renderAll();
  if (currentProfileMemberId === memberId && !document.getElementById('playerProfileModal')?.classList.contains('hidden')) {
    renderPlayerProfileModalContent(memberId);
  }
  showToast('Ustawiono automatyczny wybór 3 najwyższych odznak.', 'info');
}

function clearPinnedBadgesForCurrentProfile() {
  if (currentProfileMemberId) clearPinnedBadges(currentProfileMemberId);
}

function openPlayerProfileModal(memberId) {
  const targetId = memberId || appConfig.myMemberId || appState.members[0]?.id;
  if (!targetId) return;
  currentProfileMemberId = targetId;
  renderPlayerProfileModalContent(targetId);
  document.getElementById('playerProfileModal')?.classList.remove('hidden');
}

function closePlayerProfileModal() {
  if (typeof flushPendingCosmeticPersist === 'function') flushPendingCosmeticPersist();
  document.getElementById('playerProfileModal')?.classList.add('hidden');
}

function setProfileBadgeFilter(cat) {
  currentProfileBadgeFilter = cat || 'ALL';
  ['ALL', 'UNLOCKED', 'BETS', 'IRL', 'VERSUS', 'L2V2', 'SOCIAL'].forEach(k => {
    const btn = document.getElementById(`profFilterBtn-${k}`);
    if (!btn) return;
    btn.className = k === currentProfileBadgeFilter
      ? 'px-2.5 py-1 rounded-lg font-bold bg-zinc-100 text-zinc-950 transition'
     : 'px-2.5 py-1 rounded-lg font-semibold text-zinc-400 hover:text-white transition';
  });
  if (currentProfileMemberId) renderPlayerProfileModalContent(currentProfileMemberId);
}

function renderPlayerProfileModalContent(memberId) {
  const sim = runChronologicalSimulation();
  const row = sim.sortedLeaderboard.find(r => r.member.id === memberId);
  const member = row ? row.member: appState.members.find(m => m.id === memberId);
  if (!member) return;

  const switchSel = document.getElementById('profSwitchMemberSelect');
  if (switchSel) {
    switchSel.innerHTML = appState.members.map(m =>
      `<option value="${m.id}" ${m.id === member.id ? 'selected': ''}>${escapeHtml(m.name)}</option>`
   ).join('');
  }

  const avHost = document.getElementById('profAvatarHost');
  if (avHost) {
    avHost.innerHTML = renderAvatarHtml(member, { size: 'lg', shape: 'square', showFrame: true });
  }
  renderProfileWardrobeSection(member, 'prof');
  document.getElementById('profName').textContent = member.name;
  document.getElementById('profRankBadge').innerHTML = getRankTierBadge(row ? row.elo: 1000);

  const aliasEl = document.getElementById('profAliasBadge');
  if (member.alias2v2) {
    aliasEl.textContent = `2v2: ${member.alias2v2}`;
    aliasEl.classList.remove('hidden');
  } else {
    aliasEl.classList.add('hidden');
  }

  document.getElementById('profSubtext').textContent = `${member.role || 'Gracz Ekipy'} • ${row ? row.irlCount: 0} spotkań IRL / ${row ? row.onlineCount: 0} Online`;

  const nick2v2 = (member.alias2v2 || member.name || '').trim().toLowerCase();
  const p2v2 = Object.values(appState.league2v2?.players || {}).find(p => p.name.toLowerCase() === nick2v2);
  const totalComp = row ? (row.wins + row.losses): 0;
  const wr = totalComp > 0 ? Math.round((row.wins / totalComp) * 100) + '%': '—';

  document.getElementById('profStatsSummaryGrid').innerHTML = `
    <div class="bg-zinc-900/90 border border-indigo-500/30 rounded-xl p-3">
      <div class="text-[10px] uppercase font-bold text-indigo-300">Punkty Chwały</div>
      <div class="text-base font-extrabold text-white font-mono mt-0.5">${row ? row.elo.toFixed(1): '1000.0'} PC</div>
    </div>
    <div class="bg-zinc-900/90 border border-emerald-500/30 rounded-xl p-3">
      <div class="text-[10px] uppercase font-bold text-emerald-300">Bilans Główny</div>
      <div class="text-base font-extrabold text-white font-mono mt-0.5">${row ? row.wins: 0}W-${row ? row.losses: 0}L (${wr})</div>
    </div>
    <div class="bg-zinc-900/90 border border-sky-500/30 rounded-xl p-3">
      <div class="text-[10px] uppercase font-bold text-sky-300">Z Tarczy IRL</div>
      <div class="text-base font-extrabold text-white font-mono mt-0.5">+${row ? row.shieldEloNet.toFixed(0): 0} PC</div>
    </div>
    <div class="bg-zinc-900/90 border border-emerald-500/30 rounded-xl p-3">
      <div class="text-[10px] uppercase font-bold text-emerald-300">Mięśnie (Wyd.+2v2)</div>
      <div class="text-base font-extrabold text-white font-mono mt-0.5">${row && (row.skillEloNet + row.season2v2Net) >= 0 ? '+': ''}${row ? (row.skillEloNet + row.season2v2Net).toFixed(0): 0} PC</div>
    </div>
    <div class="bg-zinc-900/90 border border-amber-500/30 rounded-xl p-3">
      <div class="text-[10px] uppercase font-bold text-amber-300">Mózg (Zakłady)</div>
      <div class="text-base font-extrabold text-white font-mono mt-0.5">${row && (row.betsEloNet || 0) >= 0 ? '+': ''}${row ? (row.betsEloNet || 0).toFixed(0): 0} PC</div>
    </div>
    <div class="bg-zinc-900/90 border border-purple-500/30 rounded-xl p-3">
      <div class="text-[10px] uppercase font-bold text-purple-300">Liga 2v2 ELO</div>
      <div class="text-base font-extrabold text-white font-mono mt-0.5">${p2v2 ? Math.round(p2v2.elo) + ' ELO (' + p2v2.w + 'W-' + p2v2.l + 'L)': 'Brak gier'}</div>
    </div>
  `;

  const allBadges = computeMemberBadgesData(member.id, sim);
  const unlockedCount = allBadges.filter(b => b.level > 0).length;
  const bronzeCount = allBadges.filter(b => b.level === 1).length;
  const silverCount = allBadges.filter(b => b.level === 2).length;
  const goldCount = allBadges.filter(b => b.level === 3).length;

  document.getElementById('profUnlockedCountBadge').innerHTML =
    `Zdobyto: <strong>${unlockedCount}/30</strong> (Złoto: ${goldCount} • Srebro: ${silverCount} • Brąz: ${bronzeCount})`;

  const displayBadges = getMemberDisplayBadges(member.id, sim);
  const pinnedIds = Array.isArray(member.pinnedBadges) ? member.pinnedBadges: [];
  document.getElementById('profPinnedBadgesBar').innerHTML = displayBadges.length === 0
    ? `<span class="text-xs text-zinc-500">Brak odblokowanych odznak do wyświetlenia w tabeli.</span>`
   : displayBadges.map(b => {
        const tm = getBadgeTierMeta(b.level);
        const isManual = pinnedIds.includes(b.id);
        return `
          <span onclick="togglePinBadge('${member.id}', '${b.id}')" class="cursor-pointer px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${tm.cls}">
            <span>${b.icon}</span>
            <span>${escapeHtml(b.name)}</span>
            <span class="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/30">Poz. ${tm.roman}</span>
            ${isManual ? '<span class="text-[10px] text-amber-300" title="Przypięta ręcznie"></span>': '<span class="text-[10px] opacity-60">(Auto)</span>'}
          </span>
        `;
      }).join('');

  const filteredBadges = allBadges.filter(b => {
    if (currentProfileBadgeFilter === 'UNLOCKED') return b.level > 0;
    if (currentProfileBadgeFilter !== 'ALL') return b.cat === currentProfileBadgeFilter;
    return true;
  });

  document.getElementById('profAllBadgesGrid').innerHTML = filteredBadges.map(b => {
    const tm = getBadgeTierMeta(b.level);
    const isPinned = pinnedIds.includes(b.id);
    const [t1, t2, t3] = b.tiers;
    const canPinAttr = b.level > 0 ? `onclick="togglePinBadge('${member.id}', '${b.id}')" class="cursor-pointer`: `class="opacity-65`;

    return `
      <div ${canPinAttr} bg-zinc-900/90 border ${b.level === 3 ? 'border-amber-400/60': (b.level === 2 ? 'border-zinc-400/50': (b.level === 1 ? 'border-orange-600/50': 'border-zinc-800'))} rounded-xl p-3.5 flex flex-col justify-between gap-2.5 transition hover:border-indigo-500/50">
        <div class="space-y-1.5">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="w-7 h-7 rounded-md bg-zinc-950 border border-zinc-800 flex items-center justify-center text-[10px] font-mono font-bold text-zinc-400 shrink-0">${b.icon}</span>
              <div>
                <h5 class="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1">
                  <span>${escapeHtml(b.name)}</span>
                  ${isPinned ? '<span class="text-xs text-amber-300" title="Przypięta w tabeli"></span>': ''}
                </h5>
                <span class="text-[10px] text-zinc-400">${escapeHtml(b.desc)}</span>
              </div>
            </div>
            <span class="text-[10px] px-2 py-0.5 rounded-full border font-mono font-bold shrink-0 ${tm.cls}">
              ${b.level > 0 ? 'Poz. ' + tm.roman: 'Brak'}
            </span>
          </div>
        </div>

        <div class="space-y-1.5 pt-1">
          <div class="flex items-center justify-between text-[11px] font-mono">
            <span class="text-zinc-300">Postęp: <strong class="text-white">${b.currentValue} ${b.unit}</strong></span>
            <span class="text-zinc-400"> Progi: <span class="${b.level >= 1 ? 'text-orange-300 font-bold': ''}">${t1}</span> / <span class="${b.level >= 2 ? 'text-zinc-200 font-bold': ''}">${t2}</span> / <span class="${b.level >= 3 ? 'text-amber-300 font-bold': ''}">${t3}</span></span>
          </div>
          <div class="w-full bg-zinc-950 rounded-full h-2 overflow-hidden border border-zinc-800">
            <div class="${b.level === 3 ? 'bg-amber-400': (b.level === 2 ? 'bg-zinc-300': (b.level === 1 ? 'bg-orange-500': 'bg-indigo-600'))} h-full rounded-full transition-all" style="width:${b.progressPct}%"></div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ================= POWIĄZANIE GRACZY LIGI 2V2 Z GŁÓWNYM RANKINGIEM =================
function findMemberFor2v2Nick(nick2v2) {
  if (!nick2v2) return null;
  const clean = nick2v2.trim().toLowerCase();
  return appState.members.find(m =>
    (m.alias2v2 && m.alias2v2.trim().toLowerCase() === clean) ||
    m.name.trim().toLowerCase() === clean
  ) || null;
}

// ================= HELPERY MIEJSC 1..N, REMISÓW (EX AEQUO) I WYNIKÓW PUNKTOWYCH =================
function computeCompetitionRanks(rawOrder, rawPlacesMap = null) {
  const seen = new Set();
  const uniqueOrder = [];
  (Array.isArray(rawOrder) ? rawOrder : []).forEach(rawId => {
    const id = String(rawId || '');
    if (id && !seen.has(id)) {
      seen.add(id);
      uniqueOrder.push(id);
    }
  });
  if (uniqueOrder.length === 0) {
    return { order: [], places: {}, placeCounts: {}, hasTies: false };
  }

  const hasMap = rawPlacesMap && typeof rawPlacesMap === 'object';
  const rows = uniqueOrder.map((id, idx) => {
    const rawVal = hasMap ? Number(rawPlacesMap[id]) : NaN;
    const rawPlace = (Number.isFinite(rawVal) && rawVal >= 1) ? Math.floor(rawVal) : (idx + 1);
    return { id, rawPlace, idx };
  });

  rows.sort((a, b) => a.rawPlace - b.rawPlace || a.idx - b.idx);

  const order = [];
  const places = {};
  const placeCounts = {};
  let currentRank = 1;
  for (let i = 0; i < rows.length; i++) {
    if (i > 0 && rows[i].rawPlace !== rows[i - 1].rawPlace) {
      currentRank = i + 1;
    }
    order.push(rows[i].id);
    places[rows[i].id] = currentRank;
    placeCounts[currentRank] = (placeCounts[currentRank] || 0) + 1;
  }
  const hasTies = Object.values(placeCounts).some(c => c > 1);
  return { order, places, placeCounts, hasTies };
}

function parseNumericScoreValue(rawVal) {
  if (rawVal === null || rawVal === undefined) return null;
  const s = String(rawVal).trim().replace(',', '.');
  if (!s) return null;
  const num = Number(s);
  return Number.isFinite(num) ? num : null;
}

function computeRankingFromScores(rawOrder, scoresMap, direction = 'desc') {
  const scored = [];
  const unscored = [];
  rawOrder.forEach((id, idx) => {
    const val = parseNumericScoreValue(scoresMap?.[id]);
    if (val !== null) scored.push({ id, val, idx });
    else unscored.push({ id, idx });
  });

  scored.sort((a, b) => {
    if (a.val !== b.val) return direction === 'asc' ? (a.val - b.val) : (b.val - a.val);
    return a.idx - b.idx;
  });

  const order = [];
  const places = {};
  let currentRank = 1;
  for (let i = 0; i < scored.length; i++) {
    if (i > 0 && scored[i].val !== scored[i - 1].val) {
      currentRank = i + 1;
    }
    order.push(scored[i].id);
    places[scored[i].id] = currentRank;
  }
  const baseRank = scored.length + 1;
  unscored.forEach((u, k) => {
    order.push(u.id);
    places[u.id] = baseRank + k;
  });
  return { order, places, scoredCount: scored.length };
}

function formatPlaceLabel(place, placeCounts) {
  const eq = (placeCounts && (placeCounts[place] || 0) > 1) ? '=' : '';
  return `#${place}${eq}`;
}

function updateModeToggleButtonsUI(mode) {
  const cur = mode || 'VERSUS';
  ['VERSUS', 'COOP', 'RANKING'].forEach(k => {
    const btn = document.getElementById(`evModeBtn-${k}`);
    if (!btn) return;
    if (k === cur) {
      btn.className = k === 'RANKING'
        ? 'py-2 px-2 rounded-lg text-[11px] sm:text-xs font-extrabold transition bg-amber-500 text-zinc-950 shadow'
        : 'py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold transition bg-zinc-100 text-zinc-950 shadow';
    } else {
      btn.className = 'py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold transition text-zinc-400 hover:text-white';
    }
  });
}

function setEventModeQuick(mode) {
  const sel = document.getElementById('evMode');
  if (sel) sel.value = mode;
  updateModeToggleButtonsUI(mode);
  handleModeChange();
}

function syncRankingDraftNormalization() {
  const comp = computeCompetitionRanks(rankingOrderDraft, rankingPlacesDraft);
  rankingOrderDraft = comp.order;
  rankingPlacesDraft = comp.places;
  return comp;
}

// ================= BONUS DLA ORGANIZATORA / GOSPODARZA =================
function computeOrganizerBonus(organizerId, totalParticipants) {
  if (!organizerId) return 0;
  const count = Math.max(0, Number(totalParticipants) || 0);
  if (count < 2) return 0;
  const mult = appState?.multipliers || DEFAULT_MULTIPLIERS;
  const base = Math.max(0, Number(mult.organizerBaseBonus ?? DEFAULT_MULTIPLIERS.organizerBaseBonus));
  const perExtra = Math.max(0, Number(mult.organizerPerExtraPlayer ?? DEFAULT_MULTIPLIERS.organizerPerExtraPlayer));
  const cap = Math.max(0, Number(mult.organizerBonusCap ?? DEFAULT_MULTIPLIERS.organizerBonusCap));
  const raw = base + perExtra * Math.max(0, count - 3);
  const capped = cap > 0 ? Math.min(cap, raw) : raw;
  return Math.round(capped * 10) / 10;
}

// ================= SILNIK MATEMATYCZNY: INFLATIONARY ELO + RANKING (1..N) + BONUS ORGANIZATORA =================
function computeMatchDelta(ev, currentRatingsMap) {
  if (ev.mode === 'SEASON_TRANSFER' || ev.category === 'SEASON_2V2' || ev.mode === 'BET_TRANSFER' || ev.category === 'BET_ELO' || ev.mode === 'ADVENT_TRANSFER' || ev.category === 'ADVENT_2026' || ev.mode === 'SPOTIFY_TRANSFER' || ev.category === 'SPOTIFY_WRAPPED_2026' || ev.mode === 'MONTHLY_EVENT_TRANSFER' || ev.category === 'MONTHLY_EVENT_2027') {
    return {
      winnerDelta: 0,
      loserDelta: 0,
      eloSwing: 0,
      shield: 0,
      winProb: 1.0,
      isCoop: false,
      isRanking: false,
      isSeasonTransfer: (ev.mode === 'SEASON_TRANSFER' || ev.category === 'SEASON_2V2'),
      isBetTransfer: (ev.mode === 'BET_TRANSFER' || ev.category === 'BET_ELO'),
      isAdventTransfer: (ev.mode === 'ADVENT_TRANSFER' || ev.category === 'ADVENT_2026' || ev.mode === 'SPOTIFY_TRANSFER' || ev.category === 'SPOTIFY_WRAPPED_2026' || ev.mode === 'MONTHLY_EVENT_TRANSFER' || ev.category === 'MONTHLY_EVENT_2027'),
      customDeltas: ev.customDeltas || {}
    };
  }

  const cat = CATEGORIES[ev.category] || CATEGORIES.IRL_SPORT;
  const synPct = (Number(appState?.multipliers?.synergyBonusPct ?? 10)) / 100;

  // TRYB RANKING (miejsca 1..N + remisy ex aequo): ELO każdy z każdym + standardowa Tarcza Aktywności
  if (ev.mode === 'RANKING') {
    const rawOrder = (ev.rankingOrder || []).filter(id => currentRatingsMap[id] !== undefined);
    const comp = computeCompetitionRanks(rawOrder, ev.rankingPlaces);
    const order = comp.order;
    const places = comp.places;
    const n = order.length;
    if (n === 0) {
      return { winnerDelta: 0, loserDelta: 0, eloSwing: 0, shield: 0, winProb: 1.0, isCoop: false, isRanking: true, rankingOrder: [], rankingPlaces: {}, placeCounts: {}, hasTies: false, rankingDeltas: {}, rankingSkillDeltas: {} };
    }
    const synergyMultiplier = cat.isIrl ? (1 + synPct * Math.max(0, n - 2)) : 1.0;
    const shield = Math.round((cat.baseShield * synergyMultiplier + (Number(ev.aiBonus) || 0)) * 10) / 10;
    const skillAcc = {};
    order.forEach(id => { skillAcc[id] = 0; });

    if (n >= 2) {
      const kPair = cat.kFactor / (n - 1);
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const idA = order[i];
          const idB = order[j];
          const pA = places[idA];
          const pB = places[idB];
          const actualA = pA < pB ? 1.0 : (pA > pB ? 0.0 : 0.5);
          const rA = currentRatingsMap[idA];
          const rB = currentRatingsMap[idB];
          const expectedA = 1 / (1 + Math.pow(10, (rB - rA) / 400));
          const delta = kPair * (actualA - expectedA);
          skillAcc[idA] += delta;
          skillAcc[idB] -= delta;
        }
      }
    }

    const preRatings = {};
    order.forEach(id => { preRatings[id] = Math.round((Number(currentRatingsMap[id]) || START_ELO) * 10) / 10; });
    const rankingSkillDeltas = {};
    const rankingDeltas = {};
    order.forEach(id => {
      const sk = Math.round(skillAcc[id] * 10) / 10;
      rankingSkillDeltas[id] = sk;
      rankingDeltas[id] = Math.round((sk + shield) * 10) / 10;
    });

    const orgBonus = (ev.organizerId && currentRatingsMap[ev.organizerId] !== undefined)
      ? (typeof ev.organizerBonus === 'number' && ev.organizerBonus > 0 ? ev.organizerBonus : computeOrganizerBonus(ev.organizerId, n))
      : 0;

    return {
      winnerDelta: rankingDeltas[order[0]] || 0,
      loserDelta: rankingDeltas[order[n - 1]] || 0,
      eloSwing: rankingSkillDeltas[order[0]] || 0,
      shield,
      winProb: 1 / n,
      isCoop: false,
      isRanking: true,
      rankingOrder: order,
      rankingPlaces: places,
      placeCounts: comp.placeCounts,
      hasTies: comp.hasTies,
      rankingScores: ev.rankingScores || {},
      rankingScoreUnit: ev.rankingScoreUnit || 'pkt',
      preRatings,
      rankingSkillDeltas,
      rankingDeltas,
      organizerBonus: orgBonus
    };
  }

  const winners = (ev.winners || []).filter(id => currentRatingsMap[id] !== undefined);
  const losers = (ev.losers || []).filter(id => currentRatingsMap[id] !== undefined);
  const totalParticipants = winners.length + losers.length;

  if (totalParticipants === 0) {
    return { winnerDelta: 0, loserDelta: 0, eloSwing: 0, shield: 0, winProb: 0.5, isCoop: true, isRanking: false, organizerBonus: 0 };
  }

  const synergyMultiplier = cat.isIrl ? (1 + synPct * Math.max(0, totalParticipants - 2)) : 1.0;
  const shield = Math.round((cat.baseShield * synergyMultiplier + (Number(ev.aiBonus) || 0)) * 10) / 10;
  const orgBonus = (ev.organizerId && currentRatingsMap[ev.organizerId] !== undefined)
    ? (typeof ev.organizerBonus === 'number' && ev.organizerBonus > 0 ? ev.organizerBonus : computeOrganizerBonus(ev.organizerId, totalParticipants))
    : 0;

  if (ev.mode === 'COOP' || losers.length === 0 || winners.length === 0) {
    const coopGain = Math.round(shield * 10) / 10;
    return {
      winnerDelta: coopGain,
      loserDelta: coopGain,
      eloSwing: 0,
      shield: coopGain,
      winProb: 1.0,
      isCoop: true,
      isRanking: false,
      organizerBonus: orgBonus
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
    isCoop: false,
    isRanking: false,
    organizerBonus: orgBonus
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
      organizerBonusNet: 0,
      organizerCount: 0,
      adventEloNet: 0,
      shieldEloNet: 0,
      season2v2Net: 0,
      irlCount: 0,
      onlineCount: 0,
      totalEventsCount: 0,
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
            st.totalEventsCount += 1;
            if (delta > 0) { st.wins += 1; st.form.push('W'); }
            else if (delta < 0) { st.losses += 1; st.form.push('L'); }
          } else if (calc.isAdventTransfer) {
            st.adventEloNet = Math.round(((st.adventEloNet || 0) + delta) * 10) / 10;
          } else {
            st.season2v2Net = Math.round((st.season2v2Net + delta) * 10) / 10;
            st.onlineCount += 1;
            st.totalEventsCount += 1;
            if (delta > 0) st.form.push('W');
            else if (delta < 0) st.form.push('L');
            else st.form.push('C');
          }
        }
      }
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

    const doubleWinSet = new Set(Array.isArray(ev.doubleWinPlayerIds) ? ev.doubleWinPlayerIds : []);

    if (calc.isRanking) {
      const order = calc.rankingOrder || [];
      for (let j = 0; j < order.length; j++) {
        const pid = order[j];
        const st = statsMap[pid];
        if (!st) continue;
        const baseDelta = calc.rankingDeltas[pid] || 0;
        const skDelta = calc.rankingSkillDeltas[pid] || 0;
        const is2x = doubleWinSet.has(pid) && baseDelta > 0;
        const appliedDelta = is2x ? Math.round(baseDelta * 2 * 10) / 10 : baseDelta;
        ratingsMap[pid] = Math.round((ratingsMap[pid] + appliedDelta) * 10) / 10;
        st.elo = ratingsMap[pid];
        st.skillEloNet = Math.round((st.skillEloNet + skDelta) * 10) / 10;
        st.shieldEloNet = Math.round((st.shieldEloNet + calc.shield) * 10) / 10;
        if (is2x) st.adventEloNet = Math.round(((st.adventEloNet || 0) + baseDelta) * 10) / 10;
        if (skDelta > 0) { st.wins += 1; st.form.push('W'); }
        else if (skDelta < 0) { st.losses += 1; st.form.push('L'); }
        else { st.coops += 1; st.form.push('C'); }
        if (cat.isIrl) st.irlCount += 1; else st.onlineCount += 1;
        st.totalEventsCount += 1;
        st.totalMinutes += Number(ev.duration) || 0;
      }
    } else {
      const winners = (ev.winners || []).filter(id => statsMap[id]);
      const losers = (ev.losers || []).filter(id => statsMap[id]);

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
          st.totalEventsCount += 1;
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
          st.totalEventsCount += 1;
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
          st.totalEventsCount += 1;
          st.totalMinutes += Number(ev.duration) || 0;
          st.form.push('L');
        }
      }
    }

    // Bonus dla organizatora / gospodarza (osobny od ELO swing, bez zmiany W/L)
    if (ev.organizerId && statsMap[ev.organizerId] && calc.organizerBonus > 0) {
      const orgSt = statsMap[ev.organizerId];
      ratingsMap[ev.organizerId] = Math.round((ratingsMap[ev.organizerId] + calc.organizerBonus) * 10) / 10;
      orgSt.elo = ratingsMap[ev.organizerId];
      orgSt.organizerBonusNet = Math.round((orgSt.organizerBonusNet + calc.organizerBonus) * 10) / 10;
      orgSt.organizerCount += 1;
    }
  }

  const sortedLeaderboard = Object.values(statsMap).sort((a, b) => b.elo - a.elo || b.wins - a.wins);
  _simCacheKey = cacheKey;
  _simCacheResult = { sortedLeaderboard, ratingsMap, eventComputedMap };
  return _simCacheResult;
}

// ================= FORMULARZ DODAWANIA MECZU / WYJŚCIA (VERSUS / COOP / RANKING 1..N) =================
function populateEventOrganizerSelect() {
  const sel = document.getElementById('evOrganizerId');
  if (!sel) return;
  const cur = sel.value || '';
  sel.innerHTML = `<option value="">— Brak organizatora (bez bonusu) —</option>` +
    (appState.members || []).map(m =>
      `<option value="${m.id}" ${m.id === cur ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
    ).join('');
}

function recalculatePreview() {
  const { ratingsMap } = runChronologicalSimulation();
  const catEl = document.getElementById('evCategory');
  const modeEl = document.getElementById('evMode');
  if (!catEl || !modeEl) return;

  const catKey = catEl.value;
  const mode = modeEl.value;
  const aiBonus = Number(document.getElementById('evAiBonus')?.value) || 0;
  const organizerId = document.getElementById('evOrganizerId')?.value || '';

  const winners = Object.keys(participantRoles).filter(id => participantRoles[id] === 'WIN' || participantRoles[id] === 'COOP');
  const losers = Object.keys(participantRoles).filter(id => participantRoles[id] === 'LOSE');

  const sim = computeMatchDelta({
    category: catKey,
    mode,
    aiBonus,
    winners,
    losers,
    rankingOrder: rankingOrderDraft,
    rankingPlaces: rankingPlacesDraft,
    rankingScores: rankingScoresDraft,
    rankingScoreUnit: rankingScoreUnitDraft,
    organizerId
  }, ratingsMap);

  const winDeltaEl = document.getElementById('previewWinnersDelta');
  const loseDeltaEl = document.getElementById('previewLosersDelta');
  const winSubEl = document.getElementById('previewWinnersSub');
  const loseSubEl = document.getElementById('previewLosersSub');
  const probBadge = document.getElementById('eloWinProbBadge');
  const standardCards = document.getElementById('eloPreviewCards');
  const rankingPreviewBox = document.getElementById('eloRankingPreviewBox');
  const orgBadge = document.getElementById('previewOrganizerBonusBadge');

  if (orgBadge) {
    if (organizerId && sim.organizerBonus > 0) {
      const orgName = getMemberMap().get(organizerId)?.name || 'Organizator';
      orgBadge.textContent = `Bonus Organizatora (${orgName}): +${sim.organizerBonus.toFixed(1)} PC`;
      orgBadge.classList.remove('hidden');
    } else {
      orgBadge.classList.add('hidden');
    }
  }

  if (mode === 'RANKING') {
    if (standardCards) standardCards.classList.add('hidden');
    if (rankingPreviewBox) {
      rankingPreviewBox.classList.remove('hidden');
      if (rankingOrderDraft.length < 2) {
        rankingPreviewBox.innerHTML = `<div class="text-[11px] text-zinc-400">Dodaj minimum 2 graczy i ustaw miejsca 1., 2., 3., 4… powyżej (możesz też wpisać wyniki np. z kręgli).</div>`;
      } else {
        const unit = rankingScoreUnitDraft || 'pkt';
        rankingPreviewBox.innerHTML = (sim.rankingOrder || []).map(pid => {
          const m = getMemberMap().get(pid);
          const pl = sim.rankingPlaces?.[pid] || 1;
          const pLbl = formatPlaceLabel(pl, sim.placeCounts);
          const d = sim.rankingDeltas?.[pid] ?? 0;
          const sk = sim.rankingSkillDeltas?.[pid] ?? 0;
          const sign = d >= 0 ? '+' : '';
          const skSign = sk >= 0 ? '+' : '';
          const scNum = parseNumericScoreValue(rankingScoresDraft[pid]);
          const scTxt = scNum !== null ? ` <span class="text-[10px] font-mono text-zinc-400">(${scNum} ${escapeHtml(unit)})</span>` : '';
          return `
            <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono bg-zinc-900/90 border border-zinc-800 rounded-lg px-2.5 py-1">
              <span class="font-sans font-bold text-white"><span class="text-amber-300 font-mono mr-1.5">${pLbl}</span>${escapeHtml(m?.name || '?')}${scTxt}</span>
              <span>
                <span class="text-zinc-400 mr-1.5">(${skSign}${sk.toFixed(1)} skill + ${sim.shield.toFixed(1)} tarcza)</span>
                <strong class="${d >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${sign}${d.toFixed(1)} PC</strong>
              </span>
            </div>
          `;
        }).join('');
      }
    }
    const allTied = rankingOrderDraft.length >= 2 && Object.keys(sim.placeCounts || {}).length === 1;
    const tieSuffix = allTied ? ' (remis wszystkich)' : (sim.hasTies ? ' (z remisami)' : '');
    if (probBadge) probBadge.textContent = `Miejsca 1..${rankingOrderDraft.length}${tieSuffix} • Tarcza +${sim.shield.toFixed(1)}`;
    return;
  }

  if (standardCards) standardCards.classList.remove('hidden');
  if (rankingPreviewBox) rankingPreviewBox.classList.add('hidden');

  if (sim.isCoop) {
    if (probBadge) probBadge.textContent = 'Tryb Kooperacji / Wszyscy zyskują';
    if (winDeltaEl) winDeltaEl.textContent = `+${sim.winnerDelta.toFixed(1)} PC`;
    if (winSubEl) winSubEl.textContent = `Tarcza Aktywności (+${sim.shield.toFixed(1)})`;
    if (loseDeltaEl) {
      loseDeltaEl.textContent = `Brak przegranych`;
      loseDeltaEl.className = 'text-base font-bold text-zinc-400 mt-1';
    }
    if (loseSubEl) loseSubEl.textContent = 'Każdy obecny dostaje bonus';
  } else {
    const winPct = Math.round(sim.winProb * 100);
    if (probBadge) probBadge.textContent = `Śr. PC: ${sim.avgWinElo} vs ${sim.avgLoseElo} (${winPct}%)`;
    if (winDeltaEl) winDeltaEl.textContent = `+${sim.winnerDelta.toFixed(1)} PC`;
    if (winSubEl) winSubEl.textContent = `+${sim.eloSwing.toFixed(1)} (Mecz) + ${sim.shield.toFixed(1)} (Tarcza)`;

    const loseSign = sim.loserDelta >= 0 ? '+' : '';
    if (loseDeltaEl) {
      loseDeltaEl.textContent = `${loseSign}${sim.loserDelta.toFixed(1)} PC`;
      loseDeltaEl.className = sim.loserDelta >= 0
        ? 'text-xl font-extrabold text-amber-400 mt-0.5 font-mono'
        : 'text-xl font-extrabold text-rose-400 mt-0.5 font-mono';
    }
    if (loseSubEl) loseSubEl.textContent = `-${sim.eloSwing.toFixed(1)} (Strata) + ${sim.shield.toFixed(1)} (Tarcza)`;
  }
}

function handleModeChange() {
  const mode = document.getElementById('evMode').value;
  updateModeToggleButtonsUI(mode);
  if (mode === 'RANKING') {
    const curIds = Object.keys(participantRoles);
    curIds.forEach(id => {
      if (!rankingOrderDraft.includes(id)) {
        rankingOrderDraft.push(id);
        rankingPlacesDraft[id] = rankingOrderDraft.length;
      }
    });
    syncRankingDraftNormalization();
  } else {
    Object.keys(participantRoles).forEach(id => {
      if (mode === 'COOP') participantRoles[id] = 'COOP';
      else if (participantRoles[id] === 'COOP') participantRoles[id] = 'WIN';
    });
  }
  renderParticipantsSelector();
  recalculatePreview();
}

function cycleParticipantRole(memberId) {
  const mode = document.getElementById('evMode').value;
  if (mode === 'RANKING') {
    toggleRankingParticipant(memberId);
    return;
  }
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

function toggleRankingParticipant(memberId) {
  const idx = rankingOrderDraft.indexOf(memberId);
  if (idx !== -1) {
    rankingOrderDraft.splice(idx, 1);
    delete rankingPlacesDraft[memberId];
    delete rankingScoresDraft[memberId];
  } else {
    rankingOrderDraft.push(memberId);
    rankingPlacesDraft[memberId] = rankingOrderDraft.length;
  }
  syncRankingDraftNormalization();
  renderParticipantsSelector();
  recalculatePreview();
}

function addAllParticipantsToRanking() {
  (appState.members || []).forEach(m => {
    if (!rankingOrderDraft.includes(m.id)) {
      rankingOrderDraft.push(m.id);
      rankingPlacesDraft[m.id] = rankingOrderDraft.length;
    }
  });
  syncRankingDraftNormalization();
  renderParticipantsSelector();
  recalculatePreview();
}

function setRankingParticipantPlace(memberId, rawPlace) {
  if (!rankingOrderDraft.includes(memberId)) return;
  const pl = Math.max(1, Math.min(rankingOrderDraft.length, Math.floor(Number(rawPlace) || 1)));
  rankingPlacesDraft[memberId] = pl;
  syncRankingDraftNormalization();
  renderParticipantsSelector();
  recalculatePreview();
}

function setRankingParticipantScore(memberId, rawVal) {
  if (rawVal === '' || rawVal === null || rawVal === undefined) {
    delete rankingScoresDraft[memberId];
  } else {
    rankingScoresDraft[memberId] = String(rawVal);
  }
  recalculatePreview();
}

function setRankingScoreUnit(rawUnit) {
  rankingScoreUnitDraft = String(rawUnit || '').trim().slice(0, 12) || 'pkt';
  recalculatePreview();
}

function sortRankingByScores(direction = 'desc') {
  const res = computeRankingFromScores(rankingOrderDraft, rankingScoresDraft, direction);
  if (res.scoredCount < 2) {
    showToast('Wpisz wynik liczbowy przynajmniej dla 2 graczy, aby posortować automatycznie!', 'warn');
    return;
  }
  rankingOrderDraft = res.order;
  rankingPlacesDraft = res.places;
  syncRankingDraftNormalization();
  renderParticipantsSelector();
  recalculatePreview();
  showToast(direction === 'asc'
    ? 'Posortowano rosnąco (mniejszy wynik wyżej, np. czas) z uwzględnieniem remisów!'
    : 'Posortowano malejąco (większy wynik wyżej, np. kręgle) z uwzględnieniem remisów!', 'success');
}

function renumberRankingSequential() {
  const nextPlaces = {};
  rankingOrderDraft.forEach((id, idx) => { nextPlaces[id] = idx + 1; });
  rankingPlacesDraft = nextPlaces;
  renderParticipantsSelector();
  recalculatePreview();
}

function moveRankingParticipant(memberId, dir) {
  syncRankingDraftNormalization();
  const idx = rankingOrderDraft.indexOf(memberId);
  if (idx === -1) return;
  const target = idx + dir;
  if (target < 0 || target >= rankingOrderDraft.length) return;

  const otherId = rankingOrderDraft[target];
  const myPlace = rankingPlacesDraft[memberId] || (idx + 1);
  const otherPlace = rankingPlacesDraft[otherId] || (target + 1);

  if (myPlace === otherPlace) {
    // Rozbij remis: przesuwając w górę gracz zostaje wyżej (myPlace), a sąsiad schodzi niżej (myPlace + 1)
    if (dir < 0) rankingPlacesDraft[otherId] = myPlace + 1;
    else rankingPlacesDraft[memberId] = myPlace + 1;
  } else {
    rankingPlacesDraft[memberId] = otherPlace;
    rankingPlacesDraft[otherId] = myPlace;
  }

  const tmp = rankingOrderDraft[idx];
  rankingOrderDraft[idx] = rankingOrderDraft[target];
  rankingOrderDraft[target] = tmp;

  syncRankingDraftNormalization();
  renderParticipantsSelector();
  recalculatePreview();
}

function clearParticipantRoles() {
  participantRoles = {};
  rankingOrderDraft = [];
  rankingPlacesDraft = {};
  rankingScoresDraft = {};
  rankingScoreUnitDraft = 'pkt';
  renderParticipantsSelector();
  recalculatePreview();
}

function renderParticipantsSelector() {
  const container = document.getElementById('participantsSelector');
  const rankingBox = document.getElementById('rankingOrderBuilder');
  const hintLabel = document.getElementById('evParticipantsModeHint');
  if (!container) return;

  const mode = document.getElementById('evMode')?.value || 'VERSUS';
  const { ratingsMap } = runChronologicalSimulation();

  if (hintLabel) {
    if (mode === 'RANKING') {
      hintLabel.innerHTML = 'Kliknij uczestników gry (np. kręgle, dart, gokarty), potem ustaw miejsca <strong class="text-amber-300">1., 2., 3., 4…</strong> lub wpisz wyniki:';
    } else if (mode === 'COOP') {
      hintLabel.innerHTML = 'Kliknij osoby obecne na wspólnym spotkaniu (<span class="text-indigo-300 font-semibold">Obecny</span>):';
    } else {
      hintLabel.innerHTML = 'Kliknij osobę: <span class="text-emerald-400 font-semibold">Wygrany</span> → <span class="text-rose-400 font-semibold">Przegrany</span> → <span class="text-zinc-400">Nieobecny</span>';
    }
  }

  if (appState.members.length === 0) {
    container.innerHTML = `<span class="text-xs text-zinc-500 py-2">Brak osób w ekipie – dodaj kogoś poniżej!</span>`;
    if (rankingBox) rankingBox.classList.add('hidden');
    return;
  }

  container.innerHTML = appState.members.map(m => {
    const elo = Math.round(ratingsMap[m.id] || START_ELO);
    let styleClass = 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600';
    let badgeIcon = '';

    if (mode === 'RANKING') {
      const pos = rankingOrderDraft.indexOf(m.id);
      if (pos !== -1) {
        const compBadge = computeCompetitionRanks(rankingOrderDraft, rankingPlacesDraft);
        const pl = compBadge.places[m.id] || (pos + 1);
        styleClass = 'bg-amber-500/20 text-amber-200 border-amber-500/55';
        badgeIcon = formatPlaceLabel(pl, compBadge.placeCounts);
      }
    } else {
      const role = participantRoles[m.id];
      if (role === 'WIN') { styleClass = 'role-win'; badgeIcon = 'Wygrany'; }
      else if (role === 'LOSE') { styleClass = 'role-lose'; badgeIcon = 'Przegrany'; }
      else if (role === 'COOP') { styleClass = 'role-coop'; badgeIcon = 'Obecny'; }
    }

    return `
      <button type="button" onclick="cycleParticipantRole('${m.id}')"
        class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 ${styleClass}">
        <span class="w-2 h-2 rounded-full" style="background:${m.color}"></span>
        <span>${escapeHtml(m.name)}</span>
        <span class="text-[10px] opacity-80 font-mono">(${elo})</span>
        ${hasArmedAdventItem(m.id, 'DOUBLE_WIN') ? `<span class="text-[9px] font-mono font-extrabold px-1 rounded bg-emerald-500/25 text-emerald-300 border border-emerald-500/40" title="Aktywny mnożnik 2x">2x (${getArmedDoubleWinChargesText(m.id)})</span>` : ''}
        ${badgeIcon ? `<span class="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-black/25 font-mono font-bold">${badgeIcon}</span>` : ''}
      </button>
    `;
  }).join('');

  if (rankingBox) {
    if (mode !== 'RANKING') {
      rankingBox.classList.add('hidden');
    } else {
      rankingBox.classList.remove('hidden');
      const comp = syncRankingDraftNormalization();
      const total = rankingOrderDraft.length;
      const toolbarHtml = `
        <div class="flex flex-wrap items-center justify-between gap-1.5 pb-2 mb-1 border-b border-zinc-800/80 text-[11px]">
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" onclick="addAllParticipantsToRanking()" class="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 font-semibold transition">+ Wszyscy</button>
            <button type="button" onclick="sortRankingByScores('desc')" title="Większy wynik = lepsze miejsce (np. kręgle, dart, punkty)" class="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-500/40 font-bold transition">Sortuj wynik ↓</button>
            <button type="button" onclick="sortRankingByScores('asc')" title="Mniejszy wynik = lepsze miejsce (np. czas na gokartach, golf)" class="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/30 text-sky-300 border border-sky-500/35 font-semibold transition">Sortuj wynik ↑</button>
            ${comp.hasTies ? `<button type="button" onclick="renumberRankingSequential()" class="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 font-semibold transition">Rozbij remisy 1..${total}</button>` : ''}
          </div>
          <div class="flex items-center gap-1 text-[10px] text-zinc-400">
            <span>Jednostka:</span>
            <input type="text" value="${escapeHtml(rankingScoreUnitDraft)}" maxlength="12" oninput="setRankingScoreUnit(this.value)" placeholder="pkt" class="w-12 bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-center font-mono text-zinc-200" />
          </div>
        </div>
      `;

      if (total === 0) {
        rankingBox.innerHTML = toolbarHtml + `<div class="text-[11px] text-zinc-500 text-center py-2">Kliknij graczy powyżej lub „+ Wszyscy”, aby ułożyć tabelę miejsc 1., 2., 3., 4…</div>`;
      } else {
        const rowsHtml = rankingOrderDraft.map((pid, idx) => {
          const m = getMemberMap().get(pid);
          if (!m) return '';
          const pl = comp.places[pid] || (idx + 1);
          const isTied = (comp.placeCounts[pl] || 0) > 1;
          const placeOpts = Array.from({ length: total }, (_, k) => {
            const pNum = k + 1;
            return `<option value="${pNum}" ${pNum === pl ? 'selected' : ''}>${pNum}. miejsce</option>`;
          }).join('');
          const plColor = pl === 1 ? 'text-amber-300 border-amber-500/50'
            : (pl === 2 ? 'text-zinc-200 border-zinc-500/50'
              : (pl === 3 ? 'text-orange-300 border-orange-500/50' : 'text-zinc-400 border-zinc-700'));
          const scVal = rankingScoresDraft[pid] !== undefined ? rankingScoresDraft[pid] : '';
          return `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-zinc-950/90 border ${isTied ? 'border-sky-500/45' : 'border-amber-500/30'} rounded-lg px-2.5 py-1.5 text-xs">
              <div class="flex items-center gap-2 min-w-0 flex-1">
                <select onchange="setRankingParticipantPlace('${pid}', this.value)" class="bg-zinc-900 border rounded-md px-1.5 py-1 font-mono font-extrabold text-[11px] focus:outline-none ${plColor}">
                  ${placeOpts}
                </select>
                ${isTied ? `<span class="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40 shrink-0">ex aequo</span>` : ''}
                <span class="w-2 h-2 rounded-full shrink-0" style="background:${m.color}"></span>
                <span class="font-bold text-white truncate">${escapeHtml(m.name)}</span>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <input type="number" step="any" inputmode="decimal" value="${escapeHtml(scVal)}" oninput="setRankingParticipantScore('${pid}', this.value)" placeholder="Wynik (${escapeHtml(rankingScoreUnitDraft)})" class="w-20 sm:w-24 bg-zinc-900 border border-zinc-700 rounded-md px-2 py-1 text-right font-mono text-[11px] text-amber-200 placeholder-zinc-500" />
                <button type="button" onclick="moveRankingParticipant('${pid}', -1)" ${idx === 0 ? 'disabled' : ''} class="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-200 font-mono">↑</button>
                <button type="button" onclick="moveRankingParticipant('${pid}', 1)" ${idx === total - 1 ? 'disabled' : ''} class="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-200 font-mono">↓</button>
                <button type="button" onclick="toggleRankingParticipant('${pid}')" class="px-2 py-1 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 font-mono">✕</button>
              </div>
            </div>
          `;
        }).join('');
        rankingBox.innerHTML = toolbarHtml + rowsHtml + `<div class="text-[10px] text-zinc-500 pt-1">Ustawienie tego samego miejsca u 2+ osób daje remis <em>ex aequo</em> (np. 1., 2.=, 2.=, 4.). Pole „Wynik” jest opcjonalne.</div>`;
      }
    }
  }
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
    color: AVATAR_COLORS[appState.members.length % AVATAR_COLORS.length],
    avatarConfig: { presetId: 'character', bgStyle: 'solid' }
  };

  appState.members.push(newMember);
  const mode = document.getElementById('evMode')?.value || 'VERSUS';
  if (mode === 'RANKING') { rankingOrderDraft.push(newMember.id); rankingPlacesDraft[newMember.id] = rankingOrderDraft.length; syncRankingDraftNormalization(); }
  else participantRoles[newMember.id] = mode === 'COOP' ? 'COOP' : 'WIN';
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
      rankingOrderDraft = rankingOrderDraft.filter(id => id !== memberId);
      delete rankingPlacesDraft[memberId];
      delete rankingScoresDraft[memberId];
      syncRankingDraftNormalization();

      appState.events = appState.events
        .map(ev => {
          const nextCustom = { ...(ev.customDeltas || {}) };
          delete nextCustom[memberId];
          let rankingPatch = {};
          if (Array.isArray(ev.rankingOrder)) {
            const filteredOrder = ev.rankingOrder.filter(id => id !== memberId);
            const rawPlaces = ev.rankingPlaces ? { ...ev.rankingPlaces } : null;
            if (rawPlaces) delete rawPlaces[memberId];
            const comp = computeCompetitionRanks(filteredOrder, rawPlaces);
            rankingPatch = {
              rankingOrder: comp.order,
              ...(rawPlaces ? { rankingPlaces: comp.places } : {})
            };
          }
          let scoresPatch = {};
          if (ev.rankingScores && typeof ev.rankingScores === 'object') {
            const nextScores = { ...ev.rankingScores };
            delete nextScores[memberId];
            scoresPatch = Object.keys(nextScores).length > 0 ? { rankingScores: nextScores } : { rankingScores: undefined };
          }
          const updated = {
            ...ev,
            winners: (ev.winners || []).filter(id => id !== memberId),
            losers: (ev.losers || []).filter(id => id !== memberId),
            ...rankingPatch,
            ...scoresPatch,
            ...(ev.organizerId === memberId ? { organizerId: '', organizerBonus: 0 } : {}),
            customDeltas: nextCustom
          };
          if (updated.rankingScores === undefined) delete updated.rankingScores;
          return updated;
        })
        .filter(ev => {
          if (ev.mode === 'SEASON_TRANSFER') return Object.keys(ev.customDeltas || {}).length > 0;
          if (ev.mode === 'RANKING') return (ev.rankingOrder || []).length > 0;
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
  const organizerId = (document.getElementById('evOrganizerId')?.value || '').trim();
  let winners = [];
  let losers = [];
  let rankingOrder = [];
  let rankingPlaces = {};
  let rankingScores = {};
  let hasScores = false;

  if (mode === 'RANKING') {
    const comp = syncRankingDraftNormalization();
    rankingOrder = [...comp.order];
    rankingPlaces = { ...comp.places };
    if (rankingOrder.length < 2) {
      showToast('W trybie Ranking (1., 2., 3., 4…) dodaj minimum 2 graczy!', 'warn');
      return;
    }
    rankingOrder.forEach(pid => {
      const sc = parseNumericScoreValue(rankingScoresDraft[pid]);
      if (sc !== null) {
        rankingScores[pid] = sc;
        hasScores = true;
      }
    });
    const splitHalf = Math.ceil(rankingOrder.length / 2);
    winners = rankingOrder.slice(0, splitHalf);
    losers = rankingOrder.slice(splitHalf);
  } else {
    winners = Object.keys(participantRoles).filter(id => participantRoles[id] === 'WIN' || participantRoles[id] === 'COOP');
    losers = Object.keys(participantRoles).filter(id => participantRoles[id] === 'LOSE');
    if (winners.length === 0 && losers.length === 0) {
      showToast('Zaznacz uczestników wydarzenia!', 'warn');
      return;
    }
    if (mode === 'VERSUS' && (winners.length === 0 || losers.length === 0)) {
      showToast('W trybie Rywalizacji wskaż minimum 1 Wygranego i 1 Przegranego (lub wybierz Kooperację / Ranking)!', 'warn');
      return;
    }
  }

  const totalPartCount = mode === 'RANKING' ? rankingOrder.length : (winners.length + (mode === 'COOP' ? 0 : losers.length));
  const organizerBonus = organizerId ? computeOrganizerBonus(organizerId, totalPartCount) : 0;

  const newEvent = {
    id: 'ev_' + Date.now(),
    title: document.getElementById('evTitle').value.trim(),
    category: document.getElementById('evCategory').value,
    mode,
    date: document.getElementById('evDate').value,
    duration: Number(document.getElementById('evDuration').value) || 90,
    aiBonus: Number(document.getElementById('evAiBonus').value) || 0,
    winners,
    losers: mode === 'COOP' ? [] : losers,
    ...(mode === 'RANKING' ? { rankingOrder, rankingPlaces, ...(hasScores ? { rankingScores, rankingScoreUnit: rankingScoreUnitDraft || 'pkt' } : {}) } : {}),
    ...(organizerId ? { organizerId, organizerBonus } : {}),
    comment: document.getElementById('evComment').value.trim() || (mode === 'RANKING' ? 'Klasyfikacja 1..N (ELO każdy-z-każdym).' : 'Zarejestrowano wynik w systemie ELO.')
  };

  await ensureFreshStateBeforeWrite();
  const { ratingsMap: freshRatings } = runChronologicalSimulation();
  const simCheck = computeMatchDelta(newEvent, freshRatings);
  const doubleWinIds = [];
  const doubleWinNotes = [];

  if (mode === 'RANKING') {
    const skMap = simCheck.rankingSkillDeltas || {};
    const anyNeg = rankingOrder.some(id => (skMap[id] || 0) < 0);
    if (anyNeg) {
      newEvent.winners = rankingOrder.filter(id => (skMap[id] || 0) >= 0);
      newEvent.losers = rankingOrder.filter(id => (skMap[id] || 0) < 0);
    } else {
      newEvent.winners = [...rankingOrder];
      newEvent.losers = [];
    }
    rankingOrder.forEach(pid => {
      if (!hasArmedAdventItem(pid, 'DOUBLE_WIN')) return;
      const mObj = appState.members.find(x => x.id === pid);
      const pName = mObj ? mObj.name : 'Gracz';
      const d = simCheck.rankingDeltas?.[pid] || 0;
      if (d > 0) {
        const doubledVal = (d * 2).toFixed(1);
        const consumed = consumeArmedDoubleWin(pid, `Podwojono zysk w rankingu "${newEvent.title}" (+${doubledVal} PC)`);
        if (consumed) {
          doubleWinIds.push(pid);
          doubleWinNotes.push(`${pName}: +${doubledVal} PC`);
        }
      } else {
        const consumed = consumeArmedDoubleWin(pid, `Spalono ładunek w rankingu "${newEvent.title}"`);
        if (consumed) doubleWinNotes.push(`${pName}: spalono ładunek`);
      }
    });
  } else {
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
        }
      } else {
        const consumed = consumeArmedDoubleWin(pid, `Spalono ładunek w meczu: ${newEvent.title}`);
        if (consumed) doubleWinNotes.push(`${pName}: spalono ładunek`);
      }
    });

    matchLosers.forEach(pid => {
      if (!hasArmedAdventItem(pid, 'DOUBLE_WIN')) return;
      const mObj = appState.members.find(x => x.id === pid);
      const pName = mObj ? mObj.name : 'Gracz';
      const consumed = consumeArmedDoubleWin(pid, `Spalono ładunek przy przegranej w meczu: ${newEvent.title}`);
      if (consumed) doubleWinNotes.push(`${pName}: spalono ładunek przy porażce`);
    });
  }

  if (doubleWinIds.length > 0) newEvent.doubleWinPlayerIds = doubleWinIds;
  if (doubleWinNotes.length > 0) newEvent.comment = `${newEvent.comment} [Mnożnik 2x: ${doubleWinNotes.join('; ')}]`;

  appState.events.unshift(newEvent);
  const bountyAwarded = (typeof evaluateAndAwardBountiesInMemory === 'function') ? evaluateAndAwardBountiesInMemory() : [];
  await persistState();

  document.getElementById('evTitle').value = '';
  document.getElementById('evAiBonus').value = '0';
  document.getElementById('evComment').value = '';
  document.getElementById('aiPromptInput').value = '';
  const orgSel = document.getElementById('evOrganizerId');
  if (orgSel) orgSel.value = '';
  clearParticipantRoles();
  closeAddEventModal();

  renderAll();
  showToast('Zapisano wydarzenie i przeliczono Punkty Chwały (PC)!', 'success');
  sendDiscordWebhookNotification(`Nowe spotkanie: ${newEvent.title}`, `${newEvent.comment || ''}`, 0x6366f1);
  if (bountyAwarded.length > 0 && typeof notifyCompletedBounties === 'function') {
    notifyCompletedBounties(bountyAwarded);
  }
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
  const memberNames = appState.members.map(m => `${m.name}${m.alias2v2 ? ` (${m.alias2v2})` : ''}`).join(', ');
  const prompt = `Jesteś Sędzią Głównego Rankingu (Punkty Chwały – PC) dla grupy znajomych.
Lista członków ekipy: [${memberNames}].
Opis wydarzenia: "${text}".
Jeśli opis opisuje klasyfikację miejsc 1..N (np. kręgle, gokarty, dart, poker: "1. Janek 164, 2. Kuba 142, 2. Michał 142, 4. Tomek 118"), użyj mode="RANKING", wypełnij "rankingEntries" (uwzględniając remisy ex aequo przez identyczne "place" oraz opcjonalny wynik liczbowy "score") i "rankingScoreUnit" (np. "pkt" lub "s").
Zwróć WYŁĄCZNIE czysty JSON:
{
  "title": "Krótka nazwa meczu/aktywności",
  "category": "IRL_SPORT" | "ONLINE_GAMING" | "IRL_CHILL" | "IRL_TRIP",
  "mode": "VERSUS" | "COOP" | "RANKING",
  "duration": int_minuty,
  "aiBonus": int_od_-5_do_15,
  "winnersNames": ["Imię1"],
  "losersNames": ["Imię2"],
  "rankingOrderNames": [],
  "rankingEntries": [],
  "rankingScoreUnit": "pkt",
  "organizerName": "",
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
  else if (/(kręgl|kregl|bilard|dart|poker|gokart|grill|piwo|pizza|plansz|kino|chill|ognisko)/.test(lower)) category = 'IRL_CHILL';

  let duration = category === 'ONLINE_GAMING' ? 60 : 120;
  const hourMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(h|godz)/);
  if (hourMatch) duration = Math.round(parseFloat(hourMatch[1].replace(',', '.')) * 60);

  const findMembersWithPositions = (segment) => {
    const segLow = (segment || '').toLowerCase();
    const hits = [];
    appState.members.forEach(m => {
      const fullLow = m.name.toLowerCase();
      const stem = fullLow.slice(0, Math.max(3, fullLow.length - 1));
      const aliasLow = (m.alias2v2 || '').toLowerCase();
      let pos = -1;
      [fullLow, aliasLow, stem].forEach(token => {
        if (!token) return;
        const idx = segLow.indexOf(token);
        if (idx !== -1 && (pos === -1 || idx < pos)) pos = idx;
      });
      if (pos !== -1) hits.push({ id: m.id, pos });
    });
    hits.sort((a, b) => a.pos - b.pos);
    return hits.map(h => h.id);
  };
  const findMembersInText = findMembersWithPositions;

  let mode = document.getElementById('evMode')?.value || 'VERSUS';
  let winnersIds = [];
  let losersIds = [];
  const textDetected = findMembersWithPositions(text);

  // Wykryj jawne pozycje typu "1. Janek 164, 2. Kuba 142, 2. Michał 142, 4. Tomek 118"
  const explicitEntries = [];
  const entryRegex = /(?:^|[,;:\n]|\s+(?=\d{1,2}\s*[.)]))\s*(\d{1,2})\s*[.)]\s*([^\d,;:.\n]+?)(?:\s+(-?\d+(?:[.,]\d+)?)\s*(pkt|pk|p|s|sek|min|m|goli|gole)?)?(?=[,;\n]|(?:\.\s)|(?:\s+\d{1,2}\s*[.)])|$)/gi;
  let em;
  const seenExplicit = new Set();
  let detectedUnit = 'pkt';
  while ((em = entryRegex.exec(text)) !== null) {
    const pl = Math.max(1, parseInt(em[1], 10));
    const segNames = findMembersWithPositions(em[2]);
    if (segNames.length === 0) continue;
    const scRaw = em[3] !== undefined ? parseNumericScoreValue(em[3]) : null;
    if (em[4]) detectedUnit = em[4].toLowerCase().replace(/^pk$|^p$/, 'pkt').replace(/^sek$/, 's');
    segNames.forEach(mid => {
      if (!seenExplicit.has(mid)) {
        seenExplicit.add(mid);
        explicitEntries.push({ id: mid, place: pl, score: scRaw });
      }
    });
  }

  if (explicitEntries.length >= 2) {
    applyJudgeToForm({
      title: text.length > 55 ? text.slice(0, 55).trim() + '...' : text,
      category,
      mode: 'RANKING',
      duration,
      aiBonus: 0,
      rankingEntries: explicitEntries,
      rankingScoreUnit: detectedUnit,
      comment: `Sędzia AI: Rozpoznano miejsca 1..${explicitEntries.length} (${CATEGORIES[category].label}).`
    });
    return;
  }

  if (/(gokart|kręgl|kregl|poker|dart|1\.|pierwsz.*drug|miejsc)/i.test(lower) && textDetected.length >= 2) {
    mode = 'RANKING';
    applyJudgeToForm({
      title: text.length > 55 ? text.slice(0, 55).trim() + '...' : text,
      category,
      mode: 'RANKING',
      duration,
      aiBonus: 0,
      rankingOrderIds: textDetected,
      comment: `Sędzia AI: Wykryto klasyfikację miejsc 1..${textDetected.length} wg kolejności w opisie (${CATEGORIES[category].label}).`
    });
    return;
  }

  if (/(wygra|pokona|ogra|przegra|vs|\d+:\d+)/i.test(lower)) {
    const vsSplit = text.split(/ (?:z|ze|vs|przeciwko) /i);
    if (vsSplit.length >= 2) {
      winnersIds = findMembersInText(vsSplit[0]);
      losersIds = findMembersInText(vsSplit.slice(1).join(' ')).filter(id => !winnersIds.includes(id));
      mode = 'VERSUS';
    }
  }

  if (winnersIds.length === 0 && losersIds.length === 0 && textDetected.length > 0) {
    if (category === 'IRL_CHILL' || category === 'IRL_TRIP' || textDetected.length < 2) {
      mode = 'COOP';
      winnersIds = textDetected;
    } else {
      mode = 'VERSUS';
      const half = Math.ceil(textDetected.length / 2);
      winnersIds = textDetected.slice(0, half);
      losersIds = textDetected.slice(half);
    }
  }

  let aiBonus = 0;
  if (/(deszcz|ulew|śnieg|mróz)/.test(lower)) aiBonus += 4;

  applyJudgeToForm({
    title: text.length > 55 ? text.slice(0, 55).trim() + '...' : text,
    category,
    mode,
    duration,
    aiBonus,
    winnersIds,
    losersIds,
    comment: `Sędzia AI: Rozpoznano ${mode === 'VERSUS' ? 'pojedynek ELO' : 'wspólne wyjście'} (${CATEGORIES[category].label}).`
  });
}

function applyJudgeToForm(res) {
  const titleEl = document.getElementById('evTitle');
  if (res.title && titleEl) titleEl.value = res.title;
  if (res.category && CATEGORIES[res.category]) document.getElementById('evCategory').value = res.category;
  if (res.duration) document.getElementById('evDuration').value = res.duration;
  if (typeof res.aiBonus === 'number') document.getElementById('evAiBonus').value = res.aiBonus;
  const commentEl = document.getElementById('evComment');
  if (res.comment && commentEl) commentEl.value = res.comment;

  const matchName = (name) => {
    const clean = String(name || '').toLowerCase().trim();
    if (!clean) return null;
    return appState.members.find(m =>
      m.name.toLowerCase() === clean ||
      m.name.toLowerCase().includes(clean.slice(0, Math.max(3, clean.length - 1))) ||
      (m.alias2v2 && m.alias2v2.toLowerCase() === clean)
    );
  };

  if (res.organizerName) {
    const orgM = matchName(res.organizerName);
    const orgSel = document.getElementById('evOrganizerId');
    if (orgM && orgSel) orgSel.value = orgM.id;
  }

  if (res.mode === 'RANKING') {
    document.getElementById('evMode').value = 'RANKING';
    updateModeToggleButtonsUI('RANKING');
    const nextOrder = [];
    const nextPlaces = {};
    const nextScores = {};

    if (Array.isArray(res.rankingEntries) && res.rankingEntries.length > 0) {
      res.rankingEntries.forEach((ent, idx) => {
        if (!ent) return;
        const m = ent.id ? getMemberMap().get(String(ent.id)) : matchName(ent.name);
        if (!m || nextOrder.includes(m.id)) return;
        nextOrder.push(m.id);
        const pl = Math.floor(Number(ent.place));
        nextPlaces[m.id] = (Number.isFinite(pl) && pl >= 1) ? pl : (idx + 1);
        const sc = parseNumericScoreValue(ent.score);
        if (sc !== null) nextScores[m.id] = String(sc);
      });
      if (res.rankingScoreUnit) rankingScoreUnitDraft = String(res.rankingScoreUnit).trim().slice(0, 12) || 'pkt';
    }

    if (nextOrder.length === 0) {
      let ids = Array.isArray(res.rankingOrderIds) ? [...res.rankingOrderIds] : [];
      if (ids.length === 0 && Array.isArray(res.rankingOrderNames)) {
        res.rankingOrderNames.forEach(n => {
          const m = matchName(n);
          if (m && !ids.includes(m.id)) ids.push(m.id);
        });
      }
      ids.forEach((id, idx) => {
        if (!nextOrder.includes(id)) {
          nextOrder.push(id);
          nextPlaces[id] = idx + 1;
        }
      });
    }

    if (nextOrder.length > 0) {
      rankingOrderDraft = nextOrder;
      rankingPlacesDraft = nextPlaces;
      rankingScoresDraft = nextScores;
      syncRankingDraftNormalization();
    }
    renderParticipantsSelector();
    return;
  }

  let resolvedWinIds = Array.isArray(res.winnersIds) ? [...res.winnersIds] : [];
  if (resolvedWinIds.length === 0 && Array.isArray(res.winnersNames)) {
    res.winnersNames.forEach(n => { const m = matchName(n); if (m) resolvedWinIds.push(m.id); });
  }
  let resolvedLoseIds = Array.isArray(res.losersIds) ? [...res.losersIds] : [];
  if (resolvedLoseIds.length === 0 && Array.isArray(res.losersNames)) {
    res.losersNames.forEach(n => { const m = matchName(n); if (m && !resolvedWinIds.includes(m.id)) resolvedLoseIds.push(m.id); });
  }

  if (resolvedWinIds.length > 0 && resolvedLoseIds.length > 0) {
    participantRoles = {};
    document.getElementById('evMode').value = 'VERSUS';
    updateModeToggleButtonsUI('VERSUS');
    resolvedWinIds.forEach(id => { participantRoles[id] = 'WIN'; });
    resolvedLoseIds.forEach(id => { if (!participantRoles[id]) participantRoles[id] = 'LOSE'; });
  } else if (resolvedWinIds.length > 0) {
    participantRoles = {};
    const finalMode = res.mode || 'COOP';
    document.getElementById('evMode').value = finalMode;
    updateModeToggleButtonsUI(finalMode);
    resolvedWinIds.forEach(id => { participantRoles[id] = finalMode === 'COOP' ? 'COOP' : 'WIN'; });
  }

  renderParticipantsSelector();
}

// ================= RENDEROWANIE CAŁEGO WIDOKU (7 ZAKŁADEK) =================
let currentActiveTab = 'dashboard';

function updateNavBadgesOnly() {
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
  const unusedItemsCnt = getPlayerInventory(activeId).filter(it => it && !it.used).length;
  const navInv = document.getElementById('navInventoryBadge');
  if (navInv) navInv.textContent = unusedItemsCnt;

  const navBty = document.getElementById('navBountyBadge');
  if (navBty) {
    const bActiveCnt = (appState.bountySystem?.enabled !== false && Array.isArray(appState.bountySystem?.activeSlots))
      ? appState.bountySystem.activeSlots.length
      : 0;
    navBty.textContent = bActiveCnt;
    navBty.classList.toggle('hidden', bActiveCnt === 0);
  }
  const navAdvDot = document.getElementById('navAdventReadyDot');
  if (navAdvDot) {
    const showAdvDot = (typeof isAdventTodayUnopenedForMe === 'function') && isAdventTodayUnopenedForMe();
    navAdvDot.classList.toggle('hidden', !showAdvDot);
  }

  const adminUnlockedNow = (typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked);
  const navAdminBtn = document.getElementById('tabBtn-admin');
  if (navAdminBtn) {
    navAdminBtn.classList.toggle('hidden', !adminUnlockedNow);
  }
  const navAdminBadge = document.getElementById('navAdminStatusBadge');
  if (navAdminBadge) {
    navAdminBadge.textContent = adminUnlockedNow ? 'ON' : 'PIN';
    navAdminBadge.className = adminUnlockedNow
      ? 'text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-bold'
      : 'text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono';
  }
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
    renderDashboardPodium(simData.sortedLeaderboard);
    if (typeof renderDashboardBountyStrip === 'function') renderDashboardBountyStrip(simData);
    renderMemberFilterDropdown();
    renderLeaderboard(simData.sortedLeaderboard, simData);
    renderSeason2027AwardsSection(simData.sortedLeaderboard);
    renderEventsLog(simData.eventComputedMap);
  } else if (currentActiveTab === 'bets') {
    renderActiveBetsSection(simData.ratingsMap);
  } else if (currentActiveTab === 'league2v2') {
    renderLeague2v2Tab();
  } else if (currentActiveTab === 'profile') {
    renderProfileInventoryTab(simData);
  } else if (currentActiveTab === 'events') {
    renderEventsArchiveTab(simData);
  } else if (currentActiveTab === 'config') {
    populateConfigInputs();
  } else if (currentActiveTab === 'admin') {
    renderMembersManagementTab(simData.sortedLeaderboard);
    renderAdminBetsManager();
    if (typeof renderAdminBountyManager === 'function') renderAdminBountyManager();
  }

  if (typeof isWrappedModalOpen === 'function' && isWrappedModalOpen() && typeof renderWrappedStats === 'function') {
    renderWrappedStats(simData.sortedLeaderboard);
  }
}

function renderDashboardPodium(rows) {
  const podiumEl = document.getElementById('dashboardPodiumGrid');
  if (!podiumEl) return;
  const top3 = (rows || []).slice(0, 3);
  if (top3.length === 0) {
    podiumEl.innerHTML = '';
    return;
  }
  const styles = [
    { place: '#1 LIDER', border: 'border-amber-400/50 bg-amber-500/5', numCls: 'text-amber-300' },
    { place: '#2 WICELIDER', border: 'border-zinc-400/40 bg-zinc-800/30', numCls: 'text-zinc-200' },
    { place: '#3 PODIUM', border: 'border-orange-500/40 bg-orange-950/20', numCls: 'text-orange-300' }
  ];
  podiumEl.innerHTML = top3.map((row, i) => {
    const st = styles[i];
    const diff = Math.round((row.elo - START_ELO) * 10) / 10;
    return `
      <div onclick="openPlayerProfileModal('${row.member.id}')" class="glass rounded-xl px-3.5 py-2.5 border ${st.border} flex items-center justify-between gap-2.5 cursor-pointer hover:border-indigo-400/60 transition">
        <div class="flex items-center gap-2.5 min-w-0">
          ${renderAvatarHtml(row.member, { size: 'md', showFrame: true })}
          <div class="min-w-0">
            <div class="text-[10px] font-mono font-extrabold uppercase ${st.numCls}">${st.place}</div>
            <div class="text-sm font-extrabold text-white truncate">${escapeHtml(row.member.name)}</div>
          </div>
        </div>
        <div class="text-right shrink-0 font-mono">
          <div class="text-base font-extrabold text-indigo-400">${row.elo.toFixed(1)}</div>
          <div class="text-[10px] ${diff >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${diff >= 0 ? '+' : ''}${diff.toFixed(1)}</div>
        </div>
      </div>
    `;
  }).join('');
}

// ================= SEKCJA „NAGRODY SEZONU 2027” (KATEGORIE POBOCZNE) =================
function renderSeason2027AwardsSection(rows) {
  const grid = document.getElementById('season2027AwardsGrid');
  if (!grid || !Array.isArray(rows) || rows.length === 0) return;

  const accentBorderMap = {
    emerald: 'border-emerald-500/35 text-emerald-300',
    amber: 'border-amber-500/35 text-amber-300',
    sky: 'border-sky-500/35 text-sky-300',
    purple: 'border-purple-500/35 text-purple-300',
    indigo: 'border-indigo-500/35 text-indigo-300'
  };

  grid.innerHTML = SEASON_2027_AWARD_CATEGORIES.map(cat => {
    let bestRow = null;
    let bestVal = -Infinity;

    if (cat.metric === 'elo2v2') {
      const players2v2 = Object.values(appState.league2v2?.players || {}).filter(p => ((p.w || 0) + (p.l || 0)) > 0);
      players2v2.sort((a, b) => b.elo - a.elo);
      const top2v2 = players2v2[0];
      if (top2v2) {
        const linked = findMemberFor2v2Nick(top2v2.name);
        bestRow = linked ? { member: linked } : { member: { id: '', name: top2v2.name, color: '#a855f7' } };
        bestVal = Math.round(top2v2.elo);
      }
    } else {
      rows.forEach(r => {
        const val = Number(r[cat.metric]) || 0;
        if (val > bestVal) {
          bestVal = val;
          bestRow = r;
        }
      });
    }

    const hasData = bestRow && bestVal > 0;
    const stylePair = (accentBorderMap[cat.accent] || accentBorderMap.indigo).split(' ');
    const valStr = !hasData
      ? 'Brak lidera'
      : (cat.metric === 'betsEloNet' ? `+${bestVal.toFixed(1)} ${cat.unit}` : `${Math.round(bestVal)} ${cat.unit}`);

    return `
      <div title="${escapeHtml(cat.desc)}" class="bg-zinc-900/85 border ${stylePair[0]} rounded-xl px-3 py-2.5 flex flex-col justify-between gap-1.5">
        <div class="flex items-center justify-between gap-1">
          <span class="text-[10px] font-extrabold uppercase tracking-wider truncate ${stylePair[1]}">${escapeHtml(cat.title)}</span>
          <span class="text-[10px] font-mono text-zinc-400 shrink-0">${escapeHtml(valStr)}</span>
        </div>
        <div class="flex items-center gap-2">
          ${hasData ? renderAvatarHtml(bestRow.member, { size: 'xs', showFrame: true }) : ''}
          <span class="text-xs font-extrabold text-white truncate">${hasData ? escapeHtml(bestRow.member.name) : '—'}</span>
        </div>
      </div>
    `;
  }).join('');
}

function renderMemberFilterDropdown() {
  const sel = document.getElementById('filterMember');
  if (!sel) return;
  const current = sel.value || 'ALL';
  sel.innerHTML = `<option value="ALL">Wszyscy gracze (${appState.members.length})</option>` +
    appState.members.map(m => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join('');
  sel.value = appState.members.some(m => m.id === current) ? current : 'ALL';
}

function renderLeaderboard(rows, simData = null) {
  const tbody = document.getElementById('leaderboardBody');
  if (!tbody) return;
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-zinc-500">Brak graczy w ekipie. Dodaj kogoś w Panelu Admina → Ekipa!</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((row, idx) => {
    const medal = idx === 0 ? '<span class="text-amber-400 font-mono">01</span>' : idx === 1 ? '<span class="text-zinc-300 font-mono">02</span>' : idx === 2 ? '<span class="text-orange-400 font-mono">03</span>' : `<span class="text-zinc-500 font-mono">${String(idx + 1).padStart(2, '0')}</span>`;
    const totalCompetitive = row.wins + row.losses;
    const winRate = totalCompetitive > 0 ? Math.round((row.wins / totalCompetitive) * 100) + '%' : '—';
    const diffFromStart = Math.round((row.elo - START_ELO) * 10) / 10;
    const diffStr = diffFromStart >= 0 ? `+${diffFromStart.toFixed(1)}` : `${diffFromStart.toFixed(1)}`;
    const muscleNet = Math.round((row.skillEloNet + row.season2v2Net) * 10) / 10;
    const muscleSign = muscleNet >= 0 ? '+' : '';
    const betsNet = Math.round((row.betsEloNet || 0) * 10) / 10;
    const betsSign = betsNet >= 0 ? '+' : '';
    const skillSign = row.skillEloNet >= 0 ? '+' : '';
    const s2v2Sign = row.season2v2Net >= 0 ? '+' : '';

    const last5 = row.form.slice(-5).map(f => {
      if (f === 'W') return `<span class="w-5 h-5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold inline-flex items-center justify-center">W</span>`;
      if (f === 'L') return `<span class="w-5 h-5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-bold inline-flex items-center justify-center">L</span>`;
      return `<span class="w-5 h-5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[10px] font-bold inline-flex items-center justify-center">C</span>`;
    }).join(' ');

    const isAdvent24 = hasCompletedAdvent2026(row.member.id);
    const frameMeta = getAvatarFrameRenderMeta(row.member.id);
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
          <div onclick="openPlayerProfileModal('${row.member.id}')" class="flex items-center gap-2.5 cursor-pointer group" title="Kliknij, aby zobaczyć profil, szafę i wszystkie 30 odznak">
            ${renderAvatarHtml(row.member, { size: 'sm', showFrame: true, extraClass: 'group-hover:scale-105 transition' })}
            <div>
              <div class="font-bold text-white group-hover:text-indigo-300 transition flex flex-wrap items-center gap-1.5">
                <span class="underline ${nameAccentCls} underline-offset-2">${escapeHtml(row.member.name)}</span>
                ${frameMeta ? `<span title="${escapeHtml(frameMeta.badgeTitle)}" class="ui-detailed-only text-[10px] px-1.5 py-0.5 rounded border font-mono font-extrabold ${frameChipCls}">${escapeHtml(frameMeta.badgeLabel)}</span>` : ''}
                ${hasArmedAdventItem(row.member.id, 'DOUBLE_WIN') ? `<span title="Aktywne Podwojenie Wygranej (2x PC)" class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-extrabold">2x (${getArmedDoubleWinChargesText(row.member.id)})</span>` : ''}
                ${getRankTierBadge(row.elo)}
                <span class="ui-detailed-only inline-flex flex-wrap items-center gap-1">${renderMemberMiniBadgesHtml(row.member.id, simData)}</span>
              </div>
              <div class="ui-detailed-only text-[10px] text-zinc-500 font-mono">${row.irlCount} IRL · ${row.onlineCount} Online${row.organizerCount > 0 ? ` · ${row.organizerCount}× Org` : ''}</div>
            </div>
          </div>
        </td>
        <td class="py-3 px-2 text-right font-mono">
          <div class="font-extrabold text-indigo-400 text-base">${row.elo.toFixed(1)}</div>
          <div class="ui-detailed-only text-[10px] ${diffFromStart >= 0 ? 'text-emerald-400' : 'text-rose-400'}">(${diffStr})</div>
        </td>
        <td class="py-3 px-2 text-center text-xs font-semibold font-mono">
          <span class="text-emerald-400">${row.wins}W</span>-<span class="text-rose-400">${row.losses}L</span>
          ${row.coops > 0 ? `<span class="ui-detailed-only text-indigo-300">(${row.coops}C)</span>` : ''}
        </td>
        <td class="ui-detailed-only py-3 px-2 text-center text-xs font-bold text-zinc-200">${winRate}</td>
        <td class="ui-detailed-only py-3 px-2 text-right text-xs font-mono">
          <span class="${muscleNet >= 0 ? 'text-emerald-400' : 'text-rose-400'} font-semibold" title="Mięśnie: Wydarzenia (${skillSign}${row.skillEloNet.toFixed(1)}) + Liga 2v2 (${s2v2Sign}${row.season2v2Net.toFixed(1)})">${muscleSign}${muscleNet.toFixed(0)}</span>
          <span class="text-zinc-600">/</span>
          <span class="${betsNet >= 0 ? 'text-amber-300' : 'text-rose-400'} font-bold" title="Mózg: Zakłady (${betsSign}${betsNet.toFixed(1)} PC)">${betsSign}${betsNet.toFixed(0)}</span>
          <span class="text-zinc-600">/</span>
          <span class="text-indigo-300 font-semibold" title="Tarcza Aktywności IRL">+${row.shieldEloNet.toFixed(0)}</span>
          ${row.organizerBonusNet > 0 ? `<span class="text-zinc-600">/</span><span class="text-sky-300 font-semibold" title="Bonus Organizatora">+${row.organizerBonusNet.toFixed(0)}</span>` : ''}
        </td>
        <td class="ui-detailed-only py-3 px-2 text-center">${last5 || '<span class="text-xs text-zinc-500">—</span>'}</td>
      </tr>
    `;
  }).join('');
}

function renderEventsLog(eventComputedMap) {
  const container = document.getElementById('eventsLogContainer');
  if (!container) return;
  const catFilter = document.getElementById('filterCategory')?.value || 'ALL';
  const memFilter = document.getElementById('filterMember')?.value || 'ALL';

  const filtered = appState.events.filter(ev => {
    if (catFilter !== 'ALL' && ev.category !== catFilter) return false;
    const customIds = Object.keys(ev.customDeltas || {});
    const commMemberId = ev.creatorCommission?.memberId ? [String(ev.creatorCommission.memberId)] : [];
    const orgId = ev.organizerId ? [String(ev.organizerId)] : [];
    const rankIds = Array.isArray(ev.rankingOrder) ? ev.rankingOrder : [];
    const allInEv = [...(ev.winners || []), ...(ev.losers || []), ...rankIds, ...customIds, ...commMemberId, ...orgId];
    if (memFilter !== 'ALL' && !allInEv.includes(memFilter)) return false;
    return true;
  });

  const countEl = document.getElementById('eventsCountBadge');
  if (countEl) countEl.textContent = filtered.length;

  if (filtered.length === 0) {
    container.innerHTML = `<div class="text-center py-8 text-sm text-zinc-500">Brak zarejestrowanych wydarzeń dla wybranych filtrów.</div>`;
    return;
  }

  container.innerHTML = filtered.map(ev => {
    const cat = CATEGORIES[ev.category] || CATEGORIES.IRL_SPORT;
    const calc = eventComputedMap[ev.id] || { winnerDelta: 0, loserDelta: 0, eloSwing: 0, shield: 0, isCoop: true, isRanking: false, organizerBonus: 0 };

    if (calc.isSeasonTransfer || calc.isBetTransfer || calc.isAdventTransfer) {
      const badges = Object.entries(ev.customDeltas || {}).map(([pid, rawDelta]) => {
        const m = getMemberMap().get(pid);
        if (!m) return '';
        const d = Number(rawDelta) || 0;
        const sign = d >= 0 ? '+' : '';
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

      const rightLabel = (ev.mode === 'SPOTIFY_TRANSFER' || ev.category === 'SPOTIFY_WRAPPED_2026')
        ? 'Spotify Wrapped 2026'
        : (ev.category === 'MONTHLY_EVENT_2027'
          ? 'Event Miesiąca 2027'
          : (calc.isAdventTransfer ? 'Bonus / Skrzynka' : (calc.isBetTransfer ? 'Rozliczenie Zakładu (PC)' : 'Transfer Sezonu 2v2 → PC')));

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
              <span class="text-xs font-bold text-amber-300">${rightLabel}</span>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5 mt-3">${badges}${commBadgeHtml}</div>
          <div class="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-300">
            <span class="italic">${escapeHtml(ev.comment || '')}</span>
            <button onclick="deleteEvent('${ev.id}')" class="text-rose-400 hover:text-rose-300 font-semibold ml-3">Cofnij</button>
          </div>
        </div>
      `;
    }

    const orgBadgeHtml = (ev.organizerId && calc.organizerBonus > 0)
      ? (() => {
          const om = getMemberMap().get(String(ev.organizerId));
          return om ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-sky-500/15 text-sky-300 border border-sky-500/40">Organizator (${escapeHtml(om.name)}): +${calc.organizerBonus.toFixed(1)} PC</span>` : '';
        })()
      : '';

    const doubleWinLogSet = new Set(Array.isArray(ev.doubleWinPlayerIds) ? ev.doubleWinPlayerIds : []);

    if (calc.isRanking) {
      const scoreUnit = ev.rankingScoreUnit || 'pkt';
      const rankBadges = (calc.rankingOrder || []).map((pid, idx) => {
        const m = getMemberMap().get(pid);
        if (!m) return '';
        const pl = calc.rankingPlaces?.[pid] || (idx + 1);
        const pLbl = formatPlaceLabel(pl, calc.placeCounts);
        const baseD = calc.rankingDeltas?.[pid] || 0;
        const is2x = doubleWinLogSet.has(pid) && baseD > 0;
        const shown = is2x ? baseD * 2 : baseD;
        const sign = shown >= 0 ? '+' : '';
        const scTxt = (ev.rankingScores && ev.rankingScores[pid] !== undefined) ? ` [${ev.rankingScores[pid]} ${escapeHtml(scoreUnit)}]` : '';
        const cls = shown >= 0
          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
          : 'bg-rose-500/15 text-rose-300 border-rose-500/30';
        return `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold border ${cls}">${pLbl} ${escapeHtml(m.name)}${scTxt} (${sign}${shown.toFixed(1)}${is2x ? ' • 2x' : ''})</span>`;
      }).join('');
      const firstLbl = formatPlaceLabel(1, calc.placeCounts);
      const winSign = calc.winnerDelta >= 0 ? '+' : '';

      return `
        <div class="bg-zinc-900/80 border border-amber-500/35 rounded-xl p-4 hover:border-amber-500/55 transition">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[11px] px-2 py-0.5 rounded-full border font-semibold ${cat.badge}">${cat.label}</span>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35 font-bold">RANKING 1..${(calc.rankingOrder || []).length}${calc.hasTies ? ' (REMISY)' : ''}</span>
                <span class="text-xs text-zinc-400">${ev.date} • ${ev.duration} min</span>
              </div>
              <h3 class="text-sm font-bold text-white mt-1.5">${escapeHtml(ev.title)}</h3>
            </div>
            <div class="text-right shrink-0 font-mono">
              <div class="text-xs font-bold text-emerald-400">${firstLbl}: ${winSign}${calc.winnerDelta.toFixed(1)} PC</div>
              <div class="text-[10px] text-zinc-400">Tarcza: +${calc.shield.toFixed(1)}</div>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5 mt-3">${rankBadges}${orgBadgeHtml}</div>
          <div class="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
            <span class="italic">${escapeHtml(ev.comment || '')}</span>
            <button onclick="deleteEvent('${ev.id}')" class="text-rose-400 hover:text-rose-300 font-medium ml-3">Usuń</button>
          </div>
        </div>
      `;
    }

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
      const sign = calc.loserDelta >= 0 ? '+' : '';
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
            ${!calc.isCoop ? `<div class="text-xs font-bold text-rose-400">Przegrani: ${calc.loserDelta >= 0 ? '+' : ''}${calc.loserDelta.toFixed(1)} PC</div>` : ''}
            <div class="text-[10px] text-zinc-400">Tarcza: +${calc.shield.toFixed(1)}</div>
          </div>
        </div>

        <div class="flex flex-wrap gap-1.5 mt-3">
          ${winBadges}
          ${loseBadges}
          ${orgBadgeHtml}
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
  if (!container) return;
  if (stats.length === 0) {
    container.innerHTML = `<div class="col-span-2 text-center py-8 text-zinc-500">Brak graczy w ekipie. Dodaj pierwszą osobę powyżej!</div>`;
    return;
  }

  container.innerHTML = stats.map(st => {
    const m = st.member;
    return `
      <div class="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          ${renderAvatarHtml(m, { size: 'md', showFrame: true })}
          <div>
            <div class="font-bold text-white text-sm flex items-center gap-2">
              <span>${escapeHtml(m.name)}</span>
              ${m.alias2v2 ? `<span class="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">2v2: ${escapeHtml(m.alias2v2)}</span>` : '<span class="text-[10px] text-zinc-500">Brak nicku 2v2</span>'}
            </div>
            <div class="text-xs text-zinc-400 mt-0.5">${escapeHtml(m.role || 'Gracz Ekipy')} • <span class="text-indigo-400 font-bold font-mono">${st.elo.toFixed(1)} PC</span> (${st.wins}W-${st.losses}L)</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button onclick="openPlayerProfileModal('${m.id}')" class="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-xs text-amber-300 border border-amber-500/40 font-semibold transition">
            Profil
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

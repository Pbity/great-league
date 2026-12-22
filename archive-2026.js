// ================= AUTOMATYCZNE BOUNTY HUNT (30 WYZWAŃ) & ARCHIWUM 2026 (WRAPPED AI + KALENDARZ) =================
let currentEventsArchiveSubtab = 'bounty'; // 'bounty' | 'advent2026'
let currentBountyCatalogFilter = 'ALL'; // 'ALL' | 'COMMON' | 'RARE' | 'EPIC'
let isBountyCatalogExpanded = false;
let wrappedChatHistory = [];
let _adventViewMemberId = '';
let _isOpeningAdventDay = false;

const ADVENT_DAILY_REWARD_WEIGHTS = [
  { id: 'instant_pc_5',  weight: 22 },
  { id: 'instant_pc_8',  weight: 20 },
  { id: 'instant_pc_15', weight: 10 },
  { id: 'freebet_20',    weight: 18 },
  { id: 'odds_boost_25', weight: 14 },
  { id: 'double_win_2x', weight: 10 },
  { id: 'leader_tax',    weight: 6 }
];

function ensureSeason2027State() {
  if (!appState.season2027 || typeof appState.season2027 !== 'object') {
    appState.season2027 = {
      year: 2027,
      chaosWindowEnabled: false,
      chaosMinEvents: 3
    };
  }
  return appState.season2027;
}

// --- KOMPATYBILNOŚĆ WSTECZNA (bez zakładki Spotify w UI, zachowuje odznaki/ramkę graczy) ---
function isSpotifyWrappedWinner2026(memberId) {
  return Boolean(memberId && appState.archivedEvents?.spotifyWrapped2026WinnerId === memberId);
}

function getSpotifyWrappedPhasesCompletedCount(memberId) {
  const m = (appState.members || []).find(x => x && x.id === memberId);
  if (!m) return 0;
  const frozen = Number(m.legacyBadges?.b_spotify_wrapped_2026);
  if (frozen > 0) return frozen;
  if (Array.isArray(m.pinnedBadges) && m.pinnedBadges.includes('b_spotify_wrapped_2026')) return 2;
  return 0;
}

function getOpenedAdventDaysCount(memberId) {
  const raw = appState.advent2026?.players?.[memberId]?.openedDays;
  if (!raw || typeof raw !== 'object') return 0;
  const validDays = new Set();
  if (Array.isArray(raw)) {
    raw.forEach((val, idx) => {
      if (val && typeof val === 'object' && idx >= 1 && idx <= 24) validDays.add(idx);
    });
  } else {
    Object.entries(raw).forEach(([k, val]) => {
      if (!val || typeof val !== 'object') return;
      const num = parseInt(String(k).replace(/^d/i, ''), 10);
      if (num >= 1 && num <= 24) validDays.add(num);
    });
  }
  return validDays.size;
}

function hasCompletedAdvent2026(memberId) {
  return getOpenedAdventDaysCount(memberId) >= 24;
}

function getAdventTodayPolandParts() {
  const dateStr = typeof getPolandDateString === 'function'
    ? getPolandDateString()
    : new Date().toISOString().slice(0, 10);
  const [year, month, day] = dateStr.split('-').map(Number);
  return { year, month, day, dateStr };
}

function isAdvent2026ActiveNow() {
  const { year, month } = getAdventTodayPolandParts();
  return year === 2026 && month === 12;
}

function isAdventTodayUnopenedForMe() {
  const myId = String(appConfig.myMemberId || '').trim();
  if (!myId) return false;
  const { year, month, day } = getAdventTodayPolandParts();
  if (year !== 2026 || month !== 12 || day < 1 || day > 24) return false;
  return getAdventDayState(myId, day).status === 'OPEN_TODAY';
}

function getAdventDayState(memberId, dayNum) {
  const rawOpened = appState.advent2026?.players?.[memberId]?.openedDays;
  const existing = rawOpened?.['d' + dayNum] || rawOpened?.[String(dayNum)];
  if (existing && typeof existing === 'object') {
    return { status: 'OPENED', openedInfo: existing };
  }
  const { year, month, day } = getAdventTodayPolandParts();
  if (year < 2026 || (year === 2026 && month < 12)) {
    return { status: 'LOCKED' };
  }
  if (year === 2026 && month === 12) {
    if (dayNum === day && day >= 1 && day <= 24) {
      return { status: 'OPEN_TODAY' };
    }
    if (dayNum < day || day > 24) {
      return { status: 'MISSED_CATCHUP' };
    }
    return { status: 'LOCKED' };
  }
  return { status: 'ARCHIVED_MISSED' };
}

function setAdventViewMember(memberId) {
  _adventViewMemberId = String(memberId || '').trim();
  renderArchive2026Advent();
}

function rollAdventDayReward(isLate = false) {
  if (isLate && Math.random() < 0.5) {
    return { ...ADVENT_TALON_KB };
  }
  const pool = ADVENT_DAILY_REWARD_WEIGHTS
    .map(w => {
      const def = ADVENT_REAL_REWARDS.find(r => r.id === w.id);
      return def ? { ...def, weight: w.weight } : null;
    })
    .filter(Boolean);
  if (pool.length === 0) return { ...ADVENT_REAL_REWARDS[0] };
  return rollWeightedPoolItem(pool);
}

function showAdventRevealAnimation(dayNum, isLate, picked) {
  const modal = document.getElementById('adventRevealModal');
  const dayBadge = document.getElementById('adventModalDayBadge');
  const headline = document.getElementById('adventModalHeadline');
  const tagEl = document.getElementById('adventModalRewardTag');
  const nameEl = document.getElementById('adventModalRewardName');
  const descEl = document.getElementById('adventModalRewardDesc');
  const closeBtn = document.getElementById('adventModalCloseBtn');
  const fillEl = document.getElementById('adventModalProgressFill');
  if (!modal) return;

  if (typeof adventRevealTimer !== 'undefined' && adventRevealTimer) {
    clearInterval(adventRevealTimer);
    adventRevealTimer = null;
  }

  const totalTicks = 16;
  if (dayBadge) dayBadge.textContent = isLate ? `OKIENKO ${dayNum}.12 • ZALEGŁE (50/50)` : `OKIENKO ${dayNum}.12 • KALENDARZ 2026`;
  if (headline) headline.textContent = isLate ? 'Losowanie zaległego okienka (50/50)...' : 'Otwieranie okienka adwentowego...';
  if (closeBtn) {
    closeBtn.disabled = true;
    closeBtn.classList.add('opacity-50');
  }
  if (fillEl) fillEl.style.width = '6%';

  modal.classList.remove('hidden');
  modal.style.display = 'flex';

  const previewPool = isLate
    ? [ADVENT_TALON_KB, ...ADVENT_REAL_REWARDS.filter(r => r.id !== 'instant_pc_25'), ADVENT_TALON_KB]
    : ADVENT_REAL_REWARDS.filter(r => r.id !== 'instant_pc_25');

  const finishReveal = () => {
    if (headline) {
      headline.textContent = picked?.type === 'INSTANT_PC'
        ? 'Wylosowano bonus PC (dopisano do Rankingu):'
        : (picked?.type === 'TALON_KB'
          ? 'Trafiłeś legendarny fant z zaległego okienka!'
          : 'Nagroda trafiła do Twojego Ekwipunku:');
    }
    if (tagEl) tagEl.textContent = picked?.tag || picked?.type || 'NAGRODA';
    if (nameEl) {
      nameEl.className = picked?.type === 'TALON_KB'
        ? 'text-xl font-extrabold text-pink-300'
        : 'text-xl font-extrabold text-white';
      nameEl.textContent = picked?.name || 'Nagroda';
    }
    if (descEl) descEl.textContent = picked?.desc || '';
    if (fillEl) fillEl.style.width = '100%';
    if (closeBtn) {
      closeBtn.disabled = false;
      closeBtn.classList.remove('opacity-50');
    }
  };

  let ticks = 0;
  if (tagEl) tagEl.textContent = isLate ? 'RZUT 50/50...' : 'LOSOWANIE...';
  if (nameEl) {
    nameEl.className = 'text-xl font-extrabold text-amber-200 animate-pulse';
    nameEl.textContent = previewPool[0]?.name || 'Losowanie...';
  }
  if (descEl) descEl.textContent = 'Trwa otwieranie okienka... (0%)';

  adventRevealTimer = setInterval(() => {
    const sample = previewPool[ticks % previewPool.length];
    const pct = Math.min(96, Math.round(((ticks + 1) / totalTicks) * 100));
    if (tagEl) tagEl.textContent = isLate ? 'RZUT 50/50...' : 'LOSOWANIE...';
    if (nameEl) nameEl.textContent = sample.name;
    if (descEl) descEl.textContent = `Trwa otwieranie okienka... (${pct}%)`;
    if (fillEl) fillEl.style.width = `${pct}%`;
    ticks++;
    if (ticks >= totalTicks) {
      clearInterval(adventRevealTimer);
      adventRevealTimer = null;
      finishReveal();
    }
  }, 100);
}

async function openAdventDay(dayNum) {
  if (_isOpeningAdventDay) return;
  const day = parseInt(dayNum, 10);
  if (!Number.isFinite(day) || day < 1 || day > 24) return;

  const myId = String(appConfig.myMemberId || '').trim();
  if (!myId) {
    showToast('Wybierz najpierw swoją postać w górnym pasku („Ja:”), aby otworzyć swój kalendarz!', 'warn');
    return;
  }
  const member = (appState.members || []).find(m => String(m.id) === myId);
  if (!member) {
    showToast('Nie znaleziono Twojego profilu w Ekipie.', 'error');
    return;
  }
  const viewId = _adventViewMemberId || myId;
  if (viewId !== myId) {
    showToast('Możesz otwierać wyłącznie własny Kalendarz Adwentowy!', 'warn');
    return;
  }

  _isOpeningAdventDay = true;
  try {
    await ensureFreshStateBeforeWrite();
    const st = getAdventDayState(myId, day);
    if (st.status === 'OPENED') {
      showToast(`Okienko ${day}.12 zostało już otwarte.`, 'info');
      renderAll();
      return;
    }
    if (st.status === 'LOCKED') {
      showToast(`Okienko ${day}.12 jest jeszcze zablokowane — wróć ${day} grudnia!`, 'warn');
      return;
    }
    if (st.status === 'ARCHIVED_MISSED') {
      showToast('Kalendarz Adwentowy 2026 jest już zamknięty (archiwum).', 'warn');
      return;
    }

    const isLate = st.status === 'MISSED_CATCHUP';
    const picked = rollAdventDayReward(isLate);
    const nowStamp = formatNowTimestamp();
    const todayDateStr = getPolandDateString();
    const stateSnapshot = JSON.parse(JSON.stringify(appState));

    if (!appState.advent2026 || typeof appState.advent2026 !== 'object') {
      appState.advent2026 = { year: 2026, players: {}, feed: [] };
    }
    if (!appState.advent2026.players || typeof appState.advent2026.players !== 'object') {
      appState.advent2026.players = {};
    }
    if (!appState.advent2026.players[myId] || typeof appState.advent2026.players[myId] !== 'object') {
      appState.advent2026.players[myId] = { openedDays: {} };
    }
    if (!appState.advent2026.players[myId].openedDays || typeof appState.advent2026.players[myId].openedDays !== 'object') {
      appState.advent2026.players[myId].openedDays = {};
    }
    if (!Array.isArray(appState.advent2026.feed)) {
      appState.advent2026.feed = [];
    }

    appState.advent2026.players[myId].openedDays['d' + day] = {
      day,
      rewardId: picked.id || '',
      type: picked.type,
      name: picked.name,
      desc: picked.desc || '',
      ...(picked.type === 'INSTANT_PC' ? { value: Number(picked.value) || 5 } : {}),
      isLate,
      openedAt: nowStamp
    };

    if (picked.type === 'INSTANT_PC') {
      const pts = Number(picked.value) || 5;
      appState.events.unshift({
        id: 'ev_adv_' + Date.now() + '_d' + day,
        title: `Kalendarz ${day}.12: ${picked.name}`,
        category: 'ADVENT_2026',
        mode: 'ADVENT_TRANSFER',
        date: todayDateStr,
        duration: 5,
        aiBonus: 0,
        winners: [myId],
        losers: [],
        customDeltas: { [myId]: pts },
        comment: `${member.name} otworzył${isLate ? ' zaległe (50/50)' : ''} okienko ${day}.12 i wylosował +${pts} PC!`
      });
    } else {
      const initCharges = Number(picked.charges) || 0;
      grantInventoryItemToMember(myId, {
        id: generateInventoryItemId(),
        day,
        type: picked.type,
        name: picked.name,
        desc: picked.desc,
        ...(initCharges > 0 ? { maxCharges: initCharges, chargesLeft: initCharges, chargeLogs: [] } : {}),
        source: isLate ? `Kalendarz ${day}.12 (zaległe 50/50)` : `Kalendarz ${day}.12`,
        obtainedAt: nowStamp,
        used: false,
        usedAt: null,
        usedNote: ''
      });
    }

    let grantedFrame24 = false;
    const newOpenedCount = getOpenedAdventDaysCount(myId);
    if (newOpenedCount >= 24) {
      const hasFrame = getMemberFrames(myId).some(f => f.frameKey === 'advent_gold_2026');
      if (!hasFrame) {
        const frameItem = createFrameInventoryItem(
          'advent_gold_2026',
          'Kalendarz Adwentowy 2026 (24/24)',
          nowStamp,
          { grantKey: 'advent_gold_2026' }
        );
        grantInventoryItemToMember(myId, frameItem);
        grantedFrame24 = true;
      }
    }

    appState.advent2026.feed.unshift({
      id: 'af_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      memberId: myId,
      memberName: member.name,
      day,
      rewardName: picked.name + (isLate ? ' (50/50)' : ''),
      action: 'OPENED',
      timestamp: nowStamp
    });
    if (grantedFrame24) {
      appState.advent2026.feed.unshift({
        id: 'af_fr24_' + Date.now(),
        memberId: myId,
        memberName: member.name,
        day,
        rewardName: 'Ramka Świąteczna 2026 (24/24!)',
        action: 'ADVENT_FRAME_24',
        timestamp: nowStamp
      });
    }
    appState.advent2026.feed = appState.advent2026.feed.slice(0, 60);

    const prevErrCount = syncConsecutiveErrors;
    await persistState();
    if (getCleanFirebaseUrl() && syncConsecutiveErrors > prevErrCount) {
      appState = stateSnapshot;
      invalidateSimulationCache();
      localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(appState));
      renderAll();
      showToast('Nie udało się zapisać otwarcia okienka w bazie — cofnięto zmianę.', 'error');
      return;
    }

    renderAll();
    showAdventRevealAnimation(day, isLate, picked);
    if (grantedFrame24) {
      setTimeout(() => showToast('Gratulacje 24/24! Odblokowano Ramkę Świąteczną 2026 w Ekwipunku!', 'success'), 1900);
    }
    sendDiscordWebhookNotification(
      `Kalendarz Adwentowy — Okienko ${day}.12${isLate ? ' (zaległe 50/50)' : ''}`,
      `**${member.name}** otworzył okienko **${day}.12** i wylosował: **${picked.name}**!${grantedFrame24 ? '\n**Ukończono 24/24 — odblokowano Ramkę Świąteczną 2026!**' : ''}`,
      picked.type === 'TALON_KB' ? 0xec4899 : 0xf59e0b
    );
  } finally {
    _isOpeningAdventDay = false;
  }
}

// --- NAWIGACJA PODZAKŁADEK W BOUNTY / ARCHIWUM ---
function switchEventsArchiveSubtab(subtab) {
  if (subtab === 'wrapped') {
    openWrappedModal();
    return;
  }
  currentEventsArchiveSubtab = ['bounty', 'advent2026'].includes(subtab) ? subtab : 'bounty';
  renderEventsArchiveTab();
}

function renderEventsArchiveTab(simData = null) {
  const sim = simData || runChronologicalSimulation();
  ['bounty', 'advent2026'].forEach(k => {
    const panel = document.getElementById(`eventsSub-${k}`);
    const btn = document.getElementById(`eventsSubBtn-${k}`);
    if (panel) panel.classList.toggle('hidden', k !== currentEventsArchiveSubtab);
    if (btn) {
      btn.className = k === currentEventsArchiveSubtab
        ? 'px-3 py-1.5 rounded-lg text-xs font-bold transition bg-zinc-100 text-zinc-950 flex items-center gap-1.5'
        : 'px-3 py-1.5 rounded-lg text-xs font-semibold transition text-zinc-400 hover:text-white flex items-center gap-1.5';
    }
  });

  const advBtnBadge = document.getElementById('adventSubBtnBadge');
  if (advBtnBadge) {
    const { year, month, day } = getAdventTodayPolandParts();
    if (isAdventTodayUnopenedForMe()) {
      advBtnBadge.textContent = `${day}.12`;
      advBtnBadge.className = 'text-[10px] font-mono font-extrabold px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 animate-pulse';
      advBtnBadge.classList.remove('hidden');
    } else if (year === 2026 && month === 12) {
      advBtnBadge.textContent = 'LIVE';
      advBtnBadge.className = 'text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40';
      advBtnBadge.classList.remove('hidden');
    } else {
      advBtnBadge.classList.add('hidden');
    }
  }

  if (currentEventsArchiveSubtab === 'bounty') {
    renderBountyHuntTab(sim);
  } else if (currentEventsArchiveSubtab === 'advent2026') {
    renderArchive2026Advent();
  }
}

// ================= MODAL WRAPPED AI (OTWIERANY Z PRZYCISKU NA GÓRZE) =================
function isWrappedModalOpen() {
  const modal = document.getElementById('wrappedModal');
  return Boolean(modal && !modal.classList.contains('hidden'));
}

function updateNavWrappedButtonUI(isOpen) {
  const btn = document.getElementById('navWrappedBtn');
  if (!btn) return;
  btn.classList.toggle('wrapped-btn-active', Boolean(isOpen));
}

function openWrappedModal() {
  const modal = document.getElementById('wrappedModal');
  if (!modal) return;
  const sim = runChronologicalSimulation();
  renderWrappedStats(sim.sortedLeaderboard);
  modal.classList.remove('hidden');
  updateNavWrappedButtonUI(true);
}

function closeWrappedModal() {
  const modal = document.getElementById('wrappedModal');
  if (modal) modal.classList.add('hidden');
  updateNavWrappedButtonUI(false);
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!isWrappedModalOpen()) return;
  const confirmOpen = !document.getElementById('confirmDialogModal')?.classList.contains('hidden');
  const pinOpen = !document.getElementById('adminPinModal')?.classList.contains('hidden');
  if (confirmOpen || pinOpen) return;
  closeWrappedModal();
});

// ================= SILNIK AUTOMATYCZNEGO BOUNTY HUNT (30 WYZWAŃ) =================
const BOUNTY_CAT_STYLES = {
  IRL:     'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  RANKING: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  VERSUS:  'bg-rose-500/15 text-rose-300 border-rose-500/35',
  '2V2':   'bg-purple-500/15 text-purple-300 border-purple-500/35',
  ZAKŁADY: 'bg-orange-500/15 text-orange-300 border-orange-500/35',
  MIX:     'bg-indigo-500/15 text-indigo-300 border-indigo-500/35'
};

const BOUNTY_TIER_CRATE_ID = {
  COMMON: 'crate_common',
  RARE:   'crate_rare',
  EPIC:   'crate_epic'
};

function getBountyChallengeById(challengeId) {
  return BOUNTY_CHALLENGES_POOL.find(c => c.id === challengeId) || null;
}

function ensureBountyState() {
  if (!appState.bountySystem || typeof appState.bountySystem !== 'object') {
    appState.bountySystem = {
      enabled: true,
      slotCount: 3,
      selectionMode: 'MIX_TIERS',
      activeSlots: [],
      completedHistory: []
    };
  }
  const bs = appState.bountySystem;
  if (typeof bs.enabled !== 'boolean') bs.enabled = true;
  const sc = parseInt(bs.slotCount, 10);
  bs.slotCount = (Number.isFinite(sc) && sc >= 1 && sc <= 5) ? sc : 3;
  bs.selectionMode = bs.selectionMode === 'FULL_RANDOM' ? 'FULL_RANDOM' : 'MIX_TIERS';
  if (!Array.isArray(bs.activeSlots)) bs.activeSlots = [];
  if (!Array.isArray(bs.completedHistory)) bs.completedHistory = [];
  return bs;
}

function parseMmSsToSeconds(durationStr) {
  const parts = String(durationStr || '').trim().split(':').map(x => parseInt(x, 10));
  if (parts.length < 2 || parts.some(x => !Number.isFinite(x) || x < 0)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function pickRandomBountyChallenge(excludeActiveIds, preferredTier = null, recentCompletedIds = []) {
  const activeSet = new Set(excludeActiveIds || []);
  const recentSet = new Set((recentCompletedIds || []).slice(0, 12));

  let candidates = BOUNTY_CHALLENGES_POOL.filter(c =>
    !activeSet.has(c.id) && (!preferredTier || c.tier === preferredTier)
  );
  if (candidates.length === 0) {
    candidates = BOUNTY_CHALLENGES_POOL.filter(c => !activeSet.has(c.id));
  }
  const freshCandidates = candidates.filter(c => !recentSet.has(c.id));
  const pool = freshCandidates.length > 0 ? freshCandidates : candidates;
  if (pool.length === 0) return BOUNTY_CHALLENGES_POOL[0];
  return pool[Math.floor(Math.random() * pool.length)];
}

function getPreferredTierForSlotIndex(slotIdx, activeSlots, selectionMode) {
  if (selectionMode !== 'MIX_TIERS') return null;
  const order = ['COMMON', 'RARE', 'EPIC'];
  const counts = { COMMON: 0, RARE: 0, EPIC: 0 };
  (activeSlots || []).forEach(sl => {
    const ch = getBountyChallengeById(sl.challengeId);
    if (ch && counts[ch.tier] !== undefined) counts[ch.tier] += 1;
  });
  const desired = order[slotIdx % order.length];
  if (counts[desired] === 0) return desired;
  order.sort((a, b) => counts[a] - counts[b]);
  return order[0];
}

function createBountySlot(challengeId, slotIndex = 0) {
  const ch = getBountyChallengeById(challengeId) || BOUNTY_CHALLENGES_POOL[0];
  const sim = runChronologicalSimulation();
  const baselineStats = {};
  (sim.sortedLeaderboard || []).forEach(r => {
    baselineStats[r.member.id] = { elo: Math.round(r.elo * 10) / 10 };
  });

  return {
    instanceId: 'bty_' + Date.now() + '_' + slotIndex + '_' + Math.random().toString(36).slice(2, 6),
    challengeId: ch.id,
    rewardTier: ch.tier,
    startedAt: Date.now(),
    startedAtLabel: formatNowTimestamp(),
    startedDate: getPolandDateString(),
    seenEventIds: (appState.events || []).map(e => String(e.id)).filter(Boolean),
    seenMatch2v2Ids: (appState.league2v2?.matchLog || []).map(m => String(m.id)).filter(Boolean),
    seenResolvedMarketIds: (appState.markets || []).filter(m => m && m.status === 'RESOLVED').map(m => String(m.id)).filter(Boolean),
    seenResolvedBetIds: (appState.bets || []).filter(b => b && b.status === 'RESOLVED').map(b => String(b.id)).filter(Boolean),
    baselineStats
  };
}

function ensureActiveBountySlots() {
  const bs = ensureBountyState();
  let changed = false;

  const beforeLen = bs.activeSlots.length;
  bs.activeSlots = bs.activeSlots.filter(sl => sl && getBountyChallengeById(sl.challengeId));
  if (bs.activeSlots.length !== beforeLen) changed = true;

  if (bs.activeSlots.length > bs.slotCount) {
    bs.activeSlots = bs.activeSlots.slice(0, bs.slotCount);
    changed = true;
  }

  const recentIds = (bs.completedHistory || []).map(h => h.challengeId);
  while (bs.activeSlots.length < bs.slotCount) {
    const idx = bs.activeSlots.length;
    const activeIds = bs.activeSlots.map(s => s.challengeId);
    const prefTier = getPreferredTierForSlotIndex(idx, bs.activeSlots, bs.selectionMode);
    const picked = pickRandomBountyChallenge(activeIds, prefTier, recentIds);
    bs.activeSlots.push(createBountySlot(picked.id, idx));
    changed = true;
  }

  return changed;
}

function getNewEventsForSlot(slot) {
  const seen = new Set(Array.isArray(slot.seenEventIds) ? slot.seenEventIds : []);
  return (appState.events || [])
    .filter(ev => ev && ev.id && !seen.has(String(ev.id)))
    .sort((a, b) => {
      if (a.date !== b.date) return String(a.date).localeCompare(String(b.date));
      return String(a.id).localeCompare(String(b.id));
    });
}

function getNew2v2MatchesForSlot(slot) {
  const seen = new Set(Array.isArray(slot.seenMatch2v2Ids) ? slot.seenMatch2v2Ids : []);
  return (appState.league2v2?.matchLog || [])
    .filter(m => m && m.id && !seen.has(String(m.id)))
    .sort((a, b) => String(a.timestamp || a.date || '').localeCompare(String(b.timestamp || b.date || '')) || String(a.id).localeCompare(String(b.id)));
}

function getNewResolvedMarketsForSlot(slot) {
  const seen = new Set(Array.isArray(slot.seenResolvedMarketIds) ? slot.seenResolvedMarketIds : []);
  return (appState.markets || [])
    .filter(mkt => mkt && mkt.id && mkt.status === 'RESOLVED' && !seen.has(String(mkt.id)))
    .sort((a, b) => {
      const ta = Number(a.resolvedOrder) || Date.parse(a.resolvedAt || '') || 0;
      const tb = Number(b.resolvedOrder) || Date.parse(b.resolvedAt || '') || 0;
      if (ta !== tb) return ta - tb;
      return String(a.id).localeCompare(String(b.id));
    });
}

function get2v2MemberPerspective(match, memberId) {
  const slots = [
    { data: match.w1, won: true, partner: match.w2 },
    { data: match.w2, won: true, partner: match.w1 },
    { data: match.l1, won: false, partner: match.l2 },
    { data: match.l2, won: false, partner: match.l1 }
  ];
  for (const s of slots) {
    if (!s.data || !s.data.name) continue;
    const mObj = findMemberFor2v2Nick(s.data.name);
    if (mObj && String(mObj.id) === String(memberId)) {
      const allDmgs = [match.w1, match.w2, match.l1, match.l2].map(x => Number(x?.dmg) || 0);
      const maxDmg = Math.max(0, ...allDmgs);
      return {
        won: s.won,
        myDmg: Number(s.data.dmg) || 0,
        partnerDmg: Number(s.partner?.dmg) || 0,
        partnerName: String(s.partner?.name || '').trim(),
        champ: String(s.data.champ || '').trim(),
        isTopDmg: (Number(s.data.dmg) || 0) > 0 && (Number(s.data.dmg) || 0) === maxDmg,
        delta: Number(match.delta) || 0,
        durationSec: parseMmSsToSeconds(match.duration)
      };
    }
  }
  return null;
}

function evaluateBountyChallengeForMember(slot, challenge, memberId, simData = null) {
  const sim = simData || runChronologicalSimulation();
  const target = Number(challenge.target) || 1;
  const newEvs = getNewEventsForSlot(slot);
  const new2v2 = getNew2v2MatchesForSlot(slot);
  const newMkts = getNewResolvedMarketsForSlot(slot);

  const nonTransferModes = new Set(['VERSUS', 'COOP', 'RANKING']);
  const wrap = (done, value, progressText = null, scoreTiebreak = value) => ({
    done: Boolean(done),
    value,
    target,
    progressPct: done ? 100 : Math.min(99, Math.max(0, Math.round((Math.max(0, Number(value) || 0) / (target || 1)) * 100))),
    progressText: progressText || `${Math.min(value, target)} / ${target} ${challenge.unit || ''}`.trim(),
    scoreTiebreak: Number(scoreTiebreak) || 0
  });

  switch (challenge.id) {
    case 'c_irl_no_org_win': {
      let hit = 0;
      for (const ev of newEvs) {
        if (ev.category !== 'IRL_SPORT' || !ev.organizerId || String(ev.organizerId) === String(memberId)) continue;
        if (ev.mode === 'VERSUS' && (ev.winners || []).includes(memberId)) hit = 1;
        else if (ev.mode === 'RANKING') {
          const calc = sim.eventComputedMap?.[ev.id];
          if (calc?.rankingPlaces?.[memberId] === 1) hit = 1;
        }
      }
      return wrap(hit >= 1, hit, hit >= 1 ? 'Ukończono!' : '0 / 1 wygr.');
    }

    case 'c_ranking_podium_exact2': {
      let cnt = 0;
      for (const ev of newEvs) {
        if (ev.mode !== 'RANKING') continue;
        const calc = sim.eventComputedMap?.[ev.id];
        const n = (calc?.rankingOrder || []).length;
        if (n >= 4 && calc.rankingPlaces?.[memberId] === 2 && (calc.placeCounts?.[2] || 0) === 1) cnt++;
      }
      return wrap(cnt >= 2, cnt);
    }

    case 'c_2v2_support_carry': {
      let bestRatio = 0, done = false;
      for (const m of new2v2) {
        const p = get2v2MemberPerspective(m, memberId);
        if (!p || !p.won || p.myDmg <= 0 || p.partnerDmg <= 0) continue;
        if (p.myDmg < p.partnerDmg * 0.5) {
          done = true;
          bestRatio = Math.max(bestRatio, p.partnerDmg / p.myDmg);
        }
      }
      return wrap(done, done ? 1 : 0, done ? 'Ukończono!' : '0 / 1 mecz (<50% DMG)', bestRatio);
    }

    case 'c_2v2_top_dmg_loss': {
      let bestDmg = 0, done = false;
      for (const m of new2v2) {
        const p = get2v2MemberPerspective(m, memberId);
        if (p && !p.won && p.isTopDmg) {
          done = true;
          bestDmg = Math.max(bestDmg, p.myDmg);
        }
      }
      return wrap(done, done ? 1 : 0, done ? `Top DMG ${bestDmg.toLocaleString('pl-PL')}` : '0 / 1 mecz', bestDmg);
    }

    case 'c_bet_parimutuel_solo': {
      let done = false, bestFactor = 0;
      for (const mkt of newMkts) {
        if (mkt.mode !== 'PARIMUTUEL') continue;
        const wagers = mkt.wagers || [];
        if (wagers.length < 3) continue;
        const myW = wagers.find(w => w.memberId === memberId && w.optionId === mkt.winningOptionId);
        if (!myW) continue;
        const winCount = wagers.filter(w => w.optionId === mkt.winningOptionId).length;
        if (winCount / wagers.length <= (1 / 3) + 1e-9) {
          done = true;
          bestFactor = Math.max(bestFactor, wagers.length / Math.max(1, winCount));
        }
      }
      return wrap(done, done ? 1 : 0, done ? 'Ukończono!' : '0 / 1 kupon', bestFactor);
    }

    case 'c_bet_two_in_row_170': {
      let run = 0, maxRun = 0;
      for (const mkt of newMkts) {
        if (mkt.mode !== 'AI_HOUSE') continue;
        const myW = (mkt.wagers || []).find(w => w.memberId === memberId);
        if (!myW) continue;
        const opt = (mkt.options || []).find(o => o.id === myW.optionId);
        const odds = Number(opt?.odds) || 0;
        if (myW.optionId === mkt.winningOptionId && !myW.freebet && odds >= 1.70) {
          run++;
          if (run > maxRun) maxRun = run;
        } else {
          run = 0;
        }
      }
      return wrap(maxRun >= 2, maxRun, `${Math.min(maxRun, 2)} / 2 z rzędu`);
    }

    case 'c_chill_king': {
      let hit = 0;
      for (const ev of newEvs) {
        if (ev.category !== 'IRL_CHILL') continue;
        if (ev.mode === 'RANKING') {
          const calc = sim.eventComputedMap?.[ev.id];
          const n = (calc?.rankingOrder || []).length;
          if (n >= 3 && calc.rankingPlaces?.[memberId] === 1 && (calc.placeCounts?.[1] || 0) === 1) hit = 1;
        } else if (ev.mode === 'VERSUS') {
          const w = ev.winners || [];
          const l = ev.losers || [];
          if (w.length === 1 && l.length === 1 && w[0] === memberId) hit = 1;
        }
      }
      return wrap(hit >= 1, hit, hit >= 1 ? 'Ukończono!' : '0 / 1 wygr.');
    }

    case 'c_online_revenge': {
      const lostTo = new Set();
      let hadLoss = false, gotRevenge = false;
      for (const ev of newEvs) {
        if (ev.mode !== 'VERSUS') continue;
        if ((ev.losers || []).includes(memberId)) {
          hadLoss = true;
          (ev.winners || []).forEach(w => lostTo.add(w));
        } else if ((ev.winners || []).includes(memberId)) {
          if ((ev.losers || []).some(l => lostTo.has(l))) gotRevenge = true;
        }
      }
      const val = gotRevenge ? 2 : (hadLoss ? 1 : 0);
      return wrap(gotRevenge, val, gotRevenge ? 'Rewanż zaliczony!' : (hadLoss ? '1 / 2 (czas na rewanż)' : '0 / 2'));
    }

    case 'c_bet_creator_popular': {
      let maxOthers = 0, done = false;
      for (const mkt of newMkts) {
        if (String(mkt.creatorId || '') !== String(memberId) || mkt.mode !== 'AI_HOUSE') continue;
        const others = new Set((mkt.wagers || []).filter(w => String(w.memberId) !== String(memberId)).map(w => String(w.memberId))).size;
        if (others > maxOthers) maxOthers = others;
        if (others >= 3) done = true;
      }
      return wrap(done, done ? 1 : 0, done ? 'Ukończono!' : `Max: ${maxOthers}/3 innych graczy`, maxOthers);
    }

    case 'c_2v2_marathon_win': {
      let bestSec = 0, bestTie = 0, done = false;
      for (const m of new2v2) {
        const p = get2v2MemberPerspective(m, memberId);
        if (!p || !p.won) continue;
        if (p.durationSec > bestSec) bestSec = p.durationSec;
        if (p.durationSec >= 1500) {
          done = true;
          bestTie = Math.max(bestTie, p.durationSec * 1000000 + p.myDmg);
        }
      }
      const mins = Math.floor(bestSec / 60);
      return wrap(done, done ? 1 : 0, done ? `Wygrana ${mins} min!` : `Najdł. wygrana: ${mins}/25 min`, done ? bestTie : bestSec);
    }

    case 'r_upset_main_50': {
      let bestGap = 0, done = false;
      for (const ev of newEvs) {
        if (ev.mode !== 'VERSUS' || !(ev.winners || []).includes(memberId)) continue;
        const calc = sim.eventComputedMap?.[ev.id];
        if (!calc || calc.isCoop) continue;
        const gap = (Number(calc.avgLoseElo) || 0) - (Number(calc.avgWinElo) || 0);
        if (gap > bestGap) bestGap = gap;
        if (gap >= 50) done = true;
      }
      return wrap(done, done ? 1 : 0, done ? `Upset +${Math.round(bestGap)} PC!` : `Największy: ${Math.round(bestGap)}/50 PC`, bestGap);
    }

    case 'r_ranking_clean_sweep': {
      let done = false, bestGap = 0;
      for (const ev of newEvs) {
        if (ev.mode !== 'RANKING') continue;
        const calc = sim.eventComputedMap?.[ev.id];
        const ord = calc?.rankingOrder || [];
        if (ord.length < 4 || calc.rankingPlaces?.[memberId] !== 1 || (calc.placeCounts?.[1] || 0) !== 1) continue;
        const pre = calc.preRatings || {};
        const sortedByPre = [...ord].sort((a, b) => (Number(pre[b]) || 1000) - (Number(pre[a]) || 1000));
        if (sortedByPre[0] !== memberId && sortedByPre[1] !== memberId) {
          done = true;
          bestGap = Math.max(bestGap, (Number(pre[sortedByPre[0]]) || 1000) - (Number(pre[memberId]) || 1000));
        }
      }
      return wrap(done, done ? 1 : 0, done ? 'Ukończono!' : '0 / 1 #1 spoza TOP 2 PC', bestGap);
    }

    case 'r_2v2_underdog_delta': {
      let bestDelta = 0, bestTie = 0;
      for (const m of new2v2) {
        const p = get2v2MemberPerspective(m, memberId);
        if (!p || !p.won) continue;
        if (p.delta > bestDelta) bestDelta = p.delta;
        if (p.delta >= 20) bestTie = Math.max(bestTie, p.delta * 1000000 + p.myDmg);
      }
      return wrap(bestDelta >= 20, bestDelta, `${bestDelta} / 20 ELO`, bestDelta >= 20 ? bestTie : bestDelta);
    }

    case 'r_2v2_champ_hattrick': {
      const champs = new Set();
      for (const m of new2v2) {
        const p = get2v2MemberPerspective(m, memberId);
        if (p && p.won && p.champ && p.champ !== '-') champs.add(p.champ.toLowerCase());
      }
      return wrap(champs.size >= 3, champs.size, `${champs.size} / 3 champ.`);
    }

    case 'r_2v2_dmg_120k': {
      let bestDmg = 0;
      for (const m of new2v2) {
        const p = get2v2MemberPerspective(m, memberId);
        if (p && p.won && p.myDmg > bestDmg) bestDmg = p.myDmg;
      }
      return wrap(bestDmg >= 120000, bestDmg, `${bestDmg.toLocaleString('pl-PL')} / 120 000 DMG`, bestDmg);
    }

    case 'r_bet_underdog_280': {
      let bestOdds = 0;
      for (const mkt of newMkts) {
        if (mkt.mode !== 'AI_HOUSE') continue;
        const myW = (mkt.wagers || []).find(w => w.memberId === memberId && w.optionId === mkt.winningOptionId);
        if (!myW || myW.oddsBoost) continue;
        const opt = (mkt.options || []).find(o => o.id === myW.optionId);
        const odds = Number(opt?.odds) || 0;
        if (odds > bestOdds) bestOdds = odds;
      }
      const done = bestOdds >= 2.80;
      return wrap(done, done ? 1 : 0, done ? `Trafiono ${bestOdds.toFixed(2)}x!` : `Najwyższy: ${bestOdds.toFixed(2)} / 2.80x`, bestOdds);
    }

    case 'r_bet_double_hit_same_day': {
      const byDate = {};
      for (const ev of newEvs) {
        if (ev.category !== 'BET_ELO' && ev.mode !== 'BET_TRANSFER') continue;
        const d = ev.customDeltas?.[memberId];
        if (d === undefined) continue;
        const dt = String(ev.date || '');
        if (!byDate[dt]) byDate[dt] = { wins: 0, net: 0 };
        const val = Number(d) || 0;
        byDate[dt].net = Math.round((byDate[dt].net + val) * 10) / 10;
        if (val > 0) byDate[dt].wins += 1;
      }
      let bestNet = 0, done = false;
      Object.values(byDate).forEach(rec => {
        if (rec.wins >= 2 && rec.net > bestNet) bestNet = rec.net;
        if (rec.wins >= 2 && rec.net >= 40) done = true;
      });
      return wrap(done, bestNet, done ? `+${bestNet.toFixed(1)} PC w 1 dzień!` : `Dublet: +${bestNet.toFixed(1)} / 40 PC`, bestNet);
    }

    case 'r_irl_triple_cat': {
      const validCats = new Set(['IRL_SPORT', 'IRL_CHILL', 'ONLINE_GAMING', 'IRL_TRIP']);
      const cats = new Set();
      let hasWin = false;
      for (const ev of newEvs) {
        if (!validCats.has(ev.category) || !nonTransferModes.has(ev.mode)) continue;
        const inEv = (ev.winners || []).includes(memberId) || (ev.losers || []).includes(memberId) || (ev.rankingOrder || []).includes(memberId);
        if (!inEv) continue;
        cats.add(ev.category);
        if (ev.mode === 'VERSUS' && (ev.winners || []).includes(memberId)) hasWin = true;
        else if (ev.mode === 'RANKING') {
          const calc = sim.eventComputedMap?.[ev.id];
          if ((calc?.rankingPlaces?.[memberId] || 99) <= 2) hasWin = true;
        }
      }
      const val = Math.min(3, cats.size) + (hasWin ? 1 : 0);
      return wrap(cats.size >= 3 && hasWin, val, `${Math.min(3, cats.size)}/3 kat. • wygr.: ${hasWin ? 'TAK' : 'NIE'}`);
    }

    case 'r_organizer_crowd': {
      let cnt = 0;
      for (const ev of newEvs) {
        if (!nonTransferModes.has(ev.mode) || String(ev.organizerId || '') !== String(memberId)) continue;
        const pCount = ev.mode === 'RANKING' ? (ev.rankingOrder || []).length : ((ev.winners || []).length + (ev.losers || []).length);
        if (pCount >= 4) cnt++;
      }
      return wrap(cnt >= 2, cnt, `${cnt} / 2 eventy (4+ os.)`);
    }

    case 'r_2v2_partner_switch': {
      const partners = new Set();
      for (const m of new2v2) {
        const p = get2v2MemberPerspective(m, memberId);
        if (p && p.won && p.partnerName) partners.add(p.partnerName.toLowerCase());
      }
      return wrap(partners.size >= 2, partners.size, `${partners.size} / 2 partnerów`);
    }

    case 'r_bet_creator_house_win': {
      let bestComm = 0;
      for (const ev of newEvs) {
        if (ev.creatorCommission && String(ev.creatorCommission.memberId) === String(memberId)) {
          const amt = Number(ev.creatorCommission.amount) || 0;
          if (amt > bestComm) bestComm = amt;
        }
      }
      return wrap(bestComm >= 8, bestComm, `${bestComm.toFixed(1)} / 8.0 PC`, bestComm);
    }

    case 'r_bounce_back_2w': {
      let lossRun = 0, hadTwoLosses = false, winAfter = 0, bestStep = 0;
      for (const ev of newEvs) {
        let outcome = null;
        if (ev.category === 'BET_ELO' || ev.mode === 'BET_TRANSFER') {
          if (ev.customDeltas?.[memberId] === undefined) continue;
          const d = Number(ev.customDeltas[memberId]) || 0;
          if (d > 0) outcome = 'W'; else if (d < 0) outcome = 'L';
        } else if (ev.mode === 'VERSUS') {
          if ((ev.winners || []).includes(memberId)) outcome = 'W';
          else if ((ev.losers || []).includes(memberId)) outcome = 'L';
        } else if (ev.mode === 'RANKING') {
          const calc = sim.eventComputedMap?.[ev.id];
          if (!(ev.rankingOrder || []).includes(memberId)) continue;
          const sk = calc?.rankingSkillDeltas?.[memberId] || 0;
          if (sk > 0) outcome = 'W'; else if (sk < 0) outcome = 'L';
        }
        if (!outcome) continue;
        if (outcome === 'L') {
          lossRun++;
          if (lossRun >= 2) { hadTwoLosses = true; winAfter = 0; }
          bestStep = Math.max(bestStep, hadTwoLosses ? 2 : lossRun);
        } else {
          lossRun = 0;
          if (hadTwoLosses) {
            winAfter++;
            bestStep = Math.max(bestStep, 2 + Math.min(2, winAfter));
          }
        }
      }
      return wrap(bestStep >= 4, bestStep, bestStep >= 4 ? 'Powrót zaliczony!' : (hadTwoLosses ? `Seria W: ${winAfter}/2 (po 2L)` : `Porażki: ${lossRun}/2`));
    }

    case 'e_2v2_streak_4': {
      let run = 0, maxRun = 0;
      for (const m of new2v2) {
        const p = get2v2MemberPerspective(m, memberId);
        if (!p) continue;
        if (p.won) { run++; if (run > maxRun) maxRun = run; }
        else run = 0;
      }
      return wrap(maxRun >= 4, maxRun, `${Math.min(maxRun, 4)} / 4 W z rzędu`);
    }

    case 'e_bet_streak_4': {
      let run = 0, maxRun = 0;
      for (const ev of newEvs) {
        if (ev.category !== 'BET_ELO' && ev.mode !== 'BET_TRANSFER') continue;
        if (ev.customDeltas?.[memberId] === undefined) continue;
        const d = Number(ev.customDeltas[memberId]) || 0;
        if (d > 0) { run++; if (run > maxRun) maxRun = run; }
        else if (d < 0) run = 0;
      }
      return wrap(maxRun >= 4, maxRun, `${Math.min(maxRun, 4)} / 4 W z rzędu`);
    }

    case 'e_main_upset_100': {
      let bestGap = 0, done = false;
      for (const ev of newEvs) {
        const calc = sim.eventComputedMap?.[ev.id];
        if (!calc) continue;
        if (ev.mode === 'VERSUS' && (ev.winners || []).includes(memberId) && !calc.isCoop) {
          const gap = (Number(calc.avgLoseElo) || 0) - (Number(calc.avgWinElo) || 0);
          if (gap > bestGap) bestGap = gap;
          if (gap >= 100) done = true;
        } else if (ev.mode === 'RANKING' && calc.rankingPlaces?.[memberId] === 1 && (calc.placeCounts?.[1] || 0) === 1 && (calc.rankingOrder || []).length >= 3) {
          const pre = calc.preRatings || {};
          const myPre = Number(pre[memberId]) || START_ELO;
          const maxOpp = Math.max(...calc.rankingOrder.filter(x => x !== memberId).map(x => Number(pre[x]) || START_ELO));
          const gap = maxOpp - myPre;
          if (gap > bestGap) bestGap = gap;
          if (gap >= 100) done = true;
        }
      }
      return wrap(done, done ? 1 : 0, done ? `Goliat pokonany (+${Math.round(bestGap)} PC)!` : `Największy: ${Math.round(bestGap)}/100 PC`, bestGap);
    }

    case 'e_bet_sniper_profit_120': {
      let net = 0, wins = 0;
      for (const ev of newEvs) {
        if (ev.category !== 'BET_ELO' && ev.mode !== 'BET_TRANSFER') continue;
        if (ev.customDeltas?.[memberId] === undefined) continue;
        const d = Number(ev.customDeltas[memberId]) || 0;
        net = Math.round((net + d) * 10) / 10;
        if (d > 0) wins++;
      }
      const done = net >= 120 && wins >= 3;
      return wrap(done, Math.max(0, net), `${net >= 0 ? '+' : ''}${net.toFixed(1)} / +120 PC (${wins}/3 W)`, net);
    }

    case 'e_2v2_dmg_160k': {
      let bestDmg = 0;
      for (const m of new2v2) {
        const p = get2v2MemberPerspective(m, memberId);
        if (p && p.durationSec >= 900 && p.myDmg > bestDmg) bestDmg = p.myDmg;
      }
      return wrap(bestDmg >= 160000, bestDmg, `${bestDmg.toLocaleString('pl-PL')} / 160 000 DMG`, bestDmg);
    }

    case 'e_iron_man_5': {
      let games = 0, wins = 0, irl = 0;
      for (const ev of newEvs) {
        if (!nonTransferModes.has(ev.mode)) continue;
        const cat = CATEGORIES[ev.category];
        if (!cat) continue;
        const inEv = (ev.winners || []).includes(memberId) || (ev.losers || []).includes(memberId) || (ev.rankingOrder || []).includes(memberId);
        if (!inEv) continue;
        games++;
        if (cat.isIrl) irl++;
        if (ev.mode === 'VERSUS' && (ev.winners || []).includes(memberId)) wins++;
        else if (ev.mode === 'RANKING') {
          const calc = sim.eventComputedMap?.[ev.id];
          const n = (calc?.rankingOrder || []).length;
          if (n > 0 && (calc?.rankingPlaces?.[memberId] || 99) <= Math.ceil(n / 2)) wins++;
        }
      }
      const done = games >= 5 && wins >= 3 && irl >= 2;
      return wrap(done, Math.min(games, 5), `${games}/5 gier • ${wins}/3 W • ${irl}/2 IRL`, games + wins);
    }

    case 'e_bet_underdog_380': {
      let bestOdds = 0;
      for (const mkt of newMkts) {
        if (mkt.mode !== 'AI_HOUSE') continue;
        const myW = (mkt.wagers || []).find(w => w.memberId === memberId && w.optionId === mkt.winningOptionId);
        if (!myW || myW.oddsBoost) continue;
        const opt = (mkt.options || []).find(o => o.id === myW.optionId);
        const odds = Number(opt?.odds) || 0;
        if (odds > bestOdds) bestOdds = odds;
      }
      const done = bestOdds >= 3.80;
      return wrap(done, done ? 1 : 0, done ? `Trafiono ${bestOdds.toFixed(2)}x!` : `Najwyższy: ${bestOdds.toFixed(2)} / 3.80x`, bestOdds);
    }

    case 'e_climb_100_pc': {
      const row = (sim.sortedLeaderboard || []).find(r => r.member.id === memberId);
      const curElo = row ? row.elo : START_ELO;
      const baseElo = Number(slot.baselineStats?.[memberId]?.elo);
      const startElo = Number.isFinite(baseElo) ? baseElo : START_ELO;
      const delta = Math.round((curElo - startElo) * 10) / 10;
      return wrap(delta >= 100, Math.max(0, delta), `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} / +100 PC`, delta);
    }

    default:
      return wrap(false, 0, '—');
  }
}

function evaluateAndAwardBountiesInMemory() {
  const bs = ensureBountyState();
  const awarded = [];
  if (!bs.enabled || !Array.isArray(appState.members) || appState.members.length === 0) return awarded;

  ensureActiveBountySlots();
  const sim = runChronologicalSimulation();
  const eloById = {};
  (sim.sortedLeaderboard || []).forEach(r => { eloById[r.member.id] = r.elo; });
  const nowStamp = formatNowTimestamp();

  for (let i = 0; i < bs.activeSlots.length; i++) {
    const slot = bs.activeSlots[i];
    const ch = getBountyChallengeById(slot.challengeId);
    if (!ch) continue;

    const grantKey = `bounty_${slot.instanceId}`;
    const alreadyGranted = (appState.members || []).some(m =>
      getPlayerInventory(m.id).some(it => it && it.grantKey === grantKey)
    );
    if (alreadyGranted) {
      const recentIds = bs.completedHistory.map(h => h.challengeId);
      const activeIds = bs.activeSlots.map(s => s.challengeId);
      const prefTier = getPreferredTierForSlotIndex(i, bs.activeSlots.filter((_, k) => k !== i), bs.selectionMode);
      const nextCh = pickRandomBountyChallenge(activeIds, prefTier, recentIds);
      bs.activeSlots[i] = createBountySlot(nextCh.id, i);
      continue;
    }

    const finishers = [];
    for (const m of appState.members) {
      const res = evaluateBountyChallengeForMember(slot, ch, m.id, sim);
      if (res.done) {
        finishers.push({ member: m, res, elo: eloById[m.id] || START_ELO });
      }
    }

    if (finishers.length > 0) {
      finishers.sort((a, b) =>
        (b.res.scoreTiebreak - a.res.scoreTiebreak) ||
        (a.elo - b.elo) ||
        a.member.name.localeCompare(b.member.name)
      );
      const winner = finishers[0].member;
      const crateId = BOUNTY_TIER_CRATE_ID[ch.tier] || 'crate_common';
      const crateItem = createCrateInventoryItem(crateId, `Bounty: ${ch.title}`, nowStamp, { grantKey });
      grantInventoryItemToMember(winner.id, crateItem);

      bs.completedHistory.unshift({
        instanceId: slot.instanceId,
        challengeId: ch.id,
        title: ch.title,
        desc: ch.desc,
        tier: ch.tier,
        cat: ch.cat,
        winnerId: winner.id,
        winnerName: winner.name,
        startedAtLabel: slot.startedAtLabel || '',
        completedAtLabel: nowStamp,
        tieCount: finishers.length
      });
      bs.completedHistory = bs.completedHistory.slice(0, 60);

      pushInventoryFeedEntry(
        winner.id,
        winner.name,
        `${ch.title} (${ch.tier} skrzynka)`,
        'BOUNTY_COMPLETED'
      );

      const recentIds = bs.completedHistory.map(h => h.challengeId);
      const otherActiveIds = bs.activeSlots.filter((_, k) => k !== i).map(s => s.challengeId);
      const prefTier = getPreferredTierForSlotIndex(i, bs.activeSlots.filter((_, k) => k !== i), bs.selectionMode);
      const nextCh = pickRandomBountyChallenge([...otherActiveIds, ch.id], prefTier, recentIds);
      bs.activeSlots[i] = createBountySlot(nextCh.id, i);

      awarded.push({
        challenge: ch,
        winnerId: winner.id,
        winnerName: winner.name,
        tier: ch.tier,
        rewardLabel: `Skrzynka ${ch.tier}`,
        nextTitle: nextCh.title
      });
    }
  }

  return awarded;
}

function notifyCompletedBounties(awardedList) {
  if (!Array.isArray(awardedList) || awardedList.length === 0) return;
  awardedList.forEach(a => {
    showToast(`Bounty ukończone! ${a.winnerName} wykonał „${a.challenge.title}” i zgarnia ${a.rewardLabel}! Nowe wyzwanie: „${a.nextTitle}”.`, 'success');
    sendDiscordWebhookNotification(
      `Bounty Ukończone [${a.tier}]!`,
      `**${a.winnerName}** jako pierwszy wykonał wyzwanie **„${a.challenge.title}”** i otrzymuje **${a.rewardLabel}**!\nNowe wyzwanie w puli: *${a.nextTitle}*.`,
      a.tier === 'EPIC' ? 0xa855f7 : (a.tier === 'RARE' ? 0x0ea5e9 : 0x10b981)
    );
  });
}

async function initOrEvaluateBountiesOnLoad() {
  const bs = ensureBountyState();
  if (!bs.enabled || !Array.isArray(appState.members) || appState.members.length === 0) return false;
  const slotsChanged = ensureActiveBountySlots();
  const awarded = evaluateAndAwardBountiesInMemory();
  if (slotsChanged || awarded.length > 0) {
    await persistState();
    if (awarded.length > 0) notifyCompletedBounties(awarded);
    return true;
  }
  return false;
}

async function checkAndRunBountyEvaluation(options = {}) {
  await ensureFreshStateBeforeWrite();
  const slotsChanged = ensureActiveBountySlots();
  const awarded = evaluateAndAwardBountiesInMemory();
  if (slotsChanged || awarded.length > 0) {
    await persistState();
    renderAll();
    if (awarded.length > 0) notifyCompletedBounties(awarded);
    else if (!options.silent) showToast('Zaktualizowano aktywne sloty Bounty Hunt.', 'info');
  } else if (!options.silent) {
    showToast('Sprawdzono wszystkie aktywne wyzwania — nikt jeszcze nie ukończył kolejnego Bounty.', 'info');
  }
}

function setBountyCatalogFilter(tier) {
  currentBountyCatalogFilter = ['ALL', 'COMMON', 'RARE', 'EPIC'].includes(tier) ? tier : 'ALL';
  renderBountyHuntTab();
}

function toggleBountyCatalogExpanded() {
  isBountyCatalogExpanded = !isBountyCatalogExpanded;
  renderBountyHuntTab();
}

function renderDashboardBountyStrip(simData = null) {
  const host = document.getElementById('dashboardBountyStrip');
  if (!host) return;
  const bs = ensureBountyState();
  if (!bs.enabled || !Array.isArray(bs.activeSlots) || bs.activeSlots.length === 0) {
    host.innerHTML = '';
    return;
  }
  const sim = simData || runChronologicalSimulation();
  const myId = String(appConfig.myMemberId || '');

  host.innerHTML = `
    <div class="glass rounded-xl p-3.5 border border-amber-500/30 space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">Aktywne Bounty Hunt (automatyczne)</span>
        <button type="button" onclick="switchTab('events'); switchEventsArchiveSubtab('bounty');" class="text-[11px] font-bold text-indigo-300 hover:underline">Zobacz szczegóły i postępy →</button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
        ${bs.activeSlots.slice(0, 3).map(sl => {
          const ch = getBountyChallengeById(sl.challengeId);
          if (!ch) return '';
          const tMeta = CRATE_TIERS[ch.tier] || CRATE_TIERS.COMMON;
          const myRes = myId ? evaluateBountyChallengeForMember(sl, ch, myId, sim) : null;
          return `
            <div onclick="switchTab('events'); switchEventsArchiveSubtab('bounty');" class="bg-zinc-950/80 hover:bg-zinc-900/90 border ${tMeta.cardBorder} rounded-lg px-3 py-2 cursor-pointer transition space-y-1">
              <div class="flex items-center justify-between gap-1.5">
                <span class="text-[10px] font-mono font-extrabold px-1.5 py-0.2 rounded border ${tMeta.badgeCls}">${ch.tier}</span>
                <span class="text-[10px] font-mono text-zinc-400">${myRes ? escapeHtml(myRes.progressText) : ch.cat}</span>
              </div>
              <div class="text-xs font-bold text-white truncate">${escapeHtml(ch.title)}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderBountyHuntTab(simData = null) {
  const container = document.getElementById('bountyHuntContainer');
  if (!container) return;
  const sim = simData || runChronologicalSimulation();
  const bs = ensureBountyState();
  const myId = String(appConfig.myMemberId || '');

  const activeSlots = bs.activeSlots || [];
  let activeHtml = '';

  if (!bs.enabled) {
    activeHtml = `
      <div class="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-6 text-center space-y-2">
        <h3 class="text-base font-extrabold text-white">Bounty Hunt jest aktualnie wstrzymane</h3>
        <p class="text-xs text-zinc-400">Admin może włączyć automatyczne wyzwania w Panelu Admina → 6. Bounty Hunt.</p>
      </div>
    `;
  } else if (activeSlots.length === 0) {
    activeHtml = `
      <div class="bg-zinc-900/80 border border-amber-500/30 rounded-2xl p-6 text-center space-y-3">
        <h3 class="text-base font-extrabold text-white">Brak wylosowanych wyzwań</h3>
        <button type="button" onclick="checkAndRunBountyEvaluation({ silent: false })" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold transition">Wylosuj pierwsze Bounty</button>
      </div>
    `;
  } else {
    activeHtml = `
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        ${activeSlots.map((sl, idx) => {
          const ch = getBountyChallengeById(sl.challengeId);
          if (!ch) return '';
          const tMeta = CRATE_TIERS[ch.tier] || CRATE_TIERS.COMMON;
          const catCls = BOUNTY_CAT_STYLES[ch.cat] || BOUNTY_CAT_STYLES.MIX;

          const ranked = (appState.members || []).map(m => ({
            member: m,
            res: evaluateBountyChallengeForMember(sl, ch, m.id, sim)
          })).sort((a, b) => (b.res.progressPct - a.res.progressPct) || (b.res.scoreTiebreak - a.res.scoreTiebreak) || a.member.name.localeCompare(b.member.name));

          const myEntry = myId ? ranked.find(r => String(r.member.id) === myId) : null;
          const top3 = ranked.slice(0, 3);

          const myProgressHtml = myEntry ? `
            <div class="bg-indigo-950/35 border border-indigo-500/35 rounded-xl p-2.5 space-y-1.5">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold text-indigo-300">Twój postęp (${escapeHtml(myEntry.member.name)})</span>
                <span class="font-mono font-bold text-white">${escapeHtml(myEntry.res.progressText)}</span>
              </div>
              <div class="w-full h-1.5 bg-zinc-950 rounded-full overflow-hidden">
                <div class="h-full bg-indigo-400 rounded-full" style="width:${myEntry.res.progressPct}%"></div>
              </div>
            </div>
          ` : '';

          return `
            <div class="bg-zinc-900/90 border ${tMeta.cardBorder} rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-lg">
              <div class="space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5">
                    <span class="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded border ${tMeta.badgeCls}">SKRZYNKA ${ch.tier}</span>
                    <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${catCls}">${escapeHtml(ch.cat)}</span>
                  </div>
                  <span class="text-[10px] font-mono text-zinc-500">Slot #${idx + 1}</span>
                </div>
                <h3 class="text-base sm:text-lg font-extrabold text-white leading-snug">${escapeHtml(ch.title)}</h3>
                <p class="text-xs text-zinc-300 leading-relaxed">${escapeHtml(ch.desc)}</p>
                <div class="text-[10px] font-mono text-zinc-500">Aktywne od: ${escapeHtml(sl.startedAtLabel || sl.startedDate || '—')} • bez limitu czasu</div>
              </div>

              <div class="space-y-3">
                ${myProgressHtml}
                <div class="space-y-1.5 pt-2 border-t border-zinc-800/80">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Najbliżej celu (TOP 3)</div>
                  ${top3.map(entry => `
                    <div class="flex items-center gap-2 text-[11px]">
                      ${renderAvatarHtml(entry.member, { size: 'xs', showFrame: true })}
                      <span class="w-20 truncate font-bold text-white">${escapeHtml(entry.member.name)}</span>
                      <div class="flex-1 h-1.5 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                        <div class="${entry.res.progressPct > 0 ? (ch.tier === 'EPIC' ? 'bg-purple-400' : (ch.tier === 'RARE' ? 'bg-sky-400' : 'bg-emerald-400')) : 'bg-zinc-800'} h-full rounded-full" style="width:${entry.res.progressPct}%"></div>
                      </div>
                      <span class="font-mono text-[10px] text-zinc-300 shrink-0">${escapeHtml(entry.res.progressText)}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  const headerBar = `
    <div class="bg-zinc-900/85 border border-amber-500/35 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
      <div class="space-y-1 max-w-2xl">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">AUTOMATYCZNE • 30 WYZWAŃ</span>
          <span class="text-[10px] font-mono text-zinc-400">Tryb: ${bs.selectionMode === 'MIX_TIERS' ? '1× COMMON / 1× RARE / 1× EPIC' : 'Pełny los z 30'}</span>
        </div>
        <p class="text-xs text-zinc-300">Wyzwania trwają bez limitu czasu, dopóki ktoś ich nie ukończy. Pierwszy gracz automatycznie zgarnia skrzynkę (<strong>COMMON</strong>, <strong>RARE</strong> lub <strong>EPIC</strong>), a w puste miejsce losuje się nowe wyzwanie. Przy jednoczesnym spełnieniu w tym samym meczu wygrywa wyższy wynik w wyzwaniu, potem niższe PC.</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" onclick="checkAndRunBountyEvaluation({ silent: false })" class="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-extrabold transition">Sprawdź postęp</button>
        <button type="button" onclick="openAdminPinModal(() => openAdminEditorModal('bounty'))" class="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold transition">Zarządzaj (Admin)</button>
      </div>
    </div>
  `;

  const history = bs.completedHistory || [];
  const historyHtml = `
    <div class="glass rounded-xl p-5 border border-zinc-800 space-y-3">
      <h4 class="text-xs font-extrabold uppercase tracking-wider text-zinc-300">Ukończone Bounty (${history.length})</h4>
      ${history.length === 0
        ? '<div class="text-xs text-zinc-500 bg-zinc-950/60 border border-zinc-800 rounded-lg p-4 text-center">Nikt jeszcze nie ukończył żadnego automatycznego wyzwania — pierwszy zgarnia skrzynkę!</div>'
        : `<div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            ${history.slice(0, 12).map(h => {
              const tMeta = CRATE_TIERS[h.tier] || CRATE_TIERS.COMMON;
              const winMember = (appState.members || []).find(m => m.id === h.winnerId) || { name: h.winnerName || '?', color: '#6366f1' };
              return `
                <div class="bg-zinc-950/80 border border-zinc-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div class="flex items-center gap-2.5 min-w-0">
                    ${renderAvatarHtml(winMember, { size: 'xs', showFrame: true })}
                    <div class="min-w-0">
                      <div class="font-bold text-white truncate">${escapeHtml(h.winnerName)} <span class="text-zinc-500 font-normal">→</span> ${escapeHtml(h.title)}</div>
                      <div class="text-[10px] font-mono text-zinc-500">${escapeHtml(h.completedAtLabel || '')}</div>
                    </div>
                  </div>
                  <span class="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded border shrink-0 ${tMeta.badgeCls}">${h.tier}</span>
                </div>
              `;
            }).join('')}
          </div>`
      }
    </div>
  `;

  const activeSet = new Set(activeSlots.map(s => s.challengeId));
  const filteredPool = BOUNTY_CHALLENGES_POOL.filter(c => currentBountyCatalogFilter === 'ALL' || c.tier === currentBountyCatalogFilter);
  const catalogHtml = `
    <div class="glass rounded-xl p-5 border border-zinc-800 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onclick="toggleBountyCatalogExpanded()" class="text-xs font-extrabold uppercase tracking-wider text-indigo-300 hover:text-indigo-200 flex items-center gap-2">
          <span>${isBountyCatalogExpanded ? '▾' : '▸'} Katalog wszystkich 30 wyzwań</span>
          <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">10 COMMON • 12 RARE • 8 EPIC</span>
        </button>
        ${isBountyCatalogExpanded ? `
          <div class="flex flex-wrap gap-1 text-[11px]">
            ${['ALL', 'COMMON', 'RARE', 'EPIC'].map(t => `
              <button type="button" onclick="setBountyCatalogFilter('${t}')" class="px-2.5 py-1 rounded-lg font-bold transition ${currentBountyCatalogFilter === t ? 'bg-zinc-100 text-zinc-950' : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'}">${t === 'ALL' ? 'Wszystkie (30)' : t}</button>
            `).join('')}
          </div>
        ` : ''}
      </div>
      ${isBountyCatalogExpanded ? `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-zinc-800/80">
          ${filteredPool.map((ch, idx) => {
            const tMeta = CRATE_TIERS[ch.tier] || CRATE_TIERS.COMMON;
            const catCls = BOUNTY_CAT_STYLES[ch.cat] || BOUNTY_CAT_STYLES.MIX;
            const isAct = activeSet.has(ch.id);
            return `
              <div class="bg-zinc-950/80 border ${isAct ? 'border-amber-400/60 ring-1 ring-amber-400/30' : 'border-zinc-800'} rounded-xl p-3 space-y-1.5 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <div class="flex items-center gap-1">
                    <span class="text-[9px] font-mono font-extrabold px-1.5 py-0.2 rounded border ${tMeta.badgeCls}">${ch.tier}</span>
                    <span class="text-[9px] font-mono px-1.5 py-0.2 rounded border ${catCls}">${escapeHtml(ch.cat)}</span>
                  </div>
                  ${isAct ? '<span class="text-[9px] font-mono font-extrabold text-amber-300">AKTYWNE</span>' : `<span class="text-[9px] font-mono text-zinc-500">#${idx + 1}</span>`}
                </div>
                <div class="font-bold text-white">${escapeHtml(ch.title)}</div>
                <p class="text-[11px] text-zinc-400 leading-snug">${escapeHtml(ch.desc)}</p>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}
    </div>
  `;

  container.innerHTML = headerBar + activeHtml + historyHtml + catalogHtml;
}

// ================= KALENDARZ ADWENTOWY 2026 (AKTYWNY W GRUDNIU 2026, ARCHIWUM OD 2027) =================
function renderArchive2026Advent() {
  const myId = String(appConfig.myMemberId || '').trim();
  const fallbackId = getAdventActiveMemberId();
  if (_adventViewMemberId && !(appState.members || []).some(m => String(m.id) === _adventViewMemberId)) {
    _adventViewMemberId = '';
  }
  const viewMemberId = _adventViewMemberId || fallbackId;
  const canOpenOwn = Boolean(myId && String(viewMemberId) === myId);
  const { year, month, day: todayDay } = getAdventTodayPolandParts();
  const isLiveDec = (year === 2026 && month === 12);
  const isArchived = (year > 2026);

  const playerSel = document.getElementById('archiveAdventPlayerSelect');
  if (playerSel) {
    playerSel.innerHTML = (appState.members || []).map(m =>
      `<option value="${m.id}" ${String(m.id) === String(viewMemberId) ? 'selected' : ''}>${escapeHtml(m.name)}${myId && String(m.id) === myId ? ' (Ja)' : ''}</option>`
    ).join('');
  }

  const hdrBadge = document.getElementById('adventHeaderStatusBadge');
  if (hdrBadge) {
    if (isLiveDec && todayDay <= 24) {
      hdrBadge.textContent = `AKTYWNY • DZIŚ ${todayDay}.12.2026`;
      hdrBadge.className = 'text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
    } else if (isLiveDec) {
      hdrBadge.textContent = 'DOGRYWKA 50/50 • DO 31.12.2026';
      hdrBadge.className = 'text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40';
    } else if (isArchived) {
      hdrBadge.textContent = 'ARCHIWUM 2026 • TYLKO DO ODCZYTU';
      hdrBadge.className = 'text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700';
    } else {
      hdrBadge.textContent = 'START 1 GRUDNIA 2026';
      hdrBadge.className = 'text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40';
    }
  }

  const hdrDesc = document.getElementById('adventHeaderDescText');
  if (hdrDesc) {
    if (isLiveDec) {
      if (!myId) {
        hdrDesc.textContent = 'Wybierz swoją postać w górnym pasku („Ja:”), aby otwierać swoje okienka. Dzisiejsze okienko daje 100% nagrodę, a zaległe dni 50/50 (nagroda lub Talon na kurwę i balon).';
      } else if (!canOpenOwn) {
        const viewName = (appState.members || []).find(m => String(m.id) === String(viewMemberId))?.name || 'gracza';
        hdrDesc.textContent = `Podglądasz kalendarz: ${viewName}. Przełącz na swój profil powyżej, aby otworzyć swoje okienka.`;
      } else {
        hdrDesc.textContent = 'Dzisiejsze okienko gwarantuje nagrodę z puli. Zaległe dni działają w trybie 50/50 (nagroda lub Talon na kurwę i balon). Za 24/24 wpada Ramka Świąteczna 2026.';
      }
    } else if (isArchived) {
      hdrDesc.textContent = 'Otwieranie okienek zostało zamknięte wraz z końcem 2026 roku. Poniżej podgląd wyników i archiwalny feed.';
    } else {
      hdrDesc.textContent = 'Okienka będą odblokowywać się codziennie od 1 do 24 grudnia 2026.';
    }
  }

  const openedCount = getOpenedAdventDaysCount(viewMemberId);
  const pct = Math.min(100, Math.round((openedCount / 24) * 100));

  const pill = document.getElementById('adventProgressPill');
  if (pill) pill.textContent = isArchived ? `${openedCount} / 24 dni (Archiwum)` : `${openedCount} / 24 dni`;
  const pctEl = document.getElementById('adventProgressPctText');
  if (pctEl) pctEl.textContent = `${pct}%`;
  const barFill = document.getElementById('adventProgressBarFill');
  if (barFill) barFill.style.width = `${pct}%`;

  const grid = document.getElementById('adventCalendarGrid');
  if (grid) {
    const cards = [];
    for (let day = 1; day <= 24; day++) {
      const st = getAdventDayState(viewMemberId, day);
      if (st.status === 'OPENED') {
        const info = st.openedInfo || {};
        const isTalon = info.type === 'TALON_KB';
        cards.push(`
          <div class="rounded-xl p-3 border ${isTalon ? 'bg-pink-950/25 border-pink-500/40' : 'bg-zinc-900/90 border-amber-500/40'} flex flex-col justify-between gap-1.5 min-h-[104px]">
            <div class="flex items-center justify-between gap-1 text-[11px] font-mono">
              <span class="font-extrabold text-amber-300">${day}.12</span>
              <span class="text-[10px] px-1.5 py-0.2 rounded ${info.isLate ? 'bg-pink-500/20 text-pink-300' : 'bg-emerald-500/20 text-emerald-300'}">${info.isLate ? '50/50' : 'Otwarte'}</span>
            </div>
            <div class="text-xs font-bold text-white leading-snug">${escapeHtml(info.name || 'Odebrano')}</div>
          </div>
        `);
      } else if (st.status === 'OPEN_TODAY') {
        cards.push(`
          <button type="button" onclick="openAdventDay(${day})" class="text-left rounded-xl p-3 border-2 border-emerald-400 bg-emerald-950/35 hover:bg-emerald-900/45 shadow-lg flex flex-col justify-between gap-2 min-h-[104px] transition ${canOpenOwn ? 'cursor-pointer ring-1 ring-emerald-400/50' : 'opacity-80 cursor-pointer'}">
            <div class="flex items-center justify-between gap-1 text-[11px] font-mono w-full">
              <span class="font-extrabold text-emerald-300">${day}.12</span>
              <span class="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-400 text-zinc-950">DZIŚ</span>
            </div>
            <div class="text-xs font-extrabold text-white leading-snug">${canOpenOwn ? 'Kliknij, aby otworzyć!' : 'Tylko właściciel'}</div>
            <div class="text-[10px] font-mono text-emerald-300/90">Pewna nagroda</div>
          </button>
        `);
      } else if (st.status === 'MISSED_CATCHUP') {
        cards.push(`
          <button type="button" onclick="openAdventDay(${day})" class="text-left rounded-xl p-3 border border-amber-500/55 bg-amber-950/20 hover:bg-amber-950/40 flex flex-col justify-between gap-2 min-h-[104px] transition ${canOpenOwn ? 'cursor-pointer' : 'opacity-75 cursor-pointer'}">
            <div class="flex items-center justify-between gap-1 text-[11px] font-mono w-full">
              <span class="font-extrabold text-amber-300">${day}.12</span>
              <span class="text-[10px] font-bold px-1.5 py-0.2 rounded bg-pink-500/20 text-pink-300 border border-pink-500/35">50/50</span>
            </div>
            <div class="text-xs font-bold text-amber-100 leading-snug">${canOpenOwn ? 'Otwórz zaległe' : 'Tylko właściciel'}</div>
            <div class="text-[10px] font-mono text-zinc-400">Nagroda lub Talon</div>
          </button>
        `);
      } else if (st.status === 'LOCKED') {
        cards.push(`
          <div class="rounded-xl p-3 border border-zinc-800/80 bg-zinc-950/60 opacity-65 flex flex-col justify-between gap-1.5 min-h-[104px]">
            <div class="flex items-center justify-between text-xs font-mono">
              <span class="font-bold text-zinc-400">${day}.12</span>
              <span class="text-[10px] text-zinc-500">Wkrótce</span>
            </div>
            <div class="text-[11px] text-zinc-500">Otwarcie ${day}.12</div>
          </div>
        `);
      } else {
        cards.push(`
          <div class="rounded-xl p-3 border border-zinc-800/70 bg-zinc-950/50 opacity-55 flex flex-col justify-between gap-1.5 min-h-[104px]">
            <div class="flex items-center justify-between text-xs font-mono">
              <span class="font-bold text-zinc-500">${day}.12</span>
              <span class="text-[10px] text-zinc-500">Pominięte</span>
            </div>
            <div class="text-[11px] text-zinc-500">Archiwum 2026</div>
          </div>
        `);
      }
    }
    grid.innerHTML = cards.join('');
  }

  const crewEl = document.getElementById('adventCrewProgressList');
  if (crewEl) {
    const sortedCrew = [...(appState.members || [])].map(m => ({ m, cnt: getOpenedAdventDaysCount(m.id) })).sort((a, b) => b.cnt - a.cnt);
    crewEl.innerHTML = sortedCrew.map(({ m, cnt }) => {
      const p = Math.min(100, Math.round((cnt / 24) * 100));
      const is24 = cnt >= 24;
      return `
        <div onclick="setAdventViewMember('${m.id}')" class="flex items-center gap-2.5 text-xs cursor-pointer hover:bg-zinc-900/60 rounded-lg px-1.5 py-1 transition">
          ${renderAvatarHtml(m, { size: 'xs', showFrame: true })}
          <span class="w-24 truncate font-bold ${is24 ? 'text-amber-300' : 'text-zinc-200'}">${escapeHtml(m.name)}</span>
          <div class="flex-1 h-2 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
            <div class="${is24 ? 'bg-amber-400' : 'bg-emerald-500'} h-full rounded-full" style="width:${p}%"></div>
          </div>
          <span class="w-12 text-right font-mono font-bold ${is24 ? 'text-amber-300' : 'text-zinc-400'}">${cnt}/24</span>
        </div>
      `;
    }).join('');
  }

  const feedEl = document.getElementById('adventFeedList');
  if (feedEl) {
    const feed = appState.advent2026?.feed || [];
    if (feed.length === 0) {
      feedEl.innerHTML = `<div class="text-zinc-500 text-center py-4">Brak wpisów w kalendarzu 2026.</div>`;
    } else {
      feedEl.innerHTML = feed.slice(0, 25).map(item => `
        <div class="bg-zinc-950/70 border border-zinc-800/80 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
          <div>
            <strong class="text-white">${escapeHtml(item.memberName)}</strong>
            <span class="text-zinc-400">${item.action === 'USED' ? 'użył:' : (item.action === 'CRATE_OPENED' ? 'otworzył skrzynkę:' : (item.action === 'EASTER_EGG_FRAME' ? 'odblokował sekret:' : (item.action === 'ADVENT_FRAME_24' ? 'odblokował ramkę:' : (item.action === 'BOUNTY_COMPLETED' ? 'ukończył bounty:' : (item.action === 'LEADER_DAILY_CRATE' || item.action === 'LEADER_WEEKLY_CRATE' || item.action === 'SEASON_2V2_CRATES' ? 'otrzymał:' : `otworzył ${item.day}.12:`)))))}</span>
            <span class="font-semibold text-amber-300">${escapeHtml(item.rewardName)}</span>
          </div>
          <span class="text-[10px] font-mono text-zinc-500 shrink-0">${escapeHtml((item.timestamp || '').slice(0, 16))}</span>
        </div>
      `).join('');
    }
  }
}

// ================= STATYSTYKI / WRAPPED + ASYSTENT AI WRAPPED =================
function renderWrappedStats(stats) {
  renderWrappedAiModeUI();
  if (stats.length > 0) {
    const skillSorted = [...stats].sort((a, b) => (b.skillEloNet + b.season2v2Net) - (a.skillEloNet + a.season2v2Net));
    const grindSorted = [...stats].sort((a, b) => b.shieldEloNet - a.shieldEloNet);

    const topSkillVal = skillSorted[0].skillEloNet + skillSorted[0].season2v2Net;
    const skEl = document.getElementById('statSkillKing');
    if (skEl) skEl.textContent = skillSorted[0].member.name;
    const skSub = document.getElementById('statSkillKingSub');
    if (skSub) skSub.textContent = `${topSkillVal >= 0 ? '+' : ''}${topSkillVal.toFixed(1)} PC z wydarzeń i Ligi 2v2`;

    const grEl = document.getElementById('statGrindKing');
    if (grEl) grEl.textContent = grindSorted[0].member.name;
    const grSub = document.getElementById('statGrindKingSub');
    if (grSub) grSub.textContent = `+${grindSorted[0].shieldEloNet.toFixed(1)} PC z Tarczy Aktywności`;
  }

  const rivalCounts = {};
  const duoWinCounts = {};

  appState.events.forEach(ev => {
    if (ev.mode === 'SEASON_TRANSFER') return;
    const w = ev.winners || [];
    const l = ev.losers || [];
    for (let i = 0; i < w.length; i++) {
      for (let j = i + 1; j < w.length; j++) {
        const k = [w[i], w[j]].sort().join('|');
        duoWinCounts[k] = (duoWinCounts[k] || 0) + 1;
      }
    }
    w.forEach(wid => {
      l.forEach(lid => {
        const k = [wid, lid].sort().join('|');
        rivalCounts[k] = (rivalCounts[k] || 0) + 1;
      });
    });
  });

  const topPair = (map) => {
    let bestK = null, bestV = 0;
    Object.entries(map).forEach(([k, v]) => { if (v > bestV) { bestV = v; bestK = k; } });
    return { bestK, bestV };
  };

  const nem = topPair(rivalCounts);
  if (nem.bestK) {
    const [a, b] = nem.bestK.split('|');
    const n1 = appState.members.find(m => m.id === a)?.name || '?';
    const n2 = appState.members.find(m => m.id === b)?.name || '?';
    const nemEl = document.getElementById('statNemesis');
    if (nemEl) nemEl.textContent = `${n1} vs ${n2}`;
    const nemSub = document.getElementById('statNemesisSub');
    if (nemSub) nemSub.textContent = `${nem.bestV} meczów przeciwko sobie`;
  }

  const duo = topPair(duoWinCounts);
  if (duo.bestK) {
    const [a, b] = duo.bestK.split('|');
    const n1 = appState.members.find(m => m.id === a)?.name || '?';
    const n2 = appState.members.find(m => m.id === b)?.name || '?';
    const duoEl = document.getElementById('statBestDuo');
    if (duoEl) duoEl.textContent = `${n1} & ${n2}`;
    const duoSub = document.getElementById('statBestDuoSub');
    if (duoSub) duoSub.textContent = `${duo.bestV} wspólnych zwycięstw`;
  }

  const bdEl = document.getElementById('eloBreakdownChart');
  if (bdEl) {
    bdEl.innerHTML = stats.map(st => {
      const muscleNet = Math.round((st.skillEloNet + st.season2v2Net) * 10) / 10;
      const muscleSign = muscleNet >= 0 ? '+' : '';
      const betsNet = Math.round((st.betsEloNet || 0) * 10) / 10;
      const betsSign = betsNet >= 0 ? '+' : '';
      return `
        <div class="bg-zinc-950/70 border border-zinc-800 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-2 font-bold text-white">
            ${renderAvatarHtml(st.member, { size: 'xs', showFrame: true })}
            <span>${escapeHtml(st.member.name)}</span>
          </div>
          <div class="flex flex-wrap items-center gap-3 font-mono">
            <span class="${muscleNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}">Mięśnie: <strong>${muscleSign}${muscleNet.toFixed(1)}</strong></span>
            <span class="${betsNet >= 0 ? 'text-amber-300' : 'text-rose-400'}">Zakłady: <strong>${betsSign}${betsNet.toFixed(1)}</strong></span>
            <span class="text-indigo-300">Tarcza: <strong>+${st.shieldEloNet.toFixed(1)}</strong></span>
            ${st.organizerBonusNet > 0 ? `<span class="text-sky-300">Org: <strong>+${st.organizerBonusNet.toFixed(1)}</strong></span>` : ''}
            <span class="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold">Razem: ${st.elo.toFixed(1)} PC</span>
          </div>
        </div>
      `;
    }).join('');
  }

  const wdEl = document.getElementById('weekdayChart');
  if (wdEl) {
    const daysNames = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
    const dayCounts = [0, 0, 0, 0, 0, 0, 0];
    appState.events.forEach(ev => {
      const d = new Date(ev.date);
      if (!isNaN(d)) dayCounts[d.getDay()] += 1;
    });
    const maxDay = Math.max(1, ...dayCounts);
    const order = [1, 2, 3, 4, 5, 6, 0];
    wdEl.innerHTML = order.map(idx => {
      const pct = Math.round((dayCounts[idx] / maxDay) * 100);
      return `
        <div class="flex items-center gap-3 text-xs">
          <span class="w-24 text-zinc-300">${daysNames[idx]}</span>
          <div class="flex-1 bg-zinc-950 rounded-full h-2.5 overflow-hidden border border-zinc-800">
            <div class="bg-indigo-500 h-full rounded-full" style="width:${pct}%"></div>
          </div>
          <span class="w-8 text-right font-bold font-mono text-zinc-200">${dayCounts[idx]}</span>
        </div>
      `;
    }).join('');
  }
}

function getActiveWrappedAiMode() {
  const saved = String(appConfig.wrappedAiMode || 'CONCISE');
  return WRAPPED_AI_MODES[saved] ? saved : 'CONCISE';
}

function renderWrappedAiModeUI() {
  const activeMode = getActiveWrappedAiMode();
  const modeCfg = WRAPPED_AI_MODES[activeMode];
  Object.keys(WRAPPED_AI_MODES).forEach(k => {
    const btn = document.getElementById(`wrappedModeBtn-${k}`);
    if (!btn) return;
    btn.className = k === activeMode
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-zinc-100 text-zinc-950 transition'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-400 hover:text-white transition';
  });
  const descEl = document.getElementById('wrappedModeDescText');
  if (descEl) descEl.textContent = modeCfg.desc;
  const input = document.getElementById('wrappedCustomPromptInput');
  if (input) input.placeholder = modeCfg.placeholder;
  const clearBtn = document.getElementById('wrappedClearChatBtn');
  if (clearBtn) clearBtn.classList.toggle('hidden', wrappedChatHistory.length === 0);
}

function setWrappedAiMode(modeKey) {
  if (!WRAPPED_AI_MODES[modeKey]) return;
  appConfig.wrappedAiMode = modeKey;
  localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));
  renderWrappedAiModeUI();
}

function setWrappedQuickPrompt(text, optionalMode = null) {
  if (optionalMode && WRAPPED_AI_MODES[optionalMode]) {
    setWrappedAiMode(optionalMode);
  }
  const input = document.getElementById('wrappedCustomPromptInput');
  if (input) {
    input.value = text;
    input.focus();
  }
}

function clearWrappedChatHistory() {
  wrappedChatHistory = [];
  const resultBox = document.getElementById('wrappedCustomResultBox');
  if (resultBox) {
    resultBox.innerHTML = '';
    resultBox.classList.add('hidden');
  }
  renderWrappedAiModeUI();
}

function renderWrappedChatHistoryBox(pendingQuestion = null) {
  const resultBox = document.getElementById('wrappedCustomResultBox');
  if (!resultBox) return;
  if (wrappedChatHistory.length === 0 && !pendingQuestion) {
    resultBox.classList.add('hidden');
    resultBox.innerHTML = '';
    renderWrappedAiModeUI();
    return;
  }

  resultBox.classList.remove('hidden');
  const turnsHtml = wrappedChatHistory.map(turn => {
    const modeCfg = WRAPPED_AI_MODES[turn.mode] || WRAPPED_AI_MODES.CONCISE;
    return `
      <div class="bg-zinc-950/90 border border-indigo-500/35 rounded-xl p-3.5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-2">
          <div class="text-xs font-bold text-indigo-300">Ty: <span class="text-white font-semibold">${escapeHtml(turn.question)}</span></div>
          <span class="text-[10px] font-mono px-2 py-0.5 rounded border shrink-0 ${modeCfg.badgeCls}">${escapeHtml(modeCfg.label)}</span>
        </div>
        <div class="text-xs sm:text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap">${escapeHtml(turn.answer)}</div>
      </div>
    `;
  }).join('');

  const pendingHtml = pendingQuestion ? `
    <div class="bg-zinc-950/80 border border-zinc-700 rounded-xl p-3.5 space-y-1.5">
      <div class="text-xs font-bold text-indigo-300">Ty: <span class="text-white font-semibold">${escapeHtml(pendingQuestion)}</span></div>
      <div class="text-xs text-zinc-400 italic">Analizowanie bazy danych cwELO...</div>
    </div>
  ` : '';

  resultBox.innerHTML = turnsHtml + pendingHtml;
  resultBox.scrollTop = resultBox.scrollHeight;
  renderWrappedAiModeUI();
}

async function runCustomWrappedPrompt() {
  const promptInput = document.getElementById('wrappedCustomPromptInput');
  const btn = document.getElementById('wrappedAiBtn');
  const userQuestion = (promptInput?.value || '').trim();

  if (!userQuestion) {
    showToast('Wpisz pytanie lub wybierz gotowy temat powyżej!', 'warn');
    return;
  }

  const modeKey = getActiveWrappedAiMode();
  const modeCfg = WRAPPED_AI_MODES[modeKey];
  renderWrappedChatHistoryBox(userQuestion);

  const origBtn = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = 'Myślę...';

  try {
    const { sortedLeaderboard } = runChronologicalSimulation();
    const recentQuestions = wrappedChatHistory.slice(-2).map(t => t.question).join(' ');
    const fullTablesContext = buildFullTablesContextForAI(`${userQuestion} ${recentQuestions}`.trim());

    const recentEventsSummary = appState.events.slice(0, 20).map(ev =>
      `- [${ev.date}] ${ev.title} (${ev.category}): ${ev.comment || ''}`
    ).join('\n');

    let replyText = '';
    if (appConfig.geminiKey && appConfig.geminiKey.trim().length > 10) {
      const historyBlock = wrappedChatHistory.length > 0
        ? `\n=== POPRZEDNIE PYTANIA I ODPOWIEDZI W TEJ ROZMOWIE (kontekst do dopytań) ===\n` +
          wrappedChatHistory.slice(-5).map((t, i) => `Q${i + 1}: ${t.question}\nA${i + 1}: ${t.answer}`).join('\n---\n') + '\n'
        : '';

      const fullPrompt = `TRYB ROZMOWY WYBRANY PRZEZ UŻYTKOWNIKA: ${modeCfg.label}
INSTRUKCJA STYLU: ${modeCfg.systemInstruction}

WAŻNE ROZRÓŻNIENIE DANYCH:
- Główny Ranking Ekipy (Tabela #1) operuje na PUNKTACH CHWAŁY (PC) i obejmuje wydarzenia IRL, zakłady oraz transfery z końca sezonu 2v2.
- Liga Dwójek 2v2 (Tabela #2) ma osobne sezonowe punkty ELO.

${fullTablesContext}

Ostatnie wydarzenia i zakłady w Głównym Rankingu:
${recentEventsSummary}
${historyBlock}
AKTUALNE PYTANIE / POLECENIE UŻYTKOWNIKA:
"${userQuestion}"`;

      const data = await callGeminiWithFallback(appConfig.geminiKey.trim(), {
        contents: [{ parts: [{ text: fullPrompt }] }],
        generationConfig: { temperature: modeCfg.temperature }
      });
      replyText = (extractTextFromGeminiData(data) || 'Brak odpowiedzi od modelu.').trim();
    } else {
      const top = sortedLeaderboard[0];
      const last = sortedLeaderboard[sortedLeaderboard.length - 1];
      if (modeKey === 'CONCISE' || modeKey === 'ANALYST') {
        replyText = `[Tryb lokalny • ${modeCfg.label}]\n` +
          `• Lider PC: ${top ? top.member.name : '?'} — ${top ? top.elo.toFixed(1) : 1000} PC (${top ? top.wins : 0}W-${top ? top.losses : 0}L)\n` +
          `• Ostatnie miejsce: ${last ? last.member.name : '?'} — ${last ? last.elo.toFixed(1) : 1000} PC (Tarcza: +${last ? last.shieldEloNet.toFixed(1) : 0})\n` +
          `• Łącznie wpisów w historii: ${appState.events.length} (dodaj klucz Gemini API w Opcjach, aby odpowiadać na dowolne pytania).`;
      } else {
        replyText = `Podsumowanie lokalne (${modeCfg.label}) dla: "${userQuestion}"\n\n` +
          `Liderem Głównego Rankingu jest ${top ? top.member.name : '?'} z wynikiem ${top ? top.elo.toFixed(1) : 1000} PC (${top ? top.wins : 0}W-${top ? top.losses : 0}L).\n` +
          `Tabelę zamyka obecnie ${last ? last.member.name : '?'} (${last ? last.elo.toFixed(1) : 1000} PC, w tym +${last ? last.shieldEloNet.toFixed(1) : 0} pkt z Tarczy Aktywności).\n` +
          `Wklej klucz Gemini API w zakładce Opcje, aby odblokować pełne odpowiedzi AI.`;
      }
    }

    wrappedChatHistory.push({
      mode: modeKey,
      question: userQuestion,
      answer: replyText
    });
    if (wrappedChatHistory.length > 10) wrappedChatHistory = wrappedChatHistory.slice(-10);
    if (promptInput) promptInput.value = '';
    renderWrappedChatHistoryBox(null);
  } catch (err) {
    wrappedChatHistory.push({
      mode: modeKey,
      question: userQuestion,
      answer: 'Błąd podczas generowania odpowiedzi AI: ' + err.message
    });
    renderWrappedChatHistoryBox(null);
  } finally {
    btn.disabled = false;
    btn.innerHTML = origBtn;
  }
}

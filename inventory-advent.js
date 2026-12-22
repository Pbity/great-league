// ================= EKWIPUNEK GRACZA (NIEZALEŻNY OD EVENTÓW) & KALENDARZ ADWENTOWY 2026 =================
// Stałe ADVENT_REAL_REWARDS, ADVENT_TALON_KB, FRAME_DEFINITIONS, CRATE_TIERS, CRATE_DEFINITIONS, CRATE_REWARD_POOLS, AVATAR_COSMETICS_CATALOG przeniesiono do js/config.js

// ================= COTYGODNIOWA SKRZYNKA DLA LIDERA (#1) — PONIEDZIAŁEK 00:00 PL =================
let dailyLeaderWatcherTimerId = null;
let isCheckingDailyLeaderCrate = false;

function getPolandDateString(dateObj = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Warsaw',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(dateObj);
  } catch (e) {
    const pad = n => String(n).padStart(2, '0');
    return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
  }
}

// Zwraca klucz tygodnia ISO-8601 (Poniedziałek–Niedziela) w strefie Europe/Warsaw, np. "2026-W52"
function getPolandIsoWeekKey(dateInput = new Date()) {
  const dateStr = (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput))
    ? dateInput
    : getPolandDateString(dateInput instanceof Date ? dateInput : new Date());
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7; // Poniedziałek=1 .. Niedziela=7
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function ensureDailyLeaderCrateState() {
  if (!appState.dailyLeaderCrate || typeof appState.dailyLeaderCrate !== 'object') {
    appState.dailyLeaderCrate = {
      enabled: true,
      lastGrantedDate: '',
      lastGrantedWeek: '',
      lastWinnerId: '',
      lastWinnerName: '',
      lastGrantedAt: '',
      history: []
    };
  }
  const cfg = appState.dailyLeaderCrate;
  if (typeof cfg.enabled !== 'boolean') cfg.enabled = true;
  if (typeof cfg.lastGrantedDate !== 'string') cfg.lastGrantedDate = '';
  if (typeof cfg.lastGrantedWeek !== 'string') cfg.lastGrantedWeek = '';
  if (!cfg.lastGrantedWeek && /^\d{4}-\d{2}-\d{2}$/.test(cfg.lastGrantedDate)) {
    cfg.lastGrantedWeek = getPolandIsoWeekKey(cfg.lastGrantedDate);
  }
  if (!Array.isArray(cfg.history)) cfg.history = [];
  return cfg;
}

async function checkAndGrantDailyLeaderCrate(options = {}) {
  const forceTest = Boolean(options.forceTest);
  const silent = options.silent !== false;
  if (isCheckingDailyLeaderCrate) return false;

  if (!forceTest) {
    if (loadedFromUnverifiedFallback || syncConsecutiveErrors > 0) return false;
    if (isSavingState || isPullingState) return false;
    const localCfg = ensureDailyLeaderCrateState();
    if (!localCfg.enabled) return false;
    const weekLocal = getPolandIsoWeekKey();
    if (localCfg.lastGrantedWeek === weekLocal) return false;
  }

  if (!Array.isArray(appState.members) || appState.members.length === 0) return false;

  isCheckingDailyLeaderCrate = true;
  try {
    await ensureFreshStateBeforeWrite();
    const cfg = ensureDailyLeaderCrateState();
    const todayStr = getPolandDateString();
    const weekKey = getPolandIsoWeekKey(todayStr);

    if (!forceTest) {
      if (!cfg.enabled) return false;
      if (cfg.lastGrantedWeek === weekKey) return false;
      const grantKeyCheck = `leader_weekly_${weekKey}`;
      const alreadyGrantedThisWeek = (appState.members || []).some(m =>
        getPlayerInventory(m.id).some(it => it && it.grantKey === grantKeyCheck)
      );
      if (alreadyGrantedThisWeek) {
        cfg.lastGrantedWeek = weekKey;
        return false;
      }
    }

    const sim = runChronologicalSimulation();
    const leaderRow = sim.sortedLeaderboard[0];
    if (!leaderRow || !leaderRow.member) return false;

    const leader = leaderRow.member;
    const nowStamp = formatNowTimestamp();
    const grantKey = forceTest ? `leader_weekly_test_${Date.now()}` : `leader_weekly_${weekKey}`;
    const sourceLabel = forceTest
      ? `Test Skrzynki Lidera (${weekKey})`
      : `Lider Rankingu #1 (Tydzień ${weekKey})`;

    const crateItem = createCrateInventoryItem('leader_weekly', sourceLabel, nowStamp, { grantKey });
    grantInventoryItemToMember(leader.id, crateItem);

    if (!forceTest) {
      cfg.lastGrantedWeek = weekKey;
      cfg.lastGrantedDate = todayStr;
    }
    cfg.lastWinnerId = leader.id;
    cfg.lastWinnerName = leader.name;
    cfg.lastGrantedAt = nowStamp;
    const entry = {
      week: weekKey,
      date: todayStr,
      memberId: leader.id,
      memberName: leader.name,
      elo: Math.round(leaderRow.elo * 10) / 10,
      grantedAt: nowStamp,
      isTest: forceTest
    };
    if (forceTest) {
      if (!Array.isArray(cfg.testHistory)) cfg.testHistory = [];
      cfg.testHistory.unshift(entry);
      cfg.testHistory = cfg.testHistory.slice(0, 3);
    } else {
      cfg.history.unshift(entry);
      cfg.history = cfg.history.slice(0, 30);
    }

    pushInventoryFeedEntry(
      leader.id,
      leader.name,
      `Tygodniowa Skrzynka Lidera #1 (${weekKey})`,
      'LEADER_WEEKLY_CRATE'
    );

    await persistState();
    renderAll();
    if (!document.getElementById('tab-admin')?.classList.contains('hidden')) {
      renderAdminInventoryManager();
    }
    if (!silent || forceTest) {
      showToast(`Tygodniowa Skrzynka Lidera (${weekKey}) trafiła do ${leader.name} (#1 • ${leaderRow.elo.toFixed(1)} PC)!`, 'success');
    }
    if (!forceTest) {
      sendDiscordWebhookNotification(
        `Cotygodniowa Skrzynka Lidera (${weekKey})`,
        `**${leader.name}** rozpoczyna tydzień na #1 miejscu (${leaderRow.elo.toFixed(1)} PC) i otrzymuje **Skrzynkę Lidera** do Ekwipunku!`,
        0xf59e0b
      );
    }
    return true;
  } catch (err) {
    console.warn('Błąd przyznawania cotygodniowej skrzynki lidera:', err);
    return false;
  } finally {
    isCheckingDailyLeaderCrate = false;
  }
}

function startDailyLeaderMidnightWatcher() {
  if (dailyLeaderWatcherTimerId) clearInterval(dailyLeaderWatcherTimerId);
  dailyLeaderWatcherTimerId = setInterval(() => {
    if (document.hidden) return;
    const cfg = ensureDailyLeaderCrateState();
    if (!cfg.enabled) return;
    const weekKey = getPolandIsoWeekKey();
    if (cfg.lastGrantedWeek !== weekKey) {
      checkAndGrantDailyLeaderCrate({ silent: false });
    }
  }, 60000);
}

function ensureAvatarLoadoutsMap() {
  if (!appState.avatarLoadouts || typeof appState.avatarLoadouts !== 'object' || Array.isArray(appState.avatarLoadouts)) {
    appState.avatarLoadouts = {};
  }
  return appState.avatarLoadouts;
}

function createCosmeticInventoryItem(cosmeticKey, source, obtainedAt = formatNowTimestamp()) {
  const def = AVATAR_COSMETICS_CATALOG[cosmeticKey];
  if (!def) return null;
  return {
    id: generateInventoryItemId(),
    type: 'COSMETIC',
    slot: def.slot,
    cosmeticKey: def.cosmeticKey,
    name: def.name,
    desc: def.desc,
    color: def.color,
    accentColor: def.accentColor || def.color,
    ...(def.pattern ? { pattern: def.pattern } : {}),
    source: source || 'Drop ze skrzynki',
    obtainedAt,
    equipped: false,
    equippedAt: null,
    used: false
  };
}

function getMemberCosmetics(memberId, slotFilter = null) {
  return getPlayerInventory(memberId).filter(it =>
    it && it.type === 'COSMETIC' && (!slotFilter || it.slot === slotFilter)
  );
}

function getEquippedAvatarLoadout(memberId) {
  const res = { skin: null, shirt: null, pants: null };
  if (!memberId) return res;
  const cosmetics = getMemberCosmetics(memberId);
  if (cosmetics.length === 0) return res;
  const map = ensureAvatarLoadoutsMap();
  const rec = (map[memberId] && typeof map[memberId] === 'object') ? map[memberId] : {};
  ['skin', 'shirt', 'pants'].forEach(slot => {
    const slotItems = cosmetics.filter(c => c.slot === slot);
    const eqId = typeof rec[slot] === 'string' ? rec[slot] : '';
    res[slot] = (eqId ? slotItems.find(c => c.id === eqId) : null)
      || slotItems.find(c => c.equipped === true)
      || null;
  });
  return res;
}

let _wardrobePersistTimer = null;

function flushPendingCosmeticPersist() {
  if (!_wardrobePersistTimer) return;
  clearTimeout(_wardrobePersistTimer);
  _wardrobePersistTimer = null;
  persistState();
}

function scheduleDebouncedCosmeticPersist() {
  if (_wardrobePersistTimer) clearTimeout(_wardrobePersistTimer);
  _wardrobePersistTimer = setTimeout(() => {
    _wardrobePersistTimer = null;
    persistState();
  }, 600);
}

window.addEventListener('pagehide', flushPendingCosmeticPersist);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushPendingCosmeticPersist();
});

// ================= SEKRETNE RAMKI (EASTER EGGI) =================
const _visitedThemesSession = new Set();
let _avatarPokeCount = 0;
let _avatarPokeTimer = null;

async function unlockSecretFrameEasterEgg(frameKey) {
  const def = FRAME_DEFINITIONS[frameKey];
  if (!def) return;
  const myId = String(appConfig.myMemberId || '').trim();
  if (!myId) {
    showToast('Odkryto ukryty sekret! Wybierz najpierw siebie w polu „Ja:”, aby odebrać nagrodę.', 'warn');
    return;
  }
  const member = (appState.members || []).find(m => String(m.id) === myId);
  if (!member) return;

  const grantKey = `easter_egg_${frameKey}`;
  const alreadyLocal = getMemberFrames(myId).some(f => f.frameKey === frameKey || f.grantKey === grantKey);
  if (alreadyLocal) return;

  await ensureFreshStateBeforeWrite();
  const alreadyFresh = getMemberFrames(myId).some(f => f.frameKey === frameKey || f.grantKey === grantKey);
  if (alreadyFresh) return;

  const nowStamp = formatNowTimestamp();
  const item = createFrameInventoryItem(frameKey, 'Sekretny Easter Egg', nowStamp, { grantKey });
  grantInventoryItemToMember(myId, item);
  pushInventoryFeedEntry(myId, member.name, def.name, 'EASTER_EGG_FRAME');
  await persistState();
  renderAll();
  if (currentProfileMemberId === myId && !document.getElementById('playerProfileModal')?.classList.contains('hidden')) {
    renderPlayerProfileModalContent(myId);
  }
  showToast(`Easter Egg! Odblokowano sekretną ramkę „${def.name}” — sprawdź zakładkę Ekwipunek!`, 'success');
}

function trackThemeEasterEgg(themeId) {
  if (!themeId || typeof APP_THEMES === 'undefined') return;
  _visitedThemesSession.add(themeId);
  if (_visitedThemesSession.size >= APP_THEMES.length) {
    unlockSecretFrameEasterEgg('event_month_indigo');
  }
}

function handleAvatarPokeEasterEgg(targetMemberId = null) {
  const pid = targetMemberId || currentProfileMemberId || getAdventActiveMemberId();
  if (!pid || !isMyOwnMemberProfile(pid)) return;
  _avatarPokeCount += 1;
  if (_avatarPokeTimer) clearTimeout(_avatarPokeTimer);
  if (_avatarPokeCount >= 5) {
    _avatarPokeCount = 0;
    unlockSecretFrameEasterEgg('event_month_rose');
  } else {
    _avatarPokeTimer = setTimeout(() => { _avatarPokeCount = 0; }, 2500);
  }
}

function rollWeightedPoolItem(pool) {
  const totalWeight = pool.reduce((sum, item) => sum + (Number(item.weight) || 1), 0);
  let roll = Math.random() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    roll -= (Number(pool[i].weight) || 1);
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

function getCrateEffectiveTier(crate) {
  if (!crate) return 'COMMON';
  if (crate.tier && CRATE_TIERS[crate.tier]) return crate.tier;
  const def = CRATE_DEFINITIONS[crate.crateId];
  return (def && CRATE_TIERS[def.tier]) ? def.tier : 'COMMON';
}

function rollCosmeticCrateReward(memberId) {
  const ownedCosKeys = new Set(getMemberCosmetics(memberId).map(c => c.cosmeticKey));
  const unownedCosmetics = Object.values(AVATAR_COSMETICS_CATALOG).filter(d => !ownedCosKeys.has(d.cosmeticKey));

  if (unownedCosmetics.length > 0) {
    const pickedC = unownedCosmetics[Math.floor(Math.random() * unownedCosmetics.length)];
    return {
      type: 'COSMETIC',
      slot: pickedC.slot,
      cosmeticKey: pickedC.cosmeticKey,
      tag: `COSMETIC • ${AVATAR_SLOT_LABELS[pickedC.slot].toUpperCase()} (0 PC)`,
      name: pickedC.name,
      desc: pickedC.desc
    };
  }
  return {
    type: 'COSMETIC_COMPLETE',
    tag: 'SZAFA 100% (0 PC)',
    name: 'Pełna Szafa Awatara!',
    desc: 'Masz już wszystkie dostępne kolory skóry, koszulki i spodnie ze skrzyń COSMETIC (brak duplikatów, 0 PC).'
  };
}

function rollYearEndChaosReward(memberId) {
  const sim = runChronologicalSimulation();
  const leaderElo = sim.sortedLeaderboard[0]?.elo || START_ELO;
  const myRow = sim.sortedLeaderboard.find(r => r.member.id === memberId);
  const myElo = myRow ? myRow.elo : START_ELO;
  const gap = Math.max(0, leaderElo - myElo);

  const roll = Math.random();
  if (gap >= 25 && roll < 0.5) {
    const catchupPc = Math.min(35, Math.max(10, Math.round(gap * 0.2)));
    return {
      type: 'INSTANT_PC',
      value: catchupPc,
      tag: 'YEAR-END CHAOS • CATCH-UP',
      name: `Zryw Końcoworoczny (+${catchupPc} PC)`,
      desc: 'Kontrolowany bonus catch-up (20% dystansu do lidera, limit +35 PC) — bez zerowania tabeli!'
    };
  }
  if (roll < 0.78) {
    return {
      ...ADVENT_REAL_REWARDS.find(r => r.id === 'double_win_2x'),
      tag: 'YEAR-END CHAOS • MNOŻNIK'
    };
  }
  return {
    ...ADVENT_REAL_REWARDS.find(r => r.id === 'leader_tax'),
    tag: 'YEAR-END CHAOS • PODATEK'
  };
}

function hasUnownedCosmetic(memberId) {
  const ownedCosKeys = new Set(getMemberCosmetics(memberId).map(c => c.cosmeticKey));
  return Object.values(AVATAR_COSMETICS_CATALOG).some(d => !ownedCosKeys.has(d.cosmeticKey));
}

function resolveCrateBuilderRewardItem(entry) {
  if (!entry || typeof entry !== 'object') return null;
  if (entry.kind === 'COSMETIC_KEY' && entry.key && AVATAR_COSMETICS_CATALOG[entry.key]) {
    const def = AVATAR_COSMETICS_CATALOG[entry.key];
    return {
      type: 'COSMETIC',
      slot: def.slot,
      cosmeticKey: def.cosmeticKey,
      tag: `CUSTOM • ${AVATAR_SLOT_LABELS[def.slot].toUpperCase()}`,
      name: def.name,
      desc: def.desc
    };
  }
  if (entry.kind === 'FRAME_KEY' && entry.key && FRAME_DEFINITIONS[entry.key]) {
    const def = FRAME_DEFINITIONS[entry.key];
    return {
      type: 'FRAME',
      frameKey: def.frameKey,
      tag: 'CUSTOM • RAMKA',
      name: def.name,
      desc: def.desc
    };
  }
  if (entry.kind === 'CRATE_ID' && entry.key && CRATE_DEFINITIONS[entry.key]) {
    const def = CRATE_DEFINITIONS[entry.key];
    return {
      type: 'CRATE',
      crateId: def.crateId,
      tag: `CUSTOM • SKRZYNKA ${def.tier}`,
      name: def.name,
      desc: def.desc
    };
  }
  if (entry.kind === 'REWARD_ID' && entry.key) {
    if (entry.key === 'talon_kb') return { ...ADVENT_TALON_KB, tag: 'CUSTOM • FANT' };
    const found = ADVENT_REAL_REWARDS.find(r => r.id === entry.key);
    if (found) return { ...found, tag: `CUSTOM • ${found.tag || found.type}` };
  }
  if (entry.kind === 'INSTANT_PC') {
    const val = Number(entry.value) || 10;
    return {
      type: 'INSTANT_PC',
      value: val,
      tag: 'CUSTOM • BONUS PC',
      name: `Zastrzyk (${val >= 0 ? '+' : ''}${val} PC)`,
      desc: `Bonus ${val >= 0 ? '+' : ''}${val} Punktów Chwały (PC) ze skrzynki custom.`
    };
  }
  return null;
}

function normalizeCrateCustomPool(rawPool) {
  if (Array.isArray(rawPool)) return rawPool.filter(x => x && typeof x === 'object');
  if (rawPool && typeof rawPool === 'object') return Object.values(rawPool).filter(x => x && typeof x === 'object');
  return [];
}

function rollCrateRewardForMember(crateOrId, memberId) {
  const crateObj = (crateOrId && typeof crateOrId === 'object') ? crateOrId : { crateId: crateOrId };
  const customPool = normalizeCrateCustomPool(crateObj.customPool);
  if (crateObj.isCustomCrate || customPool.length > 0) {
    const valid = customPool.filter(x => (Number(x.weight) || 0) > 0);
    if (valid.length === 0) {
      return {
        type: 'CUSTOM_POOL_ERROR',
        tag: 'BŁĄD PULI CUSTOM',
        name: 'Brak zapisanej puli w skrzynce',
        desc: 'Ta skrzynka została utworzona bez poprawnej puli customPool (np. w v59). Usuń ją i rozdaj ponownie w v60.'
      };
    }
    let pool = valid;
    if (pool.some(x => x.kind === 'CRATE_ID' && x.key === 'crate_cosmetic') && !hasUnownedCosmetic(memberId)) {
      const filtered = pool.filter(x => !(x.kind === 'CRATE_ID' && x.key === 'crate_cosmetic'));
      if (filtered.length > 0) pool = filtered;
    }
    const pickedEntry = rollWeightedPoolItem(pool);
    const resolved = resolveCrateBuilderRewardItem(pickedEntry);
    if (resolved) return resolved;
    return {
      type: 'CUSTOM_POOL_ERROR',
      tag: 'BŁĄD POZYCJI',
      name: 'Nieznany przedmiot w puli custom',
      desc: 'Wylosowany wpis z customPool nie istnieje już w katalogu gry.'
    };
  }
  const tier = getCrateEffectiveTier(crateObj);
  if (tier === 'COSMETIC') return rollCosmeticCrateReward(memberId);
  if (tier === 'YEAR_END_CHAOS') return rollYearEndChaosReward(memberId);
  let pool = CRATE_REWARD_POOLS[tier] || CRATE_REWARD_POOLS.COMMON;
  if (pool.some(it => it && it.type === 'CRATE' && it.crateId === 'crate_cosmetic') && !hasUnownedCosmetic(memberId)) {
    const filtered = pool.filter(it => !(it && it.type === 'CRATE' && it.crateId === 'crate_cosmetic'));
    if (filtered.length > 0) pool = filtered;
  }
  return rollWeightedPoolItem(pool);
}

function isMyOwnMemberProfile(memberId) {
  const myId = String(appConfig.myMemberId || '').trim();
  return Boolean(myId && String(memberId || '') === myId);
}

function assertOwnProfileForAvatarEdit(targetMemberId) {
  if (isMyOwnMemberProfile(targetMemberId)) return true;
  if (!String(appConfig.myMemberId || '').trim()) {
    showToast('Wybierz najpierw swoją postać w górnym pasku („Ja:”), aby przebierać swój awatar!', 'warn');
  } else {
    showToast('Możesz przebierać wyłącznie własny profil (wybrany w polu „Ja:”).', 'warn');
  }
  return false;
}

function setMemberAvatarConfigField(memberId, field, value, fromModal = false) {
  const targetMemberId = memberId || getAdventActiveMemberId();
  if (!assertOwnProfileForAvatarEdit(targetMemberId)) return;
  const member = (appState.members || []).find(m => m.id === targetMemberId);
  if (!member) return;

  if (!member.avatarConfig || typeof member.avatarConfig !== 'object') {
    member.avatarConfig = { presetId: 'character', bgStyle: 'solid' };
  }
  if (field === 'presetId' && AVATAR_PRESETS.some(p => p.id === value)) {
    member.avatarConfig.presetId = value;
  } else if (field === 'bgStyle' && AVATAR_BG_STYLES.some(b => b.id === value)) {
    member.avatarConfig.bgStyle = value;
  } else {
    return;
  }

  renderAll();
  if (fromModal || (currentProfileMemberId === targetMemberId && !document.getElementById('playerProfileModal')?.classList.contains('hidden'))) {
    renderPlayerProfileModalContent(targetMemberId);
  }
  scheduleDebouncedCosmeticPersist();
}

function equipCosmeticForMember(memberId, itemId, fromProfile = false) {
  const targetMemberId = memberId || getAdventActiveMemberId();
  if (!assertOwnProfileForAvatarEdit(targetMemberId)) return;
  const member = (appState.members || []).find(m => m.id === targetMemberId);
  if (!member) return;

  const cosmetics = getMemberCosmetics(targetMemberId);
  const target = cosmetics.find(c => c.id === itemId);
  if (!target) {
    showToast('Nie znaleziono tego elementu w szafie gracza.', 'warn');
    return;
  }

  const slot = target.slot;
  const nowStamp = formatNowTimestamp();
  cosmetics.filter(c => c.slot === slot).forEach(c => {
    c.equipped = (c.id === itemId);
    c.equippedAt = (c.id === itemId) ? nowStamp : null;
  });
  const map = ensureAvatarLoadoutsMap();
  if (!map[targetMemberId] || typeof map[targetMemberId] !== 'object') {
    map[targetMemberId] = { skin: '', shirt: '', pants: '' };
  }
  map[targetMemberId][slot] = itemId;
  if (!member.avatarConfig || typeof member.avatarConfig !== 'object') member.avatarConfig = { presetId: 'character', bgStyle: 'solid' };

  renderAll();
  if (fromProfile || (currentProfileMemberId === targetMemberId && !document.getElementById('playerProfileModal')?.classList.contains('hidden'))) {
    renderPlayerProfileModalContent(targetMemberId);
  }
  scheduleDebouncedCosmeticPersist();
}

function unequipCosmeticSlotForMember(memberId, slot, fromProfile = false) {
  const targetMemberId = memberId || getAdventActiveMemberId();
  if (!assertOwnProfileForAvatarEdit(targetMemberId)) return;
  const member = (appState.members || []).find(m => m.id === targetMemberId);
  if (!member || !['skin', 'shirt', 'pants'].includes(slot)) return;

  getMemberCosmetics(targetMemberId, slot).forEach(c => {
    c.equipped = false;
    c.equippedAt = null;
  });
  const map = ensureAvatarLoadoutsMap();
  if (!map[targetMemberId] || typeof map[targetMemberId] !== 'object') {
    map[targetMemberId] = { skin: '', shirt: '', pants: '' };
  }
  map[targetMemberId][slot] = '';

  renderAll();
  if (fromProfile || (currentProfileMemberId === targetMemberId && !document.getElementById('playerProfileModal')?.classList.contains('hidden'))) {
    renderPlayerProfileModalContent(targetMemberId);
  }
  scheduleDebouncedCosmeticPersist();
}

function resetAvatarLoadoutForProfile(explicitMemberId = null) {
  const targetMemberId = explicitMemberId || currentProfileMemberId || getAdventActiveMemberId();
  if (!targetMemberId) return;
  if (!assertOwnProfileForAvatarEdit(targetMemberId)) return;
  getMemberCosmetics(targetMemberId).forEach(c => {
    c.equipped = false;
    c.equippedAt = null;
  });
  ensureAvatarLoadoutsMap()[targetMemberId] = { skin: '', shirt: '', pants: '' };
  const member = (appState.members || []).find(m => m.id === targetMemberId);
  if (member) member.avatarConfig = { presetId: 'character', bgStyle: 'solid' };

  renderAll();
  if (currentProfileMemberId === targetMemberId && !document.getElementById('playerProfileModal')?.classList.contains('hidden')) {
    renderPlayerProfileModalContent(targetMemberId);
  }
  scheduleDebouncedCosmeticPersist();
  showToast('Przywrócono domyślnego białego ludzika!', 'info');
}

function buildAvatarCustomizerHtml(member, fromModal = false) {
  if (!member) return '';
  const canEdit = isMyOwnMemberProfile(member.id);
  const cfg = getMemberAvatarConfig(member);

  const presetsHtml = AVATAR_PRESETS.map(p => {
    const active = cfg.presetId === p.id;
    if (!canEdit) {
      return active ? `<span class="px-2 py-1 rounded-lg border border-indigo-400 bg-indigo-500/20 text-indigo-200 text-[11px] font-bold">${escapeHtml(p.label)}</span>` : '';
    }
    return `<button type="button" onclick="setMemberAvatarConfigField('${member.id}', 'presetId', '${p.id}', ${fromModal})" class="px-2 py-1 rounded-lg border text-[11px] font-semibold transition ${active ? 'bg-zinc-100 text-zinc-950 border-white font-bold' : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-indigo-400'}">${escapeHtml(p.label)}</button>`;
  }).join('');

  const bgsHtml = AVATAR_BG_STYLES.map(b => {
    const active = cfg.bgStyle === b.id;
    const swatch = b.css || member.color || '#6366f1';
    if (!canEdit) {
      return active ? `<span class="px-2 py-1 rounded-lg border border-indigo-400 bg-indigo-500/20 text-indigo-200 text-[11px] font-bold inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full border border-white/40" style="background:${swatch}"></span>${escapeHtml(b.label)}</span>` : '';
    }
    return `<button type="button" onclick="setMemberAvatarConfigField('${member.id}', 'bgStyle', '${b.id}', ${fromModal})" class="px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition ${active ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400 font-bold' : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-indigo-400'}"><span class="w-2.5 h-2.5 rounded-full border border-white/40 inline-block" style="background:${swatch}"></span><span>${escapeHtml(b.label)}</span></button>`;
  }).join('');

  return `
    <div class="space-y-2 pb-2.5 border-b border-zinc-800/80">
      <div class="space-y-1">
        <div class="text-[11px] font-bold text-zinc-300">Styl postaci / Głowa (ubrania z Szafy działają na każdym):</div>
        <div class="flex flex-wrap gap-1.5">${presetsHtml}</div>
      </div>
      <div class="space-y-1">
        <div class="text-[11px] font-bold text-zinc-300">Tło / Gradient Awatara:</div>
        <div class="flex flex-wrap gap-1.5">${bgsHtml}</div>
      </div>
    </div>
  `;
}

function buildWardrobeSlotsHtml(member, fromModal = false) {
  if (!member) return '';
  const canEdit = isMyOwnMemberProfile(member.id);
  const ownedCosmetics = getMemberCosmetics(member.id);
  const loadout = getEquippedAvatarLoadout(member.id);

  return ['skin', 'shirt', 'pants'].map(slot => {
    const slotItems = ownedCosmetics.filter(c => c.slot === slot);
    const slotTotal = Object.values(AVATAR_COSMETICS_CATALOG).filter(d => d.slot === slot).length;
    const activeItem = loadout[slot];
    const isDefault = !activeItem;

    const defaultChip = canEdit
      ? `<button type="button" onclick="unequipCosmeticSlotForMember('${member.id}', '${slot}', ${fromModal})" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition ${isDefault ? 'bg-zinc-100 text-zinc-950 border-white font-bold' : 'bg-zinc-950 text-zinc-300 border-zinc-700 hover:border-zinc-500'}">
          <span class="w-3 h-3 rounded-full border border-zinc-400 bg-white inline-block"></span>
          <span>Biały (domyślny)</span>
        </button>`
      : `<span class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 ${isDefault ? 'bg-zinc-100 text-zinc-950 border-white font-bold' : 'bg-zinc-950/60 text-zinc-500 border-zinc-800'}">
          <span class="w-3 h-3 rounded-full border border-zinc-400 bg-white inline-block"></span>
          <span>Biały (domyślny)</span>
        </span>`;

    const ownedChips = slotItems.map(item => {
      const isEq = Boolean(activeItem && activeItem.id === item.id);
      const def = AVATAR_COSMETICS_CATALOG[item.cosmeticKey] || item;
      const shortName = String(item.name || '').replace(/^(Skóra|Koszulka|Spodnie):\s*/i, '');
      const swatchBg = def.pattern === 'stripes'
        ? 'repeating-linear-gradient(0deg,#ef4444 0 3px,#ffffff 3px 6px)'
        : (def.color || '#ffffff');
      if (canEdit) {
        return `
          <button type="button" onclick="${isEq ? `unequipCosmeticSlotForMember('${member.id}', '${slot}', ${fromModal})` : `equipCosmeticForMember('${member.id}', '${item.id}', ${fromModal})`}" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition ${isEq ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400 ring-1 ring-emerald-400/50 font-bold' : 'bg-zinc-950 text-zinc-200 border-zinc-700 hover:border-indigo-400'}">
            <span class="w-3 h-3 rounded-full border border-white/40 inline-block shrink-0" style="background:${swatchBg}"></span>
            <span>${escapeHtml(shortName)}</span>
          </button>
        `;
      }
      return `
        <span class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 ${isEq ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400 font-bold' : 'bg-zinc-950/60 text-zinc-400 border-zinc-800'}">
          <span class="w-3 h-3 rounded-full border border-white/40 inline-block shrink-0" style="background:${swatchBg}"></span>
          <span>${escapeHtml(shortName)}</span>
        </span>
      `;
    }).join('');

    return `
      <div class="space-y-1">
        <div class="flex items-center justify-between text-[11px]">
          <span class="font-bold text-zinc-300">${AVATAR_SLOT_LABELS[slot]}</span>
          <span class="font-mono text-[10px] text-zinc-500">${slotItems.length}/${slotTotal} ze skrzyń COSMETIC</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${defaultChip}
          ${ownedChips || '<span class="text-[11px] text-zinc-500 italic self-center ml-1">Brak dropów w tym slocie</span>'}
        </div>
      </div>
    `;
  }).join('');
}

function renderProfileWardrobeSection(member, prefix = 'prof') {
  if (!member) return;
  const previewWrap = document.getElementById(`${prefix}WardrobePreviewAvatar`);
  const summaryEl = document.getElementById(`${prefix}WardrobeUnlockedSummary`);
  const slotsEl = document.getElementById(`${prefix}WardrobeSlotsContainer`);
  const resetBtn = document.getElementById(`${prefix}WardrobeResetBtn`);
  const readonlyBadge = document.getElementById(`${prefix}WardrobeReadonlyBadge`);
  if (!previewWrap || !slotsEl) return;

  const canEdit = isMyOwnMemberProfile(member.id);
  if (resetBtn) resetBtn.classList.toggle('hidden', !canEdit);
  if (readonlyBadge) {
    readonlyBadge.classList.toggle('hidden', canEdit);
    if (!canEdit) {
      readonlyBadge.textContent = String(appConfig.myMemberId || '').trim()
        ? 'Podgląd (przebierać może tylko właściciel)'
        : 'Wybierz siebie w „Ja:”, aby przebierać';
    }
  }

  previewWrap.innerHTML = renderAvatarHtml(member, {
    size: 'xl',
    shape: 'square',
    showFrame: true,
    onClick: `handleAvatarPokeEasterEgg('${member.id}')`,
    extraClass: 'cursor-pointer shadow-xl'
  });

  const ownedCosmetics = getMemberCosmetics(member.id);
  const totalCatalogCount = Object.keys(AVATAR_COSMETICS_CATALOG).length;
  if (summaryEl) summaryEl.textContent = `Szafa: ${ownedCosmetics.length}/${totalCatalogCount}`;

  const isModal = prefix === 'prof';
  slotsEl.innerHTML = buildAvatarCustomizerHtml(member, isModal) + buildWardrobeSlotsHtml(member, isModal);
}

let _invIdSeq = 0;
let adventRevealTimer = null;
let currentInventoryFilter = 'ALL';

function generateInventoryItemId() {
  _invIdSeq += 1;
  return 'inv_' + Date.now() + '_' + _invIdSeq + '_' + Math.random().toString(36).slice(2, 6);
}

function ensureEquippedFramesMap() {
  if (!appState.equippedFrames || typeof appState.equippedFrames !== 'object' || Array.isArray(appState.equippedFrames)) {
    appState.equippedFrames = {};
  }
  return appState.equippedFrames;
}

function createCrateInventoryItem(crateId, source, obtainedAt = formatNowTimestamp(), extra = {}) {
  const def = CRATE_DEFINITIONS[crateId] || CRATE_DEFINITIONS.crate_common;
  const tier = extra.tier || def.tier || 'COMMON';
  return {
    id: generateInventoryItemId(),
    type: 'CRATE',
    crateId: def.crateId,
    tier,
    name: extra.name || def.name,
    desc: extra.desc || def.desc,
    source: source || 'Event',
    obtainedAt,
    used: false,
    usedAt: null,
    usedNote: '',
    ...(Array.isArray(extra.customPool) && extra.customPool.length > 0 ? { customPool: extra.customPool.map(p => ({ ...p })) } : {}),
    ...(extra.isCustomCrate || (Array.isArray(extra.customPool) && extra.customPool.length > 0) ? { isCustomCrate: true } : {}),
    ...(extra.grantKey ? { grantKey: extra.grantKey } : {})
  };
}

function createFrameInventoryItem(frameKey, source, obtainedAt = formatNowTimestamp(), extra = {}) {
  const def = FRAME_DEFINITIONS[frameKey] || FRAME_DEFINITIONS.season_podium_2027;
  return {
    id: generateInventoryItemId(),
    type: 'FRAME',
    frameKey: def.frameKey,
    name: extra.name || def.name,
    desc: extra.desc || def.desc,
    styleClass: def.styleClass,
    accent: def.accent,
    ...(def.year ? { year: def.year } : {}),
    source: source || 'Event',
    obtainedAt,
    equipped: false,
    equippedAt: null,
    used: false,
    ...(extra.grantKey ? { grantKey: extra.grantKey } : {})
  };
}

function grantInventoryItemToMember(memberId, itemObj) {
  const inv = getPlayerInventory(memberId);
  inv.unshift(itemObj);
  return itemObj;
}

function getMemberFrames(memberId) {
  return getPlayerInventory(memberId).filter(it => it && it.type === 'FRAME');
}

function getMemberCrates(memberId) {
  return getPlayerInventory(memberId).filter(it => it && it.type === 'CRATE');
}

function getEquippedFrameForMember(memberId) {
  if (!memberId) return null;
  const frames = getMemberFrames(memberId);
  if (frames.length === 0) return null;
  const eqMap = ensureEquippedFramesMap();
  const activeId = typeof eqMap[memberId] === 'string' ? eqMap[memberId] : '';
  if (activeId) {
    const found = frames.find(f => f.id === activeId);
    if (found) return found;
  }
  return frames.find(f => f.equipped === true) || null;
}

function getAvatarFrameRenderMeta(memberId) {
  const equipped = getEquippedFrameForMember(memberId);
  if (equipped) {
    const def = FRAME_DEFINITIONS[equipped.frameKey] || {};
    return {
      source: 'EQUIPPED',
      itemId: equipped.id,
      frameKey: equipped.frameKey,
      year: equipped.year || def.year || '',
      name: def.name || equipped.name || 'Ramka',
      accent: def.accent || equipped.accent || 'amber',
      cssClasses: def.styleClass || equipped.styleClass || 'frame-amber',
      badgeLabel: def.badgeLabel || 'RAMKA',
      badgeTitle: `Aktywna ramka: ${def.name || equipped.name || 'Ramka'}`
    };
  }

  const ownedKeys = new Set(getMemberFrames(memberId).map(f => f.frameKey));
  // Fallback tylko gdy gracz nie ma jeszcze obiektu FRAME w ekwipunku (aby Zdejmij realnie zdejmowało posiadaną ramkę)
  if (isSpotifyWrappedWinner2026(memberId) && !ownedKeys.has('headphones_wrapped_2026')) {
    const def = FRAME_DEFINITIONS.headphones_wrapped_2026;
    return {
      source: 'LEGACY_SPOTIFY',
      itemId: null,
      frameKey: def.frameKey,
      name: def.name,
      accent: def.accent,
      cssClasses: def.styleClass,
      badgeLabel: def.badgeLabel,
      badgeTitle: def.desc
    };
  }
  if (hasCompletedAdvent2026(memberId) && !ownedKeys.has('advent_gold_2026')) {
    const def = FRAME_DEFINITIONS.advent_gold_2026;
    return {
      source: 'LEGACY_ADVENT',
      itemId: null,
      frameKey: def.frameKey,
      name: def.name,
      accent: def.accent,
      cssClasses: def.styleClass,
      badgeLabel: def.badgeLabel,
      badgeTitle: def.desc
    };
  }
  return null;
}

function pushInventoryFeedEntry(memberId, memberName, rewardName, action) {
  if (['COSMETIC_EQUIPPED', 'FRAME_EQUIPPED', 'FRAME_UNEQUIPPED'].includes(action)) return;
  if (!appState.advent2026 || typeof appState.advent2026 !== 'object') {
    appState.advent2026 = { year: 2026, players: {}, feed: [] };
  }
  if (!Array.isArray(appState.advent2026.feed)) appState.advent2026.feed = [];
  appState.advent2026.feed.unshift({
    id: 'af_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
    memberId,
    memberName,
    day: new Date().getDate(),
    rewardName,
    action,
    timestamp: formatNowTimestamp()
  });
  appState.advent2026.feed = appState.advent2026.feed.slice(0, 60);
}

function equipFrameForMember(itemId, explicitMemberId = null) {
  const memberId = explicitMemberId || getAdventActiveMemberId();
  if (!assertOwnProfileForAvatarEdit(memberId)) return;
  const member = (appState.members || []).find(m => m.id === memberId);
  if (!member) return;

  const frames = getMemberFrames(memberId);
  const target = frames.find(f => f.id === itemId);
  if (!target) {
    showToast('Nie znaleziono tej ramki w Twoim Ekwipunku.', 'warn');
    return;
  }

  const nowStamp = formatNowTimestamp();
  frames.forEach(f => {
    f.equipped = (f.id === itemId);
    f.equippedAt = (f.id === itemId) ? nowStamp : null;
  });
  ensureEquippedFramesMap()[memberId] = itemId;

  renderAll();
  if (currentProfileMemberId === memberId && !document.getElementById('playerProfileModal')?.classList.contains('hidden')) {
    renderPlayerProfileModalContent(memberId);
  }
  scheduleDebouncedCosmeticPersist();
}

function unequipFrameForMember(itemId, explicitMemberId = null) {
  const memberId = explicitMemberId || getAdventActiveMemberId();
  if (!assertOwnProfileForAvatarEdit(memberId)) return;
  const member = (appState.members || []).find(m => m.id === memberId);
  if (!member) return;

  const frames = getMemberFrames(memberId);
  const target = frames.find(f => f.id === itemId);
  if (!target) return;

  target.equipped = false;
  target.equippedAt = null;
  const eqMap = ensureEquippedFramesMap();
  if (eqMap[memberId] === itemId) eqMap[memberId] = '';

  renderAll();
  if (currentProfileMemberId === memberId && !document.getElementById('playerProfileModal')?.classList.contains('hidden')) {
    renderPlayerProfileModalContent(memberId);
  }
  scheduleDebouncedCosmeticPersist();
}

function showCrateRevealAnimation(crateName, droppedReward, customPreviewItems = null) {
  const modal = document.getElementById('adventRevealModal');
  const dayBadge = document.getElementById('adventModalDayBadge');
  const headline = document.getElementById('adventModalHeadline');
  const tagEl = document.getElementById('adventModalRewardTag');
  const nameEl = document.getElementById('adventModalRewardName');
  const descEl = document.getElementById('adventModalRewardDesc');
  const closeBtn = document.getElementById('adventModalCloseBtn');
  const fillEl = document.getElementById('adventModalProgressFill');
  if (!modal) return;

  if (adventRevealTimer) {
    clearInterval(adventRevealTimer);
    adventRevealTimer = null;
  }

  const totalTicks = 16;
  if (dayBadge) dayBadge.textContent = String(crateName || 'SKRZYNKA').toUpperCase();
  if (headline) headline.textContent = 'Otwieranie skrzynki z Ekwipunku...';
  if (closeBtn) {
    closeBtn.disabled = true;
    closeBtn.classList.add('opacity-50');
  }
  if (fillEl) fillEl.style.width = '6%';

  modal.classList.remove('hidden');
  modal.style.display = 'flex';

  let previewPool = [];
  if (Array.isArray(customPreviewItems) && customPreviewItems.length > 0) {
    previewPool = customPreviewItems.map(n => ({ name: String(n) }));
  } else if (droppedReward && droppedReward.type === 'CRATE') {
    previewPool = Object.values(CRATE_DEFINITIONS).map(c => ({ name: c.name }));
  } else if (droppedReward && droppedReward.type === 'COSMETIC') {
    previewPool = Object.values(AVATAR_COSMETICS_CATALOG).slice(0, 12).map(c => ({ name: c.name }));
  } else {
    previewPool = ADVENT_REAL_REWARDS;
  }
  if (previewPool.length === 0) previewPool = [{ name: droppedReward?.name || 'Nagroda' }];

  const finishReveal = () => {
    if (headline) {
      headline.textContent = droppedReward?.type === 'INSTANT_PC'
        ? 'Wylosowano bonus PC (dopisano do Rankingu):'
        : (droppedReward?.type === 'CUSTOM_POOL_ERROR'
          ? 'Nie udało się wylosować z customPool:'
          : 'Wylosowana nagroda trafiła do Twojego Ekwipunku:');
    }
    if (tagEl) tagEl.textContent = droppedReward?.tag || droppedReward?.type || 'DROP';
    if (nameEl) {
      nameEl.className = 'text-xl font-extrabold text-white';
      nameEl.textContent = droppedReward?.name || 'Nagroda';
    }
    if (descEl) descEl.textContent = droppedReward?.desc || '';
    if (fillEl) fillEl.style.width = '100%';
    if (closeBtn) {
      closeBtn.disabled = false;
      closeBtn.classList.remove('opacity-50');
    }
  };

  let ticks = 0;
  if (tagEl) tagEl.textContent = 'LOSOWANIE...';
  if (nameEl) {
    nameEl.className = 'text-xl font-extrabold text-amber-200 animate-pulse';
    nameEl.textContent = previewPool[0]?.name || 'Losowanie...';
  }
  if (descEl) descEl.textContent = 'Trwa otwieranie skrzynki... (0%)';

  adventRevealTimer = setInterval(() => {
    const sample = previewPool[ticks % previewPool.length];
    const pct = Math.min(96, Math.round(((ticks + 1) / totalTicks) * 100));
    if (tagEl) tagEl.textContent = 'LOSOWANIE...';
    if (nameEl) nameEl.textContent = sample.name;
    if (descEl) descEl.textContent = `Trwa otwieranie skrzynki... (${pct}%)`;
    if (fillEl) fillEl.style.width = `${pct}%`;
    ticks++;
    if (ticks >= totalTicks) {
      clearInterval(adventRevealTimer);
      adventRevealTimer = null;
      finishReveal();
    }
  }, 105);
}

async function openCrateFromInventory(itemId) {
  const memberId = getAdventActiveMemberId();
  if (!assertOwnProfileForAvatarEdit(memberId)) return;
  const member = (appState.members || []).find(m => m.id === memberId);
  if (!member) return;

  await ensureFreshStateBeforeWrite();
  const inv = getPlayerInventory(memberId);
  const crate = inv.find(it => it && it.id === itemId && !it.used && it.type === 'CRATE');
  if (!crate) {
    showToast('Ta skrzynka została już otwarta lub nie istnieje.', 'warn');
    renderAll();
    return;
  }

  const tier = getCrateEffectiveTier(crate);
  if (tier === 'YEAR_END_CHAOS') {
    const s27 = ensureSeason2027State();
    if (!s27.chaosWindowEnabled) {
      showToast('Skrzynka YEAR-END CHAOS jest zablokowana — Admin musi najpierw otworzyć okno końcoworoczne!', 'warn');
      return;
    }
    const minEv = Math.max(0, Number(s27.chaosMinEvents) || 3);
    const sim = runChronologicalSimulation();
    const myRow = sim.sortedLeaderboard.find(r => r.member.id === memberId);
    const myEventsCount = myRow ? (myRow.totalEventsCount || 0) : 0;
    if (myEventsCount < minEv) {
      showToast(`Aby otworzyć skrzynkę CHAOS, wymagany jest próg aktywności: min. ${minEv} wydarzeń/zakładów w sezonie (masz: ${myEventsCount}).`, 'warn');
      return;
    }
  }

  const picked = rollCrateRewardForMember(crate, memberId);
  if (picked && picked.type === 'CUSTOM_POOL_ERROR') {
    showCrateRevealAnimation(`${crate.name} [CUSTOM]`, picked);
    showToast(picked.desc, 'error');
    return;
  }
  const nowStamp = formatNowTimestamp();
  const stateSnapshot = JSON.parse(JSON.stringify(appState));

  const invSnap = getPlayerInventory(memberId);
  const crateSnap = invSnap.find(it => it && it.id === itemId && !it.used && it.type === 'CRATE');
  if (!crateSnap) {
    showToast('Ta skrzynka została już otwarta lub nie istnieje.', 'warn');
    renderAll();
    return;
  }

  crateSnap.used = true;
  crateSnap.usedAt = nowStamp;
  crateSnap.usedNote = `Wylosowano: ${picked.name}`;

  if (picked.type === 'INSTANT_PC') {
    const pts = Number(picked.value) || 5;
    appState.events.unshift({
      id: 'ev_crate_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      title: `${crateSnap.name}: ${picked.name}`,
      category: 'ADVENT_2026',
      mode: 'ADVENT_TRANSFER',
      date: new Date().toISOString().split('T')[0],
      duration: 5,
      aiBonus: 0,
      winners: [memberId],
      losers: [],
      customDeltas: { [memberId]: pts },
      comment: `${member.name} otworzył skrzynkę [${tier}] „${crateSnap.name}” i wylosował +${pts} PC!`
    });
  } else if (picked.type === 'COSMETIC') {
    const cosItem = createCosmeticInventoryItem(picked.cosmeticKey, crateSnap.name || 'Skrzynka COSMETIC', nowStamp);
    if (cosItem) grantInventoryItemToMember(memberId, cosItem);
  } else if (picked.type === 'FRAME') {
    const frameItem = createFrameInventoryItem(picked.frameKey, crateSnap.name || 'Skrzynka CUSTOM', nowStamp);
    if (frameItem) grantInventoryItemToMember(memberId, frameItem);
  } else if (picked.type === 'CRATE') {
    const srcLabel = crateSnap.isCustomCrate ? `Drop: ${crateSnap.name}` : `Drop ze skrzynki [${tier}]`;
    const bonusCrate = createCrateInventoryItem(picked.crateId || 'crate_cosmetic', srcLabel, nowStamp);
    grantInventoryItemToMember(memberId, bonusCrate);
  } else if (picked.type !== 'COSMETIC_COMPLETE') {
    const initCharges = Number(picked.charges) || 0;
    grantInventoryItemToMember(memberId, {
      id: generateInventoryItemId(),
      type: picked.type,
      name: picked.name,
      desc: picked.desc,
      ...(initCharges > 0 ? { maxCharges: initCharges, chargesLeft: initCharges, chargeLogs: [] } : {}),
      source: `Skrzynka [${tier}]`,
      obtainedAt: nowStamp,
      used: false,
      usedAt: null,
      usedNote: ''
    });
  }

  pushInventoryFeedEntry(memberId, member.name, `${crateSnap.name} → ${picked.name}`, 'CRATE_OPENED');

  const prevErrCount = syncConsecutiveErrors;
  await persistState();
  if (getCleanFirebaseUrl() && syncConsecutiveErrors > prevErrCount) {
    appState = stateSnapshot;
    invalidateSimulationCache();
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(appState));
    renderAll();
    showToast('Nie udało się zapisać otwarcia skrzynki w bazie — cofnięto zmianę.', 'error');
    return;
  }

  const displayTag = crateSnap.isCustomCrate ? `${crateSnap.name} [CUSTOM]` : `${crateSnap.name} [${tier}]`;
  const customPreviewNames = normalizeCrateCustomPool(crateSnap.customPool)
    .map(entry => resolveCrateBuilderRewardItem(entry)?.name)
    .filter(Boolean);
  renderAll();
  showCrateRevealAnimation(displayTag, picked, customPreviewNames.length > 0 ? customPreviewNames : null);
  sendDiscordWebhookNotification(
    `Otwarta skrzynka [${tier}]`,
    `**${member.name}** otworzył **${crateSnap.name}** i trafił: **${picked.name}**!`,
    0x6366f1
  );
}

function setInventoryFilter(filterKey) {
  currentInventoryFilter = ['ALL', 'CRATE', 'FRAME', 'COSMETIC', 'ITEMS'].includes(filterKey) ? filterKey : 'ALL';
  renderInventoryTab();
}

function getAdventActiveMemberId() {
  const targetId = String(appConfig.myMemberId || '');
  if (targetId && (appState.members || []).some(m => String(m.id) === targetId)) {
    return targetId;
  }
  return String(appState.members?.[0]?.id || '');
}

function getPlayerInventory(memberId) {
  if (!appState.inventories || typeof appState.inventories !== 'object' || Array.isArray(appState.inventories)) {
    appState.inventories = {};
  }
  const raw = appState.inventories[memberId];
  if (raw && !Array.isArray(raw) && typeof raw === 'object') {
    appState.inventories[memberId] = Object.values(raw).filter(it => it && typeof it === 'object');
  } else if (!Array.isArray(raw)) {
    appState.inventories[memberId] = [];
  } else {
    appState.inventories[memberId] = raw.filter(it => it && typeof it === 'object');
  }
  return appState.inventories[memberId];
}

function countUnusedAdventItems(memberId, itemType) {
  const inv = getPlayerInventory(memberId);
  return inv.filter(it => it && !it.used && it.type === itemType).length;
}

function consumeAdventItem(memberId, itemType, marketId, marketTitle = '') {
  const inv = getPlayerInventory(memberId);
  const item = inv.find(it => it && !it.used && it.type === itemType);
  if (!item) return false;
  item.used = true;
  item.usedAt = formatNowTimestamp();
  item.usedOnMarketId = marketId;
  item.usedNote = marketTitle ? `Użyto w zakładzie: ${marketTitle}` : 'Użyto w zakładzie';
  return true;
}

function refundAdventItem(memberId, itemType, marketId) {
  const inv = getPlayerInventory(memberId);
  const item = [...inv].reverse().find(it => it && it.used && it.type === itemType && it.usedOnMarketId === marketId);
  if (item) {
    item.used = false;
    item.usedAt = null;
    item.usedOnMarketId = null;
    item.usedNote = '';
  }
}

function getArmedDoubleWinItem(memberId) {
  const inv = getPlayerInventory(memberId);
  return inv.find(it => it && !it.used && it.armed && it.type === 'DOUBLE_WIN') || null;
}

function getArmedDoubleWinChargesText(memberId) {
  const item = getArmedDoubleWinItem(memberId);
  if (!item) return '';
  const maxC = Number(item.maxCharges) || 2;
  const curC = typeof item.chargesLeft === 'number' ? item.chargesLeft : maxC;
  return `${curC}/${maxC}`;
}

function hasArmedAdventItem(memberId, itemType = 'DOUBLE_WIN') {
  if (itemType === 'DOUBLE_WIN') return Boolean(getArmedDoubleWinItem(memberId));
  const inv = getPlayerInventory(memberId);
  return inv.some(it => it && !it.used && it.armed && it.type === itemType);
}

function consumeArmedDoubleWin(memberId, noteText = '') {
  const item = getArmedDoubleWinItem(memberId);
  if (!item) return false;
  const maxC = Number(item.maxCharges) || 2;
  const curC = typeof item.chargesLeft === 'number' ? item.chargesLeft : maxC;
  const nextC = Math.max(0, curC - 1);
  item.maxCharges = maxC;
  item.chargesLeft = nextC;
  if (!Array.isArray(item.chargeLogs)) item.chargeLogs = [];
  item.chargeLogs.push(noteText || `Zużyto ładunek (${maxC - nextC}/${maxC})`);
  item.usedNote = item.chargeLogs.join(' | ');
  if (nextC <= 0) {
    item.armed = false;
    item.used = true;
    item.usedAt = formatNowTimestamp();
  }
  return true;
}

function applyDoubleWinBonusToDeltas(customDeltas, contextLabel) {
  const notes = [];
  Object.keys(customDeltas || {}).forEach(pid => {
    if (!hasArmedAdventItem(pid, 'DOUBLE_WIN')) return;
    const cur = Number(customDeltas[pid]) || 0;
    const mObj = appState.members.find(x => x.id === pid);
    const pName = mObj ? mObj.name : 'Gracz';

    if (cur > 0) {
      const doubled = Math.round(cur * 2 * 10) / 10;
      const consumed = consumeArmedDoubleWin(pid, `Wygrana +${doubled} PC (2x) w "${contextLabel}"`);
      if (consumed) {
        customDeltas[pid] = doubled;
        const remTxt = getArmedDoubleWinChargesText(pid);
        notes.push(`${pName}: +${doubled} PC${remTxt ? ` (pozostało ${remTxt})` : ' (zużyto 2/2)'}`);
        if (appState.advent2026 && Array.isArray(appState.advent2026.feed)) {
          appState.advent2026.feed.unshift({
            id: 'af_' + Date.now() + '_' + pid,
            memberId: pid,
            memberName: pName,
            day: new Date().getDate(),
            rewardName: `2x PC (+${doubled} PC) w "${contextLabel}"`,
            action: 'USED',
            timestamp: formatNowTimestamp()
          });
          appState.advent2026.feed = appState.advent2026.feed.slice(0, 60);
        }
      }
    } else {
      // Przegrana lub 0 PC: brak podwójnej kary, ale zużywa 1 ładunek!
      const consumed = consumeArmedDoubleWin(pid, `Spalono ładunek przy porażce (${cur} PC) w "${contextLabel}"`);
      if (consumed) {
        const remTxt = getArmedDoubleWinChargesText(pid);
        notes.push(`${pName}: spalono ładunek przy porażce${remTxt ? ` (pozostało ${remTxt})` : ' (zużyto 2/2)'}`);
        if (appState.advent2026 && Array.isArray(appState.advent2026.feed)) {
          appState.advent2026.feed.unshift({
            id: 'af_' + Date.now() + '_' + pid,
            memberId: pid,
            memberName: pName,
            day: new Date().getDate(),
            rewardName: `Spalono ładunek 2x przy porażce w "${contextLabel}"`,
            action: 'USED',
            timestamp: formatNowTimestamp()
          });
          appState.advent2026.feed = appState.advent2026.feed.slice(0, 60);
        }
      }
    }
  });
  return notes;
}

async function toggleArmDoubleWinItem(itemId) {
  const memberId = getAdventActiveMemberId();
  const member = (appState.members || []).find(m => m.id === memberId);
  if (!member) return;

  await ensureFreshStateBeforeWrite();
  const inv = getPlayerInventory(memberId);
  const item = inv.find(it => it && it.id === itemId && !it.used && it.type === 'DOUBLE_WIN');
  if (!item) return;

  const maxC = Number(item.maxCharges) || 2;
  const curC = typeof item.chargesLeft === 'number' ? item.chargesLeft : maxC;

  if (item.armed && curC < maxC) {
    showToast(`Nie możesz dezaktywować karty w trakcie trwania (zużyto już ${maxC - curC}/${maxC} ładunków).`, 'warn');
    return;
  }

  const willArm = !item.armed;
  inv.forEach(it => {
    if (it && !it.used && it.type === 'DOUBLE_WIN') {
      it.armed = false;
    }
  });
  item.maxCharges = maxC;
  item.chargesLeft = curC;
  item.armed = willArm;
  if (willArm) {
    item.armedAt = formatNowTimestamp();
    if (appState.advent2026 && Array.isArray(appState.advent2026.feed)) {
      appState.advent2026.feed.unshift({
        id: 'af_' + Date.now(),
        memberId,
        memberName: member.name,
        day: item.day || new Date().getDate(),
        rewardName: `Aktywował Mnożnik 2x (${curC}/${maxC} ładunki na 2 kolejne gry/zakłady)`,
        action: 'USED',
        timestamp: item.armedAt
      });
      appState.advent2026.feed = appState.advent2026.feed.slice(0, 60);
    }
  }

  await persistState();
  renderAll();
  if (willArm) {
    showToast(`Aktywowano Mnożnik 2x (${curC}/${maxC}) dla ${member.name}! Działa na 2 najbliższe gry lub zakłady.`, 'success');
  } else {
    showToast('Dezaktywowano mnożnik 2x (wrócił do plecaka).', 'info');
  }
}

function closeAdventRevealModal() {
  if (adventRevealTimer) {
    clearInterval(adventRevealTimer);
    adventRevealTimer = null;
  }
  const modal = document.getElementById('adventRevealModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = '';
  }
}

function useAdventInventoryItem(itemId) {
  const memberId = getAdventActiveMemberId();
  if (!assertOwnProfileForAvatarEdit(memberId)) return;
  const member = (appState.members || []).find(m => m.id === memberId);
  const inv = getPlayerInventory(memberId);
  const item = inv.find(it => it && it.id === itemId && !it.used);
  if (!member || !item) return;

  if (item.type === 'FREEBET' || item.type === 'ODDS_BOOST') {
    switchTab('bets');
    showToast(`Zaznacz pole "${item.name}" przy wybranym zakładzie vs Krupier AI!`, 'info');
    return;
  }

  if (item.type === 'DOUBLE_WIN') {
    toggleArmDoubleWinItem(item.id);
    return;
  }

  if (item.type === 'LEADER_TAX') {
    const sim = runChronologicalSimulation();
    const leaderRow = sim.sortedLeaderboard[0];
    const isUserLeader = Boolean(leaderRow && leaderRow.member.id === memberId);
    const targetRow = isUserLeader ? sim.sortedLeaderboard[1] : leaderRow;
    if (!targetRow) {
      showToast('Brak innego gracza w rankingu do opodatkowania!', 'warn');
      return;
    }
    const confirmPrompt = isUserLeader
      ? `Jesteś aktualnym Liderem (#1)! Użycie karty "Podatek od Lidera" zabierze od 5 do 10 PC Wiceliderowi (${targetRow.member.name}, #2) i przeleje je na Twoje konto. Potwierdzasz?`
      : `Czy na pewno chcesz użyć karty "Podatek od Lidera"? Zabierze ona od 5 do 10 PC aktualnemu Liderowi rankingu (${targetRow.member.name}, #1) i przeleje je na Twoje konto!`;

    askConfirmation(
      'Aktywacja: Podatek od Lidera',
      confirmPrompt,
      async () => {
        await ensureFreshStateBeforeWrite();
        const freshInv = getPlayerInventory(memberId);
        const freshItem = freshInv.find(it => it && it.id === itemId && !it.used);
        if (!freshItem) return;

        const freshSim = runChronologicalSimulation();
        const freshLeader = freshSim.sortedLeaderboard[0];
        const freshIsUserLeader = Boolean(freshLeader && freshLeader.member.id === memberId);
        const freshTargetRow = freshIsUserLeader ? freshSim.sortedLeaderboard[1] : freshLeader;
        if (!freshTargetRow) return;

        const victim = freshTargetRow.member;
        const roleLabel = freshIsUserLeader ? 'wiceliderowi #2' : 'liderowi #1';
        const taxAmount = Math.floor(Math.random() * 6) + 5; // 5..10 PC
        const nowStamp = formatNowTimestamp();

        freshItem.used = true;
        freshItem.usedAt = nowStamp;
        freshItem.usedNote = `Opodatkowano (${roleLabel}): ${victim.name} (-${taxAmount} PC)`;

        appState.events.unshift({
          id: 'ev_tax_' + Date.now(),
          title: `Podatek od Lidera: ${member.name} → ${victim.name}`,
          category: 'ADVENT_2026',
          mode: 'ADVENT_TRANSFER',
          date: new Date().toISOString().split('T')[0],
          duration: 5,
          aiBonus: 0,
          winners: [memberId],
          losers: [victim.id],
          customDeltas: {
            [victim.id]: -taxAmount,
            [memberId]: taxAmount
          },
          comment: `${member.name} użył karty Podatek od Lidera na ${victim.name} (${roleLabel}): -${taxAmount} PC dla ${victim.name}, +${taxAmount} PC dla ${member.name}!`
        });

        if (appState.advent2026 && Array.isArray(appState.advent2026.feed)) {
          appState.advent2026.feed.unshift({
            id: 'af_' + Date.now(),
            memberId,
            memberName: member.name,
            day: freshItem.day || new Date().getDate(),
            rewardName: `Podatek od Lidera (-${taxAmount} PC od ${victim.name})`,
            action: 'USED',
            timestamp: nowStamp
          });
          appState.advent2026.feed = appState.advent2026.feed.slice(0, 60);
        }

        await persistState();
        renderAll();
        showToast(`Podatek od Lidera zadziałał! Zabrano ${taxAmount} PC graczowi ${victim.name} (${roleLabel})!`, 'success');
        sendDiscordWebhookNotification(
          `Podatek od Lidera!`,
          `**${member.name}** użył karty **Podatek od Lidera** i pobrał **${taxAmount} PC** od **${victim.name}** (${roleLabel})!`,
          0xf59e0b
        );
      }
    );
    return;
  }

  if (item.type === 'TALON_KB') {
    askConfirmation(
      'Realizacja: Talon na kurwę i balon',
      `Czy na pewno chcesz zrealizować swój "Talon na kurwę i balon"? Zostanie to zapisane w historii wydarzeń i wysłane na Discorda!`,
      async () => {
        await ensureFreshStateBeforeWrite();
        const freshInv = getPlayerInventory(memberId);
        const freshItem = freshInv.find(it => it && it.id === itemId && !it.used);
        if (!freshItem) return;

        const nowStamp = formatNowTimestamp();
        freshItem.used = true;
        freshItem.usedAt = nowStamp;
        freshItem.usedNote = 'Zrealizowano Talon na kurwę i balon!';

        appState.events.unshift({
          id: 'ev_talon_' + Date.now(),
          title: `Realizacja talonu: Talon na kurwę i balon (${member.name})`,
          category: 'ADVENT_2026',
          mode: 'ADVENT_TRANSFER',
          date: new Date().toISOString().split('T')[0],
          duration: 5,
          aiBonus: 0,
          winners: [memberId],
          losers: [],
          customDeltas: { [memberId]: 0 },
          comment: `${member.name} oficjalnie odpalił swój Talon na kurwę i balon!`
        });

        if (appState.advent2026 && Array.isArray(appState.advent2026.feed)) {
          appState.advent2026.feed.unshift({
            id: 'af_' + Date.now(),
            memberId,
            memberName: member.name,
            day: freshItem.day || new Date().getDate(),
            rewardName: 'Talon na kurwę i balon',
            action: 'USED',
            timestamp: nowStamp
          });
          appState.advent2026.feed = appState.advent2026.feed.slice(0, 60);
        }

        await persistState();
        renderAll();
        showToast(`Odpalono Talon na kurwę i balon! Powiadomienie poleciało do ekipy!`, 'success');
        sendDiscordWebhookNotification(
          `Talon na kurwę i balon w grze!`,
          `**${member.name}** właśnie zrealizował swój **Talon na kurwę i balon**!`,
          0xec4899
        );
      }
    );
  }
}

function renderFramePreviewChipHtml(frame, member) {
  return renderAvatarHtml(member || { id: '', name: '?', color: '#3f3f46' }, {
    size: 'md',
    shape: 'circle',
    showFrame: true,
    forcedFrameKey: frame.frameKey,
    yearOverride: frame.year || ''
  });
}

function renderInventoryTab(explicitMemberId = null) {
  const memberId = explicitMemberId || (typeof getProfileViewMemberId === 'function' ? getProfileViewMemberId() : getAdventActiveMemberId());
  const member = (appState.members || []).find(m => m.id === memberId);
  const canEdit = isMyOwnMemberProfile(memberId);

  const allInv = getPlayerInventory(memberId);
  const unusedCrates = allInv.filter(it => it && it.type === 'CRATE' && !it.used);
  const frames = allInv.filter(it => it && it.type === 'FRAME');
  const cosmetics = allInv.filter(it => it && it.type === 'COSMETIC');
  const unusedItems = allInv.filter(it => it && !it.used && it.type !== 'CRATE' && it.type !== 'FRAME' && it.type !== 'COSMETIC');
  const usedHistory = allInv.filter(it => it && it.used);
  const equippedFrame = getEquippedFrameForMember(memberId);
  const avatarLoadout = getEquippedAvatarLoadout(memberId);

  const countAll = unusedCrates.length + frames.length + cosmetics.length + unusedItems.length;
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt('inventoryActiveCountPill', `${countAll} w plecaku`);
  setTxt('invFilterCountAll', countAll);
  setTxt('invFilterCountCrates', unusedCrates.length);
  setTxt('invFilterCountFrames', frames.length);
  setTxt('invFilterCountCosmetics', cosmetics.length);
  setTxt('invFilterCountItems', unusedItems.length);

  ['ALL', 'CRATE', 'FRAME', 'COSMETIC', 'ITEMS'].forEach(key => {
    const btn = document.getElementById(`invFilterBtn-${key}`);
    if (!btn) return;
    btn.className = key === currentInventoryFilter
      ? 'px-2.5 py-1.5 rounded-lg font-bold transition bg-zinc-100 text-zinc-950'
      : 'px-2.5 py-1.5 rounded-lg font-semibold transition text-zinc-400 hover:text-white';
  });

  const invContainer = document.getElementById('adventInventoryContainer');
  if (invContainer) {
    if (countAll === 0 && usedHistory.length === 0) {
      invContainer.innerHTML = `<div class="bg-zinc-950/60 border border-zinc-800 rounded-xl p-5 text-center text-xs text-zinc-400">Ekwipunek jest pusty. Zdobądź skrzynki (COMMON / RARE / EPIC / COSMETIC), ramki lub karty w Evencie Miesiąca, Lidze 2v2 i za bycie Liderem!</div>`;
    } else {
      const blocks = [];

      if (currentInventoryFilter === 'ALL' || currentInventoryFilter === 'CRATE') {
        const crateCards = unusedCrates.map(c => {
          const tier = getCrateEffectiveTier(c);
          const tMeta = CRATE_TIERS[tier] || CRATE_TIERS.COMMON;
          return `
            <div class="bg-zinc-950/85 border ${tMeta.cardBorder} rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div class="space-y-1 flex-1 min-w-[200px]">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded border ${tMeta.badgeCls}">${tMeta.label}</span>
                  <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">${escapeHtml(c.source || 'Event')}</span>
                  <span class="text-xs sm:text-sm font-extrabold text-white">${escapeHtml(c.name)}</span>
                </div>
                <p class="text-[11px] text-zinc-400">${escapeHtml(c.desc || tMeta.desc)}</p>
              </div>
              ${canEdit
                ? `<button type="button" onclick="openCrateFromInventory('${c.id}')" class="px-3.5 py-2 rounded-lg text-xs font-extrabold bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow transition shrink-0">Otwórz skrzynkę</button>`
                : `<span class="text-[11px] font-mono text-zinc-500">Tylko właściciel</span>`
              }
            </div>
          `;
        }).join('');
        blocks.push(`
          <div class="space-y-2">
            <div class="text-[11px] font-bold text-amber-300 uppercase tracking-wider">Skrzynki do otwarcia (${unusedCrates.length})</div>
            ${crateCards || '<div class="text-xs text-zinc-500 bg-zinc-950/40 border border-zinc-800/60 rounded-lg px-3 py-2">Brak zamkniętych skrzynek.</div>'}
          </div>
        `);
      }

      if (currentInventoryFilter === 'ALL' || currentInventoryFilter === 'FRAME') {
        const frameCards = frames.map(f => {
          const isEq = Boolean(equippedFrame && equippedFrame.id === f.id);
          return `
            <div class="bg-zinc-950/85 border ${isEq ? 'border-emerald-400/70 ring-1 ring-emerald-400/40' : 'border-zinc-800'} rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-3 flex-1 min-w-[210px]">
                ${renderFramePreviewChipHtml(f, member)}
                <div class="space-y-1 min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-xs sm:text-sm font-extrabold text-white">${escapeHtml(f.name)}</span>
                    ${isEq ? '<span class="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">AKTYWNA</span>' : ''}
                  </div>
                  <p class="text-[11px] text-zinc-400">${escapeHtml(f.desc || '')}</p>
                  <div class="text-[10px] font-mono text-zinc-500">${escapeHtml(f.source || 'Event')}</div>
                </div>
              </div>
              ${canEdit
                ? `<button type="button" onclick="${isEq ? `unequipFrameForMember('${f.id}', '${memberId}')` : `equipFrameForMember('${f.id}', '${memberId}')`}" class="px-3.5 py-2 rounded-lg text-xs font-extrabold transition shrink-0 ${isEq ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-600' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}">${isEq ? 'Zdejmij' : 'Załóż'}</button>`
                : `<span class="text-[11px] font-mono text-zinc-500">Podgląd</span>`
              }
            </div>
          `;
        }).join('');
        blocks.push(`
          <div class="space-y-2 ${blocks.length > 0 ? 'pt-3 border-t border-zinc-800/80' : ''}">
            <div class="text-[11px] font-bold text-emerald-300 uppercase tracking-wider">Ramki — tylko za eventy i sekrety (${frames.length})${equippedFrame ? ` • Aktywna: ${escapeHtml(equippedFrame.name)}` : ''}</div>
            ${frameCards || '<div class="text-xs text-zinc-500 bg-zinc-950/40 border border-zinc-800/60 rounded-lg px-3 py-2">Brak odblokowanych ramek (ramki zdobywa się wyłącznie za eventy i sekrety, nie ze skrzynek).</div>'}
          </div>
        `);
      }

      if (currentInventoryFilter === 'ALL' || currentInventoryFilter === 'COSMETIC') {
        const cosCards = cosmetics.map(c => {
          const isEq = Boolean(avatarLoadout[c.slot] && avatarLoadout[c.slot].id === c.id);
          const def = AVATAR_COSMETICS_CATALOG[c.cosmeticKey] || c;
          const swatchBg = def.pattern === 'stripes'
            ? 'repeating-linear-gradient(0deg,#ef4444 0 4px,#ffffff 4px 8px)'
            : (def.color || '#ffffff');
          return `
            <div class="bg-zinc-950/85 border ${isEq ? 'border-indigo-400/70 ring-1 ring-indigo-400/40' : 'border-zinc-800'} rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-3 flex-1 min-w-[200px]">
                <span class="w-9 h-9 rounded-xl border border-white/30 shrink-0 shadow" style="background:${swatchBg}"></span>
                <div class="space-y-0.5 min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/35">${escapeHtml(AVATAR_SLOT_LABELS[c.slot] || 'Wygląd')}</span>
                    <span class="text-xs sm:text-sm font-extrabold text-white">${escapeHtml(c.name)}</span>
                    ${isEq ? '<span class="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">ZAŁOŻONE</span>' : ''}
                  </div>
                  <p class="text-[11px] text-zinc-400">${escapeHtml(c.desc || '')}</p>
                </div>
              </div>
              ${canEdit
                ? `<button type="button" onclick="${isEq ? `unequipCosmeticSlotForMember('${memberId}', '${c.slot}', false)` : `equipCosmeticForMember('${memberId}', '${c.id}', false)`}" class="px-3.5 py-2 rounded-lg text-xs font-extrabold transition shrink-0 ${isEq ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-600' : 'bg-indigo-600 hover:bg-indigo-500 text-white'}">${isEq ? 'Zdejmij' : 'Załóż'}</button>`
                : `<span class="text-[11px] font-mono text-zinc-500">Podgląd</span>`
              }
            </div>
          `;
        }).join('');
        blocks.push(`
          <div class="space-y-2 ${blocks.length > 0 ? 'pt-3 border-t border-zinc-800/80' : ''}">
            <div class="text-[11px] font-bold text-indigo-300 uppercase tracking-wider">Szafa awatara — kolor skóry, koszulki, spodnie (${cosmetics.length})</div>
            ${cosCards || '<div class="text-xs text-zinc-500 bg-zinc-950/40 border border-zinc-800/60 rounded-lg px-3 py-2">Brak wydropionych ubrań/kolorów skóry (dropią ze skrzynek COSMETIC).</div>'}
          </div>
        `);
      }

      if (currentInventoryFilter === 'ALL' || currentInventoryFilter === 'ITEMS') {
        const itemCards = unusedItems.map(it => {
          const isBetItem = it.type === 'FREEBET' || it.type === 'ODDS_BOOST';
          const isDoubleWin = it.type === 'DOUBLE_WIN';
          const isArmed = Boolean(isDoubleWin && it.armed);
          const maxC = Number(it.maxCharges) || 2;
          const curC = typeof it.chargesLeft === 'number' ? it.chargesLeft : maxC;
          const partiallySpent = isDoubleWin && isArmed && curC < maxC;

          let btnLabel = isBetItem ? 'Użyj w zakładach →' : 'Użyj teraz';
          let btnCls = it.type === 'TALON_KB'
            ? 'bg-pink-600 hover:bg-pink-500 text-white'
            : (it.type === 'LEADER_TAX' ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950' : 'bg-zinc-100 hover:bg-white text-zinc-950');

          if (isDoubleWin) {
            if (partiallySpent) {
              btnLabel = `W trakcie (${curC}/${maxC} pozostało)`;
              btnCls = 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 cursor-default';
            } else {
              btnLabel = isArmed ? 'Dezaktywuj (2/2)' : `Aktywuj 2x (${curC}/${maxC} gry)`;
              btnCls = isArmed
                ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-600'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white';
            }
          }

          const originBadge = it.source || (it.day ? `${it.day}.12` : 'Event');
          const logsHtml = (isDoubleWin && Array.isArray(it.chargeLogs) && it.chargeLogs.length > 0)
            ? `<div class="text-[10px] font-mono text-emerald-300/90 pt-0.5">${escapeHtml(it.chargeLogs.join(' • '))}</div>`
            : '';

          return `
            <div class="bg-zinc-950/85 border ${isArmed ? 'border-emerald-400/70 ring-1 ring-emerald-400/40' : 'border-zinc-800'} rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div class="space-y-1 flex-1 min-w-[200px]">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-amber-300">${escapeHtml(originBadge)}</span>
                  <span class="text-xs sm:text-sm font-extrabold text-white">${escapeHtml(it.name)}</span>
                  ${isDoubleWin ? `<span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-emerald-300 border border-emerald-500/30">Ładunki: ${curC}/${maxC}</span>` : ''}
                  ${isArmed ? `<span class="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">AKTYWNY (${curC}/${maxC})</span>` : ''}
                </div>
                <p class="text-[11px] text-zinc-400">${escapeHtml(it.desc || '')}</p>
                ${logsHtml}
              </div>
              ${canEdit
                ? `<button type="button" onclick="useAdventInventoryItem('${it.id}')" class="px-3.5 py-2 rounded-lg text-xs font-extrabold transition shrink-0 ${btnCls}">${btnLabel}</button>`
                : `<span class="text-[11px] font-mono text-zinc-500">Tylko właściciel</span>`
              }
            </div>
          `;
        }).join('');
        blocks.push(`
          <div class="space-y-2 ${blocks.length > 0 ? 'pt-3 border-t border-zinc-800/80' : ''}">
            <div class="text-[11px] font-bold text-indigo-300 uppercase tracking-wider">Karty i przedmioty (${unusedItems.length})</div>
            ${itemCards || '<div class="text-xs text-zinc-500 bg-zinc-950/40 border border-zinc-800/60 rounded-lg px-3 py-2">Brak aktywnych kart.</div>'}
          </div>
        `);
      }

      const usedHtml = usedHistory.length > 0 ? `
        <div class="pt-3 border-t border-zinc-800/80 space-y-1.5">
          <div class="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Wykorzystane przedmioty i otwarte skrzynki (${usedHistory.length}):</div>
          ${usedHistory.slice(0, 12).map(it => `
            <div class="bg-zinc-950/40 border border-zinc-800/60 rounded-lg px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] text-zinc-500">
              <span class="line-through">${escapeHtml(it.name)}</span>
              <span class="font-mono text-[10px]">${escapeHtml(it.usedNote || it.usedAt || '')}</span>
            </div>
          `).join('')}
        </div>
      ` : '';

      invContainer.innerHTML = blocks.join('') + usedHtml;
    }
  }

  const crewOverviewEl = document.getElementById('inventoryCrewOverviewList');
  if (crewOverviewEl) {
    crewOverviewEl.innerHTML = (appState.members || []).map(m => {
      const mAll = getPlayerInventory(m.id);
      const mInv = mAll.filter(it => it && !it.used);
      const cratesCnt = mInv.filter(x => x.type === 'CRATE').length;
      const framesCnt = mAll.filter(x => x && x.type === 'FRAME').length;
      const cosCnt = mAll.filter(x => x && x.type === 'COSMETIC').length;
      const eqFrame = getEquippedFrameForMember(m.id);
      const has2x = hasArmedAdventItem(m.id, 'DOUBLE_WIN');
      const fbCnt = mInv.filter(x => x.type === 'FREEBET').length;
      const boostCnt = mInv.filter(x => x.type === 'ODDS_BOOST').length;
      const taxCnt = mInv.filter(x => x.type === 'LEADER_TAX').length;

      const chips = [];
      if (eqFrame) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">Ramka: ${escapeHtml(FRAME_DEFINITIONS[eqFrame.frameKey]?.badgeLabel || 'ON')}</span>`);
      else if (framesCnt > 0) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">Ramki ×${framesCnt}</span>`);
      if (cratesCnt > 0) chips.push(`<span class="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">Skrzynki ×${cratesCnt}</span>`);
      if (cosCnt > 0) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">Szafa ×${cosCnt}</span>`);
      if (has2x) chips.push(`<span class="text-[10px] font-mono font-extrabold px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">2x (${getArmedDoubleWinChargesText(m.id)})</span>`);
      if (fbCnt > 0) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">FB ×${fbCnt}</span>`);
      if (boostCnt > 0) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">+25% ×${boostCnt}</span>`);
      if (taxCnt > 0) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">Podatek ×${taxCnt}</span>`);

      return `
        <div onclick="setProfileViewMember('${m.id}')" class="bg-zinc-950/70 hover:bg-zinc-900/80 border border-zinc-800/80 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer transition">
          <div class="flex items-center gap-2">
            ${renderAvatarHtml(m, { size: 'xs', showFrame: true })}
            <span class="font-bold text-white">${escapeHtml(m.name)}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1">
            ${chips.length > 0 ? chips.join('') : '<span class="text-[11px] text-zinc-500">Brak przedmiotów</span>'}
          </div>
        </div>
      `;
    }).join('');
  }

  const usedFeedEl = document.getElementById('inventoryUsedFeedList');
  if (usedFeedEl) {
    const allUsed = [];
    (appState.members || []).forEach(m => {
      getPlayerInventory(m.id).forEach(it => {
        if (it && it.used) {
          allUsed.push({ memberName: m.name, name: it.name, note: it.usedNote, usedAt: it.usedAt || '' });
        }
      });
    });
    allUsed.sort((a, b) => String(b.usedAt).localeCompare(String(a.usedAt)));
    if (allUsed.length === 0) {
      usedFeedEl.innerHTML = `<div class="text-zinc-500 text-center py-4">Nikt jeszcze nie zużył żadnego przedmiotu ani nie otworzył skrzynki.</div>`;
    } else {
      usedFeedEl.innerHTML = allUsed.slice(0, 12).map(u => `
        <div class="bg-zinc-950/70 border border-zinc-800/80 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
          <div>
            <strong class="text-white">${escapeHtml(u.memberName)}</strong>:
            <span class="text-amber-300 font-semibold">${escapeHtml(u.name)}</span>
            ${u.note ? `<div class="text-[10px] text-zinc-400">${escapeHtml(u.note)}</div>` : ''}
          </div>
          <span class="text-[10px] font-mono text-zinc-500 shrink-0">${escapeHtml((u.usedAt || '').slice(0, 16))}</span>
        </div>
      `).join('');
    }
  }
}

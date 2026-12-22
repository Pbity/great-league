// ================= STAN APLIKACJI I 2-ETAPOWY SYNC FIREBASE (BACKOFF) =================
let appState = JSON.parse(JSON.stringify(DEFAULT_STATE));
let participantRoles = {};
let rankingOrderDraft = [];
let rankingPlacesDraft = {};
let rankingScoresDraft = {};
let rankingScoreUnitDraft = 'pkt';
let appConfig = {
  geminiKey: '',
  firebaseUrl: '',
  discordWebhookUrl: '',
  notificationsEnabled: false,
  model: 'gemini-3.5-flash-lite',
  myMemberId: '',
  theme: 'dark',
  uiMode: 'simple',
  wrappedAiMode: 'CONCISE'
};

const SYNC_POLL_INTERVAL_MS = 12000;
const SYNC_WIDGET_POLL_INTERVAL_MS = 60000;
const SYNC_MIN_GAP_MS = 3000;
const SYNC_MISSING_TS_FALLBACK_MS = 60000;
const SYNC_BACKOFF_STEPS_MS = [60000, 120000, 300000];

let isSavingState = false;
let isPullingState = false;
let lastCloudPullTime = 0;
let syncPollTimerId = null;
let syncConsecutiveErrors = 0;
let syncNextAllowedAt = 0;
let lastFullFallbackPullAt = 0;
let loadedFromUnverifiedFallback = false;

function startSyncPollingLoop() {
  if (syncPollTimerId) {
    clearInterval(syncPollTimerId);
    syncPollTimerId = null;
  }
  const interval = isWidgetModeActive ? SYNC_WIDGET_POLL_INTERVAL_MS : SYNC_POLL_INTERVAL_MS;
  syncPollTimerId = setInterval(() => {
    pullFromCloudIfNewer(true);
  }, interval);
}

function getCleanFirebaseUrl() {
  if (!appConfig.firebaseUrl || !appConfig.firebaseUrl.trim().startsWith('http')) return null;
  return appConfig.firebaseUrl.trim().replace(/\/+$/, '').replace(/\/ekipaEloState\.json$/i, '').replace(/\.json$/i, '');
}

// ================= INICJALIZACJA & REAL-TIME CLOUD SYNC =================
window.addEventListener('DOMContentLoaded', async () => {
  const evDateEl = document.getElementById('evDate');
  if (evDateEl) evDateEl.value = new Date().toISOString().split('T')[0];
  initPwaAndServiceWorker();
  loadConfig();
  populateConfigInputs();
  updateNotificationBellUI();
  if (detectWidgetModeFromUrl()) {
    enterWidgetMode();
  }
  await loadState();
  if (!loadedFromUnverifiedFallback && syncConsecutiveErrors === 0) {
    await checkAndGrantDailyLeaderCrate({ silent: true });
    if (typeof initOrEvaluateBountiesOnLoad === 'function') {
      await initOrEvaluateBountiesOnLoad();
    }
  }
  initDefaultRoles();
  renderAll();

  startSyncPollingLoop();
  startDailyLeaderMidnightWatcher();

  window.addEventListener('focus', () => pullFromCloudIfNewer(true));
  window.addEventListener('pageshow', () => pullFromCloudIfNewer(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      pullFromCloudIfNewer(true);
      checkAndGrantDailyLeaderCrate({ silent: true });
    }
  });
});

function initDefaultRoles() {
  participantRoles = {};
  rankingOrderDraft = [];
  rankingPlacesDraft = {};
  rankingScoresDraft = {};
  rankingScoreUnitDraft = 'pkt';
}

function ensureCompleteStateStructure(rawState) {
  const merged = rawState || {};
  if (!Array.isArray(merged.members)) {
    merged.members = JSON.parse(JSON.stringify(DEFAULT_STATE.members));
  } else {
    merged.members = merged.members.filter(m => m && !String(m.id || '').startsWith('m_2v2_') && m.role !== 'Gracz Ligi 2v2');
  }
  if (!Array.isArray(merged.events)) merged.events = [];
  if (!Array.isArray(merged.bets)) merged.bets = [];

  if (!merged.badgeThresholds || typeof merged.badgeThresholds !== 'object') {
    merged.badgeThresholds = {};
  }
  merged.members.forEach(m => {
    if (!Array.isArray(m.pinnedBadges)) m.pinnedBadges = [];
    if (!m.avatarConfig || typeof m.avatarConfig !== 'object') {
      m.avatarConfig = { presetId: 'character', bgStyle: 'solid' };
    } else {
      const validP = AVATAR_PRESETS.some(p => p.id === m.avatarConfig.presetId) ? m.avatarConfig.presetId : 'character';
      const validB = AVATAR_BG_STYLES.some(b => b.id === m.avatarConfig.bgStyle) ? m.avatarConfig.bgStyle : 'solid';
      m.avatarConfig = { presetId: validP, bgStyle: validB };
    }
  });

  merged.events.forEach(ev => {
    if (!Array.isArray(ev.winners)) ev.winners = [];
    if (!Array.isArray(ev.losers)) ev.losers = [];
    if (ev.customDeltas !== undefined) {
      const rawCd = ev.customDeltas;
      if (!rawCd || typeof rawCd !== 'object' || Array.isArray(rawCd)) {
        delete ev.customDeltas;
      } else {
        const cleanCd = {};
        Object.entries(rawCd).forEach(([pid, val]) => {
          if (val === null || val === undefined || typeof val === 'object' || typeof val === 'boolean') return;
          const num = Number(val);
          if (pid && Number.isFinite(num)) cleanCd[String(pid)] = Math.round(num * 10) / 10;
        });
        if (Object.keys(cleanCd).length > 0) ev.customDeltas = cleanCd;
        else delete ev.customDeltas;
      }
    }
    if (ev.mode === 'RANKING') {
      if (!Array.isArray(ev.rankingOrder)) {
        ev.rankingOrder = (ev.rankingOrder && typeof ev.rankingOrder === 'object') ? Object.values(ev.rankingOrder) : [];
      }
      ev.rankingOrder = ev.rankingOrder.filter(Boolean).map(id => String(id));
      if (ev.rankingPlaces && typeof ev.rankingPlaces === 'object' && !Array.isArray(ev.rankingPlaces)) {
        const cleanPlaces = {};
        Object.entries(ev.rankingPlaces).forEach(([pid, pl]) => {
          const n = Math.floor(Number(pl));
          if (pid && Number.isFinite(n) && n >= 1) cleanPlaces[String(pid)] = n;
        });
        ev.rankingPlaces = cleanPlaces;
      } else {
        delete ev.rankingPlaces;
      }
      if (ev.rankingScores && typeof ev.rankingScores === 'object' && !Array.isArray(ev.rankingScores)) {
        const cleanScores = {};
        Object.entries(ev.rankingScores).forEach(([pid, sc]) => {
          const n = Number(sc);
          if (pid && sc !== '' && sc !== null && Number.isFinite(n)) cleanScores[String(pid)] = n;
        });
        if (Object.keys(cleanScores).length > 0) ev.rankingScores = cleanScores;
        else delete ev.rankingScores;
      } else {
        delete ev.rankingScores;
      }
      if (typeof ev.rankingScoreUnit !== 'string' || !ev.rankingScoreUnit.trim()) {
        delete ev.rankingScoreUnit;
      } else {
        ev.rankingScoreUnit = ev.rankingScoreUnit.trim().slice(0, 12);
      }
    }
  });

  merged.bets.forEach(b => {
    if (!Array.isArray(b.participantIds)) b.participantIds = [];
    if (!Array.isArray(b.winnerIds)) b.winnerIds = [];
  });

  if (!Array.isArray(merged.markets)) merged.markets = [];
  if (!merged.inventories || typeof merged.inventories !== 'object' || Array.isArray(merged.inventories)) {
    merged.inventories = {};
  }
  if (!merged.equippedFrames || typeof merged.equippedFrames !== 'object' || Array.isArray(merged.equippedFrames)) {
    merged.equippedFrames = {};
  }
  if (!merged.avatarLoadouts || typeof merged.avatarLoadouts !== 'object' || Array.isArray(merged.avatarLoadouts)) {
    merged.avatarLoadouts = {};
  }
  if (!merged.season2027 || typeof merged.season2027 !== 'object') {
    merged.season2027 = {
      year: 2027,
      chaosWindowEnabled: false,
      chaosMinEvents: 3
    };
  } else {
    if (typeof merged.season2027.chaosWindowEnabled !== 'boolean') merged.season2027.chaosWindowEnabled = false;
    if (!Number.isFinite(Number(merged.season2027.chaosMinEvents))) merged.season2027.chaosMinEvents = 3;
    if ('monthlyEvents' in merged.season2027) delete merged.season2027.monthlyEvents;
  }

  // Normalizacja systemu automatycznych wyzwań Bounty Hunt
  const toStrArr = (raw) => {
    if (Array.isArray(raw)) return raw.filter(Boolean).map(String);
    if (raw && typeof raw === 'object') return Object.values(raw).filter(Boolean).map(String);
    return [];
  };
  if (!merged.bountySystem || typeof merged.bountySystem !== 'object') {
    merged.bountySystem = {
      enabled: true,
      slotCount: 3,
      selectionMode: 'MIX_TIERS',
      activeSlots: [],
      completedHistory: []
    };
  } else {
    const bs = merged.bountySystem;
    if (typeof bs.enabled !== 'boolean') bs.enabled = true;
    const sc = parseInt(bs.slotCount, 10);
    bs.slotCount = (Number.isFinite(sc) && sc >= 1 && sc <= 5) ? sc : 3;
    bs.selectionMode = bs.selectionMode === 'FULL_RANDOM' ? 'FULL_RANDOM' : 'MIX_TIERS';
    if (!Array.isArray(bs.activeSlots)) {
      bs.activeSlots = (bs.activeSlots && typeof bs.activeSlots === 'object')
        ? Object.values(bs.activeSlots).filter(x => x && typeof x === 'object')
        : [];
    }
    bs.activeSlots.forEach(sl => {
      sl.seenEventIds = toStrArr(sl.seenEventIds);
      sl.seenMatch2v2Ids = toStrArr(sl.seenMatch2v2Ids);
      sl.seenResolvedMarketIds = toStrArr(sl.seenResolvedMarketIds);
      sl.seenResolvedBetIds = toStrArr(sl.seenResolvedBetIds);
      if (!sl.baselineStats || typeof sl.baselineStats !== 'object') sl.baselineStats = {};
    });
    if (!Array.isArray(bs.completedHistory)) {
      bs.completedHistory = (bs.completedHistory && typeof bs.completedHistory === 'object')
        ? Object.values(bs.completedHistory).filter(x => x && typeof x === 'object')
        : [];
    }
  }

  if (!merged.advent2026 || typeof merged.advent2026 !== 'object') {
    merged.advent2026 = { year: 2026, players: {}, feed: [] };
  } else {
    if (!merged.advent2026.players || typeof merged.advent2026.players !== 'object') merged.advent2026.players = {};
    if (!Array.isArray(merged.advent2026.feed)) merged.advent2026.feed = [];
    Object.entries(merged.advent2026.players).forEach(([pid, pRec]) => {
      if (!pRec || typeof pRec !== 'object') return;
      const cleanOpened = {};
      const rawOpened = pRec.openedDays;
      if (Array.isArray(rawOpened)) {
        rawOpened.forEach((val, idx) => {
          if (val && typeof val === 'object' && idx >= 1 && idx <= 24) cleanOpened['d' + idx] = val;
        });
      } else if (rawOpened && typeof rawOpened === 'object') {
        Object.entries(rawOpened).forEach(([k, val]) => {
          if (!val || typeof val !== 'object') return;
          const num = parseInt(String(k).replace(/^d/i, ''), 10);
          if (num >= 1 && num <= 24) cleanOpened['d' + num] = val;
        });
      }
      pRec.openedDays = cleanOpened;

      if (!Array.isArray(merged.inventories[pid])) merged.inventories[pid] = [];
      if (Array.isArray(pRec.inventory) && pRec.inventory.length > 0) {
        const existingIds = new Set(merged.inventories[pid].map(x => x && x.id));
        pRec.inventory.forEach(it => {
          if (it && it.id && !existingIds.has(it.id)) merged.inventories[pid].push(it);
        });
        pRec.inventory = [];
      }
    });
  }

  // Normalizacja ekwipunków, ramek i szafy
  merged.members.forEach(m => {
    if (!m || !m.id) return;
    const pid = String(m.id);
    const rawInv = merged.inventories[pid];
    const arr = (rawInv && !Array.isArray(rawInv) && typeof rawInv === 'object')
      ? Object.values(rawInv).filter(it => it && typeof it === 'object')
      : (Array.isArray(rawInv) ? rawInv.filter(it => it && typeof it === 'object') : []);
    merged.inventories[pid] = arr;

    let activeId = typeof merged.equippedFrames[pid] === 'string' ? merged.equippedFrames[pid] : '';
    const hasWrappedHeadphones = arr.some(it => it.type === 'FRAME' && it.frameKey === 'headphones_wrapped_2026');
    const keptArr = [];
    arr.forEach(it => {
      if (it.type === 'FRAME' && it.frameKey === 'headphones_2026') {
        if (hasWrappedHeadphones) {
          const primary = arr.find(x => x.type === 'FRAME' && x.frameKey === 'headphones_wrapped_2026');
          if (activeId === it.id && primary) activeId = primary.id;
          return;
        }
        it.frameKey = 'headphones_wrapped_2026';
      }
      if (it.type === 'FRAME' && FRAME_DEFINITIONS[it.frameKey]) {
        const def = FRAME_DEFINITIONS[it.frameKey];
        it.styleClass = def.styleClass;
        it.accent = def.accent;
        if (['headphones_wrapped_2026', 'advent_gold_2026', 'season_podium_2026', 'season_podium_2027'].includes(it.frameKey)) {
          it.name = def.name;
          it.desc = def.desc;
        }
      }
      if (it.type === 'CRATE') {
        if (!it.tier) it.tier = CRATE_DEFINITIONS[it.crateId]?.tier || 'COMMON';
        if (it.customPool && !Array.isArray(it.customPool) && typeof it.customPool === 'object') {
          it.customPool = Object.values(it.customPool).filter(x => x && typeof x === 'object');
        }
      }
      keptArr.push(it);
    });
    merged.inventories[pid] = keptArr;

    const frames = keptArr.filter(it => it.type === 'FRAME' && it.id);
    if (activeId && !frames.some(f => f.id === activeId)) activeId = '';
    if (!activeId) {
      const flagged = frames.find(f => f.equipped === true);
      if (flagged) activeId = flagged.id;
    }
    merged.equippedFrames[pid] = activeId;
    frames.forEach(f => {
      f.equipped = (f.id === activeId);
      f.used = false;
    });

    const cosmetics = keptArr.filter(it => it.type === 'COSMETIC' && it.id && ['skin', 'shirt', 'pants'].includes(it.slot));
    const rawLoadout = (merged.avatarLoadouts[pid] && typeof merged.avatarLoadouts[pid] === 'object') ? merged.avatarLoadouts[pid] : {};
    const cleanLoadout = { skin: '', shirt: '', pants: '' };
    ['skin', 'shirt', 'pants'].forEach(slot => {
      const slotItems = cosmetics.filter(c => c.slot === slot);
      let eqId = typeof rawLoadout[slot] === 'string' ? rawLoadout[slot] : '';
      if (eqId && !slotItems.some(c => c.id === eqId)) eqId = '';
      if (!eqId) {
        const flagged = slotItems.find(c => c.equipped === true);
        if (flagged) eqId = flagged.id;
      }
      cleanLoadout[slot] = eqId;
      slotItems.forEach(c => {
        c.equipped = (c.id === eqId);
        c.used = false;
      });
    });
    merged.avatarLoadouts[pid] = cleanLoadout;
  });

  // Archiwizacja zamkniętego eventu Spotify Wrapped 2026
  if (!merged.archivedEvents || typeof merged.archivedEvents !== 'object') {
    merged.archivedEvents = {};
  }
  merged.members.forEach(m => {
    if (!m.legacyBadges || typeof m.legacyBadges !== 'object') m.legacyBadges = {};
  });
  if (merged.spotifyWrapped2026 && typeof merged.spotifyWrapped2026 === 'object') {
    const sp = merged.spotifyWrapped2026;
    if (sp.winnerMemberId && !merged.archivedEvents.spotifyWrapped2026WinnerId) {
      merged.archivedEvents.spotifyWrapped2026WinnerId = String(sp.winnerMemberId);
    }
    merged.members.forEach(m => {
      const rawSongs = sp.submissions?.[m.id]?.songs;
      let songsCount = 0;
      if (Array.isArray(rawSongs)) {
        songsCount = rawSongs.filter(s => s && typeof s === 'object' && s.title).length;
      } else if (rawSongs && typeof rawSongs === 'object') {
        songsCount = Object.values(rawSongs).filter(s => s && typeof s === 'object' && s.title).length;
      }
      const phase1Done = songsCount >= 5;
      const ansObj = sp.quizAnswers?.[m.id] || {};
      const submittedAnswers = Object.values(ansObj).filter(a => a && a.submitted).length;
      const phase2Done = Boolean(sp.completedQuiz?.[m.id]) || submittedAnswers >= 5;
      const phases = (phase1Done ? 1 : 0) + (phase2Done ? 1 : 0);
      const prev = Number(m.legacyBadges.b_spotify_wrapped_2026) || 0;
      if (phases > prev) m.legacyBadges.b_spotify_wrapped_2026 = phases;
    });
    merged.archivedEvents.spotifyWrapped2026ArchivedAt = merged.archivedEvents.spotifyWrapped2026ArchivedAt || formatNowTimestamp();
    delete merged.spotifyWrapped2026;
  }

  if (merged.markets && !Array.isArray(merged.markets) && typeof merged.markets === 'object') {
    merged.markets = Object.values(merged.markets).filter(x => x && typeof x === 'object');
  }
  if (merged.bets && !Array.isArray(merged.bets) && typeof merged.bets === 'object') {
    merged.bets = Object.values(merged.bets).filter(x => x && typeof x === 'object');
  }
  merged.members.forEach(m => {
    if (m && m.id !== undefined && m.id !== null) m.id = String(m.id);
  });
  merged.markets = (merged.markets || []).filter(mkt => mkt && typeof mkt === 'object');
  merged.markets.forEach(mkt => {
    if (mkt.options && !Array.isArray(mkt.options) && typeof mkt.options === 'object') {
      mkt.options = Object.values(mkt.options);
    }
    if (!Array.isArray(mkt.options)) mkt.options = [];
    mkt.options = mkt.options.filter(o => o && typeof o === 'object');

    if (mkt.wagers && !Array.isArray(mkt.wagers) && typeof mkt.wagers === 'object') {
      mkt.wagers = Object.values(mkt.wagers);
    }
    if (!Array.isArray(mkt.wagers)) mkt.wagers = [];
    mkt.wagers = mkt.wagers.filter(w => w && typeof w === 'object');
    if (typeof mkt.creatorId !== 'string') mkt.creatorId = mkt.creatorId ? String(mkt.creatorId) : '';
    mkt.verifiedOdds = mkt.verifiedOdds === true;
  });

  if (!merged.multipliers || typeof merged.multipliers !== 'object') {
    merged.multipliers = JSON.parse(JSON.stringify(DEFAULT_MULTIPLIERS));
  } else {
    merged.multipliers = {
      ...JSON.parse(JSON.stringify(DEFAULT_MULTIPLIERS)),
      ...merged.multipliers,
      categories: {
        ...JSON.parse(JSON.stringify(DEFAULT_MULTIPLIERS.categories)),
        ...(merged.multipliers.categories || {})
      }
    };
    if (merged.multipliers.creatorOurBonusMode !== 'FLAT_PC' && merged.multipliers.creatorOurBonusMode !== 'EXTRA_PCT') {
      merged.multipliers.creatorOurBonusMode = 'EXTRA_PCT';
    }
  }
  applyMultipliersToRuntime(merged.multipliers);

  if (merged.sharedConfig && typeof merged.sharedConfig === 'object') {
    if ('geminiKey' in merged.sharedConfig) {
      delete merged.sharedConfig.geminiKey;
    }
    const remoteConfigTime = Number(merged.sharedConfig.updatedAt) || 0;
    const localConfigTime = Number(appConfig.updatedAt) || 0;
    if (remoteConfigTime > localConfigTime) {
      if (merged.sharedConfig.model) appConfig.model = merged.sharedConfig.model;
      if (merged.sharedConfig.discordWebhookUrl) appConfig.discordWebhookUrl = merged.sharedConfig.discordWebhookUrl;
      appConfig.updatedAt = remoteConfigTime;
      localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));
      updateConfigStatuses();
      populateConfigInputs();
    }
  }

  if (!merged.league2v2 || !merged.league2v2.players) {
    merged.league2v2 = JSON.parse(JSON.stringify(DEFAULT_STATE.league2v2));
  } else {
    if (!merged.league2v2.seasonNumber) merged.league2v2.seasonNumber = 1;
    if (!merged.league2v2.records) merged.league2v2.records = JSON.parse(JSON.stringify(DEFAULT_STATE.league2v2.records));
    if (!Array.isArray(merged.league2v2.currentSessionMatches)) merged.league2v2.currentSessionMatches = [];
    if (!Array.isArray(merged.league2v2.slides)) merged.league2v2.slides = [];
    if (merged.league2v2.history && !Array.isArray(merged.league2v2.history) && typeof merged.league2v2.history === 'object') {
      merged.league2v2.history = Object.values(merged.league2v2.history).filter(x => x && typeof x === 'object');
    } else if (!Array.isArray(merged.league2v2.history)) {
      merged.league2v2.history = [];
    }
    if (merged.league2v2.matchLog && !Array.isArray(merged.league2v2.matchLog) && typeof merged.league2v2.matchLog === 'object') {
      merged.league2v2.matchLog = Object.values(merged.league2v2.matchLog).filter(x => x && typeof x === 'object');
    } else if (!Array.isArray(merged.league2v2.matchLog)) {
      merged.league2v2.matchLog = [];
      const curS = merged.league2v2.seasonNumber || 1;
      [...merged.league2v2.history].reverse().forEach((h, i) => {
        if (h && h.report) {
          const ts = h.timestamp || new Date().toISOString();
          merged.league2v2.matchLog.push({
            id: 'm2v2_bf_' + i + '_' + ts.slice(0, 10),
            season: curS,
            timestamp: ts,
            date: String(ts).slice(0, 10),
            ...h.report
          });
        }
      });
    }
    merged.league2v2.matchLog = merged.league2v2.matchLog
      .filter(m => m && typeof m === 'object')
      .sort((a, b) => {
        const ta = String(a.timestamp || a.date || '');
        const tb = String(b.timestamp || b.date || '');
        if (tb !== ta) return tb.localeCompare(ta);
        return String(b.id || '').localeCompare(String(a.id || ''));
      });
    if (!merged.league2v2.seasonRecords || typeof merged.league2v2.seasonRecords !== 'object') {
      merged.league2v2.seasonRecords = {
        maxElo: { value: 0, player: '' },
        maxDmg: { value: 0, player: '', champion: '' },
        maxWinStreak: { value: 0, player: '' }
      };
    } else {
      if (!merged.league2v2.seasonRecords.maxElo) merged.league2v2.seasonRecords.maxElo = { value: 0, player: '' };
      if (!merged.league2v2.seasonRecords.maxDmg) merged.league2v2.seasonRecords.maxDmg = { value: 0, player: '', champion: '' };
      if (!merged.league2v2.seasonRecords.maxWinStreak) merged.league2v2.seasonRecords.maxWinStreak = { value: 0, player: '' };
    }
    Object.values(merged.league2v2.players).forEach(p => {
      if (!Array.isArray(p.form)) p.form = [];
    });
  }

  if (!merged.dailyLeaderCrate || typeof merged.dailyLeaderCrate !== 'object') {
    merged.dailyLeaderCrate = {
      enabled: true,
      lastGrantedDate: '',
      lastGrantedWeek: '',
      lastWinnerId: '',
      lastWinnerName: '',
      lastGrantedAt: '',
      history: []
    };
  } else {
    if (typeof merged.dailyLeaderCrate.enabled !== 'boolean') merged.dailyLeaderCrate.enabled = true;
    if (typeof merged.dailyLeaderCrate.lastGrantedDate !== 'string') merged.dailyLeaderCrate.lastGrantedDate = '';
    if (typeof merged.dailyLeaderCrate.lastGrantedWeek !== 'string') merged.dailyLeaderCrate.lastGrantedWeek = '';
    if (!merged.dailyLeaderCrate.lastGrantedWeek && /^\d{4}-\d{2}-\d{2}$/.test(merged.dailyLeaderCrate.lastGrantedDate)) {
      merged.dailyLeaderCrate.lastGrantedWeek = getPolandIsoWeekKey(merged.dailyLeaderCrate.lastGrantedDate);
    }
    if (!Array.isArray(merged.dailyLeaderCrate.history)) {
      merged.dailyLeaderCrate.history = (merged.dailyLeaderCrate.history && typeof merged.dailyLeaderCrate.history === 'object')
        ? Object.values(merged.dailyLeaderCrate.history).filter(x => x && typeof x === 'object')
        : [];
    }
  }

  const parsedLastUpdated = Number(merged.lastUpdated);
  merged.lastUpdated = (merged.lastUpdated !== null && merged.lastUpdated !== '' && Number.isFinite(parsedLastUpdated) && parsedLastUpdated > 0)
    ? parsedLastUpdated
    : 0;
  return merged;
}

let isWidgetModeActive = false;

function detectWidgetModeFromUrl() {
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
  if (searchParams.get('widget') === '1' || hashParams.get('widget') === '1' || window.location.href.includes('widget=1')) {
    isWidgetModeActive = true;
  }
  return isWidgetModeActive;
}

// ================= SYSTEM MOTYWÓW GRAFICZNYCH (LOKALNY PER URZĄDZENIE) =================
function applyAppTheme(themeId) {
  const found = APP_THEMES.find(t => t.id === themeId) || APP_THEMES[0];
  document.documentElement.setAttribute('data-theme', found.id);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', found.meta);
  const navBtn = document.getElementById('navThemeCycleBtn');
  if (navBtn) navBtn.textContent = found.name;
  const cfgLbl = document.getElementById('cfgCurrentThemeLabel');
  if (cfgLbl) cfgLbl.textContent = found.name;
  renderThemePicker();
}

function setAppTheme(themeId) {
  const found = APP_THEMES.find(t => t.id === themeId) || APP_THEMES[0];
  appConfig.theme = found.id;
  localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));
  applyAppTheme(found.id);
  showToast(`Zmieniono motyw na: ${found.name}`, 'success');
  if (typeof trackThemeEasterEgg === 'function') trackThemeEasterEgg(found.id);
}

function cycleAppTheme() {
  const curIdx = APP_THEMES.findIndex(t => t.id === (appConfig.theme || 'dark'));
  const next = APP_THEMES[(curIdx + 1) % APP_THEMES.length];
  setAppTheme(next.id);
}

function renderThemePicker() {
  const grid = document.getElementById('themePickerGrid');
  if (!grid) return;
  const activeId = appConfig.theme || 'dark';
  grid.innerHTML = APP_THEMES.map(t => {
    const isActive = t.id === activeId;
    return `
      <button type="button" onclick="setAppTheme('${t.id}')" class="text-left rounded-xl p-2.5 border transition flex flex-col gap-2 ${isActive ? 'ring-2 ring-amber-400 border-amber-400 bg-zinc-950' : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-600'}">
        <div class="w-full h-9 rounded-lg border border-black/25 overflow-hidden flex" style="background:${t.bg}">
          <div class="w-1/2 h-full" style="background:${t.card}"></div>
          <div class="w-1/4 h-full" style="background:${t.bg}"></div>
          <div class="w-1/4 h-full" style="background:${t.accent}"></div>
        </div>
        <div>
          <div class="text-xs font-bold text-white flex items-center justify-between">
            <span>${t.name}</span>
            ${isActive ? '<span class="text-[10px] font-mono text-amber-400">✓</span>' : ''}
          </div>
          <div class="text-[10px] text-zinc-400">${t.desc}</div>
        </div>
      </button>
    `;
  }).join('');
}


// ================= TRYB WIDOKU: PROSTY / SZCZEGÓŁOWY (LOKALNY PER URZĄDZENIE) =================
function isDetailedUiMode() {
  return appConfig.uiMode === 'detailed';
}

function applyUiMode(mode) {
  const normalized = mode === 'detailed' ? 'detailed' : 'simple';
  document.documentElement.setAttribute('data-ui-mode', normalized);
  const activeCls = 'px-2.5 py-1 rounded-md text-[11px] font-bold transition bg-zinc-100 text-zinc-950';
  const idleCls = 'px-2.5 py-1 rounded-md text-[11px] font-semibold transition text-zinc-400 hover:text-white';
  ['dashUiMode', 'cfgUiMode'].forEach(prefix => {
    const sBtn = document.getElementById(`${prefix}-simple`);
    const dBtn = document.getElementById(`${prefix}-detailed`);
    if (sBtn) sBtn.className = normalized === 'simple' ? activeCls : idleCls;
    if (dBtn) dBtn.className = normalized === 'detailed' ? activeCls : idleCls;
  });
}

function setUiMode(mode) {
  const normalized = mode === 'detailed' ? 'detailed' : 'simple';
  if (appConfig.uiMode === normalized) return;
  appConfig.uiMode = normalized;
  localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));
  applyUiMode(normalized);
  renderAll();
  showToast(normalized === 'simple' ? 'Przełączono na widok Prosty' : 'Przełączono na widok Szczegółowy', 'info');
}

function loadConfig() {
  detectWidgetModeFromUrl();
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
  const fbRaw = hashParams.get('fb') || hashParams.get('cfg') || searchParams.get('fb') || searchParams.get('cfg') || '';

  if (fbRaw) {
    try {
      const fbFromUrl = decodeURIComponent(fbRaw);
      if (fbFromUrl) {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_CFG) || '{}');
        saved.firebaseUrl = fbFromUrl;
        localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(saved));
        appConfig.firebaseUrl = fbFromUrl;
        const keepQuery = isWidgetModeActive ? '?widget=1' : window.location.search;
        history.replaceState(null, '', window.location.pathname + keepQuery);
      }
    } catch (e) {}
  }

  const raw = localStorage.getItem(STORAGE_KEY_CFG);
  if (raw) {
    try { appConfig = { ...appConfig, ...JSON.parse(raw) }; } catch (e) {}
  }
  applyAppTheme(appConfig.theme || 'dark');
  applyUiMode(appConfig.uiMode || 'simple');
  updateConfigStatuses();
}

function applyMultipliersToRuntime(mult) {
  const m = mult || appState?.multipliers || DEFAULT_MULTIPLIERS;
  if (m.categories) {
    ['IRL_SPORT', 'ONLINE_GAMING', 'IRL_CHILL', 'IRL_TRIP'].forEach(catKey => {
      if (CATEGORIES[catKey] && m.categories[catKey]) {
        CATEGORIES[catKey].kFactor = Number(m.categories[catKey].kFactor) ?? CATEGORIES[catKey].kFactor;
        CATEGORIES[catKey].baseShield = Number(m.categories[catKey].baseShield) ?? CATEGORIES[catKey].baseShield;
      }
    });
  }
  const evCategorySelect = document.getElementById('evCategory');
  if (evCategorySelect) {
    const curVal = evCategorySelect.value;
    evCategorySelect.innerHTML = `
      <option value="IRL_SPORT">IRL Sport (K=${CATEGORIES.IRL_SPORT.kFactor}, Tarcza +${CATEGORIES.IRL_SPORT.baseShield})</option>
      <option value="ONLINE_GAMING">Online Gry (K=${CATEGORIES.ONLINE_GAMING.kFactor}, Tarcza +${CATEGORIES.ONLINE_GAMING.baseShield})</option>
      <option value="IRL_CHILL">IRL Chill (K=${CATEGORIES.IRL_CHILL.kFactor}, Tarcza +${CATEGORIES.IRL_CHILL.baseShield})</option>
      <option value="IRL_TRIP">IRL Wyjazd (K=${CATEGORIES.IRL_TRIP.kFactor}, Tarcza +${CATEGORIES.IRL_TRIP.baseShield})</option>
    `;
    if (curVal) evCategorySelect.value = curVal;
  }
  const marginBadge = document.getElementById('houseMarginHeaderBadge');
  if (marginBadge) {
    const hm = Number(m.houseMargin ?? 18);
    marginBadge.textContent = `Marża AI: ${hm}% (EV -${hm}%)`;
  }
}

function setMyIdentity(memberId) {
  appConfig.myMemberId = memberId || '';
  if (typeof _adventViewMemberId !== 'undefined') _adventViewMemberId = '';
  localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));
  renderMyIdentitySelectors();
  renderAll();
  if (typeof currentProfileMemberId !== 'undefined' && currentProfileMemberId && !document.getElementById('playerProfileModal')?.classList.contains('hidden')) {
    renderPlayerProfileModalContent(currentProfileMemberId);
  }
  const m = appState.members.find(x => x.id === memberId);
  if (m) showToast(`Ustawiono Twój profil na tym urządzeniu: ${m.name}`, 'success');
}

function renderMyIdentitySelectors() {
  const navSel = document.getElementById('navMyIdentitySelect');
  const cfgSel = document.getElementById('cfgMyIdentitySelect');
  const optionsHtml = `<option value="">— Wybierz siebie —</option>` +
    appState.members.map(m => `<option value="${m.id}" ${appConfig.myMemberId === m.id ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('');
  if (navSel) navSel.innerHTML = optionsHtml;
  if (cfgSel) cfgSel.innerHTML = optionsHtml;
}

function populateConfigInputs() {
  const kEl = document.getElementById('cfgGeminiKey');
  const mEl = document.getElementById('cfgGeminiModel');
  const fEl = document.getElementById('cfgFirebaseUrl');
  const dEl = document.getElementById('cfgDiscordWebhook');
  if (kEl) kEl.value = appConfig.geminiKey || '';
  if (mEl) mEl.value = appConfig.model || 'gemini-3.5-flash-lite';
  if (fEl) fEl.value = appConfig.firebaseUrl || '';
  if (dEl) dEl.value = appConfig.discordWebhookUrl || '';
  renderMyIdentitySelectors();
  renderThemePicker();
  applyUiMode(appConfig.uiMode || 'simple');
}

function updateConfigStatuses() {
  const dot = document.getElementById('syncStatusDot');
  const txt = document.getElementById('syncStatusText');
  const baseUrl = getCleanFirebaseUrl();
  if (baseUrl) {
    if (!(syncConsecutiveErrors > 0 && Date.now() < syncNextAllowedAt)) {
      if (dot) dot.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
      if (txt) txt.textContent = 'Połączono z Firebase (Live Sync)';
    }
  } else {
    if (dot) dot.className = 'w-2 h-2 rounded-full bg-amber-400';
    if (txt) txt.textContent = 'Tryb lokalny (localStorage)';
  }

  const aiBadge = document.getElementById('aiModeBadge');
  if (aiBadge) {
    if (appConfig.geminiKey && appConfig.geminiKey.trim().length > 10) {
      aiBadge.textContent = `Aktywny: ${appConfig.model || 'gemini-3.5-flash-lite'}`;
      aiBadge.className = 'text-[11px] text-emerald-400 font-medium';
    } else {
      aiBadge.textContent = 'Tryb: Lokalny Sędzia AI';
      aiBadge.className = 'text-[11px] text-zinc-400';
    }
  }
}

// ================= HELPERY SIECIOWE I BACKOFF FIREBASE =================
function isFirebaseLimitOrBlockStatus(status) {
  return status === 402 || status === 423 || status === 429 || status === 503;
}

async function fetchJsonWithTimeout(url, timeoutMs = 10000, fetchOptions = {}) {
  const ctrl = new AbortController();
  const timeoutId = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...fetchOptions,
      cache: 'no-store',
      signal: ctrl.signal
    });
    if (!res.ok) {
      return { ok: false, status: res.status || 0, error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch (err) {
    const isAbort = err && err.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      error: isAbort ? `Timeout (${timeoutMs} ms)` : (err?.message || 'Błąd sieci')
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchRemoteLastUpdated(baseUrl) {
  const res = await fetchJsonWithTimeout(`${baseUrl}/ekipaEloState/lastUpdated.json?t=${Date.now()}`, 8000);
  if (!res.ok) {
    return { ok: false, status: res.status, error: res.error };
  }
  const value = Number.isFinite(res.data) ? res.data : null;
  return { ok: true, value };
}

function markSyncSuccess() {
  syncConsecutiveErrors = 0;
  syncNextAllowedAt = 0;
  const dot = document.getElementById('syncStatusDot');
  const txt = document.getElementById('syncStatusText');
  if (dot) {
    dot.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
    dot.title = 'Status synchronizacji';
  }
  if (txt) {
    txt.textContent = 'Połączono z Firebase (Live Sync)';
    txt.title = '';
  }
}

function markSyncError(status, errorMsg = '') {
  syncConsecutiveErrors += 1;
  const delayMs = SYNC_BACKOFF_STEPS_MS[Math.min(syncConsecutiveErrors - 1, SYNC_BACKOFF_STEPS_MS.length - 1)];
  syncNextAllowedAt = Date.now() + delayMs;
  const sec = Math.round(delayMs / 1000);
  const dot = document.getElementById('syncStatusDot');
  const txt = document.getElementById('syncStatusText');
  if (dot) {
    dot.className = syncConsecutiveErrors === 1
      ? 'w-2 h-2 rounded-full bg-amber-400'
      : 'w-2 h-2 rounded-full bg-rose-500';
    dot.title = errorMsg || `HTTP ${status || 'sieć'}`;
  }
  if (txt) {
    txt.textContent = isFirebaseLimitOrBlockStatus(status)
      ? `Limit / blokada Firebase (HTTP ${status}) — ponowienie za ${sec}s`
      : `Błąd synchronizacji — ponowienie za ${sec}s`;
    txt.title = errorMsg || '';
  }
}

async function pullFromCloudIfNewer(silent = true) {
  if (isSavingState || isPullingState || (silent && document.hidden)) return false;
  const baseUrl = getCleanFirebaseUrl();
  if (!baseUrl) return false;
  const now = Date.now();
  if (silent && now < syncNextAllowedAt) return false;
  if (silent && (now - lastCloudPullTime) < SYNC_MIN_GAP_MS) return false;

  isPullingState = true;
  try {
    if (silent) {
      const tsRes = await fetchRemoteLastUpdated(baseUrl);
      if (!tsRes.ok) {
        markSyncError(tsRes.status, tsRes.error);
        return false;
      }
      markSyncSuccess();
      lastCloudPullTime = Date.now();

      if (tsRes.value !== null) {
        const localTs = Number(appState.lastUpdated) || 0;
        if (localTs > 0 && tsRes.value === localTs) return false;
      } else {
        if ((Date.now() - lastFullFallbackPullAt) < SYNC_MISSING_TS_FALLBACK_MS) return false;
        lastFullFallbackPullAt = Date.now();
      }
    }

    const fullRes = await fetchJsonWithTimeout(`${baseUrl}/ekipaEloState.json?t=${Date.now()}`, 15000);
    if (!fullRes.ok) {
      markSyncError(fullRes.status, fullRes.error);
      if (!silent) console.warn('Błąd synchronizacji z Firebase:', fullRes.status, fullRes.error);
      return false;
    }
    markSyncSuccess();
    lastCloudPullTime = Date.now();

    const remoteData = fullRes.data;
    if (remoteData === null || !Array.isArray(remoteData.members)) return false;

    const normalizedRemote = ensureCompleteStateStructure(remoteData);
    const remoteCopy = { ...normalizedRemote, lastUpdated: 0 };
    const localCopy = { ...appState, lastUpdated: 0 };
    if (JSON.stringify(remoteCopy) !== JSON.stringify(localCopy)) {
      checkStateDiffAndNotify(appState, normalizedRemote);
      appState = normalizedRemote;
      invalidateSimulationCache();
      localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(appState));
      renderAll();
      if (!silent) showToast('Zsynchronizowano najnowszy stan z bazy Firebase!', 'success');
      return true;
    }
    if (normalizedRemote.lastUpdated > 0 && normalizedRemote.lastUpdated !== appState.lastUpdated) {
      appState.lastUpdated = normalizedRemote.lastUpdated;
      localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(appState));
    }
  } catch (err) {
    markSyncError(0, err?.message || 'Błąd sieci');
    if (!silent) console.warn('Błąd synchronizacji z Firebase:', err);
  } finally {
    isPullingState = false;
  }
  return false;
}

async function ensureFreshStateBeforeWrite() {
  const baseUrl = getCleanFirebaseUrl();
  if (!baseUrl) return;
  const tsRes = await fetchRemoteLastUpdated(baseUrl);
  if (!tsRes.ok) {
    markSyncError(tsRes.status, tsRes.error);
    return;
  }
  const localTs = Number(appState.lastUpdated) || 0;
  if (tsRes.value !== null && localTs > 0 && tsRes.value === localTs) {
    markSyncSuccess();
    lastCloudPullTime = Date.now();
    return;
  }

  const fullRes = await fetchJsonWithTimeout(`${baseUrl}/ekipaEloState.json?t=${Date.now()}`, 15000);
  if (!fullRes.ok) {
    markSyncError(fullRes.status, fullRes.error);
    return;
  }
  markSyncSuccess();
  lastCloudPullTime = Date.now();
  if (fullRes.data && Array.isArray(fullRes.data.members)) {
    appState = ensureCompleteStateStructure(fullRes.data);
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(appState));
  }
}

async function forcePullFromCloud() {
  const updated = await pullFromCloudIfNewer(false);
  if (!updated) {
    if (syncConsecutiveErrors > 0) {
      showToast('Nie udało się pobrać stanu z Firebase — sprawdź status połączenia.', 'error');
    } else {
      showToast('Masz już najnowszą wersję danych z bazy.', 'info');
    }
  }
}

async function loadState() {
  const baseUrl = getCleanFirebaseUrl();
  let firebaseConfirmedEmptyDb = false;
  loadedFromUnverifiedFallback = false;

  if (baseUrl) {
    const res = await fetchJsonWithTimeout(`${baseUrl}/ekipaEloState.json?t=${Date.now()}`, 15000);
    if (res.ok) {
      markSyncSuccess();
      lastCloudPullTime = Date.now();
      if (res.data && Array.isArray(res.data.members)) {
        const hadLegacyCloudKey = Boolean(res.data?.sharedConfig?.geminiKey);
        const hadLegacySpotify = Boolean(res.data?.spotifyWrapped2026);
        appState = ensureCompleteStateStructure(res.data);
        localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(appState));
        if (hadLegacyCloudKey || hadLegacySpotify) {
          await persistState();
        }
        return;
      } else if (res.data === null) {
        firebaseConfirmedEmptyDb = true;
      }
    } else {
      markSyncError(res.status, res.error);
      console.warn('Błąd odczytu z Firebase, używam kopii lokalnej:', res.status, res.error);
      showToast(`Nie udało się połączyć z bazą Firebase (HTTP ${res.status || 'sieć'}) — załadowano kopię lokalną.`, 'warn');
    }
  }

  const localRaw = localStorage.getItem(STORAGE_KEY_STATE);
  if (localRaw) {
    try {
      appState = ensureCompleteStateStructure(JSON.parse(localRaw));
      return;
    } catch (e) {}
  }
  appState = ensureCompleteStateStructure(JSON.parse(JSON.stringify(DEFAULT_STATE)));
  if (!baseUrl || firebaseConfirmedEmptyDb === true) {
    await persistState();
  } else {
    loadedFromUnverifiedFallback = true;
  }
}

async function persistState() {
  appState.lastUpdated = Date.now();
  invalidateSimulationCache();
  appState.sharedConfig = {
    model: appConfig.model || 'gemini-3.5-flash-lite',
    discordWebhookUrl: (appConfig.discordWebhookUrl || '').trim(),
    updatedAt: appConfig.updatedAt || Date.now()
  };
  localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(appState));
  const baseUrl = getCleanFirebaseUrl();
  if (baseUrl) {
    isSavingState = true;
    const ctrl = new AbortController();
    const timeoutId = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(`${baseUrl}/ekipaEloState.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(appState),
        cache: 'no-store',
        signal: ctrl.signal
      });
      if (!res.ok) {
        markSyncError(res.status, `HTTP ${res.status}`);
        if (isFirebaseLimitOrBlockStatus(res.status)) {
          showToast(`Przekroczony limit lub blokada bazy Firebase (HTTP ${res.status}) — zmiany zapisano tylko lokalnie.`, 'error');
        } else {
          showToast(`Błąd zapisu do Firebase (HTTP ${res.status}) – sprawdź adres URL i reguły bazy (.read/.write: true).`, 'error');
        }
        return;
      }
      markSyncSuccess();
      lastCloudPullTime = Date.now();
      loadedFromUnverifiedFallback = false;
    } catch (err) {
      const errMsg = err?.name === 'AbortError' ? 'Timeout (15000 ms)' : (err?.message || 'Błąd sieci');
      markSyncError(0, errMsg);
      console.error('Błąd zapisu do Firebase:', err);
      showToast('Błąd zapisu do Firebase (sieć/timeout) — zmiany zapisano lokalnie.', 'error');
    } finally {
      clearTimeout(timeoutId);
      isSavingState = false;
    }
  }
}

// ================= WSPÓLNY HELPER GEMINI API =================
let cachedWorkingModels = null;
let currentVisionAbortController = null;

async function resolveWorkingModel(apiKey, forceRefresh = false) {
  const preferred = (appConfig.model || 'gemini-3.5-flash-lite').trim();
  if (!forceRefresh && Array.isArray(cachedWorkingModels) && cachedWorkingModels.length > 0) {
    return [...new Set([preferred, ...cachedWorkingModels])].slice(0, 2);
  }
  try {
    const ctrl = new AbortController();
    const tId = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`, {
      signal: ctrl.signal
    });
    clearTimeout(tId);
    const data = await res.json();
    if (data.models && Array.isArray(data.models)) {
      const supported = data.models
        .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
        .map(m => m.name.replace(/^models\//, ''))
        .filter(name => !/(tts|embedding|aqa|imagen|veo|audio|learnlm|thinking|bisect|robotics|computer-use)/i.test(name));

      const liteModels = supported
        .filter(name => name.includes('flash-lite'))
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

      const standardFlashModels = supported
        .filter(name => name.includes('flash') && !name.includes('lite') && !name.includes('8b'))
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

      const prioritized = [
        ...(forceRefresh ? [] : (supported.includes(preferred) ? [preferred] : [])),
        ...liteModels,
        ...standardFlashModels
      ];

      if (prioritized.length > 0) {
        cachedWorkingModels = [...new Set(prioritized)].slice(0, 2);
        return cachedWorkingModels;
      }
    }
  } catch (e) {}
  return [...new Set([preferred, 'gemini-3.5-flash-lite', 'gemini-3.8-flash'])].slice(0, 2);
}

function extractTextFromGeminiData(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const nonThoughtParts = parts.filter(p => !p.thought && typeof p.text === 'string');
  if (nonThoughtParts.length > 0) {
    return nonThoughtParts.map(p => p.text).join('\n').trim();
  }
  return parts.map(p => p.text || '').join('\n').trim();
}

function parseJsonFromGeminiText(rawText) {
  const cleaned = (rawText || '').replace(/```json|```/gi, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    if (objMatch) return JSON.parse(objMatch[0]);
    if (arrMatch) return JSON.parse(arrMatch[0]);
    throw new Error('Model nie zwrócił poprawnego formatu JSON.');
  }
}

async function callGeminiWithFallback(apiKey, payload, statusElId = null, customAbortCtrl = null) {
  const candidates = await resolveWorkingModel(apiKey);
  let lastError = null;

  for (const modelName of candidates) {
    if (customAbortCtrl?.signal?.aborted) throw new Error('Przerwano przez użytkownika.');
    if (statusElId) {
      const statusEl = document.getElementById(statusElId);
      if (statusEl) statusEl.textContent = `Analiza przez ${modelName}...`;
    }

    const timeoutCtrl = new AbortController();
    const timeoutId = setTimeout(() => timeoutCtrl.abort(), 20000);
    const onUserAbort = () => timeoutCtrl.abort();
    if (customAbortCtrl) customAbortCtrl.signal.addEventListener('abort', onUserAbort, { once: true });

    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: timeoutCtrl.signal
      });
      clearTimeout(timeoutId);

      const data = await response.json();
      if (!data.error && data.candidates && data.candidates.length > 0) {
        appConfig.model = modelName;
        localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));
        updateConfigStatuses();
        return data;
      }
      lastError = data.error?.message || 'Brak odpowiedzi od modelu ' + modelName;
      const suggestedMatch = String(lastError).match(/models\/([a-zA-Z0-9._-]+)/);
      if (suggestedMatch && suggestedMatch[1] && !candidates.includes(suggestedMatch[1])) {
        candidates.push(suggestedMatch[1]);
      }
    } catch (err) {
      clearTimeout(timeoutId);
      if (customAbortCtrl?.signal?.aborted) throw new Error('Anulowano analizę zrzutu.');
      lastError = err.name === 'AbortError'
        ? `Przekroczono czas oczekiwania (20s) dla modelu ${modelName}`
        : err.message;
    } finally {
      if (customAbortCtrl) customAbortCtrl.signal.removeEventListener('abort', onUserAbort);
    }
  }
  throw new Error(lastError || 'Błąd połączenia z API Gemini.');
}

// ================= NAWIGACJA (7 CZYSTYCH SEKCJI) I KONFIGURACJA =================
function switchTab(tabName) {
  // Aliasy wsteczne dla starych linków/przycisków
  if (tabName === 'inventory') tabName = 'profile';
  else if (tabName === 'wrapped') { if (typeof openWrappedModal === 'function') openWrappedModal(); return; }
  else if (tabName === 'advent') tabName = 'events';
  else if (tabName === 'members') tabName = 'admin';

  if (tabName === 'admin' && !isAdminUnlocked) {
    openAdminPinModal(() => openAdminEditorModal('bets'));
    return;
  }

  ['dashboard', 'bets', 'league2v2', 'profile', 'events', 'config', 'admin'].forEach(t => {
    const tabEl = document.getElementById(`tab-${t}`);
    if (tabEl) tabEl.classList.toggle('hidden', t !== tabName);
    const btn = document.getElementById(`tabBtn-${t}`);
    if (!btn) return;
    if (t === 'config') {
      btn.className = t === tabName
        ? 'p-1.5 rounded-xl bg-zinc-100 text-zinc-950 border border-zinc-200 transition flex items-center justify-center'
        : 'p-1.5 rounded-xl bg-zinc-950/90 border border-zinc-800 text-zinc-400 hover:text-white transition flex items-center justify-center';
      return;
    }
    const hasBadge = (t === 'league2v2' || t === 'bets' || t === 'profile' || t === 'events' || t === 'admin');
    const hideAdmin = (t === 'admin' && !(typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked)) ? 'hidden ' : '';
    if (hasBadge) {
      btn.className = hideAdmin + (t === tabName
        ? 'px-3 py-1.5 rounded-lg text-xs font-semibold transition bg-zinc-100 text-zinc-950 flex items-center gap-1.5'
        : 'px-3 py-1.5 rounded-lg text-xs font-semibold transition text-zinc-400 hover:text-white flex items-center gap-1.5');
    } else {
      btn.className = t === tabName
        ? 'px-3 py-1.5 rounded-lg text-xs font-semibold transition bg-zinc-100 text-zinc-950'
        : 'px-3 py-1.5 rounded-lg text-xs font-semibold transition text-zinc-400 hover:text-white';
    }
  });
  currentActiveTab = tabName;
  if (tabName === 'config') {
    populateConfigInputs();
  } else if (tabName === 'admin') {
    populateAdminEditorFields();
  }
  renderAll();
}

function openConfigModal() {
  switchTab('config');
}

async function detectAvailableModels() {
  const key = document.getElementById('cfgGeminiKey').value.trim();
  if (!key) {
    showToast('Wpisz najpierw klucz Gemini API!', 'warn');
    return;
  }
  const status = document.getElementById('modelDetectStatus');
  status.classList.remove('hidden');
  status.textContent = 'Sprawdzanie dostępnych modeli...';
  try {
    const models = await resolveWorkingModel(key, true);
    document.getElementById('cfgGeminiModel').value = models[0];
    status.textContent = `Wybrano obsługiwany model: ${models[0]}`;
    status.className = 'text-[11px] text-emerald-400';
  } catch (e) {
    status.textContent = 'Błąd weryfikacji klucza.';
    status.className = 'text-[11px] text-rose-400';
  }
}

async function saveConfig() {
  const newKey = document.getElementById('cfgGeminiKey').value.trim();
  const newModel = document.getElementById('cfgGeminiModel').value.trim() || 'gemini-3.5-flash-lite';
  const newFb = document.getElementById('cfgFirebaseUrl').value.trim();
  const newDiscord = (document.getElementById('cfgDiscordWebhook')?.value || '').trim();

  appConfig.geminiKey = newKey;
  appConfig.model = newModel;
  appConfig.firebaseUrl = newFb;
  appConfig.discordWebhookUrl = newDiscord;
  appConfig.updatedAt = Date.now();
  cachedWorkingModels = null;

  localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));
  updateConfigStatuses();

  await ensureFreshStateBeforeWrite();
  appConfig.geminiKey = newKey;
  appConfig.model = newModel;
  appConfig.firebaseUrl = newFb;
  appConfig.discordWebhookUrl = newDiscord;
  appConfig.updatedAt = Date.now();
  localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));

  await persistState();
  renderAll();
  showToast('Zapisano ustawienia! Klucz Gemini API zapisano wyłącznie lokalnie w tej przeglądarce.', 'success');
}

function copyMagicLink() {
  const fb = document.getElementById('cfgFirebaseUrl').value.trim();
  if (!fb) {
    showToast('Wklej najpierw adres URL bazy Firebase!', 'warn');
    return;
  }
  const magicUrl = `${window.location.origin}${window.location.pathname}#fb=${encodeURIComponent(fb)}`;
  copyTextToClipboard(magicUrl, 'Skopiowano Magic-Link! Wyślij go znajomym.');
}

function exportDataJson() {
  const blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cwelo-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  showToast('Wyeksportowano plik JSON z bazą danych.', 'success');
}

// ================= PWA (ANDROID & APPLE iOS), POWIADOMIENIA I TRYB WIDŻETU =================
let swRegistration = null;

function initPwaAndServiceWorker() {
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').then(reg => {
      swRegistration = reg;
    }).catch(() => {});
  }
}

function updateNotificationBellUI() {
  const granted = ('Notification' in window) && Notification.permission === 'granted' && appConfig.notificationsEnabled;
  const cfgBtn = document.getElementById('cfgNotifBtn');
  if (cfgBtn) {
    cfgBtn.textContent = granted ? 'Powiadomienia: WŁ' : 'Powiadomienia: WYŁ';
    cfgBtn.className = granted
      ? 'px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold transition'
      : 'px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 font-bold transition';
  }
}

async function toggleBrowserNotifications() {
  if (!('Notification' in window)) {
    showToast('Na iPhonie najpierw dodaj stronę do Ekranu Początkowego (Udostępnij -> Do ekranu początkowego), aby odblokować powiadomienia Push iOS!', 'warn');
    return;
  }
  if (Notification.permission === 'denied') {
    showToast('Powiadomienia są zablokowane w ustawieniach przeglądarki – odblokuj je przy ikonie kłódki w pasku adresu.', 'error');
    return;
  }
  if (Notification.permission !== 'granted') {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      showToast('Nie przyznano zgody na powiadomienia.', 'warn');
      return;
    }
  }
  appConfig.notificationsEnabled = !appConfig.notificationsEnabled;
  localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(appConfig));
  updateNotificationBellUI();
  if (appConfig.notificationsEnabled) {
    sendLocalBrowserNotification('Powiadomienia cwELO aktywne!', 'Będziesz otrzymywać powiadomienia o nowych zakładach, rozliczeniach i meczach.');
    showToast('Włączono powiadomienia o zakładach i meczach!', 'success');
  } else {
    showToast('Wyłączono powiadomienia w tej przeglądarce.', 'info');
  }
}

function sendLocalBrowserNotification(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !appConfig.notificationsEnabled) return;
  try {
    if (swRegistration && swRegistration.showNotification) {
      swRegistration.showNotification(title, {
        body,
        icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' rx='20' fill='%2318181b'/><text y='.68em' x='50%' text-anchor='middle' font-family='sans-serif' font-weight='800' font-size='44' fill='%23f4f4f5'>cw</text></svg>",
        vibrate: [180, 80, 180]
      });
    } else {
      new Notification(title, { body });
    }
  } catch (e) {}
}

function checkStateDiffAndNotify(oldState, newState) {
  if (!oldState || !newState) return;
  try {
    const oldMktIds = new Set((oldState.markets || []).map(m => m.id));
    const newMarkets = (newState.markets || []).filter(m => !oldMktIds.has(m.id) && m.status === 'ACTIVE');
    if (newMarkets.length > 0) {
      const m = newMarkets[0];
      showToast(`Nowy zakład: ${m.title}`, 'warn');
      sendLocalBrowserNotification('Nowy Zakład w cwELO!', m.title);
    }

    const oldBetIds = new Set((oldState.bets || []).map(b => b.id));
    const newBets = (newState.bets || []).filter(b => !oldBetIds.has(b.id) && b.status === 'ACTIVE');
    if (newBets.length > 0) {
      const b = newBets[0];
      showToast(`Nowa pula: ${b.title}`, 'warn');
      sendLocalBrowserNotification('Nowa Pula Wieloosobowa!', `${b.title} (${b.stakes} PC)`);
    }

    const oldEvIds = new Set((oldState.events || []).map(e => e.id));
    const newEvents = (newState.events || []).filter(e => !oldEvIds.has(e.id));
    if (newEvents.length > 0) {
      const ev = newEvents[0];
      showToast(`Nowy wynik: ${ev.title}`, 'info');
      sendLocalBrowserNotification('Nowy wynik w Głównym Rankingu!', `${ev.title} — ${ev.comment || ''}`);
    }

    const oldFeedIds = new Set(((oldState.advent2026 && Array.isArray(oldState.advent2026.feed)) ? oldState.advent2026.feed : []).map(f => f && f.id));
    const newInvFeed = ((newState.advent2026 && Array.isArray(newState.advent2026.feed)) ? newState.advent2026.feed : [])
      .filter(f => f && f.id && !oldFeedIds.has(f.id) && ['OPENED', 'ADVENT_FRAME_24', 'CRATE_OPENED', 'LEADER_DAILY_CRATE', 'LEADER_WEEKLY_CRATE', 'SEASON_2V2_CRATES', 'EASTER_EGG_FRAME', 'BOUNTY_COMPLETED'].includes(f.action));
    if (newInvFeed.length > 0) {
      const fi = newInvFeed[0];
      const label = fi.action === 'CRATE_OPENED' ? 'otworzył skrzynkę'
        : (fi.action === 'OPENED' ? `otworzył okienko ${fi.day || ''}.12`
          : (fi.action === 'ADVENT_FRAME_24' ? 'ukończył kalendarz 24/24'
            : (fi.action === 'EASTER_EGG_FRAME' ? 'odblokował sekret'
              : (fi.action === 'BOUNTY_COMPLETED' ? 'ukończył bounty'
                : 'otrzymał nagrodę'))));
      showToast(`${fi.memberName} ${label}: ${fi.rewardName}`, fi.action === 'BOUNTY_COMPLETED' ? 'success' : 'info');
    }
  } catch (e) {}
}

async function sendDiscordWebhookNotification(title, description, colorInt = 0x6366f1) {
  const webhookUrl = (appConfig.discordWebhookUrl || appState?.sharedConfig?.discordWebhookUrl || '').trim();
  if (!webhookUrl || !webhookUrl.startsWith('https://discord.com/api/webhooks/')) return;
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'cwELO',
        embeds: [{
          title,
          description,
          color: colorInt,
          timestamp: new Date().toISOString()
        }]
      })
    });
  } catch (e) {}
}

function enterWidgetMode() {
  if (typeof closeWrappedModal === 'function') closeWrappedModal();
  isWidgetModeActive = true;
  startSyncPollingLoop();
  document.getElementById('androidWidgetOverlay')?.classList.remove('hidden');
  document.querySelector('header')?.classList.add('hidden');
  document.querySelector('main')?.classList.add('hidden');
  const simData = runChronologicalSimulation();
  renderWidgetView(simData.sortedLeaderboard);
}

function exitWidgetMode(e) {
  if (e) e.preventDefault();
  isWidgetModeActive = false;
  startSyncPollingLoop();
  document.getElementById('androidWidgetOverlay')?.classList.add('hidden');
  document.querySelector('header')?.classList.remove('hidden');
  document.querySelector('main')?.classList.remove('hidden');
  if (window.location.href.includes('widget=1')) {
    history.replaceState(null, '', window.location.pathname);
  }
}

function copyWidgetLink() {
  const fb = (document.getElementById('cfgFirebaseUrl')?.value || appConfig.firebaseUrl || '').trim();
  const fbParam = fb ? `&fb=${encodeURIComponent(fb)}` : '';
  const url = `${window.location.origin}${window.location.pathname}?widget=1${fbParam}#widget=1${fbParam}`;
  copyTextToClipboard(url, 'Skopiowano link Widżetu! Wklej go w aplikacji widżetu na Androidzie.');
}

function renderWidgetView(sortedLeaderboard) {
  const overlay = document.getElementById('androidWidgetOverlay');
  if (!overlay || overlay.classList.contains('hidden')) return;

  const activeMarkets = (appState.markets || []).filter(m => m.status === 'ACTIVE');
  const activeBets = (appState.bets || []).filter(b => b.status === 'ACTIVE');
  const totalOpen = activeMarkets.length + activeBets.length;

  const countEl = document.getElementById('widgetOpenBetsCount');
  if (countEl) countEl.textContent = totalOpen;

  const betsListEl = document.getElementById('widgetActiveBetsList');
  if (betsListEl) {
    const combined = [
      ...activeMarkets.map(m => ({ title: m.title, locked: isItemEffectivelyLocked(m) })),
      ...activeBets.map(b => ({ title: b.title, locked: isItemEffectivelyLocked(b) }))
    ].slice(0, 4);

    betsListEl.innerHTML = combined.length === 0
      ? `<div class="text-zinc-500 text-[10px]">Brak otwartych zakładów</div>`
      : combined.map(x => `
          <div class="flex items-center justify-between gap-2 bg-zinc-950/80 border border-zinc-800/80 rounded-lg px-2 py-1">
            <span class="truncate text-white font-medium">${escapeHtml(x.title)}</span>
            <span class="text-[9px] font-mono shrink-0 ${x.locked ? 'text-rose-400' : 'text-emerald-400'}">${x.locked ? 'Zamknięte' : 'Otwarte'}</span>
          </div>
        `).join('');
  }

  const mainEl = document.getElementById('widgetMainLeaderboard');
  if (mainEl) {
    mainEl.innerHTML = (sortedLeaderboard || []).slice(0, 6).map((r, i) => `
      <div class="flex items-center justify-between bg-zinc-950/70 rounded px-2 py-1">
        <span class="truncate text-white font-sans font-semibold">${i + 1}. ${escapeHtml(r.member.name)}</span>
        <span class="text-indigo-400 font-bold">${r.elo.toFixed(0)} PC</span>
      </div>
    `).join('');
  }

  const l2v2El = document.getElementById('widget2v2Leaderboard');
  if (l2v2El) {
    const sorted2v2 = Object.values(appState.league2v2?.players || {}).sort((a, b) => b.elo - a.elo).slice(0, 6);
    l2v2El.innerHTML = sorted2v2.map((p, i) => `
      <div class="flex items-center justify-between bg-zinc-950/70 rounded px-2 py-1">
        <span class="truncate text-white font-sans font-semibold">${i + 1}. ${escapeHtml(p.name)}</span>
        <span class="text-purple-300 font-bold">${Math.round(p.elo)}</span>
      </div>
    `).join('');
  }
}

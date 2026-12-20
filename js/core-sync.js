// ================= SYSTEM POWIADOMIEŃ TOAST I POTWIERDZEŃ MODALNYCH =================
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const colors = {
    info: 'bg-zinc-900/95 border-indigo-500/50 text-zinc-100',
    success: 'bg-emerald-950/95 border-emerald-500/50 text-emerald-200',
    error: 'bg-rose-950/95 border-rose-500/50 text-rose-200',
    warn: 'bg-amber-950/95 border-amber-500/50 text-amber-200'
  };
  const dotColors = { info: 'bg-zinc-400', success: 'bg-emerald-400', error: 'bg-rose-400', warn: 'bg-amber-400' };
  const el = document.createElement('div');
  el.className = `pointer-events-auto border rounded-lg px-3.5 py-2.5 shadow-xl flex items-start gap-2.5 text-xs sm:text-sm font-medium transition-all duration-300 ${colors[type] || colors.info}`;
  el.innerHTML = `<span class="w-2 h-2 rounded-full mt-1.5 shrink-0 ${dotColors[type] || dotColors.info}"></span><div class="flex-1 leading-snug">${escapeHtml(message)}</div>`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 300);
  }, 4200);
}

function askConfirmation(title, message, onConfirm) {
  const modal = document.getElementById('confirmDialogModal');
  document.getElementById('confirmDialogTitle').textContent = title;
  document.getElementById('confirmDialogMessage').textContent = message;
  modal.classList.remove('hidden');

  const cancelBtn = document.getElementById('confirmDialogCancelBtn');
  const okBtn = document.getElementById('confirmDialogOkBtn');

  const cleanup = () => {
    modal.classList.add('hidden');
    cancelBtn.onclick = null;
    okBtn.onclick = null;
  };

  cancelBtn.onclick = cleanup;
  okBtn.onclick = async () => {
    cleanup();
    await onConfirm();
  };
}

function copyTextToClipboard(text, successMsg = 'Skopiowano do schowka!') {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast(successMsg, 'success');
  } catch (err) {
    showToast('Nie udało się skopiować tekstu.', 'error');
  }
  document.body.removeChild(ta);
}

// ================= KATEGORIE I PARAMETRY SYSTEMU ELO =================
const CATEGORIES = {
  IRL_SPORT: {
    label: 'IRL Sport / Ruch',
    kFactor: 48,
    baseShield: 14,
    isIrl: true,
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
  },
  ONLINE_GAMING: {
    label: 'Online (LoL 2v2 / Gry)',
    kFactor: 28,
    baseShield: 5,
    isIrl: false,
    badge: 'bg-sky-500/20 text-sky-300 border-sky-500/30'
  },
  IRL_CHILL: {
    label: 'IRL Spotkanie / Planszówki',
    kFactor: 24,
    baseShield: 12,
    isIrl: true,
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30'
  },
  IRL_TRIP: {
    label: 'IRL Wyjazd / Duży Event',
    kFactor: 60,
    baseShield: 30,
    isIrl: true,
    badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30'
  },
  SEASON_2V2: {
    label: 'Transfer Sezonu Ligi 2v2',
    kFactor: 0,
    baseShield: 0,
    isIrl: false,
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
  },
  BET_ELO: {
    label: 'Zakład (Punkty Chwały)',
    kFactor: 0,
    baseShield: 0,
    isIrl: false,
    badge: 'bg-orange-500/20 text-orange-300 border-orange-500/40'
  },
  ADVENT_2026: {
    label: 'Kalendarz Adwentowy 2026',
    kFactor: 0,
    baseShield: 0,
    isIrl: false,
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
  },
  SPOTIFY_WRAPPED_2026: {
    label: 'Spotify Wrapped 2026',
    kFactor: 0,
    baseShield: 0,
    isIrl: false,
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  }
};

const ALIAS_MAP_2V2 = {
  "canc3r07": "Cancer", "cancer": "Cancer",
  "spicybob": "SPICYBob", "przypro": "Przypro",
  "jargolek": "Jargolek", "firstu": "Firstu",
  "dokti1337": "DokTi1337", "leryen": "Leryen"
};

const DEFAULT_MULTIPLIERS = {
  houseMargin: 18,
  creatorSportsMinBettors: 1,
  creatorOurBonusEnabled: true,
  creatorOurBonusMode: 'EXTRA_PCT',
  creatorOurBonusPct: 5,
  creatorOurBonusFlat: 5,
  creatorOurMinBettors: 3,
  creatorCommissionCapPc: 0,
  kFactor2v2: 32,
  season2v2TransferPct: 10,
  synergyBonusPct: 10,
  categories: {
    IRL_SPORT: { kFactor: 48, baseShield: 14 },
    ONLINE_GAMING: { kFactor: 28, baseShield: 5 },
    IRL_CHILL: { kFactor: 24, baseShield: 12 },
    IRL_TRIP: { kFactor: 60, baseShield: 30 }
  }
};
const START_ELO = 1000;
const STORAGE_KEY_STATE = 'ekipa_elo_unified_state_2026_v4';
const STORAGE_KEY_CFG = 'ekipa_elo_unified_cfg_2026_v4';
const AVATAR_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#a855f7', '#ef4444', '#14b8a6', '#84cc16'];

// Zintegrowany stan domyślny (zawiera członków ekipy powiązanych z nickami 2v2 oraz bieżący sezon Ligi Dwójek)
const DEFAULT_STATE = {
  members: [
    { id: 'm1', name: 'Tomek', role: 'Kapitan / Playmaker', alias2v2: 'Cancer', color: '#6366f1' },
    { id: 'm2', name: 'Michał', role: 'Król Orlika', alias2v2: 'Jargolek', color: '#10b981' },
    { id: 'm3', name: 'Kuba', role: 'Taktyk', alias2v2: 'SPICYBob', color: '#f59e0b' },
    { id: 'm4', name: 'Janek', role: 'Walczak (Zawsze Obecny)', alias2v2: 'Firstu', color: '#ec4899' },
    { id: 'm5', name: 'Piotrek', role: 'Snajper', alias2v2: 'DokTi1337', color: '#06b6d4' },
    { id: 'm6', name: 'Mateusz', role: 'Ekipowicz', alias2v2: 'Przypro', color: '#a855f7' }
  ],
  events: [
    {
      id: 'ev1',
      title: 'Piłka na Orliku 3v3 (10:7)',
      category: 'IRL_SPORT',
      mode: 'VERSUS',
      date: '2026-11-01',
      duration: 120,
      aiBonus: 2,
      winners: ['m1', 'm2', 'm4'],
      losers: ['m3', 'm5', 'm6'],
      comment: 'Sędzia AI: Zacięty mecz w 6 osób! Wygrani zgarniają pełną pulę ELO, a przegrani są chronieni Tarczą IRL.'
    },
    {
      id: 'ev3',
      title: 'Piłka na hali 2v2 (Dogrywka)',
      category: 'IRL_SPORT',
      mode: 'VERSUS',
      date: '2026-11-05',
      duration: 90,
      aiBonus: 3,
      winners: ['m1', 'm2'],
      losers: ['m4', 'm5'],
      comment: 'Sędzia AI: Janek przegrywa drugi mecz z rzędu, ale dzięki Tarczy Frekwencji IRL nadal ma ponad 1000 ELO!'
    },
    {
      id: 'ev4',
      title: 'Wspólne kręgle i pizza po meczu',
      category: 'IRL_CHILL',
      mode: 'COOP',
      date: '2026-11-07',
      duration: 180,
      aiBonus: 4,
      winners: ['m1', 'm2', 'm3', 'm4', 'm5'],
      losers: [],
      comment: 'Sędzia AI: Wydarzenie kooperacyjne – wszyscy obecni zgarniają Tarczę Aktywności IRL + bonus grupowy!'
    }
  ],
  bets: [],
  markets: [],
  multipliers: JSON.parse(JSON.stringify(DEFAULT_MULTIPLIERS)),
  league2v2: {
    seasonNumber: 1,
    players: {
      Cancer:    { name: "Cancer",    elo: 1116, w: 22, l: 14, form: ["W", "W", "W", "L", "L"], streak: 3 },
      Jargolek:  { name: "Jargolek",  elo: 1075, w: 26, l: 19, form: ["L", "L", "L", "W", "W"], streak: -3 },
      DokTi1337: { name: "DokTi1337", elo: 1002, w: 2,  l: 2,  form: ["W", "L", "W", "L"], streak: 0 },
      Firstu:    { name: "Firstu",    elo: 989,  w: 12, l: 14, form: ["W", "W", "W", "L", "L"], streak: 3 },
      SPICYBob:  { name: "SPICYBob",  elo: 971,  w: 22, l: 23, form: ["L", "L", "L", "L", "W"], streak: -4 },
      Leryen:    { name: "Leryen",    elo: 968,  w: 1,  l: 3,  form: ["L", "L", "W", "L"], streak: -2 },
      Przypro:   { name: "Przypro",   elo: 879,  w: 9,  l: 19, form: ["W", "L", "L", "L", "L"], streak: 1 }
    },
    records: {
      maxElo: { value: 1129, player: "Jargolek" },
      minElo: { value: 862,  player: "Przypro" },
      maxDmg: { value: 203679, player: "SPICYBob", champion: "Shyvana" },
      longestGame: { duration: "36:26", desc: "SPICYBob & Cancer vs Jargolek & Firstu" },
      maxWinStreak: { value: 8, player: "Jargolek" },
      maxLossStreak: { value: 6, player: "Przypro" }
    },
    lastMatchReport: null,
    currentSessionMatches: [],
    slides: [],
    history: []
  }
};

let appState = JSON.parse(JSON.stringify(DEFAULT_STATE));
let participantRoles = {};
let appConfig = { geminiKey: '', firebaseUrl: '', discordWebhookUrl: '', notificationsEnabled: false, model: 'gemini-3.5-flash-lite', myMemberId: '', theme: 'dark', wrappedAiMode: 'CONCISE' };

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
  document.getElementById('evDate').value = new Date().toISOString().split('T')[0];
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
  }
  initDefaultRoles();
  renderAll();

  startSyncPollingLoop();
  startDailyLeaderMidnightWatcher();

  // Natychmiastowe pobranie najnowszego stanu, gdy użytkownik wraca na kartę / odblokowuje telefon (z debounce SYNC_MIN_GAP_MS)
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
}

function ensureCompleteStateStructure(rawState) {
  const merged = rawState || {};
  if (!Array.isArray(merged.members)) {
    merged.members = JSON.parse(JSON.stringify(DEFAULT_STATE.members));
  } else {
    // Rozłączenie rankingów: usuwamy ewentualne konta utworzone automatycznie z samej tabeli 2v2 (m_2v2_*)
    merged.members = merged.members.filter(m => m && !String(m.id || '').startsWith('m_2v2_') && m.role !== 'Gracz Ligi 2v2');
  }
  if (!Array.isArray(merged.events)) merged.events = [];
  if (!Array.isArray(merged.bets)) merged.bets = [];

  if (!merged.badgeThresholds || typeof merged.badgeThresholds !== 'object') {
    merged.badgeThresholds = {};
  }
  merged.members.forEach(m => {
    if (!Array.isArray(m.pinnedBadges)) m.pinnedBadges = [];
  });

  merged.events.forEach(ev => {
    if (!Array.isArray(ev.winners)) ev.winners = [];
    if (!Array.isArray(ev.losers)) ev.losers = [];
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
  if (!merged.advent2026 || typeof merged.advent2026 !== 'object') {
    merged.advent2026 = { year: 2026, players: {}, feed: [] };
  } else {
    if (!merged.advent2026.players || typeof merged.advent2026.players !== 'object') merged.advent2026.players = {};
    if (!Array.isArray(merged.advent2026.feed)) merged.advent2026.feed = [];
    Object.entries(merged.advent2026.players).forEach(([pid, pRec]) => {
      if (!pRec || typeof pRec !== 'object') return;
      // Naprawa błędu Firebase (zamiana obiektu z kluczem "1" na tablicę [null, {...}] -> dawało 2/24 zamiast 1/24)
      const cleanOpened = {};
      const rawOpened = pRec.openedDays;
      if (Array.isArray(rawOpened)) {
        rawOpened.forEach((val, idx) => {
          if (val && typeof val === 'object' && idx >= 1 && idx <= 24) {
            cleanOpened['d' + idx] = val;
          }
        });
      } else if (rawOpened && typeof rawOpened === 'object') {
        Object.entries(rawOpened).forEach(([k, val]) => {
          if (!val || typeof val !== 'object') return;
          const num = parseInt(String(k).replace(/^d/i, ''), 10);
          if (num >= 1 && num <= 24) {
            cleanOpened['d' + num] = val;
          }
        });
      }
      pRec.openedDays = cleanOpened;

      // Migracja ekwipunku z kalendarza do niezależnego appState.inventories[pid]
      if (!Array.isArray(merged.inventories[pid])) merged.inventories[pid] = [];
      if (Array.isArray(pRec.inventory) && pRec.inventory.length > 0) {
        const existingIds = new Set(merged.inventories[pid].map(x => x && x.id));
        pRec.inventory.forEach(it => {
          if (it && it.id && !existingIds.has(it.id)) {
            merged.inventories[pid].push(it);
          }
        });
        pRec.inventory = [];
      }
    });
  }
  // Normalizacja ekwipunków i aktywnych ramek (wiele ramek na 1 gracza, maks. 1 założona)
  merged.members.forEach(m => {
    if (!m || !m.id) return;
    const pid = String(m.id);
    const rawInv = merged.inventories[pid];
    const arr = (rawInv && !Array.isArray(rawInv) && typeof rawInv === 'object')
      ? Object.values(rawInv).filter(it => it && typeof it === 'object')
      : (Array.isArray(rawInv) ? rawInv.filter(it => it && typeof it === 'object') : []);
    merged.inventories[pid] = arr;

    // Migracja starego duplikatu headphones_2026 -> headphones_wrapped_2026 oraz aktualizacja stylów znanych ramek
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
      if (it.type === 'FRAME' && typeof FRAME_DEFINITIONS !== 'undefined' && FRAME_DEFINITIONS[it.frameKey]) {
        const def = FRAME_DEFINITIONS[it.frameKey];
        it.styleClass = def.styleClass;
        it.accent = def.accent;
        if (['headphones_wrapped_2026', 'advent_gold_2026', 'season_podium_2026'].includes(it.frameKey)) {
          it.name = def.name;
          it.desc = def.desc;
        }
      }
      keptArr.push(it);
    });
    merged.inventories[pid] = keptArr;

    const frames = keptArr.filter(it => it.type === 'FRAME' && it.id);
    if (activeId && !frames.some(f => f.id === activeId)) {
      activeId = '';
    }
    if (!activeId) {
      const flagged = frames.find(f => f.equipped === true);
      if (flagged) activeId = flagged.id;
    }
    merged.equippedFrames[pid] = activeId;
    frames.forEach(f => {
      f.equipped = (f.id === activeId);
      f.used = false;
    });

    // Normalizacja szafy awatara (skin / shirt / pants)
    const cosmetics = arr.filter(it => it.type === 'COSMETIC' && it.id && ['skin', 'shirt', 'pants'].includes(it.slot));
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

  // Archiwizacja zamkniętego eventu Spotify Wrapped 2026: zamrożenie odznaki i zwycięzcy, usunięcie ciężkiego obiektu gry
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
    // Bezpieczeństwo: Klucz Gemini API jest przechowywany WYŁĄCZNIE lokalnie w przeglądarce (localStorage).
    // Usuwamy ewentualny stary klucz z obiektu stanu pobranego z bazy Firebase:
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
    if (!Array.isArray(merged.league2v2.history)) merged.league2v2.history = [];
    if (!Array.isArray(merged.league2v2.matchLog)) {
      merged.league2v2.matchLog = [];
      // Backfill z istniejącej historii obecnego sezonu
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
const APP_THEMES = [
  { id: 'dark',    name: 'Ciemny',   desc: 'Czytelny grafit',    bg: '#111318', card: '#181b22', accent: '#6366f1', meta: '#111318' },
  { id: 'light',   name: 'Jasny',    desc: 'Dzienny / Sport',    bg: '#f1f5f9', card: '#ffffff', accent: '#0f172a', meta: '#f1f5f9' },
  { id: 'ph',      name: 'PH',       desc: 'Czerń i pomarańcz',  bg: '#0b0b0b', card: '#171717', accent: '#ff9000', meta: '#000000' },
  { id: 'luna',    name: 'XP Luna',  desc: 'Windows XP 2001',    bg: '#245edb', card: '#ece9d8', accent: '#3d9e31', meta: '#0054e3' },
  { id: 'hextech', name: 'Hextech',  desc: 'Klient LoL / Złoto', bg: '#010a13', card: '#091428', accent: '#c8aa6e', meta: '#010a13' },
  { id: 'stadium', name: 'Stadion',  desc: 'Bukmacher / Murawa', bg: '#071912', card: '#0d261c', accent: '#ffdf1b', meta: '#064e3b' }
];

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
        const keepQuery = isWidgetModeActive ? '?widget=1': window.location.search;
        history.replaceState(null, '', window.location.pathname + keepQuery);
      }
    } catch (e) {}
  }

  const raw = localStorage.getItem(STORAGE_KEY_CFG);
  if (raw) {
    try { appConfig = { ...appConfig, ...JSON.parse(raw) }; } catch (e) {}
  }
  applyAppTheme(appConfig.theme || 'dark');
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
  if (!appConfig.myMemberId && appState.members.length > 0) {
    // Jeśli jeszcze nie wybrano, zostaw możliwość wyboru lub domyślnie pierwszego gracza
  }
  const optionsHtml = `<option value="">— Wybierz siebie —</option>` +
    appState.members.map(m => `<option value="${m.id}" ${appConfig.myMemberId === m.id ? 'selected': ''}>${escapeHtml(m.name)}</option>`).join('');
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
}

function updateConfigStatuses() {
  const dot = document.getElementById('syncStatusDot');
  const txt = document.getElementById('syncStatusText');
  const baseUrl = getCleanFirebaseUrl();
  if (baseUrl) {
    if (!(syncConsecutiveErrors > 0 && Date.now() < syncNextAllowedAt)) {
      dot.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
      txt.textContent = 'Połączono z Firebase (Live Sync: Ranking + Zakłady + 2v2)';
    }
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-amber-400';
    txt.textContent = 'Tryb lokalny (localStorage)';
  }

  const aiBadge = document.getElementById('aiModeBadge');
  if (aiBadge) {
    if (appConfig.geminiKey && appConfig.geminiKey.trim().length > 10) {
      aiBadge.textContent = `Aktywny: ${appConfig.model || 'gemini-2.5-flash'}`;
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
    txt.textContent = 'Połączono z Firebase (Live Sync: Ranking + Zakłady + 2v2)';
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

// Dwustopniowa synchronizacja: najpierw lekki timestamp lastUpdated.json (~13 B), pełny JSON dopiero przy zmianie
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
        if (localTs > 0 && tsRes.value === localTs) {
          return false;
        }
      } else {
        if ((Date.now() - lastFullFallbackPullAt) < SYNC_MISSING_TS_FALLBACK_MS) {
          return false;
        }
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
    if (remoteData === null || !Array.isArray(remoteData.members)) {
      return false;
    }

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
    // Synchronizuj sam znacznik lastUpdated, żeby nie pobierać pełnego JSON-a w kółko przy identycznej treści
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

// Wywoływane PRZED każdą zmianą danych przez użytkownika (najpierw sprawdza lekki lastUpdated.json)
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
          // Automatycznie wyczyść stary klucz API lub zarchiwizowany moduł Spotify z chmury Firebase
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



function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ================= WSPÓLNY HELPER GEMINI API (SZYBKI + TIMEOUT + OBSŁUGA THINKING) =================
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

      // Priorytet #1: Modele flash-lite (mają 500 darmowych zapytań RPD zamiast 20 RPD!)
      const liteModels = supported
        .filter(name => name.includes('flash-lite'))
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

      // Priorytet #2: Zwykłe modele flash (np. gemini-3.8-flash, gemini-2.5-flash)
      const standardFlashModels = supported
        .filter(name => name.includes('flash') && !name.includes('lite') && !name.includes('8b'))
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

      const prioritized = [
        ...(forceRefresh ? []: (supported.includes(preferred) ? [preferred]: [])),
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
  // W gemini-2.5-flash pierwszy element parts[] może być blokiem myślowym { thought: true, text: "..." },
  // dlatego łączymy wszystkie części niebędące czystym thought lub szukamy części z właściwym tekstem/JSON-em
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
    // Wyciągnij pierwszy obiekt { ... } lub tablicę [ ... ] z odpowiedzi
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
    if (customAbortCtrl?.signal?.aborted) {
      throw new Error('Przerwano przez użytkownika.');
    }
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
      if (customAbortCtrl?.signal?.aborted) {
        throw new Error('Anulowano analizę zrzutu.');
      }
      lastError = err.name === 'AbortError'
        ? `Przekroczono czas oczekiwania (20s) dla modelu ${modelName}`
       : err.message;
    } finally {
      if (customAbortCtrl) customAbortCtrl.signal.removeEventListener('abort', onUserAbort);
    }
  }
  throw new Error(lastError || 'Błąd połączenia z API Gemini.');
}



// ================= NAWIGACJA I KONFIGURACJA =================
function switchTab(tabName) {
  if (tabName === 'members') tabName = 'config';
  ['dashboard', 'bets', 'league2v2', 'inventory', 'advent', 'wrapped', 'config'].forEach(t => {
    const tabEl = document.getElementById(`tab-${t}`);
    if (tabEl) tabEl.classList.toggle('hidden', t !== tabName);
    const btn = document.getElementById(`tabBtn-${t}`);
    if (!btn) return;
    if (t === 'league2v2' || t === 'bets' || t === 'inventory' || t === 'advent') {
      btn.className = t === tabName
        ? 'px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition bg-zinc-100 text-zinc-950 flex items-center gap-1.5'
       : 'px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition text-zinc-400 hover:text-white flex items-center gap-1.5';
    } else {
      btn.className = t === tabName
        ? 'px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition bg-zinc-100 text-zinc-950'
       : 'px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition text-zinc-400 hover:text-white';
    }
  });
  currentActiveTab = tabName;
  if (tabName === 'config') {
    populateConfigInputs();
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

  // Pobierz najpierw najnowsze mecze/zakłady z bazy, ale zachowaj nowo wpisany klucz API i model!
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
  a.download = `cwelo-backup-${new Date().toISOString().slice(0,10)}.json`;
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
  const btn = document.getElementById('navNotifBtn');
  const icon = document.getElementById('navNotifIcon');
  if (!btn || !icon) return;
  const granted = ('Notification' in window) && Notification.permission === 'granted' && appConfig.notificationsEnabled;
  if (granted) {
    icon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
    btn.className = 'px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs text-amber-300 font-semibold transition flex items-center gap-1';
    btn.title = 'Powiadomienia są włączone';
  } else {
    icon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><line x1="2" x2="22" y1="2" y2="22"/></svg>';
    btn.className = 'px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-400 hover:text-zinc-100 transition flex items-center gap-1';
    btn.title = 'Włącz powiadomienia';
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
      const msg = `Nowy zakład: ${m.title}`;
      showToast(`${msg}`, 'warn');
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
      .filter(f => f && f.id && !oldFeedIds.has(f.id) && ['CRATE_OPENED', 'FRAME_EQUIPPED', 'COSMETIC_EQUIPPED', 'LEADER_DAILY_CRATE', 'LEADER_WEEKLY_CRATE', 'SEASON_2V2_CRATES', 'EASTER_EGG_FRAME'].includes(f.action));
    if (newInvFeed.length > 0) {
      const fi = newInvFeed[0];
      const label = fi.action === 'CRATE_OPENED' ? 'otworzył skrzynkę'
        : (fi.action === 'FRAME_EQUIPPED' ? 'założył ramkę'
          : (fi.action === 'COSMETIC_EQUIPPED' ? 'zmienił wygląd awatara'
            : (fi.action === 'EASTER_EGG_FRAME' ? 'odblokował sekret'
              : 'otrzymał nagrodę')));
      showToast(`${fi.memberName} ${label}: ${fi.rewardName}`, 'info');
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
  const fbParam = fb ? `&fb=${encodeURIComponent(fb)}`: '';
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
      ...activeMarkets.map(m => ({ title: m.title, tag: getEffectiveBetType(m) === 'SPORTS' ? '': '', locked: isItemEffectivelyLocked(m) })),
      ...activeBets.map(b => ({ title: b.title, tag: '', locked: isItemEffectivelyLocked(b) }))
    ].slice(0, 4);

    betsListEl.innerHTML = combined.length === 0
      ? `<div class="text-zinc-500 text-[10px]">Brak otwartych zakładów</div>`
     : combined.map(x => `
          <div class="flex items-center justify-between gap-2 bg-zinc-950/80 border border-zinc-800/80 rounded-lg px-2 py-1">
            <span class="truncate text-white font-medium">${x.tag} ${escapeHtml(x.title)}</span>
            <span class="text-[9px] font-mono shrink-0 ${x.locked ? 'text-rose-400': 'text-emerald-400'}">${x.locked ? '': 'Otwarte'}</span>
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



// ================= ARCHIWUM: SPOTIFY WRAPPED 2026 (ZAMROŻONA ODZNAKA & ZWYCIĘZCA) =================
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

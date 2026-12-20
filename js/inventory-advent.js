// ================= EKWIPUNEK GRACZA (NIEZALEŻNY OD EVENTÓW) & KALENDARZ ADWENTOWY 2026 =================
const ADVENT_REAL_REWARDS = [
  {
    id: 'freebet_20',
    type: 'FREEBET',
    tag: 'KUPON BEZ RYZYKA',
    name: 'Freebet (20 PC)',
    desc: 'Zakład bez ryzyka do 20 PC vs Krupier AI. W razie przegranej nie tracisz stawki (do 20 PC).',
    consumableInBets: true
  },
  {
    id: 'odds_boost_25',
    type: 'ODDS_BOOST',
    tag: 'DOPALACZ KURSU',
    name: 'Boost Kursu (+25%)',
    desc: 'Mnoży sam kurs wybranego zdarzenia vs Krupier AI ×1.25 przed wyliczeniem wygranej (np. kurs 1.60x rośnie do 2.00x — najmocniejszy na niskich i średnich kursach!).',
    consumableInBets: true
  },
  {
    id: 'double_win_2x',
    type: 'DOUBLE_WIN',
    charges: 2,
    tag: 'MNOŻNIK WYGRANEJ 2X',
    name: 'Mnożnik Wygranej (2x • 2 gry)',
    desc: 'Aktywuj z ekwipunku — działa na 2 najbliższe rozliczone mecze IRL/2v2 lub zakłady! Podwaja zdobyty zysk netto (×2 PC); przy porażce nie podwaja straty, ale zużywa 1 ładunek.',
    usableFromInventory: true
  },
  {
    id: 'leader_tax',
    type: 'LEADER_TAX',
    tag: 'PODATEK OD #1',
    name: 'Podatek od Lidera (5–10 PC)',
    desc: 'Użyj z ekwipunku, aby zabrać 5–10 PC aktualnemu Liderowi rankingu (#1; jeśli sam jesteś #1, podatek płaci Wicelider #2) i przelać je sobie!',
    usableFromInventory: true
  },
  {
    id: 'instant_pc_8',
    type: 'INSTANT_PC',
    value: 8,
    tag: 'BONUS PC',
    name: 'Zastrzyk Adwentowy (+8 PC)',
    desc: 'Natychmiastowe +8 Punktów Chwały (PC) dopisane bezpośrednio do Twojego konta w rankingu.'
  },
  {
    id: 'instant_pc_15',
    type: 'INSTANT_PC',
    value: 15,
    tag: 'RZADKI DROP',
    name: 'Złota Paka Mikołaja (+15 PC)',
    desc: 'Natychmiastowe +15 Punktów Chwały (PC) dopisane bezpośrednio do Twojego konta w rankingu!'
  }
];

const ADVENT_TALON_KB = {
  id: 'talon_kb',
  type: 'TALON_KB',
  tag: 'ZALEGŁY FANT (50/50)',
  name: 'Talon na kurwę i balon',
  desc: 'Legendarny talon z zaległego okienka. Odpal go z ekwipunku w dowolnym momencie — cała ekipa dostanie powiadomienie!',
  usableFromInventory: true
};

const FRAME_DEFINITIONS = {
  headphones_wrapped_2026: {
    frameKey: 'headphones_wrapped_2026',
    name: 'Ramka-Słuchawki (Wrapped 2026)',
    desc: 'Pulsująca ramka-słuchawki dla mistrza quizu Spotify Wrapped 2026.',
    accent: 'emerald',
    styleClass: 'spotify-headphones-avatar',
    badgeLabel: 'SŁUCHAWKI'
  },
  advent_gold_2026: {
    frameKey: 'advent_gold_2026',
    name: 'Ramka Świąteczna 2026',
    desc: 'Kolorowe, migające światełka dookoła profilu — nagroda za Kalendarz Adwentowy 2026 (24/24).',
    accent: 'amber',
    styleClass: 'advent-gold-avatar',
    badgeLabel: 'ŚWIĘTA'
  },
  season_podium_2026: {
    frameKey: 'season_podium_2026',
    name: 'Ramka Król 2026',
    desc: 'Złota korona z rokiem 2026 — nagroda dla Króla sezonu.',
    accent: 'amber',
    styleClass: 'frame-king',
    badgeLabel: 'KRÓL 2026',
    year: '2026'
  },
  event_month_indigo: {
    frameKey: 'event_month_indigo',
    name: 'Ramka Neon Indigo',
    desc: 'Ukryta ramka odblokowana za odkrycie sekretu w aplikacji.',
    accent: 'indigo',
    styleClass: 'frame-indigo',
    badgeLabel: 'NEON',
    secret: true
  },
  event_month_rose: {
    frameKey: 'event_month_rose',
    name: 'Ramka Karmazyn',
    desc: 'Ukryta ramka odblokowana za odkrycie sekretu w aplikacji.',
    accent: 'rose',
    styleClass: 'frame-rose',
    badgeLabel: 'KARMAZYN',
    secret: true
  }
};

const CRATE_COSMETIC_DROP_CHANCE = 0.10; // ~10% szansy na drop kosmetyku awatara ze skrzynki

const AVATAR_SLOT_LABELS = {
  skin: 'Kolor skóry',
  shirt: 'Koszulka',
  pants: 'Spodnie'
};

const AVATAR_COSMETICS_CATALOG = {
  // Kolory skóry (domyślnie biały ludzik #ffffff)
  skin_peach:  { cosmeticKey: 'skin_peach',  slot: 'skin',  name: 'Skóra: Jasna Brzoskwinia', desc: 'Naturalny jasny odcień skóry dla Twojego awatara.', color: '#f6c7a1', accentColor: '#d99f76' },
  skin_tan:    { cosmeticKey: 'skin_tan',    slot: 'skin',  name: 'Skóra: Opalona',           desc: 'Ciepły, opalony odcień skóry dla Twojego awatara.', color: '#d99b66', accentColor: '#b57644' },
  skin_brown:  { cosmeticKey: 'skin_brown',  slot: 'skin',  name: 'Skóra: Brązowa',           desc: 'Ciemniejszy brązowy odcień skóry dla awatara.',     color: '#8d5524', accentColor: '#663a15' },
  skin_dark:   { cosmeticKey: 'skin_dark',   slot: 'skin',  name: 'Skóra: Ciemny Heban',      desc: 'Głęboki ciemny kolor skóry dla Twojego awatara.',   color: '#4a2c1a', accentColor: '#2e190d' },
  skin_alien:  { cosmeticKey: 'skin_alien',  slot: 'skin',  name: 'Skóra: Zielony Kosmita',   desc: 'Rzadki odcień skóry prosto z kosmosu.',             color: '#4ade80', accentColor: '#16a34a' },
  skin_gold:   { cosmeticKey: 'skin_gold',   slot: 'skin',  name: 'Skóra: Złoty Posąg',       desc: 'Lśniący złoty kolor skóry dla awatara.',            color: '#fbbf24', accentColor: '#d97706' },

  // Koszulki (domyślnie biała #f4f4f5)
  shirt_black:   { cosmeticKey: 'shirt_black',   slot: 'shirt', name: 'Koszulka: Czarna Hoodie',         desc: 'Klasyczna czarna bluza dla Twojego ludzika.',   color: '#18181b', accentColor: '#3f3f46' },
  shirt_crimson: { cosmeticKey: 'shirt_crimson', slot: 'shirt', name: 'Koszulka: Czerwona',              desc: 'Sportowa czerwona koszulka dla awatara.',       color: '#dc2626', accentColor: '#991b1b' },
  shirt_royal:   { cosmeticKey: 'shirt_royal',   slot: 'shirt', name: 'Koszulka: Królewski Granat',      desc: 'Niebiesko-granatowa koszulka meczowa.',         color: '#2563eb', accentColor: '#1d4ed8' },
  shirt_emerald: { cosmeticKey: 'shirt_emerald', slot: 'shirt', name: 'Koszulka: Szmaragdowa',           desc: 'Intensywna zielona koszulka dla awatara.',      color: '#10b981', accentColor: '#047857' },
  shirt_purple:  { cosmeticKey: 'shirt_purple',  slot: 'shirt', name: 'Koszulka: Fioletowa',             desc: 'Stylowa fioletowa koszulka dla ludzika.',       color: '#9333ea', accentColor: '#6b21a8' },
  shirt_gold:    { cosmeticKey: 'shirt_gold',    slot: 'shirt', name: 'Koszulka: Złota Jersey',          desc: 'Złota koszulka mistrzowska.',                   color: '#f59e0b', accentColor: '#b45309' },
  shirt_pink:    { cosmeticKey: 'shirt_pink',    slot: 'shirt', name: 'Koszulka: Neon Róż',              desc: 'Wyrazista różowa koszulka dla awatara.',        color: '#ec4899', accentColor: '#be185d' },
  shirt_striped: { cosmeticKey: 'shirt_striped', slot: 'shirt', name: 'Koszulka: Pasiak Biało-Czerwony', desc: 'Klubowa koszulka w biało-czerwone pasy.',       color: '#ef4444', accentColor: '#ffffff', pattern: 'stripes' },

  // Spodnie (domyślnie białe #e4e4e7)
  pants_black:   { cosmeticKey: 'pants_black',   slot: 'pants', name: 'Spodnie: Czarne Joggery',   desc: 'Wygodne czarne joggery dla Twojego ludzika.',   color: '#18181b', accentColor: '#27272a' },
  pants_jeans:   { cosmeticKey: 'pants_jeans',   slot: 'pants', name: 'Spodnie: Niebieskie Jeansy',desc: 'Klasyczne denimowe jeansy.',                    color: '#1d4ed8', accentColor: '#1e3a8a' },
  pants_gray:    { cosmeticKey: 'pants_gray',    slot: 'pants', name: 'Spodnie: Szare Dresy',      desc: 'Luźne szare dresy na każde spotkanie.',         color: '#64748b', accentColor: '#475569' },
  pants_khaki:   { cosmeticKey: 'pants_khaki',   slot: 'pants', name: 'Spodnie: Bojówki Khaki',    desc: 'Terenowe spodnie w kolorze khaki.',             color: '#78716c', accentColor: '#57534e' },
  pants_red:     { cosmeticKey: 'pants_red',     slot: 'pants', name: 'Spodnie: Czerwone Szorty',  desc: 'Sportowe czerwone spodenki.',                   color: '#b91c1c', accentColor: '#7f1d1d' },
  pants_gold:    { cosmeticKey: 'pants_gold',    slot: 'pants', name: 'Spodnie: Złote',            desc: 'Ekskluzywne złote spodnie dla awatara.',        color: '#d97706', accentColor: '#92400e' },
  pants_emerald: { cosmeticKey: 'pants_emerald', slot: 'pants', name: 'Spodnie: Zielone Cargo',    desc: 'Ciemnozielone spodnie cargo.',                  color: '#047857', accentColor: '#064e3b' }
};

const CRATE_DEFINITIONS = {
  wrapped_2026: {
    crateId: 'wrapped_2026',
    name: 'Skrzynka Spotify Wrapped 2026',
    desc: 'Otwórz w Ekwipunku: losuje kartę zakładów (Freebet, Boost +25%, Mnożnik 2x, Podatek od Lidera), bonus +8 PC lub ok. 10% szansy na kosmetyk awatara (koszulka, spodnie, kolor skóry). Ramki są wyłącznie za eventy!'
  },
  monthly_event: {
    crateId: 'monthly_event',
    name: 'Skrzynka Wydarzenia Miesięcznego',
    desc: 'Bonusowa skrzynka — zawiera kartę specjalną, bonus PC lub ~10% szansy na ciuch/skórę dla awatara.'
  },
  advent_bonus: {
    crateId: 'advent_bonus',
    name: 'Bonusowa Skrzynka Adwentowa',
    desc: 'Dodatkowa skrzynka z puli kart i bonusów (+10% szansy na kosmetyk awatara).'
  },
  leader_weekly: {
    crateId: 'leader_weekly',
    name: 'Skrzynka Lidera (Tygodniowa)',
    desc: 'Cotygodniowa nagroda (Poniedziałek 00:00 PL) dla aktualnego #1 w Głównym Rankingu PC. Losuje kartę zakładów, bonus PC lub ~10% szansy na ciuch/skórę awatara.'
  },
  season_2v2_award: {
    crateId: 'season_2v2_award',
    name: 'Skrzynka Nagrody Sezonu 2v2',
    desc: 'Nagroda za rekord sezonu Ligi Dwójek 2v2 (Najdłuższa Seria / Max DMG / Max ELO). Losuje kartę, bonus PC lub ~10% szansy na kosmetyk awatara.'
  }
};

// Wagi losowania dla części użytkowej (90% dropów); ramki NIE dropią ze skrzynek (0%)
const CRATE_REWARD_POOLS = {
  wrapped_2026: [
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'freebet_20'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'odds_boost_25'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'double_win_2x'), weight: 20 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'leader_tax'), weight: 15 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_8'), tag: 'BONUS PC', weight: 15 }
  ],
  monthly_event: [
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'freebet_20'), weight: 22 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'odds_boost_25'), weight: 22 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'double_win_2x'), weight: 18 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'leader_tax'), weight: 14 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_8'), weight: 14 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_15'), weight: 10 }
  ],
  advent_bonus: ADVENT_REAL_REWARDS.map(r => ({ ...r, weight: r.id === 'instant_pc_15' ? 10 : 18 })),
  leader_weekly: [
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'freebet_20'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'odds_boost_25'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'double_win_2x'), weight: 20 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'leader_tax'), weight: 15 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_8'), tag: 'BONUS PC', weight: 15 }
  ],
  // Kompatybilność wsteczna dla skrzynek leader_daily wydanych przed v51.5
  leader_daily: [
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'freebet_20'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'odds_boost_25'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'double_win_2x'), weight: 20 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'leader_tax'), weight: 15 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_8'), tag: 'BONUS PC', weight: 15 }
  ],
  season_2v2_award: [
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'freebet_20'), weight: 22 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'odds_boost_25'), weight: 22 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'double_win_2x'), weight: 20 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'leader_tax'), weight: 14 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_8'), weight: 12 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_15'), weight: 10 }
  ]
};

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
    cfg.history.unshift({
      week: weekKey,
      date: todayStr,
      memberId: leader.id,
      memberName: leader.name,
      elo: Math.round(leaderRow.elo * 10) / 10,
      grantedAt: nowStamp,
      isTest: forceTest
    });
    cfg.history = cfg.history.slice(0, 30);

    pushInventoryFeedEntry(
      leader.id,
      leader.name,
      `Tygodniowa Skrzynka Lidera #1 (${weekKey})`,
      'LEADER_WEEKLY_CRATE'
    );

    await persistState();
    renderAll();
    if (!document.getElementById('adminEditorModal')?.classList.contains('hidden')) {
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

function renderFrameOverlaySvg(frameKey, isSquare = false, yearOverride = '') {
  if (!frameKey) return '';
  if (frameKey === 'advent_gold_2026') {
    const wire = isSquare
      ? `<rect x="0.5" y="0.5" width="63" height="63" rx="14" fill="none" stroke="#15803d" stroke-width="2.2" stroke-dasharray="5 3" opacity="0.9" />`
      : `<circle cx="32" cy="32" r="33" fill="none" stroke="#15803d" stroke-width="2.2" stroke-dasharray="5 3" opacity="0.9" />`;
    const colors = ['#ef4444', '#4ade80', '#facc15', '#38bdf8', '#f472b6', '#fb923c', '#ef4444', '#4ade80', '#facc15', '#38bdf8'];
    const coords = isSquare
      ? [[14, 0], [32, -1], [50, 0], [64, 15], [65, 34], [63, 52], [48, 64], [32, 65], [16, 64], [0, 48], [-1, 30], [0, 14]]
      : Array.from({ length: 10 }, (_, i) => {
          const ang = (i * 36 - 90) * Math.PI / 180;
          return [32 + 33.4 * Math.cos(ang), 32 + 33.4 * Math.sin(ang)];
        });
    const bulbs = coords.map(([cx, cy], idx) => {
      const col = colors[idx % colors.length];
      const cls = idx % 2 === 0 ? 'xmas-bulb-a' : 'xmas-bulb-b';
      const x = cx.toFixed(1);
      const y = cy.toFixed(1);
      return `<g class="${cls}" style="color:${col}">
        <circle cx="${x}" cy="${y}" r="5.6" fill="${col}" opacity="0.34" />
        <circle cx="${x}" cy="${y}" r="3.4" fill="${col}" stroke="#18181b" stroke-width="0.9" />
        <circle cx="${(cx - 0.9).toFixed(1)}" cy="${(cy - 0.9).toFixed(1)}" r="1.05" fill="#ffffff" opacity="0.9" />
      </g>`;
    }).join('');
    return `<svg viewBox="-10 -10 84 84" class="avatar-frame-overlay" aria-hidden="true">${wire}${bulbs}</svg>`;
  }

  if (frameKey === 'season_podium_2026') {
    const yr = escapeHtml(String(yearOverride || FRAME_DEFINITIONS.season_podium_2026?.year || '2026'));
    const crownTop = isSquare ? -11 : -12;
    return `<svg viewBox="-10 -10 84 84" class="avatar-frame-overlay" aria-hidden="true">
      <g transform="translate(0, ${crownTop})">
        <path d="M16 14 L13 1 L24 8 L32 -2 L40 8 L51 1 L48 14 Z" fill="#fbbf24" stroke="#78350f" stroke-width="2" stroke-linejoin="round" />
        <rect x="16" y="12.5" width="32" height="3.8" rx="1.6" fill="#f59e0b" stroke="#78350f" stroke-width="1.3" />
        <circle cx="32" cy="-2.2" r="2.3" fill="#ef4444" stroke="#78350f" stroke-width="0.9" />
        <circle cx="13" cy="0.8" r="2.0" fill="#38bdf8" stroke="#78350f" stroke-width="0.9" />
        <circle cx="51" cy="0.8" r="2.0" fill="#38bdf8" stroke="#78350f" stroke-width="0.9" />
        <circle cx="32" cy="8.5" r="2.0" fill="#fef08a" />
      </g>
      <rect x="10" y="54" width="44" height="15" rx="5.5" fill="#451a03" stroke="#fde047" stroke-width="1.8" />
      <text x="32" y="64.8" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-weight="900" font-size="10.8" fill="#fef08a" letter-spacing="0.4">${yr}</text>
    </svg>`;
  }

  if (frameKey === 'event_month_indigo') {
    const ring = isSquare
      ? `<rect x="-1" y="-1" width="66" height="66" rx="15" fill="none" stroke="#818cf8" stroke-width="1.6" stroke-dasharray="10 6" opacity="0.85" />`
      : `<circle cx="32" cy="32" r="33.5" fill="none" stroke="#818cf8" stroke-width="1.6" stroke-dasharray="10 6" opacity="0.85" />`;
    return `<svg viewBox="-10 -10 84 84" class="avatar-frame-overlay" aria-hidden="true">
      ${ring}
      <polygon points="32,-5 34.2,-1.2 38,0 34.2,1.2 32,5 29.8,1.2 26,0 29.8,-1.2" fill="#c7d2fe" />
      <polygon points="32,59 34.2,62.8 38,64 34.2,65.2 32,69 29.8,65.2 26,64 29.8,62.8" fill="#818cf8" />
    </svg>`;
  }

  if (frameKey === 'event_month_rose') {
    const ring = isSquare
      ? `<rect x="-1" y="-1" width="66" height="66" rx="15" fill="none" stroke="#fb7185" stroke-width="1.6" stroke-dasharray="8 5" opacity="0.85" />`
      : `<circle cx="32" cy="32" r="33.5" fill="none" stroke="#fb7185" stroke-width="1.6" stroke-dasharray="8 5" opacity="0.85" />`;
    return `<svg viewBox="-10 -10 84 84" class="avatar-frame-overlay" aria-hidden="true">
      ${ring}
      <polygon points="62,28 65.5,32 62,36 58.5,32" fill="#fda4af" stroke="#9f1239" stroke-width="0.9" />
      <polygon points="2,28 5.5,32 2,36 -1.5,32" fill="#fda4af" stroke="#9f1239" stroke-width="0.9" />
      <polygon points="32,-4.5 35.5,-0.5 32,3.5 28.5,-0.5" fill="#fb7185" stroke="#881337" stroke-width="0.9" />
    </svg>`;
  }

  return '';
}

function renderPlayerAvatarSvg(memberId, radiusClass = 'rounded-full', forcedFrameKey = null, yearOverride = '') {
  const loadout = getEquippedAvatarLoadout(memberId);
  const skinDef = loadout.skin ? (AVATAR_COSMETICS_CATALOG[loadout.skin.cosmeticKey] || loadout.skin) : null;
  const shirtDef = loadout.shirt ? (AVATAR_COSMETICS_CATALOG[loadout.shirt.cosmeticKey] || loadout.shirt) : null;
  const pantsDef = loadout.pants ? (AVATAR_COSMETICS_CATALOG[loadout.pants.cosmeticKey] || loadout.pants) : null;

  const skinCol = skinDef?.color || '#ffffff';
  const shirtCol = shirtDef?.color || '#f4f4f5';
  const pantsCol = pantsDef?.color || '#e4e4e7';
  const isStripedShirt = shirtDef?.pattern === 'stripes';

  const stripesMarkup = isStripedShirt
    ? `<rect x="20" y="31" width="24" height="3.2" fill="#ffffff" opacity="0.95" />
       <rect x="20" y="37.5" width="24" height="3.2" fill="#ffffff" opacity="0.95" />`
    : '';

  const activeMeta = forcedFrameKey === null ? getAvatarFrameRenderMeta(memberId) : null;
  const activeFrameKey = forcedFrameKey !== null ? forcedFrameKey : (activeMeta?.frameKey || '');
  const isSquare = String(radiusClass || '').includes('rounded-2xl') || String(radiusClass || '').includes('rounded-xl');
  const overlaySvg = renderFrameOverlaySvg(activeFrameKey, isSquare, yearOverride || activeMeta?.year || '');

  return `<svg viewBox="0 0 64 64" class="w-full h-full ${radiusClass} overflow-hidden block" aria-hidden="true">
    <rect x="0" y="0" width="64" height="64" fill="rgba(9,9,11,0.22)" />
    <circle cx="14.5" cy="40.5" r="3.4" fill="${skinCol}" stroke="#18181b" stroke-width="1.6" />
    <circle cx="49.5" cy="40.5" r="3.4" fill="${skinCol}" stroke="#18181b" stroke-width="1.6" />
    <path d="M21 43 H43 V59.5 C43 60.8 41.8 61.5 40.5 61.5 H35.5 C34.2 61.5 33.4 60.6 33.4 59.3 V51 H30.6 V59.3 C30.6 60.6 29.8 61.5 28.5 61.5 H23.5 C22.2 61.5 21 60.8 21 59.5 Z" fill="${pantsCol}" stroke="#18181b" stroke-width="1.8" stroke-linejoin="round" />
    <path d="M21 28.5 C21 26.8 22.8 26 25 26 H39 C41.2 26 43 26.8 43 28.5 L49 36.5 L44.2 39.5 L42.5 36.2 V44.5 H21.5 V36.2 L19.8 39.5 L15 36.5 Z" fill="${shirtCol}" stroke="#18181b" stroke-width="1.8" stroke-linejoin="round" />
    ${stripesMarkup}
    <circle cx="32" cy="16.5" r="9.2" fill="${skinCol}" stroke="#18181b" stroke-width="1.9" />
    <circle cx="28.8" cy="16.2" r="1.25" fill="#18181b" />
    <circle cx="35.2" cy="16.2" r="1.25" fill="#18181b" />
  </svg>${overlaySvg}`;
}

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

function handleAvatarPokeEasterEgg() {
  if (!currentProfileMemberId || !isMyOwnMemberProfile(currentProfileMemberId)) return;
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

function rollCrateRewardForMember(crateId, memberId) {
  // ~10% szansy na kosmetyk awatara (kolor skóry / koszulka / spodnie) — losowane z jeszcze nieposiadanych
  if (Math.random() < CRATE_COSMETIC_DROP_CHANCE) {
    const ownedKeys = new Set(getMemberCosmetics(memberId).map(c => c.cosmeticKey));
    const unownedBySlot = { skin: [], shirt: [], pants: [] };
    Object.values(AVATAR_COSMETICS_CATALOG).forEach(def => {
      if (!ownedKeys.has(def.cosmeticKey) && unownedBySlot[def.slot]) {
        unownedBySlot[def.slot].push(def);
      }
    });
    const availableSlots = ['skin', 'shirt', 'pants'].filter(s => unownedBySlot[s].length > 0);
    if (availableSlots.length > 0) {
      const pickedSlot = availableSlots[Math.floor(Math.random() * availableSlots.length)];
      const slotCandidates = unownedBySlot[pickedSlot];
      const pickedDef = slotCandidates[Math.floor(Math.random() * slotCandidates.length)];
      return {
        type: 'COSMETIC',
        slot: pickedDef.slot,
        cosmeticKey: pickedDef.cosmeticKey,
        tag: `RZADKI CIUCH / WYGLĄD (~10%) • ${AVATAR_SLOT_LABELS[pickedDef.slot].toUpperCase()}`,
        name: pickedDef.name,
        desc: pickedDef.desc
      };
    }
  }
  // 90% (lub fallback gdy gracz ma 100% szafy): losowanie ważone z puli użytkowej (ZERO ramek!)
  const pool = CRATE_REWARD_POOLS[crateId] || CRATE_REWARD_POOLS.wrapped_2026;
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

async function equipCosmeticForMember(memberId, itemId, fromProfile = false) {
  const targetMemberId = memberId || getAdventActiveMemberId();
  if (!assertOwnProfileForAvatarEdit(targetMemberId)) return;
  const member = (appState.members || []).find(m => m.id === targetMemberId);
  if (!member) return;

  await ensureFreshStateBeforeWrite();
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
  pushInventoryFeedEntry(targetMemberId, member.name, target.name, 'COSMETIC_EQUIPPED');

  await persistState();
  renderAll();
  if (fromProfile || currentProfileMemberId === targetMemberId) {
    renderPlayerProfileModalContent(targetMemberId);
  }
  showToast(`Założono „${target.name}” na awatar (${member.name})!`, 'success');
}

async function unequipCosmeticSlotForMember(memberId, slot, fromProfile = false) {
  const targetMemberId = memberId || getAdventActiveMemberId();
  if (!assertOwnProfileForAvatarEdit(targetMemberId)) return;
  const member = (appState.members || []).find(m => m.id === targetMemberId);
  if (!member || !['skin', 'shirt', 'pants'].includes(slot)) return;

  await ensureFreshStateBeforeWrite();
  getMemberCosmetics(targetMemberId, slot).forEach(c => {
    c.equipped = false;
    c.equippedAt = null;
  });
  const map = ensureAvatarLoadoutsMap();
  if (!map[targetMemberId] || typeof map[targetMemberId] !== 'object') {
    map[targetMemberId] = { skin: '', shirt: '', pants: '' };
  }
  map[targetMemberId][slot] = '';

  await persistState();
  renderAll();
  if (fromProfile || currentProfileMemberId === targetMemberId) {
    renderPlayerProfileModalContent(targetMemberId);
  }
  showToast(`Przywrócono domyślny biały element (${AVATAR_SLOT_LABELS[slot]}).`, 'info');
}

async function resetAvatarLoadoutForProfile() {
  const targetMemberId = currentProfileMemberId || getAdventActiveMemberId();
  if (!targetMemberId) return;
  if (!assertOwnProfileForAvatarEdit(targetMemberId)) return;
  await ensureFreshStateBeforeWrite();
  getMemberCosmetics(targetMemberId).forEach(c => {
    c.equipped = false;
    c.equippedAt = null;
  });
  ensureAvatarLoadoutsMap()[targetMemberId] = { skin: '', shirt: '', pants: '' };
  await persistState();
  renderAll();
  renderPlayerProfileModalContent(targetMemberId);
  showToast('Przywrócono domyślnego białego ludzika!', 'info');
}

function renderProfileWardrobeSection(member) {
  if (!member) return;
  const previewEl = document.getElementById('profWardrobePreviewAvatar');
  const summaryEl = document.getElementById('profWardrobeUnlockedSummary');
  const slotsEl = document.getElementById('profWardrobeSlotsContainer');
  const resetBtn = document.getElementById('profWardrobeResetBtn');
  const readonlyBadge = document.getElementById('profWardrobeReadonlyBadge');
  if (!previewEl || !slotsEl) return;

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

  const frameMeta = getAvatarFrameRenderMeta(member.id);
  previewEl.style.background = member.color || '#6366f1';
  previewEl.className = `w-20 h-20 rounded-2xl flex items-center justify-center shadow-xl ${frameMeta ? frameMeta.cssClasses : ''}`;
  previewEl.innerHTML = renderPlayerAvatarSvg(member.id, 'rounded-2xl');

  const ownedCosmetics = getMemberCosmetics(member.id);
  const totalCatalogCount = Object.keys(AVATAR_COSMETICS_CATALOG).length;
  if (summaryEl) {
    summaryEl.textContent = `Odblokowano: ${ownedCosmetics.length}/${totalCatalogCount}`;
  }

  const loadout = getEquippedAvatarLoadout(member.id);
  slotsEl.innerHTML = ['skin', 'shirt', 'pants'].map(slot => {
    const slotItems = ownedCosmetics.filter(c => c.slot === slot);
    const slotTotal = Object.values(AVATAR_COSMETICS_CATALOG).filter(d => d.slot === slot).length;
    const activeItem = loadout[slot];
    const isDefault = !activeItem;

    const defaultChip = canEdit
      ? `<button type="button" onclick="unequipCosmeticSlotForMember('${member.id}', '${slot}', true)" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition ${isDefault ? 'bg-zinc-100 text-zinc-950 border-white font-bold' : 'bg-zinc-950 text-zinc-300 border-zinc-700 hover:border-zinc-500'}">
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
          <button type="button" onclick="${isEq ? `unequipCosmeticSlotForMember('${member.id}', '${slot}', true)` : `equipCosmeticForMember('${member.id}', '${item.id}', true)`}" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition ${isEq ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400 ring-1 ring-emerald-400/50 font-bold' : 'bg-zinc-950 text-zinc-200 border-zinc-700 hover:border-indigo-400'}">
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
          <span class="font-mono text-[10px] text-zinc-500">${slotItems.length}/${slotTotal} ze skrzynek</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${defaultChip}
          ${ownedChips || '<span class="text-[11px] text-zinc-500 italic self-center ml-1">Brak dropów w tym slocie</span>'}
        </div>
      </div>
    `;
  }).join('');
}

let _invIdSeq = 0;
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
  const def = CRATE_DEFINITIONS[crateId] || CRATE_DEFINITIONS.advent_bonus;
  return {
    id: generateInventoryItemId(),
    type: 'CRATE',
    crateId: def.crateId,
    name: extra.name || def.name,
    desc: extra.desc || def.desc,
    source: source || 'Event',
    obtainedAt,
    used: false,
    usedAt: null,
    usedNote: '',
    ...(extra.grantKey ? { grantKey: extra.grantKey } : {})
  };
}

function createFrameInventoryItem(frameKey, source, obtainedAt = formatNowTimestamp(), extra = {}) {
  const def = FRAME_DEFINITIONS[frameKey] || FRAME_DEFINITIONS.season_podium_2026;
  return {
    id: generateInventoryItemId(),
    type: 'FRAME',
    frameKey: def.frameKey,
    name: extra.name || def.name,
    desc: extra.desc || def.desc,
    styleClass: def.styleClass,
    accent: def.accent,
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

async function equipFrameForMember(itemId) {
  const memberId = getAdventActiveMemberId();
  if (!assertOwnProfileForAvatarEdit(memberId)) return;
  const member = (appState.members || []).find(m => m.id === memberId);
  if (!member) return;

  await ensureFreshStateBeforeWrite();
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
  pushInventoryFeedEntry(memberId, member.name, target.name, 'FRAME_EQUIPPED');

  await persistState();
  renderAll();
  showToast(`Założono ramkę „${target.name}”!`, 'success');
}

async function unequipFrameForMember(itemId) {
  const memberId = getAdventActiveMemberId();
  if (!assertOwnProfileForAvatarEdit(memberId)) return;
  const member = (appState.members || []).find(m => m.id === memberId);
  if (!member) return;

  await ensureFreshStateBeforeWrite();
  const frames = getMemberFrames(memberId);
  const target = frames.find(f => f.id === itemId);
  if (!target) return;

  target.equipped = false;
  target.equippedAt = null;
  const eqMap = ensureEquippedFramesMap();
  if (eqMap[memberId] === itemId) eqMap[memberId] = '';
  pushInventoryFeedEntry(memberId, member.name, target.name, 'FRAME_UNEQUIPPED');

  await persistState();
  renderAll();
  showToast(`Zdjęto ramkę „${target.name}”.`, 'info');
}

function showCrateRevealAnimation(crateName, droppedReward) {
  const modal = document.getElementById('adventRevealModal');
  const dayBadge = document.getElementById('adventModalDayBadge');
  const headline = document.getElementById('adventModalHeadline');
  const tagEl = document.getElementById('adventModalRewardTag');
  const nameEl = document.getElementById('adventModalRewardName');
  const descEl = document.getElementById('adventModalRewardDesc');
  const closeBtn = document.getElementById('adventModalCloseBtn');
  if (!modal) return;
  if (adventRevealTimer) clearInterval(adventRevealTimer);

  dayBadge.textContent = String(crateName || 'SKRZYNKA').toUpperCase();
  headline.textContent = 'Otwieranie skrzynki z Ekwipunku...';
  closeBtn.disabled = true;
  closeBtn.classList.add('opacity-50');
  modal.classList.remove('hidden');

  const previewPool = ADVENT_REAL_REWARDS;
  let ticks = 0;
  adventRevealTimer = setInterval(() => {
    const sample = previewPool[ticks % previewPool.length];
    tagEl.textContent = 'LOSOWANIE...';
    nameEl.textContent = sample.name;
    descEl.textContent = 'Trwa otwieranie skrzynki...';
    ticks++;
    if (ticks >= 8) {
      clearInterval(adventRevealTimer);
      adventRevealTimer = null;
      headline.textContent = droppedReward.type === 'INSTANT_PC'
        ? 'Wylosowano bonus PC (dopisano do Rankingu):'
        : 'Wylosowana nagroda trafiła do Twojego Ekwipunku:';
      tagEl.textContent = droppedReward.tag || droppedReward.type;
      nameEl.textContent = droppedReward.name;
      descEl.textContent = droppedReward.desc || '';
      closeBtn.disabled = false;
      closeBtn.classList.remove('opacity-50');
    }
  }, 85);
}

async function openCrateFromInventory(itemId) {
  const memberId = getAdventActiveMemberId();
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

  const picked = rollCrateRewardForMember(crate.crateId, memberId);
  const nowStamp = formatNowTimestamp();

  // Zużywa wyłącznie ten jeden kliknięty egzemplarz skrzynki
  crate.used = true;
  crate.usedAt = nowStamp;
  crate.usedNote = `Wylosowano: ${picked.name}`;

  if (picked.type === 'INSTANT_PC') {
    const pts = Number(picked.value) || 8;
    appState.events.unshift({
      id: 'ev_crate_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      title: `${crate.name}: ${picked.name}`,
      category: 'ADVENT_2026',
      mode: 'ADVENT_TRANSFER',
      date: new Date().toISOString().split('T')[0],
      duration: 5,
      aiBonus: 0,
      winners: [memberId],
      losers: [],
      customDeltas: { [memberId]: pts },
      comment: `${member.name} otworzył skrzynkę „${crate.name}” i wylosował +${pts} PC!`
    });
  } else if (picked.type === 'COSMETIC') {
    const cosItem = createCosmeticInventoryItem(picked.cosmeticKey, `Drop: ${crate.name}`, nowStamp);
    if (cosItem) grantInventoryItemToMember(memberId, cosItem);
  } else {
    const initCharges = Number(picked.charges) || 0;
    grantInventoryItemToMember(memberId, {
      id: generateInventoryItemId(),
      type: picked.type,
      name: picked.name,
      desc: picked.desc,
      ...(initCharges > 0 ? { maxCharges: initCharges, chargesLeft: initCharges, chargeLogs: [] } : {}),
      source: `Drop: ${crate.name}`,
      obtainedAt: nowStamp,
      used: false,
      usedAt: null,
      usedNote: ''
    });
  }

  pushInventoryFeedEntry(memberId, member.name, `${crate.name} → ${picked.name}`, 'CRATE_OPENED');
  showCrateRevealAnimation(crate.name, picked);
  await persistState();
  renderAll();
  sendDiscordWebhookNotification(
    `Otwarta skrzynka w Ekwipunku`,
    `**${member.name}** otworzył **${crate.name}** i trafił: **${picked.name}**!`,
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

function ensureAdventPlayerRecord(memberId) {
  if (!appState.advent2026 || typeof appState.advent2026 !== 'object') {
    appState.advent2026 = { year: 2026, players: {}, feed: [] };
  }
  if (!appState.advent2026.players || typeof appState.advent2026.players !== 'object') {
    appState.advent2026.players = {};
  }
  if (!appState.advent2026.players[memberId]) {
    appState.advent2026.players[memberId] = { openedDays: {} };
  }
  const rec = appState.advent2026.players[memberId];
  const cleanOpened = {};
  if (Array.isArray(rec.openedDays)) {
    rec.openedDays.forEach((val, idx) => {
      if (val && typeof val === 'object' && idx >= 1 && idx <= 24) cleanOpened['d' + idx] = val;
    });
  } else if (rec.openedDays && typeof rec.openedDays === 'object') {
    Object.entries(rec.openedDays).forEach(([k, val]) => {
      if (!val || typeof val !== 'object') return;
      const num = parseInt(String(k).replace(/^d/i, ''), 10);
      if (num >= 1 && num <= 24) cleanOpened['d' + num] = val;
    });
  }
  rec.openedDays = cleanOpened;
  return rec;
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

function getAdventDayState(memberId, dayNum) {
  const rawOpened = appState.advent2026?.players?.[memberId]?.openedDays;
  const existing = rawOpened?.['d' + dayNum] || rawOpened?.[String(dayNum)];
  if (existing && typeof existing === 'object') {
    return { status: 'OPENED', openedInfo: existing };
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 11 = Grudzień
  const d = now.getDate();

  if (y < 2026 || (y === 2026 && m < 11)) {
    return { status: 'LOCKED' };
  }
  if (y === 2026 && m === 11) {
    if (dayNum > d) return { status: 'LOCKED' };
    if (dayNum === d) return { status: 'TODAY' };
    if (d - dayNum <= 2) return { status: 'OVERDUE' };
    return { status: 'EXPIRED' };
  }
  // Po grudniu 2026 wszystkie nieotwarte dni są wygasłe (>2 dni)
  return { status: 'EXPIRED' };
}

let adventRevealTimer = null;

async function openAdventDay(dayNum) {
  const memberId = getAdventActiveMemberId();
  const member = (appState.members || []).find(m => m.id === memberId);
  if (!member) {
    showToast('Wybierz najpierw swoją postać w górnym pasku ("Ja:")!', 'warn');
    return;
  }

  const dayState = getAdventDayState(memberId, dayNum);
  if (dayState.status === 'LOCKED') {
    showToast(`Okienko ${dayNum} grudnia jest jeszcze zamknięte!`, 'warn');
    return;
  }
  if (dayState.status === 'EXPIRED') {
    showToast(`Okienko ${dayNum} grudnia wygasło — zaległe dni można otwierać maksymalnie do 2 dni wstecz!`, 'error');
    return;
  }
  if (dayState.status === 'OPENED') {
    showToast(`Okienko ${dayNum} grudnia zostało już otwarte (${dayState.openedInfo.name}).`, 'info');
    return;
  }

  await ensureFreshStateBeforeWrite();
  const freshState = getAdventDayState(memberId, dayNum);
  if (freshState.status !== 'TODAY' && freshState.status !== 'OVERDUE') {
    renderAll();
    return;
  }

  const isOverdue = freshState.status === 'OVERDUE';
  let wonReward;
  if (isOverdue && Math.random() < 0.5) {
    wonReward = ADVENT_TALON_KB;
  } else {
    wonReward = ADVENT_REAL_REWARDS[Math.floor(Math.random() * ADVENT_REAL_REWARDS.length)];
  }

  const rec = ensureAdventPlayerRecord(memberId);
  const nowStamp = formatNowTimestamp();

  // Używamy klucza 'd' + dayNum, żeby Firebase Realtime Database nie zamieniał obiektu na tablicę z nullami!
  rec.openedDays['d' + dayNum] = {
    rewardId: wonReward.id,
    type: wonReward.type,
    name: wonReward.name,
    isOverdue,
    openedAt: nowStamp
  };

  if (wonReward.type === 'INSTANT_PC') {
    const pts = Number(wonReward.value) || 8;
    appState.events.unshift({
      id: 'ev_advent_' + Date.now() + '_' + dayNum,
      title: `Kalendarz 2026 (${dayNum}.12): ${wonReward.name}`,
      category: 'ADVENT_2026',
      mode: 'ADVENT_TRANSFER',
      date: new Date().toISOString().split('T')[0],
      duration: 5,
      aiBonus: 0,
      winners: [memberId],
      losers: [],
      customDeltas: { [memberId]: pts },
      comment: `${member.name} otworzył okienko #${dayNum}${isOverdue ? ' (zaległe)' : ''} i zgarnął +${pts} PC!`
    });
  } else {
    const inv = getPlayerInventory(memberId);
    const initCharges = Number(wonReward.charges) || 0;
    inv.unshift({
      id: 'inv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: wonReward.type,
      name: wonReward.name,
      desc: wonReward.desc,
      ...(initCharges > 0 ? { maxCharges: initCharges, chargesLeft: initCharges, chargeLogs: [] } : {}),
      source: `Kalendarz 2026 (${dayNum}.12)`,
      day: dayNum,
      isOverdue,
      obtainedAt: nowStamp,
      used: false,
      usedAt: null,
      usedNote: ''
    });
  }

  const totalOpenedNow = getOpenedAdventDaysCount(memberId);
  if (totalOpenedNow === 24) {
    if (!member.pinnedBadges?.includes('b_advent_2026')) {
      if (!Array.isArray(member.pinnedBadges)) member.pinnedBadges = [];
      if (member.pinnedBadges.length < 3) {
        member.pinnedBadges.push('b_advent_2026');
      }
    }
    const curInv = getPlayerInventory(memberId);
    if (!curInv.some(it => it && it.type === 'FRAME' && it.frameKey === 'advent_gold_2026')) {
      const goldFrame = createFrameInventoryItem('advent_gold_2026', 'Kalendarz 2026 (24/24)', nowStamp, { grantKey: 'advent_2026_gold_frame' });
      grantInventoryItemToMember(memberId, goldFrame);
      if (!getEquippedFrameForMember(memberId)) {
        goldFrame.equipped = true;
        goldFrame.equippedAt = nowStamp;
        ensureEquippedFramesMap()[memberId] = goldFrame.id;
      }
    }
  }

  appState.advent2026.feed.unshift({
    id: 'af_' + Date.now(),
    memberId,
    memberName: member.name,
    day: dayNum,
    isOverdue,
    rewardName: wonReward.name,
    action: 'OPENED',
    timestamp: nowStamp
  });
  appState.advent2026.feed = appState.advent2026.feed.slice(0, 60);

  showAdventRevealAnimation(dayNum, wonReward, isOverdue, totalOpenedNow === 24);
  await persistState();
  renderAll();

  if (totalOpenedNow === 24) {
    sendDiscordWebhookNotification(
      `24/24 Kalendarz Adwentowy 2026!`,
      `**${member.name}** otworzył wszystkie 24 okienka i odblokował **Złotą Obramówkę** oraz **Złotą Odznakę Kalendarz 2026**!`,
      0xfbbf24
    );
  }
}

function showAdventRevealAnimation(dayNum, wonReward, isOverdue, unlockedGoldFrame) {
  const modal = document.getElementById('adventRevealModal');
  const dayBadge = document.getElementById('adventModalDayBadge');
  const headline = document.getElementById('adventModalHeadline');
  const tagEl = document.getElementById('adventModalRewardTag');
  const nameEl = document.getElementById('adventModalRewardName');
  const descEl = document.getElementById('adventModalRewardDesc');
  const closeBtn = document.getElementById('adventModalCloseBtn');

  if (!modal) return;
  if (adventRevealTimer) clearInterval(adventRevealTimer);

  dayBadge.textContent = `${dayNum} GRUDNIA 2026 ${isOverdue ? '• ZALEGŁE (50/50)' : '• DZISIEJSZE (100%)'}`;
  headline.textContent = 'Otwieranie skrzynki adwentowej...';
  closeBtn.disabled = true;
  closeBtn.classList.add('opacity-50');
  modal.classList.remove('hidden');

  const poolPreview = [...ADVENT_REAL_REWARDS, ...(isOverdue ? [ADVENT_TALON_KB] : [])];
  let ticks = 0;
  adventRevealTimer = setInterval(() => {
    const sample = poolPreview[ticks % poolPreview.length];
    tagEl.textContent = 'LOSOWANIE...';
    nameEl.textContent = sample.name;
    descEl.textContent = 'Trwa otwieranie skrzynki...';
    ticks++;
    if (ticks >= 10) {
      clearInterval(adventRevealTimer);
      adventRevealTimer = null;
      headline.textContent = unlockedGoldFrame
        ? 'GRATULACJE! 24/24 — Odblokowano Złotą Obramówkę!'
        : 'Wylosowana nagroda ze skrzynki (trafia do Ekwipunku):';
      tagEl.textContent = wonReward.tag;
      nameEl.textContent = wonReward.name;
      descEl.textContent = wonReward.desc + (unlockedGoldFrame ? ' Dodatkowo odblokowałeś Złotą Obramówkę w tabeli i Złotą Odznakę 2026!' : '');
      closeBtn.disabled = false;
      closeBtn.classList.remove('opacity-50');
    }
  }, 95);
}

function closeAdventRevealModal() {
  if (adventRevealTimer) {
    clearInterval(adventRevealTimer);
    adventRevealTimer = null;
  }
  document.getElementById('adventRevealModal')?.classList.add('hidden');
}

function useAdventInventoryItem(itemId) {
  const memberId = getAdventActiveMemberId();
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
  const def = FRAME_DEFINITIONS[frame.frameKey] || {};
  const cls = def.styleClass || frame.styleClass || 'frame-amber';
  const bg = member?.color || '#3f3f46';
  return `<span class="w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${cls}" style="background:${bg}">${renderPlayerAvatarSvg(member?.id, 'rounded-full', frame.frameKey, frame.year || def.year || '')}</span>`;
}

function renderInventoryTab() {
  const memberId = getAdventActiveMemberId();
  const member = (appState.members || []).find(m => m.id === memberId);
  const playerSel = document.getElementById('inventoryPlayerSelect');
  if (playerSel) {
    playerSel.innerHTML = (appState.members || []).map(m =>
      `<option value="${m.id}" ${m.id === memberId ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
    ).join('');
  }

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
      invContainer.innerHTML = `<div class="bg-zinc-950/60 border border-zinc-800 rounded-xl p-5 text-center text-xs text-zinc-400">Twój ekwipunek jest pusty. Zdobądź skrzynki, ramki lub karty w Kalendarzu, Spotify Wrapped i innych wydarzeniach ekipy!</div>`;
    } else {
      const blocks = [];

      // 1. Skrzynki do otwarcia
      if (currentInventoryFilter === 'ALL' || currentInventoryFilter === 'CRATE') {
        const crateCards = unusedCrates.map(c => `
          <div class="bg-zinc-950/85 border border-amber-500/40 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div class="space-y-1 flex-1 min-w-[200px]">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">SKRZYNKA</span>
                <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">${escapeHtml(c.source || 'Event')}</span>
                <span class="text-xs sm:text-sm font-extrabold text-white">${escapeHtml(c.name)}</span>
              </div>
              <p class="text-[11px] text-zinc-400">${escapeHtml(c.desc || '')}</p>
            </div>
            <button type="button" onclick="openCrateFromInventory('${c.id}')" class="px-3.5 py-2 rounded-lg text-xs font-extrabold bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow transition shrink-0">
              Otwórz skrzynkę
            </button>
          </div>
        `).join('');
        blocks.push(`
          <div class="space-y-2">
            <div class="text-[11px] font-bold text-amber-300 uppercase tracking-wider">Skrzynki do otwarcia (${unusedCrates.length})</div>
            ${crateCards || '<div class="text-xs text-zinc-500 bg-zinc-950/40 border border-zinc-800/60 rounded-lg px-3 py-2">Brak zamkniętych skrzynek.</div>'}
          </div>
        `);
      }

      // 2. Ramki (kolekcja + aktywna)
      if (currentInventoryFilter === 'ALL' || currentInventoryFilter === 'FRAME') {
        const frameCards = frames.map(f => {
          const isEq = Boolean(equippedFrame && equippedFrame.id === f.id);
          return `
            <div class="bg-zinc-950/85 border ${isEq ? 'border-emerald-400/70 ring-1 ring-emerald-400/40' : 'border-zinc-800'} rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-3 flex-1 min-w-[210px]">
                ${renderFramePreviewChipHtml(f, member)}
                <div class="space-y-1 min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">Podgląd</span>
                    <span class="text-xs sm:text-sm font-extrabold text-white">${escapeHtml(f.name)}</span>
                    ${isEq ? '<span class="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">AKTYWNA</span>' : ''}
                  </div>
                  <p class="text-[11px] text-zinc-400">${escapeHtml(f.desc || '')}</p>
                  <div class="text-[10px] font-mono text-zinc-500">${escapeHtml(f.source || 'Event')}</div>
                </div>
              </div>
              <button type="button" onclick="${isEq ? `unequipFrameForMember('${f.id}')` : `equipFrameForMember('${f.id}')`}" class="px-3.5 py-2 rounded-lg text-xs font-extrabold transition shrink-0 ${isEq ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-600' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}">
                ${isEq ? 'Zdejmij' : 'Załóż'}
              </button>
            </div>
          `;
        }).join('');
        blocks.push(`
          <div class="space-y-2 ${blocks.length > 0 ? 'pt-3 border-t border-zinc-800/80' : ''}">
            <div class="text-[11px] font-bold text-emerald-300 uppercase tracking-wider">Ramki — kolekcja (${frames.length})${equippedFrame ? ` • Aktywna: ${escapeHtml(equippedFrame.name)}` : ''}</div>
            ${frameCards || '<div class="text-xs text-zinc-500 bg-zinc-950/40 border border-zinc-800/60 rounded-lg px-3 py-2">Brak odblokowanych ramek w Ekwipunku.</div>'}
          </div>
        `);
      }

      // 2B. Szafa / Kosmetyki awatara (kolor skóry, koszulka, spodnie)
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
                  <div class="text-[10px] font-mono text-zinc-500">${escapeHtml(c.source || 'Drop ze skrzynki')}</div>
                </div>
              </div>
              <button type="button" onclick="${isEq ? `unequipCosmeticSlotForMember('${memberId}', '${c.slot}', false)` : `equipCosmeticForMember('${memberId}', '${c.id}', false)`}" class="px-3.5 py-2 rounded-lg text-xs font-extrabold transition shrink-0 ${isEq ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-600' : 'bg-indigo-600 hover:bg-indigo-500 text-white'}">
                ${isEq ? 'Zdejmij' : 'Załóż'}
              </button>
            </div>
          `;
        }).join('');
        blocks.push(`
          <div class="space-y-2 ${blocks.length > 0 ? 'pt-3 border-t border-zinc-800/80' : ''}">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="text-[11px] font-bold text-indigo-300 uppercase tracking-wider">Szafa awatara — kolor skóry, koszulki, spodnie (${cosmetics.length})</div>
              <button type="button" onclick="openPlayerProfileModal('${memberId}')" class="text-[11px] text-indigo-300 hover:underline font-semibold">Podgląd ludzika w Profilu →</button>
            </div>
            ${cosCards || '<div class="text-xs text-zinc-500 bg-zinc-950/40 border border-zinc-800/60 rounded-lg px-3 py-2">Brak wydropionych ubrań/kolorów skóry (szansa ~10% przy otwieraniu skrzynki).</div>'}
          </div>
        `);
      }

      // 3. Karty i przedmioty (FREEBET, ODDS_BOOST, DOUBLE_WIN, LEADER_TAX, TALON_KB)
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
              <button type="button" onclick="useAdventInventoryItem('${it.id}')" class="px-3.5 py-2 rounded-lg text-xs font-extrabold transition shrink-0 ${btnCls}">
                ${btnLabel}
              </button>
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
          ${usedHistory.slice(0, 15).map(it => `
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

  // Prawa kolumna: Przegląd ekwipunku całej ekipy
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
      const talonCnt = mInv.filter(x => x.type === 'TALON_KB').length;

      const chips = [];
      if (eqFrame) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">Ramka: ${escapeHtml(FRAME_DEFINITIONS[eqFrame.frameKey]?.badgeLabel || 'ON')}</span>`);
      else if (framesCnt > 0) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">Ramki ×${framesCnt}</span>`);
      if (cratesCnt > 0) chips.push(`<span class="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">Skrzynki ×${cratesCnt}</span>`);
      if (cosCnt > 0) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">Szafa ×${cosCnt}</span>`);
      if (has2x) chips.push(`<span class="text-[10px] font-mono font-extrabold px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">2x (${getArmedDoubleWinChargesText(m.id)})</span>`);
      if (fbCnt > 0) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">FB ×${fbCnt}</span>`);
      if (boostCnt > 0) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">+25% ×${boostCnt}</span>`);
      if (taxCnt > 0) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">Podatek ×${taxCnt}</span>`);
      if (talonCnt > 0) chips.push(`<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-pink-500/15 text-pink-300 border border-pink-500/30">Talon ×${talonCnt}</span>`);

      return `
        <div class="bg-zinc-950/70 border border-zinc-800/80 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="font-bold text-white">${escapeHtml(m.name)}</span>
          <div class="flex flex-wrap items-center gap-1">
            ${chips.length > 0 ? chips.join('') : '<span class="text-[11px] text-zinc-500">Brak przedmiotów</span>'}
          </div>
        </div>
      `;
    }).join('');
  }

  // Prawa kolumna: Ostatnie użycia / otwarcia skrzynek w ekipie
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
      usedFeedEl.innerHTML = allUsed.slice(0, 15).map(u => `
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

function renderAdventCalendarTab() {
  const memberId = getAdventActiveMemberId();
  const playerSel = document.getElementById('adventPlayerSelect');
  if (playerSel) {
    playerSel.innerHTML = (appState.members || []).map(m =>
      `<option value="${m.id}" ${m.id === memberId ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
    ).join('');
  }

  const openedCount = getOpenedAdventDaysCount(memberId);
  const pct = Math.min(100, Math.round((openedCount / 24) * 100));

  const pill = document.getElementById('adventProgressPill');
  if (pill) pill.textContent = `${openedCount} / 24 dni`;
  const pctEl = document.getElementById('adventProgressPctText');
  if (pctEl) pctEl.textContent = `${pct}%`;
  const barFill = document.getElementById('adventProgressBarFill');
  if (barFill) barFill.style.width = `${pct}%`;
  const statusTxt = document.getElementById('adventProgressStatusText');
  if (statusTxt) {
    statusTxt.innerHTML = openedCount >= 24
      ? `<strong class="text-amber-300">Złota Obramówka i Złota Odznaka Kalendarz 2026 są AKTYWNE!</strong>`
      : `Otwórz wszystkie 24 dni, aby odblokować <strong>Złotą Obramówkę</strong> w tabeli i <strong>Złotą Odznakę 2026</strong>:`;
  }

  // Render 24 days grid
  const grid = document.getElementById('adventCalendarGrid');
  if (grid) {
    const cards = [];
    for (let day = 1; day <= 24; day++) {
      const st = getAdventDayState(memberId, day);
      if (st.status === 'OPENED') {
        const info = st.openedInfo || {};
        const isTalon = info.type === 'TALON_KB';
        cards.push(`
          <div class="rounded-xl p-3 border ${isTalon ? 'bg-pink-950/25 border-pink-500/40' : 'bg-zinc-900/90 border-amber-500/40'} flex flex-col justify-between gap-2 min-h-[108px]">
            <div class="flex items-center justify-between text-[11px] font-mono">
              <span class="font-extrabold text-amber-300">${day}.12</span>
              <span class="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">Otwarte</span>
            </div>
            <div class="text-xs font-bold text-white leading-snug">${escapeHtml(info.name || 'Odebrano')}</div>
            <div class="text-[10px] font-mono text-zinc-400 truncate">${escapeHtml((info.openedAt || '').slice(0, 16))}</div>
          </div>
        `);
      } else if (st.status === 'TODAY') {
        cards.push(`
          <button type="button" onclick="openAdventDay(${day})" class="text-left rounded-xl p-3 border-2 border-emerald-400 bg-emerald-950/30 hover:bg-emerald-900/40 transition flex flex-col justify-between gap-2 min-h-[108px] shadow-lg cursor-pointer group">
            <div class="flex items-center justify-between text-xs font-mono">
              <span class="text-base font-extrabold text-white">${day}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500 text-zinc-950 font-extrabold">DZIŚ</span>
            </div>
            <div class="text-xs font-extrabold text-emerald-300 group-hover:underline">Otwórz skrzynkę!</div>
            <div class="text-[10px] font-mono text-emerald-200/80">100% nagrody</div>
          </button>
        `);
      } else if (st.status === 'OVERDUE') {
        cards.push(`
          <button type="button" onclick="openAdventDay(${day})" class="text-left rounded-xl p-3 border border-dashed border-amber-400/70 bg-amber-950/20 hover:bg-amber-900/30 transition flex flex-col justify-between gap-2 min-h-[108px] cursor-pointer group">
            <div class="flex items-center justify-between text-xs font-mono">
              <span class="text-base font-extrabold text-amber-300">${day}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">50/50</span>
            </div>
            <div class="text-xs font-bold text-amber-200 group-hover:underline">Zaległe okienko</div>
            <div class="text-[10px] font-mono text-zinc-400">50% nagroda / 50% talon</div>
          </button>
        `);
      } else if (st.status === 'EXPIRED') {
        cards.push(`
          <div class="rounded-xl p-3 border border-rose-900/40 bg-rose-950/15 opacity-60 flex flex-col justify-between gap-2 min-h-[108px]" title="Zaległe dni można otwierać maksymalnie do 2 dni wstecz">
            <div class="flex items-center justify-between text-xs font-mono">
              <span class="text-base font-bold text-rose-400/80">${day}</span>
              <span class="text-[10px] px-1.5 py-0.2 rounded bg-rose-950/70 text-rose-300 border border-rose-800/50">Wygasłe</span>
            </div>
            <div class="text-xs font-semibold text-rose-300/80">Przepadło (&gt;2 dni)</div>
            <div class="text-[10px] font-mono text-zinc-500">${day}.12.2026</div>
          </div>
        `);
      } else {
        cards.push(`
          <div class="rounded-xl p-3 border border-zinc-800/80 bg-zinc-950/60 opacity-60 flex flex-col justify-between gap-2 min-h-[108px]">
            <div class="flex items-center justify-between text-xs font-mono">
              <span class="text-base font-bold text-zinc-500">${day}</span>
              <span class="text-[10px] text-zinc-500">Grudzień</span>
            </div>
            <div class="text-xs font-semibold text-zinc-500">Zamknięte</div>
            <div class="text-[10px] font-mono text-zinc-600">Od ${day}.12.2026</div>
          </div>
        `);
      }
    }
    grid.innerHTML = cards.join('');
  }

  // Render Crew Progress
  const crewEl = document.getElementById('adventCrewProgressList');
  if (crewEl) {
    const sortedCrew = [...(appState.members || [])].map(m => {
      const cnt = getOpenedAdventDaysCount(m.id);
      return { m, cnt };
    }).sort((a, b) => b.cnt - a.cnt);

    crewEl.innerHTML = sortedCrew.map(({ m, cnt }) => {
      const p = Math.min(100, Math.round((cnt / 24) * 100));
      const is24 = cnt >= 24;
      return `
        <div class="flex items-center gap-2.5 text-xs">
          <span class="w-24 truncate font-bold ${is24 ? 'text-amber-300' : 'text-zinc-200'}">${escapeHtml(m.name)}</span>
          <div class="flex-1 h-2 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
            <div class="${is24 ? 'bg-amber-400' : 'bg-emerald-500'} h-full rounded-full" style="width:${p}%"></div>
          </div>
          <span class="w-12 text-right font-mono font-bold ${is24 ? 'text-amber-300' : 'text-zinc-400'}">${cnt}/24</span>
        </div>
      `;
    }).join('');
  }

  // Render Live Feed
  const feedEl = document.getElementById('adventFeedList');
  if (feedEl) {
    const feed = appState.advent2026?.feed || [];
    if (feed.length === 0) {
      feedEl.innerHTML = `<div class="text-zinc-500 text-center py-4">Nikt jeszcze nie otworzył skrzynki adwentowej.</div>`;
    } else {
      feedEl.innerHTML = feed.slice(0, 20).map(item => `
        <div class="bg-zinc-950/70 border border-zinc-800/80 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
          <div>
            <strong class="text-white">${escapeHtml(item.memberName)}</strong>
            <span class="text-zinc-400">${item.action === 'USED' ? 'użył:' : (item.action === 'CRATE_OPENED' ? 'otworzył skrzynkę:' : (item.action === 'FRAME_EQUIPPED' ? 'założył ramkę:' : (item.action === 'FRAME_UNEQUIPPED' ? 'zdjął ramkę:' : (item.action === 'COSMETIC_EQUIPPED' ? 'założył ciuch:' : (item.action === 'LEADER_DAILY_CRATE' || item.action === 'LEADER_WEEKLY_CRATE' || item.action === 'SEASON_2V2_CRATES' ? 'otrzymał:' : (item.action === 'EASTER_EGG_FRAME' ? 'odblokował sekret:' : `otworzył ${item.day}.12:`))))))}</span>
            <span class="font-semibold ${item.action === 'USED' || item.action === 'CRATE_OPENED' ? 'text-amber-300' : 'text-emerald-300'}">${escapeHtml(item.rewardName)}</span>
          </div>
          <span class="text-[10px] font-mono text-zinc-500 shrink-0">${escapeHtml((item.timestamp || '').slice(0, 16))}</span>
        </div>
      `).join('');
    }
  }
}

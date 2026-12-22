// ================= KONFIGURACJA I STAŁE SYSTEMU cwELO (SEZON 2027) =================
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
    label: 'Event / Bonus Specjalny',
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
  },
  MONTHLY_EVENT_2027: {
    label: 'Event Miesiąca 2027',
    kFactor: 0,
    baseShield: 0,
    isIrl: false,
    badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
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
  organizerBaseBonus: 5,
  organizerPerExtraPlayer: 2,
  organizerBonusCap: 15,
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

const APP_THEMES = [
  { id: 'dark',    name: 'Ciemny',   desc: 'Czytelny grafit',    bg: '#111318', card: '#181b22', accent: '#6366f1', meta: '#111318' },
  { id: 'light',   name: 'Jasny',    desc: 'Dzienny / Sport',    bg: '#f1f5f9', card: '#ffffff', accent: '#0f172a', meta: '#f1f5f9' },
  { id: 'ph',      name: 'PH',       desc: 'Czerń i pomarańcz',  bg: '#0b0b0b', card: '#171717', accent: '#ff9000', meta: '#000000' },
  { id: 'luna',    name: 'XP Luna',  desc: 'Windows XP 2001',    bg: '#245edb', card: '#ece9d8', accent: '#3d9e31', meta: '#0054e3' },
  { id: 'hextech', name: 'Hextech',  desc: 'Klient LoL / Złoto', bg: '#010a13', card: '#091428', accent: '#c8aa6e', meta: '#010a13' },
  { id: 'stadium', name: 'Stadion',  desc: 'Bukmacher / Murawa', bg: '#071912', card: '#0d261c', accent: '#ffdf1b', meta: '#064e3b' }
];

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

// ================= PRESETY AWATARÓW SVG & TŁA (BEZ BASE64 W FIREBASE) =================
const AVATAR_PRESETS = [
  { id: 'character', label: 'Klasyczny' },
  { id: 'initials',  label: 'Z inicjałami' },
  { id: 'knight',    label: 'Rycerz' },
  { id: 'mage',      label: 'Mag' },
  { id: 'viking',    label: 'Wiking' },
  { id: 'ninja',     label: 'Ninja' },
  { id: 'cyber',     label: 'Cyber' },
  { id: 'king',      label: 'Król' },
  { id: 'robot',     label: 'Robot' },
  { id: 'astronaut', label: 'Astronauta' },
  { id: 'pirate',    label: 'Pirat' },
  { id: 'fox',       label: 'Lis' },
  { id: 'wolf',      label: 'Wilk' },
  { id: 'cat',       label: 'Kot' },
  { id: 'owl',       label: 'Sowa' }
];

const AVATAR_BG_STYLES = [
  { id: 'solid',        label: 'Kolor gracza', css: '' },
  { id: 'indigo_grad',  label: 'Indygo Noc',   css: 'linear-gradient(135deg, #4f46e5 0%, #1e1b4b 100%)' },
  { id: 'emerald_grad', label: 'Szmaragd',     css: 'linear-gradient(135deg, #10b981 0%, #064e3b 100%)' },
  { id: 'sunset_grad',  label: 'Zachód',       css: 'linear-gradient(135deg, #f59e0b 0%, #be123c 100%)' },
  { id: 'cyber_grad',   label: 'Cyber Neon',   css: 'linear-gradient(135deg, #06b6d4 0%, #7c3aed 100%)' },
  { id: 'gold_grad',    label: 'Złoto',        css: 'linear-gradient(135deg, #fbbf24 0%, #92400e 100%)' },
  { id: 'crimson_grad', label: 'Karmazyn',     css: 'linear-gradient(135deg, #e11d48 0%, #4c0519 100%)' },
  { id: 'slate_grad',   label: 'Grafit',       css: 'linear-gradient(135deg, #475569 0%, #0f172a 100%)' }
];

// ================= NAGRODY SEZONU 2027 & PULA 30 AUTOMATYCZNYCH WYZWAŃ BOUNTY =================
const SEASON_2027_AWARD_CATEGORIES = [
  { id: 'irl_king',       title: 'Król IRL',          accent: 'emerald', desc: 'Najwięcej zaliczonych spotkań na żywo (IRL)', metric: 'irlCount', unit: 'IRL' },
  { id: 'best_typer',     title: 'Najlepszy Typer',   accent: 'amber',   desc: 'Najwyższy dodatni bilans PC z zakładów', metric: 'betsEloNet', unit: 'PC' },
  { id: 'organizer_year', title: 'Organizator Roku',  accent: 'sky',     desc: 'Najwięcej zorganizowanych spotkań / bonusów gospodarza', metric: 'organizerCount', unit: 'org.' },
  { id: 'master_2v2',     title: 'Mistrz 2v2',        accent: 'purple',  desc: 'Najwyższe ELO w Lidze Dwójek 2v2', metric: 'elo2v2', unit: 'ELO' },
  { id: 'iron_veteran',   title: 'Żelazny Weteran',   accent: 'indigo',  desc: 'Najwięcej PC zdobytych z Tarczy Aktywności', metric: 'shieldEloNet', unit: 'PC' }
];

// 30 automatycznych, nieoczywistych i nietrywialnych wyzwań Bounty Hunt (trwają aż ktoś je ukończy; nagrody = skrzynki COMMON / RARE / EPIC)
const BOUNTY_CHALLENGES_POOL = [
  // --- COMMON (10 wyzwań -> Skrzynka COMMON) ---
  { id: 'c_irl_no_org_win',         tier: 'COMMON', cat: 'IRL',     title: 'Gość na gotowym',        desc: 'Wygraj mecz IRL Sport (VERSUS lub #1 w RANKING), który zorganizował inny gracz.', target: 1, unit: 'wygr.' },
  { id: 'c_ranking_podium_exact2',  tier: 'COMMON', cat: 'RANKING', title: 'Wiecznie drugi',         desc: 'Zajmij dokładnie 2. miejsce (bez remisu na 2.) w 2 wydarzeniach RANKING (min. 4 graczy).', target: 2, unit: 'razy' },
  { id: 'c_2v2_support_carry',      tier: 'COMMON', cat: '2V2',     title: 'Cichy bohater',          desc: 'Wygraj mecz 2v2, zadając mniej niż połowę DMG swojego partnera (DMG > 0).', target: 1, unit: 'mecz' },
  { id: 'c_2v2_top_dmg_loss',       tier: 'COMMON', cat: '2V2',     title: 'Elo Hell',               desc: 'Przegraj mecz 2v2, mając najwyższy DMG ze wszystkich 4 graczy na serwerze.', target: 1, unit: 'mecz' },
  { id: 'c_bet_parimutuel_solo',    tier: 'COMMON', cat: 'ZAKŁADY', title: 'Przeciw tłumowi',        desc: 'Wygraj zakład we Wspólnej Puli (min. 3 os.), gdzie po Twojej stronie była max. 1/3 obstawiających.', target: 1, unit: 'kupon' },
  { id: 'c_bet_two_in_row_170',     tier: 'COMMON', cat: 'ZAKŁADY', title: 'Równo po kursie',        desc: 'Traf 2 zakłady z rzędu vs Krupier AI po kursie bazowym min. 1.70x (bez Freebeta).', target: 2, unit: 'z rzędu' },
  { id: 'c_chill_king',             tier: 'COMMON', cat: 'IRL',     title: 'Król Stołu',             desc: 'Zajmij samodzielne 1. miejsce w IRL Chill (RANKING, min. 3 os.) lub wygraj pojedynek 1v1 w IRL Chill.', target: 1, unit: 'wygr.' },
  { id: 'c_online_revenge',         tier: 'COMMON', cat: 'MIX',     title: 'Rewanż za wtopę',        desc: 'Przegraj mecz VERSUS z jakimś rywalem, a potem pokonaj go w kolejnym meczu VERSUS.', target: 2, unit: 'krok' },
  { id: 'c_bet_creator_popular',    tier: 'COMMON', cat: 'ZAKŁADY', title: 'Hit kolejki',            desc: 'Stwórz zakład vs Krupier AI, na który zagrają min. 3 inni gracze i który zostanie rozliczony.', target: 1, unit: 'rynek' },
  { id: 'c_2v2_marathon_win',       tier: 'COMMON', cat: '2V2',     title: 'Szachy na Arenie',       desc: 'Wygraj mecz Ligi 2v2 trwający co najmniej 25:00 minut.', target: 1, unit: 'mecz' },

  // --- RARE (12 wyzwań -> Skrzynka RARE) ---
  { id: 'r_upset_main_50',          tier: 'RARE',   cat: 'VERSUS',  title: 'Zabójca faworyta',       desc: 'Wygraj mecz VERSUS, mając średnie PC drużyny o min. 50 PC niższe od rywali.', target: 1, unit: 'upset' },
  { id: 'r_ranking_clean_sweep',    tier: 'RARE',   cat: 'RANKING', title: 'Czarny koń',             desc: 'Zajmij samodzielne 1. miejsce w RANKING (min. 4 os.), startując spoza TOP 2 PC w tym meczu.', target: 1, unit: 'razy' },
  { id: 'r_2v2_underdog_delta',     tier: 'RARE',   cat: '2V2',     title: 'Cud w 2v2',              desc: 'Wygraj mecz Ligi 2v2, zgarniając za niego minimum +20 ELO.', target: 20, unit: 'ELO' },
  { id: 'r_2v2_champ_hattrick',     tier: 'RARE',   cat: '2V2',     title: 'Trzy różne twarze',      desc: 'Wygraj 3 mecze Ligi 2v2, w każdym grając innym bohaterem.', target: 3, unit: 'champ.' },
  { id: 'r_2v2_dmg_120k',           tier: 'RARE',   cat: '2V2',     title: 'Kanonada 120K',          desc: 'Wygraj mecz Ligi 2v2, wykręcając minimum 120 000 DMG w jednej grze.', target: 120000, unit: 'DMG' },
  { id: 'r_bet_underdog_280',       tier: 'RARE',   cat: 'ZAKŁADY', title: 'Szalony kupon',          desc: 'Traf zakład vs Krupier AI z kursem bazowym min. 2.80x (bez Boostu Kursu).', target: 1, unit: 'kupon' },
  { id: 'r_bet_double_hit_same_day',tier: 'RARE',   cat: 'ZAKŁADY', title: 'Dublet dnia',            desc: 'W jednej dacie traf min. 2 rozliczone zakłady z łącznym bilansem netto min. +40 PC tego dnia.', target: 40, unit: 'PC/dzień' },
  { id: 'r_irl_triple_cat',         tier: 'RARE',   cat: 'MIX',     title: 'Wszechstronny zawodnik', desc: 'Zalicz min. 3 różne kategorie (Sport/Chill/Online/Wyjazd) oraz 1 wygraną (VERSUS lub TOP 2 RANKING).', target: 4, unit: 'pkt' },
  { id: 'r_organizer_crowd',        tier: 'RARE',   cat: 'IRL',     title: 'Król Logistyki',         desc: 'Zorganizuj (pole Organizator) 2 wydarzenia po minimum 4 uczestników każde.', target: 2, unit: 'eventy' },
  { id: 'r_2v2_partner_switch',     tier: 'RARE',   cat: '2V2',     title: 'Chemia z każdym',        desc: 'Wygraj mecze Ligi 2v2 w parze z co najmniej 2 różnymi partnerami.', target: 2, unit: 'partner.' },
  { id: 'r_bet_creator_house_win',  tier: 'RARE',   cat: 'ZAKŁADY', title: 'Kasyno zawsze wygrywa',  desc: 'Zgarnij min. 8.0 PC prowizji twórcy z jednego rozliczonego zakładu (zweryfikowane kursy).', target: 8, unit: 'PC' },
  { id: 'r_bounce_back_2w',         tier: 'RARE',   cat: 'MIX',     title: 'Powrót z zaświatów',     desc: 'Po 2 porażkach z rzędu (mecze lub zakłady), odwróć los i wygraj 2 razy z rzędu.', target: 4, unit: 'krok' },

  // --- EPIC (8 wyzwań -> Skrzynka EPIC) ---
  { id: 'e_2v2_streak_4',           tier: 'EPIC',   cat: '2V2',     title: 'Niezniszczalny duet',    desc: 'Wygraj 4 mecze Ligi 2v2 z rzędu (bez porażki pomiędzy).', target: 4, unit: 'W' },
  { id: 'e_bet_streak_4',           tier: 'EPIC',   cat: 'ZAKŁADY', title: 'Cztery z rzędu',         desc: 'Traf 4 rozliczone zakłady z rzędu (zysk > 0 PC na każdym).', target: 4, unit: 'W' },
  { id: 'e_main_upset_100',         tier: 'EPIC',   cat: 'VERSUS',  title: 'Dawid i Goliat',         desc: 'Wygraj VERSUS przy stracie min. 100 śr. PC do rywali lub #1 w RANKING mając min. 100 PC straty do #1 w meczu.', target: 1, unit: 'upset' },
  { id: 'e_bet_sniper_profit_120',  tier: 'EPIC',   cat: 'ZAKŁADY', title: 'Rozbicie banku',         desc: 'Zrób łączny bilans netto +120 PC z zakładów (min. 3 trafione kupony, bez prowizji twórcy).', target: 120, unit: 'PC' },
  { id: 'e_2v2_dmg_160k',           tier: 'EPIC',   cat: '2V2',     title: 'Monolit obrażeń',        desc: 'Przekrocz 160 000 DMG w pojedynczym meczu Ligi 2v2 trwającym min. 15:00 min.', target: 160000, unit: 'DMG' },
  { id: 'e_iron_man_5',             tier: 'EPIC',   cat: 'MIX',     title: 'Piątka w ogniu',         desc: 'Rozegraj 5 wydarzeń (min. 2 IRL) i wygraj w co najmniej 3 z nich (VERSUS lub górna połowa RANKING).', target: 5, unit: 'gier' },
  { id: 'e_bet_underdog_380',       tier: 'EPIC',   cat: 'ZAKŁADY', title: 'Cudotwórca',             desc: 'Traf zakład vs Krupier AI po kursie bazowym min. 3.80x (bez Boostu Kursu).', target: 1, unit: 'kupon' },
  { id: 'e_climb_100_pc',           tier: 'EPIC',   cat: 'MIX',     title: 'Rakieta sezonu',         desc: 'Podnieś swój łączny wynik PC o minimum +100 PC od momentu pojawienia się tego wyzwania.', target: 100, unit: 'PC' }
];

// ================= PRZEDMIOTY, RAMKI, SZAFA I TIERY SKRZYŃ =================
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
    desc: 'Mnoży sam kurs wybranego zdarzenia vs Krupier AI ×1.25 przed wyliczeniem wygranej (np. kurs 1.60x rośnie do 2.00x).',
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
    id: 'instant_pc_5',
    type: 'INSTANT_PC',
    value: 5,
    tag: 'BONUS PC (COMMON)',
    name: 'Mały Zastrzyk (+5 PC)',
    desc: 'Natychmiastowe +5 Punktów Chwały (PC) dopisane do Twojego konta.'
  },
  {
    id: 'instant_pc_8',
    type: 'INSTANT_PC',
    value: 8,
    tag: 'BONUS PC',
    name: 'Zastrzyk Punktów (+8 PC)',
    desc: 'Natychmiastowe +8 Punktów Chwały (PC) dopisane bezpośrednio do Twojego konta w rankingu.'
  },
  {
    id: 'instant_pc_15',
    type: 'INSTANT_PC',
    value: 15,
    tag: 'RZADKI DROP (EPIC)',
    name: 'Złota Paka (+15 PC)',
    desc: 'Natychmiastowe +15 Punktów Chwały (PC) dopisane bezpośrednio do Twojego konta w rankingu!'
  },
  {
    id: 'instant_pc_25',
    type: 'INSTANT_PC',
    value: 25,
    tag: 'EPICKI DROP',
    name: 'Epicki Skarbiec (+25 PC)',
    desc: 'Potężny pakiet +25 Punktów Chwały (PC) ze skrzyni EPIC!'
  }
];

const ADVENT_TALON_KB = {
  id: 'talon_kb',
  type: 'TALON_KB',
  tag: 'ZALEGŁY FANT (50/50)',
  name: 'Talon na kurwę i balon',
  desc: 'Legendarny talon z archiwalnego okienka. Odpal go z ekwipunku w dowolnym momencie — cała ekipa dostanie powiadomienie!',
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
  season_podium_2027: {
    frameKey: 'season_podium_2027',
    name: 'Ramka Król 2027',
    desc: 'Złota korona z rokiem 2027 — nagroda dla Króla Sezonu 2027.',
    accent: 'amber',
    styleClass: 'frame-king',
    badgeLabel: 'KRÓL 2027',
    year: '2027'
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

const CRATE_COSMETIC_DROP_CHANCE = 0.10;

const AVATAR_SLOT_LABELS = {
  skin: 'Kolor skóry',
  shirt: 'Koszulka',
  pants: 'Spodnie'
};

const AVATAR_COSMETICS_CATALOG = {
  skin_peach:  { cosmeticKey: 'skin_peach',  slot: 'skin',  name: 'Skóra: Jasna Brzoskwinia', desc: 'Naturalny jasny odcień skóry dla Twojego awatara.', color: '#f6c7a1', accentColor: '#d99f76' },
  skin_tan:    { cosmeticKey: 'skin_tan',    slot: 'skin',  name: 'Skóra: Opalona',           desc: 'Ciepły, opalony odcień skóry dla Twojego awatara.', color: '#d99b66', accentColor: '#b57644' },
  skin_brown:  { cosmeticKey: 'skin_brown',  slot: 'skin',  name: 'Skóra: Brązowa',           desc: 'Ciemniejszy brązowy odcień skóry dla awatara.',     color: '#8d5524', accentColor: '#663a15' },
  skin_dark:   { cosmeticKey: 'skin_dark',   slot: 'skin',  name: 'Skóra: Ciemny Heban',      desc: 'Głęboki ciemny kolor skóry dla Twojego awatara.',   color: '#4a2c1a', accentColor: '#2e190d' },
  skin_alien:  { cosmeticKey: 'skin_alien',  slot: 'skin',  name: 'Skóra: Zielony Kosmita',   desc: 'Rzadki odcień skóry prosto z kosmosu.',             color: '#4ade80', accentColor: '#16a34a' },
  skin_gold:   { cosmeticKey: 'skin_gold',   slot: 'skin',  name: 'Skóra: Złoty Posąg',       desc: 'Lśniący złoty kolor skóry dla awatara.',            color: '#fbbf24', accentColor: '#d97706' },

  shirt_black:   { cosmeticKey: 'shirt_black',   slot: 'shirt', name: 'Koszulka: Czarna Hoodie',         desc: 'Klasyczna czarna bluza dla Twojego ludzika.',   color: '#18181b', accentColor: '#3f3f46' },
  shirt_crimson: { cosmeticKey: 'shirt_crimson', slot: 'shirt', name: 'Koszulka: Czerwona',              desc: 'Sportowa czerwona koszulka dla awatara.',       color: '#dc2626', accentColor: '#991b1b' },
  shirt_royal:   { cosmeticKey: 'shirt_royal',   slot: 'shirt', name: 'Koszulka: Królewski Granat',      desc: 'Niebiesko-granatowa koszulka meczowa.',         color: '#2563eb', accentColor: '#1d4ed8' },
  shirt_emerald: { cosmeticKey: 'shirt_emerald', slot: 'shirt', name: 'Koszulka: Szmaragdowa',           desc: 'Intensywna zielona koszulka dla awatara.',      color: '#10b981', accentColor: '#047857' },
  shirt_purple:  { cosmeticKey: 'shirt_purple',  slot: 'shirt', name: 'Koszulka: Fioletowa',             desc: 'Stylowa fioletowa koszulka dla ludzika.',       color: '#9333ea', accentColor: '#6b21a8' },
  shirt_gold:    { cosmeticKey: 'shirt_gold',    slot: 'shirt', name: 'Koszulka: Złota Jersey',          desc: 'Złota koszulka mistrzowska.',                   color: '#f59e0b', accentColor: '#b45309' },
  shirt_pink:    { cosmeticKey: 'shirt_pink',    slot: 'shirt', name: 'Koszulka: Neon Róż',              desc: 'Wyrazista różowa koszulka dla awatara.',        color: '#ec4899', accentColor: '#be185d' },
  shirt_striped: { cosmeticKey: 'shirt_striped', slot: 'shirt', name: 'Koszulka: Pasiak Biało-Czerwony', desc: 'Klubowa koszulka w biało-czerwone pasy.',       color: '#ef4444', accentColor: '#ffffff', pattern: 'stripes' },

  pants_black:   { cosmeticKey: 'pants_black',   slot: 'pants', name: 'Spodnie: Czarne Joggery',   desc: 'Wygodne czarne joggery dla Twojego ludzika.',   color: '#18181b', accentColor: '#27272a' },
  pants_jeans:   { cosmeticKey: 'pants_jeans',   slot: 'pants', name: 'Spodnie: Niebieskie Jeansy',desc: 'Klasyczne denimowe jeansy.',                    color: '#1d4ed8', accentColor: '#1e3a8a' },
  pants_gray:    { cosmeticKey: 'pants_gray',    slot: 'pants', name: 'Spodnie: Szare Dresy',      desc: 'Luźne szare dresy na każde spotkanie.',         color: '#64748b', accentColor: '#475569' },
  pants_khaki:   { cosmeticKey: 'pants_khaki',   slot: 'pants', name: 'Spodnie: Bojówki Khaki',    desc: 'Terenowe spodnie w kolorze khaki.',             color: '#78716c', accentColor: '#57534e' },
  pants_red:     { cosmeticKey: 'pants_red',     slot: 'pants', name: 'Spodnie: Czerwone Szorty',  desc: 'Sportowe czerwone spodenki.',                   color: '#b91c1c', accentColor: '#7f1d1d' },
  pants_gold:    { cosmeticKey: 'pants_gold',    slot: 'pants', name: 'Spodnie: Złote',            desc: 'Ekskluzywne złote spodnie dla awatara.',        color: '#d97706', accentColor: '#92400e' },
  pants_emerald: { cosmeticKey: 'pants_emerald', slot: 'pants', name: 'Spodnie: Zielone Cargo',    desc: 'Ciemnozielone spodnie cargo.',                  color: '#047857', accentColor: '#064e3b' }
};

const CRATE_TIERS = {
  COMMON: {
    id: 'COMMON',
    label: 'COMMON',
    badgeCls: 'bg-zinc-700/70 text-zinc-200 border-zinc-500/60',
    cardBorder: 'border-zinc-600/50',
    desc: 'Małe pakiety PC (+5 / +8) oraz podstawowe karty (Freebet, Boost +25%). Brak kar i ramek.'
  },
  RARE: {
    id: 'RARE',
    label: 'RARE',
    badgeCls: 'bg-sky-500/20 text-sky-300 border-sky-500/45',
    cardBorder: 'border-sky-500/45',
    desc: 'Mocniejsze karty: Mnożnik 2x (25%), Boost +25% (25%), Podatek od Lidera (20%), Freebet (20%) oraz 10% szansy na Skrzynkę COSMETIC.'
  },
  EPIC: {
    id: 'EPIC',
    label: 'EPIC',
    badgeCls: 'bg-purple-500/20 text-purple-300 border-purple-500/45',
    cardBorder: 'border-purple-500/45',
    desc: 'Duże pakiety PC (+15 / +25 PC) oraz topowe karty użytkowe. Zero ramek.'
  },
  COSMETIC: {
    id: 'COSMETIC',
    label: 'COSMETIC',
    badgeCls: 'bg-pink-500/20 text-pink-300 border-pink-500/45',
    cardBorder: 'border-pink-500/45',
    desc: '0 PC — wyłącznie ubrania i kolory skóry do szafy awatara (bez ramek i bez duplikatów).'
  },
  YEAR_END_CHAOS: {
    id: 'YEAR_END_CHAOS',
    label: 'CHAOS',
    badgeCls: 'bg-amber-500/25 text-amber-300 border-amber-400/60',
    cardBorder: 'border-amber-400/60',
    desc: 'Okno końcoworoczne (włączane przez Admina + próg aktywności). Kontrolowany catch-up bez zerowania tabeli.'
  }
};

const CRATE_DEFINITIONS = {
  crate_common: {
    crateId: 'crate_common',
    tier: 'COMMON',
    name: 'Skrzynka COMMON',
    desc: 'Małe PC (+5 / +8) i podstawowe karty (Freebet 20 PC, Boost +25%). Brak kar i brak ramek.'
  },
  crate_rare: {
    crateId: 'crate_rare',
    tier: 'RARE',
    name: 'Skrzynka RARE',
    desc: 'Karty użytkowe (Mnożnik 2x, Boost +25%, Podatek od Lidera, Freebet) oraz 10% szansy na zamkniętą Skrzynkę COSMETIC (0 PC).'
  },
  crate_epic: {
    crateId: 'crate_epic',
    tier: 'EPIC',
    name: 'Skrzynka EPIC',
    desc: 'Duże pakiety PC (+15 / +25 PC) oraz rzadkie karty (Mnożnik 2x, Podatek od Lidera). Zero ramek.'
  },
  crate_cosmetic: {
    crateId: 'crate_cosmetic',
    tier: 'COSMETIC',
    name: 'Skrzynka COSMETIC (0 PC)',
    desc: 'Wyłącznie ciuchy i kolory skóry dla awatara bez duplikatów (0 PC). Ramki tylko za eventy.'
  },
  crate_chaos: {
    crateId: 'crate_chaos',
    tier: 'YEAR_END_CHAOS',
    name: 'Skrzynka YEAR-END CHAOS',
    desc: 'Dostępna w oknie końcoworocznym dla aktywnych graczy: kontrolowane bonusy catch-up bez zerowania tabeli.'
  },
  // Kompatybilność wsteczna z istniejącymi skrzynkami w Firebase:
  leader_weekly: {
    crateId: 'leader_weekly',
    tier: 'RARE',
    name: 'Skrzynka Lidera (Tygodniowa)',
    desc: 'Cotygodniowa nagroda (Poniedziałek 00:00 PL) dla aktualnego #1 w Głównym Rankingu PC.'
  },
  season_2v2_award: {
    crateId: 'season_2v2_award',
    tier: 'RARE',
    name: 'Skrzynka Nagrody Sezonu 2v2',
    desc: 'Nagroda za rekord sezonu Ligi Dwójek 2v2 (Najdłuższa Seria / Max DMG / Max ELO).'
  },
  monthly_event: {
    crateId: 'monthly_event',
    tier: 'EPIC',
    name: 'Skrzynka Eventu Miesiąca',
    desc: 'Skrzynka z puli EPIC za udział lub podium w Evencie Miesiąca.'
  },
  wrapped_2026: {
    crateId: 'wrapped_2026',
    tier: 'COMMON',
    name: 'Skrzynka Spotify Wrapped 2026',
    desc: 'Archiwalna skrzynka z eventu 2026 (pula użytkowa COMMON, bez ramek).'
  },
  advent_bonus: {
    crateId: 'advent_bonus',
    tier: 'COMMON',
    name: 'Bonusowa Skrzynka Adwentowa',
    desc: 'Archiwalna skrzynka z puli COMMON (karty i małe PC, bez ramek).'
  }
};

// Jawne pule wg tierów: ZERO ramek w jakiejkolwiek skrzynce (ramki tylko za eventy/sekrety); RARE = 10% szansy na zamkniętą Skrzynkę COSMETIC (reroll przy pełnej szafie); COSMETIC = 0 PC (tylko szafa)
const CRATE_REWARD_POOLS = {
  COMMON: [
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_5'), weight: 30 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_8'), weight: 20 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'freebet_20'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'odds_boost_25'), weight: 25 }
  ],
  RARE: [
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'double_win_2x'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'leader_tax'), weight: 20 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'odds_boost_25'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'freebet_20'), weight: 20 },
    {
      id: 'drop_crate_cosmetic',
      type: 'CRATE',
      crateId: 'crate_cosmetic',
      tag: 'BONUS SKRZYNKA (0 PC)',
      name: 'Skrzynka COSMETIC (0 PC)',
      desc: 'Dodatkowa zamknięta Skrzynka COSMETIC trafiła do Twojego Ekwipunku (ciuchy i kolory skóry awatara bez duplikatów, 0 PC; bez ramek).',
      weight: Math.round(CRATE_COSMETIC_DROP_CHANCE * 100)
    }
  ],
  EPIC: [
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_15'), weight: 30 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_25'), weight: 20 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'double_win_2x'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'leader_tax'), weight: 15 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'freebet_20'), weight: 10 }
  ],
  leader_daily: [
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'double_win_2x'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'leader_tax'), weight: 20 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'odds_boost_25'), weight: 25 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'freebet_20'), weight: 20 },
    { ...ADVENT_REAL_REWARDS.find(r => r.id === 'instant_pc_8'), weight: 10 }
  ]
};

// ================= 30 ODZNAK (3 POZIOMY: I BRĄZ, II SREBRO, III ZŁOTO) =================
const DEFAULT_BADGES_CONFIG = [
  // I. KASYNO & BUKMACHERKA (10)
  { id: 'b_bets_count', cat: 'BETS', icon: 'BK', name: 'Bywalec Kasyna', desc: 'Liczba postawionych zakładów łącznie', unit: 'zakł.', tiers: [5, 15, 35] },
  { id: 'b_bets_volume', cat: 'BETS', icon: 'BK', name: 'Gruba Ryba', desc: 'Łączna suma PC obrócona w zakładach', unit: 'PC', tiers: [150, 500, 1500] },
  { id: 'b_bets_winrate', cat: 'BETS', icon: 'BK', name: 'Snajper Bukmacherski', desc: 'Skuteczność trafionych zakładów (min. 5 kuponów)', unit: '%', tiers: [55, 65, 75] },
  { id: 'b_bets_underdog', cat: 'BETS', icon: 'BK', name: 'Łowca Underdogów', desc: 'Najwyższy trafiony kurs przeciwko Krupierowi AI', unit: 'x', tiers: [2.2, 3.5, 6.0] },
  { id: 'b_bets_profit', cat: 'BETS', icon: 'BK', name: 'Koszmar Krupiera', desc: 'Dodatni bilans netto wygrany z zakładów', unit: 'PC', tiers: [50, 150, 350] },
  { id: 'b_bets_loss', cat: 'BETS', icon: 'BK', name: 'Sponsor Kasyna', desc: 'Ujemny bilans netto na zakładach (wsparcie kasyna)', unit: 'PC', tiers: [50, 150, 300] },
  { id: 'b_bets_winstreak', cat: 'BETS', icon: 'BK', name: 'Wilk z Wall Street', desc: 'Seria wygranych zakładów z rzędu', unit: 'W', tiers: [3, 5, 8] },
  { id: 'b_bets_losestreak', cat: 'BETS', icon: 'BK', name: 'Czarna Seria', desc: 'Seria przegranych zakładów z rzędu', unit: 'L', tiers: [3, 5, 8] },
  { id: 'b_bets_sports', cat: 'BETS', icon: 'BK', name: 'Ekspert Kanapowy', desc: 'Udział w zakładach z działu SPORTOWE', unit: 'zakł.', tiers: [3, 10, 25] },
  { id: 'b_bets_our', cat: 'BETS', icon: 'BK', name: 'Znawca Ekipy', desc: 'Udział w zakładach wewnętrznych NASZE', unit: 'zakł.', tiers: [3, 10, 25] },

  // II. FREKWENCJA & SPOTKANIA IRL (7)
  { id: 'b_irl_count', cat: 'IRL', icon: 'RL', name: 'Żelazna Obecność', desc: 'Łączna liczba zaliczonych spotkań IRL', unit: 'IRL', tiers: [5, 15, 35] },
  { id: 'b_irl_shield', cat: 'IRL', icon: 'RL', name: 'Mur Obronny', desc: 'Punkty Chwały zdobyte z Tarczy Aktywności IRL', unit: 'PC', tiers: [50, 150, 350] },
  { id: 'b_irl_sport', cat: 'IRL', icon: 'RL', name: 'Atleta Orlika', desc: 'Udział w wydarzeniach IRL Sport', unit: 'mecz.', tiers: [3, 10, 25] },
  { id: 'b_irl_chill', cat: 'IRL', icon: 'RL', name: 'Dusza Towarzystwa', desc: 'Udział w spotkaniach IRL Chill / Planszówki', unit: 'spotk.', tiers: [3, 10, 25] },
  { id: 'b_irl_trip', cat: 'IRL', icon: 'RL', name: 'Globtroter', desc: 'Udział w dużych wyjazdach / eventach IRL', unit: 'wyj.', tiers: [1, 3, 6] },
  { id: 'b_irl_hours', cat: 'IRL', icon: 'RL', name: 'Maratończyk', desc: 'Łączny czas spędzony na wydarzeniach (w minutach)', unit: 'min', tiers: [600, 1800, 4500] },
  { id: 'b_irl_coop', cat: 'IRL', icon: 'RL', name: 'Pacyfista', desc: 'Udział w wydarzeniach kooperacyjnych (COOP)', unit: 'COOP', tiers: [3, 8, 15] },

  // III. RYWALIZACJA & SKILL W GŁÓWNYM RANKINGU (5)
  { id: 'b_vs_wins', cat: 'VERSUS', icon: 'VS', name: 'Gladiator', desc: 'Wygrane pojedynki i zakłady w Głównym Rankingu', unit: 'W', tiers: [5, 15, 35] },
  { id: 'b_vs_skillnet', cat: 'VERSUS', icon: 'VS', name: 'Dominator Skilla', desc: 'Czysty zysk PC z pojedynków i Ligi 2v2 (Mięśnie, bez zakładów)', unit: 'PC', tiers: [40, 100, 200] },
  { id: 'b_vs_streak', cat: 'VERSUS', icon: 'VS', name: 'Niszczyciel', desc: 'Najdłuższa seria zwycięstw w Głównym Rankingu', unit: 'W', tiers: [3, 5, 8] },
  { id: 'b_vs_saved', cat: 'VERSUS', icon: 'VS', name: 'Niezłomny', desc: 'Przegrane mecze IRL uratowane przez Tarczę Obecności', unit: 'razy', tiers: [2, 5, 12] },
  { id: 'b_vs_peakpc', cat: 'VERSUS', icon: 'VS', name: 'Wspinacz', desc: 'Aktualny pułap Punktów Chwały (PC)', unit: 'PC', tiers: [1100, 1250, 1450] },

  // IV. LIGA DWÓJEK 2v2 (6)
  { id: 'b_2v2_games', cat: 'L2V2', icon: '2V', name: 'Weteran Areny 2v2', desc: 'Rozegrane mecze w Lidze Dwójek 2v2', unit: 'gier', tiers: [10, 30, 75] },
  { id: 'b_2v2_dmg', cat: 'L2V2', icon: '2V', name: 'Rzeźnik Obrażeń', desc: 'Najwyższe obrażenia DMG w meczu 2v2', unit: 'DMG', tiers: [60000, 100000, 150000] },
  { id: 'b_2v2_streak', cat: 'L2V2', icon: '2V', name: 'Maszyna 2v2', desc: 'Najlepsza seria wygranych w Lidze Dwójek', unit: 'W', tiers: [3, 5, 8] },
  { id: 'b_2v2_elo', cat: 'L2V2', icon: '2V', name: 'Pretendent 2v2', desc: 'Osiągnięty pułap sezonowego 2v2 ELO', unit: 'ELO', tiers: [1040, 1100, 1180] },
  { id: 'b_2v2_champs', cat: 'L2V2', icon: '2V', name: 'Kameleon', desc: 'Różni bohaterowie zagrani w historii meczów 2v2', unit: 'champ.', tiers: [3, 6, 12] },
  { id: 'b_2v2_transfer', cat: 'L2V2', icon: '2V', name: 'Inwestor Sezonowy', desc: 'Punkty PC zdobyte z zamknięć sezonów 2v2', unit: 'PC', tiers: [5, 15, 35] },

  // V. RELACJE, DUETY & ARCHIWUM (4)
  { id: 'b_soc_duo', cat: 'SOCIAL', icon: 'DU', name: 'Żelazne Duo', desc: 'Wspólne wygrane w jednej drużynie z tym samym partnerem', unit: 'W', tiers: [4, 10, 20] },
  { id: 'b_soc_nemesis', cat: 'SOCIAL', icon: 'DU', name: 'Kat Nemezis', desc: 'Wygrane przeciwko temu samemu rywalowi po drugiej stronie', unit: 'W', tiers: [4, 10, 20] },
  { id: 'b_advent_2026', cat: 'IRL', icon: '24', name: 'Kalendarz 2026', desc: 'Otwarte okienka w Kalendarzu Adwentowym 2026 (24 = Ramka Świąteczna)', unit: 'dni', tiers: [8, 16, 24] },
  { id: 'b_spotify_wrapped_2026', cat: 'SOCIAL', icon: 'SW', name: 'Spotify Wrapped 2026', desc: 'Udział w obu fazach gry Spotify Wrapped 2026 (TOP 5 + Quiz Audio)', unit: 'fazy', tiers: [1, 2, 2] }
];

// ================= TRYBY ASYSTENTA WRAPPED AI =================
const WRAPPED_AI_MODES = {
  CONCISE: {
    label: 'Konkret / Fakty',
    badgeCls: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    desc: 'Krótka, rzeczowa odpowiedź z liczbami, bez lania wody.',
    placeholder: 'Zadaj konkretne pytanie, np. Ile meczy 2v2 wygrał Cancer z Jargolkiem? (Ctrl+Enter wysyła)',
    temperature: 0.15,
    systemInstruction: 'Odpowiadaj po polsku MAKSYMALNIE konkretnie, zwięźle i na temat (1–5 zdań albo krótka lista wypunktowana). ZERO kwiecistych wstępów, ZERO żartów na siłę i lania wody. Podawaj wyłącznie twarde fakty i liczby z przekazanych danych. Jeśli jakichś danych brakuje w bazie, napisz to wprost w 1 zdaniu.'
  },
  ANALYST: {
    label: 'Analityk',
    badgeCls: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    desc: 'Rzeczowa analiza statystyk, trendów, H2H i bilansu PC/2v2.',
    placeholder: 'Zapytaj o porównanie lub analizę, np. Porównaj formę i źródła PC u TOP 3 graczy...',
    temperature: 0.3,
    systemInstruction: 'Jesteś obiektywnym analitykiem danych sportowych i statystyk. Odpowiadaj po polsku w ustrukturyzowanej, rzeczowej formie (krótkie sekcje/punkty). Porównuj bilanse W-L, WR%, rozbicie na Mięśnie / Mózg (Zakłady) / Tarczę IRL oraz historię 2v2. Bez teatralnego tonu i bez silenia się na komedię.'
  },
  COMMENTATOR: {
    label: 'Komentator (barwny)',
    badgeCls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    desc: 'Barwny komentarz sportowy, emocje i luźny humor.',
    placeholder: 'Poproś o barwne podsumowanie, np. Opisz ostatni miesiąc ekipy jak finał Ligi Mistrzów...',
    temperature: 0.75,
    systemInstruction: 'Jesteś błyskotliwym komentatorem sportowym "cwELO Wrapped". Odpowiadaj po polsku z energią, humorem i barwnym stylem komentatorskim, ale zawsze opierając się na prawdziwych imionach, ksywkach i liczbach z przekazanych tabel.'
  },
  ROAST: {
    label: 'Roast / Szydera',
    badgeCls: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    desc: 'Złośliwy, kumpelski roast oparty na wtopach i liczbach z bazy.',
    placeholder: 'Kogo albo co zroastować? Np. Zroastuj największych sponsorów kasyna AI...',
    temperature: 0.85,
    systemInstruction: 'Robisz celny, kumpelski roast ekipy na podstawie prawdziwych liczb z bazy (wtopy w zakładach, serie porażek, ratowanie się Tarczą IRL, niskie WR%, słaby DMG w 2v2). Odpowiadaj po polsku, ostro ale z dystansem i bez powtarzania ogólników — każda docinka musi opierać się na konkretnym fakcie z danych.'
  }
};

// ================= ESPN API & ALIASY DRUŻYN SPORTOWYCH =================
const ESPN_LEAGUE_ENDPOINTS = [
  { code: 'UCL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard' },
  { code: 'UEL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.europa/scoreboard' },
  { code: 'UECL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.europa.conf/scoreboard' },
  { code: 'EKSTRAKLASA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/pol.1/scoreboard' },
  { code: 'EPL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard' },
  { code: 'CHAMPIONSHIP', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.2/scoreboard' },
  { code: 'LALIGA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard' },
  { code: 'SERIEA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/scoreboard' },
  { code: 'BUNDES', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ger.1/scoreboard' },
  { code: 'LIGUE1', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard' },
  { code: 'EREDIVISIE', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ned.1/scoreboard' },
  { code: 'LIGA_PORTUGAL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/por.1/scoreboard' },
  { code: 'SUPER_LIG', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/tur.1/scoreboard' },
  { code: 'PRO_LEAGUE', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/bel.1/scoreboard' },
  { code: 'SCOTLAND', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/sco.1/scoreboard' },
  { code: 'AUSTRIA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/aut.1/scoreboard' },
  { code: 'SWISS', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/sui.1/scoreboard' },
  { code: 'GREECE', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/gre.1/scoreboard' },
  { code: 'CZECH', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/cze.1/scoreboard' },
  { code: 'FA_CUP', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.fa/scoreboard' },
  { code: 'EFL_CUP', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.league_cup/scoreboard' },
  { code: 'COPA_REY', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.copa_del_rey/scoreboard' },
  { code: 'DFB_POKAL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ger.dfb_pokal/scoreboard' },
  { code: 'COPPA_ITA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ita.coppa_italia/scoreboard' },
  { code: 'COUPE_FRA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard' },
  { code: 'WORLD_CUP', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard' },
  { code: 'EURO', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.euro/scoreboard' },
  { code: 'NATIONS_LEAGUE', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.nations/scoreboard' },
  { code: 'WC_QUAL_UEFA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.worldq.uefa/scoreboard' },
  { code: 'EURO_QUAL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.euroq/scoreboard' },
  { code: 'COPA_AMERICA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/conmebol.america/scoreboard' },
  { code: 'FRIENDLY', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.friendly/scoreboard' },
  { code: 'NBA', url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard' },
  { code: 'NHL', url: 'https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard' },
  { code: 'UFC', url: 'https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard' }
];

const TEAM_STOP_WORDS = new Set([
  'fc', 'cf', 'sc', 'ac', 'city', 'united', 'real', 'club', 'sport', 'inter',
  'manchester', 'milan', 'borussia', 'olympique', 'athletic', 'atletico',
  'sporting', 'wisla', 'dynamo', 'sparta', 'slavia', 'racing', 'union',
  'stade', 'deportivo', 'gks', 'ks', 'wks', 'mks', 'lks', 'ts', 'cd', 'ud',
  'sd', 'rc', 'as', 'ss', 'sv', 'tsg', 'vfb', 'vfl', 'fsv', 'rb', 'bk', 'fk'
]);

const TEAM_ALIASES_ESPN = {
  'barcelona': ['barca', 'fcb', 'fc barcelona'],
  'real madrid': ['real', 'real madryt', 'madrid'],
  'atletico madrid': ['atletico madrid', 'atletico madryt', 'atleti'],
  'athletic club': ['athletic bilbao', 'bilbao'],
  'real sociedad': ['real sociedad', 'sociedad'],
  'real betis': ['real betis', 'betis'],
  'malaga': ['malaga'],
  'racing santander': ['racing santander', 'santander'],
  'bayern munich': ['bayern', 'bayern monachium'],
  'borussia dortmund': ['borussia dortmund', 'dortmund', 'bvb'],
  'borussia monchengladbach': ['borussia monchengladbach', 'monchengladbach', 'gladbach', 'm gladbach', 'mgladbach', 'b m gladbach'],
  'm gladbach': ['borussia monchengladbach', 'monchengladbach', 'gladbach', 'm gladbach', 'mgladbach', 'b m gladbach'],
  'rb leipzig': ['leipzig', 'lipsk'],
  'eintracht frankfurt': ['eintracht frankfurt', 'eintracht fr', 'eintracht', 'frankfurt'],
  'bayer leverkusen': ['leverkusen', 'bayer leverkusen'],
  'paris saint germain': ['psg', 'paris saint germain', 'paryz'],
  'olympique marseille': ['olympique marseille', 'marseille', 'marsylia', 'om'],
  'olympique lyonnais': ['olympique lyonnais', 'olympique lyon', 'lyon', 'ol'],
  'as monaco': ['monaco', 'monako'],
  'brest': ['brest', 'stade brestois'],
  'troyes': ['troyes'],
  'angers': ['angers'],
  'strasbourg': ['strasbourg', 'strasburg'],
  'nice': ['nice', 'ogc nice', 'nicea'],
  'lens': ['lens', 'rc lens'],
  'manchester city': ['manchester city', 'man city', 'mancity', 'm city'],
  'manchester united': ['manchester united', 'man utd', 'man united', 'm utd'],
  'arsenal': ['arsenal', 'arsenal londyn', 'kanonierzy'],
  'liverpool': ['liverpool', 'lfc'],
  'chelsea': ['chelsea', 'chelsea london'],
  'tottenham hotspur': ['tottenham', 'spurs'],
  'newcastle united': ['newcastle'],
  'nottingham forest': ['nottingham', 'forest'],
  'west ham': ['west ham', 'whu'],
  'aston villa': ['aston villa', 'villa'],
  'inter milan': ['inter milan', 'inter', 'inter mediolan', 'internazionale'],
  'internazionale': ['inter milan', 'inter', 'inter mediolan', 'internazionale'],
  'ac milan': ['ac milan', 'milan'],
  'juventus': ['juve', 'juventus'],
  'napoli': ['napoli', 'neapol'],
  'as roma': ['roma'],
  'como': ['como', 'como 1907'],
  'bologna': ['bologna'],
  'sporting cp': ['sporting cp', 'sporting lizbona', 'sporting lisbon'],
  'sl benfica': ['benfica', 'benfika'],
  'fc porto': ['porto'],
  'gil vicente': ['gil vicente'],
  'maritimo': ['maritimo'],
  'rio ave': ['rio ave'],
  'ajax': ['ajax', 'ajaks'],
  'psv eindhoven': ['psv', 'eindhoven'],
  'galatasaray': ['galatasaray', 'galata'],
  'fenerbahce': ['fenerbahce', 'fener'],
  'besiktas': ['besiktas'],
  'club brugge': ['brugge', 'brugia'],
  'slavia prague': ['slavia prague', 'slavia praga'],
  'sparta prague': ['sparta prague', 'sparta praga'],
  'olympiacos': ['olympiacos', 'olympiakos'],
  'legia warsaw': ['legia', 'legia warszawa'],
  'lech poznan': ['lech', 'lech poznan'],
  'rakow czestochowa': ['rakow', 'rakow czestochowa'],
  'jagiellonia bialystok': ['jagiellonia', 'jagiellonia bialystok', 'jaga'],
  'pogon szczecin': ['pogon', 'pogon szczecin'],
  'gornik zabrze': ['gornik', 'gornik zabrze'],
  'wisla plock': ['wisla plock', 'plock'],
  'wisla krakow': ['wisla krakow'],
  'widzew lodz': ['widzew', 'widzew lodz'],
  'cracovia': ['cracovia', 'cracovia krakow'],
  'zaglebie lubin': ['zaglebie', 'zaglebie lubin'],
  'piast gliwice': ['piast', 'piast gliwice'],
  'slask wroclaw': ['slask', 'slask wroclaw'],
  'motor lublin': ['motor', 'motor lublin'],
  'gks katowice': ['gks katowice', 'katowice'],
  'radomiak radom': ['radomiak', 'radomiak radom', 'radom'],
  'korona kielce': ['korona', 'korona kielce'],
  'lechia gdansk': ['lechia', 'lechia gdansk'],
  'stal mielec': ['stal mielec', 'stal'],
  'puszcza niepolomice': ['puszcza', 'puszcza niepolomice'],
  'arka gdynia': ['arka', 'arka gdynia'],
  'termalica': ['bruk-bet termalica nieciecza', 'bruk-bet', 'bruk bet', 'termalica', 'nieciecza'],
  'poland': ['polska', 'polacy'],
  'germany': ['niemcy'],
  'spain': ['hiszpania'],
  'france': ['francja'],
  'england': ['anglia'],
  'italy': ['wlochy'],
  'portugal': ['portugalia'],
  'netherlands': ['holandia'],
  'belgium': ['belgia'],
  'croatia': ['chorwacja'],
  'switzerland': ['szwajcaria'],
  'austria': ['austria'],
  'czechia': ['czechy', 'czech republic'],
  'czech republic': ['czechy', 'czechia'],
  'denmark': ['dania'],
  'sweden': ['szwecja'],
  'norway': ['norwegia'],
  'scotland': ['szkocja'],
  'wales': ['walia'],
  'ireland': ['irlandia'],
  'ukraine': ['ukraina'],
  'turkey': ['turcja', 'turkiye'],
  'turkiye': ['turcja', 'turkey'],
  'greece': ['grecja'],
  'serbia': ['serbia'],
  'hungary': ['wegry'],
  'romania': ['rumunia'],
  'slovakia': ['slowacja'],
  'slovenia': ['slowenia'],
  'finland': ['finlandia'],
  'brazil': ['brazylia'],
  'argentina': ['argentyna'],
  'uruguay': ['urugwaj'],
  'colombia': ['kolumbia'],
  'united states': ['usa', 'stany zjednoczone'],
  'mexico': ['meksyk'],
  'japan': ['japonia'],
  'morocco': ['maroko'],
  'south korea': ['korea poludniowa']
};

const LEAGUE_CUP_EXPANSION = {
  EPL: ['FA_CUP', 'EFL_CUP', 'UCL', 'UEL', 'UECL'],
  CHAMPIONSHIP: ['FA_CUP', 'EFL_CUP', 'UCL', 'UEL', 'UECL'],
  LALIGA: ['COPA_REY', 'UCL', 'UEL', 'UECL'],
  SERIEA: ['COPPA_ITA', 'UCL', 'UEL', 'UECL'],
  BUNDES: ['DFB_POKAL', 'UCL', 'UEL', 'UECL'],
  LIGUE1: ['COUPE_FRA', 'UCL', 'UEL', 'UECL'],
  EKSTRAKLASA: ['UEL', 'UECL'],
  EREDIVISIE: ['UCL', 'UEL', 'UECL'],
  LIGA_PORTUGAL: ['UCL', 'UEL', 'UECL'],
  SUPER_LIG: ['UCL', 'UEL', 'UECL'],
  PRO_LEAGUE: ['UCL', 'UEL', 'UECL'],
  SCOTLAND: ['UCL', 'UEL', 'UECL'],
  AUSTRIA: ['UCL', 'UEL', 'UECL'],
  SWISS: ['UCL', 'UEL', 'UECL'],
  GREECE: ['UCL', 'UEL', 'UECL'],
  CZECH: ['UCL', 'UEL', 'UECL'],
  WORLD_CUP: ['WC_QUAL_UEFA', 'EURO_QUAL', 'FRIENDLY'],
  EURO: ['WC_QUAL_UEFA', 'EURO_QUAL', 'FRIENDLY'],
  NATIONS_LEAGUE: ['WC_QUAL_UEFA', 'EURO_QUAL', 'FRIENDLY']
};

// Domyślny stan startowy (wyłącznie gdy baza jest całkowicie pusta)
const DEFAULT_STATE = {
  members: [
    { id: 'm1', name: 'Tomek', role: 'Kapitan / Playmaker', alias2v2: 'Cancer', color: '#6366f1', avatarConfig: { presetId: 'character', bgStyle: 'solid' } },
    { id: 'm2', name: 'Michał', role: 'Król Orlika', alias2v2: 'Jargolek', color: '#10b981', avatarConfig: { presetId: 'character', bgStyle: 'solid' } },
    { id: 'm3', name: 'Kuba', role: 'Taktyk', alias2v2: 'SPICYBob', color: '#f59e0b', avatarConfig: { presetId: 'character', bgStyle: 'solid' } },
    { id: 'm4', name: 'Janek', role: 'Walczak (Zawsze Obecny)', alias2v2: 'Firstu', color: '#ec4899', avatarConfig: { presetId: 'character', bgStyle: 'solid' } },
    { id: 'm5', name: 'Piotrek', role: 'Snajper', alias2v2: 'DokTi1337', color: '#06b6d4', avatarConfig: { presetId: 'character', bgStyle: 'solid' } },
    { id: 'm6', name: 'Mateusz', role: 'Ekipowicz', alias2v2: 'Przypro', color: '#a855f7', avatarConfig: { presetId: 'character', bgStyle: 'solid' } }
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
  season2027: {
    year: 2027,
    chaosWindowEnabled: false,
    chaosMinEvents: 3
  },
  bountySystem: {
    enabled: true,
    slotCount: 3,
    selectionMode: 'MIX_TIERS',
    activeSlots: [],
    completedHistory: []
  },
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

// ================= HYBRYDOWE AUTO-ROZLICZANIE ZAKŁADÓW (ESPN API + GEMINI SEARCH + SCREEN) =================
let pendingSofaSettlements = [];

const ESPN_LEAGUE_ENDPOINTS = [
  // Puchary europejskie
  { code: 'UCL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard' },
  { code: 'UEL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.europa/scoreboard' },
  { code: 'UECL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.europa.conf/scoreboard' },
  // Polska & TOP 5 Europy
  { code: 'EKSTRAKLASA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/pol.1/scoreboard' },
  { code: 'EPL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard' },
  { code: 'CHAMPIONSHIP', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.2/scoreboard' },
  { code: 'LALIGA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard' },
  { code: 'SERIEA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/scoreboard' },
  { code: 'BUNDES', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ger.1/scoreboard' },
  { code: 'LIGUE1', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard' },
  // Pozostałe duże ligi europejskie
  { code: 'EREDIVISIE', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ned.1/scoreboard' },
  { code: 'LIGA_PORTUGAL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/por.1/scoreboard' },
  { code: 'SUPER_LIG', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/tur.1/scoreboard' },
  { code: 'PRO_LEAGUE', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/bel.1/scoreboard' },
  { code: 'SCOTLAND', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/sco.1/scoreboard' },
  { code: 'AUSTRIA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/aut.1/scoreboard' },
  { code: 'SWISS', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/sui.1/scoreboard' },
  { code: 'GREECE', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/gre.1/scoreboard' },
  { code: 'CZECH', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/cze.1/scoreboard' },
  // Puchary krajowe TOP 5
  { code: 'FA_CUP', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.fa/scoreboard' },
  { code: 'EFL_CUP', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.league_cup/scoreboard' },
  { code: 'COPA_REY', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.copa_del_rey/scoreboard' },
  { code: 'DFB_POKAL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ger.dfb_pokal/scoreboard' },
  { code: 'COPPA_ITA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ita.coppa_italia/scoreboard' },
  { code: 'COUPE_FRA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/fra.coupe_de_france/scoreboard' },
  // Duże turnieje międzynarodowe i reprezentacje
  { code: 'WORLD_CUP', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard' },
  { code: 'EURO', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.euro/scoreboard' },
  { code: 'NATIONS_LEAGUE', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.nations/scoreboard' },
  { code: 'WC_QUAL_UEFA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.worldq.uefa/scoreboard' },
  { code: 'EURO_QUAL', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.euroq/scoreboard' },
  { code: 'COPA_AMERICA', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/conmebol.america/scoreboard' },
  { code: 'FRIENDLY', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.friendly/scoreboard' },
  // Inne dyscypliny
  { code: 'NBA', url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard' },
  { code: 'NHL', url: 'https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard' },
  { code: 'UFC', url: 'https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard' }
];

function normalizeSportText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[^a-z0-9\s.+-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const TEAM_STOP_WORDS = new Set([
  'fc', 'cf', 'sc', 'ac', 'city', 'united', 'real', 'club', 'sport', 'inter',
  'manchester', 'milan', 'borussia', 'olympique', 'athletic', 'atletico',
  'sporting', 'wisla', 'dynamo', 'sparta', 'slavia', 'racing', 'union',
  'stade', 'deportivo', 'gks', 'ks', 'wks', 'mks', 'lks', 'ts', 'cd', 'ud',
  'sd', 'rc', 'as', 'ss', 'sv', 'tsg', 'vfb', 'vfl', 'fsv', 'rb', 'bk', 'fk'
]);

const TEAM_ALIASES_ESPN = {
  // Kluby europejskie TOP 5 + puchary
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
  // Portugalia / Holandia / Turcja / Belgia / Czechy / Grecja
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
  // Polska Ekstraklasa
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
  // Reprezentacje (polskie nazwy -> angielskie ESPN)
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

function escapeRegexChars(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textContainsTokenBoundary(normText, tok) {
  if (!normText || !tok) return false;
  const re = new RegExp(`(?:^|[\\s\\-:/.,()0-9])${escapeRegexChars(tok)}(?:$|[\\s\\-:/.,()0-9])`);
  return re.test(normText);
}

function buildTeamTokens(teamObj) {
  const raw = [
    teamObj?.displayName,
    teamObj?.shortDisplayName,
    teamObj?.name,
    teamObj?.abbreviation
  ].filter(Boolean).map(normalizeSportText);

  const tokens = new Set();
  raw.forEach(r => {
    if (r.length >= 3 && !TEAM_STOP_WORDS.has(r)) tokens.add(r);
    r.split(' ').forEach(w => {
      if (w.length >= 4 && !TEAM_STOP_WORDS.has(w)) {
        tokens.add(w);
      }
    });
    Object.entries(TEAM_ALIASES_ESPN).forEach(([canon, alList]) => {
      if (r.includes(canon)) alList.forEach(a => tokens.add(a));
    });
  });

  const joinedRaw = raw.join(' ');
  const isAcMilan = joinedRaw.includes('ac milan') && !joinedRaw.includes('inter');
  return {
    tokens: Array.from(tokens),
    fullNorm: normalizeSportText(teamObj?.displayName || ''),
    shortNorm: normalizeSportText(teamObj?.shortDisplayName || ''),
    isAcMilan
  };
}

function getTeamTokenList(tokensOrMeta) {
  return Array.isArray(tokensOrMeta) ? tokensOrMeta : (tokensOrMeta?.tokens || []);
}

function scoreTeamMatch(normText, tokensOrMeta) {
  if (!normText) return 0;
  const meta = Array.isArray(tokensOrMeta) ? { tokens: tokensOrMeta, fullNorm: '', shortNorm: '', isAcMilan: false } : (tokensOrMeta || {});
  const tokens = getTeamTokenList(meta);
  let best = 0;

  const hasInterWithoutAcMilan = meta.isAcMilan &&
    /\b(inter|internazionale|inter mediolan)\b/.test(normText) &&
    !textContainsTokenBoundary(normText, 'ac milan');

  if (meta.fullNorm && meta.fullNorm.length >= 3 && textContainsTokenBoundary(normText, meta.fullNorm)) {
    if (!(meta.isAcMilan && hasInterWithoutAcMilan && meta.fullNorm === 'milan')) {
      best = Math.max(best, 100 + Math.min(20, meta.fullNorm.length));
    }
  }
  if (meta.shortNorm && meta.shortNorm.length >= 4 && !TEAM_STOP_WORDS.has(meta.shortNorm) && textContainsTokenBoundary(normText, meta.shortNorm)) {
    if (!(meta.isAcMilan && hasInterWithoutAcMilan && meta.shortNorm === 'milan')) {
      best = Math.max(best, 85 + Math.min(15, meta.shortNorm.length));
    }
  }

  tokens.forEach(tok => {
    if (!tok) return;
    if (meta.isAcMilan && tok === 'milan' && hasInterWithoutAcMilan) return;
    if (!textContainsTokenBoundary(normText, tok)) return;
    if (tok.includes(' ')) {
      best = Math.max(best, 75 + Math.min(20, tok.length));
    } else if (tok.length >= 5) {
      best = Math.max(best, 40 + Math.min(20, tok.length));
    } else {
      best = Math.max(best, 30 + tok.length);
    }
  });

  return best;
}

function textMatchesAnyToken(normText, tokensOrMeta) {
  return scoreTeamMatch(normText, tokensOrMeta) > 0;
}

function formatEspnDateRange(daysBack = 7) {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - daysBack);
  const fmt = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `${fmt(start)}-${fmt(end)}`;
}

function parseMarketReferenceDateMs(mkt) {
  if (mkt?.lockAt) {
    const dLock = new Date(mkt.lockAt).getTime();
    if (!isNaN(dLock)) return dLock;
  }
  if (mkt?.createdAt) {
    const s = String(mkt.createdAt).trim();
    const plMatch = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (plMatch) {
      const dt = new Date(
        Number(plMatch[3]),
        Number(plMatch[2]) - 1,
        Number(plMatch[1]),
        Number(plMatch[4] || 0),
        Number(plMatch[5] || 0),
        Number(plMatch[6] || 0)
      ).getTime();
      if (!isNaN(dt)) return dt;
    }
    const dFallback = new Date(s).getTime();
    if (!isNaN(dFallback)) return dFallback;
  }
  return null;
}

function parseEspnEventsToFinishedMatches(leagueCode, events) {
  const finished = [];
  (events || []).forEach(ev => {
    const comp = ev?.competitions?.[0];
    const statusObj = comp?.status?.type || ev?.status?.type || {};
    const stateStr = String(statusObj.state || '').toLowerCase();
    const isCompleted = Boolean(statusObj.completed || stateStr === 'post');
    if (!isCompleted || !Array.isArray(comp?.competitors) || comp.competitors.length < 2) return;

    const home = comp.competitors.find(c => c.homeAway === 'home') || comp.competitors[0];
    const away = comp.competitors.find(c => c.homeAway === 'away') || comp.competitors[1];
    const homeScore = Number(home.score);
    const awayScore = Number(away.score);
    if (isNaN(homeScore) || isNaN(awayScore)) return;

    const statusName = String(statusObj.name || '').toUpperCase();
    const shortDetail = String(statusObj.shortDetail || statusObj.detail || '').toUpperCase();
    const isExtraTime = /(?:^|[\s_\-/])(AET|EXTRA|ET)(?:$|[\s_\-/])/.test(statusName) || /(?:^|[\s_\-/])(AET|ET)(?:$|[\s_\-/])/.test(shortDetail);
    const isPenalties = /(?:^|[\s_\-/])(PEN|PENS|SHOOTOUT|SO)(?:$|[\s_\-/])/.test(statusName) || /(?:^|[\s_\-/])(PEN|PENS|SO)(?:$|[\s_\-/])/.test(shortDetail);
    const isSoccer = !['NBA', 'NHL', 'UFC'].includes(leagueCode);

    const matchDateStr = comp?.date || ev?.date || '';
    const matchDateMs = matchDateStr ? new Date(matchDateStr).getTime() : NaN;

    finished.push({
      league: leagueCode,
      isSoccer,
      matchDateMs: isNaN(matchDateMs) ? null : matchDateMs,
      homeName: home.team?.displayName || home.athlete?.displayName || 'Gospodarz',
      awayName: away.team?.displayName || away.athlete?.displayName || 'Gość',
      homeTokens: buildTeamTokens(home.team || { displayName: home.athlete?.displayName }),
      awayTokens: buildTeamTokens(away.team || { displayName: away.athlete?.displayName }),
      homeScore,
      awayScore,
      homeWinner: Boolean(home.winner),
      awayWinner: Boolean(away.winner),
      isExtraTime,
      isPenalties,
      statusDetail: shortDetail || statusName
    });
  });
  return finished;
}

function findBestEspnMatchForMarket(mkt, finishedMatches) {
  const normContext = normalizeSportText(`${mkt.title || ''} ${(mkt.options || []).map(o => o.label).join(' ')}`);
  const refDateMs = parseMarketReferenceDateMs(mkt);

  let bestMatch = null;
  let bestPairScore = -1;
  let bestDateDiff = Infinity;

  finishedMatches.forEach(fm => {
    const hScore = scoreTeamMatch(normContext, fm.homeTokens);
    if (hScore <= 0) return;
    const aScore = scoreTeamMatch(normContext, fm.awayTokens);
    if (aScore <= 0) return;

    const pairScore = hScore + aScore;
    const dateDiff = (refDateMs !== null && fm.matchDateMs !== null)
      ? Math.abs(fm.matchDateMs - refDateMs)
      : Infinity;

    if (pairScore > bestPairScore || (pairScore === bestPairScore && dateDiff < bestDateDiff)) {
      bestPairScore = pairScore;
      bestDateDiff = dateDiff;
      bestMatch = fm;
    }
  });

  return bestMatch;
}

function resolveMarketFromEspnMatch(mkt, match) {
  const opts = mkt.options || [];
  if (opts.length < 2) return null;

  const normTitle = normalizeSportText(mkt.title);
  const normAll = normalizeSportText(mkt.title + ' ' + opts.map(o => o.label).join(' '));
  const isAdvancementBet = /(awans|to qualify|przejdzie dalej|wygra dwumecz|zdobedzie puchar|zwyciezca pucharu|z dogrywka|z karnymi|metoda zwyciestwa)/.test(normTitle);

  // Ochrona 1X2 w piłce nożnej po dogrywce / karnych (AET / FT-Pens)
  if (match.isSoccer && (match.isExtraTime || match.isPenalties) && !isAdvancementBet) {
    return { skipReason: `mecz zakończył się po ${match.isPenalties ? 'karnych' : 'dogrywce'} (${match.statusDetail}) — rozlicz 1X2/O/U ręcznie` };
  }

  const totalGoals = match.homeScore + match.awayScore;
  const bothScored = match.homeScore > 0 && match.awayScore > 0;
  let winnerSide = match.homeScore > match.awayScore ? 'HOME' : (match.awayScore > match.homeScore ? 'AWAY' : 'DRAW');
  if (isAdvancementBet && match.isPenalties) {
    if (match.homeWinner) winnerSide = 'HOME';
    else if (match.awayWinner) winnerSide = 'AWAY';
  }

  // 1. Sprawdź zakłady Over / Under (np. "Powyżej 2,5", "Over 2.5", "Poniżej 2,5")
  const overUnderMatch = normAll.match(/(?:over|under|powyzej|ponizej)\s*(\d+(?:\.\d+)?)/);
  if (overUnderMatch) {
    const line = parseFloat(overUnderMatch[1]);
    if (!isNaN(line)) {
      const isOver = totalGoals > line;
      const matchedOpt = opts.find(o => {
        const lbl = normalizeSportText(o.label);
        if (isOver) return /(over|powyzej|wiecej|tak)/.test(lbl);
        return /(under|ponizej|mniej|nie)/.test(lbl);
      });
      if (matchedOpt) return matchedOpt;
    }
  }

  // 2. Sprawdź zakłady BTTS ("Obie strzelą")
  if (/(btts|obie strzel|obie druzyny strzel)/.test(normTitle)) {
    const matchedOpt = opts.find(o => {
      const lbl = normalizeSportText(o.label);
      return bothScored ? /(^|\s)(tak|yes)(\s|$)/.test(lbl) : /(^|\s)(nie|no)(\s|$)/.test(lbl);
    });
    if (matchedOpt) return matchedOpt;
  }

  // 3. Klasyczne zakłady 1X2 / Zwycięzca / Awans
  if (winnerSide === 'DRAW') {
    const drawOpt = opts.find(o => {
      const lbl = normalizeSportText(o.label);
      return lbl === 'x' || lbl === 'remis' || lbl === 'draw' || /(^|\s)(remis|draw|x)(\s|$)/.test(lbl);
    });
    if (drawOpt) return drawOpt;
  }

  const winningTokens = winnerSide === 'HOME' ? match.homeTokens : (winnerSide === 'AWAY' ? match.awayTokens : null);
  const losingTokens = winnerSide === 'HOME' ? match.awayTokens : (winnerSide === 'AWAY' ? match.homeTokens : null);
  if (winningTokens) {
    let bestOpt = null;
    let bestOptScore = 0;
    opts.forEach(o => {
      const normLbl = normalizeSportText(o.label);
      const wSc = scoreTeamMatch(normLbl, winningTokens);
      const lSc = losingTokens ? scoreTeamMatch(normLbl, losingTokens) : 0;
      if (wSc > 0 && wSc > lSc && wSc > bestOptScore) {
        bestOptScore = wSc;
        bestOpt = o;
      }
    });
    if (bestOpt) return bestOpt;

    const byCode = opts.find(o => {
      const lbl = normalizeSportText(o.label);
      return winnerSide === 'HOME' ? (lbl === '1' || lbl === 'gospodarz') : (lbl === '2' || lbl === 'gosc');
    });
    if (byCode) return byCode;
  }

  return null;
}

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

function pickRelevantEspnEndpoints(activeSports) {
  const combinedText = normalizeSportText(
    activeSports.map(m => `${m.title || ''} ${(m.options || []).map(o => o.label).join(' ')}`).join(' ')
  );

  const hints = [
    { code: 'EKSTRAKLASA', re: /(ekstraklas|gornik|wisla|legia|lech|rakow|jagielloni|pogon|widzew|cracovi|zaglebi|piast|slask|motor|katowice|radomiak|korona|lechia|stal mielec|puszcza|arka|termalica|nieciecza|bruk-bet)/ },
    { code: 'UCL', re: /(liga mistrzow|champions|\bucl\b)/ },
    { code: 'UEL', re: /(liga europy|europa league|\buel\b)/ },
    { code: 'UECL', re: /(konferencji|conference|\buecl\b)/ },
    { code: 'EPL', re: /(premier league|arsenal|chelsea|liverpool|manchester|man city|man utd|tottenham|newcastle|aston villa|everton|west ham|brighton|fulham|brentford|wolves|crystal palace|bournemouth|nottingham|leicester|ipswich|southampton)/ },
    { code: 'CHAMPIONSHIP', re: /(championship|leeds|burnley|sunderland|sheffield|watford|norwich|coventry|middlesbrough|blackburn|hull)/ },
    { code: 'LALIGA', re: /(la liga|laliga|real madryt|real madrid|barcelon|barca|atletico|sevilla|valencia|villarreal|betis|sociedad|bilbao|athletic|girona|celta|getafe|osasuna|mallorca|malaga|racing santander|santander)/ },
    { code: 'SERIEA', re: /(serie a|inter|milan|juventus|juve|napoli|roma|lazio|atalanta|fiorentina|bologna|torino|udinese|genoa|parma|cagliari|empoli|verona|lecce|como|venezia)/ },
    { code: 'BUNDES', re: /(bundeslig|bayern|borussia|dortmund|bvb|gladbach|monchengladbach|leverkusen|leipzig|lipsk|frankfurt|stuttgart|freiburg|wolfsburg|hoffenheim|werder|mainz|augsburg|bochum|heidenheim|st pauli|kiel)/ },
    { code: 'LIGUE1', re: /(ligue 1|psg|paris|marseille|marsylia|lyon|monaco|lille|nice|lens|rennes|strasbourg|brest|troyes|toulouse|nantes|reims|auxerre|angers|le havre|montpellier)/ },
    { code: 'EREDIVISIE', re: /(eredivisie|ajax|psv|feyenoord|alkmaar|twente|utrecht|heerenveen)/ },
    { code: 'LIGA_PORTUGAL', re: /(liga portugal|primeira|sporting cp|sporting lizbon|sporting lisbon|benfica|porto|braga|gil vicente|maritimo|rio ave|guimaraes|famalicao|estoril|boavista)/ },
    { code: 'SUPER_LIG', re: /(super lig|galatasaray|fenerbahce|besiktas|trabzonspor|basaksehir|samsunspor)/ },
    { code: 'PRO_LEAGUE', re: /(pro league|jupiler|club brugge|anderlecht|union sg|genk|gent|antwerp)/ },
    { code: 'SCOTLAND', re: /(celtic|rangers|scottish|premiership|hearts|hibernian|aberdeen)/ },
    { code: 'AUSTRIA', re: /(salzburg|sturm graz|rapid wien|austria wien|lask)/ },
    { code: 'SWISS', re: /(young boys|basel|zurich|lugano|servette|st gallen)/ },
    { code: 'GREECE', re: /(olympiacos|olympiakos|panathinaikos|aek athens|paok)/ },
    { code: 'CZECH', re: /(slavia prague|slavia praga|sparta prague|sparta praga|plzen)/ },
    { code: 'FA_CUP', re: /(fa cup|puchar anglii)/ },
    { code: 'EFL_CUP', re: /(efl cup|carabao|puchar ligi angielskiej)/ },
    { code: 'COPA_REY', re: /(copa del rey|puchar krola|puchar hiszpanii)/ },
    { code: 'DFB_POKAL', re: /(dfb|pokal|puchar niemiec)/ },
    { code: 'COPPA_ITA', re: /(coppa italia|puchar wloch)/ },
    { code: 'COUPE_FRA', re: /(coupe de france|puchar francji)/ },
    { code: 'NBA', re: /(nba|lakers|celtics|warriors|bucks|nuggets|knicks|heat|suns|mavericks|clippers|nets|bulls|sixers|76ers|spurs|thunder|cavaliers|timberwolves)/ },
    { code: 'NHL', re: /(nhl|oilers|panthers|rangers|bruins|maple leafs|avalanche|stars|hurricanes|canucks|devils|penguins|capitals)/ },
    { code: 'UFC', re: /(ufc|mma)/ },
    { code: 'WORLD_CUP', re: /(mundial|world cup|mistrzostwa swiata)/ },
    { code: 'EURO', re: /(euro 20|mistrzostwa europy)/ },
    { code: 'NATIONS_LEAGUE', re: /(liga narodow|nations league|polska|reprezentacj)/ },
    { code: 'WC_QUAL_UEFA', re: /(eliminacj|kwalifikacj|wcq)/ },
    { code: 'EURO_QUAL', re: /(eliminacje euro|kwalifikacje euro|euroq)/ },
    { code: 'COPA_AMERICA', re: /(copa america)/ },
    { code: 'FRIENDLY', re: /(towarzyski|friendly)/ }
  ];

  const matchedCodes = new Set();
  hints.forEach(h => {
    if (h.re.test(combinedText)) matchedCodes.add(h.code);
  });

  if (matchedCodes.size > 0) {
    Array.from(matchedCodes).forEach(code => {
      (LEAGUE_CUP_EXPANSION[code] || []).forEach(exp => matchedCodes.add(exp));
    });
    return ESPN_LEAGUE_ENDPOINTS.filter(ep => matchedCodes.has(ep.code));
  }

  const defaultTop = new Set([
    'EKSTRAKLASA', 'UCL', 'UEL', 'UECL', 'EPL', 'LALIGA', 'SERIEA', 'BUNDES', 'LIGUE1',
    'LIGA_PORTUGAL', 'EREDIVISIE', 'FA_CUP', 'COPA_REY', 'DFB_POKAL', 'COPPA_ITA', 'COUPE_FRA',
    'NATIONS_LEAGUE', 'NBA'
  ]);
  return ESPN_LEAGUE_ENDPOINTS.filter(ep => defaultTop.has(ep.code));
}

async function fetchEspnLeagueEvents(ep, dateRange) {
  // Najpierw próba z zakresem dat (domyślnie ostatnie 7 dni), a jeśli pusty/błąd -> fallback bez parametru dates
  try {
    const res = await fetch(`${ep.url}?dates=${dateRange}`);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.events) && json.events.length > 0) {
        return { ok: true, events: json.events };
      }
    }
  } catch (err) {
    return { ok: false, error: err.message || 'Błąd sieci/CORS' };
  }

  try {
    const res2 = await fetch(ep.url);
    if (res2.ok) {
      const json2 = await res2.json();
      return { ok: true, events: Array.isArray(json2?.events) ? json2.events : [] };
    }
    return { ok: false, error: `HTTP ${res2.status}` };
  } catch (err) {
    return { ok: false, error: err.message || 'Błąd sieci/CORS' };
  }
}

async function settleSportsWithEspnAPI() {
  const activeSports = (appState.markets || []).filter(m => m.status === 'ACTIVE' && getEffectiveBetType(m) === 'SPORTS');
  if (activeSports.length === 0) {
    showToast('Brak otwartych zakładów w dziale SPORTOWE!', 'warn');
    return;
  }

  const stage1Endpoints = pickRelevantEspnEndpoints(activeSports);
  const statusBox = document.getElementById('sofaSettleStatusBox');
  const btn = document.getElementById('espnSettleBtn');
  if (statusBox) {
    statusBox.classList.remove('hidden');
    statusBox.textContent = `Etap 1/2: Pobieranie wyników z ESPN API (${stage1Endpoints.map(e => e.code).join(', ')})...`;
  }
  if (btn) btn.disabled = true;

  try {
    const dateRange = formatEspnDateRange(7);
    const stage1Results = await Promise.all(
      stage1Endpoints.map(ep => fetchEspnLeagueEvents(ep, dateRange).then(r => ({ code: ep.code, ...r })))
    );

    let okResponses = 0;
    let failedResponses = 0;
    let firstErrorMsg = '';
    const finishedMatches = [];

    stage1Results.forEach(res => {
      if (!res.ok) {
        failedResponses++;
        if (!firstErrorMsg && res.error) firstErrorMsg = res.error;
        return;
      }
      okResponses++;
      finishedMatches.push(...parseEspnEventsToFinishedMatches(res.code, res.events));
    });

    if (okResponses === 0 && failedResponses > 0) {
      if (statusBox) {
        statusBox.textContent = `Nie udało się połączyć z ESPN API (${failedResponses}/${stage1Endpoints.length} błędów: ${firstErrorMsg}). Jeśli masz włączony AdBlock / prywatny DNS / tarczę w przeglądarce, może blokować domenę site.api.espn.com.`;
      }
      showToast('ESPN API zablokowane (AdBlock / DNS / brak sieci).', 'error');
      return;
    }

    const matchedResults = [];
    const skippedNotes = [];
    const matchedIds = new Set();

    const runMatchingPass = (marketsList) => {
      marketsList.forEach(mkt => {
        if (matchedIds.has(mkt.id)) return;
        const foundMatch = findBestEspnMatchForMarket(mkt, finishedMatches);
        if (!foundMatch) return;

        const resolution = resolveMarketFromEspnMatch(mkt, foundMatch);
        if (resolution && resolution.skipReason) {
          skippedNotes.push(`${mkt.title}: ${resolution.skipReason}`);
          return;
        }
        if (resolution && resolution.id) {
          matchedIds.add(mkt.id);
          matchedResults.push({
            marketId: mkt.id,
            winningOptionId: resolution.id,
            matchScore: `${foundMatch.homeScore}:${foundMatch.awayScore}`,
            source: `ESPN ${foundMatch.league}`,
            reason: `${foundMatch.homeName} ${foundMatch.homeScore}:${foundMatch.awayScore} ${foundMatch.awayName}`
          });
        }
      });
    };

    // Etap 1: dopasowanie w zawężonych ligach + przypisanych pucharach
    runMatchingPass(activeSports);

    // Etap 2 (Fallback): jeśli pozostały nierozliczone zakłady, sprawdź resztę endpointów ESPN
    const unresolvedAfterStage1 = activeSports.filter(m => !matchedIds.has(m.id));
    const stage1Codes = new Set(stage1Endpoints.map(e => e.code));
    const stage2Endpoints = ESPN_LEAGUE_ENDPOINTS.filter(ep => !stage1Codes.has(ep.code));
    let queriedCount = stage1Endpoints.length;

    if (unresolvedAfterStage1.length > 0 && stage2Endpoints.length > 0) {
      if (statusBox) {
        statusBox.textContent = `Etap 2/2 (fallback): Szukanie ${unresolvedAfterStage1.length} pozostałych zakładów w ${stage2Endpoints.length} innych ligach ESPN...`;
      }
      const stage2Results = await Promise.all(
        stage2Endpoints.map(ep => fetchEspnLeagueEvents(ep, dateRange).then(r => ({ code: ep.code, ...r })))
      );
      queriedCount += stage2Endpoints.length;
      stage2Results.forEach(res => {
        if (!res.ok) {
          failedResponses++;
          return;
        }
        okResponses++;
        finishedMatches.push(...parseEspnEventsToFinishedMatches(res.code, res.events));
      });
      runMatchingPass(unresolvedAfterStage1);
    }

    pendingSofaSettlements = matchedResults;
    renderSofaSettlementPreview();

    const unresolvedCount = activeSports.length - matchedResults.length;
    const skipInfo = skippedNotes.length > 0 ? ` Pominięte (AET/PEN): ${skippedNotes.join('; ')}.` : '';
    if (matchedResults.length > 0) {
      if (statusBox) {
        statusBox.textContent = `ESPN API (okno 7 dni, ${okResponses}/${queriedCount} lig) dopasowało ${matchedResults.length} z ${activeSports.length} zakładów sportowych (0 zapytań AI).${unresolvedCount > 0 ? ` Pozostałe (${unresolvedCount}) możesz sprawdzić przez Gemini Search lub „Screen (Sofa/Flash)”.` : ''}${skipInfo}`;
      }
      showToast(`ESPN API dopasowało ${matchedResults.length} wyników!`, 'success');
    } else {
      if (statusBox) {
        statusBox.textContent = `ESPN API (okno 7 dni, ${okResponses}/${queriedCount} lig) znalazło ${finishedMatches.length} zakończonych meczów, ale żaden nie pasował do otwartych zakładów.${skipInfo} Użyj „Szukaj w sieci” lub „Screen (Sofa/Flash)”.`;
      }
      showToast('ESPN API nie znalazło dopasowań.', 'info');
    }
  } catch (err) {
    if (statusBox) statusBox.textContent = 'Błąd pobierania z ESPN API: ' + err.message;
    showToast('Błąd ESPN API: ' + err.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function settleSportsWithGeminiSearch() {
  const activeSports = (appState.markets || []).filter(m => m.status === 'ACTIVE' && getEffectiveBetType(m) === 'SPORTS');
  if (activeSports.length === 0) {
    showToast('Brak otwartych zakładów w dziale SPORTOWE!', 'warn');
    return;
  }

  // Klucz Gemini API jest czytany WYŁĄCZNIE lokalnie z przeglądarki (localStorage) – nigdy z Firebase!
  const localApiKey = (appConfig.geminiKey || '').trim();
  if (localApiKey.length < 10) {
    showToast('Wpisz swój prywatny klucz Gemini API w zakładce Opcje (zapisywany wyłącznie w tej przeglądarce).', 'error');
    return;
  }

  // Pomiń zakłady już dopasowane przed chwilą np. przez ESPN API, aby nie marnować wyszukiwania
  const alreadyMatchedIds = new Set(pendingSofaSettlements.map(x => x.marketId));
  const toCheck = activeSports.filter(m => !alreadyMatchedIds.has(m.id));
  const targetList = toCheck.length > 0 ? toCheck : activeSports;

  const statusBox = document.getElementById('sofaSettleStatusBox');
  const btn = document.getElementById('webSearchSettleBtn');
  if (statusBox) {
    statusBox.classList.remove('hidden');
    statusBox.textContent = `Wyszukiwanie wyników w Google dla ${targetList.length} zakładów (1 zbiorcze zapytanie AI)...`;
  }
  if (btn) btn.disabled = true;

  try {
    const marketsPayload = targetList.map(m => ({
      marketId: m.id,
      title: m.title,
      createdAt: m.createdAt || '',
      options: (m.options || []).map(o => ({ optionId: o.id, label: o.label }))
    }));

    const todayStr = new Date().toISOString().split('T')[0];
    const prompt = `Jesteś Sędzią Bukmacherskim AI. Dzisiejsza data: ${todayStr}.
Użyj wyszukiwarki Google, aby sprawdzić oficjalne, ZAKOŃCZONE wyniki poniższych wydarzeń sportowych:
${JSON.stringify(marketsPayload, null, 2)}

ZASADY:
1. Wyszukaj oficjalne wyniki końcowe dla każdego meczu/wydarzenia z listy.
2. Jeśli wydarzenie jeszcze się nie odbyło lub trwa (brak oficjalnego wyniku końcowego), POMIŃ je całkowicie.
3. Dla każdego ZAKOŃCZONEGO wydarzenia dopasuj dokładne "marketId", zwycięskie "winningOptionId", wynik "matchScore" (np. "2:1") oraz krótkie uzasadnienie "reason".
4. Zwróć WYŁĄCZNIE czystą tablicę JSON (bez żadnego dodatkowego tekstu przed ani po JSON-ie):
[
  {
"marketId": "mkt_...",
"winningOptionId": "opt_...",
"matchScore": "2:1",
"reason": "Krótkie potwierdzenie oficjalnego wyniku"
  }
]`;

    // Uwaga: Gemini REST API przy włączonym tools:[{google_search:{}}] nie wspiera responseMimeType:'application/json',
    // więc pobieramy czysty tekst i parsujemy JSON przez parseJsonFromGeminiText().
    const data = await callGeminiWithFallback(localApiKey, {
      contents: [{ parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
      generationConfig: { temperature: 0.1 }
    });

    const parsed = parseJsonFromGeminiText(extractTextFromGeminiData(data));
    const arr = Array.isArray(parsed) ? parsed : (parsed.matches || parsed.settlements || [parsed]);

    const webMatched = arr.filter(item => {
      if (!item || !item.marketId || !item.winningOptionId) return false;
      const mkt = targetList.find(m => m.id === item.marketId);
      const opt = mkt?.options?.find(o => o.id === item.winningOptionId);
      return Boolean(mkt && opt);
    }).map(item => ({
      ...item,
      source: 'Gemini Search'
    }));

    // Połącz z ewentualnymi wcześniejszymi dopasowaniami z ESPN API
    const mergedMap = new Map();
    pendingSofaSettlements.forEach(x => mergedMap.set(x.marketId, x));
    webMatched.forEach(x => mergedMap.set(x.marketId, x));
    pendingSofaSettlements = Array.from(mergedMap.values());

    renderSofaSettlementPreview();
    if (webMatched.length > 0) {
      if (statusBox) statusBox.textContent = `Gemini Search dopasowało ${webMatched.length} zakończonych zakładów w 1 zapytaniu! Sprawdź poniżej i zatwierdź.`;
      showToast(`Znaleziono ${webMatched.length} wyników w sieci!`, 'success');
    } else {
      if (statusBox) statusBox.textContent = 'Nie znaleziono w sieci zakończonych wyników dla pozostałych otwartych zakładów (mecze mogą jeszcze trwać lub dopiero się odbędą).';
      showToast('Brak zakończonych meczów do rozliczenia w sieci.', 'info');
    }
  } catch (err) {
    if (statusBox) statusBox.textContent = 'Błąd wyszukiwania wyników (Gemini Search): ' + err.message;
    showToast('Błąd Gemini Search: ' + err.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function handleSofaSettleImageSelect(e) {
  const file = e.target.files?.[0];
  if (file) await processSofaFlashscoreScreenshot(file);
  e.target.value = '';
}

async function processSofaFlashscoreScreenshot(file) {
  const activeMarkets = (appState.markets || []).filter(m => m.status === 'ACTIVE');
  if (activeMarkets.length === 0) {
    showToast('Brak otwartych rynków do rozliczenia!', 'warn');
    return;
  }
  const localApiKey = (appConfig.geminiKey || '').trim();
  if (localApiKey.length < 10) {
    showToast('Wpisz swój prywatny klucz Gemini API w zakładce Opcje (zapisywany wyłącznie w tej przeglądarce).', 'error');
    return;
  }

  const statusBox = document.getElementById('sofaSettleStatusBox');
  if (statusBox) {
    statusBox.classList.remove('hidden');
    statusBox.textContent = 'Odczytywanie wyników meczów ze zrzutu SofaScore / Flashscore i dopasowywanie do otwartych zakładów...';
  }

  try {
    const { mimeType, base64Data } = await compressImageForVision(file);
    const marketsPayload = activeMarkets.map(m => ({
      marketId: m.id,
      title: m.title,
      options: (m.options || []).map(o => ({ optionId: o.id, label: o.label }))
    }));

    const prompt = `Jesteś Sędzią Bukmacherskim AI. Przeanalizuj załączony zrzut ekranu z wynikami meczów (np. z aplikacji SofaScore / Flashscore / Livescore).
Oto lista naszych AKTYWNYCH ZAKŁADÓW do rozliczenia:
${JSON.stringify(marketsPayload, null, 2)}

ZADANIE:
1. Odczytaj wszystkie zakończone mecze i ich wyniki widoczne na zrzucie ekranu.
2. Dopasuj zakończone mecze ze zrzutu do naszej listy aktywnych zakładów (uwzględnij skróty, polskie/angielskie nazwy drużyn oraz zakłady typu 1X2 / zwycięzca / over-under).
3. Dla każdego dopasowanego i zakończonego zakładu wskaż dokładne "marketId", zwycięskie "winningOptionId" oraz odczytany wynik "matchScore" (np. "2:1"). Jeśli mecz na screenie jeszcze się nie zakończył lub nie ma go na screenie, pomiń go.
Zwróć WYŁĄCZNIE czysty JSON:
[
  {
"marketId": "mkt_...",
"winningOptionId": "opt_...",
"matchScore": "2:1",
"reason": "Krótkie wyjaśnienie wyniku ze screena"
  }
]`;

    const data = await callGeminiWithFallback(localApiKey, {
      contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType, data: base64Data } }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
    });

    const parsed = parseJsonFromGeminiText(extractTextFromGeminiData(data));
    const arr = Array.isArray(parsed) ? parsed: (parsed.matches || parsed.settlements || [parsed]);

    pendingSofaSettlements = arr.filter(item => {
      if (!item || !item.marketId || !item.winningOptionId) return false;
      const mkt = activeMarkets.find(m => m.id === item.marketId);
      const opt = mkt?.options?.find(o => o.id === item.winningOptionId);
      return Boolean(mkt && opt);
    }).map(item => ({ ...item, source: 'Screen' }));

    renderSofaSettlementPreview();
    if (pendingSofaSettlements.length > 0) {
      if (statusBox) statusBox.textContent = `Dopasowano ${pendingSofaSettlements.length} zakończonych zakładów ze zrzutu ekranu! Sprawdź poniżej i zatwierdź.`;
      showToast(`Wykryto ${pendingSofaSettlements.length} wyników pasujących do otwartych zakładów!`, 'success');
    } else {
      if (statusBox) statusBox.textContent = 'Nie znaleziono na zrzucie zakończonych meczów pasujących do obecnie otwartych zakładów.';
      showToast('Brak dopasowanych zakończonych meczów na tym screenie.', 'warn');
    }
  } catch (err) {
    if (statusBox) statusBox.textContent = 'Błąd analizy screena: ' + err.message;
    showToast('Błąd analizy screena: ' + err.message, 'error');
  }
}


// ================= BOT ROZLICZAJĄCY ZAKŁADY EKIPY (NASZE: 2v2, PC, TYGODNIOWE ZAKŁADY) =================
function buildWeeklyBetsStatsSnapshot() {
  const now = new Date();
  const dayOfWeek = (now.getDay() + 6) % 7; // 0 = Poniedziałek, 6 = Niedziela
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
  const mondayStr = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);
  const sevenDaysStr = `${sevenDaysAgo.getFullYear()}-${String(sevenDaysAgo.getMonth() + 1).padStart(2, '0')}-${String(sevenDaysAgo.getDate()).padStart(2, '0')}`;

  const weekMap = {};
  const last7Map = {};
  (appState.members || []).forEach(m => {
    weekMap[m.id] = 0;
    last7Map[m.id] = 0;
  });

  (appState.events || []).forEach(ev => {
    if (ev.category !== 'BET_ELO' && ev.mode !== 'BET_TRANSFER') return;
    const dStr = String(ev.date || '');
    if (!ev.customDeltas) return;
    Object.entries(ev.customDeltas).forEach(([pid, rawDelta]) => {
      const val = Number(rawDelta) || 0;
      if (dStr >= mondayStr) weekMap[pid] = Math.round(((weekMap[pid] || 0) + val) * 10) / 10;
      if (dStr >= sevenDaysStr) last7Map[pid] = Math.round(((last7Map[pid] || 0) + val) * 10) / 10;
    });
  });

  const lines = (appState.members || []).map(m => {
    const alias = m.alias2v2 ? ` (${m.alias2v2})` : '';
    const wVal = weekMap[m.id] || 0;
    const l7Val = last7Map[m.id] || 0;
    return `- ${m.name}${alias}: ten tydzień (od ${mondayStr}) = ${wVal >= 0 ? '+' : ''}${wVal.toFixed(1)} PC | ostatnie 7 dni = ${l7Val >= 0 ? '+' : ''}${l7Val.toFixed(1)} PC`;
  });
  return `=== BILANS PC Z ZAKŁADÓW (WYLICZONY MATEMATYCZNIE Z BAZY) ===
${lines.join('\n')}`;
}

async function settleCrewBetsWithBot() {
  const activeCrew = (appState.markets || []).filter(m => m.status === 'ACTIVE' && getEffectiveBetType(m) === 'OUR');
  if (activeCrew.length === 0) {
    showToast('Brak otwartych zakładów Ekipy (NASZE) do rozliczenia.', 'info');
    return;
  }

  if (!appConfig.geminiKey || appConfig.geminiKey.trim().length < 10) {
    showToast('Wpisz lokalny klucz Gemini API w zakładce Opcje, aby uruchomić Bota Ekipy.', 'warn');
    return;
  }

  const btn = document.getElementById('crewBotSettleBtn');
  const statusBox = document.getElementById('sofaSettleStatusBox');
  const origHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = 'Bot analizuje bazę...'; }
  if (statusBox) {
    statusBox.classList.remove('hidden');
    statusBox.textContent = `Bot Ekipy sprawdza ${activeCrew.length} zakładów względem aktualnych tabel PC, Ligi 2v2 i historii meczów...`;
  }

  try {
    const fullTablesContext = buildFullTablesContextForAI('');
    const weeklyBetsContext = buildWeeklyBetsStatsSnapshot();

    const recent2v2 = (appState.league2v2?.history || []).slice(-10).reverse().map((h, i) => {
      const r = h.report;
      if (!r) return '';
      return `${i + 1}. [${(h.timestamp || '').slice(0, 16)}] WYGRANI: ${r.w1?.name} & ${r.w2?.name} vs PRZEGRANI: ${r.l1?.name} & ${r.l2?.name} (Delta: +/-${r.delta} ELO)`;
    }).filter(Boolean).join('\n');

    const marketsSummary = activeCrew.map(m => ({
      marketId: m.id,
      title: m.title,
      createdAt: m.createdAt || '',
      lockAt: m.lockAt || '',
      options: (m.options || []).map(o => ({ optionId: o.id, label: o.label }))
    }));

    const nowIso = new Date().toISOString();
    const prompt = `Jesteś precyzyjnym Botem Rozliczającym Zakłady Wewnętrzne (Ekipowe) w aplikacji cwELO.
Aktualna data i czas: ${nowIso}.

OTRZYMUJESZ TWARDE DANE Z BAZY APLIKACJI:
${fullTablesContext}

${weeklyBetsContext}

=== OSTATNIE 10 MECZÓW LIGI 2v2 (OD NAJNOWSZEGO) ===
${recent2v2 || 'Brak historii meczów 2v2 w tym sezonie'}

LISTA OTWARTYCH ZAKŁADÓW EKIPY DO SPRAWDZENIA:
${JSON.stringify(marketsSummary, null, 2)}

RYGORYSTYCZNE ZASADY ROZLICZANIA:
1. Rozliczaj TYLKO te zakłady, które można jednoznacznie i matematycznie rozstrzygnąć na podstawie powyższych danych z bazy!
2. Jeśli zakład dotyczy warunku "do końca sezonu" lub konkretnej daty w przyszłości (np. 01.12.2026), a ta data JESZCZE NIE MINĘŁA:
   - Zwróć "winningOptionId" TYLKO jeśli warunek został już matematycznie spełniony (np. ktoś JUŻ przekroczył 1100 lub 1150 ELO).
   - Jeśli warunek jeszcze nie zaszedł i termin trwa, POMIŃ ten zakład (nie umieszczaj go w tablicy wynikowej, nie zgaduj!).
3. Jeśli zakład dotyczy "najbliższego pojedynczego meczu" po dacie utworzenia zakładu (createdAt), sprawdź w "OSTATNIE 10 MECZÓW LIGI 2v2", czy po dacie createdAt odbył się już taki mecz. Jeśli nie — pomiń.
4. Jeśli zakład dotyczy bilansu PC z zakładów "w tym tygodniu", użyj WYŁĄCZNIE liczb z sekcji "BILANS PC Z ZAKŁADÓW".
5. W polu "scoreSummary" podaj krótki, konkretny dowód liczbowy z bazy (np. "Cancer: 1116 ELO (#1), Firstu: 989 ELO" albo "Jargolek: +45.0 PC vs Firstu: +12.0 PC").

Zwróć WYŁĄCZNIE czysty JSON (tablica rozstrzygniętych zakładów; pusta tablica [] jeśli żaden nie jest jeszcze gotowy do rozliczenia):
[
  {
"marketId": "id_zakladu",
"winningOptionId": "id_zwycieskiej_opcji",
"scoreSummary": "Konkretny dowód liczbowy z bazy"
  }
]`;

    const data = await callGeminiWithFallback(appConfig.geminiKey.trim(), {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
    });

    const parsed = parseJsonFromGeminiText(extractTextFromGeminiData(data));
    const arr = Array.isArray(parsed) ? parsed : (parsed.settlements || parsed.matches || []);

    const botMatched = arr.filter(item => {
      if (!item || !item.marketId || !item.winningOptionId) return false;
      const mkt = activeCrew.find(m => m.id === item.marketId);
      return mkt && (mkt.options || []).some(o => o.id === item.winningOptionId);
    }).map(item => ({
      marketId: item.marketId,
      winningOptionId: item.winningOptionId,
      scoreSummary: `[Bot Ekipy] ${item.scoreSummary || 'Potwierdzono z bazy'}`
    }));

    const mergedMap = new Map();
    pendingSofaSettlements.forEach(x => mergedMap.set(x.marketId, x));
    botMatched.forEach(x => mergedMap.set(x.marketId, x));
    pendingSofaSettlements = Array.from(mergedMap.values());

    renderSofaSettlementPreview();
    if (botMatched.length > 0) {
      if (statusBox) statusBox.textContent = `Bot Ekipy rozstrzygnął ${botMatched.length} z ${activeCrew.length} zakładów Ekipy na podstawie danych z bazy! Zweryfikuj dowody poniżej i zatwierdź.`;
      showToast(`Bot Ekipy dopasował ${botMatched.length} zakładów!`, 'success');
    } else {
      if (statusBox) statusBox.textContent = `Bot Ekipy sprawdził ${activeCrew.length} zakładów – żaden nie jest jeszcze jednoznacznie rozstrzygnięty (np. termin do końca sezonu jeszcze trwa lub brak nowych meczów).`;
      showToast('Brak jednoznacznie rozstrzygniętych zakładów Ekipy.', 'info');
    }
  } catch (err) {
    if (statusBox) statusBox.textContent = `Błąd Bota Ekipy: ${err.message}`;
    showToast('Błąd Bota Ekipy: ' + err.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
  }
}

function renderSofaSettlementPreview() {
  const wrap = document.getElementById('sofaSettlePreviewWrap');
  const list = document.getElementById('sofaSettleMatchesList');
  if (!wrap || !list) return;

  if (pendingSofaSettlements.length === 0) {
    wrap.classList.add('hidden');
    return;
  }

  wrap.classList.remove('hidden');
  list.innerHTML = pendingSofaSettlements.map((item, idx) => {
    const mkt = (appState.markets || []).find(m => m.id === item.marketId);
    if (!mkt) return '';
    const optionsSelectHtml = (mkt.options || []).map(o =>
      `<option value="${o.id}" ${o.id === item.winningOptionId ? 'selected': ''}>Wygrało: ${escapeHtml(o.label)} (${Number(o.odds).toFixed(2)}x)</option>`
   ).join('');

    const srcTag = item.source
      ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">${escapeHtml(item.source)}</span>`
      : '';

    return `
      <div class="bg-zinc-950/90 border border-emerald-500/40 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <label class="flex items-center gap-2.5 flex-1 cursor-pointer">
          <input type="checkbox" class="sofa-settle-checkbox w-4 h-4 rounded bg-zinc-900 border-zinc-700 text-emerald-500" data-idx="${idx}" checked />
          <div>
            <div class="font-bold text-white flex flex-wrap items-center gap-1.5">
              <span>${escapeHtml(mkt.title)}</span>
              <span class="text-emerald-400 font-mono">[${escapeHtml(item.matchScore || '?')}]</span>
              ${srcTag}
            </div>
            <div class="text-[11px] text-zinc-400">${escapeHtml(item.reason || '')} • Głosów w puli: ${(mkt.wagers || []).length}</div>
          </div>
        </label>
        <select onchange="pendingSofaSettlements[${idx}].winningOptionId = this.value" class="bg-zinc-900 border border-emerald-500/40 rounded-lg px-2.5 py-1.5 text-xs font-bold text-emerald-300 focus:outline-none">
          ${optionsSelectHtml}
        </select>
      </div>
    `;
  }).join('');
}

function clearSofaSettlePreview() {
  pendingSofaSettlements = [];
  document.getElementById('sofaSettlePreviewWrap')?.classList.add('hidden');
  document.getElementById('sofaSettleStatusBox')?.classList.add('hidden');
}

async function confirmBatchSofaSettlement() {
  const checkboxes = Array.from(document.querySelectorAll('.sofa-settle-checkbox:checked'));
  if (checkboxes.length === 0) {
    showToast('Zaznacz przynajmniej 1 zakład do rozliczenia!', 'warn');
    return;
  }

  await ensureFreshStateBeforeWrite();
  let settledCount = 0;
  const settledTitles = [];

  checkboxes.forEach(cb => {
    const idx = Number(cb.getAttribute('data-idx'));
    const item = pendingSofaSettlements[idx];
    if (!item) return;

    const targetMkt = (appState.markets || []).find(m => m.id === item.marketId && m.status === 'ACTIVE');
    if (!targetMkt) return;
    const winOpt = (targetMkt.options || []).find(o => o.id === item.winningOptionId);
    if (!winOpt) return;

    const { creatorCommission } = settleMarketIntoEvent(targetMkt, winOpt, {
      sourceLabel: item.source || 'Sofa/Flashscore',
      matchScore: item.matchScore || '',
      eventIdSuffix: '_' + idx,
      allowUnbalancedParimutuel: true
    });
    settledCount++;
    const commSuffix = creatorCommission ? ` (Twórca: +${creatorCommission.amount.toFixed(1)} PC)` : '';
    settledTitles.push(`${targetMkt.title} → ${winOpt.label}${commSuffix}`);
  });

  clearSofaSettlePreview();
  await persistState();
  populateAdminEditorFields();
  renderAll();

  if (settledCount > 0) {
    showToast(`Rozliczono automatycznie ${settledCount} zakładów!`, 'success');
    sendDiscordWebhookNotification(`Auto-Rozliczenie (${settledCount} zakładów)`, settledTitles.join('\n'), 0x10b981);
  }
}

// ================= STATYSTYKI / WRAPPED =================
function renderWrappedStats(stats) {
  renderWrappedAiModeUI();
  if (stats.length > 0) {
    const skillSorted = [...stats].sort((a, b) => (b.skillEloNet + b.season2v2Net) - (a.skillEloNet + a.season2v2Net));
    const grindSorted = [...stats].sort((a, b) => b.shieldEloNet - a.shieldEloNet);

    const topSkillVal = skillSorted[0].skillEloNet + skillSorted[0].season2v2Net;
    document.getElementById('statSkillKing').textContent = skillSorted[0].member.name;
    document.getElementById('statSkillKingSub').textContent = `${topSkillVal >= 0 ? '+': ''}${topSkillVal.toFixed(1)} PC z wydarzeń i Ligi 2v2`;

    document.getElementById('statGrindKing').textContent = grindSorted[0].member.name;
    document.getElementById('statGrindKingSub').textContent = `+${grindSorted[0].shieldEloNet.toFixed(1)} PC z Tarczy Aktywności`;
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
    document.getElementById('statNemesis').textContent = `${n1} vs ${n2}`;
    document.getElementById('statNemesisSub').textContent = `${nem.bestV} meczów przeciwko sobie`;
  }

  const duo = topPair(duoWinCounts);
  if (duo.bestK) {
    const [a, b] = duo.bestK.split('|');
    const n1 = appState.members.find(m => m.id === a)?.name || '?';
    const n2 = appState.members.find(m => m.id === b)?.name || '?';
    document.getElementById('statBestDuo').textContent = `${n1} & ${n2}`;
    document.getElementById('statBestDuoSub').textContent = `${duo.bestV} wspólnych zwycięstw`;
  }

  document.getElementById('eloBreakdownChart').innerHTML = stats.map(st => {
    const muscleNet = Math.round((st.skillEloNet + st.season2v2Net) * 10) / 10;
    const muscleSign = muscleNet >= 0 ? '+': '';
    const betsNet = Math.round((st.betsEloNet || 0) * 10) / 10;
    const betsSign = betsNet >= 0 ? '+': '';
    const frameMeta = getAvatarFrameRenderMeta(st.member.id);
    return `
      <div class="bg-zinc-950/70 border border-zinc-800 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="flex items-center gap-2 font-bold text-white">
          <span class="w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${frameMeta ? frameMeta.cssClasses : ''}" style="background:${st.member.color}" title="${escapeHtml(frameMeta ? frameMeta.badgeTitle : '')}">${renderPlayerAvatarSvg(st.member.id, 'rounded-full')}</span>
          <span>${escapeHtml(st.member.name)}</span>
        </div>
        <div class="flex flex-wrap items-center gap-3 font-mono">
          <span class="${muscleNet >= 0 ? 'text-emerald-400': 'text-rose-400'}">Mięśnie (Wyd.+2v2): <strong>${muscleSign}${muscleNet.toFixed(1)}</strong></span>
          <span class="${betsNet >= 0 ? 'text-amber-300': 'text-rose-400'}">Mózg (Zakłady): <strong>${betsSign}${betsNet.toFixed(1)}</strong></span>
          <span class="text-indigo-300">Tarcza: <strong>+${st.shieldEloNet.toFixed(1)}</strong></span>
          ${st.adminOffset ? `<span class="text-rose-300">Korekta: <strong>${st.adminOffset > 0 ? '+': ''}${st.adminOffset.toFixed(1)}</strong></span>`: ''}
          <span class="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold">Razem: ${st.elo.toFixed(1)} PC</span>
        </div>
      </div>
    `;
  }).join('');

  const daysNames = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
  const dayCounts = [0, 0, 0, 0, 0, 0, 0];
  appState.events.forEach(ev => {
    const d = new Date(ev.date);
    if (!isNaN(d)) dayCounts[d.getDay()] += 1;
  });
  const maxDay = Math.max(1, ...dayCounts);
  const order = [1, 2, 3, 4, 5, 6, 0];
  document.getElementById('weekdayChart').innerHTML = order.map(idx => {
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



// ================= ASYSTENT AI WRAPPED (TRYBY ROZMOWY + HISTORIA W SESJI) =================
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
    systemInstruction: 'Jesteś błyskotliwym komentatorem sportowym "cwELO Wrapped 2026". Odpowiadaj po polsku z energią, humorem i barwnym stylem komentatorskim, ale zawsze opierając się na prawdziwych imionach, ksywkach i liczbach z przekazanych tabel.'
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

let wrappedChatHistory = [];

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
    // Łączymy słowa kluczowe z bieżącego pytania oraz 2 ostatnich tur rozmowy, żeby dopytywania zachowały kontekst z historii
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


// ================= SYSTEM 30 ODZNAK (3 POZIOMY: I BRĄZ, II SREBRO, III ZŁOTO) =================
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

  // V. RELACJE & DUETY (2)
  { id: 'b_soc_duo', cat: 'SOCIAL', icon: 'DU', name: 'Żelazne Duo', desc: 'Wspólne wygrane w jednej drużynie z tym samym partnerem', unit: 'W', tiers: [4, 10, 20] },
  { id: 'b_soc_nemesis', cat: 'SOCIAL', icon: 'DU', name: 'Kat Nemezis', desc: 'Wygrane przeciwko temu samemu rywalowi po drugiej stronie', unit: 'W', tiers: [4, 10, 20] },
  { id: 'b_advent_2026', cat: 'IRL', icon: '24', name: 'Kalendarz 2026', desc: 'Otwarte okienka w Kalendarzu Adwentowym 2026 (24 = Złota Obramówka)', unit: 'dni', tiers: [8, 16, 24] },
  { id: 'b_spotify_wrapped_2026', cat: 'SOCIAL', icon: 'SW', name: 'Spotify Wrapped 2026', desc: 'Udział w obu fazach gry Spotify Wrapped 2026 (TOP 5 + Quiz Audio)', unit: 'fazy', tiers: [1, 2, 2] }
];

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
    if (!isWin && !isLose) return;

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
let currentProfileMemberId = null;
let currentProfileBadgeFilter = 'ALL';

function renderSettingsBadgeSelector(forcedMemberId = null, simData = null) {
  const sel = document.getElementById('cfgBadgeMemberSelect');
  const container = document.getElementById('settingsBadgesContainer');
  if (!sel || !container) return;

  const targetId = forcedMemberId || sel.value || appConfig.myMemberId || appState.members[0]?.id || '';
  sel.innerHTML = appState.members.map(m =>
    `<option value="${m.id}" ${m.id === targetId ? 'selected': ''}>${escapeHtml(m.name)}</option>`
 ).join('');

  const member = appState.members.find(m => m.id === targetId);
  if (!member) {
    container.innerHTML = `<div class="text-xs text-zinc-500">Brak graczy w ekipie.</div>`;
    return;
  }

  const allBadges = computeMemberBadgesData(member.id, simData);
  const unlocked = allBadges.filter(b => b.level > 0);
  const pinned = Array.isArray(member.pinnedBadges) ? member.pinnedBadges: [];

  if (unlocked.length === 0) {
    container.innerHTML = `<div class="bg-zinc-950/70 border border-zinc-800 rounded-xl p-4 text-xs text-zinc-400">Gracz <strong>${escapeHtml(member.name)}</strong> nie odblokował jeszcze żadnej odznaki. Kliknij przycisk <strong>„Otwórz Pełny Profil”</strong>, aby sprawdzić postęp do wszystkich 30 odznak!</div>`;
    return;
  }

  const badgesButtons = unlocked.map(b => {
    const tm = getBadgeTierMeta(b.level);
    const isPinned = pinned.includes(b.id);
    const activeRing = isPinned ? 'ring-2 ring-amber-400 bg-amber-500/25': 'opacity-85 hover:opacity-100';
    return `
      <button type="button" onclick="togglePinBadge('${member.id}', '${b.id}')" class="px-3 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-2 ${tm.cls} ${activeRing}" title="${escapeHtml(b.desc)} (${b.currentValue} ${b.unit})">
        <span class="w-6 h-6 rounded bg-zinc-950 border border-zinc-800 flex items-center justify-center text-[10px] font-mono font-bold text-zinc-400 shrink-0">${b.icon}</span>
        <div class="text-left">
          <div class="flex items-center gap-1">
            <span>${escapeHtml(b.name)}</span>
            <span class="text-[10px] font-mono px-1 rounded bg-black/30">Poz. ${tm.roman}</span>
            ${isPinned ? '<span class="text-[10px] text-amber-300"></span>': ''}
          </div>
          <div class="text-[10px] opacity-80 font-mono">${b.currentValue} ${b.unit}</div>
        </div>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="text-xs text-zinc-300 flex flex-wrap items-center justify-between gap-2">
      <span>Odblokowane odznaki gracza <strong>${escapeHtml(member.name)}</strong> (${unlocked.length}/30) – kliknij, aby przypiąć do tabeli (wybrano: <strong>${pinned.length}/3</strong>):</span>
      ${pinned.length > 0 ? `<button type="button" onclick="clearPinnedBadges('${member.id}')" class="text-[11px] text-amber-300 hover:underline">Resetuj na Auto (3 najwyższe)</button>`: '<span class="text-[11px] text-zinc-400">Tryb: Auto (3 najwyższe)</span>'}
    </div>
    <div class="flex flex-wrap gap-2 pt-1">${badgesButtons}</div>
  `;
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

  const av = document.getElementById('profAvatar');
  if (av) {
    av.style.background = member.color || '#6366f1';
    av.innerHTML = renderPlayerAvatarSvg(member.id, 'rounded-2xl');
    const frameMeta = getAvatarFrameRenderMeta(member.id);
    av.className = `w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg ${frameMeta ? frameMeta.cssClasses : ''}`;
    av.title = frameMeta ? frameMeta.badgeTitle : '';
  }
  renderProfileWardrobeSection(member);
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

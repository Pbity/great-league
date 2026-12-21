// ================= EVENT MIESIĄCA (2027) & ARCHIWUM 2026 (KALENDARZ, SPOTIFY, WRAPPED AI) =================
let currentEventsArchiveSubtab = 'monthly2027'; // 'monthly2027' | 'wrapped' | 'advent2026' | 'spotify2026'
let wrappedChatHistory = [];

function ensureSeason2027State() {
  if (!appState.season2027 || typeof appState.season2027 !== 'object') {
    appState.season2027 = {
      year: 2027,
      chaosWindowEnabled: false,
      chaosMinEvents: 3,
      monthlyEvents: []
    };
  }
  if (!Array.isArray(appState.season2027.monthlyEvents)) appState.season2027.monthlyEvents = [];
  return appState.season2027;
}

// --- ARCHIWUM 2026: HELPERY ODCZYTOWE ---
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

function getAdventDayState(memberId, dayNum) {
  const rawOpened = appState.advent2026?.players?.[memberId]?.openedDays;
  const existing = rawOpened?.['d' + dayNum] || rawOpened?.[String(dayNum)];
  if (existing && typeof existing === 'object') {
    return { status: 'OPENED', openedInfo: existing };
  }
  return { status: 'ARCHIVED_MISSED' };
}

// --- NAWIGACJA PODZAKŁADEK W EVENTY / ARCHIWUM ---
function switchEventsArchiveSubtab(subtab) {
  currentEventsArchiveSubtab = ['monthly2027', 'wrapped', 'advent2026', 'spotify2026'].includes(subtab) ? subtab : 'monthly2027';
  renderEventsArchiveTab();
}

function renderEventsArchiveTab(simData = null) {
  const sim = simData || runChronologicalSimulation();
  ['monthly2027', 'wrapped', 'advent2026', 'spotify2026'].forEach(k => {
    const panel = document.getElementById(`eventsSub-${k}`);
    const btn = document.getElementById(`eventsSubBtn-${k}`);
    if (panel) panel.classList.toggle('hidden', k !== currentEventsArchiveSubtab);
    if (btn) {
      btn.className = k === currentEventsArchiveSubtab
        ? 'px-3 py-1.5 rounded-lg text-xs font-bold transition bg-zinc-100 text-zinc-950'
        : 'px-3 py-1.5 rounded-lg text-xs font-semibold transition text-zinc-400 hover:text-white';
    }
  });

  if (currentEventsArchiveSubtab === 'monthly2027') {
    renderMonthlyEvent2027Panel();
  } else if (currentEventsArchiveSubtab === 'wrapped') {
    renderWrappedStats(sim.sortedLeaderboard);
  } else if (currentEventsArchiveSubtab === 'advent2026') {
    renderArchive2026Advent();
  } else if (currentEventsArchiveSubtab === 'spotify2026') {
    renderArchive2026Spotify();
  }
}

// ================= EVENT MIESIĄCA (2027) — UNIWERSALNY SLOT =================
function renderMonthlyEvent2027Panel() {
  const container = document.getElementById('monthlyEvent2027Container');
  if (!container) return;

  const s27 = ensureSeason2027State();
  const events = s27.monthlyEvents || [];
  const activeEv = events.find(e => e.status === 'ACTIVE') || null;
  const pastEvs = events.filter(e => e.status !== 'ACTIVE');

  let activeHtml = '';
  if (!activeEv) {
    activeHtml = `
      <div class="bg-zinc-900/80 border border-indigo-500/30 rounded-2xl p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">SEZON 2027</span>
            <h3 class="text-lg font-extrabold text-white mt-1.5">Brak aktywnego Eventu Miesiąca</h3>
            <p class="text-xs text-zinc-400 mt-1">Admin może w dowolnym momencie uruchomić nowy Event Miesiąca z jednego z 4 gotowych szablonów (Wyzwanie IRL, Turniej Typera, Sprint 2v2, Event/Quiz Ekipy).</p>
          </div>
          <button type="button" onclick="openAdminPinModal(() => openAdminEditorModal('events2027'))" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow transition">
            Skonfiguruj w Panelu Admina →
          </button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-zinc-800/80">
          ${Object.values(EVENT_MONTH_TEMPLATES).map(tpl => `
            <div class="bg-zinc-950/80 border border-zinc-800 rounded-xl p-3 space-y-1.5">
              <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${tpl.badge}">${escapeHtml(tpl.name)}</span>
              <p class="text-[11px] text-zinc-400 leading-snug pt-1">${escapeHtml(tpl.defaultDesc)}</p>
              <div class="text-[10px] font-mono text-zinc-500">${escapeHtml(tpl.defaultPrize)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else {
    const tpl = EVENT_MONTH_TEMPLATES[activeEv.templateId] || EVENT_MONTH_TEMPLATES.IRL_CHALLENGE;
    const rows = (appState.members || []).map(m => ({
      member: m,
      score: Number(activeEv.scores?.[m.id]) || 0
    })).sort((a, b) => b.score - a.score);

    const rowsHtml = rows.map((r, idx) => `
      <div class="bg-zinc-950/80 border ${idx === 0 && r.score > 0 ? 'border-amber-400/50' : 'border-zinc-800'} rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-6 text-xs font-mono font-bold ${idx === 0 ? 'text-amber-400' : (idx === 1 ? 'text-zinc-300' : (idx === 2 ? 'text-orange-400' : 'text-zinc-500'))}">${String(idx + 1).padStart(2, '0')}</span>
          ${renderAvatarHtml(r.member, { size: 'sm', showFrame: true })}
          <span class="text-xs sm:text-sm font-bold text-white truncate">${escapeHtml(r.member.name)}</span>
        </div>
        <span class="text-sm font-mono font-extrabold ${r.score > 0 ? 'text-emerald-400' : 'text-zinc-500'}">${r.score} ${escapeHtml(activeEv.unit || tpl.unit || 'pkt')}</span>
      </div>
    `).join('');

    activeHtml = `
      <div class="bg-zinc-900/90 border border-indigo-500/45 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xl">
        <div class="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-4">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${tpl.badge}">${escapeHtml(tpl.name)}</span>
              <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">AKTYWNY • ${escapeHtml(activeEv.monthLabel || '2027')}</span>
            </div>
            <h3 class="text-lg sm:text-xl font-extrabold text-white">${escapeHtml(activeEv.title)}</h3>
            <p class="text-xs text-zinc-400">${escapeHtml(activeEv.desc || tpl.defaultDesc)}</p>
          </div>
          <div class="bg-zinc-950/90 border border-amber-500/30 rounded-xl px-3.5 py-2 text-xs max-w-xs">
            <div class="text-[10px] font-bold uppercase text-amber-300">Pula Nagród</div>
            <div class="text-[11px] text-zinc-300 mt-0.5">${escapeHtml(activeEv.prizeDesc || tpl.defaultPrize)}</div>
          </div>
        </div>
        <div class="space-y-2">${rowsHtml}</div>
      </div>
    `;
  }

  const historyHtml = pastEvs.length === 0 ? '' : `
    <div class="space-y-3 pt-2">
      <h4 class="text-xs font-bold uppercase tracking-wider text-zinc-400">Zakończone Eventy Miesiąca 2027 (${pastEvs.length})</h4>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${pastEvs.map(ev => {
          const tpl = EVENT_MONTH_TEMPLATES[ev.templateId] || EVENT_MONTH_TEMPLATES.IRL_CHALLENGE;
          const top3 = (appState.members || [])
            .map(m => ({ name: m.name, score: Number(ev.scores?.[m.id]) || 0 }))
            .filter(x => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 3);
          return `
            <div class="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 space-y-2 text-xs">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${tpl.badge}">${escapeHtml(tpl.name)}</span>
                <span class="text-[10px] font-mono text-zinc-400">${escapeHtml(ev.monthLabel || '')} • Zakończony</span>
              </div>
              <div class="font-extrabold text-white text-sm">${escapeHtml(ev.title)}</div>
              <div class="text-[11px] text-zinc-400">Podium: ${top3.length > 0 ? top3.map((x, i) => `#${i + 1} ${escapeHtml(x.name)} (${x.score})`).join(' • ') : 'Brak wyników'}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  container.innerHTML = activeHtml + historyHtml;
}

// ================= ARCHIWUM 2026: KALENDARZ ADWENTOWY (TYLKO DO ODCZYTU) =================
function renderArchive2026Advent() {
  const memberId = getAdventActiveMemberId();
  const playerSel = document.getElementById('archiveAdventPlayerSelect');
  if (playerSel) {
    const curSel = playerSel.value && (appState.members || []).some(m => m.id === playerSel.value)
      ? playerSel.value
      : memberId;
    playerSel.innerHTML = (appState.members || []).map(m =>
      `<option value="${m.id}" ${m.id === curSel ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
    ).join('');
  }
  const viewMemberId = playerSel?.value || memberId;
  const openedCount = getOpenedAdventDaysCount(viewMemberId);
  const pct = Math.min(100, Math.round((openedCount / 24) * 100));

  const pill = document.getElementById('adventProgressPill');
  if (pill) pill.textContent = `${openedCount} / 24 dni (Archiwum)`;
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
          <div class="rounded-xl p-3 border ${isTalon ? 'bg-pink-950/25 border-pink-500/40' : 'bg-zinc-900/90 border-amber-500/40'} flex flex-col justify-between gap-1.5 min-h-[92px]">
            <div class="flex items-center justify-between text-[11px] font-mono">
              <span class="font-extrabold text-amber-300">${day}.12</span>
              <span class="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">Otwarte</span>
            </div>
            <div class="text-xs font-bold text-white leading-snug">${escapeHtml(info.name || 'Odebrano')}</div>
          </div>
        `);
      } else {
        cards.push(`
          <div class="rounded-xl p-3 border border-zinc-800/70 bg-zinc-950/50 opacity-55 flex flex-col justify-between gap-1.5 min-h-[92px]">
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
        <div class="flex items-center gap-2.5 text-xs">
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
      feedEl.innerHTML = `<div class="text-zinc-500 text-center py-4">Brak archiwalnych wpisów z 2026.</div>`;
    } else {
      feedEl.innerHTML = feed.slice(0, 25).map(item => `
        <div class="bg-zinc-950/70 border border-zinc-800/80 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
          <div>
            <strong class="text-white">${escapeHtml(item.memberName)}</strong>
            <span class="text-zinc-400">${item.action === 'USED' ? 'użył:' : (item.action === 'CRATE_OPENED' ? 'otworzył skrzynkę:' : (item.action === 'EASTER_EGG_FRAME' ? 'odblokował sekret:' : (item.action === 'LEADER_DAILY_CRATE' || item.action === 'LEADER_WEEKLY_CRATE' || item.action === 'SEASON_2V2_CRATES' || item.action === 'MONTHLY_EVENT_REWARD' ? 'otrzymał:' : `otworzył ${item.day}.12:`)))}</span>
            <span class="font-semibold text-amber-300">${escapeHtml(item.rewardName)}</span>
          </div>
          <span class="text-[10px] font-mono text-zinc-500 shrink-0">${escapeHtml((item.timestamp || '').slice(0, 16))}</span>
        </div>
      `).join('');
    }
  }
}

// ================= ARCHIWUM 2026: SPOTIFY WRAPPED 2026 (TYLKO DO ODCZYTU) =================
function renderArchive2026Spotify() {
  const container = document.getElementById('archiveSpotify2026Box');
  if (!container) return;

  const winnerId = appState.archivedEvents?.spotifyWrapped2026WinnerId || '';
  const winner = (appState.members || []).find(m => m.id === winnerId) || null;
  const spotifyEvents = (appState.events || []).filter(ev => ev.category === 'SPOTIFY_WRAPPED_2026' || ev.mode === 'SPOTIFY_TRANSFER');
  const participants = (appState.members || []).map(m => ({
    member: m,
    phases: getSpotifyWrappedPhasesCompletedCount(m.id),
    isWinner: isSpotifyWrappedWinner2026(m.id)
  })).sort((a, b) => (b.isWinner ? 1 : 0) - (a.isWinner ? 1 : 0) || b.phases - a.phases);

  container.innerHTML = `
    <div class="bg-zinc-900/90 border border-emerald-500/35 rounded-2xl p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div>
          <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">ARCHIWUM 2026 • TYLKO DO ODCZYTU</span>
          <h3 class="text-lg font-extrabold text-white mt-1">Spotify Wrapped 2026 — Podsumowanie Eventu</h3>
          <p class="text-xs text-zinc-400">Event został zakończony i zarchiwizowany. Punkty PC, Ramka-Słuchawki oraz zamrożona odznaka Spotify Wrapped 2026 pozostały na kontach graczy.</p>
        </div>
        ${winner ? `
          <div class="flex items-center gap-3 bg-zinc-950/90 border border-emerald-500/40 rounded-xl px-3.5 py-2">
            ${renderAvatarHtml(winner, { size: 'md', showFrame: true, forcedFrameKey: 'headphones_wrapped_2026' })}
            <div>
              <div class="text-[10px] uppercase font-bold text-emerald-400">Mistrz Wrapped 2026</div>
              <div class="text-sm font-extrabold text-white">${escapeHtml(winner.name)}</div>
            </div>
          </div>
        ` : ''}
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="space-y-2">
          <div class="text-xs font-bold text-zinc-300 uppercase">Uczestnicy i zamrożone odznaki:</div>
          ${participants.map(p => `
            <div class="bg-zinc-950/75 border border-zinc-800 rounded-lg px-3 py-2 flex items-center justify-between text-xs">
              <div class="flex items-center gap-2">
                ${renderAvatarHtml(p.member, { size: 'xs', showFrame: true })}
                <span class="font-bold text-white">${escapeHtml(p.member.name)}</span>
                ${p.isWinner ? '<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">TOP 1</span>' : ''}
              </div>
              <span class="font-mono text-[11px] ${p.phases >= 2 ? 'text-emerald-400 font-bold' : 'text-zinc-500'}">${p.phases}/2 fazy</span>
            </div>
          `).join('')}
        </div>

        <div class="space-y-2">
          <div class="text-xs font-bold text-zinc-300 uppercase">Zapisane transfery PC w historii (${spotifyEvents.length}):</div>
          ${spotifyEvents.length === 0
            ? '<div class="text-xs text-zinc-500 bg-zinc-950/60 border border-zinc-800 rounded-lg p-3">Brak wpisów transferowych Spotify Wrapped 2026 w dzienniku PC.</div>'
            : spotifyEvents.map(ev => `
                <div class="bg-zinc-950/75 border border-zinc-800 rounded-lg p-3 space-y-1.5 text-xs">
                  <div class="font-bold text-white">${escapeHtml(ev.title)} <span class="text-[10px] font-mono text-zinc-400">(${ev.date})</span></div>
                  <div class="text-[11px] text-zinc-400">${escapeHtml(ev.comment || '')}</div>
                </div>
              `).join('')
          }
        </div>
      </div>
    </div>
  `;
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

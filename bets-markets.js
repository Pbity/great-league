// ================= ZAKŁADY PUNKTOWE PC (2 LUB WIĘCEJ OSÓB) =================
let selectedBetParticipantIds = new Set();

function openCreateBetModal() {
  if (appConfig.myMemberId && appState.members.some(m => m.id === appConfig.myMemberId)) {
    const others = appState.members.filter(m => m.id !== appConfig.myMemberId);
    selectedBetParticipantIds = new Set([appConfig.myMemberId, ...(others[0] ? [others[0].id]: [])]);
  } else {
    selectedBetParticipantIds = new Set(appState.members.slice(0, 2).map(m => m.id));
  }
  document.getElementById('betTitleInput').value = '';
  document.getElementById('betStakesInput').value = '20';
  const lockEl = document.getElementById('betLockAtInput');
  if (lockEl) lockEl.value = '';
  renderBetParticipantsSelector();
  updateCreateBetPoolPreview();
  document.getElementById('createBetModal').classList.remove('hidden');
}

function closeCreateBetModal() {
  document.getElementById('createBetModal').classList.add('hidden');
}

function setBetStakeQuick(val) {
  document.getElementById('betStakesInput').value = val;
  updateCreateBetPoolPreview();
}

function toggleBetParticipant(memberId) {
  if (selectedBetParticipantIds.has(memberId)) selectedBetParticipantIds.delete(memberId);
  else selectedBetParticipantIds.add(memberId);
  renderBetParticipantsSelector();
  updateCreateBetPoolPreview();
}

function toggleAllBetParticipants(selectAll) {
  if (selectAll) selectedBetParticipantIds = new Set(appState.members.map(m => m.id));
  else selectedBetParticipantIds.clear();
  renderBetParticipantsSelector();
  updateCreateBetPoolPreview();
}

function renderBetParticipantsSelector() {
  const container = document.getElementById('betParticipantsSelector');
  if (!container) return;
  const { ratingsMap } = runChronologicalSimulation();
  container.innerHTML = appState.members.map(m => {
    const isSel = selectedBetParticipantIds.has(m.id);
    const elo = Math.round(ratingsMap[m.id] || START_ELO);
    const cls = isSel
      ? 'bg-amber-500/20 text-amber-200 border-amber-500/50 shadow'
     : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700';
    return `
      <button type="button" onclick="toggleBetParticipant('${m.id}')" class="px-2.5 py-2 rounded-xl text-xs font-semibold border transition flex items-center justify-between gap-1.5 ${cls}">
        <span class="flex items-center gap-1.5 truncate">
          <span class="w-2 h-2 rounded-full shrink-0" style="background:${m.color}"></span>
          <span class="truncate">${escapeHtml(m.name)}</span>
        </span>
        <span class="text-[10px] font-mono opacity-80">${isSel ? '✓': elo}</span>
      </button>
    `;
  }).join('');
}

function updateCreateBetPoolPreview() {
  const count = selectedBetParticipantIds.size;
  const stakes = Number(document.getElementById('betStakesInput')?.value) || 0;
  const countEl = document.getElementById('betSelectedCountText');
  const poolEl = document.getElementById('betTotalPoolText');
  if (countEl) countEl.textContent = `${count} os.`;
  if (poolEl) poolEl.textContent = `${count * stakes} PC`;
}

function formatNowTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

// Sprawdza, czy zakład/rynek jest zablokowany ręcznie przez Admina LUB czy minęła już godzina rozpoczęcia meczu (lockAt)
function isItemEffectivelyLocked(item) {
  if (!item) return false;
  if (item.isLocked) return true;
  if (item.lockAt && String(item.lockAt).trim().length > 0) {
    const lockTime = new Date(item.lockAt).getTime();
    if (!isNaN(lockTime) && Date.now() >= lockTime) {
      return true;
    }
  }
  return false;
}

function formatLockAtDisplay(lockAtStr) {
  if (!lockAtStr) return '';
  const d = new Date(lockAtStr);
  if (isNaN(d.getTime())) return String(lockAtStr);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Konwertuje godzinę ze screena bukmachera (np. "20:45", "Jutro 20:45", "12.11 21:00", "2026-11-12T20:45") na format datetime-local (YYYY-MM-DDTHH:MM)
function normalizeStartTimeFromAI(rawStr) {
  if (!rawStr) return '';
  const s = String(rawStr).trim();
  if (!s || s === 'null' || s === 'brak') return '';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return s.slice(0, 16);

  const targetDate = new Date();
  const lower = s.toLowerCase();
  if (lower.includes('pojutrze')) {
    targetDate.setDate(targetDate.getDate() + 2);
  } else if (lower.includes('jutro') || lower.includes('tomorrow')) {
    targetDate.setDate(targetDate.getDate() + 1);
  }

  const pad = (n) => String(n).padStart(2, '0');
  let year = targetDate.getFullYear();
  let month = targetDate.getMonth() + 1;
  let day = targetDate.getDate();

  const dateMatch = s.match(/(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?/);
  if (dateMatch) {
    day = parseInt(dateMatch[1], 10);
    month = parseInt(dateMatch[2], 10);
    if (dateMatch[3]) {
      year = parseInt(dateMatch[3], 10);
      if (year < 100) year += 2000;
    }
  }

  const timeMatch = s.match(/(\d{1,2}):(\d{2})/);
  if (!timeMatch) return '';
  const hours = parseInt(timeMatch[1], 10);
  const mins = parseInt(timeMatch[2], 10);
  if (hours > 23 || mins > 59) return '';

  return `${year}-${pad(month)}-${pad(day)}T${pad(hours)}:${pad(mins)}`;
}

function toggleGlobalAiAutoLock(enabled) {
  aiSuggestedMarketsBuffer.forEach(item => {
    if (enabled && item.detectedStartTime) {
      item.lockAt = item.detectedStartTime;
    } else if (!enabled) {
      item.lockAt = '';
    }
  });
  renderAiSuggestedBets();
}

let _lastLockStateSignature = '';
function getActiveLocksSignature() {
  const items = [...(appState.markets || []), ...(appState.bets || [])].filter(x => x.status === 'ACTIVE' && x.lockAt);
  return items.map(x => `${x.id}:${isItemEffectivelyLocked(x) ? 1 : 0}`).join('|');
}

// Co 15 sekund sprawdza, czy któryś otwarty zakład właśnie przekroczył godzinę startu meczu (przerysowuje TYLKO przy zmianie statusu!)
setInterval(() => {
  if (document.hidden || currentActiveTab !== 'bets') return;
  const sig = getActiveLocksSignature();
  if (sig !== _lastLockStateSignature) {
    _lastLockStateSignature = sig;
    const simData = runChronologicalSimulation();
    renderActiveBetsSection(simData.ratingsMap);
  }
}, 15000);

async function confirmCreateBet() {
  const title = document.getElementById('betTitleInput').value.trim();
  const stakes = Math.max(1, Number(document.getElementById('betStakesInput').value) || 20);
  const participantIds = Array.from(selectedBetParticipantIds);

  if (!title) {
    showToast('Wpisz temat / warunek zakładu!', 'warn');
    return;
  }
  if (participantIds.length < 2) {
    showToast('Zaznacz minimum 2 osoby biorące udział w zakładzie!', 'warn');
    return;
  }

  await ensureFreshStateBeforeWrite();
  if (!Array.isArray(appState.bets)) appState.bets = [];

  const nowStamp = formatNowTimestamp();
  const participantTimestamps = {};
  participantIds.forEach(pid => { participantTimestamps[pid] = nowStamp; });

  const lockAtVal = (document.getElementById('betLockAtInput')?.value || '').trim();
  const newBet = {
    id: 'bet_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    title,
    stakes,
    participantIds,
    participantTimestamps,
    isLocked: false,
    lockAt: lockAtVal,
    status: 'ACTIVE',
    winnerIds: [],
    createdAt: nowStamp
  };

  appState.bets.unshift(newBet);
  closeCreateBetModal();
  await persistState();
  renderAll();
  showToast(`Dodano zakład "${title}" (${nowStamp})!`, 'success');
  sendDiscordWebhookNotification(`Nowa Pula Wieloosobowa: ${title}`, `Stawka wejścia: ${stakes} PC/os.`, 0xf59e0b);
}

async function joinExistingBet(betId, memberId) {
  await ensureFreshStateBeforeWrite();
  const bet = (appState.bets || []).find(b => b.id === betId && b.status === 'ACTIVE');
  if (!bet) return;
  if (isItemEffectivelyLocked(bet)) {
    showToast('Obstawianie tego zakładu zostało już zamknięte (mecz się rozpoczął)!', 'error');
    return;
  }
  if (!Array.isArray(bet.participantIds)) bet.participantIds = [];
  if (bet.participantIds.includes(memberId)) {
    showToast('Ta osoba jest już uczestnikiem tego zakładu!', 'warn');
    return;
  }
  const nowStamp = formatNowTimestamp();
  bet.participantIds.push(memberId);
  if (!bet.participantTimestamps || typeof bet.participantTimestamps !== 'object') {
    bet.participantTimestamps = {};
  }
  bet.participantTimestamps[memberId] = nowStamp;

  await persistState();
  renderAll();
  const m = appState.members.find(x => x.id === memberId);
  showToast(`${m ? m.name: 'Gracz'} dołączył do zakładu o ${nowStamp}!`, 'success');
}

function openResolveBetModal(betId) {
  const bet = (appState.bets || []).find(b => b.id === betId);
  if (!bet) return;
  document.getElementById('resolveBetIdInput').value = bet.id;
  document.getElementById('resolveBetTitleText').textContent = `${bet.title} (Stawka: ${bet.stakes} PC/os. • Pula: ${(bet.participantIds?.length || 0) * bet.stakes} PC)`;

  const container = document.getElementById('resolveBetWinnersContainer');
  container.innerHTML = (bet.participantIds || []).map(pid => {
    const m = getMemberMap().get(pid);
    if (!m) return '';
    return `
      <label class="flex items-center justify-between bg-zinc-900 hover:bg-zinc-800/80 p-3 rounded-xl border border-zinc-800 cursor-pointer transition">
        <span class="flex items-center gap-2.5">
          <input type="checkbox" name="resolveBetWinnerCheckbox" value="${m.id}" class="w-4 h-4 rounded bg-zinc-950 border-zinc-700 text-emerald-500 focus:ring-0" />
          <span class="w-3 h-3 rounded-full" style="background:${m.color}"></span>
          <span class="text-xs sm:text-sm font-bold text-white">${escapeHtml(m.name)}</span>
        </span>
        <span class="text-[11px] font-mono text-emerald-400">Zwycięzca</span>
      </label>
    `;
  }).join('');

  document.getElementById('resolveBetModal').classList.remove('hidden');
}

function closeResolveBetModal() {
  document.getElementById('resolveBetModal').classList.add('hidden');
}

async function confirmResolveBet() {
  const betId = document.getElementById('resolveBetIdInput').value;
  const checked = Array.from(document.querySelectorAll('input[name="resolveBetWinnerCheckbox"]:checked')).map(el => el.value);

  if (checked.length === 0) {
    showToast('Zaznacz minimum 1 zwycięzcę zakładu!', 'warn');
    return;
  }

  await ensureFreshStateBeforeWrite();
  const bet = (appState.bets || []).find(b => b.id === betId);
  if (!bet || bet.status !== 'ACTIVE') {
    closeResolveBetModal();
    renderAll();
    return;
  }

  const winners = checked.filter(id => (bet.participantIds || []).includes(id));
  const losers = (bet.participantIds || []).filter(id => !winners.includes(id));

  if (losers.length === 0) {
    showToast('Nie wszyscy uczestnicy mogą wygrać zakład – przynajmniej 1 osoba musi stracić stawkę!', 'warn');
    return;
  }

  const stakes = Number(bet.stakes) || 20;
  const totalLostPot = losers.length * stakes;
  const gainPerWinner = Math.round((totalLostPot / winners.length) * 10) / 10;

  const customDeltas = {};
  winners.forEach(wid => { customDeltas[wid] = gainPerWinner; });
  losers.forEach(lid => { customDeltas[lid] = -stakes; });

  const doubledNames = applyDoubleWinBonusToDeltas(customDeltas, bet.title);
  const doubleNote = doubledNames.length > 0 ? ` [Mnożnik 2x PC: ${doubledNames.join(', ')}]` : '';

  const winnerNames = winners.map(id => appState.members.find(m => m.id === id)?.name || '?').join(', ');
  const loserNames = losers.map(id => appState.members.find(m => m.id === id)?.name || '?').join(', ');

  const betEvent = {
    id: 'ev_bet_' + Date.now(),
    title: `Zakład PC: ${bet.title}`,
    category: 'BET_ELO',
    mode: 'BET_TRANSFER',
    date: new Date().toISOString().split('T')[0],
    duration: 15,
    aiBonus: 0,
    winners,
    losers,
    betId: bet.id,
    customDeltas,
    comment: `Rozstrzygnięto zakład (${bet.participantIds.length} os., stawka ${stakes} PC). Wygrani (${winnerNames}): +${gainPerWinner} PC, Przegrani (${loserNames}): -${stakes} PC.${doubleNote}`
  };

  appState.events.unshift(betEvent);
  bet.status = 'RESOLVED';
  bet.winnerIds = winners;
  bet.resolvedAt = new Date().toISOString();

  const bountyAwarded = (typeof evaluateAndAwardBountiesInMemory === 'function') ? evaluateAndAwardBountiesInMemory() : [];
  closeResolveBetModal();
  await persistState();
  renderAll();
  showToast(`Rozliczono zakład! Wygrani (${winnerNames}) otrzymują +${gainPerWinner} PC!`, 'success');
  sendDiscordWebhookNotification(`Rozliczono zakład: ${bet.title}`, `Wygrani (${winnerNames}): +${gainPerWinner} PC`, 0x10b981);
  if (bountyAwarded.length > 0 && typeof notifyCompletedBounties === 'function') {
    notifyCompletedBounties(bountyAwarded);
  }
}

function cancelActiveBet(betId) {
  const bet = (appState.bets || []).find(b => b.id === betId);
  if (!bet) return;
  askConfirmation(
    'Anulowanie zakładu punktowego',
    `Czy na pewno chcesz anulować i usunąć zakład "${bet.title}" bez zmiany punktów PC?`,
    async () => {
      await ensureFreshStateBeforeWrite();
      appState.bets = (appState.bets || []).filter(b => b.id !== betId);
      await persistState();
      renderAll();
      showToast('Zakład został anulowany.', 'info');
    }
 );
}

function parseBetTimestampOrId(item) {
  const idMatch = String(item?.id || '').match(/_(\d{10,15})/);
  if (idMatch) return Number(idMatch[1]);
  return 0;
}

function getMarketTotalPool(mkt) {
  const wagers = mkt.wagers || [];
  const fixedStake = Math.max(1, Number(mkt.defaultStake) || 20);
  return mkt.mode === 'AI_HOUSE'
    ? wagers.reduce((s, w) => s + (Number(w.stake) || 0), 0)
   : wagers.length * fixedStake;
}

let betsSearchQuery = '';
let betsOnlyUnbet = false;

function handleBetsSearchInput(val) {
  betsSearchQuery = String(val || '').trim();
  const simData = runChronologicalSimulation();
  renderActiveBetsSection(simData.ratingsMap);
}

function toggleBetsUnbetFilter() {
  betsOnlyUnbet = !betsOnlyUnbet;
  const btn = document.getElementById('betCatTab-UNBET');
  if (btn) {
    btn.className = betsOnlyUnbet
      ? 'px-3 py-1.5 rounded-lg font-bold transition bg-amber-500 text-zinc-950 flex items-center gap-1'
      : 'px-3 py-1.5 rounded-lg font-bold transition text-zinc-400 hover:text-white flex items-center gap-1';
  }
  const simData = runChronologicalSimulation();
  renderActiveBetsSection(simData.ratingsMap);
}

function marketMatchesSearch(mkt, queryRaw) {
  const q = normalizeSportText(queryRaw || '');
  if (!q) return true;
  const memberMap = getMemberMap();
  const creatorName = mkt.creatorId ? (memberMap.get(String(mkt.creatorId))?.name || '') : '';
  const optsText = (mkt.options || []).map(o => o.label || '').join(' ');
  const wagerNames = (mkt.wagers || []).map(w => memberMap.get(String(w.memberId))?.name || '').join(' ');
  const haystack = normalizeSportText(`${mkt.title || ''} ${optsText} ${creatorName} ${wagerNames}`);
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every(tok => haystack.includes(tok));
}

function sortAndFilterMarkets(rawMarkets) {
  const sortMode = document.getElementById('betsSortSelect')?.value || 'NEWEST';
  const filterMode = document.getElementById('betsFilterModeSelect')?.value || 'ALL';
  const myId = String(appConfig.myMemberId || '').trim();

  let list = [...rawMarkets].filter(mkt => {
    const locked = isItemEffectivelyLocked(mkt);
    if (filterMode === 'OPEN_ONLY' && locked) return false;
    if (filterMode === 'LOCKED_ONLY' && !locked) return false;
    if (filterMode === 'AI_HOUSE' && mkt.mode !== 'AI_HOUSE') return false;
    if (filterMode === 'PARIMUTUEL' && mkt.mode !== 'PARIMUTUEL') return false;
    if (betsOnlyUnbet && myId) {
      const alreadyBet = (mkt.wagers || []).some(w => String(w.memberId) === myId);
      if (alreadyBet) return false;
    }
    if (betsSearchQuery && !marketMatchesSearch(mkt, betsSearchQuery)) return false;
    return true;
  });

  list.sort((a, b) => {
    if (sortMode === 'OLDEST') return parseBetTimestampOrId(a) - parseBetTimestampOrId(b);
    if (sortMode === 'POOL_DESC') return getMarketTotalPool(b) - getMarketTotalPool(a);
    if (sortMode === 'STAKE_DESC') return (Number(b.defaultStake) || 0) - (Number(a.defaultStake) || 0);
    if (sortMode === 'PARTICIPANTS_DESC') return (b.wagers?.length || 0) - (a.wagers?.length || 0);
    if (sortMode === 'LOCK_SOON') {
      const tA = a.lockAt ? new Date(a.lockAt).getTime(): Infinity;
      const tB = b.lockAt ? new Date(b.lockAt).getTime(): Infinity;
      return (isNaN(tA) ? Infinity: tA) - (isNaN(tB) ? Infinity: tB);
    }
    if (sortMode === 'OPEN_FIRST') {
      const lA = isItemEffectivelyLocked(a) ? 1: 0;
      const lB = isItemEffectivelyLocked(b) ? 1: 0;
      if (lA !== lB) return lA - lB;
    }
    return parseBetTimestampOrId(b) - parseBetTimestampOrId(a);
  });
  return list;
}

function sortAndFilterClassicBets(rawBets) {
  const sortMode = document.getElementById('betsSortSelect')?.value || 'NEWEST';
  const filterMode = document.getElementById('betsFilterModeSelect')?.value || 'ALL';

  const myId = String(appConfig.myMemberId || '').trim();
  let list = [...rawBets].filter(b => {
    const locked = isItemEffectivelyLocked(b);
    if (filterMode === 'OPEN_ONLY' && locked) return false;
    if (filterMode === 'LOCKED_ONLY' && !locked) return false;
    if (filterMode === 'AI_HOUSE') return false;
    if (betsOnlyUnbet && myId && (b.participantIds || []).includes(myId)) return false;
    if (betsSearchQuery) {
      const q = normalizeSportText(betsSearchQuery);
      const memberMap = getMemberMap();
      const names = (b.participantIds || []).map(pid => memberMap.get(pid)?.name || '').join(' ');
      const hay = normalizeSportText(`${b.title || ''} ${names}`);
      if (!q.split(/\s+/).filter(Boolean).every(tok => hay.includes(tok))) return false;
    }
    return true;
  });

  list.sort((a, b) => {
    const poolA = (a.participantIds?.length || 0) * (Number(a.stakes) || 0);
    const poolB = (b.participantIds?.length || 0) * (Number(b.stakes) || 0);
    if (sortMode === 'OLDEST') return parseBetTimestampOrId(a) - parseBetTimestampOrId(b);
    if (sortMode === 'POOL_DESC') return poolB - poolA;
    if (sortMode === 'STAKE_DESC') return (Number(b.stakes) || 0) - (Number(a.stakes) || 0);
    if (sortMode === 'PARTICIPANTS_DESC') return (b.participantIds?.length || 0) - (a.participantIds?.length || 0);
    if (sortMode === 'LOCK_SOON') {
      const tA = a.lockAt ? new Date(a.lockAt).getTime(): Infinity;
      const tB = b.lockAt ? new Date(b.lockAt).getTime(): Infinity;
      return (isNaN(tA) ? Infinity: tA) - (isNaN(tB) ? Infinity: tB);
    }
    if (sortMode === 'OPEN_FIRST') {
      const lA = isItemEffectivelyLocked(a) ? 1: 0;
      const lB = isItemEffectivelyLocked(b) ? 1: 0;
      if (lA !== lB) return lA - lB;
    }
    return parseBetTimestampOrId(b) - parseBetTimestampOrId(a);
  });
  return list;
}

function renderActiveBetsSection(ratingsMap) {
  try {
    renderActiveMarketsSection(ratingsMap);
  } catch (err) {
    console.error('Błąd renderActiveMarketsSection:', err);
    showToast('Błąd renderowania rynków zakładów: ' + err.message, 'error');
  }

  const container = document.getElementById('activeBetsContainer');
  const badge = document.getElementById('activeBetsCountBadge');
  const allActiveBets = (appState.bets || []).filter(b => b.status === 'ACTIVE');
  const activeBets = sortAndFilterClassicBets(allActiveBets);
  const activeMarkets = (appState.markets || []).filter(m => m.status === 'ACTIVE');
  const totalOpenCount = allActiveBets.length + activeMarkets.length;

  const navBadge = document.getElementById('navBetsBadge');
  const dashBadge = document.getElementById('dashBetsBadge');
  if (navBadge) navBadge.textContent = totalOpenCount;
  if (dashBadge) dashBadge.textContent = totalOpenCount;
  if (badge) badge.textContent = activeBets.length;
  if (!container) return;

  if (activeBets.length === 0) {
    container.innerHTML = `
      <div class="col-span-full bg-zinc-900/50 border border-zinc-800/80 rounded-xl p-4 text-center text-xs text-zinc-400">
        Brak aktywnych zakładów w tym momencie. Kliknij <strong>„+ Postaw nowy zakład”</strong>, aby założyć się o punkty PC między 2 lub więcej osobami!
      </div>
    `;
    return;
  }

  container.innerHTML = activeBets.map(b => {
    const partIds = b.participantIds || [];
    const stamps = b.participantTimestamps || {};
    const totalPool = partIds.length * (Number(b.stakes) || 0);
    const participantBadges = partIds.map(pid => {
      const m = getMemberMap().get(pid);
      if (!m) return '';
      const ts = stamps[pid] || b.createdAt || '';
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-semibold text-white">
          <span class="w-2 h-2 rounded-full shrink-0" style="background:${m.color}"></span>
          <span>${escapeHtml(m.name)}</span>
          ${ts ? `<span class="text-[10px] font-mono text-zinc-400 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800" title="Czas postawienia zakładu">${escapeHtml(ts)}</span>`: ''}
        </span>
      `;
    }).join('');

    const lockedNow = isItemEffectivelyLocked(b);
    const lockBadgeHtml = b.lockAt
      ? `<span class="px-2 py-0.5 rounded bg-zinc-950 border ${lockedNow ? 'border-rose-500/40 text-rose-400': 'border-indigo-500/30 text-indigo-300'} font-mono text-[10px]">${lockedNow ? 'Start:': 'Do:'} ${escapeHtml(formatLockAtDisplay(b.lockAt))}</span>`
     : '';

    const nonParticipants = appState.members.filter(m => !partIds.includes(m.id));
    const joinDropdown = (!lockedNow && nonParticipants.length > 0) ? `
      <select onchange="if(this.value){ joinExistingBet('${b.id}', this.value); this.value=''; }" class="bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-amber-300 focus:outline-none">
        <option value="">+ Dołącz do zakładu (-${b.stakes} PC)...</option>
        ${nonParticipants.map(m => `<option value="${m.id}">${escapeHtml(m.name)} (-${b.stakes} PC)</option>`).join('')}
      </select>
    `: (lockedNow ? `<span class="text-[11px] text-rose-400 font-bold">Obstawianie zamknięte (Mecz rozpoczęty)</span>`: '');

    return `
      <div class="bg-zinc-900/90 border border-amber-500/30 rounded-xl p-4 flex flex-col justify-between gap-3 shadow-lg">
        <div class="space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <span class="text-zinc-400 font-mono">${escapeHtml(b.createdAt || '')}</span>
            <div class="flex items-center gap-1.5">
              ${lockBadgeHtml}
              <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono font-bold">
                Stawka: ${b.stakes} PC (Pula: ${totalPool} PC)
              </span>
            </div>
          </div>
          <h3 class="text-sm font-bold text-white leading-snug">${escapeHtml(b.title)}</h3>
          <div class="flex flex-wrap gap-1.5 pt-1">
            ${participantBadges}
          </div>
        </div>

        ${joinDropdown ? `<div class="pt-2.5 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">${joinDropdown}</div>`: ''}
      </div>
    `;
  }).join('');
}

// ================= KRUPIER AI & RYNKI WYDARZEŃ Z OPCJAMI (W TYM ZAKŁADY Z AI O UJEMNYM EV) =================
let currentBetAiImagePayload = null;
let aiSuggestedMarketsBuffer = [];

function handleBetAiImageSelect(e) {
  const file = e.target.files?.[0];
  if (file) loadBetAiImageFile(file);
  e.target.value = '';
}

async function loadBetAiImageFile(file) {
  try {
    const compressed = await compressImageForVision(file);
    currentBetAiImagePayload = compressed;
    const previewImg = document.getElementById('betAiImagePreview');
    previewImg.src = `data:${compressed.mimeType};base64,${compressed.base64Data}`;
    document.getElementById('betAiImageEmptyState').classList.add('hidden');
    document.getElementById('betAiImagePreviewWrap').classList.remove('hidden');
    showToast('Załadowano obraz kontekstowy dla Krupiera AI!', 'success');
  } catch (err) {
    showToast('Nie udało się wczytać zdjęcia: ' + err.message, 'error');
  }
}

function clearBetAiImage() {
  currentBetAiImagePayload = null;
  document.getElementById('betAiImagePreview').src = '';
  document.getElementById('betAiImageEmptyState').classList.remove('hidden');
  document.getElementById('betAiImagePreviewWrap').classList.add('hidden');
}

// Przelicza prawdopodobieństwa LUB kursy od bukmachera ze screena na nasze kursy z marżą Krupiera AI (domyślnie ~18% marży -> ujemne EV!)
function applyNegativeEvOdds(rawOptions) {
  const opts = Array.isArray(rawOptions) && rawOptions.length >= 2 ? rawOptions: [
    { label: 'Tak (Uda się)', prob: 0.5 },
    { label: 'Nie (Nie ma szans)', prob: 0.5 }
  ];

  // Jeśli na screenie od bukmachera były podane kursy (bookieOdds > 1.01), najpierw zdejmujemy marżę bukmachera
  // licząc czyste prawdopodobieństwo rynkowe p_i = (1 / bookieOdds_i) / sum(1 / bookieOdds_k)
  const derivedProbs = opts.map(o => {
    const bOdds = Number(o.bookieOdds || o.odds || 0);
    if (bOdds > 1.01) return 1 / bOdds;
    const p = Number(o.prob || 0);
    if (p > 1) return p / 100; // gdyby AI zwróciło np. 50 zamiast 0.50
    if (p > 0) return p;
    return 1 / opts.length;
  });

  let sumProb = derivedProbs.reduce((s, p) => s + p, 0);
  if (sumProb <= 0) sumProb = 1;

  // Dynamiczna marża kasyna AI z panelu admina (domyślnie 18% -> wypłata 0.82 wartości sprawiedliwej)
  const houseMarginPct = Math.min(60, Math.max(0, Number(appState?.multipliers?.houseMargin ?? 18)));
  const HOUSE_PAYOUT_FACTOR = (100 - houseMarginPct) / 100;

  return opts.slice(0, 4).map((o, idx) => {
    const cleanProb = Math.min(0.90, Math.max(0.06, derivedProbs[idx] / sumProb));
    // Nakładamy naszą marżę kasyna AI domyślnie na wyliczoną szansę (1 / cleanProb) * HOUSE_PAYOUT_FACTOR
    let houseOdds = Math.round(((1 / cleanProb) * HOUSE_PAYOUT_FACTOR) * 100) / 100;
    houseOdds = Math.max(1.10, Math.min(12.00, houseOdds));
    const evPercent = Math.round(((cleanProb * (houseOdds - 1) - (1 - cleanProb) * 1) * 100));
    const origBookie = Number(o.bookieOdds || 0) > 1.01 ? Number(o.bookieOdds).toFixed(2): null;
    return {
      id: 'opt_' + idx + '_' + Math.random().toString(36).slice(2, 5),
      label: String(o.label || `Opcja ${idx + 1}`).trim(),
      prob: Math.round(cleanProb * 100),
      bookieOdds: origBookie,
      odds: houseOdds,
      evPercent: evPercent < 0 ? evPercent: -houseMarginPct
    };
  });
}

function buildHeadToHeadSummary() {
  const h2h = {};
  (appState.events || []).forEach(ev => {
    // Wliczamy zarówno mecze rywalizacyjne, jak i rozliczone zakłady (BET_TRANSFER)
    if (ev.mode === 'COOP' || ev.mode === 'SEASON_TRANSFER') return;
    if (ev.mode === 'RANKING' && Array.isArray(ev.rankingOrder) && ev.rankingOrder.length >= 2) {
      const { order, places } = typeof computeCompetitionRanks === 'function'
        ? computeCompetitionRanks(ev.rankingOrder, ev.rankingPlaces)
        : { order: ev.rankingOrder, places: Object.fromEntries(ev.rankingOrder.map((id, idx) => [id, idx + 1])) };
      for (let i = 0; i < order.length; i++) {
        for (let j = i + 1; j < order.length; j++) {
          if (places[order[i]] >= places[order[j]]) continue; // remis = brak wygranego w H2H
          const wName = getMemberMap().get(order[i])?.name;
          const lName = getMemberMap().get(order[j])?.name;
          if (wName && lName) {
            const key = [wName, lName].sort().join(' vs ');
            if (!h2h[key]) h2h[key] = {};
            h2h[key][wName] = (h2h[key][wName] || 0) + 1;
            h2h[key][lName] = h2h[key][lName] || 0;
          }
        }
      }
      return;
    }
    const wins = ev.winners || [];
    const loses = ev.losers || [];
    wins.forEach(wId => {
      loses.forEach(lId => {
        const wName = getMemberMap().get(wId)?.name;
        const lName = getMemberMap().get(lId)?.name;
        if (wName && lName) {
          const key = [wName, lName].sort().join(' vs ');
          if (!h2h[key]) h2h[key] = {};
          h2h[key][wName] = (h2h[key][wName] || 0) + 1;
          h2h[key][lName] = h2h[key][lName] || 0;
        }
      });
    });
  });
  return Object.entries(h2h).slice(0, 15).map(([pair, scores]) => {
    const parts = Object.entries(scores).map(([n, c]) => `${n}:${c}`).join(', ');
    return `${pair} (${parts})`;
  }).join('; ');
}

function formatMemberWithAlias(memberId) {
  const m = appState.members.find(x => x.id === memberId);
  if (!m) return '';
  if (m.alias2v2 && m.alias2v2.trim().toLowerCase() !== m.name.trim().toLowerCase()) {
    return `${m.name} (${m.alias2v2})`;
  }
  return m.name;
}

function formatEventLineForAI(ev) {
  const wNames = (ev.winners || []).map(id => formatMemberWithAlias(id)).filter(Boolean).join(', ');
  const lNames = (ev.losers || []).map(id => formatMemberWithAlias(id)).filter(Boolean).join(', ');
  const tag = (ev.category === 'BET_ELO' || ev.mode === 'BET_TRANSFER') ? '[ROZLICZONY ZAKŁAD]': `[SPOTKANIE: ${ev.category || 'WYDARZENIE'}]`;
  if (ev.mode === 'COOP') {
    return `- ${ev.date || ''} ${tag} "${ev.title}" -> Kooperacja/Obecni: ${wNames || '-'}`;
  }
  if (ev.mode === 'RANKING' && Array.isArray(ev.rankingOrder) && ev.rankingOrder.length > 0) {
    const comp = typeof computeCompetitionRanks === 'function'
      ? computeCompetitionRanks(ev.rankingOrder, ev.rankingPlaces)
      : { order: ev.rankingOrder, places: Object.fromEntries(ev.rankingOrder.map((id, idx) => [id, idx + 1])), placeCounts: {} };
    const unit = ev.rankingScoreUnit || 'pkt';
    const parts = comp.order.map(id => {
      const p = comp.places[id];
      const eq = (comp.placeCounts[p] || 0) > 1 ? '=' : '';
      const sc = (ev.rankingScores && ev.rankingScores[id] !== undefined) ? ` (${ev.rankingScores[id]} ${unit})` : '';
      return `${p}${eq}. ${formatMemberWithAlias(id)}${sc}`;
    });
    return `- ${ev.date || ''} ${tag} "${ev.title}" -> MIEJSCA: ${parts.join(', ')}${ev.comment ? ' (' + ev.comment + ')' : ''}`;
  }
  return `- ${ev.date || ''} ${tag} "${ev.title}" -> WYGRANI: [${wNames || 'brak'}] | PRZEGRANI: [${lNames || 'brak'}]${ev.comment ? ' (' + ev.comment + ')': ''}`;
}

// Buduje pełny kontekst OBU tabel + przeszukuje CAŁĄ historię pod kątem słów kluczowych (np. FIFA, kręgle, Basa, Jargolek) + ostatnie 35 wydarzeń
function getSorted2v2MatchLogDesc() {
  const l2v2 = appState.league2v2 || {};
  let raw = Array.isArray(l2v2.matchLog)
    ? l2v2.matchLog
    : (l2v2.matchLog && typeof l2v2.matchLog === 'object' ? Object.values(l2v2.matchLog) : []);
  raw = raw.filter(m => m && typeof m === 'object');

  if (raw.length === 0) {
    const hist = Array.isArray(l2v2.history)
      ? l2v2.history
      : (l2v2.history && typeof l2v2.history === 'object' ? Object.values(l2v2.history) : []);
    const curS = l2v2.seasonNumber || 1;
    raw = hist.filter(h => h && h.report).map((h, i) => {
      const ts = h.timestamp || '';
      return {
        id: h.id || ('m2v2_h_' + i),
        season: curS,
        timestamp: ts,
        date: String(ts).slice(0, 10),
        ...h.report
      };
    });
  }

  return [...raw].sort((a, b) => {
    const ta = Date.parse(a.timestamp || a.date || '') || 0;
    const tb = Date.parse(b.timestamp || b.date || '') || 0;
    if (tb !== ta) return tb - ta;
    const sa = String(a.timestamp || a.date || '');
    const sb = String(b.timestamp || b.date || '');
    if (sb !== sa) return sb.localeCompare(sa);
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

function buildFullTablesContextForAI(queryContextText = '') {
  const { sortedLeaderboard } = runChronologicalSimulation();
  const mainTableLines = sortedLeaderboard.map((r, idx) => {
    const totalComp = r.wins + r.losses;
    const wr = totalComp > 0 ? Math.round((r.wins / totalComp) * 100) + '%': '0%';
    const aliasInfo = r.member.alias2v2 ? ` [Nick 2v2: ${r.member.alias2v2}]`: '';
    return `${idx + 1}. ${r.member.name}${aliasInfo} — ${r.elo.toFixed(1)} PC (Bilans: ${r.wins}W-${r.losses}L-${r.coops}C, WR: ${wr}, Mięśnie (Wydarzenia+2v2): ${(r.skillEloNet + r.season2v2Net) >= 0 ? '+': ''}${(r.skillEloNet + r.season2v2Net).toFixed(1)} PC, Mózg (Zakłady): ${(r.betsEloNet || 0) >= 0 ? '+': ''}${(r.betsEloNet || 0).toFixed(1)} PC, Tarcza IRL: +${r.shieldEloNet.toFixed(1)} PC, Forma: ${(r.form || []).slice(-5).join('') || '-'})`;
  }).join('\n');

  const l2v2 = appState.league2v2 || {};
  const sorted2v2 = Object.values(l2v2.players || {}).sort((a, b) => b.elo - a.elo || b.w - a.w);
  const sPct = (Number(appState?.multipliers?.season2v2TransferPct ?? 10)) / 100;
  const table2v2Lines = sorted2v2.map((p, idx) => {
    const total = (p.w || 0) + (p.l || 0);
    const wr = total > 0 ? Math.round((p.w / total) * 100) + '%': '0%';
    const proj = Math.round(((p.elo - 1000) * sPct) * 10) / 10;
    const streakStr = p.streak > 0 ? `${p.streak}W`: (p.streak < 0 ? `${Math.abs(p.streak)}L`: '0');
    return `${idx + 1}. ${p.name} — ${Math.round(p.elo)} ELO (Na koniec sezonu: ${proj >= 0 ? '+': ''}${proj.toFixed(1)} PC | Bilans: ${p.w}W-${p.l}L | WR: ${wr} | Seria: ${streakStr} | Forma: ${(p.form || []).slice(0, 5).join('') || '-'})`;
  }).join('\n');

  const rec = l2v2.records || {};
  const records2v2Line = rec.maxElo
    ? `Rekordy 2v2: Max ELO=${rec.maxElo?.value} (${rec.maxElo?.player}), Min ELO=${rec.minElo?.value} (${rec.minElo?.player}), Rekord DMG=${rec.maxDmg?.value} (${rec.maxDmg?.player} - ${rec.maxDmg?.champion}), Max Seria=${rec.maxWinStreak?.value}W (${rec.maxWinStreak?.player})`
   : '';

  const h2hSummary = buildHeadToHeadSummary();

  const allNonSeasonEvents = (appState.events || []).filter(ev => ev.mode !== 'SEASON_TRANSFER');

  // Wyszukiwanie w CAŁEJ historii (bez limitu 35!) wszystkich spotkań i zakładów pasujących do słów kluczowych z promptu
  const keywords = String(queryContextText || '')
    .toLowerCase()
    .replace(/[^a-ząćęłńóśźż0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !['kto', 'czy', 'jak', 'sie', 'się', 'jest', 'bedzie', 'będzie', 'albo', 'lub', 'oraz', 'dziś', 'dzisiaj', 'mecz', 'zakład', 'zaklad', 'wygra', 'więcej', 'mniej'].includes(w))
    .map(w => w.slice(0, Math.max(3, w.length - 1)));

  let matchedKeywordBlock = '';
  if (keywords.length > 0) {
    const matchedEvents = allNonSeasonEvents.filter(ev => {
      const lineLow = formatEventLineForAI(ev).toLowerCase();
      return keywords.some(kw => lineLow.includes(kw));
    }).slice(0, 25);
    if (matchedEvents.length > 0) {
      matchedKeywordBlock = `\n=== WCZEŚNIEJSZE SPOTKANIA I ZAKŁADY PASUJĄCE DO ZAPYTANIA (PRZESZUKANO CAŁĄ HISTORIĘ) ===\n` +
        matchedEvents.map(ev => formatEventLineForAI(ev)).join('\n') + `\n`;
    }
  }

  const historyLines = allNonSeasonEvents
    .slice(0, 35)
    .map(ev => formatEventLineForAI(ev))
    .join('\n');

  // Historia meczy 2v2 + agregaty (duety, bohaterowie, średni DMG) — zawsze posortowane OD NAJNOWSZEGO
  const log2v2 = getSorted2v2MatchLogDesc();
  let history2v2Block = '';
  if (log2v2.length > 0) {
    const duo2v2 = {};
    const champStats = {};
    const dmgStats = {};

    log2v2.forEach(m => {
      const wPair = [m.w1?.name, m.w2?.name].filter(Boolean).sort().join(' & ');
      const lPair = [m.l1?.name, m.l2?.name].filter(Boolean).sort().join(' & ');
      if (wPair) {
        if (!duo2v2[wPair]) duo2v2[wPair] = { w: 0, l: 0 };
        duo2v2[wPair].w += 1;
      }
      if (lPair) {
        if (!duo2v2[lPair]) duo2v2[lPair] = { w: 0, l: 0 };
        duo2v2[lPair].l += 1;
      }
      [[m.w1, true], [m.w2, true], [m.l1, false], [m.l2, false]].forEach(([pl, won]) => {
        if (!pl || !pl.name) return;
        if (!dmgStats[pl.name]) dmgStats[pl.name] = { total: 0, games: 0, max: 0, maxChamp: '' };
        const d = Number(pl.dmg) || 0;
        dmgStats[pl.name].total += d;
        dmgStats[pl.name].games += 1;
        if (d > dmgStats[pl.name].max) {
          dmgStats[pl.name].max = d;
          dmgStats[pl.name].maxChamp = pl.champ || '';
        }
        if (pl.champ && pl.champ !== '-') {
          const ck = `${pl.name}:${pl.champ}`;
          if (!champStats[ck]) champStats[ck] = { player: pl.name, champ: pl.champ, w: 0, l: 0 };
          if (won) champStats[ck].w += 1; else champStats[ck].l += 1;
        }
      });
    });

    const duoLines = Object.entries(duo2v2)
      .sort((a, b) => (b[1].w + b[1].l) - (a[1].w + a[1].l))
      .slice(0, 10)
      .map(([pair, st]) => `${pair}: ${st.w}W-${st.l}L`)
      .join('; ');

    const dmgLines = Object.entries(dmgStats)
      .sort((a, b) => (b[1].total / Math.max(1, b[1].games)) - (a[1].total / Math.max(1, a[1].games)))
      .map(([name, st]) => `${name}: śr. ${Math.round(st.total / Math.max(1, st.games) / 1000)}k DMG (max ${Math.round(st.max / 1000)}k na ${st.maxChamp || '-'}, ${st.games} gier)`)
      .join('; ');

    const topChampsLines = Object.values(champStats)
      .sort((a, b) => (b.w + b.l) - (a.w + a.l))
      .slice(0, 12)
      .map(c => `${c.player} na ${c.champ} (${c.w}W-${c.l}L)`)
      .join('; ');

    const recent2v2Lines = log2v2.slice(0, 30).map((m, idx) => {
      const fmtP = (p) => `${p?.name || '?'}(${p?.champ || '-'}, ${Math.round((Number(p?.dmg) || 0) / 1000)}k)`;
      const tsDisplay = m.timestamp ? String(m.timestamp).replace('T', ' ').slice(0, 16) : (m.date || '');
      return `${idx + 1}. [S${m.season || 1} ${tsDisplay} | ${m.duration || ''}] WYGRANI (+${m.delta || 0}): ${fmtP(m.w1)} & ${fmtP(m.w2)} vs PRZEGRANI (-${m.delta || 0}): ${fmtP(m.l1)} & ${fmtP(m.l2)}${m.trivia ? ' — ' + m.trivia : ''}`;
    }).join('\n');

    history2v2Block = `
=== HISTORIA MECZY LIGI DWÓJEK 2v2 (Łącznie zapisano: ${log2v2.length} meczy; 30 NAJNOWSZYCH poniżej, OD NAJNOWSZEGO #1 DO NAJSTARSZEGO) ===
Duety 2v2: ${duoLines || 'brak'}
Średni DMG w 2v2: ${dmgLines || 'brak'}
Najczęstsze picki bohaterów: ${topChampsLines || 'brak'}
Ostatnie 30 meczy 2v2 (kolejność: #1 = NAJŚWIEŻSZY mecz):
${recent2v2Lines}`;
  }

  return `=== TABELA #1: GŁÓWNY RANKING EKIPY (Waluta: PUNKTY CHWAŁY – PC, start od 1000 PC) ===
${mainTableLines || 'Brak graczy'}
Ogólny bilans bezpośrednich pojedynków H2H (wszystkie spotkania + zakłady): ${h2hSummary || 'brak'}
${matchedKeywordBlock}
=== HISTORIA OSTATNICH 35 SPOTKAŃ I ROZLICZONYCH ZAKŁADÓW (Z PODZIAŁEM NA KONKRETNE GRY/DYSCYPLINY) ===
${historyLines || 'Brak historii wydarzeń i zakładów'}

=== TABELA #2: LIGA DWÓJEK 2v2 – SEZON #${l2v2.seasonNumber || 1} (Waluta: SEZONOWE 2v2 ELO, start od 1000 ELO) ===
${table2v2Lines || 'Brak graczy 2v2'}
${records2v2Line}${history2v2Block}`;
}

async function generateBetsWithAI() {
  const contextText = (document.getElementById('betAiContextInput')?.value || '').trim();
  if (!contextText && !currentBetAiImagePayload) {
    showToast('Wpisz opis wydarzenia/zakładu lub wklej zrzut ekranu (np. od bukmachera)!', 'warn');
    return;
  }

  const btn = document.getElementById('generateAiBetsBtn');
  const origHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Krupier AI szacuje szanse i przelicza na naszą marżę...</span>';

  try {
    const fullTablesContext = buildFullTablesContextForAI(typeof contextText !== "undefined" ? contextText: (typeof title !== "undefined" ? (title + " " + rows.map(r => r.labelEl.value).join(" ")): (typeof userQuestion !== "undefined" ? userQuestion: "")));
    const defaultMode = document.getElementById('betAiDefaultModeSelect')?.value || 'AI_HOUSE';

    if (appConfig.geminiKey && appConfig.geminiKey.trim().length > 10) {
      const prompt = `Jesteś Krupierem AI i Analitykiem Kursów (Oddsmakerem) dla grupy znajomych.
Poniżej otrzymujesz aktualny stan OBU naszych tabel (TABELA #1: Główny Ranking w Punktach Chwały PC oraz TABELA #2: Liga Dwójek 2v2 w Sezonowym ELO):

${fullTablesContext}

WEJŚCIE OD UŻYTKOWNIKA (Tekst / Prompt i/lub Zrzut ekranu):
"${contextText || 'Przeanalizuj załączony obraz (np. screen od bukmachera lub z wydarzenia) i wystaw zakłady.'}"

ZASADY WYSTAWIANIA ZAKŁADÓW I MATEMATYCZNEGO SZACOWANIA SZANS ("prob"):
1. Jeśli załączono ZRZUT EKRANU OD BUKMACHERA / Z KUPONU / FLASHSCORE:
   - Odczytaj wszystkie widoczne na screenie mecze/zdarzenia (od 1 do 5 zakładów).
   - Jeśli na screenie widnieją kursy bukmacherskie (np. 2.15, 3.40, 3.20), wpisz je dokładnie w pole "bookieOdds" dla każdej opcji.
2. Jeśli zakład dotyczy naszej LIGI DWÓJEK 2v2 (lub występują w nim nicki z TABELI #2, np. Cancer, Firstu, Jargolek, SPICYBob, DokTi1337, Przypro, Leryen):
   - MUSISZ wyliczyć szanse ("prob") na podstawie TABELI #2 (Sezon 2v2 ELO, miejsce w tabeli, bilans W-L, WR% i aktualna seria)!
   - Wyższe miejsce i wyższe ELO w Tabeli #2 = wyższa szansa "prob" (niższy kurs) na bycie wyżej w tabeli!
   - Zachowaj proporcje matematyczne ELO: jeśli różnica między liderem (np. 1012 ELO) a dołem tabeli (np. 986 ELO) wynosi tylko ~26 pkt ELO, to szanse są zbliżone (np. dla 4 graczy: liderzy po ~0.29-0.32, goniący po ~0.18-0.22), a NIGDY skrajne typu 0.42 vs 0.08!
3. Jeśli zakład dotyczy konkretnej gry/aktywności naszych graczy (np. FIFA, kręgle, bilard, dart, piłka na Orliku, itp. – imiona z TABELI #1):
   - NAJPIERW sprawdź sekcję "HISTORIA OSTATNICH WYDARZEŃ I ROZLICZONYCH ZAKŁADÓW": zobacz, kto wcześniej wygrywał w tę konkretną dyscyplinę/grę (np. jeśli Piotrek regularnie wygrywa w FIFĘ w poprzednich wydarzeniach lub zakładach, MUSI być faworytem w FIFĘ i mieć wyższe "prob" / niższy kurs, nawet jeśli w ogólnym rankingu ma mniej PC!).
   - Uwzględnij też ogólny bilans H2H oraz Punkty Chwały (PC) z TABELI #1.
   - Pierwszy zakład w tablicy MUSI dotyczyć dokładnie tego, o co prosi użytkownik, a kolejne 1-2 mogą być ciekawymi zakładami pobocznymi.
3. Aktualna data to ${new Date().toISOString().split('T')[0]}. Jeśli na zrzucie ekranu (np. od bukmachera/Flashscore) lub w opisie widoczna jest godzina/data rozpoczęcia meczu (np. "20:45", "Jutro 21:00", "14.11 18:30"), odczytaj ją i wpisz w pole "startTime" w formacie "YYYY-MM-DDTHH:MM" lub "DD.MM HH:MM" / "HH:MM" (jeśli brak godziny, wpisz null).
4. Dla każdego zakładu określ pole "betType":
   - Wpisz "OUR" (Zakłady NASZE / Ekipowe), jeśli zakład dotyczy naszych graczy z ekipy, ich spotkań IRL, kręgli, darta, Ligi 2v2 lub wyzwań między znajomymi.
   - Wpisz "SPORTS" (Zakłady SPORTOWE), jeśli zakład dotyczy prawdziwych meczów piłkarskich, Ligi Mistrzów, KSW, F1, tenisa lub pochodzi ze screena od bukmachera/Flashscore.
5. Zwróć WYŁĄCZNIE czysty JSON (tablicę od 1 do 5 obiektów):
[
  {
"title": "Nazwa meczu / Pytanie zakładu",
"betType": "OUR",
"defaultStake": 20,
"startTime": "20:45",
"options": [
  {"label": "Opcja 1", "prob": 0.48, "bookieOdds": null},
  {"label": "Opcja 2", "prob": 0.52, "bookieOdds": null}
]
  }
]`;

      const parts = [{ text: prompt }];
      if (currentBetAiImagePayload) {
        parts.push({
          inlineData: {
            mimeType: currentBetAiImagePayload.mimeType,
            data: currentBetAiImagePayload.base64Data
          }
        });
      }

      const data = await callGeminiWithFallback(appConfig.geminiKey.trim(), {
        contents: [{ parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.25 }
      });

      const parsedList = parseJsonFromGeminiText(extractTextFromGeminiData(data));
      const rawArray = Array.isArray(parsedList) ? parsedList: (parsedList.bets || parsedList.markets || [parsedList]);
      const autoLockEnabled = document.getElementById('betAiAutoLockCheckbox')?.checked !== false;
      const forcedCat = document.getElementById('betAiDefaultCategorySelect')?.value || 'AUTO';
      aiSuggestedMarketsBuffer = rawArray.filter(x => x && (x.title || x.options)).slice(0, 5).map(item => {
        const normTime = normalizeStartTimeFromAI(item.startTime || item.lockAt);
        const detectedCat = (forcedCat === 'OUR' || forcedCat === 'SPORTS')
          ? forcedCat
         : (item.betType === 'SPORTS' || item.betType === 'OUR' ? item.betType: inferBetTypeHeuristic(item));
        return {
          title: item.title || 'Zakład Krupiera AI',
          betType: detectedCat,
          mode: defaultMode,
          defaultStake: Number(item.defaultStake) || 20,
          creatorId: appConfig.myMemberId || '',
          verifiedOdds: true,
          verifiedSource: 'AI',
          detectedStartTime: normTime,
          lockAt: autoLockEnabled ? normTime: '',
          options: applyNegativeEvOdds(item.options)
        };
      });
    } else {
      // Lokalny generator propozycji, gdy brak klucza API (niezweryfikowane — bez prowizji twórcy)
      const p1 = appState.members[0]?.name || 'Gracz 1';
      const p2 = appState.members[1]?.name || 'Gracz 2';
      const topic = contextText || 'Dzisiejsze starcie ekipy';
      const localCreatorId = appConfig.myMemberId || '';
      aiSuggestedMarketsBuffer = [
        {
          title: `${topic} – Kto wypadnie lepiej w głównym starciu?`,
          betType: inferBetTypeHeuristic({ title: topic }),
          mode: defaultMode,
          defaultStake: 20,
          creatorId: localCreatorId,
          verifiedOdds: false,
          verifiedSource: 'LOCAL',
          options: applyNegativeEvOdds([
            { label: `Wygra ${p1}`, prob: 0.5 },
            { label: `Wygra ${p2}`, prob: 0.5 }
          ])
        },
        {
          title: `${topic} – Linia Over/Under (Czy faworyt przebije oczekiwania?)`,
          betType: inferBetTypeHeuristic({ title: topic }),
          mode: defaultMode,
          defaultStake: 25,
          creatorId: localCreatorId,
          verifiedOdds: false,
          verifiedSource: 'LOCAL',
          options: applyNegativeEvOdds([
            { label: 'Powyżej linii (Over – Dominacja)', prob: 0.45 },
            { label: 'Poniżej linii (Under – Zaskoczenie)', prob: 0.55 }
          ])
        },
        {
          title: `Zakład specjalny Krupiera AI: Czy dojdzie do dogrywki / tilta?`,
          betType: inferBetTypeHeuristic({ title: topic }),
          mode: defaultMode,
          defaultStake: 15,
          creatorId: localCreatorId,
          verifiedOdds: false,
          verifiedSource: 'LOCAL',
          options: applyNegativeEvOdds([
            { label: 'Tak (Będzie gorąco!)', prob: 0.40 },
            { label: 'Nie (Szybki mecz bez historii)', prob: 0.60 }
          ])
        }
      ];
    }

    renderAiSuggestedBets();
    showToast('Krupier AI przygotował 3 propozycje zakładów z wyliczonymi kursami (Ujemne EV)!', 'success');
  } catch (err) {
    showToast('Błąd generowania zakładów AI: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = origHtml;
  }
}

// ================= POMOCNICZE FUNKCJE PROWIZJI TWÓRCY I WSPÓLNEGO ROZLICZANIA =================
function getDynamicHouseMarginPct() {
  return Math.min(60, Math.max(0, Number(appState?.multipliers?.houseMargin ?? DEFAULT_MULTIPLIERS.houseMargin)));
}

function getMemberOptionsSelectHtml(selectedId = '', emptyLabel = '— Wybierz twórcę —') {
  const sel = String(selectedId || '');
  return `<option value="">${escapeHtml(emptyLabel)}</option>` +
    (appState.members || []).map(m => `<option value="${escapeHtml(m.id)}" ${String(m.id) === sel ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('');
}

function getWagerRiskStake(w) {
  const s = Number(w?.stake) || 0;
  return w?.freebet ? Math.max(0, s - 20) : s;
}

function computeCreatorCommission(mkt) {
  if (!mkt || mkt.mode !== 'AI_HOUSE' || mkt.verifiedOdds !== true) return null;
  const creatorId = mkt.creatorId ? String(mkt.creatorId) : '';
  if (!creatorId) return null;
  const creatorExists = (appState.members || []).some(m => String(m.id) === creatorId);
  if (!creatorExists) return null;

  const otherWagers = (mkt.wagers || []).filter(w => w && String(w.memberId) !== creatorId);
  const otherBettorsCount = new Set(otherWagers.map(w => String(w.memberId))).size;
  const turnover = Math.round(otherWagers.reduce((sum, w) => sum + getWagerRiskStake(w), 0) * 10) / 10;

  const mult = appState.multipliers || DEFAULT_MULTIPLIERS;
  const marginPctUsed = getDynamicHouseMarginPct();
  const betType = getEffectiveBetType(mkt);
  const minBase = Math.max(1, Number(mult.creatorSportsMinBettors ?? DEFAULT_MULTIPLIERS.creatorSportsMinBettors));

  if (otherBettorsCount < minBase || turnover <= 0) return null;

  const rawBase = turnover * (marginPctUsed / 100);
  let rawCrewBonus = 0;
  const ourMin = Math.max(1, Number(mult.creatorOurMinBettors ?? DEFAULT_MULTIPLIERS.creatorOurMinBettors));
  if (betType === 'OUR' && mult.creatorOurBonusEnabled !== false && otherBettorsCount >= ourMin) {
    if (mult.creatorOurBonusMode === 'FLAT_PC') {
      rawCrewBonus = Math.max(0, Number(mult.creatorOurBonusFlat ?? DEFAULT_MULTIPLIERS.creatorOurBonusFlat));
    } else {
      const extraPct = Math.max(0, Number(mult.creatorOurBonusPct ?? DEFAULT_MULTIPLIERS.creatorOurBonusPct));
      rawCrewBonus = turnover * (extraPct / 100);
    }
  }

  let amount = Math.round((rawBase + rawCrewBonus) * 10) / 10;
  const cap = Number(mult.creatorCommissionCapPc ?? 0);
  if (cap > 0) {
    amount = Math.min(amount, Math.round(cap * 10) / 10);
  }
  if (amount <= 0) return null;

  return {
    memberId: creatorId,
    amount,
    baseAmount: Math.round(rawBase * 10) / 10,
    crewBonusAmount: Math.round(rawCrewBonus * 10) / 10,
    turnover,
    otherBettorsCount,
    betType,
    marginPctUsed
  };
}

function formatCreatorCommissionComment(comm) {
  if (!comm || !(comm.amount > 0)) return '';
  const creator = getMemberMap().get(String(comm.memberId));
  const creatorName = creator ? creator.name : 'Twórca';
  const bonusTxt = comm.crewBonusAmount > 0 ? ' (w tym bonus Ekipy)' : '';
  return ` [Prowizja twórcy (${creatorName}): +${comm.amount.toFixed(1)} PC z obrotu ${comm.turnover} PC${bonusTxt}]`;
}

function settleMarketIntoEvent(targetMkt, winOpt, options = {}) {
  const wagers = targetMkt.wagers || [];
  const winningWagers = wagers.filter(w => w.optionId === winOpt.id);
  const losingWagers = wagers.filter(w => w.optionId !== winOpt.id);

  if (targetMkt.mode === 'PARIMUTUEL' && (winningWagers.length === 0 || losingWagers.length === 0)) {
    if (options.allowUnbalancedParimutuel) {
      targetMkt.status = 'RESOLVED';
      targetMkt.winningOptionId = winOpt.id;
      return { event: null, creatorCommission: null };
    }
    return { event: null, creatorCommission: null, error: 'UNBALANCED_PARIMUTUEL' };
  }

  if (wagers.length === 0) {
    targetMkt.status = 'RESOLVED';
    targetMkt.winningOptionId = winOpt.id;
    return { event: null, creatorCommission: null };
  }

  const customDeltas = {};
  const winners = [];
  const losers = [];

  if (targetMkt.mode === 'AI_HOUSE') {
    const odds = Number(winOpt.odds) || 1.65;
    wagers.forEach(w => {
      const s = Number(w.stake) || 20;
      if (w.optionId === winOpt.id) {
        const { netProfit } = computeAiHouseWagerProfit(s, odds, Boolean(w.oddsBoost));
        customDeltas[w.memberId] = (customDeltas[w.memberId] || 0) + netProfit;
        if (!winners.includes(w.memberId)) winners.push(w.memberId);
      } else {
        const lossAmt = w.freebet ? Math.max(0, s - 20) : s;
        customDeltas[w.memberId] = (customDeltas[w.memberId] || 0) - lossAmt;
        if (lossAmt > 0 && !losers.includes(w.memberId)) losers.push(w.memberId);
      }
    });
  } else {
    const fixedStake = Math.max(1, Number(targetMkt.defaultStake) || 20);
    const totalLostPot = losingWagers.length * fixedStake;
    const gainPerWinner = Math.round((totalLostPot / winningWagers.length) * 10) / 10;

    winningWagers.forEach(w => {
      customDeltas[w.memberId] = (customDeltas[w.memberId] || 0) + gainPerWinner;
      if (!winners.includes(w.memberId)) winners.push(w.memberId);
    });
    losingWagers.forEach(w => {
      customDeltas[w.memberId] = (customDeltas[w.memberId] || 0) - fixedStake;
      if (!losers.includes(w.memberId)) losers.push(w.memberId);
    });
  }

  // Efekt DOUBLE_WIN działa wyłącznie na customDeltas graczy — nie podwaja prowizji twórcy
  const doubledNames = applyDoubleWinBonusToDeltas(customDeltas, targetMkt.title);
  const doubleNote = doubledNames.length > 0 ? ` [Mnożnik 2x PC: ${doubledNames.join(', ')}]` : '';

  const comm = computeCreatorCommission(targetMkt);
  const commNote = formatCreatorCommissionComment(comm);

  const isAuto = Boolean(options.sourceLabel && options.sourceLabel !== 'Ręcznie');
  const modeDesc = targetMkt.mode === 'AI_HOUSE'
    ? `Krupier AI (Kurs ${Number(winOpt.odds).toFixed(2)}x, ujemne EV)`
    : `Wspólna Pula (Stała stawka ${targetMkt.defaultStake || 20} PC)`;
  const baseComment = isAuto
    ? `Auto-rozliczenie (${options.sourceLabel}, wynik ${options.matchScore || '?'}). Zwycięska opcja: "${winOpt.label}".`
    : `Rozstrzygnięto rynek (${modeDesc}). Zwycięska opcja: "${winOpt.label}".`;

  const scoreSuffix = (isAuto && options.matchScore) ? ` (${options.matchScore})` : '';
  const ev = {
    id: 'ev_mkt_' + Date.now() + (options.eventIdSuffix || ''),
    title: `Zakład: ${targetMkt.title} → ${winOpt.label}${scoreSuffix}`,
    category: 'BET_ELO',
    mode: 'BET_TRANSFER',
    date: new Date().toISOString().split('T')[0],
    duration: 15,
    aiBonus: 0,
    winners,
    losers,
    customDeltas,
    marketId: targetMkt.id,
    marketMode: targetMkt.mode,
    betType: getEffectiveBetType(targetMkt),
    winningOdds: Number(winOpt.odds) || 0,
    ...(comm ? { creatorCommission: comm } : {}),
    comment: `${baseComment}${doubleNote}${commNote}`
  };

  appState.events.unshift(ev);
  targetMkt.status = 'RESOLVED';
  targetMkt.winningOptionId = winOpt.id;
  targetMkt.resolvedAt = new Date().toISOString();
  targetMkt.resolvedOrder = options.resolvedOrder || Date.now();

  return { event: ev, creatorCommission: comm };
}

// Edycja wygenerowanych przez AI propozycji zakładów na żywo przed publikacją
function updateAiSuggestedField(idx, field, val) {
  if (!aiSuggestedMarketsBuffer[idx]) return;
  if (field === 'defaultStake') {
    aiSuggestedMarketsBuffer[idx].defaultStake = Math.max(1, Math.round(Number(val) || 20));
  } else {
    aiSuggestedMarketsBuffer[idx][field] = String(val || '').trim();
  }
}

function updateAiSuggestedVerifiedBadge(idx) {
  const m = aiSuggestedMarketsBuffer[idx];
  const badge = document.getElementById(`aiSugVerifiedBadge_${idx}`);
  if (!m || !badge) return;
  const marginPct = getDynamicHouseMarginPct();
  if (m.verifiedOdds === true) {
    badge.className = 'text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40';
    badge.textContent = `Zweryfikowane · prowizja ${marginPct}%`;
  } else if (m.verifiedSource === 'LOCAL') {
    badge.className = 'text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-700';
    badge.textContent = 'Fallback lokalny — brak prowizji';
  } else {
    badge.className = 'text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/40';
    badge.textContent = 'Zmodyfikowane ręcznie — brak prowizji';
  }
}

function updateAiSuggestedOption(idx, optIdx, field, val) {
  const m = aiSuggestedMarketsBuffer[idx];
  if (!m || !m.options || !m.options[optIdx]) return;
  if (field === 'odds') {
    const prevOdds = Math.round((Number(m.options[optIdx].odds) || 0) * 100) / 100;
    const nextOdds = Math.max(1.05, Math.round((Number(val) || 1.5) * 100) / 100);
    m.options[optIdx].odds = nextOdds;
    if (Math.abs(nextOdds - prevOdds) > 0.001 && m.verifiedOdds) {
      m.verifiedOdds = false;
      m.verifiedSource = 'MANUAL';
      updateAiSuggestedVerifiedBadge(idx);
    }
  } else {
    m.options[optIdx].label = String(val || '').trim();
  }
}

function addAiSuggestedOption(idx) {
  const m = aiSuggestedMarketsBuffer[idx];
  if (!m || !Array.isArray(m.options)) return;
  const hm = getDynamicHouseMarginPct();
  const defaultOdds = Math.round((2.5 * ((100 - hm) / 100)) * 100) / 100;
  m.options.push({
    id: 'opt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
    label: `Opcja ${m.options.length + 1}`,
    prob: 33,
    odds: defaultOdds,
    evPercent: -hm
  });
  if (m.verifiedOdds) {
    m.verifiedOdds = false;
    m.verifiedSource = 'MANUAL';
    showToast('Dodanie opcji ręcznie zdjęło weryfikację kursów (brak prowizji).', 'info');
  }
  renderAiSuggestedBets();
}

function removeAiSuggestedOption(idx, optIdx) {
  const m = aiSuggestedMarketsBuffer[idx];
  if (!m || !Array.isArray(m.options) || m.options.length <= 2) {
    showToast('Zakład musi mieć minimum 2 opcje!', 'warn');
    return;
  }
  m.options.splice(optIdx, 1);
  if (m.verifiedOdds) {
    m.verifiedOdds = false;
    m.verifiedSource = 'MANUAL';
  }
  showToast('Usunięcie opcji zdejmuje weryfikację kursów (brak prowizji).', 'info');
  renderAiSuggestedBets();
}

function toggleAiSuggestedBetType(idx) {
  if (!aiSuggestedMarketsBuffer[idx]) return;
  aiSuggestedMarketsBuffer[idx].betType = (aiSuggestedMarketsBuffer[idx].betType === 'SPORTS') ? 'OUR': 'SPORTS';
  renderAiSuggestedBets();
}

// ================= ANTY-DUPLIKAT ZAKŁADÓW (SPORTS & OUR) =================
const OUR_DUP_STOP_WORDS = new Set([
  'czy', 'kto', 'jak', 'jaki', 'jaka', 'jakie', 'bedzie', 'byl', 'byla', 'bylo',
  'sie', 'jest', 'sa', 'na', 'do', 'ze', 'od', 'za', 'po', 'lub', 'albo', 'oraz',
  'ten', 'tego', 'tym', 'tej', 'zaklad', 'mecz', 'dzis', 'dzisiaj', 'jutro',
  'wygra', 'przegra', 'ktory', 'ktora', 'ile', 'nad', 'pod', 'bez', 'przy', 'dla'
]);

function detectMarketTypeFingerprint(mkt) {
  const titleNorm = normalizeSportText(mkt?.title || '');
  const optsNorm = normalizeSportText((mkt?.options || []).map(o => o.label || '').join(' '));
  const combined = `${titleNorm} ${optsNorm}`;

  const ouMatch = combined.match(/(?:over|under|powyzej|ponizej|ponad|wiecej niz|mniej niz)\s*(\d+(?:[.,]\d+)?)/);
  if (ouMatch) {
    const lineNum = parseFloat(ouMatch[1].replace(',', '.'));
    if (Number.isFinite(lineNum)) return `OU_${lineNum.toFixed(1)}`;
  }
  if (/(btts|obie strzel|obie druzyny strzel|oba zespoly strzel|both teams to score)/.test(combined)) {
    return 'BTTS';
  }
  if (/(awans|to qualify|przejdzie dalej|zdobedzie puchar|kto awansuje)/.test(combined)) {
    return 'ADVANCE';
  }
  const hcpMatch = combined.match(/(?:handicap|ah)\s*([+-]?\d+(?:[.,]\d+)?)/);
  if (hcpMatch) {
    return `HCP_${hcpMatch[1].replace(',', '.')}`;
  }

  const opts = Array.isArray(mkt?.options) ? mkt.options : [];
  if (opts.length >= 2 && opts.length <= 3) {
    const hasDrawOpt = opts.some(o => /^(x|remis|draw)$/i.test(normalizeSportText(o.label || '')));
    const isYesNo = opts.length === 2 && opts.every(o => /^(tak|nie|yes|no)$/i.test(normalizeSportText(o.label || '')));
    if (hasDrawOpt || (!isYesNo && opts.length === 2)) return '1X2';
  }
  return 'OTHER';
}

function getCanonicalTeamAliasesIndex() {
  const entries = [];
  Object.entries(TEAM_ALIASES_ESPN || {}).forEach(([canon, aliases]) => {
    const all = [canon, ...(Array.isArray(aliases) ? aliases : [])];
    all.forEach(raw => {
      const norm = normalizeSportText(raw);
      if (norm.length >= 3 && !TEAM_STOP_WORDS.has(norm)) {
        entries.push({ canon, alias: norm });
      }
    });
  });
  entries.sort((a, b) => b.alias.length - a.alias.length);
  return entries;
}

let _cachedAliasIndex = null;

function extractSportsTeamPair(mkt) {
  if (!_cachedAliasIndex) _cachedAliasIndex = getCanonicalTeamAliasesIndex();
  const titleNorm = normalizeSportText(mkt?.title || '');
  const optsNorm = normalizeSportText((mkt?.options || []).map(o => o.label || '').join(' '));
  const combined = `${titleNorm} ${optsNorm}`;

  const matchedCanons = [];
  for (let i = 0; i < _cachedAliasIndex.length; i++) {
    const { canon, alias } = _cachedAliasIndex[i];
    const mergedCanon = canon === 'internazionale' ? 'inter milan'
      : (canon === 'm gladbach' ? 'borussia monchengladbach'
        : (canon === 'czech republic' ? 'czechia'
          : (canon === 'turkiye' ? 'turkey' : canon)));
    if (matchedCanons.includes(mergedCanon)) continue;
    if (textContainsTokenBoundary(combined, alias)) {
      matchedCanons.push(mergedCanon);
      if (matchedCanons.length >= 2) break;
    }
  }

  if (matchedCanons.length >= 2) {
    return matchedCanons.slice(0, 2).sort().join('|');
  }

  const rawTitle = String(mkt?.title || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(1x2|over|under|powyżej|poniżej|btts|obie strzelą|awans|kto wygra|wynik|liga mistrzów|ekstraklasa|premier league|la liga|serie a|bundesliga|ligue 1)\b.*$/i, '')
    .trim();
  const split = rawTitle.split(/\s+(?:vs\.?|v\.?|-|–|—|:)\s+/i).map(s => normalizeSportText(s)).filter(Boolean);
  if (split.length >= 2) {
    const cleanSide = (side) => {
      const meta = buildTeamTokens({ displayName: side });
      const toks = Array.isArray(meta?.tokens) ? meta.tokens : [];
      return toks.length > 0 ? toks[0] : side;
    };
    const a = cleanSide(split[0]);
    const b = cleanSide(split[1]);
    if (a.length >= 2 && b.length >= 2 && a !== b) {
      return [a, b].sort().join('|');
    }
  }
  return '';
}

function getMarketDateDayInfo(mkt) {
  const lockStr = String(mkt?.lockAt || '').trim();
  if (lockStr) {
    const d = new Date(lockStr);
    if (!isNaN(d.getTime())) {
      const dayStr = getPolandDateString(d);
      const dayMs = Date.parse(dayStr + 'T00:00:00Z');
      return { dayStr, dayMs };
    }
  }
  const refMs = typeof parseMarketReferenceDateMs === 'function' ? parseMarketReferenceDateMs(mkt) : null;
  if (refMs) {
    const dayStr = getPolandDateString(new Date(refMs));
    return { dayStr, dayMs: Date.parse(dayStr + 'T00:00:00Z') };
  }
  return { dayStr: '', dayMs: null };
}

function tokenizeOurMarketTitle(title) {
  const norm = normalizeSportText(title || '');
  const toks = norm.split(/\s+/).filter(t => t.length >= 2 && !OUR_DUP_STOP_WORDS.has(t));
  return new Set(toks);
}

function buildMarketFingerprint(mkt) {
  const betType = getEffectiveBetType(mkt);
  if (betType === 'SPORTS') {
    const pairKey = extractSportsTeamPair(mkt);
    const marketType = detectMarketTypeFingerprint(mkt);
    const { dayStr, dayMs } = getMarketDateDayInfo(mkt);
    return { betType: 'SPORTS', pairKey, marketType, dayStr, dayMs, normTitle: normalizeSportText(mkt?.title || '') };
  }
  return {
    betType: 'OUR',
    tokens: tokenizeOurMarketTitle(mkt?.title || ''),
    normTitle: normalizeSportText(mkt?.title || '')
  };
}

function findDuplicateActiveMarket(candidate, excludeMarketId = null) {
  const activeMarkets = (appState.markets || []).filter(m =>
    m && m.status === 'ACTIVE' && (!excludeMarketId || m.id !== excludeMarketId)
  );
  if (activeMarkets.length === 0) return null;

  const candFp = buildMarketFingerprint(candidate);

  for (let i = 0; i < activeMarkets.length; i++) {
    const existing = activeMarkets[i];
    const exFp = buildMarketFingerprint(existing);

    if (candFp.betType === 'SPORTS' && exFp.betType === 'SPORTS') {
      if (candFp.pairKey && exFp.pairKey && candFp.pairKey === exFp.pairKey) {
        if (candFp.marketType === exFp.marketType) {
          const withinWindow = (candFp.dayMs === null || exFp.dayMs === null)
            ? true
            : (Math.abs(candFp.dayMs - exFp.dayMs) <= 2 * 86400000);
          if (withinWindow) {
            return { market: existing, reason: `Ten sam mecz (${candFp.pairKey.replace('|', ' vs ')}) • rynek ${candFp.marketType}` };
          }
        }
      }
      if (candFp.normTitle && candFp.normTitle === exFp.normTitle && candFp.marketType === exFp.marketType) {
        return { market: existing, reason: 'Identyczny tytuł i typ rynku' };
      }
    } else if (candFp.betType === 'OUR' && exFp.betType === 'OUR') {
      if (candFp.normTitle && candFp.normTitle === exFp.normTitle) {
        return { market: existing, reason: 'Identyczny tytuł zakładu Ekipy' };
      }
      const setA = candFp.tokens;
      const setB = exFp.tokens;
      if (setA.size >= 2 && setB.size >= 2) {
        let inter = 0;
        setA.forEach(tok => { if (setB.has(tok)) inter++; });
        const union = setA.size + setB.size - inter;
        const jaccard = union > 0 ? (inter / union) : 0;
        if (jaccard >= 0.75) {
          return { market: existing, reason: `Bardzo podobny zakład Ekipy (${Math.round(jaccard * 100)}% zgodności)` };
        }
      }
    }
  }
  return null;
}

function scrollToAndHighlightMarket(marketId) {
  if (!marketId) return;
  const el = document.getElementById(`marketCard-${marketId}`);
  if (!el) {
    betsSearchQuery = '';
    betsOnlyUnbet = false;
    const sInp = document.getElementById('betsSearchInput');
    if (sInp) sInp.value = '';
    const unbetBtn = document.getElementById('betCatTab-UNBET');
    if (unbetBtn) unbetBtn.className = 'px-3 py-1.5 rounded-lg font-bold transition text-zinc-400 hover:text-white flex items-center gap-1';
    setBetsCategoryView('ALL');
    setTimeout(() => {
      const el2 = document.getElementById(`marketCard-${marketId}`);
      if (el2) {
        el2.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el2.classList.add('ring-2', 'ring-amber-400');
        setTimeout(() => el2.classList.remove('ring-2', 'ring-amber-400'), 2500);
      }
    }, 100);
    return;
  }
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('ring-2', 'ring-amber-400');
  setTimeout(() => el.classList.remove('ring-2', 'ring-amber-400'), 2500);
}

function renderAiSuggestedBets() {
  const wrap = document.getElementById('aiSuggestedBetsWrap');
  const grid = document.getElementById('aiSuggestedBetsGrid');
  if (!wrap || !grid) return;

  if (aiSuggestedMarketsBuffer.length === 0) {
    wrap.classList.add('hidden');
    return;
  }

  wrap.classList.remove('hidden');
  grid.innerHTML = aiSuggestedMarketsBuffer.map((m, idx) => {
    const dupHit = findDuplicateActiveMarket(m);
    const dupBannerHtml = dupHit ? `
      <div class="bg-amber-950/50 border border-amber-500/50 rounded-lg px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
        <span class="font-bold text-amber-300">Już istnieje: ${escapeHtml(dupHit.market.title)}</span>
        <button type="button" onclick="scrollToAndHighlightMarket('${dupHit.market.id}')" class="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-500/40 font-semibold transition">Pokaż istniejący</button>
      </div>
    ` : '';
    const optsHtml = m.options.map((o, optIdx) => `
      <div class="flex items-center gap-1.5 bg-zinc-950/90 border border-zinc-800 rounded-lg p-1.5 text-xs">
        <input type="text" value="${escapeHtml(o.label)}" oninput="updateAiSuggestedOption(${idx}, ${optIdx}, 'label', this.value)" class="flex-1 bg-zinc-900 border border-zinc-700/80 rounded px-2 py-1 text-white focus:outline-none focus:border-amber-500" placeholder="Nazwa opcji" />
        <div class="flex items-center gap-1 shrink-0" title="Szacowana szansa: ${o.prob || 50}% ${o.bookieOdds ? '| Kurs ze screena: ' + o.bookieOdds + 'x': ''} | Przeliczono na naszą marżę AI">
          ${o.bookieOdds ? `<span class="text-[10px] text-zinc-500 line-through font-mono">${o.bookieOdds}</span>`: `<span class="text-[10px] text-zinc-500 font-mono">${o.prob || 50}%→</span>`}
          <input type="number" step="0.05" min="1.05" max="15" value="${Number(o.odds).toFixed(2)}" oninput="updateAiSuggestedOption(${idx}, ${optIdx}, 'odds', this.value)" class="w-16 bg-zinc-900 border border-rose-500/40 rounded px-1.5 py-1 text-right font-mono text-rose-300 font-bold focus:outline-none" />
        </div>
        ${m.options.length > 2 ? `<button type="button" onclick="removeAiSuggestedOption(${idx}, ${optIdx})" class="text-zinc-500 hover:text-rose-400 px-1" title="Usuń opcję">&times;</button>`: ''}
      </div>
    `).join('');

    const effectiveCreatorId = m.creatorId !== undefined ? m.creatorId : (appConfig.myMemberId || '');
    const marginPct = getDynamicHouseMarginPct();
    const verifiedBadgeHtml = m.verifiedOdds === true
      ? `<span id="aiSugVerifiedBadge_${idx}" class="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">Zweryfikowane · prowizja ${marginPct}%</span>`
      : (m.verifiedSource === 'LOCAL'
          ? `<span id="aiSugVerifiedBadge_${idx}" class="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-700">Fallback lokalny — brak prowizji</span>`
          : `<span id="aiSugVerifiedBadge_${idx}" class="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/40">Zmodyfikowane ręcznie — brak prowizji</span>`);

    return `
      <div class="bg-zinc-900/95 border border-amber-500/40 rounded-xl p-4 flex flex-col justify-between gap-3 shadow-lg">
        <div class="space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <div class="flex items-center gap-1.5">
              <span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">#${idx + 1}</span>
              <button type="button" onclick="toggleAiSuggestedBetType(${idx})" class="px-2 py-0.5 rounded border font-bold transition ${(m.betType || 'OUR') === 'SPORTS' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40': 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'}" title="Kliknij, aby przełączyć dział: Nasze vs Sportowe">
                ${(m.betType || 'OUR') === 'SPORTS' ? 'SPORTOWY': 'NASZ (Ekipa)'}
              </button>
            </div>
            <div class="flex items-center gap-1">
              <span class="text-zinc-400">Stawka:</span>
              <input type="number" min="1" max="500" step="5" value="${m.defaultStake}" oninput="updateAiSuggestedField(${idx}, 'defaultStake', this.value)" class="w-16 bg-zinc-950 border border-amber-500/40 rounded px-2 py-0.5 text-right font-mono font-bold text-amber-300 focus:outline-none" />
              <span class="text-zinc-400 font-mono">PC</span>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-1.5 bg-zinc-950/80 border border-zinc-800 rounded-lg px-2 py-1 text-[11px]">
            <div class="flex items-center gap-1.5">
              <span class="text-zinc-400">Twórca:</span>
              <select onchange="updateAiSuggestedField(${idx}, 'creatorId', this.value)" class="bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-[11px] text-white font-semibold focus:outline-none">
                ${getMemberOptionsSelectHtml(effectiveCreatorId, '— Wybierz twórcę —')}
              </select>
            </div>
            ${verifiedBadgeHtml}
          </div>
          <div>
            <input type="text" value="${escapeHtml(m.title)}" oninput="updateAiSuggestedField(${idx}, 'title', this.value)" class="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-bold text-white focus:outline-none focus:border-amber-500" placeholder="Pytanie zakładu..." />
          </div>
          <div class="flex items-center justify-between gap-1.5 bg-zinc-950/80 border border-zinc-800 rounded-lg px-2 py-1 text-[11px]">
            <span class="text-zinc-400">Blokada (start):</span>
            <div class="flex items-center gap-1">
              <input type="datetime-local" value="${escapeHtml(m.lockAt || '')}" oninput="updateAiSuggestedField(${idx}, 'lockAt', this.value)" class="bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-[11px] font-mono text-indigo-300 focus:outline-none" />
              <button type="button" onclick="updateAiSuggestedField(${idx}, 'lockAt', ''); renderAiSuggestedBets();" title="Wyłącz auto-blokadę" class="text-zinc-500 hover:text-rose-400 px-1">&times;</button>
            </div>
          </div>
          <div class="space-y-1.5 pt-0.5">${optsHtml}</div>
          <button type="button" onclick="addAiSuggestedOption(${idx})" class="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold">+ Dodaj kolejną opcję</button>
        </div>
        ${dupBannerHtml}
        <div class="flex items-center gap-2 pt-2 border-t border-zinc-800">
          <button type="button" onclick="publishSingleAiBet(${idx}, 'AI_HOUSE')" class="flex-1 py-1.5 px-2 rounded-lg ${dupHit && !(typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked) ? 'bg-zinc-800 text-zinc-500 border-zinc-700' : 'bg-rose-600/25 hover:bg-rose-600/40 text-rose-200 border-rose-500/40'} border text-[11px] font-bold transition">
            ${dupHit ? ((typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked) ? 'Wymuś vs AI (Admin)' : 'Już istnieje') : 'Publikuj vs AI'}
          </button>
          <button type="button" onclick="publishSingleAiBet(${idx}, 'PARIMUTUEL')" class="flex-1 py-1.5 px-2 rounded-lg ${dupHit && !(typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked) ? 'bg-zinc-800 text-zinc-500 border-zinc-700' : 'bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-200 border-indigo-500/40'} border text-[11px] font-bold transition">
            ${dupHit ? ((typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked) ? 'Wymuś Pulę (Admin)' : 'Zablokowano') : 'Publikuj (Wspólna Pula)'}
          </button>
        </div>
      </div>
    `;
  }).join('');
}

async function publishSingleAiBet(idx, chosenMode = null, forceAdminDuplicate = false) {
  const item = aiSuggestedMarketsBuffer[idx];
  if (!item) return;
  await ensureFreshStateBeforeWrite();
  if (!Array.isArray(appState.markets)) appState.markets = [];

  const cleanOpts = (item.options || []).filter(o => String(o.label || '').trim().length > 0);
  if (cleanOpts.length < 2) {
    showToast('Zakład musi mieć minimum 2 niepuste opcje!', 'warn');
    return;
  }

  const finalMode = chosenMode || item.mode || 'AI_HOUSE';
  const creatorId = String((item.creatorId !== undefined ? item.creatorId : (appConfig.myMemberId || '')) || '');
  const verifiedOdds = finalMode === 'AI_HOUSE' && item.verifiedOdds === true;
  if (verifiedOdds && !creatorId && (appState.members || []).length > 0) {
    showToast('Wybierz twórcę zakładu (lub ustaw siebie w „Ja:”), aby przypisać prowizję!', 'warn');
    return;
  }

  const newMarket = {
    id: 'mkt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    title: item.title || 'Zakład Ekipy',
    betType: item.betType || inferBetTypeHeuristic(item),
    mode: finalMode,
    creatorId,
    verifiedOdds,
    defaultStake: Math.max(1, Number(item.defaultStake) || 20),
    lockAt: item.lockAt || '',
    options: JSON.parse(JSON.stringify(cleanOpts)),
    wagers: [],
    status: 'ACTIVE',
    isLocked: false,
    createdAt: formatNowTimestamp()
  };

  const dupFound = findDuplicateActiveMarket(newMarket);
  if (dupFound && !forceAdminDuplicate) {
    if (typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked) {
      askConfirmation(
        'Wykryto duplikat zakładu (Tryb Admin)',
        `Istnieje już aktywny zakład „${dupFound.market.title}” (${dupFound.reason}). Jako Admin możesz wymusić publikację. Opublikować mimo to?`,
        async () => { await publishSingleAiBet(idx, chosenMode, true); }
      );
      return;
    }
    showToast(`Zablokowano duplikat! Istnieje już zakład: „${dupFound.market.title}” (${dupFound.reason}).`, 'warn');
    scrollToAndHighlightMarket(dupFound.market.id);
    return;
  }

  appState.markets.unshift(newMarket);
  aiSuggestedMarketsBuffer.splice(idx, 1);
  renderAiSuggestedBets();
  await persistState();
  renderAll();
  showToast(`Opublikowano zakład: "${newMarket.title}"!`, 'success');
  sendDiscordWebhookNotification(`Nowy zakład: ${newMarket.title}`, `Opcje: ${(newMarket.options || []).map(o => o.label + ' (' + Number(o.odds).toFixed(2) + 'x)').join(' | ')}`, 0xf59e0b);
}

async function publishAllAiSuggestedBets() {
  if (aiSuggestedMarketsBuffer.length === 0) return;
  await ensureFreshStateBeforeWrite();
  if (!Array.isArray(appState.markets)) appState.markets = [];
  const defaultMode = document.getElementById('betAiDefaultModeSelect')?.value || 'AI_HOUSE';

  const missingCreator = defaultMode === 'AI_HOUSE' && (appState.members || []).length > 0 && aiSuggestedMarketsBuffer.some(item =>
    item.verifiedOdds === true && !String((item.creatorId !== undefined ? item.creatorId : (appConfig.myMemberId || '')) || '')
  );
  if (missingCreator) {
    showToast('Wybierz twórcę na kartach zakładów (lub ustaw siebie w „Ja:”), aby przypisać prowizję!', 'warn');
    return;
  }

  const isAdm = (typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked);
  let publishedCnt = 0;
  let skippedDupCnt = 0;
  const remaining = [];

  aiSuggestedMarketsBuffer.forEach((item, i) => {
    const cleanOpts = (item.options || []).filter(o => String(o.label || '').trim().length > 0);
    if (cleanOpts.length < 2) return;
    const creatorId = String((item.creatorId !== undefined ? item.creatorId : (appConfig.myMemberId || '')) || '');
    const verifiedOdds = defaultMode === 'AI_HOUSE' && item.verifiedOdds === true;
    const candidate = {
      id: 'mkt_' + Date.now() + '_' + i + '_' + Math.random().toString(36).slice(2, 5),
      title: item.title || 'Zakład Ekipy',
      betType: item.betType || inferBetTypeHeuristic(item),
      mode: defaultMode,
      creatorId,
      verifiedOdds,
      defaultStake: Math.max(1, Number(item.defaultStake) || 20),
      lockAt: item.lockAt || '',
      options: JSON.parse(JSON.stringify(cleanOpts)),
      wagers: [],
      status: 'ACTIVE',
      isLocked: false,
      createdAt: formatNowTimestamp()
    };
    const dupHit = findDuplicateActiveMarket(candidate);
    if (dupHit && !isAdm) {
      skippedDupCnt++;
      remaining.push(item);
      return;
    }
    appState.markets.unshift(candidate);
    publishedCnt++;
  });

  aiSuggestedMarketsBuffer = remaining;
  renderAiSuggestedBets();
  if (publishedCnt > 0) {
    await persistState();
    renderAll();
  }
  if (skippedDupCnt > 0) {
    showToast(`Opublikowano ${publishedCnt} zakład(y), pominięto ${skippedDupCnt} duplikat(y).`, publishedCnt > 0 ? 'info' : 'warn');
  } else {
    showToast(`Opublikowano wszystkie propozycje zakładów (${publishedCnt})!`, 'success');
  }
}

function clearAiSuggestedBets() {
  aiSuggestedMarketsBuffer = [];
  renderAiSuggestedBets();
}

// Stan weryfikacji kursów w modalu ręcznym / edycji
let cmVerifiedOddsState = { verified: false, oddsSnapshot: [] };

function captureCustomMarketOddsSnapshot() {
  return [1, 2, 3].map(i => {
    const lbl = (document.getElementById(`cmOpt${i}Label`)?.value || '').trim();
    const rawOdds = Number(document.getElementById(`cmOpt${i}Odds`)?.value);
    return {
      slot: i,
      active: lbl.length > 0,
      odds: Math.max(1.05, Math.round((isNaN(rawOdds) ? 0 : rawOdds) * 100) / 100)
    };
  });
}

function isCustomMarketSnapshotStillValid() {
  if (!cmVerifiedOddsState.verified || !Array.isArray(cmVerifiedOddsState.oddsSnapshot) || cmVerifiedOddsState.oddsSnapshot.length !== 3) {
    return false;
  }
  const cur = captureCustomMarketOddsSnapshot();
  for (let i = 0; i < 3; i++) {
    const snap = cmVerifiedOddsState.oddsSnapshot[i];
    if (!snap) return false;
    if (cur[i].active !== snap.active) return false;
    if (cur[i].active && Math.abs(cur[i].odds - snap.odds) > 0.001) return false;
  }
  return true;
}

function updateCmVerifiedStatusUI() {
  const badge = document.getElementById('cmVerifiedStatusBadge');
  if (!badge) return;
  const mode = document.getElementById('cmModeSelect')?.value || 'AI_HOUSE';
  const marginPct = getDynamicHouseMarginPct();
  if (mode !== 'AI_HOUSE') {
    badge.className = 'text-[11px] font-mono px-2 py-0.5 rounded border border-zinc-700 bg-zinc-950 text-zinc-400';
    badge.textContent = 'Wspólna pula · bez prowizji';
    return;
  }
  if (isCustomMarketSnapshotStillValid()) {
    badge.className = 'text-[11px] font-mono px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
    badge.textContent = `Zweryfikowane · prowizja ${marginPct}%`;
  } else {
    badge.className = 'text-[11px] font-mono px-2 py-0.5 rounded border border-zinc-700 bg-zinc-950 text-zinc-400';
    badge.textContent = 'Kursy ręczne · bez prowizji';
  }
}

// Ręczne tworzenie lub Edycja Opublikowanego Rynku z Opcjami (A/B/C)
function openCustomMarketModal(editMarketId = null, defaultBetType = 'OUR') {
  const hm = getDynamicHouseMarginPct();
  const factor = (100 - hm) / 100;
  const evenOdds2Way = (2.0 * factor).toFixed(2);
  const evenOdds3Way = (3.0 * factor).toFixed(2);

  const editIdInput = document.getElementById('cmEditMarketId');
  const betTypeSel = document.getElementById('cmBetTypeSelect');
  const creatorSel = document.getElementById('cmCreatorSelect');

  if (editMarketId) {
    const mkt = (appState.markets || []).find(m => m.id === editMarketId);
    if (!mkt) return;
    if (editIdInput) editIdInput.value = mkt.id;
    if (betTypeSel) betTypeSel.value = getEffectiveBetType(mkt);
    document.getElementById('cmTitleInput').value = mkt.title || '';
    document.getElementById('cmModeSelect').value = mkt.mode || 'AI_HOUSE';
    document.getElementById('cmDefaultStakeInput').value = mkt.defaultStake || 20;
    const lockInp = document.getElementById('cmLockAtInput');
    if (lockInp) lockInp.value = mkt.lockAt || '';
    document.getElementById('cmOpt1Label').value = mkt.options?.[0]?.label || '';
    document.getElementById('cmOpt1Odds').value = mkt.options?.[0]?.odds ?? evenOdds2Way;
    document.getElementById('cmOpt2Label').value = mkt.options?.[1]?.label || '';
    document.getElementById('cmOpt2Odds').value = mkt.options?.[1]?.odds ?? evenOdds2Way;
    document.getElementById('cmOpt3Label').value = mkt.options?.[2]?.label || '';
    document.getElementById('cmOpt3Odds').value = mkt.options?.[2]?.odds ?? evenOdds3Way;
    if (creatorSel) {
      creatorSel.innerHTML = getMemberOptionsSelectHtml(mkt.creatorId || '', '— Brak (stary zakład) —');
      creatorSel.disabled = true; // Edycja nie może przejąć prowizji oryginalnego twórcy
    }
    // Zachowaj dotychczasowy status verifiedOdds przy edycji literówki, o ile kursy/opcje nie zostaną zmienione
    cmVerifiedOddsState = {
      verified: mkt.mode === 'AI_HOUSE' && mkt.verifiedOdds === true,
      oddsSnapshot: mkt.verifiedOdds === true ? captureCustomMarketOddsSnapshot() : []
    };
  } else {
    if (editIdInput) editIdInput.value = '';
    if (betTypeSel) betTypeSel.value = defaultBetType || 'OUR';
    document.getElementById('cmTitleInput').value = '';
    document.getElementById('cmModeSelect').value = 'AI_HOUSE';
    document.getElementById('cmDefaultStakeInput').value = '20';
    const lockInp = document.getElementById('cmLockAtInput');
    if (lockInp) lockInp.value = '';
    document.getElementById('cmOpt1Label').value = 'Tak / Opcja A';
    document.getElementById('cmOpt1Odds').value = evenOdds2Way;
    document.getElementById('cmOpt2Label').value = 'Nie / Opcja B';
    document.getElementById('cmOpt2Odds').value = evenOdds2Way;
    document.getElementById('cmOpt3Label').value = '';
    document.getElementById('cmOpt3Odds').value = evenOdds3Way;
    if (creatorSel) {
      creatorSel.innerHTML = getMemberOptionsSelectHtml(appConfig.myMemberId || '', '— Wybierz twórcę —');
      creatorSel.disabled = false;
    }
    cmVerifiedOddsState = { verified: false, oddsSnapshot: [] };
  }
  updateCmVerifiedStatusUI();
  document.getElementById('customMarketModal').classList.remove('hidden');
}

function closeCustomMarketModal() {
  document.getElementById('customMarketModal').classList.add('hidden');
}

// Przelicza wpisane w oknie kursy zewnętrznego bukmachera (np. z STS/Fortuny) na naszą marżę kasyna AI
function convertModalBookieOddsToHouseMargin() {
  const rows = [
    { labelEl: document.getElementById('cmOpt1Label'), oddsEl: document.getElementById('cmOpt1Odds') },
    { labelEl: document.getElementById('cmOpt2Label'), oddsEl: document.getElementById('cmOpt2Odds') },
    { labelEl: document.getElementById('cmOpt3Label'), oddsEl: document.getElementById('cmOpt3Odds') }
  ].filter(r => r.labelEl && r.labelEl.value.trim().length > 0);

  if (rows.length < 2) {
    showToast('Wpisz najpierw przynajmniej 2 opcje!', 'warn');
    return;
  }

  const rawOptions = rows.map(r => ({
    label: r.labelEl.value.trim(),
    bookieOdds: Math.max(1.02, Number(r.oddsEl.value) || 2.0)
  }));

  const converted = applyNegativeEvOdds(rawOptions);
  converted.forEach((c, idx) => {
    if (rows[idx]?.oddsEl) rows[idx].oddsEl.value = c.odds.toFixed(2);
  });
  cmVerifiedOddsState = { verified: true, oddsSnapshot: captureCustomMarketOddsSnapshot() };
  updateCmVerifiedStatusUI();
  const hm = getDynamicHouseMarginPct();
  showToast(`Przeliczono kursy na naszą marżę kasyna AI (${hm}% / EV -${hm}%) — kursy zweryfikowane!`, 'success');
}

// Szacuje kursy przez AI bezpośrednio w oknie tworzenia/edycji zakładu i nakłada naszą marżę
async function estimateModalOddsWithAI() {
  const title = document.getElementById('cmTitleInput')?.value.trim();
  const rows = [
    { labelEl: document.getElementById('cmOpt1Label'), oddsEl: document.getElementById('cmOpt1Odds') },
    { labelEl: document.getElementById('cmOpt2Label'), oddsEl: document.getElementById('cmOpt2Odds') },
    { labelEl: document.getElementById('cmOpt3Label'), oddsEl: document.getElementById('cmOpt3Odds') }
  ].filter(r => r.labelEl && r.labelEl.value.trim().length > 0);

  if (!title || rows.length < 2) {
    showToast('Wpisz pytanie zakładu oraz minimum 2 opcje wyboru!', 'warn');
    return;
  }

  if (!appConfig.geminiKey || appConfig.geminiKey.trim().length < 10) {
    showToast('Brak klucza Gemini API – użyto przeliczenia na naszą marżę z obecnych wartości.', 'info');
    convertModalBookieOddsToHouseMargin();
    return;
  }

  const btn = document.getElementById('cmAiOddsBtn');
  const origText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = 'Szacowanie...';

  try {
    const fullTablesContext = buildFullTablesContextForAI(typeof contextText !== "undefined" ? contextText: (typeof title !== "undefined" ? (title + " " + rows.map(r => r.labelEl.value).join(" ")): (typeof userQuestion !== "undefined" ? userQuestion: "")));
    const optNames = rows.map((r, i) => `${i + 1}. "${r.labelEl.value.trim()}"`).join(', ');

    const prompt = `Jesteś analitykiem kursów bukmacherskich (zarówno dla prawdziwego sportu jak Liga Mistrzów, jak i naszej wewnętrznej ligi znajomych).
Oto aktualne dane OBU naszych tabel:
${fullTablesContext}

Zakład: "${title}"
Dostępne opcje w kolejności: ${optNames}

ZASADY:
- Jeśli w opcjach lub tytule występują gracze z TABELI #2 (Liga Dwójek 2v2), oszacuj prawdopodobieństwa na podstawie ich Sezonowego 2v2 ELO, miejsca w tabeli 2v2, bilansu W-L i formy. Pamiętaj, że mała różnica ELO (np. 1012 vs 986) oznacza wyrównane szanse!
- Jeśli w opcjach występują gracze z TABELI #1 (Główny Ranking), sprawdź w sekcji "HISTORIA OSTATNICH WYDARZEŃ I ROZLICZONYCH ZAKŁADÓW", kto wcześniej wygrywał w dyscyplinie/grze wymienionej w tytule zakładu (np. FIFA, kręgle, bilard) – gracz dominujący w danej grze musi mieć wyższe prawdopodobieństwo "prob" (niższy kurs)! Uwzględnij też bilans H2H oraz Punkty Chwały (PC).
- Suma prawdopodobieństw "probs" wszystkich opcji MUSI równać się 1.00.
Zwróć WYŁĄCZNIE czysty JSON:
{"probs": [0.55, 0.45]}`;

    const data = await callGeminiWithFallback(appConfig.geminiKey.trim(), {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
    });

    const parsed = parseJsonFromGeminiText(extractTextFromGeminiData(data));
    const probsArr = Array.isArray(parsed) ? parsed: (parsed.probs || parsed.probabilities || []);
    const rawOptions = rows.map((r, i) => ({
      label: r.labelEl.value.trim(),
      prob: Number(probsArr[i]) || (1 / rows.length)
    }));

    const converted = applyNegativeEvOdds(rawOptions);
    converted.forEach((c, i) => {
      if (rows[i]?.oddsEl) rows[i].oddsEl.value = c.odds.toFixed(2);
    });
    cmVerifiedOddsState = { verified: true, oddsSnapshot: captureCustomMarketOddsSnapshot() };
    updateCmVerifiedStatusUI();
    const hm = getDynamicHouseMarginPct();
    showToast(`AI oszacowało szanse i nałożyło naszą marżę (${hm}%) — kursy zweryfikowane!`, 'success');
  } catch (err) {
    showToast('Błąd wyceny AI: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = origText;
  }
}

async function confirmCreateCustomMarket(forceAdminDuplicate = false) {
  const editId = document.getElementById('cmEditMarketId')?.value || '';
  const title = document.getElementById('cmTitleInput').value.trim();
  const betType = document.getElementById('cmBetTypeSelect')?.value || 'OUR';
  const mode = document.getElementById('cmModeSelect').value;
  const defaultStake = Math.max(1, Math.round(Number(document.getElementById('cmDefaultStakeInput').value) || 20));
  const lockAt = (document.getElementById('cmLockAtInput')?.value || '').trim();

  if (!title) {
    showToast('Wpisz pytanie / nazwę wydarzenia do obstawienia!', 'warn');
    return;
  }

  const rawOpts = [
    { label: document.getElementById('cmOpt1Label').value.trim(), odds: Number(document.getElementById('cmOpt1Odds').value) || 1.65 },
    { label: document.getElementById('cmOpt2Label').value.trim(), odds: Number(document.getElementById('cmOpt2Odds').value) || 1.65 },
    { label: document.getElementById('cmOpt3Label').value.trim(), odds: Number(document.getElementById('cmOpt3Odds').value) || 2.35 }
  ].filter(o => o.label.length > 0);

  if (rawOpts.length < 2) {
    showToast('Podaj minimum 2 opcje wyboru!', 'warn');
    return;
  }

  await ensureFreshStateBeforeWrite();
  if (!Array.isArray(appState.markets)) appState.markets = [];

  const isSnapshotVerified = mode === 'AI_HOUSE' && isCustomMarketSnapshotStillValid();
  const chosenCreatorId = String(document.getElementById('cmCreatorSelect')?.value || appConfig.myMemberId || '');
  const marginPctNow = getDynamicHouseMarginPct();

  if (!editId && isSnapshotVerified && !chosenCreatorId && (appState.members || []).length > 0) {
    showToast('Wybierz twórcę zakładu (albo ustaw siebie w „Ja:”), aby przypisać prowizję!', 'warn');
    return;
  }

  if (editId) {
    const existingMkt = appState.markets.find(m => m.id === editId);
    if (existingMkt) {
      existingMkt.title = title;
      existingMkt.betType = betType;
      existingMkt.mode = mode;
      existingMkt.defaultStake = defaultStake;
      existingMkt.lockAt = lockAt;
      // Zachowaj oryginalnego creatorId — edycja nie może kraść prowizji!
      if (typeof existingMkt.creatorId !== 'string') existingMkt.creatorId = '';
      existingMkt.verifiedOdds = isSnapshotVerified;
      existingMkt.options = rawOpts.map((o, idx) => ({
        id: existingMkt.options?.[idx]?.id || ('opt_' + idx + '_' + Math.random().toString(36).slice(2, 5)),
        label: o.label,
        odds: Math.max(1.05, Math.round(o.odds * 100) / 100),
        evPercent: -marginPctNow
      }));
      // W trybie PARIMUTUEL wyrównujemy stawki wszystkich dotychczasowych uczestników do stałej stawki rynku
      if (mode === 'PARIMUTUEL' && Array.isArray(existingMkt.wagers)) {
        existingMkt.wagers.forEach(w => { w.stake = defaultStake; });
      }
    }
    closeCustomMarketModal();
    await persistState();
    renderAll();
    showToast('Zaktualizowano zakład!', 'success');
    return;
  }

  const options = rawOpts.map((o, idx) => ({
    id: 'opt_' + idx + '_' + Math.random().toString(36).slice(2, 5),
    label: o.label,
    odds: Math.max(1.05, Math.round(o.odds * 100) / 100),
    evPercent: -marginPctNow
  }));

  const candidateMkt = {
    id: 'mkt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    title,
    betType,
    mode,
    creatorId: chosenCreatorId,
    verifiedOdds: isSnapshotVerified,
    defaultStake,
    lockAt,
    options,
    wagers: [],
    status: 'ACTIVE',
    isLocked: false,
    createdAt: formatNowTimestamp()
  };

  const dupFound = findDuplicateActiveMarket(candidateMkt);
  if (dupFound && !forceAdminDuplicate) {
    if (typeof isAdminUnlocked !== 'undefined' && isAdminUnlocked) {
      askConfirmation(
        'Wykryto duplikat zakładu (Tryb Admin)',
        `Istnieje już aktywny zakład „${dupFound.market.title}” (${dupFound.reason}). Jako Admin możesz wymusić publikację. Opublikować mimo to?`,
        async () => { await confirmCreateCustomMarket(true); }
      );
      return;
    }
    showToast(`Zablokowano duplikat! Istnieje już zakład: „${dupFound.market.title}” (${dupFound.reason}).`, 'warn');
    closeCustomMarketModal();
    scrollToAndHighlightMarket(dupFound.market.id);
    return;
  }

  appState.markets.unshift(candidateMkt);

  closeCustomMarketModal();
  await persistState();
  renderAll();
  showToast('Dodano nowy rynek zakładów!', 'success');
  sendDiscordWebhookNotification(`Nowy zakład: ${title}`, `Opcje: ${options.map(o => o.label + ' (' + Number(o.odds).toFixed(2) + 'x)').join(' | ')}`, 0xf59e0b);
}

function computeAiHouseWagerProfit(stake, baseOdds, hasOddsBoost = false) {
  const s = Number(stake) || 20;
  const rawOdds = Number(baseOdds) || 1.65;
  const effectiveOdds = hasOddsBoost ? Math.round(rawOdds * 1.25 * 100) / 100 : rawOdds;
  const netMultiplier = Math.max(0.10, effectiveOdds - 1);
  const netProfit = Math.round(s * netMultiplier * 10) / 10;
  return { effectiveOdds, netProfit };
}

const marketDraftBoostPreview = {};

function toggleMarketBoostPreview(marketId, isChecked) {
  marketDraftBoostPreview[marketId] = Boolean(isChecked);
  document.querySelectorAll(`button[data-mkt-opt-btn="${marketId}"]`).forEach(btn => {
    const baseOdds = Number(btn.getAttribute('data-base-odds')) || 1.65;
    if (isChecked) {
      const boosted = Math.round(baseOdds * 1.25 * 100) / 100;
      btn.innerHTML = `<span class="line-through opacity-60 mr-1">${baseOdds.toFixed(2)}x</span><span>${boosted.toFixed(2)}x</span>`;
      btn.className = 'px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-extrabold font-mono transition shrink-0';
    } else {
      btn.textContent = `${baseOdds.toFixed(2)}x`;
      btn.className = 'px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold font-mono transition shrink-0';
    }
  });
}

async function placeMarketWager(marketId, optionId) {
  const memberSel = document.getElementById(`mktMember_${marketId}`);
  const stakeInp = document.getElementById(`mktStake_${marketId}`);
  const memberId = memberSel?.value;

  if (!memberId) {
    showToast('Wybierz gracza z listy!', 'warn');
    return;
  }

  await ensureFreshStateBeforeWrite();
  const mkt = (appState.markets || []).find(m => m.id === marketId && m.status === 'ACTIVE');
  if (!mkt) return;
  if (isItemEffectivelyLocked(mkt)) {
    showToast('Obstawianie tego zakładu jest już zablokowane (mecz się rozpoczął)!', 'error');
    return;
  }
  if (!Array.isArray(mkt.wagers)) mkt.wagers = [];

  const opt = (mkt.options || []).find(o => o.id === optionId);
  if (!opt) return;

  const stake = mkt.mode === 'PARIMUTUEL'
    ? (Math.max(1, Math.round(Number(mkt.defaultStake) || 20)))
   : (Math.max(1, Math.round(Number(stakeInp?.value || mkt.defaultStake) || 20)));

  const wantFreebet = mkt.mode === 'AI_HOUSE' && Boolean(document.getElementById(`mktUseFreebet_${marketId}`)?.checked);
  const wantBoost = mkt.mode === 'AI_HOUSE' && Boolean(document.getElementById(`mktUseBoost_${marketId}`)?.checked);

  const existingIdx = mkt.wagers.findIndex(w => w.memberId === memberId);
  if (existingIdx !== -1) {
    const prev = mkt.wagers[existingIdx];
    if (prev.freebet) refundAdventItem(memberId, 'FREEBET', marketId);
    if (prev.oddsBoost) refundAdventItem(memberId, 'ODDS_BOOST', marketId);
  }

  const appliedFreebet = wantFreebet ? consumeAdventItem(memberId, 'FREEBET', marketId, mkt.title) : false;
  const appliedBoost = wantBoost ? consumeAdventItem(memberId, 'ODDS_BOOST', marketId, mkt.title) : false;

  const nowStamp = formatNowTimestamp();
  const newWager = {
    memberId,
    optionId,
    stake,
    placedAt: nowStamp,
    ...(appliedFreebet ? { freebet: true } : {}),
    ...(appliedBoost ? { oddsBoost: true } : {})
  };
  if (existingIdx !== -1) {
    mkt.wagers[existingIdx] = newWager;
  } else {
    mkt.wagers.push(newWager);
  }

  delete marketDraftBoostPreview[marketId];
  await persistState();
  renderAll();
  const member = appState.members.find(x => x.id === memberId);
  const boostedOddsTxt = appliedBoost ? ` → kurs ${(Math.round((Number(opt.odds) || 1.65) * 1.25 * 100) / 100).toFixed(2)}x` : '';
  const itemNotes = [appliedFreebet ? 'Freebet 20 PC' : '', appliedBoost ? `Boost Kursu ×1.25${boostedOddsTxt}` : ''].filter(Boolean);
  showToast(`${member ? member.name: 'Gracz'} postawił ${stake} PC na "${opt.label}"${itemNotes.length ? ' [' + itemNotes.join(' + ') + ']' : ''} (${nowStamp})!`, 'success');
}

async function removeMarketWager(marketId, memberId) {
  await ensureFreshStateBeforeWrite();
  const mkt = (appState.markets || []).find(m => m.id === marketId && m.status === 'ACTIVE');
  if (!mkt || !Array.isArray(mkt.wagers)) return;
  const removed = mkt.wagers.find(w => w.memberId === memberId);
  if (removed) {
    if (removed.freebet) refundAdventItem(memberId, 'FREEBET', marketId);
    if (removed.oddsBoost) refundAdventItem(memberId, 'ODDS_BOOST', marketId);
  }
  mkt.wagers = mkt.wagers.filter(w => w.memberId !== memberId);
  await persistState();
  renderAll();
  showToast('Wycofano głos z zakładu.', 'info');
}

function resolveMarketWithOption(marketId, winningOptionId) {
  const mkt = (appState.markets || []).find(m => m.id === marketId && m.status === 'ACTIVE');
  if (!mkt) return;
  const winOpt = (mkt.options || []).find(o => o.id === winningOptionId);
  if (!winOpt) return;

  const wagers = mkt.wagers || [];
  if (wagers.length === 0) {
    showToast('Nikt jeszcze nie obstawił tego rynku! Możesz go usunąć przyciskiem ✕.', 'warn');
    return;
  }

  const winningWagers = wagers.filter(w => w.optionId === winningOptionId);
  const losingWagers = wagers.filter(w => w.optionId !== winningOptionId);

  if (mkt.mode === 'PARIMUTUEL' && (winningWagers.length === 0 || losingWagers.length === 0)) {
    showToast('W trybie Wspólnej Puli (Gracze vs Gracze) musi być przynajmniej 1 wygrany i 1 przegrany! (W trybie vs Krupier AI każdy rozlicza się bezpośrednio z kasynem).', 'warn');
    return;
  }

  const commPreview = computeCreatorCommission(mkt);
  const commConfirmNote = commPreview && commPreview.amount > 0
    ? ` Prowizja twórcy (${getMemberMap().get(String(commPreview.memberId))?.name || 'Twórca'}): +${commPreview.amount.toFixed(1)} PC (obrót ${commPreview.turnover} PC${commPreview.crewBonusAmount > 0 ? ', w tym bonus Ekipy' : ''}).`
    : '';

  askConfirmation(
    'Rozliczenie Rynku Zakładów PC',
    `Czy potwierdzasz, że wygrała opcja "${winOpt.label}" w zakładzie "${mkt.title}"? Punkty PC zostaną przeliczone i dopisane do Głównego Rankingu.${commConfirmNote}`,
    async () => {
      await ensureFreshStateBeforeWrite();
      const targetMkt = (appState.markets || []).find(m => m.id === marketId && m.status === 'ACTIVE');
      if (!targetMkt) return;
      const freshWinOpt = (targetMkt.options || []).find(o => o.id === winningOptionId);
      if (!freshWinOpt) return;

      const result = settleMarketIntoEvent(targetMkt, freshWinOpt, { sourceLabel: 'Ręcznie' });
      if (result.error === 'UNBALANCED_PARIMUTUEL') {
        showToast('W trybie Wspólnej Puli (Gracze vs Gracze) musi być przynajmniej 1 wygrany i 1 przegrany!', 'warn');
        return;
      }

      const bountyAwarded = (typeof evaluateAndAwardBountiesInMemory === 'function') ? evaluateAndAwardBountiesInMemory() : [];
      await persistState();
      renderAll();
      const commToast = result.creatorCommission ? ` (Twórca: +${result.creatorCommission.amount.toFixed(1)} PC)` : '';
      showToast(`Rozliczono zakład "${targetMkt.title}" (Wygrało: ${freshWinOpt.label})${commToast}!`, 'success');
      sendDiscordWebhookNotification(`Rozliczono zakład: ${targetMkt.title}`, `Zwycięska opcja: **${freshWinOpt.label}**${commToast}`, 0x10b981);
      if (bountyAwarded.length > 0 && typeof notifyCompletedBounties === 'function') {
        notifyCompletedBounties(bountyAwarded);
      }
    }
  );
}

function cancelMarket(marketId) {
  const mkt = (appState.markets || []).find(m => m.id === marketId);
  if (!mkt) return;
  askConfirmation(
    'Usuwanie rynku bukmacherskiego',
    `Czy na pewno chcesz anulować rynek "${mkt.title}" bez zmiany punktów PC?`,
    async () => {
      await ensureFreshStateBeforeWrite();
      appState.markets = (appState.markets || []).filter(m => m.id !== marketId);
      await persistState();
      renderAll();
      showToast('Usunięto rynek zakładów.', 'info');
    }
 );
}

let currentBetsCategoryView = 'ALL'; // 'ALL' | 'OUR' | 'SPORTS'

function setBetsCategoryView(cat) {
  currentBetsCategoryView = cat || 'ALL';
  ['ALL', 'OUR', 'SPORTS'].forEach(k => {
    const btn = document.getElementById(`betCatTab-${k}`);
    if (!btn) return;
    if (k === currentBetsCategoryView) {
      btn.className = 'px-3 py-1.5 rounded-lg font-bold transition bg-zinc-100 text-zinc-950 flex items-center gap-1';
    } else {
      btn.className = 'px-3 py-1.5 rounded-lg font-bold transition text-zinc-400 hover:text-white flex items-center gap-1';
    }
  });
  renderAll();
}

function inferBetTypeHeuristic(mkt) {
  if (!mkt) return 'OUR';
  if (mkt.betType === 'SPORTS' || mkt.betType === 'OUR') return mkt.betType;
  // Jeśli opcje mają kursy od bukmachera (bookieOdds), to zakład sportowy/bukmacherski
  if (Array.isArray(mkt.options) && mkt.options.some(o => Number(o.bookieOdds) > 1.01)) {
    return 'SPORTS';
  }
  const text = `${mkt.title || ''} ${(mkt.options || []).map(o => o.label || '').join(' ')}`.toLowerCase();
  // Jeśli w treści pada imię któregoś z członków naszej ekipy, to zakład "Nasz"
  const mentionsCrew = (appState.members || []).some(m => {
    const n = (m.name || '').trim().toLowerCase();
    const a = (m.alias2v2 || '').trim().toLowerCase();
    return (n.length >= 3 && text.includes(n.slice(0, Math.max(3, n.length - 1)))) || (a.length >= 3 && text.includes(a));
  });
  if (mentionsCrew) return 'OUR';
  if (/(real|barcelon|arsenal|bayern|psg|city|united|liverpool|chelsea|inter|milan|juventus|atletico|borussia|bvb|legia|lech|raków|jagiellonia|wisła|widzew|pogoń|górnik|liga mistrzów|ekstraklasa|la liga|premier league|serie a|bundesliga|ksw|ufc|f1|nba|nhl|tenis|świątek|polska|niemcy|hiszpania|francja|anglia|włochy|portugalia|brazylia|argentyna)/i.test(text)) {
    return 'SPORTS';
  }
  return 'OUR';
}

function getEffectiveBetType(mkt) {
  return inferBetTypeHeuristic(mkt);
}

const marketDraftStakes = {};
const marketDraftMembers = {};

function setMarketDraftStake(marketId, val) {
  marketDraftStakes[marketId] = val;
  const inp = document.getElementById(`mktStake_${marketId}`);
  if (inp && inp.value !== String(val)) {
    inp.value = val;
  }
}

function setMarketDraftMember(marketId, memberId) {
  marketDraftMembers[marketId] = memberId;
}

function renderSingleMarketCardHtml(mkt, ratingsMap, defaultMyId) {
  const isAiHouse = mkt.mode === 'AI_HOUSE';
  const betType = getEffectiveBetType(mkt);
  const isSports = betType === 'SPORTS';
  const fixedStake = Math.max(1, Number(mkt.defaultStake) || 20);
  const wagers = mkt.wagers || [];
  const totalPool = isAiHouse
    ? wagers.reduce((s, w) => s + (Number(w.stake) || 0), 0)
    : wagers.length * fixedStake;

  const draftStakeVal = marketDraftStakes[mkt.id] !== undefined ? marketDraftStakes[mkt.id] : fixedStake;
  const selectedMemberId = marketDraftMembers[mkt.id] || defaultMyId;
  const lockedNow = isItemEffectivelyLocked(mkt);
  const previewBoostActive = isAiHouse && Boolean(marketDraftBoostPreview[mkt.id]);

  const memberOptionsHtml = appState.members.map(m => {
    const elo = Math.round(ratingsMap[m.id] || START_ELO);
    return `<option value="${m.id}" ${m.id === selectedMemberId ? 'selected' : ''}>${escapeHtml(m.name)} (${elo})</option>`;
  }).join('');

  const metaRight = [];
  if (mkt.lockAt) {
    metaRight.push(`<span class="text-[11px] font-mono ${lockedNow ? 'text-rose-400' : 'text-zinc-400'}">${lockedNow ? 'Zamknięte' : 'Do ' + escapeHtml(formatLockAtDisplay(mkt.lockAt))}</span>`);
  } else if (lockedNow) {
    metaRight.push(`<span class="text-[11px] font-mono text-rose-400">Zamknięte</span>`);
  }
  metaRight.push(isAiHouse
    ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">vs AI</span>`
    : `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">Pula ${totalPool} PC</span>`
  );

  const optionsHtml = (mkt.options || []).map(opt => {
    const optWagers = wagers.filter(w => w.optionId === opt.id);
    const optSum = isAiHouse
      ? optWagers.reduce((s, w) => s + (Number(w.stake) || 0), 0)
      : optWagers.length * fixedStake;
    const oddsNum = Number(opt.odds) || 1.65;
    const previewBoostedOdds = Math.round(oddsNum * 1.25 * 100) / 100;

    const bettorsChipsHtml = optWagers.length > 0 ? optWagers.map(w => {
          const mem = getMemberMap().get(w.memberId);
          if (!mem) return '';
          const dispStake = isAiHouse ? w.stake : fixedStake;
          const calcWager = isAiHouse ? computeAiHouseWagerProfit(dispStake, oddsNum, Boolean(w.oddsBoost)) : null;
          const winPreview = calcWager ? `+${calcWager.netProfit}` : '';
          const ts = w.placedAt || mkt.createdAt || '';
          const tags = [];
          if (w.freebet) tags.push('<span class="text-[9px] font-mono px-1 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40" title="Freebet (bez ryzyka do 20 PC)">FB</span>');
          if (w.oddsBoost && calcWager) tags.push(`<span class="text-[9px] font-mono px-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40" title="Boost Kursu ×1.25 (${oddsNum.toFixed(2)}x → ${calcWager.effectiveOdds.toFixed(2)}x)">Kurs ${calcWager.effectiveOdds.toFixed(2)}x</span>`);
          if (hasArmedAdventItem(w.memberId, 'DOUBLE_WIN')) tags.push(`<span class="text-[9px] font-mono px-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold" title="Aktywny mnożnik 2x (${getArmedDoubleWinChargesText(w.memberId)})">2x (${getArmedDoubleWinChargesText(w.memberId)})</span>`);
          return `
            <span title="${ts ? 'Postawiono: ' + escapeHtml(ts) : ''}" class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-200">
              <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${mem.color}"></span>
              <span>${escapeHtml(mem.name)}</span>
              <span class="font-mono text-zinc-400">${dispStake}</span>
              ${winPreview ? `<span class="font-mono text-emerald-400">(${winPreview})</span>` : ''}
              ${tags.join('')}
            </span>
          `;
        }).join('') : '';

    const bettorsHtml = optWagers.length > 0 ? (
      (typeof isDetailedUiMode === 'function' && isDetailedUiMode())
        ? `<div class="flex flex-wrap gap-1.5 pt-2 border-t border-zinc-800/60">${bettorsChipsHtml}</div>`
        : `<details class="pt-1.5 border-t border-zinc-800/50 text-[11px]"><summary class="cursor-pointer text-zinc-400 hover:text-zinc-200 select-none">Obstawiło: ${optWagers.length} os. (${optSum} PC)</summary><div class="flex flex-wrap gap-1.5 pt-1.5">${bettorsChipsHtml}</div></details>`
    ) : '';

    const actionBtn = lockedNow
      ? `<span class="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-400">${isAiHouse ? oddsNum.toFixed(2) + 'x' : optSum + ' PC'}</span>`
      : `<button type="button" data-mkt-opt-btn="${mkt.id}" data-base-odds="${oddsNum}" onclick="placeMarketWager('${mkt.id}', '${opt.id}')" class="${previewBoostActive ? 'px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-extrabold font-mono transition shrink-0' : 'px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold font-mono transition shrink-0'}">
          ${isAiHouse ? (previewBoostActive ? `<span class="line-through opacity-60 mr-1">${oddsNum.toFixed(2)}x</span><span>${previewBoostedOdds.toFixed(2)}x</span>` : oddsNum.toFixed(2) + 'x') : 'Obstaw ' + fixedStake + ' PC'}
        </button>`;

    return `
      <div class="bg-zinc-950/80 border border-zinc-800/90 hover:border-zinc-700 rounded-xl px-3.5 py-2.5 space-y-2 transition">
        <div class="flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-semibold text-zinc-100 truncate">${escapeHtml(opt.label)}</div>
            ${!isAiHouse && optWagers.length > 0 ? `<div class="text-[11px] font-mono text-zinc-500">${optWagers.length} os. · ${optSum} PC</div>` : ''}
          </div>
          ${actionBtn}
        </div>
        ${bettorsHtml}
      </div>
    `;
  }).join('');

  const freebetCount = isAiHouse ? countUnusedAdventItems(selectedMemberId, 'FREEBET') : 0;
  const boostCount = isAiHouse ? countUnusedAdventItems(selectedMemberId, 'ODDS_BOOST') : 0;
  const hasDoubleWinArmed = hasArmedAdventItem(selectedMemberId, 'DOUBLE_WIN');
  const itemsBarHtml = ((isAiHouse && (freebetCount > 0 || boostCount > 0)) || hasDoubleWinArmed) ? `
    <div class="w-full flex flex-wrap items-center gap-2 pt-1.5 border-t border-zinc-800/70 text-[11px]">
      <span class="text-zinc-400 font-semibold">Przedmioty z Kalendarza:</span>
      ${freebetCount > 0 ? `
        <label class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-300 font-semibold cursor-pointer">
          <input type="checkbox" id="mktUseFreebet_${mkt.id}" class="rounded bg-zinc-950 border-zinc-700 text-sky-400 focus:ring-0" />
          <span>Freebet do 20 PC (${freebetCount})</span>
        </label>
      ` : ''}
      ${boostCount > 0 ? `
        <label class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-semibold cursor-pointer">
          <input type="checkbox" id="mktUseBoost_${mkt.id}" ${previewBoostActive ? 'checked' : ''} onchange="toggleMarketBoostPreview('${mkt.id}', this.checked)" class="rounded bg-zinc-950 border-zinc-700 text-amber-400 focus:ring-0" />
          <span>Boost Kursu ×1.25 (${boostCount})</span>
        </label>
      ` : ''}
      ${hasDoubleWinArmed ? `
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-mono font-bold">
          2x Wygrana aktywna (${getArmedDoubleWinChargesText(selectedMemberId)} ładunki — wygrana = 2x, przegrana = przepada 1 ładunek)
        </span>
      ` : ''}
    </div>
  ` : '';

  const controlsHtml = lockedNow ? '' : `
    <div class="flex flex-wrap items-center justify-between gap-2 bg-zinc-950/60 border border-zinc-800/80 rounded-xl px-3 py-2 text-xs">
      <select id="mktMember_${mkt.id}" onchange="setMarketDraftMember('${mkt.id}', this.value); renderAll();" class="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1 text-zinc-100 font-semibold focus:outline-none">
        ${memberOptionsHtml}
      </select>
      ${isAiHouse ? `
        <div class="flex items-center gap-1.5">
          <button type="button" onclick="setMarketDraftStake('${mkt.id}', 10)" class="px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-mono text-zinc-400 hover:text-white transition">10</button>
          <button type="button" onclick="setMarketDraftStake('${mkt.id}', 20)" class="px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-mono text-zinc-400 hover:text-white transition">20</button>
          <button type="button" onclick="setMarketDraftStake('${mkt.id}', 50)" class="px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-mono text-zinc-400 hover:text-white transition">50</button>
          <div class="flex items-center gap-1 pl-1">
            <input type="number" id="mktStake_${mkt.id}" value="${escapeHtml(draftStakeVal)}" min="1" max="500" step="5" oninput="setMarketDraftStake('${mkt.id}', this.value)" class="w-16 bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-right font-mono font-bold text-amber-300 focus:outline-none" />
            <span class="text-[11px] font-mono text-zinc-500">PC</span>
          </div>
        </div>
      ` : `<span class="text-xs font-mono text-zinc-400">Wejście: <strong class="text-zinc-200">${fixedStake} PC</strong></span>`}
      ${itemsBarHtml}
    </div>
  `;

  let creatorMetaHtml = '';
  if (mkt.creatorId) {
    const creatorObj = getMemberMap().get(String(mkt.creatorId));
    if (creatorObj) {
      const marginPct = getDynamicHouseMarginPct();
      let statusBadge = '';
      if (isAiHouse && mkt.verifiedOdds === true) {
        const commPrev = computeCreatorCommission(mkt);
        const prevTxt = commPrev ? ` · Prowizja: +${commPrev.amount.toFixed(1)} PC` : '';
        statusBadge = `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">Zweryfikowane · prowizja ${marginPct}%${prevTxt}</span>`;
      } else if (isAiHouse) {
        statusBadge = `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-950 text-zinc-400 border border-zinc-800">Kursy ręczne · bez prowizji</span>`;
      } else {
        statusBadge = `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-950 text-zinc-400 border border-zinc-800">Wspólna pula · bez prowizji</span>`;
      }
      creatorMetaHtml = `
        <div class="ui-detailed-only flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400 -mt-1.5">
          <span>Dodał: <strong class="text-zinc-200">${escapeHtml(creatorObj.name)}</strong></span>
          ${statusBadge}
        </div>
      `;
    }
  }

  return `
    <div id="marketCard-${mkt.id}" class="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4 flex flex-col justify-between gap-3 transition">
      <div class="space-y-3">
        <div class="flex items-start justify-between gap-3">
          <h4 class="text-sm sm:text-base font-bold text-white leading-snug" title="Dodano: ${escapeHtml(mkt.createdAt || '')}">${escapeHtml(mkt.title)}</h4>
          <div class="flex items-center gap-2 shrink-0 pt-0.5">${metaRight.join('')}</div>
        </div>
        ${creatorMetaHtml}
        ${controlsHtml}
        <div class="space-y-2">${optionsHtml}</div>
      </div>
    </div>
  `;
}

function renderActiveMarketsSection(ratingsMap) {
  const ourContainer = document.getElementById('ourMarketsContainer');
  const sportsContainer = document.getElementById('sportsMarketsContainer');
  const ourWrap = document.getElementById('ourMarketsSectionWrap');
  const sportsWrap = document.getElementById('sportsMarketsSectionWrap');
  const classicWrap = document.getElementById('classicBetsSectionWrap');
  if (!ourContainer || !sportsContainer) return;

  _lastLockStateSignature = getActiveLocksSignature();

  const allActiveMarkets = (appState.markets || []).filter(m => m.status === 'ACTIVE');
  const sortedMarkets = sortAndFilterMarkets(allActiveMarkets);

  const ourMarkets = sortedMarkets.filter(m => getEffectiveBetType(m) === 'OUR');
  const sportsMarkets = sortedMarkets.filter(m => getEffectiveBetType(m) === 'SPORTS');

  const activeClassicBetsCount = (appState.bets || []).filter(b => b.status === 'ACTIVE').length;
  const allOurCount = allActiveMarkets.filter(m => getEffectiveBetType(m) === 'OUR').length + activeClassicBetsCount;
  const allSportsCount = allActiveMarkets.filter(m => getEffectiveBetType(m) === 'SPORTS').length;

  const ourBadge = document.getElementById('ourMarketsCountBadge');
  const sportsBadge = document.getElementById('sportsMarketsCountBadge');
  const tabOurBadge = document.getElementById('tabCountOurBets');
  const tabSportsBadge = document.getElementById('tabCountSportsBets');

  const myIdForBadge = String(appConfig.myMemberId || '').trim();
  const unbetCount = myIdForBadge
    ? allActiveMarkets.filter(m => !isItemEffectivelyLocked(m) && !(m.wagers || []).some(w => String(w.memberId) === myIdForBadge)).length
    : allActiveMarkets.filter(m => !isItemEffectivelyLocked(m)).length;
  const tabUnbetBadge = document.getElementById('tabCountUnbetBets');
  if (ourBadge) ourBadge.textContent = ourMarkets.length;
  if (sportsBadge) sportsBadge.textContent = sportsMarkets.length;
  if (tabOurBadge) tabOurBadge.textContent = allOurCount;
  if (tabSportsBadge) tabSportsBadge.textContent = allSportsCount;
  if (tabUnbetBadge) tabUnbetBadge.textContent = unbetCount;

  if (ourWrap) ourWrap.classList.toggle('hidden', currentBetsCategoryView === 'SPORTS');
  if (sportsWrap) sportsWrap.classList.toggle('hidden', currentBetsCategoryView === 'OUR');
  if (classicWrap) classicWrap.classList.toggle('hidden', currentBetsCategoryView === 'SPORTS' || activeClassicBetsCount === 0);

  const defaultMyId = (appConfig.myMemberId && appState.members.some(m => String(m.id) === String(appConfig.myMemberId)))
    ? String(appConfig.myMemberId)
    : String(appState.members[0]?.id || '');

  const safeRenderCard = (mkt) => {
    try {
      return renderSingleMarketCardHtml(mkt, ratingsMap, defaultMyId);
    } catch (err) {
      console.error('Błąd renderowania zakładu:', mkt, err);
      return `<div class="bg-rose-950/30 border border-rose-500/40 rounded-xl p-4 text-xs text-rose-200">Błąd wyświetlania zakładu „${escapeHtml(mkt?.title || '')}”: ${escapeHtml(err.message)}</div>`;
    }
  };

  const todayStr = getPolandDateString(new Date());
  const tomorrowStr = getPolandDateString(new Date(Date.now() + 86400000));

  const classifyLockGroup = (mkt) => {
    if (isItemEffectivelyLocked(mkt)) return 'CLOSED';
    const lockStr = String(mkt.lockAt || '').trim();
    if (!lockStr) return 'LATER';
    const d = new Date(lockStr);
    if (isNaN(d.getTime())) return 'LATER';
    const dayStr = getPolandDateString(d);
    if (dayStr <= todayStr) return 'TODAY';
    if (dayStr === tomorrowStr) return 'TOMORROW';
    return 'LATER';
  };

  const renderGroupedMarkets = (marketsArr, emptyMsg) => {
    if (marketsArr.length === 0) {
      return `<div class="py-6 text-center text-xs text-zinc-500">${emptyMsg}</div>`;
    }
    const groups = { TODAY: [], TOMORROW: [], LATER: [], CLOSED: [] };
    marketsArr.forEach(m => { groups[classifyLockGroup(m)].push(m); });
    const meta = [
      { key: 'TODAY',    label: 'Dziś',                  cls: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10' },
      { key: 'TOMORROW', label: 'Jutro',                 cls: 'text-sky-300 border-sky-500/35 bg-sky-500/10' },
      { key: 'LATER',    label: 'Później / bez godziny', cls: 'text-zinc-300 border-zinc-700 bg-zinc-900/70' },
      { key: 'CLOSED',   label: 'Zamknięte',             cls: 'text-rose-300 border-rose-500/35 bg-rose-500/10' }
    ];
    return meta.filter(g => groups[g.key].length > 0).map(g => `
      <div class="space-y-2.5">
        <div class="flex items-center gap-2">
          <span class="text-[10px] font-mono font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${g.cls}">${g.label} (${groups[g.key].length})</span>
          <div class="flex-1 h-px bg-zinc-800/80"></div>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          ${groups[g.key].map(safeRenderCard).join('')}
        </div>
      </div>
    `).join('');
  };

  ourContainer.innerHTML = renderGroupedMarkets(ourMarkets, 'Brak aktywnych zakładów ekipy dla wybranych filtrów.');
  sportsContainer.innerHTML = renderGroupedMarkets(sportsMarkets, 'Brak aktywnych zakładów sportowych dla wybranych filtrów.');
}

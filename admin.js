// ================= PANEL ADMINISTRATORA CHOWANY ZA PINEM (3030) =================
const ADMIN_PIN = '3030';
let isAdminUnlocked = false;
let secretLogoClicks = 0;
let secretLogoTimer = null;
let pendingPinCallback = null;

function handleSecretLogoClick() {
  secretLogoClicks += 1;
  if (secretLogoTimer) clearTimeout(secretLogoTimer);
  if (secretLogoClicks >= 3) {
    secretLogoClicks = 0;
    if (isAdminUnlocked) openAdminEditorModal('bets');
    else openAdminPinModal();
  } else {
    secretLogoTimer = setTimeout(() => { secretLogoClicks = 0; }, 1200);
  }
}

function openAdminPinModal(onSuccessCallback = null) {
  if (isAdminUnlocked) {
    const cb = onSuccessCallback || (() => openAdminEditorModal('bets'));
    cb();
    return;
  }
  pendingPinCallback = onSuccessCallback || (() => openAdminEditorModal('bets'));
  const input = document.getElementById('adminPinInput');
  if (input) input.value = '';
  document.getElementById('adminPinModal').classList.remove('hidden');
  setTimeout(() => { if (input) input.focus(); }, 60);
}

function closeAdminPinModal() {
  document.getElementById('adminPinModal').classList.add('hidden');
  pendingPinCallback = null;
}

function verifyAdminPinSubmit(e) {
  e.preventDefault();
  const entered = (document.getElementById('adminPinInput').value || '').trim();
  if (entered !== ADMIN_PIN) {
    showToast('Nieprawidłowy kod PIN administratora!', 'error');
    document.getElementById('adminPinInput').value = '';
    return;
  }
  isAdminUnlocked = true;
  if (typeof updateNavBadgesOnly === 'function') updateNavBadgesOnly();
  const cb = pendingPinCallback;
  closeAdminPinModal();
  if (cb) cb();
}

function lockAdminSession() {
  isAdminUnlocked = false;
  if (typeof updateNavBadgesOnly === 'function') updateNavBadgesOnly();
  if (currentActiveTab === 'admin') switchTab('dashboard');
  showToast('Zablokowano sesję Administratora.', 'info');
}

async function openAdminEditorModal(initialTab = 'bets') {
  if (!isAdminUnlocked) {
    openAdminPinModal(() => openAdminEditorModal(initialTab));
    return;
  }
  await ensureFreshStateBeforeWrite();
  switchTab('admin');
  populateAdminEditorFields();
  switchAdminTab(initialTab || 'bets');
}

function switchAdminTab(tabName) {
  ['bets', 'points', 'multipliers', 'badges', 'inventory', 'bounty', 'crew'].forEach(t => {
    const panel = document.getElementById(`admTab-${t}`);
    const btn = document.getElementById(`admTabBtn-${t}`);
    if (panel) panel.classList.toggle('hidden', t !== tabName);
    if (btn) {
      btn.className = t === tabName
        ? 'px-3 py-2 rounded-lg font-extrabold transition bg-amber-500 text-zinc-950 flex items-center gap-1.5 shadow'
        : 'px-3 py-2 rounded-lg font-bold transition text-zinc-300 hover:text-white flex items-center gap-1.5';
    }
  });
  if (tabName === 'crew') {
    const sim = runChronologicalSimulation();
    renderMembersManagementTab(sim.sortedLeaderboard);
  } else if (tabName === 'bounty') {
    renderAdminBountyManager();
  }
}

function closeAdminEditorModal() {
  switchTab('dashboard');
}

async function guardAdminWriteConflict(expectedLastUpdated) {
  const prevTs = Number(expectedLastUpdated) || 0;
  await ensureFreshStateBeforeWrite();
  const freshTs = Number(appState.lastUpdated) || 0;
  if (prevTs > 0 && freshTs > 0 && freshTs !== prevTs) {
    populateAdminEditorFields();
    renderAll();
    showToast('Wykryto nowsze zmiany z innego urządzenia — odświeżono widok bez nadpisywania.', 'warn');
    return true;
  }
  return false;
}

async function toggleMarketVerifiedOdds(marketId) {
  const expectedTs = Number(appState.lastUpdated) || 0;
  if (await guardAdminWriteConflict(expectedTs)) return;
  const mkt = (appState.markets || []).find(m => m.id === marketId);
  if (!mkt) return;
  mkt.verifiedOdds = !(mkt.verifiedOdds === true);
  await persistState();
  populateAdminEditorFields();
  renderAll();
  showToast(mkt.verifiedOdds ? 'Oznaczono kursy jako zweryfikowane (prowizja aktywna).' : 'Zdjęto weryfikację kursów (brak prowizji).', 'info');
}

async function toggleLockMarket(marketId) {
  const expectedTs = Number(appState.lastUpdated) || 0;
  if (await guardAdminWriteConflict(expectedTs)) return;
  const mkt = (appState.markets || []).find(m => m.id === marketId);
  if (!mkt) return;
  if (isItemEffectivelyLocked(mkt)) {
    mkt.isLocked = false;
    mkt.lockAt = '';
  } else {
    mkt.isLocked = true;
  }
  await persistState();
  populateAdminEditorFields();
  renderAll();
  showToast(mkt.isLocked ? 'Zablokowano obstawianie tego rynku!': 'Odblokowano obstawianie rynku!', 'info');
}

async function toggleLockClassicBet(betId) {
  const expectedTs = Number(appState.lastUpdated) || 0;
  if (await guardAdminWriteConflict(expectedTs)) return;
  const bet = (appState.bets || []).find(b => b.id === betId);
  if (!bet) return;
  if (isItemEffectivelyLocked(bet)) {
    bet.isLocked = false;
    bet.lockAt = '';
  } else {
    bet.isLocked = true;
  }
  await persistState();
  populateAdminEditorFields();
  renderAll();
  showToast(bet.isLocked ? 'Zablokowano dołączanie do zakładu!': 'Odblokowano dołączanie do zakładu!', 'info');
}

async function adminRemoveClassicBetParticipant(betId, memberId) {
  const expectedTs = Number(appState.lastUpdated) || 0;
  if (await guardAdminWriteConflict(expectedTs)) return;
  const bet = (appState.bets || []).find(b => b.id === betId);
  if (!bet || !Array.isArray(bet.participantIds)) return;
  bet.participantIds = bet.participantIds.filter(id => id !== memberId);
  if (bet.participantTimestamps) delete bet.participantTimestamps[memberId];
  await persistState();
  populateAdminEditorFields();
  renderAll();
  showToast('Usunięto uczestnika z zakładu.', 'info');
}

function renderAdminBetsManager() {
  const container = document.getElementById('adminActiveBetsManagerContainer');
  if (!container) return;

  const activeMarkets = (appState.markets || []).filter(m => m.status === 'ACTIVE');
  const activeBets = (appState.bets || []).filter(b => b.status === 'ACTIVE');

  if (activeMarkets.length === 0 && activeBets.length === 0) {
    container.innerHTML = `<div class="text-xs text-zinc-500 text-center py-4 bg-zinc-950/60 rounded-xl border border-zinc-800">Brak aktywnych zakładów do rozliczenia.</div>`;
    return;
  }

  const marketsHtml = activeMarkets.map(mkt => {
    const isAiHouse = mkt.mode === 'AI_HOUSE';
    const fixedStake = Math.max(1, Number(mkt.defaultStake) || 20);
    const wagers = mkt.wagers || [];

    const optsAdminHtml = (mkt.options || []).map(opt => {
      const optWagers = wagers.filter(w => w.optionId === opt.id);
      const badges = optWagers.map(w => {
        const mem = getMemberMap().get(w.memberId);
        if (!mem) return '';
        const dispStake = isAiHouse ? w.stake: fixedStake;
        const ts = w.placedAt || mkt.createdAt || '';
        return `
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[11px] text-white">
            <span>${escapeHtml(mem.name)} (${dispStake} PC)</span>
            ${ts ? `<span class="text-[10px] font-mono text-amber-300">${escapeHtml(ts)}</span>`: ''}
            <button type="button" onclick="removeMarketWager('${mkt.id}', '${mem.id}'); setTimeout(populateAdminEditorFields, 250);" class="text-rose-400 hover:text-rose-300 font-bold ml-1" title="Usuń spóźniony głos">&times;</button>
          </span>
        `;
      }).join('');

      return `
        <div class="bg-zinc-900/90 border border-zinc-800 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="space-y-1 flex-1">
            <div class="font-bold text-white">${escapeHtml(opt.label)} <span class="text-[11px] font-mono text-rose-300">(${Number(opt.odds).toFixed(2)}x)</span></div>
            <div class="flex flex-wrap gap-1">${badges || '<span class="text-[10px] text-zinc-500">Brak głosów</span>'}</div>
          </div>
          <button type="button" onclick="resolveMarketWithOption('${mkt.id}', '${opt.id}')" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow transition shrink-0">
            Wygrało: ${escapeHtml(opt.label)}
          </button>
        </div>
      `;
    }).join('');

    const creatorObjAdm = mkt.creatorId ? getMemberMap().get(String(mkt.creatorId)) : null;
    const commAdm = computeCreatorCommission(mkt);
    const creatorAdmLine = isAiHouse
      ? `<div class="flex flex-wrap items-center gap-2 text-[11px] mt-1">
          <span class="text-zinc-400">Twórca: <strong class="text-zinc-200">${creatorObjAdm ? escapeHtml(creatorObjAdm.name) : 'brak (stary zakład)'}</strong></span>
          <span class="font-mono px-1.5 py-0.5 rounded border ${mkt.verifiedOdds === true ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' : 'bg-zinc-900 text-zinc-400 border-zinc-700'}">${mkt.verifiedOdds === true ? 'Zweryfikowane' : 'Niezweryfikowane'}</span>
          <span class="font-mono ${commAdm ? 'text-amber-300 font-bold' : 'text-zinc-500'}">Prowizja: ${commAdm ? '+' + commAdm.amount.toFixed(1) + ' PC (obrót ' + commAdm.turnover + ' PC' + (commAdm.crewBonusAmount > 0 ? ', bonus +' + commAdm.crewBonusAmount.toFixed(1) : '') + ')' : '0.0 PC'}</span>
        </div>`
      : `<div class="text-[11px] text-zinc-500 mt-1">Twórca: ${creatorObjAdm ? escapeHtml(creatorObjAdm.name) : 'brak'} • Wspólna pula (bez prowizji)</div>`;

    return `
      <div class="bg-zinc-950/90 border border-purple-500/40 rounded-xl p-3.5 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="text-[10px] font-mono text-zinc-400">${getEffectiveBetType(mkt) === 'SPORTS' ? 'SPORTOWY': 'NASZ'} • Utworzono: ${escapeHtml(mkt.createdAt || '')} ${mkt.lockAt ? '• Auto-blokada: ' + escapeHtml(formatLockAtDisplay(mkt.lockAt)): ''}</span>
            <h5 class="text-xs sm:text-sm font-extrabold text-white">${escapeHtml(mkt.title)}</h5>
            ${creatorAdmLine}
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${isAiHouse ? `<label class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] text-zinc-200 cursor-pointer" title="Ręcznie przełącz weryfikację kursów dla prowizji twórcy"><input type="checkbox" ${mkt.verifiedOdds === true ? 'checked' : ''} onchange="toggleMarketVerifiedOdds('${mkt.id}')" class="rounded bg-zinc-950 border-zinc-600 text-emerald-500 focus:ring-0" /><span>Weryf.</span></label>` : ''}
            <button type="button" onclick="toggleLockMarket('${mkt.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${isItemEffectivelyLocked(mkt) ? 'bg-rose-600/30 text-rose-200 border-rose-500/50': 'bg-zinc-800 text-zinc-300 border-zinc-700'}">
              ${isItemEffectivelyLocked(mkt) ? 'Odblokuj obstawianie': 'Zablokuj obstawianie'}
            </button>
            <button type="button" onclick="openCustomMarketModal('${mkt.id}')" class="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-zinc-700 text-[11px] font-semibold">
              Edytuj
            </button>
            <button type="button" onclick="cancelMarket('${mkt.id}')" class="px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-300 border border-rose-800/60 text-[11px] font-semibold">
              Usuń
            </button>
          </div>
        </div>
        <div class="space-y-1.5">${optsAdminHtml}</div>
      </div>
    `;
  }).join('');

  const classicBetsHtml = activeBets.map(b => {
    const partIds = b.participantIds || [];
    const stamps = b.participantTimestamps || {};
    const badges = partIds.map(pid => {
      const m = getMemberMap().get(pid);
      if (!m) return '';
      const ts = stamps[pid] || b.createdAt || '';
      return `
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[11px] text-white">
          <span>${escapeHtml(m.name)}</span>
          ${ts ? `<span class="text-[10px] font-mono text-amber-300">${escapeHtml(ts)}</span>`: ''}
          <button type="button" onclick="adminRemoveClassicBetParticipant('${b.id}', '${m.id}')" class="text-rose-400 hover:text-rose-300 font-bold ml-1" title="Usuń uczestnika">&times;</button>
        </span>
      `;
    }).join('');

    return `
      <div class="bg-zinc-950/90 border border-amber-500/40 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div class="space-y-1.5 flex-1">
          <div class="text-[10px] font-mono text-zinc-400">Utworzono: ${escapeHtml(b.createdAt || '')} ${b.lockAt ? '• Auto-blokada: ' + escapeHtml(formatLockAtDisplay(b.lockAt)): ''} • Stawka: ${b.stakes} PC/os.</div>
          <h5 class="text-xs sm:text-sm font-extrabold text-white">${escapeHtml(b.title)}</h5>
          <div class="flex flex-wrap gap-1">${badges}</div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <button type="button" onclick="toggleLockClassicBet('${b.id}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${isItemEffectivelyLocked(b) ? 'bg-rose-600/30 text-rose-200 border-rose-500/50': 'bg-zinc-800 text-zinc-300 border-zinc-700'}">
            ${isItemEffectivelyLocked(b) ? 'Odblokuj': 'Zablokuj'}
          </button>
          <button type="button" onclick="openResolveBetModal('${b.id}')" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow transition">
            Rozlicz zwycięzcę
          </button>
          <button type="button" onclick="cancelActiveBet('${b.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-300 border border-rose-800/60 text-xs font-semibold transition">
            Usuń
          </button>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = marketsHtml + classicBetsHtml;
}

function populateAdminEditorFields() {
  renderAdminBetsManager();
  const { sortedLeaderboard } = runChronologicalSimulation();

  // 1. Główny Ranking ELO
  const mainList = document.getElementById('adminMainEloList');
  mainList.innerHTML = sortedLeaderboard.map(row => {
    const m = row.member;
    const currentTotalElo = Math.round(row.elo * 10) / 10;
    const currentOffset = Number(m.eloOffset) || 0;
    const baseEloWithoutOffset = Math.round((currentTotalElo - currentOffset) * 10) / 10;
    return `
      <div class="flex items-center justify-between gap-2 bg-zinc-950/90 border border-zinc-800 rounded-lg px-3 py-2 text-xs">
        <div class="flex items-center gap-2 truncate">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${m.color}"></span>
          <span class="font-bold text-white truncate">${escapeHtml(m.name)}</span>
          <span class="text-[10px] text-zinc-400 font-mono">(Z meczów: ${baseEloWithoutOffset.toFixed(1)})</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <input type="number" step="0.1" data-admin-member-id="${m.id}" data-base-elo="${baseEloWithoutOffset}" value="${currentTotalElo}" class="w-24 bg-zinc-900 border border-indigo-500/40 rounded-lg px-2.5 py-1 text-right font-mono font-bold text-indigo-300 focus:outline-none focus:border-amber-400" />
          <span class="text-[10px] text-zinc-400 font-mono">PC</span>
        </div>
      </div>
    `;
  }).join('');

  // 2. Liga Dwójek 2v2
  const l2v2 = appState.league2v2 || {};
  document.getElementById('adminSeasonNumberInput').value = l2v2.seasonNumber || 1;
  const players2v2 = Object.values(l2v2.players || {}).sort((a, b) => b.elo - a.elo);

  const l2v2List = document.getElementById('adminLeague2v2List');
  l2v2List.innerHTML = players2v2.map(p => `
    <div class="grid grid-cols-12 gap-1.5 items-center bg-zinc-950/90 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs" data-admin-2v2-player="${escapeHtml(p.name)}">
      <div class="col-span-4 font-mono font-bold text-purple-300 truncate" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</div>
      <div class="col-span-3">
        <input type="number" step="1" data-field="elo" value="${Math.round(p.elo)}" class="w-full bg-zinc-900 border border-purple-500/40 rounded px-2 py-1 text-right font-mono font-bold text-white" />
      </div>
      <div class="col-span-2">
        <input type="number" step="1" min="0" data-field="w" value="${p.w || 0}" class="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-center font-mono text-emerald-400" />
      </div>
      <div class="col-span-2">
        <input type="number" step="1" min="0" data-field="l" value="${p.l || 0}" class="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-center font-mono text-rose-400" />
      </div>
      <div class="col-span-1">
        <input type="number" step="1" data-field="streak" value="${p.streak || 0}" class="w-full bg-zinc-900 border border-zinc-700 rounded px-1 py-1 text-center font-mono text-zinc-300" />
      </div>
    </div>
  `).join('');

  // 3. Rekordy 2v2
  const rec = l2v2.records || DEFAULT_STATE.league2v2.records;
  document.getElementById('admRecMaxEloVal').value = rec.maxElo?.value ?? 1000;
  document.getElementById('admRecMaxEloPlayer').value = rec.maxElo?.player ?? '-';
  document.getElementById('admRecMinEloVal').value = rec.minElo?.value ?? 1000;
  document.getElementById('admRecMinEloPlayer').value = rec.minElo?.player ?? '-';
  document.getElementById('admRecMaxDmgVal').value = rec.maxDmg?.value ?? 0;
  document.getElementById('admRecMaxDmgPlayer').value = rec.maxDmg?.player ?? '-';
  document.getElementById('admRecMaxDmgChamp').value = rec.maxDmg?.champion ?? '-';
  document.getElementById('admRecMaxStreakVal').value = rec.maxWinStreak?.value ?? 0;
  document.getElementById('admRecMaxStreakPlayer').value = rec.maxWinStreak?.player ?? '-';

  // 4. Mnożniki Ligi i Marża Kasyna AI
  const mult = appState.multipliers || DEFAULT_MULTIPLIERS;
  document.getElementById('admMultHouseMargin').value = mult.houseMargin ?? DEFAULT_MULTIPLIERS.houseMargin;
  document.getElementById('admCreatorSportsMinBettors').value = mult.creatorSportsMinBettors ?? DEFAULT_MULTIPLIERS.creatorSportsMinBettors;
  document.getElementById('admCreatorOurBonusEnabled').checked = mult.creatorOurBonusEnabled !== false;
  document.getElementById('admCreatorOurBonusMode').value = mult.creatorOurBonusMode === 'FLAT_PC' ? 'FLAT_PC' : 'EXTRA_PCT';
  document.getElementById('admCreatorOurBonusPct').value = mult.creatorOurBonusPct ?? DEFAULT_MULTIPLIERS.creatorOurBonusPct;
  document.getElementById('admCreatorOurBonusFlat').value = mult.creatorOurBonusFlat ?? DEFAULT_MULTIPLIERS.creatorOurBonusFlat;
  document.getElementById('admCreatorOurMinBettors').value = mult.creatorOurMinBettors ?? DEFAULT_MULTIPLIERS.creatorOurMinBettors;
  document.getElementById('admCreatorCommissionCapPc').value = mult.creatorCommissionCapPc ?? DEFAULT_MULTIPLIERS.creatorCommissionCapPc;
  document.getElementById('admMultK2v2').value = mult.kFactor2v2 ?? 32;
  document.getElementById('admMultSeasonPct').value = mult.season2v2TransferPct ?? 10;
  document.getElementById('admMultSynergyPct').value = mult.synergyBonusPct ?? 10;
  const setOpt = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setOpt('admMultOrgBase', mult.organizerBaseBonus ?? DEFAULT_MULTIPLIERS.organizerBaseBonus);
  setOpt('admMultOrgPerExtra', mult.organizerPerExtraPlayer ?? DEFAULT_MULTIPLIERS.organizerPerExtraPlayer);
  setOpt('admMultOrgCap', mult.organizerBonusCap ?? DEFAULT_MULTIPLIERS.organizerBonusCap);

  const cats = mult.categories || DEFAULT_MULTIPLIERS.categories;
  document.getElementById('admCatSportK').value = cats.IRL_SPORT?.kFactor ?? 48;
  document.getElementById('admCatSportShield').value = cats.IRL_SPORT?.baseShield ?? 14;
  document.getElementById('admCatOnlineK').value = cats.ONLINE_GAMING?.kFactor ?? 28;
  document.getElementById('admCatOnlineShield').value = cats.ONLINE_GAMING?.baseShield ?? 5;
  document.getElementById('admCatChillK').value = cats.IRL_CHILL?.kFactor ?? 24;
  document.getElementById('admCatChillShield').value = cats.IRL_CHILL?.baseShield ?? 12;
  document.getElementById('admCatTripK').value = cats.IRL_TRIP?.kFactor ?? 60;
  document.getElementById('admCatTripShield').value = cats.IRL_TRIP?.baseShield ?? 30;

  // 5. Progi 30 Odznak
  populateAdminBadgeThresholds();

  // 6. Ekwipunek & Testy + Skrzynka Lidera + YEAR_END_CHAOS
  populateAdminInventoryControls();
  // 7. Bounty Hunt & Ekipa
  renderAdminBountyManager();
  renderMembersManagementTab(sortedLeaderboard);
}

function populateAdminInventoryControls() {
  const memSel = document.getElementById('admInvMemberSelect');
  if (memSel) {
    const prevVal = memSel.value || appConfig.myMemberId || appState.members?.[0]?.id || '';
    memSel.innerHTML = (appState.members || []).map(m =>
      `<option value="${m.id}" ${m.id === prevVal ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
    ).join('');
  }

  const crateSel = document.getElementById('admInvCrateTypeSelect');
  if (crateSel) {
    crateSel.innerHTML = Object.values(CRATE_DEFINITIONS).map(c =>
      `<option value="${c.crateId}">[${c.tier}] ${escapeHtml(c.name)}</option>`
    ).join('');
  }

  const cardSel = document.getElementById('admInvCardTypeSelect');
  if (cardSel) {
    const cardPool = [
      ...ADVENT_REAL_REWARDS.filter(r => r.type !== 'INSTANT_PC'),
      ADVENT_TALON_KB
    ];
    cardSel.innerHTML = cardPool.map(r =>
      `<option value="${r.id}">${escapeHtml(r.name)}</option>`
    ).join('');
  }

  const frameSel = document.getElementById('admInvFrameTypeSelect');
  if (frameSel) {
    frameSel.innerHTML = Object.values(FRAME_DEFINITIONS).filter(f => !f.secret).map(f =>
      `<option value="${f.frameKey}">${escapeHtml(f.name)}</option>`
    ).join('');
  }

  const cosSel = document.getElementById('admInvCosmeticTypeSelect');
  if (cosSel) {
    const bySlot = { skin: [], shirt: [], pants: [] };
    Object.values(AVATAR_COSMETICS_CATALOG).forEach(c => {
      if (bySlot[c.slot]) bySlot[c.slot].push(c);
    });
    cosSel.innerHTML = ['skin', 'shirt', 'pants'].map(slot =>
      `<optgroup label="${escapeHtml(AVATAR_SLOT_LABELS[slot])}">` +
        bySlot[slot].map(c => `<option value="${c.cosmeticKey}">${escapeHtml(c.name)}</option>`).join('') +
      `</optgroup>`
    ).join('');
  }

  renderAdminInventoryManager();
  renderCrateBuilderUI();
}

function renderAdminInventoryManager() {
  // Status Cotygodniowej Skrzynki Lidera (Poniedziałek 00:00 PL)
  const cfg = ensureDailyLeaderCrateState();
  const cb = document.getElementById('admDailyLeaderEnabledCheckbox');
  if (cb) cb.checked = cfg.enabled !== false;

  const s27 = ensureSeason2027State();
  const chaosCb = document.getElementById('admChaosWindowEnabledCheckbox');
  if (chaosCb) chaosCb.checked = Boolean(s27.chaosWindowEnabled);
  const chaosMinInp = document.getElementById('admChaosMinEventsInput');
  if (chaosMinInp) chaosMinInp.value = Number(s27.chaosMinEvents ?? 3);

  const infoEl = document.getElementById('admDailyLeaderStatusInfo');
  if (infoEl) {
    const sim = runChronologicalSimulation();
    const leaderRow = sim.sortedLeaderboard[0];
    const curWeek = getPolandIsoWeekKey();
    const leaderTxt = leaderRow ? `${leaderRow.member.name} (${leaderRow.elo.toFixed(1)} PC)` : 'brak';
    const lastTxt = cfg.lastGrantedWeek
      ? `${cfg.lastGrantedWeek} → ${cfg.lastWinnerName || '?'}${cfg.lastGrantedWeek === curWeek ? ' (W TYM TYGODNIU PRZYZNANO)' : ''}`
      : 'jeszcze nie przyznano';
    infoEl.innerHTML = `Aktualny #1: <strong class="text-amber-300">${escapeHtml(leaderTxt)}</strong> • Tydzień (PL): <strong>${curWeek}</strong> (Pon 00:00) • Ostatnio: <strong class="text-emerald-300">${escapeHtml(lastTxt)}</strong>`;
  }

  const memSel = document.getElementById('admInvMemberSelect');
  const memberId = memSel?.value || appState.members?.[0]?.id || '';
  const member = (appState.members || []).find(m => m.id === memberId);
  const listEl = document.getElementById('admInvItemsList');
  const hdrEl = document.getElementById('admInvListHeader');
  if (!listEl || !member) return;

  const inv = getPlayerInventory(memberId);
  const eqFrame = getEquippedFrameForMember(memberId);
  const loadout = getEquippedAvatarLoadout(memberId);
  if (hdrEl) hdrEl.textContent = `Przedmioty gracza ${member.name} (${inv.length}):`;

  if (inv.length === 0) {
    listEl.innerHTML = `<div class="bg-zinc-950/60 border border-zinc-800 rounded-lg p-3 text-center text-zinc-500">Ekwipunek gracza ${escapeHtml(member.name)} jest pusty.</div>`;
    return;
  }

  const typeBadgeMeta = (it) => {
    if (it.used) return { label: 'ZUŻYTY', cls: 'bg-zinc-800 text-zinc-400 border-zinc-700' };
    if (it.type === 'CRATE') { const t = getCrateEffectiveTier(it); return { label: `SKRZYNKA ${t}`, cls: CRATE_TIERS[t]?.badgeCls || 'bg-amber-500/20 text-amber-300 border-amber-500/40' }; }
    if (it.type === 'FRAME') return { label: 'RAMKA', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
    if (it.type === 'COSMETIC') return { label: 'SZAFA', cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' };
    return { label: it.type || 'KARTA', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40' };
  };

  listEl.innerHTML = inv.map(it => {
    const meta = typeBadgeMeta(it);
    const isEqFrame = it.type === 'FRAME' && eqFrame && eqFrame.id === it.id;
    const isEqCos = it.type === 'COSMETIC' && loadout[it.slot] && loadout[it.slot].id === it.id;
    const isArmed2x = it.type === 'DOUBLE_WIN' && !it.used && it.armed;
    const statusChip = isEqFrame
      ? '<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">ZAŁOŻONA</span>'
      : (isEqCos
        ? '<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300">ZAŁOŻONY</span>'
        : (isArmed2x ? '<span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">AKTYWNY 2x</span>' : ''));
    return `
      <div class="bg-zinc-950/85 border ${it.used ? 'border-zinc-800/60 opacity-70' : 'border-zinc-800'} rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
          <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${meta.cls}">${escapeHtml(meta.label)}</span>
          <span class="font-bold text-white truncate ${it.used ? 'line-through text-zinc-400' : ''}">${escapeHtml(it.name || it.type)}</span>
          ${statusChip}
          <span class="text-[10px] font-mono text-zinc-500 truncate">${escapeHtml(it.usedNote || it.source || '')}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${it.type === 'CRATE' && !it.used ? `<button type="button" onclick="adminEditExistingCrate('${memberId}', '${it.id}')" class="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-500/40 text-[11px] font-bold transition">Edytuj</button>` : ''}
          <button type="button" onclick="adminRemoveInventoryItem('${memberId}', '${it.id}')" class="px-2.5 py-1 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800/60 text-[11px] font-bold transition">
            Zabierz
          </button>
        </div>
      </div>
    `;
  }).join('');
}

async function adminToggleDailyLeaderCrate(enabled) {
  await ensureFreshStateBeforeWrite();
  const cfg = ensureDailyLeaderCrateState();
  cfg.enabled = Boolean(enabled);
  await persistState();
  renderAdminInventoryManager();
  showToast(cfg.enabled ? 'Włączono cotygodniową Skrzynkę Lidera (Poniedziałek 00:00).' : 'Wyłączono cotygodniową Skrzynkę Lidera.', 'info');
}

async function adminTriggerDailyLeaderCrateNow() {
  await checkAndGrantDailyLeaderCrate({ forceTest: true, silent: false });
}

async function adminResetDailyLeaderDateLock() {
  await ensureFreshStateBeforeWrite();
  const cfg = ensureDailyLeaderCrateState();
  cfg.lastGrantedWeek = '';
  cfg.lastGrantedDate = '';
  await persistState();
  renderAdminInventoryManager();
  showToast('Zresetowano blokadę bieżącego tygodnia — kolejne sprawdzenie/odświeżenie przyzna tygodniową Skrzynkę Lidera.', 'info');
}

async function adminGrantCrateToSelected() {
  const memberId = document.getElementById('admInvMemberSelect')?.value;
  const crateId = document.getElementById('admInvCrateTypeSelect')?.value || 'crate_common';
  const qty = Math.max(1, Math.min(20, parseInt(document.getElementById('admInvCrateQtyInput')?.value || '1', 10) || 1));
  const member = (appState.members || []).find(m => m.id === memberId);
  if (!member) return;

  await ensureFreshStateBeforeWrite();
  const nowStamp = formatNowTimestamp();
  for (let i = 0; i < qty; i++) {
    grantInventoryItemToMember(memberId, createCrateInventoryItem(crateId, 'Admin (przydzielono)', nowStamp));
  }
  await persistState();
  renderAdminInventoryManager();
  renderAll();
  showToast(`Przydzielono ${qty}× ${CRATE_DEFINITIONS[crateId]?.name || 'Skrzynka'} dla ${member.name}!`, 'success');
}

async function adminGrantCardToSelected() {
  const memberId = document.getElementById('admInvMemberSelect')?.value;
  const rewardId = document.getElementById('admInvCardTypeSelect')?.value;
  const qty = Math.max(1, Math.min(10, parseInt(document.getElementById('admInvCardQtyInput')?.value || '1', 10) || 1));
  const member = (appState.members || []).find(m => m.id === memberId);
  const rewardDef = [...ADVENT_REAL_REWARDS, ADVENT_TALON_KB].find(r => r.id === rewardId);
  if (!member || !rewardDef) return;

  await ensureFreshStateBeforeWrite();
  const nowStamp = formatNowTimestamp();
  const initCharges = Number(rewardDef.charges) || 0;
  for (let i = 0; i < qty; i++) {
    grantInventoryItemToMember(memberId, {
      id: generateInventoryItemId(),
      type: rewardDef.type,
      name: rewardDef.name,
      desc: rewardDef.desc,
      ...(initCharges > 0 ? { maxCharges: initCharges, chargesLeft: initCharges, chargeLogs: [] } : {}),
      source: 'Admin (przydzielono)',
      obtainedAt: nowStamp,
      used: false,
      usedAt: null,
      usedNote: ''
    });
  }
  await persistState();
  renderAdminInventoryManager();
  renderAll();
  showToast(`Przydzielono ${qty}× ${rewardDef.name} dla ${member.name}!`, 'success');
}

async function adminGrantFrameToSelected() {
  const memberId = document.getElementById('admInvMemberSelect')?.value;
  const frameKey = document.getElementById('admInvFrameTypeSelect')?.value;
  const member = (appState.members || []).find(m => m.id === memberId);
  const def = FRAME_DEFINITIONS[frameKey];
  if (!member || !def) return;

  await ensureFreshStateBeforeWrite();
  const nowStamp = formatNowTimestamp();
  grantInventoryItemToMember(memberId, createFrameInventoryItem(frameKey, 'Admin (przydzielono)', nowStamp));
  await persistState();
  renderAdminInventoryManager();
  renderAll();
  showToast(`Przydzielono ramkę „${def.name}” dla ${member.name}!`, 'success');
}

async function adminGrantCosmeticToSelected() {
  const memberId = document.getElementById('admInvMemberSelect')?.value;
  const cosKey = document.getElementById('admInvCosmeticTypeSelect')?.value;
  const member = (appState.members || []).find(m => m.id === memberId);
  const def = AVATAR_COSMETICS_CATALOG[cosKey];
  if (!member || !def) return;

  await ensureFreshStateBeforeWrite();
  const nowStamp = formatNowTimestamp();
  const item = createCosmeticInventoryItem(cosKey, 'Admin (przydzielono)', nowStamp);
  if (item) grantInventoryItemToMember(memberId, item);
  await persistState();
  renderAdminInventoryManager();
  renderAll();
  showToast(`Przydzielono „${def.name}” do szafy gracza ${member.name}!`, 'success');
}

async function adminRemoveInventoryItem(memberId, itemId) {
  await ensureFreshStateBeforeWrite();
  const inv = getPlayerInventory(memberId);
  const idx = inv.findIndex(it => it && it.id === itemId);
  if (idx === -1) return;
  const removed = inv[idx];
  inv.splice(idx, 1);

  if (removed.type === 'FRAME') {
    const eqMap = ensureEquippedFramesMap();
    if (eqMap[memberId] === itemId) eqMap[memberId] = '';
  } else if (removed.type === 'COSMETIC') {
    const lMap = ensureAvatarLoadoutsMap();
    if (lMap[memberId] && lMap[memberId][removed.slot] === itemId) {
      lMap[memberId][removed.slot] = '';
    }
  }

  await persistState();
  renderAdminInventoryManager();
  renderAll();
  if (currentProfileMemberId === memberId && !document.getElementById('playerProfileModal')?.classList.contains('hidden')) {
    renderPlayerProfileModalContent(memberId);
  }
  showToast(`Zabrano przedmiot: ${removed.name || removed.type}`, 'info');
}

async function adminClearUsedInventoryItems() {
  const memberId = document.getElementById('admInvMemberSelect')?.value;
  const member = (appState.members || []).find(m => m.id === memberId);
  if (!member) return;
  await ensureFreshStateBeforeWrite();
  const inv = getPlayerInventory(memberId);
  const before = inv.length;
  appState.inventories[memberId] = inv.filter(it => it && !it.used);
  const removedCnt = before - appState.inventories[memberId].length;
  if (removedCnt === 0) {
    showToast('Brak zużytych przedmiotów do usunięcia.', 'info');
    return;
  }
  await persistState();
  renderAdminInventoryManager();
  renderAll();
  showToast(`Usunięto ${removedCnt} zużytych wpisów z ekwipunku gracza ${member.name}.`, 'info');
}

function adminClearAllInventoryItems() {
  const memberId = document.getElementById('admInvMemberSelect')?.value;
  const member = (appState.members || []).find(m => m.id === memberId);
  if (!member) return;
  askConfirmation(
    'Czyszczenie całego Ekwipunku gracza',
    `Czy na pewno chcesz zabrać WSZYSTKIE przedmioty (skrzynki, ramki, szafę i karty) graczowi ${member.name}?`,
    async () => {
      await ensureFreshStateBeforeWrite();
      appState.inventories[memberId] = [];
      ensureEquippedFramesMap()[memberId] = '';
      ensureAvatarLoadoutsMap()[memberId] = { skin: '', shirt: '', pants: '' };
      await persistState();
      renderAdminInventoryManager();
      renderAll();
      showToast(`Wyczyszczono cały Ekwipunek gracza ${member.name}.`, 'info');
    }
  );
}

function adminResetDefaultMultipliers() {
  appState.multipliers = JSON.parse(JSON.stringify(DEFAULT_MULTIPLIERS));
  applyMultipliersToRuntime(appState.multipliers);
  populateAdminEditorFields();
  showToast('Przywrócono domyślne mnożniki i marżę kasyna (kliknij Zapisz, aby utrwalić w bazie).', 'info');
}

async function saveAdminAllAdjustments() {
  await ensureFreshStateBeforeWrite();

  // 1. Zapisz korekty Głównego ELO
  const memberInputs = document.querySelectorAll('input[data-admin-member-id]');
  memberInputs.forEach(inp => {
    const memId = inp.getAttribute('data-admin-member-id');
    const baseElo = Number(inp.getAttribute('data-base-elo')) || START_ELO;
    const targetElo = Number(inp.value);
    const member = appState.members.find(m => m.id === memId);
    if (member && !isNaN(targetElo)) {
      member.eloOffset = Math.round((targetElo - baseElo) * 10) / 10;
    }
  });

  // 2. Zapisz sezon i tabelę Ligi 2v2
  const newSeasonNum = Number(document.getElementById('adminSeasonNumberInput').value) || 1;
  appState.league2v2.seasonNumber = newSeasonNum;

  const rows2v2 = document.querySelectorAll('div[data-admin-2v2-player]');
  rows2v2.forEach(row => {
    const pName = row.getAttribute('data-admin-2v2-player');
    const playerObj = appState.league2v2.players?.[pName];
    if (playerObj) {
      const newElo = Number(row.querySelector('input[data-field="elo"]')?.value);
      const newW = Number(row.querySelector('input[data-field="w"]')?.value);
      const newL = Number(row.querySelector('input[data-field="l"]')?.value);
      const newStreak = Number(row.querySelector('input[data-field="streak"]')?.value);
      if (!isNaN(newElo)) playerObj.elo = Math.round(newElo);
      if (!isNaN(newW)) playerObj.w = Math.max(0, Math.round(newW));
      if (!isNaN(newL)) playerObj.l = Math.max(0, Math.round(newL));
      if (!isNaN(newStreak)) playerObj.streak = Math.round(newStreak);
    }
  });

  // 3. Zapisz rekordy Ligi 2v2
  if (!appState.league2v2.records) appState.league2v2.records = {};
  appState.league2v2.records.maxElo = {
    value: Number(document.getElementById('admRecMaxEloVal').value) || 1000,
    player: document.getElementById('admRecMaxEloPlayer').value.trim() || '-'
  };
  appState.league2v2.records.minElo = {
    value: Number(document.getElementById('admRecMinEloVal').value) || 1000,
    player: document.getElementById('admRecMinEloPlayer').value.trim() || '-'
  };
  appState.league2v2.records.maxDmg = {
    value: Number(document.getElementById('admRecMaxDmgVal').value) || 0,
    player: document.getElementById('admRecMaxDmgPlayer').value.trim() || '-',
    champion: document.getElementById('admRecMaxDmgChamp').value.trim() || '-'
  };
  appState.league2v2.records.maxWinStreak = {
    value: Number(document.getElementById('admRecMaxStreakVal').value) || 0,
    player: document.getElementById('admRecMaxStreakPlayer').value.trim() || '-'
  };

  // 4. Zapisz Mnożniki Ligi i Marżę Kasyna AI
  const newHouseMargin = Math.min(60, Math.max(0, Number(document.getElementById('admMultHouseMargin').value) || 0));
  appState.multipliers = {
    houseMargin: newHouseMargin,
    creatorSportsMinBettors: Math.max(1, Math.round(Number(document.getElementById('admCreatorSportsMinBettors')?.value) || 1)),
    creatorOurBonusEnabled: Boolean(document.getElementById('admCreatorOurBonusEnabled')?.checked),
    creatorOurBonusMode: document.getElementById('admCreatorOurBonusMode')?.value === 'FLAT_PC' ? 'FLAT_PC' : 'EXTRA_PCT',
    creatorOurBonusPct: Math.min(50, Math.max(0, Number(document.getElementById('admCreatorOurBonusPct')?.value) || 0)),
    creatorOurBonusFlat: Math.max(0, Number(document.getElementById('admCreatorOurBonusFlat')?.value) || 0),
    creatorOurMinBettors: Math.max(1, Math.round(Number(document.getElementById('admCreatorOurMinBettors')?.value) || 3)),
    creatorCommissionCapPc: Math.max(0, Number(document.getElementById('admCreatorCommissionCapPc')?.value) || 0),
    kFactor2v2: Math.max(1, Number(document.getElementById('admMultK2v2').value) || 32),
    season2v2TransferPct: Math.max(1, Number(document.getElementById('admMultSeasonPct').value) || 10),
    synergyBonusPct: Math.max(0, Number(document.getElementById('admMultSynergyPct').value) || 0),
    organizerBaseBonus: Math.max(0, Number(document.getElementById('admMultOrgBase')?.value ?? 5)),
    organizerPerExtraPlayer: Math.max(0, Number(document.getElementById('admMultOrgPerExtra')?.value ?? 2)),
    organizerBonusCap: Math.max(0, Number(document.getElementById('admMultOrgCap')?.value ?? 15)),
    categories: {
      IRL_SPORT: {
        kFactor: Number(document.getElementById('admCatSportK').value) ?? 48,
        baseShield: Number(document.getElementById('admCatSportShield').value) ?? 14
      },
      ONLINE_GAMING: {
        kFactor: Number(document.getElementById('admCatOnlineK').value) ?? 28,
        baseShield: Number(document.getElementById('admCatOnlineShield').value) ?? 5
      },
      IRL_CHILL: {
        kFactor: Number(document.getElementById('admCatChillK').value) ?? 24,
        baseShield: Number(document.getElementById('admCatChillShield').value) ?? 12
      },
      IRL_TRIP: {
        kFactor: Number(document.getElementById('admCatTripK').value) ?? 60,
        baseShield: Number(document.getElementById('admCatTripShield').value) ?? 30
      }
    }
  };
  applyMultipliersToRuntime(appState.multipliers);

  // 5. Zapisz Progi 30 Odznak
  if (!appState.badgeThresholds || typeof appState.badgeThresholds !== 'object') {
    appState.badgeThresholds = {};
  }
  document.querySelectorAll('div[data-admin-badge-id]').forEach(row => {
    const bId = row.getAttribute('data-admin-badge-id');
    const t1 = Number(row.querySelector('input[data-tier="0"]')?.value);
    const t2 = Number(row.querySelector('input[data-tier="1"]')?.value);
    const t3 = Number(row.querySelector('input[data-tier="2"]')?.value);
    if (bId && !isNaN(t1) && !isNaN(t2) && !isNaN(t3)) {
      appState.badgeThresholds[bId] = [t1, t2, t3];
    }
  });

  closeAdminEditorModal();
  await persistState();
  renderAll();
  showToast('Zapisano korekty punktów, marżę kasyna AI oraz mnożniki ligi!', 'success');
}

async function adminResetMainOffsets() {
  await ensureFreshStateBeforeWrite();
  appState.members.forEach(m => { m.eloOffset = 0; });
  await persistState();
  populateAdminEditorFields();
  renderAll();
  showToast('Wyzerowano ręczne korekty Głównego Rankingu (punkty wynikają wyłącznie z historii meczów).', 'info');
}

function adminResetMainRankingTo1000() {
  askConfirmation(
    'Reset Głównego Rankingu do 1000 PC',
    'Czy chcesz ustawić wszystkim graczom w Głównym Rankingu równe 1000.0 PC?',
    async () => {
      document.querySelectorAll('input[data-admin-member-id]').forEach(inp => {
        inp.value = '1000';
      });
      await saveAdminAllAdjustments();
    }
 );
}

function adminResetLeague2v2To1000() {
  askConfirmation(
    'Reset Tabeli Ligi Dwójek (2v2)',
    'Czy na pewno chcesz zresetować wszystkim graczom w Lidze 2v2 punkty do 1000 ELO oraz wyzerować bilans W-L w tym sezonie?',
    async () => {
      await ensureFreshStateBeforeWrite();
      Object.values(appState.league2v2.players || {}).forEach(p => {
        p.elo = 1000;
        p.w = 0;
        p.l = 0;
        p.streak = 0;
        p.form = [];
      });
      appState.league2v2.seasonRecords = {
        maxElo: { value: 0, player: '' },
        maxDmg: { value: 0, player: '', champion: '' },
        maxWinStreak: { value: 0, player: '' }
      };
      appState.league2v2.currentSessionMatches = [];
      appState.league2v2.history = [];
      appState.league2v2.lastMatchReport = null;
      await persistState();
      populateAdminEditorFields();
      renderAll();
      showToast('Zresetowano tabelę Ligi Dwójek 2v2 do 1000 ELO (0W-0L)!', 'success');
    }
 );
}

function resetDemoData() {
  openAdminPinModal(() => {
    askConfirmation(
      'Przywracanie danych startowych',
      'Czy na pewno chcesz zresetować bazę i przywrócić domyślną Ekipę oraz tabelę Ligi Dwójek 2v2?',
      async () => {
        appState = JSON.parse(JSON.stringify(DEFAULT_STATE));
        initDefaultRoles();
        await persistState();
        renderAll();
        showToast('Przywrócono domyślne dane startowe!', 'success');
      }
   );
  });
}



// ================= EDYCJA PROGÓW 30 ODZNAK W PANELU ADMINA =================
function populateAdminBadgeThresholds() {
  const container = document.getElementById('adminBadgeThresholdsContainer');
  if (!container) return;
  const activeCfg = getActiveBadgesConfig();
  container.innerHTML = activeCfg.map(b => `
    <div class="bg-zinc-950/90 border border-zinc-800 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs" data-admin-badge-id="${b.id}">
      <div class="flex items-center gap-2 truncate">
        <span class="w-6 h-6 rounded bg-zinc-900 border border-zinc-800 flex items-center justify-center text-[10px] font-mono font-bold text-zinc-400 shrink-0">${b.icon}</span>
        <div class="truncate">
          <div class="font-bold text-white truncate">${escapeHtml(b.name)} <span class="text-[10px] font-mono text-zinc-400">(${b.unit})</span></div>
          <div class="text-[10px] text-zinc-500 truncate">${escapeHtml(b.desc)}</div>
        </div>
      </div>
      <div class="flex items-center gap-1 shrink-0 font-mono">
        <input type="number" step="any" data-tier="0" value="${b.tiers[0]}" title="Próg I (Brąz)" class="w-16 bg-zinc-900 border border-orange-700/50 rounded px-1.5 py-1 text-right text-orange-300 font-bold" />
        <input type="number" step="any" data-tier="1" value="${b.tiers[1]}" title="Próg II (Srebro)" class="w-16 bg-zinc-900 border border-zinc-500/50 rounded px-1.5 py-1 text-right text-zinc-200 font-bold" />
        <input type="number" step="any" data-tier="2" value="${b.tiers[2]}" title="Próg III (Złoto)" class="w-16 bg-zinc-900 border border-amber-500/50 rounded px-1.5 py-1 text-right text-amber-300 font-bold" />
      </div>
    </div>
  `).join('');
}

function adminResetBadgeThresholds() {
  appState.badgeThresholds = {};
  populateAdminBadgeThresholds();
  showToast('Przywrócono domyślne progi dla wszystkich 30 odznak (kliknij Zapisz na dole, aby utrwalić w bazie).', 'info');
}



function adminSwapMistakenCrateFrames() {
  const hits = [];
  (appState.members || []).forEach(m => {
    const inv = getPlayerInventory(m.id);
    inv.forEach(it => {
      if (!it || it.type !== 'FRAME') return;
      const src = String(it.source || '');
      const isCrateDrop = src.startsWith('Drop:') || src === 'Skrzynka COSMETIC' || src.startsWith('Skrzynka [');
      if (isCrateDrop) {
        hits.push({ memberId: m.id, memberName: m.name, itemId: it.id, frameName: it.name });
      }
    });
  });

  if (hits.length === 0) {
    showToast('Brak błędnie wydropionych ramek ze skrzynek do cofnięcia.', 'info');
    return;
  }

  const previewTxt = hits.map(h => `${h.memberName}: ${h.frameName}`).join(', ');
  askConfirmation(
    'Zamiana błędnych ramek ze skrzynek na skrzynki',
    `Znaleziono ${hits.length} ramkę/ramki z dropu skrzynki (${previewTxt}). Zostaną usunięte z Ekwipunku (ramki za eventy, sekrety i od Admina pozostaną nietknięte), a każdy gracz dostanie w zamian zamkniętą Skrzynkę COSMETIC (0 PC, wyłącznie szafa awatara). Kontynuować?`,
    async () => {
      await ensureFreshStateBeforeWrite();
      const nowStamp = formatNowTimestamp();
      const eqMap = ensureEquippedFramesMap();
      let swapped = 0;

      hits.forEach(h => {
        const inv = getPlayerInventory(h.memberId);
        const idx = inv.findIndex(it => it && it.id === h.itemId && it.type === 'FRAME');
        if (idx === -1) return;
        inv.splice(idx, 1);
        if (eqMap[h.memberId] === h.itemId) {
          eqMap[h.memberId] = '';
        }
        grantInventoryItemToMember(
          h.memberId,
          createCrateInventoryItem('crate_cosmetic', 'Rekompensata: zamiana ramki', nowStamp)
        );
        swapped++;
      });

      if (swapped > 0) {
        await persistState();
        renderAll();
        showToast(`Zamieniono ${swapped} błędnie wydropionych ramek na zamknięte skrzynki!`, 'success');
      }
    }
  );
}

async function adminSaveChaosWindowSettings() {
  await ensureFreshStateBeforeWrite();
  const s27 = ensureSeason2027State();
  s27.chaosWindowEnabled = Boolean(document.getElementById('admChaosWindowEnabledCheckbox')?.checked);
  s27.chaosMinEvents = Math.max(0, parseInt(document.getElementById('admChaosMinEventsInput')?.value || '3', 10) || 0);
  await persistState();
  renderAdminInventoryManager();
  showToast(s27.chaosWindowEnabled ? `Otwarto okno YEAR_END_CHAOS (próg: ${s27.chaosMinEvents} wydarzeń).` : 'Zamknięto okno YEAR_END_CHAOS.', 'info');
}

// ================= ZARZĄDZANIE AUTOMATYCZNYM BOUNTY HUNT (30 WYZWAŃ) =================
function renderAdminBountyManager() {
  const box = document.getElementById('adminBountyManagerContainer');
  if (!box) return;
  const bs = ensureBountyState();
  const sim = runChronologicalSimulation();

  const slotsHtml = (bs.activeSlots || []).map((sl, idx) => {
    const ch = getBountyChallengeById(sl.challengeId);
    const tMeta = CRATE_TIERS[ch?.tier || 'COMMON'] || CRATE_TIERS.COMMON;
    const opts = BOUNTY_CHALLENGES_POOL.map(item =>
      `<option value="${item.id}" ${item.id === sl.challengeId ? 'selected' : ''}>[${item.tier}] ${escapeHtml(item.title)} — ${escapeHtml(item.cat)}</option>`
    ).join('');
    const best = (appState.members || []).map(m => ({
      name: m.name,
      res: ch ? evaluateBountyChallengeForMember(sl, ch, m.id, sim) : { progressText: '—', progressPct: 0 }
    })).sort((a, b) => b.res.progressPct - a.res.progressPct)[0];

    return `
      <div class="bg-zinc-950/90 border ${tMeta.cardBorder} rounded-xl p-3.5 space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded border ${tMeta.badgeCls}">Slot #${idx + 1} • ${ch?.tier || 'COMMON'}</span>
            <span class="text-[11px] text-zinc-400">Od: ${escapeHtml(sl.startedAtLabel || '—')}</span>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-mono text-emerald-300">Lider: ${best ? `${escapeHtml(best.name)} (${escapeHtml(best.res.progressText)})` : '—'}</span>
            <button type="button" onclick="adminRerollBountySlot(${idx})" class="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-zinc-700 font-bold transition">Przelosuj</button>
          </div>
        </div>
        <select onchange="adminSetBountySlotChallenge(${idx}, this.value)" class="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-white font-semibold">${opts}</select>
        <p class="text-[11px] text-zinc-400">${escapeHtml(ch?.desc || '')}</p>
      </div>
    `;
  }).join('');

  box.innerHTML = `
    <div class="glass rounded-xl p-5 border border-amber-500/40 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div>
          <h4 class="text-sm font-extrabold text-amber-300 uppercase">Automatyczne Bounty Hunt (30 wyzwań)</h4>
          <p class="text-[11px] text-zinc-400">Wyzwania sprawdzają się automatycznie po każdym meczu, 2v2 i rozliczonym zakładzie. Nagrody: COMMON / RARE / EPIC.</p>
        </div>
        <label class="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
          <input type="checkbox" id="admBountyEnabledCheckbox" ${bs.enabled ? 'checked' : ''} class="rounded bg-zinc-900 border-zinc-700 text-amber-500" />
          <span>Aktywne</span>
        </label>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <label class="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Liczba aktywnych slotów (1–5)</label>
          <input type="number" id="admBountySlotCount" min="1" max="5" value="${bs.slotCount}" class="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 font-mono font-bold text-amber-300" />
        </div>
        <div>
          <label class="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Tryb losowania</label>
          <select id="admBountySelectionMode" class="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white font-semibold">
            <option value="MIX_TIERS" ${bs.selectionMode === 'MIX_TIERS' ? 'selected' : ''}>Po 1× COMMON / RARE / EPIC</option>
            <option value="FULL_RANDOM" ${bs.selectionMode === 'FULL_RANDOM' ? 'selected' : ''}>Pełny los ze wszystkich 30</option>
          </select>
        </div>
        <div class="flex items-end">
          <button type="button" onclick="adminSaveBountySettings()" class="w-full px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold transition">Zapisz ustawienia</button>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 pt-1">
        <button type="button" onclick="checkAndRunBountyEvaluation({ silent: false })" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition">Sprawdź i wypłać teraz</button>
        <button type="button" onclick="adminRerollAllBounties()" class="px-3.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-zinc-700 text-xs font-bold transition">Wylosuj nowy zestaw</button>
        <button type="button" onclick="adminResetBountyHistory()" class="px-3.5 py-2 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-300 border border-rose-800/60 text-xs font-semibold transition">Wyczyść historię ukończonych</button>
      </div>
    </div>

    <div class="space-y-2.5">
      <div class="text-xs font-bold uppercase tracking-wider text-zinc-300">Aktywne sloty (${(bs.activeSlots || []).length})</div>
      ${slotsHtml || '<div class="text-xs text-zinc-500 bg-zinc-950/60 border border-zinc-800 rounded-xl p-4">Brak aktywnych slotów — kliknij „Zapisz ustawienia” lub „Wylosuj nowy zestaw”.</div>'}
    </div>
  `;
}

async function adminSaveBountySettings() {
  await ensureFreshStateBeforeWrite();
  const bs = ensureBountyState();
  bs.enabled = Boolean(document.getElementById('admBountyEnabledCheckbox')?.checked);
  const sc = parseInt(document.getElementById('admBountySlotCount')?.value || '3', 10);
  bs.slotCount = (Number.isFinite(sc) && sc >= 1 && sc <= 5) ? sc : 3;
  bs.selectionMode = document.getElementById('admBountySelectionMode')?.value === 'FULL_RANDOM' ? 'FULL_RANDOM' : 'MIX_TIERS';
  ensureActiveBountySlots();
  await persistState();
  renderAdminBountyManager();
  renderAll();
  showToast('Zapisano ustawienia Bounty Hunt!', 'success');
}

async function adminRerollBountySlot(slotIndex) {
  await ensureFreshStateBeforeWrite();
  const bs = ensureBountyState();
  if (!bs.activeSlots[slotIndex]) return;
  const recentIds = (bs.completedHistory || []).map(h => h.challengeId);
  const otherSlots = bs.activeSlots.filter((_, k) => k !== slotIndex);
  const otherIds = otherSlots.map(s => s.challengeId);
  const oldId = bs.activeSlots[slotIndex].challengeId;
  const prefTier = getPreferredTierForSlotIndex(slotIndex, otherSlots, bs.selectionMode);
  const nextCh = pickRandomBountyChallenge([...otherIds, oldId], prefTier, recentIds);
  bs.activeSlots[slotIndex] = createBountySlot(nextCh.id, slotIndex);
  await persistState();
  renderAdminBountyManager();
  renderAll();
  showToast(`Slot #${slotIndex + 1} przelosowany na: „${nextCh.title}” [${nextCh.tier}]`, 'info');
}

async function adminSetBountySlotChallenge(slotIndex, challengeId) {
  const ch = getBountyChallengeById(challengeId);
  if (!ch) return;
  await ensureFreshStateBeforeWrite();
  const bs = ensureBountyState();
  if (!bs.activeSlots[slotIndex]) return;
  bs.activeSlots[slotIndex] = createBountySlot(ch.id, slotIndex);
  await persistState();
  renderAdminBountyManager();
  renderAll();
  showToast(`Ustawiono slot #${slotIndex + 1}: „${ch.title}” [${ch.tier}]`, 'success');
}

function adminRerollAllBounties() {
  askConfirmation(
    'Przelosowanie wszystkich Bounty',
    'Aktualny postęp wszystkich graczy na aktywnych slotach zostanie zresetowany i wylosujemy nowy zestaw wyzwań. Kontynuować?',
    async () => {
      await ensureFreshStateBeforeWrite();
      const bs = ensureBountyState();
      bs.activeSlots = [];
      ensureActiveBountySlots();
      await persistState();
      renderAdminBountyManager();
      renderAll();
      showToast('Wylosowano nowy zestaw wyzwań Bounty Hunt!', 'success');
    }
  );
}

function adminResetBountyHistory() {
  askConfirmation(
    'Reset historii ukończonych Bounty',
    'Usunąć historię ukończonych wyzwań (zdobyte już skrzynki zostają w ekwipunkach)?',
    async () => {
      await ensureFreshStateBeforeWrite();
      const bs = ensureBountyState();
      bs.completedHistory = [];
      await persistState();
      renderAdminBountyManager();
      renderAll();
      showToast('Wyczyszczono historię ukończonych Bounty.', 'info');
    }
  );
}

// ================= KREATOR SKRZYNEK (WŁASNE % / ITEM + KOMU I ILE DAĆ) =================
let _crateBuilderRows = [
  { kind: 'REWARD_ID', key: 'double_win_2x', weight: 40, value: 0 },
  { kind: 'REWARD_ID', key: 'leader_tax', weight: 30, value: 0 },
  { kind: 'INSTANT_PC', key: '', weight: 20, value: 15 },
  { kind: 'CRATE_ID', key: 'crate_cosmetic', weight: 10, value: 0 }
];
let _crateBuilderRecipients = {}; // { [memberId]: qty }
let _editingCrateTarget = null; // { memberId, memberName, itemId, origName, origSource, origTier }

function convertCrateToBuilderRows(crate) {
  const existingPool = typeof normalizeCrateCustomPool === 'function' ? normalizeCrateCustomPool(crate?.customPool) : [];
  if (existingPool.length > 0) {
    return existingPool.map(r => ({
      kind: r.kind || 'REWARD_ID',
      key: r.key || '',
      weight: Number(r.weight) || 0,
      value: Number(r.value) || 0
    }));
  }
  const tier = typeof getCrateEffectiveTier === 'function' ? getCrateEffectiveTier(crate) : (crate?.tier || 'COMMON');
  const stdPool = (typeof CRATE_REWARD_POOLS !== 'undefined' && CRATE_REWARD_POOLS[tier]) ? CRATE_REWARD_POOLS[tier] : [];
  if (stdPool.length > 0) {
    return stdPool.map(item => {
      if (item.type === 'CRATE') return { kind: 'CRATE_ID', key: item.crateId || 'crate_cosmetic', weight: Number(item.weight) || 10, value: 0 };
      if (item.id && ADVENT_REAL_REWARDS.some(r => r.id === item.id)) return { kind: 'REWARD_ID', key: item.id, weight: Number(item.weight) || 10, value: 0 };
      if (item.type === 'INSTANT_PC') return { kind: 'INSTANT_PC', key: '', weight: Number(item.weight) || 10, value: Number(item.value) || 10 };
      return { kind: 'REWARD_ID', key: 'freebet_20', weight: Number(item.weight) || 10, value: 0 };
    });
  }
  return [
    { kind: 'REWARD_ID', key: 'double_win_2x', weight: 40, value: 0 },
    { kind: 'REWARD_ID', key: 'leader_tax', weight: 30, value: 0 },
    { kind: 'INSTANT_PC', key: '', weight: 20, value: 15 },
    { kind: 'CRATE_ID', key: 'crate_cosmetic', weight: 10, value: 0 }
  ];
}

function adminEditExistingCrate(memberId, itemId) {
  const member = (appState.members || []).find(m => m.id === memberId);
  const inv = getPlayerInventory(memberId);
  const crate = inv.find(it => it && it.id === itemId && it.type === 'CRATE' && !it.used);
  if (!member || !crate) {
    showToast('Nie znaleziono nieotwartej skrzynki do edycji.', 'warn');
    return;
  }
  _editingCrateTarget = {
    memberId,
    memberName: member.name,
    itemId,
    origName: crate.name || '',
    origSource: crate.source || '',
    origTier: getCrateEffectiveTier(crate)
  };
  const nameInp = document.getElementById('admCrateBuilderName');
  const tierSel = document.getElementById('admCrateBuilderTier');
  const srcInp = document.getElementById('admCrateBuilderSource');
  if (nameInp) nameInp.value = crate.name || 'Skrzynka Specjalna';
  if (tierSel) tierSel.value = getCrateEffectiveTier(crate);
  if (srcInp) srcInp.value = crate.source || 'Kreator Skrzynek';
  _crateBuilderRows = convertCrateToBuilderRows(crate);
  renderCrateBuilderUI();
  const card = document.getElementById('admCrateBuilderCard');
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  showToast(`Wczytano skrzynkę „${crate.name}” (${member.name}) do edycji.`, 'info');
}

function adminCancelEditCrate() {
  _editingCrateTarget = null;
  renderCrateBuilderUI();
}

async function adminSaveEditedCrate() {
  if (!_editingCrateTarget) return;
  const name = (document.getElementById('admCrateBuilderName')?.value || '').trim() || 'Skrzynka Specjalna';
  const tier = document.getElementById('admCrateBuilderTier')?.value || 'RARE';
  const source = (document.getElementById('admCrateBuilderSource')?.value || '').trim() || 'Kreator Skrzynek';
  const applySimilar = Boolean(document.getElementById('admCrateBuilderApplySimilar')?.checked);

  const cleanPool = _crateBuilderRows
    .map(r => ({ kind: r.kind, key: r.key, weight: Number(r.weight) || 0, value: Number(r.value) || 0 }))
    .filter(r => r.weight > 0);

  if (cleanPool.length === 0) {
    showToast('Ustaw % (> 0) przynajmniej dla jednej pozycji w puli skrzynki!', 'warn');
    return;
  }

  const totalPct = Math.round(cleanPool.reduce((s, r) => s + r.weight, 0) * 10) / 10;
  const poolDesc = cleanPool.map(r => {
    const label = r.kind === 'INSTANT_PC'
      ? `${r.value >= 0 ? '+' : ''}${r.value} PC`
      : (AVATAR_COSMETICS_CATALOG[r.key]?.name || FRAME_DEFINITIONS[r.key]?.name || CRATE_DEFINITIONS[r.key]?.name || ADVENT_REAL_REWARDS.find(x => x.id === r.key)?.name || r.key);
    return `${label} (${r.weight}%)`;
  }).join(', ');
  const nextDesc = `Własna pula (${totalPct}%): ${poolDesc}`;

  await ensureFreshStateBeforeWrite();
  let updatedCount = 0;

  const applyToCrate = (c) => {
    c.name = name;
    c.tier = tier;
    c.source = source;
    c.desc = nextDesc;
    c.customPool = cleanPool.map(p => ({ ...p }));
    c.isCustomCrate = true;
    updatedCount += 1;
  };

  if (applySimilar) {
    (appState.members || []).forEach(m => {
      getPlayerInventory(m.id).forEach(it => {
        if (!it || it.type !== 'CRATE' || it.used) return;
        const isExact = (m.id === _editingCrateTarget.memberId && it.id === _editingCrateTarget.itemId);
        const isSameGroup = (String(it.name || '') === String(_editingCrateTarget.origName || '') &&
          String(it.source || '') === String(_editingCrateTarget.origSource || ''));
        if (isExact || isSameGroup) applyToCrate(it);
      });
    });
  } else {
    const inv = getPlayerInventory(_editingCrateTarget.memberId);
    const target = inv.find(it => it && it.id === _editingCrateTarget.itemId && it.type === 'CRATE' && !it.used);
    if (target) applyToCrate(target);
  }

  if (updatedCount === 0) {
    showToast('Nie udało się zaktualizować skrzynki (mogła zostać już otwarta).', 'warn');
    _editingCrateTarget = null;
    renderCrateBuilderUI();
    renderAdminInventoryManager();
    return;
  }

  _editingCrateTarget = null;
  await persistState();
  renderAdminInventoryManager();
  renderCrateBuilderUI();
  renderAll();
  showToast(`Zaktualizowano ${updatedCount} skrzynkę/skrzynki („${name}”)!`, 'success');
}

function getCrateBuilderCatalogGroups() {
  const groups = [];
  groups.push({
    label: 'Karty i bonusy PC',
    items: [
      ...ADVENT_REAL_REWARDS.map(r => ({ value: `REWARD_ID:${r.id}`, label: `Karta: ${r.name}` })),
      { value: `REWARD_ID:${ADVENT_TALON_KB.id}`, label: `Fant: ${ADVENT_TALON_KB.name}` },
      { value: 'INSTANT_PC:10', label: 'Własne PC (wpisz kwotę obok)' }
    ]
  });
  groups.push({
    label: 'Skrzynki (zamknięte)',
    items: Object.values(CRATE_DEFINITIONS).map(c => ({ value: `CRATE_ID:${c.crateId}`, label: `Skrzynka [${c.tier}]: ${c.name}` }))
  });
  groups.push({
    label: 'Ramki',
    items: Object.values(FRAME_DEFINITIONS).map(f => ({ value: `FRAME_KEY:${f.frameKey}`, label: `Ramka: ${f.name}` }))
  });
  groups.push({
    label: 'Szafa awatara',
    items: Object.values(AVATAR_COSMETICS_CATALOG).map(c => ({ value: `COSMETIC_KEY:${c.cosmeticKey}`, label: `${AVATAR_SLOT_LABELS[c.slot]}: ${c.name}` }))
  });
  return groups;
}

function renderCrateBuilderUI() {
  const rowsEl = document.getElementById('admCrateBuilderRows');
  const recEl = document.getElementById('admCrateBuilderRecipients');
  if (!rowsEl || !recEl) return;

  const groups = getCrateBuilderCatalogGroups();
  rowsEl.innerHTML = _crateBuilderRows.map((row, idx) => {
    const selectedVal = row.kind === 'INSTANT_PC' ? 'INSTANT_PC:10' : `${row.kind}:${row.key}`;
    const optsHtml = groups.map(g =>
      `<optgroup label="${escapeHtml(g.label)}">` +
      g.items.map(it => `<option value="${escapeHtml(it.value)}" ${it.value === selectedVal ? 'selected' : ''}>${escapeHtml(it.label)}</option>`).join('') +
      `</optgroup>`
    ).join('');
    const pcInputHtml = row.kind === 'INSTANT_PC'
      ? `<input type="number" step="1" value="${Number(row.value) || 10}" onchange="adminUpdateCrateBuilderRowPc(${idx}, this.value)" title="Ile PC" class="w-20 bg-zinc-900 border border-emerald-500/40 rounded-lg px-2 py-1.5 text-right font-mono text-emerald-300" />`
      : '';
    return `
      <div class="flex flex-wrap items-center gap-2 bg-zinc-950/90 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs">
        <select onchange="adminUpdateCrateBuilderRowItem(${idx}, this.value)" class="flex-1 min-w-[200px] bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-white font-semibold">${optsHtml}</select>
        ${pcInputHtml}
        <div class="flex items-center gap-1 shrink-0">
          <input type="number" min="0" max="100" step="1" value="${Number(row.weight) || 0}" onchange="adminUpdateCrateBuilderRowWeight(${idx}, this.value)" class="w-16 bg-zinc-900 border border-amber-500/40 rounded-lg px-2 py-1.5 text-right font-mono font-bold text-amber-300" />
          <span class="text-[11px] font-mono text-zinc-400">%</span>
        </div>
        <button type="button" onclick="adminRemoveCrateBuilderRow(${idx})" ${_crateBuilderRows.length <= 1 ? 'disabled' : ''} class="px-2 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 disabled:opacity-30 text-rose-300 font-mono">✕</button>
      </div>
    `;
  }).join('');

  const totalPct = Math.round(_crateBuilderRows.reduce((s, r) => s + (Number(r.weight) || 0), 0) * 10) / 10;
  const sumBadge = document.getElementById('admCrateBuilderSumBadge');
  if (sumBadge) {
    sumBadge.textContent = `Suma: ${totalPct}%`;
    sumBadge.className = Math.abs(totalPct - 100) < 0.01
      ? 'font-mono font-bold px-2 py-0.5 rounded border bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : 'font-mono font-bold px-2 py-0.5 rounded border bg-amber-500/15 text-amber-300 border-amber-500/40';
  }

  let selectedPlayers = 0;
  let totalCrates = 0;
  recEl.innerHTML = (appState.members || []).map(m => {
    const qty = Math.max(0, parseInt(_crateBuilderRecipients[m.id] || 0, 10) || 0);
    const checked = qty > 0;
    if (checked) { selectedPlayers += 1; totalCrates += qty; }
    return `
      <div class="flex items-center justify-between gap-2 bg-zinc-900/85 border ${checked ? 'border-amber-500/50' : 'border-zinc-800'} rounded-lg px-2.5 py-1.5">
        <label class="inline-flex items-center gap-2 text-white font-semibold cursor-pointer truncate">
          <input type="checkbox" ${checked ? 'checked' : ''} onchange="adminToggleCrateRecipient('${m.id}', this.checked)" class="rounded bg-zinc-950 border-zinc-700 text-amber-500" />
          <span class="truncate">${escapeHtml(m.name)}</span>
        </label>
        <input type="number" min="0" max="20" value="${qty}" onchange="adminSetCrateRecipientQty('${m.id}', this.value)" class="w-14 bg-zinc-950 border border-zinc-700 rounded px-1.5 py-1 text-center font-mono font-bold text-amber-300" />
      </div>
    `;
  }).join('');

  const sumEl = document.getElementById('admCrateBuilderSummary');
  if (sumEl) sumEl.textContent = `Wybrano: ${selectedPlayers} graczy (${totalCrates} skrzynek)`;

  const editBanner = document.getElementById('admCrateBuilderEditBanner');
  const editLabel = document.getElementById('admCrateBuilderEditLabel');
  const recWrap = document.getElementById('admCrateBuilderRecipientsWrap');
  const editActions = document.getElementById('admCrateBuilderEditActionsWrap');
  if (_editingCrateTarget) {
    if (editBanner) editBanner.classList.remove('hidden');
    if (editLabel) editLabel.textContent = `Edytujesz istniejącą skrzynkę: „${_editingCrateTarget.origName}” (gracz: ${_editingCrateTarget.memberName})`;
    if (recWrap) recWrap.classList.add('hidden');
    if (editActions) editActions.classList.remove('hidden');
  } else {
    if (editBanner) editBanner.classList.add('hidden');
    if (recWrap) recWrap.classList.remove('hidden');
    if (editActions) editActions.classList.add('hidden');
  }
}

function adminAddCrateBuilderRow() {
  _crateBuilderRows.push({ kind: 'REWARD_ID', key: 'freebet_20', weight: 0, value: 0 });
  renderCrateBuilderUI();
}

function adminRemoveCrateBuilderRow(idx) {
  if (_crateBuilderRows.length <= 1) return;
  _crateBuilderRows.splice(idx, 1);
  renderCrateBuilderUI();
}

function adminUpdateCrateBuilderRowItem(idx, combinedVal) {
  const row = _crateBuilderRows[idx];
  if (!row || !combinedVal) return;
  const parts = String(combinedVal).split(':');
  row.kind = parts[0] || 'REWARD_ID';
  row.key = parts.slice(1).join(':') || '';
  if (row.kind === 'INSTANT_PC' && !row.value) row.value = 10;
  renderCrateBuilderUI();
}

function adminUpdateCrateBuilderRowPc(idx, val) {
  const row = _crateBuilderRows[idx];
  if (!row) return;
  const n = Number(val);
  row.value = Number.isFinite(n) ? n : 10;
}

function adminUpdateCrateBuilderRowWeight(idx, val) {
  const row = _crateBuilderRows[idx];
  if (!row) return;
  row.weight = Math.max(0, Math.min(100, Number(val) || 0));
  renderCrateBuilderUI();
}

function adminNormalizeCrateBuilderPercents() {
  const n = _crateBuilderRows.length;
  if (n === 0) return;
  const base = Math.floor(100 / n);
  let rem = 100 - base * n;
  _crateBuilderRows.forEach((r, i) => {
    r.weight = base + (i < rem ? 1 : 0);
  });
  renderCrateBuilderUI();
}

function adminToggleCrateRecipient(memberId, checked) {
  _crateBuilderRecipients[memberId] = checked ? (Math.max(1, parseInt(_crateBuilderRecipients[memberId] || 1, 10) || 1)) : 0;
  renderCrateBuilderUI();
}

function adminSetCrateRecipientQty(memberId, val) {
  _crateBuilderRecipients[memberId] = Math.max(0, Math.min(20, parseInt(val || '0', 10) || 0));
  renderCrateBuilderUI();
}

function adminToggleAllCrateRecipients(checked) {
  (appState.members || []).forEach(m => {
    _crateBuilderRecipients[m.id] = checked ? 1 : 0;
  });
  renderCrateBuilderUI();
}

async function adminGrantCustomBuiltCrates() {
  const name = (document.getElementById('admCrateBuilderName')?.value || '').trim() || 'Skrzynka Specjalna';
  const tier = document.getElementById('admCrateBuilderTier')?.value || 'RARE';
  const source = (document.getElementById('admCrateBuilderSource')?.value || '').trim() || 'Kreator Skrzynek';
  const cleanPool = _crateBuilderRows
    .map(r => ({ kind: r.kind, key: r.key, weight: Number(r.weight) || 0, value: Number(r.value) || 0 }))
    .filter(r => r.weight > 0);

  if (cleanPool.length === 0) {
    showToast('Ustaw % (> 0) przynajmniej dla jednej pozycji w puli skrzynki!', 'warn');
    return;
  }

  const recipients = Object.entries(_crateBuilderRecipients)
    .map(([pid, qty]) => ({ pid, qty: Math.max(0, Math.min(20, parseInt(qty || '0', 10) || 0)) }))
    .filter(x => x.qty > 0 && (appState.members || []).some(m => m.id === x.pid));

  if (recipients.length === 0) {
    showToast('Wybierz przynajmniej jednego gracza i ilość (> 0)!', 'warn');
    return;
  }

  const totalPct = Math.round(cleanPool.reduce((s, r) => s + r.weight, 0) * 10) / 10;
  const poolDesc = cleanPool.map(r => {
    const label = r.kind === 'INSTANT_PC'
      ? `${r.value >= 0 ? '+' : ''}${r.value} PC`
      : (AVATAR_COSMETICS_CATALOG[r.key]?.name || FRAME_DEFINITIONS[r.key]?.name || CRATE_DEFINITIONS[r.key]?.name || ADVENT_REAL_REWARDS.find(x => x.id === r.key)?.name || r.key);
    return `${label} (${r.weight}%)`;
  }).join(', ');

  await ensureFreshStateBeforeWrite();
  const nowStamp = formatNowTimestamp();
  let grantedTotal = 0;

  recipients.forEach(({ pid, qty }) => {
    for (let i = 0; i < qty; i++) {
      const crateItem = createCrateInventoryItem('crate_rare', source, nowStamp, {
        tier,
        name,
        desc: `Własna pula (${totalPct}%): ${poolDesc}`,
        customPool: cleanPool
      });
      grantInventoryItemToMember(pid, crateItem);
      grantedTotal += 1;
    }
  });

  await persistState();
  renderAdminInventoryManager();
  renderAll();
  showToast(`Rozdano ${grantedTotal}× „${name}” (${recipients.length} graczom)!`, 'success');
}

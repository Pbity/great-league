// ================= WSPÓLNE KOMPONENTY UI: TOASTY, MODALE, RANGI, AWATAR SVG =================
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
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
  if (!modal) return;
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

function getRankTierBadge(elo) {
  const val = Number(elo) || 1000;
  let tierIdx = RANK_TIERS.findIndex(t => val >= t.min);
  if (tierIdx === -1) tierIdx = RANK_TIERS.length - 1;
  const tier = RANK_TIERS[tierIdx];
  const nextTier = tierIdx > 0 ? RANK_TIERS[tierIdx - 1] : null;
  const tooltip = nextTier
    ? `Ranga: ${tier.name} • Do rangi ${nextTier.name} (${nextTier.min} PC) brakuje: ${(nextTier.min - val).toFixed(1)} PC`
    : `Najwyższa ranga w lidze (${tier.name} 1550+ PC)`;
  return `<span title="${tooltip}" class="text-[10px] px-1.5 py-0.5 rounded border cursor-help inline-flex items-center gap-1 ${tier.cls}"><span class="w-1.5 h-1.5 rounded-full ${tier.dot}"></span>${tier.name}</span>`;
}

// ================= WARSTWOWY AWATAR SVG (renderAvatarHtml) =================
function getMemberAvatarConfig(member) {
  const cfg = (member && member.avatarConfig && typeof member.avatarConfig === 'object') ? member.avatarConfig : {};
  const validPreset = AVATAR_PRESETS.some(p => p.id === cfg.presetId) ? cfg.presetId : 'character';
  const validBg = AVATAR_BG_STYLES.some(b => b.id === cfg.bgStyle) ? cfg.bgStyle : 'solid';
  return { presetId: validPreset, bgStyle: validBg };
}

function getAvatarBackgroundCss(member, bgStyleOverride = null) {
  const cfg = getMemberAvatarConfig(member);
  const styleId = bgStyleOverride || cfg.bgStyle || 'solid';
  const def = AVATAR_BG_STYLES.find(b => b.id === styleId);
  if (def && def.css) return def.css;
  return (member && member.color) ? member.color : '#6366f1';
}

function getMemberInitials(member) {
  const name = String(member?.name || '?').trim();
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase() || '?';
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

  if (frameKey === 'season_podium_2026' || frameKey === 'season_podium_2027') {
    const defYear = FRAME_DEFINITIONS[frameKey]?.year || '2027';
    const yr = escapeHtml(String(yearOverride || defYear));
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

function renderAvatarBaseSvg(member, presetId, radiusClass = 'rounded-full') {
  const memberId = member?.id || '';
  if (presetId === 'initials') {
    const ini = escapeHtml(getMemberInitials(member));
    return `<svg viewBox="0 0 64 64" class="w-full h-full ${radiusClass} overflow-hidden block" aria-hidden="true">
      <rect x="0" y="0" width="64" height="64" fill="rgba(9,9,11,0.18)" />
      <text x="32" y="40" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size="24" fill="#ffffff" stroke="#09090b" stroke-width="1" paint-order="stroke">${ini}</text>
    </svg>`;
  }

  if (presetId === 'character') {
    const loadout = typeof getEquippedAvatarLoadout === 'function' ? getEquippedAvatarLoadout(memberId) : { skin: null, shirt: null, pants: null };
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
    </svg>`;
  }

  const presetShapes = {
    knight: `<path d="M18 28 C18 15 24 10 32 10 C40 10 46 15 46 28 V46 C46 53 39 58 32 58 C25 58 18 53 18 46 Z" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.2"/><path d="M22 28 H42 V35 H22 Z" fill="#0f172a"/><path d="M32 10 V54" stroke="#64748b" stroke-width="1.6"/><path d="M26 31 H38" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/><path d="M27 10 L32 4 L37 10 Z" fill="#ef4444" stroke="#0f172a" stroke-width="1.5"/>`,
    mage: `<path d="M12 31 L32 7 L52 31 Z" fill="#4338ca" stroke="#0f172a" stroke-width="2.2" stroke-linejoin="round"/><ellipse cx="32" cy="31" rx="22" ry="5" fill="#312e81" stroke="#0f172a" stroke-width="2"/><circle cx="32" cy="43" r="12" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/><circle cx="28" cy="41" r="2" fill="#38bdf8"/><circle cx="36" cy="41" r="2" fill="#38bdf8"/><path d="M25 48 Q32 54 39 48" stroke="#94a3b8" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
    viking: `<path d="M14 24 C8 16 10 9 16 10 C14 14 16 19 21 21" fill="#fef3c7" stroke="#0f172a" stroke-width="2"/><path d="M50 24 C56 16 54 9 48 10 C50 14 48 19 43 21" fill="#fef3c7" stroke="#0f172a" stroke-width="2"/><path d="M19 30 C19 18 25 14 32 14 C39 14 45 18 45 30 Z" fill="#94a3b8" stroke="#0f172a" stroke-width="2.2"/><circle cx="32" cy="38" r="12" fill="#fed7aa" stroke="#0f172a" stroke-width="2"/><path d="M20 40 C20 53 26 58 32 58 C38 58 44 53 44 40 Q32 46 20 40 Z" fill="#c2410c" stroke="#0f172a" stroke-width="1.8"/><circle cx="28" cy="36" r="1.8" fill="#0f172a"/><circle cx="36" cy="36" r="1.8" fill="#0f172a"/>`,
    ninja: `<circle cx="32" cy="33" r="18" fill="#18181b" stroke="#09090b" stroke-width="2.2"/><rect x="17" y="25" width="30" height="10" rx="5" fill="#fde68a" stroke="#09090b" stroke-width="1.8"/><path d="M15 21 H49" stroke="#ef4444" stroke-width="3.6" stroke-linecap="round"/><circle cx="26.5" cy="30" r="2" fill="#09090b"/><circle cx="37.5" cy="30" r="2" fill="#09090b"/>`,
    cyber: `<rect x="16" y="16" width="32" height="34" rx="10" fill="#1e293b" stroke="#0f172a" stroke-width="2.2"/><rect x="14" y="25" width="36" height="10" rx="4" fill="#06b6d4" stroke="#0f172a" stroke-width="2"/><path d="M20 30 H44" stroke="#ecfeff" stroke-width="2" stroke-linecap="round"/><path d="M25 42 H39" stroke="#f43f5e" stroke-width="2.4" stroke-linecap="round"/><circle cx="32" cy="11" r="3" fill="#22d3ee" stroke="#0f172a" stroke-width="1.5"/>`,
    king: `<path d="M16 25 L13 11 L24 18 L32 9 L40 18 L51 11 L48 25 Z" fill="#fbbf24" stroke="#78350f" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="39" r="14" fill="#fde68a" stroke="#0f172a" stroke-width="2"/><circle cx="27" cy="37" r="2" fill="#0f172a"/><circle cx="37" cy="37" r="2" fill="#0f172a"/><path d="M26 44 Q32 48 38 44" stroke="#78350f" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
    robot: `<line x1="32" y1="8" x2="32" y2="16" stroke="#e2e8f0" stroke-width="2.5"/><circle cx="32" cy="7" r="3" fill="#facc15" stroke="#0f172a" stroke-width="1.5"/><rect x="15" y="16" width="34" height="32" rx="8" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.2"/><rect x="21" y="24" width="8" height="8" rx="2" fill="#38bdf8" stroke="#0f172a" stroke-width="1.5"/><rect x="35" y="24" width="8" height="8" rx="2" fill="#38bdf8" stroke="#0f172a" stroke-width="1.5"/><rect x="23" y="38" width="18" height="4" rx="2" fill="#0f172a"/>`,
    astronaut: `<circle cx="32" cy="33" r="19" fill="#f8fafc" stroke="#0f172a" stroke-width="2.2"/><ellipse cx="32" cy="33" rx="13" ry="10" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/><path d="M23 29 Q28 25 35 27" stroke="#7dd3fc" stroke-width="2.2" fill="none" stroke-linecap="round"/><rect x="20" y="50" width="24" height="10" rx="4" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.8"/>`,
    pirate: `<path d="M12 24 Q32 9 52 24 L47 30 H17 Z" fill="#18181b" stroke="#09090b" stroke-width="2"/><circle cx="32" cy="20" r="3" fill="#f8fafc"/><circle cx="32" cy="40" r="13" fill="#fed7aa" stroke="#0f172a" stroke-width="2"/><line x1="19" y1="35" x2="45" y2="41" stroke="#09090b" stroke-width="2"/><circle cx="27" cy="38" r="3.6" fill="#09090b"/><circle cx="37" cy="38" r="1.9" fill="#09090b"/><path d="M27 46 Q32 49 37 45" stroke="#0f172a" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    fox: `<polygon points="15,13 26,25 14,32" fill="#f97316" stroke="#0f172a" stroke-width="2"/><polygon points="49,13 38,25 50,32" fill="#f97316" stroke="#0f172a" stroke-width="2"/><path d="M15 31 C15 20 23 18 32 18 C41 18 49 20 49 31 C49 44 39 52 32 54 C25 52 15 44 15 31 Z" fill="#f97316" stroke="#0f172a" stroke-width="2.2"/><path d="M18 36 Q32 42 46 36 C44 46 37 52 32 54 C27 52 20 46 18 36 Z" fill="#fff7ed"/><circle cx="26" cy="33" r="2.2" fill="#0f172a"/><circle cx="38" cy="33" r="2.2" fill="#0f172a"/><polygon points="29,43 35,43 32,47" fill="#0f172a"/>`,
    wolf: `<polygon points="16,12 27,23 15,31" fill="#64748b" stroke="#0f172a" stroke-width="2"/><polygon points="48,12 37,23 49,31" fill="#64748b" stroke="#0f172a" stroke-width="2"/><path d="M16 32 C16 20 23 18 32 18 C41 18 48 20 48 32 C48 44 40 53 32 55 C24 53 16 44 16 32 Z" fill="#64748b" stroke="#0f172a" stroke-width="2.2"/><path d="M21 37 Q32 40 43 37 C41 47 36 53 32 55 C28 53 23 47 21 37 Z" fill="#e2e8f0"/><circle cx="26" cy="33" r="2.3" fill="#facc15" stroke="#0f172a" stroke-width="1"/><circle cx="38" cy="33" r="2.3" fill="#facc15" stroke="#0f172a" stroke-width="1"/><polygon points="29,43 35,43 32,47" fill="#0f172a"/>`,
    cat: `<polygon points="16,14 27,24 16,32" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/><polygon points="48,14 37,24 48,32" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/><circle cx="32" cy="36" r="17" fill="#f8fafc" stroke="#0f172a" stroke-width="2.2"/><circle cx="26" cy="34" r="2.4" fill="#10b981"/><circle cx="38" cy="34" r="2.4" fill="#10b981"/><polygon points="30,40 34,40 32,43" fill="#f472b6"/><line x1="12" y1="39" x2="21" y2="40" stroke="#64748b" stroke-width="1.5"/><line x1="43" y1="40" x2="52" y2="39" stroke="#64748b" stroke-width="1.5"/>`,
    owl: `<circle cx="32" cy="35" r="18" fill="#a16207" stroke="#0f172a" stroke-width="2.2"/><circle cx="25" cy="32" r="7" fill="#fef3c7" stroke="#0f172a" stroke-width="1.8"/><circle cx="39" cy="32" r="7" fill="#fef3c7" stroke="#0f172a" stroke-width="1.8"/><circle cx="25" cy="32" r="3" fill="#0f172a"/><circle cx="39" cy="32" r="3" fill="#0f172a"/><polygon points="29,39 35,39 32,45" fill="#f59e0b" stroke="#0f172a" stroke-width="1.4"/>`
  };

  const inner = presetShapes[presetId] || presetShapes.knight;
  return `<svg viewBox="0 0 64 64" class="w-full h-full ${radiusClass} overflow-hidden block" aria-hidden="true">
    <rect x="0" y="0" width="64" height="64" fill="rgba(9,9,11,0.18)" />
    ${inner}
  </svg>`;
}

// Kompatybilny wrapper dla wywołań zwracających sam wewnętrzny SVG + overlay
function renderPlayerAvatarSvg(memberId, radiusClass = 'rounded-full', forcedFrameKey = null, yearOverride = '') {
  const member = (typeof getMemberMap === 'function' ? getMemberMap().get(String(memberId)) : null)
    || (appState?.members || []).find(m => String(m.id) === String(memberId))
    || { id: memberId, name: '?', color: '#6366f1' };
  const cfg = getMemberAvatarConfig(member);
  const baseSvg = renderAvatarBaseSvg(member, cfg.presetId, radiusClass);
  const activeMeta = forcedFrameKey === null
    ? (typeof getAvatarFrameRenderMeta === 'function' ? getAvatarFrameRenderMeta(member.id) : null)
    : null;
  const activeFrameKey = forcedFrameKey !== null ? forcedFrameKey : (activeMeta?.frameKey || '');
  const isSquare = String(radiusClass || '').includes('rounded-2xl') || String(radiusClass || '').includes('rounded-xl');
  const overlaySvg = renderFrameOverlaySvg(activeFrameKey, isSquare, yearOverride || activeMeta?.year || '');
  return `${baseSvg}${overlaySvg}`;
}

/**
 * Główna, warstwowa funkcja renderująca awatar używana w całej aplikacji (Tabela, Profil, 2v2, Ekwipunek, Archiwum).
 * @param {object|string} memberOrId
 * @param {object} options { size: 'xs'|'sm'|'md'|'lg'|'xl', shape: 'circle'|'square', showFrame: true, forcedFrameKey: null, yearOverride: '', extraClass: '', onClick: '', title: '', id: '' }
 */
function renderAvatarHtml(memberOrId, options = {}) {
  const member = (memberOrId && typeof memberOrId === 'object')
    ? memberOrId
    : ((typeof getMemberMap === 'function' ? getMemberMap().get(String(memberOrId)) : null)
      || (appState?.members || []).find(m => String(m.id) === String(memberOrId))
      || { id: String(memberOrId || ''), name: String(memberOrId || '?'), color: '#52525b' });

  const sizeMap = {
    xs: 'w-6 h-6',
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12',
    xl: 'w-20 h-20'
  };
  const sizeCls = sizeMap[options.size || 'sm'] || sizeMap.sm;
  const isSquare = options.shape === 'square';
  const radiusCls = isSquare ? 'rounded-2xl' : 'rounded-full';
  const showFrame = options.showFrame !== false;

  let frameKey = '';
  let frameCss = '';
  let frameYear = options.yearOverride || '';
  let frameTitle = '';

  if (showFrame) {
    if (options.forcedFrameKey) {
      const def = FRAME_DEFINITIONS[options.forcedFrameKey] || {};
      frameKey = options.forcedFrameKey;
      frameCss = def.styleClass || 'frame-amber';
      frameYear = frameYear || def.year || '';
      frameTitle = def.name || '';
    } else if (member.id && typeof getAvatarFrameRenderMeta === 'function') {
      const meta = getAvatarFrameRenderMeta(member.id);
      if (meta) {
        frameKey = meta.frameKey || '';
        frameCss = meta.cssClasses || '';
        frameYear = frameYear || meta.year || '';
        frameTitle = meta.badgeTitle || '';
      }
    }
  }

  const bgCss = getAvatarBackgroundCss(member, options.bgStyleOverride || null);
  const cfg = getMemberAvatarConfig(member);
  const presetToUse = options.presetOverride || cfg.presetId;
  const baseSvg = renderAvatarBaseSvg(member, presetToUse, radiusCls);
  const overlaySvg = showFrame ? renderFrameOverlaySvg(frameKey, isSquare, frameYear) : '';

  const idAttr = options.id ? ` id="${escapeHtml(options.id)}"` : '';
  const clickAttr = options.onClick ? ` onclick="${options.onClick}"` : '';
  const titleText = options.title || frameTitle || member.name || '';
  const titleAttr = titleText ? ` title="${escapeHtml(titleText)}"` : '';
  const extraCls = options.extraClass ? ` ${options.extraClass}` : '';

  return `<span${idAttr}${clickAttr}${titleAttr} class="cw-avatar-shell relative ${sizeCls} ${radiusCls} inline-flex items-center justify-center shrink-0 shadow ${frameCss}${extraCls}" style="background:${bgCss}">${baseSvg}${overlaySvg}</span>`;
}

// ================= MODALE / DRAWERY UI (DODAWANIE MECZU & PANEL KRUPIERA AI) =================
function openAddEventModal() {
  const modal = document.getElementById('addEventModal');
  if (!modal) return;
  const dateEl = document.getElementById('evDate');
  if (dateEl && !dateEl.value) dateEl.value = new Date().toISOString().split('T')[0];
  if (typeof populateEventOrganizerSelect === 'function') populateEventOrganizerSelect();
  if (typeof updateModeToggleButtonsUI === 'function') updateModeToggleButtonsUI(document.getElementById('evMode')?.value || 'VERSUS');
  if (typeof renderParticipantsSelector === 'function') renderParticipantsSelector();
  if (typeof recalculatePreview === 'function') recalculatePreview();
  modal.classList.remove('hidden');
}

function closeAddEventModal() {
  document.getElementById('addEventModal')?.classList.add('hidden');
}

function toggleBetCreatorPanel(forceOpen = null) {
  const panel = document.getElementById('betCreatorPanel');
  const btn = document.getElementById('toggleBetCreatorBtn');
  if (!panel) return;
  const shouldShow = forceOpen !== null ? Boolean(forceOpen) : panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !shouldShow);
  if (btn) {
    btn.textContent = shouldShow ? '✕ Ukryj kreator' : '+ Nowy zakład';
  }
}

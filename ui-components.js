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

async function copyTextToClipboard(text, successMsg = 'Skopiowano do schowka!') {
  const val = String(text ?? '');
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(val);
      showToast(successMsg, 'success');
      return;
    } catch (e) {}
  }
  const ta = document.createElement('textarea');
  ta.value = val;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    const ok = document.execCommand('copy');
    if (ok) showToast(successMsg, 'success');
    else showToast('Nie udało się skopiować tekstu.', 'error');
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

  const jerseyInitialsMarkup = presetId === 'initials'
    ? `<text x="32" y="39.2" text-anchor="middle" font-family="Inter, sans-serif" font-weight="900" font-size="10.5" fill="#ffffff" stroke="#09090b" stroke-width="2.2" paint-order="stroke">${escapeHtml(getMemberInitials(member))}</text>`
    : '';

  // Wspólny tułów: KAŻDA postać nosi założoną Koszulkę, Spodnie oraz Kolor skóry na dłoniach
  const bodyMarkup = `
    <circle cx="14.5" cy="40.5" r="3.4" fill="${skinCol}" stroke="#18181b" stroke-width="1.6" />
    <circle cx="49.5" cy="40.5" r="3.4" fill="${skinCol}" stroke="#18181b" stroke-width="1.6" />
    <path d="M21 43 H43 V59.5 C43 60.8 41.8 61.5 40.5 61.5 H35.5 C34.2 61.5 33.4 60.6 33.4 59.3 V51 H30.6 V59.3 C30.6 60.6 29.8 61.5 28.5 61.5 H23.5 C22.2 61.5 21 60.8 21 59.5 Z" fill="${pantsCol}" stroke="#18181b" stroke-width="1.8" stroke-linejoin="round" />
    <path d="M21 28.5 C21 26.8 22.8 26 25 26 H39 C41.2 26 43 26.8 43 28.5 L49 36.5 L44.2 39.5 L42.5 36.2 V44.5 H21.5 V36.2 L19.8 39.5 L15 36.5 Z" fill="${shirtCol}" stroke="#18181b" stroke-width="1.8" stroke-linejoin="round" />
    ${stripesMarkup}
    ${jerseyInitialsMarkup}
  `;

  // Głowa / nakrycie głowy dopasowane nad tułowiem (centrum ok. y=16.5)
  const headShapes = {
    character: `
      <circle cx="32" cy="16.5" r="9.2" fill="${skinCol}" stroke="#18181b" stroke-width="1.9" />
      <circle cx="28.8" cy="16.2" r="1.25" fill="#18181b" />
      <circle cx="35.2" cy="16.2" r="1.25" fill="#18181b" />
    `,
    initials: `
      <circle cx="32" cy="16.5" r="9.2" fill="${skinCol}" stroke="#18181b" stroke-width="1.9" />
      <circle cx="28.8" cy="16.2" r="1.25" fill="#18181b" />
      <circle cx="35.2" cy="16.2" r="1.25" fill="#18181b" />
    `,
    knight: `
      <path d="M29 8 L32 3 L35 8 Z" fill="#ef4444" stroke="#0f172a" stroke-width="1.3" />
      <path d="M22.5 16 C22.5 10 26.5 7 32 7 C37.5 7 41.5 10 41.5 16 V23 C41.5 25.5 37.5 26.5 32 26.5 C26.5 26.5 22.5 25.5 22.5 23 Z" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.8" />
      <rect x="25" y="14.5" width="14" height="4.2" rx="1.2" fill="#0f172a" />
      <path d="M27.5 16.6 H36.5" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" />
    `,
    mage: `
      <circle cx="32" cy="18.2" r="8.2" fill="${skinCol}" stroke="#18181b" stroke-width="1.8" />
      <path d="M25.5 20.5 Q32 28.5 38.5 20.5 Q32 23 25.5 20.5 Z" fill="#e2e8f0" stroke="#475569" stroke-width="1.1" />
      <circle cx="29" cy="17.5" r="1.3" fill="#38bdf8" />
      <circle cx="35" cy="17.5" r="1.3" fill="#38bdf8" />
      <path d="M19.5 13.5 L32 2.2 L44.5 13.5 Z" fill="#4338ca" stroke="#0f172a" stroke-width="1.7" stroke-linejoin="round" />
      <ellipse cx="32" cy="13.5" rx="13.5" ry="2.8" fill="#312e81" stroke="#0f172a" stroke-width="1.5" />
    `,
    viking: `
      <path d="M22 13 C17.5 9.5 18.5 5 22.5 5.5 C21 8 22.5 10.5 25.5 11.5" fill="#fef3c7" stroke="#0f172a" stroke-width="1.5" />
      <path d="M42 13 C46.5 9.5 45.5 5 41.5 5.5 C43 8 41.5 10.5 38.5 11.5" fill="#fef3c7" stroke="#0f172a" stroke-width="1.5" />
      <circle cx="32" cy="17.5" r="8.6" fill="${skinCol}" stroke="#18181b" stroke-width="1.8" />
      <path d="M24 19.5 C24 25.5 28 27.5 32 27.5 C36 27.5 40 25.5 40 19.5 Q32 22.5 24 19.5 Z" fill="#c2410c" stroke="#0f172a" stroke-width="1.3" />
      <path d="M23.5 15 C23.5 9.5 27 7.5 32 7.5 C37 7.5 40.5 9.5 40.5 15 Z" fill="#94a3b8" stroke="#0f172a" stroke-width="1.7" />
      <circle cx="29" cy="17.4" r="1.25" fill="#18181b" />
      <circle cx="35" cy="17.4" r="1.25" fill="#18181b" />
    `,
    ninja: `
      <circle cx="32" cy="16.5" r="9.4" fill="#18181b" stroke="#09090b" stroke-width="1.8" />
      <rect x="24.5" y="13.2" width="15" height="5.4" rx="2.6" fill="${skinCol}" stroke="#09090b" stroke-width="1.2" />
      <path d="M22.8 11.4 H41.2" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round" />
      <circle cx="28.8" cy="15.9" r="1.3" fill="#09090b" />
      <circle cx="35.2" cy="15.9" r="1.3" fill="#09090b" />
    `,
    cyber: `
      <line x1="32" y1="3.5" x2="32" y2="7.5" stroke="#22d3ee" stroke-width="1.8" />
      <circle cx="32" cy="3.5" r="1.9" fill="#22d3ee" stroke="#0f172a" stroke-width="1" />
      <circle cx="32" cy="16.5" r="9.2" fill="${skinCol}" stroke="#18181b" stroke-width="1.9" />
      <rect x="22" y="13" width="20" height="5.8" rx="2.5" fill="#06b6d4" stroke="#0f172a" stroke-width="1.6" />
      <path d="M25.5 15.9 H38.5" stroke="#ecfeff" stroke-width="1.6" stroke-linecap="round" />
    `,
    king: `
      <circle cx="32" cy="17.8" r="8.6" fill="${skinCol}" stroke="#18181b" stroke-width="1.8" />
      <circle cx="29" cy="17.6" r="1.25" fill="#18181b" />
      <circle cx="35" cy="17.6" r="1.25" fill="#18181b" />
      <path d="M23.5 11.5 L21.5 4.2 L27.5 8 L32 3 L36.5 8 L42.5 4.2 L40.5 11.5 Z" fill="#fbbf24" stroke="#78350f" stroke-width="1.5" stroke-linejoin="round" />
    `,
    robot: `
      <line x1="32" y1="3.5" x2="32" y2="8" stroke="#e2e8f0" stroke-width="1.8" />
      <circle cx="32" cy="3.5" r="2" fill="#facc15" stroke="#0f172a" stroke-width="1.1" />
      <rect x="22" y="8" width="20" height="17" rx="4.5" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.8" />
      <rect x="25.2" y="12.5" width="4.8" height="4.5" rx="1.2" fill="#38bdf8" stroke="#0f172a" stroke-width="1.1" />
      <rect x="34" y="12.5" width="4.8" height="4.5" rx="1.2" fill="#38bdf8" stroke="#0f172a" stroke-width="1.1" />
      <rect x="27" y="20" width="10" height="2.2" rx="1" fill="#0f172a" />
    `,
    astronaut: `
      <circle cx="32" cy="16.2" r="10.2" fill="#f8fafc" stroke="#0f172a" stroke-width="1.9" />
      <ellipse cx="32" cy="16.5" rx="7.2" ry="5.5" fill="#0f172a" stroke="#38bdf8" stroke-width="1.6" />
      <path d="M27.2 14.3 Q30 12.2 34 13.3" stroke="#7dd3fc" stroke-width="1.6" fill="none" stroke-linecap="round" />
    `,
    pirate: `
      <circle cx="32" cy="17.8" r="8.5" fill="${skinCol}" stroke="#18181b" stroke-width="1.8" />
      <path d="M20.5 12 Q32 3.2 43.5 12 L40.5 14.5 H23.5 Z" fill="#18181b" stroke="#09090b" stroke-width="1.5" />
      <circle cx="32" cy="9.6" r="1.6" fill="#f8fafc" />
      <line x1="24" y1="15.8" x2="40" y2="18.8" stroke="#09090b" stroke-width="1.4" />
      <circle cx="28.6" cy="17.4" r="2.3" fill="#09090b" />
      <circle cx="35.3" cy="17.6" r="1.25" fill="#18181b" />
    `,
    fox: `
      <polygon points="22.5,6.5 28.5,12.5 22,15.5" fill="#f97316" stroke="#0f172a" stroke-width="1.5" />
      <polygon points="41.5,6.5 35.5,12.5 42,15.5" fill="#f97316" stroke="#0f172a" stroke-width="1.5" />
      <path d="M22.5 16 C22.5 10.5 26.8 9 32 9 C37.2 9 41.5 10.5 41.5 16 C41.5 22.5 36.5 26 32 26.8 C27.5 26 22.5 22.5 22.5 16 Z" fill="#f97316" stroke="#0f172a" stroke-width="1.7" />
      <path d="M24 18.5 Q32 21.8 40 18.5 C39 23.2 35.2 26 32 26.8 C28.8 26 25 23.2 24 18.5 Z" fill="#fff7ed" />
      <circle cx="28.6" cy="16.4" r="1.35" fill="#0f172a" />
      <circle cx="35.4" cy="16.4" r="1.35" fill="#0f172a" />
      <polygon points="30.3,21.5 33.7,21.5 32,23.6" fill="#0f172a" />
    `,
    wolf: `
      <polygon points="23,6 28.5,12 22.2,15" fill="#64748b" stroke="#0f172a" stroke-width="1.5" />
      <polygon points="41,6 35.5,12 41.8,15" fill="#64748b" stroke="#0f172a" stroke-width="1.5" />
      <path d="M22.8 16.2 C22.8 10.5 26.8 9 32 9 C37.2 9 41.2 10.5 41.2 16.2 C41.2 22.5 36.5 26 32 26.8 C27.5 26 22.8 22.5 22.8 16.2 Z" fill="#64748b" stroke="#0f172a" stroke-width="1.7" />
      <path d="M25.5 19 Q32 20.8 38.5 19 C37.5 23.5 34.8 26 32 26.8 C29.2 26 26.5 23.5 25.5 19 Z" fill="#e2e8f0" />
      <circle cx="28.6" cy="16.4" r="1.4" fill="#facc15" stroke="#0f172a" stroke-width="0.7" />
      <circle cx="35.4" cy="16.4" r="1.4" fill="#facc15" stroke="#0f172a" stroke-width="0.7" />
      <polygon points="30.4,21.5 33.6,21.5 32,23.6" fill="#0f172a" />
    `,
    cat: `
      <polygon points="22.8,6.8 28.5,12.2 22.4,15.5" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.5" />
      <polygon points="41.2,6.8 35.5,12.2 41.6,15.5" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.5" />
      <circle cx="32" cy="17.2" r="9.2" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8" />
      <circle cx="28.6" cy="16.4" r="1.45" fill="#10b981" />
      <circle cx="35.4" cy="16.4" r="1.45" fill="#10b981" />
      <polygon points="30.6,19.8 33.4,19.8 32,21.6" fill="#f472b6" />
      <line x1="20.5" y1="19.5" x2="25.2" y2="20" stroke="#64748b" stroke-width="1.1" />
      <line x1="38.8" y1="20" x2="43.5" y2="19.5" stroke="#64748b" stroke-width="1.1" />
    `,
    owl: `
      <circle cx="32" cy="16.8" r="9.4" fill="#a16207" stroke="#0f172a" stroke-width="1.8" />
      <circle cx="28.2" cy="15.6" r="3.6" fill="#fef3c7" stroke="#0f172a" stroke-width="1.3" />
      <circle cx="35.8" cy="15.6" r="3.6" fill="#fef3c7" stroke="#0f172a" stroke-width="1.3" />
      <circle cx="28.2" cy="15.6" r="1.6" fill="#0f172a" />
      <circle cx="35.8" cy="15.6" r="1.6" fill="#0f172a" />
      <polygon points="30.4,19.2 33.6,19.2 32,22.2" fill="#f59e0b" stroke="#0f172a" stroke-width="1" />
    `
  };

  const headMarkup = headShapes[presetId] || headShapes.character;
  return `<svg viewBox="0 0 64 64" class="w-full h-full ${radiusClass} overflow-hidden block" aria-hidden="true">
    <rect x="0" y="0" width="64" height="64" fill="rgba(9,9,11,0.22)" />
    ${bodyMarkup}
    ${headMarkup}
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

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';
import { processPortrait } from './portrait.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');

const FONT_REGULAR_PATH = path.join(
  ROOT_DIR,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const FONT_BOLD_PATH = path.join(
  ROOT_DIR,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
);

const PIXEL_FONT_5X7 = {
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001']
};

const FALLBACK_ICON_PATHS = {
  java: 'M8.851 18.56s-.917.534.653.714c1.902.218 2.874.187 4.969-.211 0 0 .552.346 1.321.646-4.699 2.013-10.633-.118-6.943-1.149M8.276 15.933s-1.028.761.542.924c2.032.209 3.636.227 6.413-.308 0 0 .384.389.987.602-5.679 1.661-12.007.13-7.942-1.218M13.116 11.475c1.158 1.333-.304 2.533-.304 2.533s2.939-1.518 1.589-3.418c-1.261-1.772-2.228-2.652 3.007-5.688 0-.001-8.216 2.051-4.292 6.573M19.33 20.504s.679.559-.747.991c-2.712.822-11.288 1.069-13.669.033-.856-.373.75-.89 1.254-.998.527-.114.828-.093.828-.093-.953-.671-6.156 1.317-2.643 1.887 9.58 1.553 17.462-.7 14.977-1.82M9.292 13.21s-4.362 1.036-1.544 1.412c1.189.159 3.561.123 5.77-.062 1.806-.152 3.618-.477 3.618-.477s-.637.272-1.098.587c-4.429 1.165-12.986.623-10.522-.568 2.082-1.006 3.776-.892 3.776-.892M17.116 17.584c4.503-2.34 2.421-4.589.968-4.285-.355.074-.515.138-.515.138s.132-.207.385-.297c2.875-1.011 5.086 2.981-.928 4.562 0-.001.07-.062.09-.118M14.401 0s2.494 2.494-2.365 6.33c-3.896 3.077-.888 4.832-.001 6.836-2.274-2.053-3.943-3.858-2.824-5.539 1.644-2.469 6.197-3.665 5.19-7.627M9.734 23.924c4.322.277 10.959-.153 11.116-2.198 0 0-.302.775-3.572 1.391-3.688.694-8.239.613-10.937.168 0-.001.553.457 3.393.639',
  vscode: 'M23.15 2.587L18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z',
  linkedin: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  email: 'M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z',
  resume: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z'
};

function formatDays(n) {
  return `${n} ${n === 1 ? 'day' : 'days'}`;
}

function esc(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function getSimpleIconPath(slug) {
  if (FALLBACK_ICON_PATHS[slug]) {
    return FALLBACK_ICON_PATHS[slug];
  }
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
  const icon = simpleIcons[key];
  if (icon && icon.path) {
    return icon.path;
  }
  return simpleIcons.siGithub.path;
}

function getPortraitPalette(mode) {
  if (mode === 'dark') {
    return ['#2E0E10', '#4A0D11', '#6E0F14', '#9A1218', '#C8141A', '#E1141A', '#FF5A5E'];
  }
  return ['#4F0408', '#7A080C', '#9A0B10', '#C41016', '#E1141A', '#F08A80', '#F7C6BF'];
}

function buildFontCss(fontRegularB64, fontBoldB64) {
  return `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url('data:font/woff2;base64,${fontRegularB64}') format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url('data:font/woff2;base64,${fontBoldB64}') format('woff2');
}
text {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
    opacity: 1 !important;
    transform: none !important;
  }
}`;
}

function wrapSvg(width, height, theme, fontCss, extraCss, body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
${fontCss}
${extraCss}
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1"/>
${body}
</svg>
`;
}

// 1. HERO HEADER (1280x420)
function renderHero(config, theme, mode, portraitGrid, fontCss) {
  const width = 1280;
  const height = 420;
  const palette = getPortraitPalette(mode);
  const sq = theme.squares;

  const extraCss = `
@keyframes twinkle {
  0%, 100% { opacity: 0.12; }
  5% { opacity: 0.9; }
  12%, 85% { opacity: 0.12; }
}
@keyframes colReveal {
  0%, 4% { opacity: 0; transform: scale(0.45); }
  14%, 83.33% { opacity: 1; transform: scale(1); }
  94%, 100% { opacity: 0; transform: scale(0.45); }
}
@keyframes letterReveal {
  0%, 9% { opacity: 0; transform: translateY(6px); }
  18%, 83.33% { opacity: 1; transform: translateY(0); }
  93%, 100% { opacity: 0; transform: translateY(-4px); }
}
@keyframes lightSweep {
  0%, 20% { opacity: 0; transform: translateX(-160px); }
  25% { opacity: 0.45; }
  32% { opacity: 0; transform: translateX(820px); }
  100% { opacity: 0; transform: translateX(820px); }
}
@keyframes metaReveal {
  0%, 18% { opacity: 0; transform: translateY(8px); }
  25%, 83.33% { opacity: 1; transform: translateY(0); }
  92%, 100% { opacity: 0; transform: translateY(4px); }
}
.twinkle { animation: twinkle 12s ease-in-out infinite; }
.pcol { animation: colReveal 12s ease-out infinite; transform-box: fill-box; transform-origin: center; }
.lcell { animation: letterReveal 12s ease-out infinite; }
.sweep { animation: lightSweep 12s ease-in-out infinite; }
.meta { animation: metaReveal 12s ease-out infinite; }
`;

  const parts = [];

  // Subtle background ambient grid squares
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 38; col++) {
      if ((row * 17 + col * 31) % 11 !== 0) continue;
      const x = 36 + col * 32;
      const y = 24 + row * 32;
      const delay = (((col + row) % 7) * 0.11).toFixed(2);
      parts.push(
        `<rect class="twinkle" x="${x}" y="${y}" width="10" height="10" rx="2" fill="${sq[1]}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  // Portrait frame (left side)
  const pX = 52;
  const pY = 50;
  const cellPitch = 8;
  const cellSize = 6.6;
  parts.push(
    `<rect x="${pX - 12}" y="${pY - 12}" width="${40 * cellPitch + 24}" height="${40 * cellPitch + 24}" rx="10" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1"/>`
  );

  for (let x = 0; x < 40; x++) {
    const colDelay = (x * 0.032).toFixed(3);
    const colRects = [];
    for (let y = 0; y < 40; y++) {
      const level = portraitGrid[y][x];
      if (level === null) continue;
      const rx = pX + x * cellPitch;
      const ry = pY + y * cellPitch;
      colRects.push(
        `<rect x="${rx}" y="${ry}" width="${cellSize}" height="${cellSize}" rx="1.6" fill="${palette[level]}"/>`
      );
    }
    if (colRects.length > 0) {
      parts.push(`<g class="pcol" style="animation-delay:${colDelay}s">${colRects.join('')}</g>`);
    }
  }

  // Right side: VAIBHAV in 5x7 pixel font
  const nameText = config.personal.animatedName.toUpperCase();
  const baseX = 436;
  const baseY = 82;
  const pitch = 18;
  const pxSize = 14.5;

  parts.push(`<defs><clipPath id="hero-name-clip"><rect x="${baseX}" y="${baseY}" width="790" height="140"/></clipPath></defs>`);

  let cursorCol = 0;
  for (let i = 0; i < nameText.length; i++) {
    const ch = nameText[i];
    const glyph = PIXEL_FONT_5X7[ch];
    if (!glyph) {
      cursorCol += 4;
      continue;
    }
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] === '1') {
          const x = baseX + (cursorCol + c) * pitch;
          const y = baseY + r * pitch;
          const color = r < 2 ? sq[4] : r < 5 ? sq[3] : sq[2];
          const delay = ((cursorCol + c) * 0.026 + r * 0.015).toFixed(3);
          parts.push(
            `<rect class="lcell" x="${x}" y="${y}" width="${pxSize}" height="${pxSize}" rx="3" fill="${color}" style="animation-delay:${delay}s"/>`
          );
        }
      }
    }
    cursorCol += 6;
  }

  // Subtle red light sweep across VAIBHAV
  parts.push(
    `<g clip-path="url(#hero-name-clip)"><rect class="sweep" x="${baseX}" y="${baseY - 10}" width="110" height="160" fill="${sq[4]}" opacity="0" transform="skewX(-18)"/></g>`
  );

  // Role, Location, Username (larger, higher contrast; unnecessary telemetry line removed)
  const roleColor = mode === 'dark' ? sq[4] : sq[3];
  const locColor = mode === 'dark' ? '#D6BEBA' : '#4E3633';
  parts.push(
    `<g class="meta">
      <text x="${baseX}" y="262" font-size="25" font-weight="700" fill="${theme.textPrimary}">${esc(config.personal.name)}</text>
      <text x="${baseX}" y="300" font-size="19" font-weight="700" fill="${roleColor}">${esc(config.personal.role)}</text>
      <rect x="${baseX}" y="328" width="13" height="13" rx="2.5" fill="${sq[3]}"/>
      <text x="${baseX + 23}" y="340" font-size="16" font-weight="400" fill="${locColor}">${esc(config.personal.location)}  ·  @${esc(config.personal.username)}</text>
    </g>`
  );

  return wrapSvg(
    width,
    height,
    theme,
    fontCss,
    extraCss,
    parts.join('\n  '),
    `${config.personal.name} — Animated Red Contribution Hero`
  );
}

// 2. ABOUT ME — git log --graph terminal card (1280x380)
function renderAbout(config, theme, fontCss) {
  const width = 1280;
  const height = 380;
  const sq = theme.squares;

  const extraCss = `
@keyframes logRow {
  0%, 3% { opacity: 0; transform: translateX(-10px); }
  10%, 83.33% { opacity: 1; transform: translateX(0); }
  92%, 100% { opacity: 0; transform: translateX(6px); }
}
@keyframes blinkCursor {
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0; }
}
.log-row { animation: logRow 12s ease-out infinite; }
.cursor { animation: blinkCursor 1s step-end infinite; }
`;

  const parts = [];
  // Terminal header bar
  parts.push(`<rect x="1" y="1" width="${width - 2}" height="42" rx="11" fill="${sq[0]}"/>`);
  parts.push(`<rect x="1" y="30" width="${width - 2}" height="13" fill="${sq[0]}"/>`);
  parts.push(`<line x1="1" y1="43" x2="${width - 1}" y2="43" stroke="${theme.border}" stroke-width="1"/>`);

  // Traffic dots (red shades)
  parts.push(`<circle cx="26" cy="22" r="5.5" fill="${sq[3]}"/>`);
  parts.push(`<circle cx="46" cy="22" r="5.5" fill="${sq[2]}"/>`);
  parts.push(`<circle cx="66" cy="22" r="5.5" fill="${sq[1]}"/>`);
  parts.push(
    `<text x="92" y="27" font-size="13" font-weight="700" fill="${theme.textPrimary}">bash — git log --graph --oneline</text>`
  );
  parts.push(
    `<text x="${width - 28}" y="27" font-size="12" text-anchor="end" fill="${theme.textSecondary}">SECTION 02 · ABOUT ME</text>`
  );

  // Branch vertical line
  const lineX = 44;
  const startY = 82;
  const rowStep = 40;
  const lastY = startY + (config.about.length - 1) * rowStep;
  parts.push(`<line x1="${lineX}" y1="${startY}" x2="${lineX}" y2="${lastY}" stroke="${sq[2]}" stroke-width="2.5"/>`);

  config.about.forEach((entry, idx) => {
    const y = startY + idx * rowStep;
    const delay = (idx * 0.14).toFixed(2);
    const dotFill = idx === 0 ? sq[4] : sq[3];
    const hashX = 68;
    let msgX = 154;

    let refBadge = '';
    if (entry.ref) {
      refBadge = `
        <rect x="148" y="${y - 16}" width="124" height="22" rx="4" fill="${sq[1]}" stroke="${sq[3]}" stroke-width="1"/>
        <text x="157" y="${y}" font-size="13" font-weight="700" fill="${sq[4]}">${esc(entry.ref)}</text>
      `;
      msgX = 284;
    }

    parts.push(`<g class="log-row" style="animation-delay:${delay}s">
      <circle cx="${lineX}" cy="${y - 5}" r="6" fill="${dotFill}" stroke="${theme.bg}" stroke-width="2"/>
      <text x="${hashX}" y="${y}" font-size="14.5" font-weight="700" fill="${sq[3]}">${esc(entry.hash)}</text>
      ${refBadge}
      <text x="${msgX}" y="${y}" font-size="15.5" fill="${theme.textPrimary}">${esc(entry.message)}</text>
    </g>`);
  });

  // Bottom prompt
  parts.push(
    `<text x="36" y="${height - 20}" font-size="14" fill="${theme.textSecondary}">$ <tspan fill="${sq[3]}">git status</tspan> · clean working tree</text>`
  );
  parts.push(`<rect class="cursor" x="330" y="${height - 33}" width="8" height="16" rx="1.5" fill="${sq[3]}"/>`);

  return wrapSvg(width, height, theme, fontCss, extraCss, parts.join('\n  '), 'About Me — Git Log Graph');
}

// 3. TECH STACK — 16 animated square tiles (8x2) + Core Concepts (1280x390)
function renderTechStack(config, theme, mode, fontCss) {
  const width = 1280;
  const height = 390;
  const sq = theme.squares;

  const extraCss = `
@keyframes flipTile {
  0%, 2% { opacity: 0; transform: scaleX(0); }
  12%, 83.33% { opacity: 1; transform: scaleX(1); }
  93%, 100% { opacity: 0; transform: scaleX(0); }
}
@keyframes pillIn {
  0%, 4% { opacity: 0; transform: translateY(6px); }
  14%, 83.33% { opacity: 1; transform: translateY(0); }
  93%, 100% { opacity: 0; transform: translateY(6px); }
}
.tile { animation: flipTile 12s cubic-bezier(0.22, 1, 0.36, 1) infinite; transform-box: fill-box; transform-origin: center; }
.pill { animation: pillIn 12s ease-out infinite; }
`;

  const parts = [];
  parts.push(`<rect x="28" y="25" width="13" height="13" rx="2.5" fill="${sq[3]}"/>`);
  parts.push(`<text x="50" y="37" font-size="17" font-weight="700" fill="${theme.textPrimary}">LANGUAGES &amp; TECHNOLOGIES</text>`);
  parts.push(`<text x="${width - 28}" y="37" font-size="13.5" text-anchor="end" fill="${theme.textSecondary}">SECTION 03 · 16 STACK TILES</text>`);

  const cols = 8;
  const tileW = 136;
  const tileH = 104;
  const gapX = 19;
  const gapY = 16;
  const startX = 28;
  const startY = 62;
  const logoFill = mode === 'dark' ? sq[4] : sq[3];

  config.techStack.forEach((tech, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (idx * 0.08).toFixed(2);
    const iconPath = getSimpleIconPath(tech.slug);

    parts.push(`<g class="tile" style="animation-delay:${delay}s">
      <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${sq[0]}" stroke="${theme.border}" stroke-width="1"/>
      <rect x="${x + 10}" y="${y + 10}" width="6" height="6" rx="1.5" fill="${sq[3]}"/>
      <g transform="translate(${x + tileW / 2 - 20}, ${y + 20}) scale(1.66)">
        <path d="${iconPath}" fill="${logoFill}"/>
      </g>
      <text x="${x + tileW / 2}" y="${y + 87}" font-size="14" font-weight="700" text-anchor="middle" fill="${theme.textPrimary}">${esc(tech.name)}</text>
    </g>`);
  });

  // Core Concepts compact bar
  const barY = 308;
  parts.push(`<line x1="28" y1="${barY}" x2="${width - 28}" y2="${barY}" stroke="${theme.border}" stroke-width="1"/>`);
  parts.push(`<text x="28" y="${barY + 39}" font-size="14" font-weight="700" fill="${theme.textSecondary}">CORE CONCEPTS</text>`);

  let pillX = 178;
  config.coreConcepts.forEach((concept, idx) => {
    const pillW = concept.length * 10.2 + 34;
    const delay = (0.7 + idx * 0.08).toFixed(2);
    parts.push(`<g class="pill" style="animation-delay:${delay}s">
      <rect x="${pillX}" y="${barY + 17}" width="${pillW}" height="34" rx="6" fill="${sq[1]}" stroke="${sq[2]}" stroke-width="1"/>
      <text x="${pillX + pillW / 2}" y="${barY + 39}" font-size="14" font-weight="700" text-anchor="middle" fill="${theme.textPrimary}">${esc(concept)}</text>
    </g>`);
    pillX += pillW + 12;
  });

  return wrapSvg(width, height, theme, fontCss, extraCss, parts.join('\n  '), 'Tech Stack & Core Concepts');
}

// 4A. GITHUB STATS LEFT — Towers of contribution blocks (628x340)
function renderStatsOverview(data, theme, fontCss) {
  const width = 628;
  const height = 340;
  const sq = theme.squares;

  const extraCss = `
@keyframes blockDrop {
  0%, 3% { opacity: 0; transform: translateY(-28px); }
  14%, 83.33% { opacity: 1; transform: translateY(0); }
  93%, 100% { opacity: 0; transform: translateY(12px); }
}
@keyframes numFade {
  0%, 10% { opacity: 0; }
  20%, 83.33% { opacity: 1; }
  93%, 100% { opacity: 0; }
}
.blk { animation: blockDrop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
.num { animation: numFade 12s ease-out infinite; }
`;

  const items = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'Pull Reqs', value: data.stats.pullRequests },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repositories }
  ];

  const maxLog = Math.max(...items.map((i) => Math.log10(i.value + 1)), 1);
  const maxBlocks = 8;

  const parts = [];
  parts.push(`<rect x="24" y="24" width="12" height="12" rx="2.5" fill="${sq[3]}"/>`);
  parts.push(`<text x="44" y="35" font-size="15" font-weight="700" fill="${theme.textPrimary}">GITHUB ACTIVITY</text>`);
  if (data.isSample) {
    parts.push(`<rect x="${width - 122}" y="20" width="98" height="22" rx="5" fill="${sq[1]}" stroke="${sq[3]}" stroke-width="1"/>`);
    parts.push(`<text x="${width - 73}" y="35" font-size="11" font-weight="700" text-anchor="middle" fill="${sq[4]}">Sample data</text>`);
  } else {
    parts.push(`<text x="${width - 24}" y="35" font-size="11.5" text-anchor="end" fill="${theme.textSecondary}">LOG-SCALED TOWERS</text>`);
  }

  const colWidth = 104;
  const startX = 54;
  const baseY = 278;
  const blockW = 46;
  const blockH = 18;
  const blockGap = 4;

  items.forEach((item, colIdx) => {
    const cx = startX + colIdx * colWidth + blockW / 2;
    const bx = startX + colIdx * colWidth;
    const ratio = Math.log10(item.value + 1) / maxLog;
    const blocks = Math.max(1, Math.round(ratio * maxBlocks));

    for (let b = 0; b < blocks; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, Math.max(1, Math.ceil(((b + 1) / maxBlocks) * 4)));
      const delay = (colIdx * 0.16 + b * 0.08).toFixed(2);
      parts.push(
        `<rect class="blk" x="${bx}" y="${by}" width="${blockW}" height="${blockH}" rx="4" fill="${sq[shadeIdx]}" style="animation-delay:${delay}s"/>`
      );
    }

    const topY = baseY - blocks * (blockH + blockGap) - 10;
    parts.push(
      `<text class="num" x="${cx}" y="${topY}" font-size="16" font-weight="700" text-anchor="middle" fill="${theme.textPrimary}" style="animation-delay:${(colIdx * 0.14).toFixed(2)}s">${esc(item.value)}</text>`
    );
    parts.push(
      `<text x="${cx}" y="${baseY + 24}" font-size="13.5" font-weight="700" text-anchor="middle" fill="${theme.textSecondary}">${esc(item.label)}</text>`
    );
  });

  parts.push(`<line x1="36" y1="${baseY + 2}" x2="${width - 36}" y2="${baseY + 2}" stroke="${theme.border}" stroke-width="1"/>`);

  return wrapSvg(width, height, theme, fontCss, extraCss, parts.join('\n  '), 'GitHub Statistics Overview');
}

// 4B. GITHUB STATS RIGHT — 10x10 language grid of 100 squares (628x340)
function renderStatsLanguages(data, theme, fontCss) {
  const width = 628;
  const height = 340;
  const sq = theme.squares;

  const extraCss = `
@keyframes sqPop {
  0%, 2% { opacity: 0; transform: scale(0.5); }
  12%, 83.33% { opacity: 1; transform: scale(1); }
  93%, 100% { opacity: 0; transform: scale(0.5); }
}
.lsq { animation: sqPop 12s ease-out infinite; transform-box: fill-box; transform-origin: center; }
`;

  const parts = [];
  parts.push(`<rect x="24" y="24" width="12" height="12" rx="2.5" fill="${sq[3]}"/>`);
  parts.push(`<text x="44" y="35" font-size="15" font-weight="700" fill="${theme.textPrimary}">TOP LANGUAGES</text>`);
  if (data.isSample) {
    parts.push(`<rect x="${width - 122}" y="20" width="98" height="22" rx="5" fill="${sq[1]}" stroke="${sq[3]}" stroke-width="1"/>`);
    parts.push(`<text x="${width - 73}" y="35" font-size="11" font-weight="700" text-anchor="middle" fill="${sq[4]}">Sample data</text>`);
  } else {
    parts.push(`<text x="${width - 24}" y="35" font-size="11.5" text-anchor="end" fill="${theme.textSecondary}">10×10 GRID · 1% / SQUARE</text>`);
  }

  // Build 100 cells mapped to languages
  const langShades = [sq[4], sq[3], sq[2], sq[1], '#C83E43', sq[0]];
  const cells = [];
  data.languages.forEach((lang, idx) => {
    const shade = langShades[idx % langShades.length];
    for (let c = 0; c < lang.percent && cells.length < 100; c++) {
      cells.push(shade);
    }
  });
  while (cells.length < 100) {
    cells.push(sq[0]);
  }

  const gridX = 32;
  const gridY = 66;
  const pitch = 24;
  const size = 20;

  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = gridX + col * pitch;
    const y = gridY + row * pitch;
    const delay = (i * 0.018).toFixed(3);
    parts.push(
      `<rect class="lsq" x="${x}" y="${y}" width="${size}" height="${size}" rx="4" fill="${cells[i]}" style="animation-delay:${delay}s"/>`
    );
  }

  // Legend on the right
  const legX = 300;
  let legY = 82;
  data.languages.slice(0, 6).forEach((lang, idx) => {
    const shade = langShades[idx % langShades.length];
    parts.push(`<rect x="${legX}" y="${legY - 13}" width="15" height="15" rx="3" fill="${shade}"/>`);
    parts.push(`<text x="${legX + 25}" y="${legY}" font-size="15.5" font-weight="700" fill="${theme.textPrimary}">${esc(lang.name)}</text>`);
    parts.push(`<text x="${width - 30}" y="${legY}" font-size="15.5" font-weight="700" text-anchor="end" fill="${theme.textSecondary}">${lang.percent}%</text>`);
    legY += 40;
  });

  return wrapSvg(width, height, theme, fontCss, extraCss, parts.join('\n  '), 'Most Used Programming Languages');
}

// 5. CONTRIBUTION STREAK & CALENDAR (1280x320)
function renderStreak(data, theme, fontCss) {
  const width = 1280;
  const height = 320;
  const sq = theme.squares;

  const extraCss = `
@keyframes dayIn {
  0%, 2% { opacity: 0; }
  12%, 83.33% { opacity: 1; }
  93%, 100% { opacity: 0; }
}
@keyframes streakPulse {
  0%, 18% { opacity: 0; transform: scale(0.6); }
  25%, 83.33% { opacity: 1; transform: scale(1); }
  93%, 100% { opacity: 0; transform: scale(0.6); }
}
.cday { animation: dayIn 12s ease-out infinite; }
.sday { animation: streakPulse 12s ease-out infinite; transform-box: fill-box; transform-origin: center; }
`;

  const parts = [];
  parts.push(`<rect x="28" y="24" width="12" height="12" rx="2.5" fill="${sq[3]}"/>`);
  parts.push(`<text x="48" y="35" font-size="16" font-weight="700" fill="${theme.textPrimary}">CONTRIBUTION STREAK &amp; TRAILING YEAR</text>`);
  if (data.isSample) {
    parts.push(`<rect x="${width - 128}" y="20" width="100" height="22" rx="5" fill="${sq[1]}" stroke="${sq[3]}" stroke-width="1"/>`);
    parts.push(`<text x="${width - 78}" y="35" font-size="11" font-weight="700" text-anchor="middle" fill="${sq[4]}">Sample data</text>`);
  }

  const weeks = (data.calendar.weeks || []).slice(-53);
  const longestStart = data.streaks?.longest?.startDate || '';
  const longestEnd = data.streaks?.longest?.endDate || '';

  // Compute max daily contributions for level scaling
  const allDays = weeks.flatMap((w) => w.contributionDays || []);
  const maxDay = Math.max(...allDays.map((d) => d.contributionCount), 1);

  const calX = 34;
  const calY = 62;
  const pitch = 22.8;
  const sqSize = 18;

  let streakOrder = 0;
  weeks.forEach((week, wIdx) => {
    const days = week.contributionDays || [];
    days.forEach((day) => {
      const x = calX + wIdx * pitch;
      const y = calY + day.weekday * pitch;
      const count = day.contributionCount;
      let lvl = 0;
      if (count > 0) {
        lvl = Math.min(4, Math.max(1, Math.ceil((count / maxDay) * 4)));
      }
      const inLongest =
        longestStart &&
        longestEnd &&
        day.date >= longestStart &&
        day.date <= longestEnd &&
        count > 0;

      if (inLongest) {
        const sDelay = (1.6 + streakOrder * 0.045).toFixed(3);
        streakOrder++;
        parts.push(
          `<rect class="sday" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3.5" fill="${sq[4]}" stroke="${theme.textPrimary}" stroke-width="1.2" style="animation-delay:${sDelay}s"/>`
        );
      } else {
        const dDelay = (wIdx * 0.025).toFixed(3);
        parts.push(
          `<rect class="cday" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3.5" fill="${sq[lvl]}" style="animation-delay:${dDelay}s"/>`
        );
      }
    });
  });

  // Bottom summary metrics
  const sumY = 252;
  parts.push(`<line x1="28" y1="${sumY - 14}" x2="${width - 28}" y2="${sumY - 14}" stroke="${theme.border}" stroke-width="1"/>`);

  const cur = data.streaks?.current || { count: 0, startDate: '—', endDate: '—' };
  const lng = data.streaks?.longest || { count: 0, startDate: '—', endDate: '—' };

  const cards = [
    {
      title: 'TOTAL CONTRIBUTIONS',
      val: `${data.calendar.totalContributions}`,
      sub: 'Trailing 12 months'
    },
    {
      title: 'CURRENT STREAK',
      val: formatDays(cur.count),
      sub: cur.startDate ? `${cur.startDate} → ${cur.endDate}` : 'No active streak'
    },
    {
      title: 'LONGEST STREAK',
      val: formatDays(lng.count),
      sub: lng.startDate ? `${lng.startDate} → ${lng.endDate}` : '—'
    }
  ];

  cards.forEach((c, idx) => {
    const cx = 214 + idx * 426;
    parts.push(`<text x="${cx}" y="${sumY + 8}" font-size="13" font-weight="700" text-anchor="middle" fill="${theme.textSecondary}">${esc(c.title)}</text>`);
    parts.push(`<text x="${cx}" y="${sumY + 36}" font-size="22" font-weight="700" text-anchor="middle" fill="${sq[3]}">${esc(c.val)}</text>`);
    parts.push(`<text x="${cx}" y="${sumY + 56}" font-size="13" text-anchor="middle" fill="${theme.textSecondary}">${esc(c.sub)}</text>`);
  });

  return wrapSvg(width, height, theme, fontCss, extraCss, parts.join('\n  '), 'Contribution Streak & Calendar');
}

// SECTION HEADING BANNER (1280x68)
function renderSectionHeading(titleText, subtitleText, theme, fontCss) {
  const width = 1280;
  const height = 68;
  const sq = theme.squares;

  const extraCss = `
@keyframes hSq {
  0%, 3% { opacity: 0.2; transform: scale(0.7); }
  14%, 83.33% { opacity: 1; transform: scale(1); }
  93%, 100% { opacity: 0.2; transform: scale(0.7); }
}
.hsq { animation: hSq 12s ease-out infinite; transform-box: fill-box; transform-origin: center; }
`;

  const parts = [];
  for (let i = 0; i < 4; i++) {
    const shade = sq[Math.min(4, i + 1)];
    parts.push(
      `<rect class="hsq" x="${28 + i * 16}" y="27" width="12" height="12" rx="2.5" fill="${shade}" style="animation-delay:${(i * 0.08).toFixed(2)}s"/>`
    );
  }
  parts.push(`<text x="104" y="39" font-size="18" font-weight="700" fill="${theme.textPrimary}">${esc(titleText)}</text>`);
  parts.push(`<text x="${width - 28}" y="39" font-size="13.5" text-anchor="end" fill="${theme.textSecondary}">${esc(subtitleText)}</text>`);

  return wrapSvg(width, height, theme, fontCss, extraCss, parts.join('\n  '), titleText);
}

// 6. FEATURED PROJECT CARD (628x240)
function renderProjectCard(project, index, theme, fontCss) {
  const width = 628;
  const height = 240;
  const sq = theme.squares;

  const extraCss = `
@keyframes pxPulse {
  0%, 4% { opacity: 0.25; transform: scale(0.75); }
  16%, 83.33% { opacity: 1; transform: scale(1); }
  94%, 100% { opacity: 0.25; transform: scale(0.75); }
}
.px { animation: pxPulse 12s ease-out infinite; transform-box: fill-box; transform-origin: center; }
`;

  const iconGrids = {
    code: ['01010', '10001', '10001', '01010', '00100'],
    academy: ['00100', '01110', '11111', '01010', '11111'],
    shield: ['11111', '10101', '11111', '01110', '00100'],
    repos: ['11011', '11011', '00000', '11011', '11011']
  };
  const grid = iconGrids[project.icon] || iconGrids.code;

  const parts = [];
  // Pixel icon box
  parts.push(`<rect x="26" y="28" width="60" height="60" rx="10" fill="${sq[0]}" stroke="${theme.border}" stroke-width="1"/>`);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (grid[r][c] === '1') {
        const delay = (index * 0.2 + (r + c) * 0.06).toFixed(2);
        parts.push(
          `<rect class="px" x="${35 + c * 8.8}" y="${37 + r * 8.8}" width="7" height="7" rx="1.5" fill="${sq[3]}" style="animation-delay:${delay}s"/>`
        );
      }
    }
  }

  parts.push(`<text x="104" y="52" font-size="19.5" font-weight="700" fill="${theme.textPrimary}">${esc(project.name)}</text>`);
  parts.push(`<text x="104" y="80" font-size="15" fill="${theme.textSecondary}">${esc(project.description)}</text>`);

  // Tags
  let tagX = 26;
  const tagY = 126;
  project.tags.forEach((tag) => {
    const tagW = tag.length * 9.2 + 26;
    parts.push(`<rect x="${tagX}" y="${tagY}" width="${tagW}" height="28" rx="5" fill="${sq[1]}" stroke="${sq[2]}" stroke-width="1"/>`);
    parts.push(`<text x="${tagX + tagW / 2}" y="${tagY + 19}" font-size="13" font-weight="700" text-anchor="middle" fill="${theme.textPrimary}">${esc(tag)}</text>`);
    tagX += tagW + 10;
  });

  // Footer URL hint
  parts.push(`<line x1="26" y1="182" x2="${width - 26}" y2="182" stroke="${theme.border}" stroke-width="1"/>`);
  parts.push(`<text x="26" y="212" font-size="14" font-weight="700" fill="${sq[3]}">${esc(project.url.replace(/^https?:\/\//, ''))}</text>`);
  parts.push(`<text x="${width - 26}" y="212" font-size="15" font-weight="700" text-anchor="end" fill="${sq[4]}">OPEN →</text>`);

  return wrapSvg(width, height, theme, fontCss, extraCss, parts.join('\n  '), `${project.name} — ${project.description}`);
}

// 7. ACHIEVEMENTS & LEADERSHIP (1280x320)
function renderAchievements(config, theme, fontCss) {
  const width = 1280;
  const height = 320;
  const sq = theme.squares;

  const extraCss = `
@keyframes achIn {
  0%, 3% { opacity: 0; transform: translateY(8px); }
  14%, 83.33% { opacity: 1; transform: translateY(0); }
  93%, 100% { opacity: 0; transform: translateY(8px); }
}
.ach { animation: achIn 12s ease-out infinite; }
`;

  const badgeGrids = {
    trophy: ['11111', '01110', '00100', '00100', '01110'],
    paper: ['11110', '10001', '11101', '10001', '11111'],
    bolt: ['00110', '01100', '11111', '00110', '01100'],
    team: ['01010', '11111', '01010', '11011', '10001'],
    cloud: ['00110', '01111', '11111', '11111', '00000'],
    terminal: ['10000', '01000', '10000', '00111', '00000']
  };

  const parts = [];
  parts.push(`<rect x="28" y="24" width="12" height="12" rx="2.5" fill="${sq[3]}"/>`);
  parts.push(`<text x="48" y="35" font-size="16" font-weight="700" fill="${theme.textPrimary}">ACHIEVEMENTS &amp; LEADERSHIP</text>`);
  parts.push(`<text x="${width - 28}" y="35" font-size="12" text-anchor="end" fill="${theme.textSecondary}">SECTION 07 · HIGHLIGHTS</text>`);

  const cardW = 598;
  const cardH = 74;
  const gapX = 28;
  const gapY = 14;
  const startX = 28;
  const startY = 58;

  config.achievements.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);
    const delay = (idx * 0.18).toFixed(2);
    const grid = badgeGrids[item.icon] || badgeGrids.trophy;

    const pxRects = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (grid[r][c] === '1') {
          pxRects.push(
            `<rect x="${x + 18 + c * 7.5}" y="${y + 19 + r * 7.5}" width="6" height="6" rx="1.2" fill="${sq[3]}"/>`
          );
        }
      }
    }

    parts.push(`<g class="ach" style="animation-delay:${delay}s">
      <rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="10" fill="${sq[0]}" stroke="${theme.border}" stroke-width="1"/>
      ${pxRects.join('')}
      <text x="${x + 70}" y="${y + 29}" font-size="12.5" font-weight="700" fill="${sq[3]}">${esc(item.category.toUpperCase())}</text>
      <text x="${x + 70}" y="${y + 53}" font-size="15.5" font-weight="700" fill="${theme.textPrimary}">${esc(item.title)}</text>
    </g>`);
  });

  return wrapSvg(width, height, theme, fontCss, extraCss, parts.join('\n  '), 'Achievements and Leadership');
}

// 8. CONNECT WITH ME BUTTONS (individual clickable SVGs)
function renderConnectButton(btn, idx, totalBtns, theme, mode, fontCss) {
  const width = totalBtns === 4 ? 306 : 412;
  const height = 92;
  const sq = theme.squares;

  const extraCss = `
@keyframes btnGlow {
  0%, 5% { opacity: 0.45; }
  16%, 83.33% { opacity: 1; }
  94%, 100% { opacity: 0.45; }
}
.btn { animation: btnGlow 12s ease-out infinite; }
`;

  const iconPath = getSimpleIconPath(btn.key);
  const iconFill = mode === 'dark' ? sq[4] : sq[3];

  const parts = [];
  parts.push(`<g class="btn" style="animation-delay:${(idx * 0.16).toFixed(2)}s">
    <rect x="14" y="18" width="56" height="56" rx="10" fill="${sq[1]}" stroke="${sq[3]}" stroke-width="1"/>
    <g transform="translate(27, 31) scale(1.25)">
      <path d="${iconPath}" fill="${iconFill}"/>
    </g>
    <text x="84" y="42" font-size="17" font-weight="700" fill="${theme.textPrimary}">${esc(btn.label)}</text>
    <text x="84" y="65" font-size="13.5" fill="${theme.textSecondary}">${esc(btn.handle)}</text>
    <text x="${width - 20}" y="52" font-size="17" font-weight="700" text-anchor="end" fill="${sq[3]}">→</text>
  </g>`);

  return wrapSvg(width, height, theme, fontCss, extraCss, parts.join('\n  '), `Connect: ${btn.label}`);
}

// 9. ANIMATED FOOTER (1280x200)
function renderFooter(config, theme, fontCss) {
  const width = 1280;
  const height = 200;
  const sq = theme.squares;

  const extraCss = `
@keyframes barFill {
  0%, 3% { opacity: 0.15; }
  16%, 83.33% { opacity: 1; }
  94%, 100% { opacity: 0.15; }
}
@keyframes statusIn {
  0%, 16% { opacity: 0; }
  22%, 83.33% { opacity: 1; }
  93%, 100% { opacity: 0; }
}
.bar-sq { animation: barFill 12s ease-out infinite; }
.status { animation: statusIn 12s ease-out infinite; }
`;

  const parts = [];
  parts.push(`<text x="36" y="48" font-size="16.5" font-weight="700" fill="${sq[3]}">$ <tspan fill="${theme.textPrimary}">git push origin main</tspan></text>`);

  const totalSq = 42;
  const barX = 36;
  const barY = 68;
  const pitch = 28.8;
  for (let i = 0; i < totalSq; i++) {
    const shade = i < 14 ? sq[2] : i < 30 ? sq[3] : sq[4];
    const delay = (0.25 + i * 0.032).toFixed(3);
    parts.push(
      `<rect class="bar-sq" x="${barX + i * pitch}" y="${barY}" width="22" height="16" rx="3.5" fill="${shade}" style="animation-delay:${delay}s"/>`
    );
  }

  parts.push(
    `<text class="status" x="36" y="114" font-size="15.5" font-weight="700" fill="${sq[4]}">Everything up-to-date.</text>`
  );
  parts.push(`<line x1="36" y1="136" x2="${width - 36}" y2="136" stroke="${theme.border}" stroke-width="1"/>`);
  parts.push(
    `<text x="${width / 2}" y="169" font-size="15.5" text-anchor="middle" fill="${theme.textSecondary}">${esc(config.personal.tagline)}</text>`
  );

  return wrapSvg(width, height, theme, fontCss, extraCss, parts.join('\n  '), 'Animated Git Push Footer');
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const data = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));

  await fs.mkdir(CARDS_DIR, { recursive: true });

  // Collect all characters to subset JetBrains Mono cleanly
  const allText = [
    JSON.stringify(config),
    JSON.stringify(data.stats),
    JSON.stringify(data.languages),
    JSON.stringify(data.streaks),
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
    '0123456789.,:;!?@#$%^&*()-_+=[]{}|/<>~`"\'\\ →·—–×'
  ].join('');
  const uniqueChars = Array.from(new Set(allText)).join('');

  const [regBuf, boldBuf] = await Promise.all([
    fs.readFile(FONT_REGULAR_PATH),
    fs.readFile(FONT_BOLD_PATH)
  ]);

  const [regSub, boldSub] = await Promise.all([
    subsetFont(regBuf, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(boldBuf, uniqueChars, { targetFormat: 'woff2' })
  ]);

  const fontCss = buildFontCss(regSub.toString('base64'), boldSub.toString('base64'));

  const avatarFullPath = path.join(ROOT_DIR, config.personal.avatarPath);
  const portraitGrid = await processPortrait(avatarFullPath, 40);

  const connectButtons = [
    { key: 'github', ...config.connect.github },
    { key: 'linkedin', ...config.connect.linkedin },
    { key: 'email', ...config.connect.email }
  ];
  if (config.connect?.resume?.url && config.connect.resume.url.trim() !== '') {
    connectButtons.push({ key: 'resume', ...config.connect.resume });
  }

  const projectSlugs = [
    'project-shodhcode',
    'project-shree-academy',
    'project-llm-security',
    'project-repositories'
  ];

  const writes = [];
  for (const mode of ['dark', 'light']) {
    const theme = config.themes[mode];

    writes.push(fs.writeFile(path.join(CARDS_DIR, `hero-${mode}.svg`), renderHero(config, theme, mode, portraitGrid, fontCss), 'utf8'));
    writes.push(fs.writeFile(path.join(CARDS_DIR, `about-${mode}.svg`), renderAbout(config, theme, fontCss), 'utf8'));
    writes.push(fs.writeFile(path.join(CARDS_DIR, `tech-stack-${mode}.svg`), renderTechStack(config, theme, mode, fontCss), 'utf8'));
    writes.push(fs.writeFile(path.join(CARDS_DIR, `stats-overview-${mode}.svg`), renderStatsOverview(data, theme, fontCss), 'utf8'));
    writes.push(fs.writeFile(path.join(CARDS_DIR, `stats-languages-${mode}.svg`), renderStatsLanguages(data, theme, fontCss), 'utf8'));
    writes.push(fs.writeFile(path.join(CARDS_DIR, `streak-${mode}.svg`), renderStreak(data, theme, fontCss), 'utf8'));
    writes.push(
      fs.writeFile(
        path.join(CARDS_DIR, `projects-heading-${mode}.svg`),
        renderSectionHeading('FEATURED PROJECTS', 'SECTION 06 · 4 LIVE BUILDS', theme, fontCss),
        'utf8'
      )
    );

    config.projects.forEach((proj, idx) => {
      writes.push(
        fs.writeFile(
          path.join(CARDS_DIR, `${projectSlugs[idx]}-${mode}.svg`),
          renderProjectCard(proj, idx, theme, fontCss),
          'utf8'
        )
      );
    });

    writes.push(fs.writeFile(path.join(CARDS_DIR, `achievements-${mode}.svg`), renderAchievements(config, theme, fontCss), 'utf8'));
    writes.push(
      fs.writeFile(
        path.join(CARDS_DIR, `connect-heading-${mode}.svg`),
        renderSectionHeading('CONNECT WITH ME', 'SECTION 08 · GET IN TOUCH', theme, fontCss),
        'utf8'
      )
    );

    connectButtons.forEach((btn, idx) => {
      writes.push(
        fs.writeFile(
          path.join(CARDS_DIR, `connect-${btn.key}-${mode}.svg`),
          renderConnectButton(btn, idx, connectButtons.length, theme, mode, fontCss),
          'utf8'
        )
      );
    });

    writes.push(fs.writeFile(path.join(CARDS_DIR, `footer-${mode}.svg`), renderFooter(config, theme, fontCss), 'utf8'));
  }

  await Promise.all(writes);
  console.log(`Generated ${writes.length} SVG cards in Profile/cards/.`);
}

main();

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';
import { textToBitmap, shortHash, seededRand } from './lib/font5x7.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const dataPath = path.join(__dirname, 'data', 'github.json');
const cardsDir = path.join(__dirname, 'cards');

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const hasRealData = fs.existsSync(dataPath);
const githubData = hasRealData ? JSON.parse(fs.readFileSync(dataPath, 'utf8')) : buildSampleData();

const fontRegularBuf = fs.readFileSync(
  path.join(rootDir, 'node_modules', '@fontsource', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-400-normal.woff2')
);
const fontBoldBuf = fs.readFileSync(
  path.join(rootDir, 'node_modules', '@fontsource', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-700-normal.woff2')
);

const THEMES = {
  light: {
    name: 'light',
    bg: '#FBF3EC',
    tileBg: '#F4E8DF',
    border: '#EAD3CC',
    text: '#1E0B0C',
    sub: '#7A5E5A',
    sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    shades7: ['#F1E2DD', '#F7D0CA', '#F3A9A0', '#EE7B72', '#E1141A', '#BA0F15', '#8C080D'],
    sweep: '#FFFFFF'
  },
  dark: {
    name: 'dark',
    bg: '#140A0B',
    tileBg: '#1D0F10',
    border: '#2E1A1C',
    text: '#FBF3EC',
    sub: '#A98F8B',
    sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    shades7: ['#24100F', '#420B0F', '#681016', '#9A1218', '#D1141A', '#F03E42', '#FF8588'],
    sweep: '#FFF2F2'
  }
};

function buildSampleData() {
  const rand = seededRand(42);
  const weeks = [];
  const start = new Date('2025-12-15T00:00:00Z');
  let total = 0;
  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start.getTime() + (w * 7 + d) * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      const isStreakBand = w >= 28 && w <= 31;
      const r = rand();
      const count = isStreakBand ? Math.floor(r * 6) + 2 : r < 0.38 ? 0 : Math.floor(r * 7) + 1;
      total += count;
      days.push({ date: iso, contributionCount: count });
    }
    weeks.push({ contributionDays: days });
  }
  return {
    sample: true,
    stats: { commits: 428, prs: 34, issues: 19, stars: 26, repos: 14, followers: 18 },
    languages: [
      { name: 'Python', color: '#3572A5', percent: 38 },
      { name: 'TypeScript', color: '#3178C6', percent: 26 },
      { name: 'JavaScript', color: '#F1E05A', percent: 19 },
      { name: 'Dart', color: '#00B4AB', percent: 11 },
      { name: 'HTML/CSS', color: '#E34C26', percent: 6 }
    ],
    calendar: {
      totalContributions: total,
      weeks,
      currentStreak: { count: 9, start: '2026-12-06', end: '2026-12-14' },
      longestStreak: { count: 28, start: '2026-06-28', end: '2026-07-25' }
    }
  };
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncate(str, max) {
  return str.length > max ? str.slice(0, max - 1) + '…' : str;
}

function wrapLines(text, maxChars, maxLines = 2) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur ? cur + ' ' + w : w).length <= maxChars) {
      cur = cur ? cur + ' ' + w : w;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length === maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = truncate(lines[maxLines - 1], maxChars);
  }
  return lines;
}

const CUSTOM_ICONS = {
  linkedin: {
    path: 'M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z',
    stroke: false
  },
  fallback: {
    path: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
    stroke: true
  }
};

const ICON_SLUG_MAP = {
  python: 'siPython',
  javascript: 'siJavascript',
  typescript: 'siTypescript',
  react: 'siReact',
  'next.js': 'siNextdotjs',
  'node.js': 'siNodedotjs',
  express: 'siExpress',
  fastapi: 'siFastapi',
  pytorch: 'siPytorch',
  flutter: 'siFlutter',
  dart: 'siDart',
  mongodb: 'siMongodb',
  postgresql: 'siPostgresql',
  prisma: 'siPrisma',
  'tailwind css': 'siTailwindcss',
  git: 'siGit',
  instagram: 'siInstagram',
  github: 'siGithub',
  gmail: 'siGmail',
  email: 'siGmail'
};

function getIconSvg(name, x, y, size, color) {
  const key = ICON_SLUG_MAP[name.toLowerCase()];
  const icon = key ? simpleIcons[key] : null;
  const scale = size / 24;
  if (icon) {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${icon.path}" fill="${color}"/></g>`;
  }
  const custom = CUSTOM_ICONS[name.toLowerCase()] || CUSTOM_ICONS.fallback;
  if (custom.stroke) {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${custom.path}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${custom.path}" fill="${color}"/></g>`;
}

async function fontFaceCss(textUsed) {
  const chars = [...new Set(('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:-_@/#+()[]&>→…·' + textUsed).split(''))].join('');
  const [regSub, boldSub] = await Promise.all([
    subsetFont(fontRegularBuf, chars, { targetFormat: 'woff2' }),
    subsetFont(fontBoldBuf, chars, { targetFormat: 'woff2' })
  ]);
  return `
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 400;
      src: url(data:font/woff2;base64,${regSub.toString('base64')}) format('woff2');
    }
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 700;
      src: url(data:font/woff2;base64,${boldSub.toString('base64')}) format('woff2');
    }
  `;
}

function baseSvg({ width, height, theme, fontCss, extraCss = '', body, textContent = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="GitHub profile card">
  <style>
    ${fontCss}
    * { box-sizing: border-box; }
    text { font-family: 'JetBrains Mono', monospace; }
    .card-bg { fill: ${theme.bg}; stroke: ${theme.border}; stroke-width: 1.5; }
    .title { fill: ${theme.text}; font-weight: 700; font-size: 15px; }
    .sub { fill: ${theme.sub}; font-weight: 400; font-size: 12px; }
    .badge-bg { fill: ${theme.tileBg}; stroke: ${theme.border}; stroke-width: 1; }
    .badge-txt { fill: ${theme.sub}; font-weight: 700; font-size: 10px; }
    @media (prefers-reduced-motion: reduce) {
      * { animation: none !important; opacity: 1 !important; transform: none !important; stroke-dashoffset: 0 !important; }
    }
    ${extraCss}
  </style>
  <rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14"/>
  ${body}
</svg>`;
}

function sampleBadge(theme, x, y) {
  if (hasRealData) return '';
  return `<g transform="translate(${x}, ${y})">
    <rect class="badge-bg" width="88" height="22" rx="6"/>
    <text class="badge-txt" x="44" y="14.5" text-anchor="middle">Sample data</text>
  </g>`;
}

async function processAvatar() {
  const avatarFile = path.join(rootDir, config.avatar);
  const { data } = await sharp(avatarFile)
    .resize(40, 40, { fit: 'cover', position: 'attention' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  // Normalize contrast across face
  let min = 255, max = 0;
  for (let i = 0; i < data.length; i++) {
    if (data[i] < min) min = data[i];
    if (data[i] > max) max = data[i];
  }
  const span = Math.max(1, max - min);
  const grid = [];
  for (let r = 0; r < 40; r++) {
    const row = [];
    for (let c = 0; c < 40; c++) {
      const v = (data[r * 40 + c] - min) / span; // 0 = dark, 1 = light
      row.push(v);
    }
    grid.push(row);
  }
  return grid;
}

// 1. HEADER CARD (1280 x 420)
async function renderHeader(theme, avatarGrid) {
  const W = 1280, H = 420;
  const cell = 8, gap = 1;
  const avX = 44, avY = 30;
  const rand = seededRand(101);

  let avatarBgSvg = '';
  let avatarSvg = '';
  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const lum = avatarGrid[r][c];
      // Plain light background -> empty square (index 0)
      // In light mode: darker pixels -> higher accent shade; in dark mode: lighter/face highlights -> brighter accent shade
      let idx;
      if (lum > 0.88) {
        idx = 0;
      } else {
        const darkness = 1 - lum; // 0..1
        const mapped = theme.name === 'light' ? darkness : Math.max(0.15, 1 - darkness * 0.85);
        idx = Math.min(6, Math.max(1, Math.round(mapped * 6)));
      }
      const delay = ((r + c) * 0.03).toFixed(2);
      const x = avX + c * (cell + gap);
      const y = avY + r * (cell + gap);
      avatarBgSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${theme.shades7[0]}"/>`;
      if (idx > 0) {
        avatarSvg += `<rect class="sq-pop" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${theme.shades7[idx]}"/>`;
      }
    }
  }

  // Name in 5x7 pixel font on a 48x9 grid
  const cols = 48, rows = 9;
  const nameGrid = textToBitmap(config.shortName, cols, rows);
  const nCell = 14, nGap = 3;
  const nX = 444, nY = 58;
  let nameSvg = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = nX + c * (nCell + nGap);
      const y = nY + r * (nCell + nGap);
      const bgLevel = rand() < 0.45 ? 0 : Math.floor(rand() * 2) + 1;
      const isLit = nameGrid[r][c];
      if (isLit) {
        const delay = (0.3 + c * 0.045).toFixed(2);
        const sweepDelay = (1.6 + c * 0.03).toFixed(2);
        nameSvg += `<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.sq[bgLevel]}"/>`;
        nameSvg += `<rect class="name-lit" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.sq[3]}"/>`;
        nameSvg += `<rect class="name-sweep" style="animation-delay:${sweepDelay}s" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.sweep}" opacity="0"/>`;
      } else {
        nameSvg += `<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.sq[bgLevel]}"/>`;
      }
    }
  }

  const infoY = 258;
  const textUsed = `${config.shortName} ${config.role} ${config.location} @${config.username} $ git status Everything is made of contribution squares`;
  const fontCss = await fontFaceCss(textUsed);
  const extraCss = `
    .sq-pop { transform-box: fill-box; transform-origin: center; animation: sqPop 10s infinite both; }
    @keyframes sqPop {
      0%, 2% { opacity: 0; transform: scale(0.2); }
      8%, 86% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.2); }
    }
    .name-lit { transform-box: fill-box; transform-origin: center; animation: nameLit 10s infinite both; }
    @keyframes nameLit {
      0%, 6% { opacity: 0; transform: scale(0.3); }
      11% { opacity: 1; transform: scale(1.18); }
      14%, 86% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.3); }
    }
    .name-sweep { animation: sweep 10s infinite; }
    @keyframes sweep {
      0%, 24% { opacity: 0; }
      28% { opacity: 0.75; }
      35%, 100% { opacity: 0; }
    }
    .fade-in { animation: fadeIn 10s infinite both; }
    @keyframes fadeIn {
      0%, 8% { opacity: 0; transform: translateY(8px); }
      16%, 86% { opacity: 1; transform: translateY(0); }
      93%, 100% { opacity: 0; transform: translateY(4px); }
    }
  `;

  const body = `
    <g>${avatarBgSvg}${avatarSvg}</g>
    <g>${nameSvg}</g>
    <g class="fade-in" style="animation-delay:0.8s">
      <text x="444" y="${infoY}" fill="${theme.text}" font-size="20" font-weight="700">${esc(config.role)}</text>
      <text x="444" y="${infoY + 34}" fill="${theme.sub}" font-size="15">@${esc(config.username)}  ·  ${esc(config.location)}</text>
      <rect x="444" y="${infoY + 58}" width="792" height="1" fill="${theme.border}"/>
      <text x="444" y="${infoY + 86}" fill="${theme.sub}" font-size="13">$ git status  —  Everything is made of contribution squares</text>
    </g>
  `;
  return baseSvg({ width: W, height: H, theme, fontCss, extraCss, body });
}

// 2. ABOUT CARD (1280 x 300)
async function renderAbout(theme) {
  const W = 1280, H = 300;
  const commits = config.about.slice(0, 4);
  const startY = 86;
  const rowH = 50;
  const lineX = 56;
  const lineLen = (commits.length - 1) * rowH;

  let rowsSvg = '';
  let textUsed = 'ABOUT  git log --graph --oneline (HEAD -> main) ';
  commits.forEach((c, i) => {
    const y = startY + i * rowH;
    const hash = shortHash(c.message + c.date);
    const headTag = i === 0 ? ' (HEAD -> main)' : '';
    const delay = (0.2 + i * 0.28).toFixed(2);
    textUsed += `${hash} ${c.message} ${c.date}${headTag}`;

    rowsSvg += `
      <g class="commit-row" style="animation-delay:${delay}s">
        <rect x="${lineX - 6}" y="${y - 6}" width="12" height="12" rx="3" fill="${i === 0 ? theme.sq[3] : theme.sq[2]}"/>
        <text x="88" y="${y + 4}" fill="${theme.sq[3]}" font-size="14" font-weight="700">${hash}</text>
        ${i === 0 ? `<text x="160" y="${y + 4}" fill="${theme.sq[4]}" font-size="13" font-weight="700">(HEAD -&gt; main)</text>` : ''}
        <text x="${i === 0 ? 298 : 160}" y="${y + 4}" fill="${theme.text}" font-size="14">${esc(truncate(c.message, i === 0 ? 64 : 78))}</text>
        <text x="1236" y="${y + 4}" fill="${theme.sub}" font-size="13" text-anchor="end">${esc(c.date)}</text>
      </g>
    `;
  });

  const fontCss = await fontFaceCss(textUsed);
  const extraCss = `
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: ${lineLen};
      animation: drawLine 10s infinite ease-out;
    }
    @keyframes drawLine {
      0%, 4% { stroke-dashoffset: ${lineLen}; }
      26%, 86% { stroke-dashoffset: 0; }
      93%, 100% { stroke-dashoffset: ${lineLen}; }
    }
    .commit-row { animation: rowIn 10s infinite both; }
    @keyframes rowIn {
      0%, 3% { opacity: 0; transform: translateX(-12px); }
      10%, 86% { opacity: 1; transform: translateX(0); }
      93%, 100% { opacity: 0; transform: translateX(-8px); }
    }
  `;

  const body = `
    <text class="title" x="36" y="42">ABOUT  ·  git log --graph --oneline</text>
    <line class="branch-line" x1="${lineX}" y1="${startY}" x2="${lineX}" y2="${startY + lineLen}" stroke="${theme.sq[2]}" stroke-width="2.5"/>
    ${rowsSvg}
  `;
  return baseSvg({ width: W, height: H, theme, fontCss, extraCss, body });
}

// 3. STACK CARD (1280 x 340)
async function renderStack(theme) {
  const W = 1280, H = 340;
  const tools = config.stack.slice(0, 16);
  const cols = 8;
  const tileW = 138, tileH = 112, gap = 14;
  const startX = 36, startY = 72;

  let textUsed = 'TECH STACK  16 tools ';
  let tilesSvg = '';
  tools.forEach((tool, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = startX + c * (tileW + gap);
    const y = startY + r * (tileH + gap);
    const delay = (0.1 + i * 0.08).toFixed(2);
    textUsed += tool + ' ';
    tilesSvg += `
      <g class="tile-flip" style="transform-origin:${x + tileW / 2}px ${y + tileH / 2}px; animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1.2"/>
        <rect x="${x + 10}" y="${y + 10}" width="8" height="8" rx="2" fill="${theme.sq[(i % 3) + 2]}"/>
        ${getIconSvg(tool, x + tileW / 2 - 18, y + 24, 36, theme.text)}
        <text x="${x + tileW / 2}" y="${y + 90}" fill="${theme.text}" font-size="12" font-weight="700" text-anchor="middle">${esc(truncate(tool, 13))}</text>
      </g>
    `;
  });

  const fontCss = await fontFaceCss(textUsed);
  const extraCss = `
    .tile-flip { animation: tileFlip 10s infinite both; }
    @keyframes tileFlip {
      0%, 2% { opacity: 0; transform: scaleX(0.05) scaleY(0.85); }
      8% { opacity: 1; transform: scaleX(1.06) scaleY(1); }
      11%, 86% { opacity: 1; transform: scaleX(1) scaleY(1); }
      93%, 100% { opacity: 0; transform: scaleX(0.05) scaleY(0.85); }
    }
  `;
  const body = `
    <text class="title" x="36" y="42">TECH STACK  ·  ${tools.length} TOOLS</text>
    ${tilesSvg}
  `;
  return baseSvg({ width: W, height: H, theme, fontCss, extraCss, body });
}

// 4. STATS CARD (630 x 340)
async function renderStats(theme) {
  const W = 630, H = 340;
  const s = githubData.stats;
  const items = [
    { label: 'Commits', value: s.commits },
    { label: 'PRs', value: s.prs },
    { label: 'Issues', value: s.issues },
    { label: 'Stars', value: s.stars },
    { label: 'Repos', value: s.repos }
  ];
  const maxLog = Math.max(...items.map((it) => Math.log10(it.value + 1)), 1);
  const maxBlocks = 10;
  const colW = 96, startX = 56, baseY = 280, blockW = 46, blockH = 14, blockGap = 4;

  let textUsed = 'STATS Sample data Commits PRs Issues Stars Repos 0123456789';
  let towersSvg = '';

  items.forEach((it, idx) => {
    const cx = startX + idx * (colW + 12) + colW / 2;
    const ratio = Math.log10(it.value + 1) / maxLog;
    const blocks = Math.max(1, Math.round(ratio * maxBlocks));
    textUsed += String(it.value);

    for (let b = 0; b < blocks; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
      const delay = (idx * 0.14 + b * 0.06).toFixed(2);
      towersSvg += `<rect class="drop-block" style="animation-delay:${delay}s" x="${cx - blockW / 2}" y="${y}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.sq[shadeIdx]}"/>`;
    }
    const topY = baseY - blocks * (blockH + blockGap) - 10;
    const numDelay = (idx * 0.14 + blocks * 0.06 + 0.1).toFixed(2);
    towersSvg += `
      <text class="drop-block" style="animation-delay:${numDelay}s" x="${cx}" y="${topY}" fill="${theme.text}" font-size="14" font-weight="700" text-anchor="middle">${it.value}</text>
      <text x="${cx}" y="${baseY + 24}" fill="${theme.sub}" font-size="12" text-anchor="middle">${it.label}</text>
    `;
  });

  const fontCss = await fontFaceCss(textUsed);
  const extraCss = `
    .drop-block { animation: dropIn 10s infinite both; }
    @keyframes dropIn {
      0%, 2% { opacity: 0; transform: translateY(-38px); }
      9% { opacity: 1; transform: translateY(2px); }
      12%, 86% { opacity: 1; transform: translateY(0); }
      93%, 100% { opacity: 0; transform: translateY(-20px); }
    }
  `;
  const body = `
    <text class="title" x="32" y="40">STATS</text>
    ${sampleBadge(theme, W - 116, 22)}
    ${towersSvg}
  `;
  return baseSvg({ width: W, height: H, theme, fontCss, extraCss, body });
}

// 5. LANGUAGES CARD (630 x 340)
async function renderLanguages(theme) {
  const W = 630, H = 340;
  const langs = githubData.languages.slice(0, 5);
  // Normalize to exactly 100 squares
  let counts = langs.map((l) => Math.max(1, Math.round(l.percent)));
  const sum = counts.reduce((a, b) => a + b, 0);
  if (sum !== 100 && counts.length > 0) {
    counts[0] += 100 - sum;
  }

  const palette = [theme.sq[4], theme.sq[3], theme.sq[2], theme.sq[1], theme.sub];
  const squares = [];
  langs.forEach((l, idx) => {
    for (let k = 0; k < counts[idx]; k++) {
      squares.push({ color: palette[idx], lang: l.name });
    }
  });

  const cell = 18, gap = 4, gx = 36, gy = 72;
  let gridSvg = '';
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gx + c * (cell + gap);
    const y = gy + r * (cell + gap);
    const delay = (i * 0.022).toFixed(2);
    const fill = squares[i]?.color || theme.sq[0];
    gridSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${theme.sq[0]}"/>`;
    gridSvg += `<rect class="sq-fill" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${fill}"/>`;
  }

  let legendSvg = '';
  let textUsed = 'LANGUAGES  100%  Sample data ';
  langs.forEach((l, idx) => {
    const ly = 96 + idx * 42;
    const pct = counts[idx];
    textUsed += `${l.name} ${pct}% `;
    legendSvg += `
      <rect x="292" y="${ly - 11}" width="14" height="14" rx="3" fill="${palette[idx]}"/>
      <text x="316" y="${ly}" fill="${theme.text}" font-size="14" font-weight="700">${esc(l.name)}</text>
      <text x="594" y="${ly}" fill="${theme.sub}" font-size="13" text-anchor="end">${pct}%</text>
    `;
  });

  const fontCss = await fontFaceCss(textUsed);
  const extraCss = `
    .sq-fill { transform-box: fill-box; transform-origin: center; animation: sqFill 10s infinite both; }
    @keyframes sqFill {
      0%, 2% { opacity: 0; transform: scale(0.2); }
      8% { opacity: 1; transform: scale(1.12); }
      11%, 86% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.2); }
    }
  `;
  const body = `
    <text class="title" x="36" y="40">LANGUAGES  ·  100 SQUARES</text>
    ${sampleBadge(theme, W - 116, 22)}
    ${gridSvg}
    ${legendSvg}
  `;
  return baseSvg({ width: W, height: H, theme, fontCss, extraCss, body });
}

// 6. STREAK CARD (1280 x 310)
async function renderStreak(theme) {
  const W = 1280, H = 310;
  const cal = githubData.calendar;
  const weeks = cal.weeks.slice(-53);
  const cell = 14, gap = 3, gx = 36, gy = 76;

  const lsStart = cal.longestStreak?.start;
  const lsEnd = cal.longestStreak?.end;
  let streakIdx = 0;
  let graphSvg = '';

  weeks.forEach((w, wi) => {
    (w.contributionDays || []).forEach((d, di) => {
      const x = gx + wi * (cell + gap);
      const y = gy + di * (cell + gap);
      const cnt = d.contributionCount || 0;
      const lvl = cnt === 0 ? 0 : cnt <= 2 ? 1 : cnt <= 4 ? 2 : cnt <= 7 ? 3 : 4;
      const inLongest = lsStart && lsEnd && d.date >= lsStart && d.date <= lsEnd && cnt > 0;
      if (inLongest) {
        const delay = (0.5 + streakIdx * 0.06).toFixed(2);
        streakIdx += 1;
        graphSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${theme.sq[1]}"/>`;
        graphSvg += `<rect class="streak-lit" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${theme.sq[4]}"/>`;
      } else {
        graphSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${theme.sq[lvl]}"/>`;
      }
    });
  });

  const statsX = 965;
  const total = cal.totalContributions ?? 0;
  const cur = cal.currentStreak?.count ?? 0;
  const lon = cal.longestStreak?.count ?? 0;
  const curDates = cal.currentStreak?.start ? `${cal.currentStreak.start} → ${cal.currentStreak.end}` : 'No active streak';
  const lonDates = cal.longestStreak?.start ? `${cal.longestStreak.start} → ${cal.longestStreak.end}` : '—';

  const textUsed = `STREAK Sample data Total Contributions Current Longest ${total} ${cur} ${lon} days ${curDates} ${lonDates}`;
  const fontCss = await fontFaceCss(textUsed);
  const extraCss = `
    .streak-lit { transform-box: fill-box; transform-origin: center; animation: streakLit 10s infinite both; }
    @keyframes streakLit {
      0%, 4% { opacity: 0; transform: scale(0.3); }
      10% { opacity: 1; transform: scale(1.25); }
      14%, 86% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.3); }
    }
  `;

  const body = `
    <text class="title" x="36" y="42">STREAK  ·  YEARLY CONTRIBUTIONS</text>
    ${sampleBadge(theme, 830, 22)}
    ${graphSvg}
    <g transform="translate(${statsX}, 76)">
      <rect width="280" height="58" rx="10" fill="${theme.tileBg}" stroke="${theme.border}"/>
      <text x="16" y="24" fill="${theme.sub}" font-size="11">TOTAL CONTRIBUTIONS</text>
      <text x="16" y="46" fill="${theme.text}" font-size="20" font-weight="700">${total}</text>

      <rect y="70" width="280" height="58" rx="10" fill="${theme.tileBg}" stroke="${theme.border}"/>
      <text x="16" y="92" fill="${theme.sub}" font-size="11">CURRENT STREAK</text>
      <text x="16" y="114" fill="${theme.sq[3]}" font-size="18" font-weight="700">${cur} days</text>
      <text x="266" y="114" fill="${theme.sub}" font-size="10" text-anchor="end">${esc(curDates)}</text>

      <rect y="140" width="280" height="58" rx="10" fill="${theme.tileBg}" stroke="${theme.border}"/>
      <text x="16" y="162" fill="${theme.sub}" font-size="11">LONGEST STREAK</text>
      <text x="16" y="184" fill="${theme.sq[4]}" font-size="18" font-weight="700">${lon} days</text>
      <text x="266" y="184" fill="${theme.sub}" font-size="10" text-anchor="end">${esc(lonDates)}</text>
    </g>
    <text class="sub" x="36" y="222">Highlighted squares trace the longest contribution streak day by day.</text>
  `;
  return baseSvg({ width: W, height: H, theme, fontCss, extraCss, body });
}

// 7. PROJECTS HEADING + 4 PROJECT CARDS
async function renderProjectsHeading(theme) {
  const W = 1280, H = 72;
  const textUsed = 'FEATURED PROJECTS  ·  4 REPOSITORIES';
  const fontCss = await fontFaceCss(textUsed);
  const extraCss = `
    .dot-pulse { animation: dotPulse 10s infinite both; }
    @keyframes dotPulse {
      0%, 3% { opacity: 0.15; transform: scale(0.6); }
      10%, 86% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0.15; transform: scale(0.6); }
    }
  `;
  let dots = '';
  for (let i = 0; i < 4; i++) {
    dots += `<rect class="dot-pulse" style="animation-delay:${(i * 0.12).toFixed(2)}s" x="${W - 110 + i * 18}" y="29" width="12" height="12" rx="3" fill="${theme.sq[i + 1]}"/>`;
  }
  const body = `
    <text class="title" x="36" y="42">FEATURED PROJECTS  ·  4 REPOSITORIES</text>
    ${dots}
  `;
  return baseSvg({ width: W, height: H, theme, fontCss, extraCss, body });
}

async function renderProjectCard(theme, proj, idx) {
  const W = 630, H = 220;
  const lines = wrapLines(proj.description, 52, 2);
  let textUsed = `${proj.name} ${lines.join(' ')} ${proj.language} ${proj.tags.join(' ')} ->`;
  const fontCss = await fontFaceCss(textUsed);

  let tagsSvg = '';
  let tx = 32;
  proj.tags.slice(0, 3).forEach((t, ti) => {
    const tw = t.length * 7.5 + 22;
    tagsSvg += `
      <rect x="${tx}" y="164" width="${tw}" height="26" rx="6" fill="${theme.tileBg}" stroke="${theme.border}"/>
      <text x="${tx + tw / 2}" y="181" fill="${theme.sub}" font-size="11" font-weight="700" text-anchor="middle">${esc(t)}</text>
    `;
    tx += tw + 10;
  });

  const extraCss = `
    .proj-in { animation: projIn 10s infinite both; animation-delay: ${(idx * 0.22).toFixed(2)}s; }
    @keyframes projIn {
      0%, 3% { opacity: 0; transform: translateY(14px); }
      12%, 86% { opacity: 1; transform: translateY(0); }
      93%, 100% { opacity: 0; transform: translateY(10px); }
    }
  `;
  const body = `
    <g class="proj-in">
      <rect x="32" y="30" width="12" height="12" rx="3" fill="${theme.sq[3]}"/>
      <text x="54" y="41" fill="${theme.text}" font-size="17" font-weight="700">${esc(proj.name)}</text>
      <text x="598" y="41" fill="${theme.sub}" font-size="13" text-anchor="end">${esc(proj.language)}</text>
      <text x="32" y="84" fill="${theme.sub}" font-size="13">${esc(lines[0] || '')}</text>
      ${lines[1] ? `<text x="32" y="106" fill="${theme.sub}" font-size="13">${esc(lines[1])}</text>` : ''}
      ${tagsSvg}
      <text x="598" y="181" fill="${theme.sq[3]}" font-size="13" font-weight="700" text-anchor="end">open -&gt;</text>
    </g>
  `;
  return baseSvg({ width: W, height: H, theme, fontCss, extraCss, body });
}

// 8. LINK CARDS (296 x 96)
async function renderLinkCard(theme, link, idx) {
  const W = 296, H = 96;
  const textUsed = `${link.label} ${link.handle}`;
  const fontCss = await fontFaceCss(textUsed);
  const extraCss = `
    .link-in { animation: linkIn 10s infinite both; animation-delay: ${(idx * 0.18).toFixed(2)}s; }
    @keyframes linkIn {
      0%, 3% { opacity: 0; transform: scale(0.88); }
      11%, 86% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.88); }
    }
  `;
  const body = `
    <g class="link-in">
      <rect x="20" y="24" width="48" height="48" rx="10" fill="${theme.tileBg}" stroke="${theme.border}"/>
      ${getIconSvg(link.icon, 32, 36, 24, theme.sq[3])}
      <text x="82" y="44" fill="${theme.text}" font-size="15" font-weight="700">${esc(link.label)}</text>
      <text x="82" y="65" fill="${theme.sub}" font-size="12">${esc(truncate(link.handle, 24))}</text>
    </g>
  `;
  return baseSvg({ width: W, height: H, theme, fontCss, extraCss, body });
}

// 9. FOOTER CARD (1280 x 130)
async function renderFooter(theme) {
  const W = 1280, H = 130;
  const squares = 44;
  const cell = 18, gap = 6, sx = 36, sy = 58;
  let barSvg = '';
  for (let i = 0; i < squares; i++) {
    const x = sx + i * (cell + gap);
    const delay = (0.2 + i * 0.035).toFixed(2);
    const shade = theme.sq[Math.min(4, 1 + Math.floor((i / squares) * 4))];
    barSvg += `<rect x="${x}" y="${sy}" width="${cell}" height="${cell}" rx="3" fill="${theme.sq[0]}"/>`;
    barSvg += `<rect class="bar-sq" style="animation-delay:${delay}s" x="${x}" y="${sy}" width="${cell}" height="${cell}" rx="3" fill="${shade}"/>`;
  }

  const textUsed = '$ git push origin main  Everything up-to-date';
  const fontCss = await fontFaceCss(textUsed);
  const extraCss = `
    .bar-sq { transform-box: fill-box; transform-origin: center; animation: barFill 10s infinite both; }
    @keyframes barFill {
      0%, 2% { opacity: 0; transform: scale(0.3); }
      8% { opacity: 1; transform: scale(1.15); }
      11%, 86% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.3); }
    }
    .done-txt { animation: doneTxt 10s infinite both; animation-delay: 2.0s; }
    @keyframes doneTxt {
      0%, 4% { opacity: 0; transform: translateY(6px); }
      12%, 86% { opacity: 1; transform: translateY(0); }
      93%, 100% { opacity: 0; transform: translateY(4px); }
    }
  `;
  const body = `
    <text x="36" y="40" fill="${theme.text}" font-size="14" font-weight="700">$ git push origin main</text>
    ${barSvg}
    <text class="done-txt" x="36" y="106" fill="${theme.sq[3]}" font-size="13" font-weight="700">Everything up-to-date</text>
  `;
  return baseSvg({ width: W, height: H, theme, fontCss, extraCss, body });
}

function validateSvg(name, content) {
  if (!content.startsWith('<svg ') || !content.trim().endsWith('</svg>')) {
    throw new Error(`Invalid SVG root in ${name}`);
  }
  if (/\bNaN\b|\bundefined\b|<script/i.test(content)) {
    throw new Error(`Invalid token (NaN/undefined/script) found in ${name}`);
  }
}

function pictureTag(fileBase, alt, width) {
  return `<picture>
    <source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${fileBase}-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./profile/cards/${fileBase}-light.svg" />
    <img src="./profile/cards/${fileBase}-light.svg" alt="${esc(alt)}" width="${width}" />
  </picture>`;
}

function buildReadme() {
  const projects = config.projects.slice(0, 4);
  const links = config.links.slice(0, 4);

  return `<div align="center">

${pictureTag('header', `${config.shortName} animated GitHub profile header`, '100%')}

<br/>

${pictureTag('about', 'About me git log graph', '100%')}

<br/>

${pictureTag('stack', 'Tech stack tiles', '100%')}

<br/>

${pictureTag('stats', 'GitHub stats towers', '49%')}
${pictureTag('languages', 'Language breakdown 10x10 grid', '49%')}

<br/>

${pictureTag('streak', 'Yearly contribution graph and streak', '100%')}

<br/>

${pictureTag('projects-heading', 'Featured projects', '100%')}

<br/>

<a href="${projects[0].url}">${pictureTag('project-0', projects[0].name, '49%')}</a>
<a href="${projects[1].url}">${pictureTag('project-1', projects[1].name, '49%')}</a>

<br/>

<a href="${projects[2].url}">${pictureTag('project-2', projects[2].name, '49%')}</a>
<a href="${projects[3].url}">${pictureTag('project-3', projects[3].name, '49%')}</a>

<br/>

${links.map((l, i) => `<a href="${l.url}">${pictureTag(`link-${i}`, `${l.label} ${l.handle}`, '23%')}</a>`).join('\n')}

<br/>

${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}

</div>
`;
}

async function main() {
  fs.mkdirSync(cardsDir, { recursive: true });
  const avatarGrid = await processAvatar();
  let count = 0;

  for (const theme of [THEMES.light, THEMES.dark]) {
    const t = theme.name;
    const jobs = [
      [`header-${t}.svg`, await renderHeader(theme, avatarGrid)],
      [`about-${t}.svg`, await renderAbout(theme)],
      [`stack-${t}.svg`, await renderStack(theme)],
      [`stats-${t}.svg`, await renderStats(theme)],
      [`languages-${t}.svg`, await renderLanguages(theme)],
      [`streak-${t}.svg`, await renderStreak(theme)],
      [`projects-heading-${t}.svg`, await renderProjectsHeading(theme)],
      [`footer-${t}.svg`, await renderFooter(theme)]
    ];
    for (let i = 0; i < 4; i++) {
      jobs.push([`project-${i}-${t}.svg`, await renderProjectCard(theme, config.projects[i], i)]);
      jobs.push([`link-${i}-${t}.svg`, await renderLinkCard(theme, config.links[i], i)]);
    }
    for (const [filename, svg] of jobs) {
      validateSvg(filename, svg);
      fs.writeFileSync(path.join(cardsDir, filename), svg, 'utf8');
      count += 1;
    }
  }

  fs.writeFileSync(path.join(rootDir, 'README.md'), buildReadme(), 'utf8');
  console.log(`Rendered and validated ${count} SVG cards into profile/cards/ and updated README.md (${hasRealData ? 'real GitHub data' : 'sample data'}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

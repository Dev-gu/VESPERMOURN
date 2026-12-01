/*
 * palette — make or check a colour palette with numbers (no eyes needed).
 *
 *   node devtools/forge.js palette make --hue 175 --mood dark --scheme complement --seed 3
 *       hue    = the PLAYER's hue in degrees (0 red, 60 orange, 100 yellow, 145 green, 190 cyan, 250 blue, 300 purple, 340 pink)
 *       mood   = dark | light | pastel | neon | earthy | dusk | mono
 *       scheme = complement | triad | split | analogous   (how enemy/ally hues relate to the player hue)
 *       prints a ready-to-paste palette object (Art.setPalette / DATA.palette) and its check report
 *   node devtools/forge.js palette check                  checks the running game's palette (__game.palette)
 *   node devtools/forge.js palette check --file my.json   checks a JSON file { "key": "#hex" }
 *
 * Checks: readable contrast of key roles against the background, key roles distinguishable from
 * each other with normal vision AND simulated protanopia / deuteranopia / tritanopia, calm background
 * (low chroma), text on UI panels, rarity colours distinct.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../lib/core');

// ---- colour math (OKLab / OKLCH, sRGB)
const toLin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const fromLin = v => { const s = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(s * 255))); };
function hexToRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const rgbToHex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
function linToOklab(r, g, b) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
const oklab = hex => { const [r, g, b] = hexToRgb(hex); return linToOklab(toLin(r), toLin(g), toLin(b)); };
function oklchToHex(L, Cc, h) {
  // reduce chroma until in gamut
  for (let c = Cc; c >= 0; c -= 0.005) {
    const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
    const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, bb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
    if (r >= -0.001 && r <= 1.001 && g >= -0.001 && g <= 1.001 && bb >= -0.001 && bb <= 1.001) return rgbToHex(fromLin(r), fromLin(g), fromLin(bb));
  }
  return rgbToHex(fromLin(L), fromLin(L), fromLin(L));
}
const lum = hex => { const [r, g, b] = hexToRgb(hex); return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b); };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const dist = (a, b) => { const p = oklab(a), q = oklab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
// Machado et al. 2009, severity 1.0, applied in linear RGB
const CVD = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};
function simulate(hex, M) { const [r, g, b] = hexToRgb(hex).map(toLin); const o = M.map(row => Math.max(0, Math.min(1, row[0] * r + row[1] * g + row[2] * b))); return rgbToHex(...o.map(fromLin)); }

// ---- generator
function makeOnce(opts, tweak) {
  tweak = Object.assign({ e: 0, e2: 0, a: 0, h1: 0, h2: 0, p: 0, hl: 0, pk: 0 }, tweak || {});
  const H = ((Number(opts.hue != null ? opts.hue : 175) % 360) + 360) % 360, mood = opts.mood || 'dark', scheme = opts.scheme || 'complement';
  let seed = Number(opts.seed || 1); const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const off = { complement: [180, 150, 30], triad: [120, 240, 40], split: [150, 210, 30], analogous: [60, 300, 30] }[scheme] || [180, 150, 30];
  const jitter = () => (rnd() - 0.5) * 16;
  const M = {
    dark: { bgL: 0.3, bgC: 0.045, sprL: 0.76, sprC: 0.14, inkL: 0.2, uiL: 0.29 },
    dusk: { bgL: 0.36, bgC: 0.06, sprL: 0.78, sprC: 0.13, inkL: 0.22, uiL: 0.3 },
    neon: { bgL: 0.2, bgC: 0.05, sprL: 0.78, sprC: 0.2, inkL: 0.14, uiL: 0.24 },
    light: { bgL: 0.93, bgC: 0.025, sprL: 0.66, sprC: 0.15, inkL: 0.25, uiL: 0.36 },
    pastel: { bgL: 0.92, bgC: 0.03, sprL: 0.64, sprC: 0.12, inkL: 0.3, uiL: 0.42 },
    earthy: { bgL: 0.34, bgC: 0.035, sprL: 0.72, sprC: 0.1, inkL: 0.22, uiL: 0.3 },
    mono: { bgL: 0.28, bgC: 0.03, sprL: 0.8, sprC: 0.11, inkL: 0.18, uiL: 0.28 },
  }[mood] || {};
  const bgH = (H + 200 + jitter()) % 360;
  const enemyH = mood === 'mono' ? H : (H + off[0] + jitter() + tweak.h1 + 360) % 360, enemy2H = mood === 'mono' ? H : (H + off[1] + jitter() + tweak.h2 + 360) % 360, allyH = (H + off[2]) % 360;
  // danger stays in the red/orange family but is pushed away from the enemy hue when they collide
  let dangerH = 25; if (Math.abs(((enemyH - dangerH + 540) % 360) - 180) < 25) dangerH = 5;
  const dark = M.bgL < 0.5;
  const p = {
    ink: oklchToHex(M.inkL, 0.035, bgH), paper: oklchToHex(0.97, 0.02, 90),
    bg0: oklchToHex(M.bgL, M.bgC, bgH), bg1: oklchToHex(M.bgL + (dark ? 0.04 : -0.04), M.bgC * 1.1, bgH), bg2: oklchToHex(M.bgL + (dark ? 0.1 : -0.1), M.bgC * 1.3, bgH),
    player: oklchToHex(M.sprL + 0.03 + tweak.p, M.sprC, H), ally: oklchToHex(M.sprL + tweak.a, M.sprC * 0.9, allyH),
    enemy: oklchToHex(M.sprL - 0.06 + tweak.e, M.sprC * 1.15, enemyH), enemy2: oklchToHex(M.sprL - 0.1 + tweak.e2, M.sprC * 1.1, enemy2H),
    danger: oklchToHex(dark ? 0.64 : 0.58, 0.21, dangerH), pickup: oklchToHex((dark ? 0.88 : 0.74) + tweak.pk, 0.16, 95), gold: oklchToHex(0.82, 0.16, 80), heal: oklchToHex((dark ? 0.8 : 0.6) + tweak.hl, 0.17, 145),
    ui: oklchToHex(M.uiL, 0.06, bgH), uiLight: oklchToHex(M.uiL + 0.16, 0.08, bgH), text: oklchToHex(0.97, 0.02, 90),
    common: oklchToHex(0.8, 0.02, bgH), rare: oklchToHex(0.76, 0.12, 235), epic: oklchToHex(0.55, 0.21, 310), legendary: oklchToHex(0.79, 0.16, 70),
  };
  if (!dark) { p.text = oklchToHex(0.97, 0.02, 90); }
  return p;
}
/** Generate, then search lightness/hue tweaks until key roles stay distinguishable for colour-blind players. */
function make(opts) {
  let s = Number(opts.seed || 1) * 7919 + 17; const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const score = p => check(p).issues.reduce((t, i) => t + (i[0] === 'MAJOR' ? 10 : 1), 0);
  let best = makeOnce(opts), bestScore = score(best);
  for (let k = 0; k < 400 && bestScore > 0; k++) {
    const tw = { e: (rnd() - 0.6) * 0.36, e2: (rnd() - 0.6) * 0.36, a: (rnd() - 0.4) * 0.24, h1: (rnd() - 0.5) * 60, h2: (rnd() - 0.5) * 60, p: (rnd() - 0.5) * 0.16, hl: (rnd() - 0.5) * 0.24, pk: (rnd() - 0.5) * 0.2 };
    const p = makeOnce(opts, tw), sc = score(p);
    if (sc < bestScore) { best = p; bestScore = sc; }
  }
  return best;
}

// ---- checker
function check(p) {
  const issues = [], rows = [];
  const has = k => typeof p[k] === 'string' && p[k][0] === '#';
  const bg = has('bg0') ? 'bg0' : Object.keys(p).find(k => /^bg/.test(k));
  if (!bg) return { issues: [['MAJOR', 'no background colour key (expected bg0)']], rows };
  const roles = ['player', 'enemy', 'enemy2', 'danger', 'pickup', 'heal', 'ally', 'gold'].filter(has);
  for (const k of roles) {
    const cr = contrast(p[k], p[bg]), d = dist(p[k], p[bg]);
    rows.push(`  ${k.padEnd(10)} ${p[k]} vs ${bg} ${p[bg]}: contrast ${cr.toFixed(2)}:1, distance ${d.toFixed(2)}`);
    if (cr < 2.2 && d < 0.18) issues.push([['player', 'danger', 'enemy'].includes(k) ? 'MAJOR' : 'MINOR', `${k} ${p[k]} is hard to see on ${bg} ${p[bg]} (contrast ${cr.toFixed(1)}:1, distance ${d.toFixed(2)}; want contrast >= 2.5 or distance >= 0.2)`]);
  }
  const bl = oklab(p[bg]); const bgC = Math.hypot(bl[1], bl[2]);
  if (bgC > 0.08) issues.push(['MINOR', `background ${bg} is saturated (chroma ${bgC.toFixed(2)}): it competes with sprites; keep backgrounds calm (chroma < 0.07)`]);
  const pairs = [['player', 'enemy'], ['player', 'danger'], ['enemy', 'danger'], ['pickup', 'danger'], ['player', 'pickup'], ['enemy', 'enemy2'], ['heal', 'danger'], ['ally', 'enemy'], ['rare', 'epic'], ['epic', 'legendary'], ['common', 'rare']].filter(([a, b]) => has(a) && has(b));
  const cvdRows = [];
  for (const [a, b] of pairs) {
    const d = dist(p[a], p[b]);
    const sims = Object.entries(CVD).map(([n, M]) => [n, dist(simulate(p[a], M), simulate(p[b], M))]);
    const worst = sims.reduce((w, s) => s[1] < w[1] ? s : w, ['normal', d]);
    cvdRows.push(`  ${(a + ' vs ' + b).padEnd(22)} normal ${d.toFixed(2)}  ${sims.map(([n, v]) => n.slice(0, 5) + ' ' + v.toFixed(2)).join('  ')}`);
    if (d < 0.1) issues.push(['MAJOR', `${a} and ${b} are nearly the same colour (distance ${d.toFixed(2)}; want >= 0.15)`]);
    else if (worst[1] < 0.07 && /danger|enemy|player|pickup/.test(a + b)) issues.push(['MAJOR', `${a} vs ${b} become confusable with ${worst[0]} (distance ${worst[1].toFixed(2)}): also differ by brightness or SHAPE`]);
    else if (worst[1] < 0.07) issues.push(['MINOR', `${a} vs ${b} confusable with ${worst[0]} (distance ${worst[1].toFixed(2)})`]);
  }
  if (has('text') && has('ui')) { const cr = contrast(p.text, p.ui); rows.push(`  text on ui: ${cr.toFixed(2)}:1`); if (cr < 4.5) issues.push(['MAJOR', `text ${p.text} on ui ${p.ui} has contrast ${cr.toFixed(1)}:1 (want >= 4.5)`]); }
  if (has('text') && has('uiLight')) { const cr = contrast(p.text, p.uiLight); rows.push(`  text on uiLight (buttons): ${cr.toFixed(2)}:1`); if (cr < 3) issues.push(['MAJOR', `text ${p.text} on uiLight ${p.uiLight} has contrast ${cr.toFixed(1)}:1 (want >= 3 with outlined text, 4.5 without)`]); }
  if (has('ink') && has('paper')) { const cr = contrast(p.ink, p.paper); if (cr < 7) issues.push(['MINOR', `ink vs paper contrast only ${cr.toFixed(1)}:1: outlines will look weak`]); }
  return { issues, rows, cvdRows };
}

module.exports = async function palette(flags) {
  const sub = flags._[0] || 'check';
  let p, title;
  if (sub === 'make') { p = make(flags); title = `PALETTE make — hue ${flags.hue || 175}, mood ${flags.mood || 'dark'}, scheme ${flags.scheme || 'complement'}, seed ${flags.seed || 1}`; }
  else if (flags.file) { p = JSON.parse(fs.readFileSync(path.resolve(C.ROOT, flags.file), 'utf8')); title = `PALETTE check — ${flags.file}`; }
  else {
    const cfg = C.loadConfig(); const { page } = await C.openGame(flags, cfg, { probe: false });
    p = await page.evaluate(() => (window.__game && window.__game.palette) || (window.Art && Art.palette()) || null);
    if (!p) throw new C.FriendlyError('No palette found: set window.__game.palette (or use Art.setPalette)');
    title = 'PALETTE check — running game (__game.palette)';
  }
  const res = check(p);
  const order = { CRITICAL: 0, MAJOR: 1, MINOR: 2 }; res.issues.sort((a, b) => order[a[0]] - order[b[0]]);
  const L = [title, 'CHECKS:', ...(res.issues.length ? res.issues.map(([s, m]) => `  [${s}] ${m}`) : ['  [OK] palette passes all checks'])];
  L.push('', 'ROLES vs BACKGROUND:', ...res.rows, '', 'DISTINGUISHABILITY (OKLab distance; < 0.07 = confusable, >= 0.15 = clearly different):', ...(res.cvdRows || []));
  if (sub === 'make') {
    L.push('', 'PASTE INTO YOUR DATA FILE (then Art.setPalette(DATA.palette)):', 'palette: {');
    for (const [k, v] of Object.entries(p)) L.push(`  ${k}: '${v}',`);
    L.push('},', '', 'Next: try 2-3 variations (--seed, --scheme), keep the one with the fewest issues, then render sprites with it and run `forge sprites`.');
  }
  const text = L.join('\n');
  C.writeReport('palette.txt', text);
  console.log(text);
  return { issues: res.issues };
};
module.exports.make = make; module.exports.check = check;

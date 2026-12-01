/*
 * sprites — the sprite lab. Renders every sprite in window.__game.sprites on its own and
 * describes it in text: a letter-art silhouette (letters = palette colours), size, how full
 * it is, symmetry, whether it has an outline, colours used, whether it animates, whether it
 * draws outside its declared box, contrast against the game background, and which sprites
 * look too similar to each other. Also writes devtools/out/sprites.png (contact sheet) for the human.
 *
 *   node devtools/forge.js sprites                    all sprites, 20-column letter art
 *   node devtools/forge.js sprites --filter enemy     only names containing "enemy"
 *   node devtools/forge.js sprites --filter player --cols 40     big detailed view of one sprite
 *   node devtools/forge.js sprites --states           also render each state in sprite.states (e.g. idle/hurt/attack)
 *   options: --bg <palette key or #hex> background to judge contrast against (default bg0)
 *
 * Registry contract: __game.sprites = { name: { w, h, draw(ctx, t, opts), states?: ['idle','hurt'] } }
 * draw() must draw the sprite CENTRED on (0,0) and fit inside w x h (logical px).
 */
'use strict';
const path = require('path');
const fs = require('fs');
const C = require('../lib/core');

// Runs in the game page. Renders and measures each sprite.
const LAB = function (args) {
  const { filter, cols, withStates, bgKey } = args;
  const G = window.__game;
  if (!G || !G.sprites) return { error: 'window.__game.sprites is missing. Register every sprite: __game.sprites = { name: { w, h, draw(ctx, t, opts) } }' };
  const pal = G.palette || (window.Art && Art.palette()) || {};
  const palList = Object.entries(pal).filter(([k, v]) => typeof v === 'string' && v[0] === '#' && v.length >= 7).map(([k, v]) => ({ k, rgb: [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)] }));
  const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  palList.forEach((p, i) => { p.letter = LET[i] || '?'; });
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lab = (r, g, b) => { r = lin(r); g = lin(g); b = lin(b); const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.6300 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
  palList.forEach(p => { p.lab = lab(...p.rgb); });
  // exact palette colour -> UPPERCASE letter; a lighter/darker shade of it (same hue family) -> lowercase; else '?'
  const near = (r, g, b) => {
    const L = lab(r, g, b); let best = null, bd = 9, fam = null, fd = 9;
    for (const p of palList) {
      const d = Math.hypot(L[0] - p.lab[0], L[1] - p.lab[1], L[2] - p.lab[2]); if (d < bd) { bd = d; best = p; }
      const ab = Math.hypot(L[1] - p.lab[1], L[2] - p.lab[2]), dl = Math.abs(L[0] - p.lab[0]);
      if (dl <= 0.3 && ab <= 0.06 + dl * 0.25 && ab + dl * 0.5 < fd) { fd = ab + dl * 0.5; fam = p; }
    }
    if (bd <= 0.07) return { p: best, d: bd, ch: best.letter };
    if (fam) return { p: fam, d: 0.12, ch: fam.letter.toLowerCase(), shade: true };
    return { p: best, d: bd, ch: '?' };
  };
  const relLum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const contrast = (a, b) => { const x = relLum(a), y = relLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const bgHex = pal[bgKey] || bgKey || pal.bg0 || '#222222';
  const bgRgb = [parseInt(bgHex.slice(1, 3), 16), parseInt(bgHex.slice(3, 5), 16), parseInt(bgHex.slice(5, 7), 16)];
  const names = Object.keys(G.sprites).filter(n => !filter || n.toLowerCase().includes(filter.toLowerCase()));
  const out = [];
  const sheetItems = [];
  function render(def, t, opts) {
    const W = Math.ceil(def.w * 2), H = Math.ceil(def.h * 2);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.translate(W / 2, H / 2);
    let err = null;
    try { def.draw(ctx, t, opts || {}); } catch (e) { err = String(e.message || e); }
    return { c, ctx, W, H, err, data: ctx.getImageData(0, 0, W, H).data };
  }
  for (const name of names) {
    const def = G.sprites[name];
    if (!def || typeof def.draw !== 'function' || !(def.w > 0) || !(def.h > 0)) { out.push({ name, error: 'needs { w, h, draw(ctx, t, opts) }' }); continue; }
    const states = withStates && Array.isArray(def.states) ? def.states : [null];
    for (const st of states) {
      const label = st ? `${name} [${st}]` : name;
      const r0 = render(def, 0, st ? { state: st } : {}), r1 = render(def, 0.37, st ? { state: st } : {}), r2 = render(def, 1.13, st ? { state: st } : {});
      if (r0.err) { out.push({ name: label, error: 'draw() threw: ' + r0.err }); continue; }
      const { W, H, data } = r0;
      let x0 = W, y0 = H, x1 = -1, y1 = -1, filled = 0;
      const mask = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = data[(y * W + x) * 4 + 3]; if (a > 60) { mask[y * W + x] = 1; filled++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      if (!filled) { out.push({ name: label, error: 'draws nothing (fully transparent). Is it drawn centred on (0,0)? Is a colour undefined?' }); continue; }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      // overflow beyond declared w x h (centred)
      const dx0 = W / 2 - def.w / 2, dy0 = H / 2 - def.h / 2;
      const over = Math.max(0, dx0 - x0, x1 - (dx0 + def.w), dy0 - y0, y1 - (dy0 + def.h));
      // colours (by palette) and outline detection
      const colorCount = new Map(); let off = 0, rs = 0, gs = 0, bs = 0, edge = 0, darkEdge = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * W + x; if (!mask[i]) continue;
        const p = i * 4, r = data[p], g = data[p + 1], b = data[p + 2];
        rs += r; gs += g; bs += b;
        if (data[p + 3] < 160) continue;   // soft shadows / glows: not part of the colour analysis
        const n = near(r, g, b); if (n.ch === '?') off++;
        if (n.p) colorCount.set(n.p.k, (colorCount.get(n.p.k) || 0) + 1);
        const isEdge = !mask[i - 1] || !mask[i + 1] || !mask[i - W] || !mask[i + W];
        if (isEdge) { edge++; if (lab(r, g, b)[0] < 0.35) darkEdge++; }
      }
      const avg = [Math.round(rs / filled), Math.round(gs / filled), Math.round(bs / filled)];
      const colors = [...colorCount.entries()].sort((a, b) => b[1] - a[1]).filter(e => e[1] / filled > 0.03).map(e => `${e[0]} ${Math.round(e[1] / filled * 100)}%`);
      // symmetry (left-right mirror IoU inside bbox)
      let inter = 0, uni = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const a = mask[y * W + x], b = mask[y * W + (x1 - (x - x0))]; if (a && b) inter++; if (a || b) uni++; }
      // 16x16 normalised silhouette for look-alike detection
      const sil = []; for (let gy = 0; gy < 16; gy++) for (let gx = 0; gx < 16; gx++) { const sx = x0 + Math.floor((gx + 0.5) * bw / 16), sy = y0 + Math.floor((gy + 0.5) * bh / 16); sil.push(mask[sy * W + sx]); }
      // animation: pixel difference across time
      let diff = 0; for (let i = 0; i < data.length; i += 16) { if (Math.abs(data[i + 3] - r1.data[i + 3]) > 40 || Math.abs(data[i] - r2.data[i]) > 40) diff++; }
      const motion = diff / (data.length / 16) * 100;
      // letter art
      const ccols = Math.max(6, Math.min(80, cols)), crows = Math.max(3, Math.round(ccols * bh / bw / 2));
      const art = [];
      for (let ry = 0; ry < crows; ry++) {
        let line = '';
        for (let rx = 0; rx < ccols; rx++) {
          const ax = x0 + Math.floor(rx * bw / ccols), bx = x0 + Math.floor((rx + 1) * bw / ccols), ay = y0 + Math.floor(ry * bh / crows), by = y0 + Math.floor((ry + 1) * bh / crows);
          const cnt = new Map(); let tot = 0, solid = 0, soft = 0;
          for (let y = ay; y < Math.max(ay + 1, by); y++) for (let x = ax; x < Math.max(ax + 1, bx); x++) { tot++; const i = y * W + x; if (!mask[i]) continue; const p = i * 4; if (data[p + 3] < 160) { soft++; continue; } solid++; const n = near(data[p], data[p + 1], data[p + 2]); cnt.set(n.ch, (cnt.get(n.ch) || 0) + 1); }
          if (solid / tot < 0.3) { line += soft / tot >= 0.3 ? ',' : '.'; continue; }
          let bl = '?', bn = -1; for (const [k, v] of cnt) if (v > bn) { bn = v; bl = k; }
          line += bl;
        }
        art.push(line);
      }
      const used = new Set(art.join('').toUpperCase().split(''));
      out.push({
        name: label, declared: [Math.round(def.w), Math.round(def.h)], drawn: [bw, bh], overflow: Math.round(over), fill: Math.round(filled / (bw * bh) * 100),
        symmetry: Math.round(inter / Math.max(1, uni) * 100), outline: edge ? Math.round(darkEdge / edge * 100) : 0,
        colors, offPalette: Math.round(off / filled * 100), avg, avgHex: '#' + avg.map(v => v.toString(16).padStart(2, '0')).join(''),
        contrastBg: Math.round(contrast(avg, bgRgb) * 10) / 10, motion: Math.round(motion * 10) / 10, sil, art,
        legend: palList.filter(p => used.has(p.letter)).map(p => `${p.letter}=${p.k}`).join(' '),
      });
      sheetItems.push({ label, c: r0.c, w: def.w, h: def.h });
    }
  }
  // contact sheet
  let sheet = null;
  if (sheetItems.length) {
    const cell = 170, per = Math.min(8, sheetItems.length), rows = Math.ceil(sheetItems.length / per);
    const sc = document.createElement('canvas'); sc.width = per * cell; sc.height = rows * (cell + 26);
    const sx = sc.getContext('2d'); sx.fillStyle = bgHex; sx.fillRect(0, 0, sc.width, sc.height);
    sheetItems.forEach((it, i) => {
      const cx = (i % per) * cell, cy = Math.floor(i / per) * (cell + 26);
      const k = Math.min(1.6, (cell - 30) / Math.max(it.w, it.h));
      sx.drawImage(it.c, cx + cell / 2 - it.c.width * k / 2, cy + cell / 2 - it.c.height * k / 2, it.c.width * k, it.c.height * k);
      sx.fillStyle = '#ffffff'; sx.font = '14px sans-serif'; sx.textAlign = 'center'; sx.fillText(it.label.slice(0, 22), cx + cell / 2, cy + cell + 14);
    });
    sheet = sc.toDataURL('image/png').split(',')[1];
  }
  return { sprites: out, sheet, bg: bgHex, total: Object.keys(G.sprites).length };
};

module.exports = async function sprites(flags) {
  const cfg = C.loadConfig();
  const { page, logs } = await C.openGame(flags, cfg);
  const res = await page.evaluate(LAB, { filter: flags.filter || null, cols: Number(flags.cols || 20), withStates: !!flags.states, bgKey: flags.bg || 'bg0' });
  if (res.error) throw new C.FriendlyError(res.error);
  const L = [`SPRITE LAB — ${res.sprites.length} of ${res.total} sprites (background for contrast: ${res.bg})`];
  const issues = [];
  for (const s of res.sprites) {
    if (s.error) { L.push(`\n### ${s.name}\n  [CRITICAL] ${s.error}`); issues.push(['CRITICAL', `${s.name}: ${s.error}`]); continue; }
    L.push(`\n### ${s.name}   declared ${s.declared[0]}x${s.declared[1]}, drawn ${s.drawn[0]}x${s.drawn[1]}`);
    L.push(`  fill ${s.fill}% of its box | symmetry ${s.symmetry}% | dark outline on ${s.outline}% of edge | animates: ${s.motion < 0.5 ? 'NO (static)' : s.motion < 3 ? 'subtle' : 'yes'} (${s.motion}%)`);
    L.push(`  colours: ${s.colors.join(', ')}${s.offPalette > 10 ? `  (${s.offPalette}% off-palette)` : ''} | average ${s.avgHex}, contrast vs background ${s.contrastBg}:1`);
    L.push(`  letters: ${s.legend}  (lowercase = shaded/lit variant of that colour, ',' = soft shadow, '.' = transparent, '?' = not in palette)`);
    s.art.forEach(r => L.push('    ' + r));
    if (s.overflow > Math.max(4, Math.max(...s.declared) * 0.1)) issues.push(['MAJOR', `${s.name} draws ${s.overflow}px outside its declared ${s.declared.join('x')} box (fix w/h or the drawing; caches and hitboxes rely on it)`]);
    if (s.contrastBg < 1.6) issues.push(['MAJOR', `${s.name} average colour ${s.avgHex} is too close to the background (${s.contrastBg}:1). Add a dark outline or change its colour.`]);
    if (s.outline < 35 && s.drawn[0] > 12) issues.push(['MINOR', `${s.name} has a dark outline on only ${s.outline}% of its edge (house style expects a clear outline)`]);
    if (s.offPalette > 15) issues.push(['MINOR', `${s.name}: ${s.offPalette}% of pixels are off-palette`]);
  }
  // look-alikes
  const ok = res.sprites.filter(s => !s.error && !/\[/.test(s.name));
  const sim = [];
  for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) {
    const a = ok[i], b = ok[j]; let inter = 0, uni = 0;
    for (let k = 0; k < 256; k++) { if (a.sil[k] && b.sil[k]) inter++; if (a.sil[k] || b.sil[k]) uni++; }
    const iou = inter / Math.max(1, uni), cd = Math.hypot(a.avg[0] - b.avg[0], a.avg[1] - b.avg[1], a.avg[2] - b.avg[2]) / 441;
    if (iou >= 0.88 && cd < 0.08) sim.push(['MAJOR', `${a.name} and ${b.name} look almost the same (shape ${Math.round(iou * 100)}% identical, colours close). Players will confuse them.`]);
    else if (iou >= 0.92 && [a.name, b.name].every(n => /enemy|foe|mob|boss|unit|tower|card|item|weapon/i.test(n)) && a.name.split(':')[0] === b.name.split(':')[0]) sim.push(['MINOR', `${a.name} and ${b.name} share the same silhouette (${Math.round(iou * 100)}%) and differ only by colour. Colour-blind players need a shape difference too.`]);
  }
  issues.push(...sim);
  const order = { CRITICAL: 0, MAJOR: 1, MINOR: 2 };
  issues.sort((p, q) => order[p[0]] - order[q[0]]);
  L.splice(1, 0, 'CHECKS:', ...(issues.length ? issues.map(([s, m]) => `  [${s}] ${m}`) : ['  [OK] no automatic problems']));
  if (res.sheet) { const f = path.join(C.ensureDir(C.OUT), 'sprites.png'); fs.writeFileSync(f, Buffer.from(res.sheet, 'base64')); L.push(`\n(contact sheet for the human: ${C.rel(f)})`); }
  const lb = C.logsBlock(logs, null); if (lb) L.splice(1, 0, lb);
  const text = L.join('\n');
  C.writeReport('sprites.txt', text);
  await page.context().close();
  console.log(text);
  return { issues };
};

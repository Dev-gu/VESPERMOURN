/*
 * vision-page.js — runs INSIDE a blank Chromium page (no game code there).
 * Turns a screenshot (PNG, base64) into numbers and text a text-only model can read:
 * palette legend, letter grid, object list, text readability, composition, motion.
 * Exposes window.__analyze(b64, opts). Zero dependencies.
 */
(function () {
  'use strict';
  const toLin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) LIN[i] = toLin(i);
  function oklab(r, g, b) {
    r = LIN[r]; g = LIN[g]; b = LIN[b];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  const hex2 = n => n.toString(16).padStart(2, '0');
  const toHex = (r, g, b) => '#' + hex2(r) + hex2(g) + hex2(b);
  function parseCol(c) {
    if (!c || typeof c !== 'string') return null;
    c = c.trim();
    if (c[0] === '#') {
      let h = c.slice(1); if (h.length <= 4) h = h.split('').map(x => x + x).join('');
      const n = parseInt(h.slice(0, 6), 16); if (Number.isNaN(n)) return null;
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255, h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
    }
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (m) { const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    // named colours: let the browser resolve them
    const cv = document.createElement('canvas').getContext('2d'); cv.fillStyle = '#010203'; cv.fillStyle = c;
    if (cv.fillStyle === '#010203' && c !== '#010203') return null;
    return parseCol(cv.fillStyle);
  }
  function relLum(rgb) { return 0.2126 * LIN[rgb[0]] + 0.7152 * LIN[rgb[1]] + 0.0722 * LIN[rgb[2]]; }
  function contrast(a, b) { const la = relLum(a), lb = relLum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }

  /** Human words for a colour, e.g. "dark teal", "pale yellow", "near-black". */
  function colorName(rgb) {
    const [L, A, B] = oklab(rgb[0], rgb[1], rgb[2]);
    const C = Math.hypot(A, B); let h = Math.atan2(B, A) * 180 / Math.PI; if (h < 0) h += 360;
    let light = L < 0.25 ? 'very dark' : L < 0.42 ? 'dark' : L < 0.68 ? '' : L < 0.85 ? 'light' : 'pale';
    if (C < 0.035) {
      if (L < 0.2) return 'near-black'; if (L > 0.93) return 'white';
      return (L < 0.45 ? 'dark ' : L > 0.75 ? 'light ' : '') + 'grey';
    }
    let hue;
    if (h < 20 || h >= 350) hue = 'pink-red'; else if (h < 40) hue = 'red'; else if (h < 65) hue = 'orange'; else if (h < 95) hue = 'amber';
    else if (h < 115) hue = 'yellow'; else if (h < 135) hue = 'lime'; else if (h < 160) hue = 'green'; else if (h < 185) hue = 'teal';
    else if (h < 215) hue = 'cyan'; else if (h < 245) hue = 'sky blue'; else if (h < 270) hue = 'blue'; else if (h < 295) hue = 'indigo';
    else if (h < 320) hue = 'purple'; else hue = 'magenta';
    if ((hue === 'orange' || hue === 'amber' || hue === 'red') && L < 0.5 && C < 0.13) hue = 'brown';
    if (C < 0.07) light = (light ? light + ' ' : '') + 'greyish';
    return (light ? light + ' ' : '') + hue;
  }

  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

  /**
   * opts: { palette: [{name, hex}] | null, grid: 64, zoom: {x,y,w,h} | null, texts: [...], labels: [...],
   *         prevSig: string | null, maxObjects: 25, maxColors: 16 }
   * texts: [{ s, kind, x0, y0, x1, y1, fill, stroke, lw, size, alpha }] in screenshot px
   * labels: [{ label, x, y, w, h, kind:'entity'|'ui'|'player' }] in screenshot px
   */
  window.__analyze = async function (b64, opts) {
    opts = opts || {};
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const W0 = img.naturalWidth, H0 = img.naturalHeight;
    const cv = document.createElement('canvas'); cv.width = W0; cv.height = H0;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
    const data = cx.getImageData(0, 0, W0, H0).data;
    const R = opts.zoom ? {
      x: Math.max(0, Math.round(opts.zoom.x)), y: Math.max(0, Math.round(opts.zoom.y)),
      w: Math.min(W0 - Math.max(0, Math.round(opts.zoom.x)), Math.round(opts.zoom.w)), h: Math.min(H0 - Math.max(0, Math.round(opts.zoom.y)), Math.round(opts.zoom.h)),
    } : { x: 0, y: 0, w: W0, h: H0 };
    if (R.w < 4 || R.h < 4) return { error: 'zoom region is outside the screenshot' };

    // ---- sample raster (about 640 px wide)
    const step = Math.max(1, Math.round(R.w / 640));
    const SW = Math.floor(R.w / step), SH = Math.floor(R.h / step), N = SW * SH;
    const sR = new Uint8Array(N), sG = new Uint8Array(N), sB = new Uint8Array(N);
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
      const p = ((R.y + y * step) * W0 + (R.x + x * step)) * 4, i = y * SW + x;
      sR[i] = data[p]; sG[i] = data[p + 1]; sB[i] = data[p + 2];
    }

    // ---- palette: given (game palette) and/or auto-clustered
    const qkey = (r, g, b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const hist = new Map();
    for (let i = 0; i < N; i++) { const k = qkey(sR[i], sG[i], sB[i]); const h = hist.get(k); if (h) { h.n++; h.r += sR[i]; h.g += sG[i]; h.b += sB[i]; } else hist.set(k, { n: 1, r: sR[i], g: sG[i], b: sB[i] }); }
    const bins = [...hist.values()].map(h => { const r = Math.round(h.r / h.n), g = Math.round(h.g / h.n), b = Math.round(h.b / h.n); return { n: h.n, rgb: [r, g, b], lab: oklab(r, g, b) }; }).sort((a, b) => b.n - a.n);
    const pal = [];
    const maxColors = opts.maxColors || 16;
    const given = (opts.palette || []).map(p => { const c = parseCol(p.hex); return c ? { name: p.name, rgb: [c[0], c[1], c[2]], lab: oklab(c[0], c[1], c[2]), given: true, n: 0 } : null; }).filter(Boolean);
    // dedupe given colours that are visually identical
    for (const g of given) if (!pal.some(p => dist(p.lab, g.lab) < 0.015)) pal.push(g);
    const MERGE = 0.065;
    for (const b of bins) {
      let best = -1, bd = 1e9;
      for (let j = 0; j < pal.length; j++) { const d = dist(pal[j].lab, b.lab); if (d < bd) { bd = d; best = j; } }
      if (best >= 0 && bd < MERGE) { const p = pal[best]; if (!p.given) { const t = b.n / (p.n + b.n); p.lab = p.lab.map((v, k) => v + (b.lab[k] - v) * t); p.rgb = p.rgb.map((v, k) => Math.round(v + (b.rgb[k] - v) * t)); } p.n += b.n; continue; }
      if (pal.length < maxColors + given.length && b.n / N > 0.0015) pal.push({ rgb: b.rgb.slice(), lab: b.lab.slice(), n: b.n, given: false });
      else if (best >= 0) pal[best].n += b.n;
    }
    // ---- assign every sample to its nearest palette colour (cached by quantised key)
    const cache = new Int16Array(32768).fill(-1);
    const idx = new Uint8Array(N);
    const offPal = new Uint8Array(N);
    const counts = new Array(pal.length).fill(0);
    for (let i = 0; i < N; i++) {
      const k = qkey(sR[i], sG[i], sB[i]);
      let v = cache[k];
      if (v < 0) {
        const lab = oklab(sR[i], sG[i], sB[i]); let best = 0, bd = 1e9;
        for (let j = 0; j < pal.length; j++) { const d = dist(pal[j].lab, lab); if (d < bd) { bd = d; best = j; } }
        v = best | (bd > 0.11 ? 0x100 : 0); cache[k] = v;
      }
      idx[i] = v & 0xff; offPal[i] = v >> 8; counts[v & 0xff]++;
    }
    // order palette by share; letters A.. in that order; drop unused
    const order = pal.map((p, j) => ({ p, j, n: counts[j] })).filter(o => o.n > 0).sort((a, b) => b.n - a.n);
    const remap = new Int16Array(pal.length).fill(-1); order.forEach((o, k) => { remap[o.j] = k; });
    for (let i = 0; i < N; i++) idx[i] = remap[idx[i]];
    const P = order.map((o, k) => ({ letter: k === 0 ? '.' : LETTERS[k - 1], hex: toHex(o.p.rgb[0], o.p.rgb[1], o.p.rgb[2]), rgb: o.p.rgb, name: o.p.name || colorName(o.p.rgb), auto: !o.p.given, share: o.n / N }));
    // solidity: share of a colour's pixels whose right/down neighbours match (big flat areas ~1)
    const same = new Array(P.length).fill(0);
    for (let y = 0; y < SH - 1; y++) for (let x = 0; x < SW - 1; x++) { const i = y * SW + x, v = idx[i]; if (idx[i + 1] === v && idx[i + SW] === v) same[v]++; }
    P.forEach((p, k) => { p.solid = same[k] / Math.max(1, p.share * N); p.background = k === 0 || (p.share >= 0.08 && p.solid > 0.85); });
    const isBg = P.map(p => p.background);

    // ---- letter grid (square cells). The grid is drawn AFTER pattern detection so it can favour real objects.
    const cols = Math.max(8, Math.min(160, opts.grid || 64));
    const rows = Math.max(4, Math.round(cols * R.h / R.w));
    const cellW = SW / cols, cellH = SH / rows;
    const grid = [], sig = [];
    const cellCount = new Int32Array(P.length);
    function buildGrid() {
      for (let r = 0; r < rows; r++) {
        let line = '';
        for (let c = 0; c < cols; c++) {
          cellCount.fill(0); let tot = 0;
          const x0 = Math.floor(c * cellW), x1 = Math.max(x0 + 1, Math.floor((c + 1) * cellW)), y0 = Math.floor(r * cellH), y1 = Math.max(y0 + 1, Math.floor((r + 1) * cellH));
          for (let y = y0; y < y1 && y < SH; y++) for (let x = x0; x < x1 && x < SW; x++) { cellCount[idx[y * SW + x]]++; tot++; }
          let best = 0, bn = -1, fg = -1, fgn = 0, fgTot = 0;
          for (let k = 0; k < P.length; k++) {
            if (cellCount[k] > bn) { bn = cellCount[k]; best = k; }
            if (!isBg[k]) { fgTot += cellCount[k]; if (cellCount[k] > fgn) { fgn = cellCount[k]; fg = k; } }
          }
          // objects win the cell when they cover >= 20% of it (so small sprites and outlines show up)
          const pick = fg >= 0 && fgTot / tot >= 0.2 ? fg : best;
          line += P[pick].letter;
          sig.push(pick);
        }
        grid.push(line);
      }
    }

    // ---- objects: connected components of non-background samples
    const lab = new Int32Array(N);
    const qx = new Int32Array(N);
    function components(bgMask) {
      lab.fill(-1);
      const comps = [];
      for (let i = 0; i < N; i++) {
        if (lab[i] >= 0 || bgMask[idx[i]]) continue;
        const id = comps.length; let head = 0, tail = 0; qx[tail++] = i; lab[i] = id;
        const cc = { n: 0, x0: 1e9, y0: 1e9, x1: -1, y1: -1, sx: 0, sy: 0, colors: new Map() };
        while (head < tail) {
          const j = qx[head++], x = j % SW, y = (j / SW) | 0;
          cc.n++; cc.sx += x; cc.sy += y; if (x < cc.x0) cc.x0 = x; if (x > cc.x1) cc.x1 = x; if (y < cc.y0) cc.y0 = y; if (y > cc.y1) cc.y1 = y;
          cc.colors.set(idx[j], (cc.colors.get(idx[j]) || 0) + 1);
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue; const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= SW || ny >= SH) continue;
            const k = ny * SW + nx; if (lab[k] < 0 && !bgMask[idx[k]]) { lab[k] = id; qx[tail++] = k; }
          }
        }
        comps.push(cc);
      }
      return comps;
    }
    // background PATTERNS (grid lines, stripes, dot fields): a colour present in most of an 8x8 coarse grid
    // of the screen but covering little area is texture, not an object
    {
      const GX = 8, GY = 8, cnt = new Array(P.length).fill(null).map(() => new Int32Array(GX * GY));
      for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) cnt[idx[y * SW + x]][Math.min(GY - 1, (y * GY / SH) | 0) * GX + Math.min(GX - 1, (x * GX / SW) | 0)]++;
      const cellPx = N / (GX * GY), need = Math.max(2, cellPx * 0.003);
      P.forEach((p, k) => {
        if (isBg[k] || p.share > 0.25) return;
        let cov = 0; for (let c = 0; c < GX * GY; c++) if (cnt[k][c] >= need) cov++;
        if (cov / (GX * GY) >= 0.55) { isBg[k] = true; p.background = true; p.pattern = true; }
      });
    }
    buildGrid();
    const sigStr = sig.map(v => LETTERS[v] || '?').join('');
    // ---- motion vs previous shot (same grid size)
    let motion = null;
    if (opts.prevSig && opts.prevSig.length === sigStr.length) {
      let changed = 0; const mcols = Math.min(cols, 48), mrows = Math.max(2, Math.round(mcols * rows / cols));
      const mgrid = [];
      for (let r = 0; r < mrows; r++) {
        let line = '';
        for (let c = 0; c < mcols; c++) {
          const r0 = Math.floor(r * rows / mrows), r1 = Math.floor((r + 1) * rows / mrows), c0 = Math.floor(c * cols / mcols), c1 = Math.floor((c + 1) * cols / mcols);
          let ch = false;
          for (let rr = r0; rr < Math.max(r0 + 1, r1); rr++) for (let cc = c0; cc < Math.max(c0 + 1, c1); cc++) { const k = rr * cols + cc; if (opts.prevSig[k] !== sigStr[k]) ch = true; }
          line += ch ? '#' : '.';
        }
        mgrid.push(line);
      }
      for (let k = 0; k < sigStr.length; k++) if (opts.prevSig[k] !== sigStr[k]) changed++;
      motion = { changedPct: Math.round(changed / sigStr.length * 1000) / 10, grid: mgrid };
    }

    let comps = components(isBg);
    comps.forEach((c, ci) => { c.ci = ci; });
    const toPx = (sx, sy) => [Math.round(R.x + sx * step), Math.round(R.y + sy * step)];
    const texts = (opts.texts || []).filter(t => t.x1 > R.x && t.y1 > R.y && t.x0 < R.x + R.w && t.y0 < R.y + R.h);
    const textCover = (x0, y0, x1, y1) => { const area = Math.max(1, (x1 - x0) * (y1 - y0)); let best = 0; for (const t of texts) { const ix = Math.min(x1, t.x1 + 4) - Math.max(x0, t.x0 - 4), iy = Math.min(y1, t.y1 + 4) - Math.max(y0, t.y0 - 4); if (ix > 0 && iy > 0) best = Math.max(best, ix * iy / area); } return best; };
    const minN = Math.max(6, N * 0.00004);
    let objs = comps.filter(c => c.n >= minN).map(c => {
      const [x0, y0] = toPx(c.x0, c.y0), [x1, y1] = toPx(c.x1 + 1, c.y1 + 1);
      const w = x1 - x0, h = y1 - y0, cxp = Math.round(R.x + (c.sx / c.n) * step), cyp = Math.round(R.y + (c.sy / c.n) * step);
      const fill = c.n / ((c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1));
      const cl = [...c.colors.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).filter(e => e[1] / c.n > 0.08).map(e => P[e[0]].letter);
      const aspect = w / Math.max(1, h);
      let shape = aspect > 2.2 ? 'wide' : aspect < 0.45 ? 'tall' : fill > 0.9 ? 'boxy' : fill > 0.62 ? 'round/solid' : fill > 0.35 ? 'irregular' : 'thin/outline';
      if (w > R.w * 0.8 && h < R.h * 0.15) shape = 'band (spans width)';
      const touchesEdge = x0 <= R.x + 1 || y0 <= R.y + 1 || x1 >= R.x + R.w - 1 || y1 >= R.y + R.h - 1;
      const topColor = [...c.colors.entries()].sort((a, b) => b[1] - a[1])[0][0];
      return { ci: c.ci, sb: [c.x0, c.y0, c.x1, c.y1], top: topColor, n: c.n, area: Math.round(c.n * step * step), x: cxp, y: cyp, x0, y0, w, h, colors: cl.join('+'), shape, touchesEdge, text: textCover(x0, y0, x1, y1) >= 0.7 };
    });
    // labels from the game's own state (player, entities, ui)
    const labels = opts.labels || [];
    const inside = (L, o, pad) => L.x >= o.x0 - o.w * pad - 4 && L.x <= o.x0 + o.w * (1 + pad) + 4 && L.y >= o.y0 - o.h * pad - 4 && L.y <= o.y0 + o.h * (1 + pad) + 4;
    const cand = objs.filter(o => !o.text);
    labels.forEach(L => {
      if (L.kind === 'ui') return;
      let best = null, bs = 1e18;
      for (const o of cand) { if (!inside(L, o, 0.15)) continue; const score = o.w * o.h + Math.hypot(L.x - o.x, L.y - o.y) * 50; if (score < bs) { bs = score; best = o; } }
      if (best && (!best.label || L.kind === 'player')) { best.label = L.label; best.kind = L.kind; }
      else if (best && best.label && best.extra == null) best.extra = 1; else if (best) best.extra++;
    });
    // how well does the player stand out from what is directly around it?
    for (const o of objs) {
      if (o.kind !== 'player') continue;
      const [a0, b0, a1, b1] = o.sb, ex = Math.round((a1 - a0 + 1) * 0.4) + 2, ey = Math.round((b1 - b0 + 1) * 0.4) + 2;
      const ring = new Map();
      for (let y = Math.max(0, b0 - ey); y <= Math.min(SH - 1, b1 + ey); y++) for (let x = Math.max(0, a0 - ex); x <= Math.min(SW - 1, a1 + ex); x++) {
        const i = y * SW + x; if (lab[i] === o.ci) continue; ring.set(idx[i], (ring.get(idx[i]) || 0) + 1);
      }
      let bk = 0, bn = -1; for (const [k, n] of ring) if (n > bn) { bn = n; bk = k; }
      let main = o.top;
      const cs = [...comps[o.ci].colors.entries()].sort((a, b) => b[1] - a[1]);
      const lightEnough = k => oklab(...P[k].rgb)[0] >= 0.3;
      if (!lightEnough(main)) { const alt = cs.find(([k, n]) => lightEnough(k) && n >= comps[o.ci].n * 0.2); if (alt) main = alt[0]; }
      const pc = P[main].rgb, bc = P[bk].rgb;
      o.standout = { playerColor: P[main].hex, around: P[bk].hex, contrast: Math.round(contrast(pc, bc) * 10) / 10, deltaE: Math.round(dist(oklab(...pc), oklab(...bc)) * 100) / 100 };
    }
    const nonText = objs.filter(o => !o.text);
    const textBlobs = objs.length - nonText.length;
    const maxO = opts.maxObjects || 25;
    const shown = nonText.sort((a, b) => (b.label ? 1e9 : 0) + b.n - (a.label ? 1e9 : 0) - a.n).slice(0, maxO).sort((a, b) => (a.y - b.y) || (a.x - b.x)).map(o => { const { ci, sb, top, ...rest } = o; return rest; });
    const invisible = labels.filter(L => L.kind !== 'ui' && L.x >= R.x + 2 && L.y >= R.y + 2 && L.x <= R.x + R.w - 2 && L.y <= R.y + R.h - 2 && !cand.some(o => inside(L, o, 0.6)) && !cand.some(o => Math.hypot(o.x - L.x, o.y - L.y) < Math.max(40, (L.w || 0) * 1.5)));

    // re-render a text's glyphs at its screen box -> list of screen pixel indexes covered by solid glyph interior
    function glyphMask(g) {
      if (g._mask !== undefined) return g._mask;
      g._mask = null;
      try {
        if (!/(\d+(?:\.\d+)?)px/.test(g.font || '')) return null;
        const font = g.font.replace(/(\d+(?:\.\d+)?)px/, (g.size).toFixed(2) + 'px');
        const bw = Math.ceil(g.x1 - g.x0) + 2, bh = Math.ceil(g.y1 - g.y0) + 2; if (bw < 4 || bh < 4 || bw > 3000 || bh > 1000) return null;
        const oc = document.createElement('canvas'); oc.width = bw; oc.height = bh; const ox = oc.getContext('2d', { willReadFrequently: true });
        ox.font = font; ox.textAlign = 'left'; ox.textBaseline = 'alphabetic';
        const mt = ox.measureText(g.s);
        ox.fillStyle = '#fff'; ox.fillText(g.s, 1 + (mt.actualBoundingBoxLeft || 0), 1 + (mt.actualBoundingBoxAscent || 0));
        const md = ox.getImageData(0, 0, bw, bh).data, out = [];
        const X0 = Math.round(g.x0) - 1, Y0 = Math.round(g.y0) - 1;
        for (let y = 1; y < bh - 1; y++) for (let x = 1; x < bw - 1; x++) {
          if (md[(y * bw + x) * 4 + 3] < 220) continue;
          const sx = X0 + x, sy = Y0 + y; if (sx >= 0 && sy >= 0 && sx < W0 && sy < H0) out.push(sy * W0 + sx);
        }
        g._mask = out;
      } catch (e) { g._mask = null; }
      return g._mask;
    }
    /** Share of glyph pixels that show the text colour (1 px tolerance). exclude: Set of pixel indexes to skip. */
    function glyphVisibility(g, fc, exclude) {
      const mask = glyphMask(g); if (!mask) return null;
      const flab = oklab(fc[0], fc[1], fc[2]);
      let inside = 0, match = 0;
      for (const pi of mask) {
        if (exclude && (exclude.has(pi) || exclude.has(pi - 1) || exclude.has(pi + 1) || exclude.has(pi - W0) || exclude.has(pi + W0))) continue;
        inside++;
        const sx = pi % W0, sy = (pi / W0) | 0; let ok = false;
        for (let dy = -1; dy <= 1 && !ok; dy++) for (let dx = -1; dx <= 1 && !ok; dx++) {
          const qx = sx + dx, qy = sy + dy; if (qx < 0 || qy < 0 || qx >= W0 || qy >= H0) continue;
          const p = (qy * W0 + qx) * 4; if (dist(oklab(data[p], data[p + 1], data[p + 2]), flab) < 0.09) ok = true;
        }
        if (ok) match++;
      }
      return inside >= 12 ? match / inside : null;
    }
    // ---- text readability (needs full-res pixels)
    const textReport = [];
    const groups = [];
    for (const t of texts) {
      let g = groups.find(G => G.s === t.s && Math.abs(G.x0 - t.x0) < 6 && Math.abs(G.y0 - t.y0) < 8);
      if (!g) { g = { s: t.s, x0: t.x0, y0: t.y0, x1: t.x1, y1: t.y1, fill: null, stroke: null, lw: 0, size: t.size, alpha: t.alpha }; groups.push(g); }
      g.x0 = Math.min(g.x0, t.x0); g.y0 = Math.min(g.y0, t.y0); g.x1 = Math.max(g.x1, t.x1); g.y1 = Math.max(g.y1, t.y1);
      if (t.kind === 'fill') { g.fill = t.fill || null; g.gradient = !t.fill; g.alpha = t.alpha; g.font = t.font; g.rot = t.rot; g.dom = t.dom; }
      if (t.kind === 'stroke' && t.stroke && (t.lw || 0) >= 1.5) { const sc = parseCol(t.stroke); if (sc && sc[3] > 0.6) { g.stroke = t.stroke; g.lw = Math.max(g.lw, t.lw); } }
      g.size = Math.max(g.size || 0, t.size || 0);
    }
    for (const g of groups) {
      const fc = parseCol(g.fill);
      const issues = [];
      const x0 = Math.max(0, Math.floor(g.x0)), y0 = Math.max(0, Math.floor(g.y0)), x1 = Math.min(W0, Math.ceil(g.x1)), y1 = Math.min(H0, Math.ceil(g.y1));
      const off = g.x1 < 0 || g.y1 < 0 || g.x0 > W0 || g.y0 > H0;
      const partial = !off && (g.x0 < -1 || g.y0 < -1 || g.x1 > W0 + 1 || g.y1 > H0 + 1);
      let cr = null, bgHex = null, glyphPx = 0;
      if (g.gradient && !off) issues.length = 0;
      if (!off && fc && !g.gradient && x1 > x0 && y1 > y0) {
        const sc = parseCol(g.stroke); const flab = oklab(fc[0], fc[1], fc[2]); const slab = sc ? oklab(sc[0], sc[1], sc[2]) : null;
        const bgCount = new Map();
        const st = Math.max(1, Math.floor(Math.min(x1 - x0, y1 - y0) / 24));
        // background sampled in a ring just outside the text box
        const pad = Math.max(3, Math.round((y1 - y0) * 0.25));
        for (let y = Math.max(0, y0 - pad); y < Math.min(H0, y1 + pad); y += st) for (let x = Math.max(0, x0 - pad); x < Math.min(W0, x1 + pad); x += st) {
          const p = (y * W0 + x) * 4, L = oklab(data[p], data[p + 1], data[p + 2]);
          const inside = x >= x0 && x < x1 && y >= y0 && y < y1;
          if (dist(L, flab) < 0.07) { if (inside) glyphPx++; continue; }
          if (slab && dist(L, slab) < 0.09) continue;
          if (inside) continue;
          const k = qkey(data[p], data[p + 1], data[p + 2]); bgCount.set(k, (bgCount.get(k) || 0) + 1);
        }
        let bk = null, bn = 0; for (const [k, n] of bgCount) if (n > bn) { bn = n; bk = k; }
        if (bk != null) {
          const bgRgb = [((bk >> 10) & 31) * 8 + 4, ((bk >> 5) & 31) * 8 + 4, (bk & 31) * 8 + 4]; bgHex = toHex(...bgRgb);
          cr = contrast(fc, bgRgb);
          const outlined = sc && g.lw >= 2 && contrast(fc, sc) >= 3;
          const need = (g.size || 0) >= 24 ? 3 : 4.5;
          if (cr < need && !outlined) issues.push(`low contrast ${cr.toFixed(1)}:1 vs background ${bgHex} (need ${need}:1, or add an outline)`);
        }
        // Is the text really visible? Re-render its glyphs and check the screenshot at those pixels.
        if (!g.rot && !g.dom && g.font && g.size && (g.alpha == null || g.alpha > 0.95)) {
          const vis = glyphVisibility(g, fc);
          g.visible = vis;
          if (vis != null && vis < 0.35) { g.hidden = true; issues.push(`text is drawn but only ${Math.round(vis * 100)}% of its letters are visible: covered by something drawn later (fine under a menu overlay, a bug otherwise)`); }
        } else if (glyphPx === 0 && (g.alpha == null || g.alpha > 0.95) && !g.dom) { g.hidden = true; issues.push('no pixels of the text colour found: text may be hidden behind something or drawn off-screen'); }
      }
      if (off) issues.push('completely off-screen');
      else if (partial) issues.push('cut off at the screen edge');
      textReport.push({ hidden: !!g.hidden, visible: g.visible, gradient: !!g.gradient, s: g.s, x: Math.round(g.x0), y: Math.round(g.y0), w: Math.round(g.x1 - g.x0), h: Math.round(g.y1 - g.y0), size: g.size, fill: g.fill, stroke: g.stroke, contrast: cr ? Math.round(cr * 10) / 10 : null, issues });
    }
    // overlapping different strings (texts that are covered by later drawing do not count)
    const overlaps = [];
    for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
      const a = groups[i], b = groups[j]; if (a.s === b.s || a.hidden || b.hidden) continue;
      const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (ix <= 2 || iy <= 2) continue;
      // same colour on top of each other: judge each by the letters the other one does NOT cover
      const fa = parseCol(a.fill), fb = parseCol(b.fill);
      if (fa && fb && !a.rot && !b.rot && !a.dom && !b.dom) {
        const ma = glyphMask(a), mb = glyphMask(b);
        if (ma && mb) {
          const va = glyphVisibility(a, fa, new Set(mb)), vb = glyphVisibility(b, fb, new Set(ma));
          if (va != null && va < 0.35) { a.hidden = true; continue; }
          if (vb != null && vb < 0.35) { b.hidden = true; continue; }
        }
      }
      const small = Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0));
      if (ix * iy / Math.max(1, small) > 0.18) overlaps.push({ a: a.s, b: b.s, x: Math.round(Math.max(a.x0, b.x0)), y: Math.round(Math.max(a.y0, b.y0)) });
    }

    // ---- composition: foreground share in a 3x3 layout
    const comp = [];
    for (let gy = 0; gy < 3; gy++) for (let gx = 0; gx < 3; gx++) {
      let fg = 0, tot = 0;
      for (let y = Math.floor(gy * SH / 3); y < Math.floor((gy + 1) * SH / 3); y++) for (let x = Math.floor(gx * SW / 3); x < Math.floor((gx + 1) * SW / 3); x++) { tot++; if (!isBg[idx[y * SW + x]]) fg++; }
      comp.push(Math.round(fg / Math.max(1, tot) * 100));
    }
    let offN = 0; for (let i = 0; i < N; i++) offN += offPal[i];
    // brightness spread
    let minL = 1, maxL = 0; for (const p of P) { if (p.share < 0.0005) continue; const L = oklab(...p.rgb)[0]; minL = Math.min(minL, L); maxL = Math.max(maxL, L); }

    return {
      width: W0, height: H0, region: R, cols, rows, cellPx: Math.round(R.w / cols * 10) / 10,
      palette: P.map(p => ({ letter: p.letter, hex: p.hex, name: p.name, share: Math.round(p.share * 1000) / 10, background: p.background, pattern: !!p.pattern, auto: p.auto })),
      grid, sig: sigStr, motion,
      objects: shown, objectCount: nonText.length, textBlobs, invisible,
      texts: textReport, overlaps,
      composition: comp,
      stats: { colors: P.filter(p => p.share >= 0.002).length, bgShare: Math.round(P[0].share * 1000) / 10, offPalettePct: Math.round(offN / N * 1000) / 10, lightnessRange: Math.round((maxL - minL) * 100) / 100 },
    };
  };
})();

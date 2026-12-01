/*
 * art.js — Game Forge art kit. Zero dependencies. Classic <script>, works over file://.
 * Defines window.Art.
 *
 * Why this exists: a text-only model cannot look at its own drawings. This kit gives it
 * tested building blocks that always come out clean and consistent (outline, shading,
 * shine, drop shadow, hue-shifted shadows), so the model describes WHAT to draw as data
 * and the kit decides HOW it looks. Verify results with `node devtools/forge.js sprites`.
 *
 * Main pieces (full reference: devtools/docs/art.md):
 *   Art.setPalette({...}), Art.col(key)          palette keys usable everywhere
 *   Art.shade(c, amt), Art.mix(a,b,t), Art.alpha(c,a), Art.contrast(a,b)
 *   Art.shape.*                                   cached Path2D shapes centred on (0,0)
 *   Art.sticker(ctx, path, x, y, style)           the house style for any shape
 *   Art.layers(ctx, x, y, layers, opts)           sprite = list of shape layers (data)
 *   Art.critter(ctx, x, y, spec, state)           expressive procedural creatures
 *   Art.icon(ctx, name, x, y, size, opts)         ~40 item/upgrade icons
 *   Art.badge(ctx, name, x, y, size, opts)        icon in a rarity frame
 *   Art.pixel(rows, map, opts) -> canvas          pixel art from text grids
 *   Art.svg(d) -> Path2D                          SVG path data as a shape
 *   Art.text / Art.fitText / Art.logo             outlined, auto-fitting text and logos
 *   Art.panel / Art.button / Art.bar / Art.tooltip  UI pieces
 *   Art.backdrop / Art.vignette / Art.decor        backgrounds
 *   Art.glow / Art.telegraph / Art.ring / Art.groundShadow  effects
 *   Art.bake / Art.cache / Art.drawBaked          offscreen caching for speed
 *   Art.ease.*, Art.rng(seed), Art.noise(seed)
 */
(function (root) {
  'use strict';

  const Art = {};
  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------- style
  Art.style = {
    lineWidth: 3,            // outline width in logical px at 1080p; scale with your game
    outline: 'ink',          // palette key or colour
    shadow: true,
    shadowOffset: { x: 0, y: 4 },
    shadowColor: 'rgba(0,0,0,0.22)',
    shade: 0.13,             // how dark the lower-right shade crescent is (OKLab L)
    shine: 0.55,             // alpha of the top-left shine
    font: '"Segoe UI Black","Arial Rounded MT Bold","Trebuchet MS","Arial Black",system-ui,sans-serif',
    fontWeight: 900,
  };

  // ---------------------------------------------------------------- palette
  let PAL = {
    ink: '#1d1a2b', paper: '#fff8ec', shadow: 'rgba(0,0,0,0.22)',
    bg0: '#2a2f4a', bg1: '#343a5c', bg2: '#454d75',
    player: '#4fd6c3', ally: '#7cc8ff', enemy: '#ff6b6b', enemy2: '#c77dff', danger: '#ff3d5a',
    pickup: '#ffd166', gold: '#ffc23d', heal: '#7be07b', ui: '#2b2540', uiLight: '#4a3f6b', text: '#fff8ec',
    common: '#b8c0cc', rare: '#4da3ff', epic: '#b55cff', legendary: '#ffb02e',
  };
  Art.setPalette = function (p) { PAL = Object.assign({}, PAL, p || {}); _shadeCache.clear(); return PAL; };
  Art.palette = function () { return PAL; };
  /** Resolve a palette key (e.g. 'enemy') or pass a colour through unchanged. */
  const col = Art.col = function (c) { return (c != null && Object.prototype.hasOwnProperty.call(PAL, c)) ? PAL[c] : c; };

  // ---------------------------------------------------------------- colour math (OKLab)
  function parseColor(c) {
    c = col(c);
    if (typeof c !== 'string') return null;
    if (c[0] === '#') {
      let h = c.slice(1);
      if (h.length === 3 || h.length === 4) h = h.split('').map(x => x + x).join('');
      const n = parseInt(h.slice(0, 6), 16);
      if (Number.isNaN(n)) return null;
      const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
    }
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (m) {
      const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    }
    if (c === 'white') return [255, 255, 255, 1];
    if (c === 'black') return [0, 0, 0, 1];
    return null;
  }
  Art.parseColor = parseColor;
  const toLin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const fromLin = v => { const s = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(s * 255))); };
  function rgbToOklab(r, g, b) {
    r = toLin(r); g = toLin(g); b = toLin(b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function oklabToRgb(L, a, b) {
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
    const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
    const s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
    return [fromLin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
      fromLin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
      fromLin(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)];
  }
  Art.rgbToOklab = rgbToOklab; Art.oklabToRgb = oklabToRgb;
  const hex2 = n => n.toString(16).padStart(2, '0');
  const toHex = (r, g, b) => '#' + hex2(r) + hex2(g) + hex2(b);
  Art.toHex = toHex;

  /** OKLCH colour from lightness (0-1), chroma (0-0.37), hue degrees. */
  Art.oklch = function (L, C, h) {
    const hr = h * Math.PI / 180;
    const [r, g, b] = oklabToRgb(L, C * Math.cos(hr), C * Math.sin(hr));
    return toHex(r, g, b);
  };

  const _shadeCache = new Map();
  /**
   * Lighten (amt > 0) or darken (amt < 0) in perceptual space, with hue shifting:
   * shadows drift toward blue-violet and gain a little chroma, highlights drift toward
   * warm yellow and lose chroma. This is what makes flat shapes look painted, not grey.
   * amt is a change in OKLab lightness: 0.1 = noticeable, 0.25 = strong.
   */
  Art.shade = function (c, amt) {
    const key = c + '|' + amt;
    const hit = _shadeCache.get(key);
    if (hit) return hit;
    const p = parseColor(c);
    if (!p) return col(c);
    let [L, A, B] = rgbToOklab(p[0], p[1], p[2]);
    let C = Math.hypot(A, B), h = Math.atan2(B, A) * 180 / Math.PI;
    const target = amt < 0 ? 265 : 95;
    let d = ((target - h + 540) % 360) - 180;
    const shift = Math.min(Math.abs(amt) * 60, 18);
    h += Math.sign(d) * Math.min(Math.abs(d), shift);
    C = amt < 0 ? C * (1 + Math.min(0.35, -amt * 0.8)) : C * (1 - Math.min(0.6, amt * 1.2));
    L = Math.max(0, Math.min(1, L + amt));
    const hr = h * Math.PI / 180;
    const [r, g, b] = oklabToRgb(L, C * Math.cos(hr), C * Math.sin(hr));
    const out = p[3] < 1 ? `rgba(${r},${g},${b},${p[3]})` : toHex(r, g, b);
    if (_shadeCache.size > 4000) _shadeCache.clear();
    _shadeCache.set(key, out);
    return out;
  };
  Art.mix = function (a, b, t) {
    const p = parseColor(a), q = parseColor(b);
    if (!p || !q) return col(t < 0.5 ? a : b);
    const A = rgbToOklab(p[0], p[1], p[2]), B = rgbToOklab(q[0], q[1], q[2]);
    const [r, g, bb] = oklabToRgb(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
    return toHex(r, g, bb);
  };
  Art.alpha = function (c, a) {
    const p = parseColor(c);
    if (!p) return col(c);
    return `rgba(${p[0]},${p[1]},${p[2]},${a})`;
  };
  /** WCAG contrast ratio (1..21). Use >= 3 for big shapes/large text, >= 4.5 for small text. */
  Art.contrast = function (a, b) {
    const p = parseColor(a), q = parseColor(b);
    if (!p || !q) return 1;
    const lum = x => 0.2126 * toLin(x[0]) + 0.7152 * toLin(x[1]) + 0.0722 * toLin(x[2]);
    const la = lum(p), lb = lum(q);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  /** Perceptual distance (OKLab). < 0.05 = nearly the same colour, > 0.15 = clearly different. */
  Art.distance = function (a, b) {
    const p = parseColor(a), q = parseColor(b);
    if (!p || !q) return 1;
    const A = rgbToOklab(p[0], p[1], p[2]), B = rgbToOklab(q[0], q[1], q[2]);
    return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
  };

  // ---------------------------------------------------------------- random + noise
  Art.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  Art.hash = function (str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  /** Smooth 2D value noise in [0,1]. Art.noise(seed)(x, y). Use Art.fbm for richer texture. */
  Art.noise = function (seed) {
    const perm = new Uint8Array(512), r = Art.rng(seed || 1), vals = new Float32Array(256);
    for (let i = 0; i < 256; i++) { perm[i] = i; vals[i] = r(); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
    const sm = t => t * t * (3 - 2 * t);
    return function (x, y) {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const X = xi & 255, Y = yi & 255;
      const v00 = vals[perm[X + perm[Y]]], v10 = vals[perm[X + 1 + perm[Y]]];
      const v01 = vals[perm[X + perm[Y + 1]]], v11 = vals[perm[X + 1 + perm[Y + 1]]];
      const u = sm(xf), v = sm(yf);
      return (v00 * (1 - u) + v10 * u) * (1 - v) + (v01 * (1 - u) + v11 * u) * v;
    };
  };
  Art.fbm = function (noiseFn, x, y, octaves) {
    let sum = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < (octaves || 4); i++) { sum += noiseFn(x * f, y * f) * amp; norm += amp; amp *= 0.5; f *= 2; }
    return sum / norm;
  };

  // ---------------------------------------------------------------- easing + tiny animation helpers
  const ease = Art.ease = {
    linear: t => t,
    inQuad: t => t * t, outQuad: t => 1 - (1 - t) * (1 - t), inOutQuad: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    outCubic: t => 1 - Math.pow(1 - t, 3), inCubic: t => t * t * t,
    inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
    outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    outElastic: t => t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1,
    outBounce: t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
  };
  Art.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  Art.lerp = (a, b, t) => a + (b - a) * t;
  /** Frame-rate independent smoothing: x = Art.damp(x, target, 12, dt). */
  Art.damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
  /** Critically-damped-ish spring. s = {x, v}; returns s. Good for squash/stretch and UI pops. */
  Art.spring = function (s, target, stiffness, damping, dt) {
    const k = stiffness || 300, d = damping || 18;
    s.v += (-(s.x - target) * k - s.v * d) * dt;
    s.x += s.v * dt;
    return s;
  };

  // ---------------------------------------------------------------- shapes (cached Path2D, centred on 0,0)
  const _pathCache = new Map();
  function cached(key, build) {
    let p = _pathCache.get(key);
    if (!p) { p = new Path2D(); build(p); _pathCache.set(key, p); if (_pathCache.size > 3000) _pathCache.clear(); }
    return p;
  }
  function rr(p, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
    p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
    p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); p.closePath();
  }
  /** Smooth closed curve through points (Catmull-Rom -> Bezier). pts = [[x,y],...] */
  function smoothClosed(p, pts, tension) {
    const n = pts.length, k = (tension == null ? 1 : tension) / 6;
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      p.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k,
        p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k, p2[0], p2[1]);
    }
    p.closePath();
  }
  function roundedPoly(p, pts, radius) {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
      const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
      const l1 = Math.hypot(v1[0], v1[1]), l2 = Math.hypot(v2[0], v2[1]);
      const r = Math.min(radius, l1 / 2, l2 / 2);
      const s = [b[0] + v1[0] / l1 * r, b[1] + v1[1] / l1 * r], e = [b[0] + v2[0] / l2 * r, b[1] + v2[1] / l2 * r];
      if (i === 0) p.moveTo(s[0], s[1]); else p.lineTo(s[0], s[1]);
      p.quadraticCurveTo(b[0], b[1], e[0], e[1]);
    }
    p.closePath();
  }
  Art.smoothClosed = smoothClosed; Art.roundedPoly = roundedPoly;

  const shape = Art.shape = {
    circle: r => cached('c' + r, p => p.arc(0, 0, r, 0, TAU)),
    ellipse: (rx, ry) => cached('e' + rx + ',' + ry, p => p.ellipse(0, 0, rx, ry, 0, 0, TAU)),
    rect: (w, h, r) => cached('r' + w + ',' + h + ',' + (r || 0), p => rr(p, -w / 2, -h / 2, w, h, r || 0)),
    capsule: (w, h) => cached('cap' + w + ',' + h, p => rr(p, -w / 2, -h / 2, w, h, Math.min(w, h) / 2)),
    /** Regular polygon with rounded corners. n sides, radius r, rotation rot (radians). */
    poly: (n, r, rot, round) => cached('p' + n + ',' + r + ',' + (rot || 0) + ',' + (round == null ? 0.18 : round), p => {
      const pts = []; const a0 = (rot || 0) - Math.PI / 2;
      for (let i = 0; i < n; i++) pts.push([Math.cos(a0 + i * TAU / n) * r, Math.sin(a0 + i * TAU / n) * r]);
      roundedPoly(p, pts, r * (round == null ? 0.18 : round));
    }),
    star: (n, r1, r2, round) => cached('s' + n + ',' + r1 + ',' + r2 + ',' + (round == null ? 0.1 : round), p => {
      const pts = [];
      for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? r2 : r1; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      roundedPoly(p, pts, r1 * (round == null ? 0.1 : round));
    }),
    /** Organic blob: seed changes the shape, wobble 0..0.4 controls lumpiness. */
    blob: (r, seed, wobble, points) => cached('b' + r + ',' + seed + ',' + wobble + ',' + points, p => {
      const n = points || 7, rnd = Art.rng(seed || 1), w = wobble == null ? 0.18 : wobble, pts = [];
      for (let i = 0; i < n; i++) { const a = i / n * TAU, rr2 = r * (1 - w / 2 + rnd() * w); pts.push([Math.cos(a) * rr2, Math.sin(a) * rr2]); }
      smoothClosed(p, pts);
    }),
    heart: s => cached('h' + s, p => {
      p.moveTo(0, s * 0.85);
      p.bezierCurveTo(-s * 1.15, s * 0.05, -s * 0.95, -s * 0.95, 0, -s * 0.45);
      p.bezierCurveTo(s * 0.95, -s * 0.95, s * 1.15, s * 0.05, 0, s * 0.85);
      p.closePath();
    }),
    drop: s => cached('d' + s, p => {
      p.moveTo(0, -s);
      p.bezierCurveTo(s * 0.35, -s * 0.45, s * 0.8, -s * 0.05, s * 0.8, s * 0.3);
      p.arc(0, s * 0.3, s * 0.8, 0, Math.PI, false);
      p.bezierCurveTo(-s * 0.8, -s * 0.05, -s * 0.35, -s * 0.45, 0, -s);
      p.closePath();
    }),
    crescent: (r, thick) => cached('cr' + r + ',' + thick, p => {
      const t = thick == null ? 0.45 : thick;
      p.arc(0, 0, r, Math.PI * 0.3, Math.PI * 1.7, false);
      p.arc(r * t, 0, r * (1 - t * 0.35), Math.PI * 1.55, Math.PI * 0.45, true);
      p.closePath();
    }),
    bolt: s => cached('bo' + s, p => roundedPoly(p, [[s * 0.15, -s], [-s * 0.55, s * 0.12], [-s * 0.05, s * 0.12], [-s * 0.2, s], [s * 0.6, -s * 0.18], [s * 0.08, -s * 0.18]], s * 0.08)),
    cloud: s => cached('cl' + s, p => {
      p.arc(-s * 0.5, s * 0.1, s * 0.42, Math.PI * 0.5, Math.PI * 1.5);
      p.arc(-s * 0.1, -s * 0.25, s * 0.5, Math.PI, Math.PI * 1.9);
      p.arc(s * 0.45, -s * 0.05, s * 0.42, Math.PI * 1.3, Math.PI * 0.5);
      p.closePath();
    }),
    arrow: s => cached('ar' + s, p => roundedPoly(p, [[0, -s], [s * 0.8, -s * 0.1], [s * 0.3, -s * 0.1], [s * 0.3, s], [-s * 0.3, s], [-s * 0.3, -s * 0.1], [-s * 0.8, -s * 0.1]], s * 0.1)),
    cross: (s, t) => cached('x' + s + ',' + t, p => { const w = s * (t || 0.36); rr(p, -w / 2, -s, w, s * 2, w * 0.35); rr(p, -s, -w / 2, s * 2, w, w * 0.35); }),
    ring: (r, w) => cached('ri' + r + ',' + w, p => { p.arc(0, 0, r, 0, TAU); p.moveTo(r - w, 0); p.arc(0, 0, r - w, 0, TAU, true); }),
    /** Closed smooth shape through your own points, e.g. [[0,-20],[15,10],[-15,10]]. */
    smooth: (pts, key) => cached('sm' + (key || JSON.stringify(pts)), p => smoothClosed(p, pts)),
    polygon: (pts, round, key) => cached('pg' + (key || JSON.stringify(pts)) + ',' + (round || 0), p => roundedPoly(p, pts, round || 0)),
  };
  /** SVG path data -> Path2D (cached). Coordinates are used as-is, so design around (0,0). */
  Art.svg = d => cached('svg' + d, p => p.addPath(new Path2D(d)));

  // ---------------------------------------------------------------- the house style
  /**
   * Draw any Path2D in the sticker style at (x, y).
   * style: { fill, outline, lw, r (approx radius, drives shade/shine size), shadow, shade, shine,
   *          gradient (true = subtle vertical gradient), rot, sx, sy, alpha, flash (0..1 white) }
   * Pass outline:false for inner details (eyes, spots) and shadow:false for overlays.
   */
  Art.sticker = function (ctx, path, x, y, s) {
    s = s || {};
    const fill = col(s.fill || '#cccccc');
    const outline = s.outline === false ? null : col(s.outline || Art.style.outline);
    const lw = s.lw != null ? s.lw : Art.style.lineWidth;
    const r = s.r || 20;
    ctx.save();
    ctx.translate(x, y);
    if (s.rot) ctx.rotate(s.rot);
    if (s.sx != null || s.sy != null) ctx.scale(s.sx == null ? 1 : s.sx, s.sy == null ? 1 : s.sy);
    if (s.alpha != null) ctx.globalAlpha *= s.alpha;
    // 1. drop shadow
    if (s.shadow !== false && Art.style.shadow && s.shadow !== 0) {
      ctx.save();
      const k = Math.max(0.6, Math.min(2, r / 20));
      ctx.translate(Art.style.shadowOffset.x * k, Art.style.shadowOffset.y * k);
      ctx.fillStyle = Art.style.shadowColor;
      ctx.fill(path);
      if (outline) { ctx.lineWidth = lw; ctx.strokeStyle = Art.style.shadowColor; ctx.lineJoin = 'round'; ctx.stroke(path); }
      ctx.restore();
    }
    // 2. base fill (optionally a soft vertical gradient)
    if (s.gradient) {
      const g = ctx.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, Art.shade(fill, 0.06)); g.addColorStop(1, Art.shade(fill, -0.05));
      ctx.fillStyle = g;
    } else ctx.fillStyle = fill;
    ctx.fill(path);
    // 3. shade crescent (lower-right) + 4. shine (upper-left), both clipped to the shape
    const shadeAmt = s.shade == null ? Art.style.shade : s.shade;
    const shineAmt = s.shine == null ? Art.style.shine : s.shine;
    if (shadeAmt || shineAmt) {
      ctx.save();
      ctx.clip(path);
      if (shadeAmt) {
        ctx.fillStyle = Art.shade(fill, -shadeAmt);
        ctx.fill(path);
        ctx.translate(-r * 0.16, -r * 0.2);
        ctx.fillStyle = fill;
        ctx.fill(path);
        ctx.translate(r * 0.16, r * 0.2);
      }
      if (shineAmt) {
        ctx.globalAlpha *= shineAmt;
        ctx.fillStyle = Art.shade(fill, 0.22);
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.42, r * 0.3, r * 0.15, -0.5, 0, TAU);
        ctx.fill();
        ctx.globalAlpha /= shineAmt;
      }
      if (s.flash) { ctx.globalAlpha *= Math.min(1, s.flash); ctx.fillStyle = '#ffffff'; ctx.fill(path); }
      ctx.restore();
    } else if (s.flash) {
      ctx.save(); ctx.globalAlpha *= Math.min(1, s.flash); ctx.fillStyle = '#ffffff'; ctx.fill(path); ctx.restore();
    }
    // 5. outline on top
    if (outline && lw > 0) {
      ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = outline;
      ctx.stroke(path);
    }
    ctx.restore();
  };

  /** Flat fill + outline only (no shadow/shade/shine). For details layered on top of stickers. */
  Art.flat = function (ctx, path, x, y, fill, outline, lw) {
    ctx.save(); ctx.translate(x, y);
    if (fill) { ctx.fillStyle = col(fill); ctx.fill(path); }
    if (outline) { ctx.lineWidth = lw || Art.style.lineWidth; ctx.lineJoin = 'round'; ctx.strokeStyle = col(outline); ctx.stroke(path); }
    ctx.restore();
  };

  /** Soft oval shadow on the ground under an object (draw before the object). */
  Art.groundShadow = function (ctx, x, y, w, h, alpha) {
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${alpha == null ? 0.25 : alpha})`;
    ctx.beginPath(); ctx.ellipse(x, y, w / 2, (h || w * 0.3) / 2, 0, 0, TAU); ctx.fill();
    ctx.restore();
  };

  // ---------------------------------------------------------------- sprites as data (layers)
  /**
   * Draw a sprite described as data. Each layer:
   *   { shape:'circle', r:20 } | { shape:'ellipse', rx, ry } | { shape:'rect', w, h, r } |
   *   { shape:'capsule', w, h } | { shape:'poly', n, r, rot, round } | { shape:'star', n, r1, r2 } |
   *   { shape:'blob', r, seed, wobble } | { shape:'heart', s } | { shape:'drop', s } |
   *   { shape:'crescent', r } | { shape:'bolt', s } | { shape:'cloud', s } | { shape:'arrow', s } |
   *   { shape:'smooth', pts } | { shape:'polygon', pts, round } | { shape:'svg', d } |
   *   { shape:'line', pts:[[x,y],...], w, color }   (stroked line, e.g. legs, antenna)
   * plus common keys: x, y, rot, fill, outline (false = none), lw, style:'sticker'|'flat',
   * shadow, shade, shine, alpha, mirror:true (also draws a copy flipped across x = 0).
   * opts: { scale, rot, flip (-1 mirrors), alpha, flash, t } — flash whitens every sticker layer.
   */
  Art.layers = function (ctx, x, y, layers, opts) {
    opts = opts || {};
    ctx.save();
    ctx.translate(x, y);
    if (opts.rot) ctx.rotate(opts.rot);
    const sc = opts.scale || 1, sq = opts.squash || 0;   // squash > 0 = wider + shorter (volume kept)
    ctx.scale(sc * (opts.flip || 1) * (1 + sq), sc / (1 + sq));
    if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    for (let i = 0; i < layers.length; i++) {
      const L = layers[i];
      drawLayer(ctx, L, opts, 1);
      if (L.mirror) drawLayer(ctx, L, opts, -1);
    }
    ctx.restore();
  };
  function layerPath(L) {
    switch (L.shape) {
      case 'circle': return shape.circle(L.r);
      case 'ellipse': return shape.ellipse(L.rx, L.ry);
      case 'rect': return shape.rect(L.w, L.h, L.r || 0);
      case 'capsule': return shape.capsule(L.w, L.h);
      case 'poly': return shape.poly(L.n || 6, L.r, L.prot || 0, L.round);
      case 'star': return shape.star(L.n || 5, L.r1, L.r2, L.round);
      case 'blob': return shape.blob(L.r, L.seed || 1, L.wobble, L.points);
      case 'heart': return shape.heart(L.s);
      case 'drop': return shape.drop(L.s);
      case 'crescent': return shape.crescent(L.r, L.thick);
      case 'bolt': return shape.bolt(L.s);
      case 'cloud': return shape.cloud(L.s);
      case 'arrow': return shape.arrow(L.s);
      case 'cross': return shape.cross(L.s, L.t);
      case 'ring': return shape.ring(L.r, L.w);
      case 'smooth': return shape.smooth(L.pts);
      case 'polygon': return shape.polygon(L.pts, L.round);
      case 'svg': return Art.svg(L.d);
      default: return null;
    }
  }
  function drawLayer(ctx, L, opts, mx) {
    const x = (L.x || 0) * mx, y = L.y || 0;
    if (L.shape === 'line') {
      ctx.save(); ctx.scale(mx, 1);
      ctx.beginPath();
      L.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (L.outline !== false) { ctx.strokeStyle = col(L.outline || Art.style.outline); ctx.lineWidth = (L.w || 4) + 2 * (L.lw || Art.style.lineWidth) * 0.8; ctx.stroke(); }
      ctx.strokeStyle = col(L.color || L.fill || '#888'); ctx.lineWidth = L.w || 4; ctx.stroke();
      ctx.restore();
      return;
    }
    const p = layerPath(L);
    if (!p) return;
    const rot = (L.rot || 0) * mx;
    if (L.style === 'flat' || L.flat) {
      ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (mx < 0) ctx.scale(-1, 1);
      if (L.alpha != null) ctx.globalAlpha *= L.alpha;
      ctx.fillStyle = col(L.fill || '#888'); ctx.fill(p);
      if (L.outline) { ctx.lineWidth = L.lw || Art.style.lineWidth; ctx.lineJoin = 'round'; ctx.strokeStyle = col(L.outline); ctx.stroke(p); }
      ctx.restore();
      return;
    }
    ctx.save(); if (mx < 0) { ctx.translate(x, y); ctx.scale(-1, 1); ctx.translate(-x, -y); }
    Art.sticker(ctx, p, x, y, {
      fill: L.fill, outline: L.outline, lw: L.lw, r: L.r || L.rx || (L.w ? L.w / 2 : 0) || L.s || L.r1 || 16, rot: mx < 0 ? -rot : rot,
      shadow: L.shadow, shade: L.shade, shine: L.shine, alpha: L.alpha, flash: opts.flash, gradient: L.gradient,
    });
    ctx.restore();
  }

  // ---------------------------------------------------------------- critters (procedural characters)
  /**
   * Expressive procedural creature, drawn centred on (x, y) with body radius spec.r.
   * spec: { body:'round'|'blob'|'square'|'tall'|'wide'|'bean'|'drop'|'ghost'|'star'|'spiky',
   *         r, color, belly (colour or false), eyes:0-3, eyeSize (0.15-0.4), eyeStyle:'round'|'angry'|'sleepy'|'dot'|'happy',
   *         pupil colour, mouth:'smile'|'grin'|'frown'|'o'|'fangs'|'teeth'|'flat'|'none',
   *         ears:'none'|'cat'|'bunny'|'round'|'fin', horns:'none'|'small'|'curved'|'unicorn',
   *         antenna:0-2, spikes:0-9 (on top), feet:true, arms:true, tail:'none'|'curl'|'stub'|'devil',
   *         pattern:'none'|'spots'|'stripes'|'patch', patternColor, cheeks:true, seed }
   * state: { t (seconds), look:{x,y} (-1..1), mood:'idle'|'hurt'|'happy'|'angry'|'dead',
   *          squash (number, + = squashed wide), flash (0..1), facing (1|-1), walk (0..1 cycle phase), blink (force 0..1) }
   * Everything animates from state.t: breathing, blinking, bobbing antenna.
   */
  Art.critter = function (ctx, x, y, spec, state) {
    spec = spec || {}; state = state || {};
    const r = spec.r || 24, t = state.t || 0, seed = spec.seed || 1;
    const color = col(spec.color || 'enemy');
    const ink = col(Art.style.outline);
    const lw = Art.style.lineWidth;
    const mood = state.mood || 'idle';
    const breathe = mood === 'dead' ? 0 : Math.sin(t * 3 + seed) * 0.035;
    const sq = state.squash || 0;
    const sx = (1 + sq * 0.6 - breathe * 0.5), sy = (1 - sq * 0.6 + breathe);
    const facing = state.facing || 1;

    ctx.save();
    ctx.translate(x, y);
    // ground shadow (not squashed)
    Art.groundShadow(ctx, 0, r * 0.98, r * 1.7 * sx, r * 0.42, 0.22);
    ctx.translate(0, r * (1 - sy));           // keep feet planted while squashing
    ctx.scale(sx * facing, sy);
    if (mood === 'dead') ctx.rotate(Math.PI * 0.5);

    const walk = state.walk || 0;
    // feet
    if (spec.feet) {
      const fy = r * 0.88, step = Math.sin(walk * TAU) * r * 0.12;
      Art.sticker(ctx, shape.ellipse(r * 0.26, r * 0.17), -r * 0.42, fy - Math.max(0, step), { fill: Art.shade(color, -0.12), r: r * 0.25, shadow: false, shine: 0 });
      Art.sticker(ctx, shape.ellipse(r * 0.26, r * 0.17), r * 0.42, fy - Math.max(0, -step), { fill: Art.shade(color, -0.12), r: r * 0.25, shadow: false, shine: 0 });
    }
    // tail (behind)
    if (spec.tail && spec.tail !== 'none') {
      ctx.save(); ctx.lineCap = 'round';
      const wag = Math.sin(t * 6 + seed) * 0.25;
      ctx.translate(-r * 0.85, r * 0.3); ctx.rotate(wag);
      ctx.beginPath();
      if (spec.tail === 'curl') { ctx.moveTo(0, 0); ctx.quadraticCurveTo(-r * 0.6, -r * 0.1, -r * 0.45, -r * 0.55); }
      else if (spec.tail === 'devil') { ctx.moveTo(0, 0); ctx.quadraticCurveTo(-r * 0.55, r * 0.2, -r * 0.7, -r * 0.25); }
      else { ctx.moveTo(0, 0); ctx.lineTo(-r * 0.35, -r * 0.05); }
      ctx.strokeStyle = ink; ctx.lineWidth = r * 0.2 + lw * 1.6; ctx.stroke();
      ctx.strokeStyle = Art.shade(color, -0.06); ctx.lineWidth = r * 0.2; ctx.stroke();
      if (spec.tail === 'devil') Art.sticker(ctx, shape.poly(3, r * 0.18, Math.PI, 0.1), -r * 0.72, -r * 0.3, { fill: Art.shade(color, -0.1), r: r * 0.2, shadow: false, shine: 0 });
      ctx.restore();
    }
    // ears / horns (behind body)
    const earC = Art.shade(color, -0.05);
    if (spec.ears === 'cat') {
      for (const m of [-1, 1]) Art.sticker(ctx, shape.polygon([[-r * 0.25, 0], [r * 0.05, -r * 0.55], [r * 0.3, 0]], r * 0.08), m * r * 0.5, -r * 0.62, { fill: earC, r: r * 0.3, shadow: false, rot: m * 0.25 });
    } else if (spec.ears === 'bunny') {
      const flop = Math.sin(t * 2 + seed) * 0.06;
      for (const m of [-1, 1]) Art.sticker(ctx, shape.capsule(r * 0.34, r * 1.0), m * r * 0.32, -r * 1.05, { fill: earC, r: r * 0.3, shadow: false, rot: m * (0.18 + flop) });
    } else if (spec.ears === 'round') {
      for (const m of [-1, 1]) Art.sticker(ctx, shape.circle(r * 0.3), m * r * 0.62, -r * 0.7, { fill: earC, r: r * 0.3, shadow: false });
    } else if (spec.ears === 'fin') {
      for (const m of [-1, 1]) Art.sticker(ctx, shape.polygon([[0, -r * 0.3], [m * r * 0.55, -r * 0.05], [0, r * 0.25]], r * 0.06), m * r * 0.9, -r * 0.05, { fill: earC, r: r * 0.3, shadow: false });
    }
    const hornC = col(spec.hornColor || PAL.paper || '#fff8ec');
    if (spec.horns === 'small') {
      for (const m of [-1, 1]) Art.sticker(ctx, shape.polygon([[-r * 0.13, 0], [0, -r * 0.38], [r * 0.13, 0]], r * 0.05), m * r * 0.42, -r * 0.78, { fill: hornC, r: r * 0.15, shadow: false, rot: m * 0.3 });
    } else if (spec.horns === 'curved') {
      for (const m of [-1, 1]) {
        ctx.save(); ctx.translate(m * r * 0.5, -r * 0.7); ctx.scale(m, 1);
        const p = shape.smooth([[-r * 0.14, r * 0.05], [r * 0.1, -r * 0.35], [r * 0.4, -r * 0.5], [r * 0.25, -r * 0.25], [r * 0.12, r * 0.05]], 'horn' + r);
        Art.sticker(ctx, p, 0, 0, { fill: hornC, r: r * 0.25, shadow: false });
        ctx.restore();
      }
    } else if (spec.horns === 'unicorn') {
      Art.sticker(ctx, shape.polygon([[-r * 0.14, 0], [0, -r * 0.7], [r * 0.14, 0]], r * 0.04), 0, -r * 0.82, { fill: hornC, r: r * 0.2, shadow: false });
    }
    // spikes on top
    const spikes = spec.spikes || 0;
    for (let i = 0; i < spikes; i++) {
      const a = -Math.PI / 2 + (i - (spikes - 1) / 2) * (Math.PI * 0.75 / Math.max(1, spikes));
      ctx.save(); ctx.rotate(a + Math.PI / 2);
      Art.sticker(ctx, shape.polygon([[-r * 0.16, 0], [0, -r * 0.42], [r * 0.16, 0]], r * 0.05), 0, -r * 0.82, { fill: Art.shade(color, -0.1), r: r * 0.2, shadow: false, shine: 0 });
      ctx.restore();
    }
    // antenna
    for (let i = 0; i < (spec.antenna || 0); i++) {
      const m = spec.antenna === 1 ? 0 : (i ? 1 : -1);
      const bob = Math.sin(t * 5 + i + seed) * r * 0.08;
      ctx.save(); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(m * r * 0.25, -r * 0.75); ctx.quadraticCurveTo(m * r * 0.45, -r * 1.2, m * r * 0.4 + bob, -r * 1.35);
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, r * 0.07) + lw; ctx.stroke();
      ctx.strokeStyle = Art.shade(color, -0.12); ctx.lineWidth = Math.max(2, r * 0.07); ctx.stroke();
      ctx.restore();
      Art.sticker(ctx, shape.circle(r * 0.14), m * r * 0.4 + bob, -r * 1.37, { fill: col(spec.antennaColor || 'pickup'), r: r * 0.14, shadow: false });
    }
    // arms
    if (spec.arms) {
      const sw = Math.sin(walk * TAU) * 0.4 + (mood === 'happy' ? -1.2 : 0);
      for (const m of [-1, 1]) {
        ctx.save(); ctx.translate(m * r * 0.88, r * 0.15); ctx.rotate(m * (0.5 + sw * m * 0.5));
        Art.sticker(ctx, shape.capsule(r * 0.24, r * 0.55), 0, r * 0.2, { fill: Art.shade(color, -0.04), r: r * 0.2, shadow: false, shine: 0 });
        ctx.restore();
      }
    }
    // body
    const body = spec.body || 'round';
    let bp;
    switch (body) {
      case 'blob': bp = shape.blob(r, seed, 0.16, 8); break;
      case 'square': bp = shape.rect(r * 1.9, r * 1.8, r * 0.45); break;
      case 'tall': bp = shape.capsule(r * 1.45, r * 2.1); break;
      case 'wide': bp = shape.ellipse(r * 1.2, r * 0.85); break;
      case 'bean': bp = shape.smooth([[-r * 0.8, -r * 0.4], [0, -r * 0.95], [r * 0.8, -r * 0.45], [r * 0.95, r * 0.4], [0, r * 0.95], [-r * 0.9, r * 0.5]], 'bean' + r); break;
      case 'drop': bp = shape.drop(r * 1.08); break;
      case 'ghost': bp = ghostPath(r, t); break;
      case 'star': bp = shape.star(5, r * 1.15, r * 0.7, 0.25); break;
      case 'spiky': bp = shape.star(9, r * 1.08, r * 0.82, 0.2); break;
      default: bp = shape.circle(r);
    }
    Art.sticker(ctx, bp, 0, 0, { fill: color, r: r, shadow: true, flash: state.flash });
    // belly / pattern (clipped to body)
    if (spec.belly || (spec.pattern && spec.pattern !== 'none')) {
      ctx.save(); ctx.clip(bp);
      if (spec.belly) {
        ctx.fillStyle = col(spec.belly === true ? Art.shade(color, 0.18) : spec.belly);
        ctx.beginPath(); ctx.ellipse(0, r * 0.55, r * 0.62, r * 0.5, 0, 0, TAU); ctx.fill();
      }
      const pc = col(spec.patternColor || Art.shade(color, -0.14));
      ctx.fillStyle = pc;
      const pr = Art.rng(seed * 7 + 3);
      if (spec.pattern === 'spots') for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc((pr() - 0.5) * r * 1.6, (pr() - 0.6) * r * 1.4, r * (0.1 + pr() * 0.12), 0, TAU); ctx.fill(); }
      if (spec.pattern === 'stripes') for (let i = -2; i <= 2; i++) { ctx.save(); ctx.translate(i * r * 0.5, 0); ctx.rotate(0.15); ctx.fillRect(-r * 0.09, -r * 1.2, r * 0.18, r * 0.9); ctx.restore(); }
      if (spec.pattern === 'patch') { ctx.beginPath(); ctx.ellipse(r * 0.45, -r * 0.35, r * 0.4, r * 0.32, 0.4, 0, TAU); ctx.fill(); }
      ctx.restore();
      ctx.save(); ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.stroke(bp); ctx.restore();
    }
    // face
    const look = state.look || { x: 0, y: 0 };
    const eyes = spec.eyes == null ? 2 : spec.eyes;
    const es = (spec.eyeSize || 0.26) * r;
    const faceY = body === 'tall' ? -r * 0.35 : body === 'drop' ? r * 0.15 : -r * 0.12;
    const blinkT = (t * 0.7 + seed * 0.37) % 4;
    let lid = state.blink != null ? state.blink : (blinkT < 0.12 ? 1 - Math.abs(blinkT - 0.06) / 0.06 : 0);
    if (mood === 'dead') lid = 0;
    const style = mood === 'angry' ? 'angry' : mood === 'happy' ? 'happy' : (spec.eyeStyle || 'round');
    const spacing = eyes === 1 ? 0 : eyes === 3 ? es * 1.6 : es * 1.25;
    for (let i = 0; i < eyes; i++) {
      const ex = eyes === 1 ? 0 : eyes === 2 ? (i ? spacing : -spacing) : (i - 1) * spacing;
      const ey = faceY + (eyes === 3 && i === 1 ? -es * 0.5 : 0);
      drawEye(ctx, ex, ey, eyes === 1 ? es * 1.4 : es, style, lid, look, mood, ink, col(spec.pupil || ink), i - (eyes - 1) / 2);
    }
    // cheeks
    if (spec.cheeks && mood !== 'dead') {
      ctx.fillStyle = 'rgba(255,110,140,0.35)';
      for (const m of [-1, 1]) { ctx.beginPath(); ctx.ellipse(m * (spacing + es * 1.1), faceY + es * 1.2, es * 0.55, es * 0.32, 0, 0, TAU); ctx.fill(); }
    }
    drawMouth(ctx, 0, faceY + es * 1.55, r, mood === 'hurt' ? 'o' : mood === 'happy' && spec.mouth !== 'fangs' ? 'grin' : mood === 'dead' ? 'flat' : (spec.mouth || 'smile'), ink, t);
    ctx.restore();
  };
  /**
   * Same as Art.critter but drawn from a cache of pre-rendered frames: ~1 drawImage instead of
   * ~40 path operations. Use it for crowds (enemies, NPCs, pickups). Breathing, blinking, facing,
   * eye direction (5 directions), mood and walk are kept; flashes and death draw live.
   * Set Art.bakeScale = devicePixelRatio * viewScale (the starter engine does) so caches stay sharp.
   */
  const _specKeys = new WeakMap();
  Art.critterBaked = function (ctx, x, y, spec, state) {
    state = state || {};
    if ((state.flash || 0) > 0.05 || state.mood === 'dead') return Art.critter(ctx, x, y, spec, state);
    let sk = _specKeys.get(spec); if (!sk) { sk = JSON.stringify(spec); _specKeys.set(spec, sk); }
    const r = spec.r || 24, seed = spec.seed || 1, t = state.t || 0;
    const PH = 6, phase = Math.floor((((t * 3 + seed) / TAU) % 1 + 1) % 1 * PH);
    const lk = state.look || { x: 0, y: 0 };
    const dir = Math.abs(lk.x) < 0.3 && Math.abs(lk.y) < 0.3 ? 0 : Math.abs(lk.x) >= Math.abs(lk.y) ? (lk.x > 0 ? 1 : 2) : (lk.y > 0 ? 3 : 4);
    const look = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }][dir];
    const blinkT = (t * 0.7 + seed * 0.37) % 4, blink = blinkT < 0.12 ? 1 : 0;
    const sq = Math.round((state.squash || 0) / 0.15) * 0.15;
    const walk = spec.feet || spec.arms ? Math.floor(((state.walk || 0) % 1) * 4) / 4 : 0;
    const key = 'crit|' + sk + '|' + (state.mood || 'idle') + '|' + phase + '|' + dir + '|' + (state.facing || 1) + '|' + blink + '|' + sq + '|' + walk;
    const size = r * 3.6;
    const c = Art.cache(key, size, size, g => Art.critter(g, 0, 0, spec, Object.assign({}, state, { t: (phase / PH * TAU - seed) / 3, look, blink, squash: sq, walk, flash: 0 })), Art.bakeScale);
    Art.drawBaked(ctx, c, x, y);
  };
  function ghostPath(r, t) {
    const k = Math.round(((t * 4) % 2) * 8) / 8; // quantised so the cache stays small
    return cached('gh' + r + ',' + k, p => {
      p.moveTo(-r, 0); p.arc(0, 0, r, Math.PI, 0);
      const n = 4; let x = r;
      p.lineTo(r, r * 0.9);
      for (let i = 0; i < n; i++) {
        const nx = r - (i + 1) * (2 * r / n);
        p.quadraticCurveTo((x + nx) / 2, r * (i % 2 === (k > 0.5 ? 0 : 1) ? 1.25 : 0.7), nx, r * 0.9);
        x = nx;
      }
      p.closePath();
    });
  }
  function drawEye(ctx, x, y, s, style, lid, look, mood, ink, pupilC, side) {
    ctx.save(); ctx.translate(x, y);
    const lw = Math.max(1.5, Art.style.lineWidth * 0.8);
    if (mood === 'dead') {
      ctx.strokeStyle = ink; ctx.lineWidth = lw * 1.3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-s * 0.5, -s * 0.5); ctx.lineTo(s * 0.5, s * 0.5); ctx.moveTo(s * 0.5, -s * 0.5); ctx.lineTo(-s * 0.5, s * 0.5); ctx.stroke();
      ctx.restore(); return;
    }
    if (style === 'happy') {
      ctx.strokeStyle = ink; ctx.lineWidth = lw * 1.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, s * 0.25, s * 0.55, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.restore(); return;
    }
    if (style === 'dot') {
      ctx.fillStyle = pupilC; ctx.beginPath(); ctx.ellipse(look.x * s * 0.2, look.y * s * 0.2, s * 0.42, s * 0.42 * (1 - lid * 0.9), 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(look.x * s * 0.2 - s * 0.14, look.y * s * 0.2 - s * 0.16, s * 0.13, 0, TAU); ctx.fill();
      ctx.restore(); return;
    }
    const open = 1 - lid * 0.92;
    ctx.save(); ctx.scale(1, open);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.62, s * 0.72, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.stroke();
    const px = Art.clamp(look.x, -1, 1) * s * 0.22, py = Art.clamp(look.y, -1, 1) * s * 0.25;
    ctx.fillStyle = pupilC; ctx.beginPath(); ctx.ellipse(px, py + s * 0.06, s * 0.34, s * 0.42, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(px - s * 0.12, py - s * 0.1, s * 0.12, 0, TAU); ctx.fill();
    ctx.restore();
    if (style === 'angry') {
      ctx.fillStyle = ink; ctx.save(); ctx.rotate(side < 0 ? 0.45 : -0.45);
      ctx.fillRect(-s * 0.75, -s * 0.95, s * 1.5, s * 0.32); ctx.restore();
    } else if (style === 'sleepy') {
      ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.66, s * 0.76, 0, Math.PI, TAU); ctx.closePath();
      ctx.fillStyle = Art.shade(PAL.paper || '#ddd', -0.25); ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }
  function drawMouth(ctx, x, y, r, type, ink, t) {
    if (type === 'none') return;
    const w = r * 0.32, lw = Math.max(1.5, Art.style.lineWidth * 0.85);
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ink; ctx.lineWidth = lw;
    ctx.beginPath();
    switch (type) {
      case 'smile': ctx.arc(0, -w * 0.35, w * 0.6, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke(); break;
      case 'frown': ctx.arc(0, w * 0.45, w * 0.55, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); break;
      case 'flat': ctx.moveTo(-w * 0.4, 0); ctx.lineTo(w * 0.4, 0); ctx.stroke(); break;
      case 'o': ctx.ellipse(0, w * 0.1, w * 0.28, w * 0.36, 0, 0, TAU); ctx.fillStyle = '#3a1020'; ctx.fill(); ctx.stroke(); break;
      case 'grin':
        ctx.moveTo(-w * 0.62, -w * 0.12); ctx.quadraticCurveTo(0, w * 0.95, w * 0.62, -w * 0.12); ctx.closePath();
        ctx.fillStyle = '#3a1020'; ctx.fill(); ctx.stroke();
        ctx.save(); ctx.clip(); ctx.fillStyle = '#ff7a8a'; ctx.beginPath(); ctx.ellipse(0, w * 0.55, w * 0.3, w * 0.2, 0, 0, TAU); ctx.fill(); ctx.restore();
        break;
      case 'fangs':
        ctx.moveTo(-w * 0.6, 0); ctx.quadraticCurveTo(0, w * 0.35, w * 0.6, 0); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        for (const m of [-1, 1]) { ctx.beginPath(); ctx.moveTo(m * w * 0.38, w * 0.08); ctx.lineTo(m * w * 0.2, w * 0.14); ctx.lineTo(m * w * 0.3, w * 0.55); ctx.closePath(); ctx.fill(); ctx.lineWidth = lw * 0.7; ctx.stroke(); }
        break;
      case 'teeth':
        ctx.rect(-w * 0.55, -w * 0.15, w * 1.1, w * 0.45); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); for (let i = -1; i <= 1; i++) { ctx.moveTo(i * w * 0.28, -w * 0.15); ctx.lineTo(i * w * 0.28, w * 0.3); } ctx.lineWidth = lw * 0.6; ctx.stroke();
        break;
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- icons
  const ICON_COLORS = {
    heart: 'enemy', star: 'gold', coin: 'gold', gem: 'ally', bolt: 'pickup', shield: 'ally', sword: '#d9e2ec', axe: '#d9e2ec',
    bomb: '#3b3550', potion: 'heal', key: 'gold', skull: 'paper', flame: '#ff8a3d', drop: '#5ab8ff', leaf: 'heal', snowflake: '#bfe9ff',
    gear: '#a9b4c2', clock: 'paper', magnet: 'enemy', boot: '#b8794a', wing: 'paper', crosshair: 'danger', eye: 'paper', lock: 'gold',
    crown: 'gold', chest: '#b8794a', scroll: '#f3dfb4', plus: 'heal', up: 'heal', moon: '#ffe28a', sun: 'gold', clover: 'heal',
    claw: 'danger', hourglass: '#f3dfb4', dice: 'paper', battery: 'heal', mushroom: 'enemy', fish: '#7cc8ff', ghost: 'paper', apple: 'enemy', target: 'danger', music: 'paper', question: 'paper', bag: '#b8794a', hammer: '#a9b4c2', bow: '#b8794a', feather: 'paper', orb: 'epic',
  };
  Art.iconNames = Object.keys(ICON_COLORS);
  /**
   * Draw a named icon centred at (x, y) fitting a size x size box.
   * opts: { color (main colour override), t (animates sparkles/flames), outline, rot, alpha }
   * Names: see Art.iconNames.
   */
  Art.icon = function (ctx, name, x, y, size, opts) {
    opts = opts || {};
    const s = size / 2, c = col(opts.color || ICON_COLORS[name] || 'paper'), ink = col(opts.outline || Art.style.outline);
    const lw = Math.max(1.5, Math.min(Art.style.lineWidth, size * 0.07));
    const st = (p, px, py, fill, extra) => Art.sticker(ctx, p, px, py, Object.assign({ fill: fill || c, r: s * 0.8, lw: lw, outline: ink, shadow: false }, extra || {}));
    const t = opts.t || 0;
    ctx.save(); ctx.translate(x, y); if (opts.rot) ctx.rotate(opts.rot); if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const line = (pts, w, color) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.strokeStyle = ink; ctx.lineWidth = w + lw * 2; ctx.stroke(); ctx.strokeStyle = col(color || c); ctx.lineWidth = w; ctx.stroke(); };
    switch (name) {
      case 'heart': st(shape.heart(s * 0.9), 0, s * 0.02); break;
      case 'star': st(shape.star(5, s * 0.95, s * 0.45, 0.12), 0, s * 0.05); break;
      case 'coin':
        st(shape.circle(s * 0.82), 0, 0);
        st(shape.circle(s * 0.55), 0, 0, Art.shade(c, -0.08), { shine: 0, lw: lw * 0.7 });
        st(shape.rect(s * 0.18, s * 0.6, s * 0.08), 0, 0, Art.shade(c, 0.12), { shade: 0, shine: 0, outline: false });
        break;
      case 'gem': {
        const g = shape.polygon([[-s * 0.75, -s * 0.3], [-s * 0.4, -s * 0.75], [s * 0.4, -s * 0.75], [s * 0.75, -s * 0.3], [0, s * 0.85]], s * 0.06);
        st(g, 0, 0);
        ctx.strokeStyle = Art.alpha(Art.shade(c, 0.3), 0.9); ctx.lineWidth = lw * 0.7;
        ctx.beginPath(); ctx.moveTo(-s * 0.72, -s * 0.3); ctx.lineTo(s * 0.72, -s * 0.3); ctx.moveTo(-s * 0.2, -s * 0.72); ctx.lineTo(-s * 0.3, -s * 0.3); ctx.lineTo(0, s * 0.75); ctx.moveTo(s * 0.2, -s * 0.72); ctx.lineTo(s * 0.3, -s * 0.3); ctx.lineTo(0, s * 0.75); ctx.stroke();
        break;
      }
      case 'bolt': st(shape.bolt(s * 0.92), 0, 0); break;
      case 'shield': {
        const p = shape.smooth([[-s * 0.75, -s * 0.7], [0, -s * 0.85], [s * 0.75, -s * 0.7], [s * 0.7, s * 0.05], [0, s * 0.88], [-s * 0.7, s * 0.05]], 'shield' + s);
        st(p, 0, 0);
        st(shape.cross(s * 0.42, 0.34), 0, -s * 0.05, col('paper'), { shade: 0, shine: 0, lw: lw * 0.7 });
        break;
      }
      case 'sword':
        ctx.rotate(Math.PI / 4);
        ctx.scale(1.25, 1.25);
        st(shape.polygon([[-s * 0.2, s * 0.25], [-s * 0.2, -s * 0.62], [0, -s * 0.9], [s * 0.2, -s * 0.62], [s * 0.2, s * 0.25]], s * 0.04), 0, 0);
        st(shape.rect(s * 0.8, s * 0.2, s * 0.08), 0, s * 0.3, col('gold'), { shine: 0 });
        st(shape.rect(s * 0.2, s * 0.45, s * 0.07), 0, s * 0.6, '#8a5a3c', { shine: 0 });
        break;
      case 'axe':
        ctx.rotate(Math.PI / 6);
        st(shape.rect(s * 0.18, s * 1.6, s * 0.08), 0, s * 0.1, '#8a5a3c', { shine: 0 });
        st(shape.smooth([[0, -s * 0.75], [s * 0.7, -s * 0.85], [s * 0.85, -s * 0.35], [s * 0.6, s * 0.05], [0, -s * 0.15]], 'axe' + s), 0, 0);
        break;
      case 'bomb': {
        st(shape.circle(s * 0.7), -s * 0.05, s * 0.15);
        st(shape.rect(s * 0.38, s * 0.26, s * 0.06), s * 0.32, -s * 0.48, '#6c6680', { rot: 0.7, shine: 0 });
        line([[s * 0.45, -s * 0.6], [s * 0.6, -s * 0.85]], lw * 1.2, '#f3dfb4');
        const fl = 0.85 + Math.sin(t * 20) * 0.15;
        st(shape.star(6, s * 0.28 * fl, s * 0.12, 0.2), s * 0.66, -s * 0.9, col('pickup'), { shade: 0, outline: false });
        break;
      }
      case 'potion':
        st(shape.circle(s * 0.62), 0, s * 0.28, Art.mix(c, '#ffffff', 0.0));
        st(shape.rect(s * 0.42, s * 0.5, s * 0.08), 0, -s * 0.38, '#e8f4ff', { shade: 0 });
        st(shape.rect(s * 0.5, s * 0.22, s * 0.06), 0, -s * 0.72, '#b8794a', { shine: 0 });
        ctx.fillStyle = Art.alpha('#ffffff', 0.7); ctx.beginPath(); ctx.arc(-s * 0.22, s * 0.1, s * 0.1, 0, TAU); ctx.fill();
        break;
      case 'key':
        ctx.rotate(-Math.PI / 4);
        st(shape.rect(s * 0.26, s * 1.15, s * 0.08), 0, s * 0.25, c, { shine: 0 });
        st(shape.rect(s * 0.36, s * 0.2, s * 0.05), s * 0.26, s * 0.72, c, { shine: 0 });
        st(shape.rect(s * 0.3, s * 0.2, s * 0.05), s * 0.23, s * 0.42, c, { shine: 0 });
        st(shape.ring(s * 0.48, s * 0.22), 0, -s * 0.5);
        break;
      case 'skull':
        st(shape.smooth([[-s * 0.7, -s * 0.15], [-s * 0.55, -s * 0.75], [0, -s * 0.9], [s * 0.55, -s * 0.75], [s * 0.7, -s * 0.15], [s * 0.4, s * 0.35], [s * 0.35, s * 0.75], [-s * 0.35, s * 0.75], [-s * 0.4, s * 0.35]], 'skull' + s), 0, 0);
        ctx.fillStyle = ink;
        for (const m of [-1, 1]) { ctx.beginPath(); ctx.ellipse(m * s * 0.3, -s * 0.15, s * 0.2, s * 0.24, 0, 0, TAU); ctx.fill(); }
        ctx.beginPath(); ctx.moveTo(0, s * 0.12); ctx.lineTo(-s * 0.09, s * 0.3); ctx.lineTo(s * 0.09, s * 0.3); ctx.closePath(); ctx.fill();
        ctx.lineWidth = lw * 0.7; ctx.strokeStyle = ink; ctx.beginPath(); for (let i = -1; i <= 1; i++) { ctx.moveTo(i * s * 0.15, s * 0.5); ctx.lineTo(i * s * 0.15, s * 0.74); } ctx.stroke();
        break;
      case 'flame': {
        const w = 1 + Math.sin(t * 12) * 0.05;
        ctx.save(); ctx.scale(w, 2 - w);
        st(shape.drop(s * 0.88), 0, s * 0.05, c);
        st(shape.drop(s * 0.5), 0, s * 0.32, col('pickup'), { outline: false, shade: 0 });
        ctx.restore();
        break;
      }
      case 'drop': st(shape.drop(s * 0.88), 0, s * 0.05); break;
      case 'leaf': {
        const p = shape.smooth([[0, -s * 0.9], [s * 0.6, -s * 0.3], [s * 0.35, s * 0.5], [0, s * 0.7], [-s * 0.35, s * 0.5], [-s * 0.6, -s * 0.3]], 'leaf' + s);
        ctx.save(); ctx.rotate(0.5); st(p, 0, 0); line([[0, s * 0.85], [0, -s * 0.5]], lw * 0.6, Art.shade(c, -0.15)); ctx.restore();
        break;
      }
      case 'snowflake':
        for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(i * Math.PI / 3); line([[0, -s * 0.85], [0, s * 0.85]], lw * 1.3); line([[-s * 0.25, -s * 0.75], [0, -s * 0.5], [s * 0.25, -s * 0.75]], lw); line([[-s * 0.25, s * 0.75], [0, s * 0.5], [s * 0.25, s * 0.75]], lw); ctx.restore(); }
        break;
      case 'gear':
        st(shape.star(8, s * 0.9, s * 0.68, 0.18), 0, 0, c, { rot: t * 0.5 });
        st(shape.circle(s * 0.28), 0, 0, col('ui'), { shine: 0, shade: 0 });
        break;
      case 'clock':
        st(shape.circle(s * 0.85), 0, 0);
        line([[0, 0], [0, -s * 0.5]], lw * 1.1, ink); line([[0, 0], [s * 0.35, s * 0.1]], lw * 1.1, ink);
        break;
      case 'magnet':
        ctx.save(); ctx.rotate(-0.5);
        st(shape.smooth([[-s * 0.7, -s * 0.2], [-s * 0.5, s * 0.6], [0, s * 0.8], [s * 0.5, s * 0.6], [s * 0.7, -s * 0.2], [s * 0.35, -s * 0.2], [s * 0.3, s * 0.35], [0, s * 0.45], [-s * 0.3, s * 0.35], [-s * 0.35, -s * 0.2]], 'magnet' + s, 0.6), 0, 0);
        st(shape.rect(s * 0.36, s * 0.3, s * 0.05), -s * 0.53, -s * 0.55, '#e8eef4', { shine: 0 });
        st(shape.rect(s * 0.36, s * 0.3, s * 0.05), s * 0.53, -s * 0.55, '#e8eef4', { shine: 0 });
        ctx.restore();
        break;
      case 'boot':
        st(shape.polygon([[-s * 0.45, -s * 0.85], [s * 0.15, -s * 0.85], [s * 0.15, s * 0.1], [s * 0.85, s * 0.3], [s * 0.85, s * 0.75], [-s * 0.45, s * 0.75]], s * 0.15), 0, 0);
        st(shape.rect(s * 1.35, s * 0.18, s * 0.06), s * 0.2, s * 0.72, Art.shade(c, -0.2), { shine: 0 });
        for (let i = 0; i < 3; i++) line([[-s * (1.05 + i * 0.1), -s * 0.5 + i * s * 0.35], [-s * (0.7 + i * 0.1), -s * 0.5 + i * s * 0.35]], lw * 0.8, col('paper'));
        break;
      case 'wing': {
        const p = shape.smooth([[-s * 0.85, s * 0.35], [-s * 0.7, -s * 0.35], [-s * 0.2, -s * 0.8], [s * 0.55, -s * 0.85], [s * 0.95, -s * 0.6], [s * 0.55, -s * 0.38], [s * 0.85, -s * 0.15], [s * 0.4, s * 0.0], [s * 0.6, s * 0.3], [s * 0.1, s * 0.3], [s * 0.2, s * 0.6], [-s * 0.3, s * 0.55]], 'wing' + s);
        st(p, 0, 0);
        ctx.strokeStyle = Art.alpha(Art.shade(c, -0.25), 0.8); ctx.lineWidth = lw * 0.6;
        ctx.beginPath(); ctx.moveTo(-s * 0.55, s * 0.2); ctx.quadraticCurveTo(-s * 0.1, -s * 0.25, s * 0.5, -s * 0.5); ctx.moveTo(-s * 0.45, s * 0.38); ctx.quadraticCurveTo(0, s * 0.05, s * 0.4, -s * 0.1); ctx.stroke();
        break;
      }
      case 'crosshair':
        st(shape.ring(s * 0.7, s * 0.16), 0, 0);
        for (let i = 0; i < 4; i++) { ctx.save(); ctx.rotate(i * Math.PI / 2); st(shape.rect(s * 0.14, s * 0.45, s * 0.05), 0, -s * 0.7, c, { shine: 0 }); ctx.restore(); }
        st(shape.circle(s * 0.12), 0, 0, c, { shine: 0 });
        break;
      case 'eye':
        st(shape.smooth([[-s * 0.9, 0], [0, -s * 0.6], [s * 0.9, 0], [0, s * 0.6]], 'eyeic' + s), 0, 0);
        st(shape.circle(s * 0.38), 0, 0, col('ally'), { shine: 0 });
        ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(0, 0, s * 0.18, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-s * 0.1, -s * 0.1, s * 0.07, 0, TAU); ctx.fill();
        break;
      case 'lock':
        st(shape.ring(s * 0.42, s * 0.16), 0, -s * 0.35, '#c9d2dc');
        st(shape.rect(s * 1.3, s * 0.95, s * 0.18), 0, s * 0.28);
        ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(0, s * 0.2, s * 0.12, 0, TAU); ctx.fill(); ctx.fillRect(-s * 0.05, s * 0.2, s * 0.1, s * 0.3);
        break;
      case 'crown':
        st(shape.polygon([[-s * 0.85, s * 0.55], [-s * 0.85, -s * 0.5], [-s * 0.4, -s * 0.05], [0, -s * 0.7], [s * 0.4, -s * 0.05], [s * 0.85, -s * 0.5], [s * 0.85, s * 0.55]], s * 0.07), 0, 0);
        st(shape.circle(s * 0.13), 0, s * 0.18, col('enemy'), { shine: 0 }); st(shape.circle(s * 0.1), -s * 0.5, s * 0.22, col('ally'), { shine: 0 }); st(shape.circle(s * 0.1), s * 0.5, s * 0.22, col('heal'), { shine: 0 });
        break;
      case 'chest':
        st(shape.rect(s * 1.7, s * 1.0, s * 0.12), 0, s * 0.3);
        st(shape.smooth([[-s * 0.85, -s * 0.15], [-s * 0.75, -s * 0.65], [0, -s * 0.8], [s * 0.75, -s * 0.65], [s * 0.85, -s * 0.15]], 'chestlid' + s), 0, 0, Art.shade(c, 0.05));
        st(shape.rect(s * 0.32, s * 0.4, s * 0.06), 0, -s * 0.05, col('gold'), { shine: 0 });
        break;
      case 'scroll':
        st(shape.rect(s * 1.2, s * 1.3, s * 0.08), 0, 0);
        st(shape.capsule(s * 1.5, s * 0.32), 0, -s * 0.7, Art.shade(c, -0.08));
        st(shape.capsule(s * 1.5, s * 0.32), 0, s * 0.7, Art.shade(c, -0.08));
        ctx.strokeStyle = Art.alpha(ink, 0.5); ctx.lineWidth = lw * 0.6; ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(-s * 0.38, -s * 0.25 + i * s * 0.25); ctx.lineTo(s * 0.38, -s * 0.25 + i * s * 0.25); } ctx.stroke();
        break;
      case 'plus': st(shape.cross(s * 0.82, 0.4), 0, 0); break;
      case 'up': st(shape.arrow(s * 0.9), 0, 0); break;
      case 'moon': st(shape.crescent(s * 0.85, 0.5), 0, 0, c, { rot: -0.4 }); break;
      case 'sun':
        for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4 + t * 0.3); st(shape.polygon([[-s * 0.14, 0], [0, -s * 0.3], [s * 0.14, 0]], s * 0.04), 0, -s * 0.62, Art.shade(c, 0.05), { shine: 0, shade: 0 }); ctx.restore(); }
        st(shape.circle(s * 0.5), 0, 0);
        break;
      case 'clover':
        for (let i = 0; i < 4; i++) { ctx.save(); ctx.rotate(i * Math.PI / 2 + Math.PI / 4); st(shape.heart(s * 0.42), 0, -s * 0.4, c); ctx.restore(); }
        line([[0, s * 0.2], [s * 0.15, s * 0.9]], lw, Art.shade(c, -0.15));
        break;
      case 'claw':
        for (let i = -1; i <= 1; i++) { ctx.save(); ctx.translate(i * s * 0.42, 0); ctx.rotate(0.35); st(shape.polygon([[-s * 0.12, -s * 0.85], [s * 0.12, -s * 0.8], [s * 0.05, s * 0.85], [-s * 0.05, s * 0.85]], s * 0.05), 0, 0, c, { shine: 0 }); ctx.restore(); }
        break;
      case 'hourglass':
        st(shape.polygon([[-s * 0.6, -s * 0.8], [s * 0.6, -s * 0.8], [s * 0.1, 0], [s * 0.6, s * 0.8], [-s * 0.6, s * 0.8], [-s * 0.1, 0]], s * 0.08), 0, 0, '#e8f4ff');
        st(shape.polygon([[-s * 0.35, s * 0.7], [s * 0.35, s * 0.7], [0, s * 0.25]], s * 0.04), 0, 0, col('gold'), { outline: false, shine: 0 });
        st(shape.rect(s * 1.5, s * 0.18, s * 0.06), 0, -s * 0.85, '#b8794a', { shine: 0 });
        st(shape.rect(s * 1.5, s * 0.18, s * 0.06), 0, s * 0.85, '#b8794a', { shine: 0 });
        break;
      case 'dice':
        st(shape.rect(s * 1.5, s * 1.5, s * 0.3), 0, 0, c, { rot: 0.15 });
        ctx.rotate(0.15); ctx.fillStyle = ink;
        for (const [dx, dy] of [[-0.4, -0.4], [0.4, 0.4], [0, 0], [0.4, -0.4], [-0.4, 0.4]]) { ctx.beginPath(); ctx.arc(dx * s, dy * s, s * 0.13, 0, TAU); ctx.fill(); }
        break;
      case 'battery':
        st(shape.rect(s * 0.9, s * 1.55, s * 0.15), 0, s * 0.08, '#e8eef4');
        st(shape.rect(s * 0.4, s * 0.2, s * 0.05), 0, -s * 0.8, '#e8eef4', { shine: 0 });
        for (let i = 0; i < 3; i++) st(shape.rect(s * 0.6, s * 0.3, s * 0.05), 0, s * 0.55 - i * s * 0.4, c, { outline: false, shine: 0, shade: 0 });
        break;
      case 'mushroom':
        st(shape.rect(s * 0.6, s * 0.8, s * 0.2), 0, s * 0.35, col('paper'));
        st(shape.smooth([[-s * 0.95, s * 0.1], [-s * 0.7, -s * 0.6], [0, -s * 0.85], [s * 0.7, -s * 0.6], [s * 0.95, s * 0.1]], 'mush' + s), 0, 0);
        ctx.fillStyle = col('paper'); for (const [dx, dy, rr2] of [[-0.45, -0.3, 0.16], [0.2, -0.5, 0.13], [0.5, -0.1, 0.12]]) { ctx.beginPath(); ctx.arc(dx * s, dy * s, rr2 * s, 0, TAU); ctx.fill(); }
        break;
      case 'fish':
        st(shape.polygon([[-s * 0.55, 0], [-s * 0.95, -s * 0.4], [-s * 0.95, s * 0.4]], s * 0.05), 0, 0);
        st(shape.ellipse(s * 0.65, s * 0.42), s * 0.2, 0);
        ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(s * 0.5, -s * 0.08, s * 0.08, 0, TAU); ctx.fill();
        break;
      case 'ghost': Art.critter(ctx, 0, -s * 0.05, { body: 'ghost', r: s * 0.75, color: c, eyes: 2, eyeStyle: 'dot', mouth: 'o' }, { t: t }); break;
      case 'apple':
        st(shape.smooth([[0, -s * 0.5], [s * 0.6, -s * 0.65], [s * 0.8, 0], [s * 0.45, s * 0.75], [0, s * 0.65], [-s * 0.45, s * 0.75], [-s * 0.8, 0], [-s * 0.6, -s * 0.65]], 'apple' + s), 0, s * 0.1);
        line([[0, -s * 0.4], [s * 0.1, -s * 0.85]], lw * 0.9, '#8a5a3c');
        st(shape.ellipse(s * 0.25, s * 0.12), s * 0.3, -s * 0.7, col('heal'), { rot: -0.5, shine: 0 });
        break;
      case 'target':
        st(shape.circle(s * 0.85), 0, 0, col('paper')); st(shape.circle(s * 0.6), 0, 0, c, { shine: 0 }); st(shape.circle(s * 0.35), 0, 0, col('paper'), { shine: 0 }); st(shape.circle(s * 0.13), 0, 0, c, { shine: 0 });
        break;
      case 'music':
        line([[-s * 0.25, s * 0.5], [-s * 0.25, -s * 0.7], [s * 0.6, -s * 0.85], [s * 0.6, s * 0.35]], lw * 1.2);
        st(shape.ellipse(s * 0.3, s * 0.22), -s * 0.48, s * 0.55, c, { rot: -0.3 });
        st(shape.ellipse(s * 0.3, s * 0.22), s * 0.37, s * 0.4, c, { rot: -0.3 });
        break;
      case 'question':
        ctx.font = `900 ${Math.round(size * 0.95)}px ${Art.style.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = lw * 2.2; ctx.strokeStyle = ink; ctx.strokeText('?', 0, s * 0.05); ctx.fillStyle = c; ctx.fillText('?', 0, s * 0.05);
        break;
      case 'bag':
        st(shape.smooth([[-s * 0.3, -s * 0.5], [s * 0.3, -s * 0.5], [s * 0.8, s * 0.3], [s * 0.5, s * 0.8], [-s * 0.5, s * 0.8], [-s * 0.8, s * 0.3]], 'bag' + s), 0, s * 0.05);
        st(shape.rect(s * 0.75, s * 0.2, s * 0.06), 0, -s * 0.5, Art.shade(c, -0.15), { shine: 0 });
        st(shape.circle(s * 0.22), 0, s * 0.3, col('gold'), { shine: 0 });
        break;
      case 'hammer':
        ctx.rotate(-Math.PI / 5);
        st(shape.rect(s * 0.18, s * 1.5, s * 0.08), 0, s * 0.2, '#8a5a3c', { shine: 0 });
        st(shape.rect(s * 1.2, s * 0.55, s * 0.1), 0, -s * 0.55, c);
        break;
      case 'bow':
        ctx.rotate(Math.PI / 4);
        line([[-s * 0.3, -s * 0.85], [-s * 0.3, s * 0.85]], Math.max(1, lw * 0.45), col('paper'));
        ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.85); ctx.quadraticCurveTo(s * 0.75, 0, -s * 0.3, s * 0.85);
        ctx.strokeStyle = ink; ctx.lineWidth = s * 0.2 + lw * 2; ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = s * 0.2; ctx.stroke();
        line([[-s * 0.75, 0], [s * 0.55, 0]], lw * 0.9, '#d9e2ec');
        st(shape.polygon([[s * 0.5, -s * 0.18], [s * 0.9, 0], [s * 0.5, s * 0.18]], s * 0.03), 0, 0, '#d9e2ec', { shine: 0 });
        break;
      case 'feather':
        ctx.rotate(0.6);
        st(shape.smooth([[0, -s * 0.95], [s * 0.35, -s * 0.4], [s * 0.25, s * 0.5], [0, s * 0.75], [-s * 0.25, s * 0.5], [-s * 0.35, -s * 0.4]], 'feather' + s), 0, 0);
        line([[0, s * 0.95], [0, -s * 0.6]], lw * 0.6, Art.shade(c, -0.25));
        break;
      case 'orb': {
        const pulse = 1 + Math.sin(t * 4) * 0.05;
        Art.glow(ctx, 0, 0, s * 1.05 * pulse, c, 0.6);
        st(shape.circle(s * 0.62 * pulse), 0, 0, c);
        break;
      }
      default:
        st(shape.circle(s * 0.8), 0, 0);
    }
    ctx.restore();
  };

  /** Icon on a rounded rarity tile. opts: { rarity:'common'|'rare'|'epic'|'legendary', t, selected, color } */
  Art.badge = function (ctx, name, x, y, size, opts) {
    opts = opts || {};
    const rc = col(opts.rarity || 'common');
    const t = opts.t || 0;
    if (opts.rarity === 'legendary' || opts.rarity === 'epic') Art.glow(ctx, x, y, size * (0.85 + Math.sin(t * 3) * 0.05), rc, 0.45);
    Art.sticker(ctx, shape.rect(size, size, size * 0.22), x, y, { fill: Art.mix(col('ui'), rc, 0.25), r: size / 2, shine: 0.25, lw: Math.max(2, size * 0.05) });
    Art.flat(ctx, shape.rect(size * 0.84, size * 0.84, size * 0.16), x, y, null, Art.alpha(rc, 0.9), Math.max(2, size * 0.04));
    Art.icon(ctx, name, x, y, size * 0.62, { t: t, color: opts.color });
    if (opts.selected) Art.flat(ctx, shape.rect(size * 1.12, size * 1.12, size * 0.26), x, y, null, col('paper'), Math.max(2, size * 0.05));
  };

  // ---------------------------------------------------------------- pixel art from text grids
  /**
   * Build a canvas from rows of characters. Each char maps to a colour in `map`;
   * '.' and ' ' are transparent. opts: { scale (default 4), outline: colour|false (auto 1px outline),
   * mirror: true (rows are the LEFT half; the right half is mirrored), shadeBottom: 0..0.2 }
   * Returns a canvas; draw it with ctx.drawImage(c, x - c.width/2, y - c.height/2).
   * Tip: keep ctx.imageSmoothingEnabled = false when drawing scaled pixel art.
   */
  Art.pixel = function (rows, map, opts) {
    opts = opts || {};
    let grid = rows.map(r => r.split(''));
    if (opts.mirror) grid = grid.map(r => r.concat(r.slice(opts.mirrorCenter ? 0 : 0).reverse()));
    const pad = opts.outline ? 1 : 0;
    const h = grid.length + pad * 2, w = Math.max(...grid.map(r => r.length)) + pad * 2;
    const cells = []; for (let y = 0; y < h; y++) { cells.push(new Array(w).fill(null)); }
    for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) {
      const ch = grid[y][x];
      if (ch !== '.' && ch !== ' ' && map[ch] != null) cells[y + pad][x + pad] = col(map[ch]);
    }
    if (opts.outline) {
      const oc = col(opts.outline === true ? Art.style.outline : opts.outline);
      const filled = cells.map(r => r.map(v => v != null));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (filled[y][x]) continue;
        if ((y > 0 && filled[y - 1][x]) || (y < h - 1 && filled[y + 1][x]) || (x > 0 && filled[y][x - 1]) || (x < w - 1 && filled[y][x + 1])) cells[y][x] = oc;
      }
    }
    const sc = opts.scale || 4;
    const c = makeCanvas(w * sc, h * sc);
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cells[y][x]) { g.fillStyle = cells[y][x]; g.fillRect(x * sc, y * sc, sc, sc); }
    return c;
  };

  // ---------------------------------------------------------------- caching
  function makeCanvas(w, h) {
    if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
    return new OffscreenCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  }
  Art.makeCanvas = makeCanvas;
  /** Render drawFn(ctx) once into an offscreen canvas whose (0,0) is the centre. scale = resolution multiplier. */
  Art.bake = function (w, h, drawFn, scale) {
    const sc = scale || 1;
    const c = makeCanvas(w * sc, h * sc);
    const g = c.getContext('2d');
    g.scale(sc, sc); g.translate(w / 2, h / 2);
    drawFn(g);
    c._w = w; c._h = h; c._sc = sc;
    return c;
  };
  const _bakeCache = new Map();
  Art.bakeScale = 1;        // resolution multiplier for baked canvases (engine sets dpr * view scale)
  Art.cacheLimit = 1200;    // max cached canvases (oldest evicted first)
  /** Memoised Art.bake. Use a key that includes everything that changes the look (e.g. 'slime:red:hurt'). */
  Art.cache = function (key, w, h, drawFn, scale) {
    let c = _bakeCache.get(key);
    if (!c) { c = Art.bake(w, h, drawFn, scale || Art.bakeScale); _bakeCache.set(key, c); if (_bakeCache.size > Art.cacheLimit) _bakeCache.delete(_bakeCache.keys().next().value); }
    return c;
  };
  Art.clearCache = function () { _bakeCache.clear(); _pathCache.clear(); _shadeCache.clear(); };
  /** Draw a baked canvas centred at (x, y). opts: { sx, sy, rot, alpha } */
  Art.drawBaked = function (ctx, c, x, y, opts) {
    const w = c._w || c.width, h = c._h || c.height;
    if (!opts) { ctx.drawImage(c, x - w / 2, y - h / 2, w, h); return; }
    ctx.save(); ctx.translate(x, y); if (opts.rot) ctx.rotate(opts.rot);
    ctx.scale(opts.sx == null ? 1 : opts.sx, opts.sy == null ? 1 : opts.sy);
    if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    ctx.drawImage(c, -w / 2, -h / 2, w, h);
    ctx.restore();
  };

  // ---------------------------------------------------------------- text
  function fontStr(size, weight, family) { return `${weight || Art.style.fontWeight} ${Math.round(size)}px ${family || Art.style.font}`; }
  Art.font = fontStr;
  /** Largest font size <= size at which str fits in maxWidth. */
  Art.fitText = function (ctx, str, maxWidth, size, weight, family) {
    let s = size;
    ctx.save();
    for (let i = 0; i < 30; i++) { ctx.font = fontStr(s, weight, family); if (ctx.measureText(str).width <= maxWidth || s <= 8) break; s *= 0.92; }
    ctx.restore();
    return Math.floor(s);
  };
  /** Word-wrap str into lines that fit maxWidth at the current ctx.font. */
  Art.wrap = function (ctx, str, maxWidth) {
    const out = [];
    String(str).split('\n').forEach(par => {
      const words = par.split(' '); let line = '';
      for (const w of words) { const test = line ? line + ' ' + w : w; if (ctx.measureText(test).width > maxWidth && line) { out.push(line); line = w; } else line = test; }
      out.push(line);
    });
    return out;
  };
  /**
   * Outlined, readable text. opts: { size=32, color='text', outline='ink' (false = none), ow (outline width),
   * align='center', baseline='middle', weight, font, shadow=true, maxWidth (auto-shrinks to fit), alpha,
   * wrap (width: word-wraps instead of shrinking), lineHeight=1.15 }. Returns { w, h } of what was drawn.
   */
  Art.text = function (ctx, str, x, y, opts) {
    opts = opts || {};
    str = String(str);
    let size = opts.size || 32;
    if (opts.maxWidth && !opts.wrap) size = Art.fitText(ctx, str, opts.maxWidth, size, opts.weight, opts.font);
    ctx.save();
    ctx.font = fontStr(size, opts.weight, opts.font);
    ctx.textAlign = opts.align || 'center'; ctx.textBaseline = opts.baseline || 'middle';
    if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    const lines = opts.wrap ? Art.wrap(ctx, str, opts.wrap) : [str];
    const lh = size * (opts.lineHeight || 1.15);
    const y0 = y - (lines.length - 1) * lh / 2 * (ctx.textBaseline === 'middle' ? 1 : 0);
    const ow = opts.ow != null ? opts.ow : Math.max(2, size * 0.16);
    let maxW = 0;
    lines.forEach((ln, i) => {
      const ly = y0 + i * lh;
      maxW = Math.max(maxW, ctx.measureText(ln).width);
      if (opts.shadow !== false && opts.outline !== false) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = ow; ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineJoin = 'round'; ctx.strokeText(ln, x, ly + Math.max(2, size * 0.08)); }
      if (opts.outline !== false) { ctx.lineWidth = ow; ctx.lineJoin = 'round'; ctx.strokeStyle = col(opts.outline || Art.style.outline); ctx.strokeText(ln, x, ly); }
      ctx.fillStyle = col(opts.color || 'text'); ctx.fillText(ln, x, ly);
    });
    ctx.restore();
    return { w: maxW, h: lines.length * lh, size: size };
  };
  /**
   * Big chunky animated title logo. opts: { size=120, colors:[top,bottom], outline, depth (3D extrusion px),
   * t (seconds, drives the wave), wave (amplitude 0..1), tilt (radians per letter wiggle), maxWidth }
   */
  Art.logo = function (ctx, str, x, y, opts) {
    opts = opts || {};
    let size = opts.size || 120;
    if (opts.maxWidth) size = Art.fitText(ctx, str, opts.maxWidth * 0.92, size);
    const t = opts.t || 0, wave = opts.wave == null ? 1 : opts.wave;
    const cols = (opts.colors || ['pickup', 'enemy']).map(col);
    const ink = col(opts.outline || Art.style.outline);
    const depth = opts.depth == null ? Math.round(size * 0.08) : opts.depth;
    ctx.save();
    ctx.font = fontStr(size); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const chars = str.split(''); const widths = chars.map(ch => ctx.measureText(ch).width);
    const spacing = size * 0.02;
    const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
    let cx = x - total / 2;
    chars.forEach((ch, i) => {
      const w = widths[i];
      if (ch === ' ') { cx += w + spacing; return; }
      const oy = Math.sin(t * 3 + i * 0.6) * size * 0.06 * wave;
      const rot = Math.sin(t * 2.2 + i * 1.3) * (opts.tilt == null ? 0.04 : opts.tilt) * wave;
      ctx.save(); ctx.translate(cx + w / 2, y + oy); ctx.rotate(rot);
      ctx.lineJoin = 'round';
      for (let d = depth; d > 0; d--) { ctx.fillStyle = d === depth ? ink : Art.shade(cols[1], -0.25); ctx.strokeStyle = ink; ctx.lineWidth = size * 0.14; ctx.strokeText(ch, -w / 2, d); ctx.fillText(ch, -w / 2, d); }
      ctx.lineWidth = size * 0.14; ctx.strokeStyle = ink; ctx.strokeText(ch, -w / 2, 0);
      const g = ctx.createLinearGradient(0, -size * 0.45, 0, size * 0.4);
      g.addColorStop(0, Art.shade(cols[0], 0.16)); g.addColorStop(0.22, Art.shade(cols[0], 0.1)); g.addColorStop(0.24, cols[0]); g.addColorStop(0.5, cols[0]); g.addColorStop(0.55, cols[1]); g.addColorStop(1, Art.shade(cols[1], -0.08));
      ctx.fillStyle = g; ctx.fillText(ch, -w / 2, 0);
      ctx.restore();
      cx += w + spacing;
    });
    ctx.restore();
  };

  // ---------------------------------------------------------------- UI pieces
  /** Rounded panel. opts: { fill='ui', outline, radius, lw, shadow=true, inner (lighter inset line), alpha } */
  Art.panel = function (ctx, x, y, w, h, opts) {
    opts = opts || {};
    const r = opts.radius == null ? Math.min(24, h * 0.25) : opts.radius;
    const lw = opts.lw || Art.style.lineWidth;
    ctx.save(); if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    const p = new Path2D(); rr(p, x, y, w, h, r);
    if (opts.shadow !== false) { ctx.save(); ctx.translate(0, Math.max(4, lw * 1.5)); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill(p); ctx.restore(); }
    ctx.fillStyle = col(opts.fill || 'ui'); ctx.fill(p);
    if (opts.inner !== false) {
      const q = new Path2D(); rr(q, x + lw * 1.5, y + lw * 1.5, w - lw * 3, h - lw * 3, Math.max(0, r - lw));
      ctx.strokeStyle = Art.alpha(Art.shade(col(opts.fill || 'ui'), 0.12), 0.9); ctx.lineWidth = Math.max(1, lw * 0.6); ctx.stroke(q);
    }
    ctx.lineWidth = lw; ctx.strokeStyle = col(opts.outline || Art.style.outline); ctx.stroke(p);
    ctx.restore();
  };
  /**
   * Chunky button with a "press" depth. state: 'idle'|'hover'|'press'|'disabled'|'selected'.
   * opts: { color='uiLight', textColor='text', size (font), icon (Art.icon name), t }. Label auto-fits.
   */
  Art.button = function (ctx, x, y, w, h, label, state, opts) {
    opts = opts || {};
    const base = col(opts.color || 'uiLight');
    const depth = Math.max(4, h * 0.1);
    const hover = state === 'hover' || state === 'selected', press = state === 'press', dis = state === 'disabled';
    const sc = hover ? 1.04 : 1, dy = press ? depth * 0.8 : hover ? -1 : 0;
    const fill = dis ? Art.mix(base, '#777777', 0.6) : hover ? Art.shade(base, 0.06) : base;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2); ctx.scale(sc, sc); ctx.translate(-w / 2, -h / 2);
    const r = Math.min(18, h * 0.3), lw = Art.style.lineWidth;
    const p = new Path2D(); rr(p, 0, 0, w, h, r);
    ctx.save(); ctx.translate(0, depth); ctx.fillStyle = Art.shade(fill, -0.18); ctx.fill(p); ctx.lineWidth = lw; ctx.strokeStyle = col(Art.style.outline); ctx.stroke(p); ctx.restore();
    ctx.translate(0, dy);
    ctx.fillStyle = fill; ctx.fill(p);
    ctx.save(); ctx.clip(p); ctx.fillStyle = Art.alpha(Art.shade(fill, 0.15), 0.8); ctx.fillRect(0, 0, w, h * 0.42); ctx.restore();
    ctx.lineWidth = lw; ctx.strokeStyle = col(Art.style.outline); ctx.stroke(p);
    if (state === 'selected') { const q = new Path2D(); rr(q, -lw * 2, -lw * 2, w + lw * 4, h + lw * 4, r + lw * 2); ctx.strokeStyle = col('paper'); ctx.lineWidth = lw; ctx.stroke(q); }
    let tx = w / 2;
    if (opts.icon) { Art.icon(ctx, opts.icon, h * 0.55, h / 2, h * 0.55, { t: opts.t }); tx = w / 2 + h * 0.25; }
    Art.text(ctx, label, tx, h / 2 + 1, { size: opts.size || h * 0.42, maxWidth: w - (opts.icon ? h * 1.1 : h * 0.5), color: dis ? '#bbbbbb' : (opts.textColor || 'text'), shadow: false });
    ctx.restore();
  };
  /** Progress/health bar. opts: { fill='heal', back, segments, label, ghost (0..1 trailing damage), radius } */
  Art.bar = function (ctx, x, y, w, h, value, max, opts) {
    opts = opts || {};
    const f = Art.clamp(max ? value / max : 0, 0, 1);
    const r = opts.radius == null ? h / 2 : opts.radius, lw = Math.max(2, Art.style.lineWidth * 0.8);
    const p = new Path2D(); rr(p, x, y, w, h, r);
    ctx.save();
    ctx.fillStyle = col(opts.back || Art.shade(col('ui'), -0.05)); ctx.fill(p);
    ctx.save(); ctx.clip(p);
    if (opts.ghost != null && opts.ghost > f) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.6; ctx.fillRect(x, y, w * Art.clamp(opts.ghost, 0, 1), h); ctx.globalAlpha = 1; }
    const fc = col(opts.fill || 'heal');
    ctx.fillStyle = fc; ctx.fillRect(x, y, w * f, h);
    ctx.fillStyle = Art.alpha(Art.shade(fc, 0.18), 0.85); ctx.fillRect(x, y, w * f, h * 0.38);
    if (opts.segments) { ctx.strokeStyle = Art.alpha(col(Art.style.outline), 0.35); ctx.lineWidth = Math.max(1, lw * 0.5); ctx.beginPath(); for (let i = 1; i < opts.segments; i++) { const sx = x + w * i / opts.segments; ctx.moveTo(sx, y); ctx.lineTo(sx, y + h); } ctx.stroke(); }
    ctx.restore();
    ctx.lineWidth = lw; ctx.strokeStyle = col(Art.style.outline); ctx.stroke(p);
    if (opts.label != null) Art.text(ctx, opts.label, x + w / 2, y + h / 2 + 1, { size: h * 0.62, maxWidth: w - 8, shadow: false, ow: Math.max(2, h * 0.14) });
    ctx.restore();
  };
  /** Tooltip box that stays on screen. lines: array of strings; first line is the title. Returns the box rect. */
  Art.tooltip = function (ctx, x, y, lines, opts) {
    opts = opts || {};
    const size = opts.size || 20, pad = size * 0.6, maxW = opts.maxWidth || 420;
    ctx.save(); ctx.font = fontStr(size);
    const wrapped = []; lines.forEach((ln, i) => Art.wrap(ctx, ln, maxW - pad * 2).forEach(w => wrapped.push({ text: w, title: i === 0 })));
    const w = Math.min(maxW, Math.max(...wrapped.map(l => ctx.measureText(l.text).width)) + pad * 2);
    const h = wrapped.length * size * 1.3 + pad * 1.5;
    const bw = opts.boundsW || (ctx.canvas ? ctx.canvas.width : 1920), bh = opts.boundsH || (ctx.canvas ? ctx.canvas.height : 1080);
    let bx = Art.clamp(x + 16, 8, bw - w - 8), by = Art.clamp(y + 16, 8, bh - h - 8);
    Art.panel(ctx, bx, by, w, h, { fill: opts.fill || 'ui', radius: 12 });
    wrapped.forEach((l, i) => Art.text(ctx, l.text, bx + pad, by + pad + size * 0.55 + i * size * 1.3, { size: l.title ? size * 1.05 : size * 0.9, align: 'left', color: l.title ? (opts.titleColor || 'pickup') : 'text', shadow: false, ow: Math.max(2, size * 0.12) }));
    ctx.restore();
    return { x: bx, y: by, w: w, h: h };
  };

  // ---------------------------------------------------------------- backgrounds + decor
  /**
   * Fill the screen with a calm patterned background.
   * opts: { type:'solid'|'grid'|'dots'|'checker'|'stripes'|'hex'|'waves'|'noise', colors:[base, accent], size, t, scrollX, scrollY }
   * Keep backgrounds LOW contrast: the accent should be a shade of the base (Art.shade(base, 0.04)).
   */
  Art.backdrop = function (ctx, w, h, opts) {
    opts = opts || {};
    const base = col((opts.colors && opts.colors[0]) || 'bg0');
    const acc = col((opts.colors && opts.colors[1]) || Art.shade(base, 0.04));
    const s = opts.size || 64, ox = ((opts.scrollX || 0) % s + s) % s, oy = ((opts.scrollY || 0) % s + s) % s;
    ctx.save();
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = acc; ctx.strokeStyle = acc;
    switch (opts.type) {
      case 'grid': ctx.lineWidth = Math.max(1, s * 0.04); ctx.beginPath(); for (let x = -ox; x < w + s; x += s) { ctx.moveTo(x, 0); ctx.lineTo(x, h); } for (let y = -oy; y < h + s; y += s) { ctx.moveTo(0, y); ctx.lineTo(w, y); } ctx.stroke(); break;
      case 'dots': for (let y = -oy; y < h + s; y += s) for (let x = -ox; x < w + s; x += s) { ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.08, 0, TAU); ctx.fill(); } break;
      case 'checker': for (let y = -oy, j = 0; y < h + s; y += s, j++) for (let x = -ox, i = 0; x < w + s; x += s, i++) if ((i + j) % 2) ctx.fillRect(x, y, s, s); break;
      case 'stripes': ctx.save(); ctx.rotate(-0.5); for (let x = -h - ox; x < w + h; x += s) ctx.fillRect(x, -h, s / 2, h * 3); ctx.restore(); break;
      case 'hex': { ctx.lineWidth = Math.max(1, s * 0.04); const r = s / 2, hh = Math.sqrt(3) * r; for (let y = -oy - hh, row = 0; y < h + hh; y += hh / 2, row++) for (let x = -ox - s * 1.5 + (row % 2) * r * 1.5; x < w + s * 1.5; x += r * 3) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.stroke(); } break; }
      case 'waves': ctx.lineWidth = Math.max(2, s * 0.06); for (let y = -oy; y < h + s; y += s) { ctx.beginPath(); for (let x = 0; x <= w; x += 12) ctx.lineTo(x, y + Math.sin(x / s * 2 + (opts.t || 0)) * s * 0.15); ctx.stroke(); } break;
      case 'noise': { const n = Art.noise(opts.seed || 7), cell = Math.max(8, s / 4); for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) { const v = Art.fbm(n, (x + (opts.scrollX || 0)) / (s * 4), (y + (opts.scrollY || 0)) / (s * 4), 3); if (v > 0.55) { ctx.globalAlpha = Math.min(1, (v - 0.55) * 4); ctx.fillRect(x, y, cell, cell); } } ctx.globalAlpha = 1; break; }
      default: break;
    }
    ctx.restore();
  };
  /** Darken the screen edges to focus the eye on the centre. strength 0..1 */
  Art.vignette = function (ctx, w, h, strength) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${strength == null ? 0.35 : strength})`);
    ctx.save(); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();
  };
  /**
   * Seeded scatter of small decorations for floors/ground. Returns items; draw each with Art.decor(ctx, item, t).
   * kinds: any of 'tuft','pebble','flower','crack','sparkle','bubble','mushroom','bone','leaf'
   */
  Art.scatter = function (seed, x, y, w, h, count, kinds, minDist) {
    const r = Art.rng(seed), out = [], md = minDist || 0;
    let tries = 0;
    while (out.length < count && tries++ < count * 20) {
      const it = { x: x + r() * w, y: y + r() * h, kind: kinds[Math.floor(r() * kinds.length)], s: 0.7 + r() * 0.6, seed: Math.floor(r() * 1e6), rot: (r() - 0.5) * 0.6 };
      if (md && out.some(o => Math.hypot(o.x - it.x, o.y - it.y) < md)) continue;
      out.push(it);
    }
    return out;
  };
  /** Draw one scatter item. Uses palette keys bg1/bg2/heal/pickup/paper so it always matches. */
  Art.decor = function (ctx, it, t) {
    const s = 10 * it.s, c = Art.shade(col('bg1'), 0.06);
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot || 0); ctx.lineCap = 'round';
    switch (it.kind) {
      case 'tuft': ctx.strokeStyle = Art.shade(col('bg2'), 0.05); ctx.lineWidth = Math.max(2, s * 0.3); ctx.beginPath(); for (let i = -1; i <= 1; i++) { ctx.moveTo(i * s * 0.4, 0); ctx.quadraticCurveTo(i * s * 0.5, -s * 0.6, i * s * 0.8, -s * (1 - Math.abs(i) * 0.3)); } ctx.stroke(); break;
      case 'pebble': ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.6, s * 0.4, 0, 0, TAU); ctx.fill(); break;
      case 'flower': ctx.fillStyle = Art.alpha(col('pickup'), 0.55); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ctx.beginPath(); ctx.arc(Math.cos(a) * s * 0.35, Math.sin(a) * s * 0.35, s * 0.25, 0, TAU); ctx.fill(); } ctx.fillStyle = Art.alpha(col('paper'), 0.6); ctx.beginPath(); ctx.arc(0, 0, s * 0.2, 0, TAU); ctx.fill(); break;
      case 'crack': ctx.strokeStyle = Art.shade(col('bg0'), -0.04); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(-s * 0.3, s * 0.2); ctx.lineTo(s * 0.2, -s * 0.2); ctx.lineTo(s, s * 0.1); ctx.stroke(); break;
      case 'sparkle': { const a = 0.3 + 0.3 * Math.sin((t || 0) * 3 + it.seed); ctx.globalAlpha = a; ctx.fillStyle = col('paper'); ctx.beginPath(); ctx.moveTo(0, -s * 0.6); ctx.lineTo(s * 0.12, -s * 0.12); ctx.lineTo(s * 0.6, 0); ctx.lineTo(s * 0.12, s * 0.12); ctx.lineTo(0, s * 0.6); ctx.lineTo(-s * 0.12, s * 0.12); ctx.lineTo(-s * 0.6, 0); ctx.lineTo(-s * 0.12, -s * 0.12); ctx.closePath(); ctx.fill(); break; }
      case 'bubble': ctx.strokeStyle = Art.alpha(col('paper'), 0.25); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -((t || 0) * 10 + it.seed) % 40, s * 0.4, 0, TAU); ctx.stroke(); break;
      case 'mushroom': ctx.fillStyle = Art.alpha(col('paper'), 0.35); ctx.fillRect(-s * 0.12, -s * 0.2, s * 0.24, s * 0.4); ctx.fillStyle = Art.alpha(col('enemy'), 0.4); ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.4, Math.PI, 0); ctx.fill(); break;
      case 'bone': ctx.strokeStyle = Art.alpha(col('paper'), 0.3); ctx.lineWidth = s * 0.22; ctx.beginPath(); ctx.moveTo(-s * 0.6, 0); ctx.lineTo(s * 0.6, 0); ctx.stroke(); break;
      case 'leaf': ctx.fillStyle = Art.alpha(col('heal'), 0.3); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.5, s * 0.22, 0, 0, TAU); ctx.fill(); break;
    }
    ctx.restore();
  };

  // ---------------------------------------------------------------- effects
  const _glowCache = new Map();
  /** Cheap soft glow (cached radial gradient sprite). Use 'lighter' composite for neon pops if wanted. */
  Art.glow = function (ctx, x, y, r, color, alpha) {
    const c = col(color);
    let g = _glowCache.get(c);
    if (!g) {
      g = makeCanvas(128, 128); const gx = g.getContext('2d');
      const grad = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, Art.alpha(c, 1)); grad.addColorStop(0.35, Art.alpha(c, 0.45)); grad.addColorStop(1, Art.alpha(c, 0));
      gx.fillStyle = grad; gx.fillRect(0, 0, 128, 128); _glowCache.set(c, g);
    }
    ctx.save(); ctx.globalAlpha *= alpha == null ? 0.8 : alpha; ctx.drawImage(g, x - r, y - r, r * 2, r * 2); ctx.restore();
  };
  /**
   * Danger warning before an attack lands. progress 0..1 (1 = about to hit).
   * kind: 'circle' {r} | 'line' {len, width, angle} | 'cone' {r, angle, spread} | 'rect' {w, h}
   * Pulses faster as it nears 1, fills from the centre so the player can read the timing.
   */
  Art.telegraph = function (ctx, x, y, kind, dims, progress, color) {
    const c = col(color || 'danger'), p = Art.clamp(progress, 0, 1), t = performance.now() / 1000;
    const pulse = 0.55 + 0.45 * Math.sin(t * (8 + p * 18));
    ctx.save(); ctx.translate(x, y);
    const build = new Path2D();
    if (kind === 'circle') build.arc(0, 0, dims.r, 0, TAU);
    else if (kind === 'line') { ctx.rotate(dims.angle || 0); rr(build, 0, -dims.width / 2, dims.len, dims.width, dims.width / 2); }
    else if (kind === 'cone') { ctx.rotate(dims.angle || 0); build.moveTo(0, 0); build.arc(0, 0, dims.r, -dims.spread / 2, dims.spread / 2); build.closePath(); }
    else rr(build, -dims.w / 2, -dims.h / 2, dims.w, dims.h, 6);
    ctx.fillStyle = Art.alpha(c, 0.12 + 0.1 * pulse); ctx.fill(build);
    ctx.save(); ctx.clip(build);
    ctx.fillStyle = Art.alpha(c, 0.35);
    if (kind === 'circle') { ctx.beginPath(); ctx.arc(0, 0, dims.r * p, 0, TAU); ctx.fill(); }
    else if (kind === 'line') ctx.fillRect(0, -dims.width / 2, dims.len * p, dims.width);
    else if (kind === 'cone') { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, dims.r * p, -dims.spread / 2, dims.spread / 2); ctx.closePath(); ctx.fill(); }
    else ctx.fillRect(-dims.w / 2, -dims.h / 2, dims.w, dims.h * p);
    ctx.restore();
    ctx.setLineDash([12, 8]); ctx.lineDashOffset = -t * 40;
    ctx.strokeStyle = Art.alpha(c, 0.6 + 0.4 * pulse); ctx.lineWidth = Math.max(2, Art.style.lineWidth); ctx.stroke(build);
    ctx.restore();
  };
  /** Expanding ring burst for impacts/level-ups. age 0..1 */
  Art.ring = function (ctx, x, y, r, age, color, width) {
    const a = Art.clamp(age, 0, 1);
    ctx.save(); ctx.globalAlpha *= 1 - a; ctx.strokeStyle = col(color || 'paper'); ctx.lineWidth = (width || 8) * (1 - a) + 1;
    ctx.beginPath(); ctx.arc(x, y, r * ease.outCubic(a), 0, TAU); ctx.stroke(); ctx.restore();
  };

  root.Art = Art;
})(typeof window !== 'undefined' ? window : globalThis);

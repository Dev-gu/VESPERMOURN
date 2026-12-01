/*
 * probe.js — injected into the game page by the devtools (never shipped with the game).
 * Watches the game from the inside so a text-only model can "see" problems:
 *   - every uncaught error / rejection / console.error with source location
 *   - text drawn on canvas this frame: string, screen box, font size, colours
 *   - text that contains "undefined", "NaN", "[object", "Infinity", "null"
 *   - canvas or Path2D calls with NaN/Infinity numbers (with a stack trace)
 *   - save()/restore() leaks, draw calls per frame, frame times (FPS)
 *   - visible DOM text (for HTML-based UIs) with overflow/clipping detection
 * API (page side): window.__probe.summary(), .frameTexts(), .domTexts(), .reset()
 */
(function () {
  'use strict';
  if (window.__probe) return;
  const P = window.__probe = {
    errors: [], warnings: [], bad: [], nonFinite: [], saveLeak: null,
    frames: 0, cur: { texts: [], calls: 0 }, last: { texts: [], calls: 0 }, frameTimes: [], lastT: -1, maxCalls: 0,
  };
  const BAD_TEXT = /\bundefined\b|\bNaN\b|\[object|\bInfinity\b|^null$|\bnull\b/;
  const shortStack = () => { const s = (new Error().stack || '').split('\n').slice(3, 7).map(l => l.trim()).filter(l => !/probe/.test(l)); return s.join(' | '); };
  const push = (arr, item, cap) => { if (arr.length < (cap || 60)) arr.push(item); };

  // ---- errors
  window.addEventListener('error', e => {
    if (e.target && e.target !== window && (e.target.src || e.target.href)) push(P.errors, { type: 'resource', msg: 'failed to load ' + (e.target.src || e.target.href) });
    else push(P.errors, { type: 'error', msg: String(e.message), at: (e.filename || '').split('/').pop() + ':' + e.lineno + ':' + e.colno, stack: e.error && e.error.stack ? String(e.error.stack).split('\n').slice(0, 4).join(' | ') : '' });
  }, true);
  window.addEventListener('unhandledrejection', e => push(P.errors, { type: 'promise', msg: String(e.reason && (e.reason.stack || e.reason.message) || e.reason).split('\n').slice(0, 3).join(' | ') }));
  const cErr = console.error.bind(console), cWarn = console.warn.bind(console);
  console.error = function (...a) { push(P.errors, { type: 'console.error', msg: a.map(String).join(' ').slice(0, 400) }); return cErr(...a); };
  console.warn = function (...a) { push(P.warnings, { type: 'console.warn', msg: a.map(String).join(' ').slice(0, 300) }); return cWarn(...a); };

  // ---- frame boundaries (wrap requestAnimationFrame)
  const raf = window.requestAnimationFrame.bind(window);
  P.newFrame = function (t) {
    if (P.lastT >= 0) { P.frameTimes.push(t - P.lastT); if (P.frameTimes.length > 600) P.frameTimes.shift(); }
    P.lastT = t;
    if (P.cur.calls > 0 || P.cur.texts.length) { P.last = P.cur; if (P.cur.calls > P.maxCalls) P.maxCalls = P.cur.calls; }
    P.cur = { texts: [], calls: 0 };
    P.frames++;
  };
  window.requestAnimationFrame = function (cb) { return raf(function (t) { if (t !== P.lastT) P.newFrame(t); return cb(t); }); };

  // ---- canvas instrumentation
  const canvasIds = new WeakMap(); const canvases = [];
  function cid(c) { let id = canvasIds.get(c); if (id == null) { id = canvases.length; canvasIds.set(c, id); canvases.push(new WeakRef(c)); } return id; }
  function checkArgs(name, args) {
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (typeof a === 'number' && !Number.isFinite(a)) {
        const key = name + ':' + i;
        if (!P.nonFinite.some(n => n.key === key)) push(P.nonFinite, { key, call: name, arg: i, value: String(a), args: Array.from(args).slice(0, 6).map(v => typeof v === 'number' ? (Number.isFinite(v) ? Math.round(v * 100) / 100 : String(v)) : typeof v).join(', '), stack: shortStack() }, 30);
        return;
      }
    }
  }
  const NUMERIC = ['fillRect', 'strokeRect', 'clearRect', 'moveTo', 'lineTo', 'arc', 'arcTo', 'ellipse', 'bezierCurveTo', 'quadraticCurveTo', 'rect', 'roundRect', 'translate', 'scale', 'rotate', 'setTransform', 'transform', 'drawImage', 'createLinearGradient', 'createRadialGradient', 'putImageData'];
  function wrapProto(proto, names, countCalls) {
    for (const name of names) {
      const orig = proto[name];
      if (typeof orig !== 'function') continue;
      proto[name] = function () { if (countCalls) P.cur.calls++; checkArgs(name, arguments); return orig.apply(this, arguments); };
    }
  }
  const C2D = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if (C2D) {
    wrapProto(C2D, NUMERIC, true);
    if (window.Path2D) wrapProto(Path2D.prototype, ['moveTo', 'lineTo', 'arc', 'arcTo', 'ellipse', 'bezierCurveTo', 'quadraticCurveTo', 'rect', 'roundRect'], false);
    wrapProto(C2D, ['fill', 'stroke'], true);
    const oSave = C2D.save, oRestore = C2D.restore;
    C2D.save = function () { this.__d = (this.__d || 0) + 1; if (this.__d > 80 && !P.saveLeak) P.saveLeak = { depth: this.__d, stack: shortStack() }; return oSave.call(this); };
    C2D.restore = function () { if (this.__d) this.__d--; return oRestore.call(this); };
    for (const kind of ['fillText', 'strokeText']) {
      const orig = C2D[kind];
      C2D[kind] = function (text, x, y, maxWidth) {
        P.cur.calls++;
        checkArgs(kind, arguments);
        const s = String(text);
        if (BAD_TEXT.test(s) && !P.bad.some(b => b.text === s)) push(P.bad, { text: s, stack: shortStack() }, 40);
        try {
          const c = this.canvas;
          if (c && c.isConnected && s.trim() && P.cur.texts.length < 500) {
            const m = this.measureText(s);
            let left = -(m.actualBoundingBoxLeft || 0), right = m.actualBoundingBoxRight || m.width;
            const top = -(m.actualBoundingBoxAscent || 0), bottom = m.actualBoundingBoxDescent || 0;
            if (maxWidth != null && m.width > maxWidth && m.width > 0) { const k = maxWidth / m.width; left *= k; right *= k; }
            const T = this.getTransform();
            const pts = [[x + left, y + top], [x + right, y + top], [x + left, y + bottom], [x + right, y + bottom]].map(([px, py]) => [T.a * px + T.c * py + T.e, T.b * px + T.d * py + T.f]);
            const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
            const fm = /(\d+(?:\.\d+)?)px/.exec(this.font);
            const scaleY = Math.hypot(T.c, T.d);
            P.cur.texts.push({
              s: s.slice(0, 120), kind: kind === 'fillText' ? 'fill' : 'stroke', canvas: cid(c),
              x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys),
              px: fm ? parseFloat(fm[1]) * scaleY : null, font: this.font,
              fill: typeof this.fillStyle === 'string' ? this.fillStyle : null,
              stroke: typeof this.strokeStyle === 'string' ? this.strokeStyle : null,
              lw: this.lineWidth * scaleY, alpha: this.globalAlpha, rot: Math.abs(T.b) > 0.01 || Math.abs(T.c) > 0.01,
            });
          }
        } catch (e) { /* never break the game */ }
        return orig.apply(this, arguments);
      };
    }
  }

  // ---- queries used by the devtools
  /** Texts from the last complete frame, converted to viewport CSS px (screenshot coordinates). */
  P.frameTexts = function () {
    const src = P.last.texts.length ? P.last.texts : P.cur.texts;
    const vh = window.innerHeight || 720;
    const rects = new Map();
    return src.map(t => {
      let r = rects.get(t.canvas);
      if (!r) { const c = canvases[t.canvas] && canvases[t.canvas].deref(); if (!c) return null; const b = c.getBoundingClientRect(); r = { l: b.left, t: b.top, sx: b.width / c.width, sy: b.height / c.height }; rects.set(t.canvas, r); }
      const size = t.px != null ? t.px * r.sy : null;
      return {
        s: t.s, kind: t.kind, x0: r.l + t.x0 * r.sx, y0: r.t + t.y0 * r.sy, x1: r.l + t.x1 * r.sx, y1: r.t + t.y1 * r.sy,
        size: size != null ? Math.round(size * 10) / 10 : null, size720: size != null ? Math.round(size * 720 / vh * 10) / 10 : null,
        fill: t.fill, stroke: t.stroke, lw: t.lw * r.sy, alpha: t.alpha, rot: t.rot, font: t.font,
      };
    }).filter(Boolean);
  };
  /** Visible DOM text leaves with layout problems flagged. */
  P.domTexts = function () {
    const out = []; const vw = window.innerWidth, vh = window.innerHeight;
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode() && out.length < 300) {
      const n = walker.currentNode; const s = n.nodeValue.trim(); if (!s) continue;
      const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
      const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
      const issues = [];
      if (el.scrollWidth > el.clientWidth + 2 && /hidden|clip|auto|scroll/.test(cs.overflowX + cs.overflow)) issues.push('text overflows its box (clipped)');
      if (r.right > vw + 1 || r.bottom > vh + 1 || r.left < -1 || r.top < -1) issues.push('extends past the window edge');
      const size = parseFloat(cs.fontSize);
      if (BAD_TEXT.test(s)) issues.push('contains undefined/NaN/[object]');
      out.push({ s: s.slice(0, 100), x0: r.left, y0: r.top, x1: r.right, y1: r.bottom, size, size720: Math.round(size * 720 / vh * 10) / 10, fill: cs.color, issues });
    }
    return out;
  };
  P.summary = function () {
    const ft = P.frameTimes.slice().sort((a, b) => a - b);
    const med = ft.length ? ft[Math.floor(ft.length / 2)] : null, p95 = ft.length ? ft[Math.floor(ft.length * 0.95)] : null;
    return {
      frames: P.frames, fps: med ? Math.round(1000 / med) : null, p95FrameMs: p95 ? Math.round(p95 * 10) / 10 : null,
      worstFrameMs: ft.length ? Math.round(ft[ft.length - 1]) : null,
      drawCallsLastFrame: P.last.calls, maxDrawCalls: P.maxCalls,
      errors: P.errors.slice(), warnings: P.warnings.slice(0, 20), badText: P.bad.slice(), nonFinite: P.nonFinite.slice(), saveLeak: P.saveLeak,
    };
  };
  /** Clear frame-time history (e.g. before measuring FPS in a specific situation). */
  P.resetTiming = function () { P.frameTimes.length = 0; P.maxCalls = 0; };
  P.reset = function () { P.errors.length = 0; P.warnings.length = 0; P.bad.length = 0; P.nonFinite.length = 0; P.saveLeak = null; P.resetTiming(); };
})();

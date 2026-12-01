/*
 * engine.js — small, tested game core. Classic script (works over file://). Defines window.Engine.
 * Keep it; build your game on top. Everything here is genre-neutral.
 *
 *   Engine.init({ width: 1920, height: 1080, background: '#000' })
 *   Engine.scene('play', { enter(params), exit(), update(dt), render(ctx, alpha) })
 *   Engine.go('play', params)          switch scene with a fade
 *   Engine.push('pause') / Engine.pop()  overlay scenes (pause menus, dialogs)
 *   Engine.input                       held/pressed/released actions, axis(), mouse, gamepad
 *   Engine.save                        versioned localStorage that never crashes
 *   Engine.shake(amount), Engine.hitstop(ms), Engine.particles, Engine.tween(...)
 *   Engine.toScreen(x, y) / Engine.toLogical(cssX, cssY)   coordinate mapping (used by devhook)
 */
(function () {
  'use strict';
  const E = window.Engine = {};
  E.W = 1920; E.H = 1080;
  E.time = 0; E.frame = 0; E.timeScale = 1; E.paused = false; E.hidden = false;
  E.settings = { shake: 1, reduceEffects: false };
  const DT = 1 / 60;
  let canvas, ctx, dpr = 1, scale = 1, offX = 0, offY = 0, cssW = 0, cssH = 0;

  // ---------------------------------------------------------------- canvas + scaling
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = window.innerWidth; cssH = window.innerHeight;
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    scale = Math.min(cssW / E.W, cssH / E.H);
    offX = (cssW - E.W * scale) / 2; offY = (cssH - E.H * scale) / 2;
    // keep baked sprite caches sharp at the new resolution
    if (window.Art) { const bs = Math.round(dpr * scale * 4) / 4 || 1; if (bs !== Art.bakeScale) { Art.bakeScale = bs; Art.clearCache(); } }
  }
  /** Logical (game/UI) coordinates -> CSS pixels in the window. */
  E.toScreen = (x, y) => ({ x: offX + x * scale, y: offY + y * scale });
  /** CSS pixels -> logical coordinates. */
  E.toLogical = (x, y) => ({ x: (x - offX) / scale, y: (y - offY) / scale });
  E.viewScale = () => scale;

  // ---------------------------------------------------------------- input
  const DEFAULT_BINDS = {
    left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
    confirm: ['Enter', 'Space'], back: ['Escape', 'Backspace'], pause: ['Escape', 'KeyP'], action: ['Space', 'KeyJ'], alt: ['ShiftLeft', 'KeyK'], debug: ['F3'],
  };
  const I = E.input = {
    binds: JSON.parse(JSON.stringify(DEFAULT_BINDS)),
    keys: new Set(), pressedKeys: new Set(), releasedKeys: new Set(),
    mouse: { x: 0, y: 0, down: false, pressed: false, released: false, moved: false },
    pad: { axisX: 0, axisY: 0, buttons: [], prev: [] },
    virtual: null,   // bot: object of action -> bool, overrides real input while set
    lastDevice: 'keyboard',
  };
  const PAD = { confirm: 0, back: 1, action: 0, alt: 2, pause: 9, up: 12, down: 13, left: 14, right: 15 };
  I.held = a => {
    if (I.virtual) return !!I.virtual[a];
    if ((I.binds[a] || []).some(k => I.keys.has(k))) return true;
    return PAD[a] != null && !!I.pad.buttons[PAD[a]];
  };
  I.pressed = a => {
    if (I.virtual) return !!(I.virtual._pressed && I.virtual._pressed[a]);
    if ((I.binds[a] || []).some(k => I.pressedKeys.has(k))) return true;
    return PAD[a] != null && !!I.pad.buttons[PAD[a]] && !I.pad.prev[PAD[a]];
  };
  I.released = a => (I.binds[a] || []).some(k => I.releasedKeys.has(k));
  /** Normalised movement vector: opposite keys cancel, diagonals are NOT faster. */
  I.axis = () => {
    let x = (I.held('right') ? 1 : 0) - (I.held('left') ? 1 : 0), y = (I.held('down') ? 1 : 0) - (I.held('up') ? 1 : 0);
    if (!I.virtual && Math.hypot(I.pad.axisX, I.pad.axisY) > 0) { x = I.pad.axisX; y = I.pad.axisY; }
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  };
  I.clear = () => { I.keys.clear(); I.pressedKeys.clear(); I.releasedKeys.clear(); I.mouse.down = false; };
  function endTick() { I.pressedKeys.clear(); I.releasedKeys.clear(); I.mouse.pressed = false; I.mouse.released = false; I.mouse.moved = false; I.pad.prev = I.pad.buttons.slice(); if (I.virtual) I.virtual._pressed = null; }
  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && Array.from(pads).find(Boolean);
    if (!p) { I.pad.axisX = I.pad.axisY = 0; I.pad.buttons = []; return; }
    let x = p.axes[0] || 0, y = p.axes[1] || 0; const m = Math.hypot(x, y), dz = 0.2;
    if (m < dz) { x = 0; y = 0; } else { const k = Math.min(1, (m - dz) / (1 - dz)) / m; x *= k; y *= k; }
    I.pad.axisX = x; I.pad.axisY = y; I.pad.buttons = p.buttons.map(b => b.pressed);
    if (m > dz || I.pad.buttons.some(Boolean)) I.lastDevice = 'gamepad';
  }
  function bindInput() {
    const block = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F3']);
    window.addEventListener('keydown', e => {
      if (block.has(e.code)) e.preventDefault();
      if (!e.repeat) { I.keys.add(e.code); I.pressedKeys.add(e.code); }
      I.lastDevice = 'keyboard';
    });
    window.addEventListener('keyup', e => { I.keys.delete(e.code); I.releasedKeys.add(e.code); });
    window.addEventListener('blur', () => { I.clear(); });
    const mpos = e => { const p = E.toLogical(e.clientX, e.clientY); I.mouse.x = p.x; I.mouse.y = p.y; I.mouse.moved = true; };
    canvas.addEventListener('pointermove', e => { mpos(e); I.lastDevice = 'mouse'; });
    canvas.addEventListener('pointerdown', e => { mpos(e); I.mouse.down = true; I.mouse.pressed = true; I.lastDevice = 'mouse'; });
    window.addEventListener('pointerup', e => { mpos(e); I.mouse.down = false; I.mouse.released = true; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('visibilitychange', () => {
      E.hidden = document.hidden; I.clear();
      if (document.hidden) { if (window.Sfx) Sfx.suspend(); if (E.onHidden) E.onHidden(); } else if (window.Sfx) Sfx.resume();
    });
  }

  // ---------------------------------------------------------------- save (versioned, crash-proof)
  E.save = {
    prefix: 'game',
    load(key, defaults, version) {
      try {
        const raw = localStorage.getItem(this.prefix + ':' + key);
        if (!raw) return JSON.parse(JSON.stringify(defaults));
        const d = JSON.parse(raw);
        if (!d || d.v !== version) return JSON.parse(JSON.stringify(defaults));
        return Object.assign(JSON.parse(JSON.stringify(defaults)), d.data);
      } catch (e) { return JSON.parse(JSON.stringify(defaults)); }
    },
    write(key, data, version) { try { localStorage.setItem(this.prefix + ':' + key, JSON.stringify({ v: version, data })); return true; } catch (e) { return false; } },
    clear(key) { try { localStorage.removeItem(this.prefix + ':' + key); } catch (e) { } },
  };

  // ---------------------------------------------------------------- juice helpers
  let trauma = 0, hitstopT = 0; E.cam = { x: 0, y: 0, sx: 0, sy: 0 };
  /** Add screen shake trauma (0..1). Shake = trauma^2, decays ~1.5/s. Respects settings. */
  E.shake = a => { trauma = Math.min(1, trauma + a * (E.settings.reduceEffects ? 0.3 : 1)); };
  /** Freeze the simulation briefly on BIG hits only (30-80 ms). */
  E.hitstop = ms => { hitstopT = Math.max(hitstopT, ms / 1000); };
  const tweens = [];
  /** E.tween(obj, {x: 100}, 0.3, Art.ease.outBack, onDone) */
  E.tween = (obj, to, dur, ease, done) => { const from = {}; for (const k in to) from[k] = obj[k]; tweens.push({ obj, from, to, dur, t: 0, ease: ease || (t => t), done }); };
  const timers = [];
  E.after = (sec, fn) => timers.push({ t: sec, fn });
  // pooled particles
  const PMAX = 2000;
  const parts = []; for (let i = 0; i < PMAX; i++) parts.push({ on: false });
  E.particles = {
    /** spawn(x, y, {n, speed, life, size, color, gravity, drag, shape:'circle'|'square'|'star'|'spark', spread, angle}) */
    spawn(x, y, o) {
      const n = Math.round((o.n || 8) * (E.settings.reduceEffects ? 0.4 : 1));
      for (let k = 0, i = 0; k < n && i < PMAX; i++) {
        const p = parts[i]; if (p.on) continue; k++;
        const ang = (o.angle != null ? o.angle : 0) + (Math.random() - 0.5) * (o.spread != null ? o.spread : Math.PI * 2);
        const sp = (o.speed || 300) * (0.4 + Math.random() * 0.6);
        p.on = true; p.x = x; p.y = y; p.vx = Math.cos(ang) * sp; p.vy = Math.sin(ang) * sp;
        p.life = p.max = (o.life || 0.5) * (0.6 + Math.random() * 0.4); p.size = (o.size || 8) * (0.6 + Math.random() * 0.6);
        p.color = Array.isArray(o.color) ? o.color[Math.floor(Math.random() * o.color.length)] : (o.color || '#fff');
        p.g = o.gravity || 0; p.drag = o.drag == null ? 3 : o.drag; p.shape = o.shape || 'circle'; p.rot = Math.random() * 6.28;
      }
    },
    update(dt) { for (const p of parts) { if (!p.on) continue; p.life -= dt; if (p.life <= 0) { p.on = false; continue; } p.vy += p.g * dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 4; } },
    render(ctx) {
      for (const p of parts) {
        if (!p.on) continue; const k = p.life / p.max, s = p.size * (0.3 + 0.7 * k);
        ctx.globalAlpha = Math.min(1, k * 1.5); ctx.fillStyle = Art.col(p.color);
        if (p.shape === 'square') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore(); }
        else if (p.shape === 'spark') { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(2, s * 0.35); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(p.x, p.y, s / 2, 0, 6.2832); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    },
    count() { let n = 0; for (const p of parts) if (p.on) n++; return n; },
    clear() { for (const p of parts) p.on = false; },
  };

  // ---------------------------------------------------------------- scenes
  const scenes = {}; const stack = [];
  let fade = { a: 0, dir: 0, next: null, params: null };
  E.scene = (name, def) => { def.name = name; scenes[name] = def; return def; };
  E.current = () => stack[stack.length - 1];
  E.base = () => stack[0];
  E.sceneName = () => (E.current() || {}).name;
  /** Switch the whole stack to scene `name` (with a quick fade unless instant). */
  E.go = (name, params, instant) => {
    if (!scenes[name]) throw new Error('Engine.go: unknown scene ' + name);
    if (instant || E.settings.reduceEffects) { fade = { a: 0, dir: 0, next: null, params: null }; switchTo(name, params); return; }   // cancels any fade in progress
    fade = { a: fade.a, dir: 1, next: name, params };
  };
  function switchTo(name, params) {
    while (stack.length) { const s = stack.pop(); if (s.exit) s.exit(); }
    I.clear();
    stack.push(scenes[name]); if (scenes[name].enter) scenes[name].enter(params || {});
  }
  E.push = (name, params) => { stack.push(scenes[name]); I.clear(); if (scenes[name].enter) scenes[name].enter(params || {}); };
  E.pop = () => { const s = stack.pop(); if (s && s.exit) s.exit(); I.clear(); };

  // ---------------------------------------------------------------- loop (fixed timestep 60 Hz)
  let acc = 0, last = 0, fpsT = 0, fpsN = 0;
  E.fps = 60; E.debug = false;
  function tick(dt) {
    E.time += dt; E.frame++;
    pollPad();
    if (E.bot && I.virtual) E.bot(I.virtual, dt);
    for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur), e = tw.ease(k);
      for (const key in tw.to) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * e;
      if (k >= 1) { tweens.splice(i, 1); if (tw.done) tw.done(); }
    }
    if (I.pressed('debug')) E.debug = !E.debug;
    if (fade.dir) {
      fade.a += dt * 5 * fade.dir;
      if (fade.dir > 0 && fade.a >= 1) { fade.a = 1; switchTo(fade.next, fade.params); fade.dir = -1; }
      else if (fade.dir < 0 && fade.a <= 0) { fade.a = 0; fade.dir = 0; }
    }
    if (hitstopT > 0) { hitstopT -= dt; endTick(); return; }
    const top = E.current();
    if (top && top.update) top.update(dt);
    // scenes under an overlay keep animating only if they say so
    trauma = Math.max(0, trauma - dt * 1.5);
    const sh = trauma * trauma * 28 * E.settings.shake;
    E.cam.sx = sh ? (Math.random() * 2 - 1) * sh : 0; E.cam.sy = sh ? (Math.random() * 2 - 1) * sh : 0;
    endTick();
  }
  function render(alpha) {
    E.renderAlpha = alpha;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = E.letterbox || '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, offX * dpr, offY * dpr);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, E.W, E.H); ctx.clip();
    for (const s of stack) if (s.render) { ctx.save(); s.render(ctx, alpha); ctx.restore(); }
    if (fade.a > 0) { ctx.fillStyle = `rgba(10,8,20,${fade.a})`; ctx.fillRect(0, 0, E.W, E.H); }
    if (E.debug) drawDebug();
    ctx.restore();
  }
  function drawDebug() {
    const lines = [`FPS ${E.fps}`, `scene ${E.sceneName()}`, `particles ${E.particles.count()}`].concat(E.debugLines ? E.debugLines() : []);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(10, 10, 360, 30 + lines.length * 26);
    ctx.font = '20px monospace'; ctx.fillStyle = '#7CFC9A'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, 22, 22 + i * 26));
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const t = now / 1000;
    let el = Math.min(0.25, t - (last || t)); last = t;
    fpsT += el; fpsN++; if (fpsT >= 0.5) { E.fps = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; }
    acc += el * E.timeScale;
    let steps = 0;
    while (acc >= DT && steps < 240) { tick(DT); acc -= DT; steps++; }
    if (steps >= 240) acc = 0;
    render(acc / DT);
  }
  /** Run the simulation instantly for `seconds` of game time (used by sim/tests; no rendering). */
  E.advance = function (seconds) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) tick(DT); };
  E.DT = DT;

  E.init = function (o) {
    o = o || {};
    E.W = o.width || 1920; E.H = o.height || 1080; E.letterbox = o.letterbox || '#000';
    canvas = o.canvas || document.getElementById('game');
    if (!canvas) { canvas = document.createElement('canvas'); canvas.id = 'game'; document.body.appendChild(canvas); }
    ctx = canvas.getContext('2d', { alpha: false });
    E.canvas = canvas; E.ctx = ctx;
    resize(); window.addEventListener('resize', resize);
    bindInput();
    if (window.Sfx) Sfx.autoUnlock();
    requestAnimationFrame(frame);
  };
})();

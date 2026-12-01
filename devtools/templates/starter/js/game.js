/*
 * game.js — DEMO GAME ("Coin Critters"). It exists to show every integration point working:
 * scenes, menus with keyboard+mouse+gamepad, HUD, juice, audio, saving, the dev hook,
 * sprite/sound registries and a headless balance sim. REPLACE the content with your own game;
 * keep the patterns. Everything tunable lives in js/data.js.
 */
(function () {
  'use strict';
  const E = Engine, I = Engine.input, D = window.DATA;
  const W = () => E.W, H = () => E.H;

  // ---------------------------------------------------------------- persistent data
  const SAVE_V = 1;
  let settings = E.save.load('settings', { music: 0.45, sfx: 0.9, shake: 1, reduceEffects: false }, SAVE_V);
  let progress = E.save.load('progress', { best: 0, runs: 0 }, SAVE_V);
  function applySettings() {
    Sfx.setVolume('music', settings.music); Sfx.setVolume('sfx', settings.sfx); Sfx.setVolume('ui', settings.sfx * 0.85);
    E.settings.shake = settings.shake; E.settings.reduceEffects = settings.reduceEffects;
  }

  // ---------------------------------------------------------------- reusable vertical menu
  /** items: [{ id, label, action() }]. Handles keyboard, mouse and gamepad; exposes boxes for the dev hook. */
  function Menu(items, x, y, w, h, gap) {
    const m = { items, sel: 0, boxes: [], pressT: 0 };
    m.layout = () => { m.boxes = items.map((it, i) => ({ id: it.id, text: typeof it.label === 'function' ? it.label() : it.label, x: x - w / 2, y: y + i * (h + gap), w, h })); };
    m.update = () => {
      m.layout();
      if (I.pressed('down')) { m.sel = (m.sel + 1) % items.length; Sfx.play('hover'); }
      if (I.pressed('up')) { m.sel = (m.sel - 1 + items.length) % items.length; Sfx.play('hover'); }
      const mo = I.mouse;
      if (mo.moved || mo.pressed) m.boxes.forEach((b, i) => { if (mo.x >= b.x && mo.x <= b.x + b.w && mo.y >= b.y && mo.y <= b.y + b.h) { if (m.sel !== i && mo.moved) Sfx.play('hover'); m.sel = i; if (mo.pressed) fire(i); } });
      if (I.pressed('confirm')) fire(m.sel);
    };
    function fire(i) { m.pressT = 0.12; Sfx.play('confirm'); items[i].action(); }
    m.render = ctx => { m.layout(); m.pressT = Math.max(0, m.pressT - 1 / 60); m.boxes.forEach((b, i) => Art.button(ctx, b.x, b.y, b.w, b.h, b.text, i === m.sel ? (m.pressT > 0 ? 'press' : 'hover') : 'idle')); };
    m.layout();
    return m;
  }

  // ---------------------------------------------------------------- title
  let titleMenu;
  E.scene('title', {
    enter() {
      titleMenu = Menu([
        { id: 'play', label: 'Play', action: () => E.go('play') },
        { id: 'settings', label: 'Settings', action: () => E.push('settings') },
      ], W() / 2, 560, 380, 86, 26);
      if (Music.current() !== 'menu') Music.play('menu', { seed: 2 });
    },
    update() { titleMenu.update(); },
    render(ctx) {
      Art.backdrop(ctx, W(), H(), { type: 'dots', size: 64, scrollX: E.time * 20, scrollY: E.time * 12 });
      for (let i = 0; i < D.enemies.length; i++) Art.critter(ctx, 420 + i * 540, 900, D.enemies[i].look, { t: E.time + i, look: { x: Math.sin(E.time + i), y: 0 } });
      Art.logo(ctx, D.title, W() / 2, 250, { size: 150, t: E.time, maxWidth: 1500 });
      Art.text(ctx, D.tagline, W() / 2, 400, { size: 40, color: 'pickup' });
      titleMenu.render(ctx);
      Art.text(ctx, `Best: ${progress.best}`, W() / 2, 820, { size: 32 });
      Art.text(ctx, 'WASD / Arrows to move  •  Space to dash  •  Esc to pause', W() / 2, 1030, { size: 26, color: 'text', alpha: 0.8 });
    },
  });

  // ---------------------------------------------------------------- play
  let run = null;
  function newRun(seed) {
    const rng = Art.rng(seed || (Date.now() & 0xffff));
    return {
      rng, t: 0, score: 0, coinsTaken: 0, wave: 1, waveT: 0, spawnT: 1.5, coinT: 0.5, over: false, killedBy: null,
      player: { x: W() / 2, y: H() / 2, px: W() / 2, py: H() / 2, vx: 0, vy: 0, hp: D.player.hp, inv: 0, dash: 0, dashCd: 0, flash: 0, squash: 0, face: 1 },
      enemies: [], coins: [], nextId: 1, popups: [],
    };
  }
  function spawnEnemy(r, typeId) {
    const types = D.enemies.filter(e => e.wave <= r.wave);
    const def = typeId ? D.enemies.find(e => e.id === typeId) : types[Math.floor(r.rng() * types.length)];
    const side = Math.floor(r.rng() * 4), m = 60;
    const x = side === 0 ? -m : side === 1 ? W() + m : r.rng() * W(), y = side === 2 ? -m : side === 3 ? H() + m : r.rng() * H();
    r.enemies.push({ id: r.nextId++, def, x, y, px: x, py: y, vx: 0, vy: 0, hp: def.hp, flash: 0, t: r.rng() * 10 });
  }
  function hurtPlayer(r, by) {
    const p = r.player;
    if (p.inv > 0 || r.god) return;
    p.hp--; p.inv = D.player.invuln; p.flash = 1; p.squash = 0.35;
    E.shake(0.5); E.hitstop(60); Sfx.play('hurt');
    E.particles.spawn(p.x, p.y, { n: 18, color: ['danger', 'paper'], speed: 500, life: 0.5 });
    if (p.hp <= 0) { r.over = true; r.killedBy = by.def.name; }
  }
  E.scene('play', {
    enter(params) {
      run = newRun(params.seed);
      E.particles.clear();
      Music.play('action', { seed: 5, intensity: 0.5 });
    },
    update(dt) {
      const r = run, p = r.player, P = D.player;
      if (I.pressed('pause')) { E.push('pause'); return; }
      r.t += dt; r.waveT += dt;
      if (r.waveT >= D.waveLength) { r.wave++; r.waveT = 0; Sfx.play('levelup'); r.popups.push({ text: `Wave ${r.wave}!`, x: W() / 2, y: 300, t: 0, big: true }); Music.setIntensity(Math.min(1, 0.45 + r.wave * 0.1)); }
      // movement: snappy accel/decel, normalised diagonals
      p.px = p.x; p.py = p.y;
      const ax = I.axis();
      const target = { x: ax.x * P.speed, y: ax.y * P.speed };
      const reversing = p.vx * target.x + p.vy * target.y < 0;
      const rate = (ax.x || ax.y) ? P.speed / (reversing ? P.accelTime * 0.6 : P.accelTime) : P.speed / P.decelTime;
      const dvx = target.x - p.vx, dvy = target.y - p.vy, dl = Math.hypot(dvx, dvy), mx = rate * dt;
      if (dl <= mx) { p.vx = target.x; p.vy = target.y; } else { p.vx += dvx / dl * mx; p.vy += dvy / dl * mx; }
      p.dashCd = Math.max(0, p.dashCd - dt);
      if (I.pressed('action') && p.dashCd <= 0 && (ax.x || ax.y)) { p.dash = P.dashTime; p.dashCd = P.dashCooldown; Sfx.play('dash'); p.squash = -0.3; E.shake(0.15); }
      let sp = 1; if (p.dash > 0) { p.dash -= dt; sp = P.dashMult; E.particles.spawn(p.x, p.y, { n: 2, color: 'player', speed: 60, life: 0.3, size: 14 }); }
      p.x = Art.clamp(p.x + p.vx * dt * sp, P.r, W() - P.r); p.y = Art.clamp(p.y + p.vy * dt * sp, P.r, H() - P.r);
      if (Math.abs(p.vx) > 20) p.face = Math.sign(p.vx);
      p.inv = Math.max(0, p.inv - dt); p.flash = Math.max(0, p.flash - dt * 4); p.squash = Art.damp(p.squash, 0, 10, dt);
      // spawning
      r.spawnT -= dt;
      if (r.spawnT <= 0) { spawnEnemy(r); r.spawnT = Math.max(0.35, D.spawnEvery - r.wave * 0.15) * (0.7 + r.rng() * 0.6); }
      r.coinT -= dt;
      if (r.coinT <= 0 && r.coins.length < 6) { r.coins.push({ x: 120 + r.rng() * (W() - 240), y: 160 + r.rng() * (H() - 280), t: 0 }); r.coinT = D.coinEvery; }
      // enemies
      for (const e of r.enemies) {
        e.px = e.x; e.py = e.y; e.t += dt;
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
        const s = e.def.speed * (1 + r.wave * 0.04);
        e.vx = Art.damp(e.vx, dx / d * s, 6, dt); e.vy = Art.damp(e.vy, dy / d * s, 6, dt);
        e.x += e.vx * dt; e.y += e.vy * dt; e.flash = Math.max(0, e.flash - dt * 5);
        if (d < P.r + e.def.r * 0.85) {
          if (p.dash > 0) { e.hp--; e.flash = 1; e.vx = -dx / d * 600; e.vy = -dy / d * 600; Sfx.play('hit'); E.shake(0.25); if (e.hp <= 0) { e.dead = true; r.score += e.def.score; r.popups.push({ text: '+' + e.def.score, x: e.x, y: e.y - 40, t: 0 }); E.particles.spawn(e.x, e.y, { n: 22, color: [e.def.look.color, 'paper'], speed: 520, life: 0.6, size: 12 }); Sfx.play('pop'); } }
          else hurtPlayer(r, e);
        }
      }
      r.enemies = r.enemies.filter(e => !e.dead);
      // coins (magnet within 160 px)
      for (const c of r.coins) {
        c.t += dt;
        const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
        if (d < 160) { c.x += dx / d * 600 * dt; c.y += dy / d * 600 * dt; }
        if (d < P.r + 20) { c.taken = true; r.score += 10; r.coinsTaken++; Sfx.play('coin', { pitch: 1 + Math.min(0.5, (r.coinsTaken % 10) * 0.05) }); E.particles.spawn(c.x, c.y, { n: 10, color: ['gold', 'paper'], speed: 300, life: 0.4, size: 9, shape: 'star' }); r.popups.push({ text: '+10', x: c.x, y: c.y - 30, t: 0 }); }
      }
      r.coins = r.coins.filter(c => !c.taken);
      for (const pp of r.popups) pp.t += dt;
      r.popups = r.popups.filter(pp => pp.t < (pp.big ? 1.6 : 0.8));
      E.particles.update(dt);
      if (r.over && !r.ended) {
        r.ended = true;   // run the game-over transition ONCE (the fade takes a few frames)
        progress.runs++; const isBest = r.score > progress.best; if (isBest) progress.best = r.score; E.save.write('progress', progress, SAVE_V);
        Sfx.play('lose'); Music.stop(0.6);
        E.go('gameover', { score: r.score, wave: r.wave, time: r.t, killedBy: r.killedBy, best: isBest });
      }
    },
    render(ctx, alpha) {
      const r = run, p = r.player;
      ctx.save(); ctx.translate(E.cam.sx, E.cam.sy);
      Art.backdrop(ctx, W(), H(), { type: 'grid', size: 96, colors: ['bg0', Art.shade(Art.col('bg0'), 0.035)] });
      for (const it of D.decor) Art.decor(ctx, it, E.time);
      for (const c of r.coins) Art.icon(ctx, 'coin', c.x, c.y + Math.sin(c.t * 4) * 5, 44, { t: c.t });
      const lerp = (a, b) => a + (b - a) * alpha;
      for (const e of r.enemies) Art.critterBaked(ctx, lerp(e.px, e.x), lerp(e.py, e.y), e.def.look, { t: e.t, look: { x: Math.sign(p.x - e.x), y: Math.sign(p.y - e.y) * 0.5 }, flash: e.flash, facing: p.x < e.x ? -1 : 1, mood: e.flash > 0 ? 'hurt' : 'idle' });
      const blink = p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0;
      if (!blink) Art.critter(ctx, lerp(p.px, p.x), lerp(p.py, p.y), D.player.look, { t: E.time, squash: p.squash, flash: p.flash, facing: p.face, walk: E.time * 2.5 % 1, look: { x: p.vx / D.player.speed, y: p.vy / D.player.speed }, mood: p.dash > 0 ? 'angry' : 'idle' });
      E.particles.render(ctx);
      for (const pp of r.popups) { const k = pp.t / (pp.big ? 1.6 : 0.8); Art.text(ctx, pp.text, pp.x, pp.y - k * 40, { size: pp.big ? 90 : 34, color: pp.big ? 'pickup' : 'gold', alpha: 1 - k * k }); }
      ctx.restore();
      // HUD (never shakes)
      for (let i = 0; i < D.player.hp; i++) Art.icon(ctx, 'heart', 60 + i * 64, 60, 52, { alpha: i < p.hp ? 1 : 0.25 });
      Art.text(ctx, `Score ${r.score}`, W() - 40, 60, { size: 44, align: 'right' });
      Art.text(ctx, `Wave ${r.wave}`, W() / 2, 60, { size: 40, color: 'pickup' });
      // UI text must stay >= ~26 logical px (1080p) so it is still readable in an 800x600 window
      Art.bar(ctx, 40, 106, 300, 46, D.player.dashCooldown - p.dashCd, D.player.dashCooldown, { fill: 'player', label: p.dashCd <= 0 ? 'DASH READY' : 'dash' });
    },
  });

  // ---------------------------------------------------------------- pause overlay
  let pauseMenu;
  E.scene('pause', {
    enter() {
      pauseMenu = Menu([
        { id: 'resume', label: 'Resume', action: () => E.pop() },
        { id: 'settings', label: 'Settings', action: () => E.push('settings') },
        { id: 'quit', label: 'Quit to Title', action: () => { Music.stop(0.3); E.go('title'); } },
      ], W() / 2, 430, 400, 86, 24);
    },
    update() { if (I.pressed('back') || I.pressed('pause')) { Sfx.play('back'); E.pop(); return; } pauseMenu.update(); },
    render(ctx) {
      ctx.fillStyle = 'rgba(10,8,20,0.6)'; ctx.fillRect(0, 0, W(), H());
      Art.panel(ctx, W() / 2 - 300, 230, 600, 560, {});
      Art.text(ctx, 'Paused', W() / 2, 330, { size: 80, color: 'pickup' });
      pauseMenu.render(ctx);
    },
  });

  // ---------------------------------------------------------------- settings overlay
  let setMenu;
  const pct = v => Math.round(v * 100) + '%';
  E.scene('settings', {
    enter() {
      const step = (k, d) => { settings[k] = Math.round(Art.clamp(settings[k] + d, 0, 1) * 10) / 10; applySettings(); E.save.write('settings', settings, SAVE_V); };
      setMenu = Menu([
        { id: 'music', label: () => `Music ${pct(settings.music)}`, action: () => step('music', settings.music >= 1 ? -1 : 0.1) },
        { id: 'sfx', label: () => `Sound ${pct(settings.sfx)}`, action: () => step('sfx', settings.sfx >= 1 ? -1 : 0.1) },
        { id: 'shake', label: () => `Screen shake ${settings.shake ? 'On' : 'Off'}`, action: () => { settings.shake = settings.shake ? 0 : 1; applySettings(); E.save.write('settings', settings, SAVE_V); } },
        { id: 'effects', label: () => `Reduce effects ${settings.reduceEffects ? 'On' : 'Off'}`, action: () => { settings.reduceEffects = !settings.reduceEffects; applySettings(); E.save.write('settings', settings, SAVE_V); } },
        { id: 'back', label: 'Back', action: () => E.pop() },
      ], W() / 2, 330, 520, 80, 20);
      setMenu.adjust = step;
    },
    update() {
      if (I.pressed('back')) { Sfx.play('back'); E.pop(); return; }
      const id = setMenu.items[setMenu.sel].id;
      if ((id === 'music' || id === 'sfx') && (I.pressed('left') || I.pressed('right'))) { setMenu.adjust(id, I.pressed('right') ? 0.1 : -0.1); Sfx.play('tick'); }
      setMenu.update();
    },
    render(ctx) {
      ctx.fillStyle = 'rgba(10,8,20,0.7)'; ctx.fillRect(0, 0, W(), H());
      Art.panel(ctx, W() / 2 - 340, 150, 680, 760, {});
      Art.text(ctx, 'Settings', W() / 2, 240, { size: 70, color: 'pickup' });
      setMenu.render(ctx);
      Art.text(ctx, '← → to adjust volume', W() / 2, 860, { size: 26, alpha: 0.8 });
    },
  });

  // ---------------------------------------------------------------- game over
  let overMenu, overData;
  E.scene('gameover', {
    enter(params) {
      // defaults matter: tools (and bugs) can open this screen without a finished run
      overData = Object.assign({ score: 0, wave: 1, time: 0, killedBy: 'nobody', best: false }, params); overData.shown = 0;
      overMenu = Menu([
        { id: 'retry', label: 'Play Again', action: () => E.go('play') },
        { id: 'title', label: 'Title', action: () => E.go('title') },
      ], W() / 2, 700, 380, 86, 24);
    },
    update(dt) { overData.shown = Math.min(overData.score, overData.shown + Math.max(1, overData.score * dt * 1.5)); overMenu.update(); },
    render(ctx) {
      Art.backdrop(ctx, W(), H(), { type: 'stripes', size: 120, colors: ['bg0', Art.shade(Art.col('bg0'), 0.03)] });
      Art.logo(ctx, 'Game Over', W() / 2, 200, { size: 130, t: E.time, colors: ['enemy', 'enemy2'] });
      Art.panel(ctx, W() / 2 - 360, 310, 720, 320, {});
      Art.text(ctx, `Score ${Math.floor(overData.shown)}${overData.best ? '  NEW BEST!' : ''}`, W() / 2, 380, { size: 56, color: overData.best ? 'pickup' : 'text' });
      Art.text(ctx, `Reached wave ${overData.wave}  •  ${Math.floor(overData.time)}s`, W() / 2, 470, { size: 36 });
      Art.text(ctx, `Caught by a ${overData.killedBy}`, W() / 2, 545, { size: 32, color: 'enemy' });
      overMenu.render(ctx);
    },
  });

  // ---------------------------------------------------------------- bot (used by playtest, sim and `cmd bot true`)
  E.botPolicy = function (v) {
    const r = run; if (!r || E.sceneName() !== 'play') { v._pressed = { confirm: true }; return; }
    const p = r.player; let gx = 0, gy = 0;
    const coin = r.coins.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (coin) { const d = Math.hypot(coin.x - p.x, coin.y - p.y) || 1; gx += (coin.x - p.x) / d; gy += (coin.y - p.y) / d; }
    let near = 1e9;
    for (const e of r.enemies) { const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1; near = Math.min(near, d); if (d < 300) { gx += dx / d * (300 - d) / 60; gy += dy / d * (300 - d) / 60; } }
    gx += (W() / 2 - p.x) / W() * 0.6; gy += (H() / 2 - p.y) / H() * 0.6;
    v.left = gx < -0.25; v.right = gx > 0.25; v.up = gy < -0.25; v.down = gy > 0.25;
    v._pressed = { action: near < 140 && p.dashCd <= 0 };
  };

  // ---------------------------------------------------------------- dev hook
  const ui = () => {
    const sc = E.sceneName();
    const m = sc === 'title' ? titleMenu : sc === 'pause' ? pauseMenu : sc === 'settings' ? setMenu : sc === 'gameover' ? overMenu : null;
    return m ? m.boxes : [];
  };
  const sprites = {
    player: { w: 90, h: 90, draw: (ctx, t, o) => Art.critter(ctx, 0, -4, D.player.look, { t, mood: o && o.state }) },
    coin: { w: 48, h: 48, draw: (ctx, t) => Art.icon(ctx, 'coin', 0, 0, 44, { t }) },
  };
  D.enemies.forEach(e => { sprites['enemy:' + e.id] = { w: e.r * 2.6, h: e.r * 2.6, draw: (ctx, t, o) => Art.critter(ctx, 0, -4, e.look, { t, mood: o && o.state }) }; });
  DevHook.install({
    screens: ['title', 'play', 'pause', 'settings', 'gameover'],
    state() {
      const out = { ui: ui() };
      if (run && E.base() && E.base().name === 'play') {   // only report what is actually on screen
        const p = run.player;
        Object.assign(out, {
          score: run.score, wave: run.wave, runTime: Math.round(run.t * 10) / 10,
          player: { x: p.x, y: p.y, vx: p.vx, vy: p.vy, hp: p.hp, maxHp: D.player.hp, r: D.player.r, dashCd: p.dashCd, invulnerable: p.inv > 0 },
          entities: run.enemies.map(e => ({ id: e.id, type: e.def.id, x: e.x, y: e.y, r: e.def.r, hp: e.hp })).concat(run.coins.map((c, i) => ({ id: 'c' + i, type: 'coin', x: c.x, y: c.y, r: 22 }))),
        });
      }
      return out;
    },
    commands: {
      start: seed => { E.go('play', { seed }, true); return 'play'; },
      god: on => { if (run) run.god = on !== false; return !!(run && run.god); },
      wave: n => { if (run) { run.wave = Number(n); } return run && run.wave; },
      spawn: (type, n) => { if (run) for (let i = 0; i < (n || 1); i++) spawnEnemy(run, type); return run && run.enemies.length; },
      stress: n => { if (run) { run.god = true; for (let i = 0; i < (n || 150); i++) spawnEnemy(run); } return run && run.enemies.length; },
      lose: () => { if (run) { run.over = true; run.killedBy = 'test'; } return true; },
      setting: (k, v) => { settings[k] = v; applySettings(); E.save.write('settings', settings, SAVE_V); return settings; },
      settings: () => settings,
    },
    content: { enemies: D.enemies.map(e => ({ id: e.id, name: e.name, sprite: 'enemy:' + e.id })) },
    sprites,
    sim: async function (opts) {
      opts = opts || {}; const runs = [], n = opts.runs || 20, maxTime = opts.maxTime || 180;
      for (let i = 0; i < n; i++) {
        E.go('play', { seed: (opts.seed || 1) + i }, true);
        const r = run;   // keep THIS run: the bot may press "Play Again" on the game-over screen
        window.__game.cmd('bot', true);
        let t = 0; while (t < maxTime && !r.over) { E.advance(0.25); t += 0.25; }
        runs.push({ survivedSec: Math.round(r.t), died: !!r.over, score: r.score, wave: r.wave, coins: r.coinsTaken, killedBy: r.killedBy || '-' });
        window.__game.cmd('bot', false);
        await new Promise(res => setTimeout(res, 0));
      }
      E.go('title', {}, true);
      return { runs };
    },
  });

  // ---------------------------------------------------------------- boot
  Art.setPalette(D.palette);
  for (const [name, def] of Object.entries(D.sounds)) Sfx.define(name, def);
  window.__game.sounds = Sfx.toolRegistry();
  window.__game.music = Music.toolHook(['menu', 'action']);
  window.__game.palette = Art.palette();
  applySettings();
  E.onHidden = () => { if (E.sceneName() === 'play') E.push('pause'); };
  E.go('title', {}, true);
})();

/*
 * main.js — boot, settings, game flow, content registry, dev hook, bot and headless sim.
 */
(function () {
  'use strict';
  const E = window.Engine, I = E.input, Art = window.Art, Sfx = window.Sfx, D = window.DATA;
  const Game = window.Game = {};
  const SCREENS = ['title', 'charsel', 'chapters', 'play', 'shop', 'levelup', 'pause', 'settings', 'codex', 'achievements', 'reliquary', 'gameover', 'victory', 'credits'];

  // ---------------------------------------------------------------- settings + progress
  Game.settings = E.save.load('settings', { music: 0.5, sfx: 0.9, shake: 1, reduceEffects: false, damageNumbers: true, hints: true }, 2);
  Game.progress = Meta.load();
  Game.mode = 'campaign';
  Game.selectedChar = 'sexton';
  Game.progressNote = null;

  Game.applySettings = function () {
    const s = Game.settings;
    Sfx.setVolume('music', s.music);
    Sfx.setVolume('sfx', s.sfx);
    Sfx.setVolume('ui', s.sfx * 0.85);
    E.settings.shake = s.shake;
    E.settings.reduceEffects = s.reduceEffects;
    E.save.write('settings', s, 2);
  };

  Game.openMode = function (mode) {
    const m = D.modes.find(x => x.id === mode);
    if (!m) return;
    if (m.unlock === 'chapter4' && Game.progress.chaptersCleared < 4) { Game.progressNote = 'Penitence unlocks after Chapter 4.'; Sfx.play('ui_deny', { vol: 0.6 }); return; }
    Game.mode = mode;
    Game.progressNote = null;
    E.go('charsel');
  };

  Game.begin = function (mode, char, chapter, silent, seed) {
    const pr = Game.progress;
    const catchUp = (mode === 'campaign' && chapter > 1) ? (chapter - 1) * 2 + 1 : 0;
    const run = Run.newRun({
      mode, char, chapter, seed: seed || ((Date.now() & 0xffffff) + 7),
      progress: pr, catchUp,
    });
    Run.current = run;
    E.go('play', {}, true);
    Game.autoStart = true;
    return run;
  };

  Game.continueRun = function () {
    const snap = Run.savedInfo();
    if (!snap) return false;
    const run = Run.fromSnapshot(snap);
    Game.mode = run.mode;
    Game.selectedChar = run.char.id;
    Game.progressNote = null;
    E.go('play', {}, true);
    Game.autoStart = true;
    return true;
  };

  // ---------------------------------------------------------------- sprites registry (for the labs + gate)
  const sprites = {};
  D.bosses.forEach(b => {
    sprites['boss:' + b.id] = { w: b.r * 5, h: b.r * 5.4, draw: (ctx, t) => Sprites.boss(ctx, b, 0, 0, t, {}) };
  });
  const content = {
    enemies: D.enemies.map(e => ({ id: e.id, name: e.name })),
    weapons: D.weapons.map(w => ({ id: w.id, name: w.name })),
    items: D.items.map(i => ({ id: i.id, name: i.name })),
    characters: D.characters.map(c => ({ id: c.id, name: c.name })),
    bosses: D.bosses.map(b => ({ id: b.id, name: b.name, sprite: 'boss:' + b.id })),
    maps: D.maps.map(m => ({ id: m.id, name: m.name })),
    modes: D.modes.map(m => ({ id: m.id, name: m.name })),
    achievements: D.achievements.map(a => ({ id: a.id, name: a.name })),
    secrets: D.secrets.map(s => ({ id: s.id, name: s.name })),
  };

  // ---------------------------------------------------------------- dev hook
  function uiBoxes() {
    const sc = E.current();
    if (!sc || !sc.uiBoxes) return [];
    try { return sc.uiBoxes() || []; } catch (e) { return []; }
  }
  function cameraPos() {
    const run = Run.current;
    if (!run) return { x: 960, y: 540 };
    return { x: run.cam.x, y: run.cam.y };
  }
  function inPlay() {
    const n = E.sceneName();
    return (n === 'play' || n === 'pause' || n === 'shop' || n === 'levelup') && !!Run.current;
  }

  function stateExtra() {
    const out = {};
    const run = Run.current;
    if (run && (inPlay() || E.sceneName() === 'gameover' || E.sceneName() === 'victory')) {
      out.mode = run.mode;
      out.wave = run.wave;
      out.globalWave = run.globalWave;
      out.chapter = run.chapter;
      out.level = run.level;
      out.gold = Math.floor(run.gold);
      out.score = Math.round(run.score);
      out.kills = run.kills;
      out.weaponCount = run.weapons.length;
      out.itemCount = run.items.length;
      if (E.sceneName() === 'play') {
        const pr = run.player, pa = E.renderAlpha == null ? 1 : E.renderAlpha;
        const ix = pr.px == null ? pr.x : pr.px + (pr.x - pr.px) * pa;
        const iy = pr.py == null ? pr.y : pr.py + (pr.y - pr.py) * pa;
        out.player = { x: ix, y: iy, vx: pr.vx, vy: pr.vy, hp: Math.max(0, pr.hp), maxHp: run.stats.maxHp, r: pr.r, onGround: true };
        const hudAt = (sx, sy) => (sy < 156) || (sx < 580 && sy > 925) || (sx > 1595 && sy > 845) || (sy > 1020);
        const cam = run.cam;
        const ents = [];
        for (const e of run.enemies) {
          if (e.dead) continue;
          if (Math.abs(e.x - cam.x) > 1000 || Math.abs(e.y - cam.y) > 620) continue;
          if (hudAt(e.x - cam.x + 960, e.y - cam.y + 540)) continue;
          ents.push({ id: e.id, type: e.type, x: e.x, y: e.y, r: e.r, hp: Math.round(e.hp), team: 'enemy', boss: !!e.isBoss, elite: !!e.elite });
        }
        for (const pk of run.pickups) {
          if (Math.abs(pk.x - cam.x) > 1000 || Math.abs(pk.y - cam.y) > 620) continue;
          ents.push({ id: 'p' + pk.kind + Math.round(pk.x), type: pk.kind, x: pk.x, y: pk.y, r: 12, team: 'pickup' });
        }
        out.entities = ents;
      }
    }
    return out;
  }

  const commands = {
    start: function (seed) { Game.begin('campaign', Game.selectedChar || 'sexton', 1, true, Number(seed) || undefined); return 'play'; },
    stress: function (n) {
      const run = Run.current;
      if (!run) return 0;
      run.god = true;
      run.player.inv = 1e9;
      const count = Number(n) || 90;
      for (let i = 0; i < count; i++) {
        const pool = Run.eligibleEnemies(run);
        Run.spawnEnemy(run, pool[Math.floor(Math.random() * pool.length)].id, { dist: 400 + Math.random() * 600 });
      }
      for (let i = 0; i < 60; i++) run.bullets.push({ kind: 'player', x: run.player.x, y: run.player.y, vx: Math.cos(i) * 300, vy: Math.sin(i) * 300, r: 9, dmg: 5, pierce: 2, life: 3, t: 0, color: 'pickup', style: 'orb', hit: new Set() });
      return run.enemies.length;
    },
    god: function (on) { const run = Run.current; if (run) { run.god = on !== false; run.player.inv = run.god ? 1e9 : 0; } return !!(run && run.god); },
    lose: function () { const run = Run.current; if (run) { run.player.hp = 0; Run.die(run, 'the test'); } return true; },
    win: function () { const run = Run.current; if (run) Run.win(run); return true; },
    wave: function (n) {
      const run = Run.current; if (!run) return 0;
      run.wave = Math.max(1, Number(n) || 1);
      run.globalWave = run.mode === 'campaign' ? (run.chapter - 1) * D.wavesPerChapter + run.wave : run.wave;
      run.player.hp = run.stats.maxHp;
      Run.startWave(run);
      return run.wave;
    },
    chapter: function (n) {
      const run = Run.current; if (!run) return 0;
      run.chapter = Math.max(1, Math.min(12, Number(n) || 1));
      run.wave = 1;
      run.globalWave = (run.chapter - 1) * D.wavesPerChapter + 1;
      run.mapId = D.chapters[run.chapter - 1].map;
      run.map = D.mapById[run.mapId];
      run.world = World.build(run.mapId, run.seed + run.chapter * 977);
      run.cam = { x: run.world.w / 2, y: run.world.h / 2 };
      run.player.x = run.world.w / 2; run.player.y = run.world.h / 2;
      run.floor = null;
      Run.startWave(run, true);
      return run.chapter;
    },
    spawn: function (type, n) {
      const run = Run.current; if (!run) return 0;
      const count = Number(n) || 1;
      for (let i = 0; i < count; i++) Run.spawnEnemy(run, type || 'thrall');
      return run.enemies.length;
    },
    boss: function (id) {
      const run = Run.current; if (!run) return null;
      Run.spawnBoss(run, id || D.bosses[0].id);
      return run.boss ? run.boss.def.id : null;
    },
    killall: function () {
      const run = Run.current; if (!run) return 0;
      let n = 0;
      for (const e of run.enemies.slice()) { if (!e.dead) { Run.killEnemy(run, e, 'test'); n++; } }
      return n;
    },
    give: function (id) {
      const run = Run.current; if (!run) return null;
      if (D.weaponById[id]) { Run.addWeapon(run, id); return 'weapon'; }
      if (D.itemById[id]) { Run.addItem(run, id); return 'item'; }
      return null;
    },
    xp: function (n) { const run = Run.current; if (run) Run.addXp(run, Number(n) || 20); return run && run.level; },
    heal: function (n) { const run = Run.current; if (run) run.player.hp = Math.min(run.stats.maxHp, run.player.hp + (Number(n) || 30)); return run && run.player.hp; },
    teleport: function (x, y) { const run = Run.current; if (run) { run.player.x = Number(x); run.player.y = Number(y); } return true; },
    shop: function () { const run = Run.current; if (run) { run.pendingShop = true; run.waveState = 'clear'; } return true; },
    seed: function (n) { const run = Run.current; if (run) run.rng = Art.rng(Number(n) || 1); return true; },
    setting: function (k, v) { Game.settings[k] = v; Game.applySettings(); return Game.settings; },
    settings: function () { return Game.settings; },
    progress: function () { return { chapters: Game.progress.chaptersCleared, bestWave: Game.progress.bestWave, cinders: Game.progress.cinders, chars: Game.progress.unlockedChars }; },
    unlockall: function () { Game.progress.chaptersCleared = 12; Game.progress.bestWave = 120; Game.progress.stats.wins = 1; Meta.unlockedCharacters(Game.progress); Meta.saveProgress(Game.progress); return true; },
    cinders: function (n) { Game.progress.cinders += Number(n) || 100; Meta.saveProgress(Game.progress); return Game.progress.cinders; },
    music: function (style) { Music.play(style || 'action', { seed: 4 }); return Music.current(); },
    sfx: function (name) { Sfx.play(name); return name; },
  };

  // ---------------------------------------------------------------- bot
  function botStep(run, v) {
    const p = run.player;
    let gx = 0, gy = 0;
    let threat = 0, crowd = 0;
    let near = null, nd = 1e9;
    for (const e of run.enemies) {
      if (e.dead) continue;
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (d < nd) { nd = d; near = e; }
      if (d < 220) { const w = (220 - d) / 220; gx += dx / d * w * 1.6; gy += dy / d * w * 1.6; threat += w; crowd++; }
    }
    // bosses are the objective: close in and stay in weapon range
    let target = near, td = nd;
    if (run.boss && !run.boss.dead) { target = run.boss; td = Math.hypot(run.boss.x - p.x, run.boss.y - p.y) || 1; }
    if (target) {
      const dx = (target.x - p.x) / td, dy = (target.y - p.y) / td;
      const want = target === run.boss ? 120 : 165;
      if (td > want + 30) { gx += dx * 1.7; gy += dy * 1.7; }
      else if (td < want - 45) { gx -= dx * 1.1; gy -= dy * 1.1; }
      else { gx += -dy * 0.85; gy += dx * 0.85; }
      if (crowd >= 6) { gx -= dx * 1.3; gy -= dy * 1.3; }
    }
    // dodge enemy projectiles
    for (const b of run.bullets) {
      if (b.kind !== 'enemy') continue;
      const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1;
      if (d < 230) { gx += dx / d * (1 - d / 230) * 5.0; gy += dy / d * (1 - d / 230) * 5.0; threat += 0.6; }
    }
    // souls and gold pull hard; hearts are an emergency
    let best = null, bd = 1e9;
    for (const pk of run.pickups) {
      const d = Math.hypot(pk.x - p.x, pk.y - p.y);
      if (d > 620) continue;
      const w = pk.kind === 'gold' ? 0.7 : pk.kind === 'heart' ? (p.hp < run.stats.maxHp * 0.6 ? 2.6 : 0.5) : 1.25;
      const s = d / w;
      if (s < bd) { bd = s; best = pk; }
    }
    if (best) { const d = Math.hypot(best.x - p.x, best.y - p.y) || 1; gx += (best.x - p.x) / d * 1.2; gy += (best.y - p.y) / d * 1.2; }
    // arena centre pull + hazard avoidance
    gx += (run.world.w / 2 - p.x) / run.world.w * 0.35;
    gy += (run.world.h / 2 - p.y) / run.world.h * 0.35;
    for (const hz of run.hazards) {
      const dx = p.x - hz.x, dy = p.y - hz.y, d = Math.hypot(dx, dy) || 1;
      if (d < hz.r + 60) { gx += dx / d * 1.8; gy += dy / d * 1.8; }
    }
    // obstacle avoidance: probe the intended direction
    const len = Math.hypot(gx, gy) || 1;
    const dirX = gx / len, dirY = gy / len;
    if (World.blocked(run.world, p.x + dirX * 80, p.y + dirY * 80, p.r + 6)) { gx += -dirY * 1.8; gy += dirX * 1.8; }
    if (World.blocked(run.world, p.x - dirY * 80, p.y + dirX * 80, p.r + 6)) { gx += dirY * 1.8; gy += -dirX * 1.8; }
    v.left = gx < -0.15; v.right = gx > 0.15; v.up = gy < -0.15; v.down = gy > 0.15;
    v._pressed = {};
    if (p.dashCd <= 0 && (threat > 1.2 || nd < 80)) v._pressed.action = true;
  }

  E.botPolicy = function (v) {
    const scene = E.sceneName();
    if (scene !== 'play') {
      v._pressed = { confirm: true };
      if (scene === 'shop') { v._pressed = { back: true }; }
      return;
    }
    const run = Run.current;
    if (!run || run.over || run.won) { v._pressed = {}; return; }
    botStep(run, v);
  };

  // ---------------------------------------------------------------- headless sim
  async function sim(opts) {
    opts = opts || {};
    const n = Math.min(40, opts.runs || 12);
    const maxTime = opts.maxTime || 900;
    const policy = opts.policy || 'greedy';
    const runs = [];
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      if (Date.now() - t0 > (opts.budgetMs || 120000)) break;
      const mode = opts.mode || 'campaign';
      const chapter = mode === 'campaign' ? (opts.chapter || 1) : 1;
      const run = Run.newRun({ mode, char: opts.char || 'sexton', chapter, seed: (opts.seed || 7) + i * 131, progress: null, catchUp: chapter > 1 ? (chapter - 1) * 2 + 1 : 0 });
      run.simMode = true;
      E.input.virtual = {};
      const v = E.input.virtual;
      let steps = 0, lastLevel = 1;
      while (!run.over && !run.won && steps < maxTime * 60) {
        v._pressed = {};
        if (run.pendingLevels > 0) {
          while (run.pendingLevels > 0) {
            const b = Run.randomBoon(run);
            Run.applyBoon(run, b);
          }
        }
        if (run.pendingShop) {
          if (!run.shop) Run.rollShop(run);
          // greedy: buy what is affordable, then continue
          for (const o of run.shop.offers) if (!o.sold && run.gold >= o.price && (policy !== 'random' || Math.random() < 0.5)) Run.buy(run, o);
          if (policy === 'greedy' && run.gold > 30) Run.heal(run);
          run.shopOpen = false;
          Run.finishShop(run);
        }
        if (policy === 'greedy' || policy === 'cautious') botStep(run, v);
        else {
          v.left = Math.random() < 0.2; v.right = Math.random() < 0.2; v.up = Math.random() < 0.2; v.down = Math.random() < 0.2;
          v._pressed = { action: Math.random() < 0.05 };
        }
        Run.update(run, 1 / 60);
        steps++;
      }
      runs.push({
        survivedSec: Math.round(run.time), died: !!run.over, won: !!run.won,
        wave: run.globalWave, chapter: run.chapter, level: run.level,
        kills: run.kills, gold: Math.round(run.goldEarned), score: Math.round(run.score),
        killedBy: run.killedBy || '-', bossKills: run.bossesKilled,
      });
      E.input.virtual = null;
      await new Promise(res => setTimeout(res, 0));
    }
    return { runs, policy };
  }

  // ---------------------------------------------------------------- install dev hook
  DevHook.install({
    screens: SCREENS,
    playScene: 'play',
    content,
    sprites,
    palette: Art.palette(),
    state: stateExtra,
    worldToView: (x, y) => { const c = cameraPos(); return { x: x - c.x + 960, y: y - c.y + 540 }; },
    commands,
    sim,
    music: Music.toolHook(['menu', 'spooky', 'action', 'boss']),
  });

  // ---------------------------------------------------------------- boot
  Game.boot = function () {
    Art.setPalette(D.palette);
    Art.style.outline = 'ink';
    Art.style.lineWidth = 3;
    Art.style.shade = 0.16;
    Art.style.shine = 0.34;
    Art.style.shadow = true;
    Game.applySettings();
    for (const [name, def] of Object.entries(D.sounds)) Sfx.define(name, def);
    window.__game.sounds = Sfx.toolRegistry();
    window.__game.palette = Art.palette();
    Game.screens = SCREENS;
    E.go('title', {}, true);
  };
  Game.boot();

  // expose for the shell / debugging
  window.Game = Game;
})();

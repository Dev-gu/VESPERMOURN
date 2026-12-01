/*
 * run.js — the run itself: player, waves, spawning, damage, loot, levels, shop, meta progress.
 */
(function () {
  'use strict';
  const D = window.DATA;
  const Art = window.Art;
  const E = window.Engine;
  const I = window.Engine.input;
  const Sfx = window.Sfx;
  const World = window.World;
  const Run = window.Run = {};
  const TAU = Math.PI * 2;
  const C = D.config;

  Run.current = null;

  // ---------------------------------------------------------------- creation
  Run.newRun = function (opts) {
    opts = opts || {};
    const mode = opts.mode || 'campaign';
    const char = D.charById[opts.char] || D.characters[0];
    const seed = (opts.seed >>> 0) || ((Date.now() & 0xfffff) + 1);
    const chapter = mode === 'campaign' ? Math.max(1, Math.min(12, opts.chapter || 1)) : 1;
    const mapDef = D.chapters[chapter - 1].map;
    const rng = Art.rng(seed);
    const world = World.build(mapDef, seed);
    const meta = opts.meta || null;
    const progress = opts.progress;
    const modeHp = mode === 'penitence' ? 1.35 : 1;

    const run = {
      mode, seed, rng, char, chapter, wave: 1, globalWave: 1, mapId: mapDef, map: world.map,
      world, cam: { x: world.w / 2, y: world.h / 2 },
      t: 0, time: 0, score: 0, kills: 0, eliteKills: 0, bossesKilled: 0, goldEarned: 0,
      gold: opts.startGold || 0, xp: 0, level: 1, xpNext: 0, pendingLevels: 0,
      weapons: [], items: [], boons: [], boonMods: [],
      enemies: [], bullets: [], orbits: [], wisps: [], mines: [], effects: [], telegraphs: [],
      hazards: [], pickups: [], popups: [], toasts: [],
      waveT: 0, waveLength: C.wave.length, waveState: 'fight', boss: null, bossIntro: 0, bossPhaseFlash: 0,
      spawnT: 1.2, pendingShop: false, shopOpen: false, noHitWaves: 0, waveDamaged: false,
      over: false, ended: false, won: false, killedBy: null, pendingBossReward: false,
      stats: null, meta, progress, modeHp,
      noHit: true, maxTier: 1, shop: null, rerolls: 0, nextId: 1,
      startChapter: chapter, seedVal: seed, noSave: !!opts.noSave,
      secretsFound: [], snuffed: 0, altarBelled: false, blackCandle: false,
      gateEliteLeft: 0,
    };
    run.stats = Stats.compute(run);
    run.player = {
      x: world.w / 2, y: world.h / 2, px: world.w / 2, py: world.h / 2, vx: 0, vy: 0,
      hp: run.stats.maxHp, r: C.player.r, inv: 0, dash: 0, dashCd: 0, flash: 0,
      facing: 1, walk: 0, revives: run.stats.revives, hitT: 0, slow: 0,
    };
    run.xpNext = Run.xpFor(run.level);

    // starting kit
    Run.addWeapon(run, char.start, true);
    if (char.passive === 'king') {
      const legend = D.items.filter(i => i.rarity === 'legendary');
      Run.addItem(run, legend[Math.floor(rng() * legend.length)].id);
    }
    if (opts.catchUp) {
      // starting a later chapter: catch-up levels, gold and items
      const n = Math.max(0, opts.catchUp);
      for (let i = 0; i < n; i++) { run.level++; run.boonMods.push(Run.randomBoon(run, true).mods); }
      run.gold += 90 + chapter * 32;
      for (let i = 0; i < Math.min(6, 1 + Math.floor(chapter * 0.8)); i++) {
        const pool = D.items.filter(it => it.rarity === 'common' || it.rarity === 'rare');
        Run.addItem(run, pool[Math.floor(rng() * pool.length)].id);
      }
      if (chapter >= 4) { const pool = D.weapons.filter(w => w.rarity !== 'legendary'); Run.addWeapon(run, pool[Math.floor(rng() * pool.length)].id); }
    }
    run.stats = Stats.compute(run);
    run.player.hp = run.stats.maxHp;
    run.player.revives = run.stats.revives;

    Run.startWave(run, true);
    Run.current = run;
    return run;
  };

  Run.xpFor = function (level) {
    return Math.round(C.xp.base + C.xp.growth * Math.pow(level, C.xp.exp));
  };

  // ---------------------------------------------------------------- mid-run save
  // A snapshot is written whenever a wave begins and when the between-wave shop opens.
  // Coming back resumes at the START of the saved wave; dying or winning deletes it.
  const SAVE_KEY = 'run';
  Run.saveRun = function (run, opts) {
    if (!run || !run.progress || run.simMode || run.noSave || run.over || run.won) return false;
    opts = opts || {};
    const snap = {
      v: 1, savedAt: Date.now(),
      mode: run.mode, char: run.char.id, chapter: run.chapter, wave: run.wave,
      globalWave: run.globalWave, seed: run.seed, startChapter: run.startChapter || 1,
      time: run.time, score: run.score, kills: run.kills, eliteKills: run.eliteKills,
      bossesKilled: run.bossesKilled, gold: run.gold, goldEarned: run.goldEarned,
      xp: run.xp, level: run.level, hp: Math.max(1, Math.round(run.player.hp)),
      noHitWaves: run.noHitWaves, rerolls: run.rerolls, maxTier: run.maxTier,
      weapons: run.weapons.map(w => [w.def.id, w.tier]),
      items: run.items.map(i => i.id),
      boons: (run.boons || []).slice(), boonMods: (run.boonMods || []).map(m => Object.assign({}, m)),
      secretsFound: (run.secretsFound || []).slice(), snuffed: run.snuffed || 0,
      altarBelled: !!run.altarBelled, blackCandle: !!run.blackCandle,
      usedSecrets: (run.world && run.world.secrets ? run.world.secrets : []).filter(s => s.used).map(s => s.id),
      shop: (opts.shop && run.shop) ? JSON.parse(JSON.stringify(run.shop)) : null,
    };
    return E.save.write(SAVE_KEY, snap, D.saveVersion);
  };

  Run.savedInfo = function () {
    const s = E.save.load(SAVE_KEY, { v: 0 }, D.saveVersion);
    if (!s || s.v !== 1 || !D.charById[s.char] || !s.mode) return null;
    return s;
  };
  Run.hasSave = function () { return !!Run.savedInfo(); };
  Run.clearSave = function () { E.save.clear(SAVE_KEY); };

  Run.fromSnapshot = function (s) {
    const run = Run.newRun({
      mode: s.mode, char: s.char, chapter: s.chapter, seed: s.seed,
      progress: window.Game ? window.Game.progress : null, noSave: true,
    });
    run.wave = Math.max(1, Math.min(D.wavesPerChapter, Number(s.wave) || 1));
    run.globalWave = run.mode === 'campaign' ? (run.chapter - 1) * D.wavesPerChapter + run.wave : run.wave;
    run.startChapter = Math.max(1, Math.min(12, Number(s.startChapter) || 1));
    run.time = Number(s.time) || 0;
    run.score = Number(s.score) || 0;
    run.kills = Number(s.kills) || 0;
    run.eliteKills = Number(s.eliteKills) || 0;
    run.bossesKilled = Number(s.bossesKilled) || 0;
    run.gold = Number(s.gold) || 0;
    run.goldEarned = Number(s.goldEarned) || 0;
    run.xp = Number(s.xp) || 0;
    run.level = Math.max(1, Number(s.level) || 1);
    run.noHitWaves = Number(s.noHitWaves) || 0;
    run.rerolls = Number(s.rerolls) || 0;
    run.maxTier = Math.max(1, Number(s.maxTier) || 1);
    run.weapons = (s.weapons || []).map(([id, tier]) => {
      const def = D.weaponById[id];
      return def ? { def, tier: Math.max(1, tier || 1), cdT: 0.2 } : null;
    }).filter(Boolean);
    run.items = (s.items || []).map(id => D.itemById[id]).filter(Boolean);
    run.boons = (s.boons || []).slice();
    run.boonMods = (s.boonMods || []).map(m => Object.assign({}, m));
    run.secretsFound = (s.secretsFound || []).slice();
    run.snuffed = Number(s.snuffed) || 0;
    run.altarBelled = !!s.altarBelled;
    run.blackCandle = !!s.blackCandle;
    run.xpNext = Run.xpFor(run.level);
    run.stats = Stats.compute(run);
    run.player.hp = Math.min(run.stats.maxHp, Math.max(1, Number(s.hp) || run.stats.maxHp));
    run.player.revives = run.stats.revives;
    for (const sc of (run.world && run.world.secrets) || []) {
      if ((s.usedSecrets || []).includes(sc.id)) sc.used = true;
    }
    run.noSave = false;
    Run.startWave(run, true);
    if (s.shop && s.shop.offers) {
      run.shop = JSON.parse(JSON.stringify(s.shop));
      run.pendingShop = true;
      run.shopOpen = false;
      Run.saveRun(run, { shop: run.shop });
    }
    Run.current = run;
    return run;
  };

  // ---------------------------------------------------------------- items / weapons
  Run.addWeapon = function (run, defId, silent) {
    const def = D.weaponById[defId];
    if (!def) return null;
    const same = run.weapons.find(w => w.def.id === defId && w.tier < D.weaponTier.max);
    if (same) {
      same.tier++;
      run.maxTier = Math.max(run.maxTier, same.tier);
      if (!silent) Sfx.play('ui_merge', { vol: 0.8 });
      if (same.tier >= 4) {
        run.toasts.push({ text: `${def.name} reaches Tier IV`, color: 'legendary' });
        Meta.unlockSecretProgress(run, 'merge4');
      }
      run.stats = Stats.compute(run);
      return same;
    }
    if (run.weapons.length >= run.stats.slots) {
      // replace the lowest-tier weapon if the collection is full
      let worst = run.weapons[0];
      for (const w of run.weapons) if (w.tier < worst.tier) worst = w;
      if (worst) {
        worst.def = def; worst.tier = 1; worst.cdT = 0;
        if (!silent) Sfx.play('ui_merge', { vol: 0.6 });
        run.stats = Stats.compute(run);
        return worst;
      }
      return null;
    }
    const inst = { def, tier: 1, cdT: 0.2 };
    run.weapons.push(inst);
    if (run.progress) { run.progress.seen.weapons = run.progress.seen.weapons || {}; run.progress.seen.weapons[defId] = true; }
    if (!silent) Sfx.play('ui_confirm', { vol: 0.7 });
    run.stats = Stats.compute(run);
    return inst;
  };

  Run.addItem = function (run, id, silent) {
    const def = D.itemById[id];
    if (!def) return;
    run.items.push(def);
    run.stats = Stats.compute(run);
    run.player.hp = Math.min(run.player.hp, run.stats.maxHp);
    if (run.stats.revives > (run.player.revives || 0)) run.player.revives = run.stats.revives;
    if (run.progress) { run.progress.seen.items = run.progress.seen.items || {}; run.progress.seen.items[id] = true; }
    if (!silent) Sfx.play('ui_buy', { vol: 0.7 });
  };

  Run.randomBoon = function (run, anyRarity) {
    const luck = run ? run.stats.luck : 0;
    const pool = D.boons;
    const weights = pool.map(b => {
      const base = D.rarities[b.rarity].weight;
      if (anyRarity) return base;
      const bump = b.rarity === 'legendary' ? 1 + luck * 0.5 : b.rarity === 'epic' ? 1 + luck * 0.3 : 1 + luck * 0.1;
      return base * bump;
    });
    let total = weights.reduce((a, b) => a + b, 0), r = run.rng() * total;
    for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) return pool[i]; }
    return pool[pool.length - 1];
  };

  // ---------------------------------------------------------------- waves
  Run.startWave = function (run, first) {
    run.waveState = 'fight';
    run.waveT = 0;
    run.waveDamaged = false;
    run.spawnT = first ? 1.4 : 1.1;
    run.telegraphs.length = 0;
    run.hazards.length = 0;
    run.enemies.length = 0;
    run.bullets.length = 0;
    run.mines.length = 0;
    run.boss = null;
    run.bossIntro = 0;
    run.bossActive = false;
    run.gateEliteLeft = 0;

    const isBoss = (run.mode === 'campaign' && run.wave === D.wavesPerChapter && !!D.chapters[run.chapter - 1].boss)
      || (run.mode !== 'campaign' && run.wave % D.config.wave.bossEvery === 0);
    if (run.mode === 'campaign') {
      const ch = D.chapters[run.chapter - 1];
      if (run.wave === D.wavesPerChapter && ch.boss) Run.spawnBoss(run, ch.boss);
      else if (run.wave === D.wavesPerChapter && ch.gauntlet) {
        // gauntlet: three elites plus a crowd
        run.gateEliteLeft = 3;
        for (let i = 0; i < 3; i++) {
          const types = Run.eligibleEnemies(run);
          Run.spawnEnemy(run, types[Math.floor(run.rng() * types.length)].id, { elite: true, angle: i / 3 * TAU, dist: 620 });
        }
        Sfx.play('boss_roar', { vol: 0.4 });
      }
    } else if (isBoss) {
      const pool = D.bosses.filter(b => b.id !== 'the_unlit' && b.id !== 'hollow_king');
      Run.spawnBoss(run, pool[Math.floor(run.rng() * pool.length)].id);
    }
    if (first) {
      Music.play('action', { seed: run.seed % 90, intensity: 0.45, bpm: 126 });
    }
    run.waveLength = C.wave.length + (isBoss ? 20 : 0);
    Sfx.play('wave_start', { vol: 0.5 });
    // ambient ambush: a few enemies already inside the arena
    if (!first) {
      for (let i = 0; i < 4 + Math.floor(run.globalWave / 8); i++) {
        const types = Run.eligibleEnemies(run);
        Run.spawnEnemy(run, types[Math.floor(run.rng() * types.length)].id, { dist: 700 + run.rng() * 400 });
      }
    }
    Run.saveRun(run);
  };

  Run.completeWave = function (run) {
    if (run.waveState !== 'fight') return;
    run.waveState = 'clear';
    // remaining enemies flee into the floor, no loot
    for (const e of run.enemies) {
      if (e.isBoss) continue;
      E.particles.spawn(e.x, e.y, { n: 8, color: [e.def.look.color, 'ink'], speed: 180, life: 0.4, size: 9 });
      e.dead = true;
    }
    run.enemies = run.enemies.filter(e => e.isBoss && !e.dead);
    run.bullets.length = 0;
    const bonus = 12 + run.globalWave * 2 + Math.floor(run.rng() * 8);
    run.gold += bonus;
    if (!run.waveDamaged) run.noHitWaves++;
    run.noHit = run.noHit && !run.waveDamaged;
    Sfx.play('wave_clear', { vol: 0.7 });
    E.shake(0.12);
    run.pendingShop = true;
    run.lastBonus = bonus;
    Meta.check(run);
    Run.saveRun(run);
  };

  Run.advanceChapter = function (run) {
    if (run.mode !== 'campaign') { run.wave++; Run.startWave(run); return; }
    if (run.chapter >= D.totalChapters) { Run.win(run); return; }
    run.chapter++;
    run.wave = 1;
    run.globalWave = (run.chapter - 1) * D.wavesPerChapter + run.wave;
    run.mapId = D.chapters[run.chapter - 1].map;
    run.map = D.mapById[run.mapId];
    run.world = World.build(run.mapId, run.seed + run.chapter * 977);
    run.cam = { x: run.world.w / 2, y: run.world.h / 2 };
    run.player.x = run.world.w / 2; run.player.y = run.world.h / 2;
    run.floor = null;
    run.player.hp = Math.min(run.stats.maxHp, run.player.hp + Math.round(run.stats.maxHp * 0.25));
    run.progress = run.progress;
    if (run.progress) {
      run.progress.chaptersCleared = Math.max(run.progress.chaptersCleared, run.chapter - 1);
      Meta.saveProgress(run.progress);
    }
    Music.play('spooky', { seed: run.chapter * 7, intensity: 0.4, bpm: 104 });
    Run.startWave(run, true);
    run.bossIntro = 0;
  };

  Run.eligibleEnemies = function (run) {
    const gw = run.globalWave;
    const minW = Math.max(1, gw - 16);
    const pool = D.enemies.filter(e => e.wave <= gw && !e.hiddenFromCodex && (e.wave >= minW || D.enemies.length < 4));
    return pool.length ? pool : D.enemies.slice(0, 3);
  };

  Run.scale = function (run) {
    const w = run.globalWave;
    let hp = 1 + C.scaling.hp * w + C.scaling.hp2 * w * w;
    if (w > C.scaling.endlessFrom) hp *= Math.pow(C.scaling.endlessMult, w - C.scaling.endlessFrom);
    const dmg = Math.min(C.scaling.dmgCap, 1 + C.scaling.dmg * w);
    const speed = 1 + Math.min(C.scaling.speedCap, C.scaling.speed * w);
    return { hp, dmg, speed, modeHp: run.modeHp };
  };

  Run.spawnEnemy = function (run, typeId, opts) {
    opts = opts || {};
    const def = D.enemyById[typeId];
    if (!def) return null;
    if (run.enemies.length > C.scaling.aliveCap + 20) return null;
    const sc = Run.scale(run);
    const p = run.player;
    let pos;
    if (opts.x != null) pos = { x: opts.x, y: opts.y };
    else {
      const dist = opts.dist || (820 + run.rng() * 380);
      const a = opts.angle != null ? opts.angle : run.rng() * TAU;
      pos = { x: p.x + Math.cos(a) * dist, y: p.y + Math.sin(a) * dist };
      pos.x = Math.max(90, Math.min(run.world.w - 90, pos.x));
      pos.y = Math.max(90, Math.min(run.world.h - 90, pos.y));
      if (World.blocked(run.world, pos.x, pos.y, def.r)) {
        const alt = World.pointNear(run.world, p.x, p.y, 700, 1200, run.rng, def.r);
        pos = alt;
      }
    }
    const elite = opts.elite || (!opts.noElite && run.globalWave > 3 && run.rng() < Math.min(C.scaling.eliteCap, C.scaling.eliteBase + run.globalWave * C.scaling.elitePerWave));
    const e = {
      id: run.nextId++, type: def.id, def, x: pos.x, y: pos.y, px: pos.x, py: pos.y,
      hp: def.hp * sc.hp * (elite ? 3.4 : 1) * sc.modeHp,
      r: def.r * (elite ? 1.22 : 1), speed: def.speed * sc.speed * (elite ? 1.08 : 1) * (0.88 + run.rng() * 0.24),
      dmg: def.dmg * sc.dmg * (elite ? 1.25 : 1), xp: def.xp * (elite ? 4 : 1), gold: def.gold * (elite ? 4 : 1),
      flash: 0, t: run.rng() * 8, seed: run.rng() * 10, state: 'idle', stateT: 0, attackCd: 0.6,
      elite, spawn: 0.45, walk: run.rng(), squash: 0, kx: 0, ky: 0, dead: false, shielded: false,
      isBoss: false,
    };
    e.maxHp = e.hp;
    run.enemies.push(e);
    if (run.progress) { run.progress.seen.enemies = run.progress.seen.enemies || {}; run.progress.seen.enemies[def.id] = true; }
    return e;
  };

  Run.spawnBoss = function (run, bossId) {
    const def = D.bossById[bossId];
    if (!def) return null;
    const p = run.player;
    const sc = Run.scale(run);
    const hp = def.hp * (1 + run.globalWave * 0.006) * run.modeHp * (run.mode === 'endless' ? 1 + run.globalWave * 0.004 : 1);
    const b = {
      id: run.nextId++, type: def.id, def,
      x: Math.max(140, Math.min(run.world.w - 140, p.x + (run.rng() - 0.5) * 300)),
      y: Math.max(140, Math.min(run.world.h - 140, p.y - 210)),
      px: p.x, py: p.y,
      hp, maxHp: hp, r: def.r, speed: def.speed * sc.speed, dmg: def.dmg * sc.dmg,
      xp: def.xp, gold: def.gold, flash: 0, t: 0, seed: 3, state: 'idle', stateT: 0, stateCd: 1.4,
      attackCd: 0.5, elite: false, spawn: 0, walk: 0, squash: 0, kx: 0, ky: 0, dead: false,
      isBoss: true, patterns: def.patterns, patternIdx: 0, phase: 1, aim: { x: 0, y: 1 },
    };
    World.resolve(run.world, b, b.r);
    run.enemies.push(b);
    run.boss = b;
    run.bossActive = true;
    run.bossIntro = 3.0;
    run.bossPhaseFlash = 0;
    Sfx.play('boss_spawn', { vol: 0.8 });
    E.shake(0.35);
    Music.play('boss', { seed: run.chapter * 13, intensity: 0.8, bpm: 146 });
    return b;
  };

  // ---------------------------------------------------------------- damage
  Run.hitEnemy = function (run, e, amount, opts) {
    if (!e || e.dead) return;
    opts = opts || {};
    const s = run.stats;
    let dmg = amount;
    const crit = run.rng() < s.crit;
    if (crit) dmg *= s.critMult;
    if (e.shieldT > 0) dmg *= 0.6;
    e.hp -= dmg;
    e.flash = 1;
    if (opts.knock && !e.isBoss) {
      const a = opts.angle != null ? opts.angle : Math.atan2(e.y - run.player.y, e.x - run.player.x);
      const k = opts.knock * (e.def.ai === 'tank' ? 0.25 : 1);
      e.kx += Math.cos(a) * k; e.ky += Math.sin(a) * k;
    }
    run.popups.push({ x: e.x + (run.rng() - 0.5) * 24, y: e.y - e.r * 0.9, text: String(Math.max(1, Math.round(dmg))), t: 0, life: 0.65, color: crit ? 'pickup' : 'paper', size: crit ? 38 : 30, vy: -70 });
    E.particles.spawn(e.x, e.y - e.r * 0.3, { n: crit ? 10 : 5, color: [opts.color || e.def.look.color, 'ink', 'danger'], speed: 260, life: 0.3, size: 7, shape: 'square' });
    if (s.lifesteal > 0) {
      const heal = dmg * s.lifesteal;
      if (heal > 0.4) { run.player.hp = Math.min(s.maxHp, run.player.hp + heal); run.popups.push({ x: run.player.x, y: run.player.y - 60, text: '+' + Math.round(heal), t: 0, life: 0.5, color: 'heal', size: 28, vy: -60 }); }
    }
    if (e.def.drain) e.hp = Math.min(e.maxHp, e.hp + dmg * 0.05);
    if (crit) { E.shake(0.08); Sfx.play('crit', { vol: 0.35 }); }
    else Sfx.play('melee_hit', { vol: 0.22, pitch: 1.3 - e.r / 90 });
    if (e.hp <= 0) Run.killEnemy(run, e, 'hit');
    else if (e.isBoss) Sfx.play('boss_hit', { vol: 0.2 });
  };

  Run.killEnemy = function (run, e, cause) {
    if (e.dead) return;
    e.dead = true;
    const def = e.def;
    run.kills++;
    if (e.elite) run.eliteKills++;
    run.score += 10 + Math.round(def.xp * 2);
    E.particles.spawn(e.x, e.y, { n: e.isBoss ? 46 : e.elite ? 26 : 14, color: [def.look ? def.look.color : def.color, 'ink', 'paper'], speed: e.isBoss ? 620 : 380, life: 0.55, size: e.isBoss ? 18 : 11 });
    Sfx.play(e.isBoss ? 'boss_slam' : e.elite ? 'elite_die' : 'enemy_die', { vol: e.isBoss ? 0.8 : 0.4, pitch: 1.15 - e.r / 120 });
    // loot
    const xpTotal = Math.max(1, Math.round(def.xp * (e.elite ? 4 : 1)));
    const orbs = Math.min(4, 1 + Math.floor(xpTotal / 3));
    for (let i = 0; i < orbs; i++) {
      Run.dropPickup(run, 'xp', e.x, e.y, Math.max(1, Math.round(xpTotal / orbs)));
    }
    if (def.gold > 0) {
      const g = Math.max(1, Math.round((def.gold + run.stats.flatGold) * run.stats.goldGain * (e.elite ? 4 : 1)));
      Run.dropPickup(run, 'gold', e.x, e.y, g);
    }
    if (e.elite) { if (run.rng() < 0.35) Run.dropPickup(run, 'heart', e.x, e.y, 8); }
    else if (run.rng() < 0.035) Run.dropPickup(run, 'heart', e.x, e.y, 4);
    // on-kill effects
    if (run.stats.explode > 0) Run.explode(run, e.x, e.y, 100, run.stats.explode * run.stats.damage, 'ember', null);
    if (run.stats.healOnKill > 0) run.player.hp = Math.min(run.stats.maxHp, run.player.hp + run.stats.healOnKill);
    if (run.char.passive === 'carrion' && run.rng() < 0.4) Run.dropPickup(run, 'xp', e.x, e.y, 1);
    // split
    if (def.splitInto) {
      for (let i = 0; i < (def.splitCount || 2); i++) {
        const a = i / (def.splitCount || 2) * TAU;
        const child = Run.spawnEnemy(run, def.splitInto, { x: e.x + Math.cos(a) * 34, y: e.y + Math.sin(a) * 34, noElite: true });
        if (child) { child.spawn = 0; child.attackCd = 0.7; }
      }
    }
    if (e.isBoss) {
      run.boss = null;
      run.bossesKilled++;
      run.score += 500;
      run.gold += def.gold;
      run.goldEarned += def.gold;
      E.shake(0.8); E.hitstop(90);
      for (let i = 0; i < 8; i++) Run.dropPickup(run, 'gold', e.x, e.y, 12);
      Run.dropPickup(run, 'heart', e.x, e.y, 20);
      run.pendingBossReward = true;
      run.waveState = 'clear';
      run.pendingShop = true;
      Meta.check(run);
      Music.setIntensity(0.4);
    }
  };

  Run.dropPickup = function (run, kind, x, y, value) {
    if (run.pickups.length > 260) {
      // merge into an existing one instead of dropping
      const near = run.pickups.find(p => p.kind === kind && Math.hypot(p.x - x, p.y - y) < 120);
      if (near) { near.value += value; return; }
      if (run.pickups.length > 320) return;
    }
    const a = run.rng() * TAU, sp = 60 + run.rng() * 160;
    run.pickups.push({ kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, value, taken: false });
  };

  Run.explode = function (run, x, y, radius, dmg, color, weapon, hitsPlayer) {
    run.effects.push({ kind: 'ring', x, y, r0: radius * 0.25, r1: radius, life: 0.32, t: 0, color: color || 'danger', width: 12 });
    run.effects.push({ kind: 'flare', x, y, r: radius, life: 0.28, t: 0, color: color || 'danger' });
    E.particles.spawn(x, y, { n: 18, color: [color || 'danger', 'ember', 'ink'], speed: 420, life: 0.45, size: 12 });
    E.shake(0.18);
    for (const e of run.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - x, e.y - y) < radius + e.r) {
        Run.hitEnemy(run, e, dmg, { knock: 320, angle: Math.atan2(e.y - y, e.x - x), color: color, source: weapon });
      }
    }
    if (hitsPlayer) {
      if (Math.hypot(run.player.x - x, run.player.y - y) < radius + run.player.r * 0.7) Run.hurtPlayer(run, dmg * 0.5, { source: 'blast', x, y });
    }
    Sfx.play('explosion', { vol: 0.4 });
  };

  Run.hurtPlayer = function (run, amount, opts) {
    opts = opts || {};
    const p = run.player, s = run.stats;
    if (run.over || run.won) return;
    if (opts.tick) {
      const dmg = Math.max(0.5, amount * 50 / (50 + s.armor));
      p.hp -= dmg;
      p.hitT = 0.15;
      if (p.hp <= 0) Run.die(run, opts.source || 'the dream');
      return;
    }
    if (p.inv > 0) return;
    if (run.rng() < s.dodge) {
      run.popups.push({ x: p.x, y: p.y - 60, text: 'DODGE', t: 0, life: 0.7, color: 'ally', size: 26, vy: -70 });
      Sfx.play('whoosh', { vol: 0.3, pitch: 1.4 });
      p.inv = 0.25; return;
    }
    const dmg = Math.max(1, amount * 50 / (50 + s.armor));
    p.hp -= dmg;
    p.inv = C.player.inv;
    p.flash = 1; p.squash = 0.25; p.hitT = 0.3;
    run.waveDamaged = true;
    E.shake(0.45); E.hitstop(50);
    Sfx.play('hurt', { vol: 0.75 });
    E.particles.spawn(p.x, p.y, { n: 16, color: ['danger', 'ink', 'paper'], speed: 420, life: 0.5, size: 11 });
    run.popups.push({ x: p.x, y: p.y - 70, text: '-' + Math.max(1, Math.round(dmg)), t: 0, life: 0.8, color: 'danger', size: 34, vy: -60 });
    if (s.thorns > 0 && opts.enemy) Run.hitEnemy(run, opts.enemy, s.thorns * s.damage, { color: 'thorn', knock: 220 });
    if (p.hp <= 0) Run.die(run, opts.source || 'the dark');
  };

  Run.die = function (run, source) {
    if (run.over) return;
    const p = run.player;
    if (p.revives > 0) {
      p.revives--;
      p.hp = Math.round(run.stats.maxHp * 0.5);
      p.inv = 2.2;
      E.shake(0.7); E.hitstop(120);
      run.effects.push({ kind: 'ring', x: p.x, y: p.y, r0: 30, r1: 460, life: 0.8, t: 0, color: 'legendary', width: 16 });
      Sfx.play('levelup', { vol: 0.9 });
      run.toasts.push({ text: 'You are not finished.', color: 'legendary' });
      return;
    }
    run.over = true;
    run.killedBy = source;
    Sfx.play('death', { vol: 0.9 });
    Music.stop(0.8);
    E.shake(0.9); E.hitstop(140);
    E.particles.spawn(p.x, p.y, { n: 40, color: ['danger', 'ink', 'bone'], speed: 520, life: 0.9, size: 14 });
    Run.finishRun(run, false);
  };

  Run.win = function (run) {
    if (run.won) return;
    run.won = true;
    run.score += 5000;
    Sfx.play('victory', { vol: 0.9 });
    Music.stop(1.2);
    E.shake(0.6);
    Run.finishRun(run, true);
  };

  Run.finishRun = function (run, won) {
    if (run.ended) return;
    run.ended = true;
    Run.clearSave();
    const pr = run.progress;
    if (pr) {
      pr.stats.runs++;
      pr.stats.kills += run.kills;
      pr.stats.elites += run.eliteKills;
      pr.stats.bosses += run.bossesKilled;
      pr.stats.goldEarned += run.goldEarned;
      pr.stats.playTime += run.time;
      if (!won) pr.stats.deaths++;
      pr.bestScore = Math.max(pr.bestScore, Math.round(run.score));
      pr.bestLevel = Math.max(pr.bestLevel, run.level);
      pr.bestWave = Math.max(pr.bestWave, run.globalWave);
      if (run.mode === 'endless') pr.bestEndless = Math.max(pr.bestEndless, run.wave);
      if (run.mode === 'campaign' && won) {
        pr.stats.wins++;
        pr.chaptersCleared = Math.max(pr.chaptersCleared, D.totalChapters);
        if (!pr.stats.charWins.includes(run.char.id)) pr.stats.charWins.push(run.char.id);
        if (run.char.id === 'hollow_king') Meta.findSecret(null, 'hollow_crown', pr);
      }
      if (run.mode === 'campaign') pr.chaptersCleared = Math.max(pr.chaptersCleared, run.chapter - (won ? 0 : 1));
      if (run.mode === 'penitence' && won) pr.stats.penClears++;
      // cinders
      const cinders = Math.floor(run.score * C.meta.cinderPerScore) + (won ? C.meta.cinderPerWin : 0) + (won ? 0 : 0);
      run.cinders = cinders;
      pr.cinders += cinders;
      pr.stats.cindersTotal += cinders;
      Meta.check(run);
      Meta.saveProgress(pr);
    }
  };

  // ---------------------------------------------------------------- update
  Run.update = function (run, dt) {
    if (!run || run.over || run.won) return;
    run.t += dt; run.time += dt;
    const p = run.player, s = run.stats;
    run.stats = Stats.compute(run);
    const stats = run.stats;

    // player movement
    p.px = p.x; p.py = p.y;
    const ax = I.axis();
    const speed = C.player.speed * stats.speed;
    const target = { x: ax.x * speed, y: ax.y * speed };
    const reversing = p.vx * target.x + p.vy * target.y < 0;
    const rate = (ax.x || ax.y) ? speed / (reversing ? C.player.accel * 0.6 : C.player.accel) : speed / C.player.decel;
    const dvx = target.x - p.vx, dvy = target.y - p.vy, dl = Math.hypot(dvx, dvy), step = rate * dt;
    if (dl <= step) { p.vx = target.x; p.vy = target.y; } else { p.vx += dvx / dl * step; p.vy += dvy / dl * step; }
    // dash
    p.dashCd = Math.max(0, p.dashCd - dt);
    if (I.pressed('action') && p.dashCd <= 0 && (ax.x || ax.y)) {
      p.dash = C.player.dashTime; p.dashCd = C.player.dashCd; p.inv = Math.max(p.inv, C.player.dashInv);
      Sfx.play('dash', { vol: 0.7 });
      if (run.char.passive === 'bell_dash') {
        run.effects.push({ kind: 'ring', x: p.x, y: p.y, r0: 20, r1: 110, life: 0.3, t: 0, color: 'pickup', width: 10 });
        for (const e of run.enemies) if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 110 + e.r) Run.hitEnemy(run, e, 34 * stats.damage, { knock: 400, color: 'pickup' });
        Sfx.play('nova', { vol: 0.6 });
      }
    }
    let sp = 1;
    if (p.dash > 0) {
      p.dash -= dt; sp = C.player.dashMult;
      if (Math.random() < 0.7) E.particles.spawn(p.x, p.y + 10, { n: 1, color: ['rune', 'ink'], speed: 40, life: 0.3, size: 10 });
    }
    p.x += p.vx * dt * sp; p.y += p.vy * dt * sp;
    World.resolve(run.world, p, p.r * 0.85);
    if (Math.abs(p.vx) > 30) p.facing = Math.sign(p.vx);
    p.walk = (p.walk + dt * (0.2 + Math.hypot(p.vx, p.vy) / 700)) % 1;
    p.inv = Math.max(0, p.inv - dt);
    p.flash = Math.max(0, p.flash - dt * 4);
    p.hitT = Math.max(0, p.hitT - dt);
    p.squash = Art.damp(p.squash || 0, 0, 9, dt);
    // regen
    if (stats.regen > 0 && p.hp < stats.maxHp) p.hp = Math.min(stats.maxHp, p.hp + stats.regen * dt);
    if (p.hp > stats.maxHp) p.hp = stats.maxHp;
    // burn aura passive
    if (run.char.passive === 'burn_aura') {
      run.burnT = (run.burnT || 0) - dt;
      if (run.burnT <= 0) {
        run.burnT = 0.25;
        for (const e of run.enemies) if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 95 + e.r) Run.hitEnemy(run, e, 5 * 0.25 * stats.damage * 5, { color: 'ember', knock: 0 });
      }
    }

    // weapons + bullets
    Weapons.updateWeapons(run, dt);
    Enemies.update(run, dt);

    // wave spawning
    if (run.waveState === 'fight') {
      run.waveT += dt;
      run.spawnT -= dt;
      const maxAlive = Math.min(C.scaling.aliveCap, C.scaling.aliveBase + run.globalWave * C.scaling.alivePerWave);
      if (run.spawnT <= 0 && run.enemies.length < maxAlive) {
        const interval = Math.max(C.scaling.spawnMin, C.scaling.spawnBase * Math.pow(C.scaling.spawnDecay, run.globalWave));
        run.spawnT = interval;
        const types = Run.eligibleEnemies(run);
        const isBossWave = run.bossActive;
        const n = isBossWave ? 1 : (run.globalWave > 25 && run.rng() < 0.35 ? 2 : 1);
        for (let i = 0; i < n; i++) {
          const recent = types.filter(t => t.wave > run.globalWave - 8);
          const pool = (recent.length && run.rng() < 0.6) ? recent : types;
          const def = pool[Math.floor(run.rng() * pool.length)];
          Run.spawnEnemy(run, def.id);
        }
      }
      const bossAlive = run.boss && !run.boss.dead;
      if (run.waveT >= run.waveLength && !bossAlive && !run.pendingShop) {
        if (run.gateEliteLeft > 0) {
          // gauntlet: wave ends only when the elites are down
        } else if (run.mode !== 'campaign' || run.wave < D.wavesPerChapter) {
          Run.completeWave(run);
        } else {
          Run.completeWave(run);
        }
      }
      if (run.gateEliteLeft > 0) {
        run.gateEliteLeft = run.enemies.filter(e => e.elite && !e.dead).length;
      }
    }

    // pickups
    for (let i = run.pickups.length - 1; i >= 0; i--) {
      const pk = run.pickups[i];
      pk.t += dt;
      const dx = p.x - pk.x, dy = p.y - pk.y, d = Math.hypot(dx, dy) || 1;
      const range = stats.pickup * (pk.kind === 'gold' ? 1.1 : 1);
      if (d < range) {
        const pull = 420 + (1 - d / range) * 900;
        pk.x += dx / d * pull * dt; pk.y += dy / d * pull * dt;
      } else if (pk.t < 1.4) {
        pk.x += pk.vx * dt; pk.y += pk.vy * dt;
        pk.vx *= Math.exp(-4 * dt); pk.vy *= Math.exp(-4 * dt);
      }
      if (d < p.r + 22) {
        pk.taken = true;
        if (pk.kind === 'xp') { Run.addXp(run, pk.value); Sfx.play('pickup_xp', { vol: 0.3, pitch: 1 + Math.min(0.6, (run.xp % 10) * 0.05) }); }
        else if (pk.kind === 'gold') { const g = Math.round(pk.value); run.gold += g; run.goldEarned += g; Sfx.play('pickup_gold', { vol: 0.4, pitch: 1 + Math.min(0.5, (run.kills % 6) * 0.06) }); }
        else if (pk.kind === 'heart') { p.hp = Math.min(stats.maxHp, p.hp + pk.value); Sfx.play('pickup_heart', { vol: 0.5 }); run.popups.push({ x: p.x, y: p.y - 50, text: '+' + pk.value, t: 0, life: 0.6, color: 'heal', size: 30, vy: -60 }); }
        E.particles.spawn(pk.x, pk.y, { n: 4, color: [pk.kind === 'gold' ? 'gold' : pk.kind === 'xp' ? 'pickup' : 'heal', 'paper'], speed: 180, life: 0.3, size: 7 });
      }
    }
    run.pickups = run.pickups.filter(x => !x.taken);

    // effects, popups, toasts
    for (const e of run.effects) e.t += dt;
    run.effects = run.effects.filter(e => e.t < e.life);
    for (const pp of run.popups) { pp.t += dt; pp.y += (pp.vy || -60) * dt; }
    run.popups = run.popups.filter(pp => pp.t < pp.life);
    for (const t of run.toasts) t.t = (t.t || 0) + dt;
    run.toasts = run.toasts.filter(t => (t.t || 0) < 3.2);
    for (const tg of run.telegraphs) if (tg.follow) { tg.t = (tg.t || 0); }
    E.particles.update(dt);
    World.camera(run);

    // enemy cleanup + boss bookkeeping
    run.enemies = run.enemies.filter(e => !e.dead);
    if (run.boss && run.boss.dead) run.boss = null;
    run.bossIntro = Math.max(0, run.bossIntro - dt);
    run.bossPhaseFlash = Math.max(0, run.bossPhaseFlash - dt);
    if (run.bossActive && !run.boss) { run.bossActive = false; }
    // secrets: whispering rune & braziers
    Run.checkSecrets(run, dt);
    // music intensity
    if (run.boss) Music.setIntensity(0.75 + (1 - run.boss.hp / run.boss.maxHp) * 0.25);
    else Music.setIntensity(Math.min(1, 0.35 + run.enemies.length / 90));
  };

  Run.checkSecrets = function (run, dt) {
    const p = run.player;
    for (const sc of run.world.secrets) {
      if (sc.used) continue;
      if (sc.id === 'whispering_rune' && Math.hypot(p.x - sc.x, p.y - sc.y) < sc.r) {
        run.runeT = (run.runeT || 0) + dt;
        if (run.runeT > 2.5) {
          sc.used = true;
          const legends = D.items.filter(i => i.rarity === 'legendary');
          Run.addItem(run, legends[Math.floor(run.rng() * legends.length)].id);
          Meta.findSecret(run, 'whispering_rune');
          run.toasts.push({ text: 'The stone answers. A relic is given.', color: 'legendary' });
        }
      } else if (sc.id === 'unlit' && sc.brazier) {
        // snuff the three braziers by standing close and pressing action
        if (!sc.brazier.snuffed && Math.hypot(p.x - sc.brazier.x, p.y - sc.brazier.y) < 80 && I.pressed('alt')) {
          sc.brazier.snuffed = true; run.snuffed++;
          Sfx.play('ui_deny', { vol: 0.5 });
          E.particles.spawn(sc.brazier.x, sc.brazier.y - 40, { n: 10, color: ['ink', 'stone'], speed: 160, life: 0.6, size: 10 });
          if (run.snuffed >= 3) {
            Meta.findSecret(run, 'unlit');
            run.toasts.push({ text: 'The cloister goes dark. Something wakes.', color: 'danger' });
            Run.spawnBoss(run, 'the_unlit');
          }
        }
      } else if (sc.id === 'ninth_bell' && sc.kind === 'altar') {
        if (Math.hypot(p.x - sc.x, p.y - sc.y) < 100 && !run.altarBelled) {
          const hasBell = run.weapons.some(w => (w.def.tags || []).includes('bell'));
          if (hasBell && I.pressed('alt')) {
            run.altarBelled = true; sc.used = true;
            Meta.findSecret(run, 'ninth_bell');
            run.toasts.push({ text: 'The ninth bell rings. You may reroll once more.', color: 'legendary' });
          }
        }
      }
    }
    // black candle: rare offer in endless 20+
    if (run.mode !== 'campaign' && run.globalWave >= 20 && !run.blackCandle && !run.candleOffered) {
      run.candleOffered = true;
      run.toasts.push({ text: 'A black candle offers itself. (Shop)', color: 'danger' });
      run.blackCandleOffer = true;
    }
  };

  Run.addXp = function (run, value) {
    run.xp += value * run.stats.xpGain;
    while (run.xp >= run.xpNext && run.level < D.config.maxLevel) {
      run.xp -= run.xpNext;
      run.level++;
      run.xpNext = Run.xpFor(run.level);
      run.pendingLevels++;
      Sfx.play('levelup', { vol: 0.55 });
      run.effects.push({ kind: 'ring', x: run.player.x, y: run.player.y, r0: 20, r1: 160, life: 0.5, t: 0, color: 'pickup', width: 8 });
    }
  };

  Run.applyBoon = function (run, boon) {
    run.boons.push(boon.id);
    run.boonMods.push(boon.mods);
    if (boon.mods && boon.mods.healNow) run.player.hp = Math.min(Stats.compute(run).maxHp, run.player.hp + boon.mods.healNow);
    run.stats = Stats.compute(run);
    run.player.hp = Math.min(run.player.hp, run.stats.maxHp);
    if (run.stats.revives > run.player.revives) run.player.revives = run.stats.revives;
    run.pendingLevels = Math.max(0, run.pendingLevels - 1);
    Sfx.play('ui_confirm', { vol: 0.7 });
  };

  // ---------------------------------------------------------------- shop
  Run.rollShop = function (run) {
    const offers = [];
    const luck = run.stats.luck;
    const slotsFull = run.weapons.length >= run.stats.slots;
    for (let i = 0; i < C.shop.offers; i++) {
      const wantWeapon = run.rng() < 0.42 && !slotsFull;
      if (wantWeapon) {
        const pool = D.weapons.filter(w => w.rarity !== 'legendary' || run.globalWave > 30);
        const w = pool[Math.floor(run.rng() * pool.length)];
        const price = Math.round((C.prices.weapon + (w.rarity === 'rare' ? 12 : w.rarity === 'epic' ? 26 : 0)) * (run.mode === 'penitence' ? 1.15 : 1));
        offers.push({ kind: 'weapon', id: w.id, price, sold: false });
      } else {
        const rar = Run.rollRarity(run, luck);
        const pool = D.items.filter(it => it.rarity === rar);
        const it = pool[Math.floor(run.rng() * pool.length)];
        const price = Math.round(C.prices[rar] * (run.mode === 'penitence' ? 1.15 : 1));
        offers.push({ kind: 'item', id: it.id, price, sold: false });
      }
    }
    if (run.blackCandleOffer) {
      offers.push({ kind: 'candle', id: 'black_candle', price: 55, sold: false });
    }
    run.shop = { offers, rerollCost: C.shop.rerollBase, rerolls: 0 };
    return run.shop;
  };

  Run.rollRarity = function (run, luck) {
    const table = D.rarityOrder.map(r => {
      let w = D.rarities[r].weight;
      if (r === 'rare') w += luck * 2.2;
      if (r === 'epic') w += luck * 1.1;
      if (r === 'legendary') w += luck * 0.45;
      return Math.max(0.5, w);
    });
    const total = table.reduce((a, b) => a + b, 0);
    let x = run.rng() * total;
    for (let i = 0; i < table.length; i++) { x -= table[i]; if (x <= 0) return D.rarityOrder[i]; }
    return 'common';
  };

  Run.buy = function (run, offer) {
    if (!offer || offer.sold) return false;
    if (run.gold < offer.price) { Sfx.play('ui_deny', { vol: 0.6 }); return false; }
    run.gold -= offer.price;
    offer.sold = true;
    if (offer.kind === 'weapon') Run.addWeapon(run, offer.id);
    else if (offer.kind === 'item') Run.addItem(run, offer.id);
    else if (offer.kind === 'candle') {
      run.blackCandle = true;
      const mods = { damage: 0.6, maxHp: -15 };
      run.boonMods.push(mods);
      run.stats = Stats.compute(run);
      run.player.hp = Math.min(run.player.hp, run.stats.maxHp);
      Meta.findSecret(run, 'black_candle');
    }
    if (run.progress) run.progress.stats.buys++;
    run.score += 5;
    return true;
  };

  Run.reroll = function (run) {
    const shop = run.shop;
    if (!shop) return false;
    if (run.gold < shop.rerollCost) { Sfx.play('ui_deny', { vol: 0.6 }); return false; }
    if (shop.rerolls >= C.shop.maxRerolls) return false;
    run.gold -= shop.rerollCost;
    shop.rerolls++; run.rerolls++;
    shop.rerollCost = C.shop.rerollBase + shop.rerolls * C.shop.rerollStep;
    if (run.progress) run.progress.stats.rerolls++;
    run.shop = null;
    Run.rollShop(run);
    return true;
  };

  Run.heal = function (run) {
    const cost = C.shop.healCost;
    if (run.gold < cost) { Sfx.play('ui_deny', { vol: 0.6 }); return false; }
    if (run.player.hp >= run.stats.maxHp) return false;
    run.gold -= cost;
    run.player.hp = Math.min(run.stats.maxHp, run.player.hp + C.shop.healAmt);
    Sfx.play('heal', { vol: 0.6 });
    return true;
  };

  Run.finishShop = function (run) {
    run.pendingShop = false;
    if (run.pendingBossReward) {
      run.pendingBossReward = false;
      const pool = D.items.filter(i => i.rarity === 'epic' || i.rarity === 'legendary');
      Run.addItem(run, pool[Math.floor(run.rng() * pool.length)].id);
      run.toasts.push({ text: 'The dream leaves a relic behind.', color: 'epic' });
    }
    if (run.mode === 'campaign' && run.wave === D.wavesPerChapter) {
      Run.advanceChapter(run);
      return;
    }
    run.wave++;
    run.globalWave = run.mode === 'campaign' ? (run.chapter - 1) * D.wavesPerChapter + run.wave : run.wave;
    Run.startWave(run);
  };

  Run.nearestEnemy = function (run, x, y, maxDist) {
    let best = null, bd = maxDist || 1e9;
    for (const e of run.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.r * 0.5;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  };

  Run.canSee = function (run, x, y, e) {
    return !World.lineBlocked(run.world, x, y, e.x, e.y);
  };

  // ================================================================ meta progress
  const Meta = window.Meta = {};

  Meta.defaultProgress = function () {
    return {
      v: 1, chaptersCleared: 0, bestScore: 0, bestWave: 0, bestLevel: 1, bestEndless: 0,
      cinders: 0, reliquary: {}, achievements: {}, secrets: {}, unlockedChars: ['sexton'],
      stats: { runs: 0, kills: 0, bosses: 0, elites: 0, deaths: 0, wins: 0, goldEarned: 0, buys: 0, rerolls: 0, playTime: 0, cindersTotal: 0, charWins: [], penClears: 0 },
      seen: {},
    };
  };

  Meta.load = function () {
    const pr = E.save.load('vesper', Meta.defaultProgress(), D.saveVersion);
    pr.stats = Object.assign(Meta.defaultProgress().stats, pr.stats || {});
    if (!Array.isArray(pr.stats.charWins)) pr.stats.charWins = [];
    return pr;
  };
  Meta.saveProgress = function (pr) { E.save.write('vesper', pr, D.saveVersion); };

  Meta.unlockedCharacters = function (pr) {
    const out = [];
    for (const c of D.characters) {
      let ok = !c.unlock;
      if (c.unlock && c.unlock.chapter != null) ok = pr.chaptersCleared >= c.unlock.chapter;
      if (c.unlock && c.unlock.win != null) ok = pr.stats.wins >= c.unlock.win;
      if (ok && !pr.unlockedChars.includes(c.id)) pr.unlockedChars.push(c.id);
      if (ok) out.push(c.id);
    }
    return out;
  };

  Meta.metaMods = function (pr) {
    const mods = {};
    for (const node of D.reliquary) {
      const lvl = pr.reliquary[node.id] || 0;
      if (!lvl) continue;
      for (const k in node.mods) mods[k] = (mods[k] || 0) + node.mods[k] * lvl;
    }
    return mods;
  };

  Meta.buyReliquary = function (pr, node) {
    const lvl = pr.reliquary[node.id] || 0;
    if (lvl >= node.max) return false;
    const cost = node.cost + node.step * lvl;
    if (pr.cinders < cost) return false;
    pr.cinders -= cost;
    pr.reliquary[node.id] = lvl + 1;
    Meta.saveProgress(pr);
    return true;
  };

  Meta.findSecret = function (run, id, pr) {
    const progress = pr || (run && run.progress);
    if (!progress) return;
    if (progress.secrets[id]) return;
    progress.secrets[id] = true;
    const sec = D.secrets.find(s => s.id === id);
    if (run) run.toasts.push({ text: 'Secret found: ' + (sec ? sec.name : id), color: 'legendary' });
    Sfx.play('secret', { vol: 0.8 });
    Meta.saveProgress(progress);
    Meta.check(run || { stats: { luck: 0 }, over: true, globalWave: 0 });
  };

  Meta.unlockSecretProgress = function (run, flag) { if (run) run['flag_' + flag] = true; };

  Meta.check = function (run) {
    const pr = (run && run.progress) || (window.Game && Game.progress);
    if (!pr) return;
    const s = pr.stats;
    const val = {
      kills: s.kills, wave: Math.max(pr.bestWave, run && run.globalWave || 0), chapter: pr.chaptersCleared,
      win: s.wins, level: Math.max(pr.bestLevel, run && run.level || 1), gold: run ? run.gold : 0,
      items: run ? run.items.length : 0, weapons: run ? run.weapons.length : 0,
      legendary: run ? (run.items.some(i => i.rarity === 'legendary') ? 1 : 0) : 0,
      merge: Math.max(pr.bestTier || 1, run && run.maxTier || 1), boss: s.bosses,
      bossRun: run ? run.bossesKilled : 0, elite: s.elites, endless: pr.bestEndless,
      chars: pr.unlockedChars.length, nohitWave: run ? run.noHitWaves : 0, nohit5: run ? run.noHitWaves : 0,
      earnedGold: s.goldEarned, buys: s.buys, rerolls: s.rerolls, secret: Object.keys(pr.secrets).length,
      charWins: s.charWins.length, deaths: s.deaths, score: Math.max(pr.bestScore, run && Math.round(run.score) || 0),
      penClear: s.penClears, cinders: s.cindersTotal, playTime: s.playTime,
    };
    for (const a of D.achievements) {
      if (pr.achievements[a.id]) continue;
      if ((val[a.type] || 0) >= a.n) {
        pr.achievements[a.id] = true;
        pr.cinders += a.cinders || 0;
        s.cindersTotal += a.cinders || 0;
        if (run) run.toasts.push({ text: 'Achievement: ' + a.name + ' (+' + a.cinders + ' cinders)', color: 'legendary' });
        Sfx.play('achievement', { vol: 0.7 });
      }
    }
    Meta.saveProgress(pr);
  };

  // ---------------------------------------------------------------- scoring helpers
  Run.scoreOf = function (run) { return Math.round(run.score + run.kills * 10 + run.globalWave * 40 + run.goldEarned * 0.5 + run.level * 25); };
})();

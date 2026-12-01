/*
 * enemies.js — enemy behaviours, boss pattern controller, telegraphs and dynamic hazards.
 * All numbers come from js/data/enemies.js and js/data/bosses.js.
 */
(function () {
  'use strict';
  const D = window.DATA;
  const Art = window.Art;
  const E = window.Engine;
  const Sfx = window.Sfx;
  const World = window.World;
  const Enemies = window.Enemies = {};
  const TAU = Math.PI * 2;

  function angTo(run, e) { return Math.atan2(run.player.y - e.y, run.player.x - e.x); }
  function distToPlayer(run, e) { return Math.hypot(run.player.x - e.x, run.player.y - e.y); }

  function move(run, e, dirX, dirY, speed, dt) {
    const world = run.world;
    const nx = e.x + dirX * speed * dt, ny = e.y + dirY * speed * dt;
    if (!World.blocked(world, nx, e.y, e.r)) e.x = nx;
    if (!World.blocked(world, e.x, ny, e.r)) e.y = ny;
    e.x = Math.max(e.r, Math.min(world.w - e.r, e.x));
    e.y = Math.max(e.r, Math.min(world.h - e.r, e.y));
  }
  function moveTo(run, e, tx, ty, speed, dt) {
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
    move(run, e, dx / d, dy / d, speed, dt);
  }

  function shoot(run, e, angle, speed, dmg, r, color, style) {
    Weapons.enemyShot(run, e.x, e.y - e.r * 0.2, angle, speed, r || 9, dmg * D.config.scaling.projDmg, color || 'danger', style);
  }

  // ---------------------------------------------------------------- update all
  Enemies.update = function (run, dt) {
    const p = run.player;
    // reset shield flags each frame; shielders re-apply
    for (const e of run.enemies) e.shieldT = Math.max(0, (e.shieldT || 0) - dt);
    for (const e of run.enemies) {
      if (e.dead) continue;
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt * 6);
      e.squash = Art.damp(e.squash || 0, 0, 9, dt);
      e.attackCd = Math.max(0, (e.attackCd || 0) - dt);
      if (e.spawn > 0) { e.spawn = Math.max(0, e.spawn - dt * 2.2); continue; }
      if (e.isBoss) { updateBoss(run, e, dt); }
      else { updateEnemy(run, e, dt); }
      // knockback
      if (e.kx || e.ky) {
        if (!World.blocked(run.world, e.x + e.kx * dt, e.y, e.r)) e.x += e.kx * dt;
        if (!World.blocked(run.world, e.x, e.y + e.ky * dt, e.r)) e.y += e.ky * dt;
        const d = Math.exp(-7 * dt); e.kx *= d; e.ky *= d;
        if (Math.abs(e.kx) + Math.abs(e.ky) < 4) { e.kx = e.ky = 0; }
      }
      // contact damage
      if (!e.burrowed && !e.dead) {
        const rr = p.r * 0.85 + e.r * 0.8;
        if (Math.hypot(p.x - e.x, p.y - e.y) < rr && e.attackCd <= 0) {
          e.attackCd = e.isBoss ? 0.7 : 0.85;
          Run.hurtPlayer(run, e.dmg, { source: e.def.name || 'contact', x: e.x, y: e.y, drain: e.def.drain, enemy: e });
          if (e.def.drain && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.def.drain * 2);
        }
      }
    }
    // separation (cheap: only for non-bosses, sorted by cell)
    separate(run, dt);
    updateTelegraphs(run, dt);
  };

  function separate(run, dt) {
    const list = run.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead || a.isBoss) continue;
      for (let j = i + 1; j < Math.min(list.length, i + 26); j++) {
        const b = list[j];
        if (b.dead || b.isBoss) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        const min = (a.r + b.r) * 0.82;
        if (d > 0.001 && d < min) {
          const push = (min - d) * 0.5, nx = dx / d, ny = dy / d;
          if (!World.blocked(run.world, a.x - nx * push, a.y - ny * push, a.r)) { a.x -= nx * push * 0.5; a.y -= ny * push * 0.5; }
          if (!World.blocked(run.world, b.x + nx * push, b.y + ny * push, b.r)) { b.x += nx * push * 0.5; b.y += ny * push * 0.5; }
        }
      }
    }
  }

  // ---------------------------------------------------------------- per-behaviour AI
  function updateEnemy(run, e, dt) {
    const p = run.player, d = distToPlayer(run, e), ang = angTo(run, e);
    const sp = e.speed;
    e.walk = (e.walk || 0) + dt * (0.6 + sp / 420);
    e.aim = { x: Math.cos(ang), y: Math.sin(ang) };
    switch (e.def.ai) {
      case 'chase': move(run, e, Math.cos(ang), Math.sin(ang), sp, dt); break;
      case 'swarm': {
        const wob = Math.sin(e.t * 5 + e.seed) * 0.5;
        move(run, e, Math.cos(ang + wob), Math.sin(ang + wob), sp, dt);
        break;
      }
      case 'tank': move(run, e, Math.cos(ang), Math.sin(ang), sp, dt); break;
      case 'charger': {
        if (e.state === 'dash') {
          e.stateT -= dt; e.squash = -0.15;
          move(run, e, Math.cos(e.chargeAng), Math.sin(e.chargeAng), 900, dt);
          if (e.stateT <= 0) { e.state = 'recover'; e.stateT = 0.7; }
        } else if (e.state === 'tele') {
          e.stateT -= dt;
          e.aim = { x: Math.cos(e.chargeAng), y: Math.sin(e.chargeAng) };
          if (e.stateT <= 0) { e.state = 'dash'; e.stateT = 0.3; Sfx.play('whoosh', { vol: 0.4 }); }
        } else if (e.state === 'recover') {
          e.stateT -= dt;
          if (e.stateT <= 0) e.state = 'idle';
        } else {
          if (d > 300) move(run, e, Math.cos(ang), Math.sin(ang), sp, dt);
          if (d < 460 && e.attackCd <= 0) {
            e.state = 'tele'; e.stateT = 0.62; e.chargeAng = ang; e.attackCd = 1.9;
            e.telegraph = { kind: 'line', x: e.x, y: e.y, angle: ang, len: 420, width: 42, t: 0, dur: 0.62 };
          }
        }
        break;
      }
      case 'shooter': {
        if (d < 330) move(run, e, -Math.cos(ang), -Math.sin(ang), sp * 0.9, dt);
        else if (d > 520) move(run, e, Math.cos(ang), Math.sin(ang), sp * 0.8, dt);
        else move(run, e, Math.cos(ang + Math.PI / 2) * 0.6, Math.sin(ang + Math.PI / 2) * 0.6, sp * 0.5, dt);
        if (e.attackCd <= 0) {
          e.attackCd = 1.7;
          const shots = e.def.count || 1;
          for (let i = 0; i < shots; i++) {
            const a = ang + (i - (shots - 1) / 2) * (e.def.spread || 0);
            shoot(run, e, a, e.def.proj.speed, e.dmg * e.def.proj.dmg, e.def.proj.r, e.def.proj.color);
          }
          Sfx.play('bolt_fire', { vol: 0.28, pitch: 0.8 });
        }
        break;
      }
      case 'spreader': {
        if (d < 300) move(run, e, -Math.cos(ang), -Math.sin(ang), sp * 0.8, dt);
        else if (d > 480) move(run, e, Math.cos(ang), Math.sin(ang), sp * 0.7, dt);
        if (e.attackCd <= 0) {
          e.attackCd = 2.1;
          const n = e.def.count || 5, spread = e.def.spread || 0.75;
          for (let i = 0; i < n; i++) {
            const a = ang + (i - (n - 1) / 2) * (spread / Math.max(1, n - 1)) * 2;
            shoot(run, e, a, e.def.proj.speed, e.dmg * e.def.proj.dmg, e.def.proj.r, e.def.proj.color);
          }
          Sfx.play('bolt_fire', { vol: 0.3, pitch: 0.7 });
        }
        break;
      }
      case 'orbiter': {
        const targetR = 300;
        const radial = (d - targetR) / 120;
        const tang = 1;
        move(run, e, Math.cos(ang) * radial + Math.cos(ang + Math.PI / 2) * tang, Math.sin(ang) * radial + Math.sin(ang + Math.PI / 2) * tang, sp, dt);
        if (e.attackCd <= 0) {
          e.attackCd = 1.5;
          const shots = e.def.count || 1;
          for (let i = 0; i < shots; i++) {
            const a = ang + (i - (shots - 1) / 2) * 0.18;
            shoot(run, e, a, e.def.proj.speed, e.dmg * e.def.proj.dmg, e.def.proj.r, e.def.proj.color);
          }
        }
        break;
      }
      case 'spinner': {
        if (d > 400) move(run, e, Math.cos(ang), Math.sin(ang), sp * 0.7, dt);
        if (e.state === 'wind') {
          e.stateT -= dt;
          if (e.stateT <= 0) {
            e.state = 'idle';
            const n = e.def.count || 8;
            for (let i = 0; i < n; i++) shoot(run, e, i / n * TAU + e.t, e.def.proj.speed, e.dmg * e.def.proj.dmg, e.def.proj.r, e.def.proj.color);
            Sfx.play('nova', { vol: 0.3 });
          }
        } else if (e.attackCd <= 0) {
          e.attackCd = 2.6; e.state = 'wind'; e.stateT = 0.55;
        }
        break;
      }
      case 'splitter': move(run, e, Math.cos(ang), Math.sin(ang), sp, dt); break;
      case 'exploder': {
        if (e.state === 'fuse') {
          e.stateT -= dt; e.squash = 0.2 + Math.sin(e.t * 30) * 0.08;
          if (e.stateT <= 0) {
            Run.explode(run, e.x, e.y, e.def.blast || 90, e.dmg * 1.4, 'danger', null, true);
            e.hp = 0; e.dead = true;
            Run.killEnemy(run, e, 'explode');
          }
        } else {
          move(run, e, Math.cos(ang), Math.sin(ang), sp, dt);
          if (d < 110) { e.state = 'fuse'; e.stateT = 0.55; e.telegraph = { kind: 'circle', x: e.x, y: e.y, r: e.def.blast || 90, t: 0, dur: 0.55, follow: e }; }
        }
        break;
      }
      case 'summoner': {
        if (d < 360) move(run, e, -Math.cos(ang), -Math.sin(ang), sp * 0.8, dt);
        else if (d > 520) move(run, e, Math.cos(ang), Math.sin(ang), sp * 0.7, dt);
        e.summonT = (e.summonT || e.def.summonCd || 3) - dt;
        if (e.summonT <= 0) {
          e.summonT = e.def.summonCd || 3;
          for (let i = 0; i < (e.def.summonCount || 2); i++) {
            const a = run.rng() * TAU, rr = 40 + run.rng() * 60;
            Run.spawnEnemy(run, e.def.summon || 'ratling', { x: e.x + Math.cos(a) * rr, y: e.y + Math.sin(a) * rr, noElite: true });
          }
          run.effects.push({ kind: 'ring', x: e.x, y: e.y, r0: 20, r1: 100, life: 0.4, t: 0, color: 'enemy2', width: 6 });
          Sfx.play('summon', { vol: 0.35 });
        }
        break;
      }
      case 'shielder': {
        move(run, e, Math.cos(ang), Math.sin(ang), sp, dt);
        for (const o of run.enemies) {
          if (o !== e && !o.dead && Math.hypot(o.x - e.x, o.y - e.y) < 240) o.shieldT = 0.12;
        }
        break;
      }
      case 'teleporter': {
        e.blinkT = (e.blinkT || 2.4) - dt;
        if (e.blinkT <= 0) {
          e.blinkT = 3.0;
          const pt = World.pointNear(run.world, p.x, p.y, 130, 240, run.rng, e.r);
          run.effects.push({ kind: 'flares', x: e.x, y: e.y });
          E.particles.spawn(e.x, e.y, { n: 8, color: ['enemy2', 'ink'], speed: 220, life: 0.4, size: 10 });
          e.x = pt.x; e.y = pt.y;
          E.particles.spawn(e.x, e.y, { n: 8, color: ['enemy2', 'paper'], speed: 220, life: 0.4, size: 10 });
        } else {
          move(run, e, Math.cos(ang), Math.sin(ang), sp, dt);
        }
        break;
      }
      case 'weaver': {
        const wob = Math.sin(e.t * 3.2 + e.seed) * 0.9;
        move(run, e, Math.cos(ang + wob), Math.sin(ang + wob), sp, dt);
        break;
      }
      case 'burrower': {
        if (e.state === 'burrow') {
          e.burrowed = true;
          e.stateT -= dt;
          moveTo(run, e, p.x, p.y, sp * 1.5, dt);
          if (e.stateT <= 0) {
            e.state = 'emerge'; e.stateT = 0.45; e.burrowed = false;
            e.telegraph = { kind: 'circle', x: e.x, y: e.y, r: 80, t: 0, dur: 0.45, follow: null };
            Sfx.play('spawn', { vol: 0.4 });
          }
        } else if (e.state === 'emerge') {
          e.stateT -= dt;
          if (e.stateT <= 0) { e.state = 'idle'; e.attackCd = 1.4; }
        } else {
          move(run, e, Math.cos(ang), Math.sin(ang), sp, dt);
          e.burrowT = (e.burrowT || 3.6) - dt;
          if (e.burrowT <= 0) { e.burrowT = 4.2; e.state = 'burrow'; e.stateT = 1.1; }
        }
        break;
      }
      case 'healer': {
        if (d < 420) move(run, e, -Math.cos(ang), -Math.sin(ang), sp * 0.8, dt);
        else move(run, e, Math.cos(ang), Math.sin(ang), sp * 0.6, dt);
        e.healT = (e.healT || 0) - dt;
        if (e.healT <= 0) {
          e.healT = 0.6;
          for (const o of run.enemies) {
            if (o === e || o.dead) continue;
            if (Math.hypot(o.x - e.x, o.y - e.y) < 220 && o.hp < o.maxHp) {
              o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.05);
              run.effects.push({ kind: 'ring', x: o.x, y: o.y, r0: 6, r1: 26, life: 0.25, t: 0, color: 'heal', width: 3 });
            }
          }
        }
        break;
      }
      case 'sniper': {
        if (d < 460) move(run, e, -Math.cos(ang), -Math.sin(ang), sp * 0.8, dt);
        else if (d > 760) move(run, e, Math.cos(ang), Math.sin(ang), sp * 0.6, dt);
        if (e.state === 'aim') {
          e.stateT -= dt;
          if (e.stateT <= 0) {
            e.state = 'idle';
            shoot(run, e, e.lockAng, e.def.proj.speed, e.dmg * 1.1, e.def.proj.r, e.def.proj.color, 'nail');
            Sfx.play('beam', { vol: 0.35 });
          }
        } else if (e.attackCd <= 0) {
          e.attackCd = 2.3; e.state = 'aim'; e.stateT = e.def.beamTime || 0.8; e.lockAng = ang;
        }
        break;
      }
      case 'turret': {
        if (e.attackCd <= 0) {
          e.attackCd = 2.1;
          const n = e.def.count || 3;
          for (let i = 0; i < n; i++) {
            E.after(0.12 * i, () => {
              if (e.dead || run.over) return;
              const a = Math.atan2(run.player.y - e.y, run.player.x - e.x);
              shoot(run, e, a, e.def.proj.speed, e.dmg * e.def.proj.dmg, e.def.proj.r, e.def.proj.color);
            });
          }
        }
        break;
      }
      case 'leaper': {
        if (e.state === 'air') {
          e.stateT -= dt; e.z = Math.sin(Math.max(0, e.stateT / 0.5) * Math.PI) * 70;
          moveTo(run, e, e.landX, e.landY, 520, dt);
          if (e.stateT <= 0) { e.state = 'idle'; e.z = 0; E.particles.spawn(e.x, e.y, { n: 10, color: ['enemy', 'ink'], speed: 260, life: 0.35, size: 9 }); }
        } else {
          if (d > 260) move(run, e, Math.cos(ang), Math.sin(ang), sp, dt);
          if (e.attackCd <= 0 && d < 520) {
            e.attackCd = 2.0;
            const pt = World.pointNear(run.world, p.x, p.y, 0, 60, run.rng, e.r);
            e.landX = pt.x; e.landY = pt.y; e.state = 'air'; e.stateT = 0.5;
            e.telegraph = { kind: 'circle', x: pt.x, y: pt.y, r: 64, t: 0, dur: 0.5, follow: null };
          }
        }
        break;
      }
      case 'drainer': move(run, e, Math.cos(ang), Math.sin(ang), sp, dt); break;
      case 'caster': {
        if (d < 360) move(run, e, -Math.cos(ang), -Math.sin(ang), sp * 0.7, dt);
        else if (d > 560) move(run, e, Math.cos(ang), Math.sin(ang), sp * 0.6, dt);
        e.castT = (e.castT || 2.5) - dt;
        if (e.castT <= 0) {
          e.castT = 3.0;
          const pt = { x: p.x + p.vx * 0.25, y: p.y + p.vy * 0.25 };
          run.hazards.push({ kind: 'fire', x: pt.x, y: pt.y, r: 92, dps: 9, t: 0, life: 6.5 });
          Sfx.play('spawn', { vol: 0.3 });
        }
        break;
      }
      default: move(run, e, Math.cos(ang), Math.sin(ang), sp, dt);
    }
    // ranged snipers draw their aim line
    if (e.state === 'aim') e.aimLine = { angle: e.lockAng, len: 720, width: 30, k: 1 - e.stateT / (e.def.beamTime || 0.8) };
  }

  // ---------------------------------------------------------------- boss
  function updateBoss(run, b, dt) {
    const p = run.player;
    const hpFrac = b.hp / b.maxHp;
    const phase = hpFrac > 0.62 ? 1 : hpFrac > 0.3 ? 2 : 3;
    if (phase > b.phase) {
      b.phase = phase;
      run.bossPhaseFlash = 1.6;
      Sfx.play('boss_roar', { vol: 0.6 });
      E.shake(0.5);
      run.effects.push({ kind: 'ring', x: b.x, y: b.y, r0: 40, r1: 420, life: 0.7, t: 0, color: 'danger', width: 12 });
    }
    const d = distToPlayer(run, b);
    const ang = angTo(run, b);
    b.walk = (b.walk || 0) + dt * 0.8;

    if (b.state === 'tele') {
      b.stateT -= dt;
      if (b.stateT <= 0) { b.state = 'exec'; execPattern(run, b, b.pattern); }
      return;
    }
    if (b.state === 'chan') {
      b.stateT -= dt;
      channelPattern(run, b, b.pattern, dt);
      if (b.stateT <= 0) { b.state = 'idle'; b.stateCd = b.pattern.cd * 0.85; }
      return;
    }
    if (b.state === 'exec') {
      b.stateT -= dt;
      if (b.stateT <= 0) { b.state = 'idle'; b.stateCd = (b.pattern.cd || 2) * 0.85; }
      return;
    }
    if (b.state === 'recover') {
      b.stateT -= dt;
      if (b.stateT <= 0) { b.state = 'idle'; b.stateCd = b.pattern.cd; }
      return;
    }
    if (b.state === 'dash') {
      b.stateT -= dt;
      move(run, b, Math.cos(b.chargeAng || 0), Math.sin(b.chargeAng || 0), 760, dt);
      if (Math.random() < 0.5) E.particles.spawn(b.x, b.y + b.r * 0.5, { n: 2, color: ['danger', 'ember'], speed: 120, life: 0.35, size: 10 });
      if (b.stateT <= 0) { b.state = 'recover'; b.stateT = 0.9; }
      return;
    }
    // idle: drift toward a good range
    const want = 380;
    if (d > want + 80) move(run, b, Math.cos(ang), Math.sin(ang), b.speed, dt);
    else if (d < want - 100) move(run, b, -Math.cos(ang), -Math.sin(ang), b.speed * 0.7, dt);
    else move(run, b, Math.cos(ang + Math.PI / 2) * Math.sign(Math.sin(b.t * 0.4)), Math.sin(ang + Math.PI / 2) * Math.sign(Math.sin(b.t * 0.4)), b.speed * 0.55, dt);

    b.stateCd = (b.stateCd || 1.2) - dt;
    if (b.stateCd <= 0) {
      const avail = b.patterns.filter(pt => (pt.phase || 1) <= phase);
      b.pattern = avail[b.patternIdx % avail.length];
      b.patternIdx++;
      if (b.pattern.tele != null && b.pattern.tele > 0) {
        b.state = 'tele'; b.stateT = b.pattern.tele;
      } else {
        b.state = 'exec'; b.stateT = 0.01;
      }
      b.lockAng = ang;
    }
  }

  function execPattern(run, b, pt) {
    const p = run.player;
    const ang = Math.atan2(p.y - b.y, p.x - b.x);
    const dmg = b.dmg * (pt.dmg || 1);
    switch (pt.kind) {
      case 'ring': {
        for (let i = 0; i < pt.n; i++) shoot(run, b, i / pt.n * TAU + b.t * 0.3, pt.speed, dmg, 11, b.def.color);
        Sfx.play('boss_beam', { vol: 0.45 });
        break;
      }
      case 'aimed': {
        for (let i = 0; i < pt.n; i++) {
          const a = ang + (i - (pt.n - 1) / 2) * pt.spread / Math.max(1, pt.n - 1) * 2;
          shoot(run, b, a, pt.speed, dmg, 10, 'danger');
        }
        Sfx.play('bolt_fire', { vol: 0.4, pitch: 0.7 });
        break;
      }
      case 'spiral': {
        b.state = 'chan'; b.stateT = pt.dur; b.spiralA = ang; b.spiralT = 0;
        Sfx.play('boss_beam', { vol: 0.5 });
        break;
      }
      case 'slam': {
        for (let i = 0; i < (pt.count || 1); i++) {
          const pt2 = i === 0 ? { x: p.x, y: p.y } : World.pointNear(run.world, p.x, p.y, 120, 380, run.rng, 40);
          run.telegraphs.push({ kind: 'circle', x: pt2.x, y: pt2.y, r: pt.blast, t: 0, dur: 0.55, dmg: b.dmg * 1.2, color: 'danger', boss: b });
        }
        break;
      }
      case 'summon': {
        for (let i = 0; i < pt.count; i++) {
          const a = i / pt.count * TAU + b.t;
          Run.spawnEnemy(run, pt.mob, { x: b.x + Math.cos(a) * 130, y: b.y + Math.sin(a) * 130, noElite: true });
        }
        Sfx.play('summon', { vol: 0.5 });
        break;
      }
      case 'beam': {
        b.state = 'chan'; b.stateT = 1.0; b.beamA = ang; b.beamSweep = pt.sweep || 0; b.beamLen = pt.len; b.beamWidth = pt.width;
        run.telegraphs.push({ kind: 'line', x: b.x, y: b.y, angle: ang, len: pt.len, width: pt.width, t: 0, dur: 0.5, color: 'danger', boss: b, follow: b, sweep: (pt.sweep || 0) * 0.5 });
        Sfx.play('boss_beam', { vol: 0.5 });
        break;
      }
      case 'charge': {
        b.state = 'dash'; b.stateT = pt.dur; b.chargeAng = ang;
        run.telegraphs.push({ kind: 'line', x: b.x, y: b.y, angle: ang, len: 520, width: b.r * 1.6, t: 0, dur: 0.01, color: 'danger', boss: null });
        Sfx.play('boss_slam', { vol: 0.5 });
        break;
      }
      case 'pull': {
        b.state = 'chan'; b.stateT = pt.dur; b.pullStrength = pt.strength;
        Sfx.play('roar', { vol: 0.4 });
        break;
      }
      case 'sweep': {
        run.effects.push({ kind: 'arc', x: b.x, y: b.y, angle: ang, arc: pt.arc, range: pt.range, life: 0.3, t: 0, color: 'danger' });
        if (distToPlayer(run, b) < pt.range) Run.hurtPlayer(run, dmg, { source: b.def.name, x: b.x, y: b.y });
        break;
      }
      case 'teleport': {
        const ptn = World.pointNear(run.world, p.x, p.y, 180, 300, run.rng, b.r);
        E.particles.spawn(b.x, b.y, { n: 16, color: ['enemy2', 'ink'], speed: 300, life: 0.5, size: 12 });
        b.x = ptn.x; b.y = ptn.y;
        E.particles.spawn(b.x, b.y, { n: 16, color: ['enemy2', 'paper'], speed: 300, life: 0.5, size: 12 });
        Sfx.play('whoosh', { vol: 0.5 });
        break;
      }
      default: break;
    }
  }

  function channelPattern(run, b, pt, dt) {
    const p = run.player;
    if (pt.kind === 'spiral') {
      b.spiralT = (b.spiralT || 0) - dt;
      b.spiralA = (b.spiralA || 0) + dt * 3.2;
      while (b.spiralT <= 0) {
        b.spiralT += 0.075;
        shoot(run, b, b.spiralA, pt.speed, b.dmg * (pt.dmg || 0.9), 10, b.def.color);
        shoot(run, b, b.spiralA + Math.PI, pt.speed, b.dmg * (pt.dmg || 0.9), 10, b.def.color);
      }
    } else if (pt.kind === 'beam') {
      const k = 1 - b.stateT / 1.0;
      b.beamA += (b.beamSweep || 0) * dt * (k > 0.15 ? 1 : 0);
      if (k > 0.12) {
        for (const e of [p]) {
          if (Weapons.distToSegment(e.x, e.y, b.x, b.y, b.x + Math.cos(b.beamA) * b.beamLen, b.y + Math.sin(b.beamA) * b.beamLen) < b.beamWidth / 2 + e.r) {
            Run.hurtPlayer(run, b.dmg * 0.45, { source: b.def.name, x: e.x, y: e.y, ignoreInv: false });
          }
        }
        if (Math.random() < 0.5) E.particles.spawn(b.x + Math.cos(b.beamA) * 300, b.y + Math.sin(b.beamA) * 300, { n: 2, color: ['danger', 'ember'], speed: 120, life: 0.4, size: 8 });
      }
    } else if (pt.kind === 'pull') {
      const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1;
      const force = (b.pullStrength || 400);
      if (d > 80) {
        if (!World.blocked(run.world, p.x + dx / d * force * dt, p.y, p.r)) p.x += dx / d * force * dt;
        if (!World.blocked(run.world, p.x, p.y + dy / d * force * dt, p.r)) p.y += dy / d * force * dt;
      }
      if (Math.random() < 0.6) E.particles.spawn(p.x + (Math.random() - 0.5) * 300, p.y + (Math.random() - 0.5) * 300, { n: 1, color: 'danger', speed: 0, life: 0.5, size: 5 });
    } else if (b.state === 'dash') {
      move(run, b, Math.cos(b.chargeAng), Math.sin(b.chargeAng), 760, dt);
    }
  }

  // ---------------------------------------------------------------- telegraphs
  function updateTelegraphs(run, dt) {
    const p = run.player;
    for (let i = run.telegraphs.length - 1; i >= 0; i--) {
      const tg = run.telegraphs[i];
      tg.t += dt;
      if (tg.follow && tg.kind === 'circle') { tg.x = tg.follow.x; tg.y = tg.follow.y; }
      if (tg.kind === 'line' && tg.boss && tg.follow) { tg.x = tg.boss.x; tg.y = tg.boss.y; tg.angle = tg.boss.beamA != null ? tg.boss.beamA : tg.angle; }
      if (tg.t >= tg.dur) {
        if (tg.kind === 'circle') {
          const d = Math.hypot(p.x - tg.x, p.y - tg.y);
          if (d < tg.r + p.r) Run.hurtPlayer(run, tg.dmg, { source: tg.boss ? tg.boss.def.name : 'blast', x: tg.x, y: tg.y });
          run.effects.push({ kind: 'ring', x: tg.x, y: tg.y, r0: tg.r * 0.2, r1: tg.r, life: 0.3, t: 0, color: 'danger', width: 12 });
          E.particles.spawn(tg.x, tg.y, { n: 14, color: ['danger', 'ember', 'ink'], speed: 340, life: 0.45, size: 12 });
          Sfx.play('boss_slam', { vol: 0.35 });
          E.shake(0.22);
        }
        run.telegraphs.splice(i, 1);
      }
    }
    // dynamic hazards (fire sigils)
    for (let i = run.hazards.length - 1; i >= 0; i--) {
      const h = run.hazards[i];
      h.t += dt;
      if (h.t > h.life) { run.hazards.splice(i, 1); continue; }
      if (Math.hypot(p.x - h.x, p.y - h.y) < h.r + p.r * 0.6) Run.hurtPlayer(run, h.dps * dt, { source: 'burning ground', tick: true });
    }
  }

  /** Direct-damage line for a boss beam (used by the renderer to telegraph). */
  Enemies.drawTelegraphs = function (ctx, run) {
    for (const tg of run.telegraphs) {
      const k = Math.min(1, tg.t / tg.dur);
      if (tg.kind === 'circle') {
        Art.telegraph(ctx, tg.x, tg.y, 'circle', { r: tg.r }, k, tg.color || 'danger');
      } else if (tg.kind === 'line') {
        Art.telegraph(ctx, tg.x, tg.y, 'line', { len: tg.len, width: tg.width, angle: tg.angle }, k, tg.color || 'danger');
      }
    }
    for (const e of run.enemies) {
      if (e.dead) continue;
      if (e.telegraph) Art.telegraph(ctx, e.telegraph.x, e.telegraph.y, e.telegraph.kind, { r: e.telegraph.r, len: e.telegraph.len, width: e.telegraph.width, angle: e.telegraph.angle }, Math.min(1, e.telegraph.t / e.telegraph.dur), 'danger');
      if (e.aimLine) {
        ctx.save(); ctx.globalAlpha = 0.25 + e.aimLine.k * 0.45;
        Art.telegraph(ctx, e.x, e.y, 'line', { len: e.aimLine.len, width: e.aimLine.width, angle: e.aimLine.angle }, e.aimLine.k, 'danger');
        ctx.restore();
      }
    }
  };

  /** Draw the fire hazard zones (they are dynamic, so not part of world.drawHazards). */
  Enemies.drawHazards = function (ctx, run) {
    for (const h of run.hazards) {
      const k = h.t / h.life;
      ctx.save();
      ctx.globalAlpha = 0.55 * (1 - Math.max(0, k - 0.8) * 5);
      ctx.fillStyle = Art.alpha('ember', 0.20);
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = Art.alpha('danger', 0.55); ctx.lineWidth = 3; ctx.setLineDash([14, 12]);
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r - 4, run.t, run.t + TAU); ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * TAU + run.t * 0.6;
        const fx = h.x + Math.cos(a) * h.r * 0.55, fy = h.y + Math.sin(a) * h.r * 0.55;
        Art.glow(ctx, fx, fy, 30, 'ember', 0.22);
        Art.sticker(ctx, Art.shape.blob(12, i + 2, 0.3, 6), fx, fy - 6, { fill: 'ember', r: 12, shadow: false, outline: false });
      }
      ctx.restore();
    }
  };
})();

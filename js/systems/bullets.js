/*
 * bullets.js — weapon firing, projectiles, orbits, summons, mines and combat effects.
 * Runs against the run object from run.js (Run.* helpers).
 */
(function () {
  'use strict';
  const D = window.DATA;
  const Art = window.Art;
  const Sfx = window.Sfx;
  const E = window.Engine;
  const W = window.Weapons = {};
  const TAU = Math.PI * 2;

  W.SOUND = {
    melee: 'melee_swing', bolt: 'bolt_fire', spread: 'bolt_fire', aura: 'aura', chain: 'chain',
    lob: 'lob', beam: 'beam', boomerang: 'boomerang', mine: 'mine', nova: 'nova', summon: 'summon',
  };

  function aimAngle(run) {
    const p = run.player;
    const t = Run.nearestEnemy(run, p.x, p.y, 900);
    if (t) return Math.atan2(t.y - p.y, t.x - p.x);
    if (Math.hypot(p.vx, p.vy) > 12) return Math.atan2(p.vy, p.vx);
    return p.facing < 0 ? Math.PI : 0;
  }

  function targetFor(run, w) {
    const p = run.player;
    const reach = w.kind === 'beam' ? w.length : w.kind === 'aura' || w.kind === 'nova' ? (w.radius || w.blast) : w.kind === 'melee' ? w.range : w.kind === 'orbit' || w.kind === 'summon' ? 620 : Math.max(520, (w.travel || 0) + 200);
    return Run.nearestEnemy(run, p.x, p.y, reach * run.stats.area);
  }

  // ---------------------------------------------------------------- firing
  W.updateWeapons = function (run, dt) {
    const p = run.player, s = run.stats;
    for (const wi of run.weapons) {
      const w = wi.def;
      wi.cdT -= dt;
      if (w.kind === 'orbit' || w.kind === 'summon') continue;   // handled by their own systems
      if (wi.cdT > 0) continue;
      const target = targetFor(run, w);
      if (!target) continue;
      const ang = Math.atan2(target.y - p.y, target.x - p.x);
      fire(run, wi, target, ang);
      wi.cdT = Math.max(0.05, w.cd / s.attackSpeed);
    }
    updateOrbits(run, dt);
    updateSummons(run, dt);
    updateBullets(run, dt);
  };

  function tierMult(w) { const t = (w && w.tier) || 1; return Math.pow(D.weaponTier.dmg, t - 1); }

  function fire(run, wi, target, ang) {
    const w = wi.def, p = run.player, s = run.stats;
    const dmg = w.dmg * tierMult(w) * s.damage;
    const area = s.area;
    const sound = W.SOUND[w.kind] || 'bolt_fire';
    Sfx.play(sound, { vol: 0.55, pan: (p.x - 1600) / 1600 });

    switch (w.kind) {
      case 'melee': {
        const range = w.range * area;
        run.effects.push({ kind: 'arc', x: p.x, y: p.y, angle: ang, arc: w.arc, range, life: 0.2, t: 0, color: w.tint });
        for (const e of run.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d > range + e.r) continue;
          let da = Math.atan2(e.y - p.y, e.x - p.x) - ang;
          while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
          if (Math.abs(da) > w.arc / 2 + 0.15) continue;
          Run.hitEnemy(run, e, dmg, { knock: w.knock, angle: ang, color: w.tint, source: w });
        }
        break;
      }
      case 'bolt': {
        addBullet(run, {
          kind: 'player', x: p.x, y: p.y, angle: ang, speed: w.speed * s.projSpeed,
          r: 10, dmg, pierce: (w.pierce || 0) + s.pierce, life: w.life || 1.1,
          color: w.tint, style: w.id === 'nail_spitter' ? 'nail' : 'orb', weapon: w,
        });
        break;
      }
      case 'spread': {
        for (let i = 0; i < w.count; i++) {
          const a = ang + (i - (w.count - 1) / 2) * (w.spread / Math.max(1, w.count - 1)) * 2;
          addBullet(run, {
            kind: 'player', x: p.x, y: p.y, angle: a, speed: w.speed * s.projSpeed,
            r: 9, dmg, pierce: s.pierce, life: w.life || 0.9,
            color: w.tint, style: 'orb', weapon: w,
          });
        }
        break;
      }
      case 'aura': {
        const radius = w.radius * area;
        run.effects.push({ kind: 'ring', x: p.x, y: p.y, r0: radius * 0.3, r1: radius, life: 0.35, t: 0, color: w.tint, width: 10 });
        for (const e of run.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) > radius + e.r) continue;
          Run.hitEnemy(run, e, dmg, { knock: 120, angle: Math.atan2(e.y - p.y, e.x - p.x), color: w.tint, source: w });
        }
        break;
      }
      case 'chain': {
        const hit = new Set();
        let cur = target;
        let mul = 1;
        for (let j = 0; j <= (w.jumps || 2); j++) {
          if (!cur || hit.has(cur.id)) break;
          hit.add(cur.id);
          run.effects.push({ kind: 'chain', x: p.x, y: p.y, x2: cur.x, y2: cur.y, life: 0.18, t: 0, color: w.tint });
          Run.hitEnemy(run, cur, dmg * mul, { knock: 90, angle: ang, color: w.tint, source: w });
          mul *= 0.85;
          let best = null, bd = (w.chainRange || 260) * area;
          for (const e of run.enemies) {
            if (e.dead || hit.has(e.id)) continue;
            const d = Math.hypot(e.x - cur.x, e.y - cur.y);
            if (d < bd) { bd = d; best = e; }
          }
          cur = best;
        }
        break;
      }
      case 'lob': {
        const ball = {
          kind: 'lob', x: p.x, y: p.y, sx: p.x, sy: p.y, tx: target.x, ty: target.y,
          t: 0, dur: w.delay || 0.5, blast: (w.blast || 100) * area, dmg, color: w.tint, r: 13, weapon: w,
        };
        run.bullets.push(ball);
        break;
      }
      case 'beam': {
        const len = w.length * area, width = w.width;
        run.effects.push({ kind: 'beam', x: p.x, y: p.y, angle: ang, len, width, life: 0.2, t: 0, color: w.tint });
        for (const e of run.enemies) {
          if (e.dead) continue;
          if (distToSegment(e.x, e.y, p.x, p.y, p.x + Math.cos(ang) * len, p.y + Math.sin(ang) * len) < width / 2 + e.r) {
            Run.hitEnemy(run, e, dmg, { knock: 140, angle: ang, color: w.tint, source: w });
          }
        }
        break;
      }
      case 'boomerang': {
        addBullet(run, {
          kind: 'boomerang', x: p.x, y: p.y, angle: ang, speed: w.speed * s.projSpeed,
          r: 15, dmg, pierce: 999, life: 2.2, color: w.tint, style: 'shard', weapon: w,
          travel: w.travel * area, dist: 0, back: false,
        });
        break;
      }
      case 'mine': {
        run.mines.push({ x: p.x + Math.cos(ang) * 30, y: p.y + Math.sin(ang) * 30, t: 0, armed: false, blast: (w.blast || 100) * area, dmg, color: w.tint, weapon: w });
        break;
      }
      case 'nova': {
        run.bullets.push({
          kind: 'nova', x: p.x, y: p.y, r: 20, maxR: (w.blast || 220) * area, dmg, life: 0.55, t: 0,
          color: w.tint, hit: new Set(), weapon: w,
        });
        break;
      }
      default: break;
    }
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
  }
  W.distToSegment = distToSegment;

  // ---------------------------------------------------------------- bullets
  W.addBullet = addBullet;
  function addBullet(run, o) {
    if (run.bullets.length > 620) return;
    const b = Object.assign({ t: 0, pierce: 0, hit: null, spin: 0 }, o);
    b.vx = Math.cos(b.angle) * b.speed;
    b.vy = Math.sin(b.angle) * b.speed;
    run.bullets.push(b);
    return b;
  }
  W.enemyShot = function (run, x, y, angle, speed, r, dmg, color, style) {
    if (run.bullets.length > 620) return;
    run.bullets.push({
      kind: 'enemy', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      r: r || 9, dmg: dmg, life: 5, t: 0, color: color || 'danger', style: style || 'orb',
    });
  };

  function updateBullets(run, dt) {
    const p = run.player, s = run.stats, world = run.world;
    for (let i = run.bullets.length - 1; i >= 0; i--) {
      const b = run.bullets[i];
      b.t += dt; b.spin += dt * 12;
      // ------------------------------------------------------------ lob
      if (b.kind === 'lob') {
        if (b.t >= b.dur) {
          const tx = b.tx, ty = b.ty;
          Run.explode(run, tx, ty, b.blast, b.dmg, b.color, b.weapon);
          run.bullets.splice(i, 1);
        }
        continue;
      }
      // ------------------------------------------------------------ nova
      if (b.kind === 'nova') {
        const k = Math.min(1, b.t / b.life);
        b.r = b.maxR * Art.ease.outCubic(k);
        for (const e of run.enemies) {
          if (e.dead || b.hit.has(e.id)) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) < b.r + e.r) {
            b.hit.add(e.id);
            Run.hitEnemy(run, e, b.dmg, { knock: 200, angle: Math.atan2(e.y - b.y, e.x - b.x), color: b.color, source: b.weapon });
          }
        }
        if (k >= 1) run.bullets.splice(i, 1);
        continue;
      }
      // ------------------------------------------------------------ boomerang
      if (b.kind === 'boomerang') {
        const sp = Math.hypot(b.vx, b.vy) || 1;
        if (!b.back) {
          b.dist += sp * dt;
          if (b.dist >= b.travel) b.back = true;
        }
        if (b.back) {
          const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1;
          b.vx = dx / d * sp; b.vy = dy / d * sp;
          if (d < 30) { run.bullets.splice(i, 1); continue; }
        }
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.life -= dt;
        if (b.life <= 0) { run.bullets.splice(i, 1); continue; }
        hitEnemies(run, b, false);
        continue;
      }
      // ------------------------------------------------------------ normal movement
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.y < 0 || b.x > world.w || b.y > world.h) { run.bullets.splice(i, 1); continue; }
      if (World.lineBlocked(world, b.x - b.vx * dt, b.y - b.vy * dt, b.x, b.y)) {
        E.particles.spawn(b.x, b.y, { n: 4, color: [b.color || 'paper', 'ink'], speed: 160, life: 0.25, size: 6 });
        run.bullets.splice(i, 1); continue;
      }
      if (b.kind === 'enemy') {
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < p.r * 0.82 + b.r) {
          Run.hurtPlayer(run, b.dmg, { source: 'bolt', x: b.x, y: b.y });
          run.bullets.splice(i, 1);
        }
      } else {
        if (hitEnemies(run, b, false)) run.bullets.splice(i, 1);
      }
    }

    // mines
    for (let i = run.mines.length - 1; i >= 0; i--) {
      const m = run.mines[i];
      m.t += dt;
      if (!m.armed && m.t > 0.45) m.armed = true;
      if (!m.armed) continue;
      let boom = m.t > 9;
      if (!boom) for (const e of run.enemies) { if (!e.dead && Math.hypot(e.x - m.x, e.y - m.y) < 52 + e.r) { boom = true; break; } }
      if (boom) {
        Run.explode(run, m.x, m.y, m.blast, m.dmg, m.color, m.weapon);
        run.mines.splice(i, 1);
      }
    }
  }
  W.updateBullets = updateBullets;

  /** Damage every enemy overlapping bullet b. Returns true when the bullet is spent. */
  function hitEnemies(run, b) {
    if (!b.hit) b.hit = new Set();
    for (const e of run.enemies) {
      if (e.dead || b.hit.has(e.id)) continue;
      if (Math.hypot(e.x - b.x, e.y - b.y) > b.r + e.r) continue;
      b.hit.add(e.id);
      Run.hitEnemy(run, e, b.dmg, { knock: 180, angle: Math.atan2(e.y - b.y, e.x - b.x), color: b.color, source: b.weapon });
      if (b.pierce <= 0) return true;
      b.pierce--;
    }
    return false;
  }

  // ---------------------------------------------------------------- orbits
  function updateOrbits(run, dt) {
    const p = run.player, s = run.stats;
    run.orbits.length = 0;
    let wi = 0;
    for (const w of run.weapons) {
      if (w.def.kind !== 'orbit') { wi++; continue; }
      const def = w.def;
      const count = def.count || 1;
      const radius = def.radius * s.area;
      for (let i = 0; i < count; i++) {
        const ang = run.t * 2.4 + wi * 0.7 + i / count * TAU;
        const ox = p.x + Math.cos(ang) * radius;
        const oy = p.y + Math.sin(ang) * radius * 0.92;
        run.orbits.push({ x: ox, y: oy, r: def.size || 16, color: def.tint, def, ang });
        w.cdT -= dt;
        if (w.cdT > 0) continue;
        let hitAny = false;
        for (const e of run.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - ox, e.y - oy) > (def.size || 16) + e.r) continue;
          Run.hitEnemy(run, e, def.dmg * tierMult(def) * s.damage, { knock: 260, angle: ang, color: def.tint, source: def });
          hitAny = true;
        }
        if (hitAny) w.cdT = Math.max(0.08, def.cd / s.attackSpeed);
      }
      wi++;
    }
  }

  // ---------------------------------------------------------------- summons
  function updateSummons(run, dt) {
    const p = run.player, s = run.stats;
    // rebuild the desired wisp list from weapons + character passive
    const want = [];
    let wi = 0;
    for (const w of run.weapons) {
      if (w.def.kind === 'summon') want.push({ def: w.def, idx: want.length });
      wi++;
    }
    if (run.char.passive === 'wisp_start') want.push({ def: D.weaponById.soul_lantern, idx: 99, bonus: true });
    while (run.wisps.length < want.length) {
      const info = want[run.wisps.length];
      run.wisps.push({ x: p.x, y: p.y, t: Math.random() * 3, cdT: 0.4, def: info.def, seed: run.wisps.length * 2.1, bonus: info.bonus });
    }
    if (run.wisps.length > want.length) run.wisps.length = want.length;
    const n = Math.max(1, run.wisps.length);
    run.wisps.forEach((wsp, i) => {
      const ang = -Math.PI / 2 + i / n * TAU + Math.sin(run.t * 0.6 + i) * 0.25;
      const tx = p.x + Math.cos(ang) * 88, ty = p.y + Math.sin(ang) * 74;
      wsp.x = Art.damp(wsp.x, tx, 9, dt);
      wsp.y = Art.damp(wsp.y, ty, 9, dt);
      wsp.t += dt;
      wsp.cdT -= dt;
      if (wsp.cdT > 0) return;
      const target = Run.nearestEnemy(run, wsp.x, wsp.y, 620);
      if (!target) return;
      const a = Math.atan2(target.y - wsp.y, target.x - wsp.x);
      const dmg = wsp.def.dmg * s.damage * (wsp.bonus ? 1 : 1);
      addBullet(run, {
        kind: 'player', x: wsp.x, y: wsp.y, angle: a, speed: (wsp.def.speed || 760) * s.projSpeed,
        r: 8, dmg, pierce: s.pierce, life: 1.2, color: 'ally', style: 'orb', weapon: wsp.def,
      });
      wsp.cdT = Math.max(0.15, wsp.def.cd / s.attackSpeed);
      Sfx.play('summon', { vol: 0.3 });
    });
  }

  // ---------------------------------------------------------------- targeting helper used by enemies
  W.nearest = function (run, x, y, maxDist, filter) {
    let best = null, bd = maxDist;
    for (const e of run.enemies) {
      if (e.dead || (filter && !filter(e))) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  };

  W.draw = function (ctx, run) {
    for (const o of run.orbits) {
      Sprites.orb(ctx, o.x, o.y, o.r, o.color || 'gold', run.t, o.ang * 2);
    }
    for (const w of run.wisps) Sprites.wisp(ctx, w, run.t);
    for (const b of run.bullets) {
      if (b.kind === 'lob') {
        const k = Math.min(1, b.t / b.dur);
        const x = Art.lerp(b.sx, b.tx, k), y = Art.lerp(b.sy, b.ty, k) - Math.sin(k * Math.PI) * 90;
        ctx.save(); ctx.globalAlpha = 0.5;
        ctx.strokeStyle = Art.col(b.color || 'danger'); ctx.lineWidth = 2; ctx.setLineDash([6, 10]);
        ctx.beginPath(); ctx.arc(b.tx, b.ty, b.blast * (0.4 + k * 0.6), 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
        Art.glow(ctx, x, y, 30, b.color || 'danger', 0.35);
        Art.sticker(ctx, Art.shape.circle(b.r), x, y, { fill: b.color || 'danger', r: b.r, shadow: false });
      } else if (b.kind === 'nova') {
        ctx.save(); ctx.globalAlpha = 0.8 * (1 - b.t / b.life);
        ctx.strokeStyle = Art.col(b.color || 'pickup'); ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
        ctx.restore();
      } else {
        Sprites.bullet(ctx, b);
      }
    }
    for (const m of run.mines) Sprites.mine(ctx, m, run.t);
  };

  W.drawEffects = function (ctx, run) {
    for (const e of run.effects) {
      if (e.kind === 'arc') Sprites.arc(ctx, e);
      else if (e.kind === 'beam') Sprites.beam(ctx, e);
      else if (e.kind === 'ring') Sprites.ring(ctx, e);
      else if (e.kind === 'chain') {
        const k = e.t / e.life;
        ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = Art.col(e.color || 'enemy2'); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(e.x, e.y);
        const mx = (e.x + e.x2) / 2 + Math.sin(run.t * 40) * 14, my = (e.y + e.y2) / 2 + Math.cos(run.t * 37) * 14;
        ctx.quadraticCurveTo(mx, my, e.x2, e.y2); ctx.stroke();
        ctx.strokeStyle = Art.alpha('paper', 0.8); ctx.lineWidth = 1.6; ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'flare') {
        const k = e.t / e.life;
        Art.glow(ctx, e.x, e.y, e.r * (0.4 + k), e.color || 'danger', (1 - k) * 0.55);
      }
    }
  };
})();

/*
 * world.js — seeded arena generation, collision, camera, floor baking and world rendering.
 */
(function () {
  'use strict';
  const D = window.DATA;
  const Art = window.Art;
  const World = window.World = {};

  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------- generation
  World.build = function (mapId, seed) {
    const map = D.mapById[mapId] || D.maps[0];
    const W = D.config.world.w, H = D.config.world.h;
    const rng = Art.rng(seed >>> 0 || 1);
    const obstacles = [];
    const hazards = [];
    const decor = [];
    const secrets = [];
    const cx = W / 2, cy = H / 2;

    function free(x, y, r) {
      if (Math.hypot(x - cx, y - cy) < 530 + r) return false;
      for (const o of obstacles) {
        const or = o.r || Math.hypot(o.w || 0, o.h || 0) * 0.45;
        if (Math.hypot(o.x - x, o.y - y) < or + r + 90) return false;
      }
      return true;
    }
    function add(o) { obstacles.push(o); }
    const circle = (kind, r, n, minR) => {
      let tries = 0;
      while (n > 0 && tries < 900) {
        tries++;
        const x = 220 + rng() * (W - 440), y = 220 + rng() * (H - 440);
        if (!free(x, y, r)) continue;
        add({ kind, x, y, r, h: r * 1.9 });
        n--;
      }
    };

    switch (map.layout) {
      case 'pillars': {
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
          const x = 620 + i * 660 + (rng() - 0.5) * 80, y = 480 + j * 620 + (rng() - 0.5) * 80;
          if (free(x, y, 52)) add({ kind: 'pillar', x, y, r: 52, h: 300 });
        }
        for (let i = 0; i < 5; i++) {
          const x = 300 + rng() * (W - 600), y = 300 + rng() * (H - 600);
          if (free(x, y, 90)) add({ kind: 'pew', x, y, r: 60, w: 190, h: 54, rot: (rng() - 0.5) * 0.5 });
        }
        secrets.push({ id: 'whispering_rune', x: 420, y: H - 420, r: 64, kind: 'rune', used: false });
        break;
      }
      case 'stacks': {
        for (let i = 0; i < 26; i++) {
          const x = 260 + rng() * (W - 520), y = 260 + rng() * (H - 520);
          if (free(x, y, 46)) add({ kind: 'bonestack', x, y, r: 46, h: 120 });
        }
        for (let i = 0; i < 6; i++) {
          const x = 300 + rng() * (W - 600), y = 300 + rng() * (H - 600);
          if (free(x, y, 70)) add({ kind: 'ribcage', x, y, r: 62, w: 150, h: 120, rot: rng() * TAU });
        }
        secrets.push({ id: 'ninth_bell', x: W - 430, y: 420, r: 58, kind: 'altar', used: false });
        break;
      }
      case 'pools': {
        for (let i = 0; i < 9; i++) {
          const x = 340 + rng() * (W - 680), y = 340 + rng() * (H - 680), r = 150 + rng() * 160;
          if (Math.hypot(x - cx, y - cy) < 380 + r) continue;
          hazards.push({ kind: 'miasma', x, y, r, dps: 7, slow: 0.82 });
        }
        circle('column', 40, 16, 0);
        for (let i = 0; i < 8; i++) {
          const x = 300 + rng() * (W - 600), y = 300 + rng() * (H - 600);
          if (free(x, y, 52)) add({ kind: 'drowned', x, y, r: 52, h: 90, rot: rng() * TAU });
        }
        break;
      }
      case 'braziers': {
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
          const x = 560 + i * 700, y = 460 + j * 640;
          if (free(x, y, 46)) add({ kind: 'brazier', x, y, r: 40, h: 110, lit: true });
        }
        for (let i = 0; i < 10; i++) {
          const x = 280 + rng() * (W - 560), y = 280 + rng() * (H - 560);
          if (free(x, y, 40)) add({ kind: 'rubble', x, y, r: 34, h: 38 });
        }
        // three snuffable secret braziers in the far corners
        [[300, 300], [W - 300, 300], [W - 300, H - 300]].forEach(p => {
          const b = { kind: 'brazier', x: p[0], y: p[1], r: 36, h: 110, lit: true, secret: true, snuffed: false };
          obstacles.push(b);
          secrets.push({ id: 'unlit', brazier: b, x: p[0], y: p[1], r: 60, kind: 'brazier', used: false });
        });
        break;
      }
      case 'trees': {
        circle('tree', 46, 34, 0);
        circle('stump', 30, 14, 0);
        for (let i = 0; i < 26; i++) {
          const x = 200 + rng() * (W - 400), y = 200 + rng() * (H - 400);
          if (rng() < 0.5) decor.push({ kind: 'tuft', x, y, s: 18 + rng() * 16, seed: rng() * 999 });
          else decor.push({ kind: 'leaf', x, y, s: 14 + rng() * 12, seed: rng() * 999 });
        }
        break;
      }
      case 'runes':
      default: {
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * TAU, rr = 640;
          add({ kind: 'obsidian', x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr * 0.72, r: 44, h: 150 });
        }
        for (let i = 0; i < 14; i++) {
          const a = rng() * TAU, rr = 260 + rng() * 700;
          decor.push({ kind: 'sparkle', x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr, s: 10 + rng() * 18, seed: rng() * 999 });
        }
        break;
      }
    }

    // candle clusters: warm points of light in the dark
    for (let i = 0; i < 16; i++) {
      const x = 140 + rng() * (W - 280), y = 140 + rng() * (H - 280);
      if (free(x, y, 34)) add({ kind: 'candle', x, y, r: 15, h: 48 + rng() * 26 });
    }
    // scatter low-contrast floor clutter everywhere (not collidable)
    const kinds = map.decorKinds || ['pebble'];
    for (let i = 0; i < 90; i++) {
      decor.push({ kind: kinds[Math.floor(rng() * kinds.length)], x: 60 + rng() * (W - 120), y: 60 + rng() * (H - 120), s: 14 + rng() * 22, seed: rng() * 999 });
    }
    // open spawn ring: remove small obstacles very close to arena edges where enemies appear
    return { map, w: W, h: H, obstacles, hazards, decor, secrets, seed };
  };

  // ---------------------------------------------------------------- collision
  World.blocked = function (world, x, y, r) {
    const m = 116;
    if (x < m + r || y < m + r || x > world.w - m - r || y > world.h - m - r) return true;
    for (const o of world.obstacles) {
      if (o.snuffed) continue;
      if (o.w) {
        const hw = o.w / 2, hh = o.h / 2;
        if (x > o.x - hw - r && x < o.x + hw + r && y > o.y - hh - r && y < o.y + hh + r) return true;
      } else if (Math.hypot(o.x - x, o.y - y) < o.r + r) return true;
    }
    return false;
  };

  /** Push a circle out of obstacles and world bounds. Mutates ent.x/ent.y, returns true if moved. */
  World.resolve = function (world, ent, r) {
    let hit = false;
    r = r || ent.r || 20;
    const m = 116;
    if (ent.x < m + r) { ent.x = m + r; hit = true; }
    if (ent.y < m + r) { ent.y = m + r; hit = true; }
    if (ent.x > world.w - m - r) { ent.x = world.w - m - r; hit = true; }
    if (ent.y > world.h - m - r) { ent.y = world.h - m - r; hit = true; }
    for (const o of world.obstacles) {
      if (o.snuffed) continue;
      if (o.w) {
        const hw = o.w / 2, hh = o.h / 2;
        const nx = Math.max(o.x - hw, Math.min(ent.x, o.x + hw));
        const ny = Math.max(o.y - hh, Math.min(ent.y, o.y + hh));
        let dx = ent.x - nx, dy = ent.y - ny, d = Math.hypot(dx, dy);
        if (d < r) {
          if (d < 0.001) { dx = 0; dy = -1; d = 1; }
          ent.x = nx + dx / d * r; ent.y = ny + dy / d * r; hit = true;
        }
      } else {
        const dx = ent.x - o.x, dy = ent.y - o.y, d = Math.hypot(dx, dy), min = o.r + r;
        if (d < min) {
          const nx = d > 0.001 ? dx / d : 1, ny = d > 0.001 ? dy / d : 0;
          ent.x = o.x + nx * min; ent.y = o.y + ny * min; hit = true;
        }
      }
    }
    return hit;
  };

  World.lineBlocked = function (world, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const steps = Math.max(2, Math.ceil(Math.hypot(dx, dy) / 26));
    for (let i = 1; i < steps; i++) {
      const k = i / steps, x = x1 + dx * k, y = y1 + dy * k;
      for (const o of world.obstacles) {
        if (o.snuffed) continue;
        if (o.w) { if (Math.abs(x - o.x) < o.w / 2 && Math.abs(y - o.y) < o.h / 2) return true; }
        else if (Math.hypot(x - o.x, y - o.y) < o.r) return true;
      }
    }
    return false;
  };

  /** Random point outside obstacles, at least `min` away from (x,y) and inside `max`. */
  World.pointNear = function (world, x, y, min, max, rng, r) {
    for (let i = 0; i < 60; i++) {
      const a = rng() * TAU, d = min + rng() * (max - min);
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      if (px < 160 || py < 160 || px > world.w - 160 || py > world.h - 160) continue;
      if (World.blocked(world, px, py, r || 28)) continue;
      return { x: px, y: py };
    }
    return { x: Math.max(120, Math.min(world.w - 120, x + (rng() - 0.5) * 900)), y: Math.max(120, Math.min(world.h - 120, y + (rng() - 0.5) * 900)) };
  };

  // ---------------------------------------------------------------- camera
  World.camera = function (run) {
    const p = run.player, c = run.cam;
    const tx = Math.max(960, Math.min(run.world.w - 960, p.x + p.vx * 0.18));
    const ty = Math.max(540, Math.min(run.world.h - 540, p.y + p.vy * 0.18));
    c.x = Art.damp(c.x, tx, 7, 1 / 60);
    c.y = Art.damp(c.y, ty, 7, 1 / 60);
    if (run.world.w < 1920) c.x = run.world.w / 2;
    if (run.world.h < 1080) c.y = run.world.h / 2;
  };

  // ---------------------------------------------------------------- floor baking
  function bakeFloor(run) {
    const world = run.world, map = world.map, w = world.w, h = world.h;
    const rng = Art.rng(world.seed * 7 + 11);
    const canvas = Art.bake(w, h, (ctx) => {
      ctx.translate(-w / 2, -h / 2);
      const base = Art.col(map.floorColor || 'bg1');
      const alt = Art.col(map.floorAlt || 'bg2');
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      const tile = 172;
      if (map.floor === 'stone' || map.floor === 'ash') {
        for (let y = 0; y < h; y += tile) {
          for (let x = 0; x < w; x += tile) {
            const v = rng();
            ctx.fillStyle = Art.shade(base, (v - 0.5) * 0.035);
            ctx.fillRect(x + 3, y + 3, tile - 6, tile - 6);
            if (v > 0.86) { ctx.fillStyle = Art.alpha(alt, 0.5); ctx.fillRect(x + 10, y + 10, tile - 20, tile - 20); }
          }
        }
        // grout
        ctx.strokeStyle = Art.alpha('ink', 0.55); ctx.lineWidth = 3;
        for (let y = 0; y <= h; y += tile) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
        for (let x = 0; x <= w; x += tile) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        // big faded cathedral rosette in the middle
        ctx.save(); ctx.translate(w / 2, h / 2); ctx.globalAlpha = 0.2;
        ctx.strokeStyle = Art.col(map.accent); ctx.lineWidth = 10;
        for (let r = 220; r <= 560; r += 170) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 240, Math.sin(a) * 240); ctx.lineTo(Math.cos(a) * 560, Math.sin(a) * 560); ctx.stroke(); }
        ctx.restore();
      } else if (map.floor === 'bone') {
        for (let i = 0; i < 900; i++) {
          const x = rng() * w, y = rng() * h, rr = 10 + rng() * 26;
          ctx.save(); ctx.translate(x, y); ctx.rotate(rng() * TAU);
          ctx.fillStyle = Art.shade('bone', -0.5 + rng() * 0.18);
          ctx.beginPath(); ctx.ellipse(0, 0, rr, rr * 0.34, 0, 0, TAU); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = Art.alpha('ink', 0.24); ctx.fillRect(0, 0, w, h);
      } else if (map.floor === 'water') {
        for (let i = 0; i < 500; i++) {
          const x = rng() * w, y = rng() * h, rr = 30 + rng() * 90;
          ctx.strokeStyle = Art.alpha(Art.shade('water', 0.08 + rng() * 0.1), 0.5);
          ctx.lineWidth = 2 + rng() * 2;
          ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.22, 0, 0, Math.PI * (0.4 + rng() * 1.4)); ctx.stroke();
        }
        ctx.fillStyle = Art.alpha('ink', 0.18); ctx.fillRect(0, 0, w, h);
      } else if (map.floor === 'thorn') {
        for (let i = 0; i < 700; i++) {
          const x = rng() * w, y = rng() * h;
          ctx.fillStyle = Art.alpha(Art.shade('thorn', (rng() - 0.5) * 0.1), 0.7);
          ctx.beginPath(); ctx.ellipse(x, y, 14 + rng() * 30, 6 + rng() * 12, rng() * TAU, 0, TAU); ctx.fill();
        }
        ctx.strokeStyle = Art.alpha('thorn', 0.8); ctx.lineWidth = 5;
        for (let i = 0; i < 60; i++) {
          let x = rng() * w, y = rng() * h;
          ctx.beginPath(); ctx.moveTo(x, y);
          for (let k = 0; k < 4; k++) { x += (rng() - 0.5) * 120; y += (rng() - 0.5) * 120; ctx.lineTo(x, y); }
          ctx.stroke();
        }
      } else if (map.floor === 'void') {
        const g = ctx.createRadialGradient(w / 2, h / 2, 120, w / 2, h / 2, 1900);
        g.addColorStop(0, Art.col('voidc')); g.addColorStop(0.55, Art.col('bg0')); g.addColorStop(1, '#040203');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.save(); ctx.translate(w / 2, h / 2); ctx.globalAlpha = 0.35; ctx.strokeStyle = Art.col('rune'); ctx.lineWidth = 6;
        for (let r = 240; r <= 1100; r += 220) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }
        for (let i = 0; i < 16; i++) {
          const a = i / 16 * TAU;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * 260, Math.sin(a) * 260); ctx.lineTo(Math.cos(a) * 1080, Math.sin(a) * 1080); ctx.stroke();
        }
        ctx.restore();
      }
      // scattered decor, baked into the floor
      // enclosing wall: a dark stone border with buttresses
      ctx.fillStyle = Art.col('ink');
      ctx.fillRect(0, 0, w, 46); ctx.fillRect(0, h - 46, w, 46);
      ctx.fillRect(0, 0, 46, h); ctx.fillRect(w - 46, 0, 46, h);
      ctx.fillStyle = Art.col('stone');
      ctx.fillRect(0, 46, w, 7); ctx.fillRect(0, h - 53, w, 7);
      ctx.fillRect(46, 0, 7, h); ctx.fillRect(w - 53, 0, 7, h);
      ctx.fillStyle = Art.alpha('rune', 0.16);
      ctx.fillRect(0, 54, w, 2); ctx.fillRect(0, h - 56, w, 2);
      ctx.fillRect(54, 0, 2, h); ctx.fillRect(w - 56, 0, 2, h);
      for (let x = 120; x < w - 120; x += 240) {
        ctx.fillStyle = Art.shade('stone', -0.22);
        ctx.fillRect(x, 0, 54, 100);
        ctx.fillRect(x, h - 100, 54, 100);
        ctx.fillStyle = Art.shade('stoneLit', -0.18);
        ctx.fillRect(x + 8, 88, 38, 8);
        ctx.fillRect(x + 8, h - 96, 38, 8);
      }
      for (let y = 220; y < h - 220; y += 260) {
        ctx.fillStyle = Art.shade('stone', -0.22);
        ctx.fillRect(0, y, 100, 54);
        ctx.fillRect(w - 100, y, 100, 54);
      }
      // scattered floor clutter baked into the floor
      for (const d of world.decor) {
        ctx.save(); ctx.translate(d.x, d.y); ctx.globalAlpha = 0.5;
        if (d.kind === 'crack') {
          ctx.strokeStyle = Art.alpha('ink', 0.6); ctx.lineWidth = 2.5; ctx.beginPath();
          let x = 0, y = 0; ctx.moveTo(x, y);
          for (let k = 0; k < 4; k++) { x += (rng() - 0.5) * 40; y += (rng() - 0.5) * 40; ctx.lineTo(x, y); }
          ctx.stroke();
        } else if (d.kind === 'sparkle') {
          ctx.fillStyle = Art.alpha('rune', 0.5); ctx.beginPath(); ctx.arc(0, 0, d.s * 0.18, 0, TAU); ctx.fill();
        } else if (d.kind === 'bubble') {
          ctx.strokeStyle = Art.alpha('ally', 0.3); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, d.s * 0.4, 0, TAU); ctx.stroke();
        } else if (d.kind === 'leaf' || d.kind === 'tuft') {
          ctx.strokeStyle = Art.alpha('thorn', 0.85); ctx.lineWidth = 3; ctx.lineCap = 'round';
          for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * 5, 6); ctx.quadraticCurveTo(k * 10, -4, k * 14, -d.s * 0.7); ctx.stroke(); }
        } else if (d.kind === 'bone') {
          ctx.fillStyle = Art.alpha('bone', 0.35); ctx.beginPath(); ctx.ellipse(0, 0, d.s * 0.5, d.s * 0.16, rng() * TAU, 0, TAU); ctx.fill();
        } else if (d.kind === 'mushroom') {
          ctx.fillStyle = Art.alpha('bone', 0.3); ctx.beginPath(); ctx.arc(0, -2, d.s * 0.22, Math.PI, 0); ctx.fill();
          ctx.fillStyle = Art.alpha('bone', 0.4); ctx.fillRect(-2, -2, 4, d.s * 0.24);
        } else {
          ctx.fillStyle = Art.alpha('stone', 0.8); ctx.beginPath(); ctx.ellipse(0, 0, d.s * 0.4, d.s * 0.22, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
    }, 1);
    return canvas;
  }

  World.ensureFloor = function (run) {
    if (!run.floor || run.floorKey !== run.mapId) {
      run.floor = bakeFloor(run);
      run.floorKey = run.mapId;
    }
  };

  // ---------------------------------------------------------------- rendering
  World.drawFloor = function (ctx, run, cam) {
    World.ensureFloor(run);
    const sx = Math.max(0, Math.floor(cam.x - 960)), sy = Math.max(0, Math.floor(cam.y - 540));
    const sw = Math.min(run.world.w - sx, 1920), sh = Math.min(run.world.h - sy, 1080);
    if (sw > 0 && sh > 0) ctx.drawImage(run.floor, sx, sy, sw, sh, sx, sy, sw, sh);
  };

  World.drawHazards = function (ctx, run, t) {
    for (const hz of run.world.hazards) {
      if (hz.kind === 'miasma') {
        ctx.save();
        ctx.fillStyle = Art.alpha('water', 0.55);
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, TAU); ctx.fill();
        ctx.strokeStyle = Art.alpha('heal', 0.16); ctx.lineWidth = 3; ctx.setLineDash([18, 26]);
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r - 8, t * 0.2, t * 0.2 + TAU); ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * TAU + t * 0.12, rr = hz.r * 0.5;
          ctx.fillStyle = Art.alpha('heal', 0.12);
          ctx.beginPath(); ctx.arc(hz.x + Math.cos(a) * rr, hz.y + Math.sin(a) * rr * 0.7, 16 + Math.sin(t + i) * 6, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
    }
  };

  World.drawObstacles = function (ctx, run, t) {
    const list = run.world.obstacles.slice().sort((a, b) => a.y - b.y);
    for (const o of list) {
      if (o.snuffed) continue;
      const kind = o.kind;
      if (kind === 'pillar') {
        Art.groundShadow(ctx, o.x, o.y + 6, o.r * 2.6, o.r * 0.9, 0.5);
        Art.layers(ctx, o.x, o.y, [
          { shape: 'rect', w: o.r * 1.7, h: 26, r: 6, y: o.r * 0.2, fill: 'stone' },
          { shape: 'capsule', w: o.r * 1.5, h: o.r * 2.2, y: -o.r * 0.5, fill: 'stone' },
          { shape: 'rect', w: o.r * 1.9, h: 18, r: 4, y: -o.r * 1.55, fill: 'stoneLit' },
        ], {});
        ctx.save(); ctx.globalAlpha = 0.4; ctx.strokeStyle = Art.col('rune'); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(o.x, o.y - o.r * 0.6, o.r * 0.45, 0, TAU); ctx.stroke(); ctx.restore();
      } else if (kind === 'pew') {
        Art.groundShadow(ctx, o.x, o.y + 10, o.w * 1.1, 34, 0.4);
        Art.layers(ctx, o.x, o.y, [
          { shape: 'rect', w: o.w, h: o.h, r: 8, fill: 'stone', rot: o.rot || 0 },
          { shape: 'rect', w: o.w * 0.9, h: 10, r: 4, y: -o.h * 0.32, fill: 'stoneLit', rot: o.rot || 0 },
        ], {});
      } else if (kind === 'bonestack') {
        Art.groundShadow(ctx, o.x, o.y + 4, o.r * 2.3, o.r * 0.8, 0.45);
        for (let i = 0; i < 5; i++) {
          const a = i * 1.3, rr = o.r * 0.4;
          Art.sticker(ctx, Art.shape.circle(o.r * (1.05 - i * 0.13)), o.x + Math.cos(a) * rr * 0.5, o.y - i * o.r * 0.24, { fill: Art.shade('bone', -0.06 - i * 0.02), r: o.r, shadow: false, shine: 0.2 });
        }
      } else if (kind === 'ribcage') {
        Art.groundShadow(ctx, o.x, o.y + 8, o.w, 40, 0.4);
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot || 0);
        for (let i = 0; i < 6; i++) {
          ctx.strokeStyle = Art.col('bone'); ctx.lineWidth = 8; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-o.w * 0.4 + i * 26, o.h * 0.35); ctx.quadraticCurveTo(-o.w * 0.5 + i * 28, -o.h * 0.4, -o.w * 0.1 + i * 22, -o.h * 0.45); ctx.stroke();
        }
        ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(-o.w * 0.45, -o.h * 0.36); ctx.lineTo(o.w * 0.4, -o.h * 0.36); ctx.stroke();
        ctx.restore();
      } else if (kind === 'column') {
        Art.groundShadow(ctx, o.x, o.y + 4, o.r * 2.2, o.r * 0.8, 0.45);
        Art.sticker(ctx, Art.shape.circle(o.r), o.x, o.y, { fill: Art.shade('stone', -0.04), r: o.r });
        ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = Art.col('water'); ctx.beginPath(); ctx.ellipse(o.x, o.y + o.r * 0.5, o.r * 1.2, o.r * 0.4, 0, 0, TAU); ctx.fill(); ctx.restore();
      } else if (kind === 'drowned') {
        Art.groundShadow(ctx, o.x, o.y + 4, o.r * 2, o.r * 0.7, 0.4);
        Art.layers(ctx, o.x, o.y, [
          { shape: 'capsule', w: o.r * 1.4, h: o.r * 1.4, fill: 'stone', rot: o.rot || 0 },
          { shape: 'circle', r: o.r * 0.6, y: -o.r * 0.3, fill: Art.shade('stone', 0.05) },
        ], {});
      } else if (kind === 'brazier') {
        const lit = o.lit && !o.snuffed;
        Art.groundShadow(ctx, o.x, o.y + 4, o.r * 2, o.r * 0.7, 0.45);
        Art.layers(ctx, o.x, o.y, [
          { shape: 'capsule', w: 14, h: o.h, y: -o.h * 0.5, fill: 'stone' },
          { shape: 'polygon', pts: [[-30, 0], [30, 0], [22, 22], [-22, 22]], round: 5, y: -o.h, fill: 'ember' },
        ], {});
        if (lit) {
          const f = 1 + Math.sin(t * 7 + o.x * 0.01) * 0.18;
          Art.glow(ctx, o.x, o.y - o.h - 14, 74 * f, 'ember', 0.5);
          Art.sticker(ctx, Art.shape.blob(22 * f, 3, 0.3, 7), o.x, o.y - o.h - 26, { fill: 'ember', r: 22, shadow: false, outline: false });
          Art.sticker(ctx, Art.shape.blob(12 * f, 4, 0.3, 7), o.x, o.y - o.h - 30, { fill: 'pickup', r: 12, shadow: false, outline: false });
        }
      } else if (kind === 'candle') {
        Art.groundShadow(ctx, o.x, o.y + 4, 44, 16, 0.5);
        Art.layers(ctx, o.x, o.y, [
          { shape: 'capsule', w: 16, h: o.h, y: -o.h * 0.5, fill: 'bone' },
          { shape: 'polygon', pts: [[-13, 0], [13, 0], [9, 9], [-9, 9]], round: 3, y: -o.h, fill: 'stoneLit' },
        ], {});
        const f = 1 + Math.sin(t * 8 + o.x * 0.13) * 0.2;
        Art.glow(ctx, o.x, o.y - o.h - 12, 64 * f, 'ember', 0.32);
        Art.sticker(ctx, Art.shape.blob(9 * f, 3, 0.3, 6), o.x, o.y - o.h - 16, { fill: 'ember', r: 9, shadow: false, outline: false });
        Art.sticker(ctx, Art.shape.blob(5 * f, 3, 0.3, 5), o.x, o.y - o.h - 20, { fill: 'pickup', r: 5, shadow: false, outline: false });
      } else if (kind === 'rubble') {
        Art.groundShadow(ctx, o.x, o.y + 4, o.r * 1.8, o.r * 0.6, 0.35);
        Art.sticker(ctx, Art.shape.blob(o.r, o.x % 7 + 1, 0.3, 6), o.x, o.y, { fill: 'stone', r: o.r });
      } else if (kind === 'tree') {
        Art.groundShadow(ctx, o.x, o.y + 6, o.r * 2.4, o.r * 0.8, 0.5);
        Art.layers(ctx, o.x, o.y, [
          { shape: 'polygon', pts: [[-16, 0], [14, 0], [-4, -o.h * 1.5]], round: 6, fill: 'thorn' },
          { shape: 'line', pts: [[0, -o.h * 0.9], [-o.r * 0.9, -o.h * 1.35]], w: 9, color: 'thorn' },
          { shape: 'line', pts: [[0, -o.h * 0.8], [o.r * 0.8, -o.h * 1.2]], w: 7, color: 'thorn' },
        ], {});
      } else if (kind === 'stump') {
        Art.groundShadow(ctx, o.x, o.y + 4, o.r * 2, o.r * 0.6, 0.35);
        Art.sticker(ctx, Art.shape.circle(o.r), o.x, o.y, { fill: 'thorn', r: o.r });
        Art.sticker(ctx, Art.shape.circle(o.r * 0.55), o.x, o.y - 2, { fill: Art.shade('thorn', 0.08), r: o.r * 0.5, shadow: false });
      } else if (kind === 'obsidian') {
        Art.groundShadow(ctx, o.x, o.y + 4, o.r * 2, o.r * 0.7, 0.55);
        Art.layers(ctx, o.x, o.y, [
          { shape: 'polygon', pts: [[-o.r, 0], [o.r, 0], [o.r * 0.4, -o.h * 1.4]], round: 6, fill: 'voidc' },
          { shape: 'line', pts: [[0, -o.h * 0.2], [0, -o.h * 1.1]], w: 4, color: 'rune' },
        ], {});
      } else if (kind === 'altar') {
        Art.groundShadow(ctx, o.x, o.y + 6, 170, 46, 0.5);
        Art.layers(ctx, o.x, o.y, [
          { shape: 'rect', w: 150, h: 60, r: 8, fill: 'stone' },
          { shape: 'rect', w: 110, h: 24, r: 6, y: -38, fill: 'bone' },
          { shape: 'circle', r: 16, y: -54, fill: 'danger' },
        ], {});
        Art.glow(ctx, o.x, o.y - 54, 60, 'danger', 0.25 + Math.sin(t * 3) * 0.08);
      } else if (kind === 'rune') {
        if (o.used) continue;
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(t * 0.15);
        ctx.strokeStyle = Art.alpha('rune', 0.5 + Math.sin(t * 2) * 0.2); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, o.r, 0, TAU); ctx.stroke();
        for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.lineTo(Math.cos(a) * o.r * 0.8, Math.sin(a) * o.r * 0.8); ctx.stroke(); }
        ctx.restore();
      }
    }
  };

  /** Ambient specks (ash, motes, drips) drawn in screen space with light parallax. */
  World.drawAmbient = function (ctx, run, t) {
    const map = run.world.map, cam = run.cam;
    const n = 70;
    const rng = Art.rng(4242);
    for (let i = 0; i < n; i++) {
      const baseX = rng() * 1920, baseY = rng() * 1080, sp = 0.3 + rng();
      const drift = (t * (12 + sp * 26) + rng() * 900) % 1200;
      const x = (baseX + (cam.x * 0.15)) % 1920;
      const y = (baseY + drift + (cam.y * 0.15)) % 1080;
      if (map.ambient === 'ash' || map.ambient === 'ember') {
        ctx.fillStyle = Art.alpha(map.ambient === 'ember' ? 'ember' : 'bone', 0.10 + sp * 0.14);
        ctx.fillRect(x, y, 2 + sp * 2, 2 + sp * 2);
      } else if (map.ambient === 'motes' || map.ambient === 'void') {
        ctx.fillStyle = Art.alpha(map.ambient === 'void' ? 'rune' : 'heal', 0.07 + sp * 0.1);
        ctx.beginPath(); ctx.arc(x, y, 1.5 + sp * 2, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = Art.alpha('bone', 0.05 + sp * 0.06);
        ctx.beginPath(); ctx.arc(x, y, 1 + sp, 0, TAU); ctx.fill();
      }
    }
  };
})();

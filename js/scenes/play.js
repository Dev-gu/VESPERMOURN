/* play.js — the arena: world rendering, HUD, minimap, boss bar, overlays. */
(function () {
  'use strict';
  const E = window.Engine, I = E.input, Art = window.Art, Sfx = window.Sfx, D = window.DATA, UI = window.UI;
  const GLOWS = ['rune', 'ember', 'bone', 'enemy', 'pickup', 'enemy2', 'heal', 'ally', 'danger', 'legendary', 'thorn', 'blood'];
  let run = null;

  E.scene('play', {
    enter(params) {
      if (!Run.current) Game.begin('campaign', Game.selectedChar || 'sexton', 1, true);
      run = Run.current;
      E.particles.clear();
      if (!params || !params.keepMusic) Music.play('action', { seed: run.seed % 90, intensity: 0.5, bpm: 128 });
      run.deathT = 0;
    },
    update(dt) {
      run = Run.current;
      if (!run) return;
      if (I.pressed('pause') && !run.over && !run.won) { E.push('pause'); return; }
      if (run.over) {
        run.deathT = (run.deathT || 0) + dt;
        E.particles.update(dt);
        if (run.deathT > 1.1) E.go('gameover');
        return;
      }
      if (run.won) {
        run.deathT = (run.deathT || 0) + dt;
        E.particles.update(dt);
        if (run.deathT > 1.2) E.go('victory');
        return;
      }
      if (run.pendingLevels > 0) { E.push('levelup'); return; }
      if (run.pendingShop && !run.shopOpen) { run.shopOpen = true; E.push('shop'); return; }
      Run.update(run, dt);
    },
    uiBoxes() { return []; },
    render(ctx) {
      run = Run.current;
      if (!run) return;
      const t = run.t, cam = run.cam, p = run.player;
      const shake = E.settings.reduceEffects ? 0.3 : 1;
      ctx.save();
      ctx.translate(E.cam.sx * shake, E.cam.sy * shake);
      ctx.translate(960 - cam.x, 540 - cam.y);
      World.drawFloor(ctx, run, cam);
      World.drawHazards(ctx, run, t);
      World.drawObstacles(ctx, run, t);
      Enemies.drawHazards(ctx, run);
      Enemies.drawTelegraphs(ctx, run);

      // pickups
      for (const pk of run.pickups) {
        if (pk.x < cam.x - 1000 || pk.x > cam.x + 1000 || pk.y < cam.y - 600 || pk.y > cam.y + 600) continue;
        if (pk.kind === 'xp') Sprites.soul(ctx, pk.x, pk.y, t + pk.x * 0.01, 13 + Math.min(8, pk.value));
        else if (pk.kind === 'gold') Sprites.coin(ctx, pk.x, pk.y, t + pk.y * 0.01, 18);
        else Sprites.heart(ctx, pk.x, pk.y, t + pk.x * 0.01, 22);
      }

      // actors sorted by depth
      const actors = [];
      for (const e of run.enemies) {
        if (e.dead) continue;
        if (e.x < cam.x - 1100 || e.x > cam.x + 1100 || e.y < cam.y - 700 || e.y > cam.y + 700) continue;
        actors.push(e);
      }
      actors.sort((a, b) => a.y - b.y);
      for (const a of actors) {
        if (a.isBoss) {
          Sprites.boss(ctx, a.def, a.x, a.y, t + a.seed, { flash: a.flash });
        } else {
          const ang = Math.atan2(p.y - a.y, p.x - a.x);
          Sprites.enemy(ctx, a.def, a.x, a.y, {
            t: a.t, walk: a.walk, flash: a.flash, mood: a.flash > 0.1 ? 'hurt' : 'idle',
            look: { x: Math.cos(ang), y: Math.sin(ang) }, aim: { x: Math.cos(ang), y: Math.sin(ang) },
            elite: a.elite, shielded: a.shieldT > 0, spawn: a.spawn, hpFrac: a.elite ? a.hp / a.maxHp : null,
            squash: a.squash, burn: run.char.passive === 'burn_aura' && Math.hypot(a.x - p.x, a.y - p.y) < 110 ? 1 : 0,
          });
        }
      }
      // the player is always drawn last so a crowd can never hide it
      // never hide the hero: i-frames are shown by the flash, not by fading the sprite
      const blink = 1;
      const ci = D.characters.indexOf(run.char);
      Sprites.player(ctx, p.x, p.y, t, {
        facing: p.facing, robe: 'bone', glow: ci === 0 ? 'pickup' : GLOWS[ci % GLOWS.length],
        moving: Math.hypot(p.vx, p.vy) > 40, walk: p.walk, flash: p.flash, dash: p.dash > 0, alpha: blink, crest: ci,
      });
      Weapons.draw(ctx, run);
      Weapons.drawEffects(ctx, run);
      E.particles.render(ctx);
      // damage numbers
      for (const pp of run.popups) {
        const sy = pp.y - cam.y + 540, sx = pp.x - cam.x + 960;
        if (sy < 26 || sy > E.H - 26 || sx < -60 || sx > E.W + 60) continue;
        const k = pp.t / pp.life, a = 1 - k * k, size = pp.size || 30;
        const tw = Math.max(34, pp.text.length * size * 0.62 + 18), th = size + 10;
        ctx.save(); ctx.globalAlpha = a * 0.7;
        Art.panel(ctx, pp.x - tw / 2, pp.y - th / 2, tw, th, { fill: 'ink', radius: 8, shadow: false });
        ctx.restore();
        Art.text(ctx, pp.text, pp.x, pp.y, { size, color: pp.color || 'paper', alpha: a });
      }
      ctx.restore();

      // ---------------------------------------------------------------- HUD
      World.drawAmbient(ctx, run, t);
      Art.vignette(ctx, E.W, E.H, 0.42);
      const s = run.stats;
      // top strip — health / level / gold
      Art.panel(ctx, 30, 24, 548, 56, { fill: 'ui', radius: 14, shadow: false });
      Art.icon(ctx, 'heart', 66, 52, 38, {});
      Art.bar(ctx, 96, 35, 296, 34, Math.max(0, p.hp), s.maxHp, { fill: 'danger', back: 'ink' });
      Art.panel(ctx, 180, 38, 128, 28, { fill: 'ink', radius: 8, shadow: false });
      Art.text(ctx, `${Math.ceil(Math.max(0, p.hp))} / ${s.maxHp}`, 244, 52, { size: 30, color: 'paper', ow: 0 });
      Art.text(ctx, 'ARMOR ' + s.armor, 410, 52, { size: 30, align: 'left', color: 'bone', maxWidth: 160, ow: 5 });
      Art.panel(ctx, 598, 24, 900, 56, { fill: 'ui', radius: 14, shadow: false });
      Art.text(ctx, 'LV ' + run.level, 624, 52, { size: 30, align: 'left', color: 'paper', maxWidth: 110, ow: 5 });
      Art.bar(ctx, 734, 35, 744, 34, run.xp / Math.max(1, run.xpNext), 1, { fill: 'pickup', back: 'ink' });
      Art.panel(ctx, 1010, 38, 192, 28, { fill: 'ink', radius: 8, shadow: false });
      Art.text(ctx, `${Math.floor(run.xp)} / ${run.xpNext} XP`, 1106, 52, { size: 30, color: 'paper', ow: 0 });
      Art.panel(ctx, 1518, 24, 372, 56, { fill: 'ui', radius: 14, shadow: false });
      UI.gold(ctx, 1550, 52, run.gold);
      Art.icon(ctx, 'skull', 1712, 52, 30, { alpha: 0.8 });
      Art.text(ctx, String(Math.floor(run.score)), 1738, 52, { size: 28, align: 'left', color: 'common', maxWidth: 140 });

      // wave banner (fades after the first moments of each wave, leaving the field clear)
      const waveName = run.mode === 'campaign' ? `LAYER ${run.chapter}  ·  WAVE ${run.wave}` : `WAVE ${run.wave}`;
      const waveAlpha = run.boss ? 0 : Math.max(0, Math.min(1, (4.2 - run.waveT) / 1.4));
      if (waveAlpha > 0.02) Art.text(ctx, waveName, E.W / 2, 112, { size: 40, color: 'paper', alpha: waveAlpha });
      if (run.boss) {
        Art.text(ctx, run.boss.def.name.toUpperCase(), E.W / 2, 130, { size: 30, color: 'danger' });
        Art.bar(ctx, E.W / 2 - 450, 152, 900, 26, run.boss.hp, run.boss.maxHp, { fill: 'danger', back: 'ink', segments: 3 });
      } else if (run.waveState === 'fight') {
        const left = Math.max(0, Math.ceil(run.waveLength - run.waveT));
        const frac = 1 - Math.min(1, run.waveT / Math.max(1, run.waveLength));
        Art.panel(ctx, 1596, 94, 300, 66, { fill: 'ink', radius: 12, shadow: false });
        Art.text(ctx, left + 's', 1878, 118, { size: 34, align: 'right', color: left <= 10 ? 'danger' : 'paper', ow: 5 });
        Art.text(ctx, 'SURVIVE', 1620, 118, { size: 26, align: 'left', color: 'bone', ow: 5 });
        Art.bar(ctx, 1620, 140, 258, 8, frac, 1, { fill: 'rune', back: 'ink', radius: 4 });
      } else {
        Art.text(ctx, 'WAVE CLEAR', E.W / 2, 130, { size: 34, color: 'heal' });
      }

      // weapon slots
      const n = run.weapons.length;
      for (let i = 0; i < Math.max(n, run.stats.slots); i++) {
        const w = run.weapons[i];
        const x = 40 + i * 84, y = 962;
        Art.panel(ctx, x, y, 74, 74, { fill: w ? 'uiLight' : 'ui', radius: 12, shadow: false, outline: w ? 'ink' : Art.alpha('ink', 0.6) });
        if (w) {
          Art.badge(ctx, w.def.icon, x + 37, y + 33, 44, { rarity: w.def.rarity, t: 0 });
          for (let k = 0; k < w.tier; k++) {
            ctx.fillStyle = Art.col(w.tier >= 4 ? 'legendary' : 'danger');
            ctx.fillRect(x + 10 + k * 14, y + 60, 9, 6);
          }
        }
      }
      Art.text(ctx, 'ITEMS ' + run.items.length, 40, 936, { size: 28, align: 'left', color: 'bone', ow: 5 });

      // dash readiness — the one cooldown the player has to track
      const dashReady = p.dashCd <= 0;
      const dw = 300, dx = E.W / 2 - dw / 2, dy = E.H - 82;
      Art.panel(ctx, dx, dy, dw, 46, { fill: 'ink', radius: 12, shadow: false, outline: Art.alpha('stone', 0.8) });
      Art.icon(ctx, 'bolt', dx + 26, dy + 22, 24, { alpha: dashReady ? 1 : 0.35 });
      Art.text(ctx, 'DASH', dx + 48, dy + 22, { size: 24, align: 'left', color: dashReady ? 'paper' : 'common', ow: 5 });
      Art.text(ctx, 'SPACE', dx + dw - 18, dy + 22, { size: 26, align: 'right', color: dashReady ? 'rune' : 'common', ow: 5, alpha: dashReady ? 1 : 0.6 });
      Art.bar(ctx, dx + 104, dy + 38, dw - 122, 4, 1 - Math.min(1, p.dashCd / 2.2), 1, { fill: dashReady ? 'rune' : 'stoneLit', back: 'ink', radius: 2 });

      // minimap
      drawMinimap(ctx, run);

      // toasts
      run.toasts.slice(-4).forEach((toast, i) => {
        const k = Math.min(1, toast.t / 0.25);
        const alpha = toast.t > 2.6 ? Math.max(0, 1 - (toast.t - 2.6) / 0.6) : 1;
        ctx.save(); ctx.globalAlpha = alpha * k;
        Art.panel(ctx, 40, 200 + i * 58, 560, 48, { fill: 'ui', radius: 10, shadow: false });
        Art.text(ctx, toast.text, 60, 224 + i * 58, { size: 28, align: 'left', color: toast.color || 'paper', maxWidth: 520 });
        ctx.restore();
      });

      // boss intro
      if (run.bossIntro > 0) {
        const k = Math.min(1, run.bossIntro / 0.4);
        ctx.save(); ctx.globalAlpha = Math.min(1, run.bossIntro) * k;
        Art.panel(ctx, E.W / 2 - 520, 640, 1040, 160, { fill: 'ui', radius: 18 });
        Art.text(ctx, run.boss.def.name, E.W / 2, 692, { size: 60, color: 'danger', maxWidth: 960 });
        Art.text(ctx, run.boss.def.epithet, E.W / 2, 748, { size: 30, color: 'bone', maxWidth: 960 });
        ctx.restore();
      }
      // phase flash
      if (run.bossPhaseFlash > 0) {
        ctx.save(); ctx.globalAlpha = Math.min(0.35, run.bossPhaseFlash * 0.25); ctx.fillStyle = Art.col('danger'); ctx.fillRect(0, 0, E.W, E.H); ctx.restore();
      }

      // low health vignette
      if (p.hp / s.maxHp < 0.3) {
        const pulse = 0.18 + Math.sin(t * 5) * 0.06;
        ctx.save(); ctx.globalAlpha = pulse;
        const g = ctx.createRadialGradient(960, 540, 300, 960, 540, 1100);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#ff2f6a');
        ctx.fillStyle = g; ctx.fillRect(0, 0, E.W, E.H); ctx.restore();
      }

      // first-run hint
      if (run.globalWave === 1 && run.time < 9) {
        Art.text(ctx, 'WASD to move  ·  SPACE to dash  ·  weapons fire themselves', E.W / 2, E.H - 122, { size: 32, color: 'paper', alpha: Math.min(1, (9 - run.time) / 2) });
      }
      if (run.char.passive === 'burn_aura' && run.time < 6) Art.text(ctx, 'Cinder Halo burns anything that comes close', E.W / 2, E.H - 186, { size: 28, color: 'ember', alpha: Math.min(1, (6 - run.time) / 2), ow: 5 });
      if (run.world.secrets.some(sc => sc.id === 'whispering_rune') && run.globalWave <= 3 && run.chapter === 1 && run.time < 12) {
        Art.text(ctx, 'Something in the far corner of the nave is whispering.', E.W / 2, E.H - 186, { size: 30, color: 'paper', alpha: Math.min(1, (12 - run.time) / 3), ow: 5 });
      }
    },
  });

  function drawMinimap(ctx, run) {
    const w = 262, h = 180, x = E.W - w - 34, y = E.H - h - 34;
    Art.panel(ctx, x, y, w, h, { fill: 'ui', radius: 12, shadow: false, alpha: 0.9 });
    const sx = (w - 16) / run.world.w, sy = (h - 16) / run.world.h;
    const ox = x + 8, oy = y + 8;
    ctx.save();
    ctx.fillStyle = Art.col('bg2'); ctx.fillRect(ox, oy, run.world.w * sx, run.world.h * sy);
    ctx.strokeStyle = Art.alpha('stone', 0.9); ctx.lineWidth = 2;
    ctx.strokeRect(ox, oy, run.world.w * sx, run.world.h * sy);
    for (const o of run.world.obstacles) {
      if (o.snuffed) continue;
      ctx.fillStyle = Art.col('stoneLit');
      ctx.fillRect(ox + o.x * sx - 1.5, oy + o.y * sy - 1.5, 3.5, 3.5);
    }
    for (const hz of run.world.hazards) {
      ctx.fillStyle = Art.alpha('heal', 0.25);
      ctx.beginPath(); ctx.arc(ox + hz.x * sx, oy + hz.y * sy, hz.r * sx, 0, Math.PI * 2); ctx.fill();
    }
    for (const e of run.enemies) {
      if (e.dead) continue;
      ctx.fillStyle = Art.col(e.elite || e.isBoss ? 'danger' : 'enemy');
      const r = e.isBoss ? 5 : e.elite ? 3 : 2;
      ctx.beginPath(); ctx.arc(ox + e.x * sx, oy + e.y * sy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = Art.col('paper');
    ctx.beginPath(); ctx.arc(ox + run.player.x * sx, oy + run.player.y * sy, 3.4, 0, Math.PI * 2); ctx.fill();
    // camera rect
    ctx.strokeStyle = Art.alpha('paper', 0.4); ctx.lineWidth = 1.5;
    ctx.strokeRect(ox + (run.cam.x - 960) * sx, oy + (run.cam.y - 540) * sy, 1920 * sx, 1080 * sy);
    ctx.restore();
    Art.text(ctx, run.map.name, x + w / 2, y + h - 18, { size: 26, color: 'common', maxWidth: w - 20, alpha: 0.8 });
  }
})();

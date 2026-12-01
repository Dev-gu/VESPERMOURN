/*
 * sprites.js — all hand-drawn figures and effects. The player and bosses are layer-built
 * (tall, gaunt, crowned silhouettes from the reference art); rank-and-file enemies use
 * Art.critter with dark palettes and bone eyes.
 */
(function () {
  'use strict';
  const D = window.DATA;
  const Art = window.Art;
  const Sprites = window.Sprites = {};
  const TAU = Math.PI * 2;

  function tri(ctx, x, y, s, rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.55, s * 0.7); ctx.lineTo(-s * 0.55, s * 0.7); ctx.closePath(); ctx.restore(); }

  // ---------------------------------------------------------------- player
  /**
   * opts: { facing, walk (phase 0..1), moving, flash, dash, hurt, robe (palette key), glow (key) }
   */
  Sprites.player = function (ctx, x, y, t, o) {
    o = o || {};
    const face = o.facing || 1;
    const robe = o.robe || 'bone';
    const glow = o.glow || 'rune';
    const walk = o.walk || 0;
    const bob = o.moving ? Math.sin(walk * TAU * 2) * 3 : Math.sin(t * 2.2) * 1.3;
    const sway = Math.sin(t * 2.4) * 2.5 + (o.moving ? Math.sin(walk * TAU) * 4.5 : 0);
    const flash = o.flash || 0;
    const alpha = o.alpha == null ? 1 : o.alpha;
    const S = 1.16;

    ctx.save();
    ctx.globalAlpha *= alpha;

    // halo / rune circle behind the head
    ctx.save();
    ctx.translate(x, y - 72 + bob);
    ctx.rotate(t * 0.28);
    ctx.strokeStyle = Art.alpha(glow, 0.4 + Math.sin(t * 2) * 0.07);
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 62, 0, TAU); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 52, Math.sin(a) * 52); ctx.lineTo(Math.cos(a + 0.09) * 70, Math.sin(a + 0.09) * 70); ctx.stroke();
    }
    ctx.restore();

    // a soft pool of candlelight under the hero: enough pale ground to read against any floor
    ctx.save();
    ctx.globalAlpha *= 0.34; ctx.fillStyle = Art.col('bone');
    ctx.beginPath(); ctx.ellipse(x, y + 42, 50, 20, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha *= 1.5; ctx.strokeStyle = Art.alpha(glow, 0.5); ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + t * 0.15;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 53, y + 42 + Math.sin(a) * 22); ctx.lineTo(x + Math.cos(a) * 59, y + 42 + Math.sin(a) * 25); ctx.stroke();
    }
    ctx.restore();

    if (o.dash) {
      for (let i = 1; i <= 4; i++) {
        ctx.save(); ctx.globalAlpha = 0.2 / i;
        ctx.fillStyle = Art.col(glow);
        ctx.beginPath(); ctx.ellipse(x - face * i * 18, y + 2, 30 - i * 5, 54 - i * 8, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(x, y + bob);
    const crest0 = o.crest || 0;
    // short, sturdy build: wide across the shoulders, compact from hem to hat
    ctx.scale(S * (0.8 + ((crest0 * 7) % 7) * 0.065) * 1.12, S * (0.84 + ((crest0 * 5) % 6) * 0.06) * 0.76);

    // short A-line coat, cut wide at the hem
    ctx.beginPath();
    ctx.moveTo(-30, -56);
    ctx.quadraticCurveTo(-38, -20, -42, 22);
    ctx.lineTo(-34, 18); ctx.lineTo(-28, 30); ctx.lineTo(-17, 18); ctx.lineTo(-6, 32);
    ctx.lineTo(4, 18); ctx.lineTo(15, 30); ctx.lineTo(26, 17); ctx.lineTo(36, 28);
    ctx.lineTo(42, 20);
    ctx.quadraticCurveTo(38, -20, 30, -56);
    ctx.quadraticCurveTo(0, -66, -30, -56);
    ctx.closePath();
    ctx.fillStyle = Art.col(robe); ctx.fill();
    ctx.strokeStyle = Art.alpha('paper', 0.55); ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();

    // vertical cloth folds
    ctx.strokeStyle = Art.alpha('ink', 0.26); ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const fx of [-20, 0, 20]) {
      ctx.beginPath(); ctx.moveTo(fx, -34); ctx.quadraticCurveTo(fx * 1.2, -4, fx * 1.35, 22); ctx.stroke();
    }

    // shadowed inner robe (the lamplighter's coat closes dark down the front)
    ctx.beginPath();
    ctx.moveTo(-14, -52); ctx.lineTo(-12, 24); ctx.lineTo(-2, 18); ctx.lineTo(5, 26); ctx.lineTo(14, 16); ctx.lineTo(14, -52);
    ctx.closePath();
    ctx.fillStyle = crest0 === 0 ? Art.shade('ink', 0.12) : Art.shade(robe, -0.3); ctx.fill();

    // narrow crimson stole down the front — the lamplighter wears a buttoned coat instead
    if (crest0 !== 0) {
      ctx.beginPath();
      ctx.moveTo(-9, -54); ctx.lineTo(-8, 20); ctx.lineTo(0, 24); ctx.lineTo(8, 20); ctx.lineTo(9, -54);
      ctx.quadraticCurveTo(0, -60, -9, -54);
      ctx.closePath();
      ctx.fillStyle = Art.shade('danger', -0.38); ctx.fill();
      ctx.strokeStyle = Art.alpha('ink', 0.4); ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = Art.alpha('enemy', 0.45); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-7, -48); ctx.lineTo(-6, 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7, -48); ctx.lineTo(6, 16); ctx.stroke();
    } else {
      ctx.strokeStyle = Art.alpha('ink', 0.55); ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(0, 18); ctx.stroke();
      ctx.strokeStyle = Art.alpha('stoneLit', 0.85); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(1.8, -50); ctx.lineTo(1.8, 18); ctx.stroke();
    }

    // bone clasp at the collar
    ctx.fillStyle = Art.col('bone'); ctx.beginPath(); ctx.arc(0, -53, 4.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 1.6; ctx.stroke();

    // shoulder mantle with a bone edge
    ctx.beginPath();
    ctx.moveTo(-31, -56);
    ctx.quadraticCurveTo(0, -66, 31, -56);
    ctx.lineTo(29, -40);
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(22 - i * 14, -33, 15 - i * 14, -40);
    ctx.lineTo(-29, -40);
    ctx.closePath();
    ctx.fillStyle = Art.shade(robe, -0.36); ctx.fill();
    ctx.strokeStyle = Art.alpha('stoneLit', 0.85); ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = Art.alpha('paper', 0.35); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-29, -55); ctx.quadraticCurveTo(0, -65, 29, -55); ctx.stroke();

    // belt and glowing buckle
    ctx.fillStyle = Art.col('ink'); ctx.fillRect(-24, -26, 48, 7);
    ctx.fillStyle = Art.col('danger'); ctx.fillRect(-6, -27, 12, 9);
    ctx.fillStyle = Art.col(glow); ctx.beginPath(); ctx.arc(0, -22.5, 2.6, 0, TAU); ctx.fill();

    // silhouette accessories by character
    if (crest0 === 0) {
      // lamplighter's buttoned waistcoat over the coat
      ctx.beginPath();
      ctx.moveTo(-17, -51); ctx.lineTo(17, -51); ctx.lineTo(15, -28); ctx.lineTo(0, -21); ctx.lineTo(-15, -28);
      ctx.closePath();
      ctx.fillStyle = Art.shade('ink', 0.07); ctx.fill();
      ctx.strokeStyle = Art.alpha('stoneLit', 0.85); ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = Art.alpha('stoneLit', 0.55); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-8, -49); ctx.lineTo(-4, -25); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -49); ctx.lineTo(4, -25); ctx.stroke();
      ctx.fillStyle = Art.col('gold');
      for (const by of [-44, -36, -28]) { ctx.beginPath(); ctx.arc(0, by, 1.9, 0, TAU); ctx.fill(); }
    } else if (crest0 === 2) {
      for (const m of [-1, 1]) Art.sticker(ctx, Art.shape.polygon([[0, -8], [m * 26, -14], [m * 30, 6], [m * 4, 12]], 5), m * 28, -52, { fill: 'stoneLit', r: 18, shadow: false });
    } else if (crest0 === 5) {
      for (let i = -1; i <= 1; i++) {
        const sx = i * 42, sy = -100 + Math.abs(i) * 14 + Math.sin(t * 2 + i) * 4;
        ctx.save(); ctx.globalAlpha *= 0.85;
        Art.critter(ctx, sx, sy, { body: 'round', r: 10, color: 'bone', eyes: 1, eyeStyle: 'dot', mouth: 'none', seed: 3 + i }, { t: t });
        ctx.restore();
      }
    } else if (crest0 === 7) {
      ctx.strokeStyle = Art.col('thorn'); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(40, 18); ctx.lineTo(46, -118); ctx.stroke();
      Art.glow(ctx, 46, -126, 34, 'pickup', 0.3);
      Art.sticker(ctx, Art.shape.rect(16, 18, 5), 46, -126, { fill: 'gold', r: 8, shadow: false });
    } else if (crest0 === 10) {
      ctx.fillStyle = Art.alpha('ink', 0.9);
      for (const m of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(m * 22, -50); ctx.quadraticCurveTo(m * 58, -40, m * 52, 20);
        for (let k = 0; k < 4; k++) ctx.lineTo(m * (50 - k * 8), 20 - k * 9);
        ctx.closePath(); ctx.fill();
      }
    } else if (crest0 === 11) {
      ctx.fillStyle = Art.alpha('danger', 0.55);
      ctx.beginPath(); ctx.moveTo(-30, -58); ctx.quadraticCurveTo(-74, -4, -58, 46);
      ctx.lineTo(-20, 30); ctx.lineTo(0, 40); ctx.lineTo(20, 30); ctx.lineTo(58, 46);
      ctx.quadraticCurveTo(74, -4, 30, -58); ctx.closePath(); ctx.fill();
    }
    // arms: long, thin, bone hands
    for (const m of [-1, 1]) {
      const swing = m * sway * 0.5;
      ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(m * 28, -52); ctx.quadraticCurveTo(m * 42, -16 + swing, m * 38, 14 + swing); ctx.stroke();
      ctx.strokeStyle = Art.col('bone'); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(m * 28, -52); ctx.quadraticCurveTo(m * 42, -16 + swing, m * 38, 14 + swing); ctx.stroke();
      ctx.lineWidth = 3;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath(); ctx.moveTo(m * 38, 14 + swing); ctx.lineTo(m * (38 + k * 5), 27 + swing + Math.abs(k) * 2); ctx.stroke();
      }
    }

    // the Lamplighter: a tall lamp-staff, held in the right hand
    if (crest0 === 0) {
      const swayX = Math.sin(t * 1.6) * 1.5;
      const topX = 36 + swayX;
      ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 8.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(33, 28); ctx.lineTo(topX, -88); ctx.stroke();
      ctx.strokeStyle = Art.col('stoneLit'); ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.moveTo(33, 28); ctx.lineTo(topX, -88); ctx.stroke();
      // brass ferrule on the floor end
      ctx.fillStyle = Art.col('gold'); ctx.fillRect(30, 22, 8, 7);
      // bone hand gripping the shaft
      ctx.fillStyle = Art.col('bone'); ctx.beginPath(); ctx.arc(36, 12, 5, 0, TAU); ctx.fill();
      ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 1.4; ctx.stroke();
      // hook, brass lantern, flame — held beside the head so it reads at gameplay scale
      const lx = topX + 6, ly = -104;
      ctx.strokeStyle = Art.col('stoneLit'); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(topX, -88); ctx.quadraticCurveTo(lx, -98, lx, ly + 1); ctx.stroke();
      Art.glow(ctx, lx, ly + 4, 46, 'pickup', 0.32 + Math.sin(t * 3) * 0.04);
      ctx.fillStyle = Art.col('ink');
      ctx.beginPath(); ctx.moveTo(lx - 10, ly + 16); ctx.lineTo(lx - 10, ly - 6); ctx.quadraticCurveTo(lx, ly - 16, lx + 10, ly - 6); ctx.lineTo(lx + 10, ly + 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = Art.col('pickup');
      ctx.beginPath(); ctx.moveTo(lx - 6.5, ly + 12); ctx.lineTo(lx - 6.5, ly - 5); ctx.quadraticCurveTo(lx, ly - 12, lx + 6.5, ly - 5); ctx.lineTo(lx + 6.5, ly + 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = Art.col('ember'); ctx.fillRect(lx - 2.5, ly + 1, 5, 8);
      ctx.strokeStyle = Art.col('stoneLit'); ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(lx - 10, ly + 16); ctx.lineTo(lx - 10, ly - 6); ctx.quadraticCurveTo(lx, ly - 16, lx + 10, ly - 6); ctx.lineTo(lx + 10, ly + 16); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = Art.col('stoneLit'); ctx.fillRect(lx - 12, ly + 14, 24, 4);
      ctx.beginPath(); ctx.arc(lx, ly - 20, 4.5, 0, TAU); ctx.stroke();
    }

    // pointed cowl behind the skull
    ctx.beginPath();
    ctx.moveTo(-34, -56);
    ctx.quadraticCurveTo(-30, -98, 0, -116);
    ctx.quadraticCurveTo(30, -98, 34, -56);
    ctx.lineTo(20, -50);
    ctx.quadraticCurveTo(0, -66, -20, -50);
    ctx.closePath();
    ctx.fillStyle = Art.col('ink'); ctx.fill();
    ctx.strokeStyle = Art.alpha(robe, 0.65); ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = Art.alpha('paper', 0.25); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-30, -62); ctx.quadraticCurveTo(-26, -96, 0, -111); ctx.quadraticCurveTo(26, -96, 30, -62); ctx.stroke();

    // long skull
    Art.sticker(ctx, Art.shape.ellipse(17, 25), 0, -92, { fill: 'bone', r: 20, shadow: false, flash: flash });
    ctx.fillStyle = Art.col('ink');
    ctx.beginPath(); ctx.ellipse(-7 + face * 2, -96, 5.6, 7.6, -0.18, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7 + face * 2, -96, 5.6, 7.6, 0.18, 0, TAU); ctx.fill();
    ctx.fillStyle = Art.col('danger');
    ctx.beginPath(); ctx.arc(-7 + face * 2, -96, 2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(7 + face * 2, -96, 2, 0, TAU); ctx.fill();
    // nose hollow + jaw teeth
    ctx.fillStyle = Art.col('ink');
    ctx.beginPath(); ctx.moveTo(0, -89); ctx.lineTo(-3, -82); ctx.lineTo(3, -82); ctx.closePath(); ctx.fill();
    ctx.fillRect(-8, -77, 16, 2.2);
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * 3.4 - 1, -77, 1.6, 5);
    ctx.fillStyle = Art.alpha('ink', 0.32);
    ctx.beginPath(); ctx.ellipse(0, -110, 22, 12, 0, Math.PI, TAU); ctx.fill();

    // headpiece: every revenant has its own silhouette
    const crest = o.crest || 0;
    ctx.save();
    ctx.translate(0, -112);
    if (crest === 1) {
      // burning halo (Sister of Ash)
      ctx.strokeStyle = Art.alpha('ember', 0.85); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 4, 30, 9, 0, 0, TAU); ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * TAU, fx = Math.cos(a) * 28, fy = Math.sin(a) * 9 - 4;
        Art.sticker(ctx, Art.shape.blob(5 + (i % 2) * 2, 3, 0.3, 5), fx, fy, { fill: i % 2 ? 'pickup' : 'ember', r: 6, shadow: false, outline: false });
      }
    } else if (crest === 2) {
      // grave-iron horns (Ossuary Knight)
      for (const m of [-1, 1]) {
        ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(m * 14, 8); ctx.quadraticCurveTo(m * 34, -18, m * 26, -46); ctx.stroke();
        ctx.strokeStyle = Art.col('stoneLit'); ctx.lineWidth = 6; ctx.stroke();
      }
    } else if (crest === 3) {
      // briar antlers (Gravewarden)
      for (const m of [-1, 1]) {
        ctx.strokeStyle = Art.col('thorn'); ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(m * 10, 6); ctx.quadraticCurveTo(m * 30, -20, m * 34, -42); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(m * 22, -14); ctx.lineTo(m * 38, -24); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(m * 28, -30); ctx.lineTo(m * 20, -42); ctx.stroke();
      }
      ctx.strokeStyle = Art.alpha('bone', 0.5); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 4, 20, Math.PI, TAU); ctx.stroke();
    } else if (crest === 0) {
      // the Lamplighter: pointed hood, goggled porcelain mask, red scarf
      ctx.fillStyle = Art.shade('danger', -0.55);
      ctx.beginPath();
      ctx.moveTo(-31, 64);
      ctx.quadraticCurveTo(-38, 18, -20, -6);
      ctx.quadraticCurveTo(-10, -20, 0, -26);
      ctx.quadraticCurveTo(10, -20, 20, -6);
      ctx.quadraticCurveTo(38, 18, 31, 64);
      ctx.lineTo(18, 58); ctx.quadraticCurveTo(0, 46, -18, 58);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = Art.alpha('bone', 0.55); ctx.lineWidth = 2.2; ctx.stroke();
      // hood folds
      ctx.strokeStyle = Art.alpha('ink', 0.35); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-26, 56); ctx.quadraticCurveTo(-31, 12, -13, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(26, 56); ctx.quadraticCurveTo(31, 12, 13, -6); ctx.stroke();
      // pale fur collar at the hood's base
      ctx.fillStyle = Art.alpha('bone', 0.9);
      ctx.beginPath(); ctx.ellipse(-20, 55, 11, 5, 0.3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(20, 55, 11, 5, -0.3, 0, TAU); ctx.fill();
      // porcelain mask, pointed at the chin
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.bezierCurveTo(12, 7, 13, 26, 0, 40);
      ctx.bezierCurveTo(-13, 26, -12, 7, 0, 5);
      ctx.closePath();
      ctx.fillStyle = Art.col('paper'); ctx.fill();
      ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 1.8; ctx.stroke();
      // narrow eye slits inside small brass goggle rims
      ctx.fillStyle = Art.col('ink');
      ctx.beginPath(); ctx.ellipse(-4.6, 17, 2.1, 4.8, -0.12, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(4.6, 17, 2.1, 4.8, 0.12, 0, TAU); ctx.fill();
      ctx.strokeStyle = Art.alpha('gold', 0.85); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(-4.6, 17, 3.6, 6.2, -0.12, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(4.6, 17, 3.6, 6.2, 0.12, 0, TAU); ctx.stroke();
      ctx.fillStyle = Art.col('ember');
      ctx.beginPath(); ctx.arc(-4.6, 18, 1, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(4.6, 18, 1, 0, TAU); ctx.fill();
      // hairline crack and a short stitched mouth
      ctx.strokeStyle = Art.alpha('ink', 0.65); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(6, 6); ctx.lineTo(3, 11); ctx.lineTo(6, 15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3, 31); ctx.lineTo(3, 31); ctx.stroke();
      // scarf: neck wrap and a short tail over the left shoulder
      ctx.fillStyle = Art.shade('danger', -0.34);
      ctx.beginPath(); ctx.moveTo(-22, 50); ctx.quadraticCurveTo(0, 62, 22, 50);
      ctx.lineTo(20, 62); ctx.quadraticCurveTo(0, 70, -20, 62); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-18, 56); ctx.lineTo(-34, 70); ctx.lineTo(-30, 82); ctx.lineTo(-12, 66); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = Art.alpha('enemy', 0.4); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-18, 56); ctx.quadraticCurveTo(0, 65, 18, 56); ctx.stroke();
    } else {
      const crowns = [7, 5, 9, 5, 4, 6, 10, 5, 7, 6, 8, 12];
      const n = crowns[crest % crowns.length];
      const spread = crest === 11 ? 0.3 : 0.28;
      const tips = [];
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * spread;
        const mid = i === Math.floor(n / 2);
        const len = mid ? 40 + (crest % 3) * 6 : 22 + (i % 2) * 9 + (crest % 4) * 2;
        tips.push({ x: Math.cos(a) * len, y: Math.sin(a) * len + 8 });
      }
      ctx.beginPath();
      ctx.moveTo(-26, 4);
      for (let i = 0; i < tips.length; i++) { ctx.lineTo(tips[i].x - 4, tips[i].y + 4); ctx.lineTo(tips[i].x + 4, tips[i].y + 4); }
      ctx.lineTo(26, 4); ctx.closePath();
      ctx.fillStyle = Art.col('ink'); ctx.fill();
      ctx.strokeStyle = Art.alpha(glow, 0.9); ctx.lineWidth = 1.8; ctx.stroke();
      for (let i = 0; i < 5; i++) { ctx.fillStyle = Art.col(i % 2 ? 'danger' : 'rune'); ctx.beginPath(); ctx.arc(-18 + i * 9, 0, 1.6, 0, TAU); ctx.fill(); }
    }
    ctx.restore();

    ctx.restore();

    if (flash > 0.02) {
      ctx.save(); ctx.globalAlpha *= flash * 0.5; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(x, y - 20, 44, 84, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  };

  /** Big title / select-screen portrait. */
  Sprites.portrait = function (ctx, x, y, scale, char, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    Sprites.player(ctx, 0, 0, t, { facing: 1, robe: char && char.robe || 'bone', glow: char && char.glow || 'rune', moving: false, crest: (char && char.crest) || 0 });
    ctx.restore();
  };

  // ---------------------------------------------------------------- enemies
  Sprites.enemy = function (ctx, def, x, y, o) {
    o = o || {};
    const t = o.t || 0;
    const r = def.r;
    if (o.elite) {
      Art.glow(ctx, x, y - r * 0.2, r * 2.1, 'danger', 0.18 + Math.sin(t * 3) * 0.05);
      ctx.save(); ctx.strokeStyle = Art.alpha('danger', 0.4); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, r * 1.75, t * 0.8, t * 0.8 + TAU * 0.7); ctx.stroke(); ctx.restore();
    }
    if (o.spawn > 0) {
      // spawn-in: rise out of the floor rune
      ctx.save();
      ctx.globalAlpha = 1 - o.spawn;
      ctx.strokeStyle = Art.alpha('rune', o.spawn); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.8, r * 1.2 * (1 + o.spawn), r * 0.4 * (1 + o.spawn), 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    const look = o.aim || { x: 0, y: 0 };
    const mood = o.mood || 'idle';
    if (!def._gothic) {
      const g = Object.assign({}, def.look);
      g.eyeSize = Math.min(g.eyeSize || 0.26, 0.17);
      if (g.eyes > 2) g.eyes = 1;
      if (!g.eyeStyle || g.eyeStyle === 'round' || g.eyeStyle === 'happy') g.eyeStyle = 'dot';
      if (g.mouth === 'grin' || g.mouth === 'smile') g.mouth = 'teeth';
      const THEME = { heal: 'ally', pickup: 'ember', paper: 'bone', gold: 'ember', rune: 'enemy2', danger: 'enemy', voidc: 'enemy2', water: 'ally', stone: 'stoneLit', ink: 'stone' };
      g.color = Art.shade(THEME[g.color] || g.color, 0.2);
      if (g.patternColor && THEME[g.patternColor]) g.patternColor = THEME[g.patternColor];
      def._gothic = g;
    }
    let hsh = 0; for (let ci = 0; ci < def.id.length; ci++) hsh = (hsh * 31 + def.id.charCodeAt(ci)) >>> 0;
    const gsx = 0.84 + (hsh % 6) * 0.055, gsy = 0.88 + ((hsh >> 3) % 5) * 0.05;
    ctx.save(); ctx.translate(x, y); ctx.scale(gsx, gsy); ctx.translate(-x, -y);
    Art.critterBaked(ctx, x, y, def._gothic, {
      t, walk: o.walk || 0, mood, look,
      facing: look.x < -0.2 ? -1 : 1, flash: o.flash || 0, squash: o.squash || 0,
    });
    ctx.restore();
    if (o.shielded) {
      ctx.save(); ctx.strokeStyle = Art.alpha('ally', 0.5); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, TAU); ctx.stroke(); ctx.restore();
    }
    if (o.burn > 0) {
      ctx.save(); ctx.globalAlpha = 0.8; ctx.fillStyle = Art.col('ember');
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + Math.sin(t * 9 + i * 2) * r * 0.7, y - r - 6 - i * 8, 4 - i, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    if (o.hpFrac != null && o.hpFrac < 1 && o.hpFrac > 0) {
      const w = r * 1.8;
      ctx.fillStyle = Art.alpha('ink', 0.7); ctx.fillRect(x - w / 2, y - r - 20, w, 5);
      ctx.fillStyle = Art.col('danger'); ctx.fillRect(x - w / 2, y - r - 20, w * o.hpFrac, 5);
    }
  };

  // ---------------------------------------------------------------- bosses
  const BOSS_STYLE = {
    marrow_choir: { skulls: 3, crown: 5, tendrils: 0, halo: 'bone', hood: false, flame: false, veil: false },
    cinder_abbot: { skulls: 1, crown: 3, tendrils: 0, halo: 'ember', hood: true, flame: true, veil: false },
    veiled_regent: { skulls: 0, crown: 9, tendrils: 3, halo: 'enemy2', hood: false, flame: false, veil: true },
    bone_tyrant: { skulls: 5, crown: 7, tendrils: 2, halo: 'danger', hood: false, flame: false, veil: false, wide: true, skullColor: 'stoneLit' },
    ashen_bride: { skulls: 0, crown: 5, tendrils: 4, halo: 'paper', hood: false, flame: false, veil: true },
    hollow_king: { skulls: 1, crown: 11, tendrils: 6, halo: 'danger', hood: false, flame: true, veil: false },
    the_unlit: { skulls: 1, crown: 0, tendrils: 6, halo: 'enemy2', hood: true, flame: false, veil: true, dark: false, bright: -0.08 },
  };

  Sprites.boss = function (ctx, def, x, y, t, o) {
    o = o || {};
    const st = BOSS_STYLE[def.id] || BOSS_STYLE.marrow_choir;
    const r = def.r;
    const col = def.color || 'enemy';
    const bob = Math.sin(t * 1.6) * 6;
    const flash = o.flash || 0;
    const alpha = o.alpha == null ? 1 : o.alpha;
    ctx.save();
    ctx.globalAlpha *= alpha;

    // halo rune ring
    ctx.save();
    ctx.translate(x, y - r * 0.9 + bob);
    ctx.rotate(t * 0.25);
    ctx.strokeStyle = Art.alpha(st.halo, 0.42);
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, TAU); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.7); ctx.lineTo(Math.cos(a + 0.05) * r * 2.15, Math.sin(a + 0.05) * r * 2.15); ctx.stroke();
    }
    ctx.restore();
    Art.groundShadow(ctx, x, y + r * 0.9, r * 2.6, r * 0.8, 0.55);

    ctx.save();
    ctx.translate(0, bob);
    if (st.wide) { ctx.translate(x, y); ctx.scale(1.32, 0.92); ctx.translate(-x, -y); }
    // tendrils behind
    for (let i = 0; i < st.tendrils; i++) {
      const m = i % 2 ? 1 : -1, k = Math.floor(i / 2);
      ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + m * r * 0.5, y + r * 0.2);
      ctx.quadraticCurveTo(x + m * (r * 1.3 + k * 20), y + r * 0.1 + Math.sin(t * 2 + i) * 20, x + m * (r * 1.7 + k * 26), y + r * 0.7 + Math.sin(t * 1.4 + i) * 24);
      ctx.stroke();
      ctx.strokeStyle = Art.col('blood'); ctx.lineWidth = 6; ctx.stroke();
    }
    // robe
    Art.layers(ctx, x, y, [
      { shape: 'smooth', pts: [[-r * 0.95, r * 0.9], [-r * 0.8, -r * 0.1], [-r * 0.5, -r * 0.8], [0, -r * 0.95], [r * 0.5, -r * 0.8], [r * 0.8, -r * 0.1], [r * 0.95, r * 0.9], [r * 0.6, r * 0.7], [r * 0.4, r], [r * 0.15, r * 0.72], [-r * 0.1, r], [-r * 0.35, r * 0.7], [-r * 0.6, r * 0.95]],
        fill: st.dark ? 'voidc' : Art.shade(col, st.bright != null ? st.bright : -0.28) },
      { shape: 'smooth', pts: [[-r * 0.5, r * 0.8], [-r * 0.45, -r * 0.2], [0, -r * 0.75], [r * 0.45, -r * 0.2], [r * 0.5, r * 0.8], [0, r * 0.6]], fill: st.dark ? Art.mix('voidc', 'enemy2', 0.45) : Art.shade(col, -0.16) },
    ], { shadow: false });
    // rib / chest detail
    ctx.save();
    ctx.strokeStyle = Art.alpha('bone', 0.55); ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(x - r * 0.4 + i * 2, y - r * 0.15 + i * r * 0.17); ctx.quadraticCurveTo(x, y + r * 0.02 + i * r * 0.17, x + r * 0.4 - i * 2, y - r * 0.15 + i * r * 0.17); ctx.stroke();
    }
    ctx.restore();
    // shoulders
    for (const m of [-1, 1]) {
      Art.sticker(ctx, Art.shape.polygon([[0, -r * 0.18], [m * r * 0.35, -r * 0.05], [m * r * 0.15, r * 0.2], [0, r * 0.1]], 6), x + m * r * 0.55, y - r * 0.55, { fill: Art.shade(col, -0.1), r: r * 0.25, shadow: false });
      // arms
      ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 15; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + m * r * 0.62, y - r * 0.45); ctx.quadraticCurveTo(x + m * r * 1.02, y + r * 0.1, x + m * r * 0.9, y + r * 0.55); ctx.stroke();
      ctx.strokeStyle = Art.col(st.dark ? 'voidc' : Art.shade(col, -0.2)); ctx.lineWidth = 9; ctx.stroke();
      // claws
      ctx.strokeStyle = Art.col('bone'); ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x + m * r * 0.9, y + r * 0.55); ctx.lineTo(x + m * (r * 0.95 + i * 8), y + r * 0.78 + Math.abs(i) * 4); ctx.stroke(); }
    }
    // head(s)
    const hy = y - r * 1.02;
    if (st.skulls > 1) {
      for (let i = 0; i < st.skulls; i++) {
        const a = (i / st.skulls - 0.5) * 2.1;
        const sx = x + Math.sin(a) * r * 0.55, sy = hy - Math.cos(a) * r * 0.18;
        Art.sticker(ctx, Art.shape.ellipse(r * 0.26, r * 0.3), sx, sy, { fill: st.skullColor || 'bone', r: r * 0.3, shadow: false, flash: flash });
        ctx.fillStyle = Art.col('ink');
        ctx.beginPath(); ctx.ellipse(sx - r * 0.09, sy, r * 0.055, r * 0.08, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(sx + r * 0.09, sy, r * 0.055, r * 0.08, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = Art.col('danger');
        ctx.beginPath(); ctx.arc(sx - r * 0.09, sy, r * 0.022, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(sx + r * 0.09, sy, r * 0.022, 0, TAU); ctx.fill();
      }
    } else if (st.skulls === 1) {
      Art.sticker(ctx, Art.shape.ellipse(r * 0.32, r * 0.38), x, hy, { fill: st.skullColor || 'bone', r: r * 0.36, shadow: false, flash: flash });
      ctx.fillStyle = Art.col('ink');
      ctx.beginPath(); ctx.ellipse(x - r * 0.12, hy - r * 0.03, r * 0.08, r * 0.1, -0.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + r * 0.12, hy - r * 0.03, r * 0.08, r * 0.1, 0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = Art.col(st.flame ? 'ember' : 'danger');
      ctx.beginPath(); ctx.arc(x - r * 0.12, hy - r * 0.03, r * 0.04, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x + r * 0.12, hy - r * 0.03, r * 0.04, 0, TAU); ctx.fill();
      // jaw
      ctx.fillStyle = Art.col('bone');
      ctx.beginPath(); ctx.ellipse(x, hy + r * 0.22, r * 0.2, r * 0.12, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x + i * r * 0.06, hy + r * 0.16); ctx.lineTo(x + i * r * 0.06, hy + r * 0.28); ctx.stroke(); }
    }
    if (st.veil) {
      ctx.save();
      ctx.fillStyle = Art.alpha(st.dark ? 'voidc' : 'paper', 0.32);
      ctx.beginPath(); ctx.moveTo(x - r * 0.45, hy - r * 0.4); ctx.quadraticCurveTo(x, hy - r * 0.55, x + r * 0.45, hy - r * 0.4);
      ctx.lineTo(x + r * 0.32, hy + r * 0.7 + Math.sin(t * 2) * 6); ctx.lineTo(x - r * 0.32, hy + r * 0.7 + Math.sin(t * 2 + 1) * 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (st.hood) {
      ctx.fillStyle = Art.col(st.dark ? 'voidc' : Art.shade(col, -0.3));
      ctx.beginPath(); ctx.moveTo(x - r * 0.42, hy + r * 0.3); ctx.quadraticCurveTo(x - r * 0.55, hy - r * 0.7, x, hy - r * 0.75); ctx.quadraticCurveTo(x + r * 0.55, hy - r * 0.7, x + r * 0.42, hy + r * 0.3); ctx.quadraticCurveTo(x + r * 0.2, hy - r * 0.1, x, hy - r * 0.12); ctx.quadraticCurveTo(x - r * 0.2, hy - r * 0.1, x - r * 0.42, hy + r * 0.3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 4; ctx.stroke();
    }
    // crown
    if (st.crown > 0) {
      ctx.save();
      ctx.translate(x, hy - r * (st.hood ? 0.6 : 0.42));
      for (let i = 0; i < st.crown; i++) {
        const a = -Math.PI / 2 + (i - (st.crown - 1) / 2) * (2.3 / st.crown);
        const len = r * (i === Math.floor(st.crown / 2) ? 0.75 : 0.4 + (i % 3) * 0.1);
        ctx.strokeStyle = Art.col('ink'); ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.1); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
        ctx.strokeStyle = Art.col(st.dark ? 'voidc' : 'bone'); ctx.lineWidth = 5; ctx.stroke();
        if (i % 2 === 0) { ctx.fillStyle = Art.col('danger'); ctx.beginPath(); ctx.arc(Math.cos(a) * len, Math.sin(a) * len, 3.4, 0, TAU); ctx.fill(); }
      }
      ctx.restore();
    }
    if (st.flame) {
      ctx.save(); ctx.globalAlpha = 0.7;
      for (let i = 0; i < 4; i++) {
        const fx = x + Math.sin(t * 3 + i * 1.7) * r * 0.55, fy = y - r * 0.1 - ((t * 70 + i * 40) % 120);
        ctx.fillStyle = Art.col(i % 2 ? 'pickup' : 'ember');
        ctx.beginPath(); ctx.ellipse(fx, fy, 9 - i, 16 - i * 2, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    if (flash > 0.02) {
      ctx.save(); ctx.globalAlpha *= flash * 0.4; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(x, y - r * 0.2, r * 1.2, r * 1.9, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.restore();
    ctx.restore();
  };

  // ---------------------------------------------------------------- effects
  Sprites.arc = function (ctx, e) {
    const k = e.t / e.life;
    const a0 = e.angle - e.arc / 2, a1 = e.angle + e.arc / 2;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.globalAlpha = (1 - k) * 0.95;
    ctx.strokeStyle = Art.col(e.color || 'paper');
    ctx.lineWidth = e.width || 16;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, e.range, a0 + (a1 - a0) * k * 0.9, a1); ctx.stroke();
    ctx.strokeStyle = Art.alpha('paper', (1 - k) * 0.6);
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, e.range + 4, a0, a1); ctx.stroke();
    ctx.restore();
  };

  Sprites.beam = function (ctx, e) {
    const k = e.t / e.life;
    ctx.save();
    ctx.globalAlpha = 1 - k;
    ctx.translate(e.x, e.y); ctx.rotate(e.angle);
    const g = ctx.createLinearGradient(0, 0, e.len, 0);
    g.addColorStop(0, Art.alpha(e.color || 'paper', 0.9));
    g.addColorStop(1, Art.alpha(e.color || 'paper', 0.05));
    ctx.fillStyle = g;
    ctx.fillRect(0, -e.width * (1 - k * 0.5) / 2, e.len, e.width * (1 - k * 0.5));
    ctx.fillStyle = Art.alpha('paper', 0.8 * (1 - k));
    ctx.fillRect(0, -2, e.len, 4);
    ctx.restore();
  };

  Sprites.ring = function (ctx, e) {
    const k = e.t / e.life;
    const r = e.r0 + (e.r1 - e.r0) * Art.ease.outCubic(k);
    ctx.save();
    ctx.globalAlpha = (1 - k) * 0.9;
    ctx.strokeStyle = Art.col(e.color || 'pickup');
    ctx.lineWidth = e.width || 8;
    ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, TAU); ctx.stroke();
    ctx.globalAlpha *= 0.5;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(e.x, e.y, r * 0.9, 0, TAU); ctx.stroke();
    ctx.restore();
  };

  Sprites.orb = function (ctx, x, y, r, color, t, spin) {
    Art.glow(ctx, x, y, r * 2.4, color, 0.22);
    ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
    Art.sticker(ctx, Art.shape.poly(r > 14 ? 6 : 4, r, spin, 0.2), 0, 0, { fill: color, r, shadow: false });
    ctx.restore();
    ctx.fillStyle = Art.alpha('paper', 0.7);
    ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.22, 0, TAU); ctx.fill();
  };

  Sprites.soul = function (ctx, x, y, t, s) {
    const bob = Math.sin(t * 5) * 3;
    Art.glow(ctx, x, y + bob, s * 2.2, 'pickup', 0.3);
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.fillStyle = Art.col('pickup');
    ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = Art.alpha('paper', 0.9);
    ctx.beginPath(); ctx.arc(-s * 0.12, -s * 0.12, s * 0.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = Art.alpha('pickup', 0.5); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.75 + Math.sin(t * 4) * 2, 0, TAU * 0.7); ctx.stroke();
    ctx.restore();
  };

  Sprites.coin = function (ctx, x, y, t, s) {
    const squash = Math.abs(Math.sin(t * 3.5));
    ctx.save(); ctx.translate(x, y + Math.sin(t * 4) * 3);
    ctx.fillStyle = Art.col('ink');
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.52 * (0.3 + squash * 0.7) + 2, s * 0.52 + 2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = Art.col('gold');
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.5 * (0.3 + squash * 0.7), s * 0.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = Art.alpha('paper', 0.6 * squash);
    ctx.beginPath(); ctx.arc(-s * 0.1, -s * 0.1, s * 0.16, 0, TAU); ctx.fill();
    ctx.restore();
  };

  Sprites.heart = function (ctx, x, y, t, s) {
    Art.glow(ctx, x, y, s * 1.8, 'heal', 0.25);
    Art.sticker(ctx, Art.shape.heart(s * 0.5), x, y + Math.sin(t * 4) * 3, { fill: 'heal', r: s * 0.5, shadow: false });
  };

  Sprites.bullet = function (ctx, b) {
    const s = b.r;
    if (b.kind === 'enemy') {
      Art.glow(ctx, b.x, b.y, s * 2.6, b.color || 'danger', 0.28);
      ctx.fillStyle = Art.col(b.color || 'danger');
      ctx.beginPath(); ctx.arc(b.x, b.y, s, 0, TAU); ctx.fill();
      ctx.fillStyle = Art.alpha('ink', 0.7);
      ctx.beginPath(); ctx.arc(b.x, b.y, s * 0.5, 0, TAU); ctx.fill();
      return;
    }
    if (b.style === 'nail') {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.fillStyle = Art.col(b.color || 'paper');
      ctx.fillRect(-s * 1.6, -s * 0.3, s * 3.2, s * 0.6);
      ctx.restore();
      return;
    }
    if (b.style === 'shard') {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.spin || 0);
      Art.sticker(ctx, Art.shape.poly(3, s * 1.3, 0, 0.1), 0, 0, { fill: b.color || 'rare', r: s, shadow: false });
      ctx.restore();
      return;
    }
    Art.glow(ctx, b.x, b.y, s * 3, b.color || 'pickup', 0.25);
    ctx.fillStyle = Art.col(b.color || 'pickup');
    ctx.beginPath(); ctx.arc(b.x, b.y, s, 0, TAU); ctx.fill();
    ctx.fillStyle = Art.alpha('paper', 0.85);
    ctx.beginPath(); ctx.arc(b.x - s * 0.25, b.y - s * 0.25, s * 0.4, 0, TAU); ctx.fill();
  };

  Sprites.mine = function (ctx, m, t) {
    Art.groundShadow(ctx, m.x, m.y + 6, 46, 16, 0.4);
    const pulse = 1 + Math.sin(t * 6 + m.x) * 0.08;
    Art.sticker(ctx, Art.shape.circle(20 * pulse), m.x, m.y, { fill: m.armed ? 'danger' : 'stone', r: 20, shadow: false });
    ctx.strokeStyle = Art.alpha('ink', 0.8); ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t; ctx.beginPath(); ctx.moveTo(m.x + Math.cos(a) * 20, m.y + Math.sin(a) * 20); ctx.lineTo(m.x + Math.cos(a) * 30, m.y + Math.sin(a) * 30); ctx.stroke(); }
  };

  Sprites.wisp = function (ctx, w, t) {
    Art.glow(ctx, w.x, w.y, 44, w.color || 'ally', 0.25);
    ctx.save(); ctx.translate(w.x, w.y + Math.sin(t * 4 + w.seed) * 4);
    Art.sticker(ctx, Art.shape.blob(13, 3, 0.25, 7), 0, 0, { fill: w.color || 'ally', r: 13, shadow: false });
    ctx.fillStyle = Art.col('ink');
    ctx.beginPath(); ctx.arc(-4, -2, 2.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -2, 2.6, 0, TAU); ctx.fill();
    ctx.restore();
  };

  Sprites.telegraphCircle = function (ctx, x, y, r, p, color) {
    Art.telegraph(ctx, x, y, 'circle', { r }, p, color || 'danger');
  };

  Sprites.telegraphLine = function (ctx, x, y, len, angle, width, p, color) {
    Art.telegraph(ctx, x, y, 'line', { len, width, angle }, p, color || 'danger');
  };
})();

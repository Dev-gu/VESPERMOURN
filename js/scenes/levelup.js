/* levelup.js — choose one of three boons. Blocks play until a choice is made. */
(function () {
  'use strict';
  const E = window.Engine, I = E.input, Art = window.Art, Sfx = window.Sfx, D = window.DATA, UI = window.UI;
  let offers = [], sel = 0, boxes = [], run = null;

  E.scene('levelup', {
    enter() {
      run = Run.current;
      roll();
      Sfx.play('levelup', { vol: 0.7 });
    },
    update() {
      run = Run.current;
      if (!run) return;
      if (I.pressed('left') || I.pressed('up')) { sel = (sel + offers.length - 1) % offers.length; Sfx.play('ui_hover', { vol: 0.5 }); }
      if (I.pressed('right') || I.pressed('down')) { sel = (sel + 1) % offers.length; Sfx.play('ui_hover', { vol: 0.5 }); }
      if (I.pressed('confirm')) pick(sel);
      if (I.pressed('action') && !I.pressed('confirm')) pick(sel);
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (UI.hover(b.x, b.y, b.w, b.h)) {
          if (I.mouse.moved && sel !== i) { sel = i; Sfx.play('ui_hover', { vol: 0.5 }); }
          if (I.mouse.pressed) pick(i);
        }
      }
    },
    uiBoxes() { return boxes; },
    render(ctx) {
      run = Run.current;
      if (!run) return;
      ctx.fillStyle = 'rgba(5,3,4,0.78)'; ctx.fillRect(0, 0, E.W, E.H);
      UI.rune(ctx, E.W / 2, 540, 560, E.time * 0.06, 'rune', 0.13);
      Art.text(ctx, 'ANOINTED', E.W / 2, 118, { size: 60, color: 'paper' });
      Art.text(ctx, `Level ${run.level}  ·  choose a boon`, E.W / 2, 178, { size: 32, color: 'common' });
      boxes = [];
      const w = 420, h = 520, gap = 34, x0 = E.W / 2 - (offers.length * w + (offers.length - 1) * gap) / 2, y0 = 250;
      offers.forEach((b, i) => {
        const x = x0 + i * (w + gap);
        boxes.push({ id: 'boon_' + b.id, text: b.name, x, y: y0, w, h });
        const state = i === sel ? 'selected' : UI.hover(x, y0, w, h) ? 'hover' : 'idle';
        const rar = D.rarities[b.rarity];
        UI.card(ctx, x, y0, w, h, state, Art.col(rar.color));
        Art.badge(ctx, b.icon, x + w / 2, y0 + 100, 92, { rarity: b.rarity, t: E.time });
        Art.text(ctx, b.name, x + w / 2, y0 + 186, { size: 38, color: 'paper', maxWidth: w - 40 });
        Art.text(ctx, rar.name.toUpperCase(), x + w / 2, y0 + 230, { size: 26, color: rar.color });
        Art.text(ctx, b.desc, x + w / 2, y0 + 300, { size: 32, color: 'text', wrap: w - 60, lineHeight: 1.25, maxWidth: w - 60 });
        UI.keycap(ctx, x + w / 2, y0 + h - 46, String(i + 1));
      });
      Art.text(ctx, '← → to choose  ·  Enter to take it  ·  or click a card', E.W / 2, 842, { size: 28, color: 'common' });
    },
  });

  function roll() {
    offers = [];
    const used = new Set();
    let guard = 0;
    while (offers.length < 3 && guard++ < 40) {
      const b = Run.randomBoon(run);
      if (used.has(b.id)) continue;
      used.add(b.id);
      offers.push(b);
    }
    sel = 0;
  }
  function pick(i) {
    const b = offers[i];
    if (!b) return;
    Run.applyBoon(run, b);
    if (run.pendingLevels > 0) {
      roll();
      E.particles.clear();
      E.particles.spawn(run.player.x, run.player.y, { n: 16, color: ['pickup', 'paper'], speed: 300, life: 0.5, size: 10 });
    } else {
      E.pop();
    }
  }
})();

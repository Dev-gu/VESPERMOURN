/*
 * ui.js — shared menu, background and card helpers. Every clickable box is exposed so the
 * dev hook can click by id and `look` can label it.
 */
(function () {
  'use strict';
  const Art = window.Art;
  const E = window.Engine;
  const I = window.Engine.input;
  const Sfx = window.Sfx;
  const UI = window.UI = {};
  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------- pointer helpers
  UI.hover = function (x, y, w, h) {
    const m = I.mouse;
    return m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  };
  UI.clicked = function (x, y, w, h) {
    return UI.hover(x, y, w, h) && I.mouse.pressed;
  };
  UI.moved = function () { return I.mouse.moved; };

  // ---------------------------------------------------------------- vertical menu
  /**
   * UI.Menu([{id,label,action,disabled,note}], { x (centre), y (top), w, h, gap, size, columns })
   */
  UI.Menu = function (items, o) {
    o = o || {};
    const x = o.x, y = o.y, w = o.w || 420, h = o.h || 80, gap = o.gap == null ? 16 : o.gap;
    const cols = o.columns || 1;
    const m = { items, sel: o.start || 0, boxes: [], press: 0, columns: cols };
    m.layout = () => {
      m.boxes = items.map((it, i) => {
        const c = i % cols, r = Math.floor(i / cols);
        return { id: it.id, text: typeof it.label === 'function' ? it.label() : it.label, x: x - (cols * w + (cols - 1) * gap) / 2 + c * (w + gap), y: y + r * (h + gap), w, h, disabled: !!it.disabled };
      });
    };
    const findNext = (dir) => {
      let i = m.sel;
      for (let k = 0; k < items.length; k++) {
        i = (i + dir + items.length) % items.length;
        if (!items[i].disabled) { m.sel = i; return; }
      }
    };
    m.update = () => {
      m.layout();
      if (I.pressed('down') || (cols === 1 && I.pressed('right'))) findNext(1);
      if (I.pressed('up') || (cols === 1 && I.pressed('left'))) findNext(-1);
      const mo = I.mouse;
      m.boxes.forEach((b, i) => {
        if (!UI.hover(b.x, b.y, b.w, b.h)) return;
        if (mo.moved && m.sel !== i && !b.disabled) { m.sel = i; Sfx.play('ui_hover', { vol: 0.5 }); }
        if (mo.pressed && !b.disabled) fire(i);
      });
      if (I.pressed('confirm') && !items[m.sel].disabled) fire(m.sel);
    };
    function fire(i) {
      if (items[i].disabled) { Sfx.play('ui_deny', { vol: 0.4 }); return; }
      Sfx.play('ui_confirm', { vol: 0.6 });
      items[i].action();
    }
    m.render = ctx => {
      m.layout();
      m.boxes.forEach((b, i) => {
        const label = typeof items[i].label === 'function' ? items[i].label() : items[i].label;
        Art.button(ctx, b.x, b.y, b.w, b.h, label, b.disabled ? 'disabled' : (i === m.sel ? 'selected' : 'idle'), { size: o.size || h * 0.38 });
        if (items[i].note) Art.text(ctx, items[i].note, b.x + b.w, b.y + b.h / 2, { size: 26, align: 'right', color: 'common', alpha: 0.9 });
      });
    };
    m.layout();
    return m;
  };

  // ---------------------------------------------------------------- screen dressing
  UI.bg = function (ctx, t, o) {
    o = o || {};
    ctx.fillStyle = Art.col('bg0'); ctx.fillRect(0, 0, E.W, E.H);
    Art.backdrop(ctx, E.W, E.H, { type: o.type || 'noise', colors: ['bg0', Art.shade('bg0', 0.035)], size: o.size || 96, seed: 3, t, scrollY: t * 6 });
    // huge faint rune circle
    UI.rune(ctx, o.runeX || E.W / 2, o.runeY || E.H / 2, o.runeR || 420, t * 0.08, o.runeColor || 'rune', 0.10);
    Art.vignette(ctx, E.W, E.H, 0.55);
  };

  UI.rune = function (ctx, x, y, r, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.strokeStyle = Art.alpha(color || 'rune', alpha == null ? 0.2 : alpha);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, TAU); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke();
      if (i % 3 === 0) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.30, Math.sin(a) * r * 0.30);
        ctx.lineTo(Math.cos(a + 0.26) * r * 0.5, Math.sin(a + 0.26) * r * 0.5);
        ctx.lineTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + 0.3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); ctx.lineTo(Math.cos(a + TAU / 3) * r * 0.72, Math.sin(a + TAU / 3) * r * 0.72); ctx.stroke();
    }
    ctx.restore();
  };

  UI.ash = function (ctx, t, count, color) {
    const n = count || 40;
    for (let i = 0; i < n; i++) {
      const seed = i * 37.7;
      const x = ((Math.sin(seed) * 0.5 + 0.5) * 2000 + Math.sin(t * 0.3 + i) * 40) % 1920;
      const y = ((t * (16 + (i % 7) * 7) + i * 97) % 1200) - 60;
      const s = 1.5 + (i % 4);
      ctx.fillStyle = Art.alpha(color || 'bone', 0.06 + (i % 5) * 0.025);
      ctx.fillRect(x, y, s, s);
    }
  };

  UI.header = function (ctx, title, sub, y) {
    Art.text(ctx, title, E.W / 2, y || 80, { size: 64, color: 'paper', maxWidth: 1500 });
    if (sub) Art.text(ctx, sub, E.W / 2, (y || 80) + 56, { size: 30, color: 'common' });
  };

  UI.hint = function (ctx, text, y) {
    Art.text(ctx, text, E.W / 2, y || (E.H - 34), { size: 28, color: 'common', alpha: 0.9, maxWidth: 1750 });
  };

  UI.divider = function (ctx, y, x0, x1) {
    ctx.save(); ctx.strokeStyle = Art.alpha('rune', 0.35); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0 || 120, y); ctx.lineTo(x1 || 1800, y); ctx.stroke();
    ctx.restore();
  };

  /** Generic card frame; returns nothing. state: 'idle'|'hover'|'selected'|'locked'|'sold' */
  UI.card = function (ctx, x, y, w, h, state, accent) {
    const fill = state === 'hover' || state === 'selected' ? Art.shade('ui', 0.05) : 'ui';
    Art.panel(ctx, x, y, w, h, { fill, radius: 18, outline: state === 'selected' ? 'paper' : 'ink', lw: state === 'selected' ? 4 : 3 });
    if (accent) {
      ctx.save();
      ctx.fillStyle = Art.alpha(accent, state === 'hover' || state === 'selected' ? 0.22 : 0.12);
      ctx.fillRect(x + 6, y + 6, w - 12, 8);
      ctx.restore();
    }
    if (state === 'locked' || state === 'sold') {
      ctx.save(); ctx.fillStyle = 'rgba(4,2,3,0.55)'; ctx.fillRect(x + 3, y + 3, w - 6, h - 6); ctx.restore();
    }
  };

  UI.pips = function (ctx, x, y, n, total, color) {
    for (let i = 0; i < total; i++) {
      ctx.fillStyle = i < n ? Art.col(color || 'danger') : Art.alpha('ink', 0.6);
      ctx.beginPath(); ctx.arc(x + i * 16, y, 5, 0, TAU); ctx.fill();
    }
  };

  UI.label = function (ctx, text, x, y, o) {
    o = o || {};
    Art.text(ctx, text, x, y, { size: o.size || 30, color: o.color || 'text', align: o.align || 'left', maxWidth: o.maxWidth, alpha: o.alpha });
  };

  UI.gold = function (ctx, x, y, amount) {
    Art.icon(ctx, 'coin', x, y, 34, {});
    Art.text(ctx, String(Math.floor(amount)), x + 26, y, { size: 36, align: 'left', color: 'gold' });
  };

  UI.iconBox = function (ctx, x, y, size, opts) {
    Art.badge(ctx, opts.icon || 'orb', x, y, size, { rarity: opts.rarity || 'common', t: opts.t || E.time });
  };

  /** Numbered key hint under cards. */
  UI.keycap = function (ctx, x, y, label) {
    Art.panel(ctx, x - 22, y - 18, 44, 36, { fill: 'uiLight', radius: 8 });
    Art.text(ctx, label, x, y, { size: 26, color: 'paper' });
  };
})();

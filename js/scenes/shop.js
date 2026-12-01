/* shop.js — between-wave shop: 4 offers, reroll, heal, continue. */
(function () {
  'use strict';
  const E = window.Engine, I = E.input, Art = window.Art, Sfx = window.Sfx, D = window.DATA, UI = window.UI;
  let run = null, boxes = [], buttons = [], sel = 0;

  E.scene('shop', {
    enter() {
      run = Run.current;
      if (!run.shop) Run.rollShop(run);
      run.shopOpen = true;
      Run.saveRun(run, { shop: run.shop });
      sel = 0;
      Music.setIntensity(0.3);
      Sfx.play('ui_open', { vol: 0.6 });
    },
    update() {
      run = Run.current;
      if (!run || !run.shop) return;
      const offers = run.shop.offers;
      if (I.pressed('left')) { sel = Math.max(0, sel - 1); Sfx.play('ui_hover', { vol: 0.4 }); }
      if (I.pressed('right')) { sel = Math.min(offers.length - 1, sel + 1); Sfx.play('ui_hover', { vol: 0.4 }); }
      if (I.pressed('confirm')) { buy(sel); return; }
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (UI.hover(b.x, b.y, b.w, b.h)) {
          if (I.mouse.moved && sel !== i) { sel = i; Sfx.play('ui_hover', { vol: 0.4 }); }
          if (I.mouse.pressed) buy(i);
        }
      }
      if (I.pressed('action') && offers[sel]) buy(sel);
      if (I.pressed('back')) { cont(); return; }
      for (let k = 1; k <= 5; k++) if (I.pressedKeys.has('Digit' + k)) buy(k - 1);
      if (I.pressedKeys.has('KeyR')) doReroll();
      if (I.pressedKeys.has('KeyH')) doHeal();
      if (I.pressedKeys.has('KeyC')) cont();
      for (const b of buttons) {
        if (UI.clicked(b.x, b.y, b.w, b.h) && b.action) b.action();
      }
    },
    uiBoxes() { return boxes.concat(buttons.map(b => ({ id: b.id, text: b.label, x: b.x, y: b.y, w: b.w, h: b.h }))); },
    render(ctx) {
      run = Run.current;
      if (!run || !run.shop) return;
      const t = E.time;
      ctx.fillStyle = 'rgba(5,3,4,0.86)'; ctx.fillRect(0, 0, E.W, E.H);
      UI.rune(ctx, E.W / 2, 520, 600, t * 0.05, 'rune', 0.10);
      Art.text(ctx, 'BETWEEN DREAMS', E.W / 2, 92, { size: 56, color: 'paper' });
      const cleared = run.wave;
      Art.text(ctx, `Wave ${cleared} cleared  ·  +${run.lastBonus || 0} gold`, E.W / 2, 146, { size: 30, color: 'common' });
      Art.panel(ctx, 1320, 40, 500, 64, { fill: 'ui', radius: 14, shadow: false });
      UI.gold(ctx, 1356, 72, run.gold);
      const nextLabel = run.wave >= D.wavesPerChapter ? (run.chapter >= 12 ? 'THE DREAMER' : 'BOSS') : 'W' + (run.wave + 1);
      Art.text(ctx, 'NEXT  ' + nextLabel, 1866, 72, { size: 28, align: 'right', color: 'common' });

      boxes = [];
      const offers = run.shop.offers;
      const w = 400, h = 440, gap = 24, x0 = E.W / 2 - (offers.length * w + (offers.length - 1) * gap) / 2, y0 = 218;
      offers.forEach((o, i) => {
        const x = x0 + i * (w + gap);
        boxes.push({ id: 'offer_' + i, text: offerName(o), x, y: y0, w, h });
        const def = o.kind === 'weapon' ? D.weaponById[o.id] : o.kind === 'candle' ? { name: 'The Black Candle', rarity: 'legendary', desc: '+60% damage, -15 max health. A secret.', icon: 'flame', tint: 'danger' } : D.itemById[o.id];
        if (!def) return;
        const rar = D.rarities[def.rarity] || D.rarities.common;
        const hover = UI.hover(x, y0, w, h);
        const afford = run.gold >= o.price;
        UI.card(ctx, x, y0, w, h, o.sold ? 'sold' : hover || i === sel ? (i === sel ? 'selected' : 'hover') : 'idle', Art.col(rar.color));
        Art.badge(ctx, def.icon, x + w / 2, y0 + 88, 84, { rarity: def.rarity, t });
        Art.text(ctx, def.name, x + w / 2, y0 + 166, { size: 34, color: 'paper', maxWidth: w - 40 });
        Art.text(ctx, rar.name.toUpperCase(), x + w / 2, y0 + 204, { size: 26, color: rar.color });
        Art.text(ctx, def.desc || '', x + w / 2, y0 + 268, { size: 30, color: 'text', wrap: w - 56, lineHeight: 1.22, maxWidth: w - 56 });
        if (o.kind === 'weapon') {
          const merges = run.weapons.some(wp => wp.def.id === o.id && wp.tier < D.weaponTier.max);
          if (merges) Art.text(ctx, 'Merges with your copy', x + w / 2, y0 + 360, { size: 26, color: 'pickup' });
          else if (run.weapons.length >= run.stats.slots) Art.text(ctx, 'Replaces your weakest', x + w / 2, y0 + 360, { size: 26, color: 'common' });
        }
        // price
        ctx.save(); ctx.globalAlpha = o.sold ? 0.4 : 1;
        Art.icon(ctx, 'coin', x + w / 2 - 42, y0 + h - 46, 32, {});
        Art.text(ctx, String(o.price), x + w / 2 + 6, y0 + h - 46, { size: 36, align: 'left', color: afford ? 'gold' : 'danger' });
        ctx.restore();
        if (o.sold) Art.text(ctx, 'TAKEN', x + w / 2, y0 + 260, { size: 40, color: 'heal' });
        UI.keycap(ctx, x + 30, y0 + 30, String(i + 1));
      });

      buttons = [];
      const rollCost = run.shop.rerollCost;
      const canRoll = run.gold >= rollCost && run.shop.rerolls < D.config.shop.maxRerolls;
      const canHeal = run.gold >= D.config.shop.healCost && run.player.hp < run.stats.maxHp;
      addBtn(ctx, 'reroll', `Reroll  ${rollCost}`, 124, 736, 360, 90, canRoll, doReroll);
      addBtn(ctx, 'heal', `Mend +${D.config.shop.healAmt}  ${D.config.shop.healCost}`, 508, 736, 360, 90, canHeal, doHeal);
      addBtn(ctx, 'continue', run.wave === D.wavesPerChapter && run.mode === 'campaign' ? 'Descend' : 'Next Wave', 1420, 736, 376, 90, true, cont);
      Art.text(ctx, `Health ${Math.ceil(run.player.hp)} / ${run.stats.maxHp}      Items ${run.items.length}      Weapons ${run.weapons.length}/${run.stats.slots}`,
        E.W / 2, 872, { size: 30, color: 'common' });
      UI.hint(ctx, 'Click an offer or press 1-4  ·  R reroll  ·  H mend  ·  Enter to continue');
    },
  });

  function addBtn(ctx, id, label, x, y, w, h, enabled, action) {
    buttons.push({ id, label, x, y, w, h, action });
    Art.button(ctx, x, y, w, h, label, !enabled ? 'disabled' : UI.hover(x, y, w, h) ? 'hover' : 'idle', { size: 32 });
  }
  function offerName(o) {
    if (o.kind === 'weapon') return D.weaponById[o.id].name;
    if (o.kind === 'candle') return 'The Black Candle';
    return D.itemById[o.id].name;
  }
  function buy(i) {
    const o = run.shop.offers[i];
    if (!o) return;
    const def = o.kind === 'weapon' ? D.weaponById[o.id] : o.kind === 'item' ? D.itemById[o.id] : null;
    if (o.sold) return;
    if (run.gold < o.price) { Sfx.play('ui_deny', { vol: 0.6 }); return; }
    const wasMerge = o.kind === 'weapon' && run.weapons.some(wp => wp.def.id === o.id && wp.tier < D.weaponTier.max);
    if (Run.buy(run, o)) {
      Sfx.play('ui_buy', { vol: 0.8 });
      if (wasMerge) Sfx.play('ui_merge', { vol: 0.8 });
      run.toasts.push({ text: (def ? def.name : 'The Black Candle') + ' taken', color: 'heal' });
      if (o.kind === 'candle') Sfx.play('secret', { vol: 0.8 });
    }
  }
  function doReroll() {
    if (Run.reroll(run)) { Sfx.play('ui_confirm', { vol: 0.6 }); sel = 0; }
  }
  function doHeal() {
    if (Run.heal(run)) { run.toasts.push({ text: 'Mended', color: 'heal' }); }
  }
  function cont() {
    Sfx.play('ui_confirm', { vol: 0.7 });
    run.shopOpen = false;
    Run.finishShop(run);
    E.pop();
  }
})();

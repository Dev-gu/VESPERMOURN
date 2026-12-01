/* meta.js — codex (bestiary / relics / weapons / secrets), achievements, reliquary. */
(function () {
  'use strict';
  const E = window.Engine, I = E.input, Art = window.Art, Sfx = window.Sfx, D = window.DATA, UI = window.UI;
  let tab = 0, page = 0, boxes = [], tabs = [], backBox = null, lastClick = 0;
  const PER_PAGE = [15, 15, 15, 5];

  function codexList(i) {
    if (i === 0) return D.enemies.filter(e => !e.hiddenFromCodex);
    if (i === 1) return D.items;
    if (i === 2) return D.weapons;
    return D.secrets;
  }
  function seenId(i, item) {
    const seen = Game.progress.seen || {};
    if (i === 0) return !!(seen.enemies && seen.enemies[item.id]);
    if (i === 1) return !!(seen.items && seen.items[item.id]);
    if (i === 2) return !!(seen.weapons && seen.weapons[item.id]);
    return !!Game.progress.secrets[item.id];
  }

  E.scene('codex', {
    enter() { tab = 0; page = 0; backBox = null; Music.play('menu', { seed: 17, intensity: 0.35 }); },
    update() {
      if (I.pressed('back')) { Sfx.play('ui_back', { vol: 0.6 }); if (E.base() === E.current()) E.go('title'); else E.pop(); return; }
      if (I.pressed('left')) { page = Math.max(0, page - 1); Sfx.play('ui_hover', { vol: 0.4 }); }
      if (I.pressed('right')) { page = Math.min(pages() - 1, page + 1); Sfx.play('ui_hover', { vol: 0.4 }); }
      tabs.forEach((b, i) => { if (UI.clicked(b.x, b.y, b.w, b.h)) { tab = i; page = 0; Sfx.play('ui_confirm', { vol: 0.5 }); } });
      if (backBox && UI.clicked(backBox.x, backBox.y, backBox.w, backBox.h)) { Sfx.play('ui_back', { vol: 0.6 }); if (E.base() === E.current()) E.go('title'); else E.pop(); }
      const prev = { x: 60, y: E.H - 90, w: 110, h: 56 }, next = { x: E.W - 170, y: E.H - 90, w: 110, h: 56 };
      if (I.mouse.pressed) {
        if (UI.hover(prev.x, prev.y, prev.w, prev.h)) page = Math.max(0, page - 1);
        if (UI.hover(next.x, next.y, next.w, next.h)) page = Math.min(pages() - 1, page + 1);
      }
    },
    uiBoxes() { return tabs.concat([backBox]); },
    render(ctx) {
      const pr = Game.progress;
      UI.bg(ctx, E.time, { runeR: 560 });
      const titles = ['BESTIARY', 'RELICS', 'WEAPONS', 'SECRETS'];
      Art.text(ctx, 'CODEX', E.W / 2, 66, { size: 52, color: 'paper' });
      tabs = [];
      const tw = 260, tg = 16, tx0 = E.W / 2 - (4 * tw + 3 * tg) / 2;
      for (let i = 0; i < 4; i++) {
        const x = tx0 + i * (tw + tg), y = 112;
        tabs.push({ id: 'tab_' + i, text: titles[i], x, y, w: tw, h: 56 });
        Art.button(ctx, x, y, tw, 56, titles[i], tab === i ? 'selected' : UI.hover(x, y, tw, 56) ? 'hover' : 'idle', { size: 28 });
      }
      const list = codexList(tab);
      const per = PER_PAGE[tab], start = page * per;
      const items = list.slice(start, start + per);
      boxes = [];
      const cols = 3, w = 560, h = 124, gap = 16, gy = 14;
      const x0 = E.W / 2 - (cols * w + (cols - 1) * gap) / 2;
      items.forEach((it, i) => {
        const x = x0 + (i % cols) * (w + gap), y = 200 + Math.floor(i / cols) * (h + gy);
        boxes.push({ id: 'codex_' + it.id, text: it.name, x, y, w, h });
        const seen = seenId(tab, it);
        UI.card(ctx, x, y, w, h, UI.hover(x, y, w, h) ? 'hover' : 'idle', seen ? 'rune' : 'common');
        if (tab === 3) {
          Art.icon(ctx, seen ? 'eye' : 'lock', x + 50, y + h / 2, 38, {});
          Art.text(ctx, seen ? it.name : '???', x + 86, y + 38, { size: 32, align: 'left', color: seen ? 'legendary' : 'common', maxWidth: w - 100 });
          Art.text(ctx, seen ? it.desc : it.hint, x + 86, y + 80, { size: 26, align: 'left', color: seen ? 'text' : 'bone', maxWidth: w - 100, wrap: w - 100, ow: 4 });
        } else {
          Art.badge(ctx, tab === 0 ? 'skull' : it.icon || 'orb', x + 56, y + h / 2, 52, { rarity: it.rarity || 'common', t: 0 });
          Art.text(ctx, seen ? it.name : '???', x + 100, y + 40, { size: 32, align: 'left', color: seen ? 'paper' : 'common', maxWidth: w - 116 });
          const sub = seen ? (tab === 0 ? (it.desc || '') : (it.desc || '')) : tab === 0 ? 'Not yet encountered.' : 'Not yet found.';
          Art.text(ctx, sub, x + 100, y + 82, { size: 26, align: 'left', color: seen ? 'common' : 'common', maxWidth: w - 120, wrap: w - 120, alpha: seen ? 1 : 0.7 });
        }
      });
      const pages_n = pages();
      Art.text(ctx, `${start + 1}-${Math.min(start + per, list.length)} of ${list.length}`, E.W / 2, E.H - 62, { size: 30, color: 'common' });
      if (page > 0) Art.button(ctx, 60, E.H - 90, 110, 56, '◂', UI.hover(60, E.H - 90, 110, 56) ? 'hover' : 'idle', { size: 30 });
      if (page < pages_n - 1) Art.button(ctx, E.W - 170, E.H - 90, 110, 56, '▸', UI.hover(E.W - 170, E.H - 90, 110, 56) ? 'hover' : 'idle', { size: 30 });
      backBox = { id: 'back', text: 'Back', x: E.W / 2 - 120, y: E.H - 92, w: 240, h: 60 };
      Art.button(ctx, backBox.x, backBox.y, backBox.w, backBox.h, 'Back', UI.hover(backBox.x, backBox.y, backBox.w, backBox.h) ? 'hover' : 'idle', { size: 28 });
    },
  });
  function pages() {
    const list = codexList(tab);
    return Math.max(1, Math.ceil(list.length / PER_PAGE[tab]));
  }

  // ---------------------------------------------------------------- achievements
  let aPage = 0, aBoxes = [], aBack = null;
  E.scene('achievements', {
    enter() { aPage = 0; Music.play('menu', { seed: 23, intensity: 0.35 }); },
    update() {
      if (I.pressed('back')) { Sfx.play('ui_back', { vol: 0.6 }); E.go('title'); return; }
      if (I.pressed('left')) aPage = Math.max(0, aPage - 1);
      if (I.pressed('right')) aPage = Math.min(Math.ceil(D.achievements.length / 14) - 1, aPage + 1);
      if (aBack && UI.clicked(aBack.x, aBack.y, aBack.w, aBack.h)) { Sfx.play('ui_back', { vol: 0.6 }); E.go('title'); }
      const prev = { x: 60, y: E.H - 90, w: 110, h: 56 }, next = { x: E.W - 170, y: E.H - 90, w: 110, h: 56 };
      if (I.mouse.pressed) {
        if (UI.hover(prev.x, prev.y, prev.w, prev.h)) aPage = Math.max(0, aPage - 1);
        if (UI.hover(next.x, next.y, next.w, next.h)) aPage = Math.min(Math.ceil(D.achievements.length / 14) - 1, aPage + 1);
      }
    },
    uiBoxes() { return aBoxes.concat([aBack]); },
    render(ctx) {
      const pr = Game.progress;
      UI.bg(ctx, E.time, { runeR: 600 });
      Art.text(ctx, 'ACHIEVEMENTS', E.W / 2, 70, { size: 52, color: 'paper' });
      const got = D.achievements.filter(a => pr.achievements[a.id]).length;
      Art.text(ctx, `${got} / ${D.achievements.length}  ·  ${pr.cinders} cinders`, E.W / 2, 128, { size: 30, color: 'common' });
      aBoxes = [];
      const per = 14, start = aPage * per;
      const list = D.achievements.slice(start, start + per);
      list.forEach((a, i) => {
        const x = E.W / 2 - 900 + (i % 2) * 920, y = 180 + Math.floor(i / 2) * 112, w = 880, h = 100;
        const done = !!pr.achievements[a.id];
        UI.card(ctx, x, y, w, h, done ? 'selected' : 'idle', done ? 'legendary' : 'common');
        ctx.save(); ctx.globalAlpha = 0.6;
        Art.panel(ctx, x + 72, y + 10, w - 176, h - 20, { fill: 'ink', radius: 8, shadow: false });
        ctx.restore();
        Art.icon(ctx, done ? 'crown' : 'lock', x + 46, y + h / 2, 40, { alpha: done ? 1 : 0.5 });
        Art.text(ctx, a.name, x + 90, y + 32, { size: 32, align: 'left', color: done ? 'legendary' : 'paper', maxWidth: w - 260, ow: 5 });
        Art.text(ctx, a.desc, x + 90, y + 70, { size: 26, align: 'left', color: 'bone', maxWidth: w - 200, ow: 6 });
        Art.panel(ctx, x + w - 214, y + 6, 208, h - 12, { fill: 'ink', radius: 10, shadow: false });
        if (!done) Art.icon(ctx, 'coin', x + w - 140, y + h / 2, 22, { alpha: 0.9 });
        Art.text(ctx, done ? 'EARNED' : '+' + a.cinders, x + w - 56, y + h / 2, { size: 28, align: 'right', color: done ? 'heal' : 'paper', ow: 8 });
      });
      const nPages = Math.max(1, Math.ceil(D.achievements.length / per));
      Art.text(ctx, `Page ${aPage + 1} / ${nPages}`, E.W / 2, E.H - 62, { size: 30, color: 'common' });
      if (aPage > 0) Art.button(ctx, 60, E.H - 90, 110, 56, '◂', UI.hover(60, E.H - 90, 110, 56) ? 'hover' : 'idle', { size: 30 });
      if (aPage < nPages - 1) Art.button(ctx, E.W - 170, E.H - 90, 110, 56, '▸', UI.hover(E.W - 170, E.H - 90, 110, 56) ? 'hover' : 'idle', { size: 30 });
      aBack = { id: 'back', text: 'Back', x: E.W / 2 - 120, y: E.H - 92, w: 240, h: 60 };
      Art.button(ctx, aBack.x, aBack.y, aBack.w, aBack.h, 'Back', UI.hover(aBack.x, aBack.y, aBack.w, aBack.h) ? 'hover' : 'idle', { size: 28 });
    },
  });

  // ---------------------------------------------------------------- reliquary (meta upgrades)
  let relBoxes = [], relBack = null, relSel = 0;
  E.scene('reliquary', {
    enter() { relSel = 0; Music.play('menu', { seed: 29, intensity: 0.4 }); },
    update() {
      if (I.pressed('back')) { Sfx.play('ui_back', { vol: 0.6 }); E.go('title'); return; }
      if (I.pressed('right')) relSel = Math.min(D.reliquary.length - 1, relSel + 1);
      if (I.pressed('left')) relSel = Math.max(0, relSel - 1);
      if (I.pressed('down')) relSel = Math.min(D.reliquary.length - 1, relSel + 2);
      if (I.pressed('up')) relSel = Math.max(0, relSel - 2);
      relBoxes.forEach((b, i) => {
        if (UI.hover(b.x, b.y, b.w, b.h) && I.mouse.pressed) { relSel = i; buyNode(D.reliquary[i]); }
      });
      if (I.pressed('confirm')) buyNode(D.reliquary[relSel]);
      if (relBack && UI.clicked(relBack.x, relBack.y, relBack.w, relBack.h)) { Sfx.play('ui_back', { vol: 0.6 }); E.go('title'); }
    },
    uiBoxes() { return relBoxes.concat([relBack]); },
    render(ctx) {
      const pr = Game.progress;
      UI.bg(ctx, E.time, { runeR: 620 });
      Art.text(ctx, 'THE RELIQUARY', E.W / 2, 70, { size: 54, color: 'paper' });
      Art.text(ctx, `Cinders: ${pr.cinders}  ·  permanent rites, kept between runs`, E.W / 2, 132, { size: 30, color: 'legendary' });
      relBoxes = [];
      D.reliquary.forEach((node, i) => {
        const lvl = pr.reliquary[node.id] || 0;
        const cost = node.cost + node.step * lvl;
        const maxed = lvl >= node.max;
        const x = E.W / 2 - 880 + (i % 3) * 596, y = 210 + Math.floor(i / 3) * 300, w = 570, h = 270;
        relBoxes.push({ id: 'reliquary_' + node.id, text: node.name, x, y, w, h });
        const sel = i === relSel;
        UI.card(ctx, x, y, w, h, maxed ? 'selected' : sel ? 'selected' : UI.hover(x, y, w, h) ? 'hover' : 'idle', maxed ? 'legendary' : 'rune');
        Art.badge(ctx, node.icon, x + w / 2, y + 66, 66, { rarity: maxed ? 'legendary' : 'epic', t: E.time });
        Art.text(ctx, node.name, x + w / 2, y + 128, { size: 34, color: 'paper', maxWidth: w - 30 });
        Art.text(ctx, node.desc, x + w / 2, y + 168, { size: 26, color: 'bone', maxWidth: w - 40, ow: 5 });
        UI.pips(ctx, x + w / 2 - node.max * 8 + 8, y + 204, lvl, node.max, maxed ? 'legendary' : 'danger');
        if (maxed) Art.text(ctx, 'COMPLETE', x + w / 2, y + 240, { size: 28, color: 'legendary' });
        else {
          Art.icon(ctx, 'coin', x + w / 2 - 54, y + 240, 26, {});
          Art.text(ctx, String(cost), x + w / 2 - 6, y + 240, { size: 30, align: 'left', color: pr.cinders >= cost ? 'gold' : 'danger' });
        }
      });
      relBack = { id: 'back', text: 'Back', x: E.W / 2 - 130, y: 812, w: 260, h: 56 };
      Art.button(ctx, relBack.x, relBack.y, relBack.w, relBack.h, 'Back', UI.hover(relBack.x, relBack.y, relBack.w, relBack.h) ? 'hover' : 'idle', { size: 28 });
      UI.hint(ctx, 'Click a rite to buy it with cinders  ·  Esc to return');
    },
  });
  function buyNode(node) {
    if (!node) return;
    if (Meta.buyReliquary(Game.progress, node)) Sfx.play('ui_buy', { vol: 0.8 });
    else Sfx.play('ui_deny', { vol: 0.6 });
  }
})();

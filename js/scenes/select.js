/* select.js — character grid and chapter select. */
(function () {
  'use strict';
  const E = window.Engine, I = E.input, Art = window.Art, Sfx = window.Sfx, UI = window.UI, D = window.DATA;
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  let charGrid = [], charSel = 0, charBoxes = [], startBox = null, backBox = null;
  let chapBoxes = [], chapSel = 0, chapStart = null;

  function unlockedChars() { return Meta.unlockedCharacters(Game.progress); }

  E.scene('charsel', {
    enter() {
      Music.play('menu', { seed: 21, intensity: 0.4 });
      const list = D.characters;
      charSel = Math.max(0, list.findIndex(c => unlockedChars().includes(c.id)));
      if (charSel < 0) charSel = 0;
      layout();
    },
    update() {
      layout();
      const n = D.characters.length;
      if (I.pressed('right')) { charSel = Math.min(n - 1, charSel + 1); Sfx.play('ui_hover', { vol: 0.5 }); }
      if (I.pressed('left')) { charSel = Math.max(0, charSel - 1); Sfx.play('ui_hover', { vol: 0.5 }); }
      if (I.pressed('down')) { charSel = Math.min(n - 1, charSel + 4); Sfx.play('ui_hover', { vol: 0.5 }); }
      if (I.pressed('up')) { charSel = Math.max(0, charSel - 4); Sfx.play('ui_hover', { vol: 0.5 }); }
      const mo = I.mouse;
      charBoxes.forEach((b, i) => {
        if (UI.hover(b.x, b.y, b.w, b.h)) {
          if (mo.moved && charSel !== i) { charSel = i; Sfx.play('ui_hover', { vol: 0.5 }); }
          if (mo.pressed) { if (b.disabled) Sfx.play('ui_deny', { vol: 0.5 }); else start(); }
        }
      });
      if (I.pressed('confirm')) start();
      if (I.pressed('back')) { Sfx.play('ui_back', { vol: 0.6 }); E.go('title'); }
      if (startBox && UI.clicked(startBox.x, startBox.y, startBox.w, startBox.h)) start();
      if (backBox && UI.clicked(backBox.x, backBox.y, backBox.w, backBox.h)) { Sfx.play('ui_back', { vol: 0.6 }); E.go('title'); }
    },
    uiBoxes() { return charBoxes.concat(startBox ? [startBox] : [], backBox ? [backBox] : []); },
    render(ctx) {
      const t = E.time;
      UI.bg(ctx, t, { runeY: 540, runeR: 520 });
      UI.ash(ctx, t, 36, 'bone');
      const modeName = (D.modes.find(m => m.id === Game.mode) || D.modes[0]).name;
      UI.header(ctx, 'Choose your revenant', `${modeName}  ·  every character has its own beginning`, 78);

      D.characters.forEach((c, i) => {
        const b = charBoxes[i];
        if (!b) return;
        const un = unlockedChars().includes(c.id);
        const state = !un ? 'locked' : i === charSel ? 'selected' : UI.hover(b.x, b.y, b.w, b.h) ? 'hover' : 'idle';
        UI.card(ctx, b.x, b.y, b.w, b.h, state, un ? (i === charSel ? 'danger' : 'rune') : 'common');
        if (un) {
          ctx.save(); ctx.globalAlpha = 0.9;
          Sprites.portrait(ctx, b.x + 66, b.y + 110, 0.82, { robe: 'bone', glow: i === 0 ? 'pickup' : i % 3 === 1 ? 'enemy2' : i % 3 === 2 ? 'rune' : 'pickup', crest: i }, t + i);
          ctx.restore();
        } else {
          UI.rune(ctx, b.x + 66, b.y + 96, 34, t * 0.2, 'common', 0.3);
          Art.icon(ctx, 'lock', b.x + 66, b.y + 96, 40, {});
        }
        ctx.save(); ctx.globalAlpha = 0.85;
        Art.panel(ctx, b.x + 100, b.y + 14, b.w - 116, 150, { fill: 'ink', radius: 12, shadow: false });
        ctx.restore();
        Art.text(ctx, un ? c.name : 'Sealed', b.x + 124, b.y + 46, { size: 30, align: 'left', maxWidth: b.w - 140, color: un ? 'paper' : 'paper', ow: 6 });
        Art.text(ctx, un ? c.title : c.title, b.x + 124, b.y + 82, { size: 26, align: 'left', color: un ? 'bone' : 'bone', maxWidth: b.w - 140, ow: 6 });
        Art.text(ctx, un ? c.passiveName : unlockText(c), b.x + 124, b.y + 126, { size: 26, align: 'left', color: un ? 'pickup' : 'paper', maxWidth: b.w - 140, ow: 6 });
        if (un && i === charSel) {
          ctx.save(); ctx.strokeStyle = Art.alpha('paper', 0.6); ctx.lineWidth = 3;
          ctx.strokeRect(b.x + 8, b.y + 8, b.w - 16, b.h - 16); ctx.restore();
        }
      });

      const c = D.characters[charSel];
      const un = unlockedChars().includes(c.id);
      Art.panel(ctx, 120, 840, 1220, 172, { fill: 'ui', radius: 18 });
      Art.text(ctx, un ? c.name : 'Sealed character', 150, 884, { size: 38, align: 'left', color: 'paper' });
      Art.text(ctx, un ? c.desc : unlockText(c), 150, 928, { size: 30, align: 'left', color: 'common', maxWidth: 1150 });
      Art.text(ctx, un ? c.passiveName + ' — ' + c.passiveDesc : '', 150, 976, { size: 30, align: 'left', color: 'pickup', maxWidth: 1150 });
      startBox = { id: 'start', text: 'Begin', x: 1420, y: 890, w: 360, h: 110, disabled: !un };
      backBox = { id: 'back', text: 'Back', x: 120, y: 86, w: 190, h: 56 };
      Art.button(ctx, startBox.x, startBox.y, startBox.w, startBox.h, 'Begin', !un ? 'disabled' : (UI.hover(startBox.x, startBox.y, startBox.w, startBox.h) ? 'hover' : 'idle'), { size: 40, color: 'uiLight' });
      Art.button(ctx, backBox.x, backBox.y, backBox.w, backBox.h, 'Back', UI.hover(backBox.x, backBox.y, backBox.w, backBox.h) ? 'hover' : 'idle', { size: 26 });
      UI.hint(ctx, 'Arrows / mouse to choose  ·  Enter to begin  ·  Esc to return', 1052);
    },
  });

  function unlockText(c) {
    if (!c.unlock) return 'Open to all';
    if (c.unlock.chapter != null) return 'Clear Layer ' + c.unlock.chapter;
    if (c.unlock.win != null) return 'Complete the campaign';
    return 'Sealed';
  }
  function layout() {
    charBoxes = D.characters.map((c, i) => ({
      id: 'char_' + c.id, text: c.name, x: 92 + (i % 4) * (420 + 18), y: 196 + Math.floor(i / 4) * (196 + 18), w: 420, h: 196,
      disabled: !unlockedChars().includes(c.id),
    }));
  }
  function start() {
    const c = D.characters[charSel];
    if (!unlockedChars().includes(c.id)) { Sfx.play('ui_deny', { vol: 0.6 }); return; }
    Game.selectedChar = c.id;
    Sfx.play('ui_confirm', { vol: 0.8 });
    if (Game.mode === 'campaign') E.go('chapters');
    else Game.begin(Game.mode, c.id, 1);
  }
  E.sceneCtx = E.sceneCtx || {};

  // ---------------------------------------------------------------- chapter select
  E.scene('chapters', {
    enter() {
      Music.play('menu', { seed: 31, intensity: 0.45 });
      chapSel = Math.min(11, Game.progress.chaptersCleared);
      layoutChapters();
    },
    update() {
      layoutChapters();
      if (I.pressed('right')) { chapSel = Math.min(11, chapSel + 1); Sfx.play('ui_hover', { vol: 0.5 }); }
      if (I.pressed('left')) { chapSel = Math.max(0, chapSel - 1); Sfx.play('ui_hover', { vol: 0.5 }); }
      if (I.pressed('down')) { chapSel = Math.min(11, chapSel + 3); Sfx.play('ui_hover', { vol: 0.5 }); }
      if (I.pressed('up')) { chapSel = Math.max(0, chapSel - 3); Sfx.play('ui_hover', { vol: 0.5 }); }
      const mo = I.mouse;
      chapBoxes.forEach((b, i) => {
        if (UI.hover(b.x, b.y, b.w, b.h)) {
          if (mo.moved && chapSel !== i) { chapSel = i; Sfx.play('ui_hover', { vol: 0.5 }); }
          if (mo.pressed) { if (b.disabled) Sfx.play('ui_deny', { vol: 0.5 }); else beginChapter(); }
        }
      });
      if (I.pressed('confirm')) beginChapter();
      if (I.pressed('back')) { Sfx.play('ui_back', { vol: 0.6 }); E.go('charsel'); }
    },
    uiBoxes() { return chapBoxes.concat([{ id: 'start', text: 'Descend', x: 1440, y: 900, w: 340, h: 100 }, { id: 'back', text: 'Back', x: 120, y: 86, w: 190, h: 56 }]); },
    render(ctx) {
      const t = E.time;
      UI.bg(ctx, t, { runeY: 560, runeR: 600 });
      UI.ash(ctx, t, 30, 'bone');
      UI.header(ctx, 'The Waking', 'Twelve layers. 120 waves. One dreamer.', 74);
      D.chapters.forEach((ch, i) => {
        const b = chapBoxes[i]; if (!b) return;
        const un = b.disabled === false;
        const sel = i === chapSel;
        UI.card(ctx, b.x, b.y, b.w, b.h, !un ? 'locked' : sel ? 'selected' : UI.hover(b.x, b.y, b.w, b.h) ? 'hover' : 'idle', un ? 'rune' : 'common');
        Art.text(ctx, ROMAN[i], b.x + 52, b.y + 50, { size: 42, color: un ? 'danger' : 'common', ow: 6 });
        Art.text(ctx, ch.name, b.x + 104, b.y + 46, { size: 32, align: 'left', maxWidth: b.w - 150, color: un ? 'paper' : 'common', ow: 6 });
        const mapName = D.mapById[ch.map].name;
        const bossName = ch.boss ? D.bossById[ch.boss].name : 'Elite gauntlet';
        Art.text(ctx, mapName, b.x + 104, b.y + 88, { size: 26, align: 'left', color: 'bone', maxWidth: 300, ow: 6 });
        Art.text(ctx, bossName, b.x + 104, b.y + 120, { size: 26, align: 'left', color: ch.boss ? 'danger' : 'pickup', maxWidth: 330, ow: 6 });
        if (!un) Art.icon(ctx, 'lock', b.x + b.w - 40, b.y + 40, 30, {});
        else if (i < Game.progress.chaptersCleared) Art.icon(ctx, 'crown', b.x + b.w - 40, b.y + 40, 28, { alpha: 0.8 });
      });
      const ch = D.chapters[chapSel];
      Art.panel(ctx, 120, 872, 1260, 150, { fill: 'ui', radius: 18 });
      Art.text(ctx, ch.brief, 150, 922, { size: 30, align: 'left', color: 'paper', maxWidth: 1200 });
      Art.text(ctx, chapSel >= Game.progress.chaptersCleared ? 'New ground. Catch-up relics will be granted.' : 'Cleared. Catch-up relics will be granted.',
        150, 972, { size: 28, align: 'left', color: 'common' });
      const canStart = chapSel <= Game.progress.chaptersCleared;
      const sx = 1440, sy = 900;
      Art.button(ctx, sx, sy, 340, 100, 'Descend', canStart ? (UI.hover(sx, sy, 340, 100) ? 'hover' : 'idle') : 'disabled', { size: 38 });
      Art.button(ctx, 120, 86, 190, 56, 'Back', UI.hover(120, 86, 190, 56) ? 'hover' : 'idle', { size: 26 });
      if (UI.hover(sx, sy, 340, 100) && I.mouse.pressed && canStart) beginChapter();
      if (UI.hover(120, 86, 190, 56) && I.mouse.pressed) { Sfx.play('ui_back', { vol: 0.6 }); E.go('charsel'); }
      UI.hint(ctx, 'Choose a layer  ·  Enter to descend  ·  Esc to change character');
    },
  });

  function layoutChapters() {
    chapBoxes = D.chapters.map((ch, i) => {
      const unlocked = i <= Game.progress.chaptersCleared;
      return {
        id: 'chapter_' + ch.n, text: ch.name,
        x: 104 + (i % 3) * (560 + 16), y: 190 + Math.floor(i / 3) * (150 + 14), w: 560, h: 150,
        disabled: !unlocked,
      };
    });
  }
  function beginChapter() {
    if (chapSel > Game.progress.chaptersCleared) { Sfx.play('ui_deny', { vol: 0.6 }); return; }
    Sfx.play('ui_confirm', { vol: 0.8 });
    Game.begin('campaign', Game.selectedChar || 'sexton', chapSel + 1);
  }
})();

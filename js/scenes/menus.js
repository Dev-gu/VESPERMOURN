/* menus.js — pause, settings, game over, victory, credits. */
(function () {
  'use strict';
  const E = window.Engine, I = E.input, Art = window.Art, Sfx = window.Sfx, D = window.DATA, UI = window.UI;
  let pauseMenu = null, setRows = [], setSel = 0, overMenu = null, vicMenu = null, backBox = null;

  // ---------------------------------------------------------------- pause
  E.scene('pause', {
    enter() {
      Music.setIntensity(0.25);
      if (Run.current) Run.saveRun(Run.current);
      pauseMenu = UI.Menu([
        { id: 'resume', label: 'Resume', action: () => E.pop() },
        { id: 'settings', label: 'Settings', action: () => E.push('settings') },
        { id: 'codex', label: 'Codex', action: () => E.push('codex') },
        { id: 'abandon', label: 'Abandon Run', action: () => { Run.clearSave(); Run.current = null; E.go('title'); } },
        { id: 'title', label: 'Save & Quit', action: () => { if (Run.current) Run.saveRun(Run.current); E.go('title'); } },
      ], { x: E.W / 2, y: 366, w: 470, h: 76, gap: 14 });
    },
    update() {
      if (I.pressed('pause') || I.pressed('back')) { Sfx.play('ui_back', { vol: 0.5 }); if (E.base() === E.current()) E.go('title'); else E.pop(); return; }
      pauseMenu.update();
    },
    uiBoxes() { return pauseMenu.boxes; },
    render(ctx) {
      ctx.fillStyle = 'rgba(4,2,3,0.72)'; ctx.fillRect(0, 0, E.W, E.H);
      UI.rune(ctx, E.W / 2, 540, 460, E.time * 0.05, 'rune', 0.14);
      Art.panel(ctx, E.W / 2 - 370, 230, 740, 700, { fill: 'ui', radius: 22 });
      Art.text(ctx, 'THE DREAM HOLDS', E.W / 2, 306, { size: 50, color: 'paper' });
      pauseMenu.render(ctx);
      const run = Run.current;
      if (run) Art.text(ctx, `Layer ${run.chapter}  ·  Wave ${run.wave}  ·  Level ${run.level}  ·  ${Math.floor(run.gold)} gold`,
        E.W / 2, 884, { size: 28, color: 'common', maxWidth: 660 });
    },
  });

  // ---------------------------------------------------------------- settings
  E.scene('settings', {
    enter() {
      setSel = 0;
      backBox = { id: 'back', text: 'Back', x: E.W / 2 - 210, y: 800, w: 420, h: 82 };
    },
    update() {
      const n = setRows.length;
      if (I.pressed('down')) { setSel = (setSel + 1) % n; Sfx.play('ui_hover', { vol: 0.5 }); }
      if (I.pressed('up')) { setSel = (setSel - 1 + n) % n; Sfx.play('ui_hover', { vol: 0.5 }); }
      if (I.pressed('left')) adjust(-1);
      if (I.pressed('right')) adjust(1);
      setRows.forEach((r, i) => {
        if (UI.hover(r.x, r.y, r.w, r.h)) {
          if (I.mouse.moved && setSel !== i) { setSel = i; }
          if (I.mouse.pressed) { setSel = i; adjust(1); }
        }
      });
      if (I.pressed('back') || I.pressed('pause')) { Sfx.play('ui_back', { vol: 0.6 }); if (E.base() === E.current()) E.go('title'); else E.pop(); return; }
      if (UI.clicked(backBox.x, backBox.y, backBox.w, backBox.h)) { Sfx.play('ui_back', { vol: 0.6 }); if (E.base() === E.current()) E.go('title'); else E.pop(); }
      setRows.forEach(r => { if (r.id !== 'back' && UI.clicked(r.x + r.w - 40, r.y + r.h / 2 - 20, 40, 40)) adjust(1); });
    },
    uiBoxes() { return setRows.concat([backBox]); },
    render(ctx) {
      UI.bg(ctx, E.time, { runeR: 420 });
      Art.panel(ctx, E.W / 2 - 470, 130, 940, 790, { fill: 'ui', radius: 22 });
      Art.text(ctx, 'Settings', E.W / 2, 205, { size: 58, color: 'paper' });
      setRows = [];
      const items = [
        { id: 'music', label: 'Music', value: () => Math.round(Game.settings.music * 100) + '%' },
        { id: 'sfx', label: 'Sound effects', value: () => Math.round(Game.settings.sfx * 100) + '%' },
        { id: 'shake', label: 'Screen shake', value: () => Game.settings.shake ? 'On' : 'Off' },
        { id: 'effects', label: 'Reduce effects', value: () => Game.settings.reduceEffects ? 'On' : 'Off' },
        { id: 'numbers', label: 'Damage numbers', value: () => Game.settings.damageNumbers === false ? 'Off' : 'On' },
        { id: 'hints', label: 'Tutorial hints', value: () => Game.settings.hints === false ? 'Off' : 'On' },
      ];
      items.forEach((it, i) => {
        const x = E.W / 2 - 400, y = 270 + i * 82, w = 800, h = 66;
        setRows.push({ id: it.id, text: it.label + ': ' + it.value(), x, y, w, h });
        const sel = i === setSel;
        UI.card(ctx, x, y, w, h, sel ? 'selected' : UI.hover(x, y, w, h) ? 'hover' : 'idle', sel ? 'rune' : null);
        Art.text(ctx, it.label, x + 26, y + h / 2, { size: 32, align: 'left', color: 'paper' });
        Art.text(ctx, it.value(), x + w - 80, y + h / 2, { size: 32, align: 'right', color: 'pickup' });
        Art.text(ctx, '◂', x + w - 58, y + h / 2, { size: 30, color: 'common' });
        Art.text(ctx, '▸', x + w - 26, y + h / 2, { size: 30, color: 'common' });
      });
      Art.button(ctx, backBox.x, backBox.y, backBox.w, backBox.h, 'Back', UI.hover(backBox.x, backBox.y, backBox.w, backBox.h) ? 'hover' : 'idle', { size: 32 });
      UI.hint(ctx, '↑ ↓ to select  ·  ← → to change  ·  Esc to close');
    },
  });

  function adjust(dir) {
    const id = setRows[setSel] && setRows[setSel].id;
    if (!id) return;
    const s = Game.settings;
    if (id === 'music') s.music = Math.round(Art.clamp(s.music + dir * 0.1, 0, 1) * 10) / 10;
    else if (id === 'sfx') s.sfx = Math.round(Art.clamp(s.sfx + dir * 0.1, 0, 1) * 10) / 10;
    else if (id === 'shake') s.shake = s.shake ? 0 : 1;
    else if (id === 'effects') s.reduceEffects = !s.reduceEffects;
    else if (id === 'numbers') s.damageNumbers = s.damageNumbers === false;
    else if (id === 'hints') s.hints = s.hints === false;
    Game.applySettings();
    Sfx.play('ui_tick', { vol: 0.5 });
  }

  // ---------------------------------------------------------------- game over
  E.scene('gameover', {
    enter() {
      Music.play('menu', { seed: 41, intensity: 0.3, bpm: 74 });
      const r = Run.current || {};
      overMenu = UI.Menu([
        { id: 'retry', label: 'Rise Again', action: () => finishRetry() },
        { id: 'title', label: 'Title', action: () => { Run.current = null; E.go('title'); } },
      ], { x: E.W / 2, y: 760, w: 380, h: 84, gap: 18 });
    },
    update() { overMenu.update(); },
    uiBoxes() { return overMenu.boxes; },
    render(ctx) {
      const r = Run.current || { stats: {} };
      UI.bg(ctx, E.time, { runeR: 560, runeColor: 'danger' });
      UI.ash(ctx, E.time, 36, 'bone');
      Art.text(ctx, 'THE DREAM GOES ON', E.W / 2, 118, { size: 68, color: 'danger', maxWidth: 1400 });
      Art.panel(ctx, E.W / 2 - 440, 196, 880, 520, { fill: 'ui', radius: 22 });
      Art.text(ctx, `Caught by ${r.killedBy || 'the dark'}`, E.W / 2, 256, { size: 36, color: 'paper', maxWidth: 800 });
      const rows = [
        ['Wave reached', r.globalWave || 1],
        ['Layer', r.chapter || 1],
        ['Level', r.level || 1],
        ['Enemies slain', r.kills || 0],
        ['Gold gathered', Math.floor(r.goldEarned || 0)],
        ['Souls', Math.floor(r.score || 0)],
      ];
      rows.forEach((row, i) => {
        const y = 330 + i * 54;
        Art.text(ctx, row[0], E.W / 2 - 380, y, { size: 30, align: 'left', color: 'common' });
        Art.text(ctx, String(row[1]), E.W / 2 + 380, y, { size: 32, align: 'right', color: 'paper' });
      });
      Art.text(ctx, `+${r.cinders || 0} cinders`, E.W / 2, 664, { size: 34, color: 'legendary' });
      if (r.newBest) Art.text(ctx, 'NEW RECORD', E.W / 2, 704, { size: 30, color: 'pickup' });
      overMenu.render(ctx);
      UI.hint(ctx, 'Your relics and cinders are kept. The saved run is gone — you start again.');
    },
  });
  function finishRetry() {
    const r = Run.current;
    if (!r) { E.go('charsel'); return; }
    Game.begin(r.mode, r.char.id, r.startChapter || 1);
  }

  // ---------------------------------------------------------------- victory
  E.scene('victory', {
    enter() {
      Music.play('menu', { seed: 61, intensity: 0.55, bpm: 84, scale: 'dorian' });
      vicMenu = UI.Menu([
        { id: 'endless', label: 'Enter the Endless Sleep', action: () => { Game.begin('endless', Run.current ? Run.current.char.id : 'sexton', 1); } },
        { id: 'title', label: 'Title', action: () => { Run.current = null; E.go('title'); } },
      ], { x: E.W / 2, y: 790, w: 520, h: 84, gap: 18 });
    },
    update() { vicMenu.update(); },
    uiBoxes() { return vicMenu.boxes; },
    render(ctx) {
      const r = Run.current || {};
      Art.backdrop(ctx, E.W, E.H, { type: 'noise', colors: ['bg0', Art.shade('bg0', 0.05)], size: 90, seed: 9, t: E.time });
      UI.rune(ctx, E.W / 2, 420, 420, E.time * 0.04, 'legendary', 0.18);
      UI.rune(ctx, E.W / 2, 420, 300, -E.time * 0.07, 'rune', 0.16);
      UI.ash(ctx, E.time, 60, 'gold');
      Art.vignette(ctx, E.W, E.H, 0.6);
      Art.logo(ctx, 'THE CITY WAKES', E.W / 2, 180, { size: 92, colors: ['legendary', 'danger'], t: E.time, maxWidth: 1700, wave: 0.3 });
      Art.text(ctx, 'The dream lets go. The sleepers open their eyes. You are still here.', E.W / 2, 290, { size: 34, color: 'paper', maxWidth: 1300 });
      Art.panel(ctx, E.W / 2 - 420, 350, 840, 400, { fill: 'ui', radius: 22 });
      const rows = [
        ['Waves survived', r.globalWave || 120],
        ['Enemies slain', r.kills || 0],
        ['Level reached', r.level || 1],
        ['Souls', Math.floor(r.score || 0)],
        ['Cinders', r.cinders || 0],
      ];
      rows.forEach((row, i) => {
        const y = 410 + i * 56;
        Art.text(ctx, row[0], E.W / 2 - 360, y, { size: 30, align: 'left', color: 'common' });
        Art.text(ctx, String(row[1]), E.W / 2 + 360, y, { size: 34, align: 'right', color: 'paper' });
      });
      vicMenu.render(ctx);
      UI.hint(ctx, 'New characters and Nightmare are waiting. The Endless Sleep has no last layer.');
    },
  });

  // ---------------------------------------------------------------- credits
  E.scene('credits', {
    enter() { backBox = { id: 'back', text: 'Back', x: E.W / 2 - 200, y: 900, w: 400, h: 80 }; },
    update() {
      if (I.pressed('back') || I.pressed('confirm') || UI.clicked(backBox.x, backBox.y, backBox.w, backBox.h)) { Sfx.play('ui_back', { vol: 0.5 }); E.go('title'); }
    },
    uiBoxes() { return [backBox]; },
    render(ctx) {
      UI.bg(ctx, E.time, { runeR: 500 });
      Art.text(ctx, 'VESPERMOURN', E.W / 2, 150, { size: 76, color: 'paper' });
      const lines = [
        'A gothic arena roguelite about a city that will not wake.',
        '',
        'Design, code, art and sound: the Game Forge workshop.',
        'Rendered entirely in code — no image or audio files.',
        '',
        'Built with the Game Forge engine, art kit and audio kit.',
        'Thank you for staying awake.',
      ];
      lines.forEach((l, i) => Art.text(ctx, l, E.W / 2, 300 + i * 70, { size: 34, color: i === 0 ? 'pickup' : 'text', maxWidth: 1400 }));
      Art.button(ctx, backBox.x, backBox.y, backBox.w, backBox.h, 'Back', UI.hover(backBox.x, backBox.y, backBox.w, backBox.h) ? 'hover' : 'idle', { size: 32 });
    },
  });
})();

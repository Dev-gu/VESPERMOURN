/* title — animated logo, rune circle, ash, mode cards, secondary menus. */
(function () {
  'use strict';
  const E = window.Engine, I = E.input, Art = window.Art, Sfx = window.Sfx, UI = window.UI, D = window.DATA;
  let menu = null, modeRects = [];

  function cardState(mode) {
    if (mode.unlock === 'chapter4' && !(Game.progress.chaptersCleared >= 4)) return 'locked';
    return 'idle';
  }

  E.scene('title', {
    enter() {
      Music.play('menu', { seed: 11, intensity: 0.4, bpm: 92 });
      const save = Run.savedInfo();
      const items = [
        { id: 'reliquary', label: 'Reliquary', action: () => E.go('reliquary') },
        { id: 'codex', label: 'Codex', action: () => E.go('codex') },
        { id: 'achievements', label: 'Achievements', action: () => E.go('achievements') },
        { id: 'settings', label: 'Settings', action: () => E.push('settings') },
        { id: 'credits', label: 'Credits', action: () => E.go('credits') },
      ];
      if (save) {
        items.unshift({ id: 'continue', label: 'Continue', action: () => Game.continueRun() });
      }
      menu = UI.Menu(items, { x: E.W / 2, y: 690, w: save ? 288 : 300, h: 62, gap: save ? 12 : 14, columns: save ? 6 : 5, size: 28 });
    },
    update() {
      menu.update();
      const mx = I.mouse.x, my = I.mouse.y;
      modeRects = [];
      for (let i = 0; i < D.modes.length; i++) {
        const m = D.modes[i];
        const w = 400, h = 150, x = E.W / 2 - (3 * w + 2 * 26) / 2 + i * (w + 26), y = 420;
        modeRects.push({ id: m.id, text: m.name, x, y, w, h, disabled: cardState(m) === 'locked' });
        if (UI.hover(x, y, w, h) && I.mouse.pressed) {
          if (cardState(m) === 'locked') { Sfx.play('ui_deny', { vol: 0.6 }); Game.progressNote = 'Reach Layer 4 to unlock Nightmare.'; }
          else { Sfx.play('ui_confirm', { vol: 0.7 }); Game.openMode(m.id); }
        }
      }
    },
    uiBoxes() { return menu.boxes.concat(modeRects); },
    render(ctx) {
      const t = E.time;
      Art.backdrop(ctx, E.W, E.H, { type: 'noise', colors: ['bg0', Art.shade('bg0', 0.04)], size: 110, seed: 4, t, scrollY: t * 8 });
      // giant crowned figure as a watermark
      ctx.save();
      ctx.globalAlpha = 0.30;
      Sprites.player(ctx, E.W / 2, 560, t, { facing: 1, robe: 'bg1', glow: 'danger', moving: false, alpha: 1 });
      ctx.restore();
      UI.rune(ctx, E.W / 2, 300, 300, t * 0.06, 'rune', 0.22);
      UI.ash(ctx, t, 60, 'bone');
      Art.vignette(ctx, E.W, E.H, 0.62);
      Art.logo(ctx, D.title, E.W / 2, 190, { size: 156, colors: ['paper', 'enemy'], t, maxWidth: 1500, wave: 0.5 });
      Art.text(ctx, D.tagline, E.W / 2, 300, { size: 34, color: 'common', maxWidth: 1200 });

      // mode cards
      for (let i = 0; i < D.modes.length; i++) {
        const m = D.modes[i], r = modeRects[i];
        if (!r) continue;
        const hover = UI.hover(r.x, r.y, r.w, r.h);
        const locked = r.disabled;
        UI.card(ctx, r.x, r.y, r.w, r.h, locked ? 'locked' : hover ? 'hover' : 'idle', locked ? 'common' : 'rune');
        UI.rune(ctx, r.x + 58, r.y + r.h / 2, 34, t * 0.2, locked ? 'common' : 'rune', 0.4);
        Art.text(ctx, m.name, r.x + 104, r.y + 52, { size: 38, align: 'left', color: locked ? 'common' : 'paper', maxWidth: r.w - 120 });
        Art.text(ctx, m.sub, r.x + 104, r.y + 96, { size: 30, align: 'left', color: 'common', maxWidth: r.w - 120 });
        if (locked) Art.icon(ctx, 'lock', r.x + r.w - 40, r.y + 40, 30, {});
      }
      Art.text(ctx, D.modes[0].desc, E.W / 2, 606, { size: 30, color: 'bone', wrap: 1180, lineHeight: 1.15, maxWidth: 1300 });
      menu.render(ctx);
      UI.divider(ctx, 662);
      const pr = Game.progress;
      Art.text(ctx, `Best wave ${pr.bestWave}   ·   Best score ${pr.bestScore}   ·   Cinders ${pr.cinders}   ·   Layers cleared ${pr.chaptersCleared}/12`,
        E.W / 2, 786, { size: 30, color: 'common', maxWidth: 1600 });
      const saved = Run.savedInfo();
      if (saved) {
        Art.text(ctx, `Saved run: Layer ${saved.chapter}  ·  Wave ${saved.wave}  ·  Enter to continue`,
          E.W / 2, 830, { size: 30, color: 'pickup', maxWidth: 1300 });
      }
      Art.text(ctx, Game.progressNote || 'WASD to move  ·  Space to dash  ·  weapons fire on their own  ·  Esc to pause',
        E.W / 2, 1020, { size: 30, color: Game.progressNote ? 'pickup' : 'common', maxWidth: 1700, alpha: 0.9 });
      Art.text(ctx, 'v1.0', E.W - 40, E.H - 30, { size: 28, align: 'right', color: 'common', alpha: 0.7 });
    },
  });
})();

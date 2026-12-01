/*
 * devhook.js — window.__game, the "dev hook". This is how the devtools (and you) see inside
 * the game without eyes: state as JSON, commands to jump anywhere, sprite/sound registries
 * for the labs, and a headless sim for balance. Keep it in the shipped game: it costs nothing
 * and players never see it.
 *
 * Contract (devtools/docs/architecture.md has the full spec):
 *   __game.state()                -> { screen, time, paused, score, level, player:{x,y,vx,vy,hp,maxHp,onGround?,w,h},
 *                                      entities:[{id,type,x,y,w,h,hp}], ui:[{id,text,x,y,w,h}], ... }
 *   __game.cmd(name, ...args)     -> commands below plus your own
 *   __game.toScreen(x, y, space)  -> {x, y} CSS px; space 'world' (default) or 'ui'
 *   __game.screens                -> every scene name, so tools can visit each one
 *   __game.content                -> { enemies:[{id,name,sprite}], items:[...], ... } (gate counts these)
 *   __game.sprites                -> { name: { w, h, draw(ctx, t, opts) } } drawn centred on (0,0)
 *   __game.sounds / __game.music  -> from Sfx.toolRegistry() / Music.toolHook()
 *   __game.palette                -> { key: '#hex' }
 *   __game.sim(opts)              -> async, plays N headless runs with a bot, returns { runs:[{...metrics}] }
 */
(function () {
  'use strict';
  const DevHook = window.DevHook = {};
  /**
   * DevHook.install({
   *   state: () => ({...}),                       game-specific state (merged with screen/time/paused)
   *   worldToView: (x, y) => ({x, y}),            world -> logical screen coords (apply your camera)
   *   commands: { name(...args) {...} },          extra/override commands (start, win, lose, level, give, spawn...)
   *   content, sprites, sim, palette              registries (see contract above)
   * })
   */
  DevHook.install = function (o) {
    const E = window.Engine;
    const builtins = {
      help: () => Object.keys(cmds).sort(),
      screens: () => G.screens,
      goto: (name, params) => { E.go(name, params || {}, true); return E.sceneName(); },
      start: () => { E.go(G.playScene || 'play', {}, true); return E.sceneName(); },
      pause: () => { if (E.sceneName() !== 'pause' && G.screens.includes('pause')) E.push('pause'); return E.sceneName(); },
      resume: () => { if (E.sceneName() === 'pause') E.pop(); return E.sceneName(); },
      timeScale: v => { E.timeScale = Number(v) || 1; return E.timeScale; },
      advance: sec => { E.advance(Number(sec) || 1); return E.sceneName(); },
      debug: on => { E.debug = on == null ? !E.debug : !!on; return E.debug; },
      reduceEffects: on => { E.settings.reduceEffects = !!on; return on; },
      bot: on => { if (on && E.botPolicy) { E.input.virtual = {}; E.bot = E.botPolicy; } else { E.input.virtual = null; E.bot = null; } return !!on; },
      fps: () => E.fps,
      particles: () => E.particles.count(),
    };
    const cmds = Object.assign({}, builtins, o.commands || {});
    const G = window.__game = {
      version: 1,
      screens: o.screens || [],
      playScene: o.playScene || 'play',
      content: o.content || {},
      sprites: o.sprites || {},
      palette: o.palette || (window.Art ? Art.palette() : {}),
      sounds: o.sounds || (window.Sfx ? Sfx.toolRegistry() : {}),
      music: o.music || (window.Music ? Music.toolHook() : null),
      sim: o.sim || null,
      state() {
        const base = { screen: E.sceneName(), stack: undefined, time: Math.round(E.time * 100) / 100, paused: E.sceneName() === 'pause', fps: E.fps };
        let extra = {};
        try { extra = o.state ? o.state() : {}; } catch (e) { extra = { stateError: String(e.message) }; }
        return Object.assign(base, extra);
      },
      cmd(name, ...args) {
        const f = cmds[name];
        if (!f) throw new Error(`unknown command "${name}". Available: ${Object.keys(cmds).sort().join(', ')}`);
        return f(...args);
      },
      toScreen(x, y, space) {
        if (space === 'ui') return E.toScreen(x, y);
        const v = o.worldToView ? o.worldToView(x, y) : { x, y };
        return E.toScreen(v.x, v.y);
      },
    };
    return G;
  };
})();

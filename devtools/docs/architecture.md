# Architecture and the dev hook

How a Game Forge project is laid out, how the engine runs, and the exact `window.__game`
contract that lets the devtools (and you) see inside the game without eyes.

Contents: 1 Files · 2 Technical rules · 3 The engine (starter) · 4 The dev hook contract ·
5 Data-driven content · 6 Bot and sim · 7 Saving · 8 Performance · 9 Writing your own engine ·
10 DOM/HTML UI games · 11 Splitting files

---

## 1. Files

```
index.html               load order only; <canvas id="game">; classic <script> tags
lib/art.js               Game Forge art kit (do not edit; refresh: forge init --runtime)
lib/sfx.js               Game Forge audio kit (same)
js/engine.js             loop, scaling, input, scenes, save, juice helpers (from the starter)
js/devhook.js            DevHook.install(...) -> window.__game
js/data/*.js             ALL content + tunable numbers: window.DATA.enemies = [...], etc.
js/systems/*.js          one concern per file: combat, spawning, economy, levels, ui...
js/scenes/*.js           one scene per file: title, play, pause, settings, gameover, ...
js/main.js               boot: palette, sound registration, dev hook, first scene
devtools/                the tools (not part of the game)
DESIGN.md PLAN.md PROGRESS.md BACKLOG.md POLISH_LOG.md README.md
```

Start a new project with `node devtools/forge.js init --starter`: it copies a working demo
("Coin Critters") that already uses every pattern below. Replace its content; keep the patterns.

## 2. Technical rules

- **Zero dependencies, works by double-clicking `index.html`** (file://). That means:
  classic `<script src>` tags in a defined order (no `type="module"`, no `import`), no `fetch()`
  of local files (put data in `.js` files as `window.DATA = {...}`), no CDNs, no image/audio files
  (everything is drawn with `Art` and synthesized with `Sfx`). Exception: 3D, see `docs/3d.md`.
- **Wrap each file** in `(function () { 'use strict'; ... })();` and export only what other
  files need onto `window` (`window.Combat = {...}`). Classic scripts share one global scope:
  two files with a top-level `const state` crash the second file. `forge static` detects this.
- **Fixed logical resolution** (1920x1080 by default) scaled to any window, letterboxed,
  devicePixelRatio aware. All game and UI coordinates are logical.
- **Fixed timestep** simulation at 60 Hz, interpolated rendering (`render(ctx, alpha)`), so the
  game plays identically on 60/120/144 Hz screens. Never put game logic in render.
- **Seeded randomness** for everything that affects gameplay: `Art.rng(seed)`. A separate
  stream (or Math.random) for purely visual noise. Seeds make sims and bug reports reproducible.
- **Never crash on storage**: all localStorage access in try/catch, versioned save format.
- **UI text >= 26 logical px** (at 1920x1080 logical). Smaller text becomes unreadable in small
  windows; `look` flags anything under 12 px at 720p.

## 3. The engine (starter `js/engine.js`)

```js
Engine.init({ width: 1920, height: 1080, letterbox: '#0d0b16' });   // in index.html, before data/game scripts
Engine.scene('play', { enter(params) {}, exit() {}, update(dt) {}, render(ctx, alpha) {} });
Engine.go('play', { seed: 7 });          // fade to a scene (instant if 3rd arg true)
Engine.push('pause'); Engine.pop();      // overlays: scenes below keep rendering, only the top updates
Engine.sceneName(); Engine.base();       // current top scene name; bottom scene object
Engine.input.held('left'); .pressed('confirm'); .released('action'); .axis() -> {x, y} normalised
Engine.input.mouse  -> { x, y (logical), down, pressed, released, moved }
Engine.input.binds  -> { action: ['KeyA','ArrowLeft'], ... }   (rebinding = edit these arrays, then save)
Engine.save.load(key, defaults, version) / .write(key, data, version) / .clear(key)
Engine.shake(0.3); Engine.hitstop(50); Engine.tween(obj, {x: 10}, 0.3, Art.ease.outBack, done); Engine.after(1.5, fn)
Engine.particles.spawn(x, y, { n, speed, life, size, color, gravity, drag, shape, spread, angle }); .update(dt); .render(ctx)
Engine.cam.sx / .sy          current shake offset (translate world rendering by it, never the HUD)
Engine.toScreen(x, y) / Engine.toLogical(cssX, cssY)
Engine.advance(seconds)      run the simulation instantly without rendering (sims, tests)
Engine.timeScale, Engine.debug (F3 overlay), Engine.debugLines = () => ['extra', 'lines']
Engine.botPolicy = (virtualInput, dt) => { virtualInput.left = true; virtualInput._pressed = { action: true }; }
Engine.onHidden = () => { ... }  // called when the tab is hidden (auto-pause here)
```

Input actions: `left right up down confirm back pause action alt debug`. Add your own by adding
keys to `Engine.input.binds` and to the gamepad map `PAD` in engine.js. Gamepad: left stick with a
radial dead zone, d-pad, A=confirm/action, B=back, X=alt, Start=pause.

## 4. The dev hook contract (`window.__game`)

This is the most important integration in the whole project. Without it the tools are half-blind.
With `DevHook.install({...})` from the starter you only supply the game-specific parts.

| Field | Type | Used by | Notes |
|---|---|---|---|
| `state()` | `() => object` | look, feel, playtest, gate | JSON-safe snapshot, see below |
| `cmd(name, ...args)` | function | every tool, step language | throws on unknown names, listing the valid ones |
| `toScreen(x, y, space)` | `-> {x, y}` CSS px | look labels, clicks on UI | `space` = `'world'` (default) or `'ui'` |
| `screens` | `string[]` | gate, playtest --deep | every scene name a player can see |
| `content` | `{ key: array }` | gate content floors | arrays of `{ id, name, sprite }` |
| `sprites` | `{ name: { w, h, draw(ctx, t, opts), states? } }` | sprites lab, gate | draw centred on (0,0) inside w x h |
| `sounds` | `{ name: (ctx, dest, when) => seconds }` | hear, gate | `Sfx.toolRegistry()` |
| `music` | `{ styles, render(ctx, dest, seconds, style) }` | hear, gate | `Music.toolHook([...])` |
| `palette` | `{ key: '#hex' }` | look legend, palette check | `Art.palette()` |
| `sim(opts)` | `async (opts) => { runs: [...] }` | sim, gate | headless bot runs, see section 6 |

### state()
Return what is ON SCREEN right now, in world/logical units:
```js
{
  screen: 'play',                 // added by DevHook automatically (+ time, paused, fps)
  score, level, wave, ...         // whatever describes progress
  player: { x, y, vx, vy, hp, maxHp, w, h /* or r */, onGround /* platformers */ },
  entities: [ { id, type, x, y, w, h /* or r */, hp, team } ],   // enemies, pickups, projectiles (cap ~400)
  ui: [ { id: 'play', text: 'Play', x, y, w, h } ],               // buttons/panels in UI logical coords (top-left x,y)
}
```
- Report entities only when the scene that draws them is the BASE scene (an overlay can sit on top),
  otherwise `look` flags "in state but not visible".
- `ui` entries let the step language click by id: `click @play`. Include every clickable element.
- Positions are centres for world entities; for `ui` they are top-left (set `centered: true` if not).

### cmd(name, ...args)
Built-in (DevHook): `help screens goto(name) start pause resume timeScale(n) advance(sec) debug(on)
reduceEffects(on) bot(on) fps particles`. Add game-specific ones; the gate and playtest look for:
- `start(seed?)` begin a fresh run/level immediately (no fade)
- `stress(n?)` spawn the heaviest REALISTIC load (enemies + projectiles + particles) for FPS tests
- `lose()` / `win()` force the end states (to test game over / victory screens)
- `god(on)` invulnerability for feel tests and long playtests
- Also very useful: `level(n)`, `wave(n)`, `give(itemId)`, `spawn(type, n)`, `unlockAll()`,
  `setting(key, value)`, `seed(n)`, `teleport(x, y)`, `boss()`.
Every command returns something JSON-safe (the tools print it) and never throws for valid input.

### toScreen(x, y, space)
Convert world (`'world'`) or UI-logical (`'ui'`) coordinates to CSS pixels in the window.
With the starter: `worldToView(x, y)` applies your camera (`x - cam.x`, zoom...), then
`Engine.toScreen` applies scaling and letterboxing. If labels in `look` are offset from the
objects they name, this function is wrong.

## 5. Data-driven content

All content is data; all behaviour reads data. Never hard-code a number in logic.
```js
// js/data/enemies.js
window.DATA = window.DATA || {};
DATA.enemies = [
  { id: 'bramblet', name: 'Bramblet', tier: 1, hp: 12, speed: 140, damage: 1, r: 28, xp: 2,
    behaviour: 'chase', look: { body: 'spiky', r: 28, color: '#7fbf5a', eyes: 2, eyeStyle: 'angry', mouth: 'fangs' },
    sound: ['hit', 0.3, 11], desc: 'Rolls toward you. Splits when it dies.' },
];
```
Register for the tools at boot:
```js
DevHook.install({
  content: { enemies: DATA.enemies.map(e => ({ id: e.id, name: e.name, sprite: 'enemy:' + e.id })), items: ..., bosses: ... },
  sprites: Object.fromEntries(DATA.enemies.map(e => ['enemy:' + e.id, { w: e.r * 3, h: e.r * 3, states: ['idle', 'hurt', 'angry'],
            draw: (ctx, t, o) => Art.critter(ctx, 0, 0, e.look, { t, mood: o.state }) }])),
});
```
Content keys must match the gate genre keys (docs/genres.md): `enemies`, `items`, `levels`, ...
plus `modes`, `achievements`, `secrets` for tiers 4-5.

## 6. Bot and sim

**Bot**: `Engine.botPolicy = (v, dt) => {...}` writes virtual input (`v.left = true`,
`v._pressed = { action: true }`) every tick while `cmd('bot', true)` is on. A good bot plays
like a decent new player: moves toward goals, avoids danger, uses abilities, buys/chooses
upgrades in menus (press confirm when not in gameplay). Playtest uses it to reach deep content.

**Sim**: `__game.sim(opts)` runs many complete games headlessly and returns metrics:
```js
sim: async function (opts) {
  const runs = [];
  for (let i = 0; i < (opts.runs || 20); i++) {
    Engine.go('play', { seed: (opts.seed || 1) + i }, true);   // instant: cancels any fade
    const r = currentRun;                                        // keep a reference to THIS run
    __game.cmd('bot', true);
    let t = 0; while (t < (opts.maxTime || 600) && !r.over) { Engine.advance(0.25); t += 0.25; }
    runs.push({ survivedSec: Math.round(r.t), died: r.over, levelReached: r.level, gold: r.gold, killedBy: r.killedBy || '-' });
    __game.cmd('bot', false);
    await new Promise(res => setTimeout(res, 0));                 // let the page breathe
  }
  Engine.go('title', {}, true);
  return { runs };
}
```
Rules: stop each run on its own end condition (not on scene name: the bot may press "Play
Again"); use a guard so the game-over transition fires once (`if (r.over && !r.ended)`);
support `opts.policy` ('random', 'greedy', 'cautious') if you have several bots, and return
the metrics your DESIGN.md balance targets talk about.

## 7. Saving

```js
const SAVE_V = 3;   // bump when the shape changes; old saves then fall back to defaults
let progress = Engine.save.load('progress', { best: 0, unlocked: ['starter'], stats: {} }, SAVE_V);
Engine.save.write('progress', progress, SAVE_V);
```
Save settings immediately when changed; save progress at run end and on unlocks. Settings
include volumes, shake, reduce effects, colour-blind mode, key binds, UI scale.

## 8. Performance (60 FPS on a mid-range laptop)

- Pools for anything spawned often (bullets, particles, enemies, damage numbers): no `new` in the hot loop.
- Spatial hash grid when more than ~50 things collide. Cull off-screen drawing.
- Crowds: `Art.critterBaked` (cached frames) instead of `Art.critter`; any complex static shape:
  `Art.cache(key, w, h, drawFn)` then `Art.drawBaked`. `forge playtest` reports draw calls per frame:
  keep the stress test under ~3000.
- No `shadowBlur` (very slow); use `Art.glow` (cached sprite).
- `cmd('stress')` must exist so FPS is measured under the worst realistic load.

## 9. Writing your own engine

You may replace the starter (e.g. a platformer with tile collision), but keep: classic scripts,
fixed timestep + interpolation, logical resolution with letterboxing, `toScreen`, the scene
names list, `__game` with every field in section 4. `forge doctor` prints which hook fields exist.

## 10. DOM/HTML UI games (cards, management, narrative)

HTML elements for UI are fine (they are crisp and accessible). The probe reads visible DOM text
automatically (overflow, clipping, tiny fonts, undefined/NaN are all reported by `look`).
Still provide `state().ui` with element ids and rects (`el.getBoundingClientRect()` converted with
`toScreen(..., 'ui')`, or return CSS px and make `toScreen` the identity for 'ui').

## 11. Splitting files

Keep files under ~800 lines (static warns above 1500). Large files are where a text model's
edits go wrong: a search/replace hits the wrong spot, or a rewrite drops a function. Split by
concern before a file gets big, and update `index.html` load order in the same change.

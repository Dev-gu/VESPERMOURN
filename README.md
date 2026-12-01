# VESPERMOURN

**The city is dreaming. You are the only one awake.**

### ▶ [Play VESPERMOURN in your browser](https://dev-gu.github.io/VESPERMOURN/)

No install, no account, no download. A desktop browser and a keyboard are all you need —
progress is stored in your browser. Gamepads work too; the game is not built for touch screens.

![VESPERMOURN title screen](media/preview.png)

VESPERMOURN is a dark-gothic arena roguelite. The city closed its eyes at dusk and will not open
them: move through candle-lit naves, drowned ossuaries and thornwood reliquaries, let your relics
fire for you, and descend twelve layers of a dream that is learning your shape. Every layer you
reach becomes a checkpoint. Death is permanent; the cinders are not.

## How to play

| Action | Keyboard | Mouse | Gamepad |
|---|---|---|---|
| Move | WASD / arrow keys | — | Left stick |
| Dash (i-frames) | Space | — | A |
| Confirm / pick | Enter / Space | Left click | A |
| Back | Esc / Backspace | Right click | B |
| Pause | Esc / P | Pause button on the HUD | Start |
| Mute | M (in settings) | — | — |

Weapons fire automatically at the nearest valid target, so all of your attention goes into
movement: read the telegraphs, dash through the swing, and let the build do the killing. Duplicates
of a weapon merge into the next tier (I → IV) when you pick them up between waves.

## Leaving a run and coming back

- **Progress is permanent.** Cinders, reliquary rites, unlocks, the codex, achievements and
  secrets are saved in your browser between sessions.
- **A run is snapshotted at the start of every wave** and again when the between-wave shop opens.
  Leave whenever you like: the title screen grows a **Continue** button that resumes at the start
  of that wave with your health, gold, weapons and relics intact (and the same shop offers, if you
  left in the shop).
- **Save & Quit** in the pause menu keeps the snapshot. **Abandon Run** deletes it.
- **Dying or winning deletes it.** A dead run cannot be reloaded — that is the point. Your
  cinders and unlocks are kept, and every layer you have already reached stays open on the
  layer-select screen.
- The snapshot lives in `localStorage`. Clearing this site's browser data resets everything.

## What is down there

- **The Waking** — the campaign: 12 layers × 10 waves, a boss every other layer, elite gauntlets
  on the odd ones, and six maps with their own floors, props and hazards.
- **Endless Sleep** — no last layer. Scaling never stops.
- **Nightmare** — enemies have +35% health, hit 25% harder, gold is scarcer and score counts double.
- **12 revenants** with distinct passives and headpieces; 30 weapons in four tiers; 100 relics with
  tag sets; 40 enemies across nine behaviours; 7 bosses with phases.
- **A reliquary of permanent upgrades**, a bestiary, 42 achievements and 5 secrets.
- **Feel** — fixed-step simulation, acceleration-based movement, dash i-frames, hit-stop, damage
  chips, screen shake, boss telegraphs, full gamepad support.

## Run it locally

The game is plain HTML, CSS and JavaScript with no build step and no dependencies: double-click
`index.html` and it runs. To serve it the way GitHub Pages does:

```sh
git clone https://github.com/Dev-gu/VESPERMOURN.git
cd VESPERMOURN
python -m http.server 8080
# open http://localhost:8080
```

The published build is the same three things the workflow uploads: `index.html`, `js/` and `lib/`.
Every push to `main` republishes <https://dev-gu.github.io/VESPERMOURN/> through
`.github/workflows/pages.yml`; nothing else in this repository is shipped to players.

## Under the hood

Vanilla JavaScript and Canvas 2D, no framework and no network calls. Art, animation and audio are
generated in code at runtime — there are no image or sound assets. The simulation runs at a fixed
60 Hz step and renders independently, so movement and hitboxes stay stable at any frame rate.
Runs are snapshotted as plain JSON in `localStorage`; there is no server and no account.

<details>
<summary><strong>Development tools and file map</strong></summary>

| Path | What |
|---|---|
| `index.html` | entry point and script load order |
| `lib/` | Game Forge art/sfx kits (generated; do not hand-edit) |
| `js/engine.js` | loop, input, scenes, saves, camera, juice |
| `js/main.js` | game boot, settings, progress, devhook wiring |
| `js/data/` | all content and tunable numbers |
| `js/systems/` | stats, world, sprites, bullets, enemies, run, UI |
| `js/scenes/` | title, select, play, level-up, shop, menus, meta |
| `devtools/` | build and test tools (not needed to play) |
| `DESIGN.md` | art direction, systems, balance targets |
| `POLISH_LOG.md` | the documented polish passes |

All content lives in `js/data/`. Add an entry with a unique id, register its sprite in
`js/systems/sprites.js` if it is not a data-driven critter, add a sound in `core.js` if it needs
one, then run the checks:

```sh
node devtools/forge.js static     # syntax, data and load-order checks
node devtools/forge.js gate       # tiers 1-5: playable, complete, polished, deep, excellent
node devtools/forge.js playtest   # drives the game at three viewports and reports problems
node devtools/forge.js feel       # movement latency, top speed, reversal
node devtools/forge.js sim        # balance simulation with a greedy bot
```

The tools need Node 18+ and a local Chrome/Chromium (`cd devtools && npm install` once). The game
itself needs neither.

</details>

---

**[Play the latest build →](https://dev-gu.github.io/VESPERMOURN/)**

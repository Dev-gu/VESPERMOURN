# VESPERMOURN

A dark-gothic arena roguelite. The city of Vespermourn has fallen asleep and will not wake:
move through candle-lit naves and drowned ossuaries, let your relics fire for you, and descend
twelve layers of a dream that is learning your shape. Death is permanent; the cinders are not.

## Play
Double-click `index.html` (works offline, no install). Best in Chrome, Edge or Firefox.
Progress saves automatically to the browser's local storage. A run in progress is snapshotted at
every wave (and when the between-wave shop opens): leave and the title screen offers **Continue**,
which resumes at the start of the saved wave. Dying or winning deletes that snapshot — a dead run
cannot be reloaded. **Save & Quit** in the pause menu preserves it; **Abandon Run** discards it.

## Controls
| Action | Keyboard | Mouse | Gamepad |
|---|---|---|---|
| Move | WASD / arrow keys | — | Left stick |
| Dash (i-frames) | Space | — | A |
| Confirm / pick | Enter / Space | Left click | A |
| Back | Esc / Backspace | Right click | B |
| Pause | Esc / P | Pause button on the HUD | Start |
| Mute | M (in settings) | — | — |

Weapons fire automatically at the nearest valid target. Duplicates of a weapon merge into the
next tier (I → IV) when you pick them up in the shop.

## Features
- **Campaign (The Waking)** — 12 layers × 10 waves, a boss every even layer, elite gauntlets on odd
  layers, 6 maps with their own floors, props and hazards.
- **Endless Sleep** — after layer 12 (or from the title), scaling never stops.
- **Nightmare** — enemies have +35% health, hit 25% harder, gold is scarcer and score counts double.
- **12 revenants** with distinct passives and headpieces; 30 weapons in 4 tiers; 100 relics
  with tag sets; 40 enemies across 9 behaviours; 7 bosses with phases.
- **Meta** — cinders buy permanent reliquary perks; the codex, 42 achievements and 5 secrets
  record what you have seen.
- **Feel** — 60 fps fixed-step simulation, acceleration-based movement, dash i-frames,
  hit-stop, damage chips, screen shake, boss telegraphs, full gamepad support.

## Files
| Path | What |
|---|---|
| `index.html` | entry point and script load order |
| `lib/` | Game Forge art/sfx kits (generated; do not hand-edit) |
| `js/engine.js` | loop, input, scenes, saves, camera, juice |
| `js/main.js` | game boot, settings, progress, devhook wiring |
| `js/data/` | all content and tunable numbers |
| `js/systems/` | stats, world, sprites, bullets, enemies, run, UI |
| `js/scenes/` | title, select, play, level-up, shop, menus, meta |
| `devtools/` | build/test tools (not needed to play) |
| `DESIGN.md` | art direction, systems, balance targets |
| `POLISH_LOG.md` | the eight documented polish passes |

## Adding content
All content lives in `js/data/`. Add an entry with a unique id, register its sprite in
`js/systems/sprites.js` if it is not a data-driven critter, add a sound in `core.js` if it
needs one, then run `node devtools/forge.js static && node devtools/forge.js gate` to confirm
nothing broke. Content counts are checked by the gate at tiers 4 and 5.

## Development tools
`devtools/` holds the test tools used to build this game.
`node devtools/forge.js help` lists them; the useful ones are `look` (screenshots), `feel`
(movement), `sim` (balance), `hear` (audio), `playtest` (three viewports), and `gate` (all
checks). They need Node 18+ and a local Chrome/Chromium; the game itself needs neither.

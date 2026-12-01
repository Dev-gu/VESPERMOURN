# Tools reference

Run everything from the project root: `node devtools/forge.js <command> [options]`.
Every command prints a text report (read it all) and saves it as `devtools/out/<command>.txt`.
Screenshots go to `devtools/out/...` for the human. Exit codes: 0 ok, 1 tool error, 3 gate below target.

Contents: 1 Setup · 2 Commands · 3 The step language · 4 Config (forge.config.json) · 5 Troubleshooting

---

## 1. Setup

```
node <skill folder>/scripts/install.js        copies devtools/ into the current project (safe to re-run to update)
node devtools/forge.js doctor --fix           installs Playwright into devtools/node_modules (once, needs internet)
node devtools/forge.js init --starter         planning files + config + starter game (never overwrites)
```
Browser: Playwright's Chromium if installed, else Microsoft Edge or Google Chrome already on the
computer (Windows always has Edge). Node 18+.

## 2. Commands

| Command | What it does | Key options |
|---|---|---|
| `doctor` | checks Node, Playwright, browser, dev hook | `--fix` |
| `init` | creates DESIGN/PLAN/PROGRESS/BACKLOG/POLISH_LOG/README + config | `--starter`, `--runtime` (refresh lib/art.js, lib/sfx.js) |
| `look` | screenshots -> text vision (checks, text, objects, grid, composition, motion) | `--steps "..."`, `--scenario file`, `--zoom x,y,w,h`, `--vp WxH`, `--grid N`, `--compact`, `--auto-palette`, `--out name` |
| `sprites` | sprite lab: letter-art + metrics + look-alikes + contact sheet | `--filter text`, `--cols N`, `--states`, `--bg key` |
| `hear` | audio lab: loudness, length, attack, brightness, clipping, envelopes, music | `--filter text`, `--no-music` |
| `feel` | control response measurements vs targets | `--mode topdown/platformer/vehicle`, `--setup "steps"` |
| `playtest` | robot playtest per viewport + stress, pause, resize, mash, reload | `--seconds N`, `--vps a,b`, `--deep`, `--no-bot`, `--minor` |
| `sim` | balance statistics from `__game.sim` vs `sim.checks` | `--runs N`, `--seed N`, any `--key value` passed to sim opts |
| `palette` | `make` a palette or `check` the game's | `make --hue H --mood M --scheme S --seed N`; `check [--file f.json]` |
| `static` | syntax, script tags (exact case), modules, fetch, duplicate globals, TODO/stubs, file size | |
| `gate` | tier checks -> PASS/FAIL + next actions | `--tier N`, `--all`, `--quick`, `--verbose` |
| `next` | progress, plan, top backlog items, last gate failures | |
| `review` | REVIEW.html with every screenshot and report for the human | |

Gate tiers (details in `devtools/cmd/gate.js` header):
1 Playable: static clean, hook, boot without errors, title alive, `start` reaches play, play reacts
to input, restart, no runtime errors.
2 Complete: required screens exist, every screen clean (no CRITICAL/MAJOR), content floors x1,
unique names, content sprites registered, sprite lab clean, >= 20 sounds, >= 2 music styles,
audio lab clean, no TODO/stubs, saving works, docs written.
3 Polished: every viewport clean, feel PASS, sim checks PASS, 60 s robot playtest clean, stress
command exists and FPS ok, palette check clean, >= 3 polish passes.
4 Deluxe: content x1.5, modes >= 3, achievements >= 20, sounds >= 35, music styles >= 3, >= 5
polish passes, 120 s deep playtest clean at every viewport.
5 Mastercraft: content x2, achievements >= 40, secrets >= 5, >= 8 passes incl. 2 "fresh eyes",
zero MINOR issues in screens, sprites, audio and static.

## 3. The step language (look --steps, --scenario files, config startSteps/screenSteps)

Separate steps with `;` or new lines; `#` starts a comment line.
| Step | Effect |
|---|---|
| `wait 500` | wait ms |
| `key Enter` / `key Space` / `key a` | press and release (names: Enter Space Escape ArrowUp... or single characters) |
| `down d` / `up d` | hold / release a key |
| `hold d 800` / `hold w+d 600` | hold one or several keys for ms |
| `click 640 360` / `click center` / `click @play` | click CSS px / centre / a UI element by `state().ui` id or text |
| `move 100 200` | move the mouse |
| `type hello` | type text |
| `cmd start` / `cmd level 5` / `cmd goto "settings"` | call `__game.cmd(name, ...args)` (numbers/JSON auto-parsed) |
| `eval <js>` | run JS in the page, print the result |
| `expect <js expr>` | assert; failures are listed at the end of the report |
| `state` | print `__game.state()` as JSON |
| `shot label` | screenshot + full text vision |
| `zoom label x y w h` | high-detail analysis of a region (CSS px) |
| `resize 1024 768` | change the window size |
| `blur` / `focus` | simulate alt-tab |
| `mash 2000` | random key mashing for ms |
| `bot 5000` | let `__game.cmd('bot', true)` play for ms |
| `reload` | reload the page (save/continue tests) |
| `log text` | write a note into the report |

## 4. Config (`devtools/forge.config.json`)  <a id="config"></a>

| Field | Meaning |
|---|---|
| `entry` | game HTML relative to the project root (`index.html`); `url` may be http(s) |
| `genre` | gate genre (docs/genres.md) |
| `tier` | target tier 1-5 (default work target: 5) |
| `viewport` / `viewports` | default size / sizes checked by gate and playtest |
| `startSteps` | steps that get from a fresh load into gameplay |
| `restartSteps` | steps that start a new run after game over |
| `playScreen` | name of the gameplay screen (default `play`) |
| `requiredScreens`, `screenAliases` | screens the gate requires; map required names to yours (`{"gameover": "results"}`) |
| `screenSteps` | per-screen steps to reach it properly (`{"shop": "cmd start; cmd wave 3; cmd goto shop; wait 600"}`) |
| `content` | raise content targets above the genre floor |
| `floorOverrides` | `{ key: "reason" }` waive a floor that does not fit the design |
| `feel` | `false` (no controlled character) or `{ mode, keys, targets, setup }` |
| `sim` | `false`, or `{ runs, seed, opts, checks: [{ metric, stat, min, max, why }] }` |
| `playtestSeconds` | default play time per viewport |
| `waivers` | free-text reasons for other waived checks (shown in reports) |
| `serve` | `true` to serve over http (needed only for ES-module/3D builds) |

## 5. Troubleshooting

- "Playwright is not installed": `node devtools/forge.js doctor --fix`.
- "Could not start any browser": install Edge or Chrome, or run `npx playwright install chromium` in `devtools/`.
- "dev hook: NOT FOUND": `window.__game` is not defined (or defined after an error: check UNCAUGHT EXCEPTIONS).
- Labels offset from objects in `look`: `__game.toScreen` is wrong (camera or scale not applied).
- "in game state but nothing visible" on purpose (hidden/stealth entities): add `hidden: true` and
  leave them out of `state().entities`.
- Tool crashed: the message says TOOL CRASHED with a stack; usually the game returned non-JSON from
  `state()` or `cmd()` (functions, DOM nodes, cyclic objects). Return plain data.

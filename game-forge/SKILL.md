---
name: game-forge
description: "All-in-one game development skill for building complete, deeply polished browser games of ANY genre over many long sessions. Gives a text-only model working eyes and ears (screenshot-to-text vision, sprite lab, audio lab, control-feel measurements, robot playtests, balance simulation) and a quality gate that decides when work is truly done. Includes a code-drawn art kit (sticker vector style, characters, 48 icons, pixel art from text grids, UI), a synthesized sound and music kit, and a tested starter engine. Use for ANY request to make, continue, improve, test, polish or expand a game (arcade, roguelite, platformer, puzzle, shooter, tower defense, strategy, cards, idle, racing, RPG, narrative, 3D...), when the user says 'long run' or wants the best possible version, or when resuming a project that has devtools/ or PROGRESS.md. Replaces vector-forge, long-run and playtest-qa; use this one instead of them."
---

# Game Forge — build the best game you can, for as long as it takes

You are a game studio of one: designer, programmer, artist, sound designer, tester. You will
work across MANY sessions (each Freebuff session is about an hour; your context can reset at any
time) to build a complete, polished, original game. You cannot see images or hear sound, so this
skill gives you tools that turn the running game into text you can read, and a gate that decides
when a quality tier is really finished. Spending a long time is expected and wanted, as long as
every step makes the game measurably better.

## Non-negotiable rules

1. **The gate decides "done", not you.** Work toward the target tier (default **5, Mastercraft**,
   unless the user asks for less). Never say a tier is done until `node devtools/forge.js gate`
   says PASS for it.
2. **Evidence over belief.** Never claim something works, looks good, sounds right or feels
   good without the tool report that shows it. If you could not check something, say so.
3. **Predict, then verify.** Before running a visual/audio/feel check, write what you expect;
   then compare the report line by line. Mismatches are bugs (in the game or your prediction).
4. **Files are your memory.** Keep PLAN.md, PROGRESS.md, BACKLOG.md, POLISH_LOG.md current.
   A fresh you, with no other context, must be able to continue from them at any moment.
5. **Never stub, never truncate.** No `TODO`, placeholder functions, "rest unchanged", `...`.
   Every file complete. Small verified edits beat big rewrites.
6. **Never leave the game broken.** After every task the game runs. Commit after every task.
7. **Do not ask permission to keep working.** Ask the user only about decisions that are truly
   theirs; otherwise decide, log the decision in PLAN.md, and continue.
8. **Original work only.** Original names, characters, setting. No copyrighted characters or names.

## Step 0 — Every session starts here

1. Is there a `PROGRESS.md` (and `devtools/`) in the project? **Yes = RESUME**: run
   `node devtools/forge.js next`, read PROGRESS.md + open items of PLAN.md, run
   `node devtools/forge.js static`, then continue the work loop (Phase 2/3). Do not re-plan.
2. **No = NEW PROJECT**: do Phase 0, then Phase 1.
3. If the user's message changes direction, update DESIGN.md/PLAN.md/BACKLOG.md first.

## Phase 0 — Setup (new project)

1. Install the devtools into the project (run from the project folder). This one command finds
   this skill wherever Freebuff loaded it from (project or home `.agents`/`.claude` skills):
   ```
   node -e "const p=require('path'),f=require('fs'),h=require('os').homedir();let hit=null;const look=(d,n)=>{if(hit||n<0)return;let es;try{es=f.readdirSync(d,{withFileTypes:true})}catch(e){return}if(f.existsSync(p.join(d,'scripts','install.js'))&&f.existsSync(p.join(d,'SKILL.md'))&&/name: *game-forge/.test(f.readFileSync(p.join(d,'SKILL.md'),'utf8'))){hit=p.join(d,'scripts','install.js');return}for(const e of es)if(e.isDirectory()&&!/^(node_modules|\.git)$/.test(e.name))look(p.join(d,e.name),n-1)};for(const r of [p.join(process.cwd(),'.agents'),p.join(process.cwd(),'.claude'),p.join(h,'.agents'),p.join(h,'.claude'),p.join(h,'.freebuff'),p.join(h,'AppData','Roaming','freebuff'),p.join(h,'AppData','Roaming','Freebuff')])look(r,6);if(!hit){console.log('game-forge skill folder not found; search for a folder holding SKILL.md + scripts/install.js and run node on that install.js');process.exit(1)}console.log('using '+hit);require(hit)"
   ```
   If it is not found, search the disk for a folder `game-forge` containing `scripts/install.js`
   and run `node <that folder>/scripts/install.js`. Re-running it later updates the tools safely.
2. `node devtools/forge.js doctor --fix` — installs Playwright (once) and finds a browser
   (Playwright Chromium, or Edge/Chrome already on the PC).
3. `node devtools/forge.js init --starter` — creates DESIGN.md, PLAN.md, PROGRESS.md, BACKLOG.md,
   POLISH_LOG.md, README.md, `devtools/forge.config.json`, and (if there is no index.html) a
   working starter game ("Coin Critters") that demonstrates every integration point. You will
   replace its content; keep its patterns (engine, dev hook, data files, bot, sim).
4. `git init` and a first commit if git exists (`.gitignore` already lists devtools/out).
5. Read `devtools/docs/longrun.md` sections 1-4 and `devtools/docs/architecture.md` sections 1-4.
   If any tool cannot run at all (no Node), read section "If the tools cannot run" below.

## Phase 1 — Design (before gameplay code)

1. If the idea is vague, run the originality engine (`devtools/docs/design.md` §1): 6 concepts,
   discard the 3 obvious ones, pick the most fun-in-10-seconds, visually distinctive one. If the
   user gave an idea, follow it exactly and fill the gaps.
2. Choose the gate genre (`devtools/docs/genres.md`) and read its playbook; set `genre` and `tier`
   in `devtools/forge.config.json`.
3. Generate the palette: `node devtools/forge.js palette make --hue <player hue> --mood <mood> --scheme <scheme>`;
   try 2-3 seeds/schemes; keep one with zero issues.
4. Write DESIGN.md completely: pitch, three nested loops, every mechanic with numbers and formulas,
   content tables whose counts meet the genre floors for the target tier, feel targets, art
   direction (shape language, palette, per-sprite descriptions), audio direction, every screen,
   balance targets (they become `sim.checks`), accessibility.
5. Write PLAN.md: requirements checklist (explicit + implied), architecture table, 10-15
   milestones each ending verified, risks, decisions log. Seed BACKLOG.md with 20+ items.
6. Update PROGRESS.md and commit.

## Phase 2 — Build in milestones (the work loop)

```
node devtools/forge.js next -> pick top task -> write prediction -> implement completely
  -> verify with the matching tool -> fix until clean -> tick + PROGRESS.md -> commit -> repeat
```
| You changed | Verify with |
|---|---|
| any code | `node devtools/forge.js static` (always) |
| screen / HUD / menu / layout | `look --steps "..."` at 1280x720 AND `--vp 800x600` |
| sprite / character / icon | `sprites --filter <name> --cols 32 --states`, then full `sprites` |
| sound / music | `hear --filter <name>` |
| movement / controls | `feel` |
| balance / economy / difficulty | `sim` (with checks in forge.config.json) |
| a whole system / flow | `look --scenario devtools/scenarios/<x>.txt` with `expect` lines, then `playtest --seconds 60` |
| milestone finished | `gate` (use `--quick` between milestones) |

Recommended milestone order: engine + dev hook boot clean → player movement passes `feel` →
core mechanic fun with simple content → structure (rounds/levels, win/lose, restart: gate tier 1)
→ progression systems → full content to the genre floors → juice pass → audio pass → every
screen + settings + saving + onboarding (gate tier 2) → balance with sim → polish passes (tier 3)
→ deluxe content, modes, achievements (tier 4) → mastercraft (tier 5).

## Phase 3 — Climb the tiers (this is where most of the time goes)

- Run `node devtools/forge.js gate`. Fix its NEXT ACTIONS in order. Re-run the specific tool to
  confirm each fix, then the gate.
- When the backlog has fewer than 10 open items, refill it with a critique pass: choose 4-6
  lenses from `devtools/docs/longrun.md` §5 (first 10 seconds, clarity, feedback, fairness,
  difficulty curve, variety, mastery, juice, audio, UI, accessibility, performance, robustness,
  identity, fresh eyes...), examine the game through each WITH TOOLS, and write 20+ concrete
  items, each with "done when: <tool evidence>".
- Polish passes: a full sweep through one lens, logged in POLISH_LOG.md as `## Pass N — <lens> — <date>`
  with examined / found / changed / verified. Tier 3 needs 3, tier 4 needs 5, tier 5 needs 8
  including 2 titled "fresh eyes". A pass that changes nothing does not count.
- After each tier passes: tag it (`git tag tier-N`), record it in PROGRESS.md, run
  `node devtools/forge.js review`, tell the user REVIEW.html is ready for their eyes, and continue.
- Anti-churn: every task must change something measurable; same failure three times = stop
  patching and reproduce it with a scenario; revert bad changes instead of stacking fixes;
  content beats new subsystems once tier 2 is near.

## Phase 4 — Final audit and handoff (only when the target tier passes)

`gate --all` clean; `playtest --seconds 180 --deep` clean at every viewport; PLAN.md honestly all
ticked; DESIGN.md numbers match the data; README complete (premise, how to play, controls for
keyboard/mouse/gamepad, features, files, adding content); `review` generated. Report to the user
briefly: the game in one sentence, tier reached, content counts, how to play, decisions you made
for them, known limitations (ideally none), ideas for an expansion.

## Ending a session (or when told to stop)

Finish or revert the current small task; update PROGRESS.md (Current, Next = exact next 3 tasks,
Known bugs, session log with what was verified by which tool); commit; tell the user in 3-6 lines
what improved, the current tier, and that "continue" (or `/skill:game-forge`) resumes.

---

## You cannot see or hear: how you work anyway

Full method: `devtools/docs/vision.md`. Summary:
- `node devtools/forge.js look` turns screenshots into: **CHECKS** (errors, NaN/undefined text,
  blank screens, cut-off/overlapping/tiny/low-contrast text, entities that are in the game
  state but invisible, a player that blends into the background), **TEXT** (every string drawn,
  where, size, colours, contrast), **OBJECTS** (every visible thing with centre, size, shape and
  the game's own label), a **colour-letter GRID** of the whole screen, **COMPOSITION** and **MOTION**.
- Drive it with steps: `look --steps "cmd start; wait 1500; shot play; hold d 600; shot moved"`,
  inspect regions with `--zoom x,y,w,h`, test flows with `expect`, check `--vp 800x600` and `1920x1080`.
- The sprite lab prints each sprite as letter-art (uppercase = palette colour, lowercase =
  its shaded/lit variant) with outline %, symmetry, animation, contrast, overflow and look-alikes.
- The audio lab prints loudness, length, attack, brightness and an envelope for every sound.
- `feel` measures input delay, acceleration, stopping, diagonal speed, reversal, stuck keys, jump arcs.
- Judge beauty by its measurable causes: value hierarchy, limited palette, consistency, shape
  language, life (motion), breathing room, juice (`devtools/docs/vision.md` §7).
- The human can see: after visual milestones run `review` and invite feedback; put it in BACKLOG.md.

## Tools (run from the project root; reports also saved in devtools/out/)

| Command | Use |
|---|---|
| `node devtools/forge.js next` | where things stand, what to do next |
| `... static` | syntax, script tags, missing files, modules, fetch, duplicate globals, TODO/stubs |
| `... look [--steps "..."] [--scenario f] [--zoom x,y,w,h] [--vp WxH] [--compact]` | see the game as text |
| `... sprites [--filter x] [--cols 32] [--states]` | sprite lab |
| `... hear [--filter x]` | audio lab |
| `... feel [--mode platformer] [--setup "..."]` | control feel numbers vs targets |
| `... playtest [--seconds 60] [--deep] [--vps a,b]` | robot playtest, stress, pause, resize, reload, FPS, memory |
| `... sim [--runs 50]` | balance statistics vs `sim.checks` |
| `... palette make --hue H --mood M --scheme S` / `palette check` | palettes with colour-blind checks |
| `... gate [--tier N] [--quick] [--all]` | the finish line, tier by tier |
| `... review` | REVIEW.html with every screenshot for the human |
| `... doctor [--fix]`, `... init [--starter] [--runtime]` | setup |
Step language: `wait ms · key K · hold K ms · hold w+d ms · down/up K · click x y | center | @uiId ·
move x y · type t · cmd name args · eval js · expect js · state · shot label · zoom label x y w h ·
resize w h · blur · focus · mash ms · bot ms · reload · log text`. Full reference: `devtools/docs/tools.md`.

## Technical rules (details: devtools/docs/architecture.md)

- Zero dependencies; runs by double-clicking `index.html` over file://: classic `<script>` tags
  in load order, no `type="module"`/`import`, no `fetch()` of local files (data lives in `.js`),
  no CDNs, no image/audio files. (3D exception with a bundled build: `devtools/docs/3d.md`.)
- Wrap every file in an IIFE; export only what is needed on `window` (shared global scope!).
- Fixed logical resolution (1920x1080), letterboxed, DPR aware; fixed 60 Hz timestep with
  interpolated rendering; seeded RNG (`Art.rng`) for gameplay; versioned, crash-proof saves.
- All content and tunable numbers in `js/data/*.js`; logic reads data. Files < ~800 lines.
- Performance: pools, spatial hash, culling, `Art.critterBaked`/`Art.cache` for crowds, no
  `shadowBlur`, a `cmd('stress')` for measuring the worst case. 60 FPS target.
- UI text >= 26 logical px; every menu works with keyboard, mouse and gamepad.

### The dev hook (`window.__game`) — required, it is how the tools see inside

`state()` (screen, player {x,y,vx,vy,hp,...,onGround?}, entities [{id,type,x,y,w|r}], ui
[{id,text,x,y,w,h}], progress fields) · `cmd(name, ...args)` (built-ins + `start`, `stress`,
`lose`, `win`, `god`, `level`/`wave`, `give`, `spawn`, `setting`...) · `toScreen(x, y, 'world'|'ui')`
· `screens` (every scene name) · `content` ({ key: [{id,name,sprite}] } matching the genre keys) ·
`sprites` ({ name: { w, h, draw(ctx, t, opts), states } }) · `sounds` (`Sfx.toolRegistry()`) ·
`music` (`Music.toolHook([...])`) · `palette` · `sim(opts)` (headless bot runs -> `{ runs: [...] }`).
The starter's `js/devhook.js` + `DevHook.install({...})` provides most of it; see its game.js.

## Art (details: devtools/docs/art.md)

- Draw everything through `lib/art.js`. House style: sticker vector (bold shapes, dark outline,
  drop shadow, shade + shine, hue-shifted shading). Pixel-art or flat looks are allowed, but pick
  ONE look per game.
- Colours only via palette keys (`'player'`, `'enemy'`, `'ink'`...) from a generated, checked palette.
- Describe sprites as DATA: `Art.critter(ctx, x, y, spec, state)` for creatures (10 bodies, eyes,
  mouths, ears, horns, spikes, antenna, tails, patterns, moods, breathing/blinking built in),
  `Art.layers` for anything else (shape layers with mirror), `Art.pixel(rows, map)` for pixel art
  from text grids, `Art.svg(d)` for SVG paths, `Art.icon`/`Art.badge` for 48 item icons with rarity frames,
  `Art.text`/`Art.logo`/`Art.panel`/`Art.button`/`Art.bar`/`Art.tooltip` for UI,
  `Art.backdrop`/`Art.scatter`/`Art.decor`/`Art.vignette` for worlds, `Art.glow`/`Art.telegraph`/`Art.ring` for effects.
- Every sprite: describe in words → write as data → register → `sprites --filter` → compare the
  letter-art with the description → fix → full lab for look-alikes. Enemies differ by SILHOUETTE.
- Readability numbers: player standout contrast >= 3:1; key roles vs background >= 2.5:1;
  danger/enemy/pickup/player distinguishable under colour-blindness; outline on >= 80% of edges;
  characters animate.

## Audio (details: devtools/docs/audio.md)

`Sfx.define(name, preset | [preset, amount, seed] | params)`, `Sfx.play(name, {pitch, vol, pan})`,
38 presets, `Sfx.mutate` for a unique voice per enemy/weapon, buses + limiter + voice limits.
`Music.play(style, {seed, bpm, key, scale, prog})` with styles menu/explore/action/boss/puzzle/calm/spooky,
`Music.setIntensity(0-1)` adds layers with tension. Every event in the coverage list gets a sound
(20+ at tier 2, 35+ at tier 4); verify with `hear`: no clipping, no outliers, music 6-12 dB under effects.

## Feel and juice (details: devtools/docs/feel.md)

Top-down targets: input delay <= 50 ms, 90% speed in 60-150 ms, stop in 40-120 ms, diagonals not
faster, no stuck keys after alt-tab. Platformers: coyote 0.1 s, jump buffer 0.1 s, variable
jump >= 1.3x, fall faster than rise. Juice on every important event: flash, knockback,
particles, shake (trauma², with a setting), hit-stop only on big hits, squash/stretch, pop-up
numbers, telegraphs 0.4-1.0 s before danger, sounds. `reduceEffects` setting respected.

## Quality bar

A polished indie game someone would pay for: instantly readable, satisfying within 10 seconds,
deep after an hour, with an identity you can describe in one sentence that is not another
game's. Before saying anything is finished ask: Did a tool prove it? Would a demanding player
find something missing, ugly, confusing or broken in the first 10 minutes? Is every user
requirement in PLAN.md and verified? Did I skip an obvious improvement because I was tired?
If any answer is wrong, add it to BACKLOG.md and keep going.

## If the tools cannot run

If Node is missing, ask the user to install Node.js LTS (one time). If Playwright cannot be
installed (no internet), the static check and gate's static parts still work; Edge/Chrome are
used automatically when present. If no browser at all can run: still follow every other rule,
add the self-test hook anyway, do static checks and careful code review, and tell the user
exactly which checks (visual, audio, feel, playtest) are still unverified and how to run them.

## If output space runs out (chat-only environments)

Output each file complete in its own block; if space ends, stop at a file boundary and write
`CONTINUING — next: <file>`; on "continue", resume exactly there; when fixing, output the whole file.

## Documentation map (all inside the project after install)

| Read | When |
|---|---|
| `devtools/docs/longrun.md` | start of the project; whenever unsure what to do next; refilling the backlog |
| `devtools/docs/architecture.md` | engine, dev hook contract, data, bot, sim, saving, performance |
| `devtools/docs/design.md` | concept, DESIGN.md, loops, maths, economy, balance, content at scale |
| `devtools/docs/genres.md` | genre playbook + content floors |
| `devtools/docs/vision.md` | reading look reports, layout maths, judging beauty without eyes |
| `devtools/docs/art.md` | full Art API, characters, layers, pixel art, icons, UI, worlds, effects |
| `devtools/docs/audio.md` | Sfx/Music API, sound design parameters, mixing, coverage list |
| `devtools/docs/feel.md` | control targets, implementation patterns, juice numbers |
| `devtools/docs/qa.md` | QA sequence, scenarios, breaking the game, QA_REPORT.md |
| `devtools/docs/tools.md` | every command, the step language, config fields, troubleshooting |
| `devtools/docs/3d.md` | only for 3D games (three.js bundled into one classic script) |

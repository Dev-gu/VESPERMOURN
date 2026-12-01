# Seeing without eyes

You cannot look at images. These tools turn what is on screen into text you CAN read, and this
guide is the method for using them so your judgement about visuals is grounded in evidence,
never in hope. The rule: **you may only say something looks right if a tool report shows it.**

Contents: 1 The three ways to see · 2 Reading a `look` report · 3 The predict-then-verify loop ·
4 Zoom, steps and scenarios · 5 What common visual bugs look like in text · 6 Layout reasoning
with numbers · 7 Judging beauty without eyes · 8 Asking the human

---

## 1. The three ways to see

1. **The game describes itself** (most reliable): `__game.state()` gives exact positions, hp,
   screen names, UI rects. `look` labels on-screen objects with these names.
2. **The probe watches drawing**: every `fillText` (string, box, font size, colours), every NaN
   coordinate, every save/restore leak, every error, all DOM text. Exact, not estimated.
3. **Pixel analysis of screenshots**: palette letter grid, connected objects, contrast, motion.
   Approximate, but it is the only one that shows what the player actually SEES (overlaps,
   things drawn the same colour as the background, things off-camera, empty compositions).

Use all three together. When they disagree (state says an enemy is at (640,300), pixels show
nothing there) you have found a bug.

## 2. Reading a `look` report

```
=== SHOT "gameplay"  1280x720  file: devtools/out/look/02_gameplay.png
state: screen=play  wave=1  score=0  player{x:960 y:540 hp:5 maxHp:5}  entities=3
CHECKS:
  [MINOR] text "DASH READY" is tiny: 10.7px at 720p (aim >= 14px, never < 12px)
TEXT ON SCREEN (3): position = top-left px, size = px on this screen
  "Score 0"  at (1142,27) 110x25  29px  #fff8ec outlined #1d1a2b  contrast 11.5:1
OBJECTS (19 found; ...):
   9. I+B+L   at (92,136) 26x26 round/solid  <= coin#c0
  19. C+B     at (812,531) 48x54 round/solid  <= PLAYER  (stands out: contrast 7.1:1, distance 0.49)
LEGEND (letter = colour, % of screen; '.' = most common colour):
  .  #2b3150  bg0      91.8%  (large flat area)
  A  #353c61  bg1       6.4%  (background pattern)
  C  #4fd6c3  player    0.3%
GRID 64x36 (each cell ~20px; column numbers on top, row numbers on the left):
     0       8       16      24      32      40      48      56
  0  ................................................................
 25  ........................................C.......................
COMPOSITION (% non-background per region):  top 6 | 3 | 3   middle 1 | 0 | 1   bottom 0 | 2 | 0
MOTION since previous shot: 14.7% of cells changed ('#' = changed)
```

Read in this order:
1. **CHECKS** — automatic problems. CRITICAL = broken (errors, NaN text, blank screen).
   MAJOR = clearly wrong to a player (overlaps, cut-off or unreadable text, invisible entities,
   player blending into the background). MINOR = polish. Fix all CRITICAL and MAJOR.
2. **TEXT** — exactly what the UI says, where, how big, how readable. This replaces reading the UI.
3. **OBJECTS** — every distinct visible thing, largest first then listed top-to-bottom, with
   centre, size, rough shape, colours (letters) and the game's own label when it matches one.
   Unlabelled objects are decorations, HUD icons, particles... or things you did not expect.
4. **LEGEND + GRID** — the whole screen as letters, one cell per ~20 px (64 columns at 1280 px).
   A small sprite is 2-3 cells; a button is a rectangle of letters; text is a ragged row.
   Lowercase does not appear in `look` grids (only in the sprite lab).
   `(background pattern)` colours are textures (grid lines, dots) and are not counted as objects.
   `NOT IN GAME PALETTE` colours come from blending (overlays, alpha, gradients) or stray hex codes.
5. **COMPOSITION** — how much non-background content is in each third of the screen. A gameplay
   screen with `0 | 0 | 0` in a whole row is visually empty there; a title screen should be
   heavy in the middle column; a HUD should live at the edges.
6. **MOTION** — which cells changed since the previous shot. Gameplay with 0% motion between two
   shots one second apart is frozen. A menu with 30% motion is too busy.

## 3. The predict-then-verify loop (use it for EVERY visual change)

1. **Predict in writing** before running the tool: "Title shot should show the logo centred in
   rows 5-11, three buttons stacked around column 32 rows 18-26, a critter row near row 29,
   no checks above MINOR."
2. **Run** `look` with steps that reach the state you changed.
3. **Compare** report vs prediction line by line. Every mismatch is either a bug in the game or
   a wrong prediction; find out which before moving on.
4. **Fix and re-run** until the report matches and CHECKS has no CRITICAL/MAJOR.
5. **Record** what you verified in PROGRESS.md ("title verified at 1280x720 and 800x600").

Never skip step 1. Without a prediction you will read any output as success.

## 4. Zoom, steps and scenarios

```
node devtools/forge.js look --steps "cmd start; wait 1500; shot play; hold d 700; shot moved; cmd pause; wait 400; shot paused"
node devtools/forge.js look --steps "cmd goto shop; wait 600; shot shop" --zoom 600,200,700,500 --grid 96
node devtools/forge.js look --scenario devtools/scenarios/boss.txt --vp 800x600
```
Step language (full list in docs/tools.md): `wait ms`, `key K`, `hold K ms`, `hold w+d ms`,
`down K`/`up K`, `click x y` / `click center` / `click @uiId`, `move x y`, `type text`,
`cmd name args...`, `eval js`, `expect js-expression`, `state`, `shot label`,
`zoom label x y w h`, `resize w h`, `blur`, `focus`, `mash ms`, `bot ms`, `reload`, `log text`.

- **zoom** re-analyses one region at much higher detail (the grid covers only that region).
  Use it for HUD corners, shop cards, dialog boxes, a single enemy.
- **expect** turns a look run into a test: `expect __game.state().screen === 'shop'`.
- Save reusable scenarios in `devtools/scenarios/*.txt` (one step per line, `#` comments) and
  re-run them after every change that could affect that part of the game.
- `--vp 800x600` and `--vp 1920x1080`: always check the smallest and largest supported sizes.
- `--compact` drops the grid (for many shots); `--auto-palette` ignores the game palette when you
  suspect colours are not what you think.

## 5. What common visual bugs look like in text

| Bug | How it shows up |
|---|---|
| Thing drawn same colour as background | `X is at (...) in game state but nothing visible was found there`; object missing from list |
| Player hard to see | `PLAYER blends into its surroundings` with contrast/distance numbers |
| Text clipped by screen edge | `cut off at the screen edge`; TEXT box x+w > screen width |
| Text overflowing a button | TEXT box wider than the button object it sits on (compare x/w); in DOM: `overflows its box` |
| Overlapping UI | `text "A" overlaps "B"`; two objects with intersecting boxes in OBJECTS |
| Broken value in UI | CRITICAL `drew text "NaN"` / `"undefined"` with a stack trace |
| Thing at NaN position | CRITICAL `arc() got NaN` with stack trace; usually a divide by zero (normalising a zero vector) |
| Frozen game | MOTION 0% between play shots; playtest "screen identical for 3 shots" |
| Forgot to clear the canvas | MOTION very high + objects smeared (huge "thin/outline" objects spanning the screen) |
| save() leak | MAJOR `ctx.save() without matching restore()`; things drawn rotated/shifted over time |
| Screen shake moving the HUD | HUD text positions differ between two shots taken during shake |
| Wrong layering (HUD under world) | a HUD text has issue `no pixels of the text colour found` while not paused |
| Letterbox mistakes | big "large flat area" colour at top/bottom or sides at unusual viewports; objects cut at edge |
| Empty, boring screen | COMPOSITION mostly 0-2%, OBJECTS list short, legend has 3-4 colours |
| Visual noise / clutter | legend with 16+ colours, OBJECTS count > 60 in normal play, motion > 40% in calm moments |

## 6. Layout reasoning with numbers

You design UI with coordinates, so verify it with coordinates:
- Every text box must sit fully inside its panel/button: text.x >= panel.x + padding and
  text.x + text.w <= panel.x + panel.w - padding. Use `Art.text(..., { maxWidth })` so text auto-fits.
- Spacing should be regular: list the y of each button; the gaps should be equal.
- Centre alignment: object centre x should equal screen width / 2 within 2 px.
- Touch/click targets at least 48 px tall on screen at 1280x720.
- HUD lives in the outer 12% of the screen; gameplay centre stays clear.
- Font sizes (logical 1080p): title 120-180, headings 56-80, buttons 36-44, body 28-34, minimum 26.

## 7. Judging beauty without eyes

You cannot see beauty, but beauty in this style has measurable causes. Check these:
1. **Value hierarchy**: player and dangers are the most contrasted things (look: standout
   numbers; palette check). Background is calm: low chroma, 1-3 close colours.
2. **Limited palette**: the legend for gameplay should be mostly palette colours (`NOT IN GAME
   PALETTE` only from overlays). 10-16 colours on screen is typical; 25+ is noise.
3. **Consistency**: same outline width everywhere (Art.style.lineWidth), same corner radii, same
   font, same shadow direction. The kit enforces this if you always draw through it.
4. **Shape language**: friendly = round, dangerous = spiky/angular, valuable = faceted/shiny.
   Verify silhouettes in the sprite lab letter-art.
5. **Life**: things move. Sprite lab "animates: NO (static)" on a character is a defect.
   Gameplay motion 5-30% per second is lively without chaos.
6. **Breathing room**: composition not overcrowded; menus have margins; text not cramped.
7. **Juice present**: particles on impacts, squash on jumps, screen shake on big hits, number
   pops (verify by shooting right after an event: objects list should include particles/popups).

## 8. Asking the human

The human can see. After each big visual milestone run `node devtools/forge.js review` and tell
the user: "Open devtools/out/REVIEW.html and tell me anything that looks off." Write any feedback
into BACKLOG.md as P0/P1 items. Do not wait idle for an answer: continue with the next task.

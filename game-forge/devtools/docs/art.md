# Art without eyes

You write code, not images, and you cannot look at what you drew. So: (1) draw through the
`Art` kit, which makes every shape come out in one consistent, tested style; (2) describe sprites
as DATA (shape layers, critter specs, pixel grids) rather than freehand canvas calls; (3) verify
every sprite in the sprite lab (`forge sprites`), which prints letter-art and measurements.

Contents: 1 The style · 2 Workflow for one sprite · 3 Palette · 4 API reference ·
5 Designing characters · 6 Designing with layers · 7 Pixel art from text · 8 SVG paths ·
9 Icons, items, UI · 10 Backgrounds and worlds · 11 Effects and animation · 12 Readability rules ·
13 Variety at scale · 14 Checklist

---

## 1. The style (default; change it only deliberately and consistently)

Clean sticker art: bold flat shapes, thick dark outline (3-4 px at 1080p), a soft drop shadow, a
shade crescent lower-right and a shine upper-left, hue-shifted shadows (darker = bluer, lighter =
warmer). Simple expressive faces. Calm low-contrast backgrounds. The player is always the most
readable thing on screen. `Art.sticker` does all of this for any shape.

Other looks are possible with the same kit: pixel art (`Art.pixel`), flat/minimal
(`Art.style.shadow = false; Art.style.shade = 0; Art.style.shine = 0`), neon (dark background,
`Art.glow` + bright palette, `ctx.globalCompositeOperation = 'lighter'` for glows only). Pick ONE
look per game in DESIGN.md and never mix.

## 2. Workflow for one sprite (repeat for every sprite; it is fast)

1. **Describe it in words** in DESIGN.md: silhouette, size, main colour role, face, one
   distinguishing feature ("Bramblet: spiky green ball, angry eyes, fangs, r=28").
2. **Write it as data** (critter spec or layers) in `js/data/`.
3. **Register it** in `__game.sprites` with honest `w`/`h` and `states` if it has moods.
4. **Run** `node devtools/forge.js sprites --filter bramblet --cols 32 --states`.
5. **Read the letter-art** and metrics. Ask: Is the silhouette what I described? Are the eyes
   visible (ink letters in the upper half)? Does it have an outline (dark outline >= 80%)?
   Does it animate? Is its contrast vs background >= 2.5? Does it overflow its box?
6. **Fix and repeat** until the description and the report agree. Then run the full lab (no
   filter) to catch look-alikes with other sprites.

Example lab output (player critter, 20 columns):
```
    .........AAA........      <- antenna bulb outline
    .........AKA........      <- K = pickup-colour bulb
    ....AAAFFFFFFAAA....
    .AFFFFfffFFFFFFFFFA.      <- f = lit shade of player colour (the shine)
    AFFFFAAAAFFABAAFFFfA      <- eyes: ink (A) with paper (B) highlight
    .AFFFFFFFFFFFFFfffA.      <- lower-right f = shade crescent
    ...AA,,,,,,,,,,AA...      <- , = soft ground shadow
```
Uppercase = exact palette colour, lowercase = a lit/shaded variant of that colour (normal),
`?` = colour not from the palette (usually a bug: a stray hex code).

## 3. Palette

Generate, never invent hex codes by feel:
```
node devtools/forge.js palette make --hue 160 --mood dark --scheme triad --seed 2
```
`hue` is the player's hue. Try 2-3 seeds/schemes, keep the one with no issues, paste it into
`DATA.palette`, call `Art.setPalette(DATA.palette)` before drawing anything, and set
`__game.palette = Art.palette()`. Afterwards use **palette keys** everywhere (`'enemy'`, `'ink'`),
never raw hex in drawing code, so a palette change re-skins the whole game.

Roles (keys): `ink` (outlines), `paper` (whites), `bg0 bg1 bg2` (background, two lighter steps),
`player`, `ally`, `enemy`, `enemy2`, `danger` (telegraphs, damage), `pickup`, `gold`, `heal`,
`ui`, `uiLight` (button face), `text`, rarity `common rare epic legendary`. Add more if needed
(`ice`, `poison`...), then re-run `forge palette check`.

Derive shades in code instead of adding keys: `Art.shade('enemy', -0.12)` (darker, bluer),
`Art.shade('enemy', 0.1)` (lighter, warmer), `Art.mix('enemy', 'paper', 0.3)`, `Art.alpha('ink', 0.4)`.

## 4. API reference (lib/art.js)

**Colour**: `Art.setPalette(obj)`, `Art.palette()`, `Art.col(keyOrColour)`, `Art.shade(c, amt)`
(amt = change in perceptual lightness: 0.1 noticeable, 0.25 strong), `Art.mix(a, b, t)`,
`Art.alpha(c, a)`, `Art.oklch(L, C, hueDeg)`, `Art.contrast(a, b)` (WCAG ratio),
`Art.distance(a, b)` (OKLab; < 0.05 same, > 0.15 clearly different).

**Shapes** (cached `Path2D`, centred on 0,0): `Art.shape.circle(r)`, `.ellipse(rx, ry)`,
`.rect(w, h, radius)`, `.capsule(w, h)`, `.poly(sides, r, rot, round)`, `.star(points, r1, r2, round)`,
`.blob(r, seed, wobble 0-0.4, points)`, `.heart(s)`, `.drop(s)`, `.crescent(r, thick)`, `.bolt(s)`,
`.cloud(s)`, `.arrow(s)`, `.cross(s, thickness)`, `.ring(r, width)`, `.smooth(points)` (smooth closed
curve through `[[x,y],...]`), `.polygon(points, cornerRadius)`; `Art.svg(pathData)`.

**Drawing**:
- `Art.sticker(ctx, path, x, y, { fill, outline, lw, r, shadow, shade, shine, gradient, rot, sx, sy, alpha, flash })`
  — the house style. `r` = approximate radius (sizes the shade/shine). `outline: false` for inner
  details. `shadow: false` for things layered on a body. `flash: 0..1` whitens (hit flash).
- `Art.flat(ctx, path, x, y, fill, outline, lw)` — flat fill, no effects.
- `Art.layers(ctx, x, y, layers, { scale, rot, flip, alpha, flash, squash })` — sprite from data (section 6).
- `Art.critter(ctx, x, y, spec, state)` / `Art.critterBaked(...)` — characters (section 5).
- `Art.groundShadow(ctx, x, y, w, h, alpha)`.

**Pixel art**: `Art.pixel(rows, map, { scale, outline, mirror })` -> canvas (section 7).

**Icons**: `Art.icon(ctx, name, x, y, size, { color, t, rot, alpha })`, `Art.badge(ctx, name, x, y, size, { rarity, t, selected })`,
`Art.iconNames` (heart star coin gem bolt shield sword axe bomb potion key skull flame drop leaf snowflake
gear clock magnet boot wing crosshair eye lock crown chest scroll plus up moon sun clover claw hourglass
dice battery mushroom fish ghost apple target music question bag hammer bow feather orb).

**Text**: `Art.text(ctx, str, x, y, { size, color, outline, ow, align, baseline, weight, font, shadow, maxWidth, wrap, lineHeight, alpha })`
returns `{w, h, size}`; `maxWidth` shrinks to fit, `wrap` word-wraps. `Art.fitText(ctx, str, maxW, size)`,
`Art.wrap(ctx, str, maxW)`, `Art.logo(ctx, str, x, y, { size, colors: [top, bottom], depth, t, wave, tilt, maxWidth })`.

**UI**: `Art.panel(ctx, x, y, w, h, { fill, outline, radius, lw, shadow, inner, alpha })`,
`Art.button(ctx, x, y, w, h, label, state, { color, textColor, size, icon, t })` with state
`'idle'|'hover'|'press'|'disabled'|'selected'`, `Art.bar(ctx, x, y, w, h, value, max, { fill, back, segments, label, ghost, radius })`,
`Art.tooltip(ctx, x, y, lines, { size, maxWidth, fill, titleColor })` (stays on screen).

**Backgrounds**: `Art.backdrop(ctx, w, h, { type, colors: [base, accent], size, t, scrollX, scrollY, seed })`
with type `solid grid dots checker stripes hex waves noise`; `Art.vignette(ctx, w, h, strength)`;
`Art.scatter(seed, x, y, w, h, count, kinds, minDist)` + `Art.decor(ctx, item, t)` with kinds
`tuft pebble flower crack sparkle bubble mushroom bone leaf`.

**Effects**: `Art.glow(ctx, x, y, r, colour, alpha)`, `Art.telegraph(ctx, x, y, kind, dims, progress, colour)`
(kind `circle {r}`, `line {len, width, angle}`, `cone {r, angle, spread}`, `rect {w, h}`),
`Art.ring(ctx, x, y, r, age 0..1, colour, width)`.

**Caching**: `Art.bake(w, h, drawFn, scale)`, `Art.cache(key, w, h, drawFn, scale)`,
`Art.drawBaked(ctx, canvas, x, y, { sx, sy, rot, alpha })`, `Art.clearCache()`, `Art.bakeScale`.

**Maths**: `Art.rng(seed)`, `Art.hash(str)`, `Art.noise(seed)(x, y)`, `Art.fbm(noise, x, y, octaves)`,
`Art.ease.*` (linear inQuad outQuad inOutQuad inCubic outCubic inOutSine outBack outElastic outBounce),
`Art.clamp`, `Art.lerp`, `Art.damp(a, b, lambda, dt)`, `Art.spring(state {x, v}, target, k, d, dt)`.

**Style knobs**: `Art.style.lineWidth` (default 3), `.outline`, `.shadow`, `.shadowOffset`,
`.shadowColor`, `.shade`, `.shine`, `.font`, `.fontWeight`.

## 5. Designing characters (`Art.critter`)

```js
Art.critter(ctx, x, y,
  { body: 'blob', r: 30, color: 'enemy', belly: true, eyes: 2, eyeSize: 0.28, eyeStyle: 'angry',
    pupil: 'ink', mouth: 'fangs', ears: 'cat', horns: 'small', antenna: 0, spikes: 3, feet: true,
    arms: false, tail: 'devil', pattern: 'spots', patternColor: 'enemy2', cheeks: false, seed: 7 },
  { t: time, look: { x: dirX, y: dirY }, mood: 'idle', squash: 0, flash: 0, facing: 1, walk: phase });
```
- `body`: round blob square tall wide bean drop ghost star spiky. `eyes`: 0-3 (1 = cyclops).
- `eyeStyle`: round angry sleepy dot happy. `mouth`: smile grin frown o fangs teeth flat none.
- `ears`: none cat bunny round fin. `horns`: none small curved unicorn. `tail`: none curl stub devil.
- `pattern`: none spots stripes patch. `antenna`: 0-2. `spikes`: 0-9 on top.
- `state.mood`: idle hurt happy angry dead (changes eyes and mouth automatically).
- `state.look`: eyes follow a direction (use the vector to the player or the movement direction).
- `state.squash`: + = squashed wide (landing, hit), - = stretched tall (jump, dash).
- `state.walk`: 0..1 cycle phase moves feet/arms. `state.facing`: -1 flips horizontally.
- Breathing and blinking animate from `t` automatically (seeded per critter).
- Crowds: use `Art.critterBaked` (same arguments, ~40x cheaper).

**Making 20+ distinct enemies from one function** (do this as a table in DESIGN.md first):
vary body (10) x eyes/eyeStyle (5) x mouth (8) x accessories (ears/horns/spikes/antenna/tail) x
pattern x colour role x size. Rules: every enemy in the same biome must differ in BODY or a big
accessory (silhouette), not only colour; size encodes threat (bigger = tougher); spiky/angular =
dangerous to touch; round = harmless-looking.

Not every game wants critters. For humans, robots, vehicles, plants, buildings: use layers
(section 6) or pixel art (section 7) and keep the same verification loop.

## 6. Designing with layers (any object as data)

```js
const TURRET = [
  { shape: 'rect', w: 64, h: 40, r: 10, y: 14, fill: 'ui' },                    // base
  { shape: 'circle', r: 24, y: -4, fill: 'ally' },                               // dome
  { shape: 'capsule', w: 14, h: 44, y: -30, fill: Art.shade('ally', -0.1) },     // barrel (draw order matters)
  { shape: 'circle', r: 7, x: -9, y: -6, fill: 'paper', outline: false, shadow: false, shade: 0, shine: 0 },  // eye
  { shape: 'line', pts: [[-28, 30], [-36, 44]], w: 6, color: 'ink', mirror: true },                       // legs
];
Art.layers(ctx, x, y, TURRET, { scale: 1, rot: aim, flash: hitFlash, squash: s });
```
Layer keys: `shape` (circle ellipse rect capsule poly star blob heart drop crescent bolt cloud arrow
cross ring smooth polygon svg line), its size keys (`r`, `rx ry`, `w h r`, `n r prot round`,
`n r1 r2`, `s`, `pts`, `d`), plus `x y rot fill outline lw style:'flat' shadow shade shine alpha
gradient mirror`. Layers draw in order: background parts first. `mirror: true` adds the
left-right copy (arms, legs, wings, ears) so symmetry is automatic.

Proportions that read well at game size: main body 60-70% of the sprite height, features at
least 15% of the body size (eyes smaller than that disappear at 1280x720), at most 4-6 layers for
small enemies, 10-20 for bosses. Accessories stick out of the silhouette (horns, spikes, tails)
because silhouettes are what players read first.

## 7. Pixel art from text

Pixel art IS text, which makes it the medium you control best:
```js
const SLIME = Art.pixel([
  '....AAAA',
  '..AABBBB',
  '.ABBBBCB',      // C = eye highlight
  'ABBBDBBB',      // D = pupil
  'ABBBBBBB',
  '.AAAAAAA',
], { A: 'ink', B: 'enemy', C: 'paper', D: 'ink' }, { scale: 6, outline: false, mirror: true });
ctx.imageSmoothingEnabled = false;
ctx.drawImage(SLIME, x - SLIME.width / 2, y - SLIME.height / 2);
```
- `mirror: true` means you write the LEFT half; the right half is mirrored (rows double in width).
- `outline: true` (or a colour) adds a 1-pixel outline around everything automatically.
- Typical sizes: 12x12 to 16x16 for small units, 24x24 to 32x32 for heroes, 48+ for bosses.
- Animation: an array of frames (2-4 frames per action) built the same way; pick by time.
- Shading in pixel art: one lighter colour on the top-left edge, one darker on the bottom-right,
  hue-shifted (`Art.shade`). Keep 3-5 colours per sprite.
- Register a draw function for the lab: `draw: (ctx) => ctx.drawImage(SLIME, -SLIME.width/2, -SLIME.height/2)`.

## 8. SVG paths

You may know SVG path syntax well. `Art.svg('M0,-30 C20,-30 30,-10 30,0 ...')` returns a cached
Path2D usable with `Art.sticker`. Design around (0,0) with the size you want. Verify in the lab
like any sprite.

## 9. Icons, items, UI

- Items/upgrades: `Art.badge(ctx, 'flame', x, y, 96, { rarity: 'epic', t })`. Combine an icon with
  a tint (`{ color: 'ice' }`) and a rarity frame so 60 items look distinct: icon x colour x rarity.
  If you need more than ~48 base icons, build new ones with layers and register them.
- Buttons: always `Art.button` (states!), always `maxWidth` text (automatic inside button).
- Bars: `Art.bar` with `ghost` (trailing damage) for health; segments for discrete resources.
- Tooltips: `Art.tooltip` with exact numbers ("Deals 12 damage, +3 per level").
- Every menu: panel + title + buttons in a column with equal gaps; selected item visibly
  different (state 'selected' or 'hover'); controller/keyboard navigable.

## 10. Backgrounds and worlds

- Calm: `Art.backdrop` with base `bg0` and accent `Art.shade('bg0', 0.035)`; sizes 64-128.
- Decorate floors with `Art.scatter` + `Art.decor` (30-60 items per screen, seeded, low contrast).
- Depth: parallax layers (draw a backdrop at `scrollX: cam.x * 0.3`), vignette (0.25-0.4).
- Each biome/world/level set gets its own `bg0/bg1/bg2` + decor kinds + one signature element
  (e.g. floating lanterns, cracks, bubbles), defined as data.
- Tile maps: draw tiles with `Art.sticker` on `Art.shape.rect(tile, tile, 8)`, bake the whole
  static level into one canvas with `Art.bake` once, then draw that canvas each frame.

## 11. Effects and animation (life is half the look)

- Idle: breathing (scale y 1 + 0.03 sin(3t)), blinking, bobbing (critters do this for you).
- Squash/stretch: landing (+0.3 then spring back), jumping (-0.2), hits (+0.35), spawns (from 0 with outBack).
- Hit flash (`flash: 1`, decays over ~0.12 s), knockback, particles (8-20 per impact), screen shake
  (`Engine.shake(0.2-0.6)`), hit-stop only on big hits (40-80 ms).
- Telegraph every dangerous attack with `Art.telegraph` for 0.4-1.0 s before it lands.
- Pop-up numbers: `Art.text` rising and fading over 0.6-0.9 s; merge rapid repeats.
- Transitions: Engine fades between scenes; title cards for levels/waves.
- UI: buttons scale on hover/press (Art.button does it); numbers count up; panels slide in with outBack.
Verify life with the lab ("animates: yes") and with `look` MOTION between two shots.

## 12. Readability rules (measured by the tools)

| Rule | Target | Tool |
|---|---|---|
| Player stands out from surroundings | contrast >= 3:1 or distance >= 0.15 | look (standout) |
| Key roles vs background | contrast >= 2.5:1 | palette check |
| Danger vs enemy vs pickup vs player | distance >= 0.15, and >= 0.07 under colour-blindness | palette check |
| Enemies differ by silhouette | shape similarity < 88% | sprites (look-alikes) |
| Every sprite outlined | dark outline >= 80% of edge | sprites |
| Characters animate | motion > 0.5% | sprites |
| Text size | >= 14 px at 720p (>= 26 logical) | look |
| Text contrast | >= 4.5:1, or outlined | look |

## 13. Variety at scale (30 enemies, 80 items, 40 levels without repeating yourself)

1. Write a **generator table** in DESIGN.md: columns = visual axes (body, eyes, mouth, accessory,
   pattern, colour role, size) and gameplay axes (behaviour, speed, hp, attack). Fill rows so
   no two rows share body+accessory+colour.
2. Give every entry an **original name** that hints at its look or behaviour (no copyrighted names).
3. For items: icon x tint x rarity, plus a one-line effect with exact numbers.
4. For levels: a handful of hand-designed set pieces per world + seeded procedural fill.
5. Run the full sprite lab and fix every look-alike pair before moving on.

## 14. Checklist before calling art done

- [ ] Palette generated and checked; all drawing uses palette keys.
- [ ] Every sprite registered with honest w/h; full lab run has no CRITICAL/MAJOR.
- [ ] No look-alike pairs; each enemy described in DESIGN.md matches its letter-art.
- [ ] Characters breathe/blink/move; hits flash; deaths burst; attacks telegraph.
- [ ] Every screen `look`ed at 800x600 and 1920x1080 with no MAJOR checks.
- [ ] Title has an animated `Art.logo`, a backdrop with motion, and characters from the game.
- [ ] REVIEW.html generated and the human asked for visual feedback.

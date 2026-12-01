# Game feel by numbers

Feel is what makes a game satisfying in the first ten seconds. You cannot hold a controller,
so feel is specified as numbers, implemented exactly, and measured with `forge feel`.

Contents: 1 Movement targets · 2 Implementation patterns · 3 Platformers · 4 Other control
schemes · 5 Juice checklist with numbers · 6 Difficulty feel · 7 Reading `forge feel`

---

## 1. Movement targets (defaults used by `forge feel`)

| Measure | Top-down | Platformer | Feel if wrong |
|---|---|---|---|
| Input delay (key -> first movement) | <= 50 ms (1-2 frames) | <= 50 ms | laggy, "heavy" |
| Time to 90% speed | 60-150 ms | 60-120 ms | > 250 ms floaty/icy; 0 ms robotic |
| Stop time (to 10% speed) | 40-120 ms | 40-110 ms | slides, imprecise |
| Reversal (full right -> 90% left) | <= 220 ms | <= 180 ms | sluggish turns |
| Diagonal speed vs straight | <= 1.05x | n/a | 1.41x = un-normalised input |
| Stuck keys after alt-tab | 0% | 0% | character runs forever |
| Jump hold vs tap height | n/a | >= 1.3x | no control over jumps |
| Fall time vs rise time | n/a | <= 0.95x | floaty jumps |

Override per game in `forge.config.json` -> `"feel": { "mode": "platformer", "targets": { "t90Ms": 100 } }`.
Some designs deliberately break a target (ice level, heavy tank): write why in DESIGN.md and set
the target for that game.

## 2. Implementation patterns

Snappy acceleration toward a target velocity (frame-rate independent, normalised):
```js
const ax = Engine.input.axis();                         // already normalised: diagonals not faster
const target = { x: ax.x * SPEED, y: ax.y * SPEED };
const reversing = p.vx * target.x + p.vy * target.y < 0;
const rate = (ax.x || ax.y) ? SPEED / (reversing ? ACCEL_TIME * 0.6 : ACCEL_TIME) : SPEED / DECEL_TIME;
const dvx = target.x - p.vx, dvy = target.y - p.vy, dl = Math.hypot(dvx, dvy), step = rate * dt;
if (dl <= step) { p.vx = target.x; p.vy = target.y; } else { p.vx += dvx / dl * step; p.vy += dvy / dl * step; }
```
ACCEL_TIME ~0.08 s, DECEL_TIME ~0.06 s. Resolve collisions per axis (move x, resolve; move y,
resolve) so the player slides along walls. Never normalise a zero vector (NaN!). Clear held keys
on window blur (the starter engine does). Keep the previous position for interpolated rendering.

## 3. Platformers

- Gravity rising ~2200-3200 u/s², falling 1.5-2x stronger; terminal velocity ~1400-1800 u/s.
- Jump velocity from desired height h: `v = sqrt(2 * g * h)`; typical h = 3-4 tiles.
- Variable height: when jump is released while rising, multiply vy by 0.4-0.5.
- Coyote time 0.08-0.12 s after leaving a ledge; jump buffer 0.1 s before landing.
- Corner correction: if the head clips a ceiling corner by <= 6 px, nudge sideways.
- Air control 70-90% of ground acceleration. Landing squash +0.3, jump stretch -0.2.
- `state().player.onGround` must exist for `forge feel` to run jump tests.
- Coyote/buffer need level geometry: add `__game.cmd('feeltest')` that builds a test ledge, and
  script it with `look --steps` + `expect` (e.g. walk off, press jump 80 ms later, expect vy < 0).

## 4. Other control schemes

- **Mouse aim / twin-stick**: aim follows the cursor/right stick instantly; fire rate in data;
  aim assist on gamepad (slight angle snap toward the nearest enemy within 8 degrees).
- **Grid / tile movement**: moves complete in 0.08-0.14 s with easing; input buffered during a
  move (one queued input) so fast tapping never drops inputs; hold-to-repeat after 0.18 s.
- **Turn-based / cards**: every click answers within one frame (highlight, sound); animations
  0.15-0.35 s and skippable by clicking again; an undo where fair; never block input > 0.5 s.
- **Vehicles**: acceleration 0.5-1.5 s to top speed is fine; steering responds instantly;
  drift/handbrake gives a visible + audible response. `forge feel --mode vehicle` checks delay and stuck keys.
- **Menus**: cursor wraps, repeats on hold, mouse hover selects, confirm on Enter/Space/A,
  back on Esc/Backspace/B. Every menu reachable with keyboard only and gamepad only.

## 5. Juice checklist with numbers

| Event | Response |
|---|---|
| Hit an enemy | white flash 0.08-0.12 s, knockback 200-600 u/s, 6-14 particles, hit sound, damage number |
| Big hit / crit / kill of a tough enemy | + hit-stop 40-80 ms, shake 0.3-0.5, bigger burst |
| Player hurt | shake 0.4-0.6, red vignette pulse 0.3 s, invulnerability 0.8-1.2 s with blinking, hurt sound |
| Pickup | magnet within 120-200 u, rising pitch on streaks, sparkle burst, +N pop |
| Jump / land | stretch -0.2 / squash +0.3 springing back in ~0.15 s, dust puff, sounds |
| Dash | stretch along movement, afterimages/trail, whoosh, brief invulnerability |
| Level up / big reward | slow-motion 0.2 s (timeScale 0.3) or pause, ring burst, fanfare, choice panel slides in with outBack |
| Button | hover scale 1.04, press depth, hover tick, confirm sound |
| Number change | count up over 0.3-0.8 s, bump scale on change |
| Death | burst 20-40 particles, shake, sound, short slow-motion, clear readable cause on game-over screen |
| Danger | telegraph 0.4-1.0 s before it lands, pulsing faster near impact, warning sound |
Respect `Engine.settings.reduceEffects` (fewer particles, less shake, no flashes) and the shake toggle.

## 6. Difficulty feel

First minute: impossible to lose by accident, teaches the core verb. Minutes 2-10: introduce one
new thing at a time. Then escalate in waves of tension and relief (spike, breather, spike).
Deaths must feel fair: every hit telegraphed, collision boxes slightly SMALLER than sprites for the
player (70-85%), slightly larger for pickups (120-150%). Use `forge sim` with several bot policies
to verify the curve (docs/design.md, balance).

## 7. Reading `forge feel`

```
  input delay                 38 ms                <= 50 ms                       PASS
  time to 90% speed           71 ms                <= 150 ms                      PASS
  diagonal speed              0.96x straight       <= 1.05x                       PASS
```
FAIL rows name the exact fix. If "speed dropped mid-hold", the player hit a wall during the test:
pass `--setup "cmd start; wait 500; cmd god true; cmd teleport 400 540"` to start somewhere open.
After tuning, copy final numbers into DESIGN.md (feel section) and data files.

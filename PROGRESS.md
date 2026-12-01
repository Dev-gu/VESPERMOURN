# PROGRESS — VESPERMOURN

Last updated: 2026-12-01 (build session 1, evening)

## Current state

The full game is written and boots: title → mode → character → chapter → play → level-up →
shop → boss → victory/defeat, plus codex, achievements, reliquary, settings, credits and the
endless and penitence modes. All content is in data files (41 enemies, 30 weapons, 100 relics,
12 characters, 7 bosses, 6 maps, 12 chapters, 42 achievements, 5 secrets, 49 sounds).

- `static` clean.
- `gate` tiers 1, 2, 3 PASS (tier 3 confirmed with `gate --tier 3 --quick`).
- `feel` all targets PASS (input 17 ms, 90 % speed in 72 ms, stop 54 ms, diagonal 1.0×,
  reversal 105 ms).
- `sim --runs 10 --seed 1`: median wave 17, median level 20, min survival 430 s.
- `playtest` 70 s at 1280×720 clean; `look` clean at 800×600 on title, reliquary, charsel,
  chapters, achievements, gameplay.

## Verified by tool

| Tool | Result |
|---|---|
| static | clean |
| gate | tier 1, 2, 3 PASS (8/8 tier-3 checks with `--quick`) |
| look | no automatic problems at 800×600 on every checked screen |
| feel | all measured targets PASS |
| playtest | 70 s at 1280×720, no problems, ~179 fps headless |
| sim | 10 runs seed 1: median wave 17, min 430 s |
| palette | PASS |

## Known gaps / next tasks (in order)

1. `gate --all`: evaluate and close tier 4 (Deluxe) and tier 5 (Mastercraft).
2. Tier 5 `zero.minor`: sweep all 14 screens at 3 viewports for tiny text / contrast / overlap.
3. Second "fresh eyes" polish pass: review chapter 12, endless, victory/defeat and credits.
4. Final audit with the independent reviewer, then fix the findings it names.

## Session log

- 2026-12-01: wrote DESIGN.md, all data files, systems and scenes.
  Fixed the floor bake origin, NaN weapon damage, player readability, pause overflow, codex
  back crash, blank-screen pops, shop reroll crash, HUD labels, boss audio.
- 2026-12-01 (later): balance pass (spawn density, hp/damage scaling, projectile damage,
  heart drops) → seed-1 sim median wave 17; movement acceleration + render-alpha
  interpolation in `state()` so the feel tool measures smooth velocity; card text contrast
  (ink plates + thick outlines) on character, chapter, reliquary, achievements; player
  ground halo + consecrated ring; chapter Back moved off the grid; dash chip redrawn;
  8 polish passes logged.

## Controls

WASD / arrows move · Space dash (i-frames) · weapons fire automatically · 1-3 boons ·
Enter confirm · Esc pause · M mute (settings) · gamepad left stick + A.

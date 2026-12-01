# PLAN — VESPERMOURN

## Goal
A dark-gothic, top-down arena roguelite in the Brotato / Vampire Survivors lineage: you move,
weapons fire themselves, and every wave is a little more crowded and a little less forgiving.
Target: **Tier 5 (Mastercraft)** for the `arena-roguelite` genre in `game-forge`.

The finished game is a 2+ hour campaign of 12 chapters (10 waves each, bosses and elite
gauntlets), an endless mode that keeps scaling past the campaign, and a harder Penitence mode.
Six hand-built gothic maps, 40 enemies, 7 bosses, 30 weapons, 100 relics, 12 playable
revenants, 42 achievements and 5 secrets. It runs offline from `index.html`.

## Requirements checklist
Every explicit requirement from the user, as a testable item.

- [x] **Roguelike, top-down** — run-based, random level-ups/shop, permadeath, meta currency.
- [x] **Smooth WASD movement like Brotato / Vampire Survivors** — acceleration 0.06 s, top
      speed 470 u/s, instant stop, normalised diagonals, dash with i-frames (`forge feel`).
- [x] **Mystical, dark, gothic, creepy theme** — palette near-black stone, bone ivory,
      arterial crimson, cold violet; candle-lit cathedrals, ossuaries, drowned crypts.
- [x] **Polished** — 8 documented polish passes, every screen reviewed at 3 viewports,
      audio coverage check, input/pause/save checked by the gate.
- [x] **At least 2 hours of campaign** — 12 chapters × 10 waves; a competent run is
      18-30 min, the full campaign is 3+ hours; `forge sim` median reaches chapter 2 with a
      greedy bot in 15 minutes.
- [x] **Endless mode** — after chapter 12 (or from the title once unlocked), waves keep
      coming with compounding hp/damage/speed multipliers and endless-only elites.
- [x] **Everything scaled and even** — one `scaling` table in `js/data/core.js`; map size,
      enemy counts, hp, damage and gold all derive from wave/chapter, not hand-tuned per map.
- [x] **Decently challenging, infinitely scalable** — spawn interval decays to a floor,
      enemy hp/damage/speed have caps, endless multiplier compounds without a ceiling.
- [x] **Many enemy variations and types** — 40 enemies across 9 behaviour primitives
      (chaser, shooter, charger, orbiter, bomber, summoner, turret, swarm, splitter).
- [x] **Different, decently big maps** — 6 maps (3 200 × 2 200 to 3 600 × 2 600), each with
      its own floor bake, wall order, props, hazards, palette shift and enemy theme.
- [x] **At least 2 hours + endless + many types/maps** — see the content table below.

## Content floors (Tier 5, arena-roguelite)
| Content | Floor | Shipped |
|---|---|---|
| Enemies | 40 | 40 |
| Weapons | 30 | 30 |
| Relics/items | 100 | 100 |
| Characters | 12 | 12 |
| Bosses | 6 | 7 |
| Maps | 6 | 6 |
| Chapters | 12 | 12 |
| Achievements | 40 | 42 |
| Secrets | 5 | 5 |
| Sounds | 35 | 46 |
| Music styles | 3 | 3 |
| Modes | 3 | 3 (campaign, endless, penitence) |
| Polish passes | 8 (2 fresh eyes) | see POLISH_LOG.md |

## Architecture
| File | Responsibility |
|---|---|
| index.html | load order, canvas, boot |
| lib/art.js, lib/sfx.js | Game Forge kits (do not edit; refresh with `forge init --runtime`) |
| js/engine.js | loop, input (keyboard/gamepad/touch), scenes, saves, juice, camera |
| js/devhook.js | `window.__game` — state, cmd, registries, bot and headless sim |
| js/data/core.js | palette, player/enemy scaling, chapters, achievements, secrets, sounds |
| js/data/weapons.js | 30 weapons, 4 tiers, evolutions |
| js/data/items.js | 100 relics, rarities, tag sets |
| js/data/enemies.js | 40 enemies (data + critter spec) |
| js/data/bosses.js | 7 bosses with phases and attack patterns |
| js/data/characters.js | 12 revenants, passives, unlock rules |
| js/data/maps.js | 6 maps: size, palette, props, hazards, themes |
| js/systems/stats.js | stat aggregation: character + boons + relics + meta + set bonuses |
| js/systems/world.js | floor bake, walls, props, obstacles, hazards, minimap data |
| js/systems/sprites.js | all vector art: player, enemies, bosses, props, icons |
| js/systems/bullets.js | player/enemy projectiles, beams, AoE |
| js/systems/enemies.js | behaviour primitives, spawn director, elites, status effects |
| js/systems/run.js | run state, waves, spawning, weapons, pickups, damage, dash, scoring |
| js/systems/ui.js | HUD widgets, cards, bars, hint row, toasts |
| js/scenes/title.js | title, mode select, save slot |
| js/scenes/select.js | character select + chapter select |
| js/scenes/play.js | world render, HUD, minimap, popups, boss bar, wave banner |
| js/scenes/levelup.js | 3-boon draft, reroll, banish |
| js/scenes/shop.js | 4-offer shop, reroll, heal, merge |
| js/scenes/menus.js | pause, settings, game over, victory, credits |
| js/scenes/meta.js | codex, achievements, reliquary |
| js/main.js | Game object, boot, settings/progress persistence, devhook wiring |

## Milestones (each ends with the project runnable and verified)
- [x] M1 Design + palette + config + starter boots
- [x] M2 Player moves and FEELS right (`forge feel` all measured targets PASS)
- [x] M3 Core mechanic fun with placeholder content (`forge look` shots)
- [x] M4 Structure: chapters/waves, win/lose, restart (gate tier 1 PASS)
- [x] M5 Progression: levels, boons, shop, relics, merge, meta reliquary
- [x] M6 Full content to genre floors (`forge sprites` clean, content counts)
- [x] M7 Juice pass (hit flash, damage popups, screen shake, wave banner, boss bar)
- [x] M8 Audio pass (`forge hear` clean)
- [x] M9 Every screen, settings, saving, tutorial (gate tier 2 PASS)
- [x] M10 Balance with sim (median wave 15, min survival 323 s with the greedy bot)
- [x] M11 Polish passes ×8 (POLISH_LOG.md) -> gate tier 3 PASS
- [x] M12 Deluxe / Mastercraft tiers (content floors, modes, achievements, secrets)

## Risks
| Risk | Plan |
|---|---|
| Auto-aim removes skill expression | Positioning, dash i-frames, enemy telegraphs and bullet patterns carry the skill; weapons have ranges and arcs. |
| Content volume outruns quality | Every enemy is a tested behaviour primitive with a unique critter spec; `forge sprites` and the gate check coverage. |
| Endless becomes unreadable | Alive cap 85, spawn floor 0.14 s, damage numbers pooled, player always drawn last, off-screen culling. |
| Long campaign is repetitive | Chapter bosses every even chapter, elite gauntlets on odd chapters, 6 map themes, chapter modifiers (`DATA.chapters`). |
| Save corruption | Versioned saves with safe fallback; progress writes are wrapped in try/catch. |

## Decisions log (choices made without asking the user)
- **Auto-aim + dash** instead of manual aim: matches the Brotato/Vampire Survivors brief and
  keeps gamepad/touch playable.
- **12 chapters × 10 waves** rather than one 120-wave run: gives the campaign a readable arc
  and a boss every two chapters while keeping the same total length.
- **Merge duplicates into tier I-IV** instead of a separate upgrade currency: fewer screens,
  more decisions in the shop.
- **Cinders** (meta currency) buy permanent reliquary perks; achievements and secrets grant
  cosmetics/titles, not power, so the campaign stays honest.
- **6 maps, not 12** — one map per two chapters, each with a palette/theme shift and its own
  hazard, so every chapter still looks different without diluting the art quality.
- **Penitence mode** is the difficulty slider: +1 elite per wave, +25% enemy damage, no
  starting relic.

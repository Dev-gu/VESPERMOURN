# VESPERMOURN — Design

**Pitch.** A top-down gothic arena roguelite. The city of Vespermourn has fallen asleep, and the
dream has teeth: twelve descending layers of a cathedral-city that rewrites itself around you, and
one dreamer at the bottom who will not wake. You are the only revenant still awake. Move, dash,
and let your cursed relics fight for you.

**One sentence:** *Brotato's wave-and-shop loop inside a sleeping cathedral-city, with a
120-wave descent to the dreamer's heart.*

**Tone / reference palette.** Near-black stone, bone ivory, arterial crimson, cold violet. The
shape language is compact and hooded: sloped shoulders, deep cowls, porcelain masks, brass lamps
and occult sigils, with glowing red eyes for the rank and file. No glossy cartoon faces. Art is
drawn with the Game Forge vector kit using `Art.layers` for heroes and bosses and `Art.critter`
for the dream's smaller inhabitants.

---

## 1. Core loops

| Loop | Length | What the player does | Why it feels good |
|---|---|---|---|
| Moment | 1-3 s | WASD strafe, dash through a pack, weapons auto-fire | Smooth accel/decel, enemies pop, souls fly to you |
| Wave | 55 s | Survive a timed wave, dodge telegraphs, collect souls/gold | Timer pressure + a clear "WAVE CLEARED" release |
| Layer | 10 waves + boss | Spend gold, merge weapons, choose boons, break the layer's guardian | Build comes together; boss is a wall you break |
| Campaign | 12 layers / 120 waves | Descend to the dreamer's heart | ~2 h of escalating content, unlocks, records |
| Meta | hours | Unlock 12 characters, 5 secrets, 40 achievements, Reliquary | Long-term goals, new toys, new rules |

**Session flow:** Title → Character → (Campaign layer select | Endless Sleep | Nightmare) → wave
1..N with a level-up overlay mid-fight and a shop between waves → boss → next layer → death or
victory → results + cinders. A snapshot is written at every wave start and when the shop opens, so
a run can be left and resumed at the start of the saved wave; death and victory clear it.

## 2. Controls

- **WASD / arrows** — move (normalised diagonals, 470 u/s, 80 ms to 90% speed, 60 ms stop).
- **Space / J / gamepad A** — dash 0.16 s at 3.2x speed, 0.32 s invulnerability, 2.2 s cooldown.
- **Esc / P** — pause. **Enter / Space** — confirm. **Mouse** — menus, shop, cards.
- Weapons fire automatically at the nearest valid target inside their range. No aim required.

## 3. Player maths

Base: HP 100, radius 28, speed 470, armor 0, crit 5%, crit ×1.8, pickup 120, dodge 0.

- Damage taken: `dmg = enemyDmg * dmgScale * 50 / (50 + armor)` (min 1), then dodge roll.
- i-frames after a hit: 0.85 s, blink; hit-stop 50 ms, shake 0.45.
- Dash: i-frames 0.32 s, trail, whoosh. Dash through enemies deals no damage (except Bellringer).
- Crit: `chance` capped 0.85; `critMult` base 1.8.
- Lifesteal: % of damage dealt healed, capped 12%/hit event.
- XP: `xpNext = round(8 + 6 * level^1.28)`.
- Gold: enemy `gold` × (1+goldGain) + flatGold; elite ×3; boss 60.

## 4. Difficulty curve

Global wave `w` = (layer-1)*10 + wave in campaign, = wave in endless.

```
hpScale    = 1 + 0.18*w + 0.0015*w^2                    (w<=120)
hpScale    *= 1.055^(w-120)                              (endless overflow)
dmgScale   = min(9, 1 + 0.03*w)
speedScale = 1 + min(0.30, 0.005*w)
spawnEvery = max(0.14, 0.62 * 0.987^w)
maxAlive   = min(85, 18 + w*0.55)
eliteChance= min(0.30, 0.02 + w*0.0022)
```

Enemy HP = `def.hp * hpScale`. Boss HP = `def.hp * (1 + chapter*0.5) * (1 + w*0.03)`.
Wave 1 must be unloseable by accident; wave 10 is the first real check; the campaign's wave 60
(chapter 6 boss) is the mid-game wall; wave 120 is the finale.

Bot targets (sim): greedy bot median death wave 38-70 in campaign-start; random bot < 12; no run
under 20 s; at least 15% of greedy runs reach chapter 4+.

## 5. Content table (tier-5 floors x2)

| Key | Floor | Ours |
|---|---|---|
| enemies | 40 | 40 + 7 bosses |
| weapons | 30 | 30 (4 merge tiers each) |
| items | 100 | 100 |
| characters | 12 | 12 |
| bosses | 6 | 7 |
| maps | 6 | 6 |
| modes | 3 | 3 (Campaign, Endless, Penitence) |
| achievements | 40 | 40 |
| secrets | 5 | 5 |
| sounds | 35 | 45+ |
| music styles | 3 | 4 (menu, explore, action, boss) |

**Enemy behaviour primitives (18):** chase, charger, shooter, spreader, orbiter, spinner,
splitter, exploder, summoner, shielder, teleporter, weaver, burrower, healer, tank, swarm,
sniper, turret, leaper, drainer, caster. 40 types = primitive × stats × silhouette × palette role.

**Weapon archetypes (10):** melee arc, bolt, spread, orbit, aura, chain, lob, beam, boomerang,
mine, nova, summon. 30 weapons spread across them; duplicates merge (T1→T4, ×1.6 dmg per tier).

**Item axes:** damage, hp, armor, speed, attack speed, crit, crit damage, pickup, xp, gold,
lifesteal, thorns, dodge, regen, area, pierce, explode, luck, revives, slot, projectile speed,
plus cursed trade-offs. Tags: Blood, Bone, Ash, Thorn, Eye, Bell, Moon, Iron.

**Bosses:** The Marrow Choir (L2), The Cinder Abbot (L4), The Veiled Regent (L6), The Bone
Tyrant (L8), The Ashen Bride (L10), The Dreamer (L12). Secret: The Unlit.

**Maps:** The Ashen Nave (pillars), Ossuary Warrens (bone stacks), The Drowned Chancel (miasma
pools), Cinder Cloister (braziers), Thornwood Reliquary (dead trees), The Dreamer's Heart (rune
void). World 3200×2200, camera follows, minimap.

## 6. Feel targets (forge feel)

| Measure | Target |
|---|---|
| input delay | ≤ 50 ms |
| 90% speed | 60-150 ms |
| stop time | 40-120 ms |
| reversal | ≤ 220 ms |
| diagonal speed | ≤ 1.05x |

Juice: hit flash 0.1 s, knockback 200-500, 6-14 bone particles, damage numbers, shake 0.2-0.6 on
kills/hurts, hit-stop 40-70 ms on heavy kills and boss hits, telegraphs 0.5-1.0 s (crimson rune
circles / lines), soul pickup with rising pitch and magnet at 260 px.

## 7. Screens

Title (animated logo, rune circle, ash), Character Select (12 cards), Chapter Select (12 rows,
locks, modifiers), Play + HUD (HP, XP, wave timer, gold, weapon slots, minimap, boss bar),
Level-up overlay (3-4 cards), Shop (4 offers, reroll, heal, next), Pause, Settings, Codex
(bestiary/items/weapons/secrets), Achievements (40), Game Over, Victory, Credits. All keyboard,
mouse and gamepad; text ≥ 30 logical px.

## 8. Audio

Key: A minor / harmonic minor. BPM 96 menu, 108 chapter select, 132 action, 150 boss; intensity
rises with wave and falls at low HP. Sound coverage: dash, hurt, death, pickup, gold, level-up,
wave start/clear, shop buy/deny, merge, boss roar/slam/beam/spawn, enemy hit/death per family,
telegraphs, UI hover/confirm/back, achievements, secrets, victory, defeat.

## 9. Accessibility

Remappable-ish key set (WASD+arrows both work), volume sliders, screen shake off, reduce effects
(fewer particles, no flashes), damage numbers toggle, colour-blind-safe role palette (validated),
pause on tab blur, no colour-only signals (shapes + telegraphs).

## 10. Naming / voice

Proper nouns in the style of church architecture inside a dream: Waking, Sleep, Dreamer, Reliquary,
Ossuary, Chancel, Censer, Requiem, Cinder, Marrow. UI copy is short, liturgical, never jokey.

## 11. Decisions log

- Auto-aim rather than mouse-aim: keeps keyboard-only, gamepad and the "Vampire Survivors"
  feel identical across devices.
- Campaign is one continuous 120-wave run with layer checkpoints (starting a later layer
  grants a catch-up kit) so a 2-hour campaign is resumable after death.
- A run in progress is snapshotted at each wave start and when the shop opens; the title offers
  Continue and resumes at the start of the saved wave. Death, victory and Abandon clear the
  snapshot, so a failed run cannot be reloaded.
- Weapons merge automatically (2 identical + same tier) to keep the shop simple and build-crafting
  legible without a separate crafting screen.

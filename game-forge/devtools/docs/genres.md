# Genre playbooks

Set `"genre"` in `devtools/forge.config.json` to one of the keys below. The gate enforces the
content floors (tier 2 = x1, tier 4 = x1.5, tier 5 = x2) on the matching `__game.content` keys.
All genres also need: >= 20 sounds and >= 2 music styles (tier 2), and for tiers 4-5 `modes`
(3), `achievements` (20 / 40), `secrets` (5 at tier 5).

If a floor truly does not fit the design (e.g. no bosses in a cosy puzzle game), set
`"floorOverrides": { "bosses": "reason" }`; the reason is printed in every gate report. Raise
floors with `"content": { "enemies": 40 }`.

---

### arena-roguelite (Brotato / Vampire-Survivors-like)
Floors: enemies 20, weapons 15, items 50, characters 6, bosses 3, maps 3. Feel: topdown.
Must have: waves with a timer, auto or aimed attacks, XP/currency pickups with magnet, level-up
choice (3 options, rarity), shop between waves, item tags + synergies, characters with a gimmick
each, elites, bosses with telegraphs, run summary. Sim metrics: survivedSec, waveReached, died,
dpsAtWave10, itemsBought, killedBy. Pitfalls: screen soup (cap particles, danger colour reserved),
one dominant build, late-game frame drops (pools + baked sprites + `stress`).

### roguelike (turn-based or real-time dungeon)
Floors: enemies 25, items 60, floors 5, bosses 4, characters 3. Feel: topdown (or grid, see feel.md).
Must have: seeded floors, fog/visibility, inventory, identify/curses or meaningful item risk,
shops/altars/events, permadeath + meta unlocks. Sim: floorReached, turnsSurvived, killedBy.

### platformer
Floors: levels 24, enemies 12, hazards 8, worlds 4, bosses 3, abilities 4. Feel: platformer.
Must have: coyote time, jump buffer, variable jump, checkpoints, collectibles per level, level select,
best times. Each world: new mechanic introduced safely, then combined. Sim: per-level bot or
scripted route validation (`look --scenario` with expects). Pitfalls: unfair blind jumps (camera
look-ahead), slippery feel (run `feel`).

### metroidvania
Floors: rooms 60, enemies 20, abilities 6, bosses 5, areas 5. Feel: platformer.
Must have: interconnected map with a map screen, ability gates, save rooms, backtracking
shortcuts, secrets. Use `cmd teleport` + `cmd give` for testing any room.

### shmup
Floors: stages 6, enemies 25, bosses 6, weapons 8, powerups 8. Feel: topdown.
Must have: readable bullet patterns (danger colour + shape, small player hitbox shown), scoring
system (graze/chain/multiplier), bombs, continues, stage results. Sim: stageReached, deathsPerStage.

### twin-stick
Floors: arenas 6, enemies 20, weapons 12, bosses 4, upgrades 30. Feel: topdown + aim.

### puzzle
Floors: levels 60, mechanics 8, worlds 5. Feel: usually `"feel": false` (waive with reason) or grid.
Must have: undo, restart, hint system, par moves/stars, level select, each mechanic introduced
alone. Add a solver for `__game.sim` (BFS/DFS over the state) to PROVE every level is solvable and
measure par/difficulty; `sim.checks`: every level solvable, difficulty increases per world.

### tower-defense
Floors: towers 12, enemies 20, maps 10, upgrades 36, bosses 4. Feel: `"feel": false` (mouse-driven).
Must have: path preview, range previews, upgrade trees, wave preview, speed toggle, sell.
Sim: bot placement policy; livesLost per map; no map trivial with one tower type.

### tactics (turn-based strategy)
Floors: units 16, maps 12, abilities 30, enemies 15. Feel: false (grid). Must have: move/attack
previews, hit chances shown, undo move, enemy intent display, objectives beyond "kill all".

### rts
Floors: units 12, buildings 12, maps 6, factions 2. Must have: box select, control groups, minimap,
fog, AI with build orders, tech tree.

### deckbuilder
Floors: cards 100, enemies 25, relics 40, bosses 4, characters 3, events 20. Feel: false.
Must have: card upgrade, removal, intent icons, energy, deck view, map with routes, rewards.
DOM UI is fine (see architecture.md). Sim: winRate per character by policy, card pick rates.

### idle
Floors: generators 20, upgrades 100, achievements 50, prestige 2. Feel: false.
Must have: offline progress, big-number formatting (1.23e15 or 1.23 Qa), prestige layers,
milestones. Sim: time to each milestone/prestige (target a curve in DESIGN.md).

### racing
Floors: tracks 12, vehicles 10, modes 3. Feel: vehicle. Must have: ghosts/best laps, AI racers
with rubber-banding limits, minimap, countdown, results.

### rpg
Floors: areas 8, enemies 30, items 80, quests 20, npcs 15, bosses 5, skills 20.
Must have: dialogue, quest log, equipment, save slots, shops, levelling.

### survival
Floors: resources 20, recipes 60, enemies 15, biomes 4, structures 20. Must have: day/night,
crafting UI with previews, storage, threat escalation.

### rhythm
Floors: songs 12, modes 3, charts 24. Generated music (Music styles + seeds) with charts derived
from the same step data; calibration screen for input offset; judgement windows in data.

### management
Floors: buildings 30, events 40, upgrades 50, goals 20. Must have: clear economy UI, graphs,
speed controls, scenario goals.

### arcade
Floors: modes 3, enemies 10, powerups 10, levels 10. Small but deep: high-score chase, combo
system, tight difficulty ramp, attract mode on the title.

### narrative
Floors: scenes 40, endings 3, characters 6, choices 80. Feel: false. Must have: text speed, log/
backlog, save/load, choice consequences tracked, chapter select after completion. Use critters or
layers for character portraits with moods.

### sports / fighting
sports: teams 8, modes 3, arenas 4. fighting: fighters 8, stages 6, moves 80 (frame data in DATA;
hitboxes visible in debug; training mode).

### other
No floors: set at least 3 content targets in `"content"` that reflect the design's main axes of
variety (the gate requires it).

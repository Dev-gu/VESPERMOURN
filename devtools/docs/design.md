# Designing the game

Contents: 1 Originality engine · 2 Writing DESIGN.md · 3 Core loop design · 4 Progression and
economy maths · 5 Difficulty and balance with the sim · 6 Content at scale · 7 Onboarding ·
8 Replayability and long-term goals · 9 Screens every game needs · 10 Naming and tone

---

## 1. Originality engine (when the idea is vague, or to sharpen a given idea)

If the user gave a specific idea, follow it exactly and fill the gaps. If it is vague:
1. Brainstorm 6 genuinely different concepts. For each: title, genre, one-sentence pitch, core verb
   (what the player does every second), the twist, setting, player character, tone, palette mood.
2. Write the 3 most obvious ideas for the request and discard them.
3. Avoid overused defaults unless asked: plant/seed/garden themes, potatoes, neon-as-identity,
   generic zombies, generic slimes in dungeons, generic space marines. Never reuse names,
   characters or settings from existing games.
4. Twist generators (combine one from each column):
   | Verb | Constraint | Setting | Twist on rules |
   |---|---|---|---|
   | deflect | one button | inside a clock | your weapon is your health |
   | herd | no direct attack | tide pools | enemies become terrain when killed |
   | paint | everything moves on the beat | a night market | gravity flips each wave |
   | stack | limited light | weather station | every upgrade has a curse |
   | trade | you are the boss | post office | time only moves when you move |
5. Pick the concept that is most fun in 10 seconds, most visually distinctive in this art style,
   and best at generating content variety. Explain why in 2-3 sentences in DESIGN.md.
6. If the user gave a seed word/number, use it to steer choices so each run differs.

## 2. Writing DESIGN.md (template from `forge init`)

Fill every section before coding beyond the engine. Use exact numbers. Write formulas, not
adjectives ("enemy hp = 10 * 1.12^wave", not "enemies get tougher"). Include a content table with
counts that meet the gate floors for the target tier (docs/genres.md). Put balance targets as rows
that will become `sim.checks`. Update DESIGN.md whenever the design changes (old values in brackets).

## 3. Core loop design

Three nested loops, each must be satisfying on its own:
- **Moment (1-10 s)**: the core verb with perfect feel and juice.
- **Round (1-5 min)**: a goal, rising pressure, a climax, a reward (wave, level, fight, puzzle).
- **Session/meta (10-60 min, hours)**: choices that change the next round (upgrades, builds,
  unlocks, routes) and long goals (bosses, characters, achievements, endings).
Test: describe what the player is thinking at second 5, minute 3, minute 20, hour 3. If any answer
is "the same thing", add a system or content that changes it.

## 4. Progression and economy maths

Pick curves deliberately and tabulate them in DESIGN.md:
- **Linear** `a + b*n`: steady, predictable (damage per upgrade level).
- **Exponential** `a * r^n` (r 1.05-1.2): costs and enemy hp in incremental/roguelites; pair with
  exponential power so the ratio stays controlled.
- **Polynomial** `a * n^p` (p 1.3-2): XP to level, slower than exponential late.
- **Logistic / soft cap** `max * n / (n + k)`: stats that must not explode (crit chance, speed).
- **Diminishing stacks** `1 - (1 - p)^stacks`: chance-based items.
Economy: list every source and sink with rates per minute at early/mid/late. Income should afford a
meaningful purchase every 30-90 s early, every 2-4 min late. Prices end in round, readable numbers.
Simulate with `forge sim` (gold earned/spent per run, purchases per run, level reached).

## 5. Difficulty and balance with the sim

1. Write bot policies: `random` (lower bound), `greedy` (does the obvious best thing), maybe `cautious`.
2. Decide targets per policy in DESIGN.md (examples): greedy bot survives median 4-8 min in a run
   meant to last 10; random bot dies in under 2 min; no run under 20 s (unfair deaths); the most
   picked item is not in more than 60% of winning greedy runs (no single dominant strategy).
3. Put them in `forge.config.json` -> `sim.checks` and run `forge sim`. Tune data, not code.
4. Record final values; re-run sim after every content batch (new enemies shift the curve).
Metrics worth returning from `__game.sim`: survivedSec, died, levelReached/wave, score, gold
earned/spent, damage taken by source, killedBy, upgrades chosen, time per level, softlocks
(no progress for > 60 s).

## 6. Content at scale

- Write content as data tables in DESIGN.md first: name, role, look spec, behaviour, numbers,
  sound. Then convert to `js/data/*.js`.
- Behaviour variety comes from combining a few behaviour primitives: chase, keep distance, charge
  with telegraph, orbit, shoot (aimed/spread/ring/spiral), split on death, summon, shield others,
  burrow/teleport, explode on contact, flee and heal. Enemies = primitive mix + numbers + look.
- Item variety: stat items, conditional items ("+30% damage while above 80% hp"), on-event items
  ("on kill: 10% chance to drop a bomb"), transformations, synergies between tags (fire/ice/poison).
  Give each item tags so synergies are data.
- Levels: hand-made set pieces + seeded generation from rules (rooms, hazards, enemy budgets).
  Every world introduces 1-2 mechanics and remixes earlier ones.
- Bosses: 2-3 phases, each with 2-3 telegraphed attacks, a clear weak moment, a health bar with
  phase marks, unique music style/intensity, and a reward.

## 7. Onboarding

Teach by doing in the first minute: the first screen after Start shows only what the player needs
(move + one action), with a short contextual hint drawn in the world ("WASD to move") that
disappears after use. Introduce each new mechanic alone, in a safe situation, then combine.
Store "seen" flags in the save so hints show once; add "reset tutorial" in settings. Tooltips
everywhere with exact numbers.

## 8. Replayability and long-term goals

Seeds and daily challenge (seed = date), unlockable characters/modes, achievements (20 at tier 4,
40 at tier 5) with clear conditions and progress counters, records per mode, a codex/bestiary that
fills as you discover things, secrets (5+ at tier 5: hidden rooms, secret bosses, alternate
endings, easter-egg interactions), difficulty modifiers, endless mode after victory.

## 9. Screens every game needs

Title (animated logo, play/continue/settings/collection/credits/quit), play + HUD, pause (resume,
settings, restart, quit), settings (master/music/sfx volume, screen shake, reduce effects, UI
scale, colour-blind mode, key rebinding, fullscreen, reset progress with confirmation), game
over/results (what killed you, stats, records, retry), victory, genre screens (shop, level select,
upgrade choice, deck view, map, codex), credits. Register every one in `__game.screens`.

## 10. Naming and tone

Names should hint at look or behaviour and match the tone (cosy, spooky, absurd, heroic). Keep
a style guide line in DESIGN.md ("names are two syllables, soft consonants, food puns"). Never use
trademarked or famous names. Write UI text in short, active sentences; numbers over adjectives.

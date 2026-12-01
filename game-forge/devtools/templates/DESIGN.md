# DESIGN — <Title>

> Written before code. Every number here is a starting value; the final tuned value replaces it
> (note the old one in parentheses). Tools read nothing from this file: it is for you and the human.

## 1. Pitch
- **Title:**
- **One sentence:** (what you do, where, and the twist)
- **Genre / gate genre:** (one of devtools/docs/genres.md)
- **Session length:** (one run / level / match)  **Total content time:**
- **Why it is original:** (the 3 obvious ideas you rejected, and what makes this one different)

## 2. Core loop
- **Core verb** (what the player does every second):
- **First 10 seconds:**
- **One round / level / run:**
- **One session (20-60 min):**
- **Long term (hours):** progression, unlocks, mastery

## 3. Mechanics (exact rules + starting numbers)
| Mechanic | Rule | Numbers |
|---|---|---|

## 4. The twist
How it works and how it interacts with every other system.

## 5. Progression and economy
Formulas (difficulty curve, costs, rewards, XP), with a table of values at key points (start, 25%, 50%, 100%).

## 6. Content list (with counts that meet the gate floors)
| Category (= __game.content key) | Count | Names (all original) |
|---|---|---|

## 7. Feel targets
Movement/controls numbers (see docs/feel.md) and the juice list for every important action.

## 8. Art direction (no eyes needed: describe with data)
- Palette: generated with `forge palette make --hue H --mood M --scheme S` (paste result)
- Shape language: player = ..., enemies = ..., pickups = ..., danger = ...
- Silhouette rules: every enemy differs by SHAPE, not only colour
- Backdrop / decor / UI style

## 9. Audio direction
- Music styles per screen/state, intensity rules
- Sound list: every action -> preset or params

## 10. Screens and UI
Title, play/HUD, pause, settings, game over/results, victory, codex/collection, credits, + genre screens.

## 11. Balance targets (become forge.config.json "sim.checks")
| Metric (from __game.sim) | Stat | Min | Max | Why |
|---|---|---|---|---|

## 12. Accessibility
Colour-blind safety, reduce effects, rebinding, text size, difficulty options.

## 13. File structure

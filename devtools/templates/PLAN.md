# PLAN

## Goal
One paragraph describing the finished product and the target tier.

## Requirements checklist
Every explicit requirement from the user AND every implied one, as testable items.
- [ ] 

## Architecture
| File | Responsibility |
|---|---|
| index.html | load order |
| lib/art.js, lib/sfx.js | Game Forge kits (do not edit; refresh with `forge init --runtime`) |
| js/engine.js | loop, input, scenes, save, juice helpers |
| js/devhook.js | window.__game (state, cmd, registries, sim) |
| js/data/*.js | all content and tunable numbers |
| js/... | game systems, one concern per file, each < 800 lines |

## Milestones (each ends with the project runnable and verified)
- [ ] M1 Design + palette + config + starter boots (`forge doctor`, `forge gate --tier 1 --quick`)
- [ ] M2 Player moves and FEELS right (`forge feel` all PASS)
- [ ] M3 Core mechanic fun with placeholder content (`forge look` shots)
- [ ] M4 Structure: rounds/levels/waves, win/lose, restart (gate tier 1 PASS)
- [ ] M5 Progression systems
- [ ] M6 Full content to genre floors (`forge sprites`, gate content checks)
- [ ] M7 Juice pass
- [ ] M8 Audio pass (`forge hear` clean)
- [ ] M9 Every screen, settings, saving, tutorial (gate tier 2 PASS)
- [ ] M10 Balance with sim (`forge sim` checks PASS)
- [ ] M11 Polish passes x3 (POLISH_LOG.md) -> gate tier 3 PASS
- [ ] M12+ Deluxe / Mastercraft tiers (docs/longrun.md)

## Risks
| Risk | Plan |
|---|---|

## Decisions log (choices made without asking the user)
- 

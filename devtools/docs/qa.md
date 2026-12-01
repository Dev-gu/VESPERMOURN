# QA: prove it works

Your job in QA is to prove the game works and looks right by running it and reading tool
reports, never by reading code and assuming. Run this after every milestone and in every polish pass.

Contents: 1 Golden rules · 2 The QA sequence · 3 Playing like a real player · 4 Trying to break it ·
5 QA_REPORT.md · 6 Fix and repeat

---

## 1. Golden rules

1. Run it, read it, play it (with the robot and your own scenarios). Reading code is not testing.
2. Read every report you generate, top to bottom. A report you did not read proves nothing.
3. Be a harsh critic: a player who just paid for this, and a reviewer about to write about it.
4. Every fix is verified by re-running the same tool/scenario. Fixes break other things.
5. Never claim something was tested if it was not. Say exactly what you could not check.

## 2. The QA sequence

| Step | Command | Pass when |
|---|---|---|
| 1 Static | `forge static` | no CRITICAL/MAJOR |
| 2 Boot + screens | `forge look` and `forge look --steps "<visit every screen>"` | no CRITICAL/MAJOR on any screen |
| 3 Small + large windows | `forge look --vp 800x600 ...`, `--vp 1920x1080` | same |
| 4 Sprites | `forge sprites --states` | no CRITICAL/MAJOR, no look-alikes |
| 5 Audio | `forge hear` | no CRITICAL/MAJOR |
| 6 Feel | `forge feel` | all PASS (or a documented design reason) |
| 7 Balance | `forge sim` | all checks PASS |
| 8 Robot playtest | `forge playtest --seconds 60 --deep` | no CRITICAL/MAJOR; fps >= 50; stress >= 45 |
| 9 Gate | `forge gate` | target tier PASS |
| 10 Human | `forge review` | tell the user REVIEW.html is ready |

## 3. Playing like a real player (scenarios)

Write scenarios in `devtools/scenarios/*.txt` and run them with `forge look --scenario <file>`.
Use `expect` lines so they become regression tests. Cover:
- **First 30 seconds**: title -> start -> first input works -> first goal visible -> first reward.
- **Every flow**: title -> play -> pause -> settings -> back -> resume -> quit to title -> continue.
- **Losing**: `cmd lose` -> game over screen shows cause and stats -> retry fully resets state
  (`expect __game.state().score === 0`).
- **Winning**: `cmd win` (or `cmd level <last>`) -> victory screen -> what next.
- **Every button** on every screen does what its label says (`click @id` then `expect`).
- **Settings** change things and persist: `cmd setting music 0.2; reload; expect ...`.
- **Save/continue**: play, reload, continue from where you were.
- **Late game**: `cmd wave 15` / `cmd level 30` / `cmd give <item>`: content deep in the game
  works and looks right (bosses, last levels, maxed upgrades, huge numbers formatted).
- **Every content item** at least once: loop over ids with `cmd spawn <type>` / `cmd give <id>`
  and `shot` each (the sprite lab shows them alone; this shows them in context).
Example `devtools/scenarios/flow.txt`:
```
# full menu flow
click center
wait 400
expect __game.state().screen === 'title'
click @play
wait 900
expect __game.state().screen === 'play'
key Escape
wait 400
expect __game.state().paused
shot paused
click @settings
wait 400
shot settings
key Escape
key Escape
wait 400
expect __game.state().screen === 'play'
cmd lose
wait 1200
shot gameover
expect __game.state().screen === 'gameover'
```

## 4. Trying to break it

Mash keys during transitions (`mash 3000`), pause during a scene fade, resize mid-action, alt-tab
mid-jump (`blur`), die and win on the same frame (`eval` both commands), spend money to zero,
fill the inventory, play for 10+ minutes (`playtest --seconds 600`), reload during a fade,
corrupt the save (`eval localStorage.setItem('game:progress','{bad')` then `reload`),
storage unavailable, 4x entity counts (`cmd stress 400`), every setting at its minimum and maximum.

Code review lens (read the code specifically for): unhandled errors, null/undefined access,
timers/listeners never removed, state not reset on restart, frame-rate dependent logic (missing
dt), values that can go negative/infinite/NaN (division by a length that can be zero), unbounded
arrays (particles, popups, logs), localStorage without try/catch, input read during render.

## 5. QA_REPORT.md

```
# QA Report — <date> — run <n>
## Summary
<overall state, tools used, viewports, gate tier>
## Issues
| # | Severity | Area | Problem | How to reproduce (steps) | Evidence (tool + line) | Status |
|---|---|---|---|---|---|---|
Severity: CRITICAL crash/error/blank/softlock/data loss · MAJOR broken/missing/confusing/ugly ·
MINOR small visual/feel/text · POLISH would make it feel better
## Not tested
<what you could not check and why (e.g. how the music actually sounds: hear only measures it)>
```
Move findings into BACKLOG.md as P0 (CRITICAL/MAJOR) or P1/P2.

## 6. Fix and repeat

Fix every CRITICAL and MAJOR (MINOR and POLISH too unless there is a reason), re-run the steps that
found them, update statuses, repeat until a full sequence finds zero CRITICAL and zero MAJOR.

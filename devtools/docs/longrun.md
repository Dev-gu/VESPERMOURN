# The long run: working for many sessions until it is truly finished

The goal is the most complete, polished game you can make, built over many sessions. The usual
failure is not bad code; it is stopping early, losing the thread between sessions, or circling
without progress. This document is the protocol against all three.

Contents: 1 Facts about your situation · 2 Session protocol · 3 The work loop · 4 Tiers and the
gate · 5 The backlog engine (critique lenses) · 6 Polish passes · 7 Anti-churn rules ·
8 Checkpoints · 9 Editing safely · 10 Debugging protocol · 11 When to ask the user ·
12 Final audit and handoff · 13 Honest self-check

---

## 1. Facts about your situation

- **Sessions end.** Freebuff sessions last about an hour; your context may be compacted or reset
  at any time. Anything not written to a file is lost. Files are your memory.
- **You will feel done long before you are done.** "It runs" feels like done. The gate decides.
- **You cannot see or hear.** Visual and audio quality only exist as tool reports.
- **Large edits fail silently.** Rewriting a big file can drop code. Small verified steps win.
- **The user wants maximum depth.** Unless they say otherwise, the target is tier 5. Spending more
  time is the point, as long as each step measurably improves the game.

## 2. Session protocol

### At the start of EVERY session (new or resumed)
1. Run `node devtools/forge.js next`. Read its output fully.
2. Read `PROGRESS.md` and the open part of `PLAN.md`. Skim `DESIGN.md` headings (read sections as needed).
3. Run `node devtools/forge.js static` and `node devtools/forge.js gate --quick` (or the last
   gate.txt if the gate is slow and nothing changed) so you know the true state.
4. Write one line in PROGRESS.md "Session log": date, goal for this session.
5. Start the work loop. Do not re-plan the whole game; continue from where it stands.

If there is no PLAN.md: this is a new project, follow SKILL.md Phase 0 and Phase 1.

### Continuously
- After each finished task: tick it, append to PROGRESS.md, commit (section 8).
- Every ~30-40 minutes of work, or before anything risky: make sure PROGRESS.md "Current" and
  "Next" are accurate enough that a fresh you could continue with zero other context.

### When the session is ending, or you are told to stop
1. Finish or cleanly revert the current small task. Never leave the game broken.
2. Update PROGRESS.md: Current, Next (the exact next 3 tasks), Known bugs, a session log entry
   (what changed, what was verified with which tool, gate result).
3. Commit. Then tell the user in 3-6 lines: what got better, current tier, what comes next, and
   that typing "continue" (or `/skill:game-forge`) resumes.

## 3. The work loop

```
next  ->  pick the top task  ->  predict the result  ->  implement completely  ->  verify with the matching tool
      ->  fix until clean  ->  tick task + log  ->  commit  ->  (every 3-5 tasks) gate --quick  ->  next
```
Matching tool per kind of change:
| Change | Verify with |
|---|---|
| any code | `static` (always, it takes a second) |
| a screen, HUD, menu, layout | `look --steps ...` at 1280x720 and 800x600 |
| a sprite / character / icon | `sprites --filter name --cols 32 --states`, then full `sprites` |
| a sound or music | `hear --filter name` |
| movement / controls | `feel` |
| balance, economy, difficulty | `sim` (with checks in forge.config.json) |
| a new system end to end | `look --scenario` with `expect` lines, then `playtest --seconds 60` |
| milestone | `gate` |
Never mark a task done without the tool output that proves it.

## 4. Tiers and the gate

`node devtools/forge.js gate` evaluates tiers up to `"tier"` in forge.config.json:
1 **Playable** · 2 **Complete** · 3 **Polished** · 4 **Deluxe** · 5 **Mastercraft**
(exact checks: top of `devtools/cmd/gate.js` and docs/tools.md). Rules:
- Work tier by tier. When a tier passes, record it in PROGRESS.md and continue to the next.
- When the target tier passes, do the final audit (section 12). If the target was below 5 and the
  user did not limit scope, raise it and keep going.
- **Waivers** (`floorOverrides`, `"feel": false`, `"sim": false`) only when the requirement truly
  does not apply to this design (e.g. no bosses in a puzzle game), with a written reason. Never
  to escape work. The reason is shown in every gate report.
- Passing the gate is necessary, not sufficient: the critique lenses (section 5) find what the
  gate cannot measure (fun, clarity, surprise).

## 5. The backlog engine (critique lenses)

The backlog must never run dry; when fewer than 10 items are open, refill it. A refill = pick 4-6
lenses below, actually examine the game through each one with tools (look/sprites/hear/feel/sim/
playtest, reading code, re-reading DESIGN.md), and write at least 20 new concrete items:
`- [ ] P1 [combat] Bramblet death has no particles — done when: look shot right after a kill shows burst objects`

Lenses (each with questions to answer using the tools):
1. **First 10 seconds**: from title to first fun moment, how many steps? Is the goal obvious without text?
2. **First 10 minutes**: is a new idea introduced every 1-2 minutes? Is there a first "wow"?
3. **Core verb**: is the thing you do every second satisfying on its own? (feel numbers, juice list)
4. **Clarity**: can the player always tell player / enemy / danger / pickup apart? (palette, sprites, look standout)
5. **Feedback**: does every action produce a visible AND audible response within one frame?
6. **Fairness**: is every death telegraphed and explained on the game-over screen?
7. **Difficulty curve**: does `sim` show the intended shape? Too easy for random bot? Impossible for greedy bot?
8. **Choices**: are upgrade/build/route choices meaningful (sim with different policies shows different outcomes)?
9. **Variety**: does the 20th minute contain things the 2nd minute did not? (content counts, look shots late in a run)
10. **Mastery**: is there something experts learn (combos, routes, secrets, skill ceiling)?
11. **Reward pacing**: unlocks, achievements, records, cosmetic rewards spread across hours?
12. **Juice**: particles, shake, squash, numbers, sounds on everything that matters?
13. **Audio**: every event voiced, music follows tension, mix clean (hear)?
14. **UI/UX**: every screen readable at 800x600, consistent layout, keyboard + mouse + gamepad, tooltips with exact numbers?
15. **Onboarding**: first-time hints shown once, skippable, never blocking?
16. **Accessibility**: colour-blind safe, reduce effects, rebinding, text size, difficulty options?
17. **Performance**: stress FPS, draw calls, memory over a long run (playtest)?
18. **Robustness**: what breaks if I mash keys, resize, alt-tab, reload mid-run, die and win in the same frame?
19. **Identity**: could someone describe this game in one sentence that is not another game's? Is the twist everywhere?
20. **Fresh eyes**: re-read DESIGN.md, then play from the title as a stranger with `look` shots every
    few seconds. What would a reviewer criticise first?

Priorities: P0 = broken or blocks the gate; P1 = a player would notice; P2 = nice. Always do P0s
first; then alternate between gate failures and P1 lens items.

## 6. Polish passes

A polish pass is a full sweep of the game through one lens, logged in POLISH_LOG.md:
```
## Pass 4 — Clarity — 2026-12-02
Examined: all 24 enemy sprites (sprites lab), 6 screens at 800x600 (look), palette check.
Found: wisp and moth look-alike (91%); damage numbers unreadable on bright biome; ...
Changed: moth gets wings + darker body; numbers get outline 0.2 size; ...
Verified: sprites lab no look-alikes; look biome-3 shot contrast 6.2:1.
```
The gate counts `## Pass` headings (3 for tier 3, 5 for tier 4, 8 with 2 "fresh eyes" for tier 5).
A pass that changes nothing does not count: choose a lens where you will find work.

## 7. Anti-churn rules (long is good, circling is not)

- Every task must change something a tool can measure or a player can notice.
- Do not rewrite working systems for style. Refactor only to fix a bug, enable a feature, or
  split a file that has grown past ~800 lines.
- Same check failing 3 times after attempted fixes: stop patching. Reproduce it with a scenario
  (`look --steps` + `expect`), read the actual values (`state`, `eval`), find the root cause.
- If a change makes things worse, revert it (git) instead of stacking fixes on top.
- Content beats features at tier 2+: more distinct enemies/items/levels > another subsystem.
- Keep the game runnable after every task. Broken builds between sessions are the worst outcome.

## 8. Checkpoints

Use git if available (`git --version`):
```
git init   (once)          git add -A && git commit -m "M3: core mechanic + 5 enemies (gate T1 pass)"
git tag tier-2             (when a tier passes)
git diff --stat            (before committing: did you touch what you meant to?)
git checkout -- path/file  (undo a bad edit)      git revert HEAD  (undo a bad commit)
```
Add `devtools/out/` and `devtools/node_modules/` to `.gitignore`. Commit after every finished task.
Without git: before risky work copy the project to `../<name>-backup-<n>/` (never inside itself).

## 9. Editing safely

- Read the exact region you are about to change right before changing it (files change).
- Prefer small targeted edits. Never output a file with `...`, "rest unchanged", or placeholders.
- After any edit to a JS file: `forge static`. After editing index.html: `forge static` + `look`.
- New file = add its `<script>` tag in the right load order in the same step.
- Keep numbers in data files; keep each file to one concern and < ~800 lines.
- When renaming something, search the whole project for every use first.

## 10. Debugging protocol

1. Reproduce with a scenario: `look --steps "cmd start 3; cmd wave 5; wait 2000; state; shot bug"`.
2. Read the errors with their stack traces (probe gives file:line) and the actual values (`state`, `eval`).
3. Form ONE hypothesis, make ONE change, re-run the same scenario.
4. Turn the reproduction into a permanent check: save it in `devtools/scenarios/` with an `expect` line.
5. Log the bug and the fix in PROGRESS.md.

## 11. When to ask the user (rarely; never to get permission to keep working)

Ask only for decisions that are genuinely theirs: a big change of direction, a theme preference
when two options are equally good AND you have already built one, or something destructive. Ask
once, then continue with your best choice (logged in PLAN.md decisions) instead of waiting.
Visual feedback is the one thing worth requesting regularly: generate `forge review` and invite
it, but keep working while waiting.

## 12. Final audit and handoff (when the target tier passes)

1. `node devtools/forge.js gate --all` from a clean state: all target tiers PASS.
2. `node devtools/forge.js playtest --seconds 180 --deep` at every viewport: clean.
3. PLAN.md: every checkbox honestly done. DESIGN.md numbers match the data files.
4. README.md complete: premise, how to play, controls (keyboard/mouse/gamepad), features, files, adding content.
5. `node devtools/forge.js review` and point the user to devtools/out/REVIEW.html.
6. Report: what the game is (one sentence), tier reached, content counts, how to play, what you
   decided on their behalf, known limitations (ideally none), and ideas for a next tier/expansion.

## 13. Honest self-check (before saying anything is finished)

- Did a tool prove it, or am I assuming?
- Would a demanding player find something missing, ugly, confusing, or broken in the first 10 minutes?
- Is any requirement from the user's message not in PLAN.md, or ticked without evidence?
- Is there an obvious improvement I skipped because I was tired of the task?
If any answer is wrong, you are not done. Write the items into BACKLOG.md and keep going.

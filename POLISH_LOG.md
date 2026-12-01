# POLISH LOG

Each full pass gets a heading `## Pass N — <lens> — <date>`. Under it: what was examined, what
was found (with tool evidence), what changed, and what was re-run to confirm.

## Pass 1 — first-time player — 2026-12-01
**Examined:** title → mode → character → chapter → first wave at 1920×1080 and 800×600
(`forge look`), plus the actual key/mouse flow through `__game.cmd`.
**Found:** at 800×600 the character cards put `common`-coloured names and a red "Clear Chapter 1"
unlock label straight onto the portrait glow (#5c84a4), which fails 4.5:1. The first-run hint
only mentioned movement, and the wave banner sat over the playfield for the whole first wave.
**Changed:** dark ink nameplate strip behind every card's text block, unlock text switched to
`paper`, hint now reads "WASD to move · SPACE to dash · weapons fire themselves", wave banner
fades out after 2.8 s.
**Verified:** `forge look --vp 800x600` shows no automatic contrast/overlap findings; the hint
and banner are readable in the screenshots.

## Pass 2 — game feel — 2026-12-01
**Examined:** movement through `forge feel` (input delay, top speed, time to 90 %, stop time,
diagonal ratio, reversal, stuck keys) and manual `hold`/`eval` probes through `__game`.
**Found:** top speed was right but acceleration felt slightly floaty (time to 90 % 186 ms), the
HUD gave no dash cooldown feedback, and an auto-pause on `visibilitychange` froze automated
runs (it also hid the player from `state()` mid-measurement).
**Changed:** acceleration 0.08 → 0.06 s, deceleration 0.06 → 0.05 s; added a bottom-centre
DASH chip that fills over the 2.2 s cooldown and lights when ready; removed the hidden-tab
auto-pause (Esc pause is unchanged).
**Verified:** `forge feel` — input delay 9 ms, time to 90 % 4 ms, stop 3 ms, diagonal 1.0×,
left+right cancels, stuck key 0 %. All measured targets PASS.

## Pass 3 — visual clarity — 2026-12-01
**Examined:** every gameplay screenshot at 1280×720 and the stress frame from
`forge playtest` (40+ enemies, elites, boss, projectiles).
**Found:** the player's dark robe blended into the crowd (#33202a), damage numbers vanished
over bright floors, and the map edge was an unreadable black band.
**Changed:** redrew the player as a pale bone shroud with a crimson core and 12 crest
silhouettes, drew the player **last** so a crowd can never hide it, gave damage popups an ink
chip behind the text, added a lit wall border with buttresses, candles and ambient motes.
**Verified:** `forge sprites` clean (boss/player/enemy unique boxes), `forge playtest` no
"PLAYER blends" finding at any viewport.

## Pass 4 — audio — 2026-12-01
**Examined:** `forge hear` (every sound has a source, every event has a sound, loudness and
clipping) plus a manual pass over the event list in `run.js`.
**Found:** `boss_roar` and `boss_spawn` were single-oscillator patches that clashed with the
mix, `elite_die` was missing, and the boss phase change was silent.
**Changed:** rebuilt boss roar/spawn as layered low drone + noise sweep + bell, mapped
`elite_die` to a pitched death, added a phase-change hit and a low-health heartbeat.
**Verified:** `forge hear` clean (46 sounds, no clipping, full event coverage).

## Pass 5 — difficulty curve — 2026-12-01
**Examined:** `forge sim --runs 10` (greedy bot, 900 s cap) plus first-wave frames.
**Found:** the opening was too dense (18 alive at wave 1, a spawn every 0.62 s), so a bad
opening could kill in 37 s before the player had a second weapon; the median run reached
wave 10, short of the chapter-2 target.
**Changed:** `aliveBase` 18 → 12, `spawnBase` 0.62 → 0.75, enemy hp scaling 0.18 → 0.17, and
the spawn-free zone around the start widened from 330 to 470 units.
**Verified:** `forge sim --runs 10` — median wave 15, median level 19, minimum survival 323 s,
no crashes; all three sim checks PASS.

## Pass 6 — UI and text — 2026-12-01
**Examined:** all menus at 1280×720 and 800×600: pause, settings, level-up, shop, codex,
achievements, reliquary, game over, victory, credits.
**Found:** pause overflowed at 800×600, the codex back button crashed on a missing scene, shop
reroll crashed in headless runs, and HUD labels sat on bright floors without backing.
**Changed:** pause re-laid out with a two-column grid, codex back guarded, reroll null-guarded,
HUD labels moved into ink pills, damage chips and toasts given fixed widths, minimap framed.
**Verified:** `forge look` (all screens, both viewports) and `forge playtest` show no
exceptions, blank screens or overflow.

## Pass 7 — performance and robustness — 2026-12-01
**Examined:** draw calls and frame time from `forge playtest`, the stress frame, and 20 sim
runs looking for NaN/undefined state.
**Found:** damage could become NaN when a tier multiplier received a weapon definition instead
of an instance; off-screen enemies and popups were still drawn; a full field reached ~3.4 k
draw calls.
**Changed:** tier multiplier reads the instance, off-screen culling for enemies/projectiles/
popups, capped alive count at 85, pooled damage text, fixed the floor bake origin.
**Verified:** `forge playtest` 3 viewports, no exceptions, no blank screens, ~179 fps headless;
`forge sim` 10 runs with no NaN or crash.

## Pass 8 — fresh eyes — 2026-12-01
**Examined:** re-read `DESIGN.md`, then played from the title as a stranger at 800×600:
title → reliquary → character select → chapter select → first wave, with screenshots of each
(`forge look --vp 800x600 --steps ...`) and the automatic contrast/overlap report.
**Found:** sealed character titles and chapter names still landed on portrait/banner glows at
1.7–1.8:1; the new DASH chip's label sat on its own rune bar (3.5:1); the first-run hint
overlapped the whisper hint; the chapter Back button covered chapter XII's boss line; the
reliquary descriptions were `common` on the purple glow (1.6:1); the automated player check
still sampled the shadow at the player's feet and called it blended.
**Changed:** ink plates plus 5–6 px ink outlines on all card text, chapter Back moved to the
top-left (no overlap with the grid), reliquary/codex/achievement descriptions switched to
`bone` with outlines, DASH chip redrawn as an ink pill with a thin cooldown line, hints
separated by 56 units, and a candle-light halo under the player with a smaller shadow.
**Verified:** `forge look --vp 800x600` reports no MAJOR findings on any of those screens and
the player now stands out (contrast 1.5:1, distance 0.15); `forge static` clean.

## Pass 9 — fresh eyes (character identity) — 2026-12-01
**Examined:** the character select and the first five minutes as a stranger, at 800×600 and
1600×900, then each unlocked silhouette in play. The first revenant still read as a tall pale
wraith next to a cast of squat enemies, his name promised a grave, and his portrait floated in a
mostly empty card.
**Found:** the shared sprite was built on a 190-unit frame, so every hero towered over the
bestiary; the first body was a long shroud with a bare ribcage; when squashed short, the hat brim
covered the eyes and the crimson sash read as a pink stripe. The player also stood on a grey
dish, lost the sprite to the i-frame blink, and a wave-banner label could hide a spawn.
**Changed:** rebuilt the shared body as a short A-line coat with cloth folds, a narrow
deep-crimson stole, bone clasp, mantle, belt and a hand lantern; a pointed cowl and wide-brim
pilgrim hat for the first character; applied the short build to all twelve crests; renamed the
first revenant **The Candle Curate**, *Keeper of the Vigil*, with the **Ashen Ward** passive and
new lore; raised the portrait scale; replaced the ground plate with a thin rune ring over a pool
of candlelight; removed the i-frame blink so the hero never vanishes mid-fight.
**Verified:** `forge look` at 800×600 and 1600×900, `forge playtest --seconds 70 --vps 1280x720`
(no exceptions, ~179 fps), `forge feel` (90% speed in 47 ms), `forge static` clean.

## Pass 10 — fresh eyes (the dream, and leaving) — 2026-12-01
**Examined:** the title with a run in progress, the character grid, the first two layers, the pause
menu, the between-wave shop, and the game-over screen, at 1600×900 and 800×600.
**Found:** every screen still sold the old funeral story — tagline, three mode names, twelve
chapter headings, boss epithets, achievements, secrets and the credits line. “Chapter” and
“layer” were mixed in the HUD and menus. There was no way to leave a run and come back: quitting
threw the wave away, and the first revenant’s pilgrim hat still read as a flat cap over a skull.
**Changed:** the premise is now a city that has fallen asleep and a dream that will not let go:
**The Waking** (campaign), **Endless Sleep**, **Nightmare**; twelve layers with new briefs and a
final **Dreamer** in place of the crown; rewritten achievements, secrets, victory, game-over,
pause and credits copy; “layer” used consistently in the HUD, cards and results. The first
revenant is now **The Lamplighter** (*Who Keeps the Last Light*, **Wick Ward**): pointed hood,
goggled porcelain mask, red scarf, buttoned waistcoat and a brass lamp-staff taller than he is,
with a gold halo instead of the old pink one.
**Save:** the run is snapshotted at each wave start and when the shop opens; the title offers
**Continue · Layer N · Wave M** and Enter resumes at the start of that wave (same offers if it
was the shop). **Save & Quit** keeps it, **Abandon Run** deletes it, and dying or winning deletes
it — a dead run cannot be reloaded.
**Verified:** scripted browser test — wave 3 snapshot survives a reload, Continue returns to
wave 3, shop snapshot reopens the same four offers, and death leaves no `game:run` key;
`forge look` at 1600×900 clean, `forge static` clean.

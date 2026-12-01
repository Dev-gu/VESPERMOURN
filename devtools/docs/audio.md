# Audio without ears

All sound is synthesized (no files). You cannot listen, so: start from tuned presets, make
variations with seeds, keep the mix safe with the kit's buses and limiter, and MEASURE everything
with `node devtools/forge.js hear`.

Contents: 1 Setup · 2 Sound effects · 3 Designing new sounds with parameters · 4 Music ·
5 Mixing rules · 6 Reading `hear` · 7 Coverage list · 8 Checklist

---

## 1. Setup

```js
Sfx.autoUnlock();                                    // the starter engine does this: audio starts on the first click/key
for (const [name, def] of Object.entries(DATA.sounds)) Sfx.define(name, def);
__game.sounds = Sfx.toolRegistry();                  // AFTER all defines
__game.music = Music.toolHook(['menu', 'action', 'boss']);
Sfx.setVolume('music', settings.music);              // buses: master, sfx, ui, music
document.addEventListener('visibilitychange', ...)   // starter: Sfx.suspend()/resume() automatically
```

## 2. Sound effects

```js
Sfx.define('coin', 'coin');                                  // preset
Sfx.define('slimeHit', ['hit', 0.3, 11]);                    // [preset, mutation amount 0-1, seed] = a new voice
Sfx.define('laserBig', Sfx.mutate(Sfx.presets.laser, 0.4, 3));
Sfx.define('zapCustom', { wave: 'sawtooth', freq: 1800, freqEnd: 200, decay: 0.12, vibrato: { rate: 40, depth: 120 }, vol: 0.18 }, { maxVoices: 3, minGap: 0.05 });
Sfx.play('coin', { pitch: 1 + combo * 0.05, vol: 0.8, pan: (x / W) * 2 - 1 });
```
Presets (`Sfx.presetNames`): coin pickup powerup levelup jump land hit hurt explosion laser shoot
dash death hover confirm back click error warning win lose whoosh zap magic bounce step heal
shield crit splash roar thud spawn tick open close buy combo.

`Sfx.define` extras: `maxVoices` (default 4: at most 4 copies overlapping), `minGap` (default
0.03 s: repeats closer than this are dropped, which prevents 30 hits in one frame from
becoming one deafening blast), `pitchJitter` (0.04), `volJitter` (0.08), `bus` ('sfx'|'ui').

Make it musical: rising pitch on streaks (`pitch: 1 + n * 0.05`, cap ~1.6), pan by screen x,
quieter for far-away events, a different mutation seed per enemy type and per weapon.

## 3. Designing new sounds with parameters

| Param | Meaning | Typical |
|---|---|---|
| `wave` | square (retro, bright), sawtooth (buzzy, aggressive), triangle (soft, flute), sine (pure, bassy), noise (hits, explosions, wind) | |
| `freq` / `freqEnd` | start / end pitch in Hz (noise: band-pass centre) | 80-2000 |
| `slide` | 'exp' (default) or 'lin' pitch glide | |
| `attack, hold, decay, sustain, sustainTime, release` | envelope in seconds; sustain = level 0-1 | attack 0.002-0.02, decay 0.05-0.6 |
| `vol` | peak level before buses | 0.1-0.5 |
| `vibrato` | `{ rate Hz, depth cents }` | wobble 6/30, alarm 8/50, zap 40/120 |
| `arp` | `{ steps: [1, 1.25, 1.5], every: s }` frequency ratios stepped in time | coins, power-ups, fanfares |
| `filter` | `{ type: lowpass/highpass/bandpass, freq, freqEnd, q }` | lowpass 2000-5000 tames harshness |
| `distortion` | 0-1 waveshaping grit | 0.2-0.5 for roars, explosions |
| `echo` | `{ time, feedback, mix }` | magic, heal, big moments |
| `layers` | array of params played together (each may have `delay`) | body + click, boom + debris |

Recipes: **impact** = noise band-pass falling 1800->600 Hz, 0.08 s + low square thump.
**pickup** = triangle rising 660->1320, 0.12 s. **UI move** = sine 1200 Hz, 0.04 s, quiet.
**big explosion** = lowpassed noise 3000->180 Hz over 0.75 s + sine 80->32 Hz.
**magic** = sine arpeggio 1,1.5,2,3 every 0.04 s + echo. **alarm** = sawtooth 660 with
sustain and vibrato 8/50, lowpass 2000. Character: lower = heavier/bigger; faster attack =
punchier; brighter (higher centroid) = more energetic but more tiring.

## 4. Music (generative, endless, no loops to break)

```js
Music.play('action', { seed: 5, intensity: 0.6, bpm: 128, key: 'A', scale: 'minor', prog: [0, 5, 3, 4] });
Music.setIntensity(0.9);   // layers join as intensity rises: pad 0, bass .15, hats .3, kick .42, arp .5, snare .6, lead .72
Music.stop(1.0);           // fade out
```
Styles (`Music.styleNames`): menu explore action boss puzzle calm spooky. Every field can be
overridden: `bpm key scale prog kick snare hat bass arpEvery lead intensity pad seed`.
Scales: major minor dorian mixolydian phrygian harmonicMinor lydian. `prog` = chord scale degrees
(0 = I/i). Drum patterns are 16-character strings (`x` = hit).

Give each game its own identity: choose key/scale/bpm/progression/seed per game in DESIGN.md
(not the defaults), a different style per screen state (menu, gameplay, boss, victory), and
drive intensity from gameplay (enemy count, low health, boss phase).

## 5. Mixing rules

- Effects are the loudest category; music sits 6-12 dB under effects; UI sounds are short and quiet.
- No single sound much louder than the rest (hear flags > 8 dB over the median).
- Nothing clips (peak < -0.3 dBFS raw; the master limiter catches the rest).
- Long sounds (> 2.5 s) only for one-off events (victory, boss intro).
- Defaults: master 0.8, sfx 0.9, ui 0.75, music 0.45. Expose master/music/sfx sliders in settings.

## 6. Reading `hear`

```
  name                 avg    peak   length  attack  bright   envelope
  coin                  -22.3   -9.6    175ms     0ms   2853Hz   ████▇▇▇▇▆▆▆▆▆▅▅▅▅▅▄▄▄▄▃▃▃
  pop                   -12.7    2.1    310ms    15ms   4749Hz   ▂▇██▇█▇▇▇▇▇▆▆▆
```
- **avg** = RMS loudness of the audible part; compare sounds with each other.
- **peak** > -0.3 = clipping (pop above: fix by lowering `vol`).
- **length** = audible duration. Hits 40-120 ms, pickups 100-250 ms, UI 15-120 ms, jingles 0.5-1.5 s.
- **attack** 0-10 ms = punchy; 20-80 ms = soft swell.
- **bright** (spectral centroid): < 1000 Hz boomy/dull, 1000-3000 warm, 3000-5000 bright,
  > 5000 piercing (fatiguing if frequent: add a lowpass).
- **envelope** = loudness over time: a hit should start full and fall fast (`██▇▆▅▄▃▂`); a swell rises.
- Music: per-second loudness should be steady (no near-silent seconds unless intended) and
  6-12 dB under the median effect after bus volumes.

## 7. Coverage list (every one of these should have a sound)

Player: move/step (subtle), jump, land, dash, attack/shoot (per weapon), hurt, low-health warning,
death, level up, heal. World: enemy hit (per type), enemy death (per type), boss roar/attack
telegraph, projectile fire/impact, explosion, pickup (coin/xp/item), chest/door/unlock, spawn,
wave/level start, wave/level clear. UI: hover/move, confirm, back, error/denied, open/close panel,
buy, upgrade chosen, tick (counters), toggle. Meta: victory jingle, defeat jingle, new best,
achievement unlocked. That is 35+ for a full game (tier 4 requires 35, tier 2 requires 20).

## 8. Checklist

- [ ] Every action in the coverage list has a sound; per-type variations via mutate seeds.
- [ ] `forge hear` has no CRITICAL/MAJOR; MINOR reviewed.
- [ ] Music style per state, intensity follows gameplay, game-specific key/bpm/seed.
- [ ] Volume sliders work and persist; audio pauses when the tab is hidden.
- [ ] No sound plays before the first user interaction (browsers block it anyway).

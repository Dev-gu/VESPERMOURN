/*
 * enemies.js — 40 enemy types. Every enemy is a behaviour primitive + numbers + a critter spec.
 * Behaviour code lives in systems/enemies.js; this file is data only.
 *
 * hp/speed/dmg/r/xp/gold are base (wave-1) values; run scaling is applied in systems/run.js.
 * `wave` = first global wave the type can appear in the campaign.
 */
window.DATA = window.DATA || {};
(function () {
  'use strict';
  const D = window.DATA;

  // helper keeps rows short and consistent
  function e(id, name, wave, ai, o) {
    return Object.assign({
      id, name, wave, ai, hp: 18, speed: 150, dmg: 8, r: 26, xp: 2, gold: 1,
      elite: false, proj: { speed: 330, r: 9, dmg: 0.75 }, desc: '',
      look: { body: 'round', r: 26, color: 'enemy', eyes: 2, eyeStyle: 'angry', mouth: 'fangs', seed: 1 },
    }, o);
  }

  D.enemies = [
    // ---------------------------------------------------------------- early
    e('thrall', 'Thrall', 1, 'chase', {
      hp: 16, speed: 138, dmg: 7, r: 25, xp: 1, gold: 1,
      look: { body: 'round', r: 25, color: 'enemy', eyes: 2, eyeStyle: 'angry', mouth: 'teeth', horns: 'small', seed: 2 },
      desc: 'A grave-thin penitent. Walks at you with its hands out.',
    }),
    e('cowl', 'Cowl', 1, 'chase', {
      hp: 26, speed: 118, dmg: 9, r: 29, xp: 2, gold: 1,
      look: { body: 'tall', r: 29, color: 'enemy', eyes: 2, eyeStyle: 'sleepy', mouth: 'frown', ears: 'round', seed: 5 },
      desc: 'A hooded sleeper. Slower, but it can take a hit.',
    }),
    e('ratling', 'Ratling', 3, 'swarm', {
      hp: 9, speed: 236, dmg: 5, r: 18, xp: 1, gold: 1,
      look: { body: 'drop', r: 18, color: 'enemy', eyes: 2, eyeStyle: 'dot', mouth: 'fangs', ears: 'cat', tail: 'stub', seed: 9 },
      desc: 'Fast, fragile, always in threes.',
    }),
    e('crawler', 'Crawler', 2, 'swarm', {
      hp: 12, speed: 205, dmg: 6, r: 21, xp: 1, gold: 1,
      look: { body: 'wide', r: 21, color: 'enemy', eyes: 3, eyeStyle: 'dot', mouth: 'fangs', spikes: 2, seed: 12 },
      desc: 'Skitters sideways. Easy to kill in bunches.',
    }),
    e('bone_hound', 'Bone Hound', 2, 'charger', {
      hp: 28, speed: 168, dmg: 11, r: 27, xp: 2, gold: 2,
      look: { body: 'wide', r: 27, color: 'bone', eyes: 2, eyeStyle: 'angry', mouth: 'fangs', ears: 'cat', pattern: 'stripes', patternColor: 'bone', seed: 15 },
      desc: 'Coils, then lunges in a straight line. Step aside.',
    }),
    // ---------------------------------------------------------------- casters
    e('wailer', 'Wailer', 3, 'shooter', {
      hp: 22, speed: 128, dmg: 8, r: 25, xp: 2, gold: 2,
      proj: { speed: 300, r: 10, dmg: 0.8, color: 'enemy2' },
      look: { body: 'ghost', r: 25, color: 'enemy2', eyes: 2, eyeStyle: 'sleepy', mouth: 'o', seed: 18 },
      desc: 'Keeps its distance and spits grief.',
    }),
    e('spitter', 'Spitter', 4, 'spreader', {
      hp: 30, speed: 122, dmg: 9, r: 28, xp: 2, gold: 2,
      proj: { speed: 280, r: 9, dmg: 0.6, color: 'enemy2' }, count: 5, spread: 0.75,
      look: { body: 'blob', r: 28, color: 'enemy2', eyes: 1, eyeStyle: 'angry', mouth: 'teeth', pattern: 'spots', patternColor: 'blood', seed: 21 },
      desc: 'Fires a fan of five. Gaps are safe.',
    }),
    e('moth', 'Grave Moth', 4, 'orbiter', {
      hp: 20, speed: 210, dmg: 7, r: 24, xp: 2, gold: 2,
      proj: { speed: 340, r: 8, dmg: 0.7, color: 'enemy2' },
      look: { body: 'wide', r: 24, color: 'enemy2', eyes: 2, eyeStyle: 'dot', mouth: 'none', antenna: 2, antennaColor: 'pickup', pattern: 'spots', patternColor: 'enemy2', seed: 24 },
      desc: 'Circles you at range, firing on the beat.',
    }),
    e('zealot', 'Zealot', 5, 'spinner', {
      hp: 34, speed: 112, dmg: 10, r: 27, xp: 3, gold: 2,
      proj: { speed: 260, r: 9, dmg: 0.7, color: 'enemy2' }, count: 8,
      look: { body: 'tall', r: 27, color: 'paper', eyes: 2, eyeStyle: 'angry', mouth: 'flat', horns: 'unicorn', seed: 27 },
      desc: 'Spins out a ring of eight. Get close while it winds up.',
    }),
    e('splitter', 'Splitter', 5, 'splitter', {
      hp: 36, speed: 142, dmg: 9, r: 30, xp: 3, gold: 2, splitInto: 'bit', splitCount: 2,
      look: { body: 'blob', r: 30, color: 'enemy', eyes: 2, eyeStyle: 'dot', mouth: 'grin', pattern: 'patch', patternColor: 'danger', seed: 30 },
      desc: 'Splits into two bits when slain.',
    }),
    e('bit', 'Bit', 5, 'chase', {
      hp: 10, speed: 190, dmg: 5, r: 17, xp: 1, gold: 0,
      look: { body: 'blob', r: 17, color: 'enemy', eyes: 1, eyeStyle: 'angry', mouth: 'teeth', seed: 31 },
      desc: 'A fragment with a grudge.', hiddenFromCodex: true,
    }),
    e('husk', 'Husk', 6, 'exploder', {
      hp: 30, speed: 168, dmg: 16, r: 27, xp: 3, gold: 2, blast: 92,
      look: { body: 'square', r: 27, color: 'danger', eyes: 2, eyeStyle: 'angry', mouth: 'teeth', pattern: 'stripes', patternColor: 'ember', seed: 33 },
      desc: 'Runs at you and detonates. Kill it early or run.',
    }),
    // ---------------------------------------------------------------- support
    e('summoner', 'Summoner', 7, 'summoner', {
      hp: 40, speed: 96, dmg: 8, r: 28, xp: 4, gold: 3, summon: 'ratling', summonCount: 2, summonCd: 3.2,
      look: { body: 'tall', r: 28, color: 'enemy2', eyes: 2, eyeStyle: 'sleepy', mouth: 'flat', horns: 'curved', seed: 36 },
      desc: 'Calls rats out of the floor.',
    }),
    e('warden', 'Warden', 8, 'shielder', {
      hp: 46, speed: 104, dmg: 9, r: 30, xp: 4, gold: 3,
      look: { body: 'square', r: 30, color: 'ally', eyes: 2, eyeStyle: 'dot', mouth: 'flat', spikes: 3, seed: 39 },
      desc: 'Grants nearby enemies 40% damage reduction. Break the ring.',
    }),
    e('blinker', 'Blinker', 8, 'teleporter', {
      hp: 26, speed: 130, dmg: 10, r: 24, xp: 3, gold: 2,
      look: { body: 'drop', r: 24, color: 'enemy2', eyes: 2, eyeStyle: 'dot', mouth: 'o', tail: 'curl', seed: 42 },
      desc: 'Blinks to your blind side.',
    }),
    e('wisp', 'Hollow Wisp', 9, 'weaver', {
      hp: 18, speed: 188, dmg: 7, r: 21, xp: 2, gold: 2,
      look: { body: 'ghost', r: 21, color: 'pickup', eyes: 1, eyeStyle: 'dot', mouth: 'o', seed: 45 },
      desc: 'Drifts in weaving lines. Hard to hit, easy to kill.',
    }),
    e('grub', 'Grave Grub', 10, 'burrower', {
      hp: 40, speed: 150, dmg: 12, r: 28, xp: 3, gold: 2,
      look: { body: 'bean', r: 28, color: 'heal', eyes: 2, eyeStyle: 'sleepy', mouth: 'fangs', pattern: 'stripes', patternColor: 'thorn', seed: 48 },
      desc: 'Burrows and erupts under your feet.',
    }),
    e('choirboy', 'Choirboy', 11, 'healer', {
      hp: 32, speed: 132, dmg: 7, r: 25, xp: 3, gold: 3,
      look: { body: 'round', r: 25, color: 'heal', eyes: 2, eyeStyle: 'happy', mouth: 'o', cheeks: true, seed: 51 },
      desc: 'Heals every enemy around it. Kill it first.',
    }),
    e('marrow_golem', 'Marrow Golem', 12, 'tank', {
      hp: 110, speed: 82, dmg: 16, r: 40, xp: 6, gold: 4,
      look: { body: 'square', r: 40, color: 'bone', eyes: 2, eyeStyle: 'angry', mouth: 'flat', spikes: 5, pattern: 'patch', patternColor: 'bone', seed: 54 },
      desc: 'Slow, enormous, and very hard to knock back.',
    }),
    // ---------------------------------------------------------------- mid
    e('bell_ghoul', 'Bell Ghoul', 13, 'sniper', {
      hp: 34, speed: 108, dmg: 12, r: 26, xp: 4, gold: 3,
      proj: { speed: 1100, r: 8, dmg: 1.0, color: 'danger' }, beamTime: 0.85,
      look: { body: 'tall', r: 26, color: 'paper', eyes: 2, eyeStyle: 'dot', mouth: 'teeth', horns: 'small', seed: 57 },
      desc: 'Sights a crimson line, then fires a rail of sound.',
    }),
    e('effigy', 'Effigy', 14, 'turret', {
      hp: 55, speed: 0, dmg: 9, r: 30, xp: 4, gold: 3,
      proj: { speed: 320, r: 9, dmg: 0.8, color: 'enemy2' }, count: 3, burst: 0.14,
      look: { body: 'star', r: 30, color: 'enemy2', eyes: 3, eyeStyle: 'dot', mouth: 'flat', spikes: 4, seed: 60 },
      desc: 'A rooted idol that spits three-shot bursts.',
    }),
    e('leaper', 'Leaper', 15, 'leaper', {
      hp: 38, speed: 160, dmg: 14, r: 26, xp: 4, gold: 3,
      look: { body: 'drop', r: 26, color: 'enemy', eyes: 2, eyeStyle: 'happy', mouth: 'grin', ears: 'bunny', seed: 63 },
      desc: 'Hops in high arcs. Land where it will land.',
    }),
    e('leech', 'Leech', 16, 'drainer', {
      hp: 44, speed: 150, dmg: 10, r: 26, xp: 4, gold: 3, drain: 8,
      look: { body: 'bean', r: 26, color: 'blood', eyes: 2, eyeStyle: 'angry', mouth: 'fangs', tail: 'devil', seed: 66 },
      desc: 'Drains your blood and heals itself.',
    }),
    e('censer_wraith', 'Censer Wraith', 17, 'caster', {
      hp: 40, speed: 116, dmg: 9, r: 27, xp: 4, gold: 3, hazard: 'fire',
      look: { body: 'ghost', r: 27, color: 'ember', eyes: 2, eyeStyle: 'dot', mouth: 'o', pattern: 'spots', patternColor: 'ember', seed: 69 },
      desc: 'Marks the ground with a burning sigil.',
    }),
    e('thorn_beast', 'Thorn Beast', 18, 'charger', {
      hp: 62, speed: 150, dmg: 15, r: 32, xp: 5, gold: 4,
      look: { body: 'spiky', r: 32, color: 'thorn', eyes: 2, eyeStyle: 'angry', mouth: 'fangs', horns: 'curved', seed: 72 },
      desc: 'Armored in thorns. Charges twice in a row.',
    }),
    // ---------------------------------------------------------------- late
    e('ash_knight', 'Ash Knight', 20, 'chase', {
      hp: 95, speed: 128, dmg: 17, r: 34, xp: 5, gold: 4,
      look: { body: 'tall', r: 34, color: 'ember', eyes: 2, eyeStyle: 'angry', mouth: 'flat', horns: 'small', pattern: 'stripes', patternColor: 'ember', seed: 75 },
      desc: 'Armored ash. It does not flinch.',
    }),
    e('grave_moth', 'Ash Moth', 22, 'orbiter', {
      hp: 54, speed: 224, dmg: 12, r: 26, xp: 5, gold: 3,
      proj: { speed: 380, r: 9, dmg: 0.8, color: 'ember' }, count: 2,
      look: { body: 'wide', r: 26, color: 'ember', eyes: 2, eyeStyle: 'dot', mouth: 'none', antenna: 2, antennaColor: 'danger', pattern: 'spots', patternColor: 'ember', seed: 78 },
      desc: 'A cinder moth that fires in twos.',
    }),
    e('bone_archer', 'Bone Archer', 24, 'sniper', {
      hp: 60, speed: 112, dmg: 16, r: 27, xp: 5, gold: 4,
      proj: { speed: 900, r: 7, dmg: 1.1, color: 'paper' }, beamTime: 0.7,
      look: { body: 'tall', r: 27, color: 'bone', eyes: 1, eyeStyle: 'dot', mouth: 'flat', horns: 'curved', seed: 81 },
      desc: 'Draws a long bone arrow. Watch the line.',
    }),
    e('plague_bearer', 'Plague Bearer', 26, 'spreader', {
      hp: 76, speed: 120, dmg: 13, r: 31, xp: 6, gold: 4,
      proj: { speed: 300, r: 11, dmg: 0.7, color: 'heal' }, count: 7, spread: 1.1,
      look: { body: 'blob', r: 31, color: 'heal', eyes: 3, eyeStyle: 'sleepy', mouth: 'teeth', pattern: 'spots', patternColor: 'thorn', seed: 84 },
      desc: 'A fan of seven, wide and slow.',
    }),
    e('hollow_saint', 'Hollow Saint', 30, 'summoner', {
      hp: 120, speed: 96, dmg: 14, r: 33, xp: 7, gold: 5, summon: 'wisp', summonCount: 3, summonCd: 2.8,
      look: { body: 'tall', r: 33, color: 'paper', eyes: 2, eyeStyle: 'sleepy', mouth: 'frown', horns: 'curved', pattern: 'patch', patternColor: 'paper', seed: 87 },
      desc: 'Calls wisps and stands behind them.',
    }),
    e('cinder_hound', 'Cinder Hound', 32, 'charger', {
      hp: 84, speed: 188, dmg: 18, r: 28, xp: 6, gold: 4,
      look: { body: 'wide', r: 28, color: 'ember', eyes: 2, eyeStyle: 'angry', mouth: 'fangs', ears: 'cat', tail: 'devil', seed: 90 },
      desc: 'Fast charger with a burning trail.',
    }),
    e('mire_ghoul', 'Mire Ghoul', 36, 'weaver', {
      hp: 96, speed: 170, dmg: 16, r: 29, xp: 6, gold: 4,
      look: { body: 'blob', r: 29, color: 'water', eyes: 2, eyeStyle: 'sleepy', mouth: 'fangs', pattern: 'spots', patternColor: 'water', seed: 93 },
      desc: 'Weaves through the murk, hard to pin down.',
    }),
    e('ossuary_sentinel', 'Ossuary Sentinel', 40, 'turret', {
      hp: 150, speed: 0, dmg: 16, r: 36, xp: 7, gold: 5,
      proj: { speed: 360, r: 10, dmg: 0.9, color: 'paper' }, count: 4, burst: 0.12,
      look: { body: 'square', r: 36, color: 'bone', eyes: 2, eyeStyle: 'angry', mouth: 'teeth', spikes: 6, seed: 96 },
      desc: 'A bone tower that fires four-shot bursts.',
    }),
    e('drowned_choir', 'Drowned Choir', 44, 'shooter', {
      hp: 110, speed: 132, dmg: 18, r: 28, xp: 7, gold: 5,
      proj: { speed: 340, r: 11, dmg: 0.9, color: 'water' }, count: 3, spread: 0.24,
      look: { body: 'ghost', r: 28, color: 'water', eyes: 3, eyeStyle: 'dot', mouth: 'o', pattern: 'stripes', patternColor: 'water', seed: 99 },
      desc: 'Sings three bolts at once.',
    }),
    e('thorn_revenant', 'Thorn Revenant', 48, 'chase', {
      hp: 170, speed: 146, dmg: 20, r: 34, xp: 8, gold: 5,
      look: { body: 'spiky', r: 34, color: 'thorn', eyes: 2, eyeStyle: 'angry', mouth: 'fangs', horns: 'curved', seed: 102 },
      desc: 'A walking briar. Hits hard, dies slow.',
    }),
    e('bride_hand', "Bride's Hand", 52, 'drainer', {
      hp: 150, speed: 180, dmg: 20, r: 27, xp: 8, gold: 5, drain: 14,
      look: { body: 'tall', r: 27, color: 'paper', eyes: 2, eyeStyle: 'sleepy', mouth: 'fangs', tail: 'curl', seed: 105 },
      desc: 'A pale hand that drinks deep.',
    }),
    e('unlit_acolyte', 'Unlit Acolyte', 56, 'teleporter', {
      hp: 130, speed: 150, dmg: 20, r: 27, xp: 8, gold: 5,
      look: { body: 'drop', r: 27, color: 'voidc', eyes: 2, eyeStyle: 'dot', mouth: 'o', horns: 'small', seed: 108 },
      desc: 'Blinks in and out of the dark.',
    }),
    e('bone_colossus', 'Bone Colossus', 60, 'tank', {
      hp: 420, speed: 76, dmg: 24, r: 48, xp: 14, gold: 8,
      look: { body: 'square', r: 48, color: 'bone', eyes: 2, eyeStyle: 'angry', mouth: 'teeth', spikes: 7, pattern: 'patch', patternColor: 'bone', seed: 111 },
      desc: 'A wall of ribcage. Bring area damage.',
    }),
    e('screaming_wisp', 'Screaming Wisp', 66, 'exploder', {
      hp: 110, speed: 210, dmg: 26, r: 25, xp: 8, gold: 5, blast: 118,
      look: { body: 'ghost', r: 25, color: 'danger', eyes: 2, eyeStyle: 'angry', mouth: 'o', antenna: 1, antennaColor: 'danger', seed: 114 },
      desc: 'Screams, swells, and bursts.',
    }),
    e('crown_knight', 'Knight of the Dream', 72, 'chase', {
      hp: 300, speed: 138, dmg: 26, r: 36, xp: 12, gold: 7,
      look: { body: 'tall', r: 36, color: 'enemy', eyes: 2, eyeStyle: 'angry', mouth: 'flat', horns: 'curved', pattern: 'stripes', patternColor: 'enemy', seed: 117 },
      desc: 'One of the king\'s own. No fear left in it.',
    }),
    e('hollow_seraph', 'Hollow Seraph', 80, 'spinner', {
      hp: 260, speed: 120, dmg: 24, r: 32, xp: 12, gold: 8,
      proj: { speed: 300, r: 10, dmg: 0.9, color: 'enemy2' }, count: 12,
      look: { body: 'star', r: 32, color: 'enemy2', eyes: 3, eyeStyle: 'dot', mouth: 'none', antenna: 2, antennaColor: 'danger', seed: 120 },
      desc: 'A wheel of eyes and rings.',
    }),
  ];

  D.enemyById = {};
  D.enemies.forEach(x => { D.enemyById[x.id] = x; });
})();

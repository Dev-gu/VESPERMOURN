/*
 * bosses.js — 7 saints. Pattern primitives are executed by systems/enemies.js.
 *   ring {n, speed, dmg} · aimed {n, spread, speed} · spiral {n, dur, speed} ·
 *   slam {blast, count} · summon {mob, count} · beam {len, width, sweep} ·
 *   charge {speed, dur} · pull {strength, dur} · sweep {range, arc}
 * `phase` is the earliest phase the pattern is available in; `tele` = telegraph seconds.
 */
window.DATA = window.DATA || {};
(function () {
  'use strict';
  const D = window.DATA;

  D.bosses = [
    {
      id: 'marrow_choir', name: 'The Marrow Choir', epithet: 'First Voice of the Sleep',
      hp: 1600, r: 62, speed: 66, dmg: 15, xp: 40, gold: 60, color: 'bone',
      desc: 'A cluster of skulls singing in different keys. It has never agreed with itself.',
      patterns: [
        { kind: 'ring', n: 10, speed: 250, dmg: 1.0, tele: 0.6, cd: 2.5 },
        { kind: 'aimed', n: 5, spread: 0.55, speed: 330, dmg: 0.9, tele: 0.4, cd: 2.0 },
        { kind: 'summon', mob: 'ratling', count: 3, tele: 0.9, cd: 5.2 },
        { kind: 'spiral', n: 22, dur: 1.7, speed: 230, dmg: 0.8, tele: 0.7, cd: 4.2, phase: 2 },
        { kind: 'teleport', tele: 0.25, cd: 3.4, phase: 2 },
      ],
    },
    {
      id: 'cinder_abbot', name: 'The Cinder Abbot', epithet: 'Keeper of the Burned Cloister',
      hp: 4200, r: 72, speed: 54, dmg: 20, xp: 70, gold: 95, color: 'ember',
      desc: 'He burned his own monastery to keep warm. He is still warm.',
      patterns: [
        { kind: 'slam', blast: 150, count: 1, tele: 1.0, cd: 2.9 },
        { kind: 'ring', n: 14, speed: 220, dmg: 1.0, tele: 0.7, cd: 3.0 },
        { kind: 'beam', len: 700, width: 60, sweep: 1.3, tele: 1.0, cd: 4.0 },
        { kind: 'summon', mob: 'cinder_hound', count: 2, tele: 0.9, cd: 5.5, phase: 2 },
        { kind: 'slam', blast: 120, count: 3, tele: 0.9, cd: 3.6, phase: 2 },
      ],
    },
    {
      id: 'veiled_regent', name: 'The Veiled Regent', epithet: 'Who Guards the Way Down',
      hp: 9000, r: 66, speed: 108, dmg: 24, xp: 110, gold: 140, color: 'enemy2',
      desc: 'A regent with no kingdom, wearing a veil so no one sees it has no face.',
      patterns: [
        { kind: 'teleport', tele: 0.2, cd: 3.0 },
        { kind: 'aimed', n: 7, spread: 0.8, speed: 360, dmg: 0.9, tele: 0.35, cd: 1.9 },
        { kind: 'sweep', range: 220, arc: 1.6, dmg: 1.2, tele: 0.55, cd: 2.5 },
        { kind: 'summon', mob: 'unlit_acolyte', count: 2, tele: 0.7, cd: 5.4, phase: 2 },
        { kind: 'spiral', n: 26, dur: 1.8, speed: 260, dmg: 0.8, tele: 0.6, cd: 4.0, phase: 2 },
      ],
    },
    {
      id: 'bone_tyrant', name: 'The Bone Tyrant', epithet: 'Warden of the Ossuary',
      hp: 17000, r: 82, speed: 70, dmg: 30, xp: 160, gold: 190, color: 'ally',
      desc: 'It wears every skull it has ever taken. It has taken a great many.',
      patterns: [
        { kind: 'charge', speed: 720, dur: 0.55, dmg: 1.3, tele: 0.75, cd: 2.6 },
        { kind: 'ring', n: 16, speed: 240, dmg: 1.0, tele: 0.6, cd: 2.8 },
        { kind: 'slam', blast: 170, count: 2, tele: 0.95, cd: 3.2 },
        { kind: 'summon', mob: 'marrow_golem', count: 2, tele: 1.0, cd: 6.0, phase: 2 },
        { kind: 'spiral', n: 30, dur: 2.0, speed: 250, dmg: 0.9, tele: 0.6, cd: 4.4, phase: 2 },
      ],
    },
    {
      id: 'ashen_bride', name: 'The Ashen Bride', epithet: 'Who Waited at the Altar',
      hp: 30000, r: 70, speed: 96, dmg: 34, xp: 220, gold: 250, color: 'paper',
      desc: 'She has been waiting a very long time. She does not intend to wait any longer.',
      patterns: [
        { kind: 'ring', n: 20, speed: 250, dmg: 1.0, tele: 0.6, cd: 2.6 },
        { kind: 'pull', strength: 420, dur: 1.2, tele: 0.5, cd: 3.4 },
        { kind: 'beam', len: 760, width: 55, sweep: 1.6, tele: 0.9, cd: 3.8 },
        { kind: 'teleport', tele: 0.2, cd: 2.8, phase: 2 },
        { kind: 'spiral', n: 34, dur: 2.2, speed: 270, dmg: 0.9, tele: 0.6, cd: 4.4, phase: 2 },
        { kind: 'summon', mob: 'bride_hand', count: 2, tele: 0.8, cd: 5.6, phase: 3 },
      ],
    },
    {
      id: 'hollow_king', name: 'The Dreamer', epithet: 'The Last Layer',
      hp: 50000, r: 88, speed: 84, dmg: 44, xp: 320, gold: 400, color: 'danger',
      desc: 'It has been dreaming this city since before you had a name. It does not know it is asleep.',
      patterns: [
        { kind: 'ring', n: 24, speed: 260, dmg: 1.0, tele: 0.55, cd: 2.6 },
        { kind: 'slam', blast: 190, count: 3, tele: 0.9, cd: 3.4 },
        { kind: 'beam', len: 900, width: 64, sweep: 1.8, tele: 0.85, cd: 3.6 },
        { kind: 'pull', strength: 460, dur: 1.4, tele: 0.5, cd: 4.0 },
        { kind: 'summon', mob: 'crown_knight', count: 2, tele: 0.9, cd: 6.0, phase: 2 },
        { kind: 'spiral', n: 40, dur: 2.4, speed: 280, dmg: 0.9, tele: 0.6, cd: 4.2, phase: 2 },
        { kind: 'charge', speed: 780, dur: 0.5, dmg: 1.3, tele: 0.6, cd: 3.0, phase: 3 },
        { kind: 'ring', n: 32, speed: 220, dmg: 0.9, tele: 0.5, cd: 3.6, phase: 3 },
      ],
    },
    {
      id: 'the_unlit', name: 'The Unlit', epithet: 'What the Cloister Kept',
      hp: 12000, r: 58, speed: 128, dmg: 28, xp: 200, gold: 300, color: 'enemy2',
      desc: 'It was never a dream. It was what dreams are afraid of.',
      patterns: [
        { kind: 'teleport', tele: 0.18, cd: 2.2 },
        { kind: 'aimed', n: 9, spread: 1.0, speed: 380, dmg: 0.9, tele: 0.3, cd: 1.7 },
        { kind: 'ring', n: 16, speed: 240, dmg: 1.0, tele: 0.5, cd: 2.4 },
        { kind: 'spiral', n: 30, dur: 1.9, speed: 270, dmg: 0.9, tele: 0.5, cd: 3.6 },
      ],
    },
  ];
  D.bossById = {};
  D.bosses.forEach(b => { D.bossById[b.id] = b; });
})();

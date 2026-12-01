/*
 * characters.js — 12 playable revenants. `passive` ids are implemented in systems/stats.js
 * and systems/run.js; `unlock` is checked by the meta layer.
 */
window.DATA = window.DATA || {};
(function () {
  'use strict';
  const D = window.DATA;

  D.characters = [
    {
      id: 'sexton', name: 'The Lamplighter', title: 'Who Keeps the Last Light',
      desc: 'The city closed its eyes at dusk. He has been lighting the way back ever since.',
      passive: 'sexton', passiveName: 'Wick Ward', passiveDesc: '+1 armor every 5 levels.',
      hp: 120, speed: 1, armor: 1, crit: 0.05, start: 'graveblade', unlock: null,
    },
    {
      id: 'ashen_sister', name: 'Sister of Ash', title: 'Burned Choir',
      desc: 'She kept singing after the fire. The fire kept listening.',
      passive: 'burn_aura', passiveName: 'Cinder Halo', passiveDesc: 'Enemies within 95 take 5 damage per second.',
      hp: 92, speed: 1.03, armor: 0, crit: 0.05, start: 'censer_chain', unlock: { chapter: 1 },
    },
    {
      id: 'ossuary_knight', name: 'The Ossuary Knight', title: 'Bone Wall',
      desc: 'Plate welded from the ribs of things that lost to him.',
      passive: 'heavy', passiveName: 'Grave Plate', passiveDesc: '+6 armor, +25 health, -10% move speed.',
      hp: 135, speed: 0.9, armor: 6, crit: 0.03, start: 'maw_hammer', unlock: { chapter: 2 },
    },
    {
      id: 'gravewarden', name: 'The Gravewarden', title: 'Thorn Warden',
      desc: 'Tends the briars that grow only where the dead are restless.',
      passive: 'thorns', passiveName: 'Briar Skin', passiveDesc: '+14 thorns damage.',
      hp: 105, speed: 1, armor: 2, crit: 0.05, start: 'thorn_whip', unlock: { chapter: 3 },
    },
    {
      id: 'bellringer', name: 'The Bellringer', title: 'Ninth Bell',
      desc: 'Rang a bell that should not exist and has been running from it since.',
      passive: 'bell_dash', passiveName: 'Toll', passiveDesc: 'Dashing detonates a 100-radius shockwave (34 damage).',
      hp: 96, speed: 1.06, armor: 0, crit: 0.06, start: 'requiem_bell', unlock: { chapter: 4 },
    },
    {
      id: 'pale_choir', name: 'The Pale Choir', title: 'Many Voices',
      desc: 'Twelve throats, one hymn, no body between them.',
      passive: 'wisp_start', passiveName: 'Bound Souls', passiveDesc: 'Starts with a bound soul that fires for you.',
      hp: 88, speed: 1.02, armor: 0, crit: 0.05, start: 'soul_lantern', unlock: { chapter: 5 },
    },
    {
      id: 'thornbound', name: 'The Thornbound', title: 'Briar Heart',
      desc: 'The briar grew through him and decided to keep him.',
      passive: 'lifesteal', passiveName: 'Briar Blood', passiveDesc: '+4% lifesteal, +0.5 health per second.',
      hp: 108, speed: 1, armor: 1, crit: 0.05, start: 'sanguine_thorn', unlock: { chapter: 6 },
    },
    {
      id: 'lantern_bearer', name: 'The Tidewalker', title: 'Light in the Mud',
      desc: 'Carries the only light left in the drowned chancel. It is not for him.',
      passive: 'light', passiveName: 'Marsh Light', passiveDesc: '+120 pickup range, +2 luck, +10% soul gain.',
      hp: 94, speed: 1.05, armor: 0, crit: 0.05, start: 'lantern_beam', unlock: { chapter: 7 },
    },
    {
      id: 'penitent', name: 'The Penitent', title: 'Unshriven',
      desc: 'Walks the whole pilgrimage on his knees. It has made him angry.',
      passive: 'penitent', passiveName: 'Penance', passiveDesc: 'Up to +40% damage as your health falls.',
      hp: 100, speed: 1, armor: 1, crit: 0.06, start: 'woe_lance', unlock: { chapter: 8 },
    },
    {
      id: 'rune_scribe', name: 'The Rune-Scribe', title: 'Writes the Rite',
      desc: 'The dream is a text. She is editing it.',
      passive: 'scribe', passiveName: 'Marginalia', passiveDesc: '+1 weapon slot, +10% attack speed.',
      hp: 90, speed: 1.02, armor: 0, crit: 0.06, start: 'hex_bolt', unlock: { chapter: 9 },
    },
    {
      id: 'carrion_saint', name: 'The Carrion Saint', title: 'Feast of Crows',
      desc: 'Every corpse is a congregation.',
      passive: 'carrion', passiveName: 'Carrion Feast', passiveDesc: 'Slain enemies explode (16 damage) and heal you for 1.',
      hp: 112, speed: 0.98, armor: 1, crit: 0.05, start: 'bone_storm', unlock: { chapter: 10 },
    },
    {
      id: 'hollow_king', name: 'The Sleeper', title: 'Who Wore the Dream',
      desc: 'You have dreamed this city before. You will dream it again.',
      passive: 'king', passiveName: 'Empty Dream', passiveDesc: 'Start with a random legendary relic, -30 max health.',
      hp: 130, speed: 1, armor: 2, crit: 0.06, start: 'final_vigil', unlock: { win: 1 },
    },
  ];

  D.charById = {};
  D.characters.forEach(c => { D.charById[c.id] = c; });

  D.reliquary = [
    { id: 'might', name: 'Rite of Might', icon: 'sword', tint: 'enemy', desc: '+4% damage per level', mods: { damage: 0.04 }, cost: 10, step: 6, max: 6 },
    { id: 'vigor', name: 'Rite of Vigor', icon: 'heart', tint: 'blood', desc: '+10 max health per level', mods: { maxHp: 10 }, cost: 10, step: 6, max: 6 },
    { id: 'step', name: 'Rite of Step', icon: 'boot', tint: 'moon', desc: '+3% move speed per level', mods: { speed: 0.03 }, cost: 8, step: 5, max: 5 },
    { id: 'reach', name: 'Rite of Reach', icon: 'magnet', tint: 'ash', desc: '+30 pickup range per level', mods: { pickup: 30 }, cost: 8, step: 5, max: 5 },
    { id: 'fortune', name: 'Rite of Fortune', icon: 'clover', tint: 'bell', desc: '+1 luck per level', mods: { luck: 1 }, cost: 14, step: 8, max: 4 },
    { id: 'return', name: 'Rite of Return', icon: 'sun', tint: 'legendary', desc: 'Revive once per run (single level)', mods: { revives: 1 }, cost: 45, step: 0, max: 1 },
  ];
})();

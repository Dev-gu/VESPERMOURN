/*
 * data.js — every tunable number and every piece of content lives here, not in logic.
 * The demo's values; replace with your own game's data.
 */
window.DATA = {
  title: 'Coin Critters',
  tagline: 'Grab coins. Dash through trouble.',
  palette: {
    ink: '#1d1a2b', paper: '#fff8ec', bg0: '#2b3150', bg1: '#353c61', bg2: '#4a5383',
    player: '#4fd6c3', enemy: '#ff6b6b', enemy2: '#c77dff', danger: '#ff3d5a', pickup: '#ffd166', gold: '#ffc23d',
    heal: '#7be07b', ally: '#7cc8ff', ui: '#2b2540', uiLight: '#5a4d8a', text: '#fff8ec',
    common: '#b8c0cc', rare: '#4da3ff', epic: '#b55cff', legendary: '#ffb02e',
  },
  player: {
    hp: 5, r: 34, speed: 520, accelTime: 0.08, decelTime: 0.06, invuln: 1.0,
    dashTime: 0.18, dashMult: 2.6, dashCooldown: 1.1,
    look: { body: 'round', r: 34, color: 'player', eyes: 2, mouth: 'smile', feet: true, cheeks: true, antenna: 1 },
  },
  enemies: [
    { id: 'grumblob', name: 'Grumblob', wave: 1, hp: 1, speed: 150, r: 30, score: 5, look: { body: 'blob', r: 30, color: 'enemy', eyes: 2, eyeStyle: 'angry', mouth: 'fangs', seed: 3 } },
    { id: 'spikelet', name: 'Spikelet', wave: 2, hp: 2, speed: 120, r: 34, score: 12, look: { body: 'spiky', r: 34, color: 'danger', eyes: 2, eyeStyle: 'angry', mouth: 'teeth', horns: 'small' } },
    { id: 'wisp', name: 'Wisp', wave: 3, hp: 1, speed: 230, r: 26, score: 15, look: { body: 'ghost', r: 26, color: 'enemy2', eyes: 1, eyeStyle: 'dot', mouth: 'o' } },
  ],
  waveLength: 20, spawnEvery: 1.6, coinEvery: 1.2,
  sounds: {
    coin: 'coin', hit: 'hit', hurt: 'hurt', dash: 'dash', pop: ['explosion', 0.35, 9], levelup: 'levelup', lose: 'lose',
    hover: 'hover', confirm: 'confirm', back: 'back', tick: 'tick',
  },
};
window.DATA.decor = Art.scatter(42, 40, 40, 1840, 1000, 40, ['tuft', 'pebble', 'flower', 'sparkle'], 90);

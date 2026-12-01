/*
 * core.js — palette, tuning constants, rarities, boons, modes, sound table, achievements, secrets.
 * All numbers the rest of the game reads live here (or in the other data files).
 */
window.DATA = window.DATA || {};
(function () {
  'use strict';
  const D = window.DATA;

  D.title = 'VESPERMOURN';
  D.tagline = 'The city is dreaming. You are the only one awake.';
  D.saveVersion = 4;

  D.palette = {
    ink: '#060405',
    paper: '#f4ecdc',
    bg0: '#0b0708',
    bg1: '#140d0f',
    bg2: '#211418',
    player: '#ece3d0',
    ally: '#9fb0dd',
    enemy: '#b8283e',
    enemy2: '#8f63c9',
    danger: '#ff2f6a',
    pickup: '#ffd15c',
    gold: '#ff9c30',
    heal: '#93dda6',
    ui: '#120a0d',
    uiLight: '#33202a',
    text: '#f2ebdd',
    common: '#b5ada0',
    rare: '#58a6f0',
    epic: '#b45cf0',
    legendary: '#ffb02e',
    // world tints (data, not roles)
    stone: '#2a2227',
    stoneLit: '#3a2f36',
    bone: '#c6b9a2',
    blood: '#6b1020',
    rune: '#e0395e',
    water: '#1b2b33',
    ember: '#ff7a3c',
    thorn: '#33322a',
    voidc: '#1a1220',
  };

  D.config = {
    world: { w: 3200, h: 2200 },
    player: {
      hp: 100, r: 28, speed: 470, accel: 0.045, decel: 0.04,
      dashTime: 0.16, dashMult: 3.2, dashCd: 2.2, dashInv: 0.32,
      inv: 1.0, pickup: 120, regen: 0,
    },
    wave: { length: 55, bossEvery: 10, eliteBonus: 0 },
    xp: { base: 8, growth: 6, exp: 1.28 },
    scaling: {
      hp: 0.155, hp2: 0.0015, endlessMult: 1.055, endlessFrom: 120,
      dmg: 0.025, dmgCap: 9, projDmg: 0.85, speed: 0.005, speedCap: 0.30,
      spawnBase: 0.75, spawnDecay: 0.987, spawnMin: 0.14,
      aliveBase: 12, alivePerWave: 0.55, aliveCap: 85,
      eliteBase: 0.012, elitePerWave: 0.0022, eliteCap: 0.30,
    },
    shop: { offers: 4, rerollBase: 6, rerollStep: 4, healCost: 10, healAmt: 2, maxRerolls: 12 },
    prices: { common: 18, rare: 28, epic: 42, legendary: 62, weapon: 20, weaponRare: 32, weaponEpic: 48 },
    caps: { crit: 0.85, dodge: 0.6, lifesteal: 0.25, attackSpeed: 2.4, area: 1.6, xpGain: 3, goldGain: 3 },
    meta: { cinderPerScore: 0.02, cinderPerChapter: 6, cinderPerWin: 40, reflect: 0.35 },
    slots: { base: 6, max: 8 },
    maxLevel: 200,
  };

  D.rarities = {
    common: { name: 'Common', color: 'common', weight: 58, mult: 1 },
    rare: { name: 'Rare', color: 'rare', weight: 26, mult: 1.45 },
    epic: { name: 'Epic', color: 'epic', weight: 12, mult: 2.0 },
    legendary: { name: 'Legendary', color: 'legendary', weight: 4, mult: 2.8 },
  };
  D.rarityOrder = ['common', 'rare', 'epic', 'legendary'];

  D.modes = [
    { id: 'campaign', name: 'The Waking', sub: '12 layers · 120 waves', desc: 'Descend twelve layers of the city\u2019s dream to the one who will not wake. Death ends the run; every layer you reach becomes a checkpoint.', unlock: null },
    { id: 'endless', name: 'Endless Sleep', sub: 'No last layer', desc: 'The dream folds back on itself. Every 10th wave sends a nightmare. How deep can you go?', unlock: null },
    { id: 'penitence', name: 'Nightmare', sub: 'Hard mode', desc: 'The dream fights back: +35% health, 25% harder hits, scarcer gold, double score. Unlocked by reaching Layer 4.', unlock: 'chapter4' },
  ];

  // ---------------------------------------------------------------- level-up boons
  // mods are additive; see systems/stats.js for how they combine.
  D.boons = [
    { id: 'vitality', name: 'Vitality', rarity: 'common', icon: 'heart', tint: 'heal', desc: '+18 max health, heal 18', mods: { maxHp: 18, healNow: 18 } },
    { id: 'sinew', name: 'Sinew', rarity: 'common', icon: 'claw', tint: 'enemy', desc: '+7% damage', mods: { damage: 0.07 } },
    { id: 'haste', name: 'Haste', rarity: 'common', icon: 'bolt', tint: 'pickup', desc: '+9% attack speed', mods: { attackSpeed: 0.09 } },
    { id: 'keen', name: 'Keen Eye', rarity: 'common', icon: 'eye', tint: 'ally', desc: '+5% crit chance', mods: { crit: 0.05 } },
    { id: 'cruelty', name: 'Cruelty', rarity: 'common', icon: 'claw', tint: 'danger', desc: '+16% crit damage', mods: { critMult: 0.16 } },
    { id: 'iron', name: 'Iron Skin', rarity: 'common', icon: 'shield', tint: 'common', desc: '+3 armor', mods: { armor: 3 } },
    { id: 'fleet', name: 'Fleet Step', rarity: 'common', icon: 'boot', tint: 'heal', desc: '+6% move speed', mods: { speed: 0.06 } },
    { id: 'greed', name: 'Greed', rarity: 'common', icon: 'coin', tint: 'gold', desc: '+16% gold found', mods: { goldGain: 0.16 } },
    { id: 'hunger', name: 'Hunger', rarity: 'common', icon: 'orb', tint: 'epic', desc: '+13% soul gain', mods: { xpGain: 0.13 } },
    { id: 'reach', name: 'Long Reach', rarity: 'common', icon: 'magnet', tint: 'rare', desc: '+55 pickup range', mods: { pickup: 55 } },
    { id: 'vigor', name: 'Vigor', rarity: 'rare', icon: 'leaf', tint: 'heal', desc: '+0.7 health per second', mods: { regen: 0.7 } },
    { id: 'bloodthirst', name: 'Bloodthirst', rarity: 'rare', icon: 'drop', tint: 'enemy', desc: '+2.5% lifesteal', mods: { lifesteal: 0.025 } },
    { id: 'spikes', name: 'Bone Spikes', rarity: 'rare', icon: 'star', tint: 'paper', desc: '+9 thorns damage', mods: { thorns: 9 } },
    { id: 'evasion', name: 'Evasion', rarity: 'rare', icon: 'wing', tint: 'ally', desc: '+5% dodge', mods: { dodge: 0.05 } },
    { id: 'area', name: 'Broad Rite', rarity: 'rare', icon: 'target', tint: 'rune', desc: '+10% area of effect', mods: { area: 0.10 } },
    { id: 'pierce', name: 'Piercing', rarity: 'rare', icon: 'crosshair', tint: 'paper', desc: '+1 projectile pierce', mods: { pierce: 1 } },
    { id: 'volatile', name: 'Volatile', rarity: 'rare', icon: 'bomb', tint: 'danger', desc: 'Slain enemies explode for 10', mods: { explode: 10 } },
    { id: 'fortune', name: 'Fortune', rarity: 'rare', icon: 'clover', tint: 'heal', desc: '+1 luck (better offers)', mods: { luck: 1 } },
    { id: 'might', name: 'Might', rarity: 'epic', icon: 'crown', tint: 'legendary', desc: '+14 max health and +5% damage', mods: { maxHp: 14, healNow: 14, damage: 0.05 } },
    { id: 'precision', name: 'Precision', rarity: 'epic', icon: 'crosshair', tint: 'rare', desc: '+3% crit and +12% crit damage', mods: { crit: 0.03, critMult: 0.12 } },
    { id: 'swiftness', name: 'Swiftness', rarity: 'epic', icon: 'wing', tint: 'pickup', desc: '+5% speed and +6% attack speed', mods: { speed: 0.05, attackSpeed: 0.06 } },
    { id: 'secondwind', name: 'Second Wind', rarity: 'legendary', icon: 'sun', tint: 'heal', desc: 'Revive once at 50% health', mods: { revives: 1 } },
    { id: 'arsenal', name: 'Wider Arsenal', rarity: 'legendary', icon: 'bag', tint: 'legendary', desc: '+1 weapon slot', mods: { slots: 1 } },
    { id: 'censer', name: "Censer's Grace", rarity: 'epic', icon: 'flame', tint: 'ember', desc: '+8% damage and +8% attack speed', mods: { damage: 0.08, attackSpeed: 0.08 } },
  ];

  // ---------------------------------------------------------------- sound table (>= 35 voices)
  D.sounds = {
    ui_hover: 'hover', ui_confirm: 'confirm', ui_back: 'back', ui_open: 'open', ui_close: 'close',
    ui_deny: 'error', ui_buy: 'buy', ui_merge: ['powerup', 0.3, 4], ui_unlock: ['levelup', 0.2, 8], ui_tick: 'tick',
    dash: 'dash', hurt: 'hurt', death: 'death', lowhp: ['warning', 0.3, 3], heal: 'heal',
    levelup: ['levelup', 0.15, 2], pickup_xp: ['pickup', 0.2, 5], pickup_gold: ['coin', 0.25, 3], pickup_heart: ['heal', 0.2, 7],
    melee_swing: ['whoosh', 0.3, 4], melee_hit: ['hit', 0.2, 2], bolt_fire: ['shoot', 0.3, 6], bolt_hit: ['hit', 0.35, 9],
    heavy_hit: ['thud', 0.25, 4], crit: 'crit', explosion: ['explosion', 0.25, 3], beam: ['laser', 0.3, 5],
    chain: ['zap', 0.3, 6], orbit: ['tick', 0.4, 2], aura: ['magic', 0.35, 8], nova: ['shield', 0.3, 5],
    mine: ['spawn', 0.4, 6], summon: ['magic', 0.4, 3], boomerang: ['whoosh', 0.4, 7], lob: ['whoosh', 0.25, 2],
    enemy_die: ['death', 0.35, 11], elite_die: ['death', 0.5, 6], boss_hit: ['crit', 0.2, 3],
    wave_start: ['spawn', 0.2, 9], wave_clear: ['win', 0.25, 4],
    boss_roar: { layers: [{ wave: 'sawtooth', freq: 78, freqEnd: 44, attack: 0.06, decay: 1.1, vol: 0.24, vibrato: { rate: 6, depth: 45 }, filter: { type: 'lowpass', freq: 820 } }, { wave: 'noise', freq: 520, filter: { type: 'lowpass', freq: 640, freqEnd: 180 }, attack: 0.04, decay: 0.95, vol: 0.14 }] },
    boss_slam: ['explosion', 0.35, 7], boss_beam: ['laser', 0.4, 2],
    boss_spawn: { layers: [{ wave: 'sawtooth', freq: 62, freqEnd: 38, attack: 0.1, decay: 1.4, vol: 0.22, vibrato: { rate: 5, depth: 50 }, filter: { type: 'lowpass', freq: 700 } }, { wave: 'noise', freq: 420, filter: { type: 'lowpass', freq: 520, freqEnd: 140 }, attack: 0.08, decay: 1.2, vol: 0.2 }] },
    secret: ['magic', 0.2, 12], shrine: ['heal', 0.3, 3],
    victory: ['win', 0.15, 1], defeat: ['lose', 0.2, 1], achievement: ['levelup', 0.25, 11],
  };

  // ---------------------------------------------------------------- achievements
  // type + n; checked by Meta.checkAchievements in systems/run.js and at run end.
  D.achievements = [
    { id: 'first_blood', name: 'First Blood', desc: 'Slay 1 enemy.', type: 'kills', n: 1, cinders: 3 },
    { id: 'hundred', name: 'Hundredfold', desc: 'Slay 100 enemies in total.', type: 'kills', n: 100, cinders: 5 },
    { id: 'thousand', name: 'Thousand Cuts', desc: 'Slay 1,000 enemies in total.', type: 'kills', n: 1000, cinders: 10 },
    { id: 'tenthousand', name: 'Grave Tide', desc: 'Slay 10,000 enemies in total.', type: 'kills', n: 10000, cinders: 25 },
    { id: 'wave10', name: 'First Layer', desc: 'Reach wave 10.', type: 'wave', n: 10, cinders: 4 },
    { id: 'wave25', name: 'Deeper Sleep', desc: 'Reach wave 25.', type: 'wave', n: 25, cinders: 8 },
    { id: 'wave50', name: 'Past the Ossuary', desc: 'Reach wave 50.', type: 'wave', n: 50, cinders: 15 },
    { id: 'chapter1', name: 'Out of the Shallows', desc: 'Clear Layer 1.', type: 'chapter', n: 1, cinders: 8 },
    { id: 'chapter4', name: 'Abbot Unmade', desc: 'Clear Layer 4.', type: 'chapter', n: 4, cinders: 12 },
    { id: 'chapter8', name: 'Tyrant Broken', desc: 'Clear Layer 8.', type: 'chapter', n: 8, cinders: 20 },
    { id: 'campaign', name: 'Wide Awake', desc: 'Complete the campaign.', type: 'win', n: 1, cinders: 40 },
    { id: 'level10', name: 'Anointed', desc: 'Reach level 10 in one run.', type: 'level', n: 10, cinders: 4 },
    { id: 'level20', name: 'Choir of One', desc: 'Reach level 20 in one run.', type: 'level', n: 20, cinders: 8 },
    { id: 'level30', name: 'Lucid', desc: 'Reach level 30 in one run.', type: 'level', n: 30, cinders: 14 },
    { id: 'gold500', name: 'Grave Robber', desc: 'Hold 500 gold at once.', type: 'gold', n: 500, cinders: 6 },
    { id: 'items15', name: 'Reliquary', desc: 'Hold 15 items in one run.', type: 'items', n: 15, cinders: 8 },
    { id: 'weapons6', name: 'Full Choir', desc: 'Fill every weapon slot.', type: 'weapons', n: 6, cinders: 6 },
    { id: 'legendary', name: 'Touched by the Dream', desc: 'Hold a legendary relic.', type: 'legendary', n: 1, cinders: 6 },
    { id: 'merge4', name: 'Fourth Rite', desc: 'Merge a weapon to tier 4.', type: 'merge', n: 4, cinders: 10 },
    { id: 'boss1', name: 'Nightmare Slain', desc: 'Defeat a boss.', type: 'boss', n: 1, cinders: 6 },
    { id: 'boss10', name: 'Bestiary of the Deep', desc: 'Defeat 10 bosses in total.', type: 'boss', n: 10, cinders: 15 },
    { id: 'bossrun3', name: 'Walls Come Down', desc: 'Defeat 3 bosses in one run.', type: 'bossRun', n: 3, cinders: 12 },
    { id: 'elite25', name: 'Bone Collector', desc: 'Slay 25 elites in total.', type: 'elite', n: 25, cinders: 10 },
    { id: 'endless10', name: 'No Last Wave', desc: 'Reach Endless wave 10.', type: 'endless', n: 10, cinders: 5 },
    { id: 'endless30', name: 'Deeper', desc: 'Reach Endless wave 30.', type: 'endless', n: 30, cinders: 12 },
    { id: 'endless60', name: 'The Rite Unending', desc: 'Reach Endless wave 60.', type: 'endless', n: 60, cinders: 25 },
    { id: 'chars4', name: 'Congregation', desc: 'Unlock 4 characters.', type: 'chars', n: 4, cinders: 8 },
    { id: 'chars8', name: 'Full Pew', desc: 'Unlock 8 characters.', type: 'chars', n: 8, cinders: 14 },
    { id: 'chars12', name: 'Every Mask', desc: 'Unlock all 12 characters.', type: 'chars', n: 12, cinders: 30 },
    { id: 'nohit', name: 'Untouched', desc: 'Clear a wave without taking damage.', type: 'nohitWave', n: 1, cinders: 5 },
    { id: 'nohit5', name: 'Ghost in the Dream', desc: 'Clear 5 waves in one run without damage.', type: 'nohit5', n: 5, cinders: 14 },
    { id: 'earned2000', name: 'Golden Ossuary', desc: 'Earn 2,000 gold in total.', type: 'earnedGold', n: 2000, cinders: 8 },
    { id: 'buys20', name: 'Patron of the Rite', desc: 'Buy 20 shop offers in total.', type: 'buys', n: 20, cinders: 8 },
    { id: 'rerolls10', name: 'Fickle', desc: 'Reroll the shop 10 times.', type: 'rerolls', n: 10, cinders: 6 },
    { id: 'secret1', name: 'Whisper Found', desc: 'Discover a secret.', type: 'secret', n: 1, cinders: 10 },
    { id: 'secret5', name: 'All Secrets', desc: 'Discover all 5 secrets.', type: 'secret', n: 5, cinders: 30 },
    { id: 'charwins3', name: 'Threefold Canon', desc: 'Win with 3 different characters.', type: 'charWins', n: 3, cinders: 25 },
    { id: 'deaths10', name: 'Ten Wakes', desc: 'Die 10 times.', type: 'deaths', n: 10, cinders: 5 },
    { id: 'score10k', name: 'Legend of the Nave', desc: 'Score 10,000 in one run.', type: 'score', n: 10000, cinders: 12 },
    { id: 'pen1', name: 'Night Terror', desc: 'Clear Layer 1 on Nightmare.', type: 'penClear', n: 1, cinders: 15 },
    { id: 'cinders100', name: 'Cinder Keeper', desc: 'Earn 100 cinders in total.', type: 'cinders', n: 100, cinders: 10 },
    { id: 'play60', name: 'Long Night', desc: 'Play for 60 minutes.', type: 'playTime', n: 3600, cinders: 10 },
  ];

  // ---------------------------------------------------------------- secrets
  D.secrets = [
    { id: 'whispering_rune', name: 'The Whispering Rune', hint: 'In the Ashen Nave, something under the floor is still whispering. Stand on it.', desc: 'You listened until the stone answered. A free legendary relic.' },
    { id: 'unlit', name: 'The Unlit', hint: 'In the Cinder Cloister, three braziers still burn. Put them out.', desc: 'You snuffed the cloister and the dream noticed you.' },
    { id: 'black_candle', name: 'The Black Candle', hint: 'In the Endless Sleep, past wave 20, the dark sometimes offers a bargain.', desc: 'You took the black candle. +60% damage, but every wound is deeper.' },
    { id: 'ninth_bell', name: 'The Ninth Bell', hint: 'In the Ossuary Warrens an altar waits. Strike it with a bell.', desc: 'The ninth bell rang, though there are only eight. +1 shop reroll, always.' },
    { id: 'hollow_crown', name: 'The Dreamer\u2019s Face', hint: 'Win the campaign as the Hollow King.', desc: 'You saw the face behind the dream. It was your own.' },
  ];

  // ---------------------------------------------------------------- enemies that drop / summon
  D.roleColors = { chase: 'enemy', charger: 'enemy', shooter: 'enemy2', spreader: 'enemy2', orbiter: 'enemy2', spinner: 'enemy2', splitter: 'enemy', exploder: 'danger', summoner: 'enemy2', shielder: 'ally', teleporter: 'enemy2', weaver: 'enemy', burrower: 'enemy', healer: 'heal', tank: 'enemy', swarm: 'enemy', sniper: 'danger', turret: 'enemy2', leaper: 'enemy', drainer: 'enemy', caster: 'enemy2' };
})();

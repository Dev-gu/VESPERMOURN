/*
 * weapons.js — 30 relic weapons. Kinds are implemented in systems/bullets.js.
 * dmg/cd are tier-1 values; merging (2 identical, same tier) raises tier: dmg x1.6, cd x0.94.
 */
window.DATA = window.DATA || {};
(function () {
  'use strict';
  const D = window.DATA;
  const W = (o) => o;

  D.weaponTier = { dmg: 1.6, cd: 0.94, max: 4 };

  D.weapons = [
    // ---------------------------------------------------------------- melee arcs
    W({ id: 'graveblade', name: 'Graveblade', kind: 'melee', tags: ['thorn'], dmg: 16, cd: 0.80, range: 122, arc: 1.7, knock: 260, rarity: 'common', icon: 'sword', tint: 'paper', desc: 'A quick arc of grave-iron. 16 damage.' }),
    W({ id: 'ossuary_cleaver', name: 'Ossuary Cleaver', kind: 'melee', tags: ['bone'], dmg: 34, cd: 1.35, range: 146, arc: 2.2, knock: 420, rarity: 'rare', icon: 'axe', tint: 'enemy', desc: 'A wide, slow cleave. 34 damage.' }),
    W({ id: 'scythe_of_ash', name: 'Scythe of Ash', kind: 'melee', tags: ['ash'], dmg: 24, cd: 1.02, range: 158, arc: 1.9, knock: 300, rarity: 'rare', icon: 'claw', tint: 'enemy2', desc: 'Long harvest arc. 24 damage.' }),
    W({ id: 'censer_chain', name: 'Censer Chain', kind: 'melee', tags: ['ash', 'bell'], dmg: 13, cd: 0.68, range: 128, arc: 1.5, knock: 200, rarity: 'common', icon: 'flame', tint: 'ember', desc: 'A burning censer on a chain. 13 damage.' }),
    W({ id: 'thorn_whip', name: 'Thorn Whip', kind: 'melee', tags: ['thorn'], dmg: 10, cd: 0.44, range: 196, arc: 0.9, knock: 120, rarity: 'common', icon: 'feather', tint: 'heal', desc: 'Fast, narrow, far. 10 damage.' }),
    W({ id: 'maw_hammer', name: 'Maw Hammer', kind: 'melee', tags: ['iron'], dmg: 52, cd: 1.72, range: 154, arc: 2.6, knock: 620, rarity: 'epic', icon: 'hammer', tint: 'danger', desc: 'A crushing sweep. 52 damage, huge knockback.' }),
    // ---------------------------------------------------------------- bolts
    W({ id: 'bone_crossbow', name: 'Bone Crossbow', kind: 'bolt', tags: ['bone'], dmg: 28, cd: 0.95, speed: 980, pierce: 1, life: 1.1, rarity: 'common', icon: 'bow', tint: 'paper', desc: 'Piercing bone bolt. 28 damage.' }),
    W({ id: 'nail_spitter', name: 'Nail Spitter', kind: 'bolt', tags: ['iron'], dmg: 7, cd: 0.22, speed: 1150, pierce: 0, life: 0.9, rarity: 'common', icon: 'plus', tint: 'common', desc: 'A hail of iron nails. 7 damage.' }),
    W({ id: 'sanguine_thorn', name: 'Sanguine Thorn', kind: 'bolt', tags: ['blood', 'thorn'], dmg: 22, cd: 0.88, speed: 900, pierce: 0, life: 1.1, lifesteal: 0.06, rarity: 'rare', icon: 'drop', tint: 'enemy', desc: '22 damage, heals 6% of the hit.' }),
    W({ id: 'mirror_shard', name: 'Mirror Shard', kind: 'boomerang', tags: ['moon'], dmg: 18, cd: 1.0, speed: 780, travel: 420, pierce: 99, rarity: 'rare', icon: 'gem', tint: 'rare', desc: 'Flies out and returns. 18 damage.' }),
    // ---------------------------------------------------------------- spreads
    W({ id: 'bone_storm', name: 'Bone Storm', kind: 'spread', tags: ['bone'], dmg: 12, cd: 1.05, count: 5, spread: 0.85, speed: 820, life: 0.9, rarity: 'rare', icon: 'star', tint: 'paper', desc: 'Five splinters in a fan. 12 each.' }),
    W({ id: 'thorn_volley', name: 'Thorn Volley', kind: 'spread', tags: ['thorn'], dmg: 9, cd: 0.78, count: 3, spread: 0.5, speed: 900, life: 0.9, rarity: 'common', icon: 'feather', tint: 'heal', desc: 'Three thorns. 9 each.' }),
    // ---------------------------------------------------------------- orbits
    W({ id: 'flail_of_woe', name: 'Flail of Woe', kind: 'orbit', tags: ['iron'], dmg: 18, cd: 0.42, radius: 100, count: 1, size: 20, rarity: 'common', icon: 'hammer', tint: 'gold', desc: 'A heavy orb circling you. 18 damage.' }),
    W({ id: 'iron_rosary', name: 'Iron Rosary', kind: 'orbit', tags: ['iron', 'bell'], dmg: 10, cd: 0.30, radius: 82, count: 3, size: 12, rarity: 'rare', icon: 'orb', tint: 'common', desc: 'Three beads orbit you. 10 each.' }),
    W({ id: 'mournful_orb', name: 'Mournful Orb', kind: 'orbit', tags: ['moon'], dmg: 24, cd: 0.45, radius: 124, count: 2, size: 22, rarity: 'epic', icon: 'orb', tint: 'epic', desc: 'Two grave-lights circle wide. 24 each.' }),
    // ---------------------------------------------------------------- auras
    W({ id: 'requiem_bell', name: 'Requiem Bell', kind: 'aura', tags: ['bell'], dmg: 19, cd: 1.55, radius: 200, rarity: 'common', icon: 'music', tint: 'pickup', desc: 'A tolling wave. 19 damage around you.' }),
    W({ id: 'grave_ward', name: 'Grave Ward', kind: 'aura', tags: ['moon', 'bone'], dmg: 10, cd: 0.85, radius: 150, rarity: 'common', icon: 'shield', tint: 'ally', desc: 'A cold ward pulses. 10 damage.' }),
    W({ id: 'sanguine_rites', name: 'Sanguine Rites', kind: 'aura', tags: ['blood'], dmg: 16, cd: 1.15, radius: 132, lifesteal: 0.05, rarity: 'rare', icon: 'heart', tint: 'enemy', desc: 'Blood rite: 16 damage, 5% lifesteal.' }),
    // ---------------------------------------------------------------- chains
    W({ id: 'hex_bolt', name: 'Hex Bolt', kind: 'chain', tags: ['moon', 'eye'], dmg: 19, cd: 1.15, jumps: 3, chainRange: 280, rarity: 'rare', icon: 'bolt', tint: 'enemy2', desc: 'Leaps between 3 foes. 19 damage.' }),
    // ---------------------------------------------------------------- lobs
    W({ id: 'ash_censer', name: 'Ash Censer', kind: 'lob', tags: ['ash'], dmg: 26, cd: 1.45, blast: 120, delay: 0.52, rarity: 'common', icon: 'bomb', tint: 'ember', desc: 'Lobbed ash. 26 damage in a 120 radius.' }),
    W({ id: 'ember_sigil', name: 'Ember Sigil', kind: 'lob', tags: ['ash', 'eye'], dmg: 17, cd: 1.05, blast: 96, delay: 0.42, rarity: 'common', icon: 'flame', tint: 'danger', desc: 'A burning sigil. 17 damage in a 96 radius.' }),
    W({ id: 'reliquary_cannon', name: 'Reliquary Cannon', kind: 'lob', tags: ['iron', 'bone'], dmg: 46, cd: 1.95, blast: 138, delay: 0.62, rarity: 'epic', icon: 'crown', tint: 'gold', desc: 'A relic mortar. 46 damage in a 138 radius.' }),
    // ---------------------------------------------------------------- beams
    W({ id: 'woe_lance', name: 'Woe Lance', kind: 'beam', tags: ['eye'], dmg: 44, cd: 1.55, length: 540, width: 46, rarity: 'rare', icon: 'bolt', tint: 'enemy2', desc: 'A piercing lance of grief. 44 damage.' }),
    W({ id: 'lantern_beam', name: 'Lantern Beam', kind: 'beam', tags: ['ash', 'eye'], dmg: 24, cd: 1.15, length: 640, width: 34, rarity: 'common', icon: 'sun', tint: 'pickup', desc: 'A long thin light. 24 damage.' }),
    W({ id: 'final_vigil', name: 'Final Light', kind: 'beam', tags: ['moon', 'bell'], dmg: 32, cd: 0.92, length: 700, width: 42, rarity: 'legendary', icon: 'crown', tint: 'legendary', desc: 'The last light. 32 piercing damage.' }),
    // ---------------------------------------------------------------- novas & mines
    W({ id: 'chime_of_dread', name: 'Chime of Dread', kind: 'nova', tags: ['bell'], dmg: 15, cd: 1.75, blast: 270, rarity: 'common', icon: 'music', tint: 'pickup', desc: 'A ring of sound. 15 damage outward.' }),
    W({ id: 'nail_ring', name: 'Nail Ring', kind: 'nova', tags: ['iron'], dmg: 11, cd: 1.3, blast: 210, rarity: 'common', icon: 'crosshair', tint: 'common', desc: 'A ring of nails. 11 damage outward.' }),
    W({ id: 'ossuary_mine', name: 'Ossuary Mine', kind: 'mine', tags: ['bone', 'iron'], dmg: 38, cd: 1.75, blast: 108, rarity: 'common', icon: 'bomb', tint: 'common', desc: 'Drops a bone mine. 38 damage.' }),
    // ---------------------------------------------------------------- summons
    W({ id: 'soul_lantern', name: 'Soul Lantern', kind: 'summon', tags: ['ash', 'moon'], dmg: 11, cd: 0.95, speed: 760, rarity: 'rare', icon: 'flame', tint: 'ally', desc: 'A bound soul fires for you. 11 damage.' }),
    W({ id: 'wraith_call', name: 'Wraith Call', kind: 'summon', tags: ['moon', 'bone'], dmg: 16, cd: 1.35, speed: 700, rarity: 'epic', icon: 'ghost', tint: 'enemy2', desc: 'A wraith fires grave-bolts. 16 damage.' }),
  ];

  D.weaponById = {};
  D.weapons.forEach(w => { D.weaponById[w.id] = w; });
})();

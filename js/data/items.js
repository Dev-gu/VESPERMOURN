/*
 * items.js — 100 relics. mods are additive; stats.js combines them with boons, character and meta.
 * tags drive set bonuses (see DATA.tagSets in this file).
 */
window.DATA = window.DATA || {};
(function () {
  'use strict';
  const D = window.DATA;
  const L = [];
  function it(id, name, rarity, tags, mods, desc, icon, tint) { L.push({ id, name, rarity, tags, mods, desc, icon, tint }); }

  // ---------------------------------------------------------------- common (40)
  it('bone_charm', 'Bone Charm', 'common', ['bone'], { maxHp: 10 }, '+10 max health', 'skull', 'paper');
  it('sinew_knot', 'Sinew Knot', 'common', ['blood'], { damage: 0.06 }, '+6% damage', 'claw', 'enemy');
  it('quick_stitch', 'Quick Stitch', 'common', ['bone'], { attackSpeed: 0.07 }, '+7% attack speed', 'gear', 'paper');
  it('keen_lens', 'Keen Lens', 'common', ['eye'], { crit: 0.04 }, '+4% crit chance', 'eye', 'ally');
  it('iron_ring', 'Iron Ring', 'common', ['iron'], { armor: 2 }, '+2 armor', 'orb', 'common');
  it('grave_dust', 'Grave Dust', 'common', ['ash'], { speed: 0.05 }, '+5% move speed', 'hourglass', 'ash');
  it('coin_eye', 'Coin Eye', 'common', ['eye'], { goldGain: 0.12 }, '+12% gold found', 'coin', 'gold');
  it('soul_siphon', 'Soul Siphon', 'common', ['moon'], { xpGain: 0.10 }, '+10% soul gain', 'orb', 'epic');
  it('long_finger', 'Long Finger', 'common', ['bone'], { pickup: 45 }, '+45 pickup range', 'claw', 'paper');
  it('tallow_candle', 'Tallow Candle', 'common', ['ash'], { regen: 0.5 }, '+0.5 health per second', 'flame', 'ember');
  it('thorn_ring', 'Thorn Ring', 'common', ['thorn'], { thorns: 6 }, '+6 thorns damage', 'star', 'thorn');
  it('moth_cloak', 'Moth Cloak', 'common', ['moon'], { dodge: 0.03 }, '+3% dodge', 'wing', 'moon');
  it('wide_censer', 'Wide Censer', 'common', ['ash'], { area: 0.07 }, '+7% area of effect', 'target', 'ash');
  it('flint_tip', 'Flint Tip', 'common', ['iron'], { pierce: 1 }, '+1 projectile pierce', 'crosshair', 'common');
  it('powder_knot', 'Powder Knot', 'common', ['ash'], { projSpeed: 0.12 }, '+12% projectile speed', 'bolt', 'ash');
  it('lucky_knuckle', 'Lucky Knuckle', 'common', ['moon'], { luck: 1 }, '+1 luck', 'dice', 'moon');
  it('vial_blood', 'Vial of Blood', 'common', ['blood'], { lifesteal: 0.02 }, '+2% lifesteal', 'drop', 'enemy');
  it('ash_pouch', 'Ash Pouch', 'common', ['ash'], { flatGold: 2 }, '+2 gold per kill', 'bag', 'gold');
  it('prayer_bead', 'Prayer Bead', 'common', ['bell'], { maxHp: 12 }, '+12 max health', 'orb', 'bell');
  it('rusted_nail', 'Rusted Nail', 'common', ['iron'], { damage: 0.05 }, '+5% damage', 'plus', 'common');
  it('chipped_fang', 'Chipped Fang', 'common', ['thorn'], { critMult: 0.12 }, '+12% crit damage', 'claw', 'thorn');
  it('grave_bell', 'Grave Bell', 'common', ['bell'], { attackSpeed: 0.05 }, '+5% attack speed', 'music', 'bell');
  it('wax_seal', 'Wax Seal', 'common', ['moon'], { goldGain: 0.08 }, '+8% gold found', 'scroll', 'moon');
  it('cold_iron', 'Cold Iron', 'common', ['iron'], { armor: 3, speed: -0.02 }, '+3 armor, -2% speed', 'shield', 'iron');
  it('bone_die', 'Bone Die', 'common', ['bone'], { luck: 1, maxHp: 5 }, '+1 luck, +5 health', 'dice', 'bone');
  it('thin_veil', 'Thin Veil', 'common', ['moon'], { xpGain: 0.05, dodge: 0.02 }, '+5% soul, +2% dodge', 'wing', 'moon');
  it('ember_wick', 'Ember Wick', 'common', ['ash'], { damage: 0.04 }, '+4% damage', 'flame', 'ember');
  it('ivory_comb', 'Ivory Comb', 'common', ['bone'], { pickup: 30 }, '+30 pickup range', 'skull', 'bone');
  it('black_salt', 'Black Salt', 'common', ['thorn'], { pierce: 1 }, '+1 projectile pierce', 'potion', 'thorn');
  it('chapel_tithe', 'Chapel Tithe', 'common', ['bell'], { goldGain: 0.10, maxHp: 5 }, '+10% gold, +5 health', 'coin', 'gold');
  it('blood_penny', 'Blood Penny', 'common', ['blood'], { flatGold: 2 }, '+2 gold per kill', 'coin', 'enemy');
  it('moss_heart', 'Moss Heart', 'common', ['thorn'], { regen: 0.4 }, '+0.4 health per second', 'heart', 'heal');
  it('cracked_mirror', 'Cracked Mirror', 'common', ['moon'], { area: 0.04 }, '+4% area of effect', 'gem', 'moon');
  it('iron_spur', 'Iron Spur', 'common', ['iron'], { thorns: 4 }, '+4 thorns damage', 'claw', 'iron');
  it('choir_scrap', 'Choir Scrap', 'common', ['bell'], { attackSpeed: 0.03, damage: 0.03 }, '+3% attack, +3% damage', 'scroll', 'bell');
  it('pale_thread', 'Pale Thread', 'common', ['moon'], { speed: 0.06 }, '+6% move speed', 'feather', 'moon');
  it('ossuary_dust', 'Ossuary Dust', 'common', ['bone'], { xpGain: 0.06 }, '+6% soul gain', 'hourglass', 'bone');
  it('salt_circle', 'Salt Circle', 'common', ['ash'], { dodge: 0.02 }, '+2% dodge', 'target', 'ash');
  it('nail_bundle', 'Nail Bundle', 'common', ['iron'], { pierce: 2 }, '+2 projectile pierce', 'plus', 'iron');
  it('grey_host', 'Grey Host', 'common', ['bone'], { maxHp: 8, armor: 1 }, '+8 health, +1 armor', 'mushroom', 'bone');

  // ---------------------------------------------------------------- rare (28)
  it('bloodbound_heart', 'Bloodbound Heart', 'rare', ['blood'], { maxHp: 18, lifesteal: 0.02 }, '+18 health, +2% lifesteal', 'heart', 'blood');
  it('grave_iron_plate', 'Grave Iron Plate', 'rare', ['iron'], { armor: 5 }, '+5 armor', 'shield', 'iron');
  it('swift_shroud', 'Swift Shroud', 'rare', ['moon'], { speed: 0.09 }, '+9% move speed', 'wing', 'moon');
  it('hungry_eye', 'Hungry Eye', 'rare', ['eye'], { crit: 0.08 }, '+8% crit chance', 'eye', 'eye');
  it('martyr_palm', 'Martyr Palm', 'rare', ['blood'], { damage: 0.05, critMult: 0.10 }, '+5% damage, +10% crit dmg', 'claw', 'blood');
  it('bell_tongue', 'Bell Tongue', 'rare', ['bell'], { attackSpeed: 0.12 }, '+12% attack speed', 'music', 'bell');
  it('ash_crown', 'Ash Crown', 'rare', ['ash'], { area: 0.10 }, '+10% area of effect', 'crown', 'ash');
  it('bone_lattice', 'Bone Lattice', 'rare', ['bone'], { maxHp: 14, armor: 2 }, '+14 health, +2 armor', 'skull', 'bone');
  it('thorn_mantle', 'Thorn Mantle', 'rare', ['thorn'], { thorns: 12 }, '+12 thorns damage', 'star', 'thorn');
  it('moon_dial', 'Moon Dial', 'rare', ['moon'], { luck: 2 }, '+2 luck', 'clock', 'moon');
  it('soul_prism', 'Soul Prism', 'rare', ['moon'], { xpGain: 0.20 }, '+20% soul gain', 'gem', 'epic');
  it('gilded_rib', 'Gilded Rib', 'rare', ['eye'], { goldGain: 0.22 }, '+22% gold found', 'coin', 'gold');
  it('long_shroud', 'Long Shroud', 'rare', ['moon'], { pickup: 80 }, '+80 pickup range', 'wing', 'moon');
  it('butcher_hook', 'Butcher Hook', 'rare', ['blood'], { damage: 0.10 }, '+10% damage', 'hammer', 'blood');
  it('sexton_key', 'Sexton Key', 'rare', ['bell'], { goldGain: 0.15, luck: 1 }, '+15% gold, +1 luck', 'key', 'bell');
  it('ember_lung', 'Ember Lung', 'rare', ['ash'], { area: 0.08, damage: 0.06 }, '+8% area, +6% damage', 'flame', 'ember');
  it('iron_will', 'Iron Will', 'rare', ['iron'], { armor: 4, damage: 0.05 }, '+4 armor, +5% damage', 'shield', 'iron');
  it('candle_choir', "Candle Choir", 'rare', ['ash'], { regen: 1.0 }, '+1.0 health per second', 'flame', 'ember');
  it('whip_cord', 'Whip Cord', 'rare', ['thorn'], { pierce: 1, projSpeed: 0.08 }, '+1 pierce, +8% projectile speed', 'feather', 'thorn');
  it('carved_eye', 'Carved Eye', 'rare', ['eye'], { crit: 0.06, critMult: 0.12 }, '+6% crit, +12% crit dmg', 'eye', 'eye');
  it('blood_rosary', 'Blood Rosary', 'rare', ['blood'], { maxHp: 15, armor: 1 }, '+15 health, +1 armor', 'orb', 'blood');
  it('gallows_rope', 'Gallows Rope', 'rare', ['thorn'], { damage: 0.07, speed: 0.04 }, '+7% damage, +4% speed', 'scroll', 'thorn');
  it('pale_veil', 'Pale Veil', 'rare', ['moon'], { dodge: 0.04 }, '+4% dodge', 'wing', 'moon');
  it('ossuary_lock', 'Ossuary Lock', 'rare', ['bone'], { maxHp: 10, luck: 1 }, '+10 health, +1 luck', 'lock', 'bone');
  it('ember_bead', 'Ember Bead', 'rare', ['ash'], { attackSpeed: 0.08, area: 0.04 }, '+8% attack, +4% area', 'orb', 'ember');
  it('iron_censer', 'Iron Censer', 'rare', ['iron'], { thorns: 6, armor: 3 }, '+6 thorns, +3 armor', 'bomb', 'iron');
  it('bell_hammer', 'Bell Hammer', 'rare', ['bell'], { damage: 0.15, attackSpeed: -0.05 }, '+15% damage, -5% attack speed', 'hammer', 'bell');
  it('grave_lantern', 'Grave Lantern', 'rare', ['ash'], { pickup: 60, xpGain: 0.10 }, '+60 pickup, +10% soul gain', 'flame', 'ash');

  // ---------------------------------------------------------------- epic (18)
  it('crown_of_thorns', 'Crown of Thorns', 'epic', ['thorn'], { damage: 0.18, maxHp: -10 }, '+18% damage, -10 health', 'crown', 'thorn');
  it('sanguine_chalice', 'Sanguine Chalice', 'epic', ['blood'], { lifesteal: 0.05, maxHp: 12 }, '+5% lifesteal, +12 health', 'potion', 'blood');
  it('abbot_gauntlet', "Abbot's Gauntlet", 'epic', ['iron'], { damage: 0.12, attackSpeed: 0.08 }, '+12% damage, +8% attack', 'claw', 'iron');
  it('requiem_mask', 'Requiem Mask', 'epic', ['bell'], { area: 0.12, luck: 1 }, '+12% area, +1 luck', 'music', 'bell');
  it('marrow_drum', 'Marrow Drum', 'epic', ['bone'], { attackSpeed: 0.20 }, '+20% attack speed', 'music', 'bone');
  it('widow_veil', 'Widow Veil', 'epic', ['moon'], { dodge: 0.08, speed: 0.06 }, '+8% dodge, +6% speed', 'wing', 'moon');
  it('eye_of_the_deep', 'Eye of the Deep', 'epic', ['eye'], { crit: 0.10, critMult: 0.25 }, '+10% crit, +25% crit dmg', 'eye', 'eye');
  it('pyre_heart', 'Pyre Heart', 'epic', ['ash'], { damage: 0.06, area: 0.14, regen: 1.2 }, '+6% dmg, +14% area, +1.2 regen', 'flame', 'ember');
  it('iron_saint', 'Iron Saint', 'epic', ['iron'], { armor: 8, maxHp: 20, speed: -0.08 }, '+8 armor, +20 hp, -8% speed', 'shield', 'iron');
  it('thorn_crown', 'Thorn Crown', 'epic', ['thorn'], { thorns: 20 }, '+20 thorns damage', 'star', 'thorn');
  it('bell_of_ruin', 'Bell of Ruin', 'epic', ['bell'], { damage: 0.18, area: 0.10 }, '+18% damage, +10% area', 'music', 'bell');
  it('hollow_relic', 'Hollow Relic', 'epic', ['moon'], { xpGain: 0.25, goldGain: 0.15 }, '+25% soul, +15% gold', 'scroll', 'moon');
  it('blood_altar', 'Blood Altar', 'epic', ['blood'], { damage: 0.10, lifesteal: 0.03 }, '+10% damage, +3% lifesteal', 'chest', 'blood');
  it('bone_totem', 'Bone Totem', 'epic', ['bone'], { maxHp: 30, damage: 0.06 }, '+30 health, +6% damage', 'skull', 'bone');
  it('ember_skull', 'Ember Skull', 'epic', ['ash'], { damage: 0.12, explode: 15 }, '+12% damage, slain foes explode (15)', 'skull', 'ember');
  it('glass_heart', 'Glass Heart', 'epic', ['eye'], { damage: 0.25, maxHp: -20 }, '+25% damage, -20 health', 'gem', 'eye');
  it('pilgrim_step', 'Pilgrim Step', 'epic', ['moon'], { speed: 0.10, dodge: 0.08 }, '+10% speed, +8% dodge', 'boot', 'moon');
  it('iron_throne', 'Iron Throne', 'epic', ['iron'], { armor: 10, maxHp: 30 }, '+10 armor, +30 health', 'crown', 'iron');

  // ---------------------------------------------------------------- legendary (14)
  it('the_hollow_crown', 'The Hollow Dream', 'legendary', ['moon', 'bell'], { damage: 0.30, luck: 2, xpGain: 0.10 }, '+30% damage, +2 luck, +10% soul', 'crown', 'legendary');
  it('heart_of_the_vigil', 'Heart of the Dream', 'legendary', ['blood'], { maxHp: 50, lifesteal: 0.02, revives: 1 }, '+50 hp, +2% lifesteal, revive once', 'heart', 'blood');
  it('marrowsong', 'Marrowsong', 'legendary', ['bone', 'bell'], { attackSpeed: 0.25, area: 0.15 }, '+25% attack speed, +15% area', 'music', 'bone');
  it('the_unlit_lamp', 'The Unlit Lamp', 'legendary', ['ash', 'eye'], { damage: 0.25, pierce: 1, projSpeed: 0.20 }, '+25% damage, +1 pierce, +20% proj speed', 'flame', 'ash');
  it('crown_of_ashes', 'Crown of Ashes', 'legendary', ['ash'], { area: 0.40, explode: 20 }, '+40% area, slain foes explode (20)', 'crown', 'ember');
  it('the_ninth_bell', 'The Ninth Bell', 'legendary', ['bell'], { attackSpeed: 0.20, slots: 1 }, '+20% attack speed, +1 weapon slot', 'music', 'legendary');
  it('sanguine_choir', 'Sanguine Choir', 'legendary', ['blood', 'bell'], { lifesteal: 0.08, maxHp: 30 }, '+8% lifesteal, +30 health', 'orb', 'blood');
  it('eye_that_watches', 'Eye That Watches', 'legendary', ['eye'], { crit: 0.15, critMult: 0.50, luck: 1 }, '+15% crit, +50% crit dmg, +1 luck', 'eye', 'eye');
  it('thornheart', 'Thornheart', 'legendary', ['thorn'], { thorns: 40, maxHp: 40 }, '+40 thorns, +40 health', 'heart', 'thorn');
  it('iron_reliquary', 'Iron Reliquary', 'legendary', ['iron'], { armor: 12, maxHp: 40, damage: 0.10 }, '+12 armor, +40 hp, +10% damage', 'chest', 'iron');
  it('pale_communion', 'Pale Communion', 'legendary', ['moon'], { damage: 0.15, xpGain: 0.25, speed: 0.15 }, '+15% damage, +25% soul, +15% speed', 'potion', 'moon');
  it('grave_of_saints', 'Grave of Saints', 'legendary', ['bone'], { damage: 0.35, revives: 1 }, '+35% damage, revive once', 'chest', 'bone');
  it('widow_of_ash', 'Widow of Ash', 'legendary', ['ash', 'moon'], { damage: 0.25, area: 0.20, speed: 0.10 }, '+25% dmg, +20% area, +10% speed', 'flame', 'moon');
  it('the_last_vigil', 'The Last Light', 'legendary', ['blood', 'thorn'], { damage: 0.50, attackSpeed: 0.25, maxHp: -20 }, '+50% dmg, +25% attack, -20 health', 'crown', 'blood');

  D.items = L;
  D.itemById = {};
  L.forEach(i => { D.itemById[i.id] = i; });

  // ---------------------------------------------------------------- tag set bonuses
  // Every 4 items sharing a tag grant a bonus; 8 grant a greater one. Shown in the shop/HUD.
  D.tagSets = {
    blood: { name: 'Blood', color: 'blood', at4: { lifesteal: 0.03, damage: 0.06 }, at8: { lifesteal: 0.06, damage: 0.12 }, desc4: '+3% lifesteal, +6% damage', desc8: '+6% lifesteal, +12% damage' },
    bone: { name: 'Bone', color: 'bone', at4: { armor: 3, maxHp: 15 }, at8: { armor: 6, maxHp: 30 }, desc4: '+3 armor, +15 hp', desc8: '+6 armor, +30 hp' },
    ash: { name: 'Ash', color: 'ash', at4: { area: 0.08, attackSpeed: 0.05 }, at8: { area: 0.16, attackSpeed: 0.10 }, desc4: '+8% area, +5% attack', desc8: '+16% area, +10% attack' },
    thorn: { name: 'Thorn', color: 'thorn', at4: { thorns: 10, damage: 0.05 }, at8: { thorns: 20, damage: 0.10 }, desc4: '+10 thorns, +5% damage', desc8: '+20 thorns, +10% damage' },
    eye: { name: 'Eye', color: 'eye', at4: { crit: 0.05, critMult: 0.15 }, at8: { crit: 0.10, critMult: 0.30 }, desc4: '+5% crit, +15% crit dmg', desc8: '+10% crit, +30% crit dmg' },
    bell: { name: 'Bell', color: 'bell', at4: { attackSpeed: 0.08, luck: 1 }, at8: { attackSpeed: 0.16, luck: 2 }, desc4: '+8% attack, +1 luck', desc8: '+16% attack, +2 luck' },
    moon: { name: 'Moon', color: 'moon', at4: { speed: 0.05, xpGain: 0.10 }, at8: { speed: 0.10, xpGain: 0.20 }, desc4: '+5% speed, +10% soul', desc8: '+10% speed, +20% soul' },
    iron: { name: 'Iron', color: 'iron', at4: { armor: 4, thorns: 5 }, at8: { armor: 8, thorns: 10 }, desc4: '+4 armor, +5 thorns', desc8: '+8 armor, +10 thorns' },
  };
})();

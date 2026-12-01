/*
 * stats.js — turns character + boons + items + tag sets + reliquary into one stat block.
 * Everything additive here; percentages are stored as fractions (0.08 = +8%).
 */
(function () {
  'use strict';
  const D = window.DATA;
  const Stats = window.Stats = {};

  const ZERO = {
    maxHp: 0, healNow: 0, regen: 0, damage: 0, attackSpeed: 0, crit: 0, critMult: 0,
    armor: 0, speed: 0, pickup: 0, xpGain: 0, goldGain: 0, lifesteal: 0, thorns: 0,
    dodge: 0, area: 0, pierce: 0, explode: 0, luck: 0, revives: 0, slots: 0,
    projSpeed: 0, flatGold: 0, healOnKill: 0,
  };

  Stats.blank = function () { return Object.assign({}, ZERO); };

  Stats.add = function (dst, mods) {
    if (!mods) return dst;
    for (const k in mods) {
      if (k === 'healNow') continue;
      if (dst[k] == null) dst[k] = 0;
      dst[k] += mods[k];
    }
    return dst;
  };

  /** Raw sum of every source (before caps). */
  Stats.raw = function (run) {
    const cfg = D.config;
    const ch = run.char;
    const r = Stats.blank();
    r.maxHp = ch.hp;
    r.crit = ch.crit || 0.05;
    r.critMult = 1.8;
    r.armor = ch.armor || 0;
    r.speed = (ch.speed || 1) - 1;
    r.pickup = cfg.player.pickup;
    r.regen = cfg.player.regen;
    r.slots = 0;
    Stats.add(r, ch.mods);
    // meta reliquary
    if (run.metaMods) Stats.add(r, run.metaMods);
    // boons
    for (const b of run.boonMods || []) Stats.add(r, b);
    // items
    for (const it of run.items) Stats.add(r, it.mods);
    // tag sets
    const counts = Stats.tagCounts(run);
    for (const tag in counts) {
      const set = D.tagSets[tag];
      if (!set) continue;
      if (counts[tag] >= 8) Stats.add(r, set.at8);
      else if (counts[tag] >= 4) Stats.add(r, set.at4);
    }
    // passive extras
    const p = ch.passive;
    if (p === 'sexton') r.armor += Math.floor((run.level || 1) / 5);
    if (p === 'gravewarden') r.thorns += 14;
    if (p === 'thornbound') { r.lifesteal += 0.04; r.regen += 0.5; }
    if (p === 'light') { r.pickup += 120; r.luck += 2; r.xpGain += 0.10; }
    if (p === 'scribe') { r.slots += 1; r.attackSpeed += 0.10; }
    if (p === 'carrion') { r.explode += 16; r.healOnKill += 1; }
    if (p === 'king') r.maxHp -= 30;
    return r;
  };

  Stats.tagCounts = function (run) {
    const counts = {};
    for (const it of run.items) for (const t of (it.tags || [])) counts[t] = (counts[t] || 0) + 1;
    return counts;
  };

  /** Final derived block used by gameplay code. */
  Stats.compute = function (run) {
    const cfg = D.config, cap = cfg.caps;
    const r = Stats.raw(run);
    const s = {};
    s.maxHp = Math.max(20, Math.round(r.maxHp));
    s.regen = Math.max(0, r.regen);
    s.damage = 1 + Math.max(-0.6, r.damage);
    s.attackSpeed = Math.max(0.45, Math.min(1 + cap.attackSpeed, 1 + r.attackSpeed));
    s.crit = Math.max(0, Math.min(cap.crit, r.crit));
    s.critMult = Math.max(1.2, 1.8 + r.critMult);
    s.armor = Math.max(0, r.armor);
    s.speed = Math.max(0.55, 1 + r.speed);
    s.pickup = Math.max(80, r.pickup);
    s.xpGain = Math.max(0.2, Math.min(cap.xpGain, 1 + r.xpGain));
    s.goldGain = Math.max(0.2, Math.min(cap.goldGain, 1 + r.goldGain));
    s.lifesteal = Math.max(0, Math.min(cap.lifesteal, r.lifesteal));
    s.thorns = Math.max(0, r.thorns);
    s.dodge = Math.max(0, Math.min(cap.dodge, r.dodge));
    s.area = Math.max(0.4, Math.min(cap.area, 1 + r.area));
    s.pierce = Math.max(0, Math.round(r.pierce));
    s.explode = Math.max(0, r.explode);
    s.luck = Math.max(0, Math.round(r.luck));
    s.revives = Math.max(0, Math.round(r.revives));
    s.slots = Math.max(1, Math.min(cfg.slots.max, cfg.slots.base + Math.round(r.slots)));
    s.projSpeed = Math.max(0.5, 1 + r.projSpeed);
    s.flatGold = Math.max(0, r.flatGold);
    s.healOnKill = Math.max(0, r.healOnKill);
    s.raw = r;
    return s;
  };

  /** Apply a mods object to a live stat block (used for shop previews / tooltips). */
  Stats.preview = function (run, mods) {
    const clone = Object.assign({}, run, { items: run.items.concat([{ tags: [], mods: mods }]) });
    return Stats.compute(clone);
  };
})();

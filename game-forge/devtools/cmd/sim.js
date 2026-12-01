/*
 * sim — balance by statistics. Calls your game's headless simulation many times and prints
 * distributions, so you can tune difficulty and economy with numbers instead of feel.
 *
 *   node devtools/forge.js sim                     uses forge.config.json "sim" (runs, opts, checks)
 *   node devtools/forge.js sim --runs 100 --policy greedy --seed 5
 *   any extra --flag is passed to __game.sim(opts) as opts.flag
 *
 * Contract: __game.sim(opts) -> { runs: [ { metric: number|string, ... }, ... ] }   (can be async)
 *   opts always contains runs and seed. Use a bot policy and Engine.advance()-style stepping without rendering.
 * Checks (forge.config.json): "sim": { "runs": 50, "opts": { "policy": "greedy" },
 *   "checks": [ { "metric": "survivedSec", "stat": "median", "min": 60, "max": 300, "why": "a run should last 1-5 min" } ] }
 *   stats: mean, median, min, max, p10, p90, rate (share of runs where metric is truthy)
 */
'use strict';
const C = require('../lib/core');

function stats(vals) {
  const a = vals.slice().sort((x, y) => x - y), n = a.length, q = p => a[Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))))];
  return { n, mean: Math.round(a.reduce((s, v) => s + v, 0) / n * 100) / 100, median: q(0.5), min: a[0], max: a[n - 1], p10: q(0.1), p90: q(0.9) };
}

module.exports = async function sim(flags) {
  const cfg = C.loadConfig();
  const sc = cfg.sim || {};
  const opts = Object.assign({}, sc.opts || {});
  for (const [k, v] of Object.entries(flags)) if (k !== '_' && !['url', 'vp', 'serve'].includes(k)) opts[k] = C.coerce(String(v));
  opts.runs = Number(flags.runs || sc.runs || 30); opts.seed = Number(flags.seed || sc.seed || 1);
  const { page, logs } = await C.openGame(flags, cfg, { vp: '640x360' });
  const t0 = Date.now();
  const res = await page.evaluate(async o => {
    if (!window.__game || typeof window.__game.sim !== 'function') return { error: 'window.__game.sim(opts) is missing. Add a headless simulation: reset with a seed, let a bot play by stepping the update loop (no rendering), and return { runs: [{ ...metrics }] }.' };
    try { return await window.__game.sim(o); } catch (e) { return { error: 'sim threw: ' + (e.stack || e.message || e) }; }
  }, opts);
  if (res.error) throw new C.FriendlyError(res.error);
  const runs = res.runs || [];
  if (!runs.length) throw new C.FriendlyError('sim returned no runs');
  const keys = [...new Set(runs.flatMap(r => Object.keys(r)))];
  const L = [`SIM — ${runs.length} runs in ${Math.round((Date.now() - t0) / 100) / 10}s, opts ${JSON.stringify(opts)}`, ''];
  const table = {};
  L.push('  metric               mean     median   p10      p90      min      max');
  for (const k of keys) {
    const vals = runs.map(r => r[k]);
    if (vals.every(v => typeof v === 'number' && Number.isFinite(v))) {
      const s = stats(vals); table[k] = s;
      L.push(`  ${k.padEnd(20)} ${[s.mean, s.median, s.p10, s.p90, s.min, s.max].map(v => String(v).padEnd(8)).join(' ')}`);
    } else {
      const cnt = {}; vals.forEach(v => { cnt[String(v)] = (cnt[String(v)] || 0) + 1; });
      table[k] = { rate: vals.filter(Boolean).length / vals.length, counts: cnt };
      L.push(`  ${k.padEnd(20)} ${Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([v, c]) => `${v}: ${c}`).join(', ')}`);
    }
  }
  const issues = [];
  if (sc.checks && sc.checks.length) {
    L.push('', 'CHECKS (from forge.config.json):');
    for (const c of sc.checks) {
      const t = table[c.metric];
      if (!t) { issues.push(['MAJOR', `sim metric "${c.metric}" not returned by __game.sim`]); L.push(`  FAIL  ${c.metric}: not in results`); continue; }
      const v = c.stat === 'rate' ? Math.round(t.rate * 1000) / 1000 : t[c.stat || 'median'];
      const ok = (c.min == null || v >= c.min) && (c.max == null || v <= c.max);
      L.push(`  ${ok ? 'PASS' : 'FAIL'}  ${c.metric} ${c.stat || 'median'} = ${v}  (want ${c.min != null ? '>= ' + c.min : ''}${c.min != null && c.max != null ? ' and ' : ''}${c.max != null ? '<= ' + c.max : ''})${c.why ? '  — ' + c.why : ''}`);
      if (!ok) issues.push(['MAJOR', `balance: ${c.metric} ${c.stat || 'median'} = ${v}, wanted ${c.min != null ? '>= ' + c.min : ''} ${c.max != null ? '<= ' + c.max : ''}`]);
    }
  } else L.push('', 'No checks configured. Add "sim": { "checks": [...] } to devtools/forge.config.json with target ranges from DESIGN.md.');
  L.push('', 'First runs: ' + runs.slice(0, 5).map(r => JSON.stringify(r)).join('\n            '));
  if (logs.pageErrors.length) L.push('', 'ERRORS during sim:', ...[...new Set(logs.pageErrors)].slice(0, 5).map(e => '  ' + e));
  const text = L.join('\n');
  C.writeReport('sim.txt', text);
  console.log(text);
  return { issues, table };
};

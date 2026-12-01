/*
 * gate — the finish line. A tier is DONE only when its gate passes. You do not decide that you
 * are finished; the gate does. It runs the other tools, compares results with the tier's
 * requirements (genre content floors included), and prints PASS/FAIL plus the next actions.
 *
 *   node devtools/forge.js gate                 evaluate up to the target tier in forge.config.json ("tier")
 *   node devtools/forge.js gate --tier 2        evaluate tiers 1..2
 *   node devtools/forge.js gate --all           keep evaluating later tiers even after a failure (slower)
 *   node devtools/forge.js gate --quick         tier checks that need no long playtest (for frequent use)
 *
 * TIERS
 *   1 Playable    boots clean, title + gameplay reachable and alive, dev hook works, restart works
 *   2 Complete    every screen exists and is clean, genre content floors met, sprites/sounds/music clean,
 *                 no TODOs/stubs, saving works, DESIGN/PLAN/PROGRESS/README written
 *   3 Polished    all viewports clean, feel targets pass, balance sim checks pass, 60 s robot playtest clean,
 *                 stress FPS ok, palette ok, >= 3 polish passes logged in POLISH_LOG.md
 *   4 Deluxe      content x1.5, >= 3 modes, >= 20 achievements, >= 35 sounds, >= 3 music styles,
 *                 >= 5 polish passes, 120 s robot playtest clean at every viewport
 *   5 Mastercraft content x2, >= 40 achievements, >= 5 secrets, >= 8 polish passes (2 "fresh eyes"),
 *                 zero MINOR issues anywhere
 */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../lib/core');

// Content floors at tier 2 (x1). Tier 4 = x1.5, tier 5 = x2. Keys must match __game.content keys.
const GENRES = {
  'arena-roguelite': { enemies: 20, weapons: 15, items: 50, characters: 6, bosses: 3, maps: 3 },
  'roguelike': { enemies: 25, items: 60, floors: 5, bosses: 4, characters: 3 },
  'platformer': { levels: 24, enemies: 12, hazards: 8, worlds: 4, bosses: 3, abilities: 4 },
  'metroidvania': { rooms: 60, enemies: 20, abilities: 6, bosses: 5, areas: 5 },
  'shmup': { stages: 6, enemies: 25, bosses: 6, weapons: 8, powerups: 8 },
  'twin-stick': { arenas: 6, enemies: 20, weapons: 12, bosses: 4, upgrades: 30 },
  'puzzle': { levels: 60, mechanics: 8, worlds: 5 },
  'tower-defense': { towers: 12, enemies: 20, maps: 10, upgrades: 36, bosses: 4 },
  'tactics': { units: 16, maps: 12, abilities: 30, enemies: 15 },
  'rts': { units: 12, buildings: 12, maps: 6, factions: 2 },
  'deckbuilder': { cards: 100, enemies: 25, relics: 40, bosses: 4, characters: 3, events: 20 },
  'idle': { generators: 20, upgrades: 100, achievements: 50, prestige: 2 },
  'racing': { tracks: 12, vehicles: 10, modes: 3 },
  'rpg': { areas: 8, enemies: 30, items: 80, quests: 20, npcs: 15, bosses: 5, skills: 20 },
  'survival': { resources: 20, recipes: 60, enemies: 15, biomes: 4, structures: 20 },
  'rhythm': { songs: 12, modes: 3, charts: 24 },
  'management': { buildings: 30, events: 40, upgrades: 50, goals: 20 },
  'arcade': { modes: 3, enemies: 10, powerups: 10, levels: 10 },
  'narrative': { scenes: 40, endings: 3, characters: 6, choices: 80 },
  'sports': { teams: 8, modes: 3, arenas: 4 },
  'fighting': { fighters: 8, stages: 6, moves: 80 },
  'other': {},
};
const POLISH_PASSES = { 3: 3, 4: 5, 5: 8 };

function countOf(v) { return Array.isArray(v) ? v.length : typeof v === 'number' ? v : v && typeof v === 'object' ? Object.keys(v).length : 0; }

async function quietly(fn) {
  const log = console.log; const lines = [];
  console.log = (...a) => lines.push(a.join(' '));
  try { return await fn(); } finally { console.log = log; }
}
const run = name => require(path.join(__dirname, name));

module.exports = async function gate(flags) {
  const cfg = C.loadConfig();
  const target = Number(flags.tier || cfg.tier || 3);
  const genre = cfg.genre || 'other';
  const floors = GENRES[genre];
  const results = [];   // { tier, id, status: PASS|FAIL|WAIVED|SKIP, detail }
  const R = (tier, id, status, detail) => results.push({ tier, id, status, detail });
  const sevCount = (issues, sev) => issues.filter(i => i[0] === sev).length;
  const top = (issues, sevs, n) => issues.filter(i => sevs.includes(i[0])).slice(0, n || 4).map(i => `[${i[0]}] ${i[1]}`).join(' || ');
  const vpsAll = cfg.viewports || ['1280x720', '1920x1080', '800x600'];
  const t0 = Date.now();
  if (!floors) R(1, 'config.genre', 'FAIL', `unknown genre "${genre}" in forge.config.json. Use one of: ${Object.keys(GENRES).join(', ')}`);

  // ---------------------------------------------------------------- shared probes
  const st = await quietly(() => run('static')({}));
  let info = null, sweep = {};
  async function gameInfo() {
    if (info) return info;
    const { page, logs } = await C.openGame({}, cfg);
    info = await page.evaluate(() => {
      const G = window.__game; if (!G) return { hook: false };
      const content = {}; for (const [k, v] of Object.entries(G.content || {})) content[k] = Array.isArray(v) ? v.map(x => (x && typeof x === 'object') ? { id: x.id, name: x.name, sprite: x.sprite } : { id: x }) : v;
      let musicStyles = 0; try { musicStyles = G.music && G.music.styles ? G.music.styles.length : 0; } catch (e) { }
      return { hook: true, fns: ['state', 'cmd', 'toScreen'].filter(f => typeof G[f] === 'function'), screens: G.screens || [], content, sprites: Object.keys(G.sprites || {}), sounds: Object.keys(G.sounds || {}).length, musicStyles, sim: typeof G.sim === 'function', palette: !!G.palette };
    });
    info.bootErrors = logs.pageErrors.concat(logs.console.filter(c => c.startsWith('[error]')));
    await page.context().close();
    return info;
  }
  /** Visit every screen at one viewport; returns issues per screen. */
  async function screenSweep(vp) {
    if (sweep[vp]) return sweep[vp];
    const gi = await gameInfo();
    const { page, logs } = await C.openGame({}, cfg, { vp });
    const ctx = { outDir: path.join(C.OUT, 'gate', vp), compact: true, grid: 48 };
    const out = { screens: {}, errors: [] };
    const first = await C.shoot(page, 'boot', ctx); out.boot = first;
    for (const sc of gi.screens) {
      const c2 = { out: [], failures: [] };
      await C.runSteps(page, C.parseSteps(C.screenSteps(cfg, sc)), c2);
      ctx.prevSig = null;
      const s = await C.shoot(page, 'screen-' + sc, ctx);
      const v = s.view && s.view.state;
      out.screens[sc] = { checks: s.checks.concat(c2.failures.map(f => ['MAJOR', f])), reached: v ? v.screen : null, blank: s.data && (s.data.stats.colors <= 2 || s.data.stats.bgShare > 97.5) };
    }
    out.errors = logs.pageErrors.concat(logs.console.filter(c => c.startsWith('[error]')));
    out.storage = await page.evaluate(() => { try { return Object.keys(localStorage).length; } catch (e) { return 0; } });
    await page.context().close();
    sweep[vp] = out;
    return out;
  }
  const docOk = f => { const p = path.join(C.ROOT, f); return fs.existsSync(p) && fs.readFileSync(p, 'utf8').trim().length > 300; };
  const polishPasses = () => { const p = path.join(C.ROOT, 'POLISH_LOG.md'); if (!fs.existsSync(p)) return { n: 0, fresh: 0 }; const t = fs.readFileSync(p, 'utf8'); const heads = t.match(/^##\s+Pass\b.*$/gmi) || []; return { n: heads.length, fresh: heads.filter(h => /fresh/i.test(h)).length }; };
  function contentCheck(tier, mult) {
    const gi = info; const extra = cfg.content || {};
    const want = Object.assign({}, floors || {});
    for (const [k, v] of Object.entries(extra)) want[k] = Math.max(want[k] || 0, v);
    if (genre === 'other' && Object.keys(want).length < 3) { R(tier, 'content.targets', 'FAIL', 'genre "other": set at least 3 content targets in forge.config.json "content" (e.g. {"levels": 30, "enemies": 15, "items": 40})'); return; }
    for (const [k, base] of Object.entries(want)) {
      const need = Math.ceil(base * mult), have = countOf(gi.content[k]);
      const waived = cfg.floorOverrides && cfg.floorOverrides[k];
      if (have >= need) R(tier, `content.${k}`, 'PASS', `${have} >= ${need}`);
      else if (waived) R(tier, `content.${k}`, 'WAIVED', `${have} < ${need} — waived: ${waived}`);
      else R(tier, `content.${k}`, 'FAIL', `${have} < ${need}${gi.content[k] == null ? ` (no __game.content.${k} registered)` : ''}`);
    }
  }

  // ================================================================ TIER 1
  const t1 = async () => {
    const critStatic = st.issues.filter(i => i[0] === 'CRITICAL');
    R(1, 'static.critical', critStatic.length ? 'FAIL' : 'PASS', critStatic.length ? top(critStatic, ['CRITICAL']) : 'syntax, script tags, modules OK');
    const gi = await gameInfo();
    R(1, 'hook', gi.hook && gi.fns.length === 3 && gi.screens.length ? 'PASS' : 'FAIL', gi.hook ? `functions: ${gi.fns.join(', ')}; screens: ${gi.screens.join(', ') || 'NONE'}` : 'window.__game missing (see docs/architecture.md)');
    R(1, 'boot.errors', gi.bootErrors.length ? 'FAIL' : 'PASS', gi.bootErrors.length ? gi.bootErrors.slice(0, 3).join(' || ') : 'no errors on load');
    if (!gi.hook) return;
    const sw = await screenSweep(cfg.viewport || '1280x720');
    const playName = cfg.playScreen || 'play';
    const titleName = gi.screens[0];
    const crit = sc => (sw.screens[sc] ? sw.screens[sc].checks.filter(c => c[0] === 'CRITICAL') : []);
    R(1, 'title.alive', sw.boot && sw.boot.data && sw.boot.data.stats.colors > 2 && !crit(titleName).length ? 'PASS' : 'FAIL', `first screen: ${sw.boot && sw.boot.data ? sw.boot.data.stats.colors + ' colours' : 'no data'}${crit(titleName).length ? ' — ' + top(crit(titleName), ['CRITICAL']) : ''}`);
    const ps = sw.screens[playName];
    R(1, 'play.reachable', ps && ps.reached === playName && !ps.blank ? 'PASS' : 'FAIL', ps ? `cmd start -> screen "${ps.reached}"${ps.blank ? ' (BLANK)' : ''}` : `no "${playName}" screen in __game.screens (set "playScreen" in forge.config.json if named differently)`);
    // alive: two shots during play must differ
    const { page, logs } = await C.openGame({}, cfg);
    const c3 = { outDir: path.join(C.OUT, 'gate', 'alive'), compact: true, grid: 48 };
    await C.runSteps(page, C.parseSteps(`${cfg.startSteps}; wait 800`), c3);
    const a1 = await C.shoot(page, 'alive-1', c3); await C.runSteps(page, ['hold d 700', 'hold w 500', 'wait 400'], c3); const a2 = await C.shoot(page, 'alive-2', c3);
    const moved = a2.data && a2.data.motion ? a2.data.motion.changedPct : 0;
    R(1, 'play.alive', moved > 0.3 ? 'PASS' : 'FAIL', `${moved}% of the screen changed over 1.6 s of input${moved <= 0.3 ? ' (frozen? input ignored? startSteps wrong?)' : ''}`);
    const r1 = await C.gameCmd(page, 'start', []); await page.waitForTimeout(600); const r2 = await C.gameCmd(page, 'start', []); await page.waitForTimeout(600);
    const v = await C.gameView(page);
    R(1, 'restart', !r1.error && !r2.error && v && v.state && v.state.screen === playName && !logs.pageErrors.length ? 'PASS' : 'FAIL', r1.error || r2.error || (logs.pageErrors[0] || `after two restarts screen = ${v && v.state && v.state.screen}`));
    const c1 = [...sw.errors, ...logs.pageErrors];
    R(1, 'runtime.errors', c1.length ? 'FAIL' : 'PASS', c1.length ? [...new Set(c1)].slice(0, 3).join(' || ') : 'no errors while visiting screens and playing');
    await page.context().close();
  };

  // ================================================================ TIER 2
  const t2 = async () => {
    const gi = await gameInfo();
    const req = cfg.requiredScreens || ['title', 'play', 'pause', 'settings', 'gameover'];
    const alias = cfg.screenAliases || {};
    const missing = req.filter(r => !gi.screens.includes(alias[r] || r));
    R(2, 'screens.required', missing.length ? 'FAIL' : 'PASS', missing.length ? `missing: ${missing.join(', ')} (map other names with "screenAliases" in forge.config.json)` : req.join(', '));
    const sw = await screenSweep(cfg.viewport || '1280x720');
    for (const [sc, r] of Object.entries(sw.screens)) {
      const bad = r.checks.filter(c => c[0] === 'CRITICAL' || c[0] === 'MAJOR');
      R(2, `screen.${sc}`, bad.length || r.blank ? 'FAIL' : 'PASS', r.blank ? 'screen is blank' : bad.length ? top(bad, ['CRITICAL', 'MAJOR'], 3) : `clean (${r.checks.length} minor)`);
    }
    contentCheck(2, 1);
    // unique names + sprites for content
    const noSprite = [], dupes = [];
    for (const [k, list] of Object.entries(gi.content)) {
      if (!Array.isArray(list)) continue;
      const names = list.map(x => x.name || x.id).filter(Boolean); const seen = new Set();
      names.forEach(n => { if (seen.has(n)) dupes.push(`${k}:${n}`); seen.add(n); });
      list.forEach(x => { if (x.sprite && !gi.sprites.includes(x.sprite)) noSprite.push(`${k}:${x.name || x.id} -> ${x.sprite}`); });
    }
    R(2, 'content.unique', dupes.length ? 'FAIL' : 'PASS', dupes.length ? 'duplicate names: ' + dupes.slice(0, 8).join(', ') : 'all content names unique');
    R(2, 'content.sprites', noSprite.length ? 'FAIL' : 'PASS', noSprite.length ? 'content points at unregistered sprites: ' + noSprite.slice(0, 6).join(', ') : `${gi.sprites.length} sprites registered`);
    const sp = await quietly(() => run('sprites')({}));
    R(2, 'sprites.lab', sevCount(sp.issues, 'CRITICAL') + sevCount(sp.issues, 'MAJOR') ? 'FAIL' : 'PASS', top(sp.issues, ['CRITICAL', 'MAJOR'], 4) || 'clean');
    R(2, 'sounds.count', gi.sounds >= 20 ? 'PASS' : 'FAIL', `${gi.sounds} registered (need >= 20: every action, hit, pickup, UI move/confirm/back, win, lose, warning...)`);
    R(2, 'music.styles', gi.musicStyles >= 2 ? 'PASS' : 'FAIL', `${gi.musicStyles} music styles (need >= 2, e.g. menu + gameplay)`);
    const hr = await quietly(() => run('hear')({}));
    R(2, 'audio.lab', sevCount(hr.issues, 'CRITICAL') + sevCount(hr.issues, 'MAJOR') ? 'FAIL' : 'PASS', top(hr.issues, ['CRITICAL', 'MAJOR'], 4) || 'clean');
    const leftovers = st.issues.filter(i => i[0] === 'MAJOR');
    R(2, 'static.clean', leftovers.length ? 'FAIL' : 'PASS', leftovers.length ? top(leftovers, ['MAJOR'], 4) : 'no TODO/stubs/debugger/duplicate globals');
    R(2, 'saving', sw.storage > 0 ? 'PASS' : 'FAIL', sw.storage > 0 ? `${sw.storage} localStorage key(s) written` : 'nothing saved to localStorage after visiting every screen (save settings + progress)');
    const docs = ['DESIGN.md', 'PLAN.md', 'PROGRESS.md', 'README.md'].filter(f => !docOk(f));
    R(2, 'docs', docs.length ? 'FAIL' : 'PASS', docs.length ? `missing or nearly empty: ${docs.join(', ')}` : 'DESIGN, PLAN, PROGRESS, README present');
  };

  // ================================================================ TIER 3
  const t3 = async () => {
    const gi = await gameInfo();
    for (const vp of vpsAll) {
      const sw = await screenSweep(vp);
      const bad = Object.entries(sw.screens).flatMap(([sc, r]) => r.checks.filter(c => c[0] !== 'MINOR').map(c => [c[0], `${sc}: ${c[1]}`]));
      R(3, `viewport.${vp}`, bad.length ? 'FAIL' : 'PASS', bad.length ? top(bad, ['CRITICAL', 'MAJOR'], 4) : 'all screens clean');
    }
    if (cfg.feel === false) R(3, 'feel', 'WAIVED', 'feel disabled in config (no directly controlled character)');
    else { try { const f = await quietly(() => run('feel')({})); R(3, 'feel', f.issues.length ? 'FAIL' : 'PASS', f.issues.length ? top(f.issues, ['MAJOR'], 5) : 'all feel targets pass'); } catch (e) { R(3, 'feel', 'FAIL', String(e.message).split('\n')[0] + ' (or set "feel": false with a reason in "waivers")'); } }
    if (cfg.sim === false) R(3, 'balance.sim', 'WAIVED', (cfg.waivers && cfg.waivers.sim) || 'sim disabled in config');
    else if (!gi.sim) R(3, 'balance.sim', 'FAIL', 'no __game.sim(): add a headless bot simulation so balance is measured, not guessed');
    else if (!cfg.sim || !cfg.sim.checks || !cfg.sim.checks.length) R(3, 'balance.sim', 'FAIL', 'add "sim": { "checks": [...] } to forge.config.json (target ranges from DESIGN.md)');
    else { try { const s = await quietly(() => run('sim')({})); R(3, 'balance.sim', s.issues.length ? 'FAIL' : 'PASS', s.issues.length ? top(s.issues, ['MAJOR'], 4) : `${cfg.sim.checks.length} balance checks pass`); } catch (e) { R(3, 'balance.sim', 'FAIL', String(e.message).split('\n')[0]); } }
    if (!flags.quick) {
      const pt = await quietly(() => run('playtest')({ seconds: flags.seconds || 60, vps: cfg.viewport || '1280x720' }));
      const bad = pt.issues.filter(i => i[0] !== 'MINOR');
      R(3, 'robot.playtest', bad.length ? 'FAIL' : 'PASS', bad.length ? top(bad, ['CRITICAL', 'MAJOR'], 4) : `clean; fps ~${pt.all[0].perf.fps}${pt.all[0].perf.stressFps ? ', stress ~' + pt.all[0].perf.stressFps : ''}`);
      if (pt.all[0] && pt.all[0].perf.stressFps == null) R(3, 'stress.command', 'FAIL', 'no __game.cmd("stress"): add one that spawns the heaviest realistic load (FPS must be measured under load)');
    } else R(3, 'robot.playtest', 'SKIP', '--quick');
    const pal = await quietly(() => run('palette')({ _: ['check'] }));
    R(3, 'palette', pal.issues.filter(i => i[0] !== 'MINOR').length ? 'FAIL' : 'PASS', top(pal.issues, ['MAJOR'], 3) || 'contrast + colour-blind checks pass');
    const pp = polishPasses();
    R(3, 'polish.passes', pp.n >= POLISH_PASSES[3] ? 'PASS' : 'FAIL', `${pp.n} "## Pass" entries in POLISH_LOG.md (need ${POLISH_PASSES[3]})`);
  };

  // ================================================================ TIER 4
  const t4 = async () => {
    const gi = await gameInfo();
    contentCheck(4, 1.5);
    const need = { modes: 3, achievements: 20 };
    for (const [k, n] of Object.entries(need)) { const have = countOf(gi.content[k]); R(4, `content.${k}`, have >= n ? 'PASS' : cfg.floorOverrides && cfg.floorOverrides[k] ? 'WAIVED' : 'FAIL', `${have} / ${n}${cfg.floorOverrides && cfg.floorOverrides[k] ? ' — waived: ' + cfg.floorOverrides[k] : ''}`); }
    R(4, 'sounds.count', gi.sounds >= 35 ? 'PASS' : 'FAIL', `${gi.sounds} / 35`);
    R(4, 'music.styles', gi.musicStyles >= 3 ? 'PASS' : 'FAIL', `${gi.musicStyles} / 3`);
    const pp = polishPasses(); R(4, 'polish.passes', pp.n >= POLISH_PASSES[4] ? 'PASS' : 'FAIL', `${pp.n} / ${POLISH_PASSES[4]}`);
    if (!flags.quick) {
      const pt = await quietly(() => run('playtest')({ seconds: 120, vps: vpsAll.join(','), deep: true }));
      const bad = pt.issues.filter(i => i[0] !== 'MINOR');
      R(4, 'robot.playtest.long', bad.length ? 'FAIL' : 'PASS', bad.length ? top(bad, ['CRITICAL', 'MAJOR'], 4) : '120 s at every viewport, every screen: clean');
    }
  };

  // ================================================================ TIER 5
  const t5 = async () => {
    const gi = await gameInfo();
    contentCheck(5, 2);
    const need = { achievements: 40, secrets: 5 };
    for (const [k, n] of Object.entries(need)) { const have = countOf(gi.content[k]); R(5, `content.${k}`, have >= n ? 'PASS' : 'FAIL', `${have} / ${n}`); }
    const pp = polishPasses(); R(5, 'polish.passes', pp.n >= POLISH_PASSES[5] && pp.fresh >= 2 ? 'PASS' : 'FAIL', `${pp.n} / ${POLISH_PASSES[5]} passes, ${pp.fresh} / 2 titled "fresh eyes"`);
    const minors = [];
    for (const vp of vpsAll) { const sw = await screenSweep(vp); Object.entries(sw.screens).forEach(([sc, r]) => r.checks.forEach(c => minors.push([c[0], `${vp} ${sc}: ${c[1]}`]))); }
    const sp = await quietly(() => run('sprites')({})), hr = await quietly(() => run('hear')({}));
    minors.push(...sp.issues, ...hr.issues, ...st.issues.filter(i => i[0] === 'MINOR'));
    R(5, 'zero.minor', minors.length ? 'FAIL' : 'PASS', minors.length ? `${minors.length} issues left, e.g. ${top(minors, ['CRITICAL', 'MAJOR', 'MINOR'], 3)}` : 'nothing left to fix automatically');
  };

  const TIERS = [[1, 'Playable', t1], [2, 'Complete', t2], [3, 'Polished', t3], [4, 'Deluxe', t4], [5, 'Mastercraft', t5]];
  let highest = 0, stopped = null;
  for (const [n, name, fn] of TIERS) {
    if (n > target) break;
    if (stopped && !flags.all) { R(n, '(not evaluated)', 'SKIP', `finish tier ${stopped} first (use --all to evaluate anyway)`); continue; }
    try { await fn(); } catch (e) { R(n, 'gate.error', 'FAIL', 'gate step crashed: ' + String(e.message).split('\n')[0]); }
    const tierRes = results.filter(r => r.tier === n);
    if (tierRes.every(r => r.status !== 'FAIL')) { if (!stopped) highest = n; } else if (!stopped) stopped = n;
  }
  // ---------------------------------------------------------------- report
  const L = [`GATE — genre "${genre}", target tier ${target}, ${Math.round((Date.now() - t0) / 1000)}s`];
  for (const [n, name] of TIERS) {
    if (n > target) break;
    const tr = results.filter(r => r.tier === n); if (!tr.length) continue;
    const fails = tr.filter(r => r.status === 'FAIL').length, skip = tr.every(r => r.status === 'SKIP');
    L.push('', `TIER ${n} ${name.toUpperCase()} ${'.'.repeat(Math.max(2, 18 - name.length))} ${skip ? 'NOT EVALUATED' : fails ? `FAIL (${tr.length - fails}/${tr.length} pass)` : `PASS (${tr.length} checks)`}`);
    for (const r of tr) if (r.status !== 'PASS' || flags.verbose) L.push(`   ${r.status.padEnd(6)} ${r.id}: ${r.detail}`);
  }
  const fails = results.filter(r => r.status === 'FAIL');
  L.push('', `HIGHEST TIER PASSED: ${highest}${highest >= target ? `  — target tier ${target} reached. Raise "tier" in forge.config.json and keep going, or run the final audit (docs/longrun.md).` : ''}`);
  if (fails.length) {
    L.push('NEXT ACTIONS (fix in this order, re-run the specific tool to confirm, then re-run gate):');
    fails.slice(0, 10).forEach((f, i) => L.push(`  ${i + 1}. [tier ${f.tier}] ${f.id}: ${f.detail}`));
    L.push('  Tools: look (screens), sprites, hear, feel, sim, playtest, palette, static. Reports: devtools/out/*.txt');
  }
  const text = L.join('\n');
  C.writeReport('gate.txt', text);
  fs.writeFileSync(path.join(C.OUT, 'gate.json'), JSON.stringify({ when: new Date().toISOString(), target, highest, results }, null, 2));
  fs.appendFileSync(path.join(C.OUT, 'gate-history.log'), `${new Date().toISOString()}  highest=${highest}  target=${target}  fails=${fails.length}  ${fails.slice(0, 3).map(f => f.id).join(',')}\n`);
  console.log(text);
  return { exitCode: highest >= target ? 0 : 3 };
};
module.exports.GENRES = GENRES;

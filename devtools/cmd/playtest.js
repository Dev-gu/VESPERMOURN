/*
 * playtest — a long robot playtest at several screen sizes. For each viewport:
 *   title shot -> start -> play (your __game bot if it has one, else random keys/clicks),
 *   compact text-vision shots every few seconds (frozen-screen detection), FPS and memory,
 *   stress test (if __game.cmd('stress') exists), pause/resume, resize mid-game, key mashing,
 *   reload (does the game come back cleanly? did it save anything?), plus every screen with --deep.
 *
 *   node devtools/forge.js playtest                      30 s per viewport, 3 viewports
 *   node devtools/forge.js playtest --seconds 120 --deep
 *   node devtools/forge.js playtest --vps 1920x1080 --no-bot
 * Viewports default to forge.config.json "viewports" or 1280x720, 1920x1080, 800x600.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../lib/core');

async function runViewport(flags, cfg, vpName, opts) {
  const res = { vp: vpName, issues: [], shots: [], screens: new Set(), notes: [] };
  const add = (sev, msg) => res.issues.push([sev, `[${vpName}] ${msg}`]);
  const { page, logs } = await C.openGame(flags, cfg, { vp: vpName });
  const outDir = path.join(C.OUT, 'playtest', vpName);
  const ctx = { outDir, compact: true, grid: 48, maxObjects: 12 };
  const shot = async label => { const s = await C.shoot(page, label, ctx); res.shots.push(s.text); for (const c of s.checks) if (c[0] !== 'MINOR' || opts.minor) add(c[0], `${label}: ${c[1]}`); const v = s.view && s.view.state; if (v && v.screen) res.screens.add(v.screen); return s; };
  const hook = await C.hasHook(page);
  if (!hook) add('MAJOR', 'no window.__game dev hook: robot plays blind (random keys), no labels, no deep checks');
  await shot('title');
  await C.runSteps(page, C.parseSteps(cfg.startSteps), ctx);
  await page.waitForTimeout(600);
  const heap = async () => page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : null).catch(() => null);
  const h0 = await heap();
  await page.evaluate(() => window.__probe && window.__probe.resetTiming());
  // ---- play
  let usingBot = false;
  if (hook && !flags['no-bot']) { const r = await C.gameCmd(page, 'bot', [true]); usingBot = !r.error; if (r.error) res.notes.push('no bot command: random input used (add __game.cmd("bot", true) for smarter, deeper tests)'); }
  const seconds = Number(flags.seconds || cfg.playtestSeconds || 30);
  const end = Date.now() + seconds * 1000; let nextShot = Date.now() + 5000, same = 0, lastSig = null, gameovers = 0, lastScreen = null;
  const rnd = (() => { let a = 1234567; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; })();
  const moveKeys = ['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  const vp = page.viewportSize();
  while (Date.now() < end) {
    if (!usingBot) {
      const r = rnd();
      if (r < 0.65) { const k1 = moveKeys[Math.floor(rnd() * 8)], k2 = rnd() < 0.5 ? moveKeys[Math.floor(rnd() * 8)] : null; await page.keyboard.down(k1); if (k2 && k2 !== k1) await page.keyboard.down(k2); await page.waitForTimeout(150 + rnd() * 450); if (k2 && k2 !== k1) await page.keyboard.up(k2); await page.keyboard.up(k1); }
      else if (r < 0.8) await page.keyboard.press('Space');
      else if (r < 0.92) await page.mouse.click(rnd() * vp.width, rnd() * vp.height);
      else await page.keyboard.press('Enter');
    } else await page.waitForTimeout(400);
    if (hook) {
      const v = await C.gameView(page); const sc = v && v.state && v.state.screen;
      if (sc) { res.screens.add(sc); if (sc !== lastScreen && /over|dead|lose|result|fail/i.test(sc)) { gameovers++; await page.waitForTimeout(800); await C.runSteps(page, C.parseSteps(cfg.restartSteps || cfg.startSteps), ctx); } lastScreen = sc; }
    }
    if (Date.now() >= nextShot) {
      const s = await shot(`play-${Math.round((seconds * 1000 - (end - Date.now())) / 1000)}s`);
      const sig = s.data && s.data.sig;
      if (sig && sig === lastSig) same++; else same = 0; lastSig = sig;
      if (same >= 2) add('MAJOR', 'screen identical for 3 shots in a row during play (frozen? stuck in a menu? softlock?)');
      nextShot = Date.now() + 5000;
    }
  }
  if (usingBot) await C.gameCmd(page, 'bot', [false]);
  const perf = await C.probeSummary(page);
  const h1 = await heap();
  res.perf = { fps: perf && perf.fps, p95: perf && perf.p95FrameMs, worst: perf && perf.worstFrameMs, heapStart: h0, heapEnd: h1, gameovers };
  if (perf && perf.fps && perf.fps < 50) add('MAJOR', `low FPS during play: ~${perf.fps} median (p95 frame ${perf.p95FrameMs} ms)`);
  if (h0 && h1 && h1 - h0 > 40) add('MAJOR', `memory grew ${Math.round(h1 - h0)} MB during ${seconds}s of play (leak? unbounded arrays?)`);
  // ---- stress
  if (hook) {
    const r = await C.gameCmd(page, 'stress', []);
    if (!r.error) {
      await page.evaluate(() => window.__probe && window.__probe.resetTiming()); await page.waitForTimeout(3000);
      const p2 = await C.probeSummary(page); res.perf.stressFps = p2 && p2.fps; res.perf.stressCalls = p2 && p2.maxDrawCalls;
      if (p2 && p2.fps && p2.fps < 45) add('MAJOR', `stress test (cmd stress) drops to ~${p2.fps} fps, ${p2.maxDrawCalls} draw calls/frame: pool objects, cache sprites with Art.cache, cull off-screen`);
      await shot('stress');
      await C.runSteps(page, C.parseSteps(cfg.startSteps), ctx);
    } else res.notes.push('no stress command: add __game.cmd("stress") that spawns the worst realistic load so FPS can be measured');
  }
  // ---- pause / resume
  await page.waitForTimeout(500);
  const before = hook ? await C.gameView(page) : null;
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  const pz = await shot('paused');
  const during = pz.view && pz.view.state;
  if (hook && before && before.state && during && before.state.screen === during.screen && !during.paused) add('MAJOR', 'Escape did not pause the game (screen and paused flag unchanged)');
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  // ---- resize mid-game
  await page.setViewportSize({ width: Math.round(vp.width * 0.72), height: Math.round(vp.height * 0.9) }); await page.waitForTimeout(600);
  ctx.prevSig = null; await shot('resized'); ctx.prevSig = null;
  await page.setViewportSize(vp); await page.waitForTimeout(400);
  // ---- mash
  const errsBefore = logs.pageErrors.length;
  await C.runSteps(page, ['mash 2500'], ctx); await page.waitForTimeout(500);
  if (logs.pageErrors.length > errsBefore) add('CRITICAL', 'errors while mashing keys: ' + logs.pageErrors.slice(errsBefore, errsBefore + 2).join(' || '));
  await shot('after-mash');
  // ---- deep: every screen
  if (flags.deep && hook) {
    const screens = await page.evaluate(() => window.__game.screens || []);
    for (const sc of screens) {
      const steps = C.screenSteps(cfg, sc);
      const c2 = { out: [], failures: [] }; await C.runSteps(page, C.parseSteps(steps), c2);
      c2.failures.forEach(f => add('MAJOR', `screen ${sc}: ${f}`));
      ctx.prevSig = null; await shot('screen-' + sc);
    }
  }
  // ---- reload
  const keys = await page.evaluate(() => { try { return Object.keys(localStorage); } catch (e) { return null; } });
  res.notes.push(keys && keys.length ? `saved data present: ${keys.slice(0, 6).join(', ')}` : 'NOTHING saved in localStorage after playing (settings/progress/high scores should persist)');
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1200); ctx.prevSig = null;
  await shot('after-reload');
  // ---- errors
  [...new Set(logs.pageErrors)].slice(0, 6).forEach(e => add('CRITICAL', 'uncaught: ' + e));
  [...new Set(logs.console.filter(c => c.startsWith('[error]')))].slice(0, 6).forEach(e => add('CRITICAL', 'console ' + e));
  [...new Set(logs.failed)].slice(0, 6).forEach(e => add('MAJOR', 'failed to load ' + e));
  await page.context().close();
  return res;
}

module.exports = async function playtest(flags) {
  const cfg = C.loadConfig();
  const vps = String(flags.vps || (cfg.viewports || ['1280x720', '1920x1080', '800x600']).join(',')).split(',').map(s => s.trim()).filter(Boolean);
  fs.rmSync(path.join(C.OUT, 'playtest'), { recursive: true, force: true });
  const all = [];
  for (const vp of vps) { process.stderr.write(`playtest ${vp}...\n`); all.push(await runViewport(flags, cfg, vp, { minor: !!flags.minor })); }
  const issues = all.flatMap(r => r.issues);
  const order = { CRITICAL: 0, MAJOR: 1, MINOR: 2 };
  const uniq = []; const seen = new Set();
  issues.sort((p, q) => order[p[0]] - order[q[0]]).forEach(i => { const k = i[0] + i[1].replace(/\[\d+x\d+\] /, '').replace(/play-\d+s/, 'play'); if (!seen.has(k)) { seen.add(k); uniq.push(i); } });
  const L = [`PLAYTEST — ${vps.length} viewport(s), ${flags.seconds || cfg.playtestSeconds || 30}s of play each${flags.deep ? ', every screen visited' : ''}`];
  L.push('PROBLEMS (duplicates across viewports merged; MINOR hidden unless --minor):');
  L.push(...(uniq.length ? uniq.map(([s, m]) => `  [${s}] ${m}`) : ['  [OK] no automatic problems found']));
  for (const r of all) {
    L.push('', `--- ${r.vp}: fps ~${r.perf.fps} (p95 ${r.perf.p95} ms, worst ${r.perf.worst} ms)${r.perf.stressFps ? `, stress ~${r.perf.stressFps} fps / ${r.perf.stressCalls} draw calls` : ''}, heap ${r.perf.heapStart}->${r.perf.heapEnd} MB, game overs ${r.perf.gameovers}, screens seen: ${[...r.screens].join(', ') || '?'}`);
    r.notes.forEach(n => L.push('  note: ' + n));
  }
  L.push('', 'SHOT LOG (compact; run `look` on any moment you want to inspect in full):');
  for (const r of all) { L.push(`\n##### ${r.vp}`); r.shots.forEach(t => L.push(t)); }
  const text = L.join('\n');
  C.writeReport('playtest.txt', text);
  // print problems + summary only; the full shot log is in the file
  const cut = text.indexOf('SHOT LOG');
  console.log(text.slice(0, cut) + `SHOT LOG: ${C.rel(path.join(C.OUT, 'playtest.txt'))} (compact text vision of every shot), screenshots in devtools/out/playtest/`);
  return { issues: uniq, all };
};

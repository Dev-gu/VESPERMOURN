/*
 * feel — game feel by numbers. You cannot hold a controller, so this presses real keys and
 * measures the player's response from __game.state().player every frame:
 *   input delay, time to 90% speed, top speed, stop time, drift after release, diagonal speed,
 *   reversal time, opposite keys cancelling, stuck keys after focus loss, and (if the player
 *   has onGround) jump height for tap vs hold, rise vs fall time.
 *
 *   node devtools/forge.js feel
 *   node devtools/forge.js feel --mode platformer        (auto when player.onGround exists)
 *   node devtools/forge.js feel --setup "cmd start; wait 500; cmd god true"
 * Targets come from forge.config.json "feel": { mode, keys, targets } or the defaults below.
 * Needs: __game.state().player with x, y (world units) and onGround for platformers.
 */
'use strict';
const C = require('../lib/core');

const DEFAULT_TARGETS = {
  topdown: { delayMs: 50, t90Ms: 150, stopMs: 120, diagRatio: 1.05, reverseMs: 220, stuckPct: 5 },
  platformer: { delayMs: 50, t90Ms: 120, stopMs: 110, reverseMs: 180, stuckPct: 5, variableJump: 1.3, fallVsRise: 0.95 },
  vehicle: { delayMs: 60, stuckPct: 5 },
};

module.exports = async function feel(flags) {
  const cfg = C.loadConfig();
  const fc = cfg.feel || {};
  const keys = Object.assign({ right: 'ArrowRight', left: 'ArrowLeft', up: 'ArrowUp', down: 'ArrowDown', jump: 'Space' }, fc.keys || {});
  const { page } = await C.openGame(flags, cfg);
  const setup = flags.setup || fc.setup || `${cfg.startSteps}; wait 600; cmd god true; wait 200`;
  const ctx = {}; await C.runSteps(page, C.parseSteps(setup), ctx);
  const st0 = await C.gameView(page);
  if (!st0 || !st0.state || !st0.state.player || typeof st0.state.player.x !== 'number') throw new C.FriendlyError('feel needs __game.state().player with numeric x and y while in gameplay. Setup steps used: ' + setup + (ctx.failures.length ? '\n' + ctx.failures.join('\n') : ''));
  const mode = flags.mode || fc.mode || (typeof st0.state.player.onGround === 'boolean' ? 'platformer' : 'topdown');
  const T = Object.assign({}, DEFAULT_TARGETS[mode] || DEFAULT_TARGETS.topdown, fc.targets || {});

  await page.evaluate(() => {
    window.__feel = []; window.__keyT = [];
    addEventListener('keydown', e => { if (!e.repeat) window.__keyT.push({ k: e.code, t: performance.now(), d: 1 }); }, true);
    addEventListener('keyup', e => window.__keyT.push({ k: e.code, t: performance.now(), d: 0 }), true);
    const loop = () => { try { const p = window.__game.state().player; if (p) window.__feel.push({ t: performance.now(), x: p.x, y: p.y, g: p.onGround }); } catch (e) { } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
  const clear = () => page.evaluate(() => { window.__feel.length = 0; window.__keyT.length = 0; });
  const grab = () => page.evaluate(() => ({ s: window.__feel.slice(), k: window.__keyT.slice() }));
  const codeOf = k => k === 'Space' ? 'Space' : k.startsWith('Arrow') ? k : 'Key' + k.toUpperCase();
  const vel = s => s.map((p, i) => i === 0 ? { t: p.t, vx: 0, vy: 0, x: p.x, y: p.y, g: p.g } : { t: p.t, x: p.x, y: p.y, g: p.g, vx: (p.x - s[i - 1].x) / Math.max(1, p.t - s[i - 1].t) * 1000, vy: (p.y - s[i - 1].y) / Math.max(1, p.t - s[i - 1].t) * 1000 });
  const med3 = (a, f) => a.map((p, i) => { const w = [a[i - 1], p, a[i + 1]].filter(Boolean).map(f).sort((x, y) => x - y); return w[Math.floor(w.length / 2)]; });
  const keyTime = (k, code, d) => { const e = k.find(e => e.k === code && e.d === d); return e ? e.t : null; };
  const rows = [];
  const add = (name, value, target, pass, note) => rows.push({ name, value, target, pass, note });

  // ---- A: accelerate right, release
  await clear();
  await page.keyboard.down(keys.right); await page.waitForTimeout(900); await page.keyboard.up(keys.right); await page.waitForTimeout(700);
  let { s, k } = await grab();
  let v = vel(s); let vx = med3(v, p => p.vx);
  const tD = keyTime(k, codeOf(keys.right), 1), tU = keyTime(k, codeOf(keys.right), 0);
  if (!tD || !tU || v.length < 10) throw new C.FriendlyError('feel: no frames recorded (is the game paused, or did the keys go to a menu?)');
  const x0 = (v.find(p => p.t >= tD) || v[0]).x;
  const firstMove = v.find(p => p.t > tD && Math.abs(p.x - x0) > 0.5);
  const during = v.map((p, i) => ({ ...p, vx: vx[i] })).filter(p => p.t > tD && p.t <= tU);
  const vmax = Math.max(...during.map(p => p.vx));
  const plateau = during.filter(p => p.t > tD + 400);
  const hitWall = plateau.length && Math.min(...plateau.map(p => p.vx)) < vmax * 0.6;
  const t90p = during.find(p => p.vx >= vmax * 0.9);
  const after = v.map((p, i) => ({ ...p, vx: vx[i] })).filter(p => p.t > tU);
  const stopP = after.find(p => Math.abs(p.vx) <= vmax * 0.1);
  const xAtUp = (v.filter(p => p.t <= tU).pop() || v[0]).x, xEnd = v[v.length - 1].x;
  if (!(vmax > 1)) {
    add('moves at all', 'NO', 'yes', false, `holding ${keys.right} for 0.9 s did not move the player. Wrong keys (set feel.keys), player not in control, or state().player.x not updated?`);
  } else {
    add('input delay', firstMove ? Math.round(firstMove.t - tD) + ' ms' : 'never', `<= ${T.delayMs} ms`, firstMove && firstMove.t - tD <= T.delayMs, 'key down -> first movement (one 60 Hz frame = 16.7 ms)');
    add('top speed', Math.round(vmax) + ' u/s', '-', null, 'world units per second, holding one direction');
    if (T.t90Ms) add('time to 90% speed', t90p ? Math.round(t90p.t - tD) + ' ms' : 'never', `<= ${T.t90Ms} ms`, t90p && t90p.t - tD <= T.t90Ms, 'snappy feels ~60-150 ms; >250 ms feels floaty/icy');
    if (T.stopMs) add('stop time', stopP ? Math.round(stopP.t - tU) + ' ms' : 'did not stop', `<= ${T.stopMs} ms`, stopP && stopP.t - tU <= T.stopMs, 'key up -> below 10% speed');
    add('drift after release', Math.round(Math.abs(xEnd - xAtUp)) + ' u', '-', null, `${Math.round(Math.abs(xEnd - xAtUp) / Math.max(1, vmax) * 1000)} ms worth of top speed`);
    if (hitWall) add('NOTE', 'speed dropped mid-hold', '-', null, 'player probably hit a wall/edge: positions were clamped. Re-run with --setup to start somewhere open.');
  }

  // ---- B: diagonal speed
  if (T.diagRatio && vmax > 1) {
    await clear();
    await page.keyboard.down(keys.left); await page.keyboard.down(keys.up); await page.waitForTimeout(700);
    ({ s, k } = await grab());
    await page.keyboard.up(keys.up); await page.keyboard.up(keys.left); await page.waitForTimeout(400);
    v = vel(s);
    const sp = med3(v, p => Math.hypot(p.vx, p.vy)).slice(Math.floor(v.length * 0.5));
    const dmax = sp.length ? sp.sort((a, b) => a - b)[Math.floor(sp.length * 0.5)] : 0;
    const ratio = Math.round(dmax / vmax * 100) / 100;
    add('diagonal speed', ratio + 'x straight', `<= ${T.diagRatio}x`, ratio <= T.diagRatio, ratio > 1.3 ? 'diagonals ~1.41x faster: normalise the input vector' : 'left+up held together');
  }

  // ---- C: reversal
  if (T.reverseMs && vmax > 1) {
    await clear();
    await page.keyboard.down(keys.right); await page.waitForTimeout(500);
    await page.keyboard.up(keys.right); await page.keyboard.down(keys.left); await page.waitForTimeout(600); await page.keyboard.up(keys.left); await page.waitForTimeout(400);
    ({ s, k } = await grab()); v = vel(s); vx = med3(v, p => p.vx);
    const tL = keyTime(k, codeOf(keys.left), 1);
    const rp = v.map((p, i) => ({ ...p, vx: vx[i] })).find(p => tL && p.t > tL && p.vx <= -vmax * 0.9);
    add('reversal time', rp ? Math.round(rp.t - tL) + ' ms' : 'never', `<= ${T.reverseMs} ms`, rp && rp.t - tL <= T.reverseMs, 'full speed right -> 90% speed left');
  }

  // ---- D: opposite keys
  if (vmax > 1) {
    await clear();
    await page.keyboard.down(keys.left); await page.keyboard.down(keys.right); await page.waitForTimeout(500);
    ({ s } = await grab());
    await page.keyboard.up(keys.right); await page.keyboard.up(keys.left); await page.waitForTimeout(400);
    v = vel(s).slice(-10);
    const sp = v.length ? Math.max(...med3(v, p => Math.abs(p.vx))) : 0;
    add('left+right together', Math.round(sp / vmax * 100) + '% speed', 'about 0% (cancel) or a deliberate rule', sp / vmax <= 0.15, sp / vmax > 0.15 ? 'one key wins: fine only if intended (e.g. last pressed wins)' : 'cancels');
  }

  // ---- E: stuck key after focus loss (keyup is swallowed, like alt-tabbing while holding a key)
  if (vmax > 1) {
    await page.keyboard.down(keys.right); await page.waitForTimeout(300);
    await page.evaluate(() => { const sw = e => { e.stopImmediatePropagation(); removeEventListener('keyup', sw, true); }; addEventListener('keyup', sw, true); window.dispatchEvent(new Event('blur')); });
    await page.keyboard.up(keys.right);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForTimeout(250); await clear(); await page.waitForTimeout(500);
    ({ s } = await grab()); v = vel(s);
    const sp = v.length > 2 ? Math.max(...med3(v.slice(2), p => Math.abs(p.vx))) : 0;
    const pct = Math.round(sp / vmax * 100);
    add('stuck key after focus loss', pct + '% speed', `<= ${T.stuckPct}%`, pct <= T.stuckPct, pct > T.stuckPct ? 'player keeps running after alt-tab: clear held keys on window blur' : 'keys cleared on blur');
  }

  // ---- F: platformer jumps
  if (mode === 'platformer') {
    const jump = async ms => {
      await page.waitForTimeout(400); await clear();
      await page.keyboard.down(keys.jump); await page.waitForTimeout(ms); await page.keyboard.up(keys.jump); await page.waitForTimeout(1300);
      const r = await grab(); const sv = r.s; if (sv.length < 5) return null;
      const yG = sv[0].y; let apexI = 0; sv.forEach((p, i) => { if (p.y < sv[apexI].y) apexI = i; });
      const tJ = keyTime(r.k, codeOf(keys.jump), 1) || sv[0].t;
      const leave = sv.find(p => p.t >= tJ && p.y < yG - 0.5), land = sv.slice(apexI).find(p => p.y >= yG - 0.5 || p.g);
      return { height: Math.round(yG - sv[apexI].y), rise: leave ? Math.round(sv[apexI].t - leave.t) : null, fall: land ? Math.round(land.t - sv[apexI].t) : null };
    };
    const tap = await jump(50), hold = await jump(450);
    if (!tap || !hold || hold.height < 2) add('jump', 'no jump detected', '-', false, `pressing ${keys.jump} did not lift the player (y must decrease going up; is onGround true at rest?)`);
    else {
      const ratio = Math.round(hold.height / Math.max(1, tap.height) * 100) / 100;
      add('jump height (tap / hold)', `${tap.height} / ${hold.height} u`, `hold >= ${T.variableJump}x tap`, ratio >= T.variableJump, ratio < 1.1 ? 'no variable jump height: cut upward velocity when jump is released early' : `${ratio}x`);
      if (hold.rise && hold.fall) { const fr = Math.round(hold.fall / hold.rise * 100) / 100; add('fall vs rise time', `${hold.fall} / ${hold.rise} ms`, `fall <= ${T.fallVsRise}x rise`, fr <= T.fallVsRise, fr > 1 ? 'falls slower than it rises: floaty; raise gravity while falling' : 'snappy fall'); }
      add('NOT MEASURED', 'coyote time, jump buffering, corner correction', '-', null, 'need level geometry: test with look --steps near a ledge, or add __game.cmd("feeltest") in your game');
    }
  }

  const L = [`FEEL — mode ${mode} (targets from ${fc.targets ? 'forge.config.json' : 'defaults'}), keys: ${JSON.stringify(keys)}`, ''];
  L.push('  measurement                 value                target                         result');
  for (const r of rows) L.push(`  ${r.name.padEnd(27)} ${String(r.value).padEnd(20)} ${String(r.target).padEnd(30)} ${r.pass == null ? '  -  ' : r.pass ? 'PASS ' : 'FAIL '} ${r.note || ''}`);
  const fails = rows.filter(r => r.pass === false);
  L.push('', fails.length ? `${fails.length} FAIL. Tune the numbers in your data file, re-run feel, repeat until all PASS. Write final numbers into DESIGN.md.` : 'All measured targets PASS. (Numbers are necessary, not sufficient: also check juice — devtools/docs/feel.md.)');
  const text = L.join('\n');
  C.writeReport('feel.txt', text);
  console.log(text);
  return { issues: fails.map(f => ['MAJOR', `feel: ${f.name} = ${f.value} (target ${f.target})`]) };
};

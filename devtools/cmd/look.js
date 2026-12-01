/*
 * look — your eyes. Opens the game, runs steps, and turns screenshots into text:
 * problems found, all text on screen, objects (labelled from game state), a colour-letter
 * grid of the whole screen, composition, and what moved since the previous shot.
 *
 *   node devtools/forge.js look
 *       default: shot of the title screen, run startSteps from forge.config.json, shot of gameplay
 *   node devtools/forge.js look --steps "cmd start; wait 1500; shot play; hold d 600; shot moved"
 *   node devtools/forge.js look --scenario devtools/scenarios/shop.txt
 *   node devtools/forge.js look --steps "cmd goto shop; wait 500; shot shop" --zoom 900,200,400,300
 *   options: --vp 1920x1080  --grid 96 (more detail)  --compact (no grid)  --auto-palette  --out name
 */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../lib/core');

module.exports = async function look(flags) {
  const cfg = C.loadConfig();
  const { page, logs, vp, url } = await C.openGame(flags, cfg);
  let steps;
  if (flags.scenario) steps = C.parseSteps(fs.readFileSync(path.resolve(C.ROOT, flags.scenario), 'utf8'));
  else if (flags.steps) steps = C.parseSteps(flags.steps);
  else steps = C.parseSteps(`shot title; ${cfg.startSteps}; wait 1500; shot gameplay`);
  if (!steps.some(s => /^(shot|zoom)\b/i.test(s))) steps.push('shot end');
  if (flags.zoom) { const z = String(flags.zoom).split(/[ ,]+/).map(Number); steps.push(`zoom region ${z[0]} ${z[1]} ${z[2]} ${z[3]}`); }
  const ctx = {
    outDir: path.join(C.OUT, flags.out || 'look'), grid: Number(flags.grid || 64), compact: !!flags.compact,
    autoPalette: !!flags['auto-palette'], verbose: true,
  };
  // fresh output folder each run so old screenshots never confuse you
  fs.rmSync(ctx.outDir, { recursive: true, force: true });
  await C.runSteps(page, steps, ctx);
  const summary = await C.probeSummary(page);
  const hook = await C.hasHook(page);
  const head = [`LOOK  ${url}  viewport ${vp.name}  ${hook ? 'dev hook: window.__game found' : 'dev hook: NOT FOUND (labels, state and cmd steps need window.__game — see devtools/docs/architecture.md)'}`];
  const lb = C.logsBlock(logs, summary);
  const text = head.concat(lb ? [lb] : [], ctx.out, ctx.failures.length ? ['', 'FAILURES:', ...ctx.failures.map(f => '  ' + f)] : []).join('\n\n');
  const file = C.writeReport((flags.out || 'look') + '.txt', text);
  console.log(text);
  console.log(`\n(report saved: ${C.rel(file)}; screenshots in ${C.rel(ctx.outDir)}/ for the human)`);
  return { failures: ctx.failures.length + logs.pageErrors.length };
};

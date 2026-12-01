#!/usr/bin/env node
/*
 * Game Forge devtools — one entry point for everything.
 *
 *   node devtools/forge.js help            list commands
 *   node devtools/forge.js doctor --fix    check/install what the tools need (Playwright)
 *
 * Every command prints a plain-text report (what a text-only model can read) and saves it
 * in devtools/out/. Screenshots are saved too, for the human.
 */
'use strict';
const path = require('path');
const C = require('./lib/core');

const COMMANDS = {
  look: ['cmd/look', 'See the game as text: screenshots -> problems, text, objects, colour grid, motion. Supports --steps/--scenario/--zoom.'],
  sprites: ['cmd/sprites', 'Sprite lab: renders every registered sprite alone -> letter-art silhouettes + metrics + look-alike pairs + contact sheet.'],
  hear: ['cmd/hear', 'Audio lab: renders every registered sound/music offline -> loudness, length, brightness, clipping, envelope.'],
  feel: ['cmd/feel', 'Control feel by numbers: acceleration, stop time, diagonal speed, jump arc, input delay vs targets.'],
  playtest: ['cmd/playtest', 'Long robot playtest at several screen sizes: errors, freezes, stuck keys, resize, pause, reload, FPS, memory.'],
  sim: ['cmd/sim', 'Balance: runs window.__game.sim() many times and prints outcome statistics vs your targets.'],
  palette: ['cmd/palette', 'Make or check a colour palette: contrast + colour-blind safety (no browser needed).'],
  static: ['cmd/static', 'Code checks without running: syntax, script tags, missing files, TODO/stubs, duplicate globals, huge files.'],
  gate: ['cmd/gate', 'The finish line. Runs all checks for a quality tier and prints PASS/FAIL + what to do next.'],
  next: ['cmd/next', 'What should I do now? Shows progress, top backlog items and the last gate failures.'],
  review: ['cmd/review', 'Builds devtools/out/REVIEW.html: every screenshot and sprite sheet on one page for the human.'],
  doctor: ['cmd/doctor', 'Checks Node, Playwright and a browser; --fix installs Playwright into devtools/.'],
  init: ['cmd/init', 'Creates the planning files (DESIGN/PLAN/PROGRESS/BACKLOG/forge.config.json) from templates if missing.'],
};

function help() {
  console.log('Game Forge devtools\n\nUsage: node devtools/forge.js <command> [options]\n');
  for (const [k, v] of Object.entries(COMMANDS)) console.log('  ' + k.padEnd(10) + v[1]);
  console.log('\nDetails for one command: open devtools/cmd/<command>.js (usage is at the top), or read devtools/docs/tools.md');
}

(async () => {
  const flags = C.parseArgs(process.argv.slice(2));
  const cmd = flags._.shift();
  if (!cmd || cmd === 'help' || flags.help && !cmd) { help(); return; }
  const entry = COMMANDS[cmd];
  if (!entry) { console.error(`Unknown command "${cmd}".`); help(); process.exitCode = 2; return; }
  let code = 0;
  try {
    const res = await require(path.join(__dirname, entry[0]))(flags);
    if (res && res.exitCode != null) code = res.exitCode;
  } catch (e) {
    if (e instanceof C.FriendlyError) console.error('\nERROR: ' + e.message);
    else console.error('\nTOOL CRASHED (this is a devtools bug or an unexpected game state):\n' + (e && e.stack || e));
    code = 1;
  } finally {
    await C.closeAll();
  }
  process.exitCode = code;
})();

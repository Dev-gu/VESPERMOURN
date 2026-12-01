#!/usr/bin/env node
/*
 * Game Forge installer. Copies the skill's devtools/ into a game project.
 *
 *   node <skill folder>/scripts/install.js [projectDir]      (default: current folder)
 *
 * Safe to re-run: updates the tools (lib, cmd, runtime, docs, templates, forge.js) but never
 * touches your devtools/forge.config.json, devtools/out/, devtools/node_modules/ or game files.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const SKILL = path.resolve(__dirname, '..');
const SRC = path.join(SKILL, 'devtools');
const project = path.resolve(process.argv[2] || process.cwd());
const DST = path.join(project, 'devtools');
const KEEP = new Set(['forge.config.json', 'out', 'node_modules', 'package-lock.json']);

function copy(src, dst, rel, stats) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (!rel && KEEP.has(e.name)) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copy(s, d, (rel ? rel + '/' : '') + e.name, stats);
    else { const existed = fs.existsSync(d); fs.copyFileSync(s, d); existed ? stats.updated++ : stats.added++; }
  }
}

if (!fs.existsSync(SRC)) { console.error('install.js: cannot find ' + SRC + ' (is the skill folder complete?)'); process.exit(1); }
if (path.resolve(project) === path.resolve(SKILL)) { console.error('install.js: run this from your GAME project folder, not from the skill folder.'); process.exit(1); }
const stats = { added: 0, updated: 0 };
copy(SRC, DST, '', stats);
let version = '?'; try { version = fs.readFileSync(path.join(SKILL, 'VERSION'), 'utf8').trim(); } catch (e) { }
fs.writeFileSync(path.join(DST, 'VERSION'), version + '\n');
const gi = path.join(project, '.gitignore');
try { const cur = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : ''; const add = ['devtools/out/', 'devtools/node_modules/', 'node_modules/'].filter(l => !cur.split(/\r?\n/).includes(l)); if (add.length) fs.appendFileSync(gi, (cur && !cur.endsWith('\n') ? '\n' : '') + add.join('\n') + '\n'); } catch (e) { }
const hasGame = fs.existsSync(path.join(project, 'index.html'));
const hasCfg = fs.existsSync(path.join(DST, 'forge.config.json'));
let hasPw = false; for (const t of [path.join(DST, 'node_modules', 'playwright'), path.join(project, 'node_modules', 'playwright')]) if (fs.existsSync(t)) hasPw = true;
console.log(`Game Forge devtools ${version} installed in ${DST}  (${stats.added} added, ${stats.updated} updated)`);
console.log('Next steps:');
if (!hasPw) console.log('  node devtools/forge.js doctor --fix        (one time: installs Playwright, the browser driver)');
if (!hasCfg || !hasGame) console.log(`  node devtools/forge.js init${hasGame ? '' : ' --starter'}        (planning files + config${hasGame ? '' : ' + starter game'})`);
console.log('  node devtools/forge.js next                (where things stand)');
console.log('  Docs: devtools/docs/  (tools.md, longrun.md, vision.md, art.md, audio.md, feel.md, design.md, genres.md, architecture.md, qa.md, 3d.md)');

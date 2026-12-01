/*
 * init — create the project's planning files and config from templates (never overwrites).
 *   node devtools/forge.js init              DESIGN.md, PLAN.md, PROGRESS.md, BACKLOG.md, POLISH_LOG.md, README.md, devtools/forge.config.json
 *   node devtools/forge.js init --starter    also copy the starter engine (index.html, js/, lib/) if there is no index.html yet
 *   node devtools/forge.js init --runtime    copy/refresh lib/art.js and lib/sfx.js only
 */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../lib/core');

function copyDir(src, dst, made) { fs.mkdirSync(dst, { recursive: true }); for (const e of fs.readdirSync(src, { withFileTypes: true })) { const s = path.join(src, e.name), d = path.join(dst, e.name); if (e.isDirectory()) copyDir(s, d, made); else if (!fs.existsSync(d)) { fs.copyFileSync(s, d); made.push(C.rel(d)); } } }
module.exports = async function init(flags) {
  const T = path.join(C.DEVTOOLS, 'templates');
  const made = [], kept = [];
  const files = { 'DESIGN.md': 'DESIGN.md', 'PLAN.md': 'PLAN.md', 'PROGRESS.md': 'PROGRESS.md', 'BACKLOG.md': 'BACKLOG.md', 'POLISH_LOG.md': 'POLISH_LOG.md', 'README.md': 'README.md', 'devtools/forge.config.json': 'forge.config.json' };
  for (const [dst, src] of Object.entries(files)) { const d = path.join(C.ROOT, dst); if (fs.existsSync(d)) kept.push(dst); else { fs.copyFileSync(path.join(T, src), d); made.push(dst); } }
  if (flags.starter) { if (fs.existsSync(path.join(C.ROOT, 'index.html'))) kept.push('index.html (starter not copied: project already has one)'); else copyDir(path.join(T, 'starter'), C.ROOT, made); }
  if (flags.starter || flags.runtime) { fs.mkdirSync(path.join(C.ROOT, 'lib'), { recursive: true }); for (const f of ['art.js', 'sfx.js']) { fs.copyFileSync(path.join(C.DEVTOOLS, 'runtime', f), path.join(C.ROOT, 'lib', f)); made.push('lib/' + f + ' (refreshed)'); } }
  console.log(['INIT', made.length ? 'created:\n  ' + made.join('\n  ') : 'nothing new created', kept.length ? 'already existed (untouched):\n  ' + kept.join('\n  ') : ''].join('\n'));
  console.log('\nNext: fill DESIGN.md and PLAN.md (docs/design.md, docs/longrun.md), set genre/tier in devtools/forge.config.json, then: node devtools/forge.js doctor');
};

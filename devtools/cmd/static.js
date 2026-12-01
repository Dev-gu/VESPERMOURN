/*
 * static — code checks without running the game. Fast; run it after every batch of edits.
 *   - syntax check of every .js file (node --check)
 *   - index.html: every <script src> exists with EXACT letter case (Windows forgives case, the web does not)
 *   - ES module / import use (breaks over file://), fetch() of local files (breaks over file://)
 *   - duplicate top-level names across classic scripts (silent overwrites or "already declared" crashes)
 *   - leftovers: TODO, FIXME, XXX, HACK, "not implemented", placeholder text, debugger, console.log spam
 *   - huge files (hard to edit reliably: split them)
 *
 *   node devtools/forge.js static
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const C = require('../lib/core');

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'devtools', 'dist', 'build', '.agents', '.claude'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (/\.(js|mjs|html)$/.test(e.name)) out.push(p);
  }
  return out;
}
function existsExact(file) {
  const parts = path.relative(C.ROOT, file).split(path.sep); let cur = C.ROOT;
  for (const part of parts) {
    if (part === '..' || part === '.') { cur = path.join(cur, part); continue; }
    let names; try { names = fs.readdirSync(cur); } catch (e) { return { ok: false, why: 'missing' }; }
    if (!names.includes(part)) { const ci = names.find(n => n.toLowerCase() === part.toLowerCase()); return { ok: false, why: ci ? `case mismatch: on disk it is "${ci}"` : 'missing' }; }
    cur = path.join(cur, part);
  }
  return { ok: true };
}

module.exports = async function staticCheck(flags) {
  const cfg = C.loadConfig();
  const files = walk(C.ROOT, []);
  const js = files.filter(f => /\.m?js$/.test(f));
  const issues = [];
  const add = (sev, msg) => issues.push([sev, msg]);
  // syntax
  for (const f of js) {
    const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    if (r.status !== 0) add('CRITICAL', `syntax error in ${C.rel(f)}: ${(r.stderr || '').split('\n').filter(l => l.trim()).slice(0, 4).join(' | ')}`);
  }
  // html entry
  const entry = path.resolve(C.ROOT, (cfg.entry || 'index.html').split('?')[0]);
  const order = [];
  if (!fs.existsSync(entry)) add('CRITICAL', `entry ${C.rel(entry)} not found`);
  else {
    const html = fs.readFileSync(entry, 'utf8');
    const re = /<script\b([^>]*)>/gi; let m;
    while ((m = re.exec(html))) {
      const attrs = m[1]; const src = (attrs.match(/src\s*=\s*["']([^"']+)["']/i) || [])[1];
      if (/type\s*=\s*["']module["']/i.test(attrs)) add('MAJOR', `${C.rel(entry)} uses <script type="module">: modules do not load over file:// (double-click). Use classic scripts in load order, or bundle into one file (see docs/3d.md for esbuild).`);
      if (!src) continue;
      if (/^https?:|^\/\//.test(src)) { add('MAJOR', `external script ${src}: the game must work offline with zero dependencies (vendor it locally)`); continue; }
      const f = path.resolve(path.dirname(entry), src.split('?')[0]); const ex = existsExact(f);
      if (!ex.ok) add('CRITICAL', `<script src="${src}"> ${ex.why}`); else order.push(f);
    }
    for (const m2 of html.matchAll(/<link[^>]+href\s*=\s*["']([^"']+)["']/gi)) { const href = m2[1]; if (/^https?:|^\/\//.test(href)) add('MINOR', `external resource ${href} (fonts/CSS from the internet fail offline)`); else { const ex = existsExact(path.resolve(path.dirname(entry), href)); if (!ex.ok) add('MAJOR', `<link href="${href}"> ${ex.why}`); } }
    const loaded = new Set(order);
    js.filter(f => !loaded.has(f) && !/\.min\.js$/.test(f)).forEach(f => add('MINOR', `${C.rel(f)} is never loaded by ${C.rel(entry)} (dead file, or a missing <script> tag?)`));
  }
  // content scans
  const tops = new Map();
  let logCount = 0;
  for (const f of js) {
    const src = fs.readFileSync(f, 'utf8'); const lines = src.split('\n'); const r = C.rel(f);
    if (lines.length > 1500) add('MINOR', `${r} has ${lines.length} lines: split it into smaller files (big files are edited unreliably)`);
    lines.forEach((ln, i) => {
      const at = `${r}:${i + 1}`;
      if (/\b(TODO|FIXME|XXX|HACK)\b/.test(ln)) add('MAJOR', `leftover marker at ${at}: ${ln.trim().slice(0, 100)}`);
      if (/not implemented|unimplemented|placeholder|lorem ipsum|coming soon/i.test(ln) && !/^\s*(\/\/|\*)/.test(ln)) add('MAJOR', `stub/placeholder at ${at}: ${ln.trim().slice(0, 100)}`);
      if (/^\s*debugger\s*;?\s*$/.test(ln)) add('MAJOR', `debugger statement at ${at}`);
      if (/^\s*import\s.+from\s|^\s*export\s+(default|const|function|class)/.test(ln) && !/\.mjs$/.test(f)) add('CRITICAL', `ES module syntax at ${at} in a classic script (breaks the whole file)`);
      if (/\bfetch\s*\(\s*['"`](?!https?:)/.test(ln)) add('MAJOR', `fetch() of a local file at ${at}: blocked over file://. Put data in a .js file (window.DATA = {...}) instead.`);
      if (/console\.log\(/.test(ln) && !/^\s*\/\//.test(ln)) logCount++;
      const m3 = ln.match(/^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)|^(const|let|class|var)\s+([A-Za-z_$][\w$]*)/);
      if (m3) { const name = m3[1] || m3[3], kind = m3[1] ? 'function' : m3[2]; if (!tops.has(name)) tops.set(name, []); tops.get(name).push({ at, kind, file: r }); }
    });
  }
  if (logCount > 15) add('MINOR', `${logCount} console.log calls: remove debug logging (keep warnings/errors)`);
  for (const [name, list] of tops) {
    const filesWith = new Set(list.map(l => l.file));
    if (filesWith.size < 2) continue;
    const hard = list.some(l => l.kind === 'const' || l.kind === 'let' || l.kind === 'class');
    add(hard ? 'CRITICAL' : 'MAJOR', `top-level "${name}" declared in several scripts (${list.map(l => l.at).join(', ')}): ${hard ? 'second declaration throws "already declared" and kills that whole file' : 'later file silently replaces the earlier one'}. Wrap files in (function(){ ... })() or rename.`);
  }
  const order2 = { CRITICAL: 0, MAJOR: 1, MINOR: 2 };
  issues.sort((p, q) => order2[p[0]] - order2[q[0]]);
  const L = [`STATIC — ${js.length} JS files${order.length ? `, ${order.length} loaded by ${C.rel(entry)} in this order: ${order.map(f => C.rel(f)).join(' -> ')}` : ''}`];
  L.push(...(issues.length ? issues.slice(0, 80).map(([s, m]) => `  [${s}] ${m}`) : ['  [OK] no problems found']));
  if (issues.length > 80) L.push(`  ... ${issues.length - 80} more (see devtools/out/static.txt)`);
  const text = L.join('\n');
  C.writeReport('static.txt', [L[0]].concat(issues.map(([s, m]) => `  [${s}] ${m}`)).join('\n'));
  console.log(text);
  return { issues };
};

/*
 * next — "what do I do now?" Prints where the project stands and the next tasks, from
 * PROGRESS.md, the unchecked items at the top of BACKLOG.md, PLAN.md milestones, and the last
 * gate result. Run it at the start of every session and whenever you finish a task.
 *
 *   node devtools/forge.js next
 */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../lib/core');

const read = f => { try { return fs.readFileSync(path.join(C.ROOT, f), 'utf8'); } catch (e) { return null; } };
function section(md, title) {
  const re = new RegExp('^#{1,3}\\s*' + title + '[^\\n]*\\n([\\s\\S]*?)(?=^#{1,3}\\s|(?![\\s\\S]))', 'mi');
  const m = md && md.match(re); return m ? m[1].trim() : null;
}
module.exports = async function next() {
  const L = ['NEXT — where things stand'];
  const progress = read('PROGRESS.md'), plan = read('PLAN.md'), backlog = read('BACKLOG.md');
  if (!progress || !plan) L.push('', 'PLAN.md / PROGRESS.md missing. Run: node devtools/forge.js init   then fill them in (docs/longrun.md, Phase 1).');
  if (progress) {
    for (const s of ['Current', 'Now', 'Status']) { const t = section(progress, s); if (t) { L.push('', `PROGRESS — ${s}:`, ...t.split('\n').slice(0, 12).map(l => '  ' + l)); break; } }
    const nx = section(progress, 'Next'); if (nx) L.push('', 'PROGRESS — Next:', ...nx.split('\n').slice(0, 10).map(l => '  ' + l));
    const kb = section(progress, 'Known bugs'); if (kb) L.push('', 'KNOWN BUGS:', ...kb.split('\n').slice(0, 10).map(l => '  ' + l));
  }
  if (plan) {
    const open = plan.split('\n').filter(l => /^\s*[-*]\s*\[ \]/.test(l)); const done = plan.split('\n').filter(l => /^\s*[-*]\s*\[x\]/i.test(l));
    L.push('', `PLAN: ${done.length} done, ${open.length} open. First open items:`, ...open.slice(0, 8).map(l => '  ' + l.trim()));
  }
  if (backlog) {
    const open = backlog.split('\n').filter(l => /^\s*[-*]\s*\[ \]/.test(l));
    const pri = p => (/\bP0\b/.test(p) ? 0 : /\bP1\b/.test(p) ? 1 : /\bP2\b/.test(p) ? 2 : 3);
    const sorted = open.map((l, i) => ({ l, i })).sort((a, b) => pri(a.l) - pri(b.l) || a.i - b.i).map(o => o.l.trim());
    L.push('', `BACKLOG: ${open.length} open. Top by priority:`, ...sorted.slice(0, 10).map(l => '  ' + l));
    if (open.length < 10) L.push('  Backlog is running low: run a critique pass (docs/longrun.md, "Refilling the backlog") and add at least 20 items.');
  }
  const g = C.readJSON(path.join(C.OUT, 'gate.json'), null);
  if (g) {
    const fails = g.results.filter(r => r.status === 'FAIL');
    L.push('', `LAST GATE (${g.when}): highest tier passed ${g.highest} of target ${g.target}; ${fails.length} failing checks`, ...fails.slice(0, 8).map(f => `  [tier ${f.tier}] ${f.id}: ${f.detail}`));
  } else L.push('', 'No gate run yet: node devtools/forge.js gate');
  const hist = read('devtools/out/gate-history.log');
  if (hist) { const lines = hist.trim().split('\n'); L.push('', 'GATE HISTORY (last 5):', ...lines.slice(-5).map(l => '  ' + l)); }
  L.push('', 'RULE: pick the top item, do it completely, verify with the matching tool, tick it, update PROGRESS.md, then run `next` again. Never stop while the gate is below the target tier.');
  const text = L.join('\n');
  console.log(text);
};

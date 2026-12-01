/*
 * review — builds devtools/out/REVIEW.html: every screenshot (look, playtest, gate) and the sprite
 * contact sheet on one page, with the text reports, so the HUMAN can glance at what the game
 * looks like. Mention this file in your handoff; ask the human for visual feedback.
 *
 *   node devtools/forge.js review
 */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../lib/core');

function pngs(dir) { const out = []; if (!fs.existsSync(dir)) return out; for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) out.push(...pngs(p)); else if (/\.png$/.test(e.name)) out.push(p); } return out.sort(); }
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
module.exports = async function review() {
  const groups = [['Sprite sheet', [path.join(C.OUT, 'sprites.png')].filter(f => fs.existsSync(f))], ['Look', pngs(path.join(C.OUT, 'look'))], ['Gate sweep', pngs(path.join(C.OUT, 'gate'))], ['Playtest', pngs(path.join(C.OUT, 'playtest'))]];
  const reports = ['gate.txt', 'look.txt', 'sprites.txt', 'hear.txt', 'feel.txt', 'sim.txt', 'playtest.txt', 'static.txt', 'palette.txt'].filter(f => fs.existsSync(path.join(C.OUT, f)));
  let html = `<!doctype html><meta charset="utf-8"><title>Game review</title><style>body{font:14px system-ui;background:#16151d;color:#eee;margin:24px}h2{margin-top:32px}figure{display:inline-block;margin:8px;vertical-align:top}img{max-width:560px;border:1px solid #444;border-radius:6px}figcaption{font-size:12px;color:#aaa}details{margin:8px 0}pre{white-space:pre-wrap;background:#0c0b10;padding:12px;border-radius:6px;font-size:12px}</style><h1>Game review — ${new Date().toLocaleString()}</h1><p>Screenshots taken by the devtools. Tell the AI what looks wrong or ugly: it cannot see these images, it only reads text descriptions of them.</p>`;
  for (const [title, files] of groups) { if (!files.length) continue; html += `<h2>${title}</h2>`; for (const f of files) html += `<figure><img src="${esc(path.relative(C.OUT, f).split(path.sep).join('/'))}" loading="lazy"><figcaption>${esc(path.relative(C.OUT, f))}</figcaption></figure>`; }
  html += '<h2>Reports</h2>'; for (const r of reports) html += `<details><summary>${r}</summary><pre>${esc(fs.readFileSync(path.join(C.OUT, r), 'utf8'))}</pre></details>`;
  const file = path.join(C.ensureDir(C.OUT), 'REVIEW.html'); fs.writeFileSync(file, html);
  console.log(`REVIEW page written: ${C.rel(file)} (${groups.reduce((n, g) => n + g[1].length, 0)} images, ${reports.length} reports). Tell the human to open it in a browser.`);
};

/*
 * doctor — checks that the devtools can run, and fixes what it can.
 *   node devtools/forge.js doctor          check Node, Playwright, a browser, the dev hook
 *   node devtools/forge.js doctor --fix    install Playwright into devtools/node_modules (needs internet once)
 * Browser: uses Playwright's Chromium if installed, else Microsoft Edge or Google Chrome already on the PC.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const C = require('../lib/core');

module.exports = async function doctor(flags) {
  const L = ['DOCTOR'];
  const major = Number(process.versions.node.split('.')[0]);
  L.push(`  node ${process.versions.node} ${major >= 18 ? 'OK' : 'TOO OLD (need 18+)'}`);
  let pw = null;
  const tryLoad = () => { for (const t of [path.join(C.DEVTOOLS, 'node_modules', 'playwright'), path.join(C.ROOT, 'node_modules', 'playwright'), 'playwright']) { try { return require(t); } catch (e) { } } return null; };
  pw = tryLoad();
  if (!pw && flags.fix) {
    L.push('  installing playwright into devtools/node_modules ...');
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const r = spawnSync(npm, ['install', '--no-audit', '--no-fund', '--prefix', C.DEVTOOLS, 'playwright'], { stdio: 'inherit', shell: process.platform === 'win32' });
    if (r.status !== 0) L.push('  npm install failed: check the internet connection, then retry'); else pw = tryLoad();
  }
  L.push(`  playwright ${pw ? 'OK' : 'MISSING  -> run: node devtools/forge.js doctor --fix'}`);
  if (pw) {
    let ok = false;
    for (const a of [{}, { channel: 'msedge' }, { channel: 'chrome' }]) { try { const b = await pw.chromium.launch(a); await b.close(); L.push(`  browser OK (${a.channel || 'playwright chromium'})`); ok = true; break; } catch (e) { } }
    if (!ok && flags.fix) { L.push('  no browser found: downloading Playwright Chromium ...'); spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['playwright', 'install', 'chromium'], { stdio: 'inherit', cwd: C.DEVTOOLS, shell: process.platform === 'win32' }); try { const b = await pw.chromium.launch(); await b.close(); ok = true; L.push('  browser OK (playwright chromium)'); } catch (e) { } }
    if (!ok) L.push('  browser MISSING -> install Microsoft Edge or Google Chrome, or run: node devtools/forge.js doctor --fix');
    if (ok) {
      try { const cfg = C.loadConfig(); const { page, logs } = await C.openGame({}, cfg); const h = await page.evaluate(() => window.__game ? Object.keys(window.__game) : null); L.push(`  game ${C.rel(path.resolve(C.ROOT, cfg.entry || 'index.html'))}: ${h ? 'dev hook OK (' + h.join(', ') + ')' : 'loaded, but NO window.__game dev hook'}${logs.pageErrors.length ? '; ERRORS: ' + logs.pageErrors.slice(0, 2).join(' | ') : ''}`); } catch (e) { L.push('  game: ' + String(e.message).split('\n')[0]); }
    }
  }
  const cfgFile = path.join(C.DEVTOOLS, 'forge.config.json');
  L.push(`  forge.config.json ${fs.existsSync(cfgFile) ? 'OK' : 'missing -> node devtools/forge.js init'}`);
  console.log(L.join('\n'));
};

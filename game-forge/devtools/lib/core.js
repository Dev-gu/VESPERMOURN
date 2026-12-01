/*
 * core.js — shared plumbing for all forge commands: args, config, browser, game pages,
 * the step language, screenshots -> text vision, and report formatting.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const url = require('url');
const http = require('http');

const DEVTOOLS = path.resolve(__dirname, '..');
const ROOT = path.resolve(DEVTOOLS, '..');
const OUT = path.join(DEVTOOLS, 'out');

class FriendlyError extends Error { }

// ------------------------------------------------------------------ args + config
function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq > 0) out[a.slice(2, eq)] = a.slice(eq + 1);
      else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) out[a.slice(2)] = argv[++i];
      else out[a.slice(2)] = true;
    } else out._.push(a);
  }
  return out;
}
function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {
    if (fs.existsSync(file)) throw new FriendlyError(`Could not parse ${rel(file)}: ${e.message}`);
    return fallback;
  }
}
function loadConfig() {
  const file = path.join(DEVTOOLS, 'forge.config.json');
  const cfg = readJSON(file, {});
  return Object.assign({ entry: 'index.html', viewport: '1280x720', startSteps: 'click center; wait 300; cmd start; wait 800' }, cfg);
}
const rel = p => path.relative(ROOT, p).split(path.sep).join('/') || '.';
function ensureDir(d) { fs.mkdirSync(d, { recursive: true }); return d; }
function parseVp(s) { const m = String(s || '1280x720').match(/(\d+)\s*[x×]\s*(\d+)/); return m ? { width: +m[1], height: +m[2], name: m[1] + 'x' + m[2] } : { width: 1280, height: 720, name: '1280x720' }; }

// ------------------------------------------------------------------ static server (for ES modules or fetch)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json' };
let server = null;
function serve() {
  if (server) return Promise.resolve(server.base);
  return new Promise(resolve => {
    const s = http.createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const f = path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(f).pipe(res);
    });
    s.listen(0, '127.0.0.1', () => { server = s; s.base = `http://127.0.0.1:${s.address().port}/`; resolve(s.base); });
  });
}
function stopServer() { if (server) { server.close(); server = null; } }

async function entryUrl(flags, cfg) {
  const target = flags.url || cfg.url || cfg.entry || 'index.html';
  if (/^https?:\/\//.test(target)) return target;
  const file = path.resolve(ROOT, target.split('?')[0]);
  const query = target.includes('?') ? '?' + target.split('?').slice(1).join('?') : '';
  if (!fs.existsSync(file)) throw new FriendlyError(`Game entry not found: ${rel(file)}. Pass --url <file or http url> or set "entry" in devtools/forge.config.json.`);
  const html = fs.readFileSync(file, 'utf8');
  const needServe = flags.serve || cfg.serve || /type\s*=\s*["']module["']/.test(html);
  if (needServe) { const base = await serve(); return base + path.relative(ROOT, file).split(path.sep).join('/') + query; }
  return url.pathToFileURL(file).href + query;
}

// ------------------------------------------------------------------ browser
function loadPlaywright() {
  const tries = [path.join(DEVTOOLS, 'node_modules', 'playwright'), path.join(ROOT, 'node_modules', 'playwright'), 'playwright', path.join(DEVTOOLS, 'node_modules', 'playwright-core'), 'playwright-core'];
  for (const t of tries) { try { return require(t); } catch (e) { /* next */ } }
  return null;
}
let _browser = null;
async function getBrowser() {
  if (_browser) return _browser;
  const pw = loadPlaywright();
  if (!pw) throw new FriendlyError('Playwright is not installed. Run:  node devtools/forge.js doctor --fix   (installs it into devtools/node_modules)');
  const args = ['--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
  const attempts = [{}, { channel: 'msedge' }, { channel: 'chrome' }];
  const errors = [];
  for (const a of attempts) {
    try { _browser = await pw.chromium.launch(Object.assign({ args }, a)); return _browser; } catch (e) { errors.push((a.channel || 'bundled chromium') + ': ' + String(e.message).split('\n')[0]); }
  }
  throw new FriendlyError('Could not start any browser.\n  ' + errors.join('\n  ') + '\nFix: run  npx playwright install chromium  inside devtools/, or install Google Chrome / Microsoft Edge.');
}
async function closeAll() { if (_browser) { try { await _browser.close(); } catch (e) { } _browser = null; } stopServer(); }

const PROBE_SRC = fs.readFileSync(path.join(__dirname, 'probe.js'), 'utf8');
const VISION_SRC = fs.readFileSync(path.join(__dirname, 'vision-page.js'), 'utf8');

/** Open the game in a fresh browser context with the probe injected. Returns { page, context, logs, vp }. */
async function openGame(flags, cfg, opts) {
  opts = opts || {};
  const browser = await getBrowser();
  const vp = parseVp(opts.vp || flags.vp || cfg.viewport);
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
  if (opts.probe !== false) await context.addInitScript({ content: PROBE_SRC });
  if (opts.init) await context.addInitScript({ content: opts.init });
  const page = await context.newPage();
  const logs = { console: [], pageErrors: [], failed: [] };
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.console.push(`[${m.type()}] ${m.text()}`.slice(0, 400)); });
  page.on('pageerror', e => logs.pageErrors.push(String(e && (e.stack || e.message) || e).split('\n').slice(0, 4).join(' | ')));
  page.on('requestfailed', r => logs.failed.push(r.url()));
  const u = opts.url || await entryUrl(flags, cfg);
  try { await page.goto(u, { waitUntil: 'load', timeout: 30000 }); } catch (e) { logs.pageErrors.push('page failed to load: ' + e.message.split('\n')[0]); }
  // wait for the dev hook (up to 3 s), then a short settle
  try { await page.waitForFunction(() => !!window.__game, null, { timeout: Number(flags.hookwait || 3000) }); } catch (e) { /* game may not have a hook */ }
  await page.waitForTimeout(Number(flags.settle || cfg.settle || 600));
  return { page, context, logs, vp, url: u };
}

let _visionPage = null;
async function visionPage() {
  if (_visionPage && !_visionPage.isClosed()) return _visionPage;
  const browser = await getBrowser();
  const ctx = await browser.newContext({ viewport: { width: 200, height: 200 } });
  _visionPage = await ctx.newPage();
  await _visionPage.setContent('<!doctype html><html><body></body></html>');
  await _visionPage.addScriptTag({ content: VISION_SRC });
  return _visionPage;
}

// ------------------------------------------------------------------ game hook helpers (page side)
async function hasHook(page) { return page.evaluate(() => !!window.__game).catch(() => false); }
async function gameCmd(page, name, args) {
  return page.evaluate(([n, a]) => {
    if (!window.__game || typeof window.__game.cmd !== 'function') return { error: 'no window.__game.cmd' };
    try { const r = window.__game.cmd(n, ...(a || [])); return { ok: true, result: r === undefined ? null : JSON.parse(JSON.stringify(r)) }; } catch (e) { return { error: String(e && e.message || e) }; }
  }, [name, args || []]);
}
/** Game state + labels mapped to screen px (needs __game.state and __game.toScreen). */
async function gameView(page) {
  return page.evaluate(() => {
    const G = window.__game; if (!G || typeof G.state !== 'function') return null;
    let st; try { st = G.state(); } catch (e) { return { error: 'state() threw: ' + e.message }; }
    const labels = [];
    const ts = typeof G.toScreen === 'function' ? G.toScreen : null;
    const box = (o, space) => {
      if (!ts || o == null || typeof o.x !== 'number') return null;
      const hw = (o.w != null ? o.w : o.r != null ? o.r * 2 : 24) / 2, hh = (o.h != null ? o.h : o.r != null ? o.r * 2 : 24) / 2;
      const ox = space === 'ui' && o.w != null && !o.centered ? o.x + hw : o.x, oy = space === 'ui' && o.h != null && !o.centered ? o.y + hh : o.y;
      const a = ts(ox - hw, oy - hh, space), b = ts(ox + hw, oy + hh, space), c = ts(ox, oy, space);
      if (!a || !b || !c) return null;
      return { x: c.x, y: c.y, w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
    };
    try {
      if (st.player) { const b = box(st.player, 'world'); if (b) labels.push(Object.assign({ label: 'PLAYER', kind: 'player' }, b)); }
      (st.entities || []).slice(0, 400).forEach(e => { const b = box(e, 'world'); if (b) labels.push(Object.assign({ label: (e.type || e.kind || 'entity') + (e.id != null ? '#' + e.id : ''), kind: 'entity' }, b)); });
      (st.ui || []).slice(0, 100).forEach(u => { const b = box(u, 'ui'); if (b) labels.push(Object.assign({ label: 'ui:' + (u.id || u.text || '?'), kind: 'ui', text: u.text }, b)); });
    } catch (e) { return { state: st, labels, error: 'toScreen threw: ' + e.message }; }
    return { state: st, labels };
  }).catch(e => ({ error: String(e.message || e) }));
}
async function probeSummary(page) { return page.evaluate(() => window.__probe ? window.__probe.summary() : null).catch(() => null); }
async function probeTexts(page) { return page.evaluate(() => window.__probe ? window.__probe.frameTexts() : []).catch(() => []); }
async function domTexts(page) { return page.evaluate(() => window.__probe ? window.__probe.domTexts() : []).catch(() => []); }
async function gamePalette(page) {
  return page.evaluate(() => {
    const p = (window.__game && window.__game.palette) || (window.Art && window.Art.palette && window.Art.palette());
    if (!p) return null;
    return Object.entries(p).filter(([k, v]) => typeof v === 'string' && /^#|^rgb/.test(v) && !/rgba\([^)]*,\s*0?\.\d+\)/.test(v)).map(([name, hex]) => ({ name, hex }));
  }).catch(() => null);
}

// ------------------------------------------------------------------ screenshots -> text
async function analyzeShot(buf, opts) {
  const vp = await visionPage();
  return vp.evaluate(([b64, o]) => window.__analyze(b64, o), [buf.toString('base64'), opts]);
}

/** Take a screenshot of the game page and turn it into a text report. Returns { text, data, file }. */
async function shoot(page, label, ctx) {
  ctx = ctx || {};
  const dir = ensureDir(ctx.outDir || path.join(OUT, 'look'));
  const n = (ctx.counter = (ctx.counter || 0) + 1);
  const file = path.join(dir, `${String(n).padStart(2, '0')}_${String(label).replace(/[^\w.-]+/g, '-').slice(0, 40)}.png`);
  // read the game state right before the screenshot so moving things still line up
  const view = ctx.noState ? null : await gameView(page);
  const buf = await page.screenshot({ path: file });
  const texts = await probeTexts(page);
  const dom = ctx.dom === false ? [] : await domTexts(page);
  const palette = ctx.palette === undefined ? (ctx.palette = await gamePalette(page)) : ctx.palette;
  const a = await analyzeShot(buf, {
    palette: ctx.autoPalette ? null : palette, grid: ctx.grid || 64, zoom: ctx.zoom || null,
    texts: texts.concat(dom.map(d => ({ s: d.s, kind: 'fill', x0: d.x0, y0: d.y0, x1: d.x1, y1: d.y1, fill: d.fill, size: d.size, dom: true }))),
    labels: view && view.labels ? view.labels : [], prevSig: ctx.zoom ? null : ctx.prevSig || null, maxObjects: ctx.maxObjects || 25,
  });
  if (!ctx.zoom && a && a.sig) ctx.prevSig = a.sig;
  const summary = await probeSummary(page);
  ctx.lastChecks = [];
  const text = formatShot(label, a, { view, texts, dom, summary, vp: page.viewportSize(), file, compact: ctx.compact, zoom: ctx.zoom, ctx });
  return { text, data: a, file, view, texts, summary, checks: ctx.lastChecks || [] };
}

// ------------------------------------------------------------------ report formatting
function sevLine(sev, msg) { return `  [${sev}] ${msg}`; }
function compactState(st) {
  if (!st) return '';
  const parts = [];
  for (const k of ['screen', 'mode', 'level', 'wave', 'stage', 'round', 'score', 'time', 'paused']) if (st[k] != null) parts.push(`${k}=${typeof st[k] === 'number' ? Math.round(st[k] * 100) / 100 : st[k]}`);
  if (st.player) { const p = st.player; const pp = []; for (const k of ['x', 'y', 'vx', 'vy', 'hp', 'maxHp', 'onGround']) if (p[k] != null) pp.push(`${k}:${typeof p[k] === 'number' ? Math.round(p[k] * 10) / 10 : p[k]}`); parts.push(`player{${pp.join(' ')}}`); }
  if (st.entities) parts.push(`entities=${st.entities.length}`);
  return parts.join('  ');
}
function gridBlock(a) {
  const lines = [];
  let head = '     ';
  for (let c = 0; c < a.cols; c++) head += c % 8 === 0 ? String(c).padEnd(Math.min(8, a.cols - c), ' ').slice(0, 8) : '';
  lines.push(head.replace(/\s+$/, ''));
  a.grid.forEach((row, r) => lines.push(String(r).padStart(3, ' ') + '  ' + row));
  return lines;
}
function collectChecks(a, x) {
  const checks = [];
  const s = x.summary;
  if (s) {
    s.errors.slice(0, 8).forEach(e => checks.push(['CRITICAL', `${e.type}: ${e.msg}${e.at ? ' @ ' + e.at : ''}`]));
    s.badText.slice(0, 8).forEach(b => checks.push(['CRITICAL', `drew text "${b.text}" (broken value)  from: ${b.stack}`]));
    s.nonFinite.slice(0, 6).forEach(n => checks.push(['CRITICAL', `${n.call}() got ${n.value} (args: ${n.args})  from: ${n.stack}`]));
    if (s.saveLeak) checks.push(['MAJOR', `ctx.save() without matching restore() (depth ${s.saveLeak.depth})  from: ${s.saveLeak.stack}`]);
  }
  if (!x.zoom) {
    if (a.stats.colors <= 2 || a.stats.bgShare > 99.5) checks.push(['CRITICAL', `screen is blank or nearly blank (${a.stats.colors} colours, background covers ${a.stats.bgShare}%)`]);
    else if (a.stats.bgShare > 97.5) checks.push(['MAJOR', `screen is nearly empty: background covers ${a.stats.bgShare}% (is everything drawn? is it too sparse?)`]);
    if (a.stats.offPalettePct > 8 && a.palette.some(p => !p.auto)) checks.push(['MINOR', `${a.stats.offPalettePct}% of pixels are far from the game palette (stray colours or heavy gradients)`]);
    if (a.stats.lightnessRange < 0.15 && a.stats.colors > 2) checks.push(['MINOR', `very low value range (${a.stats.lightnessRange}): everything is a similar brightness, hard to read`]);
  }
  const paused = !!(x.view && x.view.state && (x.view.state.paused || /pause|menu|settings|dialog/i.test(x.view.state.screen || '')));
  for (const t of a.texts) for (const i of t.issues) {
    if ((/no pixels of the text colour/.test(i) || /letters are visible/.test(i)) && paused) continue;   // text under a menu overlay is expected
    checks.push([/off-screen|cut off/.test(i) ? 'MAJOR' : /low contrast/.test(i) ? 'MAJOR' : 'MINOR', `text "${t.s}" at (${t.x},${t.y}): ${i}`]);
  }
  for (const o of a.overlaps) checks.push(['MAJOR', `text "${o.a}" overlaps "${o.b}" near (${o.x},${o.y})`]);
  const vh = (x.vp && x.vp.height) || a.height;
  const tiny = new Set();
  for (const t of (x.texts || []).concat(x.dom || [])) {
    const s720 = t.size720 != null ? t.size720 : t.size != null ? t.size * 720 / vh : null;
    if (s720 != null && s720 < 11.5 && !tiny.has(t.s)) { tiny.add(t.s); checks.push([s720 < 9 ? 'MAJOR' : 'MINOR', `text "${t.s}" is tiny: ${s720}px at 720p (aim >= 14px, never < 12px)`]); }
  }
  for (const d of (x.dom || [])) for (const i of d.issues || []) checks.push(['MAJOR', `DOM text "${d.s}": ${i}`]);
  const crowded = x.view && x.view.labels && x.view.labels.length > 40;
  if (!crowded && !paused) for (const inv of a.invisible.slice(0, 6)) checks.push(['MAJOR', `${inv.label} is at (${Math.round(inv.x)},${Math.round(inv.y)}) in game state but nothing visible was found there (same colour as background? not drawn? off-camera?)`]);
  if (!paused) for (const o of a.objects) if (o.standout && o.standout.deltaE < 0.12 && o.standout.contrast < 2) checks.push(['MAJOR', `PLAYER blends into its surroundings: ${o.standout.playerColor} vs ${o.standout.around} (contrast ${o.standout.contrast}:1, colour distance ${o.standout.deltaE}; aim for distance >= 0.15 or contrast >= 3)`]);
  return checks;
}
function formatShot(label, a, x) {
  const L = [];
  const st = x.view && x.view.state;
  if (!a || a.error) { L.push(`=== SHOT "${label}" — analysis failed: ${a && a.error}`); return L.join('\n'); }
  L.push(`=== SHOT "${label}"  ${a.width}x${a.height}${x.zoom ? `  ZOOM x=${a.region.x} y=${a.region.y} w=${a.region.w} h=${a.region.h}` : ''}  file: ${rel(x.file)}`);
  if (st) L.push(`state: ${compactState(st)}`);
  if (x.view && x.view.error) L.push(`state: (hook problem) ${x.view.error}`);
  const checks = collectChecks(a, x);
  const order = { CRITICAL: 0, MAJOR: 1, MINOR: 2 };
  checks.sort((p, q) => order[p[0]] - order[q[0]]);
  if (x.ctx) x.ctx.lastChecks = checks;
  L.push('CHECKS:');
  if (!checks.length) L.push('  [OK] no automatic problems found in this shot (still read the grid and objects below)');
  const seen = new Set();
  checks.forEach(([sv, m]) => { const k = sv + m; if (!seen.has(k)) { seen.add(k); L.push(sevLine(sv, m)); } });
  // ---- text
  const tx = a.texts.filter(t => !t.hidden && !t.issues.some(i => /completely off-screen/.test(i)));
  if (tx.length) {
    L.push(`TEXT ON SCREEN (${tx.length}${a.textBlobs ? '' : ''}): position = top-left px, size = px on this screen`);
    tx.slice(0, x.compact ? 12 : 40).forEach(t => L.push(`  "${t.s}"  at (${t.x},${t.y}) ${t.w}x${t.h}  ${t.size ? Math.round(t.size) + 'px' : ''}  ${t.fill || ''}${t.stroke ? ' outlined ' + t.stroke : ''}${t.contrast ? '  contrast ' + t.contrast + ':1' : ''}`));
    if (tx.length > (x.compact ? 12 : 40)) L.push(`  ... ${tx.length - (x.compact ? 12 : 40)} more`);
  } else L.push('TEXT ON SCREEN: none detected (canvas text is detected automatically; DOM text too)');
  // ---- objects
  const bgNames = new Set(a.palette.filter(p => /^bg\d*$|^floor|^ground|^decor/i.test(p.name)).map(p => p.letter));
  const isDecor = o => !o.label && o.colors && o.colors.split('+').every(l => bgNames.has(l));
  const decor = a.objects.filter(isDecor), objs = a.objects.filter(o => !isDecor(o));
  L.push(`OBJECTS (${a.objectCount} found; ${objs.length} listed top-to-bottom; x,y = centre px; letters = colours from legend${decor.length ? `; ${decor.length} small background decorations not listed` : ''}):`);
  objs.forEach((o, i) => L.push(`  ${String(i + 1).padStart(2)}. ${o.colors.padEnd(7)} at (${o.x},${o.y}) ${o.w}x${o.h} ${o.shape}${o.touchesEdge ? ' [touches edge]' : ''}${o.label ? '  <= ' + o.label : ''}${o.standout ? `  (stands out: contrast ${o.standout.contrast}:1, distance ${o.standout.deltaE})` : ''}`));
  if (!objs.length) L.push('  (none: only background-like areas)');
  if (x.compact) {
    L.push(`COMPOSITION (% non-background, 3x3): ${a.composition.slice(0, 3).join(' ')} / ${a.composition.slice(3, 6).join(' ')} / ${a.composition.slice(6).join(' ')}${a.motion ? `   MOTION since last shot: ${a.motion.changedPct}% of cells` : ''}`);
    return L.join('\n');
  }
  // ---- palette + grid
  L.push(`LEGEND (letter = colour, % of ${x.zoom ? 'region' : 'screen'}; '.' = most common colour):`);
  a.palette.filter(p => p.share >= 0.1).forEach(p => L.push(`  ${p.letter}  ${p.hex}  ${p.name.padEnd(20)} ${String(p.share).padStart(5)}%${p.pattern ? '  (background pattern)' : p.background ? '  (large flat area)' : ''}${p.auto && a.palette.some(q => !q.auto) ? '  NOT IN GAME PALETTE' : ''}`));
  L.push(`GRID ${a.cols}x${a.rows} (each cell ~${a.cellPx}px; column numbers on top, row numbers on the left):`);
  gridBlock(a).forEach(l => L.push(l));
  L.push(`COMPOSITION (% non-background per region):  top ${a.composition.slice(0, 3).join(' | ')}   middle ${a.composition.slice(3, 6).join(' | ')}   bottom ${a.composition.slice(6).join(' | ')}`);
  if (a.motion) {
    L.push(`MOTION since previous shot: ${a.motion.changedPct}% of cells changed ('#' = changed):`);
    a.motion.grid.forEach(l => L.push('     ' + l));
  }
  return L.join('\n');
}

// ------------------------------------------------------------------ the step language
/**
 * Steps are separated by ';' or new lines. Lines starting with # are comments.
 *   wait 500 | key Enter | down d | up d | hold d 800 | hold w+d 600 | click 640 360 | click center |
 *   click @play (UI element id from __game.state().ui) | move 100 200 | type hello | cmd start |
 *   cmd goto "settings" | cmd level 5 | eval <js> | expect <js expression> | shot label |
 *   zoom label x y w h | state | resize 1024 768 | blur | focus | mash 2000 | bot 5000 | log text | reload
 */
function parseSteps(src) {
  // comments first (a comment may contain ';'), then split each line on ';'
  return String(src || '').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'))
    .flatMap(l => l.split(';')).map(s => s.trim()).filter(Boolean);
}
function splitArgs(s) {
  const out = []; const re = /"([^"]*)"|'([^']*)'|(\S+)/g; let m;
  while ((m = re.exec(s))) out.push(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]);
  return out;
}
function coerce(v) { if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v); if (v === 'true') return true; if (v === 'false') return false; if (/^[[{]/.test(v)) { try { return JSON.parse(v); } catch (e) { } } return v; }
const KEYMAP = { space: 'Space', enter: 'Enter', esc: 'Escape', escape: 'Escape', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', tab: 'Tab', shift: 'Shift' };
const keyName = k => KEYMAP[k.toLowerCase()] || (k.length === 1 ? k : k);

async function runSteps(page, steps, ctx) {
  ctx = ctx || {}; const out = ctx.out || (ctx.out = []); const failures = ctx.failures || (ctx.failures = []);
  const vp = page.viewportSize();
  for (const raw of steps) {
    const [cmd, ...rest] = splitArgs(raw); const c = (cmd || '').toLowerCase();
    try {
      switch (c) {
        case 'wait': await page.waitForTimeout(Number(rest[0] || 500)); break;
        case 'key': case 'press': await page.keyboard.press(keyName(rest[0])); break;
        case 'down': await page.keyboard.down(keyName(rest[0])); break;
        case 'up': await page.keyboard.up(keyName(rest[0])); break;
        case 'hold': { const keys = rest[0].split('+').map(keyName); for (const k of keys) await page.keyboard.down(k); await page.waitForTimeout(Number(rest[1] || 500)); for (const k of keys.reverse()) await page.keyboard.up(k); break; }
        case 'click': case 'move': {
          let px, py;
          if (rest[0] === 'center' || !rest.length) { px = vp.width / 2; py = vp.height / 2; }
          else if (rest[0].startsWith('@')) {
            const id = rest[0].slice(1); const v = await gameView(page);
            const L = v && v.labels && v.labels.find(l => l.kind === 'ui' && (l.label === 'ui:' + id || (l.text && l.text.toLowerCase() === id.toLowerCase())));
            if (!L) throw new Error(`no UI element "${id}" in __game.state().ui`);
            px = L.x; py = L.y;
          } else { px = Number(rest[0]); py = Number(rest[1]); }
          if (c === 'move') await page.mouse.move(px, py); else await page.mouse.click(px, py);
          break;
        }
        case 'type': await page.keyboard.type(rest.join(' ')); break;
        case 'cmd': { const r = await gameCmd(page, rest[0], rest.slice(1).map(coerce)); if (r.error) throw new Error('cmd ' + rest[0] + ': ' + r.error); if (r.result != null && ctx.verbose) out.push(`cmd ${rest[0]} -> ${JSON.stringify(r.result).slice(0, 300)}`); break; }
        case 'eval': { const r = await page.evaluate(code => { try { const v = (0, eval)(code); return { v: v === undefined ? null : JSON.parse(JSON.stringify(v)) }; } catch (e) { return { e: String(e.message || e) }; } }, raw.slice(5)); if (r.e) throw new Error(r.e); out.push(`eval -> ${JSON.stringify(r.v).slice(0, 500)}`); break; }
        case 'expect': { const r = await page.evaluate(code => { try { return { v: !!(0, eval)(code) }; } catch (e) { return { e: String(e.message || e) }; } }, raw.slice(7)); if (r.e || !r.v) { const msg = `EXPECT FAILED: ${raw.slice(7)}${r.e ? ' (' + r.e + ')' : ''}`; failures.push(msg); out.push(msg); } else out.push(`expect ok: ${raw.slice(7)}`); break; }
        case 'shot': { const s = await shoot(page, rest.join(' ') || 'shot', ctx); out.push(s.text); (ctx.shots || (ctx.shots = [])).push(s); break; }
        case 'zoom': { const [label, zx, zy, zw, zh] = rest; const s = await shoot(page, 'zoom-' + label, Object.assign({}, ctx, { zoom: { x: +zx, y: +zy, w: +zw, h: +zh }, grid: Math.min(96, Math.max(24, Math.round(+zw / 6))), counter: ctx.counter })); ctx.counter = (ctx.counter || 0) + 1; out.push(s.text); break; }
        case 'state': { const v = await gameView(page); out.push('STATE: ' + (v && v.state ? JSON.stringify(v.state).slice(0, 2500) : '(no __game.state)')); break; }
        case 'resize': await page.setViewportSize({ width: Number(rest[0]), height: Number(rest[1]) }); await page.waitForTimeout(300); break;
        case 'blur': await page.evaluate(() => { window.dispatchEvent(new Event('blur')); document.dispatchEvent(new Event('visibilitychange')); }); break;
        case 'focus': await page.evaluate(() => window.dispatchEvent(new Event('focus'))); break;
        case 'mash': { const end = Date.now() + Number(rest[0] || 1500); const keys = ['w', 'a', 's', 'd', 'ArrowUp', 'ArrowLeft', 'Space', 'Enter', 'Escape', 'e', 'q']; while (Date.now() < end) { await page.keyboard.press(keys[Math.floor(Math.random() * keys.length)]); } break; }
        case 'bot': { const r = await gameCmd(page, 'bot', [true]); if (r.error) throw new Error('bot needs __game.cmd("bot", true) support: ' + r.error); await page.waitForTimeout(Number(rest[0] || 5000)); await gameCmd(page, 'bot', [false]); break; }
        case 'reload': await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(800); ctx.prevSig = null; break;
        case 'log': out.push('# ' + rest.join(' ')); break;
        default: throw new Error(`unknown step "${cmd}"`);
      }
    } catch (e) {
      const msg = `STEP FAILED: "${raw}" -> ${String(e.message).split('\n')[0]}`;
      failures.push(msg); out.push(msg);
    }
  }
  return ctx;
}

/** How to reach a screen: forge.config.json "screenSteps" wins; sensible defaults otherwise. */
function screenSteps(cfg, sc) {
  if (cfg.screenSteps && cfg.screenSteps[sc]) return cfg.screenSteps[sc];
  if (sc === (cfg.playScreen || 'play')) return 'cmd start; wait 1200';
  if (/pause/i.test(sc)) return 'cmd start; wait 900; cmd pause; wait 500';
  return `cmd goto ${sc}; wait 700`;
}
function writeReport(name, text) {
  const f = path.join(ensureDir(OUT), name);
  fs.writeFileSync(f, text);
  return f;
}
function logsBlock(logs, summary) {
  const L = [];
  if (logs.pageErrors.length) { L.push('UNCAUGHT EXCEPTIONS:'); [...new Set(logs.pageErrors)].slice(0, 10).forEach(e => L.push('  ' + e)); }
  const errs = logs.console.filter(c => c.startsWith('[error]'));
  if (errs.length) { L.push('CONSOLE ERRORS:'); [...new Set(errs)].slice(0, 10).forEach(e => L.push('  ' + e)); }
  const warns = logs.console.filter(c => c.startsWith('[warning]'));
  if (warns.length) { L.push(`CONSOLE WARNINGS (${warns.length}):`); [...new Set(warns)].slice(0, 6).forEach(e => L.push('  ' + e)); }
  if (logs.failed.length) { L.push('FAILED FILE LOADS (wrong path or case?):'); [...new Set(logs.failed)].slice(0, 10).forEach(e => L.push('  ' + e)); }
  if (summary) L.push(`PERF: ~${summary.fps || '?'} fps median, p95 frame ${summary.p95FrameMs || '?'} ms, worst ${summary.worstFrameMs || '?'} ms, ${summary.drawCallsLastFrame} draw calls last frame (max ${summary.maxDrawCalls})  [headless numbers: compare runs, don't trust absolutes]`);
  return L.join('\n');
}

module.exports = {
  ROOT, DEVTOOLS, OUT, FriendlyError, parseArgs, readJSON, loadConfig, rel, ensureDir, parseVp,
  entryUrl, serve, getBrowser, closeAll, openGame, visionPage, hasHook, gameCmd, gameView, probeSummary, probeTexts, domTexts, gamePalette,
  analyzeShot, shoot, formatShot, collectChecks, screenSteps, parseSteps, runSteps, splitArgs, coerce, writeReport, logsBlock, compactState,
};

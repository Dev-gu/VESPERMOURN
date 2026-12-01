/*
 * hear — the audio lab. You cannot listen, so this renders every registered sound offline
 * and measures it: peak and average loudness (dBFS), length, attack, brightness (spectral
 * centroid), clipping, and a loudness envelope drawn with block characters. Then it compares
 * sounds with each other (too loud / too quiet / harsh / duplicates) and checks music.
 *
 *   node devtools/forge.js hear                 all sounds + music
 *   node devtools/forge.js hear --filter hit    only sounds whose name contains "hit"
 *   node devtools/forge.js hear --no-music
 *
 * Contract: __game.sounds = { name: (ctx, destination, when) => durationSeconds }   (Sfx.toolRegistry())
 *           __game.music  = { styles: [...], render(ctx, destination, seconds, style) } (Music.toolHook())
 * Numbers are measured BEFORE bus volumes and the master compressor, i.e. the raw sound.
 */
'use strict';
const C = require('../lib/core');

const LAB = async function (args) {
  const G = window.__game;
  if (!G || !G.sounds) return { error: 'window.__game.sounds is missing. With sfx.js: __game.sounds = Sfx.toolRegistry() (after all Sfx.define calls).' };
  const SR = 44100;
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]];[im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr; re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
    }
  }
  const db = v => v > 0 ? Math.round(20 * Math.log10(v) * 10) / 10 : -120;
  function analyse(buf, sr, label) {
    const ch = buf.numberOfChannels, n = buf.length, mono = new Float32Array(n);
    for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
    let peak = 0, clip = 0, dc = 0;
    for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; if (a >= 0.999) clip++; } }
    for (let i = 0; i < n; i++) dc += mono[i];
    // envelope in 5 ms windows
    const win = Math.round(sr * 0.005), env = [];
    for (let i = 0; i < n; i += win) { let s = 0; const e = Math.min(n, i + win); for (let j = i; j < e; j++) s += mono[j] * mono[j]; env.push(Math.sqrt(s / Math.max(1, e - i))); }
    const thr = Math.max(peak * 0.0056, 1e-5); // -45 dB below peak
    let first = env.findIndex(v => v > thr), last = env.length - 1 - [...env].reverse().findIndex(v => v > thr);
    if (first < 0) return { label, silent: true, peakDb: db(peak) };
    const active = env.slice(first, last + 1);
    const rms = Math.sqrt(active.reduce((a, v) => a + v * v, 0) / active.length);
    const envPeak = Math.max(...active); const attackIdx = active.findIndex(v => v >= envPeak * 0.9);
    // spectral centroid over the loudest part
    const N = 2048; let num = 0, den = 0;
    const start = (first + Math.max(0, attackIdx)) * win;
    for (let f = 0; f < 4; f++) {
      const off = start + f * N; if (off + N > n) break;
      const re = new Float32Array(N), im = new Float32Array(N);
      for (let i = 0; i < N; i++) re[i] = mono[off + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));
      fft(re, im);
      for (let k = 1; k < N / 2; k++) { const m = Math.hypot(re[k], im[k]); num += m * k * sr / N; den += m; }
    }
    const centroid = den ? Math.round(num / den) : 0;
    // sparkline of the active part (40 columns)
    const bars = '▁▂▃▄▅▆▇█', cols = Math.min(40, active.length), spark = [];
    for (let c = 0; c < cols; c++) { const a = Math.floor(c * active.length / cols), b = Math.max(a + 1, Math.floor((c + 1) * active.length / cols)); let m = 0; for (let i = a; i < b; i++) m = Math.max(m, active[i]); const lvl = m <= 0 ? 0 : Math.max(0, Math.min(7, Math.round((db(m) - db(envPeak) + 40) / 40 * 7))); spark.push(bars[lvl]); }
    return {
      label, peakDb: db(peak), rmsDb: db(rms), lengthMs: Math.round((last - first + 1) * 5), startMs: first * 5, attackMs: Math.max(0, attackIdx) * 5,
      centroid, clip, dc: Math.round(dc / n * 1000) / 1000, spark: spark.join(''),
    };
  }
  const out = { sounds: [], music: [], volumes: window.Sfx && Sfx.volumes ? Object.assign({}, Sfx.volumes) : null };
  for (const name of Object.keys(G.sounds).filter(n => !args.filter || n.toLowerCase().includes(args.filter.toLowerCase()))) {
    try {
      const ctx = new OfflineAudioContext(2, SR * 4, SR);
      const d = G.sounds[name](ctx, ctx.destination, 0.01);
      const buf = await ctx.startRendering();
      const r = analyse(buf, SR, name); r.declared = typeof d === 'number' ? Math.round(d * 1000) : null;
      out.sounds.push(r);
    } catch (e) { out.sounds.push({ label: name, error: String(e.message || e) }); }
  }
  if (args.music && G.music && typeof G.music.render === 'function') {
    for (const style of (G.music.styles || ['default']).slice(0, 8)) {
      try {
        const sr = 22050, secs = 16;
        const ctx = new OfflineAudioContext(2, sr * secs, sr);
        G.music.render(ctx, ctx.destination, secs - 0.5, style);
        const buf = await ctx.startRendering();
        const r = analyse(buf, sr, style);
        // loudness per second, to see structure and gaps
        const d = buf.getChannelData(0), perSec = [];
        for (let s = 0; s < secs; s++) { let q = 0; for (let i = s * sr; i < (s + 1) * sr; i++) q += d[i] * d[i]; perSec.push(db(Math.sqrt(q / sr))); }
        r.perSec = perSec;
        out.music.push(r);
      } catch (e) { out.music.push({ label: style, error: String(e.message || e) }); }
    }
  }
  return out;
};

module.exports = async function hear(flags) {
  const cfg = C.loadConfig();
  const { page } = await C.openGame(flags, cfg, { probe: false });
  const res = await page.evaluate(LAB, { filter: flags.filter || null, music: !flags['no-music'] });
  if (res.error) throw new C.FriendlyError(res.error);
  const L = [], issues = [];
  const ok = res.sounds.filter(s => !s.error && !s.silent);
  const med = arr => { const a = arr.slice().sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : 0; };
  const medRms = med(ok.map(s => s.rmsDb)), medPeak = med(ok.map(s => s.peakDb));
  const isUi = n => /hover|click|tick|select|menu|ui|cursor|confirm|back|open|close|type/i.test(n);
  for (const s of res.sounds) {
    if (s.error) { issues.push(['CRITICAL', `sound "${s.label}" failed to render: ${s.error}`]); continue; }
    if (s.silent) { issues.push(['CRITICAL', `sound "${s.label}" is SILENT (peak ${s.peakDb} dB)`]); continue; }
    if (s.clip > 0 || s.peakDb > -0.3) issues.push(['MAJOR', `"${s.label}" clips (peak ${s.peakDb} dBFS, ${s.clip} clipped samples): lower its vol`]);
    if (s.rmsDb > medRms + 8) issues.push(['MAJOR', `"${s.label}" is much LOUDER than the rest (${s.rmsDb} dB avg vs median ${medRms} dB): it will dominate the mix`]);
    if (s.rmsDb < medRms - 14 && !isUi(s.label)) issues.push(['MINOR', `"${s.label}" is much quieter than the rest (${s.rmsDb} dB vs median ${medRms} dB): may be inaudible in action`]);
    if (isUi(s.label) && s.lengthMs > 300) issues.push(['MINOR', `UI sound "${s.label}" is long (${s.lengthMs} ms): UI sounds should be < 200 ms`]);
    if (s.centroid > 5500 && s.rmsDb > medRms - 3 && s.lengthMs > 120) issues.push(['MINOR', `"${s.label}" is very bright (centroid ${s.centroid} Hz) and loud: fatiguing if repeated; add a lowpass filter`]);
    if (s.lengthMs > 2500 && !/music|ambience|ambient|loop|win|lose|fanfare/i.test(s.label)) issues.push(['MINOR', `"${s.label}" lasts ${s.lengthMs} ms: long sounds pile up when repeated`]);
    if (Math.abs(s.dc) > 0.02) issues.push(['MINOR', `"${s.label}" has DC offset ${s.dc} (clicks on start/stop)`]);
  }
  for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) {
    const a = ok[i], b = ok[j];
    if (Math.abs(a.lengthMs - b.lengthMs) <= Math.max(10, a.lengthMs * 0.04) && Math.abs(a.centroid - b.centroid) <= Math.max(60, a.centroid * 0.04) && Math.abs(a.rmsDb - b.rmsDb) < 0.8 && a.spark === b.spark)
      issues.push(['MINOR', `"${a.label}" and "${b.label}" measure identical: give each its own voice (Sfx.mutate with a different seed)`]);
  }
  for (const m of res.music) {
    if (m.error) { issues.push(['MAJOR', `music "${m.label}" failed to render: ${m.error}`]); continue; }
    if (m.silent) { issues.push(['MAJOR', `music "${m.label}" is silent`]); continue; }
    if (m.clip > 0) issues.push(['MAJOR', `music "${m.label}" clips`]);
    const v = res.volumes, busDb = v && v.music && v.sfx ? 20 * Math.log10(v.music / v.sfx) : 0;
    const eff = Math.round((m.rmsDb + busDb) * 10) / 10;
    m.effective = eff;
    if (ok.length && eff > medRms - 5) issues.push(['MAJOR', `music "${m.label}" plays at about ${eff} dB (after bus volumes) vs effects ${medRms} dB: music should sit 6-12 dB under effects`]);
    else if (ok.length && eff < medRms - 18) issues.push(['MINOR', `music "${m.label}" is very quiet (${eff} dB after bus volumes vs effects ${medRms} dB)`]);
    const gaps = m.perSec.slice(1, -1).filter(v => v < m.rmsDb - 20).length;
    if (gaps > 2) issues.push(['MINOR', `music "${m.label}" has ${gaps} near-silent seconds in 16 s (gaps or a broken loop?)`]);
  }
  const order = { CRITICAL: 0, MAJOR: 1, MINOR: 2 };
  issues.sort((p, q) => order[p[0]] - order[q[0]]);
  L.push(`AUDIO LAB — ${res.sounds.length} sounds, ${res.music.length} music styles  (median sound: ${medRms} dB avg, ${medPeak} dB peak)`);
  L.push('CHECKS:', ...(issues.length ? issues.map(([s, m]) => `  [${s}] ${m}`) : ['  [OK] no automatic problems']));
  L.push('', 'SOUNDS   (avg/peak in dBFS; length = audible part; bright = spectral centroid: <1000 dull/boomy, 1000-3000 warm, 3000-5000 bright, >5000 piercing)');
  L.push('  name                 avg    peak   length  attack  bright   envelope (loudness over its length)');
  for (const s of res.sounds) {
    if (s.error || s.silent) { L.push(`  ${s.label.padEnd(20)} ${s.error ? 'ERROR' : 'SILENT'}`); continue; }
    L.push(`  ${s.label.padEnd(20)} ${String(s.rmsDb).padStart(6)} ${String(s.peakDb).padStart(6)} ${String(s.lengthMs + 'ms').padStart(8)} ${String(s.attackMs + 'ms').padStart(7)} ${String(s.centroid + 'Hz').padStart(8)}   ${s.spark}`);
  }
  if (res.music.length) {
    L.push('', 'MUSIC (16 s rendered; per-second loudness in dB):');
    for (const m of res.music) {
      if (m.error || m.silent) { L.push(`  ${m.label}: ${m.error || 'SILENT'}`); continue; }
      L.push(`  ${m.label.padEnd(10)} avg ${m.rmsDb} dB raw (${m.effective} dB after music/sfx bus volumes), peak ${m.peakDb} dB, bright ${m.centroid} Hz`);
      L.push(`             ${m.perSec.map(v => String(Math.round(v))).join(' ')}`);
    }
  }
  const text = L.join('\n');
  C.writeReport('hear.txt', text);
  await page.context().close();
  console.log(text);
  return { issues };
};

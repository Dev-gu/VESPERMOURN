/*
 * sfx.js — Game Forge audio kit. Zero dependencies, Web Audio only, no sound files.
 * Defines window.Sfx and window.Music.
 *
 * Why this exists: a text-only model cannot hear. This kit gives it tuned presets that
 * already sound right, safe mixing (bus volumes, compressor + limiter, voice limits,
 * anti-spam gaps), and an offline render path so `node devtools/forge.js hear` can MEASURE
 * every sound (loudness, length, brightness, clipping) and print the numbers as text.
 *
 *   Sfx.autoUnlock()                    call once at boot; audio starts on first click/key
 *   Sfx.define('hit', 'hit')            from a preset
 *   Sfx.define('slimeHit', Sfx.mutate(Sfx.presets.hit, 0.3, 7))   a seeded variation
 *   Sfx.define('zap2', { wave:'sawtooth', freq:1800, freqEnd:200, decay:0.12, vol:0.22 })
 *   Sfx.play('hit', { pitch: 1.1, vol: 0.8, pan: -0.3 })
 *   Sfx.setVolume('music', 0.4)        buses: master, sfx, ui, music
 *   Music.play('action', { seed: 3 }); Music.setIntensity(0.8); Music.stop(1)
 *   window.__game.sounds = Sfx.toolRegistry();  window.__game.music = Music.toolHook();
 *
 * Full reference: devtools/docs/audio.md
 */
(function (root) {
  'use strict';

  const Sfx = {};
  let ac = null, masterGain = null;
  const buses = {};
  const volumes = Sfx.volumes = { master: 0.8, sfx: 0.9, ui: 0.75, music: 0.45 };
  const registry = {};
  const voices = {};        // name -> array of end times
  const lastPlay = {};      // name -> last start time
  const noiseBuffers = new WeakMap();

  // ---------------------------------------------------------------- context + mixing
  function buildGraph(ctx, dest) {
    // master -> compressor (glue) -> limiter -> destination
    const master = ctx.createGain(); master.gain.value = volumes.master;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.15;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    master.connect(comp); comp.connect(lim); lim.connect(dest || ctx.destination);
    const b = {};
    for (const name of ['sfx', 'ui', 'music']) { const g = ctx.createGain(); g.gain.value = volumes[name]; g.connect(master); b[name] = g; }
    return { master, buses: b };
  }
  Sfx.context = function () { return ac; };
  /** Create/resume the AudioContext. Must run inside a user gesture the first time. */
  Sfx.unlock = function () {
    try {
      if (!ac) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        ac = new AC();
        const g = buildGraph(ac);
        masterGain = g.master; Object.assign(buses, g.buses);
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { /* audio is optional: never crash the game */ }
    return ac;
  };
  /** Attach one-time listeners so audio unlocks on the first click, tap or key press. */
  Sfx.autoUnlock = function () {
    if (typeof window === 'undefined') return;
    const go = () => { Sfx.unlock(); if (ac && ac.state === 'running') { window.removeEventListener('pointerdown', go, true); window.removeEventListener('keydown', go, true); } };
    window.addEventListener('pointerdown', go, true);
    window.addEventListener('keydown', go, true);
  };
  /** bus: 'master' | 'sfx' | 'ui' | 'music'; v 0..1 */
  Sfx.setVolume = function (bus, v) {
    volumes[bus] = Math.max(0, Math.min(1, v));
    const node = bus === 'master' ? masterGain : buses[bus];
    if (node && ac) node.gain.setTargetAtTime(volumes[bus], ac.currentTime, 0.02);
  };
  Sfx.getVolume = bus => volumes[bus];
  /** Mute everything while the tab is hidden (call from your visibilitychange handler). */
  Sfx.suspend = function () { if (ac && ac.state === 'running') ac.suspend(); };
  Sfx.resume = function () { if (ac && ac.state === 'suspended') ac.resume(); };

  function noiseBuffer(ctx) {
    let b = noiseBuffers.get(ctx);
    if (!b) {
      b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = b.getChannelData(0); let seed = 12345;
      for (let i = 0; i < d.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x7fffffff) * 2 - 1; }
      noiseBuffers.set(ctx, b);
    }
    return b;
  }
  function shaperCurve(amount) {
    const k = amount * 60, n = 1024, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    return c;
  }

  // ---------------------------------------------------------------- the synth voice
  /**
   * Schedule one sound described by params into ctx at time `when`, connected to dest.
   * Returns its total duration in seconds. Works with AudioContext and OfflineAudioContext.
   * params: { wave:'square'|'sawtooth'|'triangle'|'sine'|'noise', freq, freqEnd, slideTime,
   *   attack, hold, decay, sustain (0..1 level), sustainTime, release, vol,
   *   vibrato:{rate, depth (cents)}, arp:{steps:[ratios], every (s)},
   *   filter:{type, freq, freqEnd, q}, distortion (0..1), echo:{time, feedback, mix},
   *   delay (s), layers:[params...] }
   * opts: { pitch (multiplier), vol (multiplier), pan (-1..1) }
   */
  Sfx.render = function (ctx, dest, when, p, opts) {
    opts = opts || {};
    let total = 0;
    if (p.layers) for (const L of p.layers) total = Math.max(total, (L.delay || 0) + Sfx.render(ctx, dest, when + (L.delay || 0), L, opts));
    if (p.wave == null && p.layers) return total;
    const t = when;
    const pitch = opts.pitch || 1, vol = (p.vol == null ? 0.4 : p.vol) * (opts.vol == null ? 1 : opts.vol);
    const a = p.attack == null ? 0.004 : p.attack, h = p.hold || 0, d = p.decay == null ? 0.12 : p.decay;
    const sus = p.sustain || 0, st = p.sustainTime || 0, r = p.release == null ? 0.03 : p.release;
    const dur = a + h + d + st + r;
    // source
    let src, freqParam = null;
    const f0 = (p.freq || 440) * pitch, f1 = p.freqEnd != null ? p.freqEnd * pitch : null;
    if (p.wave === 'noise') {
      src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx); src.loop = true;
    } else {
      src = ctx.createOscillator(); src.type = p.wave || 'square'; freqParam = src.frequency;
      freqParam.setValueAtTime(f0, t);
      if (f1 != null) {
        const end = t + (p.slideTime || (a + h + d + st));
        if (p.slide === 'lin') freqParam.linearRampToValueAtTime(f1, end); else freqParam.exponentialRampToValueAtTime(Math.max(1, f1), end);
      }
      if (p.arp && p.arp.steps && p.arp.steps.length) {
        const ev = p.arp.every || 0.06;
        for (let k = 1, tt = t + ev; tt < t + dur; k++, tt += ev) freqParam.setValueAtTime(f0 * p.arp.steps[k % p.arp.steps.length], tt);
      }
      if (p.vibrato && p.vibrato.depth) {
        const lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = p.vibrato.rate || 6;
        lg.gain.value = f0 * (Math.pow(2, p.vibrato.depth / 1200) - 1);
        lfo.connect(lg); lg.connect(freqParam); lfo.start(t); lfo.stop(t + dur + 0.05);
      }
    }
    let node = src;
    // filter (noise always gets one: band-pass at freq if none given)
    const fp = p.filter || (p.wave === 'noise' ? { type: 'bandpass', freq: p.freq || 1000, freqEnd: p.freqEnd, q: 0.9 } : null);
    if (fp) {
      const f = ctx.createBiquadFilter(); f.type = fp.type || 'lowpass'; f.Q.value = fp.q == null ? 0.8 : fp.q;
      f.frequency.setValueAtTime(Math.max(20, fp.freq || 2000), t);
      if (fp.freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(20, fp.freqEnd), t + a + h + d + st);
      node.connect(f); node = f;
    }
    if (p.distortion) { const ws = ctx.createWaveShaper(); ws.curve = shaperCurve(p.distortion); ws.oversample = '2x'; node.connect(ws); node = ws; }
    // envelope
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    if (h) g.gain.setValueAtTime(vol, t + a + h);
    const sl = Math.max(0.0001, vol * sus);
    g.gain.exponentialRampToValueAtTime(sl, t + a + h + d);
    if (st) g.gain.setValueAtTime(sl, t + a + h + d + st);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(g); node = g;
    if (opts.pan && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = Math.max(-1, Math.min(1, opts.pan)); node.connect(pn); node = pn; }
    node.connect(dest);
    let tail = 0;
    if (p.echo) {
      const dl = ctx.createDelay(1), fb = ctx.createGain(), mix = ctx.createGain();
      dl.delayTime.value = p.echo.time || 0.12; fb.gain.value = Math.min(0.7, p.echo.feedback || 0.3); mix.gain.value = p.echo.mix || 0.25;
      node.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(mix); mix.connect(dest);
      tail = (p.echo.time || 0.12) * 6;
    }
    src.start(t); src.stop(t + dur + 0.02);
    return Math.max(total, dur + tail);
  };

  // ---------------------------------------------------------------- presets
  const P = Sfx.presets = {
    coin: { wave: 'square', freq: 988, arp: { steps: [1, 1.335], every: 0.07 }, attack: 0.002, decay: 0.28, vol: 0.28, filter: { type: 'lowpass', freq: 6000 } },
    pickup: { wave: 'triangle', freq: 660, freqEnd: 1320, decay: 0.12, vol: 0.42 },
    powerup: { wave: 'square', freq: 300, freqEnd: 1200, arp: { steps: [1, 1.25, 1.5, 2], every: 0.06 }, decay: 0.4, vibrato: { rate: 12, depth: 30 }, vol: 0.24, filter: { type: 'lowpass', freq: 4000 } },
    levelup: { layers: [{ wave: 'triangle', freq: 523, arp: { steps: [1, 1.26, 1.5, 2], every: 0.08 }, decay: 0.55, vol: 0.4 }, { wave: 'sine', freq: 2093, decay: 0.35, vol: 0.18, delay: 0.26, echo: { time: 0.09, feedback: 0.3, mix: 0.3 } }] },
    jump: { wave: 'square', freq: 220, freqEnd: 520, slide: 'lin', decay: 0.13, vol: 0.22, filter: { type: 'lowpass', freq: 3000 } },
    land: { layers: [{ wave: 'noise', freq: 400, filter: { type: 'lowpass', freq: 700 }, decay: 0.08, vol: 0.45 }, { wave: 'sine', freq: 90, freqEnd: 50, decay: 0.09, vol: 0.4 }] },
    hit: { layers: [{ wave: 'noise', freq: 1800, freqEnd: 600, decay: 0.08, vol: 0.6 }, { wave: 'square', freq: 220, freqEnd: 110, decay: 0.06, vol: 0.18, filter: { type: 'lowpass', freq: 2500 } }] },
    hurt: { wave: 'sawtooth', freq: 440, freqEnd: 150, decay: 0.25, vol: 0.28, vibrato: { rate: 30, depth: 60 }, filter: { type: 'lowpass', freq: 2500 } },
    explosion: { layers: [{ wave: 'noise', freq: 3000, filter: { type: 'lowpass', freq: 3000, freqEnd: 180 }, attack: 0.002, decay: 0.75, vol: 0.42, distortion: 0.25 }, { wave: 'sine', freq: 80, freqEnd: 32, decay: 0.55, vol: 0.4 }] },
    laser: { wave: 'square', freq: 1400, freqEnd: 300, decay: 0.15, vol: 0.2, filter: { type: 'lowpass', freq: 5000 } },
    shoot: { layers: [{ wave: 'noise', freq: 3000, freqEnd: 1200, decay: 0.05, vol: 0.38 }, { wave: 'square', freq: 700, freqEnd: 350, decay: 0.06, vol: 0.12, filter: { type: 'lowpass', freq: 3500 } }] },
    dash: { wave: 'noise', freq: 800, freqEnd: 2600, attack: 0.02, decay: 0.18, vol: 0.38 },
    death: { layers: [{ wave: 'sawtooth', freq: 400, freqEnd: 60, decay: 0.6, vol: 0.26, vibrato: { rate: 8, depth: 60 }, filter: { type: 'lowpass', freq: 2200 } }, { wave: 'noise', freq: 800, filter: { type: 'lowpass', freq: 800 }, decay: 0.4, vol: 0.25 }] },
    hover: { wave: 'sine', freq: 1200, decay: 0.04, vol: 0.14, bus: 'ui' },
    confirm: { wave: 'triangle', freq: 660, arp: { steps: [1, 1.5], every: 0.06 }, decay: 0.18, vol: 0.32, bus: 'ui' },
    back: { wave: 'triangle', freq: 520, freqEnd: 330, decay: 0.12, vol: 0.28, bus: 'ui' },
    click: { wave: 'square', freq: 1800, decay: 0.02, vol: 0.12, filter: { type: 'lowpass', freq: 4000 }, bus: 'ui' },
    error: { wave: 'square', freq: 180, arp: { steps: [1, 0.8], every: 0.08 }, decay: 0.05, sustain: 0.7, sustainTime: 0.12, vol: 0.18, filter: { type: 'lowpass', freq: 1800 }, bus: 'ui' },
    warning: { wave: 'sawtooth', freq: 660, decay: 0.05, sustain: 0.6, sustainTime: 0.25, vibrato: { rate: 8, depth: 50 }, filter: { type: 'lowpass', freq: 2000 }, vol: 0.18 },
    win: { layers: [{ wave: 'triangle', freq: 523, arp: { steps: [1, 1.26, 1.5, 2], every: 0.12 }, decay: 0.9, vol: 0.38 }, { wave: 'square', freq: 523, arp: { steps: [1, 1.26, 1.5, 2], every: 0.12 }, decay: 0.9, vol: 0.08, filter: { type: 'lowpass', freq: 3000 } }] },
    lose: { wave: 'triangle', freq: 392, arp: { steps: [1, 0.94, 0.89, 0.84], every: 0.2 }, decay: 1.0, vol: 0.36 },
    whoosh: { wave: 'noise', freq: 400, freqEnd: 1600, attack: 0.08, decay: 0.28, vol: 0.32 },
    zap: { wave: 'sawtooth', freq: 1800, freqEnd: 200, decay: 0.12, vibrato: { rate: 40, depth: 120 }, vol: 0.18, filter: { type: 'lowpass', freq: 5000 } },
    magic: { wave: 'sine', freq: 880, arp: { steps: [1, 1.5, 2, 3], every: 0.04 }, decay: 0.4, vol: 0.26, echo: { time: 0.11, feedback: 0.35, mix: 0.3 } },
    bounce: { wave: 'sine', freq: 180, freqEnd: 420, decay: 0.12, vol: 0.42 },
    step: { wave: 'noise', freq: 1200, filter: { type: 'lowpass', freq: 1200 }, decay: 0.03, vol: 0.18 },
    heal: { wave: 'sine', freq: 523, freqEnd: 1046, decay: 0.35, vibrato: { rate: 6, depth: 20 }, vol: 0.3, echo: { time: 0.1, feedback: 0.25, mix: 0.25 } },
    shield: { layers: [{ wave: 'triangle', freq: 300, freqEnd: 600, decay: 0.25, vol: 0.3 }, { wave: 'noise', freq: 5000, filter: { type: 'highpass', freq: 4000 }, decay: 0.12, vol: 0.12 }] },
    crit: { layers: [{ wave: 'noise', freq: 2200, freqEnd: 700, decay: 0.09, vol: 0.6 }, { wave: 'square', freq: 1600, freqEnd: 800, decay: 0.08, vol: 0.14, filter: { type: 'lowpass', freq: 5000 } }] },
    splash: { wave: 'noise', freq: 1200, freqEnd: 400, decay: 0.3, vol: 0.42 },
    roar: { wave: 'sawtooth', freq: 90, freqEnd: 60, attack: 0.05, decay: 0.2, sustain: 0.6, sustainTime: 0.45, distortion: 0.5, filter: { type: 'lowpass', freq: 900 }, vibrato: { rate: 6, depth: 80 }, vol: 0.36 },
    thud: { layers: [{ wave: 'sine', freq: 120, freqEnd: 40, decay: 0.2, vol: 0.6 }, { wave: 'noise', freq: 300, filter: { type: 'lowpass', freq: 300 }, decay: 0.1, vol: 0.35 }] },
    spawn: { layers: [{ wave: 'triangle', freq: 200, freqEnd: 800, decay: 0.2, vol: 0.28 }, { wave: 'noise', freq: 4000, filter: { type: 'highpass', freq: 3000 }, decay: 0.1, vol: 0.12 }] },
    tick: { wave: 'sine', freq: 2000, decay: 0.015, vol: 0.1, bus: 'ui' },
    open: { wave: 'triangle', freq: 330, freqEnd: 660, decay: 0.16, vol: 0.3, bus: 'ui' },
    close: { wave: 'triangle', freq: 660, freqEnd: 330, decay: 0.14, vol: 0.28, bus: 'ui' },
    buy: { layers: [{ wave: 'square', freq: 1318, arp: { steps: [1, 1.5, 2], every: 0.05 }, decay: 0.22, vol: 0.2, filter: { type: 'lowpass', freq: 5000 } }, { wave: 'noise', freq: 6000, filter: { type: 'highpass', freq: 5000 }, decay: 0.06, vol: 0.1 }] },
    combo: { wave: 'square', freq: 660, freqEnd: 990, decay: 0.08, vol: 0.18, filter: { type: 'lowpass', freq: 4000 } },
  };
  Sfx.presetNames = Object.keys(P);

  /**
   * Seeded variation of a sound: same character, different voice. amount 0..1.
   * Use it so each enemy/weapon gets its own sound without writing params by hand.
   */
  Sfx.mutate = function (params, amount, seed) {
    let s = (seed >>> 0) || 1;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const amt = amount == null ? 0.25 : amount;
    const jitter = (v, k) => v * (1 + (rnd() * 2 - 1) * amt * (k || 1));
    const m = p => {
      const o = JSON.parse(JSON.stringify(p));
      if (o.freq) o.freq = jitter(o.freq, 1.2);
      if (o.freqEnd) o.freqEnd = jitter(o.freqEnd, 1.2);
      if (o.decay) o.decay = jitter(o.decay, 0.6);
      if (o.filter && o.filter.freq) o.filter.freq = jitter(o.filter.freq, 0.8);
      if (o.layers) o.layers = o.layers.map(m);
      return o;
    };
    return m(params);
  };

  /**
   * Register a sound. def: preset name, params object, or [presetName, mutateAmount, seed].
   * extra: { maxVoices=4, minGap=0.03, pitchJitter=0.04, volJitter=0.08, bus='sfx' }
   */
  Sfx.define = function (name, def, extra) {
    let params;
    if (typeof def === 'string') params = P[def];
    else if (Array.isArray(def)) params = Sfx.mutate(P[def[0]], def[1], def[2]);
    else params = def;
    if (!params) throw new Error('Sfx.define: unknown preset ' + def);
    registry[name] = Object.assign({ maxVoices: 4, minGap: 0.03, pitchJitter: 0.04, volJitter: 0.08, bus: params.bus || 'sfx' }, extra || {}, { params: params });
    return registry[name];
  };
  Sfx.has = name => !!registry[name];
  Sfx.names = () => Object.keys(registry);

  /** Play a registered sound. opts: { vol, pitch, pan, delay }. Silently does nothing before unlock. */
  Sfx.play = function (name, opts) {
    const def = registry[name];
    if (!def) { if (!Sfx._warned) { Sfx._warned = {}; } if (!Sfx._warned[name]) { Sfx._warned[name] = 1; console.warn('Sfx.play: unknown sound "' + name + '"'); } return; }
    if (!ac || ac.state !== 'running') return;
    opts = opts || {};
    const now = ac.currentTime;
    if (lastPlay[name] != null && now - lastPlay[name] < def.minGap) return;
    const list = voices[name] || (voices[name] = []);
    while (list.length && list[0] <= now) list.shift();
    if (list.length >= def.maxVoices) return;
    lastPlay[name] = now;
    const pj = def.pitchJitter, vj = def.volJitter;
    const pitch = (opts.pitch || 1) * (1 + (Math.random() * 2 - 1) * pj);
    const vol = (opts.vol == null ? 1 : opts.vol) * (1 - Math.random() * vj);
    try {
      const d = Sfx.render(ac, buses[def.bus] || buses.sfx, now + (opts.delay || 0) + 0.005, def.params, { pitch: pitch, vol: vol, pan: opts.pan });
      list.push(now + d); list.sort((x, y) => x - y);
    } catch (e) { console.warn('Sfx.play failed for ' + name + ': ' + e.message); }
  };

  /** Registry for the hear tool: { name: (ctx, dest, when) => seconds }. Assign to window.__game.sounds. */
  Sfx.toolRegistry = function () {
    const out = {};
    for (const name of Object.keys(registry)) out[name] = (ctx, dest, when) => Sfx.render(ctx, dest, when, registry[name].params, {});
    return out;
  };

  // ================================================================ Music (generative)
  const Music = {};
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10], harmonicMinor: [0, 2, 3, 5, 7, 8, 11], lydian: [0, 2, 4, 6, 7, 9, 11],
  };
  const KEYS = { C: 48, 'C#': 49, D: 50, 'D#': 51, E: 52, F: 53, 'F#': 54, G: 55, 'G#': 56, A: 57, 'A#': 58, B: 59 };
  /** Style presets. Every field can be overridden in Music.play(style, overrides). */
  const STYLES = Music.styles = {
    menu: { bpm: 92, key: 'D', scale: 'dorian', prog: [0, 5, 2, 6], kick: 'x.......x.......', snare: '................', hat: '....x.......x...', bass: 'x.......x...x...', arpEvery: 2, lead: 0.5, intensity: 0.45, pad: 'saw' },
    explore: { bpm: 104, key: 'G', scale: 'major', prog: [0, 3, 4, 0], kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: 'x..x..x.x..x....', arpEvery: 2, lead: 0.6, intensity: 0.55, pad: 'tri' },
    action: { bpm: 132, key: 'A', scale: 'minor', prog: [0, 5, 3, 4], kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', bass: 'x.xx.xx.x.xx.xx.', arpEvery: 1, lead: 0.7, intensity: 0.75, pad: 'saw' },
    boss: { bpm: 150, key: 'E', scale: 'harmonicMinor', prog: [0, 5, 6, 4], kick: 'x..xx...x..xx...', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx', bass: 'xxx.xxx.xxx.xx.x', arpEvery: 1, lead: 0.8, intensity: 0.9, pad: 'saw' },
    puzzle: { bpm: 96, key: 'F', scale: 'lydian', prog: [0, 4, 5, 3], kick: 'x...........x...', snare: '................', hat: '..x...x...x...x.', bass: 'x.....x.....x...', arpEvery: 2, lead: 0.5, intensity: 0.4, pad: 'tri' },
    calm: { bpm: 80, key: 'C', scale: 'major', prog: [0, 5, 3, 4], kick: '................', snare: '................', hat: '........x.......', bass: 'x...............', arpEvery: 4, lead: 0.4, intensity: 0.3, pad: 'tri' },
    spooky: { bpm: 88, key: 'B', scale: 'phrygian', prog: [0, 1, 0, 6], kick: 'x.........x.....', snare: '........x.......', hat: '..x...x...x...x.', bass: 'x.......x.x.....', arpEvery: 2, lead: 0.55, intensity: 0.5, pad: 'saw' },
  };
  Music.styleNames = Object.keys(STYLES);
  // layer thresholds: a layer plays when intensity >= its threshold
  const LAYER_AT = { pad: 0, bass: 0.15, hat: 0.3, kick: 0.42, arp: 0.5, snare: 0.6, lead: 0.72 };

  function makeSong(style, over) {
    const base = Object.assign({}, STYLES[style] || STYLES.explore, over || {});
    const seed = base.seed || 1;
    let s = seed >>> 0 || 1;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const scale = SCALES[base.scale] || SCALES.minor;
    // lead motif: 2 bars of 16 steps; random walk on the scale, chord tones on strong beats
    const motif = [];
    let deg = 4;
    for (let i = 0; i < 32; i++) {
      const strong = i % 4 === 0;
      const play = strong ? rnd() < 0.85 : rnd() < (i % 2 === 0 ? 0.45 : 0.18);
      if (!play) { motif.push(null); continue; }
      deg += Math.round((rnd() * 2 - 1) * (strong ? 2 : 1.5));
      deg = Math.max(0, Math.min(9, deg));
      motif.push({ deg: deg, len: strong ? 2 + Math.floor(rnd() * 2) : 1 });
    }
    return { cfg: base, scale: scale, root: KEYS[base.key] || 57, motif: motif, rnd: rnd };
  }
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function degToMidi(song, deg, octave) {
    const n = song.scale.length, o = Math.floor(deg / n), d = ((deg % n) + n) % n;
    return song.root + (octave || 0) * 12 + o * 12 + song.scale[d];
  }
  function tone(ctx, dest, t, midi, dur, o) {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.wave || 'triangle'; osc.frequency.setValueAtTime(mtof(midi), t);
    if (o.detune) osc.detune.setValueAtTime(o.detune, t);
    let node = osc;
    if (o.cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cutoff; f.Q.value = o.q || 0.7; node.connect(f); node = f; }
    const a = o.attack || 0.01, r = o.release || 0.08, peak = o.gain || 0.08;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, dur - r)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + r);
    node.connect(g); g.connect(dest);
    osc.start(t); osc.stop(t + dur + r + 0.02);
  }
  function drum(ctx, dest, t, kind) {
    if (kind === 'kick') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.42, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.25);
      return;
    }
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx);
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    if (kind === 'snare') { f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7; }
    else { f.type = 'highpass'; f.frequency.value = 7000; }
    const len = kind === 'snare' ? 0.14 : 0.035, pk = kind === 'snare' ? 0.22 : 0.07;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f); f.connect(g); g.connect(dest); src.start(t, Math.random() * 0.5); src.stop(t + len + 0.02);
    if (kind === 'snare') { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 190; og.gain.setValueAtTime(0.12, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.08); o.connect(og); og.connect(dest); o.start(t); o.stop(t + 0.1); }
  }
  /** Schedule one 16th-note step. step counts from 0 forever. */
  function scheduleStep(ctx, dest, song, step, t, intensity) {
    const c = song.cfg, spb = 60 / c.bpm / 4;  // seconds per 16th
    const bar = Math.floor(step / 16), i = step % 16;
    const chordDeg = c.prog[bar % c.prog.length];
    const on = name => intensity >= LAYER_AT[name];
    const fill = bar % 8 === 7 && i >= 12;   // drum fill at the end of every 8 bars
    if (on('kick') && c.kick[i] === 'x') drum(ctx, dest, t, 'kick');
    if (on('snare') && (c.snare[i] === 'x' || (fill && i % 2 === 0))) drum(ctx, dest, t, 'snare');
    if (on('hat') && c.hat[i] === 'x') drum(ctx, dest, t, 'hat');
    if (on('pad') && i === 0) {
      for (const k of [0, 2, 4]) tone(ctx, dest, t, degToMidi(song, chordDeg + k, 0), spb * 16 - 0.05, { wave: c.pad === 'saw' ? 'sawtooth' : 'triangle', gain: c.pad === 'saw' ? 0.022 : 0.04, attack: 0.25, release: 0.4, cutoff: 1100, detune: k === 2 ? 6 : -4 });
    }
    if (on('bass') && c.bass[i] === 'x') {
      const fifth = i % 8 === 6 && song.rnd() < 0.4;
      tone(ctx, dest, t, degToMidi(song, chordDeg + (fifth ? 4 : 0), -1), spb * 1.6, { wave: 'square', gain: 0.07, attack: 0.005, release: 0.05, cutoff: 600 });
    }
    if (on('arp') && i % c.arpEvery === 0) {
      const k = [0, 2, 4, 7][(i / c.arpEvery) % 4];
      tone(ctx, dest, t, degToMidi(song, chordDeg + k, 1), spb * c.arpEvery * 0.9, { wave: 'triangle', gain: 0.035, attack: 0.004, release: 0.06, cutoff: 3200 });
    }
    if (on('lead')) {
      // phrase plan over 8 bars: A A' B A
      const phraseBar = bar % 8, half = phraseBar % 2, section = Math.floor(phraseBar / 2);
      const n = song.motif[half * 16 + i];
      if (n) {
        const shift = section === 2 ? 2 : section === 1 && i > 8 ? 1 : 0;
        tone(ctx, dest, t, degToMidi(song, n.deg + shift + chordDeg % 2, 1), spb * n.len * 0.95, { wave: 'square', gain: 0.03 * c.lead / 0.7, attack: 0.01, release: 0.08, cutoff: 2600 });
      }
    }
  }

  const MUSIC_LEVEL = 0.6;   // music sits well under effects even before the bus volume
  let mState = null;
  /** Start (or switch to) a style: 'menu'|'explore'|'action'|'boss'|'puzzle'|'calm'|'spooky'. overrides: any style field + seed. */
  Music.play = function (style, overrides) {
    const ctx = Sfx.unlock();
    if (!ctx) return;
    Music.stop(0.4);
    const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, ctx.currentTime); out.gain.linearRampToValueAtTime(MUSIC_LEVEL, ctx.currentTime + 0.8);
    out.connect(buses.music);
    const song = makeSong(style, overrides);
    mState = { song: song, out: out, step: 0, next: ctx.currentTime + 0.1, intensity: (overrides && overrides.intensity != null) ? overrides.intensity : song.cfg.intensity, style: style };
    const st = mState;
    st.timer = setInterval(() => {
      if (mState !== st || ctx.state !== 'running') return;
      const spb = 60 / st.song.cfg.bpm / 4;
      if (st.next < ctx.currentTime - 0.2) st.next = ctx.currentTime + 0.05;   // tab was asleep: resync, don't burst
      while (st.next < ctx.currentTime + 0.15) { scheduleStep(ctx, st.out, st.song, st.step, st.next, st.intensity); st.step++; st.next += spb; }
    }, 25);
  };
  /** 0..1: more layers join as intensity rises (pad, bass, hats, kick, arp, snare, lead). */
  Music.setIntensity = function (v) { if (mState) mState.intensity = Math.max(0, Math.min(1, v)); };
  Music.current = () => mState ? mState.style : null;
  Music.stop = function (fade) {
    if (!mState) return;
    const st = mState; mState = null;
    clearInterval(st.timer);
    const ctx = Sfx.context(); const f = fade == null ? 0.5 : fade;
    try { st.out.gain.cancelScheduledValues(ctx.currentTime); st.out.gain.setValueAtTime(st.out.gain.value, ctx.currentTime); st.out.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + f + 0.01); } catch (e) { }
    setTimeout(() => { try { st.out.disconnect(); } catch (e) { } }, (f + 0.5) * 1000);
  };
  /** Offline render for tools: schedules `seconds` of music into ctx. */
  Music.render = function (ctx, dest, seconds, style, overrides) {
    const song = makeSong(style || 'explore', overrides);
    const spb = 60 / song.cfg.bpm / 4, inten = overrides && overrides.intensity != null ? overrides.intensity : song.cfg.intensity;
    const out = ctx.createGain(); out.gain.value = MUSIC_LEVEL; out.connect(dest);
    for (let step = 0, t = 0.05; t < seconds; step++, t += spb) scheduleStep(ctx, out, song, step, t, inten);
    return seconds;
  };
  /** Hook for the hear tool: window.__game.music = Music.toolHook(['menu','action']) */
  Music.toolHook = function (styles, overrides) {
    return { styles: styles || Music.styleNames, render: (ctx, dest, seconds, style) => Music.render(ctx, dest, seconds, style, overrides) };
  };

  root.Sfx = Sfx;
  root.Music = Music;
})(typeof window !== 'undefined' ? window : globalThis);

/* sfx.js — skin-themed synthesized sound effects (SG.sfx). Uses window.Tone (Tone.js 14.8.49) if present,
   otherwise a tiny WebAudio beep fallback for 'correct'/'wrong'/'click'. Every call is a silent no-op when muted,
   before the first user gesture, when the tab is hidden, or when no audio API exists. Never throws. */
(function () {
  'use strict';
  const SG = window.SG = window.SG || {};
  const NAMES = ['click', 'toggle', 'correct', 'wrong', 'perfect', 'next', 'flip', 'open', 'hum', 'spark', 'type'];
  const BASE_DB = -14;           // master level at volume 1
  const THROTTLE_MS = 60;
  const MAX_VOICES = 6;
  const DUR = { perfect: 1.4, hum: 0.6 }; // seconds a sound counts as "active" (default 0.35)

  let muted = false, vol = 1;
  try { muted = localStorage.getItem('sg.sfx') === 'off'; } catch (e) {}
  try { const v = parseFloat(localStorage.getItem('sg.sfx.vol')); if (v >= 0 && v <= 1) vol = v; } catch (e) {}

  const lastPlay = {};           // name -> ms timestamp
  let active = [];               // end times (ms) of sounding events
  let starting = null;           // pending Tone.start() promise
  let kit = null;                // Tone instruments (built once)
  let ctxFallback = null;

  const nowMs = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  const skin = () => { try { const s = document.documentElement.dataset.skin; return s === 'ddr' || s === 'min' ? s : 'gdr'; } catch (e) { return 'gdr'; } };
  const hidden = () => { try { return document.hidden || document.visibilityState === 'hidden'; } catch (e) { return false; } };
  const inGesture = () => { try { const ua = navigator.userActivation; return ua ? !!ua.isActive : true; } catch (e) { return true; } };
  const volDb = () => vol <= 0.001 ? -Infinity : BASE_DB + 20 * Math.log10(vol);
  const T = () => (typeof window !== 'undefined' && window.Tone && typeof window.Tone.start === 'function') ? window.Tone : null;

  /* ---------------- Tone.js instruments ---------------- */
  function buildKit(Tone) {
    const master = new Tone.Volume(volDb()).toDestination();
    const soften = new Tone.Filter({ type: 'lowpass', frequency: 5000, rolloff: -12 }).connect(master); // no harsh highs
    const lp = (f, dest) => new Tone.Filter({ type: 'lowpass', frequency: f, rolloff: -12 }).connect(dest || soften);
    const bp = (f, q) => new Tone.Filter({ type: 'bandpass', frequency: f, Q: q || 1 }).connect(soften);
    const poly = (opts, dest, db) => { const p = new Tone.PolySynth({ voice: Tone.Synth, maxPolyphony: MAX_VOICES, options: opts }); p.volume.value = db || 0; p.connect(dest); return p; };

    const k = { Tone, master, last: {} };
    // GDR: warm valve-radio tones (triangle through a dark lowpass)
    k.valve = poly({ oscillator: { type: 'triangle' }, envelope: { attack: 0.012, decay: 0.15, sustain: 0.35, release: 0.25 } }, lp(1800), -4);
    // DDR: bright (but filtered) square blips
    k.blip = poly({ oscillator: { type: 'square' }, envelope: { attack: 0.003, decay: 0.08, sustain: 0.25, release: 0.08 } }, lp(3800), -14);
    // Minimal: soft sine ticks, quiet and short
    k.soft = poly({ oscillator: { type: 'sine' }, envelope: { attack: 0.004, decay: 0.09, sustain: 0.12, release: 0.12 } }, lp(2600), -12);
    // DDR pad swell
    k.pad = poly({ oscillator: { type: 'fattriangle', count: 3, spread: 18 }, envelope: { attack: 0.22, decay: 0.1, sustain: 0.8, release: 0.3 } }, lp(1400), -10);
    // 50 Hz mains hum (+100 Hz partial)
    k.hum = poly({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.2, decay: 0.05, sustain: 1, release: 0.3 } }, lp(260), -2);
    // low thuds / Bakelite body
    k.thud = new Tone.MembraneSynth({ pitchDecay: 0.03, octaves: 4, envelope: { attack: 0.001, decay: 0.18, sustain: 0, release: 0.05 } }).connect(lp(1200));
    k.thud.volume.value = -6;
    // relay contact (metallic, kept short and filtered)
    k.relay = new Tone.MetalSynth({ harmonicity: 5.1, modulationIndex: 12, resonance: 1800, octaves: 0.6, envelope: { attack: 0.001, decay: 0.035, release: 0.01 } }).connect(lp(3200));
    k.relay.volume.value = -22;
    // clicks / typewriter clacks
    k.clack = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.01 } }).connect(bp(2200, 1.2));
    k.clack.volume.value = -8;
    // crackle (separate mono voice so long crackles never delay clicks)
    k.crackle = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.012, sustain: 0, release: 0.005 } }).connect(bp(2800, 0.8));
    k.crackle.volume.value = -12;
    // paper swish
    k.swish = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.03, decay: 0.12, sustain: 0, release: 0.04 } }).connect(bp(1600, 0.7));
    k.swish.volume.value = -12;
    // dull buzzer
    k.buzz = new Tone.FMSynth({ harmonicity: 0.5, modulationIndex: 4, oscillator: { type: 'square' }, modulation: { type: 'square' },
      envelope: { attack: 0.01, decay: 0.05, sustain: 0.9, release: 0.08 }, modulationEnvelope: { attack: 0.01, decay: 0.1, sustain: 0.8, release: 0.1 } }).connect(lp(700));
    k.buzz.volume.value = -10;
    return k;
  }

  /* trig(k, inst, time, ...args) — mono instruments need strictly increasing start times */
  function trig(k, key, t, fn) {
    const mono = key !== 'valve' && key !== 'blip' && key !== 'pad' && key !== 'hum' && key !== 'soft';
    if (mono) { t = Math.max(t, (k.last[key] || 0) + 0.006); k.last[key] = t; }
    try { fn(k[key], t); } catch (e) { /* ignore scheduling glitches */ }
  }
  const tar = (key, note, dur, off, vel) => (k, t0) => trig(k, key, t0 + (off || 0), (i, t) => i.triggerAttackRelease(note, dur, t, vel == null ? 0.8 : vel));
  const noise = (key, dur, off, vel) => (k, t0) => trig(k, key, t0 + (off || 0), (i, t) => i.triggerAttackRelease(dur, t, vel == null ? 0.8 : vel));
  const seq = (...fns) => (k, t0) => fns.forEach(f => f(k, t0));

  const relayClick = (off, vel) => seq(tar('relay', 220, 0.03, off, vel == null ? 0.6 : vel), noise('clack', 0.015, off, 0.5), tar('thud', 'A2', 0.03, off, 0.35));
  const typeClack = (off, vel) => seq(noise('clack', 0.03, off, vel == null ? 0.9 : vel), tar('thud', 'E2', 0.04, off, 0.5));
  const crackles = (n, span, off, seed) => (k, t0) => {
    let s = seed || (Math.random() * 1e6) | 0; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const ts = []; for (let i = 0; i < n; i++) ts.push(r() * span); ts.sort((a, b) => a - b);
    ts.forEach(x => trig(k, 'crackle', t0 + (off || 0) + x, (i, t) => i.triggerAttackRelease(0.004 + r() * 0.01, t, 0.3 + r() * 0.6)));
  };

  const PACKS = {
    gdr: {
      click: relayClick(0),
      toggle: seq(relayClick(0, 0.7), relayClick(0.055, 0.45)),
      correct: seq(tar('valve', 'A4', 0.11, 0, 0.7), tar('valve', 'C#5', 0.3, 0.12, 0.75)),
      wrong: tar('buzz', 98, 0.32, 0, 0.7),
      perfect: seq(tar('valve', 'C5', 0.13, 0, 0.7), tar('valve', 'E5', 0.13, 0.15, 0.7), tar('valve', 'G5', 0.13, 0.3, 0.7),
        tar('valve', ['C5', 'E5', 'G5', 'C6'], 0.55, 0.46, 0.55), relayClick(0.46, 0.4)),
      next: seq(typeClack(0), typeClack(0.07, 0.55)),
      type: typeClack(0, 0.7),
      flip: seq(noise('swish', 0.1, 0, 0.8), relayClick(0.09, 0.35)),
      open: seq(relayClick(0, 0.7), tar('valve', 'E4', 0.1, 0.04, 0.45), tar('valve', 'A4', 0.22, 0.12, 0.5)),
      hum: seq(tar('hum', [50, 100], 0.3, 0, 0.9), crackles(7, 0.5, 0.03)),
      spark: seq(crackles(9, 0.16, 0), relayClick(0, 0.4), tar('thud', 'C3', 0.03, 0.02, 0.25)),
    },
    ddr: {
      click: tar('blip', 'C6', 0.035, 0, 0.6),
      toggle: seq(tar('blip', 'G5', 0.03, 0, 0.6), tar('blip', 'C6', 0.04, 0.05, 0.6)),
      correct: seq(tar('blip', 'C5', 0.05, 0, 0.7), tar('blip', 'E5', 0.05, 0.055, 0.7), tar('blip', 'G5', 0.05, 0.11, 0.7), tar('blip', 'C6', 0.14, 0.165, 0.75)),
      wrong: seq(tar('thud', 'C1', 0.3, 0, 0.9), tar('blip', 'E3', 0.08, 0.02, 0.4), tar('blip', 'B2', 0.16, 0.1, 0.4)),
      perfect: seq(tar('blip', 'G4', 0.05, 0, 0.7), tar('blip', 'C5', 0.05, 0.06, 0.7), tar('blip', 'E5', 0.05, 0.12, 0.7), tar('blip', 'G5', 0.05, 0.18, 0.7),
        tar('blip', 'E5', 0.05, 0.3, 0.7), tar('blip', 'G5', 0.05, 0.36, 0.7), tar('blip', ['C5', 'E5', 'G5', 'C6'], 0.6, 0.44, 0.6),
        tar('pad', ['C4', 'G4'], 0.5, 0.44, 0.5), tar('thud', 'C2', 0.1, 0.44, 0.6)),
      next: seq(tar('thud', 'G3', 0.03, 0, 0.5), tar('blip', 'E6', 0.025, 0, 0.45)),
      type: tar('blip', 'A5', 0.02, 0, 0.3),
      flip: seq(tar('blip', 'A5', 0.03, 0, 0.5), tar('blip', 'E6', 0.04, 0.04, 0.45)),
      open: seq(tar('blip', 'C5', 0.04, 0, 0.55), tar('blip', 'G5', 0.06, 0.05, 0.55)),
      hum: tar('pad', ['C4', 'E4', 'G4'], 0.25, 0, 0.6),
      spark: seq(noise('clack', 0.02, 0, 0.6), tar('blip', 'C6', 0.02, 0.01, 0.35), tar('blip', 'G6', 0.02, 0.04, 0.25)),
    },
    // Minimal: gentle sine ticks, no hum / crackle (no flicker in this skin)
    min: {
      click: tar('soft', 'E6', 0.03, 0, 0.35),
      toggle: seq(tar('soft', 'B5', 0.03, 0, 0.3), tar('soft', 'E6', 0.035, 0.045, 0.3)),
      correct: seq(tar('soft', 'G5', 0.08, 0, 0.45), tar('soft', 'D6', 0.16, 0.08, 0.45)),
      wrong: seq(tar('soft', 'D4', 0.12, 0, 0.45), tar('soft', 'A3', 0.18, 0.1, 0.4)),
      perfect: seq(tar('soft', 'C5', 0.1, 0, 0.45), tar('soft', 'E5', 0.1, 0.1, 0.45), tar('soft', 'G5', 0.1, 0.2, 0.45), tar('soft', ['C5', 'G5', 'C6'], 0.5, 0.32, 0.4)),
      next: tar('soft', 'A5', 0.04, 0, 0.3),
      type: tar('soft', 'C6', 0.02, 0, 0.2),
      flip: seq(noise('swish', 0.07, 0, 0.35), tar('soft', 'G5', 0.04, 0.05, 0.25)),
      open: seq(tar('soft', 'D5', 0.05, 0, 0.3), tar('soft', 'A5', 0.08, 0.05, 0.3)),
      hum: tar('soft', 'A3', 0.1, 0, 0.1),
      spark: tar('soft', 'B6', 0.03, 0, 0.25),
    },
  };

  function playTone(Tone, name) {
    if (!kit) kit = buildKit(Tone);
    const fn = (PACKS[skin()] || PACKS.gdr)[name];
    if (fn) fn(kit, Tone.now() + 0.02);
  }

  /* ---------------- plain WebAudio fallback ---------------- */
  function playFallback(name) {
    const notes = { click: [[880, 0, 0.03]], correct: [[660, 0, 0.1], [880, 0.1, 0.18]], wrong: [[150, 0, 0.28]] }[name];
    if (!notes) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctxFallback) { if (!inGesture()) return; ctxFallback = new AC(); }
    const c = ctxFallback;
    if (c.state !== 'running') { if (!inGesture()) return; try { c.resume(); } catch (e) {} }
    const g0 = Math.pow(10, volDb() / 20);
    notes.forEach(([f, off, d]) => {
      const t = c.currentTime + 0.01 + off, o = c.createOscillator(), g = c.createGain();
      o.type = name === 'wrong' ? 'square' : 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(g0 * (name === 'wrong' ? 0.25 : 0.6), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.02);
    });
  }

  /* ---------------- public API ---------------- */
  function play(name) {
    try {
      if (muted || vol <= 0 || NAMES.indexOf(name) < 0 || hidden()) return;
      const now = nowMs();
      if (lastPlay[name] && now - lastPlay[name] < THROTTLE_MS) return;
      active = active.filter(e => e > now);
      if (active.length >= MAX_VOICES) return;
      const Tone = T();
      const go = () => {
        try { if (Tone) playTone(Tone, name); else playFallback(name); } catch (e) { /* stay silent */ }
      };
      if (Tone) {
        let running = false;
        try { running = Tone.context && Tone.context.state === 'running'; } catch (e) {}
        if (!running) {
          if (!inGesture()) return;               // audio can only start inside a user gesture
          if (!starting) starting = Promise.resolve().then(() => Tone.start()).catch(() => {}).then(() => { starting = null; });
          lastPlay[name] = now; active.push(now + (DUR[name] || 0.35) * 1000);
          starting && starting.then(() => { try { if (Tone.context && Tone.context.state === 'running') go(); } catch (e) {} });
          return;
        }
      }
      lastPlay[name] = now; active.push(now + (DUR[name] || 0.35) * 1000);
      go();
    } catch (e) { /* never throw from sfx */ }
  }

  function setMuted(b) {
    muted = !!b;
    try { localStorage.setItem('sg.sfx', muted ? 'off' : 'on'); } catch (e) {}
    return muted;
  }

  function volume(v) {
    if (v == null) return vol;
    v = +v; if (!Number.isFinite(v)) return vol;
    vol = Math.max(0, Math.min(1, v));
    try { localStorage.setItem('sg.sfx.vol', String(vol)); } catch (e) {}
    try { if (kit) kit.master.volume.value = volDb(); } catch (e) {}
    return vol;
  }

  /* demo() — plays every sound in sequence; call it from a click handler. Returns a cancel fn. */
  function demo() {
    const timers = []; let t = 0;
    NAMES.forEach(n => { timers.push(setTimeout(() => play(n), t)); t += n === 'perfect' ? 1600 : 750; });
    return () => timers.forEach(clearTimeout);
  }

  // Unlock audio on the first real gesture so later (non-gesture) plays work.
  function unlock() {
    try {
      const Tone = T();
      if (muted) return;
      if (Tone) { if (!(Tone.context && Tone.context.state === 'running')) Tone.start().catch(() => {}); }
      else if (ctxFallback && ctxFallback.state !== 'running') ctxFallback.resume();
    } catch (e) {}
  }
  try {
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, unlock, { capture: true, passive: true }));
  } catch (e) {}

  SG.sfx = { play, muted: () => muted, setMuted, volume, demo, names: NAMES.slice() };
})();

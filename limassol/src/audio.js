// Tiny WebAudio kit: engines, guns, sirens, splashes and cash.
import { G } from './state.js';

let ctx = null;
let master = null;
let engine = null;
let engineGain = null;
let siren = null;
let sirenGain = null;
let ready = false;

export function initAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    ready = true;
  } catch (e) {
    ready = false;
  }
}

function on() { return ready && G.sound && ctx && ctx.state !== 'closed'; }

function noiseBurst(dur, freq, gain, type = 'lowpass') {
  if (!on()) return;
  const n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gain;
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  src.connect(f).connect(g).connect(master);
  src.start();
}

function tone(freq, dur, gain, type = 'sine', slide = 0) {
  if (!on()) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
  g.gain.value = gain;
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g).connect(master);
  o.start();
  o.stop(ctx.currentTime + dur + 0.02);
}

export function startEngine() {
  if (!on() || engine) return;
  engine = ctx.createOscillator();
  engine.type = 'sawtooth';
  engine.frequency.value = 60;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engine.connect(f).connect(engineGain).connect(master);
  engine.start();
}

export function stopEngine() {
  if (!engine) return;
  try { engine.stop(); } catch (e) { /* already stopped */ }
  engine = null;
  engineGain = null;
}

export function updateAudio(speedKmh, inVehicle) {
  if (!on()) return;
  if (inVehicle) {
    startEngine();
    if (engineGain) engineGain.gain.value = Math.min(0.22, 0.04 + speedKmh / 900);
    if (engine) engine.frequency.value = 55 + Math.min(240, speedKmh * 1.5);
  } else if (engineGain) {
    engineGain.gain.value *= 0.85;
    if (engineGain.gain.value < 0.005) stopEngine();
  }
  // police siren
  if (G.wanted > 0) {
    if (!siren && on()) {
      siren = ctx.createOscillator();
      siren.type = 'sine';
      siren.frequency.value = 700;
      sirenGain = ctx.createGain();
      sirenGain.gain.value = 0;
      siren.connect(sirenGain).connect(master);
      siren.start();
    }
    if (siren && sirenGain) {
      sirenGain.gain.value = 0.05;
      siren.frequency.value = 620 + Math.sin(G.time * 7) * 240;
    }
  } else if (sirenGain) {
    sirenGain.gain.value *= 0.9;
    if (sirenGain.gain.value < 0.002 && siren) {
      try { siren.stop(); } catch (e) { /* ignore */ }
      siren = null;
      sirenGain = null;
    }
  }
}

export function play(name) {
  if (!on()) return;
  if (name === 'pistol') noiseBurst(0.12, 1400, 0.5, 'highpass');
  else if (name === 'rifle') noiseBurst(0.08, 1800, 0.35, 'highpass');
  else if (name === 'rocket') noiseBurst(0.3, 600, 0.5);
  else if (name === 'boom') noiseBurst(0.7, 220, 0.9);
  else if (name === 'splash') noiseBurst(0.35, 900, 0.3, 'bandpass');
  else if (name === 'cash') { tone(880, 0.08); setTimeout(() => tone(1320, 0.12), 70); }
  else if (name === 'hit') noiseBurst(0.08, 500, 0.4);
  else if (name === 'thud') noiseBurst(0.16, 180, 0.6);
  else if (name === 'start') tone(520, 0.18);
}

export function setSound(v) {
  G.sound = v;
  if (master) master.gain.value = v ? 0.5 : 0;
}

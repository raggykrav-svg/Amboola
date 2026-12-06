// Sound and music. Everything is made with the WebAudio synthesizer, so there are no sound files to download:
// engines, horns, dinosaur voices, the talk-box babble, footsteps, the jingles and three little songs.
import { clamp } from './util.js';

const hz = m => 440 * Math.pow(2, (m - 69) / 12);       // midi note → frequency
const rnd = (a, b) => a + Math.random() * (b - a);

// dinosaur voices: base pitch, wave, and how they talk
const VOICE = {
  compy: { f: 1300, type: 'sine', kind: 'squeak' },
  raptor: { f: 820, type: 'square', kind: 'chirp' },
  rex: { f: 62, type: 'sawtooth', kind: 'roar' },
  trike: { f: 120, type: 'sawtooth', kind: 'grunt' },
  stego: { f: 150, type: 'triangle', kind: 'hum' },
  ankylo: { f: 105, type: 'sawtooth', kind: 'grunt' },
  longneck: { f: 170, type: 'sawtooth', kind: 'honk' },
  ptero: { f: 1500, type: 'sine', kind: 'screech' },
};
const TALK = {
  'Chief Ranger Lola': [520, 'triangle'], 'FUEGO-9000': [320, 'square'], 'Professor Bones': [200, 'sawtooth'], 'Tourists': [680, 'sine'],
};

// ------------------------------------------------------------------ the songs (16th-note steps)
// title: a sunny adventure theme in F; play: a calm marimba loop; disco: you know what disco is
const SONGS = {
  title: {
    bpm: 112,
    chords: [[53, 57, 60], [48, 52, 55], [50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55], [46, 50, 53], [48, 52, 55]],
    lead: [
      [77, 3], null, null, [76, 1], [74, 2], null, [72, 2], null, [74, 4], null, null, null, [72, 2], null, [69, 2], null,
      [72, 3], null, null, [74, 1], [76, 2], null, [79, 2], null, [76, 6], null, null, null, null, null, null, null,
      [74, 3], null, null, [72, 1], [74, 2], null, [77, 2], null, [76, 2], null, [74, 2], null, [72, 4], null, null, null,
      [70, 3], null, null, [72, 1], [74, 2], null, [76, 2], null, [77, 8], null, null, null, null, null, null, null,
    ],
    step(A, s, t, d) {
      const bar = Math.floor(s / 16), b = s % 16, ch = this.chords[bar % 8];
      if (b === 0 || b === 8) A.kick(t, 0.55);
      if (b === 4 || b === 12) A.clap(t, 0.22);
      A.shaker(t, b % 4 === 2 ? 0.09 : 0.04);
      if (b === 0 || b === 6 || b === 8 || b === 14) A.bass(t, hz(ch[0] - 12 + (b === 6 || b === 14 ? 12 : 0)), d * 2.5, 0.32);
      if (b % 2 === 0) A.marimba(t, hz(ch[(b / 2) % 3] + 12 + (b >= 8 ? 12 : 0)), 0.11);
      if (bar % 16 >= 4) {
        const n = this.lead[(s % 64)];
        if (n) A.lead(t, hz(n[0]), n[1] * d * 0.95, 0.1);
      }
    },
  },
  play: {
    bpm: 96,
    chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    step(A, s, t, d) {
      const bar = Math.floor(s / 16), b = s % 16, ch = this.chords[bar % 4];
      const rest = bar % 24 >= 16;                  // eight quiet bars after sixteen, so it never gets annoying
      if (b % 4 === 2) A.shaker(t, rest ? 0.015 : 0.035);
      if (rest) { if (b === 0) A.marimba(t, hz(ch[0] + 24), 0.04); return; }
      if (b === 0 || b === 10) A.bass(t, hz(ch[0] - 12), d * 3, 0.2);
      const arp = [0, 1, 2, 1, 2, 0, 1, 2];
      if (b % 2 === 0) A.marimba(t, hz(ch[arp[b / 2]] + 12 + (b === 6 ? 12 : 0)), 0.07);
      if (b === 14 && bar % 2) A.marimba(t, hz(ch[2] + 24), 0.05);
    },
  },
  disco: {
    bpm: 122,
    chords: [[57, 60, 64, 67], [50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59]],
    step(A, s, t, d) {
      const bar = Math.floor(s / 16), b = s % 16, ch = this.chords[bar % 4];
      if (b % 4 === 0) A.kick(t, 0.7);
      if (b % 4 === 2) A.hat(t, 0.12, true);
      else A.hat(t, 0.05);
      if (b === 4 || b === 12) A.clap(t, 0.3);
      if (b % 2 === 0) A.bass(t, hz(ch[0] - 12 + (b % 4 === 2 ? 12 : 0)), d * 1.6, 0.3, 'sawtooth');
      if (b === 2 || b === 6 || b === 10 || b === 15) A.stab(t, ch.map(hz), d * 1.2, 0.07);
      if (bar % 4 === 3 && (b === 12 || b === 14)) A.cowbell(t, 0.12);
    },
  },
};

export class Sound {
  constructor(game) {
    this.game = game;
    this.ctx = null;
    this.vol = { master: 0.8, music: 0.5, sfx: 0.9 };
    this.want = null;
    this.song = null;
    this.engine = null;
    this.birdT = 6;
    this.stepCool = 0;
    const unlock = () => this.unlock();
    for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, unlock, { capture: true, passive: true });
  }
  get ok() { return !!this.ctx && this.ctx.state === 'running'; }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { return; }
      this.build();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.want && (!this.song || this.song.name !== this.want)) this.music(this.want);
  }
  build() {
    const c = this.ctx;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -8; lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = 0.004; lim.release.value = 0.2;
    lim.connect(c.destination);
    this.master = c.createGain(); this.master.connect(lim);
    this.musicBus = c.createGain(); this.musicBus.connect(this.master);
    this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
    const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    // a wind layer that follows your speed
    this.wind = { src: c.createBufferSource(), f: c.createBiquadFilter(), g: c.createGain() };
    this.wind.src.buffer = buf; this.wind.src.loop = true;
    this.wind.f.type = 'lowpass'; this.wind.f.frequency.value = 400; this.wind.g.gain.value = 0;
    this.wind.src.connect(this.wind.f); this.wind.f.connect(this.wind.g); this.wind.g.connect(this.sfxBus);
    this.wind.src.start();
    this.applyVol();
    this.timer = setInterval(() => this.schedule(), 25);
  }
  setVolume(master = 0.8, music = 0.5, sfx = 0.9) { this.vol = { master, music, sfx }; this.applyVol(); }
  applyVol() {
    if (!this.ctx) return;
    this.master.gain.value = this.vol.master;
    this.musicBus.gain.value = this.vol.music * 0.6;
    this.sfxBus.gain.value = this.vol.sfx;
  }
  now(o = 0) { return this.ctx.currentTime + 0.005 + o; }

  // ---------------------------------------------------------------- building blocks
  // one note: wave type, frequency (or [from, to] for a slide), start time, length, volume, options
  tone(type, f, t, dur, vol, o = {}) {
    const c = this.ctx;
    const osc = c.createOscillator(); osc.type = type;
    const f0 = Array.isArray(f) ? f[0] : f, f1 = Array.isArray(f) ? f[1] : f;
    osc.frequency.setValueAtTime(Math.max(1, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + (o.slide || dur));
    if (o.vib) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1];
      l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.05);
    }
    if (o.detune) osc.detune.value = o.detune;
    const g = c.createGain(), a = o.a ?? 0.006;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
    if (o.hold) g.gain.setValueAtTime(Math.max(0.0002, vol), t + Math.max(a, o.hold));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.lp || o.bp || o.hp) {
      const fl = c.createBiquadFilter();
      fl.type = o.lp ? 'lowpass' : o.bp ? 'bandpass' : 'highpass';
      fl.frequency.value = o.lp || o.bp || o.hp; fl.Q.value = o.q || (o.bp ? 3 : 0.8);
      node.connect(fl); node = fl;
    }
    node.connect(g); g.connect(o.dest || this.sfxBus);
    osc.start(t); osc.stop(t + dur + 0.05);
    return osc;
  }
  // a burst of filtered noise
  noise(t, dur, vol, o = {}) {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const fl = c.createBiquadFilter();
    fl.type = o.type || 'lowpass'; fl.Q.value = o.q || 0.8;
    fl.frequency.setValueAtTime(o.f || 1200, t);
    if (o.f1) fl.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    const g = c.createGain(), a = o.a ?? 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
    if (o.hold) g.gain.setValueAtTime(Math.max(0.0002, vol), t + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(o.dest || this.sfxBus);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  // a place in the world: quieter far away, panned left or right of the camera
  spot(x, y, z, maxD = 120, vol = 1) {
    const c = this.ctx, cam = this.game.camera;
    const dx = x - cam.position.x, dy = y - cam.position.y, dz = z - cam.position.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > maxD) return null;
    const g = c.createGain();
    g.gain.value = vol * (1 - d / maxD) / (1 + d / 25);
    let out = g;
    if (c.createStereoPanner) {
      const e = cam.matrixWorld.elements, p = c.createStereoPanner();
      p.pan.value = clamp((dx * e[0] + dy * e[1] + dz * e[2]) / Math.max(1, d), -1, 1) * 0.75;
      g.connect(p); out = p;
    }
    out.connect(this.sfxBus);
    setTimeout(() => { g.disconnect(); if (out !== g) out.disconnect(); }, 5000);
    return g;
  }

  // ---------------------------------------------------------------- instruments for the songs
  kick(t, v) { const D = this.song.out; this.tone('sine', [150, 42], t, 0.22, v, { slide: 0.12, dest: D }); }
  clap(t, v) { const D = this.song.out; this.noise(t, 0.13, v, { type: 'bandpass', f: 1500, q: 1.2, dest: D }); this.noise(t + 0.012, 0.1, v * 0.7, { type: 'bandpass', f: 1800, q: 1.2, dest: D }); }
  hat(t, v, open) { this.noise(t, open ? 0.14 : 0.035, v, { type: 'highpass', f: 7500, dest: this.song.out }); }
  shaker(t, v) { this.noise(t, 0.05, v, { type: 'highpass', f: 5200, a: 0.012, dest: this.song.out }); }
  cowbell(t, v) { const D = this.song.out; this.tone('square', 540, t, 0.2, v, { bp: 800, q: 2, dest: D }); this.tone('square', 800, t, 0.2, v * 0.7, { bp: 800, q: 2, dest: D }); }
  bass(t, f, dur, v, type = 'triangle') { this.tone(type, f, t, Math.max(0.12, dur), v, { lp: 520, hold: dur * 0.4, dest: this.song.out }); }
  marimba(t, f, v) { const D = this.song.out; this.tone('sine', f, t, 0.32, v, { dest: D }); this.tone('sine', f * 4, t, 0.06, v * 0.35, { dest: D }); }
  lead(t, f, dur, v) { this.tone('square', f, t, Math.max(0.12, dur), v, { lp: 2200, a: 0.02, hold: dur * 0.6, vib: [5.5, f * 0.012], dest: this.song.out }); }
  stab(t, fs, dur, v) { for (const f of fs) this.tone('sawtooth', f, t, dur, v, { lp: 1600, dest: this.song.out }); }

  // ---------------------------------------------------------------- music
  music(name) {
    this.want = name;
    if (!this.ctx) return;
    if (this.song && this.song.name === name) return;
    const c = this.ctx;
    if (this.song) {
      const old = this.song.out;
      old.gain.setTargetAtTime(0.0001, c.currentTime, 0.25);
      setTimeout(() => old.disconnect(), 1500);
    }
    const def = SONGS[name];
    if (!def) { this.song = null; return; }
    const out = c.createGain(); out.gain.value = 0.0001; out.connect(this.musicBus);
    out.gain.setTargetAtTime(1, c.currentTime + 0.2, 0.3);
    this.song = { name, def, out, s: 0, next: c.currentTime + 0.25 };
  }
  schedule() {
    const c = this.ctx, S = this.song;
    if (!c || !S || c.state !== 'running') return;
    const d = 60 / S.def.bpm / 4;
    if (S.next < c.currentTime - 0.05) S.next = c.currentTime + 0.05;   // the tab slept: skip ahead
    while (S.next < c.currentTime + 0.12) {
      try { S.def.step(this, S.s, S.next, d); } catch (e) { /* keep the music going */ }
      S.s++; S.next += d;
    }
  }

  // ---------------------------------------------------------------- sound effects
  sfx(name) {
    if (!this.ok) return;
    const t = this.now(), T = (...a) => this.tone(...a), N = (...a) => this.noise(...a);
    switch (name) {
      case 'tick': T('sine', 1800, t, 0.035, 0.05); break;
      case 'click': N(t, 0.02, 0.18, { type: 'highpass', f: 2500 }); break;
      case 'open': T('sine', [420, 880], t, 0.14, 0.09, { slide: 0.1 }); N(t, 0.12, 0.04, { type: 'bandpass', f: 1500, f1: 3500 }); break;
      case 'nope': T('square', 220, t, 0.1, 0.07, { lp: 1200 }); T('square', 170, t + 0.11, 0.16, 0.07, { lp: 1200 }); break;
      case 'pop': T('sine', [500, 1500], t, 0.08, 0.2, { slide: 0.05 }); break;
      case 'hey': T('sawtooth', [300, 430], t, 0.2, 0.12, { bp: 950, q: 4, slide: 0.12 }); T('sawtooth', [300, 430], t, 0.2, 0.08, { bp: 2400, q: 5, slide: 0.12 }); break;
      case 'door': N(t, 0.12, 0.35, { f: 700, f1: 200 }); T('sine', [95, 50], t, 0.16, 0.35); break;
      case 'boing': T('sine', [190, 480], t, 0.5, 0.22, { vib: [16, 40], slide: 0.35 }); break;
      case 'jump': T('square', [280, 620], t, 0.11, 0.05, { lp: 2000, slide: 0.09 }); break;
      case 'land': N(t, 0.08, 0.15, { f: 500 }); break;
      case 'land_car': N(t, 0.25, 0.5, { f: 450, f1: 120 }); T('sine', [80, 40], t, 0.28, 0.5); break;
      case 'thud': N(t, 0.16, 0.4, { f: 320 }); T('sine', [110, 48], t, 0.2, 0.4); break;
      case 'splash': N(t, 0.45, 0.35, { type: 'bandpass', f: 1400, f1: 350, q: 0.9, a: 0.01 }); N(t + 0.05, 0.3, 0.15, { type: 'highpass', f: 3000 }); break;
      case 'egg': [84, 88, 91, 96, 100].forEach((m, i) => T('triangle', hz(m), t + i * 0.055, 0.35, 0.12)); T('sine', hz(108), t + 0.28, 0.5, 0.05, { vib: [9, 30] }); break;
      case 'fixed': T('square', [300, 1200], t, 0.3, 0.07, { lp: 3000, slide: 0.25 }); [72, 76, 79, 84].forEach((m, i) => T('triangle', hz(m), t + 0.25 + i * 0.07, 0.3, 0.13)); break;
      case 'glitch':
        for (let i = 0; i < 14; i++) T('square', rnd(90, 2200), t + i * 0.028, 0.03, 0.05, { lp: 4000 });
        N(t + 0.1, 0.12, 0.12, { type: 'bandpass', f: 3000, q: 4 }); N(t + 0.3, 0.06, 0.12, { type: 'highpass', f: 5000 });
        break;
      case 'ring': T('sine', 1318, t, 0.35, 0.16); T('sine', 1760, t + 0.06, 0.4, 0.12); break;
      case 'finish': [72, 76, 79].forEach(m => T('triangle', hz(m), t, 0.8, 0.12)); T('sine', 2093, t, 0.9, 0.08); break;
      case 'beep': T('square', 660, t, 0.14, 0.09, { lp: 3000, hold: 0.08 }); break;
      case 'go': T('square', 1320, t, 0.42, 0.1, { lp: 3500, hold: 0.25 }); T('square', 990, t, 0.42, 0.06, { lp: 3500, hold: 0.25 }); break;
      case 'start': [67, 71, 74, 79].forEach((m, i) => T('triangle', hz(m), t + i * 0.08, 0.25, 0.14)); break;
      case 'fanfare': {
        const brass = (m, at, dur, v = 0.07) => { T('sawtooth', hz(m), t + at, dur, v, { lp: 2400, a: 0.02, hold: dur * 0.6, vib: [5, 3] }); T('sawtooth', hz(m), t + at, dur, v * 0.6, { lp: 2400, a: 0.02, hold: dur * 0.6, detune: 8 }); };
        brass(67, 0, 0.13); brass(67, 0.14, 0.13); brass(67, 0.28, 0.13); brass(72, 0.42, 0.5);
        brass(70, 0.95, 0.2); brass(72, 1.18, 0.9); brass(64, 1.18, 0.9, 0.05); brass(67, 1.18, 0.9, 0.05);
        N(t + 1.18, 0.9, 0.05, { type: 'highpass', f: 6000, hold: 0.3 });
        break;
      }
      case 'fail': {
        // the sad trombone: wah, wah, wah, waaaah
        [[58, 0, 0.32], [57, 0.36, 0.32], [56, 0.72, 0.32], [55, 1.08, 1.1]].forEach(([m, at, dur], i) =>
          T('sawtooth', hz(m - 12), t + at, dur, 0.13, { lp: 900, a: 0.03, hold: dur * 0.7, vib: i === 3 ? [6, 4] : null }));
        break;
      }
      case 'pin': for (let i = 0; i < 4; i++) T('triangle', rnd(700, 1500), t + i * rnd(0.02, 0.06), 0.09, 0.12); N(t, 0.12, 0.15, { type: 'bandpass', f: 1800 }); break;
      case 'shutter': N(t, 0.025, 0.4, { type: 'highpass', f: 2500 }); N(t + 0.085, 0.03, 0.35, { type: 'highpass', f: 2000 }); break;
      case 'gate': T('sawtooth', 68, t, 1.1, 0.06, { lp: 260, a: 0.1, hold: 0.8 }); N(t + 1.05, 0.15, 0.25, { f: 900 }); T('square', 210, t + 1.05, 0.12, 0.08, { lp: 900 }); break;
    }
  }

  // the horn of your car
  horn(kind) {
    if (!this.ok) return;
    const t = this.now(), T = (...a) => this.tone(...a);
    if (kind === 'tour') {
      // la-la-la-LA-LAAA
      [[72, 0], [72, 0.1], [72, 0.2], [77, 0.32], [81, 0.5]].forEach(([m, at], i) => { T('square', hz(m), t + at, i === 4 ? 0.3 : 0.09, 0.08, { lp: 2500 }); T('square', hz(m - 5), t + at, i === 4 ? 0.3 : 0.09, 0.05, { lp: 2500 }); });
    } else if (kind === 'truck') {
      for (const f of [185, 233, 277]) T('sawtooth', [f * 0.94, f], t, 0.85, 0.07, { lp: 1600, a: 0.04, hold: 0.65, slide: 0.12 });
    } else if (kind === 'orb') {
      T('sine', [560, 900], t, 0.16, 0.18, { slide: 0.12 }); T('sine', [640, 1050], t + 0.2, 0.2, 0.18, { slide: 0.15 });
    } else {
      for (const at of [0, 0.2]) { T('square', 415, t + at, 0.15, 0.07, { lp: 2400, hold: 0.1 }); T('square', 523, t + at, 0.15, 0.06, { lp: 2400, hold: 0.1 }); }
    }
  }

  // a crash somewhere: bonk for small ones, clank and tinkle for big ones
  crash(speed, x, y, z) {
    if (!this.ok || speed < 1.5) return;
    const D = this.spot(x, y, z, 180, clamp(speed / 16, 0.25, 1.3));
    if (!D) return;
    const t = this.now(), dur = 0.2 + Math.min(0.4, speed / 50);
    this.noise(t, dur, 0.6, { f: 1400, f1: 180, dest: D });
    this.tone('sine', [100, 40], t, dur, 0.6, { dest: D });
    if (speed > 8) for (let i = 0; i < 3; i++) this.tone('square', rnd(180, 420), t + i * 0.03, 0.18, 0.08, { lp: 1800, dest: D });
    if (speed > 17) for (let i = 0; i < 6; i++) this.tone('sine', rnd(2500, 5200), t + 0.05 + i * rnd(0.02, 0.05), 0.08, 0.05, { dest: D });
  }

  // ---------------------------------------------------------------- dinosaurs
  dino(key, kind, pos, scale = 1) {
    if (!this.ok || !pos) return;
    const V = VOICE[key] || VOICE.raptor;
    const big = key === 'rex' || key === 'longneck';
    const D = this.spot(pos.x, pos.y, pos.z, big ? 320 : 140, big ? 1.3 : 1);
    if (!D) return;
    const t = this.now(), T = (type, f, at, dur, v, o = {}) => this.tone(type, f, t + at, dur, v, { ...o, dest: D });
    const N = (at, dur, v, o = {}) => this.noise(t + at, dur, v, { ...o, dest: D });
    if (this.game.glitch?.chickens) {
      // FUEGO-9000 swapped the sound library. Bawk.
      T('sawtooth', [700, 1100], 0, 0.09, 0.12, { bp: 1300, q: 3 }); T('sawtooth', [900, 600], 0.12, 0.22, 0.12, { bp: 1100, q: 3 });
      if (Math.random() < 0.5) T('sawtooth', [800, 1300], 0.4, 0.12, 0.1, { bp: 1300, q: 3 });
      return;
    }
    const s = 1 / Math.sqrt(clamp(scale || 1, 0.3, 3));     // babies squeak higher
    const f = V.f * s;
    switch (kind) {
      case 'roar':
        if (key === 'rex') {
          T('sawtooth', [f * 1.3, f * 0.8], 0, 1.6, 0.5, { lp: 700, a: 0.08, hold: 0.9, vib: [7, 6] });
          T('sawtooth', [f * 2.6, f * 1.5], 0, 1.5, 0.25, { lp: 1200, a: 0.1, hold: 0.8, detune: 30 });
          N(0, 1.6, 0.5, { f: 900, f1: 300, a: 0.08, hold: 0.8 });
        } else this.dinoCall(V, f, T, N, 1.3);
        break;
      case 'call': this.dinoCall(V, f, T, N, 1); break;
      case 'happy':
        for (let i = 0; i < 3; i++) T(V.type, [f * (1 + i * 0.15), f * (1.25 + i * 0.15)], i * 0.13, 0.12, 0.14, { lp: V.f > 500 ? 4000 : 1500 });
        break;
      case 'laugh':
        for (let i = 0; i < 5; i++) T(V.type, [f * 1.4, f * 1.1], i * 0.09, 0.07, 0.13, { lp: 3000 });
        break;
      case 'hurt': T(V.type, [f * 1.6, f * 0.7], 0, 0.35, 0.18, { lp: 2000, slide: 0.3 }); break;
      case 'squeak': T('sine', [f * 2 + 600, f * 3 + 900], 0, 0.12, 0.13, { slide: 0.08 }); T('sine', [f * 3 + 900, f * 2 + 500], 0.12, 0.1, 0.1); break;
      case 'sneeze_in': // ahh… ahh… ahhh…
        for (let i = 0; i < 3; i++) N(i * 0.42, 0.34, 0.1 + i * 0.06, { type: 'bandpass', f: 700 + i * 250, q: 3, a: 0.15 });
        break;
      case 'sneeze': // CHOO!
        N(0, 0.5, 0.9, { type: 'bandpass', f: 2200, f1: 700, q: 0.8, a: 0.01 });
        T('sine', [140, 50], 0, 0.3, 0.5);
        N(0.05, 0.9, 0.2, { type: 'highpass', f: 2500, a: 0.02 });
        break;
      default: this.dinoCall(V, f, T, N, 1);
    }
  }
  dinoCall(V, f, T, N, k) {
    switch (V.kind) {
      case 'squeak': T('sine', [f, f * 1.6], 0, 0.1, 0.14 * k); T('sine', [f * 1.2, f * 1.8], 0.13, 0.09, 0.12 * k); break;
      case 'chirp': for (let i = 0; i < 3; i++) T('square', [f, f * 1.7], i * 0.09, 0.06, 0.07 * k, { lp: 3500 }); break;
      case 'roar': T('sawtooth', [f * 1.2, f * 0.85], 0, 0.9, 0.35 * k, { lp: 700, a: 0.06, hold: 0.4 }); N(0, 0.9, 0.3 * k, { f: 700, f1: 300, a: 0.06 }); break;
      case 'grunt': T('sawtooth', [f * 1.2, f * 0.8], 0, 0.38, 0.22 * k, { lp: 600, a: 0.02 }); T('sawtooth', [f * 1.1, f * 0.75], 0.45, 0.3, 0.16 * k, { lp: 600 }); break;
      case 'hum': T('triangle', f, 0, 0.9, 0.2 * k, { a: 0.15, hold: 0.5, vib: [4, 6] }); break;
      case 'honk': T('sawtooth', [f * 1.05, f * 0.95], 0, 0.7, 0.18 * k, { lp: 900, a: 0.08, hold: 0.4, vib: [5, 3] }); T('sawtooth', [f * 1.33, f * 1.2], 0.75, 0.9, 0.16 * k, { lp: 900, a: 0.08, hold: 0.5, vib: [5, 3] }); break;
      case 'screech': T('sine', [f, f * 0.6], 0, 0.6, 0.12 * k, { vib: [22, 80] }); break;
    }
  }

  // the babble in the talk box
  blip(who) {
    if (!this.ok) return;
    const [f, type] = TALK[who] || [440, 'triangle'];
    const t = this.now();
    for (let i = 0; i < 5; i++) this.tone(type, f * rnd(0.85, 1.3), t + i * 0.07, 0.055, type === 'square' || type === 'sawtooth' ? 0.035 : 0.06, { lp: 2600 });
  }
  // footsteps
  step(surface, run) {
    if (!this.ok || this.stepCool > 0) return;
    this.stepCool = 0.12;
    const t = this.now(), v = run ? 0.12 : 0.07;
    if (surface === 'water') this.noise(t, 0.16, v * 1.4, { type: 'bandpass', f: 900, f1: 400, q: 1 });
    else if (surface === 'ramp') { this.tone('square', 260, t, 0.06, v * 0.5, { lp: 1400 }); this.noise(t, 0.04, v, { type: 'highpass', f: 2000 }); }
    else if (/deck|dock|bridge|wood|pier/.test(surface)) { this.tone('triangle', rnd(150, 190), t, 0.07, v * 1.3); this.noise(t, 0.05, v * 0.6, { type: 'bandpass', f: 700 }); }
    else if (surface !== 'terrain') this.noise(t, 0.04, v * 0.9, { type: 'highpass', f: 1800 });
    else {
      const sand = (this.game.player?.p.y ?? 10) < 3.5;
      this.noise(t, sand ? 0.09 : 0.06, v * (sand ? 0.8 : 1), { type: sand ? 'bandpass' : 'lowpass', f: sand ? 2600 : rnd(800, 1100), q: 0.6 });
    }
  }

  // ---------------------------------------------------------------- engines
  engineOn(v) {
    if (!this.ctx) return;
    this.engineOff();
    const c = this.ctx, orb = v.spec.type === 'orb';
    const e = { v, g: c.createGain(), f: c.createBiquadFilter(), parts: [] };
    e.g.gain.value = 0.0001; e.f.type = 'lowpass'; e.f.frequency.value = 500;
    e.f.connect(e.g); e.g.connect(this.sfxBus);
    if (orb) {
      const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      e.f.type = 'bandpass'; e.f.Q.value = 1.5; src.connect(e.f); src.start(); e.parts.push(src);
    } else {
      const o1 = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; g2.gain.value = 0.35;
      o1.connect(e.f); o2.connect(g2); g2.connect(e.f); o1.start(); o2.start();
      e.o1 = o1; e.o2 = o2; e.parts.push(o1, o2);
    }
    // tyre squeal for drifting
    const sq = c.createBufferSource(), sf = c.createBiquadFilter(), sg = c.createGain();
    sq.buffer = this.noiseBuf; sq.loop = true; sf.type = 'bandpass'; sf.frequency.value = 1900; sf.Q.value = 6; sg.gain.value = 0;
    sq.connect(sf); sf.connect(sg); sg.connect(this.sfxBus); sq.start();
    e.sq = sg; e.parts.push(sq); e.extra = [sf, sg];
    e.base = { jeep_ranger: 46, suv_tour: 40, truck_armored: 30 }[v.kind] || 44;
    e.g.gain.setTargetAtTime(0.06, c.currentTime, 0.1);
    this.engine = e;
  }
  engineOff() {
    const e = this.engine; if (!e || !this.ctx) { this.engine = null; return; }
    const c = this.ctx;
    e.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.12);
    e.sq.gain.setTargetAtTime(0.0001, c.currentTime, 0.05);
    setTimeout(() => { for (const p of e.parts) { try { p.stop(); } catch (err) { /* already stopped */ } } e.g.disconnect(); for (const x of e.extra) x.disconnect(); }, 900);
    this.engine = null;
  }

  // ---------------------------------------------------------------- every frame
  update(dt) {
    this.stepCool -= dt;
    if (!this.ok) return;
    const c = this.ctx, now = c.currentTime, g = this.game;
    const e = this.engine;
    if (e && g.player.vehicle !== e.v) this.engineOff();
    else if (e) {
      const v = e.v, spd = v.speedKmh, thr = v.ctl.throttle, held = g.hold;
      if (v.spec.type === 'orb') {
        const k = clamp(spd / 60, 0, 1);
        e.f.frequency.setTargetAtTime(300 + k * 900, now, 0.08);
        e.g.gain.setTargetAtTime(held ? 0.0001 : v.airT > 0.2 ? 0.01 : 0.02 + k * 0.12, now, 0.1);
      } else {
        // pretend gears: the pitch climbs, drops at each shift, climbs again
        const G = [0, 18, 38, 62, 92, 130, 200];
        let gi = 0; while (gi < G.length - 2 && spd > G[gi + 1]) gi++;
        const r = clamp((spd - G[gi]) / (G[gi + 1] - G[gi]), 0, 1);
        const rpm = v.airT > 0.15 && thr > 0.1 ? 1.15 : (gi === 0 ? 0.2 + r * 0.7 : 0.45 + r * 0.55) + thr * 0.1;
        const f = e.base * (1 + rpm * 1.7) * (v.ctl.boost && spd > 10 ? 1.1 : 1);
        e.o1.frequency.setTargetAtTime(f, now, 0.06); e.o2.frequency.setTargetAtTime(f * 0.5, now, 0.06);
        e.f.frequency.setTargetAtTime(350 + (thr * 0.7 + rpm * 0.4) * 1400, now, 0.08);
        e.g.gain.setTargetAtTime(held ? 0.0001 : 0.035 + thr * 0.045 + rpm * 0.02, now, 0.08);
      }
      const slide = v.contacts && v.surface !== 'water' ? clamp((v.slip - 4) / 8, 0, 1) * (v.onRoad ? 1 : 0.4) : 0;
      e.sq.gain.setTargetAtTime(held ? 0.0001 : slide * 0.07, now, 0.05);
    }
    // wind when you go fast or fly
    const v = g.player?.vehicle;
    const spd = v ? v.speedKmh : (g.player?.speed || 0) * 3.6;
    const w = g.state === 'play' && !g.hold ? clamp((spd - 35) / 90, 0, 1) * 0.06 + (v && v.airT > 0.3 ? 0.04 : 0) : 0;
    this.wind.g.gain.setTargetAtTime(w, now, 0.3);
    this.wind.f.frequency.setTargetAtTime(300 + spd * 6, now, 0.3);
    // birds in the trees now and then
    if (g.state === 'play' && !g.hold && this.song?.name !== 'disco') {
      this.birdT -= dt;
      if (this.birdT <= 0) {
        this.birdT = rnd(5, 13);
        const t = this.now(), f = rnd(1800, 3200), n = 2 + Math.floor(Math.random() * 4);
        const panned = c.createStereoPanner ? c.createStereoPanner() : null, gg = c.createGain();
        gg.gain.value = 0.5;
        if (panned) { panned.pan.value = rnd(-0.8, 0.8); gg.connect(panned); panned.connect(this.sfxBus); } else gg.connect(this.sfxBus);
        for (let i = 0; i < n; i++) this.tone('sine', [f, f * rnd(1.1, 1.4)], t + i * 0.13, 0.08, 0.025, { dest: gg });
        setTimeout(() => { gg.disconnect(); panned?.disconnect(); }, 3000);
      }
    }
  }
}

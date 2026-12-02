// Radio (doc 6.14): original stations, a generative music engine per style, DJ breaks, ads, a weather window
// and emergency interruptions during chases and storms. Last station is remembered per vehicle.
import { RADIO_STATIONS } from '../../data/catalog/radio_stations.js';
import { STYLES, DJ, ADS, INTERRUPTS, TRACK_WORDS } from '../../data/radio_styles.js';
import { Rng, hashString } from '../core/rng.js';
import { t } from '../core/i18n.js';

const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10] };
const ROOTS = { 'rad.wave98': 62, 'rad.baja_luna': 57, 'rad.dock_896': 60, 'rad.ridge_fm': 55, 'rad.pirate_pine': 52, 'rad.csu_left': 59, 'rad.lantern': 63, 'rad.jazz_room': 58, 'rad.bass_cinder': 53, 'rad.steel_key': 60, 'rad.tejano_stack': 62, 'rad.public_reach': 60, 'rad.classic_gold': 58 };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

export class Radio {
  constructor(game) {
    this.g = game;
    this.stations = RADIO_STATIONS.map(s => ({ id: s.id, name: s.name.replace(/^Station:\s*/, ''), format: s.format, voices: s.voices }));
    this.current = null; this.ctx = null; this.out = null; this.nextT = 0; this.step = 0; this.segment = null;
    this.speech = 'speechSynthesis' in window;
    game.events.on('vehicle:entered', ({ c, v }) => { if (c.isPlayer) this.tune(v.radioStation !== null && v.radioStation !== undefined ? v.radioStation : this.defaultFor(v), false); });
    game.events.on('vehicle:exited', ({ c, v }) => { if (c.isPlayer) { v.radioStation = this.current; if (!game.config.get('radioOnFoot')) this.stop(); } });
    game.events.on('wanted:changed', e => { if (e.level >= 2 && e.before < 2 && this.current) this.interrupt('wanted'); });
    game.events.on('radio:interrupt', e => this.current && this.interrupt(e.kind));
    game.events.on('weather:changed', e => { if ((e.id === 'weather.squall' || e.id === 'weather.thunder_storm') && this.current) this.interrupt('storm'); });
  }
  attach(ctx, bus) { this.ctx = ctx; this.out = ctx.createGain(); this.out.gain.value = 0.55; this.out.connect(bus); }
  defaultFor(v) {
    // "Best in" regions (doc 6.14): pick the station that suits where you are
    const r = this.g.world.regionAt(v.pos.x, v.pos.z);
    const map = { 'region.amber_shore': 'rad.wave98', 'region.little_cartagena': 'rad.baja_luna', 'region.iron_dock': 'rad.dock_896', 'region.heatridge': 'rad.ridge_fm', 'region.csu': 'rad.csu_left',
      'region.lantern_row': 'rad.lantern', 'region.north_palisades': 'rad.jazz_room', 'region.saffron_keys': 'rad.steel_key', 'region.gulfveil': 'rad.tejano_stack', 'region.mangrove': 'rad.public_reach', 'region.citrine_core': 'rad.bass_cinder', 'region.white_heron': 'rad.sports_citrus' };
    if (v.kind === 'bicycle') return null;
    return map[r] || 'rad.wave98';
  }
  cycle(dir) {
    const ids = [null, ...this.stations.map(s => s.id)];
    const i = ids.indexOf(this.current);
    this.tune(ids[(i + dir + ids.length) % ids.length]);
  }
  tune(id, toast = true) {
    this.current = id; this.segment = null; this.step = 0;
    if (this.ctx) this.nextT = this.ctx.currentTime + 0.25;
    if (this.speech) speechSynthesis.cancel();
    const st = this.stations.find(s => s.id === id);
    if (toast) this.g.hud?.radioToast(st ? st.name : t('radio.off'), st ? st.format : '');
    if (st) this.static();
  }
  stop() { this.current = null; this.segment = null; if (this.speech) speechSynthesis.cancel(); }
  static() {
    if (!this.ctx || !this.g.audio?.ready) return;
    const c = this.ctx, s = this.g.audio.noiseSrc(this.g.audio.noiseBuf, false), gn = c.createGain(), f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 2000; gn.gain.setValueAtTime(0.12, c.currentTime); gn.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.3);
    s.connect(f); f.connect(gn); gn.connect(this.out); s.start(); s.stop(c.currentTime + 0.32);
  }
  // ------------------------------------------------------------------ segments: track, dj, ad
  newSegment() {
    const id = this.current, S = STYLES[id] || {};
    const k = this.segN = (this.segN || 0) + 1;
    const rng = new Rng(hashString(id + ':' + k + ':' + Math.floor(this.g.time.totalHours)));
    if (S.talk || (S.talkRatio && rng.next() < S.talkRatio) || (k % 3 === 0)) {
      const isAd = !S.talk && rng.next() < 0.5;
      const text = isAd ? rng.pick(ADS) : rng.pick(DJ[id] || ['…']);
      return { kind: 'talk', text, who: isAd ? t('radio.ad') : (this.stations.find(s => s.id === id)?.voices || ''), dur: Math.min(14, 3 + text.length * 0.065) };
    }
    const title = `${rng.pick(TRACK_WORDS)} ${rng.pick(TRACK_WORDS)}`;
    const deg = SCALES[S.scale] || SCALES.major;
    const motif = []; for (let i = 0; i < 8; i++) motif.push(rng.next() < 0.22 ? null : rng.int(0, 6) + (rng.next() < 0.2 ? 7 : 0));
    const motifB = motif.map(n => (n === null ? null : (n + rng.int(-2, 2) + 7) % 9));
    return { kind: 'music', title, rng, deg, motif, motifB, bars: S.ambient ? 16 : rng.int(24, 40), bar: 0, root: (ROOTS[id] || 60) + rng.int(-2, 2) };
  }
  interrupt(kind) {
    const lines = INTERRUPTS[kind]; if (!lines) return;
    const p = this.g.player.char.pos;
    const text = lines[Math.floor(Math.random() * lines.length)].replace('{place}', this.g.world.placeName(p.x, p.z));
    this.segment = { kind: 'talk', text, who: t('radio.newsflash'), dur: 3 + text.length * 0.06, urgent: true };
    this.segStart = this.ctx ? this.ctx.currentTime : 0; this.said = false;
  }
  update() {
    if (!this.ctx || !this.current || !this.g.audio?.ready) return;
    const now = this.ctx.currentTime;
    if (!this.segment) { this.segment = this.newSegment(); this.segStart = now; this.said = false; if (this.segment.kind === 'music') this.g.hud?.radioToast(this.stations.find(s => s.id === this.current)?.name || '', `♪ ${this.segment.title} (generated placeholder)`); }
    const seg = this.segment;
    if (seg.kind === 'talk') {
      if (!this.said) {
        this.said = true;
        if (this.g.config.get('subtitles')) this.g.hud?.subtitle(seg.who, seg.text, seg.dur * 1000);
        if (this.speech && this.g.config.get('djVoice')) { try { const u = new SpeechSynthesisUtterance(seg.text); u.rate = 1.05; u.volume = this.g.config.get('volRadio') * this.g.config.get('volVoice'); speechSynthesis.speak(u); } catch (e) { /* no voices */ } }
        if (STYLES[this.current]?.bed === 'crowd') this.g.audio.noiseHit(seg.dur, 900, 0.03, null, 0.3, 'radio');
      }
      if (now - this.segStart > seg.dur) this.segment = null;
      return;
    }
    // schedule music a little ahead of time (sixteenth-note grid)
    const S = STYLES[this.current];
    const spb = 60 / S.bpm / 4;
    if (this.nextT < now) this.nextT = now + 0.05;
    while (this.nextT < now + 0.2) {
      this.playStep(S, seg, this.step, this.nextT, spb);
      const swing = S.swing && this.step % 2 === 1 ? S.swing * spb : 0;
      this.nextT += spb + (this.step % 2 === 0 ? swing : -swing);
      this.step++;
      if (this.step % 16 === 0) { seg.bar++; if (seg.bar >= seg.bars) { this.segment = null; this.step = 0; return; } }
    }
  }
  // ------------------------------------------------------------------ instruments
  note(freq, t, dur, type, vol, opts = {}) {
    const c = this.ctx, o = c.createOscillator(), gn = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (opts.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = opts.vib; lg.gain.value = freq * 0.012; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
    let node = o;
    if (opts.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(opts.lp, t); if (opts.lpEnv) f.frequency.exponentialRampToValueAtTime(Math.max(100, opts.lp * 0.25), t + dur); o.connect(f); node = f; }
    if (opts.dist) { const ws = c.createWaveShaper(); const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 6); } ws.curve = curve; node.connect(ws); node = ws; }
    const a = opts.attack || 0.005;
    gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(vol, t + a);
    gn.gain.setTargetAtTime(opts.sustain ?? 0, t + a, opts.decay || dur * 0.4);
    node.connect(gn); gn.connect(this.out); o.start(t); o.stop(t + dur + 0.3);
  }
  drum(kind, t, vol) {
    const c = this.ctx, A = this.g.audio;
    if (kind === 'kick') { const o = c.createOscillator(), gn = c.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(gn); gn.connect(this.out); o.start(t); o.stop(t + 0.32); return; }
    const s = A.noiseSrc(A.noiseBuf, false), f = c.createBiquadFilter(), gn = c.createGain();
    const P = { snare: ['bandpass', 1800, 0.18], hat: ['highpass', 8000, 0.04], ohat: ['highpass', 7000, 0.18], clave: ['bandpass', 2600, 0.03], conga: ['bandpass', 400, 0.12], brush: ['bandpass', 5000, 0.12], rim: ['bandpass', 3200, 0.02] }[kind];
    f.type = P[0]; f.frequency.value = P[1]; if (kind === 'clave' || kind === 'rim') f.Q.value = 12;
    gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + P[2]);
    s.connect(f); f.connect(gn); gn.connect(this.out); s.start(t, Math.random()); s.stop(t + P[2] + 0.02);
  }
  playStep(S, seg, step, t, spb) {
    const s16 = step % 16, bar = seg.bar, deg = seg.deg;
    const chordRoot = S.prog[Math.floor(bar / (S.ambient ? 4 : 1)) % S.prog.length];
    const pitch = (d, oct = 0) => { const n = ((d % 7) + 7) % 7, o = Math.floor(d / 7); return seg.root + deg[n] + 12 * (o + oct); };
    // drums
    const D = S.drums, v = 0.5;
    const pat = {
      four: { kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14] }, house: { kick: [0, 4, 8, 12], snare: [4, 12], ohat: [2, 6, 10, 14], hat: [1, 3, 5, 7, 9, 11, 13, 15] },
      clave: { clave: [0, 3, 6, 10, 12], conga: [2, 6, 7, 14, 15], kick: [0, 8] }, merengue: { kick: [0, 4, 8, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], conga: [3, 7, 11, 15] },
      shuffle: { kick: [0, 8], snare: [4, 12], hat: [0, 3, 4, 7, 8, 11, 12, 15] }, blast: { kick: [0, 2, 4, 6, 8, 10, 12, 14], snare: [1, 3, 5, 7, 9, 11, 13, 15] },
      rock: { kick: [0, 7, 8], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] }, citypop: { kick: [0, 6, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
      brush: { brush: [0, 4, 6, 8, 12, 14], rim: [4, 12] }, onedrop: { kick: [8], rim: [8], hat: [2, 6, 10, 14] }, polka: { kick: [0, 8], snare: [4, 12] }, none: {},
    }[D] || {};
    for (const [k, list] of Object.entries(pat)) if (list.includes(s16)) this.drum(k, t, k === 'kick' ? v * 1.1 : k === 'hat' ? v * 0.25 : v * 0.45);
    // bass
    if (S.bass !== 'none') {
      const B = S.bass;
      const hit = { pop: [0, 6, 8, 14], tumbao: [3, 10, 12], boomchick: [0, 8], drive: [0, 2, 4, 6, 8, 10, 12, 14], slap: [0, 3, 6, 8, 11, 14], walk: [0, 4, 8, 12], sub: [0, 3, 6, 10], reggae: [0, 3, 10], oompah: [0, 8] }[B] || [0, 8];
      if (hit.includes(s16)) {
        let d = chordRoot;
        if (B === 'walk') d = chordRoot + [0, 2, 4, 5][s16 / 4];
        if (B === 'boomchick' || B === 'oompah') d = chordRoot + (s16 === 8 ? 4 : 0);
        this.note(mtof(pitch(d, -2)), t, spb * (B === 'sub' ? 3 : 2), B === 'sub' ? 'sine' : 'sawtooth', B === 'sub' ? 0.32 : 0.16, { lp: B === 'drive' ? 900 : 500, lpEnv: true, decay: spb * 2 });
      }
      if ((B === 'boomchick' || B === 'oompah') && (s16 === 4 || s16 === 12)) for (const k of [2, 4]) this.note(mtof(pitch(chordRoot + k, -1)), t, spb, 'triangle', 0.05);
    }
    // pad / chords
    if (S.pad && s16 === 0) {
      const tones = S.sevenths ? [0, 2, 4, 6] : [0, 2, 4];
      for (const k of tones) this.note(mtof(pitch(chordRoot + k, -1)), t, spb * 16 * (S.ambient ? 4 : 1), S.ambient ? 'sine' : 'triangle', S.ambient ? 0.05 : 0.035, { attack: S.ambient ? 1.2 : 0.08, sustain: 0.5, decay: 2, lp: 1600 });
    }
    // lead melody from the seeded motif
    if (S.lead !== 'none' && !(S.sparse && seg.rng.next() < 0.5)) {
      const half = Math.floor(s16 / 2);
      if (s16 % 2 === 0) {
        const motif = bar % 4 === 3 ? seg.motifB : seg.motif;
        const n = motif[half];
        if (n !== null && n !== undefined && bar % 8 >= (S.ambient ? 99 : 1)) {
          const f = mtof(pitch(chordRoot + n, S.lead === 'distort' ? -1 : 0));
          const L = S.lead;
          const def = { pluck: ['triangle', 0.07, { lp: 3000, lpEnv: true, decay: 0.12 }], piano: ['triangle', 0.07, { decay: 0.3 }], brass: ['sawtooth', 0.05, { lp: 1800, attack: 0.03, sustain: 0.4 }],
            twang: ['sawtooth', 0.05, { lp: 2400, lpEnv: true, decay: 0.15 }], distort: ['sawtooth', 0.035, { dist: true, lp: 2600, sustain: 0.6 }], jangle: ['square', 0.035, { lp: 3200, decay: 0.2 }],
            synth: ['square', 0.04, { lp: 2200, attack: 0.02, sustain: 0.3 }], vibes: ['sine', 0.08, { decay: 0.6 }], stab: ['sawtooth', 0.04, { lp: 1400, lpEnv: true, decay: 0.1 }],
            steel: ['sine', 0.09, { decay: 0.2, vib: 6 }], accordion: ['square', 0.035, { vib: 5.5, attack: 0.02, sustain: 0.5, lp: 2200 }], organ: ['sine', 0.06, { attack: 0.02, sustain: 0.6, vib: 6 }] }[L] || ['triangle', 0.06, {}];
          this.note(f, t, spb * 2, def[0], def[1], def[2]);
          if (L === 'steel' || L === 'organ') this.note(f * 2, t, spb * 2, 'sine', def[1] * 0.4, { decay: 0.15 });
        }
      }
    }
    // reggae / one-drop skank
    if (S.drums === 'onedrop' && (s16 === 4 || s16 === 12)) for (const k of [0, 2, 4]) this.note(mtof(pitch(chordRoot + k, 0)), t, spb, 'square', 0.025, { lp: 2000, decay: 0.05 });
  }
}

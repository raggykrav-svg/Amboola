// AudioService (doc 2.11, 6.14): a living mix. Footsteps, engines, sirens, skids, traffic and crowds play sounds made
// with ElevenLabs (src/audio/samples.js); everything else, and any sound whose file has not loaded, is synthesized.
// Buses: sfx, ambient, radio, voice, ui. Ducking is musical: the radio dips under dialogue and sirens.
import { clamp, lerp } from '../core/math.js';
import { SampleBank } from './samples.js';
import { VoiceLines } from './voices.js';

export class AudioService {
  constructor(game) {
    this.g = game; this.ctx = null; this.ready = false;
    this.engine = null; this.amb = null; this.sirens = null;
    this.lastStep = 0;
    game.events.on('weapon:fired', e => this.gunshot(e));
    game.events.on('explosion', e => this.boom(e.x, e.y, e.z, e.radius));
    game.events.on('vehicle:impact', e => this.impact(e));
    game.events.on('vehicle:horn', v => this.horn(v));
    game.events.on('weather:lightning', e => setTimeout(() => this.thunder(), e.delay * 1000));
    game.events.on('char:jump', c => c.isPlayer && this.blip(180, 0.04, 'triangle', 0.05));
    game.events.on('char:splash', c => this.noiseHit(0.35, 600, 0.4, c.pos));
    game.events.on('bullet:impact', e => this.noiseHit(0.05, 2400, 0.08, e));
    game.events.on('config:changed', () => this.applyVolumes());
  }
  // Browsers only allow audio after a user gesture.
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(this.master);
    this.bus = {};
    for (const b of ['sfx', 'ambient', 'radio', 'voice', 'ui']) { this.bus[b] = c.createGain(); this.bus[b].connect(comp); }
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.brownBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const b = this.brownBuf.getChannelData(0); let last = 0; for (let i = 0; i < b.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    this.applyVolumes();
    this.buildEngine(); this.buildAmbience(); this.buildSirens();
    this.ready = true;
    this.g.radio?.attach(c, this.bus.radio);
    this.vox = new VoiceLines(c, this.bus.voice);
    this.bank = new SampleBank(c);
    this.bank.load().then(info => { this.sampleInfo = info; this.buildSampleLoops(); });
  }
  buildSampleLoops() {
    const B = this.bank, sfx = this.bus.sfx, amb = this.bus.ambient, S = {};
    for (const k of ['car_idle', 'car_high', 'moto', 'skid', 'siren_wail', 'siren_yelp']) S[k] = B.loop(k, sfx);
    S.traffic = B.loop('traffic', amb);
    S.crowd = B.loop('crowd', amb);
    // a second crowd layer (the other recording, a little slower) comes in when the street is packed
    if (B.buf.crowd?.length > 1) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = B.buf.crowd[1]; s.loop = true; s.playbackRate.value = 0.94; g.gain.value = 0; s.connect(g); g.connect(amb); s.start(0, Math.random() * s.buffer.duration); S.crowd2 = { s, g }; }
    this.S = S;
  }
  // one footstep from the bank: surface 'pave' or 'sand', slightly different pitch every step
  step(surface, vol) {
    const b = this.bank?.pick('step_' + surface) || this.bank?.pick('step_pave'); if (!b) return false;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.value = 0.9 + Math.random() * 0.2; g.gain.value = vol;
    s.connect(g); g.connect(this.bus.sfx); s.start();
    return true;
  }
  applyVolumes() {
    if (!this.ctx) return;
    const C = this.g.config, t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(C.get('volMaster'), t, 0.05);
    this.bus.sfx.gain.setTargetAtTime(C.get('volSfx'), t, 0.05);
    this.bus.ambient.gain.setTargetAtTime(C.get('volAmbient') * 0.6, t, 0.05);
    this.bus.radio.gain.setTargetAtTime(C.get('volRadio') * C.get('volMusic'), t, 0.05);
    this.bus.voice.gain.setTargetAtTime(C.get('volVoice'), t, 0.05);
    this.bus.ui.gain.setTargetAtTime(Math.min(1, C.get('volSfx') * 0.8), t, 0.05);
  }
  noiseSrc(buf = this.noiseBuf, loop = true) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = loop; return s; }
  // distance attenuation from the camera
  att(p, ref = 12, max = 400) {
    const cam = this.g.camera.position; if (!p) return 1;
    const d = Math.hypot(p.x - cam.x, (p.y ?? cam.y) - cam.y, p.z - cam.z);
    return d > max ? 0 : clamp(ref / Math.max(ref, d), 0, 1);
  }
  blip(freq, dur, type = 'sine', vol = 0.1, bus = 'ui', slide = 0) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), gn = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(vol, t + 0.005); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(this.bus[bus]); o.start(t); o.stop(t + dur + 0.02);
  }
  noiseHit(dur, freq, vol, p, q = 0.8, bus = 'sfx') {
    if (!this.ready) return;
    const a = this.att(p); if (a <= 0.01) return;
    const c = this.ctx, t = c.currentTime, s = this.noiseSrc(this.noiseBuf, false), f = c.createBiquadFilter(), gn = c.createGain();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    gn.gain.setValueAtTime(vol * a, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(gn); gn.connect(this.bus[bus]); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  // ------------------------------------------------------------------ weapons, impacts
  gunshot(e) {
    if (!this.ready) return;
    const w = e.w, p = e.o;
    if (w.mode === 'melee') { this.noiseHit(0.08, 900, 0.25, p); return; }
    if (w.mode === 'throw') { this.noiseHit(0.15, 500, 0.15, p); return; }
    const a = this.att(p, 18, 900); if (a <= 0) return;
    const c = this.ctx, t = c.currentTime;
    const quiet = w.id === 'wpn.pistol_sup';
    const big = w.class.includes('Rifle') || w.class === 'Sniper' || w.class === 'Marksman' || w.class === 'LMG';
    const shot = w.class.includes('Shotgun');
    const s = this.noiseSrc(this.noiseBuf, false), f = c.createBiquadFilter(), gn = c.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(quiet ? 1800 : shot ? 2600 : big ? 4200 : 3400, t); f.frequency.exponentialRampToValueAtTime(400, t + 0.25);
    const vol = (quiet ? 0.12 : shot ? 0.95 : big ? 0.85 : 0.6) * a;
    gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + (quiet ? 0.08 : big ? 0.55 : shot ? 0.5 : 0.3));
    s.connect(f); f.connect(gn); gn.connect(this.bus.sfx); s.start(t, Math.random()); s.stop(t + 0.7);
    if (!quiet) { const o = c.createOscillator(), g2 = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(big ? 120 : 160, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g2.gain.setValueAtTime(vol * 0.9, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g2); g2.connect(this.bus.sfx); o.start(t); o.stop(t + 0.2); }
    if (this.g.config.get('soundCaptions') && e.shooter !== this.g.player.char) this.g.hud?.caption('gunfire');
  }
  boom(x, y, z, r = 6) {
    if (!this.ready) return;
    const a = this.att({ x, y, z }, 40, 1500); if (a <= 0) return;
    const c = this.ctx, t = c.currentTime;
    const s = this.noiseSrc(this.brownBuf, false), f = c.createBiquadFilter(), gn = c.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(80, t + 1.8);
    gn.gain.setValueAtTime(1.6 * a, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    s.connect(f); f.connect(gn); gn.connect(this.bus.sfx); s.start(t); s.stop(t + 2.3);
    this.g.hud?.caption('explosion');
  }
  impact(e) { if (!this.ready || e.speed < 3) return; this.noiseHit(0.25, 300 + Math.random() * 200, Math.min(1, e.speed / 15), e.v.pos, 0.6); if (e.speed > 8) this.noiseHit(0.4, 3200, 0.25, e.v.pos, 2); }
  horn(v) {
    if (!this.ready) return;
    const a = this.att(v.pos, 15); if (a <= 0.01) return;
    const c = this.ctx, t = c.currentTime;
    for (const f of [370, 466]) { const o = c.createOscillator(), gn = c.createGain(); o.type = 'square'; o.frequency.value = f * (v.spec.mass > 4000 ? 0.6 : 1); gn.gain.setValueAtTime(0.06 * a, t); gn.gain.setValueAtTime(0.06 * a, t + 0.45); gn.gain.linearRampToValueAtTime(0, t + 0.5); o.connect(gn); gn.connect(this.bus.sfx); o.start(t); o.stop(t + 0.52); }
  }
  thunder() { if (!this.ready) return; const c = this.ctx, t = c.currentTime, s = this.noiseSrc(this.brownBuf, false), gn = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(1.2, t + 0.15); gn.gain.exponentialRampToValueAtTime(0.001, t + 4); s.connect(f); f.connect(gn); gn.connect(this.bus.ambient); s.start(t); s.stop(t + 4.2); this.g.hud?.caption('thunder'); }
  ui(kind) {
    switch (kind) {
      case 'toast': return this.blip(880, 0.08, 'sine', 0.04);
      case 'text': this.blip(1320, 0.07, 'sine', 0.06); return setTimeout(() => this.blip(1760, 0.09, 'sine', 0.05), 90);
      case 'buy': this.blip(988, 0.08, 'triangle', 0.08); return setTimeout(() => this.blip(1318, 0.14, 'triangle', 0.08), 80);
      case 'phone': return this.blip(660, 0.06, 'sine', 0.05, 'ui', 220);
      case 'shutter': return this.noiseHit(0.06, 3000, 0.3, null, 1.5, 'ui');
      case 'beep': return this.blip(660, 0.18, 'square', 0.06);
      case 'go': return this.blip(1320, 0.35, 'square', 0.07);
    }
  }
  // a character's line: plays its recorded voice (src/audio/voices.js); returns the clip's length, 0 if it has none
  voice(who, text) { return this.vox ? this.vox.play(who, text) : 0; }
  voiceLength(who, text) { return this.vox?.duration(who, text) || 0; }
  preloadVoices(lines) { this.vox?.preload(lines); }
  stopVoice() { this.vox?.stop(); }
  bark() {}
  // ------------------------------------------------------------------ loops: engine, ambience, sirens
  buildEngine() {
    const c = this.ctx;
    const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), gn = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 600; f.Q.value = 3;
    const g2 = c.createGain(); g2.gain.value = 0.35;
    o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(gn); gn.gain.value = 0; gn.connect(this.bus.sfx);
    const road = this.noiseSrc(this.brownBuf), rf = c.createBiquadFilter(), rg = c.createGain(); rf.type = 'lowpass'; rf.frequency.value = 500; rg.gain.value = 0; road.connect(rf); rf.connect(rg); rg.connect(this.bus.sfx);
    const skid = this.noiseSrc(), sf = c.createBiquadFilter(), sg = c.createGain(); sf.type = 'bandpass'; sf.frequency.value = 1800; sf.Q.value = 6; sg.gain.value = 0; skid.connect(sf); sf.connect(sg); sg.connect(this.bus.sfx);
    const chop = c.createOscillator(), chopG = c.createGain(), cn = this.noiseSrc(this.brownBuf), cg = c.createGain(); chop.type = 'square'; chop.frequency.value = 14; chopG.gain.value = 0;
    chop.connect(chopG.gain); cn.connect(cg); cg.gain.value = 0; cg.connect(chopG); chopG.connect(this.bus.sfx);
    o1.start(); o2.start(); road.start(); skid.start(); chop.start(); cn.start();
    this.engine = { o1, o2, f, gn, rg, rf, sg, cg, chop, chopG, gear: 1 };
  }
  buildAmbience() {
    const c = this.ctx, mk = (type, freq, q) => { const s = this.noiseSrc(this.brownBuf), f = c.createBiquadFilter(), gn = c.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7; gn.gain.value = 0; s.connect(f); f.connect(gn); gn.connect(this.bus.ambient); s.start(Math.random()); return { gn, f }; };
    const mkW = (freq, q) => { const s = this.noiseSrc(), f = c.createBiquadFilter(), gn = c.createGain(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; gn.gain.value = 0; s.connect(f); f.connect(gn); gn.connect(this.bus.ambient); s.start(Math.random()); return { gn, f }; };
    this.amb = { city: mk('lowpass', 220), waves: mk('lowpass', 500), rain: mkW(2600, 0.6), cicada: mkW(5200, 8), wind: mk('bandpass', 400, 0.5) };
    const trem = c.createOscillator(), tg = c.createGain(); trem.frequency.value = 9; tg.gain.value = 0.5; trem.connect(tg); tg.connect(this.amb.cicada.gn.gain); trem.start();
    this.gullT = 3;
  }
  buildSirens() {
    const c = this.ctx, o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), gn = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = 760; lfo.type = 'square'; lfo.frequency.value = 1.6; lg.gain.value = 140;
    lfo.connect(lg); lg.connect(o.frequency); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200;
    o.connect(f); f.connect(gn); gn.gain.value = 0; gn.connect(this.bus.sfx); o.start(); lfo.start();
    this.sirens = { gn };
  }
  update(dt) {
    if (!this.ready) return;
    const g = this.g, c = this.ctx, t = c.currentTime, E = this.engine, p = g.player.char;
    const v = p?.vehicle;
    // engine
    if (v && !v.destroyed && (v.engine || v.kind === 'bicycle')) {
      const sp = Math.abs(v.speedSigned), kind = v.kind;
      let rpm;
      if (kind === 'heli') rpm = 0.3; else {
        const gearSpan = Math.max(6, v.spec.topSpeed / 5);
        const gear = Math.min(6, Math.floor(sp / gearSpan) + 1);
        rpm = 0.18 + ((sp % gearSpan) / gearSpan) * 0.75 * (v.ctl.throttle > 0 ? 1 : 0.7) + (gear === 1 ? sp / gearSpan * 0.1 : 0);
      }
      const base = kind === 'moto' ? 90 : kind === 'boat' ? 45 : v.spec.mass > 4000 ? 35 : 55;
      const electric = v.spec.electric, bicycle = kind === 'bicycle';
      const f = electric ? 200 + sp * 18 : base + rpm * base * 2.6;
      E.o1.frequency.setTargetAtTime(f, t, 0.05); E.o2.frequency.setTargetAtTime(f * (electric ? 2 : 0.5), t, 0.05);
      E.f.frequency.setTargetAtTime(electric ? 2400 : 300 + rpm * 1800 * (0.4 + v.ctl.throttle * 0.6), t, 0.05);
      E.gn.gain.setTargetAtTime(bicycle ? 0 : kind === 'heli' ? 0.02 : (electric ? 0.03 : 0.07 + v.ctl.throttle * 0.06), t, 0.08);
      E.cg.gain.setTargetAtTime(kind === 'heli' ? 0.5 * v.rotorSpin : kind === 'boat' && v.spec.model === 'airboat' ? 0.25 : 0, t, 0.1);
      E.chop.frequency.setTargetAtTime(kind === 'heli' ? 8 + v.rotorSpin * 8 : 30, t, 0.2);
      E.rg.gain.setTargetAtTime(kind === 'boat' ? 0.25 * Math.min(1, sp / 15) : 0.04 + Math.min(0.35, sp / 60), t, 0.1);
      E.rf.frequency.setTargetAtTime(kind === 'boat' ? 900 : 300 + sp * 12, t, 0.1);
      E.sg.gain.setTargetAtTime(v.skid && v.grounded ? 0.12 : 0, t, 0.04);
      // recorded engines: idle and high-revs loops crossfaded and pitched by rpm (cars), one loop for motorbikes
      const S = this.S, car = !electric && !bicycle && (kind === 'car' || kind === 'truck'), moto = kind === 'moto' && !electric;
      if (S) {
        const thr = v.ctl.throttle > 0 ? 1 : 0.75;
        if (car && S.car_idle && S.car_high) {
          E.gn.gain.setTargetAtTime(0.012, t, 0.08); // a little of the synth stays under for the gear changes
          S.car_idle.g.gain.setTargetAtTime(clamp(1 - rpm * 1.6, 0, 1) * 0.55, t, 0.08);
          S.car_high.g.gain.setTargetAtTime(clamp(rpm * 1.4 - 0.1, 0, 1) * (0.45 + 0.25 * thr), t, 0.08);
          S.car_idle.s.playbackRate.setTargetAtTime(0.85 + rpm * 0.9, t, 0.05);
          S.car_high.s.playbackRate.setTargetAtTime(0.65 + rpm * 0.7, t, 0.05);
        } else { S.car_idle?.g.gain.setTargetAtTime(0, t, 0.1); S.car_high?.g.gain.setTargetAtTime(0, t, 0.1); }
        if (moto && S.moto) {
          E.gn.gain.setTargetAtTime(0.01, t, 0.08);
          S.moto.g.gain.setTargetAtTime(0.35 + 0.3 * thr * rpm, t, 0.08);
          S.moto.s.playbackRate.setTargetAtTime(0.7 + rpm * 1.0, t, 0.05);
        } else S.moto?.g.gain.setTargetAtTime(0, t, 0.1);
        if (S.skid) { S.skid.g.gain.setTargetAtTime(v.skid && v.grounded && kind !== 'boat' ? clamp(sp / 20, 0.3, 1) * 0.5 : 0, t, 0.04); E.sg.gain.setTargetAtTime(0, t, 0.04); }
      }
    } else {
      if (this.S) for (const k of ['car_idle', 'car_high', 'moto', 'skid']) this.S[k]?.g.gain.setTargetAtTime(0, t, 0.1); E.gn.gain.setTargetAtTime(0, t, 0.1); E.rg.gain.setTargetAtTime(0, t, 0.1); E.sg.gain.setTargetAtTime(0, t, 0.05); E.cg.gain.setTargetAtTime(0, t, 0.1); }
    // footsteps
    if (p && !v && p.onGround && p.animSpeed > 0.6) {
      const ph = Math.floor(p.phase / Math.PI);
      if (ph !== this.lastStep) {
        this.lastStep = ph;
        const vol = (p.stance === 'crouch' ? 0.04 : p.animSpeed > 5 ? 0.13 : 0.08) * (p.lead?.landHeavy || 1);
        // sand on open ground in the desert and on the beach; pavement, decks and floors everywhere else
        const sand = p.groundType === 'terrain' && !g.interiors?.inside && (g.world.regionAt(p.pos.x, p.pos.z) === 'region.heatridge' || Math.abs(g.world.terrain.coastDistance(p.pos.x, p.pos.z)) < 45 || !g.world.roads.nearestEdge(p.pos.x, p.pos.z, 40));
        if (!this.step(sand ? 'sand' : 'pave', vol * 4.2)) { const surf = p.groundType === 'deck' ? 900 : p.groundType === 'terrain' ? 500 : 1300; this.noiseHit(0.05, surf, vol, null, 2); }
      }
    }
    // ambience by place, time and weather
    const W = g.world, cam = g.camera.position, A = this.amb;
    const region = W.regionAt(cam.x, cam.z), coast = Math.abs(W.terrain.coastDistance(cam.x, cam.z));
    const urban = ['region.citrine_core', 'region.lantern_row', 'region.little_cartagena', 'region.iron_dock'].includes(region);
    const night = W.night;
    A.city.gn.gain.setTargetAtTime(this.S?.traffic ? 0.04 : urban ? 0.22 : 0.05, t, 1);
    // crowd: louder the more people are around you (a second recording joins when the street is packed); a busy
    // restaurant inside counts too. Traffic: by the cars driving near you.
    if (this.S) {
      this.densT = (this.densT || 0) - dt;
      if (this.densT <= 0) {
        this.densT = 0.5; let n = 0, cars = 0;
        for (const q of g.peds?.peds || []) if (q.alive !== false) n += clamp(1 - (Math.hypot(q.pos.x - cam.x, q.pos.z - cam.z) - 12) / 58, 0, 1); // full weight within 12 m, none past 70 m
        for (const q of g.traffic?.cars || []) if (Math.hypot(q.pos.x - cam.x, q.pos.z - cam.z) < 140) cars++;
        const I = g.interiors;
        if (I?.inside) { n = I.inside.type === 'restaurant' ? 14 : I.inside.type === 'hotel' || I.inside.burj ? 8 : 2; cars = 0; }
        this.density = { n, cars };
      }
      const D = this.density || { n: 0, cars: 0 }, S = this.S, quiet = g.interiors?.inside ? 0.6 : 1;
      S.crowd?.g.gain.setTargetAtTime(clamp(D.n / 6, 0, 1) * 0.45 * (night > 0.7 ? 0.6 : 1), t, 1.2);
      S.crowd2?.g.gain.setTargetAtTime(clamp((D.n - 5) / 6, 0, 1) * 0.4, t, 1.2);
      S.traffic?.g.gain.setTargetAtTime((clamp(D.cars / 8, 0, 1) * 0.45 + (urban ? 0.08 : 0)) * quiet * (g.interiors?.inside ? 0 : 1) * (v ? 0.5 : 1), t, 1.5); // the engine covers it in a car
    }
    A.waves.gn.gain.setTargetAtTime(clamp(1 - coast / 140, 0, 1) * 0.35, t, 1);
    A.rain.gn.gain.setTargetAtTime(g.weather.cur.rain * 0.22, t, 1);
    A.wind.gn.gain.setTargetAtTime(g.weather.cur.wind * 0.12 + (v ? Math.min(0.1, v.speed / 400) : 0), t, 1);
    const insects = (region === 'region.heatridge' && night < 0.5 ? 0.06 : 0) + (region === 'region.mangrove' ? 0.05 + night * 0.06 : 0) + (night > 0.3 && !urban ? 0.03 : 0);
    A.cicada.gn.gain.setTargetAtTime(insects, t, 1.5);
    this.gullT -= dt;
    if (this.gullT <= 0) { this.gullT = 2 + Math.random() * 6; if (coast < 120 && night < 0.5 && g.weather.cur.rain < 0.3) { this.blip(1400 + Math.random() * 400, 0.25, 'sine', 0.025, 'ambient', -500); setTimeout(() => this.blip(1500, 0.2, 'sine', 0.02, 'ambient', -600), 280); } }
    // sirens: loudest nearby unit with its siren on
    let sv = 0;
    for (const u of g.police?.units || []) if (u.vehicle?.siren && !u.vehicle.destroyed) sv = Math.max(sv, this.att(u.vehicle.pos, 25, 500));
    this.sirens.gn.gain.setTargetAtTime(this.S?.siren_wail ? 0 : sv * 0.08, t, 0.2);
    // recorded sirens: the nearest police car with its siren on wails; close up it switches to the fast yelp. Pitch
    // rises while it comes toward you and drops as it passes (a simple Doppler shift).
    if (this.S?.siren_wail) {
      let best = null, bd = 520;
      for (const u of g.police?.units || []) { const pv = u.vehicle; if (!pv?.siren || pv.destroyed) continue; const d = Math.hypot(pv.pos.x - cam.x, pv.pos.z - cam.z); if (d < bd) { bd = d; best = pv; } }
      const S = this.S;
      if (best) {
        const a = this.att(best.pos, 25, 520), near = clamp(1 - (bd - 25) / 60, 0, 1);
        const lx = (best.pos.x - cam.x) / Math.max(1, bd), lz = (best.pos.z - cam.z) / Math.max(1, bd);
        const ref = v || p, rvx = (best.vel?.x || 0) - (ref?.vel?.x || 0), rvz = (best.vel?.z || 0) - (ref?.vel?.z || 0);
        const closing = -(rvx * lx + rvz * lz), dop = clamp(343 / (343 - clamp(closing, -60, 60)), 0.85, 1.18);
        const own = v === best; // driving the police car yourself
        S.siren_wail.g.gain.setTargetAtTime(a * (own ? 0.35 : 0.6) * (1 - near * 0.7), t, 0.15);
        S.siren_yelp?.g.gain.setTargetAtTime(a * (own ? 0 : 0.6) * near, t, 0.15);
        S.siren_wail.s.playbackRate.setTargetAtTime(own ? 1 : dop, t, 0.1); S.siren_yelp?.s.playbackRate.setTargetAtTime(own ? 1 : dop, t, 0.1);
      } else { S.siren_wail.g.gain.setTargetAtTime(0, t, 0.3); S.siren_yelp?.g.gain.setTargetAtTime(0, t, 0.3); }
    }
    // duck the radio (and a little of the street) under dialogue and while someone is speaking
    // a challenge trailer has its own score: the radio goes silent and the street drops under it
    const talking = this.vox?.playing, duck = g.dialogue?.cur || talking ? 0.35 : 1, trailer = g.trailer?.active;
    this.bus.radio.gain.setTargetAtTime(trailer ? 0 : g.config.get('volRadio') * g.config.get('volMusic') * (talking ? 0.25 : duck), t, 0.3);
    this.bus.ambient.gain.setTargetAtTime(g.config.get('volAmbient') * 0.6 * (trailer ? 0.4 : talking ? 0.55 : 1), t, 0.25);
  }
}

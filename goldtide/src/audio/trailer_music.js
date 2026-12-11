// Trailer score (src/ui/trailer.js): a pulse, drums and a pad that build to a hit on the title card, a whoosh on
// every cut and a riser before the title. Deterministic: the same plan schedules the same notes on a live
// AudioContext (in the game) or an OfflineAudioContext (rendering a trailer to a video file).
const MOODS = {
  drive: { bpm: 116, root: 45, scale: [0, 3, 7, 10], chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 2]], bright: 0.5 },
  bright: { bpm: 122, root: 48, scale: [0, 4, 7, 11], chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], bright: 0.8 },
  tense: { bpm: 100, root: 43, scale: [0, 1, 7, 8], chords: [[0, 3, 7], [1, 4, 8], [0, 3, 7], [-1, 3, 6]], bright: 0.3 },
  night: { bpm: 92, root: 41, scale: [0, 3, 7, 10], chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [-7, -4, 0, 3], [-2, 2, 5, 9]], bright: 0.25 },
  epic: { bpm: 104, root: 40, scale: [0, 3, 7, 10], chords: [[0, 7, 12], [-4, 3, 8], [-2, 5, 10], [-5, 2, 7]], bright: 0.6 },
};
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// a tiny seeded random so every render of a trailer sounds the same
const rand = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

// plan: { dur, cuts: [seconds], titleAt, mood, seed }; out: an AudioNode; t0: context time of trailer second 0
export function scoreTrailer(ctx, out, t0, plan) {
  const M = MOODS[plan.mood] || MOODS.drive, rnd = rand(plan.seed || 7), beat = 60 / M.bpm, end = t0 + plan.dur;
  const bus = ctx.createGain(); bus.gain.value = 0; bus.connect(out);
  bus.gain.setValueAtTime(0, t0); bus.gain.linearRampToValueAtTime(0.9, t0 + 0.8);
  bus.gain.setValueAtTime(0.9, end - 1.2); bus.gain.linearRampToValueAtTime(0, end);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;
  const src = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; return s; };
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const titleAt = t0 + plan.titleAt;
  // pad: one chord per bar, filter opening toward the title
  const padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.Q.value = 0.7; padF.connect(bus);
  padF.frequency.setValueAtTime(400, t0); padF.frequency.linearRampToValueAtTime(900 + 1600 * M.bright, titleAt); padF.frequency.linearRampToValueAtTime(500, end);
  const bar = beat * 4;
  for (let t = t0, b = 0; t < end; t += bar, b++) {
    const ch = M.chords[b % M.chords.length];
    for (const n of ch) for (const det of [-7, 6]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(M.root + 24 + n); o.detune.value = det;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.018, t + bar * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + bar * 1.05);
      o.connect(g); g.connect(padF); o.start(t); o.stop(t + bar * 1.1);
    }
  }
  // pulse bass on eighths from the first cut, rests under the title hit
  const bassF = ctx.createBiquadFilter(); bassF.type = 'lowpass'; bassF.frequency.value = 320 + 300 * M.bright; bassF.Q.value = 6; bassF.connect(bus);
  const pulseFrom = t0 + Math.min(plan.cuts[0] ?? 2, 3);
  for (let t = pulseFrom, i = 0; t < end - 0.4; t += beat / 2, i++) {
    if (t > titleAt - 0.05 && t < titleAt + beat * 2) continue;
    const b = Math.floor((t - t0) / bar), ch = M.chords[b % M.chords.length];
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth';
    o.frequency.value = hz(M.root + ch[0] + (i % 4 === 3 ? 12 : 0));
    env(g, t, 0.005, 0.11, beat * 0.42); o.connect(g); g.connect(bassF); o.start(t); o.stop(t + beat * 0.5);
  }
  // drums: kick on the beat (doubling up into the title), hats on the off-beat
  const hatF = ctx.createBiquadFilter(); hatF.type = 'highpass'; hatF.frequency.value = 7000; hatF.connect(bus);
  const kickFrom = t0 + (plan.cuts[1] ?? plan.cuts[0] ?? 4);
  for (let t = kickFrom, i = 0; t < end - 0.6; t += beat / 2, i++) {
    if (t > titleAt - 0.05 && t < titleAt + beat * 2) continue;
    const build = t > titleAt - bar && t < titleAt;
    if (i % 2 === 0 || build) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      env(g, t, 0.002, build ? 0.5 : 0.7, 0.22); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.3);
    }
    if (i % 2 === 1) { const s = src(noise), g = ctx.createGain(); env(g, t, 0.001, 0.05, 0.05); s.connect(g); g.connect(hatF); s.start(t, rnd() * 0.5); s.stop(t + 0.08); }
  }
  // whoosh into every cut
  for (const c of plan.cuts) {
    const t = t0 + c, s = src(noise), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(300, t - 0.55); f.frequency.exponentialRampToValueAtTime(4200, t + 0.05);
    g.gain.setValueAtTime(0.0001, t - 0.55); g.gain.exponentialRampToValueAtTime(0.32, t - 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    s.loop = true; s.connect(f); f.connect(g); g.connect(bus); s.start(t - 0.55, rnd() * 0.5); s.stop(t + 0.3);
  }
  // riser into the title, then the hit: low saws, a sub drop and a crash
  {
    const t = titleAt - 2.4, s = src(noise), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(6000, titleAt);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, titleAt - 0.03); g.gain.linearRampToValueAtTime(0.0001, titleAt);
    s.loop = true; s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(titleAt + 0.05);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(900, titleAt);
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.05, titleAt - 0.03); og.gain.linearRampToValueAtTime(0.0001, titleAt);
    o.connect(og); og.connect(bus); o.start(t); o.stop(titleAt + 0.05);
  }
  {
    const t = titleAt, hitF = ctx.createBiquadFilter(); hitF.type = 'lowpass'; hitF.Q.value = 3;
    hitF.frequency.setValueAtTime(2400, t); hitF.frequency.exponentialRampToValueAtTime(160, t + 3); hitF.connect(bus);
    for (const [n, det] of [[0, -9], [0, 8], [7, 4], [12, -5], [-12, 0]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(M.root + n); o.detune.value = det;
      env(g, t, 0.01, 0.12, 3.2); o.connect(g); g.connect(hitF); o.start(t); o.stop(t + 3.4);
    }
    const sub = ctx.createOscillator(), sg = ctx.createGain(); sub.frequency.setValueAtTime(90, t); sub.frequency.exponentialRampToValueAtTime(30, t + 1.2);
    env(sg, t, 0.005, 0.9, 1.6); sub.connect(sg); sg.connect(bus); sub.start(t); sub.stop(t + 1.8);
    const cr = src(noise), cf = ctx.createBiquadFilter(), cg = ctx.createGain(); cf.type = 'highpass'; cf.frequency.value = 2500;
    env(cg, t, 0.002, 0.25, 2.2); cr.loop = true; cr.connect(cf); cf.connect(cg); cg.connect(bus); cr.start(t); cr.stop(t + 2.4);
    // a last high note that rings out over the card
    const top = ctx.createOscillator(), tg = ctx.createGain(); top.type = 'triangle'; top.frequency.value = hz(M.root + 36 + M.scale[2]);
    env(tg, t + beat * 2, 0.02, 0.05, 2.5); top.connect(tg); tg.connect(bus); top.start(t + beat * 2); top.stop(t + beat * 2 + 2.7);
  }
  return bus;
}

// render a plan to 16-bit stereo WAV bytes (for recording a trailer to a video file)
export async function renderTrailerWav(plan, rate = 44100) {
  const ctx = new OfflineAudioContext(2, Math.ceil(rate * plan.dur), rate);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; comp.connect(ctx.destination);
  scoreTrailer(ctx, comp, 0, plan);
  const buf = await ctx.startRendering(), n = buf.length, ch = [buf.getChannelData(0), buf.getChannelData(1)];
  let peak = 1e-6; for (const d of ch) for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  const gain = 0.89 / peak; // normalized to -1 dB, never clipped
  const out = new DataView(new ArrayBuffer(44 + n * 4));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
  out.setUint16(22, 2, true); out.setUint32(24, rate, true); out.setUint32(28, rate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true);
  w(36, 'data'); out.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) out.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, ch[c][i] * gain)) * 32767, true);
  return new Uint8Array(out.buffer);
}

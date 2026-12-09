// Recorded-style sounds made with ElevenLabs sound effects (assets/audio, see assets/audio/README.md): footsteps,
// engines, sirens, tyre screech, city traffic and crowd chatter. Loaded after the first click (browsers only allow
// audio after a gesture); until a file has loaded, or if one is missing, AudioService keeps its synthesized sound.
export const SAMPLES = {
  step_pave: ['step_pave_1.mp3', 'step_pave_2.mp3', 'step_pave_3.mp3', 'step_pave_4.mp3'],
  step_sand: ['step_sand_1.mp3'],
  car_idle: ['car_idle.mp3'], car_high: ['car_high.mp3'], moto: ['moto.mp3'],
  siren_wail: ['siren_wail.mp3'], siren_yelp: ['siren_yelp.mp3'], skid: ['skid.mp3'],
  traffic: ['traffic.mp3'], crowd: ['crowd_1.mp3', 'crowd_2.mp3'],
};
// footstep clips hold one or more steps with silence between: each step becomes its own short buffer
const ONESHOT = { step_pave: true, step_sand: true };

export class SampleBank {
  constructor(ctx, base = 'assets/audio/') { this.ctx = ctx; this.base = base; this.buf = {}; this.ready = false; }
  async load() {
    const jobs = [];
    for (const [k, files] of Object.entries(SAMPLES)) for (const f of files) jobs.push(this.fetch(f).then(b => {
      if (!b) return;
      const list = this.buf[k] || (this.buf[k] = []);
      if (ONESHOT[k]) list.push(...this.slice(b)); else list.push(this.normalize(b));
    }));
    await Promise.all(jobs);
    this.ready = true;
    return Object.fromEntries(Object.entries(this.buf).map(([k, v]) => [k, v.length]));
  }
  async fetch(f) {
    try {
      const r = await fetch(this.base + f); if (!r.ok) return null;
      return await this.ctx.decodeAudioData(await r.arrayBuffer());
    } catch (e) { return null; }
  }
  // loops to the same loudness (RMS 0.18) so the mix levels in AudioService mean the same for every file
  normalize(b, rms = 0.18) {
    let sum = 0, n = 0;
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i += 4) { sum += d[i] * d[i]; n++; } }
    const k = Math.min(8, rms / Math.max(1e-4, Math.sqrt(sum / n)));
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, d[i] * k)); }
    return b;
  }
  has(k) { return !!this.buf[k]?.length; }
  pick(k) { const l = this.buf[k]; return l?.length ? l[Math.floor(Math.random() * l.length)] : null; }
  // cut a buffer into its separate hits: each starts a little before the level rises over 18% of the clip's peak
  // and lasts up to 0.32 s (shorter if the next hit comes first), with a short fade out
  slice(b) {
    const d = b.getChannelData(0), sr = b.sampleRate, win = Math.floor(sr * 0.005);
    let peak = 0; for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    if (!peak) return [];
    const thr = peak * 0.18, starts = [];
    for (let i = 0; i < d.length; i += win) {
      let m = 0; for (let j = i; j < Math.min(d.length, i + win); j++) m = Math.max(m, Math.abs(d[j]));
      if (m > thr && (!starts.length || i - starts[starts.length - 1] > sr * 0.2)) starts.push(i);
    }
    const out = [];
    starts.forEach((s0, n) => {
      const s = Math.max(0, s0 - Math.floor(sr * 0.01)), end = Math.min(d.length, s + Math.floor(sr * 0.32), starts[n + 1] ?? d.length);
      const len = end - s; if (len < sr * 0.04) return;
      const nb = this.ctx.createBuffer(b.numberOfChannels, len, sr);
      for (let c = 0; c < b.numberOfChannels; c++) {
        const src = b.getChannelData(c), dst = nb.getChannelData(c), fade = Math.floor(sr * 0.04);
        for (let i = 0; i < len; i++) dst[i] = src[s + i] * (i > len - fade ? (len - i) / fade : 1) / peak * 0.9;
      }
      out.push(nb);
    });
    return out;
  }
  // a looping source into a gain node (gain starts at 0), started at a random point so two copies never line up
  loop(k, dest) {
    const b = this.buf[k]?.[0]; if (!b) return null;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(dest); s.start(0, Math.random() * b.duration);
    return { s, g, buffers: this.buf[k] };
  }
}

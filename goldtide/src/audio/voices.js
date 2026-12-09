// Character voices (assets/voice, made with ElevenLabs text to speech, see assets/voice/README.md). Every spoken
// line in the missions and challenges has a clip, found by speaker + text, so a line plays its clip wherever it is
// shown (conversation box or subtitle). Lines with no clip (objectives, text messages, the player) stay silent.
// Phone calls and voicemails ("Mateo (voicemail)") go through a narrow band filter so they sound like a phone.
export const voiceId = (who, text) => {
  const s = `${who}|${text}`; let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
};
const PHONE = /\((voicemail|on the desk phone|phone)\)|^Ward Clinic$/i;

export class VoiceLines {
  constructor(ctx, out, base = 'assets/voice/') {
    this.ctx = ctx; this.out = out; this.base = base; this.man = null; this.buf = new Map(); this.cur = null; this.endsAt = 0;
    this.ready = fetch(base + 'index.json').then(r => (r.ok ? r.json() : {})).catch(() => ({})).then(m => (this.man = m));
  }
  entry(who, text) { return who && this.man ? this.man[voiceId(who, text)] || null : null; }
  // seconds the clip lasts (0 if the line has none), known before the clip has loaded
  duration(who, text) { return this.entry(who, text)?.d || 0; }
  load(e) {
    if (!this.buf.has(e.f)) this.buf.set(e.f, fetch(this.base + e.f).then(r => (r.ok ? r.arrayBuffer() : null)).then(a => (a ? this.ctx.decodeAudioData(a) : null)).catch(() => null));
    return this.buf.get(e.f);
  }
  preload(lines) { for (const l of lines) { const e = this.entry(l.who, l.text); if (e) this.load(e); } }
  get playing() { return !!this.cur && this.ctx.currentTime < this.endsAt; }
  stop() { if (this.cur) { try { this.cur.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03); this.cur.s.stop(this.ctx.currentTime + 0.12); } catch (e) { /* already stopped */ } } this.cur = null; this.endsAt = 0; }
  // play the line's clip, cutting off the line before it; returns its length in seconds (0 if none)
  play(who, text) {
    this.stop();
    const e = this.entry(who, text); if (!e) return 0;
    const token = {}; this.cur = token; this.endsAt = this.ctx.currentTime + e.d + 0.3;
    this.load(e).then(b => {
      if (!b || this.cur !== token) return;
      const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
      s.buffer = b; g.gain.value = 1;
      let tail = g;
      if (PHONE.test(who)) {
        const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380; lp.type = 'lowpass'; lp.frequency.value = 3200;
        g.connect(hp); hp.connect(lp); tail = lp; g.gain.value = 1.3;
      }
      s.connect(g); tail.connect(this.out); s.start();
      token.s = s; token.g = g; this.endsAt = c.currentTime + b.duration;
      s.onended = () => { if (this.cur === token) { this.cur = null; this.endsAt = 0; } };
    });
    return e.d;
  }
}

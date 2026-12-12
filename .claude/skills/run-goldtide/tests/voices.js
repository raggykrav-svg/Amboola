// Character voices: every named mission line (as the game shows it, through i18n) and the van challenge's lines
// have a clip; a subtitle line plays its clip, stays up until it ends, ducks the radio, and records as sound.
(async () => {
  const G = goldtide.game, A = G.audio;
  A.unlock(); await A.vox.ready;
  const { ACT1 } = await import('./data/missions/act1.js');
  const { t } = await import('./src/core/i18n.js');
  const skip = /\((text)\)$|^You$|^(SUN-6 \(TV\)|Coral Talk 1010|Radio|Audio tour|Rider|Door)$/;
  let named = 0, voiced = 0; const missing = [];
  for (const m of ACT1) for (const [k, v] of Object.entries(m.lines || {})) {
    if (!Array.isArray(v) || !v[0] || skip.test(v[0])) continue;
    named++; const text = t(`${m.id}.${k}`);
    if (A.voiceLength(v[0], text)) voiced++; else missing.push(`${v[0]}: ${text.slice(0, 40)}`);
  }
  const van = ['My delivery van vanished last night, flowers and all. The driver said he stopped at Neon Pier, on the JBR jetty.', 'They will not leave it alone for long.'];
  const vanOk = [A.voiceLength('Rosa', van[0]) > 0, A.voiceLength('Danny', van[1]) > 0];
  // record a subtitle line through the real dialogue path
  const dest = A.ctx.createMediaStreamDestination(); A.master.connect(dest);
  const rec = new MediaRecorder(dest.stream), chunks = []; rec.ondataavailable = e => chunks.push(e.data); rec.start();
  const line = { who: 'Rosa', text: van[0] };
  const p = G.dialogue.play([line]);
  const lineT = G.dialogue.lineT, clip = A.voiceLength(line.who, line.text);
  await new Promise(r => setTimeout(r, 1500));
  const playing = A.vox.playing, radioGain = A.bus.radio.gain.value;
  for (let i = 0; i < 60; i++) goldtide.step(1 / 60, 1);
  const radioDucked = A.bus.radio.gain.value;
  await new Promise(r => setTimeout(r, 3000));
  rec.stop(); await new Promise(r => (rec.onstop = r));
  const buf = await A.ctx.decodeAudioData(await new Blob(chunks).arrayBuffer());
  const d = buf.getChannelData(0); let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i];
  const rmsDb = +(10 * Math.log10(s / d.length + 1e-12)).toFixed(1);
  G.dialogue.finish(); await p;
  return JSON.stringify({ named, voiced, missing: missing.slice(0, 8), vanOk, clip, lineT: +lineT.toFixed(2), playing, radioGain: +radioGain.toFixed(2), radioDucked: +radioDucked.toFixed(2), stoppedAfterFinish: !A.vox.playing, rmsDb });
})();

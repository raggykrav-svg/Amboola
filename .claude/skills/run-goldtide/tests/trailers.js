// Challenge trailers: every one of the 11 plays through to its end, uses every shot, hides the HUD, freezes the
// player (cutscene) and changes the time of day while it runs, then gives everything back (time, camera, cutscene,
// set-piece vehicles, traffic focus). Tracking a challenge for the first time auto-plays its trailer once; the
// Trailer button refuses while wanted; a click skips. The offline score renders to a non-silent WAV.
(async () => {
  const G = goldtide.game, TR = G.trailer;
  const { TRAILERS } = await import('./data/activities/trailers_data.js');
  const { renderTrailerWav } = await import('./src/audio/trailer_music.js');
  const ids = Object.keys(TRAILERS), res = {}, bad = [];
  // every vehicle the trailer itself places (set pieces, stunt cars) must be gone afterwards
  const spawn0 = G.vehicles.spawn.bind(G.vehicles); let owned = [];
  G.vehicles.spawn = (...a) => { const v = spawn0(...a); if (TR.active && new Error().stack.split('\n')[2]?.includes('ui/trailer.js')) owned.push(v); return v; };
  for (const id of ids) {
    const h0 = G.time.hours; owned = [];
    TR.play(id);
    const plan = TR.plan(id), seen = new Set(); let hud = true, cut = true, hourOk = true, steps = 0;
    while (TR.active && steps < 80) {
      goldtide.step(1 / 60, 30); steps++;
      if (!TR.active) break;
      seen.add(TR.cur.idx);
      hud &&= getComputedStyle(document.getElementById('hud')).visibility === 'hidden';
      cut &&= G.cutscene === true;
      if (TRAILERS[id].hour != null) hourOk &&= Math.abs(G.time.hours - TRAILERS[id].hour) < 0.5;
    }
    const r = { dur: +plan.dur.toFixed(1), shots: `${seen.size}/${TRAILERS[id].shots.length}`, ended: !TR.active,
      restored: Math.abs(G.time.hours - h0) < 0.01 && !G.cutscene && !G.trailerFocus && !document.getElementById('trailer') && !document.body.classList.contains('trailer-on'),
      hud, cut, hourOk, placed: owned.length, left: owned.filter(v => G.vehicles.list.includes(v)).length + (TR.cur?.hero ? 1 : 0) };
    res[id] = r;
    if (!r.ended || !r.restored || !hud || !cut || !hourOk || seen.size !== TRAILERS[id].shots.length || r.left) bad.push(id);
  }
  G.vehicles.spawn = spawn0;
  // first track auto-plays (once); a click skips
  G.challenges.S.trailers = [];
  G.challenges.track('loan'); const auto = TR.active && TR.cur.id === 'loan';
  document.getElementById('trailer').click(); const skipped = !TR.active && !G.cutscene;
  G.challenges.untrack(); G.challenges.track('loan'); const once = !TR.active; G.challenges.untrack();
  // refused while wanted
  G.wanted.level = 2; const why = TR.blocked(false); G.wanted.level = 0;
  // the score
  const wav = await renderTrailerWav(TR.plan('crown'));
  const pcm = new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) >> 1); let s = 0, peak = 0;
  for (let i = 0; i < pcm.length; i += 7) { const x = pcm[i] / 32768; s += x * x; peak = Math.max(peak, Math.abs(x)); }
  const rmsDb = +(10 * Math.log10(s / (pcm.length / 7) + 1e-12)).toFixed(1);
  return JSON.stringify({ ok: !bad.length && auto && skipped && once && !!why && rmsDb > -40 && peak < 0.95, bad, auto, skipped, once, wantedRefusal: why, wavSec: +((wav.length - 44) / 4 / 44100).toFixed(1), rmsDb, peak: +peak.toFixed(2), res });
})();

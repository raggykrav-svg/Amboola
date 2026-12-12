// Story jobs (#51-#60): the autopilot (load tests/autopilot.js first) plays every job from the Challenges app start
// to its debrief. Each must play the full arrival scene (drive → pull up → step out → look → the target's reaction),
// complete, add its XP once, and leave nothing behind (no cutscene, no scripted walk, no overlay, no HUD hiding).
// The last pass replays one job with the skip key to check that skipping also cleans up.
(async () => {
  const G = goldtide.game, M = G.missions, AP = window.autopilot, C = G.challenges;
  const { STORY_JOBS } = await import('./data/activities/story_jobs_data.js');
  AP.autoStart = false; AP.choice = 1; // the blackmail job: take the card (the chase branch)
  const res = {}, bad = [];
  const settle = async () => { await AP.run(3); await new Promise(r => setTimeout(r, 600)); };
  const clean = () => !G.cutscene && !G.player.char.script && !document.getElementById('arrival') && !document.body.classList.contains('arrival-on');
  for (const j of STORY_JOBS) {
    const xp0 = C.xp, cash0 = G.economy?.cash ?? 0;
    if (G.player.char.vehicle) G.player.exitVehicle(G.player.char, true);
    G.wanted.clear('test');
    const started = G.storyJobs.start(j.id);
    const r0 = await AP.run(400, () => !M.active);
    await settle();
    const ph = AP.phases?.[j.id] || [];
    const r = { started, done: G.storyJobs.done(j.id), xp: C.xp - xp0, phases: ph.join('>'), clean: clean(), fails: r0.fails.filter(f => f.id === j.id).length, step: r0.step };
    res[j.id] = r;
    if (!started || !r.done || r.xp !== j.xp || !clean() || !['pull', 'step', 'look'].every(p => ph.includes(p)) || (j.steps.find(s => s.type === 'arrive').react && !ph.includes('react'))) bad.push(j.id);
  }
  // replays pay no XP twice; skipping the scene cleans up too
  const xp1 = C.xp; AP.skipArrive = true; AP.phases = {};
  G.storyJobs.start('job.racket'); await AP.run(400, () => !M.active); await settle();
  const replay = { xpAgain: C.xp - xp1, clean: clean(), phases: (AP.phases['job.racket'] || []).join('>') };
  AP.skipArrive = false;
  // refused while wanted; jobs give no start markers on the map
  G.wanted.level = 2; const why = G.storyJobs.blocked(); G.wanted.level = 0;
  const markers = M.available().filter(d => d.challenge).length;
  // the Challenges app lists them and opens a job card
  G.phone.open('challenges'); const list = (G.phone.el?.innerHTML || '').match(/data-v="job:/g)?.length || 0; G.phone.close();
  return JSON.stringify({ ok: !bad.length && replay.xpAgain === 0 && replay.clean && !!why && markers === 0 && list === 10, bad, count: G.storyJobs.count(), replay, wantedRefusal: why, markers, listed: list, res });
})();

// Story jobs (#51-#60, data/activities/story_jobs_data.js): short stories started from the Challenges app and run by
// the mission engine. Each one begins with a drive and an arrival scene (the `arrive` step in src/missions/steps.js).
// Finishing one pays cash (the mission debrief) and challenge XP; a finished job can be replayed for fun.
import { STORY_JOBS } from '../../data/activities/story_jobs_data.js';
import { fmtMoney } from '../core/math.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const JOB_BY_ID = Object.fromEntries(STORY_JOBS.map(j => [j.id, j]));

export class StoryJobs {
  constructor(game) {
    this.g = game;
    for (const j of STORY_JOBS) game.missions.addDef({ ...j, challenge: true, actLabel: `Story job #${j.n} · ${j.place}`, subtitle: j.hook });
    game.events.on('mission:complete', e => {
      const j = JOB_BY_ID[e.id]; if (!j || e.activity) return;
      const C = game.challenges; if (!C) return;
      if (!C.S.jobsXp) C.S.jobsXp = [];
      if (!C.S.jobsXp.includes(j.id)) {
        const lvl = C.level(); C.S.jobsXp.push(j.id); C.xp += j.xp;
        setTimeout(() => game.hud.toast(`#${j.n} ${j.title}: +${j.xp.toLocaleString()} XP${C.level() > lvl ? ` · level ${C.level()}` : ''}`), 1200);
      }
    });
  }
  done(id) { return this.g.missions.done.has(id); }
  count() { return STORY_JOBS.filter(j => this.done(j.id)).length; }
  // why a job cannot start right now ('' when it can)
  blocked() {
    const g = this.g;
    if (g.missions.active) return 'Finish the current job or mission first.';
    if ((g.wanted?.level || 0) > 0) return 'Lose the police first.';
    return '';
  }
  start(id) {
    const g = this.g, why = this.blocked();
    if (why) { g.hud.toast(why); return false; }
    return g.missions.start(id);
  }
  listHtml() {
    return STORY_JOBS.map(j => `<button class="ph-item" data-act="ch" data-v="job:${j.id}"><div class="t">#${j.n} ${esc(j.title)}${this.done(j.id) ? ' ✓' : ''}</div><div class="s">${esc(j.place)} · ${esc(j.hook)}</div></button>`).join('');
  }
  detailHtml(id) {
    const j = JOB_BY_ID[id], done = this.done(id);
    return `<div class="ph-item"><div class="eyebrow">Story job #${j.n} · ${esc(j.place)}</div><div class="t">${esc(j.title)}${done ? ' ✓' : ''}</div><p>${esc(j.blurb)}</p>
      <div class="s">${esc(j.hook)}${j.time ? ` · from ${String(j.time[0]).padStart(2, '0')}:00` : ''}</div>
      <div class="s">Reward: ${fmtMoney(j.pay)} · ${j.xp.toLocaleString()} XP</div>
      <div class="ch-btns"><button class="btn primary" data-act="ch" data-v="jobgo:${j.id}">${done ? 'Play again' : 'Start'}</button></div></div>`;
  }
}

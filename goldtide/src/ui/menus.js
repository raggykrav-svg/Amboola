// Menus: title, first-run accessibility card, pause (settings, saves, controls, help, progress), and the modal sheets
// for mission fail / debrief, death and arrest, shops and confirmations (doc 10.3, 10.4, 2.13).
import { t } from '../core/i18n.js';
import { SETTINGS_SCHEMA } from '../core/config.js';
import { DEFAULT_KEYS } from '../core/input.js';
import { fmtMoney, fmtClock } from '../core/math.js';
import { USER_PEOPLE, portraitUrl } from '../actors/user_humans.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const layer = () => document.getElementById('ui-layer');

export class Menus {
  constructor(game) { this.g = game; this.open = null; }
  // ------------------------------------------------------------------ title
  title(onChoice) {
    const g = this.g, latest = g.save.latest();
    const el = document.createElement('div'); el.id = 'title';
    el.innerHTML = `<h1 class="wordmark">GOLD <em>TIDE</em></h1><p class="subtitle">A Dubai Story</p>
      <div class="title-menu">
        ${latest ? `<button data-a="continue">${t('title.continue')}<span class="hint">${esc(latest.meta?.place || '')} · ${new Date(latest.time).toLocaleString()}</span></button>` : ''}
        <button data-a="new">${t('title.new')}</button>
        <button data-a="free">${t('title.free')}</button>
        <button data-a="load">${t('title.load')}</button>
        <button data-a="settings">${t('title.settings')}</button>
        <button data-a="credits">${t('title.credits')}</button>
      </div>
      <div class="title-foot"><span>${t('title.disclaimer')}</span><span>${t('title.controls')}</span><span>${t('title.version', { v: g.version })}</span></div>`;
    document.body.appendChild(el);
    this.open = 'title';
    el.querySelector('button')?.focus();
    el.addEventListener('click', e => {
      const a = e.target.closest('button')?.dataset.a; if (!a) return;
      g.audio?.unlock();
      if (a === 'settings') return this.pause('settings', true);
      if (a === 'load') return this.pause('load', true);
      if (a === 'credits') return this.pause('credits', true);
      el.remove(); this.open = null;
      onChoice(a, latest);
    });
  }
  // "Who are you?": a picture of each of the developer's characters; the one picked is the body the player plays in.
  chooseCharacter(onPick, onBack) {
    const el = document.createElement('div'); el.id = 'pick';
    el.innerHTML = `<div class="pick-head"><div class="eyebrow">${t('pick.eyebrow')}</div><h2>${t('pick.title')}</h2><p>${t('pick.lede')}</p></div>
      <div class="pick-grid">${USER_PEOPLE.map((p, i) => `<button class="pick-card" data-id="${p.id}" style="--i:${i}">
        <img src="${portraitUrl(p.id)}" alt="${esc(p.name)}" draggable="false"><span class="pick-name">${esc(p.name)}</span></button>`).join('')}</div>
      <div class="pick-foot"><button class="btn" data-a="back">${t('pick.back')}</button><span>${t('pick.keys')}</span></div>`;
    document.body.appendChild(el);
    this.open = 'pick';
    const cards = [...el.querySelectorAll('.pick-card')];
    cards[0].focus();
    const done = fn => { removeEventListener('keydown', key, true); el.remove(); this.open = null; fn(); };
    const key = e => {
      const i = cards.indexOf(document.activeElement);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); cards[(Math.max(0, i) + (e.key === 'ArrowRight' ? 1 : cards.length - 1)) % cards.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); done(onBack); }
    };
    addEventListener('keydown', key, true);
    el.addEventListener('click', e => {
      if (e.target.closest('[data-a=back]')) return done(onBack);
      const id = e.target.closest('.pick-card')?.dataset.id; if (!id) return;
      this.g.audio?.unlock();
      done(() => onPick(id));
    });
  }
  firstRun(done) {
    const g = this.g, c = g.config;
    const rows = ['subtitles', 'subtitleSize', 'colorblind', 'reducedFlash', 'aimAssist', 'invertY'].map(k => this.settingRow(SETTINGS_SCHEMA.find(s => s.key === k))).join('');
    const m = this.modal(`<div class="eyebrow">${t('first.title')}</div><h2>${t('first.title')}</h2><p>${t('first.lede')}</p>${rows}<div class="row" style="margin-top:18px"><button class="btn primary" data-a="go">${t('first.go')}</button></div>`);
    this.bindSettings(m);
    m.querySelector('[data-a=go]').onclick = () => { c.markFirstRunDone(); m.remove(); done(); };
  }
  // ------------------------------------------------------------------ pause
  pause(page = 'resume', fromTitle = false) {
    const g = this.g;
    this.closePause();
    g.setBlock('pause', true);
    g.input.releaseLock();
    const el = document.createElement('div'); el.className = 'screen'; el.id = 'pause';
    const items = fromTitle ? ['settings', 'controls', 'load', 'help', 'credits', 'back'] : ['resume', 'map', 'save', 'load', 'settings', 'controls', 'stats', 'replay', 'help', 'unstuck', 'quit'];
    const meta = fromTitle ? '' : `${esc(g.world.placeName(g.player.char.pos.x, g.player.char.pos.z))} · ${fmtClock(g.time.hours)} · ${esc(g.weather.name())}`;
    el.innerHTML = `<div class="pause-left"><div class="wordmark">GOLD <em>TIDE</em></div><div class="meta">${meta}</div>
      ${items.map(i => `<button class="menu-item" data-p="${i}">${i === 'back' ? '‹ ' + t('phone.back').replace('‹ ', '') : t('pause.' + i)}</button>`).join('')}</div><div class="pause-right" id="pause-right"></div>`;
    document.body.appendChild(el);
    this.pauseEl = el; this.fromTitle = fromTitle;
    el.addEventListener('click', e => {
      const p = e.target.closest('[data-p]')?.dataset.p; if (!p) return;
      if (p === 'resume' || p === 'back') return this.closePause();
      if (p === 'map') { this.closePause(); return g.mapView.open(); }
      if (p === 'quit') return this.confirm(t('pause.confirm'), () => location.reload());
      if (p === 'unstuck') { this.closePause(); return g.events.emit('player:unstuck'); }
      this.page(p);
    });
    this.page(page === 'resume' ? 'settings' : page);
  }
  closePause() {
    if (!this.pauseEl) return;
    this.pauseEl.remove(); this.pauseEl = null;
    if (!this.fromTitle) this.g.setBlock('pause', false);
    else this.g.setBlock('pause', false);
  }
  page(p) {
    const g = this.g, R = this.pauseEl.querySelector('#pause-right');
    this.pauseEl.querySelectorAll('.menu-item').forEach(b => b.classList.toggle('on', b.dataset.p === p));
    if (p === 'settings') {
      const cats = ['gameplay', 'access', 'hud', 'audio', 'graphics', 'controls'];
      R.innerHTML = `<h2>${t('pause.settings')}</h2>` + cats.map(cat => `<h3>${t('set.cat.' + cat)}</h3>` + SETTINGS_SCHEMA.filter(s => s.cat === cat).map(s => this.settingRow(s)).join('')).join('')
        + `<div class="row" style="margin-top:20px"><button class="btn" data-reset="1">${t('set.reset')}</button></div>`;
      this.bindSettings(R);
      R.querySelector('[data-reset]').onclick = () => { g.config.reset(); this.page('settings'); };
    } else if (p === 'controls') {
      const acts = Object.keys(DEFAULT_KEYS).filter(a => !a.startsWith('slot') && !a.startsWith('choice') && a !== 'debug');
      R.innerHTML = `<h2>${t('pause.controls')}</h2><p class="lede">Keyboard keys can be remapped. A standard gamepad works everywhere; touch controls appear on phones.</p>
        <div class="keys-grid">${acts.map(a => `<span>${esc(a.replace(/([A-Z])/g, ' $1').toLowerCase())}</span><button class="btn" data-k="${a}">${esc(g.input.binds[a]?.[0] || '—')}</button>`).join('')}</div>
        <div class="row" style="margin-top:16px"><button class="btn" data-rk="1">${t('set.resetKeys')}</button></div>`;
      R.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => { b.textContent = t('set.rebind'); await g.input.rebind(b.dataset.k); this.page('controls'); });
      R.querySelector('[data-rk]').onclick = () => { g.input.resetBinds(); this.page('controls'); };
    } else if (p === 'save' || p === 'load') {
      const slots = g.save.list();
      const canSave = g.canSave();
      R.innerHTML = `<h2>${t('pause.' + p)}</h2>${p === 'save' && !canSave.ok ? `<p class="lede">${esc(canSave.why)}</p>` : ''}<div class="slots">${slots.filter(s => p === 'load' || s.slot !== 'auto').map(s => `<button class="slot" data-s="${s.slot}" ${(p === 'save' && !canSave.ok) || (p === 'load' && s.empty) ? 'disabled' : ''}>
        <div class="t">${s.slot === 'auto' ? t('pause.autosave') : t('pause.slot', { n: s.slot })}</div>
        <div class="m">${s.empty ? t('pause.empty') : s.corrupt ? 'Unreadable' : `${esc(s.meta.place || '')} · ${esc(s.meta.mission || '')}<br>${new Date(s.time).toLocaleString()}`}</div></button>`).join('')}</div>`;
      R.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
        const slot = b.dataset.s === 'auto' ? 'auto' : Number(b.dataset.s);
        if (p === 'save') { g.saveGame(slot); this.page('save'); }
        else { this.closePause(); document.getElementById('title')?.remove(); g.loadGame(slot); }
      });
    } else if (p === 'help') {
      const L = a => `<kbd>${esc(g.input.label(a))}</kbd>`;
      R.innerHTML = `<h2>${t('help.title')}</h2><p class="lede">Two partners, one coast, and a hard drive called the Tide Ledger. Play the story from the phone (${L('phone')}) or the map (${L('map')}); everything else is yours.</p>
        <h3>On foot</h3><p>${L('moveF')}${L('moveL')}${L('moveB')}${L('moveR')} move · ${L('sprint')} sprint · ${L('jump')} jump / vault · ${L('crouch')} crouch and sneak · ${L('interact')} talk, buy, use · ${L('enterExit')} get in or out · hold ${L('aim')} to aim, ${L('fire')} to fire · ${L('reload')} reload · ${L('nextWeapon')} wheel or 1-6 to switch · ${L('throw')} throw · ${L('shoulder')} swap shoulder</p>
        <h3>Driving</h3><p>${L('moveF')} gas · ${L('moveB')} brake and reverse · ${L('jump')} handbrake · ${L('camera')} camera · ${L('lookBack')} look back · ${L('horn')} horn · ${L('radioNext')} / ${L('radioPrev')} radio · ${L('siren')} siren in agency cars. Helicopters: ${L('jump')} up, ${L('crouch')} down.</p>
        <h3>Heat</h3><p>Witnesses report what they see after a moment; police see crimes directly. Leave the search circle and stay unseen until the meter fills, or hide in a respray garage. At one level you can talk down a traffic stop or pay a fine at a police lobby. Storms ground helicopters.</p>
        <h3>Partners</h3><p>After The Handoff, ${L('switchChar')} switches between Camila and Wade and ${L('partner')} gives orders: follow, wait, meet at the pin, get in the car. A downed partner can be revived.</p>
        <h3>Money</h3><p>Cash is what you carry; stash it at a safehouse so a bad night costs less. Food heals; clinics patch you up for a bill.</p>`;
    } else if (p === 'stats') {
      const s = g.stats?.summary?.() || {};
      R.innerHTML = `<h2>${t('pause.stats')}</h2><div class="card-grid">${Object.entries(s).map(([k, v]) => `<div class="card"><div class="s">${esc(k)}</div><div class="t">${esc(v)}</div></div>`).join('')}</div>`;
    } else if (p === 'replay') {
      const done = g.missions?.completedList?.() || [];
      R.innerHTML = `<h2>${t('pause.replay')}</h2><div class="card-grid">${done.length ? done.map(m => `<button class="card slot" data-m="${m.id}"><div class="t">${esc(m.title)}</div><div class="s">${esc(m.lead)}</div></button>`).join('') : '<p class="lede">Finish a story mission to replay it here.</p>'}</div>`;
      R.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { this.closePause(); g.missions.start(b.dataset.m, { replay: true }); });
    } else if (p === 'credits') {
      R.innerHTML = `<h2>${t('credits.title')}</h2><p class="lede">GOLD TIDE — A Dubai Story.</p><p>The city of Dubai comes from a Blender model by the developer. Design: the GOLD TIDE master build prompt (docs/GOLD_TIDE_master_prompt.md). Built in the browser with Three.js. The people, companies, brands, radio stations and music are invented; the music is generated live by the game.</p><p>${t('title.disclaimer')}</p>`;
    }
  }
  settingRow(s) {
    const g = this.g, v = g.config.get(s.key);
    let ctl;
    if (s.type === 'bool') ctl = `<button class="toggle ${v ? 'on' : ''}" data-set="${s.key}" aria-pressed="${v}"></button>`;
    else if (s.type === 'enum') ctl = `<select data-set="${s.key}">${s.opts.map(o => `<option value="${o}" ${o === String(v) ? 'selected' : ''}>${t('set.opt.' + o)}</option>`).join('')}</select>`;
    else ctl = `<input type="range" data-set="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${v}"><output>${Number(v).toFixed(s.step < 1 ? 2 : 0)}</output>`;
    return `<div class="set-row"><label>${t('set.' + s.key)}</label><div class="ctl">${ctl}</div></div>`;
  }
  bindSettings(root) {
    const g = this.g;
    root.querySelectorAll('[data-set]').forEach(el => {
      const key = el.dataset.set, s = SETTINGS_SCHEMA.find(x => x.key === key);
      if (s.type === 'bool') el.onclick = () => { const nv = !g.config.get(key); g.config.set(key, nv); el.classList.toggle('on', nv); };
      else if (s.type === 'enum') el.onchange = () => g.config.set(key, el.value);
      else el.oninput = () => { g.config.set(key, Number(el.value)); el.nextElementSibling.textContent = Number(el.value).toFixed(s.step < 1 ? 2 : 0); };
    });
  }
  // ------------------------------------------------------------------ modals
  modal(html, cls = '') {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="sheet ${cls}">${html}</div>`;
    layer().appendChild(m);
    return m;
  }
  confirm(text, yes) {
    const m = this.modal(`<h2>${esc(text)}</h2><div class="row"><button class="btn primary" data-a="y">OK</button><button class="btn" data-a="n">Cancel</button></div>`);
    m.querySelector('[data-a=y]').onclick = () => { m.remove(); yes(); };
    m.querySelector('[data-a=n]').onclick = () => m.remove();
  }
  failSheet(reason, onRetryCp, onRetry, onQuit, hasCp) {
    const g = this.g; g.setBlock('fail', true); g.input.releaseLock();
    const m = this.modal(`<div class="eyebrow">GOLD TIDE</div><h2>${t('fail.title')}</h2><p>${esc(reason)}</p><div class="row">
      ${hasCp ? `<button class="btn primary" data-a="cp">${t('fail.retryCp')}</button>` : ''}<button class="btn ${hasCp ? '' : 'primary'}" data-a="re">${t('fail.retry')}</button><button class="btn" data-a="q">${t('fail.quit')}</button></div>`, 'fail');
    const close = f => () => { m.remove(); g.setBlock('fail', false); f(); };
    m.querySelector('[data-a=cp]') && (m.querySelector('[data-a=cp]').onclick = close(onRetryCp));
    m.querySelector('[data-a=re]').onclick = close(onRetry);
    m.querySelector('[data-a=q]').onclick = close(onQuit);
  }
  debrief(m, score, pay, line, onDone) {
    const g = this.g; g.setBlock('debrief', true); g.input.releaseLock();
    const mm = Math.floor(score.time / 60), ss = String(Math.floor(score.time % 60)).padStart(2, '0');
    const el = this.modal(`<div class="eyebrow">${esc(m.actLabel || '')}</div><h2>${esc(m.title)}</h2><p>${esc(line || '')}</p>
      <table class="score"><tr><td>${t('debrief.time')}</td><td>${mm}:${ss}</td></tr><tr><td>${t('debrief.damage')}</td><td>${Math.round(score.damage)}</td></tr>
      <tr><td>${t('debrief.civ')}</td><td>${score.civ ? score.civ : t('debrief.none')}</td></tr><tr><td>${t('debrief.ghost')}</td><td>${score.ghost ? t('debrief.yes') + ' +' + fmtMoney(score.ghostBonus) : '—'}</td></tr>
      <tr><td>${t('debrief.pay')}</td><td>${fmtMoney(pay)}</td></tr></table><div class="row"><button class="btn primary" data-a="ok">${t('debrief.continue')}</button></div>`);
    el.querySelector('[data-a=ok]').onclick = () => { el.remove(); g.setBlock('debrief', false); onDone?.(); };
  }
  notice(eyebrow, title, line, button = 'OK', onDone) {
    const g = this.g; g.setBlock('notice', true); g.input.releaseLock();
    const el = this.modal(`<div class="eyebrow">${esc(eyebrow)}</div><h2>${esc(title)}</h2><p>${esc(line)}</p><div class="row"><button class="btn primary" data-a="ok">${esc(button)}</button></div>`);
    el.querySelector('[data-a=ok]').onclick = () => { el.remove(); g.setBlock('notice', false); onDone?.(); };
    setTimeout(() => el.querySelector('[data-a=ok]')?.focus(), 50);
  }
  // items: [{ id, name, sub, price, disabled }]
  shop(title, lede, items, onBuy) {
    const g = this.g; g.setBlock('shop', true); g.input.releaseLock();
    const render = () => `<div class="eyebrow">${esc(title)}</div><h2>${esc(title)}</h2><p>${esc(lede)}</p><div class="shop-list">${items.map(i => `<button class="shop-item" data-i="${esc(i.id)}" ${i.disabled ? 'disabled' : ''}><span class="n"><b>${esc(i.name)}</b><small>${esc(i.sub || '')}</small></span><span class="p">${i.price ? fmtMoney(i.price) : esc(i.priceLabel || '')}</span></button>`).join('')}</div>
      <div class="row"><span style="flex:1;align-self:center" class="num">${fmtMoney(g.economy.cash)}</span><button class="btn" data-a="close">Close</button></div>`;
    const el = this.modal(render());
    const bind = () => {
      el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const it = items.find(x => String(x.id) === b.dataset.i); if (onBuy(it) !== false) { el.querySelector('.sheet').innerHTML = render(); bind(); } });
      el.querySelector('[data-a=close]').onclick = () => { el.remove(); g.setBlock('shop', false); };
    };
    bind();
    return el;
  }
}

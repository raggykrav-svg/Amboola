// The phone (doc 6.11): a diegetic, pause-adjacent menu. Apps: Messages, Contacts, Story, Evidence, Challenges, Map,
// Weather, Tide, Wallet, Garage, Property, Night Line, Radio, Camera, Settings.
import { t } from '../core/i18n.js';
import { fmtMoney, fmtClock } from '../core/math.js';
import { STORY_INDEX } from '../../data/catalog/story_index.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const APPS = [
  ['messages', '#2f9e6b', '✉'], ['contacts', '#3d7fd0', '☎'], ['missions', '#e8a33a', '★'], ['evidence', '#7a5a3c', '⌗'], ['challenges', '#9b59b6', '✓'],
  ['map', '#1d8a8a', '◎'], ['sandline', '#20b2a0', '➤'], ['weather', '#5ab4e6', '☁'], ['tide', '#226a7c', '≈'], ['wallet', '#4f6b35', '$'], ['garage', '#5b6570', '⚙'],
  ['properties', '#a5583f', '⌂'], ['nightline', '#d6427e', '☾'], ['radio', '#f29a3f', '♫'], ['camera', '#2c3e50', '◉'], ['settings', '#555', '≡'],
];

export class Phone {
  constructor(game) {
    this.g = game; this.el = null; this.app = null;
    this.threads = new Map(); // from -> [{who, text, unread}]
    game.events.on('phone:text', m => this.text(m.from, m.text, m.who));
  }
  get isOpen() { return !!this.el; }
  text(from, text, who = from) {
    if (!this.threads.has(from)) this.threads.set(from, []);
    this.threads.get(from).push({ who, text, unread: true, t: this.g.time.totalHours });
    this.g.hud?.toast(`✉ <b>${esc(from)}</b>: ${esc(text.length > 70 ? text.slice(0, 68) + '…' : text)}`, 5000);
    this.g.audio?.ui('text');
    if (this.el && this.app === 'messages') this.render();
  }
  unread() { let n = 0; for (const th of this.threads.values()) for (const m of th) if (m.unread) n++; return n; }
  toggle() { this.el ? this.close() : this.open(); }
  open(app = null) {
    const g = this.g;
    if (this.el) this.close();
    g.setBlock('phone', true, { keepWorld: true });
    g.input.releaseLock();
    const el = document.createElement('div'); el.id = 'phone';
    document.body.appendChild(el);
    this.el = el; this.app = app; this.sub = null;
    el.addEventListener('click', e => this.onClick(e));
    this.render();
    g.audio?.ui('phone');
  }
  close() { if (!this.el) return; this.el.remove(); this.el = null; this.g.setBlock('phone', false); }
  onClick(e) {
    const a = e.target.closest('[data-app]')?.dataset.app;
    if (a) { if (a === 'map') { this.close(); return this.g.mapView.open(); } if (a === 'settings') { this.close(); return this.g.menus.pause('settings'); } this.app = a; this.sub = null; return this.render(); }
    if (e.target.closest('[data-back]')) { if (this.sub) this.sub = null; else this.app = null; return this.render(); }
    const act = e.target.closest('[data-act]');
    if (act) this.action(act.dataset.act, act.dataset.v);
  }
  action(act, v) {
    const g = this.g;
    switch (act) {
      case 'thread': this.sub = v; for (const m of this.threads.get(v) || []) m.unread = false; return this.render();
      case 'call': this.close(); return g.events.emit('phone:call', v);
      case 'mission': this.sub = v; return this.render();
      case 'track': g.missions?.trackStart(v); this.close(); return;
      case 'deposit': g.economy.deposit(g.economy.cash); return this.render();
      case 'withdraw': g.economy.withdraw(Math.min(g.economy.stash, 5000)); return this.render();
      case 'deliver': this.close(); return g.garage?.deliver(Number(v));
      case 'radio': g.radio?.tune(v === 'off' ? null : v); return this.render();
      case 'photo': this.close(); return g.photo?.open();
      case 'race': this.close(); return g.activities?.startRace(v);
      case 'ch': return g.challenges?.action(v, this);
      case 'sl': return g.sandline?.action(v, this);
    }
  }
  render() {
    const g = this.g, el = this.el; if (!el) return;
    const status = `<div class="ph-status"><span>${fmtClock(g.time.hours)}</span><span>${esc(g.player.char.name)} · ${esc(g.weather.name())}</span></div>`;
    let body = '';
    if (!this.app) {
      const n = this.unread();
      body = `<div class="ph-home">${APPS.map(([id, color, glyph]) => `<button class="app" data-app="${id}"><i style="background:${color}">${glyph}</i>${t('phone.' + id)}${id === 'messages' && n ? `<span class="badge" data-n="${n}"></span>` : ''}</button>`).join('')}</div>`;
    } else body = `<button class="ph-back" data-back="1">${t('phone.back')}</button><div class="ph-title">${t('phone.' + this.app)}</div>` + this.appBody();
    el.innerHTML = status + `<div class="ph-body">${body}</div><div class="ph-home-bar"></div>`;
  }
  appBody() {
    const g = this.g;
    switch (this.app) {
      case 'messages': {
        if (this.sub) return `<div>${(this.threads.get(this.sub) || []).map(m => `<div class="msg ${m.who === 'me' ? 'me' : 'them'}"><span class="who">${esc(m.who === 'me' ? '' : m.who)}</span>${esc(m.text)}</div>`).join('')}</div>`;
        if (!this.threads.size) return `<p>${t('phone.noMessages')}</p>`;
        return `<div class="ph-list">${[...this.threads.entries()].reverse().map(([from, ms]) => `<button class="ph-item ${ms.some(m => m.unread) ? 'unread' : ''}" data-act="thread" data-v="${esc(from)}"><div class="t">${esc(from)}</div><div class="s">${esc(ms[ms.length - 1].text.slice(0, 60))}</div></button>`).join('')}</div>`;
      }
      case 'contacts': {
        const list = [...g.flags.contacts];
        const partner = g.flags.get('partner_unlocked') ? [g.player.other?.name].filter(Boolean) : [];
        return `<div class="ph-list"><button class="ph-item" data-act="call" data-v="taxi"><div class="t">${t('phone.taxi')}</div><div class="s">Bay Taxi · fast travel to your waypoint</div></button>
          ${partner.map(p => `<button class="ph-item" data-act="call" data-v="partner"><div class="t">${t('phone.callPartner', { name: p })}</div><div class="s">Meet up or switch</div></button>`).join('')}
          ${list.map(c => `<button class="ph-item" data-act="call" data-v="${esc(c)}"><div class="t">${esc(c)}</div></button>`).join('')}</div>`;
      }
      case 'missions': {
        if (this.sub) {
          const m = STORY_INDEX.find(x => x.id === this.sub);
          const st = g.missions?.status(m.id) || 'locked';
          return `<div class="ph-item"><div class="s">${esc(m.lead)} · ${esc(m.places)}</div><p>${esc(m.objective)}</p><p class="s">${esc(m.setup)}</p>
            ${st === 'available' ? `<button class="btn primary" data-act="track" data-v="${m.id}">${t('phone.startHere')}</button>` : st === 'unbuilt' ? `<p class="s">${t('phone.notBuilt')}</p>` : ''}</div>`;
        }
        const acts = [['act1', 'Act 1 — Salt and Introductions'], ['act2', 'Act 2 — The Board Widens'], ['act3', 'Act 3 — Denial and Work'], ['act4', 'Act 4 — Doors'], ['ep', 'Epilogue']];
        return acts.map(([k, name]) => `<div class="eyebrow" style="margin:12px 0 6px">${esc(name)}</div><div class="ph-list">${STORY_INDEX.filter(m => m.id.includes('.' + k + '.')).map(m => {
          const st = g.missions?.status(m.id) || 'locked';
          const tag = { done: '✓', available: '●', active: '▶', locked: '·', unbuilt: '·' }[st];
          return `<button class="ph-item" data-act="mission" data-v="${m.id}" style="${st === 'locked' || st === 'unbuilt' ? 'opacity:.5' : ''}"><div class="t">${tag} ${esc(m.title)}</div><div class="s">${esc(st === 'unbuilt' ? t('phone.locked') : m.lead)}</div></button>`;
        }).join('')}</div>`).join('');
      }
      case 'evidence': {
        if (!g.flags.get('evidence_board')) return `<p>Inez will set this up once you have something worth pinning.</p>`;
        return `<div class="board">${g.flags.evidence.map((e, i) => `<div class="pin" style="--r:${((i * 37) % 5) - 2}deg"><b>${esc(e.title)}</b>${esc(e.text)}</div>`).join('') || '<p>Empty corkboard.</p>'}</div>`;
      }
      case 'sandline': return g.sandline?.html() || '';
      case 'challenges': return g.challenges?.html(this.sub) || g.activities?.challengesHtml?.() || '<p>Nothing yet.</p>';
      case 'weather': {
        const W = g.weather;
        return `<div class="ph-list"><div class="ph-item"><div class="s">${t('phone.now')}</div><div class="t">${esc(W.name())}</div><div class="s">${esc(W.tuning()?.effects || '')}</div></div>
          ${W.forecast.map(f => `<div class="ph-item"><div class="s">${fmtClock(f.atHours % 24)}</div><div class="t">${esc(f.name)}</div></div>`).join('')}
          ${W.spanClosed ? `<div class="ph-item"><div class="t">Water taxis suspended</div><div class="s">Storm on the Gulf. Wait it out.</div></div>` : ''}</div>`;
      }
      case 'tide': {
        const pts = []; const now = g.time.totalHours;
        for (let h = 0; h <= 24; h += 0.5) pts.push(g.world.water.tideAt(now + h));
        const path = pts.map((v, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1)) * 280} ${70 - v * 50}`).join(' ');
        return `<svg viewBox="0 0 280 140" style="width:100%"><path d="${path}" stroke="#5ab4e6" stroke-width="3" fill="none"/><line x1="0" x2="280" y1="70" y2="70" stroke="#444"/><circle cx="0" cy="${70 - pts[0] * 50}" r="5" fill="#f2c14e"/></svg>
          <p>Now <b class="num">${g.world.waterLevel().toFixed(2)} m</b>. The Low-Tide Road on Conch Key is dry below about −0.1 m.</p>`;
      }
      case 'wallet': {
        const E = g.economy;
        return `<div class="ph-item"><div class="s">${t('phone.wallet.cash')}</div><div class="t num" style="font-size:28px">${fmtMoney(E.cash)}</div><div class="s">${t('phone.wallet.stash')}: ${fmtMoney(E.stash)}</div></div>
          ${g.player.atSafehouse?.() ? `<div class="row" style="display:flex;gap:6px;margin:8px 0"><button class="btn" data-act="deposit">Stash all</button><button class="btn" data-act="withdraw">Take $5,000</button></div>` : '<p class="s">Stash and withdraw at a safehouse.</p>'}
          <div class="eyebrow">${t('phone.wallet.ledger')}</div><div class="ph-list">${E.ledger.slice(0, 20).map(l => `<div class="ph-item"><div class="t">${l.amount >= 0 ? '+' : '−'}${fmtMoney(Math.abs(l.amount))}</div><div class="s">${esc(l.why)}</div></div>`).join('')}</div>`;
      }
      case 'garage': {
        const list = g.economy.owned.vehicles;
        if (!list.length) return `<p>${t('phone.garage.empty')}</p>`;
        return `<div class="ph-list">${list.map((v, i) => `<button class="ph-item" data-act="deliver" data-v="${i}"><div class="t">${esc(v.name)}</div><div class="s">${t('phone.garage.deliver', { price: '$150' })}</div></button>`).join('')}</div>`;
      }
      case 'properties': return `<div class="ph-list">${g.world.pois.filter(p => p.type === 'safehouse').map(p => `<div class="ph-item"><div class="t">${esc(p.name)}</div><div class="s">${g.economy.owned.properties.includes(p.id) ? 'Yours' : p.price ? 'For sale · ' + fmtMoney(p.price) : ''}</div></div>`).join('')}</div>`;
      case 'nightline': return g.activities?.nightLineHtml?.() || '<p>Races open after 10 p.m.</p>';
      case 'radio': return `<div class="ph-list"><button class="ph-item" data-act="radio" data-v="off"><div class="t">${t('radio.off')}</div></button>${(g.radio?.stations || []).map(s => `<button class="ph-item ${g.radio.current === s.id ? 'unread' : ''}" data-act="radio" data-v="${s.id}"><div class="t">${esc(s.name)}</div><div class="s">${esc(s.format)}</div></button>`).join('')}</div>`;
      case 'camera': return `<p>Take a photo of what is in front of you. Landmarks in frame count toward Solara Postcards.</p><button class="btn primary" data-act="photo">Open camera</button>`;
    }
    return '';
  }
}

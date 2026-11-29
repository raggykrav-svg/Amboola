// The phone (P or 📱): numbers you got from people (ask them while you talk), a keypad, and calls.
// Friends pick up (not always, and not late at night), chat, give tips, put places on your GPS, meet
// you somewhere in town, and once in a while tell the police they saw you go the other way (one star
// less). Now and then a friend calls you. Numbers are made-up 555-01xx numbers, the fake numbers
// films use, so nobody can call a real phone with them.
import { TIPS, FACTS } from './chat.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const AV = ['#e07a3f', '#2f8fbf', '#3aa36b', '#b45cc4', '#d4566b', '#c99a2e', '#4a6fd1', '#2aa6a0'];
const avatar = (name) => AV[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];

const HELLO = ['Ela! It\'s you! What\'s up? 😄', 'Hello? Ah, yia sou! How are you?', 'Ela, tell me!', 'Hi! Nice of you to call. 😊'];
const SMALL = [
  'All good! Work, the beach, the usual. And you?',
  'Tired! It was so hot today. 🥵',
  'Great! My cousin is getting married on Saturday. 800 guests! A real Cyprus wedding. 💃',
  'Not bad, not bad. Siga-siga, slowly slowly, as we say.',
  'I\'m at my yiayia\'s house. She is feeding me again. 😅',
  'Good! I just had a frappé by the sea. Perfect day.',
];
const NIGHT = ['Mmm... hello? It\'s the middle of the night! 😴 Call me in the morning.', 'Zzz... who is it? Ah, you. Call me tomorrow, OK? 😴'];
const BYE = ['OK, bye bye! 👋', 'Yia sou! Talk later!', 'Kalo! See you! 👋'];
const JOKES = ['Why did the halloumi go to school? To get grilled! 😂', 'What do you call a sleeping cat in Cyprus? A purr-iptero! 😹', 'My car is so slow, the traffic cones overtake me. 🐢', 'Why do fish live in salt water? Because pepper makes them sneeze! 🐟', 'I told my yiayia I\'m on a diet. She gave me two plates. 😅'];
const HELP_OK = ['OK! I\'ll call the police and say I saw you drive to Paphos! 😉', 'Leave it to me. I\'ll tell them you went up to Troodos! 🏔️', 'My cousin is a policeman... I\'ll tell him it wasn\'t you! 😉'];

export class Phone {
  constructor(o) {
    // o: el, scr, ringEl, ringTxt, store, sound, police, jobs, life, player, wallet, ui {flash, toast},
    //    landmarks(), night(), where(), spot(x, z), setGPS(p, label), canRing(), onOpen, onClose, onFriend(n), onMeet
    Object.assign(this, o);
    this.contacts = this.store.get('contacts', []);
    this.open = false; this.tab = 'list'; this.dialed = '';
    this.call = null;      // the call on the screen
    this.incoming = null;  // a friend calling you
    this.meet = null;      // a friend waiting for you somewhere
    this.timers = [];      // things that happen a moment later (game time)
    this.nextIn = 200 + Math.random() * 150; // seconds until a friend calls you
    this.lastBank = null;
    this.msgs = this.store.get('messages', []); this.unread = this.store.get('unread', {});
    this.app = 'home'; this.mtab = 'orders'; this.thread = null; this.picking = false; this.confirm = null;
    this.nextText = 150 + Math.random() * 120; this.refreshT = 0;
  }
  save() { this.store.set('contacts', this.contacts); }
  later(t, fn) { this.timers.push({ t, fn }); }

  // ---------------------------------------------------------------- getting numbers
  freeNumber() {
    for (;;) { const n = `555-01${String(Math.floor(Math.random() * 100)).padStart(2, '0')}`; if (!this.contacts.some((c) => c.num === n)) return n; }
  }
  // "Can I have your number?" while talking to someone: returns their answer
  ask(p) {
    if (p.contact) return 'You have my number already! Call me any time. 📱';
    if (p.noNumber) return 'I told you, no! 😅';
    if (this.police.wanted) { p.noNumber = true; return 'With the police after you? No way! 😬'; }
    if (Math.random() < 0.2) { p.noNumber = true; return pick(['Hmm, I don\'t give my number to people I just met. Sorry! 😅', 'Ha! Nice try. Maybe next time. 😉']); }
    const c = { id: Date.now().toString(36) + Math.floor(Math.random() * 1e4), name: p.name, num: this.freeNumber(), where: this.where(), help: 0, angry: 0 };
    this.contacts.unshift(c);
    if (this.contacts.length > 30) this.contacts.pop();
    this.save();
    p.contact = c.id;
    this.later(0.6, () => { this.ui.flash(`📱 ${c.name} is in your phone now (${c.num})`); this.sound.ding(); });
    if (this.onFriend) this.onFriend(this.contacts.length);
    if (this.open && !this.call) this.render();
    return pick([`Sure! It's ${c.num}. Call me! 📱`, `Of course! ${c.num}. Give me a call some time.`, `OK, write it down: ${c.num}. Don't lose it!`]);
  }

  // ---------------------------------------------------------------- the screen: a home screen with apps
  toggle() { if (this.open) this.close(); else this.show(); }
  show(app = 'home') {
    this.app = app; this.thread = null; this.picking = false; this.confirm = null;
    this.open = true; this.el.classList.remove('hide');
    this.render();
    if (this.onOpen) this.onOpen();
  }
  close() {
    if (!this.open) return;
    if (this.call) this.hangUp();
    this.open = false; this.el.classList.add('hide');
    if (this.onClose) this.onClose();
  }
  head(title = '📱 Phone', back = false) { return `<div class="phead">${back ? '<button data-act="back" aria-label="Back">‹</button>' : ''}<span>${title}</span><button data-act="close" aria-label="Close">✕</button></div>`; }
  unreadAll() { return Object.values(this.unread).reduce((a, n) => a + n, 0); }
  render() {
    if (!this.open) return;
    if (this.call) { this.renderCall(); return; }
    const keep = this.scr.querySelector('.pbody, .plist'), top = keep ? keep.scrollTop : 0;
    const app = this.app || 'home';
    let title = '📱 Phone', body = '';
    if (app === 'home') {
      const n = this.unreadAll(), m = this.market ? this.market.active() : 0;
      const badge = (k) => (k ? `<i class="pbadge">${k}</i>` : '');
      body = `<div class="papps">
        <button data-app="phone"><span class="ico" style="background:#2c9a52">📞</span>Phone</button>
        <button data-app="msgs"><span class="ico" style="background:#2f8fbf">💬${badge(n)}</span>Messages</button>
        <button data-app="market"><span class="ico" style="background:#e07a3f">🛒${badge(m)}</span>Buy &amp; Sell</button>
        <button data-app="taxi"><span class="ico" style="background:#f2c230">🚕</span>Taxi</button>
        <button data-app="biz"><span class="ico" style="background:#7b5cc4">💼</span>My Business</button></div>`
        + `<div class="pwid">💶 <b>€${this.wallet.money.toLocaleString('en')}</b>${this.biz && this.biz.owned().length ? `<br>💼 Your businesses: €${this.biz.totalRate().toLocaleString('en')} an hour` : ''}${m ? `<br>🚚 ${m} ${m > 1 ? 'deliveries' : 'delivery'} on the way` : ''}</div>`;
    } else if (app === 'phone') {
      title = '📞 Phone';
      const tabs = `<div class="ptabs"><button data-tab="list" class="${this.tab === 'list' ? 'on' : ''}">👥 Contacts</button><button data-tab="dial" class="${this.tab === 'dial' ? 'on' : ''}">🔢 Keypad</button></div>`;
      if (this.tab === 'list') {
        body = tabs + (this.contacts.length
          ? `<div class="plist">${this.contacts.map((c, i) => `<button class="pc" data-i="${i}"><span class="av" style="background:${avatar(c.name)}">${esc(c.name[0])}</span><span class="pn"><b>${esc(c.name)}</b><small>${c.num} · met on ${esc(c.where)}</small></span><span class="pcall">📞</span></button>`).join('')}</div>`
          : `<div class="pempty">No numbers yet.<br>Talk to people (<b>T</b>) and ask<br>“📱 Your number?”</div>`);
      } else body = tabs + `<div class="pdisp">${esc(this.dialed) || '&nbsp;'}</div><div class="pad">${'123456789*0#'.split('').map((d) => `<button data-d="${d}">${d}</button>`).join('')}</div><div class="prow"><button class="pgo" data-act="dial" aria-label="Call">📞</button><button class="pdel" data-act="del" aria-label="Delete">⌫</button></div>`;
    } else if (app === 'msgs') {
      title = '💬 Messages';
      body = this.thread ? this.threadHTML() : this.picking ? this.pickHTML() : this.inboxHTML();
      if (this.thread) title = `💬 ${esc(this.threadName(this.thread))}`;
    } else if (app === 'market') { title = '🛒 Buy &amp; Sell'; body = this.market ? this.market.appHTML(this.mtab || 'orders', this.confirm) : ''; }
    else if (app === 'taxi') { title = '🚕 Taxi'; body = `<div class="pbody">${this.taxi ? this.taxi.appHTML() : ''}</div>`; }
    else if (app === 'biz') { title = '💼 My Business'; body = `<div class="pbody">${this.biz ? this.biz.appHTML() : ''}</div>`; }
    const html = this.head(title, app !== 'home') + body;
    if (html === this.lastHTML) { this.badge(); return; } // nothing changed: keep the buttons (a tap is not lost)
    this.lastHTML = html;
    this.scr.innerHTML = html;
    this.bind();
    const nb = this.scr.querySelector('.pbody, .plist'); if (nb && !this.thread) nb.scrollTop = top;
    const lg = this.scr.querySelector('.plog'); if (lg) lg.scrollTop = lg.scrollHeight;
    this.badge();
  }
  badge() { const n = this.unreadAll(); if (this.badgeEl) { this.badgeEl.textContent = n; this.badgeEl.classList.toggle('hide', !n); } }
  status() {
    const c = this.call;
    return { ringing: c.incoming ? 'Incoming call…' : 'Calling…', talk: fmt(c.dur), ended: 'Call ended', voicemail: 'Voicemail', nouse: 'Not in use' }[c.state];
  }
  renderCall() {
    this.lastHTML = null;
    const c = this.call, f = c.c, name = f ? f.name : c.label;
    const opts = c.state === 'talk' && !c.busy && !c.ending ? this.options() : [];
    this.scr.innerHTML = this.head('📞 Call')
      + `<div class="pcallh"><span class="av big" style="background:${f ? avatar(f.name) : '#7a8590'}">${f ? esc(f.name[0]) : '☎'}</span><span class="t"><b>${esc(name)}</b><small>${esc(c.num)}</small><small class="pst">${this.status()}</small></span></div>`
      + `<div class="plog">${c.lines.map(([w, t]) => `<div class="cl ${w}">${esc(t)}</div>`).join('')}</div>`
      + `<div class="popts">${opts.map((o, i) => `<button data-o="${o.k}"><span class="kn">${i + 1}</span>${o.t}</button>`).join('')}</div>`
      + `<div class="prow"><button class="pend" data-act="hang">📵 ${c.state === 'ended' || c.state === 'nouse' ? 'Close' : 'Hang up'}</button></div>`;
    this.bind();
    const lg = this.scr.querySelector('.plog'); lg.scrollTop = lg.scrollHeight;
  }
  back() {
    if (this.thread || this.picking) { this.thread = null; this.picking = false; }
    else this.app = 'home';
    this.confirm = null; this.render();
  }
  bind() {
    for (const b of this.scr.querySelectorAll('button')) {
      b.onclick = () => {
        const d = b.dataset;
        if (d.act === 'close') this.close();
        else if (d.act === 'back') this.back();
        else if (d.act === 'hang') { this.hangUp(); }
        else if (d.act === 'dial') this.dialNum(this.dialed);
        else if (d.act === 'del') { this.dialed = this.dialed.slice(0, -1); this.render(); }
        else if (d.act === 'new') { this.picking = true; this.render(); }
        else if (d.app) { this.app = d.app; this.thread = null; this.picking = false; this.confirm = null; this.sound.click(); this.render(); }
        else if (d.tab) { this.tab = d.tab; this.render(); }
        else if (d.mt) { this.mtab = d.mt; this.confirm = null; this.render(); }
        else if (d.mk) {
          if (d.mk === 'map') { this.close(); if (this.openMap) this.openMap(); return; }
          const r = this.market.action(d.mk, d.arg, this.confirm) || {};
          if ('confirm' in r) this.confirm = r.confirm;
          if (r.flash) this.ui.flash(r.flash);
          if (r.tab) this.mtab = r.tab;
          this.render();
        }
        else if (d.tx) { this.taxi.action(d.tx, d.arg); if (d.tx === 'skip' || d.tx === 'go') this.close(); else this.render(); }
        else if (d.th) this.openThread(d.th);
        else if (d.q) this.quick(d.q);
        else if (d.i !== undefined) this.startCall(this.contacts[+d.i]);
        else if (d.d) this.press(d.d);
        else if (d.o) this.choose(d.o);
      };
    }
  }
  press(d) {
    if (this.dialed.length >= 12) return;
    this.dialed += d; this.sound.tone(700 + '123456789*0#'.indexOf(d) * 45, 0.1, 0.06);
    this.render();
  }
  // keys while the phone is open; true = used
  key(e) {
    if (e.code === 'KeyP' || e.code === 'Escape') { this.close(); return true; }
    const dg = /^[0-9*#]$/.test(e.key || '') ? e.key : null;
    if (this.call) {
      if (dg && this.call.state === 'talk') { const o = this.options()[+dg - 1]; if (o && !this.call.busy && !this.call.ending) this.choose(o.k); return true; }
      if (e.code === 'Enter' || e.code === 'Backspace') { if (this.call.state === 'ended' || this.call.state === 'nouse') this.hangUp(); return true; }
      return !!dg;
    }
    const app = this.app || 'home';
    if (app === 'home') { const a = ['phone', 'msgs', 'market', 'taxi', 'biz'][+dg - 1]; if (a) { this.app = a; this.render(); return true; } return false; }
    if (app === 'phone' && this.tab === 'dial') {
      if (dg) { this.press(dg); return true; }
      if (e.code === 'Backspace') { if (this.dialed) { this.dialed = this.dialed.slice(0, -1); this.render(); } else this.back(); return true; }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { this.dialNum(this.dialed); return true; }
    }
    if (e.code === 'Backspace') { this.back(); return true; }
    if (app === 'phone') {
      if (e.code === 'Tab') { this.tab = this.tab === 'list' ? 'dial' : 'list'; this.render(); return true; }
      if (dg && this.contacts[+dg - 1]) { this.startCall(this.contacts[+dg - 1]); return true; }
    }
    if (app === 'msgs' && this.thread && dg) { const q = this.quickList(this.thread)[+dg - 1]; if (q) { this.quick(q.k); return true; } }
    return false;
  }

  // ---------------------------------------------------------------- messages
  // threads: a contact id, or 'market' (Buy & Sell) and 'biz' (My Business)
  threadName(th) { const c = this.contacts.find((q) => q.id === th); return c ? c.name : th === 'market' ? 'Buy & Sell' : th === 'biz' ? 'My Business' : th; }
  post(th, name, text, me = false) {
    this.msgs.push({ th, name, text, me, t: Date.now() });
    if (this.msgs.length > 250) this.msgs.splice(0, this.msgs.length - 250);
    if (!me && !(this.open && this.app === 'msgs' && this.thread === th)) {
      this.unread[th] = (this.unread[th] || 0) + 1;
      this.ui.flash(`💬 ${name}: ${text.length > 70 ? text.slice(0, 68) + '…' : text}`);
      this.sound.tone(1320, 0.08, 0.06); this.sound.tone(1760, 0.12, 0.05, 'sine', 0.09);
    }
    this.store.set('messages', this.msgs); this.store.set('unread', this.unread);
    if (this.open && !this.call) this.render(); else this.badge();
  }
  inboxHTML() {
    const last = new Map();
    for (const m of this.msgs) last.set(m.th, m);
    const list = [...last.values()].sort((a, b) => b.t - a.t);
    const icon = (th) => (th === 'market' ? ['#e07a3f', '🛒'] : th === 'biz' ? ['#7b5cc4', '💼'] : [avatar(this.threadName(th)), esc(this.threadName(th)[0])]);
    return `<div class="prow2"><button class="pmini" data-act="new">✏️ New message</button></div><div class="plist">`
      + (list.length ? list.map((m) => { const [bg, ic] = icon(m.th), u = this.unread[m.th] || 0; return `<button class="pc" data-th="${esc(m.th)}"><span class="av" style="background:${bg}">${ic}</span><span class="pn"><b>${esc(this.threadName(m.th))}</b><small>${m.me ? 'You: ' : ''}${esc(m.text)}</small></span>${u ? `<i class="pdot">${u}</i>` : ''}</button>`; }).join('') : '<div class="pempty">No messages yet.</div>')
      + '</div>';
  }
  pickHTML() {
    return this.contacts.length
      ? `<div class="phint">Who do you want to write to?</div><div class="plist">${this.contacts.map((c) => `<button class="pc" data-th="${c.id}"><span class="av" style="background:${avatar(c.name)}">${esc(c.name[0])}</span><span class="pn"><b>${esc(c.name)}</b><small>${c.num}</small></span></button>`).join('')}</div>`
      : '<div class="pempty">No numbers yet.<br>Talk to people (<b>T</b>) and ask<br>“📱 Your number?”</div>';
  }
  openThread(th) { this.thread = th; this.picking = false; this.unread[th] = 0; this.store.set('unread', this.unread); this.render(); }
  quickList(th) {
    const c = this.contacts.find((q) => q.id === th); if (!c) return [];
    const q = [{ k: 'hi', t: '👋 Hi! How are you?' }, { k: 'joke', t: '😂 Tell me a joke' }];
    if (!this.meet && !this.police.wanted) q.push({ k: 'meet', t: '☕ Want to meet?' });
    if (this.biz && this.biz.owned().length) q.push({ k: 'job', t: '💼 Come and work for me!' });
    if (this.police.wanted) q.push({ k: 'help', t: '🚨 Help, the police are after me!' });
    return q;
  }
  threadHTML() {
    const th = this.thread, msgs = this.msgs.filter((m) => m.th === th).slice(-40), qs = this.quickList(th);
    return `<div class="plog">${msgs.map((m) => `<div class="cl ${m.me ? 'me' : 'them'}">${esc(m.text)}</div>`).join('') || '<div class="pempty">Say hi!</div>'}</div>`
      + (qs.length ? `<div class="popts">${qs.map((o, i) => `<button data-q="${o.k}"><span class="kn">${i + 1}</span>${o.t}</button>`).join('')}</div><div style="height:8px"></div>` : '');
  }
  quick(k) {
    const th = this.thread, c = this.contacts.find((q) => q.id === th); if (!c) return;
    const o = this.quickList(th).find((q) => q.k === k); if (!o) return;
    this.post(th, 'You', o.t.replace(/^\S+\s/, ''), true);
    this.later(1.5 + Math.random() * 1.5, () => {
      let r;
      if (c.angry > Date.now()) r = 'I\'m not talking to you. You hit me with your car! 😡';
      else if (k === 'hi') r = pick(SMALL);
      else if (k === 'joke') r = pick(JOKES);
      else if (k === 'meet') r = this.meet ? 'We already have a plan! See you there. 😊' : this.startMeet(c, false);
      else if (k === 'help') r = this.help(c);
      else if (k === 'job') {
        const before = this.biz.owned().reduce((a, b) => a + b.staff.length, 0);
        r = this.biz.invite(null, c.name);
        if (this.biz.owned().reduce((a, b) => a + b.staff.length, 0) > before) this.later(2.5, () => this.helperArrives(c));
      }
      this.post(th, c.name, r);
    });
  }
  // a friend who just joined your business turns up next to you, ready to work
  helperArrives(c) {
    const b = this.biz.owned().find((q) => q.staff.includes(c.name));
    const msg = `Let's start the job, boss! 💪${b ? ` See you at ${b.n}!` : ''}`;
    if (this.inside && this.inside()) { this.post(c.id, c.name, `I'm waiting outside your house. ${msg}`); return; }
    const P = this.player.pos, fx = -Math.sin(this.player.yaw), fz = -Math.cos(this.player.yaw);
    for (const [f, sd] of [[2.2, 0], [2, 1.5], [2, -1.5], [0, 2.5], [0, -2.5], [3.5, 0]]) {
      const x = P.x + fx * f - fz * sd, z = P.z + fz * f + fx * sd, srf = this.city.surfaceAt(x, z);
      if (srf === 12 || srf === 0 || srf === 8) continue;
      const p = this.life.addFriend(x, z, c.name, c.id);
      if (p) { p.hello = msg; if (b) p.staffOf = b.id; }
      break;
    }
    this.ui.flash(`🙋 ${c.name}: ${msg}`);
    this.sound.ding();
  }
  // now and then a friend writes to you
  friendText(c) {
    const r = Math.random();
    if (r < 0.3) return `Hey! ${pick(TIPS)}`;
    if (r < 0.5) return pick(JOKES);
    if (r < 0.7) return pick(['Are you at the beach today? It\'s so hot! ☀️', 'Did you see the sunset on the Molos yesterday? 🌅', 'My yiayia made too much food again. Come over! 😄', 'Good morning from Limassol! ☕']);
    return `Did you know? ${pick(FACTS)}`;
  }

  // ---------------------------------------------------------------- calls
  dialNum(num) {
    const n = (num || '').replace(/\D/g, '');
    if (!n) return;
    const c = this.contacts.find((q) => q.num.replace(/\D/g, '') === n || (n.length >= 6 && q.num.replace(/\D/g, '').endsWith(n)));
    if (c) this.startCall(c);
    else if (n === '112' || n === '199') this.startCall(null, { num: n, kind: 'sos', label: 'Emergency' });
    else this.startCall(null, { num, kind: 'none', label: 'Unknown number' });
    this.dialed = '';
  }
  startCall(c, o = {}) {
    if (this.call) return;
    this.call = { c, num: c ? c.num : o.num, label: o.label, kind: c ? 'friend' : o.kind, state: 'ringing', t: c ? 2.5 + Math.random() * 2.5 : 1.4, ring: 0, dur: 0, lines: [], incoming: false };
    if (!this.open) this.show(); else this.render();
  }
  say(who, text) {
    const c = this.call; if (!c) return;
    c.lines.push([who, text]);
    this.render();
  }
  // the other side picks up (or not)
  connect() {
    const c = this.call, f = c.c;
    if (c.kind === 'none') { c.state = 'nouse'; this.sound.sit(); this.say('them', 'The number you have dialled is not in use. Please check the number and try again.'); return; }
    c.state = 'talk'; this.sound.click();
    if (c.kind === 'sos') { this.say('them', '112, what is your emergency? 🚑🚒🚓'); return; }
    if (f.angry > Date.now()) { this.say('them', 'What do you want? You hit me with your car! I\'m not talking to you! 😡'); this.endSoon(2.5); return; }
    if (this.night() && Math.random() < 0.6) { this.say('them', pick(NIGHT)); this.endSoon(3); return; }
    if (Math.random() < 0.12) { c.state = 'voicemail'; this.say('them', `Hi, this is ${f.name}! I can't answer right now. Leave a message after the beep!`); this.later(2.2, () => this.sound.tone(1000, 0.5, 0.08)); this.endSoon(3.5); return; }
    this.say('them', pick(HELLO));
  }
  options() {
    const c = this.call;
    if (!c) return [];
    if (c.kind === 'sos') return [{ k: 'sorry', t: '😅 Sorry, wrong number' }];
    const o = [{ k: 'how', t: '👋 How are you?' }, { k: 'go', t: '🗺️ Where should I go?' }, { k: 'tip', t: '💡 Any tips?' }];
    if (!this.meet && !this.police.wanted) o.push({ k: 'meet', t: '☕ Let\'s meet!' });
    if (this.police.wanted) o.push({ k: 'help', t: '🚨 Help! The police are after me!' });
    o.push({ k: 'bye', t: '👋 Bye!' });
    return o;
  }
  choose(k) {
    const c = this.call; if (!c || c.state !== 'talk' || c.busy || c.ending) return;
    const o = this.options().find((q) => q.k === k); if (!o) return;
    c.busy = true;
    this.say('me', o.t.replace(/^\S+\s/, ''));
    this.later(0.9, () => { if (this.call !== c) return; c.busy = false; this.reply(k); });
  }
  reply(k) {
    const c = this.call, f = c.c;
    if (k === 'how') this.say('them', pick(SMALL));
    else if (k === 'tip') this.say('them', pick(TIPS));
    else if (k === 'go') {
      const left = this.landmarks().filter((l) => !this.found.has(l.id)), l = pick(left.length ? left : this.landmarks());
      this.say('them', `${l.i} You should see ${l.n}! ${l.d} I'll put it on your map.`);
      this.setGPS({ x: l.x, z: l.z }, l.n);
    } else if (k === 'meet') this.say('them', this.startMeet(f, false));
    else if (k === 'help') this.say('them', this.help(f));
    else if (k === 'bye' || k === 'sorry') { this.say('them', k === 'sorry' ? 'OK. Please only call 112 in a real emergency. Goodbye.' : pick(BYE)); this.endSoon(1.6); }
  }
  // they hang up after a moment
  endSoon(t) {
    const c = this.call; c.ending = true; this.render();
    this.later(t, () => { if (this.call === c) { c.state = 'ended'; this.sound.hangup(); this.render(); this.later(1.4, () => { if (this.call === c) { this.call = null; this.render(); } }); } });
  }
  hangUp() {
    const c = this.call; if (!c) return;
    this.call = null;
    if (c.state !== 'ended') this.sound.hangup();
    this.render();
  }

  // ---------------------------------------------------------------- friends helping and meeting
  help(f) {
    const w = this.police.wanted;
    if (!w) return 'The police? I don\'t see any police. Relax! 😄';
    if (f.help && Date.now() - f.help < 10 * 60 * 1000) return 'Again?! I helped you already. They will arrest ME next time! 😬';
    if (w <= 1) return 'They are still looking for you near there. I can\'t do more. Hide and get away! 🙈';
    f.help = Date.now(); this.save();
    this.later(2.5, () => this.police.lower(1, `📱 ${f.name} sent some of the police the wrong way!`));
    return pick(HELP_OK);
  }
  // pick a famous place 150 m to 1.8 km away and wait there for 5 minutes
  startMeet(f, invite) {
    const P = this.player.pos;
    const near = this.landmarks().filter((l) => { const d = Math.hypot(l.x - P.x, l.z - P.z); return d > 150 && d < 1800; });
    const l = pick(near.length ? near : this.landmarks());
    const s = this.spot(l.x, l.z);
    this.meet = { c: f, x: s.x, z: s.z, n: l.n, i: l.i, t: 300, p: null, done: false };
    this.setGPS({ x: s.x, z: s.z }, `Meet ${f.name} at ${l.n}`);
    return invite
      ? `I'm going to ${l.n} ${l.i}. Come and meet me! I'll wait 5 minutes. I put it on your map. 😊`
      : `OK! Meet me at ${l.n} ${l.i}. I'll wait for you there for 5 minutes. It's on your map!`;
  }
  // what a friend calls you about
  news(f) {
    if (this.lastBank && Date.now() - this.lastBank.t < 15 * 60 * 1000) { const n = this.lastBank.n; this.lastBank = null; return `Did you see the news?! Somebody robbed ${n}! The police are everywhere. 😱 ...It wasn't you, was it?`; }
    const r = Math.random();
    if (r < 0.4 && !this.meet && !this.police.wanted) return this.startMeet(f, true);
    if (r < 0.75) return `Hey! I just wanted to tell you: ${pick(TIPS)}`;
    return `Ela! I was thinking about you. Did you know? ${pick(FACTS)}`;
  }
  answer() {
    const inc = this.incoming; if (!inc) return false;
    this.incoming = null; this.ringEl.classList.add('hide');
    this.call = { c: inc.c, num: inc.c.num, kind: 'friend', state: 'talk', dur: 0, lines: [], incoming: true };
    this.sound.click();
    if (!this.open) this.show(); else this.render();
    this.say('them', this.news(inc.c));
    return true;
  }
  decline() {
    if (!this.incoming) return;
    this.incoming = null; this.ringEl.classList.add('hide'); this.sound.hangup();
  }

  // ---------------------------------------------------------------- every frame
  update(dt) {
    for (const tm of [...this.timers]) if ((tm.t -= dt) <= 0) { this.timers.splice(this.timers.indexOf(tm), 1); tm.fn(); }
    const c = this.call;
    if (c && c.state === 'ringing') {
      if ((c.ring -= dt) <= 0) { c.ring = 2.6; this.sound.ringback(); }
      if ((c.t -= dt) <= 0) this.connect();
    } else if (c && c.state === 'talk') {
      c.dur += dt;
      const st = this.scr.querySelector('.pst'); if (st) st.textContent = fmt(c.dur);
    }
    // a friend writes to you now and then
    if (this.contacts.length && (this.nextText -= dt) <= 0) {
      this.nextText = 200 + Math.random() * 160;
      const ok = this.contacts.filter((q) => !(q.angry > Date.now()));
      if (ok.length && !this.night() && this.canRing()) { const c = pick(ok); this.post(c.id, c.name, this.friendText(c)); }
    }
    // keep the open app up to date (deliveries, money)
    if (this.open && !this.call && (this.app === 'market' || this.app === 'biz' || this.app === 'home' || this.app === 'taxi') && (this.refreshT -= dt) <= 0) { this.refreshT = 1; this.render(); }
    // a friend calls you now and then
    if (!this.call && !this.incoming && this.contacts.length && (this.nextIn -= dt) <= 0) {
      this.nextIn = 240 + Math.random() * 180;
      const ok = this.contacts.filter((q) => !(q.angry > Date.now()));
      if (ok.length && !this.night() && this.canRing()) {
        this.incoming = { c: pick(ok), t: 16, ring: 0 };
        this.ringTxt.textContent = `📱 ${this.incoming.c.name} is calling…`;
        this.ringEl.classList.remove('hide');
      }
    }
    const inc = this.incoming;
    if (inc) {
      if ((inc.ring -= dt) <= 0) { inc.ring = 2.2; this.sound.ringtone(); }
      if ((inc.t -= dt) <= 0) { this.incoming = null; this.ringEl.classList.add('hide'); this.ui.flash(`📱 Missed call from ${inc.c.name}`); }
    }
    // a friend waiting for you
    const m = this.meet;
    if (m) {
      m.t -= dt;
      const P = this.player.pos, d = Math.hypot(m.x - P.x, m.z - P.z);
      if (m.p && !this.life.people.includes(m.p)) m.p = null;
      if (!m.p && d < 90) m.p = this.life.addFriend(m.x, m.z, m.c.name, m.c.id);
      if (m.p && m.p.down !== undefined) { // you hit your friend with the car
        m.c.angry = Date.now() + 5 * 60 * 1000; this.save();
        this.ui.flash(`😡 You hit ${m.c.name} with your car! Now ${m.c.name} is angry with you`);
        this.endMeet();
      } else if (!m.done && d < 6) {
        m.done = true; m.t = Math.max(m.t, 90);
        this.ui.toast('☕', 'FRIENDS', `You met ${m.c.name}`, `At ${m.n}. ${m.c.name} bought you a frappé and gave you €30 for petrol! Press T to talk.`);
        this.later(1, () => this.wallet.add(30, m.c.name));
        if (this.onMeet) this.onMeet();
        this.setGPS(null);
      } else if (m.t <= 0) {
        if (!m.done) this.ui.flash(`📱 ${m.c.name}: Where are you?! I waited and went home 😒`);
        if (!m.done) this.setGPS(null);
        this.endMeet();
      }
    }
  }
  endMeet() {
    const m = this.meet; if (!m) return;
    if (m.p && m.p.down === undefined) { const i = this.life.people.indexOf(m.p); if (i >= 0) this.life.people.splice(i, 1); }
    this.meet = null;
  }
  markers() { return this.meet && !this.meet.done ? [{ x: this.meet.x, z: this.meet.z, i: '☕' }] : []; }
}

// Menus and screens: the title, the panels (challenges, ranger locker, settings, controls), pause, results,
// photo mode with the Dino Book, the island map and the minimap, and the touch buttons on phones.
import * as THREE from 'three';
import { $, $$, clamp, fmtTime, TAU } from './util.js';
import { HATS } from './player.js';
import { PAINTS } from './vehicles.js';
import { SPECIES } from './dinobuild.js';
import { UNLOCKS } from './progress.js';
import { MEDALS } from './challenges.js';

const SPLASH = [
  'Now with 37% more volcano!', 'The dinosaurs are friendly. Mostly.', 'Do NOT pet Big Rex.', 'FUEGO-9000 says: everything is fine.',
  'Contains 1 (one) disco song.', 'Bring a spare hat.', 'Longneck sneezes not covered by insurance.', 'As seen on Dino TV!', 'Tanky says BONK.',
  'Kid-tested, Rex-approved!', 'Now 100% glitch-free! *bzzt*', '30 golden eggs. Professor Bones found 0.', 'Honk responsibly.', 'Raptors love to dance!',
];
const HAT_ICON = { ranger: '🤠', party: '🥳', crown: '👑', propeller: '🌀', chef: '👨‍🍳', cowboy: '🐴', dino: '🦖', cone: '🚧', banana: '🍌', glitch: '👾' };
const DINO_ICON = { compy: '🐣', raptor: '🦖', rex: '🦖', trike: '🦏', stego: '🦕', ankylo: '🐢', longneck: '🦕', ptero: '🦅' };
const QUIPS = [
  ['Even Big Rex fails sometimes. He fails a LOT.', 'FUEGO-9000 calculates you will win next time. 87% sure.', 'Practice makes perfect. And dizzy.'],
  ['Bronze! Shiny-ish!', 'A medal is a medal! The Compies are jealous.'],
  ['Silver! So close to gold!', 'Silver! The Raptors are impressed.'],
  ['GOLD! Absolutely dino-mite!', 'GOLD! Chief Ranger Lola is doing a happy dance.', 'GOLD! FUEGO-9000 is printing you a trophy. Out of toast.'],
];
const pick = a => a[Math.floor(Math.random() * a.length)];
const SETTINGS_KEY = 'islafuego.settings';

export class Menus {
  constructor(game, ctx) {
    this.game = game; this.ctx = ctx; this.input = game.input;
    this.S = { quality: ctx.quality.key, master: 0.8, music: 0.5, sfx: 0.9, invertY: false, sens: 1, glitches: true, ...ctx.settings };
    this.stack = [];           // open panels (render functions)
    this.photo = false;
    this.mapOpen = false;
    this.mmT = 0;
    this.applySettings();
    this.buildMap();
    this.bind();
    this.input.onAny = () => this.refreshTouch(true);
  }
  get open() { return this.stack.length > 0 || this.mapOpen; }
  saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.S)); } catch (e) { /* private mode */ } }
  applySettings() {
    const S = this.S, g = this.game;
    this.input.invertY = !!S.invertY; this.input.sens = S.sens || 1;
    g.glitch.on = S.glitches !== false;
    g.audio?.setVolume(S.master, S.music, S.sfx);
  }
  itemName(type, id) { return type === 'hat' ? HATS[id]?.name || id : PAINTS[id]?.name || id; }

  // ---------------------------------------------------------------- DOM wiring
  bind() {
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      this.game.audio?.unlock();
      this.action(b.dataset.a, b.dataset);
    });
    // keyboard: only while a menu is open or on the title (in play, the game's input handles keys)
    addEventListener('keydown', e => {
      this.game.audio?.unlock();
      if (this.mapOpen) { if (['Escape', 'KeyM', 'Tab'].includes(e.code)) { e.preventDefault(); this.closeMap(); } return; }
      if (this.stack.length) {
        if (e.code === 'Escape' || e.code === 'Backspace') { e.preventDefault(); if (performance.now() - this.openedAt > 350) this.back(); }
        else this.navKey(e.code, e);
        return;
      }
      if (this.game.state === 'title') this.navKey(e.code, e);
    });
    // a focused button must not click itself again when Space comes back up
    addEventListener('keyup', e => { if (e.code === 'Space' && e.target.closest && e.target.closest('#panel, #title, #mapview')) e.preventDefault(); }, true);
    $('#map').addEventListener('click', e => this.mapClick(e));
    // the browser lets go of the mouse when you press Esc (or switch windows): that pauses the game
    document.addEventListener('pointerlockchange', () => {
      const g = this.game;
      if (document.pointerLockElement || g.state !== 'play' || this.open || this.ctx.TEST) return;
      if (this.input._wantLock && this.input.mode === 'keyboard') this.push(() => this.pausePanel());
    });
    $('#title-menu').addEventListener('mouseover', e => { const b = e.target.closest('button'); if (b) b.focus({ preventScroll: true }); });
  }
  navKey(code, e) {
    const list = this.focusables();
    if (!list.length) return;
    const el = document.activeElement;
    let i = list.indexOf(el);
    // sliders: left and right change the value
    if (el && el.type === 'range' && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(code)) {
      e.preventDefault();
      const dir = code === 'ArrowRight' || code === 'KeyD' ? 1 : -1;
      el.value = clamp(+el.value + dir * (+el.step || 0.1), +el.min, +el.max);
      el.dispatchEvent(new Event('input'));
      this.game.audio?.sfx('tick');
      return;
    }
    const fwd = ['ArrowDown', 'ArrowRight', 'KeyS', 'KeyD'].includes(code) || (code === 'Tab' && !e.shiftKey);
    const bwd = ['ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA'].includes(code) || (code === 'Tab' && e.shiftKey);
    if (fwd || bwd) {
      e.preventDefault();
      i = i < 0 ? 0 : (i + (fwd ? 1 : -1) + list.length) % list.length;
      list[i].focus(); list[i].scrollIntoView?.({ block: 'nearest' });
      this.game.audio?.sfx('tick');
    } else if ((code === 'Enter' || code === 'Space') && i >= 0) { e.preventDefault(); list[i].click(); }
  }
  focusables() {
    const ok = el => el.offsetParent !== null && !el.disabled;
    if (!this.stack.length) return $$('button', $('#title-menu')).filter(ok);
    return [...$$('button, input', $('#panel-body')), $('#panel .x')].filter(ok);
  }
  // gamepad navigation while the game loop is held (menus) or on the title
  poll(dt) {
    if (!(this.stack.length || this.mapOpen || this.game.state === 'title')) { this.padPrev = null; return; }
    const p = this.input.pad();
    if (!p) return;
    const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
    const ax = i => p.axes[i] || 0;
    const st = { up: b(12) || ax(1) < -0.6, down: b(13) || ax(1) > 0.6, left: b(14) || ax(0) < -0.6, right: b(15) || ax(0) > 0.6, a: b(0), back: b(1), start: b(9), sel: b(8) };
    const prev = this.padPrev; this.padPrev = st;
    if (!prev) return;            // the first frame only learns which buttons are already down
    this.padRep = (this.padRep || 0) - dt;
    const edge = k => st[k] && !prev[k];
    const rep = k => st[k] && (!prev[k] || this.padRep <= 0);
    const E = { preventDefault() {} };
    if (this.mapOpen) { if (edge('back') || edge('start') || edge('sel')) this.closeMap(); return; }
    for (const [k, code] of [['down', 'ArrowDown'], ['up', 'ArrowUp'], ['left', 'ArrowLeft'], ['right', 'ArrowRight']]) {
      if (rep(k)) { this.padRep = prev[k] ? 0.12 : 0.35; this.navKey(code, E); }
    }
    if (edge('a') || (edge('start') && !this.stack.length)) this.navKey('Enter', E);
    else if (edge('back') || (edge('start') && this.stack.length)) { if (this.stack.length) this.back(); }
  }

  action(a, data = {}) {
    const g = this.game;
    switch (a) {
      case 'play': case 'free': this.startGame(a); break;
      case 'challenges': this.push(() => this.challengesPanel()); break;
      case 'locker': this.push(() => this.lockerPanel(data.tab || 'hats')); break;
      case 'settings': this.push(() => this.settingsPanel()); break;
      case 'controls': this.push(() => this.controlsPanel()); break;
      case 'close': this.back(); break;
      case 'closemap': this.closeMap(); break;
      case 'resume': this.closeAll(); break;
      case 'start': this.closeAll(); this.startChallenge(data.id); break;
      case 'retry': this.closeAll(); g.challenges.end(g.challenges.run?.def.id); break;
      case 'next': this.closeAll(); g.challenges.end(data.id); break;
      case 'continue': this.closeAll(); g.challenges.end(); break;
      case 'restart': this.closeAll(); g.challenges.restart(); break;
      case 'quitch': this.closeAll(); g.challenges.quit(); break;
      case 'title': this.closeAll(); this.toTitle(); break;
      case 'hat': this.setHat(data.id); break;
      case 'paint': this.setPaint(data.id); break;
      case 'tab': this.replace(() => this.lockerPanel(data.tab)); break;
      case 'set': this.setOption(data.k, data.v); break;
      case 'reset': if (confirm('Delete all your medals, eggs and unlocks?')) { g.progress.reset(); location.reload(); } break;
      case 'snap': this.snap(); break;
      case 'photo': this.togglePhoto(); break;
    }
  }

  // ---------------------------------------------------------------- title
  showTitle() {
    const g = this.game, P = g.progress;
    $('#title').classList.remove('hidden');
    $('#hud').classList.add('hidden');
    $('#splash').textContent = pick(SPLASH);
    $('#play-sub').textContent = P.d.intro ? `Continue · ${P.medalCount()}/45 medals · ${P.d.eggs.length}/30 eggs` : 'Start your first day as a park ranger';
    $('#ch-sub').textContent = `15 missions · ${P.medalCount()}/45 medals`;
    $('#foot-q').textContent = `${this.ctx.quality.name} graphics`;
    this.refreshTouch();
    g.audio?.music('title');
    setTimeout(() => { if (g.state === 'title' && !this.stack.length) $('#title-menu button')?.focus({ preventScroll: true }); }, 50);
  }
  startGame(mode) {
    $('#title').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    this.input.queue.clear();
    this.game.audio?.music('play');
    this.game.start(mode);
    this.focusGame();
    this.refreshTouch();
  }
  startChallenge(id) {
    if (this.game.state === 'title') { $('#title').classList.add('hidden'); $('#hud').classList.remove('hidden'); this.game.audio?.music('play'); }
    this.input.queue.clear();
    this.game.challenges.start(id);
    this.focusGame();
    this.refreshTouch();
  }
  toTitle() {
    const g = this.game;
    if (this.photo) this.togglePhoto();
    g.challenges.quit();
    g.glitch.stop(true);
    if (g.player.vehicle) g.exitVehicle(true);
    g.player.root.visible = false;
    g.state = 'title';
    g.ui.clearTalk(); g.ui.prompt(null); g.ui.objective(null); g.ui.timer(null); g.ui.hint('');
    this.input.wantLock = false;
    g.progress.save();
    this.showTitle();
  }

  // ---------------------------------------------------------------- panels
  push(render) {
    if (!this.stack.length) { this.hold(true); this.openedAt = performance.now(); }
    this.stack.push(render);
    render();
    this.game.audio?.sfx('open');
  }
  replace(render) { this.stack[this.stack.length - 1] = render; render(); }
  back() {
    this.stack.pop();
    if (this.stack.length) this.stack[this.stack.length - 1]();
    else this.closeAll();
  }
  closeAll() {
    this.stack.length = 0;
    $('#panel').classList.add('hidden');
    if (this.mapOpen) this.closeMap(true);
    this.hold(false);
  }
  focusGame() { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); $('#gl').focus({ preventScroll: true }); }
  // menus hold the game (no frames run) and free the mouse
  hold(on) {
    const g = this.game;
    g.hold = on;
    this.input.enabled = !on && !(g.challenges?.run && g.challenges.run.phase !== 'go');
    if (on) { this.input.wantLock = false; document.pointerLockElement && document.exitPointerLock(); }
    else {
      this.input.queue.clear();
      const p = this.input.pad();
      if (p) p.buttons.forEach((b, i) => { this.input.prevPad[i] = !!(b.pressed || b.value > 0.5); });
      if (g.state === 'play') { this.input.wantLock = true; this.focusGame(); }
    }
    if (!on && g.state === 'title') $('#title-menu button')?.focus({ preventScroll: true });
    this.refreshTouch();
  }
  panel(title, html) {
    $('#panel-title').innerHTML = title;
    $('#panel-body').innerHTML = html;
    $('#panel').classList.remove('hidden');
    $('#panel .panel').scrollTop = 0;
    setTimeout(() => this.focusables()[0]?.focus({ preventScroll: true }), 0);
  }

  pausePanel() {
    const g = this.game, R = g.challenges.run;
    const P = g.progress;
    this.panel('❚❚ PAUSED', `
      <div class="btnrow col">
        <button class="big primary" data-a="resume"><span class="ico">▶</span><span>RESUME</span></button>
        ${R ? `<button class="big" data-a="restart"><span class="ico">↻</span><span>RESTART CHALLENGE<small>${R.def.icon} ${R.def.name}</small></span></button>
        <button class="big" data-a="quitch"><span class="ico">✕</span><span>QUIT CHALLENGE<small>Back to free roam</small></span></button>` : ''}
        <button class="big" data-a="challenges"><span class="ico">🏆</span><span>CHALLENGES<small>${P.medalCount()}/45 medals</small></span></button>
        <button class="big" data-a="locker"><span class="ico">🎩</span><span>RANGER LOCKER<small>Hats, paint jobs, Dino Book</small></span></button>
        <button class="big" data-a="settings"><span class="ico">⚙</span><span>SETTINGS</span></button>
        <button class="big" data-a="controls"><span class="ico">🎮</span><span>CONTROLS</span></button>
        <button class="big" data-a="title"><span class="ico">🏠</span><span>TITLE SCREEN<small>Your progress is saved</small></span></button>
      </div>
      <p class="tip">🥚 ${P.d.eggs.length}/30 golden eggs · 👾 ${P.d.glitches} glitches fixed · 📖 ${P.d.photos.length}/8 in the Dino Book</p>`);
  }
  togglePause() {
    if (this.game.state !== 'play') return;
    if (this.stack.length) { this.closeAll(); return; }
    if (this.photo) this.togglePhoto();
    this.push(() => this.pausePanel());
  }

  challengesPanel() {
    const g = this.game, P = g.progress;
    const cards = g.challenges.defs.map((d, i) => {
      const m = P.medal(d.id), best = P.d.best[d.id];
      const bt = best === undefined ? '' : d.medal.kind === 'time' ? `Best ${fmtTime(best)}` : `Best ${best} ${d.medal.unit || ''}`;
      const tags = (d.tags || []).map(t => `<span class="tag ${t}">${{ kid: 'FOR KIDS', hard: 'TRICKY', glitch: 'GLITCHY', funny: 'FUNNY' }[t] || t}</span>`).join('');
      const how = d.car ? `${{ jeep_ranger: '🚙 Jeep', suv_tour: '🚐 Tour Car', truck_armored: '🚛 Rhino Truck', orb_ride: '🔮 Bubble Orb' }[d.car]}` : '🥾 On foot';
      return `<button class="card" data-a="start" data-id="${d.id}">
        <div class="medal">${m ? MEDALS[m] : '<span class="nomedal">○</span>'}</div>
        <div class="num">#${i + 1} · ${how}</div>
        <h3>${d.icon} ${d.name}</h3><p>${d.blurb}</p>${tags}${bt ? `<span class="tag best">${bt}</span>` : ''}</button>`;
    }).join('');
    this.panel(`🏆 CHALLENGES <small>${P.medalCount()}/45 medals</small>`, `<div class="grid">${cards}</div><p class="tip">Tip: in the game, walk or drive into a glowing beacon and press ${g.ui.key('use')} to start a challenge there.</p>`);
  }

  lockerPanel(tab = 'hats') {
    const g = this.game, P = g.progress;
    const tabs = [['hats', '🎩 Hats'], ['paint', '🎨 Paint jobs'], ['book', '📖 Dino Book'], ['stats', '📊 Stats']]
      .map(([k, n]) => `<button class="chip ${k === tab ? 'on' : ''}" data-a="tab" data-tab="${k}">${n}</button>`).join('');
    let body = '';
    if (tab === 'hats') {
      body = '<div class="locker">' + Object.entries(HATS).map(([id, h]) => {
        const ok = P.unlocked('hat', id), on = P.d.hat === id;
        return `<button class="${on ? 'on' : ''} ${ok ? '' : 'locked'}" data-a="hat" data-id="${id}" title="${ok ? h.desc : UNLOCKS.hat[id].how}"><span class="big-emoji">${ok ? HAT_ICON[id] : '🔒'}</span>${h.name}<small>${ok ? h.desc : UNLOCKS.hat[id].how}</small></button>`;
      }).join('') + '</div>';
    } else if (tab === 'paint') {
      body = '<div class="locker">' + Object.entries(PAINTS).map(([id, p]) => {
        const ok = P.unlocked('paint', id), on = P.d.paint === id;
        const sw = p.rainbow ? 'linear-gradient(90deg,#f33,#fc3,#3c6,#39f,#c3f)' : p.color || 'linear-gradient(135deg,#d9c79a,#3b8f8a)';
        return `<button class="paint ${on ? 'on' : ''} ${ok ? '' : 'locked'}" data-a="paint" data-id="${id}"><span class="swatch" style="background:${sw}"></span>${p.name}<small>${ok ? (on ? 'On your cars' : 'Tap to use') : '🔒 ' + UNLOCKS.paint[id].how}</small></button>`;
      }).join('') + '</div><p class="tip">Your paint job goes on every car you drive.</p>';
    } else if (tab === 'book') {
      body = '<div class="grid">' + Object.entries(SPECIES).map(([k, s]) => {
        const got = P.d.photos.includes(k);
        return `<div class="card ${got ? '' : 'locked'}"><div class="medal">${got ? '📸' : '❓'}</div><h3>${got ? DINO_ICON[k] + ' ' + s.name : '??? ' + (DINO_ICON[k] || '')}</h3>
          <p><i>${got ? s.latin : 'Not photographed yet'}</i></p><p>${got ? s.fact : 'Press ' + g.ui.key('photo') + ' for the camera and take its picture to fill in this page.'}</p></div>`;
      }).join('') + `</div><p class="tip">${P.d.photos.length}/8 dinosaurs photographed · ${P.d.snaps || 0} photos taken</p>`;
    } else {
      const s = P.d.stats;
      const rows = [
        ['🏅 Medals', `${P.medalCount()} / 45 (${P.golds()} gold)`], ['🥚 Golden eggs', `${P.d.eggs.length} / 30`], ['👾 Glitches fixed', P.d.glitches],
        ['📖 Dino Book', `${P.d.photos.length} / 8`], ['🚙 Distance driven', `${(s.km || 0).toFixed(1)} km`], ['🚀 Longest jump', `${(s.air || 0).toFixed(1)} s in the air`],
        ['💥 Crashes', s.crashes || 0], ['📯 Honks', s.honks || 0], ['💚 Dinos petted', s.pets || 0], ['🤧 Sneezed on', s.sneezed || 0],
        ['🤸 Tackled by dinos', s.tackled || 0], ['🎩 Hats rescued', s.hatsBack || 0], ['🛻 Tow trucks called', s.towed || 0],
      ];
      body = '<div class="keys">' + rows.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('') + '</div>';
    }
    this.panel('🎩 RANGER LOCKER', `<div class="opts tabs">${tabs}</div>${body}`);
  }
  setHat(id) {
    const g = this.game, P = g.progress;
    if (!P.unlocked('hat', id)) { g.ui.toast(`🔒 ${UNLOCKS.hat[id].how}`, 'bad', 2.4); g.audio?.sfx('nope'); return; }
    // a dinosaur still has your old hat? it gives it back
    if (g.player.hatGone) { const d = g.dinos.list.find(x => x.hat); if (d) g.dinos.returnHat(d, 'bump'); }
    P.d.hat = id; P.save(); g.player.setHat(id);
    g.audio?.sfx('pop');
    this.replace(() => this.lockerPanel('hats'));
  }
  setPaint(id) {
    const g = this.game, P = g.progress;
    if (!P.unlocked('paint', id)) { g.ui.toast(`🔒 ${UNLOCKS.paint[id].how}`, 'bad', 2.4); g.audio?.sfx('nope'); return; }
    P.d.paint = id; P.save();
    const v = g.player.vehicle;
    if (v) v.setPaint(id);
    g.audio?.sfx('pop');
    this.replace(() => this.lockerPanel('paint'));
  }

  settingsPanel() {
    const S = this.S;
    const chips = (k, opts) => `<div class="opts">${opts.map(([v, n]) => `<button class="chip ${String(S[k]) === String(v) ? 'on' : ''}" data-a="set" data-k="${k}" data-v="${v}">${n}</button>`).join('')}</div>`;
    const slider = (k) => `<input type="range" min="0" max="1" step="0.05" value="${S[k]}" data-k="${k}">`;
    this.panel('⚙ SETTINGS', `
      <div class="row"><label>Graphics<small>Low is best for phones and older laptops (reloads the page)</small></label>${chips('quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}</div>
      <div class="row"><label>Master volume</label>${slider('master')}</div>
      <div class="row"><label>Music</label>${slider('music')}</div>
      <div class="row"><label>Sound effects</label>${slider('sfx')}</div>
      <div class="row"><label>Mouse / stick sensitivity</label><input type="range" min="0.3" max="2.5" step="0.1" value="${S.sens}" data-k="sens"></div>
      <div class="row"><label>Invert camera up/down</label>${chips('invertY', [[false, 'Off'], [true, 'On']])}</div>
      <div class="row"><label>FUEGO-9000 glitches in free roam<small>Funny surprises: moon gravity, big heads, disco…</small></label>${chips('glitches', [[true, 'On'], [false, 'Off']])}</div>
      <div class="row"><label>Saved progress<small>Medals, eggs, photos and unlocks</small></label><div class="opts"><button class="chip danger" data-a="reset">Reset everything</button></div></div>`);
    for (const el of $$('#panel input[type=range]')) el.addEventListener('input', () => { this.S[el.dataset.k] = +el.value; this.applySettings(); this.saveSettings(); });
  }
  setOption(k, v) {
    const val = v === 'true' ? true : v === 'false' ? false : v;
    this.S[k] = val; this.saveSettings();
    if (k === 'quality' && val !== this.ctx.quality.key) { location.reload(); return; }
    this.applySettings();
    this.replace(() => this.settingsPanel());
  }

  controlsPanel() {
    const K = (a, b) => `<div><span>${a}</span><span>${b}</span></div>`;
    this.panel('🎮 CONTROLS', `
      <h4>On foot</h4><div class="keys">
        ${K('Walk', '<kbd>W A S D</kbd> or arrows')}${K('Look around', 'mouse (click the game to lock it)')}${K('Run', '<kbd>Shift</kbd>')}${K('Jump', '<kbd>Space</kbd>')}
        ${K('Get in a car / pet / grab / start', '<kbd>E</kbd>')}${K('Wave', '<kbd>Q</kbd> or <kbd>H</kbd>')}${K('Dance', '<kbd>G</kbd>')}${K('Camera zoom', 'mouse wheel')}</div>
      <h4>Driving</h4><div class="keys">
        ${K('Gas / brake and reverse', '<kbd>W</kbd> <kbd>S</kbd>')}${K('Steer', '<kbd>A</kbd> <kbd>D</kbd>')}${K('Handbrake (drift!)', '<kbd>Space</kbd>')}${K('Turbo', '<kbd>Shift</kbd>')}
        ${K('Horn (opens gates too)', '<kbd>H</kbd>')}${K('Get out', '<kbd>E</kbd>')}${K('Camera view', '<kbd>C</kbd>')}${K('Lights', '<kbd>L</kbd>')}
        ${K('Tour autopilot (Tour Car)', '<kbd>T</kbd>')}${K('Stuck? Get towed / flipped', 'hold <kbd>R</kbd>')}</div>
      <h4>Everywhere</h4><div class="keys">
        ${K('Map', '<kbd>M</kbd> or <kbd>Tab</kbd>')}${K('Photo camera', '<kbd>P</kbd>, snap with <kbd>Space</kbd> or click')}${K('Pause', '<kbd>Esc</kbd>')}${K('Skip talking', '<kbd>Enter</kbd>')}</div>
      <h4>Gamepad</h4><div class="keys">
        ${K('Move / steer', 'left stick')}${K('Look', 'right stick')}${K('Gas / brake', 'RT / LT')}${K('Jump / handbrake', 'Ⓐ')}${K('Horn', 'Ⓑ')}${K('Get in / out', 'Ⓨ')}
        ${K('Unstuck (hold)', 'Ⓧ')}${K('Run / turbo', 'RB')}${K('Camera', 'LB')}${K('Map', 'Back')}${K('Pause', 'Start')}${K('Photo', 'D-pad ⬇')}${K('Dance', 'D-pad ⬅')}${K('Tour autopilot', 'D-pad ➡')}</div>
      <h4>Phone and tablet</h4><p>Left thumb: the joystick walks and drives (push up for gas, down to brake). Right thumb: drag to look around. The round buttons do the rest.</p>`);
  }

  results(r) {
    const g = this.game, d = r.def, m = d.medal;
    const quip = pick(QUIPS[r.level]);
    const medals = [1, 2, 3].map(l => `<span class="${r.level >= l ? 'got' : ''}">${MEDALS[l]}</span>`).join('');
    let next = '';
    if (r.ok && r.level < 3) {
      const need = [m.b, m.s, m.g][r.level];
      next = m.kind === 'time' ? `Next medal: ${MEDALS[r.level + 1]} in ${fmtTime(need)} or less` : `Next medal: ${MEDALS[r.level + 1]} with ${need} ${m.unit || ''}`;
    }
    const best = r.best === undefined ? '' : (m.kind === 'time' ? `Best: ${fmtTime(r.best)}` : `Best: ${d.resultText ? d.resultText(r.best) : r.best}`);
    const defs = g.challenges.defs, ni = (defs.indexOf(d) + 1) % defs.length;
    const nextDef = defs[ni];
    const head = r.level === 3 ? 'GOLD! 🎉' : r.level ? 'CHALLENGE COMPLETE!' : 'TRY AGAIN!';
    if (this.photo) this.togglePhoto();
    if (this.mapOpen) this.closeMap(true);
    this.stack.length = 0;
    this.push(() => this.panel(`${d.icon} ${d.name}`, `
      <div id="results"><h2 class="res-head">${head}</h2>
        <div class="medals">${medals}</div>
        <div class="stat">${r.ok ? r.text : (r.msg || 'Time\'s up!')}</div>
        ${r.ok && r.msg ? `<div class="quip">${r.msg}</div>` : ''}
        ${r.newBest ? '<div class="newbest">★ NEW BEST! ★</div>' : best ? `<div class="sub">${best}</div>` : ''}
        ${next ? `<div class="sub">${next}</div>` : ''}
        <div class="quip">${quip}</div>
        <div class="btnrow">
          <button class="big primary" data-a="retry"><span class="ico">↻</span><span>TRY AGAIN</span></button>
          <button class="big" data-a="next" data-id="${nextDef.id}"><span class="ico">▶</span><span>NEXT<small>${nextDef.icon} ${nextDef.name}</small></span></button>
          <button class="big" data-a="continue"><span class="ico">🌴</span><span>FREE ROAM</span></button>
        </div></div>`));
  }

  // ---------------------------------------------------------------- photo mode
  togglePhoto() {
    const g = this.game, cam = g.cam;
    if (g.state !== 'play') return;
    this.photo = !this.photo;
    if (this.photo) {
      this.prevCam = cam.mode;
      const v = g.player.vehicle;
      cam.photo.yaw = v ? v.yaw + (cam.lookYaw || 0) : cam.yaw; cam.photo.pitch = 0.05; cam.photo.fov = 50;
      cam.mode = 'photo';
      $('#hud').classList.add('hidden'); $('#photo').classList.remove('hidden');
      $('#photo-info').innerHTML = `Point at a dinosaur · zoom with the wheel · ${g.ui.key('snap')} or click to snap · ${g.ui.key('photo')} to leave`;
      g.audio?.sfx('open');
    } else {
      cam.mode = this.prevCam || (g.player.vehicle ? 'car' : 'foot');
      $('#hud').classList.remove('hidden'); $('#photo').classList.add('hidden');
      cam.snap();
    }
    this.refreshTouch();
  }
  snap() {
    const g = this.game, r = g.renderer;
    if (!this.photo) return;
    g.camera.updateMatrixWorld();
    r.render(g.scene, g.camera);
    let url = null;
    try { url = r.domElement.toDataURL('image/jpeg', 0.82); } catch (e) { /* tainted canvas: no picture */ }
    const seen = g.dinos.inView(g.camera, 260).filter(o => o.size > 0.035);
    const main = seen[0];
    const P = g.progress;
    P.d.snaps = (P.d.snaps || 0) + 1;
    let cap;
    if (main) {
      const s = main.size, d = main.d;
      cap = `${DINO_ICON[d.key] || '🦕'} ${d.name} · ${s > 0.33 ? '★★★ Amazing close-up!' : s > 0.14 ? '★★ Great shot!' : '★ Nice!'}`;
      if (!P.d.photos.includes(d.key)) {
        P.d.photos.push(d.key);
        setTimeout(() => g.ui.toast(`📖 New in your Dino Book: <b>${d.sp.name}</b>!`, 'good', 3), 900);
        for (const u of P.newUnlocks()) setTimeout(() => g.ui.toast(`🎁 Unlocked: <b>${this.itemName(u.type, u.id)}</b>!`, 'good', 4), 1500);
      }
    } else cap = pick(['A lovely photo of… nothing. Very artistic.', 'Is that a dinosaur? No, it\'s a tree.', 'Beautiful! Next time, try a dinosaur.', 'FUEGO-9000 rates this photo: 3/10. Needs more Rex.']);
    P.save();
    g.ui.flash('#fff', 0.7);
    g.audio?.sfx('shutter');
    const pol = document.createElement('div');
    pol.className = 'polaroid';
    pol.innerHTML = `${url ? `<img src="${url}" alt="">` : ''}<div>${cap}</div>`;
    document.body.appendChild(pol);
    setTimeout(() => { pol.style.transition = 'opacity .4s, transform .4s'; pol.style.opacity = '0'; pol.style.transform = 'translate(-50%,-50%) rotate(4deg) scale(.6)'; }, 2400);
    setTimeout(() => pol.remove(), 2900);
    g.emit('photo', { main: main ? main.d.key : null, keys: [...new Set(seen.map(o => o.d.key))] });
  }

  // ---------------------------------------------------------------- the island map
  buildMap() {
    const W = this.game.world, T = W.T;
    const N = 512, S = 4200 / N, o = -2100;
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    const L = [-0.55, 0.7, -0.45], nv = new THREE.Vector3();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = o + (i + 0.5) * S, z = o + (j + 0.5) * S;
      const h = W.terrainH(x, z);
      let r, gg, b;
      if (h < 0.4) { const k = clamp(-h / 40, 0, 1); r = 40 - k * 20; gg = 140 - k * 60; b = 175 - k * 50; }
      else {
        const ci = clamp(Math.round((x - T.origin) / T.cstep), 0, T.NC - 1), cj = clamp(Math.round((z - T.origin) / T.cstep), 0, T.NC - 1);
        const k = (cj * T.NC + ci) * 3;
        r = T.C[k]; gg = T.C[k + 1]; b = T.C[k + 2];
        const n = W.terrainNormal(x, z, nv);
        const sh = clamp(0.62 + 0.75 * (n.x * L[0] + n.y * L[1] + n.z * L[2]) - 0.45, 0.45, 1.3);
        r *= sh; gg *= sh; b *= sh;
        if (W.waterAt(x, z) > h + 0.3) { r = 58; gg = 150; b = 190; }
        if (W.lavaAt(x, z) > -1e8) { r = 255; gg = 96; b = 30; }
      }
      const p = (j * N + i) * 4; d[p] = r; d[p + 1] = gg; d[p + 2] = b; d[p + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // upscale, then draw roads, fences and buildings on top
    const M = document.createElement('canvas'); M.width = M.height = 1024;
    const m = M.getContext('2d');
    m.imageSmoothingEnabled = true; m.drawImage(c, 0, 0, 1024, 1024);
    const k = 1024 / 4200, P = (x, z) => [(x + 2100) * k, (z + 2100) * k];
    m.lineCap = m.lineJoin = 'round';
    for (const [w, col] of [[5, '#5a4632'], [2.6, '#f3e3c0']]) {
      m.strokeStyle = col; m.lineWidth = w;
      for (const r of W.roads) { m.beginPath(); r.pts.forEach((q, i) => { const [a, b] = P(q[0], q[2]); i ? m.lineTo(a, b) : m.moveTo(a, b); }); m.stroke(); }
    }
    m.strokeStyle = '#ff8a3a'; m.lineWidth = 1.6;
    for (const w of W.walls) { if (!/^COL_fence/.test(w.name) || w.gap) continue; const [a, b] = P(w.ax, w.az), [c2, d2] = P(w.bx, w.bz); m.beginPath(); m.moveTo(a, b); m.lineTo(c2, d2); m.stroke(); }
    m.fillStyle = '#efe2c4'; m.strokeStyle = '#6a5a40'; m.lineWidth = 1;
    for (const bx of W.boxes) {
      if (/gate|pillar|doors/.test(bx.name)) continue;
      const [cx, cz] = P(bx.x, bx.z);
      m.save(); m.translate(cx, cz); m.transform(bx.ax, bx.az, bx.bx, bx.bz, 0, 0);
      m.fillRect(-bx.hx * k, -bx.hz * k, bx.hx * 2 * k, bx.hz * 2 * k); m.strokeRect(-bx.hx * k, -bx.hz * k, bx.hx * 2 * k, bx.hz * 2 * k);
      m.restore();
    }
    for (const pl of W.polys) {
      if (pl.r < 2) continue;
      m.beginPath(); pl.pts.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? m.lineTo(a, b) : m.moveTo(a, b); }); m.closePath(); m.fill(); m.stroke();
    }
    // stunt park ramps
    m.fillStyle = '#ff7a1f';
    for (const r of this.game.challenges.stunt.ramps) { const [a, b] = P(r.x, r.z); m.beginPath(); m.arc(a, b, 3, 0, TAU); m.fill(); }
    this.mapImg = M; this.mapK = k;
    // names
    const MK = W.markers;
    this.labels = [
      ['Ferry Dock', MK.SITE_dock], ['Park Gate', MK.SITE_gate], ['Visitor Centre', MK.SITE_visitor_centre], ['Control Room', MK.SITE_control],
      ['Helipad', MK.SITE_helipad], ['Raptor Pen', MK.SITE_raptor_pen], ['Predator Paddock', MK.SPAWN_DINO_PREDATOR_ZONE], ['Herbivore Valley', MK.SPAWN_DINO_HERD_CENTER],
      ['Volcano Lookout', MK.SITE_tower_lookout], ['Monte Fuego', MK.VOLCANO_MonteFuego], ['Sombra', MK.VOLCANO_Sombra], ['Viejo', MK.VOLCANO_Viejo],
      ['Stunt Park', { p: [this.game.challenges.stunt.cx, 0, this.game.challenges.stunt.cz] }], ['Lagoon', MK.SPAWN_DINO_WILD_LAGOON], ['West Beach', MK.SPAWN_DINO_WILD_BEACH_W],
    ].filter(l => l[1]);
    this.placeLabels();
  }
  // find a spot for each name where it covers no challenge beacon and no other name
  placeLabels() {
    const cv = document.createElement('canvas').getContext('2d');
    cv.font = '800 15px Nunito, sans-serif';
    const circles = this.game.challenges.beacons.map(b => { const [x, y] = this.w2m(b.x, b.z); return { x, y, r: 19 }; });
    const placed = [];
    const hits = (r) => placed.some(q => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0)
      || circles.some(c => { const nx = clamp(c.x, r.x0, r.x1), ny = clamp(c.y, r.y0, r.y1); return Math.hypot(nx - c.x, ny - c.y) < c.r; });
    this.labelPos = this.labels.map(([n, mk]) => {
      const [x, y] = this.w2m(mk.p[0], mk.p[2]);
      const w = cv.measureText(n).width + 8, h = 18;
      const cands = [[0, -14], [0, 30], [w / 2 + 16, 8], [-(w / 2 + 16), 8], [0, -36], [0, 52], [w / 2 + 16, -16], [-(w / 2 + 16), -16]];
      let best = null;
      for (const [dx, dy] of cands) {
        const r = { x0: x + dx - w / 2, x1: x + dx + w / 2, y0: y + dy - h + 4, y1: y + dy + 4 };
        if (!hits(r)) { best = { n, x: x + dx, y: y + dy, r }; break; }
      }
      if (!best) best = { n, x, y: y - 14, r: { x0: x - w / 2, x1: x + w / 2, y0: y - 28, y1: y - 10 } };
      placed.push(best.r);
      return best;
    });
  }
  w2m(x, z, k = this.mapK) { return [(x + 2100) * k, (z + 2100) * k]; }
  openMap() {
    if (this.game.state !== 'play' || this.mapOpen) return;
    if (this.photo) this.togglePhoto();
    this.mapOpen = true;
    this.hold(true);
    $('#mapview').classList.remove('hidden');
    this.drawMap();
    this.game.audio?.sfx('open');
  }
  closeMap(silent) {
    this.mapOpen = false;
    $('#mapview').classList.add('hidden');
    if (!silent) this.hold(false);
  }
  drawMap() {
    const g = this.game, cv = $('#map'), m = cv.getContext('2d'), P = g.progress;
    m.drawImage(this.mapImg, 0, 0);
    m.textAlign = 'center';
    // challenge beacons with your medals
    m.font = '22px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    for (const b of g.challenges.beacons) {
      const [x, y] = this.w2m(b.x, b.z), md = P.medal(b.def.id);
      m.fillStyle = md === 3 ? '#ffd23f' : md ? '#9fe0ff' : '#f06a1c';
      m.beginPath(); m.arc(x, y, 16, 0, TAU); m.fill(); m.lineWidth = 3; m.strokeStyle = '#fff6e2'; m.stroke();
      m.fillStyle = '#000'; m.fillText(b.def.icon, x, y + 8);
    }
    // the glitch cube, the challenge target, vehicles and you
    const gl = g.glitch.active;
    if (gl) { const [x, y] = this.w2m(gl.cube.x, gl.cube.z); m.fillStyle = '#ff3df2'; m.fillRect(x - 8, y - 8, 16, 16); }
    const tp = g.challenges.targetP;
    if (tp) { const [x, y] = this.w2m(tp.x, tp.z); m.strokeStyle = '#ffb02e'; m.lineWidth = 4; m.beginPath(); m.arc(x, y, 12, 0, TAU); m.stroke(); }
    for (const v of g.vehicles.list) { if (v === g.player.vehicle) continue; const [x, y] = this.w2m(v.p.x, v.p.z); m.fillStyle = '#fff'; m.fillRect(x - 3, y - 3, 6, 6); }
    const pp = g.player.vehicle ? g.player.vehicle.p : g.player.p, yaw = g.player.vehicle ? g.player.vehicle.yaw : g.player.yaw;
    m.font = '800 15px Nunito, sans-serif'; m.lineJoin = 'round';
    for (const l of this.labelPos) {
      m.lineWidth = 4; m.strokeStyle = 'rgba(0,0,0,.7)'; m.strokeText(l.n, l.x, l.y); m.fillStyle = '#fff6e2'; m.fillText(l.n, l.x, l.y);
    }
    const [px, py] = this.w2m(pp.x, pp.z);
    this.arrow(m, px, py, yaw, 13, '#ff3b30');
    $('#map-legend').innerHTML = `<b>ISLA FUEGO</b><br>🔶 challenge (click to start) · 🟪 glitch cube · ▲ you<br>🏅 ${P.medalCount()}/45 medals · 🥚 ${P.d.eggs.length}/30 eggs · 👾 ${P.d.glitches} fixed`;
  }
  arrow(m, x, y, yaw, s, col) {
    // yaw 0 faces +z, which is down on the map
    m.save(); m.translate(x, y); m.rotate(-yaw + Math.PI);
    m.beginPath(); m.moveTo(0, -s); m.lineTo(s * 0.7, s * 0.8); m.lineTo(0, s * 0.35); m.lineTo(-s * 0.7, s * 0.8); m.closePath();
    m.fillStyle = col; m.fill(); m.lineWidth = 2.5; m.strokeStyle = '#fff'; m.stroke(); m.restore();
  }
  mapClick(e) {
    const cv = $('#map'), r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * cv.width, y = (e.clientY - r.top) / r.height * cv.height;
    for (const b of this.game.challenges.beacons) {
      const [bx, by] = this.w2m(b.x, b.z);
      if (Math.hypot(bx - x, by - y) < 20) { this.closeMap(); this.startChallenge(b.def.id); return; }
    }
  }
  // the round minimap: turns with you, shows beacons, the target, glitch cubes, nearby eggs and dinosaurs
  drawMinimap() {
    const g = this.game, cv = $('#minimap'), m = cv.getContext('2d');
    const S = cv.width, C = S / 2;
    const v = g.player.vehicle, pp = v ? v.p : g.player.p;
    const yaw = v ? v.yaw : g.cam.yaw;
    const range = v ? clamp(260 + v.speedKmh * 3, 260, 560) : 200;    // metres from the centre to the edge
    const s = C / range, k = this.mapK, rot = yaw + Math.PI;
    m.save();
    m.clearRect(0, 0, S, S);
    m.beginPath(); m.arc(C, C, C - 2, 0, TAU); m.clip();
    m.fillStyle = '#1d5f8a'; m.fillRect(0, 0, S, S);
    m.translate(C, C); m.rotate(rot); m.scale(s / k, s / k);
    const [ix, iy] = this.w2m(pp.x, pp.z);
    m.drawImage(this.mapImg, -ix, -iy);
    m.setTransform(1, 0, 0, 1, 0, 0);
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const toMM = (x, z) => { const dx = (x - pp.x) * s, dz = (z - pp.z) * s; return [C + dx * cr - dz * sr, C + dx * sr + dz * cr]; };
    const inside = (a, b, r = C - 10) => Math.hypot(a - C, b - C) < r;
    // dinosaurs nearby
    for (const d of g.dinos.list) {
      if (!d.mesh.visible) continue;
      const [a, b] = toMM(d.p.x, d.p.z);
      if (!inside(a, b)) continue;
      m.fillStyle = d.key === 'rex' && !d.baby ? '#ff3b30' : d.key === 'raptor' ? '#ff9b3d' : d.sp.fly ? '#c9e6ff' : '#7dff6a';
      m.beginPath(); m.arc(a, b, d.key === 'rex' && !d.baby ? 4.5 : 2.6, 0, TAU); m.fill();
    }
    // golden egg radar: a soft pulse when one is near
    const pulse = 0.5 + 0.5 * Math.sin(g.t * 5);
    for (const e of g.challenges.eggs) {
      if (e.got || Math.hypot(e.x - pp.x, e.z - pp.z) > 120) continue;
      const [a, b] = toMM(e.x, e.z);
      m.fillStyle = `rgba(255,205,40,${0.35 + pulse * 0.5})`; m.beginPath(); m.arc(a, b, 5 + pulse * 3, 0, TAU); m.fill();
    }
    for (const o of g.vehicles.list) {
      if (o === v) continue;
      const [a, b] = toMM(o.p.x, o.p.z);
      if (inside(a, b)) { m.fillStyle = '#ffffff'; m.fillRect(a - 3, b - 3, 6, 6); }
    }
    const edge = (x, z, col, label) => {
      let [a, b] = toMM(x, z);
      const d = Math.hypot(a - C, b - C), R = C - 16;
      if (d > R) { a = C + (a - C) / d * R; b = C + (b - C) / d * R; }
      m.fillStyle = col; m.beginPath(); m.arc(a, b, 9, 0, TAU); m.fill(); m.lineWidth = 3; m.strokeStyle = '#fff'; m.stroke();
      if (label) { m.font = '14px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; m.textAlign = 'center'; m.fillStyle = '#000'; m.fillText(label, a, b + 5); }
    };
    if (!g.challenges.run) {
      for (const b of g.challenges.beacons) { const [a, c] = toMM(b.x, b.z); if (inside(a, c, C - 4)) edge(b.x, b.z, g.progress.medal(b.def.id) === 3 ? '#ffd23f' : '#f06a1c', b.def.icon); }
    }
    const gl = g.glitch.active;
    if (gl) edge(gl.cube.x, gl.cube.z, '#ff3df2', '👾');
    const tp = g.challenges.targetP;
    if (tp) edge(tp.x, tp.z, `rgba(255,176,46,${0.6 + pulse * 0.4})`, '');
    // north
    const [nx, ny] = (() => { const a = rot - Math.PI / 2; return [C + Math.cos(a) * (C - 14), C + Math.sin(a) * (C - 14)]; })();
    m.font = '900 20px Nunito, sans-serif'; m.textAlign = 'center'; m.fillStyle = '#fff6e2'; m.strokeStyle = '#000'; m.lineWidth = 3;
    m.strokeText('N', nx, ny + 7); m.fillText('N', nx, ny + 7);
    this.arrow(m, C, C, Math.PI, 13, '#ff3b30');     // you, always facing up
    m.restore();
  }

  // ---------------------------------------------------------------- touch buttons
  refreshTouch(force) {
    const g = this.game, touch = this.input.mode === 'touch';
    document.body.classList.toggle('touch', touch);
    const show = touch && g.state === 'play' && !this.stack.length && !this.mapOpen;
    $('#touch').classList.toggle('hidden', !show);
    if (!show) return;
    const v = g.player.vehicle;
    const ctx = this.photo ? 'photo' : v ? 'car' + (v.spec.tour ? 't' : '') : 'foot';
    if (ctx === this.touchCtx && !force) return;
    this.touchCtx = ctx;
    const B = (k, label) => `<button data-k="${k}">${label}</button>`;
    let html = '';
    if (ctx === 'photo') html = B('Space', '📸<br>SNAP') + B('KeyP', '✕<br>EXIT');
    else if (ctx === 'foot') html = B('KeyQ', '👋<br>WAVE') + B('KeyG', '🕺<br>DANCE') + B('KeyE', '✋<br>USE') + B('ShiftLeft', '🏃<br>RUN') + B('KeyR', '🛟<br>HELP') + B('Space', '⤴<br>JUMP');
    else html = B('KeyC', '🎥<br>CAM') + B('KeyH', '📯<br>HONK') + B('KeyE', '🚪<br>EXIT') + B('ShiftLeft', '🚀<br>TURBO') + B('KeyR', '🛻<br>FLIP') + B('Space', '↯<br>DRIFT') + (ctx === 'cart' ? B('KeyT', '🤖<br>TOUR') : '');
    $('#tbtns').innerHTML = html;
  }

  // ---------------------------------------------------------------- every frame while playing
  update(dt) {
    const g = this.game, I = this.input;
    if (g.state !== 'play') return;
    if (I.pressed('pause')) { this.togglePause(); return; }
    if (I.pressed('map') && !this.photo) { this.openMap(); return; }
    if (I.pressed('photo')) this.togglePhoto();
    if (this.photo) {
      if (I.eat('snap') || I.pressed('click') || I.pressed('tap')) this.snap();
      I.eat('jump');
      I.move.x = I.move.y = 0; I.throttle = I.brake = I.steer = 0;
    }
    this.mmT -= dt;
    if (this.mmT <= 0) { this.mmT = 1 / 24; this.drawMinimap(); }
    this.refreshTouch();
    // the counters in the corner
    const P = g.progress;
    const tk = `<span>🏅 ${P.medalCount()}/45</span><span>🥚 ${P.d.eggs.length}/30</span><span>👾 ${P.d.glitches}</span>`;
    if (tk !== this.tk) { this.tk = tk; $('#tokens').innerHTML = tk; }
  }
}

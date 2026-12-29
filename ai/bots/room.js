// Amboola Bot's room: the bot (its cut-out picture from bots/sprites/), its bed and its desk,
// and everything it does there. The app says what's happening (setBot, setStatus, sleep, wake,
// build, empty); the room plays it: empty with a picture to make your first bot, a new bot
// being built, asleep in bed and snoring after you were away, waking up, each bot's own
// moves while it waits, thinking while it answers, working at the desk on a job, and a little
// party when a job is done. Only transforms move (smooth on phones), and with "reduce motion"
// the bot stays still. Sounds play only after the page was tapped once (browsers' rule).
import { spriteUrl } from './bots.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const sleepFor = (ms, token) => new Promise((res) => {
  const t = setTimeout(res, ms);
  token?.on(() => { clearTimeout(t); res(); });
});
const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// A token for one run of a state: cancelled when the state changes.
function makeToken() {
  const fns = [];
  return { dead: false, on(fn) { if (this.dead) fn(); else fns.push(fn); }, kill() { this.dead = true; for (const f of fns.splice(0)) f(); } };
}

// ---------- Sounds (Web Audio, made here: no files) ----------
export function makeSound() {
  let ctx = null;
  let master = null;
  let on = true;
  const ready = () => {
    if (!on) return null;
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx.state === 'running' ? ctx : null;
  };
  // The first tap or key press lets the page play sound.
  const unlock = () => { ready(); };
  addEventListener('pointerdown', unlock, { passive: true });
  addEventListener('keydown', unlock);
  const noise = (c, secs) => {
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * secs), c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; } // brown noise
    const src = c.createBufferSource();
    src.buffer = buf;
    return src;
  };
  const env = (c, g, at, peak, rise, fall) => {
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, at + rise + fall);
  };
  const tone = (c, type, f0, f1, at, secs, peak = 0.2) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + secs);
    env(c, g, at, peak, Math.min(0.04, secs / 3), secs);
    o.connect(g).connect(master);
    o.start(at);
    o.stop(at + secs + 0.1);
  };
  const play = {
    // One breath of a snore: in (a rising rush), then out (a low rumble).
    snore(kind = 'soft') {
      const c = ready();
      if (!c) return;
      const t = c.currentTime + 0.02;
      if (kind === 'beep') { tone(c, 'sine', 1200, 1900, t, 0.5, 0.05); tone(c, 'sine', 1900, 900, t + 1.2, 0.7, 0.05); return; }
      const low = { deep: 150, soft: 260, cute: 420, motor: 200 }[kind] || 260;
      const inhale = noise(c, 1.1);
      const fi = c.createBiquadFilter();
      fi.type = 'bandpass'; fi.frequency.value = low * 3; fi.Q.value = 0.7;
      const gi = c.createGain();
      env(c, gi, t, kind === 'cute' ? 0.12 : 0.2, 0.8, 0.3);
      inhale.connect(fi).connect(gi).connect(master);
      inhale.start(t);
      const out = noise(c, 1.6);
      const fo = c.createBiquadFilter();
      fo.type = 'lowpass'; fo.frequency.value = low * 1.6;
      const go = c.createGain();
      env(c, go, t + 1.2, kind === 'deep' ? 0.5 : 0.32, 0.25, 1.1);
      out.connect(fo).connect(go).connect(master);
      out.start(t + 1.2);
      if (kind === 'motor' || kind === 'deep') tone(c, 'sawtooth', low * 0.45, low * 0.38, t + 1.25, 1.1, 0.03);
    },
    yawn() { const c = ready(); if (c) { tone(c, 'sine', 460, 190, c.currentTime + 0.02, 1.0, 0.12); tone(c, 'triangle', 300, 140, c.currentTime + 0.05, 1.0, 0.05); } },
    beep() { const c = ready(); if (c) { const t = c.currentTime + 0.02; tone(c, 'square', 880, 880, t, 0.07, 0.05); tone(c, 'square', 1320, 1320, t + 0.11, 0.07, 0.05); } },
    hello() { const c = ready(); if (c) { const t = c.currentTime + 0.02; tone(c, 'sine', 660, 990, t, 0.18, 0.08); tone(c, 'sine', 990, 1320, t + 0.18, 0.2, 0.07); } },
    stomp() {
      const c = ready();
      if (!c) return;
      const n = noise(c, 0.4);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 140;
      const g = c.createGain(); env(c, g, c.currentTime + 0.01, 0.9, 0.01, 0.3);
      n.connect(f).connect(g).connect(master); n.start();
    },
    sparks() {
      const c = ready();
      if (!c) return;
      const n = noise(c, 1.2);
      const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
      const g = c.createGain(); env(c, g, c.currentTime + 0.01, 0.05, 0.05, 1.0);
      n.connect(f).connect(g).connect(master); n.start();
    },
    happy() { const c = ready(); if (c) { const t = c.currentTime + 0.02; [523, 659, 784, 1047].forEach((f, i) => tone(c, 'triangle', f, f, t + i * 0.09, 0.16, 0.08)); } },
  };
  return {
    play: (name, ...args) => { try { play[name]?.(...args); } catch { /* no sound */ } },
    set on(v) { on = Boolean(v); if (!on && ctx) ctx.suspend().catch(() => {}); },
    get on() { return on; },
    get unlocked() { return Boolean(ctx && ctx.state === 'running'); },
  };
}

// ---------- The room ----------
// Places in the room, as a share of its width: the bed on the left, the desk on the right.
const BED = { from: 0.035, to: 0.36 };
const DESK = { from: 0.66, to: 0.965 };
const SPOTS = [0.42, 0.5, 0.56, 0.62];

export function createRoom(el, { onTap = () => {}, onMake = () => {}, sound = makeSound(), name = () => '' } = {}) {
  el.classList.add('bot-room');
  el.innerHTML = `
    <div class="room-scene" aria-hidden="true">
      <div class="room-wall"><i class="neon-line"></i><i class="neon-sign">AMBOOLA</i></div>
      <div class="room-window"><i class="sky"></i><i class="moon"></i><i class="sun"></i><i class="stars"></i><i class="frame"></i></div>
      <div class="room-floor"><i class="rug"></i></div>
      <div class="room-bed"><i class="bed-head"></i><i class="bed-base"></i><i class="bed-mattress"></i><i class="bed-pillow"></i></div>
      <div class="room-desk"><div class="desk-screen"><div class="screen-idle"><span>A</span></div><div class="screen-code"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="screen-slot"></div></div><i class="desk-stand"></i><i class="desk-top"></i><i class="desk-leg l"></i><i class="desk-leg r"></i></div>
    </div>
    <div class="bot" aria-hidden="true"><i class="bot-shadow"></i><div class="bot-act"><div class="bot-pose"><img class="bot-img" alt="" draggable="false"></div></div></div>
    <div class="room-bedfront" aria-hidden="true"><i class="bed-base"></i><i class="bed-mattress"></i></div>
    <div class="room-cover" aria-hidden="true"><i></i></div>
    <div class="room-dark" aria-hidden="true"></div>
    <div class="room-fx" aria-hidden="true"></div>
    <div class="room-bubble" role="status" hidden></div>
    <button type="button" class="room-hint" hidden></button>
    <button type="button" class="room-make" hidden><img src="bots/add.webp" alt="" width="640" height="400" draggable="false"><span>Make your first bot</span></button>`;
  const $ = (s) => el.querySelector(s);
  const botEl = $('.bot');
  const act = $('.bot-act');
  const pose = $('.bot-pose');
  const img = $('.bot-img');
  const cover = $('.room-cover');
  const fx = $('.room-fx');
  const bubble = $('.room-bubble');
  const hint = $('.room-hint');
  const makeBtn = $('.room-make');
  const screenEl = $('.desk-screen');

  const state = {
    bot: null, x: 0.5, mood: 'awake', status: 'idle', token: null, size: { W: 0, H: 0, bw: 0, bh: 0 },
    lids: [], blinkTimer: 0, asleepSince: 0, lastMove: Date.now(), destroyed: false, hidden: false,
  };

  // ----- Size: the bot's height comes from the room's height and how tall the bot is.
  function measure() {
    const W = el.clientWidth || 600;
    const H = el.clientHeight || 300;
    el.style.setProperty('--rh', `${H}px`);
    const b = state.bot;
    if (!b) return;
    let bh = H * 0.8 * b.sprite.tall;
    let bw = bh * b.sprite.w / b.sprite.h;
    const most = W * (b.sprite.wide || 0.34);
    if (bw > most) { bh *= most / bw; bw = most; }
    state.size = { W, H, bw, bh };
    el.style.setProperty('--bw', `${bw}px`);
    el.style.setProperty('--bh', `${bh}px`);
    el.style.setProperty('--fl', `${H * (b.float || 0)}px`);
    botEl.style.bottom = `${floorY()}px`;
    // The monitor on the desk: 16 by 10, as big as fits; a program being tested shows on it.
    const sw = Math.min(W * 0.305 * 0.8, H * 0.32 * 1.6);
    screenEl.style.width = `${sw}px`;
    screenEl.style.height = `${sw / 1.6}px`;
    screenEl.style.left = `${(W * 0.305 - sw) / 2}px`;
    el.style.setProperty('--screen-scale', String(sw / 480));
    place(state.x, 0);
  }
  // The bot's feet, above the room's bottom (Aero-X flies a little higher).
  const floorY = () => state.size.H * (0.08 + (state.bot?.float || 0));
  const pxOf = (x) => x * state.size.W - state.size.bw / 2;
  function place(x, ms = 0, easing = 'ease-in-out') {
    const from = botEl.style.transform || `translateX(${pxOf(state.x)}px)`;
    const to = `translateX(${pxOf(x)}px)`;
    state.x = x;
    if (!ms || reduced()) { botEl.style.transform = to; return Promise.resolve(); }
    const a = botEl.animate([{ transform: from }, { transform: to }], { duration: ms, easing, fill: 'forwards' });
    return a.finished.then(() => { botEl.style.transform = to; a.cancel(); }).catch(() => {});
  }

  // ----- Eyes: lids over each eye box, so the bot blinks, and closes them to sleep.
  function makeLids(b) {
    for (const l of state.lids) l.remove();
    state.lids = b.eyes.boxes.map(([x, y, w, h]) => {
      const lid = document.createElement('i');
      lid.className = `lid ${b.eyes.kind}`;
      // A little bigger than the eye (in % of the picture), so no glow shows round a closed lid;
      // a visor's lid has the visor's own shape.
      const kind = b.eyes.kind;
      const padX = kind === 'visor' ? 0 : kind === 'band' ? w * 0.1 + 0.6 : w * 0.3;
      const padY = kind === 'visor' ? 0 : kind === 'band' ? Math.max(h * 0.25, 0.8) : h * 0.35;
      if (b.eyes.shape) lid.style.clipPath = b.eyes.shape;
      lid.style.left = `${x - padX}%`;
      lid.style.top = `${y - padY}%`;
      lid.style.width = `${w + 2 * padX}%`;
      lid.style.height = `${h + 2 * padY}%`;
      pose.appendChild(lid);
      return lid;
    });
  }
  function blink() {
    if (state.mood === 'asleep' || state.hidden) return;
    for (const l of state.lids) l.animate([{ transform: 'scaleY(0)', opacity: 1 }, { transform: 'scaleY(1)', opacity: 1, offset: 0.45 }, { transform: 'scaleY(0)', opacity: 1 }], { duration: 170, easing: 'ease-in-out' });
  }
  function blinkLoop() {
    clearTimeout(state.blinkTimer);
    state.blinkTimer = setTimeout(() => { blink(); if (Math.random() < 0.25) setTimeout(blink, 260); blinkLoop(); }, rnd(2200, 6000));
  }

  // ----- Effects: Zzz, sparks, stars, speech, dust, a scan beam, a heartbeat.
  function spawn(cls, html, { x, y, life = 1600, style = '' }) {
    const p = document.createElement('i');
    p.className = `fx ${cls}`;
    p.innerHTML = html;
    p.style.cssText = `left:${x}px;bottom:${y}px;${style}`;
    fx.appendChild(p);
    setTimeout(() => p.remove(), life);
    return p;
  }
  // A point on the bot, from % of its picture (standing up).
  function pointOn(px, py) {
    const { bw, bh } = state.size;
    return { x: pxOf(state.x) + bw * px / 100, y: floorY() + bh * (1 - py / 100) };
  }
  function sparks(at, n = 14) {
    sound.play('sparks');
    for (let i = 0; i < n; i++) {
      const ang = rnd(-160, -20) * Math.PI / 180;
      const d = rnd(18, 60);
      spawn('spark', '', { x: at.x, y: at.y, life: 700, style: `--dx:${Math.cos(ang) * d}px;--dy:${-Math.sin(ang) * d}px;animation-delay:${rnd(0, 900)}ms` });
    }
  }
  function dust(n = 6) {
    const { bw } = state.size;
    for (let i = 0; i < n; i++) spawn('dust', '', { x: pxOf(state.x) + bw * rnd(0.1, 0.9), y: floorY() - 4, life: 900, style: `--dx:${rnd(-30, 30)}px;animation-delay:${rnd(0, 120)}ms` });
  }
  function stars(n = 10) {
    const top = pointOn(50, 0);
    for (let i = 0; i < n; i++) spawn('star', '✦', { x: top.x, y: top.y, life: 1300, style: `--dx:${rnd(-90, 90)}px;--dy:${rnd(10, 80)}px;animation-delay:${rnd(0, 250)}ms` });
  }
  function shake(strength = 3) {
    if (reduced()) return;
    el.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${strength}px,${-strength}px)` }, { transform: `translate(${-strength}px,${strength / 2}px)` }, { transform: 'translate(0,0)' }], { duration: 220 });
  }
  let bubbleTimer = 0;
  function say(text, ms = 2600) {
    clearTimeout(bubbleTimer);
    if (!text) { bubble.hidden = true; return; }
    bubble.innerHTML = text;
    bubble.hidden = false;
    const head = state.mood === 'asleep' ? headInBed() : pointOn(50, 0);
    const left = Math.min(state.size.W - 20, Math.max(20, head.x));
    bubble.style.left = `${left}px`;
    bubble.style.bottom = `${Math.min(state.size.H - 34, head.y + 10)}px`;
    bubble.classList.toggle('flip', left > state.size.W * 0.7);
    bubbleTimer = setTimeout(() => { bubble.hidden = true; }, ms);
  }

  // ----- Moves: each bot has its own (bots.js: moves and gait).
  const anim = (target, frames, opts) => {
    if (reduced()) return Promise.resolve();
    const a = target.animate(frames, opts);
    return a.finished.catch(() => {});
  };
  const GAIT = {
    glide: { speed: 0.16, frames: [{ transform: 'translateY(0)' }, { transform: 'translateY(-3px)' }, { transform: 'translateY(0)' }], ms: 900 },
    walk: { speed: 0.2, frames: [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-4px) rotate(1.5deg)' }, { transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-4px) rotate(-1.5deg)' }, { transform: 'translateY(0) rotate(0)' }], ms: 1000 },
    stomp: { speed: 0.12, frames: [{ transform: 'translateY(0)' }, { transform: 'translateY(-7px)', offset: 0.35 }, { transform: 'translateY(1px)', offset: 0.55 }, { transform: 'translateY(0)' }], ms: 700, thud: true },
    heavy: { speed: 0.09, frames: [{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)', offset: 0.4 }, { transform: 'translateY(2px)', offset: 0.6 }, { transform: 'translateY(0)' }], ms: 900, thud: true },
    waddle: { speed: 0.15, frames: [{ transform: 'rotate(0) translateY(0)' }, { transform: 'rotate(7deg) translateY(-3px)' }, { transform: 'rotate(0) translateY(0)' }, { transform: 'rotate(-7deg) translateY(-3px)' }, { transform: 'rotate(0) translateY(0)' }], ms: 840 },
    scuttle: { speed: 0.42, frames: [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-2px) rotate(1.5deg)' }, { transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-2px) rotate(-1.5deg)' }, { transform: 'translateY(0) rotate(0)' }], ms: 320 },
    hover: { speed: 0.34, frames: [{ transform: 'translateY(0) rotate(var(--tilt))' }, { transform: 'translateY(-6px) rotate(var(--tilt))' }, { transform: 'translateY(0) rotate(var(--tilt))' }], ms: 700 },
    crouch: { speed: 0.18, frames: [{ transform: 'translateY(0) rotate(2deg)' }, { transform: 'translateY(4px) rotate(3deg)' }, { transform: 'translateY(0) rotate(2deg)' }], ms: 620 },
    roll: { speed: 0.26, frames: [{ transform: 'rotate(var(--tilt)) translateY(0)' }, { transform: 'rotate(var(--tilt)) translateY(-1px)' }, { transform: 'rotate(var(--tilt)) translateY(0)' }], ms: 260 },
  };
  async function walkTo(x, token, gaitName = state.bot.gait) {
    const g = GAIT[gaitName] || GAIT.walk;
    const dist = Math.abs(x - state.x);
    if (dist < 0.01) return;
    const ms = Math.max(500, (dist / g.speed) * 1000);
    botEl.style.setProperty('--tilt', `${x > state.x ? 6 : -6}deg`);
    const loop = reduced() ? null : act.animate(g.frames, { duration: g.ms, iterations: Infinity });
    let thud = 0;
    if (g.thud) thud = setInterval(() => { sound.play('stomp'); shake(1.5); }, g.ms);
    token?.on(() => loop?.cancel());
    await place(x, ms, gaitName === 'scuttle' || gaitName === 'roll' ? 'linear' : 'ease-in-out');
    clearInterval(thud);
    loop?.cancel();
    botEl.style.setProperty('--tilt', '0deg');
  }
  const MOVES = {
    async stretch(token, quiet = false) { if (!quiet) say(pick(['Mmm…', 'Stretch!', ''])); await anim(act, [{ transform: 'scale(1,1)' }, { transform: 'scale(.96,1.07)', offset: 0.4 }, { transform: 'scale(.96,1.07)', offset: 0.7 }, { transform: 'scale(1,1)' }], { duration: 1600, easing: 'ease-in-out' }); },
    async look() { await anim(act, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(-1)', offset: 0.2 }, { transform: 'scaleX(-1)', offset: 0.75 }, { transform: 'scaleX(1)' }], { duration: 2200, easing: 'ease-in-out' }); },
    async wave() { const n = name(); say(n ? `Hi ${esc(n)}!` : 'Hi!'); sound.play('hello'); await anim(act, [{ transform: 'rotate(0)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(0)' }], { duration: 1300 }); },
    async pace(token) { await walkTo(pick(SPOTS.filter((s) => Math.abs(s - state.x) > 0.05)), token); },
    async nod() { await anim(act, [{ transform: 'rotate(0)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(0)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(0)' }], { duration: 1100 }); },
    async weld() {
      const at = pointOn(...state.bot.tool);
      sparks(at, 22);
      await anim(act, [{ transform: 'translate(0,0)' }, { transform: 'translate(1px,0)' }, { transform: 'translate(-1px,0)' }, { transform: 'translate(0,0)' }], { duration: 120, iterations: 12 });
    },
    async drill() { await MOVES.weld(); },
    async stomp() {
      for (let i = 0; i < 2; i++) {
        await anim(act, [{ transform: 'translateY(0)' }, { transform: 'translateY(-12px)', offset: 0.6 }, { transform: 'translateY(2px)' }], { duration: 520, easing: 'ease-in' });
        sound.play('stomp'); shake(4); dust();
        await anim(act, [{ transform: 'translateY(2px)' }, { transform: 'translateY(0)' }], { duration: 160 });
      }
    },
    async lift() { await anim(act, [{ transform: 'translateY(0)' }, { transform: 'translateY(-16px) scale(1.02)', offset: 0.35 }, { transform: 'translateY(-16px) scale(1.02)', offset: 0.7 }, { transform: 'translateY(0)' }], { duration: 1600, easing: 'ease-in-out' }); shake(2); },
    async flex() { say(pick(['POWER!', 'Strong!', ''])); botEl.classList.add('glow'); await anim(act, [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 1400 }); botEl.classList.remove('glow'); },
    async punch() { for (let i = 0; i < 2; i++) { await anim(act, [{ transform: 'translateX(0)' }, { transform: 'translateX(20px) rotate(2deg)', offset: 0.3 }, { transform: 'translateX(0)' }], { duration: 480 }); shake(2); } },
    async fold() { say(pick(['Folding towels…', 'Neat and tidy!', ''])); await anim(act, [{ transform: 'scale(1,1)' }, { transform: 'scale(1.03,.95)' }, { transform: 'scale(1,1)' }], { duration: 420, iterations: 4 }); },
    async hop() { for (let i = 0; i < 2; i++) await anim(act, [{ transform: 'translateY(0) scale(1.06,.92)' }, { transform: 'translateY(-26px) scale(.96,1.06)', offset: 0.45 }, { transform: 'translateY(0) scale(1.05,.94)', offset: 0.85 }, { transform: 'translateY(0) scale(1,1)' }], { duration: 620, easing: 'ease-out' }); },
    async waddle(token) { await walkTo(pick(SPOTS.filter((s) => Math.abs(s - state.x) > 0.05)), token, 'waddle'); },
    async scan() {
      const at = pointOn(...state.bot.tool);
      const beam = spawn('beam', '', { x: at.x, y: at.y - 8, life: 2300 });
      beam.style.setProperty('--dir', state.x > 0.55 ? '-1' : '1');
      say(pick(['Scanning…', 'Ooh, what is that?', '']));
      await sleepFor(2200);
    },
    async scuttle(token) { await walkTo(pick(SPOTS.filter((s) => Math.abs(s - state.x) > 0.05)), token, 'scuttle'); },
    async dig() { for (let i = 0; i < 2; i++) { await anim(act, [{ transform: 'rotate(0) translateY(0)' }, { transform: 'rotate(5deg) translateY(6px)' }, { transform: 'rotate(0) translateY(0)' }], { duration: 700 }); dust(5); } },
    async peek() { await anim(act, [{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)', offset: 0.25 }, { transform: 'rotate(-8deg)', offset: 0.45 }, { transform: 'rotate(8deg)', offset: 0.7 }, { transform: 'rotate(0)' }], { duration: 2000, easing: 'ease-in-out' }); },
    async loop() { await anim(act, [{ transform: 'translate(0,0) rotate(0)' }, { transform: 'translate(36px,-30px) rotate(90deg)' }, { transform: 'translate(0,-60px) rotate(180deg)' }, { transform: 'translate(-36px,-30px) rotate(270deg)' }, { transform: 'translate(0,0) rotate(360deg)' }], { duration: 1500, easing: 'ease-in-out' }); },
    async zoom(token) { const back = state.x; await walkTo(state.x < 0.5 ? 0.62 : 0.4, token, 'scuttle'); await walkTo(back, token, 'scuttle'); },
    async spin() { await anim(act, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(-1)' }, { transform: 'scaleX(1)' }, { transform: 'scaleX(-1)' }, { transform: 'scaleX(1)' }], { duration: 900, easing: 'linear' }); },
    async hover() { await anim(act, [{ transform: 'translateY(0)' }, { transform: 'translateY(-18px)' }, { transform: 'translateY(0)' }], { duration: 1600, easing: 'ease-in-out' }); },
    async check() { await anim(act, [{ transform: 'rotate(0)' }, { transform: 'rotate(4deg) translateY(3px)', offset: 0.3 }, { transform: 'rotate(4deg) translateY(3px)', offset: 0.75 }, { transform: 'rotate(0)' }], { duration: 1800 }); },
    async crouch() { await anim(act, [{ transform: 'translateY(0) scaleY(1)' }, { transform: 'translateY(8px) scaleY(.95)', offset: 0.35 }, { transform: 'translateY(8px) scaleY(.95)', offset: 0.65 }, { transform: 'translateY(0) scaleY(1)' }], { duration: 1400 }); },
    async pulse() {
      const at = pointOn(...state.bot.tool);
      spawn('heart', '<svg viewBox="0 0 120 40"><path d="M0 20h34l6-12 8 26 8-30 7 16h57"/></svg>', { x: at.x - 40, y: at.y + 40, life: 2200 });
      say(pick(['Heart rate: great!', 'Stay healthy!', '']));
      await sleepFor(2000);
    },
    async bounce() { for (let i = 0; i < 3; i++) await anim(act, [{ transform: 'translateY(0)' }, { transform: 'translateY(-12px)', offset: 0.5 }, { transform: 'translateY(0)' }], { duration: 380, easing: 'ease-out' }); },
    async roll(token) { await walkTo(pick(SPOTS.filter((s) => Math.abs(s - state.x) > 0.05)), token, 'roll'); },
    async beep() { say(pick(['Beep boop!', 'Bzzt!', 'Beep!'])); sound.play('beep'); blink(); setTimeout(blink, 220); await sleepFor(900); },
  };

  // ----- In bed. Bots like people lie down with their head on the pillow and the rest under the
  // blanket (only the head shows: bots.js head); round bots sit tucked in; Aero-X lands in it.
  // The front of the bed is drawn over the bot meanwhile, so it's in the bed, not in front of it.
  const bed = () => {
    const { W, H } = state.size;
    return { x0: W * BED.from, x1: W * BED.to, top: H * 0.27 }; // the mattress's top, above the room's bottom
  };
  const FULL = 'inset(0% 0% 0% 0% round 0%)';
  function bedPose() {
    const { W, H, bw, bh } = state.size;
    const b = bed();
    const L = b.x1 - b.x0;
    const bot = state.bot;
    const kind = bot.sleep;
    const midX = (b.x0 + b.x1) / 2;
    const centerUp = floorY() + bh / 2; // the bot's middle, standing, above the room's bottom
    if (kind === 'lie') {
      const [x0, y0, x1, y1] = bot.head;
      const hl = ((y1 - y0) / 100) * bh; // the head's length, lying down
      const ht = ((x1 - x0) / 100) * bw; // and its height
      const s = Math.min(1.4, (H * 0.17) / ht, (L * 0.32) / hl);
      const hlS = hl * s;
      const htS = ht * s;
      const tx = b.x0 + L * 0.1 + hlS / 2; // the head's middle, on the pillow
      const tUp = H * 0.309 + htS * 0.2;
      // Where the head's middle is, from the bot's middle, after rotate(-90deg) scale(s).
      const dx = ((y0 + y1) / 200 - 0.5) * bh * s;
      const dUp = ((x0 + x1) / 200 - 0.5) * bw * s;
      const mound = Math.min(H * 0.135, Math.max(H * 0.08, bw * s * 0.34));
      const coverX = tx + hlS * 0.42;
      return {
        walkX: midX / W,
        transform: `translate(${tx - midX - dx}px, ${-(tUp - centerUp - dUp)}px) rotate(-90deg) scale(${s})`,
        clip: `inset(${y0}% ${100 - x1}% ${100 - y1}% ${x0}% round 38%)`,
        head: { x: tx, y: tUp + htS / 2 },
        cover: { x: coverX, w: b.x1 + 3 - coverX, y: b.top - 8, h: mound + 8 },
      };
    }
    const s = Math.min(1, (L * 0.62) / bw, (H * 0.5) / bh);
    const sink = bh * s * (kind === 'nest' ? 0.22 : 0.32);
    const up = b.top - sink - (floorY() + (bh - bh * s) / 2);
    const cx = midX + L * 0.04;
    return {
      walkX: cx / W,
      transform: `translate(0px, ${-up}px) rotate(${kind === 'nest' ? -6 : 0}deg) scale(${s})`,
      clip: '',
      head: { x: cx, y: b.top - sink + bh * s },
      cover: { x: cx - (bw * s) / 2 - 8, w: bw * s + 16, y: b.top - 8, h: Math.max(26, bh * s * (kind === 'nest' ? 0.4 : 0.48) - sink + 8) },
    };
  }
  let lying = null;
  const headInBed = () => lying?.head || pointOn(50, 0);
  function tuckIn(p) {
    lying = p;
    pose.style.transform = p.transform;
    pose.style.clipPath = p.clip;
    cover.style.left = `${p.cover.x}px`;
    cover.style.width = `${p.cover.w}px`;
    cover.style.bottom = `${p.cover.y}px`;
    cover.style.height = `${p.cover.h}px`;
  }
  async function lieDown(now = false) {
    if (!now) await walkTo(bedPose().walkX, state.token);
    const p = bedPose();
    place(p.walkX);
    el.classList.add('bed-front');
    tuckIn(p);
    if (!now && !reduced()) {
      await pose.animate([{ transform: 'none', clipPath: FULL }, { transform: p.transform, clipPath: p.clip || FULL }], { duration: 1000, easing: 'ease-in-out' }).finished.catch(() => {});
    }
    el.classList.add('in-bed');
  }
  async function getUp() {
    const was = lying;
    el.classList.remove('in-bed');
    cover.removeAttribute('style');
    lying = null;
    pose.style.transform = '';
    pose.style.clipPath = '';
    if (was && !reduced()) await pose.animate([{ transform: was.transform, clipPath: was.clip || FULL }, { transform: 'none', clipPath: FULL }], { duration: 800, easing: 'ease-out' }).finished.catch(() => {});
  }
  function outOfBed() {
    lying = null;
    el.classList.remove('in-bed', 'bed-front');
    cover.removeAttribute('style');
    pose.style.transform = '';
    pose.style.clipPath = '';
  }

  // ----- States
  async function asleepLoop(token) {
    let n = 0;
    while (!token.dead) {
      if (!state.hidden) {
        const h = headInBed();
        spawn('zzz', 'z', { x: h.x, y: h.y, life: 2600, style: `--dx:${rnd(18, 40)}px;font-size:${rnd(17, 22)}px` });
        setTimeout(() => { if (!token.dead) spawn('zzz', 'Z', { x: h.x + 8, y: h.y + 6, life: 2600, style: `--dx:${rnd(24, 50)}px;font-size:${rnd(25, 32)}px` }); }, 700);
        if (n % 2 === 0) sound.play('snore', state.bot.snore);
        // Now and then it turns over in its sleep.
        if (n > 0 && n % 4 === 0 && !reduced() && lying) {
          const t = lying.transform;
          pose.animate([{ transform: t }, { transform: `${t} translate(-4px,-6px) rotate(${pick([-5, 5])}deg)`, offset: 0.4 }, { transform: t }], { duration: 900, easing: 'ease-in-out' });
          cover.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(1.12) translateX(-3px)' }, { transform: 'scaleY(1)' }], { duration: 900 });
        }
      }
      n += 1;
      await sleepFor(1600, token);
    }
  }
  async function awakeLoop(token) {
    while (!token.dead) {
      await sleepFor(rnd(3500, 8000), token);
      if (token.dead || state.hidden) continue;
      const move = MOVES[pick(state.bot.moves)];
      await move?.(token);
    }
  }
  async function thinkLoop(token) {
    await walkTo(0.5, token);
    while (!token.dead) {
      if (!state.hidden) {
        if (state.status === 'thinking') say('<span class="dots"><i></i><i></i><i></i></span>', 1900);
        const g = state.bot.gait;
        if (state.status === 'talking') await anim(act, [{ transform: 'translateY(0)' }, { transform: 'translateY(-3px)' }, { transform: 'translateY(0)' }], { duration: 420, iterations: 3 });
        else if (g === 'hover') await MOVES.hover();
        else if (state.bot.tool && Math.random() < 0.35) await (MOVES[state.bot.moves[0]]?.(token));
        else await anim(act, [{ transform: 'rotate(0)' }, { transform: 'rotate(-2.5deg)' }, { transform: 'rotate(0)' }, { transform: 'rotate(2.5deg)' }, { transform: 'rotate(0)' }], { duration: 2000, easing: 'ease-in-out' });
      } else await sleepFor(1000, token);
    }
  }
  async function workLoop(token) {
    const at = (DESK.from - 0.02) - (state.size.bw / state.size.W) * 0.28;
    await walkTo(Math.max(0.42, at), token);
    el.classList.add('working');
    token.on(() => el.classList.remove('working'));
    while (!token.dead) {
      if (!state.hidden) {
        if (state.bot.tool && Math.random() < 0.4) await MOVES[state.bot.moves[0]]?.(token);
        else await anim(act, [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(1px) rotate(1deg)' }, { transform: 'translateY(0) rotate(0)' }], { duration: 300, iterations: 5 });
      }
      await sleepFor(rnd(600, 1800), token);
    }
  }

  function run(mood, fn) {
    state.token?.kill();
    act.getAnimations().forEach((a) => a.cancel());
    const token = makeToken();
    state.token = token;
    state.mood = mood;
    el.dataset.mood = mood;
    renderHint();
    fn(token).catch(() => {});
    return token;
  }
  // A bot in the room, standing in the middle: its picture, its eyelids and its size.
  function show(bot) {
    makeBtn.hidden = true;
    state.bot = bot;
    el.dataset.bot = bot.id;
    img.src = spriteUrl(bot);
    img.alt = '';
    makeLids(bot);
    outOfBed();
    measure();
    state.x = 0.5;
    place(0.5);
    blinkLoop();
  }
  function renderHint() {
    const b = state.bot;
    if (!b) return;
    if (state.mood === 'asleep') { hint.hidden = false; hint.textContent = `${b.name} is asleep. Tap to wake ${b.name} up`; } else hint.hidden = true;
  }

  async function goToSleep(now = false) {
    if (!state.bot || ['asleep', 'tired', 'building', 'empty'].includes(state.mood)) return;
    run('tired', async (token) => {
      if (!now) {
        say('*yawn*', 1800);
        sound.play('yawn');
        await MOVES.stretch(token, true);
        if (token.dead) return;
      }
      await lieDown(now || reduced());
      if (token.dead) return;
      state.asleepSince = Date.now();
      run('asleep', asleepLoop);
    });
  }
  async function wakeUp() {
    if (state.mood !== 'asleep' && state.mood !== 'tired') return;
    run('waking', async (token) => {
      say('!', 700);
      await sleepFor(500);
      await getUp();
      if (token.dead) return;
      await walkTo(0.5, token);
      el.classList.remove('bed-front');
      if (token.dead) return;
      say('*yawn*', 1500);
      sound.play('yawn');
      await MOVES.stretch(token, true);
      if (token.dead) return;
      const n = name();
      say(n ? `Good to see you, ${esc(n)}!` : 'Hello!', 2400);
      sound.play('hello');
      // Up: now whatever fits (awake, thinking or working).
      state.mood = '';
      next();
      onTap('woke');
    });
  }
  // The state that fits what's happening now.
  function next() {
    if (['asleep', 'tired', 'waking', 'building', 'empty'].includes(state.mood)) return;
    if (state.status === 'thinking' || state.status === 'talking') { if (state.mood !== 'thinking') run('thinking', thinkLoop); return; }
    if (state.status === 'working') { if (state.mood !== 'working') run('working', workLoop); return; }
    if (state.mood !== 'awake') run('awake', awakeLoop);
  }

  // ----- Taps: on the bot or the hint, it wakes up; awake, it does a move.
  const tapped = (e) => {
    e.preventDefault();
    if (!state.bot) return;
    if (state.mood === 'asleep' || state.mood === 'tired') { wakeUp(); return; }
    if (state.mood === 'awake' && !reduced()) MOVES[pick(state.bot.moves)]?.(state.token);
    onTap('bot');
  };
  botEl.addEventListener('click', tapped);
  hint.addEventListener('click', tapped);
  cover.addEventListener('click', tapped);
  makeBtn.addEventListener('click', (e) => { e.preventDefault(); onMake(); });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { measure(); if (lying) { const p = bedPose(); tuckIn(p); place(p.walkX); } }) : null;
  ro?.observe(el);
  const onVis = () => { state.hidden = document.hidden; };
  document.addEventListener('visibilitychange', onVis);
  // The sky in the window: day or night, from the clock.
  const sky = () => { const h = new Date().getHours(); el.classList.toggle('night', h < 7 || h >= 19); };
  sky();
  const skyTimer = setInterval(sky, 10 * 60 * 1000);

  const api = {
    get bot() { return state.bot; },
    get mood() { return state.mood; },
    get asleep() { return state.mood === 'asleep' || state.mood === 'tired'; },
    screen: screenEl.querySelector('.screen-slot'),
    sound,
    setBot(bot, { asleep = false } = {}) {
      if (state.bot?.id === bot.id) return;
      const was = state.bot;
      show(bot);
      if (asleep) { state.mood = 'awake'; goToSleep(true); } else {
        state.mood = '';
        next();
        if (was && !reduced()) {
          anim(act, [{ transform: 'translateY(-40px) scale(.8)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { duration: 500, easing: 'ease-out' });
          setTimeout(() => MOVES.wave(), 600);
        }
      }
    },
    // What the bot is doing for you: 'idle', 'thinking', 'talking' or 'working'.
    setStatus(status) {
      if (state.status === status) return;
      const was = state.status;
      state.status = status;
      // Done thinking: the dots go away at once.
      if ((was === 'thinking' || was === 'talking') && status !== 'thinking' && bubble.querySelector('.dots')) say('');
      if (status !== 'idle' && api.asleep) { wakeUp(); return; }
      if (was === 'working' && status === 'idle') el.classList.remove('working');
      next();
    },
    sleep(now = false) { goToSleep(now); },
    wake() { wakeUp(); },
    // No bot yet: the room is empty, with the picture to make your first one (onMake).
    empty() {
      state.token?.kill();
      act.getAnimations().forEach((a) => a.cancel());
      clearTimeout(state.blinkTimer);
      for (const l of state.lids) l.remove();
      state.lids = [];
      outOfBed();
      el.classList.remove('building', 'working');
      state.bot = null;
      state.mood = 'empty';
      el.dataset.mood = 'empty';
      el.dataset.bot = '';
      img.removeAttribute('src');
      hint.hidden = true;
      say('');
      makeBtn.hidden = false;
      measure();
    },
    // A bot you just made: the room builds it. A beam of light and sparks, and it appears from
    // its feet up; then it says hi.
    build(bot) {
      const n = name();
      const hello = `Hi${n ? ` ${esc(n)}` : ''}! I'm ${esc(bot.name)}.`;
      if (reduced()) { show(bot); state.mood = ''; next(); say(hello, 2800); sound.play('hello'); return; }
      run('building', async (token) => {
        show(bot);
        el.classList.add('building');
        pose.style.clipPath = 'inset(100% -30% 0 -30%)'; // nothing yet
        await img.decode?.().catch(() => {});
        if (token.dead) { pose.style.clipPath = ''; el.classList.remove('building'); return; }
        const reveal = pose.animate([{ clipPath: 'inset(100% -30% 0 -30%)' }, { clipPath: 'inset(0% -30% 0 -30%)' }], { duration: 2600, easing: 'cubic-bezier(.3, .1, .3, 1)', fill: 'both' });
        pose.style.clipPath = '';
        token.on(() => { reveal.cancel(); el.classList.remove('building'); });
        const { bw, bh } = state.size;
        spawn('build-beam', '', { x: pxOf(state.x) - bw * 0.15, y: floorY(), life: 3000, style: `width:${bw * 1.3}px;height:${bh * 1.08}px` });
        for (let i = 0; i < 5 && !token.dead; i++) {
          sparks(pointOn(rnd(25, 75), 100 - ((i + 0.6) / 5) * 100), 7);
          await sleepFor(520, token);
        }
        await reveal.finished.catch(() => {});
        reveal.cancel();
        el.classList.remove('building');
        if (token.dead) return;
        stars(14);
        sound.play('happy');
        say(hello, 2800);
        await anim(act, [{ transform: 'rotate(0)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(0)' }], { duration: 1300 });
        if (token.dead) return;
        state.mood = '';
        next();
      });
    },
    say,
    celebrate() {
      if (api.asleep) return;
      stars(14);
      sound.play('happy');
      say(pick(['Done!', 'Finished!', 'Ta-da!']), 2200);
      MOVES.hop();
    },
    oops() { if (!api.asleep) { say('Oops…', 1800); anim(act, [{ transform: 'rotate(0)' }, { transform: 'rotate(-6deg) translateY(4px)', offset: 0.4 }, { transform: 'rotate(0)' }], { duration: 1200 }); } },
    // How long it has been asleep, in ms (0 when awake).
    asleepFor: () => (state.mood === 'asleep' ? Date.now() - state.asleepSince : 0),
    destroy() {
      state.token?.kill();
      clearTimeout(state.blinkTimer);
      clearInterval(skyTimer);
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      el.innerHTML = '';
    },
  };
  return api;
}

// Keyboard, mouse, gamepad and touch, merged into one set of controls the game reads every frame.
//   input.move      {x, y}   walk direction / steering (x right, y forward), -1..1
//   input.throttle, input.brake, input.steer            driving
//   input.look      {x, y}   camera turn this frame (radians)
//   input.down(a) / input.pressed(a)                     actions: jump, sprint, use, horn, lights, camera, map,
//                                                        photo, pause, reset, tour, emote, snap, zoomIn, zoomOut
import { clamp } from './util.js';

const KEYS = {
  up: ['KeyW', 'ArrowUp', 'KeyZ'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  jump: ['Space'], sprint: ['ShiftLeft', 'ShiftRight'], use: ['KeyE', 'KeyF', 'Enter'], horn: ['KeyH'],
  lights: ['KeyL'], camera: ['KeyC'], map: ['KeyM', 'Tab'], photo: ['KeyP'], pause: ['Escape'], reset: ['KeyR'],
  tour: ['KeyT'], emote: ['KeyG'], snap: ['Space'], zoomIn: ['Equal', 'NumpadAdd'], zoomOut: ['Minus', 'NumpadSubtract'],
  wave: ['KeyQ'], skip: ['Enter', 'Space'],
};
// standard gamepad buttons
const PAD = {
  jump: [0], horn: [1], reset: [2], use: [3], camera: [4], sprint: [5, 10], map: [8], pause: [9],
  lights: [12], photo: [13], emote: [14], tour: [15], snap: [0], wave: [11], skip: [0],
};
export const LABELS = {
  keyboard: { jump: 'Space', sprint: 'Shift', use: 'E', horn: 'H', lights: 'L', camera: 'C', map: 'M', photo: 'P', pause: 'Esc', reset: 'R', tour: 'T', emote: 'G', wave: 'Q', snap: 'Space', move: 'WASD', drive: 'W/S', steer: 'A/D' },
  gamepad: { jump: 'Ⓐ', sprint: 'RB', use: 'Ⓨ', horn: 'Ⓑ', lights: '⬆', camera: 'LB', map: 'Back', photo: '⬇', pause: 'Start', reset: 'Ⓧ', tour: '➡', emote: '⬅', wave: 'R3', snap: 'Ⓐ', move: 'L-stick', drive: 'RT/LT', steer: 'L-stick' },
  touch: { jump: 'JUMP', sprint: 'RUN', use: 'USE', horn: 'HONK', lights: 'LIGHTS', camera: 'CAM', map: 'MAP', photo: '📷', pause: '❚❚', reset: 'FLIP', tour: 'TOUR', emote: 'DANCE', wave: 'WAVE', snap: 'SNAP', move: 'stick', drive: 'stick', steer: 'stick' },
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();          // key codes held
    this.queue = new Set();         // key codes pressed since the last frame
    this.edges = new Set();         // actions pressed this frame
    this.prevPad = [];
    this.move = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.throttle = 0; this.brake = 0; this.steer = 0;
    this.mode = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
    this.mouse = { dx: 0, dy: 0, wheel: 0, drag: false, locked: false };
    this.stick = { x: 0, y: 0, id: null };
    this.drag = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
    this.sens = 1;
    this.invertY = false;
    this.enabled = true;            // false while menus are open
    this.bot = null;                // tests and demos: { move:{x,y}, throttle, brake, steer, hold:Set, tap:Set }
    this.onAny = null;              // callback(kind) on any device use (for prompts)
    this.bind();
  }

  bind() {
    addEventListener('keydown', e => {
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      this.setMode('keyboard');
      if (!e.repeat) this.queue.add(e.code);
      this.held.add(e.code);
    });
    addEventListener('keyup', e => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    const c = this.canvas;
    c.addEventListener('mousedown', e => {
      this.setMode('keyboard');
      this.mouse.drag = true;
      if (e.button === 0) this.queue.add('Mouse0');
      if (this.wantLock && !this.mouse.locked && c.requestPointerLock) {
        try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* not allowed here */ }
      }
    });
    addEventListener('mouseup', () => { this.mouse.drag = false; });
    addEventListener('mousemove', e => {
      if (this.mouse.locked || this.mouse.drag) { this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0; }
    });
    c.addEventListener('wheel', e => { this.mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerlockchange', () => { this.mouse.locked = document.pointerLockElement === c; });
    c.addEventListener('contextmenu', e => e.preventDefault());

    // touch: the stick on the left, a camera drag anywhere else, buttons send key codes
    const stick = document.getElementById('stick');
    const knob = stick ? stick.querySelector('i') : null;
    const setStick = (t) => {
      const r = stick.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2;
      let x = (t.clientX - cx) / R, y = (t.clientY - cy) / R;
      const L = Math.hypot(x, y);
      if (L > 1) { x /= L; y /= L; }
      this.stick.x = x; this.stick.y = -y;
      if (knob) knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
    };
    if (stick) {
      stick.addEventListener('touchstart', e => {
        this.setMode('touch');
        const t = e.changedTouches[0]; this.stick.id = t.identifier; setStick(t); e.preventDefault();
      }, { passive: false });
      stick.addEventListener('touchmove', e => {
        for (const t of e.changedTouches) if (t.identifier === this.stick.id) setStick(t);
        e.preventDefault();
      }, { passive: false });
      const end = e => {
        for (const t of e.changedTouches) if (t.identifier === this.stick.id) {
          this.stick.id = null; this.stick.x = 0; this.stick.y = 0;
          if (knob) knob.style.transform = '';
        }
      };
      stick.addEventListener('touchend', end); stick.addEventListener('touchcancel', end);
    }
    c.addEventListener('touchstart', e => {
      this.setMode('touch');
      if (this.drag.id === null) { const t = e.changedTouches[0]; this.drag.id = t.identifier; this.drag.x = t.clientX; this.drag.y = t.clientY; }
      this.queue.add('Touch0');
      e.preventDefault();
    }, { passive: false });
    c.addEventListener('touchmove', e => {
      for (const t of e.changedTouches) if (t.identifier === this.drag.id) {
        this.drag.dx += t.clientX - this.drag.x; this.drag.dy += t.clientY - this.drag.y;
        this.drag.x = t.clientX; this.drag.y = t.clientY;
      }
      e.preventDefault();
    }, { passive: false });
    const dend = e => { for (const t of e.changedTouches) if (t.identifier === this.drag.id) this.drag.id = null; };
    c.addEventListener('touchend', dend); c.addEventListener('touchcancel', dend);
    // any element with data-k is a virtual key (touch buttons)
    const press = (el, on) => {
      const k = el.dataset.k; if (!k) return;
      if (on) { this.queue.add(k); this.held.add(k); el.classList.add('on'); } else { this.held.delete(k); el.classList.remove('on'); }
    };
    document.addEventListener('touchstart', e => {
      const el = e.target.closest && e.target.closest('[data-k]');
      if (el) { this.setMode('touch'); press(el, true); e.preventDefault(); }
    }, { passive: false });
    const tend = e => { const el = e.target.closest && e.target.closest('[data-k]'); if (el) press(el, false); };
    document.addEventListener('touchend', tend); document.addEventListener('touchcancel', tend);
    document.addEventListener('mousedown', e => {
      const el = e.target.closest && e.target.closest('#touch [data-k]');
      if (el) { press(el, true); const up = () => { press(el, false); removeEventListener('mouseup', up); }; addEventListener('mouseup', up); }
    });
    addEventListener('gamepadconnected', () => this.setMode('gamepad'));
  }

  setMode(m) {
    if (this.mode !== m) { this.mode = m; if (this.onAny) this.onAny(m); }
  }

  pad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected && p.mapping === 'standard') return p;
    for (const p of pads) if (p && p.connected) return p;
    return null;
  }

  keyAny(list) { for (const k of list) if (this.held.has(k)) return true; return false; }

  // read every device once per frame
  update(dt) {
    this.edges.clear();
    const q = this.queue; this.queue = new Set();
    for (const [a, list] of Object.entries(KEYS)) for (const k of list) if (q.has(k)) this.edges.add(a);
    if (q.has('Mouse0')) this.edges.add('click');
    if (q.has('Touch0')) this.edges.add('tap');
    // keyboard
    let mx = (this.keyAny(KEYS.right) ? 1 : 0) - (this.keyAny(KEYS.left) ? 1 : 0);
    let my = (this.keyAny(KEYS.up) ? 1 : 0) - (this.keyAny(KEYS.down) ? 1 : 0);
    let thr = this.keyAny(KEYS.up) ? 1 : 0, brk = this.keyAny(KEYS.down) ? 1 : 0;
    let lx = this.mouse.dx * 0.0026 * this.sens, ly = this.mouse.dy * 0.0026 * this.sens;
    this.mouse.dx = 0; this.mouse.dy = 0;
    this.padHeld = new Set();
    // gamepad
    const p = this.pad();
    if (p) {
      const ax = (i) => { const v = p.axes[i] || 0; return Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84; };
      const b = (i) => { const v = p.buttons[i]; return v ? (typeof v === 'object' ? v.value || (v.pressed ? 1 : 0) : v) : 0; };
      const sx = ax(0), sy = -ax(1), rx = ax(2), ry = ax(3);
      const rt = b(7), lt = b(6);
      let any = Math.abs(sx) + Math.abs(sy) + Math.abs(rx) + Math.abs(ry) + rt + lt > 0.1;
      for (let i = 0; i < p.buttons.length; i++) {
        const on = b(i) > 0.5;
        if (on) { any = true; }
        if (on && !this.prevPad[i]) for (const [a, list] of Object.entries(PAD)) if (list.includes(i)) this.edges.add(a);
        if (on) for (const [a, list] of Object.entries(PAD)) if (list.includes(i)) this.padHeld.add(a);
        this.prevPad[i] = on;
      }
      if (any) this.setMode('gamepad');
      if (Math.abs(sx) > Math.abs(mx)) mx = sx;
      if (Math.abs(sy) > Math.abs(my)) my = sy;
      thr = Math.max(thr, rt); brk = Math.max(brk, lt);
      lx += rx * dt * 2.6 * this.sens; ly += ry * dt * 2.0 * this.sens;
    }
    // touch stick: up = gas, down = brake/reverse
    if (this.stick.id !== null || this.stick.x || this.stick.y) {
      const sx = this.stick.x, sy = this.stick.y;
      if (Math.abs(sx) > Math.abs(mx)) mx = sx;
      if (Math.abs(sy) > Math.abs(my)) my = sy;
      thr = Math.max(thr, clamp(sy * 1.4, 0, 1)); brk = Math.max(brk, clamp(-sy * 1.4, 0, 1));
    }
    lx += this.drag.dx * 0.005 * this.sens; ly += this.drag.dy * 0.005 * this.sens;
    this.drag.dx = 0; this.drag.dy = 0;
    // test bots
    if (this.bot) {
      const B = this.bot;
      if (B.move) { mx = B.move.x; my = B.move.y; }
      if (B.throttle !== undefined) thr = B.throttle;
      if (B.brake !== undefined) brk = B.brake;
      if (B.steer !== undefined) mx = B.steer;
      if (B.look) { lx += B.look.x || 0; ly += B.look.y || 0; }
      if (B.tap) { for (const a of B.tap) this.edges.add(a); B.tap.clear(); }
    }
    const L = Math.hypot(mx, my);
    if (L > 1) { mx /= L; my /= L; }
    this.move.x = mx; this.move.y = my;
    this.steer = mx; this.throttle = thr; this.brake = brk;
    this.look.x = lx; this.look.y = this.invertY ? -ly : ly;
    this.zoom = this.mouse.wheel; this.mouse.wheel = 0;
    if (!this.enabled) {
      this.move.x = this.move.y = 0; this.steer = this.throttle = this.brake = 0; this.look.x = this.look.y = 0;
    }
  }

  down(a) {
    if (this.bot && this.bot.hold && this.bot.hold.has(a)) return true;
    if (!this.enabled && a !== 'pause') return false;
    return (KEYS[a] && this.keyAny(KEYS[a])) || (this.padHeld && this.padHeld.has(a));
  }
  pressed(a) {
    if (!this.enabled && a !== 'pause' && a !== 'skip') return false;
    return this.edges.has(a);
  }
  // consume an edge so two systems do not both react to one press
  eat(a) { const had = this.edges.has(a); this.edges.delete(a); return had; }
  label(a) { return (LABELS[this.mode] || LABELS.keyboard)[a] || a; }
  set wantLock(v) { this._wantLock = v; if (!v && document.pointerLockElement) document.exitPointerLock(); }
  get wantLock() { return this._wantLock && this.mode === 'keyboard'; }
}

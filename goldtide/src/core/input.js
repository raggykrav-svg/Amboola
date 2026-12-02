// Input actions layer (doc 1.4): keyboard + mouse, standard gamepad and touch all feed the same actions.
// Gameplay code asks for actions ('jump', 'fire'), never raw keys. Keyboard bindings are remappable and saved.
export const DEFAULT_KEYS = {
  moveF: ['KeyW', 'ArrowUp'], moveB: ['KeyS', 'ArrowDown'], moveL: ['KeyA', 'ArrowLeft'], moveR: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'], jump: ['Space'], crouch: ['KeyC', 'ControlLeft'], walk: ['AltLeft'],
  interact: ['KeyE'], enterExit: ['KeyF', 'Enter'], reload: ['KeyR'], fire: ['Mouse0'], aim: ['Mouse2'],
  wheel: ['Tab'], nextWeapon: ['WheelDown', 'BracketRight'], prevWeapon: ['WheelUp', 'BracketLeft'], throw: ['KeyG'],
  shoulder: ['KeyQ'], camera: ['KeyV'], lookBack: ['KeyB'], horn: ['KeyH'], partner: ['KeyX'], switchChar: ['KeyZ'],
  map: ['KeyM'], phone: ['KeyP', 'Backquote'], pause: ['Escape'], radioNext: ['Period'], radioPrev: ['Comma'],
  radioOff: ['Slash'], choice1: ['Digit1'], choice2: ['Digit2'], choice3: ['Digit3'], choice4: ['Digit4'],
  skip: ['Space', 'Enter'], photo: ['KeyK'], siren: ['KeyN'], debug: ['F2'],
  slot1: ['Digit1'], slot2: ['Digit2'], slot3: ['Digit3'], slot4: ['Digit4'], slot5: ['Digit5'], slot6: ['Digit6'],
};
// Standard gamepad: buttons by index, 'a<i>+'/'a<i>-' for axis directions.
const PAD = {
  jump: [0], crouch: [1], reload: [2], enterExit: [3], wheel: [4], throw: [5], aim: [6], fire: [7], map: [8], pause: [9],
  sprint: [10], camera: [11], phone: [12], partner: [13], switchChar: [14], interact: [15], skip: [0], horn: [10],
  lookBack: [11], radioNext: [15], radioPrev: [14], shoulder: [5], choice1: [0], choice2: [2], choice3: [3],
};
const STORE = 'goldtide.keys.v1';

export class Input {
  constructor(canvas, config) {
    this.canvas = canvas; this.config = config;
    this.keys = new Set(); this.prev = new Set(); this.now = new Set();
    this.binds = structuredClone(DEFAULT_KEYS);
    try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s) Object.assign(this.binds, s); } catch (e) { /* ignore */ }
    this.mouse = { dx: 0, dy: 0, wheel: 0 };
    this.look = { x: 0, y: 0 };        // per-frame look delta (radians-ish units, sensitivity applied)
    this.move = { x: 0, y: 0 };        // -1..1, y forward
    this.trig = { l: 0, r: 0 };        // analog triggers / throttle-brake
    this.virtual = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, buttons: new Set() }; // touch UI writes here
    this.gamepad = null; this.padUsed = false; this.lastDevice = 'kbm';
    this.locked = false; this.captureEnabled = false;
    this.holdStart = new Map();
    this.consumed = new Set();
    this.textEntry = false;   // when a text field has focus, gameplay keys are ignored
    this.rebinding = null;    // {action, index, resolve}
    this._wheelPulse = new Set();
    this._listen();
  }
  _listen() {
    addEventListener('keydown', e => {
      if (this.rebinding) { e.preventDefault(); this._finishRebind(e.code); return; }
      if (this.textEntry) return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'Slash', 'Quote', 'F2'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code); this.lastDevice = 'kbm';
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    this.canvas.addEventListener('mousedown', e => {
      if (this.rebinding) { this._finishRebind('Mouse' + e.button); return; }
      if (this.captureEnabled && !this.locked && e.button === 0) this.requestLock();
      this.keys.add('Mouse' + e.button); this.lastDevice = 'kbm';
    });
    addEventListener('mouseup', e => this.keys.delete('Mouse' + e.button));
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => {
      if (this.locked) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; }
    });
    this.canvas.addEventListener('wheel', e => {
      this._wheelPulse.add(e.deltaY > 0 ? 'WheelDown' : 'WheelUp'); this.mouse.wheel += Math.sign(e.deltaY);
    }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.canvas; });
    addEventListener('gamepadconnected', e => { this.gamepad = e.gamepad.index; });
  }
  requestLock() {
    if (this.locked || matchMedia('(pointer: coarse)').matches) return;
    try { const p = this.canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch (e) { /* not allowed now */ }
  }
  releaseLock() { if (document.pointerLockElement) document.exitPointerLock(); }

  // Called once per rendered frame before the simulation steps of that frame.
  poll() {
    this.prev = this.now;
    const now = new Set();
    for (const [action, codes] of Object.entries(this.binds)) {
      for (const c of codes) if (this.keys.has(c) || this._wheelPulse.has(c)) { now.add(action); break; }
    }
    this._wheelPulse.clear();
    // Gamepad
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads) if (p && p.connected && p.mapping === 'standard') { gp = p; break; }
    if (!gp) for (const p of pads) if (p && p.connected) { gp = p; break; }
    const dz = this.config.get('deadzone');
    const stick = (x, y) => { const m = Math.hypot(x, y); if (m < dz) return [0, 0]; const s = (m - dz) / (1 - dz) / m; return [x * s, y * s]; };
    let mx = 0, my = 0, lx = 0, ly = 0; this.trig.l = 0; this.trig.r = 0;
    if (gp) {
      const [ax, ay] = stick(gp.axes[0] || 0, gp.axes[1] || 0);
      const [bx, by] = stick(gp.axes[2] || 0, gp.axes[3] || 0);
      mx = ax; my = -ay; lx = bx; ly = by;
      for (const [action, idx] of Object.entries(PAD)) for (const i of idx) if (gp.buttons[i]?.pressed) now.add(action);
      this.trig.l = gp.buttons[6]?.value || 0; this.trig.r = gp.buttons[7]?.value || 0;
      if (Math.abs(ax) + Math.abs(ay) + Math.abs(bx) + Math.abs(by) > 0.2 || gp.buttons.some(b => b.pressed)) {
        this.padUsed = true; this.lastDevice = 'pad';
      }
    }
    // Keyboard movement
    const kx = (now.has('moveR') ? 1 : 0) - (now.has('moveL') ? 1 : 0);
    const ky = (now.has('moveF') ? 1 : 0) - (now.has('moveB') ? 1 : 0);
    if (kx || ky) { mx = kx; my = ky; }
    // Touch
    for (const b of this.virtual.buttons) now.add(b);
    if (this.virtual.move.x || this.virtual.move.y) { mx = this.virtual.move.x; my = this.virtual.move.y; this.lastDevice = 'touch'; }
    const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
    this.move.x = mx; this.move.y = my;
    if (now.has('moveF') && !gp) this.trig.r = 1;
    if (now.has('moveB') && !gp) this.trig.l = 1;
    if (this.virtual.buttons.has('gas')) this.trig.r = 1;
    if (this.virtual.buttons.has('brake')) this.trig.l = 1;
    // Look: mouse (pixels) + stick (per frame) + touch drag
    const inv = this.config.get('invertY') ? -1 : 1;
    const ms = 0.0022 * this.config.get('lookSens');
    const ss = 0.055 * this.config.get('stickSens');
    this.look.x = this.mouse.dx * ms + lx * Math.abs(lx) * ss + this.virtual.look.x * 0.006;
    this.look.y = (this.mouse.dy * ms + ly * Math.abs(ly) * ss + this.virtual.look.y * 0.006) * inv;
    this.virtual.look.x = 0; this.virtual.look.y = 0;
    this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.wheel = 0;
    if (this.textEntry) now.clear();
    // a consumed press stays consumed while the key is held, so it cannot fire again next tick
    for (const a of this.consumed) { if (now.has(a)) this.prev.add(a); else this.consumed.delete(a); }
    this.now = now;
    const t = performance.now() / 1000;
    for (const a of now) if (!this.prev.has(a)) this.holdStart.set(a, t);
  }
  down(a) { return this.now.has(a); }
  pressed(a) { return this.now.has(a) && !this.prev.has(a); }
  released(a) { return !this.now.has(a) && this.prev.has(a); }
  heldFor(a) { return this.now.has(a) ? performance.now() / 1000 - (this.holdStart.get(a) || 0) : 0; }
  consume(a) { this.now.delete(a); this.consumed.add(a); } // a UI layer that handled the press stops gameplay from seeing it

  label(action) {
    if (this.lastDevice === 'pad') {
      const names = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D-Up', 'D-Down', 'D-Left', 'D-Right'];
      const b = PAD[action]?.[0];
      return b !== undefined ? names[b] : '?';
    }
    const c = this.binds[action]?.[0] || '?';
    return c.replace(/^Key/, '').replace(/^Digit/, '').replace('Mouse0', 'LMB').replace('Mouse2', 'RMB')
      .replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl').replace('AltLeft', 'Alt').replace('Backquote', '`')
      .replace('Escape', 'Esc').replace('Period', '.').replace('Comma', ',').replace('Slash', '/');
  }
  rebind(action) {
    return new Promise(resolve => { this.rebinding = { action, resolve }; });
  }
  _finishRebind(code) {
    const { action, resolve } = this.rebinding; this.rebinding = null;
    if (code !== 'Escape') { this.binds[action] = [code, ...(this.binds[action] || []).filter(c => c !== code).slice(0, 1)]; this.saveBinds(); }
    resolve(code);
  }
  saveBinds() { try { localStorage.setItem(STORE, JSON.stringify(this.binds)); } catch (e) { /* ignore */ } }
  resetBinds() { this.binds = structuredClone(DEFAULT_KEYS); this.saveBinds(); }
}

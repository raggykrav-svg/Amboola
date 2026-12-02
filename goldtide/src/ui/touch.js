// Touch controls for phones and tablets: a move stick, drag-to-look on the right, and context buttons that change
// between on foot and driving. They write into input.virtual so gameplay code sees ordinary actions.
export class TouchUI {
  constructor(game) {
    this.g = game; this.el = document.getElementById('touch'); this.mode = null;
    const pref = game.config.get('touchControls');
    this.enabled = pref === 'on' || (pref === 'auto' && matchMedia('(pointer: coarse)').matches);
    if (!this.enabled) return;
    this.el.classList.remove('hidden');
    document.body.classList.add('touch');
    addEventListener('resize', () => { const m = this.mode; this.mode = null; if (m) this.layout(m); });
    this.el.innerHTML = `<div class="look"></div><div class="stick"><i></i></div><div id="tbtns"></div>`;
    const stick = this.el.querySelector('.stick'), knob = stick.querySelector('i');
    let sid = null, cx = 0, cy = 0;
    stick.addEventListener('pointerdown', e => { sid = e.pointerId; const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; stick.setPointerCapture(sid); move(e); });
    const move = e => {
      if (e.pointerId !== sid) return;
      let dx = (e.clientX - cx) / 55, dy = (e.clientY - cy) / 55; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
      game.input.virtual.move.x = dx; game.input.virtual.move.y = -dy;
      knob.style.transform = `translate(${dx * 45}px, ${dy * 45}px)`;
    };
    stick.addEventListener('pointermove', move);
    const end = e => { if (e.pointerId !== sid) return; sid = null; game.input.virtual.move.x = 0; game.input.virtual.move.y = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    const look = this.el.querySelector('.look');
    let lid = null, lx = 0, ly = 0;
    look.addEventListener('pointerdown', e => { lid = e.pointerId; lx = e.clientX; ly = e.clientY; look.setPointerCapture(lid); });
    look.addEventListener('pointermove', e => { if (e.pointerId !== lid) return; game.input.virtual.look.x += (e.clientX - lx) * 0.9; game.input.virtual.look.y += (e.clientY - ly) * 0.9; lx = e.clientX; ly = e.clientY; });
    const lend = e => { if (e.pointerId === lid) lid = null; };
    look.addEventListener('pointerup', lend); look.addEventListener('pointercancel', lend);
  }
  layout(mode) {
    if (!this.enabled || mode === this.mode) return;
    this.mode = mode;
    // a grid anchored bottom-right: the most used button sits nearest the thumb; 3 columns on narrow screens
    const B = mode === 'drive'
      ? [['gas', 'Gas'], ['brake', 'Brake'], ['jump', 'Drift'], ['enterExit', 'Exit'], ['camera', 'Cam'], ['phone', 'Phone']]
      : [['jump', 'Jump'], ['fire', 'Fire'], ['aim', 'Aim'], ['interact', 'Use'], ['enterExit', 'Car'], ['sprint', 'Run'], ['crouch', 'Duck'], ['phone', 'Phone']];
    const cols = innerWidth < 600 ? 3 : 4, S = 66;
    const box = this.el.querySelector('#tbtns'); box.innerHTML = '';
    B.forEach(([act, label], i) => {
      const right = 14 + (i % cols) * S, bottom = 14 + Math.floor(i / cols) * S;
      const b = document.createElement('div'); b.className = 'tb'; b.textContent = label;
      b.style.right = right + 'px'; b.style.bottom = bottom + 'px';
      const on = e => { e.preventDefault(); this.g.input.virtual.buttons.add(act); b.classList.add('on'); };
      const off = () => { this.g.input.virtual.buttons.delete(act); b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
      box.appendChild(b);
    });
    // menu and map: small buttons under the minimap (top-left on touch screens)
    const menu = document.createElement('div'); menu.className = 'tb small'; menu.textContent = '☰'; menu.style.left = '12px'; menu.style.top = '168px';
    menu.addEventListener('pointerdown', e => { e.preventDefault(); this.g.menus.pause(); }); box.appendChild(menu);
    const map = document.createElement('div'); map.className = 'tb small'; map.textContent = 'Map'; map.style.left = '62px'; map.style.top = '168px';
    map.addEventListener('pointerdown', e => { e.preventDefault(); this.g.mapView.open(); }); box.appendChild(map);
  }
  update() { if (this.enabled) this.layout(this.g.player.char?.vehicle ? 'drive' : 'foot'); }
}

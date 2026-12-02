// Touch controls for phones and tablets: a move stick, drag-to-look on the right, and context buttons that change
// between on foot and driving. They write into input.virtual so gameplay code sees ordinary actions.
export class TouchUI {
  constructor(game) {
    this.g = game; this.el = document.getElementById('touch'); this.mode = null;
    const pref = game.config.get('touchControls');
    this.enabled = pref === 'on' || (pref === 'auto' && matchMedia('(pointer: coarse)').matches);
    if (!this.enabled) return;
    this.el.classList.remove('hidden');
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
    const B = mode === 'drive'
      ? [['gas', 'Gas', 30, 150], ['brake', 'Brake', 110, 150], ['jump', 'Drift', 30, 230], ['enterExit', 'Exit', 110, 230], ['camera', 'Cam', 190, 230], ['phone', 'Phone', 190, 150]]
      : [['jump', 'Jump', 30, 150], ['fire', 'Fire', 110, 150], ['aim', 'Aim', 190, 150], ['interact', 'Use', 30, 230], ['enterExit', 'Car', 110, 230], ['sprint', 'Run', 190, 230], ['crouch', 'Duck', 270, 230], ['phone', 'Phone', 270, 150]];
    const box = this.el.querySelector('#tbtns'); box.innerHTML = '';
    for (const [act, label, right, bottom] of B) {
      const b = document.createElement('div'); b.className = 'tb'; b.textContent = label;
      b.style.right = right + 'px'; b.style.bottom = bottom + 'px';
      const on = e => { e.preventDefault(); this.g.input.virtual.buttons.add(act); b.classList.add('on'); };
      const off = () => { this.g.input.virtual.buttons.delete(act); b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
      box.appendChild(b);
    }
    const menu = document.createElement('div'); menu.className = 'tb'; menu.textContent = '☰'; menu.style.right = '16px'; menu.style.top = '120px';
    menu.addEventListener('pointerdown', e => { e.preventDefault(); this.g.menus.pause(); }); box.appendChild(menu);
    const map = document.createElement('div'); map.className = 'tb'; map.textContent = 'Map'; map.style.right = '86px'; map.style.top = '120px';
    map.addEventListener('pointerdown', e => { e.preventDefault(); this.g.mapView.open(); }); box.appendChild(map);
  }
  update() { if (this.enabled) this.layout(this.g.player.char?.vehicle ? 'drive' : 'foot'); }
}

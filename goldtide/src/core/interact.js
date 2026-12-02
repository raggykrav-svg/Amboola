// Interaction component registry (doc 1.4): every interactable has prompt text, press or hold, enabled conditions
// and a result. The best candidate near the player becomes the HUD prompt.
export class Interactions {
  constructor(game) { this.g = game; this.items = new Set(); this.providers = []; this.current = null; this.holdT = 0; this.cool = 0; }
  // item: { x, y, z, r, label: () => string, hold: seconds, enabled: char => bool, action: char => void, priority, onFoot }
  add(item) { this.items.add(item); return item; }
  remove(item) { this.items.delete(item); }
  provider(fn) { this.providers.push(fn); }
  candidates(char) {
    const out = [];
    for (const it of this.items) out.push(it);
    for (const p of this.providers) { const r = p(char); if (r) out.push(...r); }
    return out;
  }
  update(dt) {
    this.cool = Math.max(0, this.cool - dt);
    const g = this.g, char = g.player?.char;
    this.current = null;
    if (!char || !char.alive || char.downed || g.uiBlock || g.cutscene) { this.holdT = 0; return; }
    let best = null, bs = -1e9;
    const fx = Math.sin(char.yaw), fz = Math.cos(char.yaw);
    for (const it of this.candidates(char)) {
      if (it.onFoot !== false && char.vehicle && !it.inVehicle) continue;
      if (it.inVehicle === 'only' && !char.vehicle) continue;
      const dx = it.x - char.pos.x, dz = it.z - char.pos.z, d = Math.hypot(dx, dz);
      const r = it.r || 2.2;
      if (d > r || Math.abs((it.y ?? char.pos.y) - char.pos.y) > (it.dy || 2.5)) continue;
      if (it.enabled && !it.enabled(char)) continue;
      const facing = d > 0.3 ? (dx * fx + dz * fz) / d : 1;
      const score = (it.priority || 0) * 10 - d + facing * 0.8;
      if (score > bs) { bs = score; best = it; }
    }
    this.current = best;
    const I = g.input;
    if (!best || this.cool > 0) { this.holdT = 0; return; }
    const key = best.key || 'interact';
    if (best.hold) {
      if (I.down(key)) {
        this.holdT += dt;
        if (this.holdT >= best.hold * (g.config.get('holdTime') / 0.45)) { this.holdT = 0; this.cool = 0.4; best.action(char); }
      } else this.holdT = 0;
    } else if (I.pressed(key)) { this.cool = 0.25; I.consume(key); best.action(char); }
  }
  progress() { const b = this.current; return b && b.hold ? Math.min(1, this.holdT / (b.hold * (this.g.config.get('holdTime') / 0.45))) : 0; }
}

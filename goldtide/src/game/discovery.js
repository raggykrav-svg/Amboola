// Discovery (doc 3.4, 3.5): districts fill their names on the map when entered; landmarks within a radius are
// discovered and listed; a district discovery can trigger a one-line note from the partner.
import { t } from '../core/i18n.js';

export class Discovery {
  constructor(game) {
    this.g = game; this.districts = new Set(); this.landmarks = new Set(); this.lastDistrict = null; this.t = 0;
    game.save.register('discovery', { save: () => ({ d: [...this.districts], l: [...this.landmarks] }), load: s => { this.districts = new Set(s?.d || []); this.landmarks = new Set(s?.l || []); } });
  }
  update(dt) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.5;
    const g = this.g, c = g.player.char, W = g.world;
    const d = W.districtAt(c.pos.x, c.pos.z);
    if (d && d !== this.lastDistrict) {
      this.lastDistrict = d;
      const name = W.zones.districtName(d);
      if (!this.districts.has(d)) {
        this.districts.add(d);
        const zone = W.zones.zoneAt(c.pos.x, c.pos.z);
        g.hud.placeToast(W.zones.regionName(W.regionAt(c.pos.x, c.pos.z)) || t('toast.discovered'), name);
        g.events.emit('discovery:district', { id: d, name });
        void zone;
      } else if (!g.missions?.active) g.hud.placeToast('', name);
    }
    for (const m of W.markers) {
      if (this.landmarks.has(m.id)) continue;
      const r = m.model === 'marker' ? 30 : 90;
      if (Math.abs(m.x - c.pos.x) < r && Math.abs(m.z - c.pos.z) < r && Math.hypot(m.x - c.pos.x, m.z - c.pos.z) < r) {
        this.landmarks.add(m.id);
        g.hud.toast(`◆ ${t('toast.discovered')}: <b>${m.name}</b>`);
        g.events.emit('discovery:landmark', m);
      }
    }
  }
}

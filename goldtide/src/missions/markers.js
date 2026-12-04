// World-space mission markers: start rings with the lead's initial, an objective chevron, race checkpoint gates.
import * as THREE from 'three';

function letterTexture(ch, color) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1b1a17'; g.font = '800 76px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Markers {
  constructor(game) {
    this.g = game; this.items = new Map();
    this.ringGeo = new THREE.CylinderGeometry(1, 1, 1.4, 32, 1, true);
    this.chevGeo = new THREE.ConeGeometry(0.5, 0.9, 4).rotateX(Math.PI);
  }
  set(id, o) { // o: { x, y, z, kind: 'start'|'objective'|'gate', color, letter, r }
    let m = this.items.get(id);
    if (!m) {
      const group = new THREE.Group();
      const color = new THREE.Color(o.color || '#f2c14e');
      if (o.kind === 'start' || o.kind === 'gate') {
        const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
        ring.scale.set(o.r || 2, o.kind === 'gate' ? 6 : 1, o.r || 2); ring.position.y = o.kind === 'gate' ? 4 : 0.7; group.add(ring);
      }
      if (o.letter) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: letterTexture(o.letter, o.color || '#f2c14e'), depthTest: false, toneMapped: false }));
        sp.scale.set(1.4, 1.4, 1); sp.position.y = 2.6; sp.renderOrder = 20; group.add(sp);
      }
      if (o.kind === 'objective') {
        const ch = new THREE.Mesh(this.chevGeo, new THREE.MeshBasicMaterial({ color, toneMapped: false, depthTest: false, transparent: true, opacity: 0.9 }));
        ch.renderOrder = 20; ch.position.y = 2.6; group.add(ch);
      }
      this.g.scene.add(group);
      m = { group, o };
      this.items.set(id, m);
    }
    m.o = { ...m.o, ...o };
    m.group.position.set(o.x, o.y ?? this.g.world.groundAt(o.x, o.z, (o.yRef ?? 1e9)).y, o.z);
    return m;
  }
  remove(id) { const m = this.items.get(id); if (m) { this.g.scene.remove(m.group); this.items.delete(id); } }
  clear(prefix) { for (const id of [...this.items.keys()]) if (!prefix || id.startsWith(prefix)) this.remove(id); }
  frame(dt) {
    const t = this.g.simTime;
    for (const m of this.items.values()) {
      m.group.rotation.y = t * 0.8;
      const kids = m.group.children;
      for (const k of kids) if (k.isMesh && k.geometry === this.chevGeo) k.position.y = 2.4 + Math.sin(t * 3) * 0.25 + (m.o.lift || 0);
    }
  }
}

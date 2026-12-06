// Photo helpers for AMBERWILD, loaded with {"eval": "@.claude/skills/run-amberwild/zoo.js"}.
//   zoo([[key, x, z, yaw, opts], ...], cam, look, o)  hide every other animal, put these down with their AI frozen
//       opts: Dino options ({tamed: true, saddle: true, state: 'follow'}), equip: {skin, hat} set before it is built,
//             fy: height of a pteranodon above the ground
//       o: {lod: 1} the light model, {walk: .6} walk cycle at that share of top speed, {jaw: 1} open mouth,
//          {flap: .3} pteranodon wing angle
//   draw(n)   step n frames without drawing, then draw one from cam looking at look; follow with {"snap": "name"}
//   one(key, distance, height, o, opts)  a single animal on the spawn beach, seen three-quarters from the front
(() => {
  const a = amberwild;
  if (a.mode !== 'play') a.startPlay(false);
  window.zoo = (list, cam, look, opts = {}) => {
    for (const d of a.dinos.slice()) { d.root.visible = false; d.alive = false; d.loot = null; d.deadT = 1e9; d.update = () => { d.root.visible = false; }; }
    for (const [k, x, z, yaw, o] of list) {
      if (o && o.equip) Object.assign(a.S.equip, o.equip);
      const d = new a.Dino(k, x, z, Object.fromEntries(Object.entries(o || {}).filter(([q]) => q !== 'equip' && q !== 'fy')));
      d.yaw = yaw; d.y = a.hAt(x, z);
      d.update = function (dt) {
        this.root.visible = true; if (this.setLod) this.setLod(opts.lod || 0);
        if (this.sp.fly) { this.root.position.set(this.x, this.y + ((o && o.fy) || 3), this.z); this.root.rotation.set(0, this.yaw, 0); this.rig.wingL.rotation.z = opts.flap || .15; this.rig.wingR.rotation.z = -(opts.flap || .15); return; }
        this.v = opts.walk ? this.sp.spd * opts.walk : 0; if (opts.jaw) this.jawT = 1; this.animate(dt);
      };
    }
    a.player.x = cam[0]; a.player.z = cam[2] + 6; a.player.y = a.hAt(a.player.x, a.player.z);
    window.__shotCam = { cam, look };
    return list.length;
  };
  window.draw = (n = 1) => {
    const c = window.__shotCam, cam = a.camera; window.__skipRender = true; for (let i = 0; i < n; i++) a.tick(1 / 60); window.__skipRender = false;
    a.player.human.root.visible = false;
    cam.position.set(...c.cam); cam.lookAt(...c.look); cam.updateMatrixWorld();
    a.renderer.render(a.scene, cam); return 'drawn';
  };
  window.one = (k, D, hgt, o = {}, opts) => {
    const x = 10, z = 248, yaw = o.yaw ?? -.9, y = a.hAt(x, z), sp = a.SPECIES[k], cy = y + (sp.fly ? (opts && opts.fy || 3) : (sp.leg || .5) * .9);
    zoo([[k, x, z, yaw, opts]], [x + Math.sin(yaw + .9) * D, cy + hgt, z + Math.cos(yaw + .9) * D], [x + Math.sin(yaw) * sp.bl * .3, cy, z + Math.cos(yaw) * sp.bl * .3], o);
    return draw(30);
  };
})();
'ok'

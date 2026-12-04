(() => {
  const G = goldtide.game, M = G.missions, W = G.world, out = [];
  const check = (id, where, spec) => {
    if (!spec || typeof spec !== 'object' || spec.npc || spec.veh || spec.player) return;
    if (!('x' in spec) && !spec.poi && !spec.lm) return;
    let p; try { p = M.pos(spec, {}); } catch (e) { out.push(`${id} ${where}: bad spec ${JSON.stringify(spec)}`); return; }
    const st = W.standAt(p.x, p.z);
    const wet = st.wet;
    const blocked = W.colliders.resolveCircle({ x: p.x, y: st.y, z: p.z }, 0.5, 1.7);
    if (wet || blocked) {
      const f = W.findGround(p.x, p.z, 40);
      out.push(`${id} ${where} ${JSON.stringify(spec)} -> ${wet ? 'WATER' : ''}${blocked ? 'BLOCKED' : ''} nearest free ${Math.round(Math.hypot(f.x - p.x, f.z - p.z))} m at [${Math.round(f.x)}, ${Math.round(f.z)}]`);
    }
  };
  for (const d of M.defs.values()) {
    if (d.activity) continue;
    check(d.id, 'start', d.start);
    d.steps.forEach((s, i) => {
      const where = `#${i}:${s.type}`;
      for (const k of ['at', 'to']) check(d.id, where + '.' + k, s[k]);
      for (const n of s.npcs || []) if (typeof n === 'object') { check(d.id, where + ' npc ' + n.id, n.at); check(d.id, where + ' npc ' + n.id + ' goal', n.goal); }
      for (const n of s.spawn || []) check(d.id, where + ' spawn ' + n.id, n.at);
      for (const v of s.vehicles || []) if (typeof v === 'object') check(d.id, where + ' veh ' + v.id, v.at);
      for (const [nid, o] of Object.entries(s.set || {})) if (o && typeof o === 'object') { check(d.id, where + ' set ' + nid + ' goal', o.goal); check(d.id, where + ' set ' + nid + ' driveTo', o.driveTo); }
    });
  }
  return out.join('\n') || 'all positions OK';
})()

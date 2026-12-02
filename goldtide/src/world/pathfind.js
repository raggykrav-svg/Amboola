// A* over the road graph: returns [{edge, dir}] from the edge nearest `from` to the edge nearest `to`.
export function findRoute(net, fromX, fromZ, toX, toZ, filter = e => e.kind !== 'track' && e.kind !== 'runway') {
  const a = net.nearestEdge(fromX, fromZ, 120, filter), b = net.nearestEdge(toX, toZ, 160, filter);
  if (!a || !b) return null;
  if (a.edge === b.edge) return [{ edge: a.edge, dir: b.s >= a.s ? 1 : -1 }];
  const goal = b.edge;
  // start from both ends of the start edge
  const open = new Map(), came = new Map(), gScore = new Map();
  const h = n => Math.hypot(n.x - toX, n.z - toZ);
  const push = (node, gs, prev) => {
    if (gScore.has(node.id) && gScore.get(node.id) <= gs) return;
    gScore.set(node.id, gs); came.set(node.id, prev); open.set(node.id, { node, f: gs + h(node) });
  };
  push(a.edge.b, a.edge.len - a.s, { edge: a.edge, dir: 1, prev: null });
  push(a.edge.a, a.s, { edge: a.edge, dir: -1, prev: null });
  let iter = 0;
  while (open.size && iter++ < 4000) {
    let best = null;
    for (const o of open.values()) if (!best || o.f < best.f) best = o;
    open.delete(best.node.id);
    const n = best.node, gs = gScore.get(n.id);
    for (const l of n.links) {
      const e = l.edge; if (!filter(e)) continue;
      const step = { edge: e, dir: l.dir, prev: came.get(n.id) };
      if (e === goal) {
        const out = []; let s = step;
        while (s) { out.push({ edge: s.edge, dir: s.dir }); s = s.prev; }
        return out.reverse();
      }
      const other = l.dir > 0 ? e.b : e.a;
      push(other, gs + e.len * (e.kind === 'highway' ? 0.7 : e.kind === 'dirt' ? 1.6 : 1), step);
    }
  }
  return null;
}

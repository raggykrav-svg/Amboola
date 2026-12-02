# Export the Dubai .blend for GOLD TIDE. Run: blender -b dubai_city.blend --python export_dubai.py -- <outdir>
# Blender is Z-up with +Y north; the game is Y-up with +Z south: game (x, y, z) = (bx, bz, -by).
import bpy, bmesh, json, math, sys, os, collections
from mathutils import Vector, Matrix

OUT = sys.argv[sys.argv.index('--') + 1]
os.makedirs(OUT, exist_ok=True)
D = bpy.data
CHUNK = 1000.0

def wpts(o):
    return [o.matrix_world @ Vector(c) for c in o.bound_box]

def g2(v):  # blender vector -> game [x, z]
    return [round(v.x, 2), round(-v.y, 2)]

DROP = {'Roads_Carriageways', 'Roads_Sidewalks', 'Ground_Urban', 'Ground_Desert', 'Sea_ArabianGulf', 'Palm_Jumeirah_Island',
        'Marina_Channel', 'BusinessBay_Canal', 'BurjKhalifa_Water', 'Beach_Strip'}
ground = [o for o in D.objects if o.type == 'MESH' and (o.name in DROP or any(c.name == 'Ground_Sea' for c in o.users_collection))]

# ---------------------------------------------------------------- land and water outlines
def polys_of(o):
    me = o.data; out = []
    for p in me.polygons:
        out.append([g2(o.matrix_world @ me.vertices[i].co) for i in p.vertices])
    return out
land = {}
for n in ['Ground_Urban', 'Ground_Desert', 'Palm_Jumeirah_Island', 'Marina_Channel', 'BusinessBay_Canal', 'BurjKhalifa_Water', 'Beach_Strip', 'Sea_ArabianGulf']:
    o = D.objects.get(n)
    if o: land[n] = polys_of(o)
json.dump(land, open(os.path.join(OUT, 'land.json'), 'w'))

# ---------------------------------------------------------------- road centerlines from the carriageway quads
o = D.objects['Roads_Carriageways']; me = o.data
mw = o.matrix_world
V = [mw @ v.co for v in me.vertices]
edge_faces = collections.defaultdict(list)
for p in me.polygons:
    for k in range(4):
        a, b = p.vertices[k], p.vertices[(k + 1) % 4]
        edge_faces[(min(a, b), max(a, b))].append(p.index)
faces = {p.index: p for p in me.polygons}
def mat_of(p): return me.materials[p.material_index].name if me.materials else ''
# For each quad, its two "cross" edges are the shared ones (or the short ones at strip ends).
def cross_edges(p):
    es = [(p.vertices[k], p.vertices[(k + 1) % 4]) for k in range(4)]
    shared = [e for e in es if len(edge_faces[(min(e), max(e))]) > 1]
    if len(shared) >= 2: return shared[:2]
    es2 = sorted(es, key=lambda e: (V[e[0]] - V[e[1]]).length)
    if len(shared) == 1:
        s = shared[0]; opp = [e for e in es if not set(e) & set(s)]
        return [s, opp[0]] if opp else [s, es2[0]]
    return es2[:2]
seen = set(); strips = []
for p in me.polygons:
    if p.index in seen: continue
    # walk to one end of the strip
    start = p.index
    prev = None; cur = start; guard = 0
    while guard < 5000:
        guard += 1
        nxt = None
        for e in cross_edges(faces[cur]):
            for f in edge_faces[(min(e), max(e))]:
                if f != cur and f != prev: nxt = f
        if nxt is None or nxt == start: break
        prev, cur = cur, nxt
    # walk forward collecting cross-edge midpoints
    chain = [cur]; prev = None; guard = 0
    while guard < 5000:
        guard += 1
        nxt = None
        for e in cross_edges(faces[chain[-1]]):
            for f in edge_faces[(min(e), max(e))]:
                if f != chain[-1] and f != prev and f not in seen and f not in chain: nxt = f
        if nxt is None: break
        prev = chain[-1]; chain.append(nxt)
    for f in chain: seen.add(f)
    # centerline: midpoint of the leading cross edge, then each shared edge, then the trailing one
    pts = []; widths = []
    for i, f in enumerate(chain):
        ce = cross_edges(faces[f])
        if i == 0 and len(chain) > 1:
            nxt_edges = set((min(e), max(e)) for e in cross_edges(faces[chain[1]]))
            ce = sorted(ce, key=lambda e: (min(e), max(e)) in nxt_edges)
        elif i > 0:
            prev_edges = set((min(e), max(e)) for e in cross_edges(faces[chain[i - 1]]))
            ce = sorted(ce, key=lambda e: (min(e), max(e)) not in prev_edges)
        for e in (ce if i == 0 else ce[1:]):
            m = (V[e[0]] + V[e[1]]) / 2
            pts.append(g2(m)); widths.append(round((V[e[0]] - V[e[1]]).length, 2))
    strips.append({'mat': mat_of(faces[chain[0]]), 'pts': pts, 'w': widths, 'n': len(chain)})
json.dump(strips, open(os.path.join(OUT, 'roads.json'), 'w'))
print('ROADS', len(strips), 'strips from', len(me.polygons), 'quads')

# ---------------------------------------------------------------- instances: palms, street lights and other linked duplicates
inst = collections.defaultdict(list)
inst_src = {}
counts = collections.Counter(o.data.name for o in D.objects if o.type == 'MESH')
for o in D.objects:
    if o.type != 'MESH' or o in ground: continue
    if counts[o.data.name] >= 8:
        if o.name.startswith('StreetLight'):
            continue
        loc, rot, sca = o.matrix_world.decompose()
        e = rot.to_euler('XYZ')
        inst[o.data.name].append([round(loc.x, 2), round(loc.z, 2), round(-loc.y, 2), round(e.z, 4), round(sca.x, 3), round(sca.z, 3)])
        inst_src.setdefault(o.data.name, o)
json.dump({k: v for k, v in inst.items()}, open(os.path.join(OUT, 'instances.json'), 'w'))
print('INSTANCES', {k: len(v) for k, v in inst.items()})

# ---------------------------------------------------------------- colliders (oriented boxes; landmarks and metro by loose part)
def obb_of_points(pts3):
    # minimal-area rectangle by testing edge angles of the convex hull (2D), y range from z
    xs = [(p.x, p.y) for p in pts3]
    hull = convex_hull(xs)
    best = None
    for i in range(len(hull)):
        ax, ay = hull[i]; bx, by = hull[(i + 1) % len(hull)]
        ang = math.atan2(by - ay, bx - ax); c, s = math.cos(ang), math.sin(ang)
        us = [x * c + y * s for x, y in hull]; vs = [-x * s + y * c for x, y in hull]
        area = (max(us) - min(us)) * (max(vs) - min(vs))
        if best is None or area < best[0]: best = (area, ang, min(us), max(us), min(vs), max(vs))
    if best is None: return None
    _, ang, u0, u1, v0, v1 = best; c, s = math.cos(ang), math.sin(ang)
    cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
    cx, cy = cu * c - cv * s, cu * s + cv * c
    zs = [p.z for p in pts3]
    # game: x = bx, z = -by; a rotation of ang about +Z in Blender is -ang about +Y... store game yaw for a box whose hx runs along u
    return {'x': round(cx, 2), 'z': round(-cy, 2), 'hx': round((u1 - u0) / 2, 2), 'hz': round((v1 - v0) / 2, 2), 'ang': round(-ang, 4), 'y0': round(min(zs), 2), 'y1': round(max(zs), 2)}
def convex_hull(P):
    P = sorted(set(P))
    if len(P) <= 2: return P
    def cr(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in P:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(P):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]
def loose_parts(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    seen = set(); parts = []
    for v in bm.verts:
        if v.index in seen: continue
        stack = [v]; comp = []; seen.add(v.index)
        while stack:
            x = stack.pop(); comp.append(o.matrix_world @ x.co)
            for e in x.link_edges:
                w = e.other_vert(x)
                if w.index not in seen: seen.add(w.index); stack.append(w)
        parts.append(comp)
    bm.free(); return parts
cols = []; blds = []
for o in D.objects:
    if o.type != 'MESH' or o in ground or o.data.name in inst or o.name.startswith('StreetLight'): continue
    coll = o.users_collection[0].name if o.users_collection else ''
    # one box per loose part where an object is really many buildings (low-rise blocks) or an open shape (the Frame)
    split = coll in ('Landmarks', 'Infill_LowRise') or o.name.startswith('Metro_') or o.name.startswith('Landmark_') or 'Bridge' in o.name
    parts = loose_parts(o) if split else [[o.matrix_world @ v.co for v in o.data.vertices]]
    for comp in parts:
        if len(comp) < 3: continue
        b = obb_of_points(comp)
        if not b or b['hx'] < 0.3 or b['hz'] < 0.3: continue
        b['tag'] = 'viaduct' if o.name == 'Metro_Viaduct' else ('pier' if o.name == 'Metro_Piers' else ('landmark' if coll == 'Landmarks' else 'building'))
        b['name'] = o.name
        if o.name == 'Metro_Viaduct': continue  # trains run above; piers are their own object
        cols.append(b)
    c = sum(wpts(o), Vector()) / 8; dims = o.dimensions
    blds.append({'name': o.name, 'coll': coll, 'x': round(c.x, 1), 'z': round(-c.y, 1), 'h': round(max(v.z for v in wpts(o)), 1), 'w': round(dims.x, 1), 'd': round(dims.y, 1)})
json.dump(cols, open(os.path.join(OUT, 'colliders.json'), 'w'))
json.dump(blds, open(os.path.join(OUT, 'buildings.json'), 'w'))
print('COLLIDERS', len(cols), 'BUILDINGS', len(blds))

# ---------------------------------------------------------------- city meshes: apply transforms, join per (chunk, material), export
keep = [o for o in D.objects if o.type == 'MESH' and o not in ground and o.data.name not in inst and not o.name.startswith('StreetLight')]
for o in D.objects:
    if o.type != 'MESH' or o not in keep: o.select_set(False)
groups = collections.defaultdict(list)
bpy.ops.object.select_all(action='DESELECT')
for o in keep:
    c = sum(wpts(o), Vector()) / 8
    key = (int(math.floor(c.x / CHUNK)), int(math.floor(c.y / CHUNK)))
    groups[key].append(o)
scene = bpy.context.scene
newcoll = D.collections.new('EXPORT'); scene.collection.children.link(newcoll)
for key, objs in groups.items():
    copies = []
    for o in objs:
        c = o.copy(); c.data = o.data.copy(); newcoll.objects.link(c); copies.append(c)
    bpy.ops.object.select_all(action='DESELECT')
    for c in copies: c.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = 'chunk_%d_%d' % key
for o in list(scene.objects):
    if o.users_collection and o.users_collection[0] != newcoll: o.select_set(False)
bpy.ops.object.select_all(action='DESELECT')
for o in newcoll.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'city.glb'), use_selection=True, export_format='GLB', export_apply=True,
    export_texcoords=False, export_normals=True, export_materials='EXPORT', export_image_format='NONE',
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_yup=True, export_lights=False, export_cameras=False)
# props: one object per instanced mesh, at the origin
pc = D.collections.new('PROPS'); scene.collection.children.link(pc)
bpy.ops.object.select_all(action='DESELECT')
for name, src in inst_src.items():
    c = bpy.data.objects.new(name, src.data); pc.objects.link(c); c.select_set(True)
    c.scale = (1, 1, 1)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'props.glb'), use_selection=True, export_format='GLB', export_texcoords=False,
    export_materials='EXPORT', export_image_format='NONE', export_draco_mesh_compression_enable=True, export_yup=True)
print('EXPORTED', len(groups), 'chunks')

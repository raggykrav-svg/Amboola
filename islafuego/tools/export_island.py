# Export island.blend (the Isla Fuego terrain, roads, water, volcanoes and plants) for the game.
#   blender -b --disable-autoexec island.blend --python export_island.py -- <out dir>
# Writes into <out dir>:
#   terrain.bin   the 16 TERRAIN_i_j tiles as one 321 x 321 height grid (13.125 m) and its vertex colours
#   roads.glb     ROAD_*, BRIDGES and RAIL_tour_guide (Draco)
#   water.glb     the two rivers and the Sombra crater lake (the ocean is drawn by the game)
#   volcano.glb   lava flows, the lava crater lake and the smoke and steam cards
#   veg.glb       the nine VEG_* plant and rock models (one mesh each, origin at the base)
#   veg.bin       every plant the SCATTER_* geometry nodes place: kind, x, y, z, turn, scale
#   island.json   sites, spawns, volcanoes, lava lights, the sun and the tour rail as a polyline
# Blender is Z up, Y north; the game is Y up, -Z north: game (x, y, z) = blender (x, z, -y).
import bpy, bmesh, sys, os, json, math, struct
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]
os.makedirs(OUT, exist_ok=True)
D = bpy.data
scene = bpy.context.scene

def srgb(c):
    c = max(0.0, min(1.0, c))
    return 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055

def game(v):
    return [round(v.x, 3), round(v.z, 3), round(-v.y, 3)]

# ---------------------------------------------------------------- terrain grid
import numpy as np
N, SIZE, HALF = 321, 4200.0, 2100.0
STEP = SIZE / (N - 1)
H = np.full((N, N), np.nan, dtype=np.float64)        # row 0 = north edge (game -Z), column 0 = west edge
C = np.zeros((N, N, 3), dtype=np.float64)
for o in D.objects:
    if not o.name.startswith('TERRAIN_'):
        continue
    me = o.data
    ca = me.color_attributes.get('Col')
    mw = o.matrix_world
    for k, v in enumerate(me.vertices):
        p = mw @ v.co
        i = round((p.x + HALF) / STEP)
        jj = N - 1 - round((p.y + HALF) / STEP)
        H[jj, i] = p.z
        if ca:
            c = ca.data[k].color
            C[jj, i] = (srgb(c[0]), srgb(c[1]), srgb(c[2]))
print('terrain grid', N, 'x', N, 'missing', int(np.isnan(H).sum()))
H = np.nan_to_num(H, nan=-40.0)

# 2x finer grid (6.5625 m) with Catmull-Rom: the tiles sample a smooth landscape every 13 m and the roads
# were laid on that landscape, so a cubic in-between follows it much better than flat triangles
def up2(a):
    n = a.shape[0]
    out = np.zeros((2 * n - 1,) + a.shape[1:], dtype=a.dtype)
    out[0::2] = a
    p0 = np.concatenate([a[:1], a[:-2]]); p1 = a[:-1]; p2 = a[1:]; p3 = np.concatenate([a[2:], a[-1:]])
    out[1::2] = (-p0 + 9 * p1 + 9 * p2 - p3) / 16
    return out
F = up2(up2(H).T).T
NF = F.shape[0]
FSTEP = SIZE / (NF - 1)
F0 = F.copy()
print('fine grid', NF, 'step', FSTEP)

# ---------------------------------------------------------------- roads: centre lines, cut and fill, bridge decks
def rows_of(o):
    me = o.data; mw = o.matrix_world
    vs = [mw @ v.co for v in me.vertices]
    return [vs[r:r + 5] for r in range(0, len(vs) - 4, 5)]

bridge_boxes = []
bo = D.objects.get('BRIDGES')
if bo:
    bm = bmesh.new(); bm.from_mesh(bo.data); bm.verts.ensure_lookup_table()
    seen = set()
    for v in bm.verts:
        if v.index in seen: continue
        stack, comp = [v], []
        while stack:
            a = stack.pop()
            if a.index in seen: continue
            seen.add(a.index); comp.append(bo.matrix_world @ a.co)
            stack += [e.other_vert(a) for e in a.link_edges if e.other_vert(a).index not in seen]
        xs = [q.x for q in comp]; ys = [q.y for q in comp]
        if max(xs) - min(xs) > 20 or max(ys) - min(ys) > 20:     # a deck (railings are thinner pieces of the same size: merge)
            bridge_boxes.append((min(xs) - 3, max(xs) + 3, min(ys) - 3, max(ys) + 3))
    bm.free()
def on_bridge(x, y):
    return any(b[0] <= x <= b[1] and b[2] <= y <= b[3] for b in bridge_boxes)
print('bridge boxes', len(bridge_boxes))

# where a side road meets a bigger road, the two do not always meet at the same height in the file (the lookout
# road starts 8 m above the tour loop): ramp the side road's end onto the bigger road, mesh and all
RANK = {'ROAD_tour_loop': 0, 'ROAD_main': 1, 'ROAD_plaza_j1': 2}
road_objs = sorted([o for o in D.objects if o.name.startswith('ROAD_')], key=lambda o: (RANK.get(o.name, 9), o.name))
def centre(o):
    return [r[2] for r in rows_of(o)]
def height_on(o, x, y, maxd=14.0):
    best = None
    cl = centre(o)
    for k in range(len(cl) - 1):
        a, b = cl[k], cl[k + 1]
        dx, dy = b.x - a.x, b.y - a.y
        L2 = dx * dx + dy * dy
        if L2 < 1e-6 or L2 > 400: continue
        t = max(0.0, min(1.0, ((x - a.x) * dx + (y - a.y) * dy) / L2))
        d = math.hypot(x - a.x - t * dx, y - a.y - t * dy)
        if d < maxd and (best is None or d < best[0]):
            best = (d, a.z + t * (b.z - a.z))
    return best
for o in road_objs:
    rank = RANK.get(o.name, 9)
    if rank == 0: continue
    me = o.data
    nrow = len(me.vertices) // 5
    for end in (0, nrow - 1):
        c = me.vertices[end * 5 + 2].co
        hit = None
        for other in road_objs:
            if other is o or RANK.get(other.name, 9) > rank or (RANK.get(other.name, 9) == rank and other.name > o.name): continue
            h = height_on(other, c.x, c.y)
            if h and (hit is None or h[0] < hit[0]): hit = h
        if not hit: continue
        dz = hit[1] - c.z
        if abs(dz) < 0.05: continue
        ramp = max(30.0, min(200.0, abs(dz) / 0.07))
        sdist = 0.0
        order = range(nrow) if end == 0 else range(nrow - 1, -1, -1)
        prev = None
        for r in order:
            cc = me.vertices[r * 5 + 2].co
            if prev is not None: sdist += math.hypot(cc.x - prev.x, cc.y - prev.y)
            prev = cc.copy()
            if sdist > ramp: break
            w = 1 - sdist / ramp
            w = w * w * (3 - 2 * w)
            for k in range(5):
                me.vertices[r * 5 + k].co.z += dz * w
        print('ramped', o.name, 'end', end, 'by %.2f m over %.0f m onto' % (dz, ramp))
    me.update()

roads, decks = [], []
dist = np.full(F.shape, 1e9); road_h = np.zeros(F.shape)
CMAX = np.full(F.shape, 1e9); FMIN = np.full(F.shape, -1e9)
gx = -HALF + np.arange(NF) * FSTEP                  # blender x of each column
gy = HALF - np.arange(NF) * FSTEP                   # blender y of each row
for o in sorted(D.objects, key=lambda o: o.name):
    if not o.name.startswith('ROAD_'):
        continue
    rows = rows_of(o)
    line = []
    for r in rows:
        c = r[2]; hw = (r[1] - r[3]).length / 2
        line.append((c.x, c.y, c.z, hw))
    roads.append({'name': o.name[5:], 'pts': [[round(x, 2), round(z, 2), round(-y, 2)] for (x, y, z, hw) in line],
                  'w': round(sum(q[3] for q in line) / len(line) * 2, 2)})
    for k in range(len(line) - 1):
        ax, ay, az, hw = line[k]; bx, by, bz, _ = line[k + 1]
        if (ax - bx) ** 2 + (ay - by) ** 2 > 400:        # rows from another branch of the same mesh
            continue
        if on_bridge((ax + bx) / 2, (ay + by) / 2):
            # bridge span: keep the valley, and give the physics the road top as a deck
            r0, r1 = rows[k], rows[k + 1]
            for (p, q, s) in ((r0[1], r0[3], r1[1]), (r0[3], r1[3], r1[1])):
                decks.append([game(p), game(q), game(s)])
            continue
        R = 26.0
        i0 = max(0, int((min(ax, bx) - R + HALF) / FSTEP)); i1 = min(NF - 1, int((max(ax, bx) + R + HALF) / FSTEP) + 1)
        j0 = max(0, int((HALF - max(ay, by) - R) / FSTEP)); j1 = min(NF - 1, int((HALF - min(ay, by) + R) / FSTEP) + 1)
        X, Y = np.meshgrid(gx[i0:i1 + 1], gy[j0:j1 + 1])
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy or 1e-9
        t = np.clip(((X - ax) * dx + (Y - ay) * dy) / L2, 0, 1)
        d = np.hypot(X - (ax + t * dx), Y - (ay + t * dy))
        h = az + t * (bz - az)
        sub = dist[j0:j1 + 1, i0:i1 + 1]; sh = road_h[j0:j1 + 1, i0:i1 + 1]
        m = d < sub
        sub[m] = d[m]; sh[m] = h[m]
        # every road nearby limits the ground: no higher than its cut bank, no lower than its fill bank
        top = h - 0.06
        cm = np.where(d <= hw + 0.8, top, top + (d - hw - 0.8) * 0.65)      # banks no steeper than about 33 degrees
        fm = np.where(d <= hw + 0.3, top, top - (d - hw - 0.3) * 0.75)
        cs = CMAX[j0:j1 + 1, i0:i1 + 1]; fs = FMIN[j0:j1 + 1, i0:i1 + 1]
        np.minimum(cs, np.where(d < R, cm, 1e9), out=cs)
        np.maximum(fs, np.where(d < R, fm, -1e9), out=fs)
near = dist < 26.0
top = road_h - 0.06
shaped = np.clip(F, FMIN, CMAX)
clash = FMIN > CMAX                     # two roads at different heights pull the same ground: the nearer one wins
shaped = np.where(clash, np.clip(F, top - 0.75 * np.maximum(dist - 5.3, 0), top + 0.65 * np.maximum(dist - 5.8, 0)), shaped)
F = np.where(near, shaped, F)
moved = np.abs(F - F0)
print('road shaping: vertices moved', int((moved > 0.01).sum()), 'max move %.2f m' % moved.max())

# check: the road surface against the new terrain
gaps = []
def fine_h(x, y):
    fx = (x + HALF) / FSTEP; fy = (HALF - y) / FSTEP
    i = max(0, min(NF - 2, int(fx))); j = max(0, min(NF - 2, int(fy)))
    u, v = fx - i, fy - j
    h00, h10, h01, h11 = F[j, i], F[j, i + 1], F[j + 1, i], F[j + 1, i + 1]
    if u >= v:
        return h00 + (h10 - h00) * u + (h11 - h10) * v
    return h00 + (h11 - h01) * u + (h01 - h00) * v
for o in D.objects:
    if o.name.startswith('ROAD_'):
        for r in rows_of(o):
            for p in r[1:4]:
                if not on_bridge(p.x, p.y):
                    gaps.append((round(p.z - fine_h(p.x, p.y), 2), o.name, round(p.x, 1), round(p.y, 1), round(p.z, 1)))
gaps.sort(key=lambda g: g[0])
print('road top minus new terrain: min %.2f  p1 %.2f  median %.2f  max %.2f' % (gaps[0][0], gaps[len(gaps) // 100][0], gaps[len(gaps) // 2][0], gaps[-1][0]))
for g in gaps[:12]:
    print('   low road', g)

HMIN = float(F.min()) - 1.0
q = np.clip(np.round((F - HMIN) * 100), 0, 65535).astype('<u2')
cq = np.clip(np.round(C * 255), 0, 255).astype(np.uint8)
with open(os.path.join(OUT, 'terrain.bin'), 'wb') as f:
    # header: magic, fine size, coarse (colour) size, world size, west/north origin, height offset, height scale
    f.write(struct.pack('<4sIIffff', b'IFT2', NF, N, SIZE, -HALF, HMIN, 0.01))
    f.write(q.tobytes())
    f.write(cq.tobytes())
print('heights', float(F.min()), float(F.max()))
# ---------------------------------------------------------------- markers
markers = {}
for o in D.objects:
    if o.type == 'EMPTY' and o.name.split('_')[0] in ('SITE', 'SPAWN', 'VOLCANO', 'MARK'):
        e = o.matrix_world.to_euler()
        markers[o.name] = {'p': game(o.matrix_world.translation), 'yaw': round(e.z, 4)}
lights = []
for o in D.objects:
    if o.type == 'LIGHT':
        L = o.data
        lights.append({'name': o.name, 'type': L.type, 'p': game(o.matrix_world.translation),
                       'color': [round(c, 3) for c in L.color], 'energy': L.energy})

# the tour rail: the middle of the RAIL_tour_guide ribbon, in order
def ribbon_centre(o):
    me = o.data
    mw = o.matrix_world
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    pts = [mw @ v.co for v in bm.verts]
    bm.free()
    return pts
rail = D.objects.get('RAIL_tour_guide')
rail_pts = []
if rail:
    # vertices come in cross-section rows; average every row
    me = rail.data
    vs = [rail.matrix_world @ v.co for v in me.vertices]
    # find the row length from the first vertices: a new row starts where the distance jumps back
    row = 1
    while row < len(vs) and (vs[row] - vs[0]).length < 3.0:
        row += 1
    print('rail row length', row, 'rows', len(vs) / row)
    for r in range(0, len(vs) - row + 1, row):
        c = sum((vs[r + k] for k in range(row)), Vector()) / row
        rail_pts.append(game(c))

info = {
    'grid': {'n': N, 'size': SIZE, 'origin': -HALF},
    'markers': markers,
    'lights': lights,
    'rail': rail_pts,
    'roads': roads,
    'decks': decks,
    'bridges': [[round(b[0], 1), round(-b[3], 1), round(b[1], 1), round(-b[2], 1)] for b in bridge_boxes],
}
with open(os.path.join(OUT, 'island.json'), 'w') as f:
    json.dump(info, f, separators=(',', ':'))
print('markers', len(markers), 'rail points', len(rail_pts))

# ---------------------------------------------------------------- vegetation instances
dg = bpy.context.evaluated_depsgraph_get()
KINDS = ['VEG_palm', 'VEG_giant_tree', 'VEG_tree_fern', 'VEG_cycad', 'VEG_fern', 'VEG_bush', 'VEG_grass_tuft', 'VEG_rock', 'VEG_basalt_boulder']
src_bounds = {}
for k in KINDS:
    o = D.objects.get(k)
    if o:
        src_bounds[k] = o
inst = {k: [] for k in KINDS}
unknown = {}
for di in dg.object_instances:
    if not di.is_instance:
        continue
    par = di.parent.original.name if di.parent else ''
    if not par.startswith('SCATTER_'):
        continue
    ob = di.object.original if di.object else None
    name = ob.name if ob else ''
    if name not in inst:
        # mesh-data instances: match by mesh data name
        dn = di.object.data.original.name if di.object and di.object.data else ''
        match = next((k for k in KINDS if D.objects.get(k) and D.objects[k].data.name == dn), None)
        if not match:
            unknown[name + '/' + dn] = unknown.get(name + '/' + dn, 0) + 1
            continue
        name = match
    m = di.matrix_world.copy()
    loc, rot, sca = m.decompose()
    e = rot.to_euler()
    inst[name].append((loc.x, loc.y, loc.z, e.z, sca.x, e.x, e.y))
print('instances', {k: len(v) for k, v in inst.items()}, 'unknown', unknown)
with open(os.path.join(OUT, 'veg.bin'), 'wb') as f:
    f.write(struct.pack('<4sI', b'IFV1', len(KINDS)))
    for ki, k in enumerate(KINDS):
        rows = inst[k]
        f.write(struct.pack('<II', ki, len(rows)))
        for (x, y, z, yaw, s, tx, ty) in rows:
            # game coordinates: x, y(up), z(south); turn about the up axis; uniform scale
            f.write(struct.pack('<5f', x, z, -y, yaw, s))
tilt = [abs(r[5]) + abs(r[6]) for k in KINDS for r in inst[k]]
print('max tilt of any instance (rad)', max(tilt) if tilt else 0)

# ---------------------------------------------------------------- GLB helpers
def select_only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.hide_set(False); o.hide_viewport = False; o.hide_render = False
        o.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]

def export(path, objs, draco=True):
    select_only(objs)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True,
        export_yup=True, export_texcoords=True, export_normals=True, export_materials='EXPORT',
        export_vertex_color='NONE', export_cameras=False, export_lights=False, export_extras=True,
        export_draco_mesh_compression_enable=draco, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=16, export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12, export_image_format='AUTO', export_animations=False)
    print('wrote', path, os.path.getsize(path))

def objs(prefixes):
    return [o for o in D.objects if o.type == 'MESH' and any(o.name.startswith(p) for p in prefixes)]

# plant sources sit at z -2000 in the file: move them to the origin so each model's base is y 0
veg = [D.objects[k] for k in KINDS if k in D.objects]
for o in veg:
    o.location = (0, 0, 0)
    o.rotation_euler = (0, 0, 0)
    o.scale = (1, 1, 1)
bpy.context.view_layer.update()

# the scatter objects must not come along (their instances would be baked in)
for o in D.objects:
    if o.name.startswith('SCATTER_'):
        o.modifiers.clear() if hasattr(o.modifiers, 'clear') else None

export(os.path.join(OUT, 'roads.glb'), objs(['ROAD_', 'BRIDGES', 'RAIL_tour_guide']))
export(os.path.join(OUT, 'water.glb'), objs(['WATER_river', 'WATER_crater']))
export(os.path.join(OUT, 'volcano.glb'), objs(['LAVA_', 'SMOKE_']))
export(os.path.join(OUT, 'veg.glb'), veg, draco=False)
print('done')

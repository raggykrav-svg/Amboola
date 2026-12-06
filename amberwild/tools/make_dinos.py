# AMBERWILD: builds the seven dinosaurs in Blender and exports them as one GLB.
#
#   blender -b --factory-startup -noaudio --python amberwild/tools/make_dinos.py -- amberwild/assets/dinos.glb
#   (add --only raptor,rex to build some of them, --renders DIR for Cycles pictures of each one)
#
# Every dinosaur is sculpted from code: a signed-distance model (ellipsoids and round cones joined with smooth
# unions, eye sockets and nostrils carved out) is turned into a mesh with surface nets, smoothed and decimated by
# Blender, then the jaw, eyes, teeth, claws, horns, plates, feathers and wing membranes are added. Colours are painted
# per vertex (back and belly, stripes, Blender-noise mottling) and Cycles ambient occlusion is baked into them.
#
# Each one has an armature whose bones carry the names the game animates (body, neck0.., head, jaw, tail0..,
# hipL/knL/anL, armL, hipFL/knFL.., wingL/wtipL) and is skinned to it in the game's rest pose. Exported per species:
#   <key>          the skinned body (LOD 0)         <key>_lod1     the same, about a quarter of the triangles
#   raptor_saddle, trike_saddle                     saddles that fit the back (skinned to body)
#   raptor_crown, raptor_helm, trike_crown, ...     the pack hats from the shop (skinned to head)
# Vertex attributes: COLOR_0 (linear, AO included) and _MASK (r back vs belly, g the stripe pattern at full strength,
# b keep this colour, a AO), which the game uses to repaint a tamed dinosaur in a shop skin.
# Blender is Z up; everything here is written in game space (x, y up, z forward) and converted with B().
import bpy, bmesh, math, sys, os, time
import numpy as np
from mathutils import Vector, noise

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv and not argv[0].startswith('--') else 'dinos.glb'
ONLY = None
RENDERS = None
for i, a in enumerate(argv):
    if a == '--only': ONLY = argv[i + 1].split(',')
    if a == '--renders': RENDERS = argv[i + 1]
T0 = time.time()

def log(*a):
    print('[dinos %5.1fs]' % (time.time() - T0), *a, flush=True)

# ============================================================== small maths
def V(*a): return np.array(a, dtype=np.float64)
def rot_x(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rot_y(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rot_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def norm(v):
    return v / max(np.linalg.norm(v), 1e-12)
def lerp(a, b, t): return a + (b - a) * t
def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
def B(p):
    """game (x, y, z) -> Blender (x, -z, y)"""
    return (float(p[0]), float(-p[2]), float(p[1]))

def srgb2lin(c):
    c = np.asarray(c, dtype=np.float64)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def hexc(h, k=1.0):
    """0xRRGGBB (sRGB) -> linear rgb numpy, optionally scaled in sRGB"""
    r, g, b = (h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255
    return srgb2lin(np.clip(np.array([r, g, b]) * k, 0, 1))

# ============================================================== signed distances (numpy, game space)
def sd_ellipsoid(p, c, r, R=None):
    q = p - c
    if R is not None: q = q @ R          # world -> local (R columns are the local axes)
    k0 = np.linalg.norm(q / r, axis=-1)
    k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)

def sd_round_cone(p, a, b, r1, r2):
    ba = b - a; l2 = float(ba @ ba); rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1.0 / l2
    pa = p - a
    y = pa @ ba
    z = y - l2
    xv = pa * l2 - y[:, None] * ba
    x2 = np.einsum('ij,ij->i', xv, xv)
    y2 = y * y * l2
    z2 = z * z * l2
    k = np.sign(rr) * rr * rr * x2
    out = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
    c2 = np.sign(y) * a2 * y2 < k
    out = np.where(c2, np.sqrt(x2 + y2) * il2 - r1, out)
    c1 = np.sign(z) * a2 * z2 > k
    out = np.where(c1, np.sqrt(x2 + z2) * il2 - r2, out)
    return out

def sd_box(p, c, half, R=None, rad=0.0):
    q = p - c
    if R is not None: q = q @ R
    d = np.abs(q) - (half - rad)
    return np.linalg.norm(np.maximum(d, 0), axis=-1) + np.minimum(np.max(d, axis=-1), 0) - rad

def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25

def smax(a, b, k):
    return -smin(-a, -b, k)

class Prim:
    """One shape of a model: kind, parameters, the bone it moves with, its blend radius and its paint."""
    def __init__(self, kind, args, bone, k, mat='skin', op='add', grp=None):
        self.kind, self.args, self.bone, self.k, self.mat, self.op = kind, args, bone, k, mat, op
        self.grp = grp
        self.bbox = self._bbox()

    def _bbox(self):
        a = self.args
        if self.kind == 'ell':
            c, r = a[0], a[1]; m = float(np.max(r))
            return c - m, c + m
        if self.kind == 'cone':
            p0, p1, r1, r2 = a; m = max(r1, r2)
            return np.minimum(p0, p1) - m, np.maximum(p0, p1) + m
        if self.kind == 'box':
            c, h = a[0], a[1]; m = float(np.linalg.norm(h))
            return c - m, c + m
        if self.kind == 'half':            # half space y < h (in a frame) limited to a box: used for mouth cuts
            c, h = a[0], a[1]; m = float(np.linalg.norm(h))
            return c - m, c + m
        raise ValueError(self.kind)

    def sd(self, p):
        a = self.args
        if self.kind == 'ell': return sd_ellipsoid(p, a[0], a[1], a[2] if len(a) > 2 else None)
        if self.kind == 'cone': return sd_round_cone(p, a[0], a[1], a[2], a[3])
        if self.kind in ('box', 'half'): return sd_box(p, a[0], a[1], a[2] if len(a) > 2 else None, a[3] if len(a) > 3 else 0.0)

def field(prims, P):
    """Evaluate the smooth union (minus the carved shapes) of prims at points P (N,3)."""
    F = np.full(len(P), 1e3)
    for pr in prims:
        lo, hi = pr.bbox
        m = pr.k + 1e-6
        sel = np.all((P >= lo - m) & (P <= hi + m), axis=1)
        if not sel.any(): continue
        d = pr.sd(P[sel])
        if pr.op == 'add': F[sel] = smin(F[sel], d, pr.k)
        else: F[sel] = smax(F[sel], -d, pr.k)
    return F

def grid_field(prims, h, pad):
    adds = [p for p in prims if p.op == 'add']
    lo = np.min([p.bbox[0] for p in adds], axis=0) - pad
    hi = np.max([p.bbox[1] for p in adds], axis=0) + pad
    n = np.ceil((hi - lo) / h).astype(int) + 1
    F = np.full(tuple(n), 1e3, dtype=np.float32)
    xs = [lo[i] + np.arange(n[i]) * h for i in range(3)]
    for pr in prims:
        a, b = pr.bbox
        m = pr.k + 2 * h
        i0 = np.clip(np.floor((a - m - lo) / h).astype(int), 0, n - 1)
        i1 = np.clip(np.ceil((b + m - lo) / h).astype(int) + 1, 1, n)
        if np.any(i1 <= i0): continue
        gx, gy, gz = np.meshgrid(xs[0][i0[0]:i1[0]], xs[1][i0[1]:i1[1]], xs[2][i0[2]:i1[2]], indexing='ij')
        P = np.stack([gx.ravel(), gy.ravel(), gz.ravel()], axis=1)
        d = pr.sd(P).reshape(gx.shape).astype(np.float32)
        sub = F[i0[0]:i1[0], i0[1]:i1[1], i0[2]:i1[2]]
        if pr.op == 'add': F[i0[0]:i1[0], i0[1]:i1[1], i0[2]:i1[2]] = smin(sub, d, pr.k)
        else: F[i0[0]:i1[0], i0[1]:i1[1], i0[2]:i1[2]] = smax(sub, -d, pr.k)
    return F, lo

CORNERS = [(0, 0, 0), (1, 0, 0), (0, 1, 0), (1, 1, 0), (0, 0, 1), (1, 0, 1), (0, 1, 1), (1, 1, 1)]
EDGES = [(0, 1), (2, 3), (4, 5), (6, 7), (0, 2), (1, 3), (4, 6), (5, 7), (0, 4), (1, 5), (2, 6), (3, 7)]

def surface_nets(F, lo, h):
    nx, ny, nz = F.shape
    ins = F < 0
    code = np.zeros((nx - 1, ny - 1, nz - 1), dtype=np.uint8)
    for bit, (dx, dy, dz) in enumerate(CORNERS):
        code |= ins[dx:nx - 1 + dx, dy:ny - 1 + dy, dz:nz - 1 + dz].astype(np.uint8) << bit
    act = (code != 0) & (code != 255)
    cells = np.argwhere(act)
    M = len(cells)
    vid = -np.ones(act.shape, dtype=np.int64)
    vid[act] = np.arange(M)
    acc = np.zeros((M, 3)); cnt = np.zeros(M)
    ci, cj, ck = cells[:, 0], cells[:, 1], cells[:, 2]
    for a, b in EDGES:
        ca, cb = np.array(CORNERS[a]), np.array(CORNERS[b])
        fa = F[ci + ca[0], cj + ca[1], ck + ca[2]].astype(np.float64)
        fb = F[ci + cb[0], cj + cb[1], ck + cb[2]].astype(np.float64)
        s = (fa < 0) != (fb < 0)
        t = np.where(s, fa / np.where(s, fa - fb, 1), 0)
        pos = ca[None, :] + t[:, None] * (cb - ca)[None, :]
        acc[s] += pos[s]; cnt[s] += 1
    verts = lo + (cells + acc / np.maximum(cnt, 1)[:, None]) * h
    faces = []
    # x edges
    e = ins[:-1, 1:-1, 1:-1] != ins[1:, 1:-1, 1:-1]
    I, Jj, K = np.nonzero(e); Jj = Jj + 1; K = K + 1
    q = np.stack([vid[I, Jj - 1, K - 1], vid[I, Jj, K - 1], vid[I, Jj, K], vid[I, Jj - 1, K]], 1)
    flip = ~ins[I, Jj, K]
    q[flip] = q[flip][:, ::-1]; faces.append(q)
    # y edges
    e = ins[1:-1, :-1, 1:-1] != ins[1:-1, 1:, 1:-1]
    I, Jj, K = np.nonzero(e); I = I + 1; K = K + 1
    q = np.stack([vid[I - 1, Jj, K - 1], vid[I - 1, Jj, K], vid[I, Jj, K], vid[I, Jj, K - 1]], 1)
    flip = ~ins[I, Jj, K]
    q[flip] = q[flip][:, ::-1]; faces.append(q)
    # z edges
    e = ins[1:-1, 1:-1, :-1] != ins[1:-1, 1:-1, 1:]
    I, Jj, K = np.nonzero(e); I = I + 1; Jj = Jj + 1
    q = np.stack([vid[I - 1, Jj - 1, K], vid[I, Jj - 1, K], vid[I, Jj, K], vid[I - 1, Jj, K]], 1)
    flip = ~ins[I, Jj, K]
    q[flip] = q[flip][:, ::-1]; faces.append(q)
    faces = np.concatenate(faces)
    faces = faces[np.all(faces >= 0, axis=1)]
    return verts, faces

# ============================================================== Blender mesh helpers
scene = None

def reset_scene():
    global scene
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 24

def mesh_from(name, verts, faces):
    """Blender mesh object from game-space numpy verts and faces (quads or tris)."""
    me = bpy.data.meshes.new(name)
    bv = np.stack([verts[:, 0], -verts[:, 2], verts[:, 1]], 1)
    me.from_pydata(bv.tolist(), [], faces.tolist())
    me.validate(clean_customdata=False)
    # every closed piece faces outwards (Blender's Recalculate Outside), so the game can draw one side only
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    me.update()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob

def arrays_of(ob):
    me = ob.data
    n = len(me.vertices)
    co = np.zeros(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    verts = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)
    me.calc_loop_triangles()
    tri = np.zeros(len(me.loop_triangles) * 3, dtype=np.int64)
    me.loop_triangles.foreach_get('vertices', tri)
    return verts, tri.reshape(-1, 3)

def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)

def sculpt_mesh(name, prims, h, tris, smooth=2, sym=True):
    """SDF -> surface nets -> Blender smoothing and decimation -> (verts, tris) in game space"""
    F, lo = grid_field(prims, h, pad=3 * h)
    v, f = surface_nets(F, lo, h)
    ob = mesh_from(name, v, f)
    if smooth:
        m = ob.modifiers.new('smooth', 'SMOOTH'); m.factor = 0.5; m.iterations = smooth
    nf = len(f) * 2
    m = ob.modifiers.new('dec', 'DECIMATE'); m.decimate_type = 'COLLAPSE'
    m.ratio = min(1.0, tris / nf); m.use_symmetry = sym; m.symmetry_axis = 'X'
    apply_mods(ob)
    out = arrays_of(ob)
    bpy.data.objects.remove(ob)
    log('  %-14s grid %s  nets %6d quads -> %5d tris' % (name, F.shape, len(f), len(out[1])))
    return out

# small closed shapes built directly (eyes, teeth, claws, horns, feathers, plates): return (verts, tris)
def uv_sphere(c, r, seg=10, rings=7, R=None):
    vs = [(0, 1, 0)]
    for i in range(1, rings):
        t = math.pi * i / rings
        for j in range(seg):
            a = 2 * math.pi * j / seg
            vs.append((math.sin(t) * math.cos(a), math.cos(t), math.sin(t) * math.sin(a)))
    vs.append((0, -1, 0))
    vs = np.array(vs) * r
    if R is not None: vs = vs @ R.T
    vs = vs + c
    tris = []
    for j in range(seg):
        tris.append((0, 1 + (j + 1) % seg, 1 + j))
    for i in range(rings - 2):
        for j in range(seg):
            a = 1 + i * seg + j; b = 1 + i * seg + (j + 1) % seg
            c2 = a + seg; d = b + seg
            tris += [(a, b, d), (a, d, c2)]
    last = len(vs) - 1; base = 1 + (rings - 2) * seg
    for j in range(seg):
        tris.append((last, base + j, base + (j + 1) % seg))
    return vs, np.array(tris)

def cone_mesh(base, tip, r, seg=6, flat=1.0, up=None):
    """A closed cone from a disc at base (radius r) to a point at tip; flat squashes it across `up`."""
    ax = norm(tip - base)
    if up is None: up = V(0, 1, 0) if abs(ax[1]) < 0.9 else V(1, 0, 0)
    u = norm(np.cross(ax, up)); w = np.cross(u, ax)
    vs = [base + (u * math.cos(2 * math.pi * j / seg) + w * flat * math.sin(2 * math.pi * j / seg)) * r for j in range(seg)]
    vs = np.array(vs + [tip, base])
    tris = [(j, (j + 1) % seg, seg) for j in range(seg)] + [((j + 1) % seg, j, seg + 1) for j in range(seg)]
    return vs, np.array(tris)

def curved_cone(pts, radii, seg=6, flat=1.0, up=None):
    """A horn or claw: rings along a polyline of points, closed with a tip."""
    pts = [np.asarray(p, dtype=np.float64) for p in pts]
    n = len(pts)
    vs, tris = [], []
    upv = V(0, 1, 0) if up is None else up
    for i in range(n - 1):
        ax = norm(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
        u = norm(np.cross(ax, upv if abs(ax @ upv) < 0.95 else V(1, 0, 0))); w = np.cross(u, ax)
        for j in range(seg):
            a = 2 * math.pi * j / seg
            vs.append(pts[i] + (u * math.cos(a) + w * flat * math.sin(a)) * radii[i])
    vs.append(pts[-1]); vs.append(pts[0])
    tip, cap = len(vs) - 2, len(vs) - 1
    for i in range(n - 2):
        for j in range(seg):
            a = i * seg + j; b = i * seg + (j + 1) % seg
            tris += [(a, b, b + seg), (a, b + seg, a + seg)]
    base = (n - 2) * seg
    for j in range(seg):
        tris.append((base + j, base + (j + 1) % seg, tip))
        tris.append(((j + 1) % seg, j, cap))
    return np.array(vs), np.array(tris)

FEATHER = [(0.0, 0.0), (0.25, 0.75), (0.55, 1.0), (0.85, 0.6), (1.0, 0.0)]
LEAF = [(0.0, 0.15), (0.2, 0.8), (0.45, 1.0), (0.75, 0.7), (1.0, 0.0)]
PLATE = [(0.0, 0.62), (0.18, 0.95), (0.42, 1.0), (0.66, 0.82), (0.86, 0.45), (1.0, 0.0)]

def blade(root, direction, side, length, width, thick=0.01, bend=0.0, down=None, prof=FEATHER, taper=0.0):
    """A thin closed feather, leaf or plate: an outline along direction, wide along side, bent by `bend`."""
    d = norm(direction); s = norm(side - d * (side @ d)); n = np.cross(d, s)
    if down is not None and n @ down > 0: n = -n
    top, bot = [], []
    for t, wv in prof:
        c = root + d * length * t + n * bend * length * t * t
        th = thick * (1 - taper * t)
        top.append([c + s * width * wv * 0.5 + n * th, c - s * width * wv * 0.5 + n * th])
        bot.append([c + s * width * wv * 0.5 - n * th, c - s * width * wv * 0.5 - n * th])
    vs = []
    for i in range(len(prof)):
        vs += [top[i][0], top[i][1], bot[i][0], bot[i][1]]
    tris = []
    for i in range(len(prof) - 1):
        a = i * 4; b = a + 4
        tris += [(a, b, b + 1), (a, b + 1, a + 1)]           # top
        tris += [(a + 2, b + 3, b + 2), (a + 2, a + 3, b + 3)]  # bottom
        tris += [(a, a + 2, b + 2), (a, b + 2, b)]            # side +s
        tris += [(a + 1, b + 1, b + 3), (a + 1, b + 3, a + 3)]  # side -s
    tris += [(0, 1, 3), (0, 3, 2)]
    return np.array(vs), np.array(tris)

# ============================================================== the rig (the game's rest pose)
class Rig:
    def __init__(self):
        self.j = {}       # name -> dict(parent, p (world), R (world), rx)
        self.order = []

    def add(self, name, parent, local, rx=0.0):
        if parent is None:
            p = V(*local); R = rot_x(rx)
        else:
            pj = self.j[parent]
            p = pj['p'] + pj['R'] @ V(*local); R = pj['R'] @ rot_x(rx)
        self.j[name] = dict(parent=parent, p=p, R=R, rx=rx)
        self.order.append(name)
        return name

    def P(self, name, x, y, z):
        jj = self.j[name]
        return jj['p'] + jj['R'] @ V(x, y, z)

    def D(self, name, x, y, z):
        return self.j[name]['R'] @ V(x, y, z)

def game_rig(sp, tweak=None):
    """The joints exactly where the game's procedural dinosaur puts them (dinoProto), with optional changes."""
    tw = tweak or {}
    r = Rig()
    br, bl, leg, lr = sp['br'], sp['bl'], sp.get('leg', 0), sp.get('legR', 0)
    biped, fly = sp.get('biped'), sp.get('fly')
    hipY = 0 if fly else (.964 * leg + lr * .4 + br * .3 if biped else .975 * leg + br * .35)
    hipY = tw.get('hipY', hipY)
    r.add('body', None, (0, hipY, 0))
    ns, nL = sp['ns'], sp['nl'] / sp['ns']
    par = 'body'
    for i in range(ns):
        loc = tw.get('neck0', (0, br * (.32 if biped else .1), bl * .4)) if i == 0 else (0, 0, nL)
        par = r.add('neck%d' % i, par, loc, tw.get('nrx', [-sp['nUp'] / ns] * ns)[i])
    r.add('head', par, (0, 0, nL), tw.get('hrx', sp['nUp'] * .85))
    hl, hr = sp['hl'], sp['hr']
    if not fly: r.add('jaw', 'head', tw.get('jaw', (0, -hr * .32, hl * .12)), 0)
    ts, tL = sp['ts'], sp['tl'] / sp['ts']
    par = 'body'
    for i in range(ts):
        loc = tw.get('tail0', (0, br * .08, -bl * .4)) if i == 0 else (0, 0, -tL)
        rx = tw.get('trx', [(.1 if biped else -.22)] + [0] * (ts - 1))[i]
        par = r.add('tail%d' % i, par, loc, rx)
    if biped:
        for s, n in ((1, 'L'), (-1, 'R')):
            r.add('hip' + n, 'body', (s * br * .62, -br * .28, -bl * .04), -.55)
            r.add('kn' + n, 'hip' + n, (0, -leg * .42, 0), 1.15)
            r.add('an' + n, 'kn' + n, (0, -leg * .4, 0), -1)
            if sp.get('arm'): r.add('arm' + n, 'body', (s * br * .6, -br * .3, bl * .34), -.6)
    elif not fly:
        for fz, f in ((bl * .3, 'F'), (-bl * .3, 'B')):
            for s, n in ((1, 'L'), (-1, 'R')):
                lf = tw.get('leg' + f, leg)
                r.add('hip' + f + n, 'body', (s * br * .62, tw.get('hy' + f, -br * .32), tw.get('hz' + f, fz)), .1 if f == 'F' else -.2)
                r.add('kn' + f + n, 'hip' + f + n, (0, -lf * .5, 0), -.18 if f == 'F' else .32)
    if fly:
        W = sp['wing']
        for s, n in ((1, 'L'), (-1, 'R')):
            r.add('wing' + n, 'body', (s * br * .6, br * .3, bl * .1), 0)
            r.add('wtip' + n, 'wing' + n, (s * W * .42, 0, bl * .12), 0)
    return r

# ============================================================== the species (same numbers as the game's SPECIES)
SPECIES = {
    'compy': dict(biped=1, bl=.5, br=.13, nl=.3, ns=2, nUp=.9, hl=.2, hr=.07, tl=.8, ts=4, leg=.4, legR=.04, arm=.12, col=0x6f9a4a, belly=0xdcd8a4, stripe=.25),
    'raptor': dict(biped=1, bl=1.7, br=.47, nl=.95, ns=3, nUp=.8, hl=.78, hr=.21, tl=3, ts=5, leg=1.38, legR=.125, arm=.52, col=0x8a5f38, belly=0xdccba0, stripe=.3),
    'trike': dict(bl=3.2, br=1, nl=.6, ns=1, nUp=.1, hl=1.5, hr=.5, tl=2.6, ts=4, leg=1.4, legR=.28, col=0x8f7d5c, belly=0xcdbb8c, stripe=0),
    'stego': dict(bl=3.4, br=.95, nl=.9, ns=2, nUp=-.25, hl=.6, hr=.2, tl=3.2, ts=5, leg=1.25, legR=.26, col=0x5f7a4a, belly=0xb9b98a, stripe=.18),
    'bronto': dict(bl=7, br=2.1, nl=8.5, ns=6, nUp=1.0, hl=1.3, hr=.45, tl=9, ts=7, leg=4.3, legR=.7, col=0x7d8a8f, belly=0xc3cbbc, stripe=.12),
    'ptero': dict(fly=1, bl=.9, br=.22, nl=.5, ns=2, nUp=.3, hl=.95, hr=.12, tl=.3, ts=1, wing=3.3, col=0xb89a7a, belly=0xe8dcc0, stripe=0),
    'rex': dict(biped=1, bl=4.4, br=1.25, nl=1.6, ns=2, nUp=.55, hl=1.9, hr=.6, tl=6, ts=6, leg=3.4, legR=.42, arm=.55, col=0x4c4338, belly=0xac9b78, stripe=.22),
}

# ============================================================== a model being built
class Model:
    def __init__(self, key, rig, h, tris, lod1=0.28):
        self.key, self.sp, self.rig, self.h, self.tris, self.lod1 = key, SPECIES[key], rig, h, tris, lod1
        self.body, self.jaw, self.parts, self.extras = [], [], [], {}
        self.mouth = None          # (frame fn, y of the mouth line) for colouring the inside of the mouth
        self.pal = {}
        self.spine = []            # points along the back for stripes

    def E(self, c, r, bone, k, mat='skin', R=None, op='add', jaw=False):
        (self.jaw if jaw else self.body).append(Prim('ell', (np.asarray(c, float), np.asarray(r, float)) + ((R,) if R is not None else ()), bone, k, mat, op))

    def C(self, a, b, r1, r2, bone, k, mat='skin', op='add', jaw=False):
        a, b = np.asarray(a, float), np.asarray(b, float)
        if r2 > r1:            # the round cone is cheaper one way round
            a, b, r1, r2 = b, a, r2, r1
        (self.jaw if jaw else self.body).append(Prim('cone', (a, b, r1, r2), bone, k, mat, op))

    def X(self, c, half, bone, k, R=None, rad=0.0, mat='skin', op='add', jaw=False):
        (self.jaw if jaw else self.body).append(Prim('box', (np.asarray(c, float), np.asarray(half, float), R, rad), bone, k, mat, op))

    def part(self, vt, bone, mat, w=None):
        self.parts.append((vt[0], vt[1], bone, mat, w))

    def chain(self, pts, radii, bones, k, mat='skin', sub=1):
        for i in range(len(pts) - 1):
            for j in range(sub):
                t0, t1 = j / sub, (j + 1) / sub
                # radius along a smooth (Catmull-Rom) curve through the given radii
                def rad(t):
                    r = radii; n = len(r)
                    p0, p1, p2, p3 = r[max(i - 1, 0)], r[i], r[i + 1], r[min(i + 2, n - 1)]
                    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)
                self.C(lerp(pts[i], pts[i + 1], t0), lerp(pts[i], pts[i + 1], t1), max(rad(t0), 1e-3), max(rad(t1), 1e-3), bones[i], k, mat)

    # where the surface is: a point on the body along a ray (game space), by bisection on the SDF
    def hit(self, start, direction, maxd, prims=None):
        prims = prims or self.body
        d = norm(np.asarray(direction, float))
        ts = np.linspace(0, maxd, 200)
        f = field(prims, start + ts[:, None] * d)
        inside = np.nonzero(f < 0)[0]
        if not len(inside): return None
        i = inside[0]
        a, b = ts[max(i - 1, 0)], ts[i]
        for _ in range(30):
            mid = (a + b) / 2
            if field(prims, (start + mid * d)[None])[0] < 0: b = mid
            else: a = mid
        return start + b * d


def label(prims, verts, bone_index):
    """Weights per bone (softmin over the shapes' distances) and the paint of the closest shape."""
    adds = [p for p in prims if p.op == 'add']
    D = np.stack([p.sd(verts) for p in adds], 1)
    dmin = D.min(1, keepdims=True)
    tau = np.array([max(p.k * 0.45, 1e-3) for p in adds])
    E = np.exp(-np.clip((D - dmin) / tau, 0, 50))
    W = np.zeros((len(verts), len(bone_index)))
    for j, p in enumerate(adds):
        W[:, bone_index[p.bone]] += E[:, j]
    W /= W.sum(1, keepdims=True)
    mats = np.array([adds[j].mat for j in D.argmin(1)], dtype=object)
    return W, mats


def smooth_weights(W, tris, iters=3, keep=None):
    n = len(W)
    a = np.concatenate([tris[:, 0], tris[:, 1], tris[:, 2], tris[:, 1], tris[:, 2], tris[:, 0]])
    b = np.concatenate([tris[:, 1], tris[:, 2], tris[:, 0], tris[:, 0], tris[:, 1], tris[:, 2]])
    deg = np.bincount(a, minlength=n).astype(float)
    for _ in range(iters):
        acc = np.zeros_like(W)
        np.add.at(acc, a, W[b])
        Wn = 0.5 * W + 0.5 * acc / np.maximum(deg, 1)[:, None]
        if keep is not None: Wn[keep] = W[keep]
        W = Wn
    return W / W.sum(1, keepdims=True)


def vertex_normals(V_, T_):
    fn = np.cross(V_[T_[:, 1]] - V_[T_[:, 0]], V_[T_[:, 2]] - V_[T_[:, 0]])
    N = np.zeros_like(V_)
    for k in range(3): np.add.at(N, T_[:, k], fn)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def bnoise(P, scale, octaves=1):
    """Blender's Perlin noise at points (game space), -1..1"""
    out = np.empty(len(P))
    for i, p in enumerate(P):
        out[i] = noise.noise(Vector((p[0] * scale + 11.3, p[1] * scale + 3.7, p[2] * scale + 7.1)), noise_basis='PERLIN_ORIGINAL') if octaves == 1 else \
            noise.fractal(Vector((p[0] * scale + 11.3, p[1] * scale + 3.7, p[2] * scale + 7.1)), 0.6, 2.0, octaves, noise_basis='PERLIN_ORIGINAL')
    return out


def spine_coord(P, pts):
    """Arc length along a polyline (the back) of the closest point, and the distance to it."""
    pts = np.asarray(pts)
    best = np.full(len(P), 1e9); u = np.zeros(len(P)); acc = 0.0
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]; ab = b - a; L = np.linalg.norm(ab)
        t = np.clip(((P - a) @ ab) / (L * L), 0, 1)
        d = np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
        m = d < best
        best[m] = d[m]; u[m] = acc + t[m] * L
        acc += L
    return u, best

# ============================================================== paint
FIXED = {
    'claw': 0x2a2420, 'nail': 0x3b3128, 'tooth': 0xece4cf, 'beak': 0x3a332e, 'horn': 0xe6dcc4, 'mouth': 0x7a2e2e,
    'tongue': 0xb0524e, 'f_dark': 0x2e2a26, 'f_red': 0xc0392b, 'f_orange': 0xe8a020, 'brow': 0x2a2420,
    'plate': 0xb5653a, 'crest': 0xc2552d, 'pbeak': 0xd8b070, 'membrane': 0xc9a882, 'eye': 0xf2c230,
    'leather': 0x6a4426, 'blanket': 0xb03a2a, 'strap': 0x3c2818, 'leaf_a': 0x5fa043, 'leaf_b': 0x9bd05a, 'bone': 0xece4cf,
    'buckle': 0xc9a24a,
}
SKINLIKE = ('skin', 'jskin', 'frill', 'wingarm')

def paint(m, V_, N_, mats, cols):
    """Linear vertex colours and the repaint mask (r back vs belly, g stripe pattern, b keep this colour, a AO filled in later)."""
    sp = m.sp; br = sp['br']
    n = len(V_)
    back, belly = hexc(sp['col']), hexc(sp['belly'])
    C = np.zeros((n, 3)); M = np.zeros((n, 4))
    skin = np.isin(mats, SKINLIKE)
    ny = N_[:, 1]
    u, dist = spine_coord(V_, m.spine)
    # back vs belly: by the normal, and a little by the height above the line of the back
    dors = smoothstep(-0.55, 0.4, ny + 0.15)
    # stripes across the back and flanks (as in the game: about one every (br + .25) * 1.15)
    f = 5.5 / (br + 0.25)
    wob = bnoise(V_, 1.2 / (br + 0.2))
    amt = sp.get('stripe', 0) * m.pal.get('stripe_amt', 2.4)
    st_raw = smoothstep(0.3, 0.75, 0.5 + 0.5 * np.sin(u * f + wob * 2.2)) * smoothstep(-0.25, 0.45, ny)
    st = st_raw * min(1.0, amt)
    mott = bnoise(V_, 3.2 / (br + 0.15), 3)
    fine = bnoise(V_, 14.0 / (br + 0.15))
    c = belly[None] + (back - belly)[None] * dors[:, None]
    dark = back * m.pal.get('stripe_k', 0.42)
    c = c * (1 - st[:, None]) + dark[None] * st[:, None]
    c = c * (1 + m.pal.get('mott', 0.12) * mott + 0.06 * fine)[:, None]
    # a darker line along the top of the back
    ridge = smoothstep(0.55, 0.95, ny) * smoothstep(br * 0.9, br * 0.2, dist) * m.pal.get('ridge', 0.25)
    c = c * (1 - ridge[:, None] * 0.5)
    C[skin] = c[skin]
    M[skin, 0] = dors[skin]; M[skin, 1] = st_raw[skin]      # the stripe pattern at full strength, for the shop skins
    # everything that is not skin keeps its own colour (claws, teeth, horns, feathers, membranes...)
    for i in np.nonzero(~skin)[0]:
        if cols[i] is not None: C[i] = cols[i]
        else: C[i] = hexc(FIXED.get(mats[i], 0xff00ff))
        M[i, 2] = 1.0
    # species details (mouth, eye rings, frills, beak tips...)
    for fn in m.extras.get('skinfx', []):
        fn(V_, N_, mats, C, M)
    return C, M

def eye_cols(verts, c, look, iris, pupil_w=0.55):
    out = []
    for v in verts:
        d = norm(v - c)
        a = d @ look
        if a > 0.93: out.append(hexc(0x0c0a08))
        elif a > pupil_w: out.append(hexc(iris) * (0.75 + 0.25 * (a - pupil_w) / (0.93 - pupil_w)))
        elif a > 0.35: out.append(hexc(iris) * 0.45)
        else: out.append(hexc(0x1a1410))
    return np.array(out)

def grad_cols(verts, base, tip, c0, c1):
    ax = tip - base; L2 = ax @ ax
    t = np.clip(((verts - base) @ ax) / L2, 0, 1)
    return hexc(c0)[None] * (1 - t[:, None]) + hexc(c1)[None] * t[:, None]

# ============================================================== Blender: bake, rig, export
def bake_ao(ob, dist):
    me = ob.data
    for o in scene.objects: o.hide_render = o is not ob
    if not scene.world: scene.world = bpy.data.worlds.new('W')
    scene.world.light_settings.distance = dist
    aoa = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
    me.color_attributes.active_color = aoa
    mat = bpy.data.materials.new(ob.name + '_bake'); mat.use_nodes = True
    me.materials.append(mat)
    for o in scene.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    scene.render.bake.target = 'VERTEX_COLORS'
    scene.cycles.bake_type = 'AO'
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    a = np.zeros(len(me.vertices) * 4); aoa.data.foreach_get('color', a)
    me.color_attributes.remove(me.color_attributes['AO'])
    me.materials.clear()
    for o in scene.objects: o.hide_render = False
    return a.reshape(-1, 4)[:, 0]

def set_colors(me, C, M):
    n = len(me.vertices)
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.concatenate([C, np.ones((n, 1))], 1).ravel())
    ma = me.attributes.new('_MASK', 'FLOAT_COLOR', 'POINT')
    ma.data.foreach_set('color', M.ravel())
    me.color_attributes.active_color = ca
    me.color_attributes.render_color_index = me.color_attributes.active_color_index

def make_armature(m):
    rig = m.rig
    arm = bpy.data.armatures.new('RIG_' + m.key)
    ob = bpy.data.objects.new('RIG_' + m.key, arm)
    scene.collection.objects.link(ob)
    for o in scene.objects: o.select_set(False)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    size = m.sp['br'] * 0.5
    for name in rig.order:
        jj = rig.j[name]
        eb = arm.edit_bones.new(name)
        kids = [c for c in rig.order if rig.j[c]['parent'] == name and np.linalg.norm(rig.j[c]['p'] - jj['p']) > 1e-3]
        tail = rig.j[kids[0]]['p'] if kids and name not in ('body',) else jj['p'] + jj['R'] @ V(0, -size if name.startswith(('hip', 'kn', 'an', 'arm')) else 0, 0 if name.startswith(('hip', 'kn', 'an', 'arm')) else (-size if name.startswith('tail') else size))
        if name == 'body': tail = jj['p'] + V(0, 0, size)
        if name.startswith(('wing', 'wtip')): tail = jj['p'] + V(np.sign(jj['p'][0]) * size, 0, 0)
        eb.head = B(jj['p']); eb.tail = B(tail)
        if jj['parent']: eb.parent = arm.edit_bones[jj['parent']]
    bpy.ops.object.mode_set(mode='OBJECT')
    # the rest pose angle the game's animation adds to each joint (baked into this bind pose)
    ob['rest_rx'] = ','.join('%s:%.4f' % (n, rig.j[n]['rx']) for n in rig.order)
    # the joints in game space (name, parent, position at rest) so the game can rebuild the same hierarchy
    ob['joints'] = ';'.join('%s:%s:%.4f,%.4f,%.4f' % ((n, rig.j[n]['parent'] or '') + tuple(rig.j[n]['p'])) for n in rig.order)
    return ob

def skin_to(ob, arm_ob, W, bones):
    top = np.argsort(-W, axis=1)[:, :4]
    for bi, b in enumerate(bones):
        ob.vertex_groups.new(name=b)
    rows = np.arange(len(W))[:, None]
    Wt = W[rows, top]
    Wt = Wt / Wt.sum(1, keepdims=True)
    for k in range(4):
        for bi in range(len(bones)):
            sel = np.nonzero((top[:, k] == bi) & (Wt[:, k] > 0.004))[0]
            if len(sel) == 0: continue
            vg = ob.vertex_groups[bi]
            for w in np.unique(np.round(Wt[sel, k], 3)):
                idx = sel[np.round(Wt[sel, k], 3) == w]
                vg.add(idx.tolist(), float(w), 'REPLACE')
    mod = ob.modifiers.new('arm', 'ARMATURE'); mod.object = arm_ob
    ob.parent = arm_ob

def finish_mesh(name, V_, T_, C, M, W, bones, arm_ob, ao_dist, ao_floor=0.38, ao_k=1.0, smooth=True):
    ob = mesh_from(name, V_, T_)
    me = ob.data
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    set_colors(me, C, M)
    ao = bake_ao(ob, ao_dist) if ao_dist else np.ones(len(V_))
    ao = np.maximum(ao_floor, 1 - (1 - ao) * ao_k)
    C2 = C * ao[:, None]
    M2 = M.copy(); M2[:, 3] = ao
    me.color_attributes['Col'].data.foreach_set('color', np.concatenate([C2, np.ones((len(V_), 1))], 1).ravel())
    me.attributes['_MASK'].data.foreach_set('color', M2.ravel())
    skin_to(ob, arm_ob, W, bones)
    return ob

def lod_copy(ob, name, ratio):
    me = ob.data.copy(); me.name = name
    o2 = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o2)
    for vg in ob.vertex_groups: o2.vertex_groups.new(name=vg.name)
    m = o2.modifiers.new('dec', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = ratio
    m.use_symmetry = True; m.symmetry_axis = 'X'
    apply_mods(o2)
    o2.data.validate(clean_customdata=False)
    o2.data.color_attributes.active_color = o2.data.color_attributes['Col']
    o2.data.color_attributes.render_color_index = o2.data.color_attributes.active_color_index
    mod = o2.modifiers.new('arm', 'ARMATURE'); mod.object = ob.parent
    o2.parent = ob.parent
    return o2

def build(m):
    """Sculpt, label, paint, bake and rig one dinosaur; returns the Blender objects."""
    bones = m.rig.order
    bi = {b: i for i, b in enumerate(bones)}
    Vs, Ts, Ws, mats, cols = [], [], [], [], []
    off = 0
    def add(v, t, w, mt, cl):
        nonlocal off
        Vs.append(v); Ts.append(t + off); Ws.append(w); mats.extend(mt); cols.extend(cl); off += len(v)
    part_tris = sum(len(p[1]) for p in m.parts)
    jaw_tris = int(m.tris * 0.07) if m.jaw else 0
    v, t = sculpt_mesh(m.key + '_body', m.body, m.h, max(800, m.tris - part_tris - jaw_tris))
    w, mt = label(m.body, v, bi)
    w = smooth_weights(w, t, 2)
    add(v, t, w, list(mt), [None] * len(v))
    if m.jaw:
        v, t = sculpt_mesh(m.key + '_jaw', m.jaw, m.h * 0.8, jaw_tris)
        w = np.zeros((len(v), len(bones))); w[:, bi['jaw']] = 1
        _, mt = label(m.jaw, v, bi)
        add(v, t, w, list(mt), [None] * len(v))
    for v, t, bone, mt, wp in m.parts:
        if wp is None:
            w = np.zeros((len(v), len(bones))); w[:, bi[bone]] = 1
        else:
            w = np.zeros((len(v), len(bones)))
            for b, arr in wp.items(): w[:, bi[b]] = arr
            w /= w.sum(1, keepdims=True)
        if isinstance(mt, tuple):        # (mat, colours per vertex)
            add(v, t, w, [mt[0]] * len(v), list(mt[1]))
        else:
            add(v, t, w, [mt] * len(v), [None] * len(v))
    V_ = np.concatenate(Vs); T_ = np.concatenate(Ts); W = np.concatenate(Ws)
    mats = np.array(mats, dtype=object)
    N_ = vertex_normals(V_, T_)
    C, M = paint(m, V_, N_, mats, cols)
    arm_ob = make_armature(m)
    ob = finish_mesh(m.key, V_, T_, C, M, W, bones, arm_ob, ao_dist=m.sp['br'] * 1.6)
    lod = lod_copy(ob, m.key + '_lod1', m.lod1)
    out = [arm_ob, ob, lod]
    # accessories: saddles and hats, skinned to the same rig
    for name, (v, t, bone, mt, cl) in m.extras.get('acc', {}).items():
        w = np.zeros((len(v), len(bones))); w[:, bi[bone]] = 1
        mts = np.array(mt if isinstance(mt, list) else [mt] * len(v), dtype=object)
        cl2 = cl if cl is not None else [None] * len(v)
        C2 = np.array([cl2[i] if cl2[i] is not None else hexc(FIXED[mts[i]]) for i in range(len(v))])
        M2 = np.zeros((len(v), 4)); M2[:, 2] = 1
        out.append(finish_mesh(m.key + '_' + name, v, t, C2, M2, w, bones, arm_ob, ao_dist=m.sp['br'] * 0.8, ao_floor=0.5))
    if 'seat_y' in m.extras: arm_ob['seat_y'] = round(m.extras['seat_y'], 4)
    log('  %-8s %5d verts %5d tris, lod1 %5d tris' % (m.key, len(V_), len(T_), len(lod.data.polygons)))
    return out

# ============================================================== shared pieces
UP = V(0, 1, 0)

def claw(base, d, L, r, down=None, curl=0.55, seg=5):
    """A curved claw from base along direction d, hooking down."""
    down = UP * -1 if down is None else down
    d = norm(d)
    pts = [base, base + d * L * 0.4 + down * L * 0.04 * curl, base + d * L * 0.72 + down * L * 0.2 * curl, base + d * L * 0.9 + down * L * 0.55 * curl]
    return curved_cone(pts, [r, r * 0.72, r * 0.4], seg=seg, flat=0.8)

def eye(m, H, c, r, look, iris):
    ev, et = uv_sphere(c, r, seg=12, rings=8)
    m.part((ev, et), H, ('eye', eye_cols(ev, c, look, iris)))

def local_in(rig, name, pts):
    jj = rig.j[name]
    return (pts - jj['p']) @ jj['R']

def bone_at(m, p):
    bi = {b: i for i, b in enumerate(m.rig.order)}
    w, _ = label(m.body, np.asarray(p, float)[None], bi)
    return m.rig.order[int(np.argmax(w[0]))]

def mouth_fx(m, H, ym, z0, z1):
    rig = m.rig
    def fx(V_, N_, mats, C, M):
        loc = local_in(rig, H, V_); nl = N_ @ rig.j[H]['R']
        hr = m.sp['hr']
        inm = (loc[:, 2] > z0) & (loc[:, 2] < z1)
        up = (mats == 'skin') & inm & (loc[:, 1] < ym + 0.08 * hr) & (nl[:, 1] < -0.45)
        lo = (mats == 'jskin') & inm & (loc[:, 1] > ym - 0.08 * hr) & (nl[:, 1] > 0.45)
        C[up] = hexc(0x5e2424); C[lo] = hexc(0x8e3a3a)
        M[up | lo, 2] = 1
    return fx

def eye_ring_fx(m, centres, r, k=0.55):
    def fx(V_, N_, mats, C, M):
        for c in centres:
            d = np.linalg.norm(V_ - c, axis=1)
            sel = np.isin(mats, ('skin',)) & (d < r * 2.2)
            f = smoothstep(r * 2.2, r * 1.15, d[sel])
            C[sel] *= (1 - f * (1 - k))[:, None]
    return fx

# ============================================================== theropods: compy, raptor, rex
def theropod(key):
    sp = SPECIES[key]
    br, bl, hl, hr, leg, lr, a = sp['br'], sp['bl'], sp['hl'], sp['hr'], sp['leg'], sp['legR'], sp['arm']
    ns, ts = sp['ns'], sp['ts']; tL = sp['tl'] / ts
    rex, raptor, compy = key == 'rex', key == 'raptor', key == 'compy'
    rig = game_rig(sp)
    m = Model(key, rig, h={'compy': .0055, 'raptor': .016, 'rex': .034}[key], tris={'compy': 2600, 'raptor': 9000, 'rex': 13000}[key])
    J = lambda n: rig.j[n]['p']
    P = rig.P
    RH = rig.j['head']['R']
    kb = br * 0.5
    deep = 1.12 if rex else 1.0
    # --- torso: barrel, deep chest, hips, belly
    m.E(P('body', 0, 0, .02 * bl), (br * .9, br * .95 * deep, bl * .5), 'body', kb)
    m.E(P('body', 0, -.06 * br, .28 * bl), (br * .78, br * .98 * deep, bl * .27), 'body', kb)
    m.E(P('body', 0, .12 * br, -.3 * bl), (br * .72, br * .78, bl * .28), 'body', kb)
    m.E(P('body', 0, -.32 * br * deep, .06 * bl), (br * .66, br * .6 * deep, bl * .33), 'body', kb)
    # --- neck
    npts = [J('neck%d' % i) for i in range(ns)] + [J('head')]
    r0 = br * (.5 if raptor else .52 if compy else .6)
    r1 = hr * (.78 if raptor else .82 if compy else 1.05)
    nr = [lerp(r0, r1, (i / ns) ** 0.7) for i in range(ns + 1)]
    m.chain(npts, nr, ['neck%d' % i for i in range(ns)], br * .3)
    m.E(P('neck0', 0, -.04 * br, .02 * bl), (r0 * 1.2, r0 * 1.3, r0 * 1.45), 'neck0', br * .45)
    if rex: m.E(P('neck1', 0, -.15 * hr, -.1 * sp['nl']), (r1 * 1.05, r1 * 1.15, sp['nl'] * .3), 'neck1', br * .3)
    # --- head
    H = 'head'; ym = -.3 * hr
    if rex: skull = [(.22, .14, 1.12, 1.16, .34), (.12, .45, .86, 1.0, .3), (.02, .73, .66, .8, .24), (-.04, .92, .5, .64, .12)]
    elif raptor: skull = [(.22, .14, 1.0, .94, .33), (.1, .45, .64, .7, .3), (0, .74, .44, .54, .24), (-.04, .93, .3, .38, .1)]
    else: skull = [(.22, .14, 1.06, 1.04, .36), (.08, .46, .72, .78, .3), (-.02, .74, .5, .56, .22), (-.06, .92, .36, .42, .12)]
    for (y, z, rx_, ry_, rz_) in skull:
        m.E(P(H, 0, y * hr, z * hl), (rx_ * hr, ry_ * hr, rz_ * hl), H, hr * .4, R=RH)
    er = hr * (.19 if raptor else .155 if rex else .24)
    eyes = []
    for s in (1, -1):
        m.E(P(H, s * .42 * hr, -.02 * hr, .14 * hl), (.48 * hr, .58 * hr, .24 * hl), H, hr * .3, R=RH)
        m.E(P(H, s * .5 * hr, .64 * hr, .31 * hl), (.27 * hr, .15 * hr, .18 * hl), H, hr * .16, R=RH)
        if rex: m.E(P(H, s * .44 * hr, .86 * hr, .43 * hl), (.17 * hr, .16 * hr, .13 * hl), H, hr * .1, R=RH, mat='brow')
        ec = P(H, s * .6 * hr, .42 * hr, .33 * hl)
        eyes.append((s, ec))
        m.E(ec, (er * 1.06,) * 3, H, er * .45, op='sub')
    m.X(P(H, 0, ym - 2 * hr, .6 * hl), (2.5 * hr, 2 * hr, .56 * hl), H, hr * .05, R=RH, op='sub')
    # --- lower jaw
    dj = 1.3 if rex else 1.0
    for (z, rx_, ry_, rz_, yo) in [(.13, .5, .26, .18, -.2), (.45, .44, .21, .3, -.17), (.8, .3, .14, .17, -.11)]:
        m.E(P(H, 0, ym + yo * hr * dj, z * hl), (rx_ * hr, ry_ * hr * dj, rz_ * hl), 'jaw', hr * .3, R=RH, mat='jskin', jaw=True)
    for s in (1, -1):
        m.E(P(H, s * .36 * hr, ym - .12 * hr, .08 * hl), (.24 * hr, .3 * hr * dj, .16 * hl), 'jaw', hr * .2, R=RH, mat='jskin', jaw=True)
    m.X(P(H, 0, ym + 2 * hr, .5 * hl), (2.5 * hr, 2 * hr, .8 * hl), 'jaw', hr * .04, R=RH, op='sub', jaw=True)
    # --- arms
    for s, n in ((1, 'L'), (-1, 'R')):
        A = 'arm' + n
        ra = br * (.13 if raptor else .085 if rex else .16)
        sh, el, wr = J(A), P(A, 0, -a * .46, -a * .06), P(A, 0, -a * .8, a * .2)
        m.E(sh, (ra * 1.5, ra * 1.7, ra * 1.5), A, br * .3)
        m.C(sh, el, ra * 1.1, ra * .78, A, ra * .5)
        m.C(el, wr, ra * .78, ra * .55, A, ra * .4)
        nf = 2 if rex else 3
        for f in range(nf):
            fo = (f - (nf - 1) / 2) * ra * .75
            k1 = P(A, s * fo, -a * .93, a * .3)
            tip = P(A, s * fo * 1.25, -a * 1.03, a * (.42 + .05 * (f == 1)))
            m.C(wr, k1, ra * .42, ra * .32, A, ra * .22)
            m.C(k1, tip, ra * .32, ra * .24, A, ra * .14)
            m.part(claw(tip, tip - k1, ra * (1.6 if raptor else 1.2), ra * .24), A, 'claw')
        if raptor:
            # a fan of overlapping wing feathers along the forearm and hand
            for i in range(13):
                t = i / 12
                root = lerp(sh, el, t / .3) if t < .3 else lerp(el, wr, (t - .3) / .5) if t < .8 else lerp(wr, P(A, 0, -a * .98, a * .36), (t - .8) / .2)
                d = rig.D(A, s * (.1 + .08 * t), -.15 - .55 * t, -1)
                L = a * (.3 + .55 * t ** .8)
                bv, bt = blade(root + rig.D(A, 0, 0, -ra * .4) + rig.D(A, s * .004 * (i % 2), 0, 0), d, rig.D(A, 1, 0, 0), L, a * .26, thick=.006, bend=.06)
                m.part((bv, bt), A, ('feather', grad_cols(bv, root, root + norm(d) * L, 0x6e2a1c if i % 2 else 0x8e3a20, 0xe8a020 if i % 3 else 0xd06a20)))
    # --- legs and feet
    for s, n in ((1, 'L'), (-1, 'R')):
        hp, kn, an = J('hip' + n), J('kn' + n), J('an' + n)
        Rh, Rk = rig.j['hip' + n]['R'], rig.j['kn' + n]['R']
        ball = P('an' + n, 0, -leg * .3, 0)
        m.C(hp, kn, lr * 1.75, lr * 1.05, 'hip' + n, lr * .6)
        m.E(P('hip' + n, s * lr * .2, -leg * .15, lr * .25), (lr * 1.55, leg * .2, lr * 1.75), 'hip' + n, lr * .8, R=Rh)
        m.C(kn, an, lr * 1.0, lr * .6, 'kn' + n, lr * .4)
        m.E(P('kn' + n, 0, -leg * .1, -lr * .4), (lr * .85, leg * .13, lr * .9), 'kn' + n, lr * .5, R=Rk)
        m.E(an, (lr * .7, lr * .75, lr * .75), 'an' + n, lr * .25)
        m.C(an, ball, lr * .58, lr * .5, 'an' + n, lr * .25)
        yg = lr * .32
        tr = 1.15 if rex else 1.0
        for ang, L, raised in ((0, leg * .2, False), (.42, leg * .16, False), (-.42, leg * .14, raptor)):
            d = rot_y(s * ang) @ V(0, 0, 1)
            b0 = ball + d * lr * .2
            if raised:
                p1 = ball + d * L * .45; p1[1] = yg + lr * 1.1
                m.C(b0, p1, lr * .38, lr * .3, 'an' + n, lr * .15)
                pts = [p1, p1 + d * L * .3 + UP * L * .3, p1 + d * L * .7 + UP * L * .26, p1 + d * L * .95 - UP * L * .05]
                m.part(curved_cone(pts, [lr * .3, lr * .24, lr * .14], seg=6, flat=.55, up=V(s, 0, 0)), 'an' + n, 'claw')
            else:
                p1 = ball + d * L * .5; p1[1] = yg + lr * .08
                p2 = ball + d * L; p2[1] = yg
                m.C(b0, p1, lr * .38 * tr, lr * .32 * tr, 'an' + n, lr * .15)
                m.C(p1, p2, lr * .32 * tr, lr * .24 * tr, 'an' + n, lr * .12)
                m.part(claw(p2, d, lr * (1.0 if rex else .8), lr * .22 * tr), 'an' + n, 'claw')
        hb = P('an' + n, -s * lr * .3, -leg * .2, -lr * .35)
        m.C(hb, hb + V(-s * .2, -.5, -.8) * lr, lr * .26, lr * .2, 'an' + n, lr * .1)
    # --- tail
    tpts = [J('tail%d' % i) for i in range(ts)] + [P('tail%d' % (ts - 1), 0, 0, -tL)]
    tr_ = [br * .64 * (1 - i / ts) ** 1.3 + br * .02 for i in range(ts + 1)]
    m.chain(tpts, tr_, ['tail%d' % i for i in range(ts)], br * .2)
    m.E(P('tail0', 0, -.12 * br, -tL * .25), (br * .6, br * .66, tL * .7), 'tail0', br * .45)
    # --- the line along the back for stripes
    m.spine = tpts[::-1] + [J('body')] + npts + [P(H, 0, 0, hl)]
    # --- teeth along the edges of the jaws
    def edge(zf, yf, prims):
        p = m.hit(P(H, 3 * hr, yf, zf), -RH[:, 0], 3 * hr, prims)
        return None if p is None else local_in(rig, H, p[None])[0][0]
    nt = 9 if raptor else 11 if rex else 6
    tl_ = hr * (.2 if raptor else .3 if rex else .16)
    for i in range(nt):
        z = lerp(.3, .93, i / (nt - 1)) * hl
        L = tl_ * (1 - .35 * i / (nt - 1))
        x = edge(z, ym + .05 * hr, m.body)
        if x:
            for s in (1, -1):
                m.part(cone_mesh(P(H, s * x * .9, ym + .07 * hr, z), P(H, s * x * .87, ym - L, z - L * .2), L * .3, seg=5), H, 'tooth')
        x = edge(z - .02 * hl, ym - .05 * hr, m.jaw)
        if x and i < nt - 1:
            for s in (1, -1):
                m.part(cone_mesh(P(H, s * x * .78, ym - .07 * hr, z - .02 * hl), P(H, s * x * .76, ym + L * .85, z - L * .1), L * .27, seg=5), 'jaw', 'tooth')
    # --- eyes
    iris = 0xff8a1a if rex else 0xf2c230
    for s, ec in eyes:
        eye(m, H, ec, er, norm(RH @ V(s, .16, .5)), iris)
    # --- raptor feathers: head quills, a dark ridge down the back, a fan at the end of the tail
    if raptor:
        for i in range(5):
            root = m.hit(P(H, 0, 2 * hr, (.12 - i * .07) * hl), -RH[:, 1], 3 * hr)
            if root is None: continue
            d = RH @ V(0, .75, -.65)
            bv, bt = blade(root - RH[:, 1] * .01, d, RH[:, 0], hr * (1.25 - i * .12), hr * .38, thick=.004, bend=-.15)
            m.part((bv, bt), H, ('feather', grad_cols(bv, root, root + d * hr, 0xc0392b if i % 2 else 0xe8a020, 0xf0c060)))
        sp_pts = [J('neck2'), J('neck1'), J('neck0'), P('body', 0, 0, .3 * bl), J('body'), P('body', 0, 0, -.3 * bl), J('tail0'), J('tail1'), J('tail2')]
        # a mane of dark feathers lying back along the neck, the back and the start of the tail
        NM = 30
        for i in range(NM):
            t = i / (NM - 1) * (len(sp_pts) - 1); k = min(int(t), len(sp_pts) - 2); f = t - k
            for side in ((-1, 1) if 4 < i < NM - 4 else (0,)):
                c = lerp(sp_pts[k], sp_pts[k + 1], f) + V(side * br * .12, 0, 0)
                root = m.hit(c + UP * br * 2.5, -UP, br * 3)
                if root is None: continue
                tang = norm(sp_pts[k] - sp_pts[k + 1])
                d = norm(tang + UP * .22 + V(side * .25, 0, 0))
                L = br * (.62 - .3 * abs(i - NM * .45) / (NM * .55))
                bv, bt = blade(root - UP * .015, d, norm(np.cross(UP, tang)), L, br * .3, thick=.006, bend=-.12, down=-UP)
                m.part((bv, bt), bone_at(m, root - UP * .03), ('feather', grad_cols(bv, root, root + d * L, 0x231f1c, 0x5a4636 if (i + side) % 3 else 0x7a3a24)))
        last = 'tail%d' % (ts - 1)
        for i in range(9):
            ang = (i - 4) / 4 * .95
            root = P(last, 0, 0, -tL * (.25 + .15 * (1 - abs(i - 4) / 4)))
            d = rig.D(last, math.sin(ang), .08, -math.cos(ang))
            bv, bt = blade(root, d, rig.D(last, math.cos(ang), 0, math.sin(ang)), tL * (1.1 - .25 * abs(i - 4) / 4), br * .2, thick=.004, bend=-.05)
            m.part((bv, bt), last, ('feather', grad_cols(bv, root, root + d * tL, 0xc0392b if i % 2 else 0xe8a020, 0x2e2a26)))
    m.extras['skinfx'] = [mouth_fx(m, H, ym, .06 * hl, 1.0 * hl), eye_ring_fx(m, [e[1] for e in eyes], er, .5 if raptor else .62)]
    m.pal = dict(stripe_k=.3 if raptor else .4, stripe_amt=3.2 if raptor else 2.4, ridge=.35 if not compy else .2)
    if raptor: m.extras['acc'] = dict(saddle=make_saddle(m, zc=.06 * bl, L=bl * .16, Wd=br * .85, drop=br * .3, t=.045, zg=.16 * bl),
                                      crown=make_crown(m, z=.22 * hl, r=.55 * hr), helm=make_helm(m, z0=-.04 * hl, z1=.52 * hl, y0=.62 * hr))
    return m

# ============================================================== more mesh pieces
def tube(pts, radii, seg=6, flat=1.0, up=None):
    """A closed tube through pts with a radius per point (both ends capped)."""
    pts = [np.asarray(p, dtype=np.float64) for p in pts]
    n = len(pts); upv = V(0, 1, 0) if up is None else up
    vs, tris = [], []
    for i in range(n):
        ax = norm(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
        u = norm(np.cross(ax, upv if abs(ax @ upv) < 0.95 else V(1, 0, 0))); w = np.cross(u, ax)
        for j in range(seg):
            a = 2 * math.pi * j / seg
            vs.append(pts[i] + (u * math.cos(a) + w * flat * math.sin(a)) * radii[i])
    vs.append(pts[0]); vs.append(pts[-1])
    c0, c1 = len(vs) - 2, len(vs) - 1
    for i in range(n - 1):
        for j in range(seg):
            a = i * seg + j; b = i * seg + (j + 1) % seg
            tris += [(a, b, b + seg), (a, b + seg, a + seg)]
    for j in range(seg):
        tris.append(((j + 1) % seg, j, c0))
        tris.append(((n - 1) * seg + j, (n - 1) * seg + (j + 1) % seg, c1))
    return np.array(vs), np.array(tris)

def loop_tube(pts, r, seg=6, up=None):
    """A closed ring tube through a loop of points (a vine band, a strap)."""
    pts = [np.asarray(p, dtype=np.float64) for p in pts]
    n = len(pts); upv = V(0, 1, 0) if up is None else up
    vs, tris = [], []
    for i in range(n):
        ax = norm(pts[(i + 1) % n] - pts[i - 1])
        u = norm(np.cross(ax, upv)); w = np.cross(u, ax)
        for j in range(seg):
            a = 2 * math.pi * j / seg
            vs.append(pts[i] + (u * math.cos(a) + w * math.sin(a)) * r)
    for i in range(n):
        for j in range(seg):
            a = i * seg + j; b = i * seg + (j + 1) % seg
            a2 = ((i + 1) % n) * seg + j; b2 = ((i + 1) % n) * seg + (j + 1) % seg
            tris += [(a, b, b2), (a, b2, a2)]
    return np.array(vs), np.array(tris)

def ell_mesh(c, radii, R=None, seg=8, rings=6):
    """A small closed ellipsoid (nails, knobs)."""
    S = np.diag(radii)
    M_ = S if R is None else R @ S
    return uv_sphere(np.asarray(c, float), 1.0, seg, rings, M_)

def cat(*parts):
    vs, ts, off = [], [], 0
    for v, t in parts:
        vs.append(v); ts.append(t + off); off += len(v)
    return np.concatenate(vs), np.concatenate(ts)

def sculpt_fn(name, fn, lo, hi, h, tris=0, smooth=2, sym=True):
    """Any signed-distance function (P -> d) on a box -> surface nets -> Blender smoothing and decimation."""
    lo = np.asarray(lo, float); hi = np.asarray(hi, float)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    xs = [lo[i] + np.arange(n[i]) * h for i in range(3)]
    G = np.stack(np.meshgrid(*xs, indexing='ij'), -1).reshape(-1, 3)
    F = np.concatenate([fn(G[i:i + 250000]) for i in range(0, len(G), 250000)]).astype(np.float32).reshape(tuple(n))
    v, f = surface_nets(F, lo, h)
    ob = mesh_from(name, v, f)
    if smooth:
        mo = ob.modifiers.new('smooth', 'SMOOTH'); mo.factor = 0.5; mo.iterations = smooth
    if tris:
        mo = ob.modifiers.new('dec', 'DECIMATE'); mo.decimate_type = 'COLLAPSE'
        mo.ratio = min(1.0, tris / max(1, len(f) * 2)); mo.use_symmetry = sym; mo.symmetry_axis = 'X'
    apply_mods(ob)
    out = arrays_of(ob)
    bpy.data.objects.remove(ob)
    log('  %-14s grid %s  nets %6d quads -> %5d tris' % (name, tuple(n), len(f), len(out[1])))
    return out

def horn_cols(v, base, tip, c0=0x8a7d66, c1=0xe6dcc4):
    return grad_cols(v, base, tip, c0, c1)

# ============================================================== saddles and pack hats
def local_box(rig, name, lo, hi):
    """World bounds of a box given in a joint's frame."""
    jj = rig.j[name]
    cs = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])
    w = jj['p'] + cs @ jj['R'].T
    return w.min(0), w.max(0)

def make_saddle(m, zc, L, Wd, drop, t, zg):
    """A leather seat on a red blanket with a girth strap, shaped on the back (the body joint has no rotation)."""
    br = m.sp['br']; B0 = m.rig.j['body']['p']; sc = br / .47
    db = lambda P: field(m.body, P)
    def foot(P, ax, az):
        q = P - B0
        return (np.sqrt((q[:, 0] / ax) ** 2 + ((q[:, 2] - zc) / az) ** 2) - 1) * min(ax, az)
    def seat(P):
        d = db(P); q = P - B0
        pom = np.exp(-((q[:, 2] - (zc + L * .78)) / (L * .16)) ** 2 - (q[:, 0] / (Wd * .26)) ** 2)
        can = np.exp(-((q[:, 2] - (zc - L * .8)) / (L * .14)) ** 2 - (q[:, 0] / (Wd * .7)) ** 2)
        F = np.maximum(d - t * (1 + 1.7 * pom + 1.0 * can), -d - .012 * sc)
        F = np.maximum(F, foot(P, Wd, L))
        return np.maximum(F, (B0[1] + drop) - P[:, 1])
    def blanket(P):
        d = db(P)
        F = np.maximum(d - t * .42, -d - .01 * sc)
        F = np.maximum(F, foot(P, Wd * 1.22, L * 1.32))
        return np.maximum(F, (B0[1] + drop - br * .22) - P[:, 1])
    def girth(P):
        d = db(P); q = P - B0
        F = np.maximum(d - .02 * sc, -d - .01 * sc)
        F = np.maximum(F, np.abs(q[:, 2] - zg) - .034 * sc)
        return np.maximum(F, P[:, 1] - (B0[1] + drop + .01 * sc))
    h = .0085 * sc
    lo, hi = B0 + V(-Wd * 1.5, drop - br * .35, zc - L * 1.5), B0 + V(Wd * 1.5, br * 1.6, zc + L * 1.5)
    sv, st_ = sculpt_fn(m.key + '_seat', seat, lo, hi, h, 1400)
    bv, bt = sculpt_fn(m.key + '_blanket', blanket, lo, hi, h, 900)
    gv, gt = sculpt_fn(m.key + '_girth', girth, B0 + V(-br * 1.6, -br * 1.7, zg - .07 * sc), B0 + V(br * 1.6, drop + .05 * sc, zg + .07 * sc), h, 700)
    parts, mats, cols = [], [], []
    fs = foot(sv, Wd, L)
    leather = hexc(0x6a4426)
    parts.append((sv, st_)); mats += ['leather'] * len(sv)
    cols += list(leather[None] * (1 - .4 * smoothstep(-.035 * sc, 0, fs))[:, None])
    fb = foot(bv, Wd * 1.22, L * 1.32)
    band = smoothstep(-.06 * sc, -.045 * sc, fb) * smoothstep(-.02 * sc, -.035 * sc, fb)
    parts.append((bv, bt)); mats += ['blanket'] * len(bv)
    cols += list(hexc(0xb03a2a)[None] * (1 - band[:, None]) + hexc(0xe8a020)[None] * band[:, None])
    parts.append((gv, gt)); mats += ['strap'] * len(gv); cols += [hexc(0x3c2818)] * len(gv)
    for s in (1, -1):                                   # buckles on the strap
        p = m.hit(B0 + V(s * br * 2.5, drop * .2 - br * .25, zg), V(-s, 0, 0), br * 2.5)
        if p is None: continue
        v, t_ = ell_mesh(p + V(s * .012 * sc, 0, 0), (.012 * sc, .045 * sc, .04 * sc), seg=6, rings=4)
        parts.append((v, t_)); mats += ['buckle'] * len(v); cols += [hexc(0xc9a24a)] * len(v)
    # height of the seat at its middle, for the rider
    ys = sv[np.argmin(np.abs(sv[:, 0]) + np.abs(sv[:, 2] - (B0[2] + zc)) * 1.0 - sv[:, 1] * .001)]
    col = sv[(np.abs(sv[:, 0]) < .03 * sc) & (np.abs(sv[:, 2] - (B0[2] + zc)) < .04 * sc)]
    m.extras['seat_y'] = float((col[:, 1].max() if len(col) else ys[1]) - B0[1])
    v, t_ = cat(*parts)
    return (v, t_, 'body', mats, cols)

def make_crown(m, z, r, n=9):
    """The Leaf Crown: a vine band on top of the head with fronds curling outwards."""
    rig = m.rig; hr = m.sp['hr']; RH = rig.j['head']['R']
    hp = [p for p in m.body if p.bone == 'head' and p.op == 'add' and p.mat not in ('frill',)]
    up = RH[:, 1]
    roots = []
    for i in range(n):
        a = 2 * math.pi * i / n
        p = m.hit(rig.P('head', math.sin(a) * r, 3 * hr, z + math.cos(a) * r), -up, 4 * hr, hp)
        if p is not None: roots.append((a, p))
    parts, mats, cols = [], [], []
    v, t = loop_tube([p + up * hr * .03 for a, p in roots], hr * .075, seg=6, up=up)
    parts.append((v, t)); mats += ['leaf_a'] * len(v); cols += [hexc(0x3f6a2a)] * len(v)
    for k, (a, p) in enumerate(roots):
        out = RH @ V(math.sin(a), 0, math.cos(a))
        d = norm(up + out * .6)
        L = hr * (.95 if k % 2 else .78)
        v, t = blade(p - up * hr * .04, d, norm(np.cross(d, out)), L, hr * .46, thick=hr * .022, bend=.35, prof=LEAF, down=-out)
        c0, c1 = (0x4f8a36, 0x9bd05a) if k % 2 else (0x5fa043, 0xc8e070)
        parts.append((v, t)); mats += ['leaf_a'] * len(v); cols += list(grad_cols(v, p, p + d * L, c0, c1))
    v, t = cat(*parts)
    return (v, t, 'head', mats, cols)

def make_helm(m, z0, z1, y0):
    """The Bone Helm: a skull cap over the top of the head with a ridge and two curling horns."""
    rig = m.rig; hr, hl = m.sp['hr'], m.sp['hl']; RH = rig.j['head']['R']
    hp = [p for p in m.body if p.bone == 'head' and p.op == 'add' and p.mat in ('skin', 'brow')]
    t = hr * .1
    def fn(P):
        d = field(hp, P)
        loc = local_in(rig, 'head', P)
        th = t * (1 + .8 * np.exp(-(loc[:, 0] / (hr * .13)) ** 2))
        F = np.maximum(d - th, -d - hr * .03)
        F = np.maximum(F, y0 - loc[:, 1])
        return np.maximum(F, np.maximum(z0 - loc[:, 2], loc[:, 2] - z1))
    lo, hi = local_box(rig, 'head', V(-1.6 * hr, y0 - .1 * hr, z0 - .05 * hl), V(1.6 * hr, 1.8 * hr, z1 + .05 * hl))
    v, t_ = sculpt_fn(m.key + '_helm', fn, lo - hr * .1, hi + hr * .1, hr * .045, 1400)
    loc = local_in(rig, 'head', v)
    k = smoothstep(y0 + .25 * hr, y0, loc[:, 1])
    cols = list(hexc(0xd6ccb4)[None] * (1 - k[:, None]) + hexc(0x9a907a)[None] * k[:, None])
    parts, mats = [(v, t_)], ['bone'] * len(v)
    zm = (z0 + z1) / 2
    for s in (1, -1):
        b0 = rig.P('head', s * .5 * hr, y0 + .32 * hr, zm - .05 * hl)
        pts = [b0, b0 + RH @ V(s * .4, .28, -.05) * hr, b0 + RH @ V(s * .8, .72, -.16) * hr, b0 + RH @ V(s * .95, 1.25, -.34) * hr, b0 + RH @ V(s * .85, 1.6, -.5) * hr]
        hv, ht = curved_cone(pts, [hr * .17, hr * .14, hr * .1, hr * .06], seg=7)
        parts.append((hv, ht)); mats += ['bone'] * len(hv); cols += list(grad_cols(hv, b0, pts[-1], 0xd8ceb6, 0x8a7d66))
    v, t_ = cat(*parts)
    return (v, t_, 'head', mats, cols)

# ============================================================== quadrupeds: trike, stego, bronto
def quadruped(key):
    sp = SPECIES[key]
    br, bl, hl, hr, leg, lr = sp['br'], sp['bl'], sp['hl'], sp['hr'], sp['leg'], sp['legR']
    ns, ts = sp['ns'], sp['ts']; tL = sp['tl'] / ts
    trike, stego, bronto = key == 'trike', key == 'stego', key == 'bronto'
    hipY = .975 * leg + br * .35
    tw = {}
    if stego:                       # short front legs: the back arches up over the hips
        lf = leg * .8
        tw = {'legF': lf, 'hyF': .996 * lf - hipY, 'neck0': (0, -br * .26, bl * .47)}
    if bronto:                      # long front legs: high shoulders, the neck rises from them
        lf = leg * 1.2
        tw = {'legF': lf, 'hyF': .996 * lf - hipY, 'neck0': (0, br * .55, bl * .4), 'nrx': [-.42, -.2, -.14, -.1, -.08, -.06]}
    rig = game_rig(sp, tw)
    m = Model(key, rig, h={'trike': .026, 'stego': .024, 'bronto': .06}[key], tris={'trike': 12000, 'stego': 12000, 'bronto': 14000}[key])
    J = lambda n: rig.j[n]['p']
    P = rig.P
    RH = rig.j['head']['R']
    kb = br * .55
    Bd = lambda x, y, z: P('body', x * br, y * br, z * bl)
    # --- torso
    if trike:
        m.E(Bd(0, .02, -.04), (br * 1.0, br * .96, bl * .48), 'body', kb)
        m.E(Bd(0, -.1, .3), (br * .95, br * .9, bl * .24), 'body', kb)
        m.E(Bd(0, .2, -.26), (br * .88, br * .9, bl * .25), 'body', kb)
        m.E(Bd(0, -.4, .02), (br * .88, br * .62, bl * .36), 'body', kb)
    elif stego:
        m.E(Bd(0, .12, -.14), (br * .95, br * 1.05, bl * .4), 'body', kb)
        m.E(Bd(0, -.12, .16), (br * .9, br * .9, bl * .36), 'body', kb)
        m.E(Bd(0, -.4, .32), (br * .72, br * .68, bl * .17), 'body', kb)
        m.E(Bd(0, -.42, 0), (br * .8, br * .6, bl * .38), 'body', kb)
    else:
        m.E(Bd(0, 0, -.02), (br * .95, br * .98, bl * .52), 'body', kb, R=rot_x(-.1))
        m.E(Bd(0, .3, .3), (br * .86, br * .95, bl * .27), 'body', kb)
        m.E(Bd(0, -.08, -.3), (br * .85, br * .85, bl * .26), 'body', kb)
        m.E(Bd(0, -.42, .05), (br * .8, br * .55, bl * .36), 'body', kb)
    # --- neck
    npts = [J('neck%d' % i) for i in range(ns)] + [J('head')]
    r0 = br * (.62 if trike else .34 if stego else .5)
    r1 = hr * (1.15 if trike else .9 if stego else 1.0)
    nr = [lerp(r0, r1, (i / ns) ** (.55 if bronto else .8)) for i in range(ns + 1)]
    m.chain(npts, nr, ['neck%d' % i for i in range(ns)], br * (.3 if bronto else .18 if stego else .35), sub=3)
    if stego: m.E(lerp(J('neck0'), Bd(0, 0, .4), .3), (r0 * 1.05, r0 * 1.1, r0 * 1.2), 'neck0', br * .22)
    else: m.E(lerp(J('neck0'), Bd(0, 0, .4), .3), (r0 * 1.25, r0 * 1.3, r0 * 1.5), 'neck0', br * .45)
    if bronto:                       # a little dewlap under the throat
        m.E(P('neck%d' % (ns - 1), 0, -.25 * r1, .4 * sp['nl'] / ns), (r1 * .9, r1 * 1.15, sp['nl'] / ns * .5), 'neck%d' % (ns - 1), r1 * .6)
    # --- head
    if stego: hr, hl = hr * 1.18, hl * 1.1
    H = 'head'; ym = -.36 * hr
    Hd = lambda x, y, z: P(H, x * hr, y * hr, z * hl)
    eyes = []
    if trike:
        m.E(Hd(0, .15, .22), (1.05 * hr, 1.0 * hr, .3 * hl), H, hr * .4, R=RH)
        m.E(Hd(0, 0, .5), (.78 * hr, .9 * hr, .3 * hl), H, hr * .4, R=RH)
        m.E(Hd(0, -.1, .76), (.5 * hr, .78 * hr, .22 * hl), H, hr * .3, R=RH)
        m.E(Hd(0, -.3, .93), (.3 * hr, .55 * hr, .1 * hl), H, hr * .12, R=RH, mat='beak')
        for s in (1, -1):
            m.E(Hd(s * .78, -.25, .3), (.32 * hr, .38 * hr, .14 * hl), H, hr * .3, R=RH)
            m.E(Hd(s * .45, .62, .4), (.3 * hr, .22 * hr, .14 * hl), H, hr * .2, R=RH)
        Rf = RH @ rot_x(-.55)
        fc = Hd(0, 1.1, -.12)
        m.E(fc, (2.1 * hr, 2.0 * hr, .2 * hr), H, hr * .35, R=Rf, mat='frill')
        er, ez, ey, ex = hr * .13, .42, .38, .74
    elif stego:
        m.E(Hd(0, .12, .2), (.95 * hr, 1.0 * hr, .28 * hl), H, hr * .4, R=RH)
        m.E(Hd(0, -.05, .55), (.68 * hr, .78 * hr, .32 * hl), H, hr * .4, R=RH)
        m.E(Hd(0, -.22, .9), (.3 * hr, .36 * hr, .08 * hl), H, hr * .12, R=RH, mat='beak')
        for s in (1, -1):
            m.E(Hd(s * .45, -.15, .25), (.35 * hr, .45 * hr, .2 * hl), H, hr * .3, R=RH)
        er, ez, ey, ex = hr * .17, .25, .35, .68
    else:
        m.E(Hd(0, .15, .18), (.9 * hr, .95 * hr, .24 * hl), H, hr * .4, R=RH)
        m.E(Hd(0, .5, .3), (.62 * hr, .62 * hr, .22 * hl), H, hr * .4, R=RH)
        m.E(Hd(0, .9, .32), (.55 * hr, .48 * hr, .2 * hl), H, hr * .35, R=RH)
        m.E(Hd(0, -.08, .6), (.86 * hr, .62 * hr, .34 * hl), H, hr * .4, R=RH)
        m.E(Hd(0, -.16, .86), (.74 * hr, .52 * hr, .15 * hl), H, hr * .3, R=RH)
        er, ez, ey, ex = hr * .19, .2, .42, .68
        nos = [Hd(s * .24, 1.3, .36) for s in (1, -1)]
        def nostril_fx(V_, N_, mats, C, M):
            for c in nos:
                d = np.linalg.norm(V_ - c, axis=1)
                k = smoothstep(hr * .2, hr * .08, d) * (mats == 'skin')
                C *= (1 - .6 * k)[:, None]
        m.extras.setdefault('skinfx', []).append(nostril_fx)
    for s in (1, -1):
        ec = Hd(s * ex, ey, ez)
        eyes.append((s, ec))
        m.E(ec, (er * 1.08,) * 3, H, er * .45, op='sub')
        m.E(Hd(s * (ex - .1), ey + .3, ez + .02), (.3 * hr, .14 * hr, .1 * hl), H, hr * .15, R=RH)
    m.X(Hd(0, -.36 - 2, .62), (2.5 * hr, 2 * hr, .45 * hl), H, hr * .05, R=RH, op='sub')
    # --- lower jaw (a beak for the trike and the stego)
    if trike:
        jaw = [(0, -.12, .38, .62, .32, .3, 'jskin'), (0, -.08, .7, .42, .26, .2, 'jskin'), (0, -.02, .88, .28, .22, .08, 'beak')]
    elif stego:
        jaw = [(0, -.1, .42, .6, .3, .36, 'jskin'), (0, -.02, .82, .32, .22, .08, 'beak')]
    else:
        jaw = [(0, -.1, .5, .76, .32, .42, 'jskin'), (0, -.05, .84, .64, .28, .15, 'jskin')]
    for (x, y, z, rx_, ry_, rz_, mt) in jaw:
        m.E(P(H, x * hr, ym + y * hr, z * hl), (rx_ * hr, ry_ * hr, rz_ * hl), 'jaw', hr * .3, R=RH, mat=mt, jaw=True)
    for s in (1, -1):
        m.E(P(H, s * .45 * hr, ym - .2 * hr, .2 * hl), (.25 * hr, .3 * hr, .15 * hl), 'jaw', hr * .2, R=RH, mat='jskin', jaw=True)
    m.X(P(H, 0, ym + 2 * hr, .5 * hl), (2.5 * hr, 2 * hr, .8 * hl), 'jaw', hr * .04, R=RH, op='sub', jaw=True)
    # --- legs: columns with a muscled thigh and a round foot with nails
    for f in ('F', 'B'):
        for s, n in ((1, 'L'), (-1, 'R')):
            hb, kb_ = 'hip' + f + n, 'kn' + f + n
            lf = tw.get('leg' + f, leg)
            hp, kn = J(hb), J(kb_)
            Rh = rig.j[hb]['R']
            ft = P(kb_, 0, -lf * .5, 0)
            ank = P(kb_, 0, -lf * .36, 0)
            big = 1.3 if f == 'B' else 1.05
            m.E(P(hb, s * lr * .15, -lf * .1, 0), (lr * 1.45 * big, lf * .3, lr * 1.6 * big), hb, lr * 1.0, R=Rh)
            m.C(hp, kn, lr * 1.32, lr * 1.0, hb, lr * .5)
            m.E(kn, (lr * 1.0, lr * 1.08, lr * 1.08), kb_, lr * .3)
            m.C(kn, ank, lr * 1.0, lr * .86, kb_, lr * .35)
            pc = ft + V(0, lr * .38, lr * .12)
            m.E(pc, (lr * 1.08, lr * .42, lr * 1.12), kb_, lr * .45)
            toes = (-1.2, -.4, .4, 1.2) if (f == 'F' and not bronto) else (-.9, 0, .9)
            for q in toes:
                a = q * .5
                c = pc + V(math.sin(a) * lr * .98, -lr * .2, math.cos(a) * lr * 1.02)
                m.part(ell_mesh(c, (lr * .26, lr * .2, lr * .24), rot_y(a), seg=7, rings=5), kb_, 'nail')
    # --- tail
    last = 'tail%d' % (ts - 1)
    tpts = [J('tail%d' % i) for i in range(ts)] + [P(last, 0, 0, -tL)]
    pw = 1.5 if bronto else 1.3
    tr_ = [br * (.6 if bronto else .52) * (1 - i / ts) ** pw + br * .025 for i in range(ts + 1)]
    m.chain(tpts, tr_, ['tail%d' % i for i in range(ts)], br * .25, sub=3)
    m.E(P('tail0', 0, -.05 * br, -tL * .2), (br * .64, br * .7, tL * .85), 'tail0', br * .5)
    m.spine = tpts[::-1] + [J('body')] + npts + [P(H, 0, 0, hl)]
    # --- species pieces
    if trike:
        for s in (1, -1):                          # brow horns
            b0 = Hd(s * .42, .5, .38); d = RH @ norm(V(s * .14, .52, .84)); L = hl * .78
            upd = RH @ V(0, 1, 0)
            pts = [b0, b0 + d * L * .3, b0 + d * L * .62 + upd * L * .04, b0 + d * L * .86 + upd * L * .09, b0 + d * L + upd * L * .16]
            v, t = curved_cone(pts, [hr * .22, hr * .19, hr * .14, hr * .08], seg=8)
            m.part((v, t), H, ('horn', horn_cols(v, b0, pts[-1])))
        b0 = Hd(0, .3, .8); d = RH @ norm(V(0, .86, .5)); L = hl * .24
        pts = [b0, b0 + d * L * .45, b0 + d * L * .8, b0 + d * L]
        v, t = curved_cone(pts, [hr * .2, hr * .15, hr * .08], seg=7)
        m.part((v, t), H, ('horn', horn_cols(v, b0, pts[-1])))
        for i in range(11):                         # spikes around the frill
            a = (i / 10 - .5) * 2.7
            u = Rf @ V(math.sin(a), math.cos(a), 0)
            b0 = fc + Rf @ V(math.sin(a) * 2.0 * hr, math.cos(a) * 1.9 * hr, 0) - u * hr * .06
            v, t = cone_mesh(b0, b0 + u * hr * (.42 if i % 2 else .32), hr * .13, seg=6, flat=.55, up=Rf @ V(0, 0, 1))
            m.part((v, t), H, ('horn', horn_cols(v, b0, b0 + u * hr * .4, 0x9a8a6c)))
        def frill_fx(V_, N_, mats, C, M):
            sel = mats == 'frill'
            loc = (V_[sel] - fc) @ Rf
            rr = np.sqrt((loc[:, 0] / (2.0 * hr)) ** 2 + (loc[:, 1] / (1.9 * hr)) ** 2)
            warm = hexc(0xa8502e)
            k = smoothstep(.45, .8, rr) * smoothstep(.98, .85, rr) * .55
            C[sel] = C[sel] * (1 - k[:, None]) + warm[None] * k[:, None]
            C[sel] *= (1 - .35 * smoothstep(.9, 1.0, rr))[:, None]
        m.extras.setdefault('skinfx', []).append(frill_fx)
    if stego:
        # two rows of plates along the back, largest over the hips
        track = [J('neck1'), J('neck0'), Bd(0, 0, .3), J('body'), Bd(0, 0, -.3), J('tail0'), J('tail1'), J('tail2')]
        segL = [np.linalg.norm(track[i + 1] - track[i]) for i in range(len(track) - 1)]
        tot = sum(segL)
        NP = 17
        for i in range(NP):
            u_ = (i + .5) / NP * tot
            k = 0
            while k < len(segL) - 1 and u_ > segL[k]: u_ -= segL[k]; k += 1
            c = lerp(track[k], track[k + 1], u_ / segL[k])
            tang = norm(track[k] - track[k + 1])
            side = 1 if i % 2 else -1
            g = i / (NP - 1)
            size = br * (.32 + .85 * math.exp(-((g - .5) / .26) ** 2))
            c = c + V(side * br * .1, 0, 0)
            root = m.hit(c + UP * br * 3, -UP, br * 4)
            if root is None: continue
            up = norm(UP + V(side * .16, 0, 0))
            v, t = blade(root - up * size * .22, up, tang, size * 1.25, size * 1.0, thick=size * .05, prof=PLATE, taper=.7)
            cl = grad_cols(v, root - up * size * .2, root + up * size, 0x5a3c26, 0xb5653a)
            m.part((v, t), bone_at(m, root - UP * .05), ('plate', cl))
        # four tail spikes
        for s in (1, -1):
            for q in (.32, .72):
                r_ = tr_[ts - 1] * (1 - q * .4)
                b0 = P(last, s * r_ * .55, r_ * .45, -tL * q)
                d = rig.D(last, s * .85, .5, -.3 - .25 * (q > .5))
                L = br * (.82 if q < .5 else .7)
                pts = [b0, b0 + norm(d) * L * .4, b0 + norm(d) * L * .75 + rig.D(last, 0, 0, -L * .05), b0 + norm(d) * L + rig.D(last, 0, 0, -L * .12)]
                v, t = curved_cone(pts, [br * .085, br * .065, br * .035], seg=7)
                m.part((v, t), last, ('horn', horn_cols(v, b0, pts[-1])))
    if bronto:
        for s in (1, -1):                             # peg teeth at the front of the jaws
            for i in range(5):
                z = (.7 + i * .055) * hl
                b0 = P(H, s * hr * (.42 - i * .06), ym + .04 * hr, z)
                m.part(cone_mesh(b0, b0 + RH @ V(0, -hr * .14, hr * .02), hr * .04, seg=5), H, 'tooth')
    # --- eyes, skin details
    iris = {'trike': 0x9a6a2a, 'stego': 0xc8a030, 'bronto': 0x6a5a3a}[key]
    for s, ec in eyes:
        eye(m, H, ec, er, norm(RH @ V(s, .12, .35)), iris)
    m.extras['skinfx'] = m.extras.get('skinfx', []) + [mouth_fx(m, H, ym, .3 * hl, 1.0 * hl), eye_ring_fx(m, [e[1] for e in eyes], er, .6)]
    m.pal = dict(stripe_k=.55, ridge=.4, mott=.1)
    if trike: m.extras['acc'] = dict(saddle=make_saddle(m, zc=-.02 * bl, L=bl * .17, Wd=br * .9, drop=br * .35, t=.07, zg=.06 * bl),
                                     crown=make_crown(m, z=.16 * hl, r=.5 * hr), helm=make_helm(m, z0=.02 * hl, z1=.42 * hl, y0=.6 * hr))
    return m

# ============================================================== the pteranodon
def ptero(key):
    sp = SPECIES[key]
    br, bl, hl, hr, W = sp['br'], sp['bl'], sp['hl'], sp['hr'], sp['wing']
    ns = sp['ns']
    rig = game_rig(sp)
    m = Model(key, rig, h=.0075, tris=6500)
    J = lambda n: rig.j[n]['p']
    P = rig.P
    RH = rig.j['head']['R']
    Bd = lambda x, y, z: P('body', x * br, y * br, z * bl)
    # --- body, neck
    m.E(Bd(0, 0, .05), (br * .95, br * .85, bl * .45), 'body', br * .5)
    m.E(Bd(0, -.18, .25), (br * .85, br * .85, bl * .25), 'body', br * .5)
    m.E(Bd(0, .05, -.32), (br * .7, br * .7, bl * .2), 'body', br * .4)
    npts = [J('neck%d' % i) for i in range(ns)] + [J('head')]
    m.chain(npts, [br * .52, br * .4, hr * .85], ['neck%d' % i for i in range(ns)], br * .25)
    m.E(lerp(J('neck0'), Bd(0, 0, .4), .4), (br * .6, br * .62, br * .8), 'neck0', br * .35)
    # --- head: a long tall narrow beak and a crest sweeping back
    H = 'head'
    Hd = lambda x, y, z: P(H, x * hr, y * hr, z * hl)
    m.E(Hd(0, .1, .06), (hr * 1.0, hr * 1.15, hl * .14), H, hr * .5, R=RH)
    for i in range(7):
        t = i / 6
        m.E(Hd(0, lerp(-.05, -.3, t), lerp(.18, .93, t)), (hr * lerp(.52, .07, t), hr * lerp(.48, .08, t), hl * .11), H, hr * .35, R=RH, mat='pbeak')
        if t < .95:
            m.E(Hd(0, lerp(-.52, -.38, t), lerp(.2, .88, t)), (hr * lerp(.42, .06, t), hr * lerp(.3, .06, t), hl * .1), H, hr * .3, R=RH, mat='pbeak')
    m.E(Hd(0, -.6, .14), (hr * .55, hr * .45, hl * .12), H, hr * .4, R=RH)
    er = hr * .21
    eyes = []
    for s in (1, -1):
        ec = Hd(s * .74, .32, .1)
        eyes.append((s, ec))
        m.E(ec, (er * 1.08,) * 3, H, er * .4, op='sub')
    pts = [Hd(0, .4, .1), Hd(0, .9, -.14), Hd(0, 1.55, -.42), Hd(0, 2.3, -.72)]
    v, t = curved_cone(pts, [hr * .62, hr * .48, hr * .25], seg=8, flat=.26, up=RH[:, 0])
    m.part((v, t), H, ('crest', grad_cols(v, pts[0], pts[-1], 0xc2552d, 0x8e2a20)))
    # --- tail and dangling legs
    m.C(J('tail0'), P('tail0', 0, 0, -sp['tl']), br * .3, br * .05, 'tail0', br * .2)
    for s in (1, -1):
        a0 = Bd(s * .45, -.4, -.28); a1 = a0 + V(s * .05, -.04, -.3); a2 = a1 + V(s * .02, -.02, -.16)
        m.C(a0, a1, br * .2, br * .12, 'body', br * .12)
        m.C(a1, a2, br * .12, br * .08, 'body', br * .06)
        for q in (-1, 0, 1):
            m.part(claw(a2, V(q * .2, -.2, -1), br * .25, br * .04), 'body', 'claw')
    m.spine = [P('tail0', 0, 0, -sp['tl']), J('tail0'), J('body')] + npts + [P(H, 0, 0, hl)]
    # --- wings: the arm in the body, forearm and finger as tubes, a two-sided membrane
    WB = {}
    for s, n in ((1, 'L'), (-1, 'R')):
        wb, wt = 'wing' + n, 'wtip' + n
        S_ = J(wb); E1 = P(wb, s * W * .2, .03, .17); Wr = J(wt)
        F1 = P(wb, s * W * .7, .02, .02); Tp = P(wb, s * W, 0, -.1)
        m.E(S_, (br * .38, br * .3, br * .4), wb, br * .3)
        m.C(S_, E1, br * .3, br * .2, wb, br * .2, mat='wingarm')
        v, t = tube([E1, lerp(E1, Wr, .5), Wr], [br * .2, br * .17, br * .16], seg=7)
        m.part((v, t), wb, 'wingarm')
        v, t = tube([Wr, lerp(Wr, F1, .5), F1, lerp(F1, Tp, .6), Tp], [br * .15, br * .12, br * .09, br * .05, br * .015], seg=6)
        m.part((v, t), wt, 'wingarm')
        for q in (-1, 0, 1):
            m.part(claw(Wr + V(0, .01, .02), V(q * .25, .1, 1), br * .3, br * .045), wt, 'claw')
        LE = [Bd(s * .5, .3, .22), E1, Wr, F1, Tp]
        TE = [Bd(s * .7, -.15, -.36), P(wb, s * W * .28, 0, -.5), P(wb, s * W * .52, 0, -.45), P(wb, s * W * .78, 0, -.3), Tp]
        WB[s] = (wb, wt, S_, LE, TE)
    for s, (wb, wt, S_, LE, TE) in WB.items():
        def along(poly, u):
            L = [np.linalg.norm(poly[i + 1] - poly[i]) for i in range(len(poly) - 1)]
            tot = sum(L); d = u * tot
            for i, l in enumerate(L):
                if d <= l or i == len(L) - 1: return lerp(poly[i], poly[i + 1], min(1, d / max(l, 1e-9)))
                d -= l
        NU, NV, th = 30, 9, .006
        grid = np.zeros((NU, NV, 3))
        for i in range(NU):
            u = i / (NU - 1)
            a, b = along(LE, u), along(TE, u)
            for j in range(NV):
                vv = j / (NV - 1)
                grid[i, j] = lerp(a, b, vv) + UP * .03 * math.sin(math.pi * vv) * (1 - u) ** .5
        top = grid.reshape(-1, 3) + UP * th; bot = grid.reshape(-1, 3) - UP * th
        nv = NU * NV
        idx = lambda i, j: i * NV + j
        tris = []
        for i in range(NU - 1):
            for j in range(NV - 1):
                a, b, c, d = idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)
                q = [(a, b, c), (a, c, d)]
                # top faces look up, bottom faces look down
                for (x, y, z) in q:
                    nrm = np.cross(top[y] - top[x], top[z] - top[x])
                    if np.linalg.norm(nrm) < 1e-10: continue
                    if nrm[1] < 0: x, y = y, x
                    tris.append((x, y, z)); tris.append((y + nv, x + nv, z + nv))
        for i in range(NU - 1):            # close the leading and trailing edges
            for j in (0, NV - 1):
                a, b = idx(i, j), idx(i + 1, j)
                tris += [(a, b, b + nv), (a, b + nv, a + nv)] if j == 0 else [(b, a, a + nv), (b, a + nv, b + nv)]
        for j in range(NV - 1):            # and the root
            a, b = idx(0, j), idx(0, j + 1)
            tris += [(b, a, a + nv), (b, a + nv, b + nv)]
        vs = np.concatenate([top, bot]); tris = np.array(tris)
        # fix winding so every face looks out (centre of the membrane is inside the thin slab)
        xr = np.abs(vs[:, 0] - S_[0]) / W
        wbody = smoothstep(.09, 0, xr); wtip = smoothstep(.36, .52, xr)
        wwing = np.clip(1 - wbody - wtip, 0, 1)
        wts = {'body': wbody + 1e-4, wb: wwing + 1e-4, wt: wtip + 1e-4}
        # colours: darker by the body and along the trailing edge, fine fibres along the span
        uu = np.tile(np.repeat(np.linspace(0, 1, NU), NV), 2)
        vv_ = np.tile(np.tile(np.linspace(0, 1, NV), NU), 2)
        base = hexc(0xc9a882)
        k = (1 - .28 * smoothstep(.25, 0, uu)) * (1 - .25 * smoothstep(.6, 1, vv_)) * (1 + .06 * np.sin(vv_ * 40 + uu * 6))
        k[nv:] *= 1.12
        cl = np.clip(base[None] * k[:, None], 0, 1)
        m.part((vs, tris), wb, ('membrane', list(cl)), w=wts)
    for s, ec in eyes:
        eye(m, H, ec, er, norm(RH @ V(s, .1, .35)), 0xe8b030)
    def beak_fx(V_, N_, mats, C, M):
        loc = local_in(rig, H, V_)
        sel = (mats == 'pbeak')
        tipk = smoothstep(.7, .98, loc[sel, 2] / hl)
        C[sel] = C[sel] * (1 - .55 * tipk[:, None])
        line = sel & (np.abs(loc[:, 1] + .42 * hr) < .05 * hr) & (loc[:, 2] > .2 * hl)
        C[line] = hexc(0x3a2a20)
    m.extras['skinfx'] = [beak_fx, eye_ring_fx(m, [e[1] for e in eyes], er, .6)]
    m.pal = dict(stripe_k=.5, ridge=.2)
    m.lod1 = .3
    return m

# ============================================================== pictures (Cycles)
def preview_mat():
    mat = bpy.data.materials.get('PREVIEW')
    if mat: return mat
    mat = bpy.data.materials.new('PREVIEW'); mat.use_nodes = True
    nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'Col'
    nt.links.new(at.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.65
    return mat

def render_preview(ob, path, view='3q', show=()):
    me = ob.data
    for o in (ob,) + tuple(show):
        o.data.materials.clear(); o.data.materials.append(preview_mat())
    V_ = np.array([ob.matrix_world @ v.co for v in me.vertices])
    lo, hi = V_.min(0), V_.max(0); c = (lo + hi) / 2; size = float(np.max(hi - lo))
    for o in scene.objects: o.hide_render = o is not ob and o not in show and o.type == 'MESH' and not o.name.startswith('FLOOR')
    floor = bpy.data.objects.get('FLOOR')
    if not floor:
        bpy.ops.mesh.primitive_plane_add(size=400)
        floor = bpy.context.active_object; floor.name = 'FLOOR'
        fm = bpy.data.materials.new('FLOORM'); fm.use_nodes = True
        fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.42, 0.45, 0.36, 1)
        floor.data.materials.append(fm)
        sun = bpy.data.lights.new('SUN', 'SUN'); sun.energy = 3.2; sun.angle = 0.12
        so = bpy.data.objects.new('SUN', sun); scene.collection.objects.link(so)
        so.rotation_euler = (math.radians(50), 0, math.radians(-35))
        scene.world = scene.world or bpy.data.worlds.new('W')
        scene.world.use_nodes = True
        scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.68, 0.85, 1)
        scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
    floor.location = (c[0], c[1], lo[2])
    cam = bpy.data.objects.get('CAM')
    if not cam:
        cd = bpy.data.cameras.new('CAM'); cam = bpy.data.objects.new('CAM', cd); scene.collection.objects.link(cam)
        scene.camera = cam
    cam.data.lens = 50
    dirs = {'3q': Vector((0.75, -0.9, 0.38)), 'side': Vector((1, -0.02, 0.12)), 'front': Vector((0.25, -1, 0.25)), 'head': Vector((0.7, -0.8, 0.25))}
    d = dirs[view].normalized()
    tgt = Vector(c)
    dist = size * {'head': 0.5, 'side': 1.65}.get(view, 1.25)
    if view == 'head':
        hb = ob.parent.data.bones['head'].head_local if ob.parent else Vector(c)
        tgt = Vector(hb) + Vector((0, -m_hl_cache.get(ob.name, 0.5) * 0.4, 0))
    cam.location = tgt + d * dist
    cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.resolution_x, scene.render.resolution_y = 960, 600
    scene.cycles.samples = 40
    scene.cycles.use_denoising = False
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    me.materials.clear()
    for o in scene.objects: o.hide_render = False

m_hl_cache = {}

# ============================================================== main
BUILDERS = {'compy': theropod, 'raptor': theropod, 'rex': theropod, 'trike': quadruped, 'stego': quadruped, 'bronto': quadruped, 'ptero': ptero}

def main():
    reset_scene()
    keys = [k for k in ['compy', 'raptor', 'trike', 'stego', 'bronto', 'ptero', 'rex'] if k in BUILDERS and (not ONLY or k in ONLY)]
    made = {}
    for k in keys:
        log('building', k)
        m = BUILDERS[k](k)
        made[k] = build(m)
        m_hl_cache[k] = m.sp['hl']
    if RENDERS:
        os.makedirs(RENDERS, exist_ok=True)
        for k, objs in made.items():
            for o in objs:
                o.hide_render = False
            render_preview(objs[1], os.path.join(RENDERS, k + '.png'), '3q')
            render_preview(objs[1], os.path.join(RENDERS, k + '_side.png'), 'side')
            render_preview(objs[1], os.path.join(RENDERS, k + '_head.png'), 'head')
            acc = {o.name.split('_', 1)[1]: o for o in objs[3:]}
            if acc:
                render_preview(objs[1], os.path.join(RENDERS, k + '_saddle_crown.png'), '3q', (acc['saddle'], acc['crown']))
                render_preview(objs[1], os.path.join(RENDERS, k + '_helm.png'), 'head', (acc['helm'],))
            log('rendered', k)
        for n in ('FLOOR', 'SUN', 'CAM'):
            o = bpy.data.objects.get(n)
            if o: bpy.data.objects.remove(o)
    for o in scene.objects: o.select_set(True)
    os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_yup=True, export_apply=False,
                              export_skins=True, export_influence_nb=4, export_colors=True, export_attributes=True,
                              export_normals=True, export_texcoords=False, export_materials='NONE', export_animations=False,
                              export_extras=True, export_morph=False, export_def_bones=False, export_tangents=False)
    log('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')
    pack_glb(OUT)
    log('packed', OUT, os.path.getsize(OUT) // 1024, 'KB')

def pack_glb(path):
    """Rewrite a GLB with compact vertex data: int8 normals, uint16 colours, uint8 masks and weights, uint16 indices."""
    import json, struct
    raw = open(path, 'rb').read()
    jl = struct.unpack_from('<I', raw, 12)[0]
    js = json.loads(raw[20:20 + jl])
    bl_ = struct.unpack_from('<I', raw, 20 + jl)[0]
    bin_ = raw[28 + jl:28 + jl + bl_]
    CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def read(i):
        a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]
        dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
        st = bv.get('byteStride', dt.itemsize * n)
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        buf = np.frombuffer(bin_, np.uint8, count=st * (a['count'] - 1) + dt.itemsize * n, offset=off)
        out = np.lib.stride_tricks.as_strided(buf, (a['count'], st), (st, 1))[:, :dt.itemsize * n].copy().view(dt).reshape(a['count'], n)
        return out
    out = bytearray(); views, accs = [], []
    def put(arr, ctype, typ, target=None, normalized=False, minmax=False):
        nonlocal out
        while len(out) % 4: out += b'\0'
        n = NC[typ]; dt = np.dtype(CT[ctype])
        a = np.ascontiguousarray(arr).astype(dt)
        stride = None
        if dt.itemsize * n % 4 and target != 34963:       # vertex elements start on 4 bytes; indices stay packed
            pad = (4 - dt.itemsize * n % 4) // dt.itemsize
            a = np.concatenate([a, np.zeros((len(a), pad), dt)], 1)
            stride = dt.itemsize * (n + pad)
        bv = {'buffer': 0, 'byteOffset': len(out), 'byteLength': a.nbytes}
        if stride: bv['byteStride'] = stride
        if target: bv['target'] = target
        out += a.astype(dt).tobytes(); views.append(bv)
        acc = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(arr), 'type': typ}
        if normalized: acc['normalized'] = True
        if minmax:
            acc['min'] = [float(x) for x in np.asarray(arr).min(0)]; acc['max'] = [float(x) for x in np.asarray(arr).max(0)]
        accs.append(acc)
        return len(accs) - 1
    for me in js['meshes']:
        for pr in me['primitives']:
            at = pr['attributes']; na = {}
            for k, i in at.items():
                v = read(i)
                if k == 'POSITION': na[k] = put(v.astype(np.float32), 5126, 'VEC3', 34962, minmax=True)
                elif k == 'NORMAL': na[k] = put(np.clip(np.round(v * 127), -127, 127), 5120, 'VEC3', 34962, True)
                elif k == 'COLOR_0': na[k] = put(np.clip(np.round(v * 65535), 0, 65535), 5123, 'VEC4' if v.shape[1] == 4 else 'VEC3', 34962, True)
                elif k == 'WEIGHTS_0':
                    q = np.round(v / np.maximum(v.sum(1, keepdims=True), 1e-9) * 255).astype(np.int32)
                    j = np.argmax(q, 1); q[np.arange(len(q)), j] += 255 - q.sum(1)
                    na[k] = put(q, 5121, 'VEC4', 34962, True)
                elif k == 'JOINTS_0': na[k] = put(v, 5121, 'VEC4', 34962)
                elif k.startswith('_'): na[k] = put(np.clip(np.round(v * 255), 0, 255), 5121, 'VEC4' if v.shape[1] == 4 else 'VEC3', 34962, True)
                else: na[k] = put(v, js['accessors'][i]['componentType'], js['accessors'][i]['type'], 34962)
            pr['attributes'] = na
            if 'indices' in pr:
                ix = read(pr['indices']).ravel()
                pr['indices'] = put(ix.reshape(-1, 1), 5123 if ix.max() < 65536 else 5125, 'SCALAR', 34963)
    for sk in js.get('skins', []):
        if 'inverseBindMatrices' in sk:
            sk['inverseBindMatrices'] = put(read(sk['inverseBindMatrices']).astype(np.float32), 5126, 'MAT4')
    js['accessors'] = accs; js['bufferViews'] = views
    while len(out) % 4: out += b'\0'
    js['buffers'] = [{'byteLength': len(out)}]
    js.setdefault('extensionsUsed', []); js.setdefault('extensionsRequired', [])
    for e in ('extensionsUsed', 'extensionsRequired'):
        if 'KHR_mesh_quantization' not in js[e]: js[e].append('KHR_mesh_quantization')
    jb = json.dumps(js, separators=(',', ':')).encode()
    while len(jb) % 4: jb += b' '
    total = 12 + 8 + len(jb) + 8 + len(out)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(jb), 0x4E4F534A)); f.write(jb)
        f.write(struct.pack('<II', len(out), 0x004E4942)); f.write(out)

if __name__ == '__main__':
    main()

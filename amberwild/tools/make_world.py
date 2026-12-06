# AMBERWILD: builds the island and everything on it in Blender.
#
#   blender -b --factory-startup -noaudio --python amberwild/tools/make_world.py -- amberwild/assets [--renders DIR]
#
# Writes two files the game loads:
#   terrain.glb  the height grid the game walks on (257 x 257 points, 3 m apart) and the colour of the ground at each
#                point, packed as AWT1 in the binary chunk of a GLB. The shape is the game's own island formula (ported here exactly) with Blender noise added:
#                ridged rock on the hills, gullies down the volcano, a lip on the crater. Colours come from the
#                biomes (sea floor, wet and dry sand, grass, jungle floor, layered rock, ash and basalt, the hot
#                crater) and Cycles ambient occlusion baked from the terrain itself. Flat places the game needs
#                (the camp, the outpost, the tyrant's basin, the lake) are left as the formula makes them.
#   world.glb    every model on the island, vertex coloured with AO baked in: conifer, jungle tree, palm, fern, bush,
#                berries, boulder, stone, stick, reeds, amber, the giant bones, the Red Hand outpost (palisade log,
#                gate, hut, totem, watch platform, banner), the eight build pieces, a cloud and the lava lake.
#                Trees, palms and bushes also come as <name>_lo, a quarter of the triangles, for far away.
# Everything is written in game space (x, y up, z) and converted for Blender by the kit in make_dinos.py.
import bpy, math, sys, os, time, struct, json
import numpy as np
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_dinos as K

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUTDIR = argv[0] if argv and not argv[0].startswith('--') else 'assets'
RENDERS = argv[argv.index('--renders') + 1] if '--renders' in argv else None
T0 = time.time()

def log(*a):
    print('[world %5.1fs]' % (time.time() - T0), *a, flush=True)

V, norm, lerp, hexc = K.V, K.norm, K.lerp, K.hexc
ss = K.smoothstep
UP = V(0, 1, 0)

# ============================================================== the game's island formula (02-world.js), exactly
WORLD, GN = 768, 256
CELL = WORLD / GN; HALF = WORLD / 2
POI = dict(spawn=(10, 262), volcano=(-50, -175), lake=(70, 40), outpost=(195, -20), rex=(-165, -40))

def hash2(x, y):
    x = np.trunc(np.asarray(x, np.float64)).astype(np.int64) & 0xffffffff
    y = np.trunc(np.asarray(y, np.float64)).astype(np.int64) & 0xffffffff
    h = (((x * 374761393) & 0xffffffff) + ((y * 668265263) & 0xffffffff)) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffffffff) / 4294967296.0

def vnoise(x, y):
    xi = np.floor(x); yi = np.floor(y); xf = x - xi; yf = y - yi
    u = xf * xf * (3 - 2 * xf); v = yf * yf * (3 - 2 * yf)
    a = hash2(xi, yi); b = hash2(xi + 1, yi); c = hash2(xi, yi + 1); d = hash2(xi + 1, yi + 1)
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v

def fbm(x, y, o=4):
    s = 0.0; a = .5; n = 0.0
    x = np.asarray(x, np.float64); y = np.asarray(y, np.float64)
    for i in range(o):
        s = s + vnoise(x, y) * a; n += a
        x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5
    return s / n

def dist(x, z, p):
    return np.hypot(x - p[0], z - p[1])

def height_raw(x, z):
    d = np.hypot(x, z) / 320 + (fbm(x * .004 + 40, z * .004 + 40, 3) - .5) * .35
    mask = ss(1, .5, d)
    h = -7 + mask * (9 + fbm(x * .0065, z * .0065, 5) * 38 + np.power(fbm(x * .02 + 7, z * .02 + 3, 3), 2) * 9)
    dv = dist(x, z, POI['volcano'])
    h = h + np.power(np.maximum(0, 1 - dv / 125), 1.7) * 105 * ss(0, .3, mask)
    h = h - ss(32, 6, dv) * 62
    k = ss(46, 16, dist(x, z, POI['lake']))
    return h + (-3.4 - h) * k

FLATS = [(POI['spawn'], 30, 1.9),
         (POI['outpost'], 46, max(6, float(height_raw(np.array([195.]), np.array([-20.]))[0]))),
         (POI['rex'], 50, max(5, float(height_raw(np.array([-165.]), np.array([-40.]))[0]) - 2))]

def height(x, z):
    h = height_raw(x, z)
    for p, R, y in FLATS:
        k = ss(R, R * .45, dist(x, z, p))
        h = h + (y - h) * k
    return h

# ============================================================== noise for shapes (numpy value noise in 3D)
def vn3(P, seed=0):
    p = np.asarray(P, np.float64)
    i = np.floor(p); f = p - i; u = f * f * (3 - 2 * f)
    i = i.astype(np.int64)
    def h(dx, dy, dz):
        x = (i[:, 0] + dx) & 0xffffffff; y = (i[:, 1] + dy) & 0xffffffff; z = (i[:, 2] + dz + seed * 7919) & 0xffffffff
        k = ((x * 374761393) + (y * 668265263) + (z * 1103515245)) & 0xffffffff
        k = ((k ^ (k >> 13)) * 1274126177) & 0xffffffff
        return ((k ^ (k >> 16)) & 0xffffffff) / 4294967296.0
    x0 = h(0, 0, 0) + (h(1, 0, 0) - h(0, 0, 0)) * u[:, 0]
    x1 = h(0, 1, 0) + (h(1, 1, 0) - h(0, 1, 0)) * u[:, 0]
    x2 = h(0, 0, 1) + (h(1, 0, 1) - h(0, 0, 1)) * u[:, 0]
    x3 = h(0, 1, 1) + (h(1, 1, 1) - h(0, 1, 1)) * u[:, 0]
    y0 = x0 + (x1 - x0) * u[:, 1]; y1 = x2 + (x3 - x2) * u[:, 1]
    return (y0 + (y1 - y0) * u[:, 2]) * 2 - 1

def fbm3(P, oct=4, seed=0, lac=2.03):
    P = np.asarray(P, np.float64); s = 0; a = .5; n = 0
    for o in range(oct):
        s = s + vn3(P, seed + o) * a; n += a; P = P * lac; a *= .5
    return s / n

# ============================================================== mesh building blocks (game space; return verts, tris)
def outward(v, t):
    """Wind a closed mesh so its faces look out (positive volume)."""
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    vol = np.einsum('ij,ij->i', a, np.cross(b, c)).sum()
    return t if vol >= 0 else t[:, ::-1].copy()

def lathe(prof, seg=10, caps=True, phase=0.0, wob=None):
    """Surface of revolution of prof = [(r, y)], optional wobble fn(angle, i) -> radius factor."""
    vs = []
    for i, (r, y) in enumerate(prof):
        for j in range(seg):
            a = 2 * math.pi * j / seg + phase
            k = wob(a, i) if wob else 1.0
            vs.append((r * k * math.sin(a), y, r * k * math.cos(a)))
    n = len(prof); tris = []
    for i in range(n - 1):
        for j in range(seg):
            a = i * seg + j; b = i * seg + (j + 1) % seg
            tris += [(a, b, a + seg), (b, b + seg, a + seg)]
    if caps:
        vs.append((0, prof[0][1], 0)); vs.append((0, prof[-1][1], 0))
        c0, c1 = len(vs) - 2, len(vs) - 1
        for j in range(seg):
            tris.append(((j + 1) % seg, j, c0))
            tris.append(((n - 1) * seg + j, (n - 1) * seg + (j + 1) % seg, c1))
    v = np.array(vs, float); t = np.array(tris)
    return v, outward(v, t) if caps else t

def xform(vt, R=None, p=(0, 0, 0), s=1.0):
    v, t = vt
    v = np.asarray(v, float) * s
    if R is not None: v = v @ np.asarray(R).T
    return v + np.asarray(p, float), t

def tube(pts, radii, seg=6, up=None):
    v, t = K.tube(pts, radii, seg=seg, up=up)
    return v, outward(v, t)

def ribbon(pts, widths, side, droop=None, zig=0.0):
    """A one-sided strip along pts (fronds, blades, cloth): width per point across `side` (array per point or one)."""
    pts = np.asarray(pts, float); n = len(pts)
    sides = np.asarray(side, float)
    if sides.ndim == 1: sides = np.tile(sides, (n, 1))
    vs = []
    for i in range(n):
        w = widths[i] * (1 - zig * (i % 2))
        d = droop[i] if droop is not None else np.zeros(3)
        vs += [pts[i] + sides[i] * w + d, pts[i], pts[i] - sides[i] * w + d]
    tris = []
    for i in range(n - 1):
        a = i * 3
        tris += [(a, a + 1, a + 3), (a + 1, a + 4, a + 3), (a + 1, a + 2, a + 4), (a + 2, a + 5, a + 4)]
    return np.array(vs), np.array(tris)

def cat(*parts):
    return K.cat(*[p for p in parts if p is not None and len(p[0])])

def ell(c, r, R=None, seg=10, rings=7):
    v, t = K.ell_mesh(c, r, R, seg=seg, rings=rings)
    return v, outward(v, t)

def sdf_mesh(name, fn, lo, hi, h, tris, smooth=2, sym=False):
    v, t = K.sculpt_fn(name, fn, lo, hi, h, tris, smooth=smooth, sym=sym)
    return v, outward(v, t)

def sd_sph(P, c, r):
    return np.linalg.norm(P - np.asarray(c, float), axis=1) - r

def sd_ell(P, c, r):
    return K.sd_ellipsoid(P, np.asarray(c, float), np.asarray(r, float))

def smin_all(ds, k):
    out = ds[0]
    for d in ds[1:]: out = K.smin(out, d, k)
    return out

def jitter(c, P, amt, scale=7.0, seed=0):
    """colour variation by position"""
    return c * (1 + amt * vn3(P * scale, seed))[:, None]

# ============================================================== Blender objects
OBJS = []        # exported to world.glb

def finish(name, vt, cols, ao=1.0, floor=.42, k=1.0, smooth=True, lo=None, keep=True):
    """Blender mesh with vertex colours and baked AO; lo = decimate ratio for a far version (<name>_lo)."""
    v, t = vt
    ob = K.mesh_from(name, np.asarray(v, float), np.asarray(t))
    me = ob.data
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    C = np.clip(np.asarray(cols, float), 0, 1)
    if ao:
        a = K.bake_ao(ob, ao)
        C = C * np.maximum(floor, 1 - (1 - a) * k)[:, None]
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).ravel())
    me.color_attributes.active_color = ca
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    if keep: OBJS.append(ob)
    msg = '  %-10s %5d verts %5d tris' % (name, len(me.vertices), len(t))
    if lo:
        me2 = me.copy(); me2.name = name + '_lo'
        o2 = bpy.data.objects.new(name + '_lo', me2); K.scene.collection.objects.link(o2)
        m = o2.modifiers.new('dec', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = lo
        K.apply_mods(o2)
        o2.data.color_attributes.active_color = o2.data.color_attributes['Col']
        o2.data.color_attributes.render_color_index = o2.data.color_attributes.active_color_index
        if keep: OBJS.append(o2)
        msg += ', lo %d tris' % len(o2.data.polygons)
    log(msg)
    return ob

def cols_of(v, c):
    return np.tile(hexc(c), (len(v), 1))

# ============================================================== the terrain
def terrain():
    iz, ix = np.mgrid[0:GN + 1, 0:GN + 1]
    X, Z = ix * CELL - HALF, iz * CELL - HALF
    H0 = height(X, Z)
    dv = dist(X, Z, POI['volcano'])
    keep = np.zeros_like(H0)                        # places the game needs as the formula makes them
    for p, R, y in FLATS: keep = np.maximum(keep, ss(R * 1.15, R * .5, dist(X, Z, p)))
    keep = np.maximum(keep, ss(54, 24, dist(X, Z, POI['lake'])))
    amp = ss(2.6, 10, H0) * (1 - keep) * ss(16, 30, dv)
    pts = np.stack([X.ravel(), Z.ravel()], 1)
    rid = np.array([noise.ridged_multi_fractal(Vector((x * .011, z * .011, .37)), 1.0, 2.1, 4, 1.0, 2.0, noise_basis='PERLIN_ORIGINAL') for x, z in pts]).reshape(X.shape)
    rid = (rid - rid.mean()) / (rid.std() + 1e-9)
    fine = np.array([noise.fractal(Vector((x * .03, z * .03, 1.9)), .55, 2.0, 3, noise_basis='PERLIN_ORIGINAL') for x, z in pts]).reshape(X.shape)
    wig = np.array([noise.noise(Vector((x * .02, z * .02, 4.2)), noise_basis='PERLIN_ORIGINAL') for x, z in pts]).reshape(X.shape)
    th = np.arctan2(X - POI['volcano'][0], Z - POI['volcano'][1])
    g = np.abs(np.sin(th * 9 + wig * 2.4))
    ridge = (np.sqrt(g) - .7) * ss(30, 48, dv) * ss(126, 70, dv)       # >0 on the ribs, <0 in the gullies
    rim = 2.2 * np.exp(-((dv - 33) / 5) ** 2)
    H = H0 + amp * (ss(8, 38, H0) * 2.4 * rid + .5 * fine) + ridge * 3.2 * (1 - keep) + rim * (1 - keep)
    # colours, by the same biomes the game uses (02-world.js biome()), with more going on inside each
    gx = np.zeros_like(H); gz = np.zeros_like(H)
    gx[:, 1:-1] = (H[:, 2:] - H[:, :-2]) / 6; gz[1:-1, :] = (H[2:, :] - H[:-2, :]) / 6
    S = np.hypot(gx, gz)
    n = fbm(X * .05, Z * .05, 3)
    f2 = fbm(X * .013 + 300, Z * .013 + 120, 3); f3 = fbm(X * .021 + 50, Z * .021 + 510, 3)
    fn = fbm(X * .19 + 7, Z * .19 + 3, 2)
    jf = fbm(X * .011 + 90, Z * .011 + 90, 3)
    water = H < .3; sand = (~water) & (H < 2.6)
    volc = (~water) & (~sand) & ((dv < 70) | ((dv < 125) & (H > 34)))
    rest = (~water) & (~sand) & (~volc)
    C = np.zeros(H.shape + (3,))
    c = lambda h: hexc(h)[None, None, :]
    L = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]
    sandW, sandD, wet, deep = c(0xa8905e), c(0xdcc694), c(0x8a7550), c(0x2a5560)
    cw = L(sandW, deep, ss(.3, -5, H)) * (1 - .22 * ss(.55, .7, f2))[..., None]
    cs = L(L(wet, sandW, ss(.3, 1.0, H)), sandD, ss(1.0, 2.3, H)) * (1 + .07 * (fn - .5))[..., None]
    cv = L(c(0x4c443f), c(0x262220), ss(30, 85, H) * .8 + n * .2)
    cv = L(cv, c(0x6b5d52), ss(0, .25, ridge) * .5)                      # ash on the ribs
    cv = L(cv, c(0x5a2a1a), ss(.6, .75, f3) * ss(110, 50, dv) * .45)     # rusty streaks
    cv = L(cv, c(0x8a2a12), ss(30, 8, dv) * .8)                          # the hot crater
    cv = L(cv, c(0xd0501a), ss(14, 4, dv) * .6)
    cp = L(c(0x6f9440), c(0x93a84e), n)
    cp = L(cp, c(0xa6a05a), ss(.58, .7, f2) * .55)                       # dry grass
    cp = L(cp, c(0x557f34), ss(7, 2.8, H) * .5)                          # lush by the water
    cj = L(c(0x3c6a2c), c(0x54813a), n)
    cj = L(cj, c(0x4f4430), ss(.6, .72, f3) * .5)                        # forest floor
    cr = L(cp, cj, ss(.47, .53, jf))
    rock = c(0x7b756b) * (.88 + .12 * np.sin(H * 1.1 + n * 7 + f3 * 5))[..., None]  # layered rock on the steep parts
    rock = L(rock, c(0x8c8470), ss(.62, .75, f3) * .4)
    cr = L(cr, rock, ss(.55, .95, S))
    cv = L(cv, rock * .7, ss(.9, 1.4, S) * .5)
    C[water] = cw[water]; C[sand] = cs[sand]; C[volc] = cv[volc]; C[rest] = cr[rest]
    near_o = dist(X, Z, POI['outpost']) < 19
    C[near_o] = C[near_o] * .4 + c(0xa8905e)[0, 0] * .6
    C = C * (1 + .06 * (fn - .5))[..., None]
    # ambient occlusion from the land itself
    quads = []
    N1 = GN + 1
    for j in range(GN):
        for i in range(GN):
            a = j * N1 + i
            quads.append((a, a + 1, a + N1 + 1, a + N1))
    verts = np.stack([X.ravel(), H.ravel(), Z.ravel()], 1)
    ob = K.mesh_from('terrain', verts, np.array(quads))
    ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons))
    if np.mean([p.normal.z for p in ob.data.polygons[:2000]]) < 0:
        ob.data.flip_normals()
    ao = K.bake_ao(ob, 38.0).reshape(H.shape)
    C = C * (.55 + .45 * ao)[..., None]
    log('terrain: heights %.1f..%.1f m, detail %.2f m rms, ao %.2f..%.2f' % (H.min(), H.max(), np.sqrt(np.mean((H - H0) ** 2)), ao.min(), ao.max()))
    return X, Z, H, C, ob

def write_terrain(path, H, C):
    """A GLB whose binary chunk is AWT1: uint32 points per side, int16 heights in centimetres (padded to 4 bytes),
    then sRGB bytes per point. GLB rather than a bare .bin so that hosts that take 3D models take it too."""
    n = H.shape[0]
    q = np.clip(np.round(H * 100), -32768, 32767).astype('<i2')
    srgb = np.where(C <= .0031308, C * 12.92, 1.055 * np.power(np.clip(C, 0, 1), 1 / 2.4) - .055)
    cb = np.clip(np.round(srgb * 255), 0, 255).astype(np.uint8)
    hpad = b'\0' * (-q.nbytes % 4)
    awt = b'AWT1' + struct.pack('<I', n) + q.tobytes() + hpad + cb.reshape(-1, 3).tobytes()
    awt += b'\0' * (-len(awt) % 4)
    coff = 8 + q.nbytes + len(hpad)
    J = {'asset': {'version': '2.0', 'generator': 'Amberwild make_world.py'},
         'buffers': [{'byteLength': len(awt)}],
         'bufferViews': [{'buffer': 0, 'byteOffset': 8, 'byteLength': q.nbytes, 'name': 'heights_cm_int16'},
                         {'buffer': 0, 'byteOffset': coff, 'byteLength': cb.size, 'name': 'ground_srgb_u8'}],
         'extras': {'format': 'AWT1', 'points': n, 'spacing_m': 3, 'origin_m': -384}}
    js = json.dumps(J, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(awt)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(awt), 0x004E4942)); f.write(awt)
    log('wrote', path, os.path.getsize(path) // 1024, 'KB')

# ============================================================== trees and plants
def frond(base, az, L, lift, width, n=10, droop=.5, zig=.45, twist=0.0):
    """A pinnate leaf: a midrib arching out along azimuth az, leaflets drooping on both sides."""
    d = V(math.sin(az), 0, math.cos(az)); side = V(math.cos(az), 0, -math.sin(az))
    pts, ws, dr = [], [], []
    for i in range(n):
        t = i / (n - 1)
        pts.append(base + d * L * t + UP * L * (lift * t - (lift + .35) * t * t))
        w = width * math.sin(math.pi * min(1, t * 1.08 + .04)) ** .7 * (1 - .35 * t)
        ws.append(w); dr.append(-UP * w * droop + d * w * .15)
    return ribbon(pts, ws, side, droop=dr, zig=zig), pts

def conifer():
    rnd = np.random.RandomState(3)
    ys = np.array([-.4, .15, .9, 2.4, 4.4, 6.4, 8.4, 9.9])
    rs = .3 * (1 - (ys + .4) / 10.6) + .06; rs[0] = .5; rs[1] = .4
    tv, tt = tube([V(.04 * math.sin(y), y, .04 * math.cos(y * 1.3)) for y in ys], rs, seg=7)
    tcol = lerp(hexc(0x4e3a28), hexc(0x8a6a4a), (.5 + .5 * vn3(tv * np.array([7, .7, 7])))[:, None])
    parts, cols = [(tv, tt)], [tcol]
    NT = 7
    for i in range(NT):
        f = i / (NT - 1)
        top = 3.9 + i * 1.08
        R = 2.7 * (1 - f) ** .8 + .5
        drop = 1.6 - .45 * f
        nb = 13 - i
        vs = [V(0, top, 0)]
        rim, mid = [], []
        for j in range(2 * nb):
            a = j / (2 * nb) * 2 * math.pi + i * .7 + rnd.uniform(-.06, .06)
            tip = j % 2 == 0
            r = R * (1.0 if tip else .72) * (1 + rnd.uniform(-.08, .08))
            y = top - drop * (1.0 if tip else .8) - (.22 if tip else 0)
            rim.append(V(r * math.sin(a), y, r * math.cos(a)))
            mid.append(V(r * .5 * math.sin(a), top - drop * .36 + .1, r * .5 * math.cos(a)))
        vs += mid + rim + [V(0, top - drop * 1.05, 0)]
        m = 2 * nb; tris = []
        for j in range(m):
            k = (j + 1) % m
            tris += [(0, 1 + j, 1 + k)]
            tris += [(1 + j, 1 + m + j, 1 + m + k), (1 + j, 1 + m + k, 1 + k)]
            tris += [(1 + m + k, 1 + m + j, 1 + 2 * m)]
        v = np.array(vs)
        rr = np.linalg.norm(v[:, [0, 2]], axis=1) / R
        under = np.zeros(len(v)); under[-1] = 1
        cl = lerp(hexc(0x1f3d26), hexc(0x4a7a3c) * (1 + .1 * (i % 2)), ss(.1, 1.0, rr)[:, None])
        cl[-1] = hexc(0x16281a)
        parts.append((v, np.array(tris))); cols.append(jitter(cl, v, .12, 1.3, i))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def jungle_tree():
    rnd = np.random.RandomState(5)
    ys = np.linspace(-.3, 5.6, 8)
    path = [V(.22 * math.sin(y * .5), y, .14 * math.sin(y * .33 + 1)) for y in ys]
    rs = .5 * (1 - (ys + .3) / 7.5) + .2; rs[0] = .68; rs[1] = .55
    parts = [tube(path, rs, seg=8)]
    for k in range(5):                                     # buttress roots
        a = k / 5 * 2 * math.pi + .4
        o = V(math.sin(a), 0, math.cos(a))
        parts.append(tube([o * 1.25 + UP * -.25, o * .7 + UP * .25, o * .3 + UP * 1.2, UP * 2.1], [.13, .16, .14, .06], seg=5))
    blobs = [(0, 7.5, 0, 2.6), (1.9, 6.7, .6, 2.0), (-1.7, 6.9, -.9, 2.1), (.3, 6.6, -1.9, 1.8), (-.6, 6.5, 1.8, 1.9), (1.1, 8.4, -.7, 1.5)]
    for k in range(9):
        a = k / 9 * 2 * math.pi + .3; e = .25 + .35 * (k % 3) / 2
        blobs.append((math.sin(a) * 2.9 * math.cos(e), 7.0 + 2.2 * math.sin(e), math.cos(a) * 2.9 * math.cos(e), 1.05 + .25 * (k % 2)))
    for (x, y, z, r) in blobs[1:5]:                        # branches into the canopy
        parts.append(tube([V(.2, 4.4, .1), V(x * .45, 5.6, z * .45), V(x * .8, y - .3, z * .8)], [.2, .14, .08], seg=5))
    wood = cat(*parts)
    wc = lerp(hexc(0x6e5640), hexc(0x9a7e5e), (.5 + .5 * vn3(wood[0] * np.array([5, .9, 5]))[:, None]))
    def can(P):
        ds = [sd_ell(P, (x, y, z), (r, r * .72, r)) for (x, y, z, r) in blobs]
        return smin_all(ds, .55) + .38 * fbm3(P * .9, 3, 11) + .14 * vn3(P * 2.8, 4)
    cv, ct = sdf_mesh('jungle_canopy', can, (-5.6, 4.2, -5.6), (5.6, 11.0, 5.6), .12, 900)
    nrm = K.vertex_normals(cv, ct)
    cc = lerp(hexc(0x24502a), hexc(0x5e9c44), ss(-.3, .9, nrm[:, 1])[:, None])
    cc = jitter(cc, cv, .16, .7, 2)
    cc = lerp(cc, hexc(0x8ab04a), (ss(.55, .8, vn3(cv * 1.1, 9)) * .35)[:, None])
    for k in range(4):                                     # a few hanging vines
        a = rnd.uniform(0, 2 * math.pi); r = rnd.uniform(1.6, 2.6)
        top = V(r * math.sin(a), 6.0, r * math.cos(a))
        L = rnd.uniform(1.6, 2.6)
        wood = cat(wood, tube([top, top - UP * L * .5 + V(.1, 0, .05), top - UP * L], [.03, .025, .015], seg=4))
        wc = np.concatenate([wc, np.tile(hexc(0x3a5a26), (len(wood[0]) - len(wc), 1))])
    v, t = cat(wood, (cv, ct))
    return (v, t), np.concatenate([wc, cc])

def palm():
    rnd = np.random.RandomState(7)
    pts = [V(0, -.3, 0)]; px = py = 0.0
    for i in range(5):
        t = .08 + i * .07
        px += math.sin(t) * 1.7; py += math.cos(t) * 1.7
        pts.append(V(px, py, 0))
    path = []
    for i in range(len(pts) - 1):                          # resample with rings
        for j in range(3):
            path.append(lerp(pts[i], pts[i + 1], j / 3))
    path.append(pts[-1])
    rs = [(.3 - .1 * i / len(path)) * (1.08 if i % 2 else 1.0) for i in range(len(path))]
    tv, tt = tube(path, rs, seg=8)
    ring = np.array([i // 8 for i in range(len(tv) - 2)] + [0, len(path) - 1])
    tc = np.where((ring % 2 == 0)[:, None], hexc(0x8a7350), hexc(0x6a573c))
    tc = jitter(tc, tv, .1, 4, 1)
    top = pts[-1] + V(0, .1, 0)
    parts, cols = [(tv, tt)], [tc]
    cv, ct = ell(top + V(0, -.05, 0), (.36, .3, .36), seg=8, rings=6)
    parts.append((cv, ct)); cols.append(np.tile(hexc(0x6a5838), (len(cv), 1)))
    NF = 13
    for k in range(NF):
        az = k / NF * 2 * math.pi + rnd.uniform(-.12, .12)
        old = k in (3, 9)
        L = rnd.uniform(3.6, 4.4) * (.85 if old else 1)
        (fv, ft), mid = frond(top, az, L, .55 - (.5 if old else 0) + rnd.uniform(-.1, .1), .62, n=11, droop=.55, zig=.42)
        tt_ = np.repeat(np.linspace(0, 1, 11), 3)
        base, tip = (hexc(0x8a7a40), hexc(0xa89a58)) if old else (hexc(0x3e7a32), hexc(0x78a84a))
        cl = lerp(base, tip, tt_[:, None] ** 1.3)
        cl[1::3] = lerp(cl[1::3], hexc(0xb8b060), .5)        # the midrib
        parts.append((fv, ft)); cols.append(jitter(cl, fv, .08, 3, k))
    for k in range(4):
        a = k / 4 * 2 * math.pi + .5
        c = top + V(.28 * math.sin(a), -.32 - .05 * (k % 2), .28 * math.cos(a))
        v, t = ell(c, (.17, .19, .17), seg=7, rings=5)
        parts.append((v, t)); cols.append(np.tile(hexc(0x5a4a22 if k % 2 else 0x6a7a30), (len(v), 1)))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def fern():
    rnd = np.random.RandomState(9)
    parts, cols = [], []
    for k in range(11):
        az = k / 11 * 2 * math.pi + rnd.uniform(-.15, .15)
        L = rnd.uniform(.62, .95)
        (fv, ft), _ = frond(V(0, .04, 0), az, L, 1.05 + rnd.uniform(-.2, .2), .16, n=8, droop=.3, zig=.55)
        tt_ = np.repeat(np.linspace(0, 1, 8), 3)
        cl = lerp(hexc(0x2f6a2a), hexc(0x7ab84c), tt_[:, None])
        parts.append((fv, ft)); cols.append(jitter(cl, fv, .1, 9, k))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

BUSH = [(0, .5, 0, .62), (.45, .42, .2, .48), (-.4, .44, -.25, .5), (.05, .4, -.5, .42), (-.1, .78, .15, .42)]
def bush_sdf(P):
    return smin_all([sd_sph(P, (x, y, z), r) for (x, y, z, r) in BUSH], .3) + .1 * fbm3(P * 3.2, 3, 21) + .035 * vn3(P * 11, 3)

def bush():
    v, t = sdf_mesh('bush', bush_sdf, (-1.2, -.3, -1.2), (1.2, 1.4, 1.2), .035, 420)
    nrm = K.vertex_normals(v, t)
    cl = lerp(hexc(0x22461f), hexc(0x4f8a3c), ss(-.4, .9, nrm[:, 1])[:, None])
    return (v, t), jitter(cl, v, .14, 4, 5)

def berries():
    rnd = np.random.RandomState(12)
    parts = []
    for i in range(10):
        a = rnd.uniform(0, 2 * math.pi); e = rnd.uniform(-.1, 1.0)
        d = V(math.cos(e) * math.sin(a), math.sin(e), math.cos(e) * math.cos(a))
        o = V(0, .45, 0) + d * 1.4
        p = None
        for s in np.linspace(0, 1.4, 60):
            if bush_sdf((o - d * s)[None])[0] < 0: p = o - d * s; break
        if p is None: continue
        for j in range(2):
            q = p + V(rnd.uniform(-.05, .05), rnd.uniform(-.04, .03), rnd.uniform(-.05, .05)) + d * .02
            parts.append(ell(q, (.06, .06, .06), seg=5, rings=4))
    v, t = cat(*parts)
    cl = jitter(np.tile(hexc(0xc81e4a), (len(v), 1)), v, .2, 20, 4)
    return (v, t), cl

# ============================================================== rocks and small things
def boulder():
    def f(P):
        q = P - V(0, .42, 0)
        d = sd_ell(P, (0, .42, 0), (1.0, .78, .95))
        cr = 1 - np.abs(vn3(P * 1.7, 31))                   # crags
        return d + .16 * fbm3(P * 1.3, 3, 30) - .1 * cr + .03 * vn3(P * 6, 2)
    v, t = sdf_mesh('boulder', f, (-1.5, -.6, -1.5), (1.5, 1.5, 1.5), .045, 320, smooth=1)
    nrm = K.vertex_normals(v, t)
    cl = lerp(hexc(0x6a665e), hexc(0x8e897e), (.5 + .5 * vn3(v * 2.2, 7))[:, None])
    cl = lerp(cl, hexc(0x5f7a45), (ss(.35, .8, nrm[:, 1]) * ss(-.3, .4, vn3(v * 1.4, 8)) * .85)[:, None])   # moss on top
    cl = lerp(cl, hexc(0xa8a070), (ss(.72, .8, vn3(v * 5, 9) * .5 + .5) * .6)[:, None])                     # lichen
    return (v, t), cl

def stone():
    def f(P):
        return sd_ell(P, (0, .08, 0), (.24, .13, .2)) + .035 * fbm3(P * 9, 2, 40)
    v, t = sdf_mesh('stone', f, (-.35, -.15, -.32), (.35, .3, .32), .014, 70, smooth=1)
    return (v, t), jitter(np.tile(hexc(0x8d8a84), (len(v), 1)), v, .12, 12, 1)

def stick():
    main = tube([V(-.46, .05, -.02), V(-.15, .06, .03), V(.15, .055, -.02), V(.46, .05, .02)], [.042, .038, .033, .026], seg=5)
    twig = tube([V(.05, .06, .0), V(.18, .065, .1), V(.3, .07, .17)], [.022, .018, .01], seg=4)
    v, t = cat(main, twig)
    x = v[:, 0]
    cl = lerp(hexc(0x6a4a2c), hexc(0x8a6a44), (.5 + .5 * vn3(v * np.array([4, 30, 30]), 3))[:, None])
    cl = lerp(cl, hexc(0xc09a6a), ss(.4, .47, np.abs(x))[:, None])
    return (v, t), cl

def reed():
    rnd = np.random.RandomState(14)
    parts, cols = [], []
    for i in range(8):
        a = i * 2.1; b = V(math.sin(a) * .16, 0, math.cos(a) * .16)
        h = 1.0 + (i % 3) * .3
        lean = V(math.sin(a + 1) * .18, 0, math.cos(a + 1) * .18)
        pts = [b, b + UP * h * .4 + lean * .2, b + UP * h * .75 + lean * .6, b + UP * h + lean * 1.2]
        side = norm(np.cross(UP, lean + V(.01, 0, 0)))
        v, t = ribbon(pts, [.035, .03, .02, .002], side)
        parts.append((v, t)); cols.append(lerp(hexc(0x5a8a3a), hexc(0xa8c070), np.repeat(np.linspace(0, 1, 4), 3)[:, None]))
    for i in range(3):
        a = i * 2.4 + .5; b = V(math.sin(a) * .1, 0, math.cos(a) * .1)
        h = 1.25 + i * .12
        top = b + UP * h + V(math.sin(a) * .06, 0, math.cos(a) * .06)
        v, t = tube([b, top], [.012, .01], seg=4); parts.append((v, t)); cols.append(np.tile(hexc(0x6a8a40), (len(v), 1)))
        v, t = tube([top - UP * .02, top + UP * .1, top + UP * .2], [.038, .042, .035], seg=6); parts.append((v, t)); cols.append(np.tile(hexc(0x5a3a22), (len(v), 1)))
        v, t = tube([top + UP * .2, top + UP * .3], [.006, .003], seg=3); parts.append((v, t)); cols.append(np.tile(hexc(0x6a8a40), (len(v), 1)))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def amber():
    parts = []
    for (p, r, s) in [((0, 0, 0), (0, 0), 1.0), ((.12, -.12, .05), (.5, .6), .62), ((-.1, -.14, -.06), (-.55, 2.2), .55)]:
        v, t = lathe([(0, -.36), (.11, -.24), (.12, .2), (0, .38)], seg=6)
        R = K.rot_y(r[1]) @ K.rot_z(r[0])
        parts.append(xform((v, t), R, p, s))
    v, t = cat(*parts)
    return (v, t), np.ones((len(v), 3))

# ============================================================== the giant bones
def bones():
    rnd = np.random.RandomState(17)
    parts, cols = [], []
    bc = lambda v: lerp(hexc(0xe9e2d0), hexc(0xb8ae96), (.5 + .5 * vn3(v * 2.5, 5))[:, None] * .6)
    spine = [V(0, 2.4 + .25 * math.sin(z * .25), z) for z in np.linspace(-6, 6.4, 15)]
    for i, p in enumerate(spine):                          # vertebrae with spines
        v, t = ell(p, (.34, .3, .36), seg=8, rings=6); parts.append((v, t))
        v, t = cone_up(p + UP * .2, p + UP * (.75 - .02 * abs(i - 7)) + V(0, 0, -.12), .12); parts.append((v, t))
    for i in range(14):                                    # tail, half buried
        z = -6.4 - i * .62
        p = V(0, 2.2 - i * .19, z)
        v, t = ell(p, (.26 * (1 - i / 18), .22 * (1 - i / 18), .28), seg=7, rings=5); parts.append((v, t))
    for i in range(8):                                     # ribs
        z = i * 1.3 - 4.5; s = 1 - abs(i - 3.5) * .09
        for sd in (1, -1):
            R = 2.6 * s
            P0, P1, P2 = V(sd * .25, 2.45, z), V(sd * R * 1.25, 3.1, z + .1), V(sd * R * .78, -.45, z + .28)
            us = np.linspace(0, 1, 10)
            pts = [(1 - u) ** 2 * P0 + 2 * u * (1 - u) * P1 + u * u * P2 for u in us]
            v, t = tube(pts, list(.17 - .09 * us), seg=6); parts.append((v, t))
    # the skull, lying at the front, and its jaw
    sk = V(.3, .95, 7.6)
    def skull(P):
        q = P - sk
        d = sd_ell(P, sk, (1.0, .95, 1.3))
        d = K.smin(d, sd_ell(P, sk + V(0, -.15, 1.35), (.7, .62, 1.1)), .4)
        d = K.smin(d, sd_ell(P, sk + V(0, .55, -.35), (.8, .45, .7)), .4)
        for s in (1, -1):
            d = np.maximum(d, -sd_sph(P, sk + V(s * .78, .25, .3), .34))      # eye sockets
            d = np.maximum(d, -sd_ell(P, sk + V(s * .62, -.25, -.45), (.25, .45, .4)))
        d = np.maximum(d, -sd_ell(P, sk + V(0, -.55, 1.2), (.6, .22, 1.3)))   # mouth
        return d + .05 * fbm3(P * 3, 2, 8)
    v, t = sdf_mesh('skull', skull, sk - V(1.6, 1.4, 1.8), sk + V(1.6, 1.4, 3.0), .06, 1400, sym=True)
    parts.append((v, t))
    for i in range(7):
        for s in (1, -1):
            z = sk[2] + .5 + i * .26
            b = sk + V(s * (.55 - i * .035), -.48, z - sk[2])
            v, t = cone_up(b, b + V(0, -.32 + i * .02, .04), .07); parts.append((v, t))
    jv, jt = tube([sk + V(.9, -.85, -.2), sk + V(.75, -.95, 1.2), sk + V(.35, -1.0, 2.3)], [.22, .17, .12], seg=6)
    parts.append((jv, jt))
    jv, jt = tube([sk + V(-.9, -.85, -.2), sk + V(-.75, -.95, 1.2), sk + V(-.35, -1.0, 2.3)], [.22, .17, .12], seg=6)
    parts.append((jv, jt))
    v, t = cat(*parts)
    cl = bc(v)
    cl = lerp(cl, hexc(0x9a8a6a), ss(.5, -.2, v[:, 1])[:, None] * .7)       # dirt where it meets the ground
    return (v, t), cl

def cone_up(base, tip, r, seg=6):
    v, t = K.cone_mesh(np.asarray(base, float), np.asarray(tip, float), r, seg=seg)
    return v, outward(v, t)

# ============================================================== the Red Hand outpost
W1, W2, RED = 0xa58462, 0x86684a, 0xc23a2e

def bark(v, a=W1, b=W2, sc=(6, .6, 6), seed=1):
    return lerp(hexc(b), hexc(a), (.5 + .5 * vn3(v * np.array(sc), seed))[:, None])

def stake(h=4.4, r=.27, tip=.7, seg=7, seed=0):
    rnd = np.random.RandomState(seed)
    prof = [(r * .96, -.5), (r, 0), (r * .98, h * .5), (r * .93, h), (r * .55, h + tip * .45), (0, h + tip)]
    v, t = lathe(prof, seg=seg, wob=lambda a, i: 1 + .05 * math.sin(a * 3 + i + seed))
    cl = bark(v, seed=seed)
    cl = lerp(cl, hexc(0xc9b78a), ss(h - .05, h + .1, v[:, 1])[:, None])       # carved point
    return (v, t), cl

def palisade_log():
    (v, t), cl = stake()
    band = (np.abs(v[:, 1] - 3.6) < .14)
    cl[band] = hexc(0x4a3420)
    return (v, t), cl

def gate():
    parts, cols = [], []
    for i in range(12):
        z = -3.1 + i * .56
        (v, t), cl = stake(h=3.3 + (i % 2) * .12, r=.2 + .02 * (i % 2), tip=.5, seg=6, seed=i)
        v = v + V(0, 0, z); parts.append((v, t)); cols.append(cl)
    for y in (1.0, 2.9):
        v, t = tube([V(.22, y, -3.45), V(.24, y + .03, 0), V(.22, y, 3.45)], [.15, .16, .15], seg=6)
        parts.append((v, t)); cols.append(bark(v, W2, 0x6a5038, seed=7))
        for i in range(0, 12, 2):
            v, t = ell(V(.16, y, -3.1 + i * .56), (.08, .2, .24), seg=6, rings=4)
            parts.append((v, t)); cols.append(np.tile(hexc(0x4a3420), (len(v), 1)))
    v, t = tube([V(.2, .9, -2.8), V(.2, 3.0, 2.8)], [.11, .11], seg=5); parts.append((v, t)); cols.append(bark(v, W2, 0x6a5038, seed=8))
    sk = V(-.38, 3.3, 0)
    v, t = ell(sk, (.42, .45, .38), seg=10, rings=7); parts.append((v, t)); cols.append(np.tile(hexc(0xe9e2d0), (len(v), 1)))
    v, t = ell(sk + V(-.32, -.12, 0), (.2, .22, .26), seg=8, rings=5); parts.append((v, t)); cols.append(np.tile(hexc(0xd8ceb6), (len(v), 1)))
    for s in (1, -1):
        v, t = ell(sk + V(-.33, .1, s * .17), (.08, .1, .09), seg=6, rings=4); parts.append((v, t)); cols.append(np.tile(hexc(0x1a1410), (len(v), 1)))
        pts = [sk + V(-.05, .25, s * .3), sk + V(-.2, .55, s * .65), sk + V(-.45, .95, s * .8), sk + V(-.7, 1.15, s * .7)]
        v, t = K.curved_cone(pts, [.11, .08, .05], seg=6); parts.append((v, outward(v, t))); cols.append(lerp(hexc(0xd8ceb6), hexc(0x8a7d66), np.linspace(0, 1, len(v))[:, None]))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def hut():
    parts, cols = [], []
    v, t = lathe([(2.52, -.15), (2.5, .3), (2.42, 1.2), (2.32, 2.25)], seg=24, wob=lambda a, i: 1 + .015 * math.sin(a * 24))
    ang = np.arctan2(v[:, 0], v[:, 2])
    weave = (np.sin(v[:, 1] * 9) * np.sin(ang * 18) > 0)
    cl = np.where(weave[:, None], hexc(0xb89a6a), hexc(0x8a6a45))
    cl = jitter(cl, v, .08, 3, 1)
    parts.append((v, t)); cols.append(cl)
    cone_r = lambda y: 3.3 * (1 - (y - 1.85) / 3.1)
    for k in range(3):                                      # thatch in three overlapping ragged layers on one cone
        y0 = 1.85 + k * .85; y1 = y0 + 1.25
        prof = [(cone_r(y0) + .06, y0 - .08), (cone_r((y0 + y1) / 2) + .1, (y0 + y1) / 2), (cone_r(y1) + .12, y1)] if k < 2 else \
               [(cone_r(y0) + .06, y0 - .08), (cone_r(y0 + .7) + .08, y0 + .7), (.16, 4.82), (0, 4.98)]
        v, t = lathe(prof, seg=28, caps=k == 2, wob=lambda a, i, k=k: 1 + (.07 * math.sin(a * 7 + k * 2) + .04 * math.sin(a * 23 + k)) * (i == 0))
        ang = np.arctan2(v[:, 0], v[:, 2])
        cl = lerp(hexc(0xa88c4a), hexc(0xd2b46a), (.5 + .5 * np.sin(ang * 40 + vn3(v * 3, k) * 3))[:, None] * .7)
        cl = lerp(cl, hexc(0x7a6434), ss(y0 + .25, y0 - .05, v[:, 1])[:, None] * .55)
        parts.append((v, t)); cols.append(cl)
    v, t = tube([V(0, 4.9, 0), V(.05, 5.5, .02)], [.1, .03], seg=5); parts.append((v, t)); cols.append(np.tile(hexc(0x6a5038), (len(v), 1)))
    # the doorway: a dark opening framed by two posts and a hide curtain half drawn
    v, t = K.ell_mesh(V(0, .85, 2.42), (.5, .85, .08), seg=10, rings=6); parts.append((v, outward(v, t))); cols.append(np.tile(hexc(0x1a1410), (len(v), 1)))
    for s in (1, -1):
        v, t = tube([V(s * .58, -.1, 2.47), V(s * .55, 1.9, 2.4)], [.08, .07], seg=5); parts.append((v, t)); cols.append(bark(v, seed=3))
    v, t = ribbon([V(-.5, 1.75, 2.53), V(-.48, 1.2, 2.56), V(-.42, .6, 2.55), V(-.38, .05, 2.53)], [.16, .18, .2, .2], V(1, 0, 0))
    parts.append((v, t)); cols.append(np.tile(hexc(0x8a5a30), (len(v), 1)))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def totem():
    parts, cols = [], []
    def add(vt, c):
        parts.append(vt); cols.append(np.tile(hexc(c), (len(vt[0]), 1)) if isinstance(c, int) else c)
    add(lathe([(.62, 0), (.6, .2), (.52, 1.3)], seg=10), RED)
    v, t = lathe([(.55, 1.2), (.58, 1.5), (.56, 2.1), (.5, 2.2)], seg=10)
    add((v, t), lerp(hexc(0xe9e2d0), hexc(0xc8bea6), (.5 + .5 * vn3(v * 4, 2))[:, None]))
    for s in (1, -1):
        add(ell(V(s * .24, 1.82, .5), (.14, .12, .08)), 0x1a1410)
        add(ell(V(s * .24, 1.82, .54), (.07, .07, .05)), 0xffb02e)
    add(ell(V(0, 1.5, .54), (.3, .08, .06)), 0x6a1a14)
    v, t = cone_up(V(0, 1.68, .48), V(0, 1.52, .85), .1); add((v, t), 0xd8ceb6)
    add(lathe([(.5, 2.1), (.52, 2.5), (.5, 3.0), (.44, 3.1)], seg=10), 0x2a2420)
    for s in (1, -1):                                        # wings
        pts = [V(s * .4, 3.15, 0), V(s * 1.0, 3.3, 0), V(s * 1.6, 3.15, 0)]
        v, t = ribbon(pts, [.3, .28, .2], V(0, 1, 0), zig=.0)
        v = np.concatenate([v + V(0, 0, .1), v - V(0, 0, .1)]); t = np.concatenate([t, t[:, ::-1] + len(v) // 2])
        add((v, t), RED)
        for j in range(4):
            b = V(s * (.7 + j * .28), 3.0, 0)
            add(cone_up(b, b + V(s * .08, -.55 + j * .06, 0), .08, seg=4), 0xe9e2d0 if j % 2 else RED)
    sk = V(0, 3.75, 0)
    add(ell(sk, (.5, .58, .6)), 0xe9e2d0)
    add(ell(sk + V(0, -.2, .42), (.3, .26, .35)), 0xd8ceb6)
    for s in (1, -1):
        add(ell(sk + V(s * .22, .05, .45), (.12, .12, .08)), 0x1a1410)
        pts = [sk + V(s * .3, .35, 0), sk + V(s * .55, .75, -.05), sk + V(s * .62, 1.15, -.15), sk + V(s * .5, 1.45, -.25)]
        v, t = K.curved_cone(pts, [.12, .09, .05], seg=6)
        add((v, outward(v, t)), lerp(hexc(0xe9e2d0), hexc(0x8a7d66), np.linspace(0, 1, len(v))[:, None]))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def platform():
    parts, cols = [], []
    for i in range(6):
        x = -1.08 + i * .432
        v, t = tube([V(x, 2.92, -1.3), V(x + .01, 2.93, 1.3)], [.11, .11], seg=5)
        v[:, 1] = np.clip(v[:, 1], 2.84, 3.0)
        parts.append((v, t)); cols.append(bark(v, W1, 0x9a7a58, sc=(3, 3, .8), seed=i))
    for (x, z) in [(-1.1, -1.1), (1.1, -1.1), (-1.1, 1.1), (1.1, 1.1)]:
        v, t = tube([V(x, -.3, z), V(x * .98, 2.0, z * .98), V(x * .97, 4.1, z * .97)], [.14, .13, .1], seg=6)
        parts.append((v, t)); cols.append(bark(v, seed=4))
    for (a, b) in [((-1.1, -1.1), (1.1, -1.1)), ((1.1, -1.1), (1.1, 1.1)), ((-1.1, 1.1), (-1.1, -1.1))]:
        for y in (3.45, 3.95):
            v, t = tube([V(a[0], y, a[1]), V(b[0], y, b[1])], [.06, .06], seg=5); parts.append((v, t)); cols.append(bark(v, W2, 0x6a5038, seed=6))
    for (a, b) in [((-1.1, -1.1), (1.1, 1.1)), ((1.1, -1.1), (-1.1, 1.1))]:
        v, t = tube([V(a[0], .4, a[1]), V(b[0], 2.6, b[1])], [.07, .07], seg=5); parts.append((v, t)); cols.append(bark(v, W2, 0x6a5038, seed=9))
    for s in (1, -1):                                        # ladder on the open side
        v, t = tube([V(s * .35, -.2, 1.85), V(s * .35, 3.0, 1.2)], [.05, .05], seg=5); parts.append((v, t)); cols.append(bark(v, seed=10))
    for k in range(7):
        f = (k + .5) / 7
        v, t = tube([V(-.38, -.2 + 3.2 * f, 1.85 - .65 * f), V(.38, -.2 + 3.2 * f, 1.85 - .65 * f)], [.035, .035], seg=4); parts.append((v, t)); cols.append(np.tile(hexc(0x8a6a48), (len(v), 1)))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def banner():
    nx, ny = 6, 9
    vs = []
    for j in range(ny):
        for i in range(nx):
            x = (i / (nx - 1) - .5) * 1.1
            y = .95 - j / (ny - 1) * 1.9
            if j == ny - 1: y += .35 * (1 - abs(i / (nx - 1) - .5) * 2)        # a swallowtail
            vs.append((x, y, .06 * math.sin(i * 1.3 + j * .7)))
    tris = []
    for j in range(ny - 1):
        for i in range(nx - 1):
            a = j * nx + i
            tris += [(a, a + nx, a + 1), (a + 1, a + nx, a + nx + 1)]
    v = np.array(vs, float)
    return (v, np.array(tris)), np.ones((len(v), 3))

# ============================================================== build pieces (same sizes as the game's)
def piece_floor():
    rnd = np.random.RandomState(21)
    parts, cols = [], []
    for i in range(6):
        x = -1.25 + i * .5
        hw = .23 + rnd.uniform(-.01, .01)
        v, t = box(V(x, -.06, rnd.uniform(-.04, .04)), V(hw, .06, 1.5 - rnd.uniform(0, .05)), rot=rnd.uniform(-.02, .02))
        parts.append((v, t)); cols.append(bark(v, 0xa8845a if i % 2 else 0xb8946a, 0x8a6a48, sc=(9, 9, .7), seed=i))
        for z in (-1.3, 1.3):
            v, t = ell(V(x, .002, z), (.03, .01, .03), seg=5, rings=3); parts.append((v, t)); cols.append(np.tile(hexc(0x3a3430), (len(v), 1)))
    for (x, z) in [(-1.35, -1.35), (1.35, -1.35), (-1.35, 1.35), (1.35, 1.35)]:
        v, t = tube([V(x, -2.45, z), V(x, -.05, z)], [.13, .11], seg=6); parts.append((v, t)); cols.append(bark(v, seed=3))
    for z in (-1.4, 1.4):
        v, t = tube([V(-1.5, -.18, z), V(1.5, -.18, z)], [.08, .08], seg=5); parts.append((v, t)); cols.append(bark(v, W2, 0x6a5038, seed=4))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def box(c, h, rot=0.0):
    v = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * h
    v = v @ K.rot_y(rot).T + c
    t = np.array([(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)])
    return v, outward(v, t)

def piece_wall(door=False):
    parts, cols = [], []
    for i in range(10):
        x = -1.35 + i * .3
        if door and 2 < i < 7:
            (v, t), cl = stake(h=.42, r=.075, tip=.12, seg=5, seed=i)
            v = v + V(x, 2.33, 0); parts.append((v, t)); cols.append(cl); continue
        (v, t), cl = stake(h=2.55 + (i % 3) * .06, r=.08, tip=.25, seg=6, seed=i)
        v = v + V(x, 0, 0); parts.append((v, t)); cols.append(lerp(cl, hexc(0xb8946a if i % 2 else 0xa8845a), .3))
    for y in ((2.3,) if door else (.6, 2.3)):
        v, t = tube([V(-1.5, y, .1), V(1.5, y, .1)], [.06, .06], seg=5); parts.append((v, t)); cols.append(bark(v, W2, 0x6a5038, seed=5))
        for i in range(0, 10, 3):
            if door and 2 < i < 7: continue
            v, t = ell(V(-1.35 + i * .3, y, .06), (.1, .07, .09), seg=6, rings=4); parts.append((v, t)); cols.append(np.tile(hexc(0x4a3420), (len(v), 1)))
    if door:
        v, t = tube([V(-.42, 2.5, .1), V(.42, 2.5, .1)], [.07, .07], seg=5); parts.append((v, t)); cols.append(bark(v, W2, 0x6a5038, seed=6))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def piece_roof():
    parts, cols = [], []
    v, t = box(V(0, 0, 0), V(1.7, .05, 1.7)); parts.append((v, t)); cols.append(bark(v, W2, 0x6a5038, seed=2))
    for i in range(9):
        z = -1.52 + i * .38
        v, t = lathe([(.001, -1.75), (.12, -1.7), (.13, 1.7), (.001, 1.75)], seg=6, caps=False)
        v = v[:, [1, 0, 2]] * V(1, .8, 1.7) + V(0, .12 + (i % 2) * .03, z)
        v, t = v, outward(v, t)
        cl = lerp(hexc(0xa88c4a), hexc(0xd2b46a), (.5 + .5 * np.sin(v[:, 0] * 30 + vn3(v * 4, i) * 2))[:, None])
        parts.append((v, t)); cols.append(cl)
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def piece_fire():
    rnd = np.random.RandomState(23)
    parts, cols = [], []
    for i in range(9):
        a = i / 9 * 2 * math.pi
        def f(P, c=V(math.sin(a) * .52, .08, math.cos(a) * .52), s=rnd.randint(100)):
            return sd_ell(P, c, (.17, .12, .15)) + .03 * vn3(P * 14, s)
        c = V(math.sin(a) * .52, .08, math.cos(a) * .52)
        v, t = sdf_mesh('fire_stone', f, c - .3, c + .3, .02, 50, smooth=1)
        parts.append((v, t)); cols.append(jitter(np.tile(hexc(0x77726a), (len(v), 1)), v, .15, 9, i))
    v, t = ell(V(0, .0, 0), (.42, .03, .42), seg=10, rings=4); parts.append((v, t)); cols.append(np.tile(hexc(0x2a2420), (len(v), 1)))
    for i in range(4):
        a = i * math.pi / 2 + .3
        b = V(math.sin(a) * .42, .02, math.cos(a) * .42)
        v, t = tube([b, b * .4 + UP * .3, UP * .55], [.06, .055, .04], seg=5)
        cl = lerp(hexc(0x5a4028), hexc(0x1a1210), ss(.15, .45, v[:, 1])[:, None])
        parts.append((v, t)); cols.append(cl)
    for i in range(6):
        a = rnd.uniform(0, 6.3); r = rnd.uniform(.05, .3)
        v, t = ell(V(math.sin(a) * r, .03, math.cos(a) * r), (.05, .03, .05), seg=5, rings=3); parts.append((v, t)); cols.append(np.tile(hexc(0xff7a20), (len(v), 1)))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def piece_bed():
    parts, cols = [], []
    for s in (1, -1):
        v, t = tube([V(s * .48, .12, -1.0), V(s * .48, .12, 1.0)], [.08, .08], seg=6); parts.append((v, t)); cols.append(bark(v, seed=1))
    for z in (-.98, .98):
        v, t = tube([V(-.52, .12, z), V(.52, .12, z)], [.07, .07], seg=6); parts.append((v, t)); cols.append(bark(v, W2, 0x6a5038, seed=2))
    v, t = ell(V(0, .24, 0), (.47, .08, .96), seg=12, rings=5); parts.append((v, t)); cols.append(lerp(hexc(0xb89a6a), hexc(0xd8c08a), (.5 + .5 * np.sin(v[:, 2] * 30))[:, None]))
    def fur(P):
        return sd_ell(P, (0, .31, -.3), (.47, .05, .62)) + .012 * vn3(P * 30, 4)
    v, t = sdf_mesh('bed_fur', fur, (-.6, .15, -1.0), (.6, .45, .4), .02, 300, smooth=1)
    parts.append((v, t)); cols.append(jitter(np.tile(hexc(0x8a5a30), (len(v), 1)), v, .18, 14, 3))
    v, t = ell(V(0, .34, .72), (.3, .07, .16), seg=10, rings=5); parts.append((v, t)); cols.append(np.tile(hexc(0xd8ceb0), (len(v), 1)))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def piece_torch():
    parts, cols = [], []
    v, t = tube([V(0, 0, 0), V(.01, .9, 0), V(0, 1.68, .01)], [.05, .042, .035], seg=6); parts.append((v, t)); cols.append(bark(v, W2, 0x6a5038, seed=3))
    v, t = lathe([(.05, 1.62), (.085, 1.66), (.09, 1.78), (.07, 1.86)], seg=8); parts.append((v, t))
    cols.append(lerp(hexc(0x3a2a1c), hexc(0x1a1410), ss(1.7, 1.86, v[:, 1])[:, None]))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

def piece_spikes():
    parts, cols = [], []
    v, t = tube([V(-1.45, .35, 0), V(1.45, .35, 0)], [.1, .1], seg=7); parts.append((v, t)); cols.append(bark(v, seed=2))
    for i in range(7):
        x = -1.2 + i * .4; s = 1 if i % 2 else -1
        d = norm(V(0, math.cos(.7), s * math.sin(.7)))
        b = V(x, .65, s * .25) - d * .75
        (v, t), cl = stake(h=1.1, r=.07, tip=.4, seg=5, seed=i)
        R = np.stack([V(1, 0, 0), d, np.cross(V(1, 0, 0), d)], 1)
        v = (v + V(0, .5, 0)) @ R.T + b
        parts.append((v, t)); cols.append(cl)
        v, t = ell(V(x, .35, 0), (.08, .13, .13), seg=6, rings=4); parts.append((v, t)); cols.append(np.tile(hexc(0x4a3420), (len(v), 1)))
    v, t = cat(*parts)
    return (v, t), np.concatenate(cols)

# ============================================================== sky and fire
def cloud():
    lumps = [((i - 2) * 11, (i % 2) * 2.5, (i % 3 - 1) * 6, 9 + i % 3 * 3) for i in range(5)]
    def f(P):
        ds = [sd_ell(P, (x, y, z), (r * 1.5, r * .5, r * 1.1)) for (x, y, z, r) in lumps]
        return smin_all(ds, 4.0) + 1.6 * fbm3(P * .12, 3, 50)
    v, t = sdf_mesh('cloud', f, (-46, -10, -26), (46, 12, 26), .9, 700)
    cl = lerp(hexc(0xb9c4d0), hexc(0xffffff), ss(-4, 4, v[:, 1])[:, None])
    return (v, t), cl

def lava():
    nr, na = 11, 44
    vs = [(0, 0, 0)]
    for i in range(1, nr + 1):
        r = 15 * i / nr
        for j in range(na):
            a = j / na * 2 * math.pi + i * .13
            vs.append((r * math.sin(a), .12 * math.sin(a * 5 + i), r * math.cos(a)))
    tris = []
    for j in range(na): tris.append((0, 1 + j, 1 + (j + 1) % na))
    for i in range(nr - 1):
        for j in range(na):
            a = 1 + i * na + j; b = 1 + i * na + (j + 1) % na
            tris += [(a, a + na, b), (b, a + na, b + na)]
    v = np.array(vs, float); t = np.array(tris)
    t = t if K.vertex_normals(v, t)[:, 1].mean() > 0 else t[:, ::-1]
    # crust plates (cells of a jittered grid) with glowing cracks between them
    rnd = np.random.RandomState(4)
    seeds = np.array([(x + rnd.uniform(-1.4, 1.4), z + rnd.uniform(-1.4, 1.4)) for x in np.arange(-16, 17, 3.2) for z in np.arange(-16, 17, 3.2)])
    d = np.sqrt(((v[:, None, [0, 2]] - seeds[None]) ** 2).sum(-1)); d.sort(1)
    edge = d[:, 1] - d[:, 0]
    crack = ss(.9, .15, edge)
    rr = np.linalg.norm(v[:, [0, 2]], axis=1)
    cl = lerp(hexc(0x3a1610), hexc(0xffb030), crack[:, None])
    cl = lerp(cl, hexc(0xff6a14), ss(10, 15, rr)[:, None] * .7)
    return (v, t), cl

# ============================================================== main
GEN = [('conifer', conifer, dict(ao=3.0, lo=.3)), ('jungle', jungle_tree, dict(ao=3.0, lo=.3)), ('palm', palm, dict(ao=2.0, lo=.4)),
       ('fern', fern, dict(ao=.5)), ('bush', bush, dict(ao=.8, lo=.4)), ('berries', berries, dict(ao=.3, floor=.6)),
       ('boulder', boulder, dict(ao=1.2, lo=.45)), ('stone', stone, dict(ao=.2)), ('stick', stick, dict(ao=.15)), ('reed', reed, dict(ao=.4)),
       ('amber', amber, dict(ao=0)), ('bones', bones, dict(ao=3.0, floor=.35)),
       ('log', palisade_log, dict(ao=1.0)), ('gate', gate, dict(ao=1.5)), ('hut', hut, dict(ao=2.5)), ('totem', totem, dict(ao=1.0)),
       ('plat', platform, dict(ao=1.5)), ('banner', banner, dict(ao=0)),
       ('floor', piece_floor, dict(ao=1.0)), ('wall', piece_wall, dict(ao=1.0)), ('door', lambda: piece_wall(True), dict(ao=1.0)),
       ('roof', piece_roof, dict(ao=.8)), ('fire', piece_fire, dict(ao=.5)), ('bed', piece_bed, dict(ao=.6)), ('torch', piece_torch, dict(ao=.3)),
       ('spikes', piece_spikes, dict(ao=.8)), ('cloud', cloud, dict(ao=0)), ('lava', lava, dict(ao=0))]

def lineup(names, path, gap=1.0, height=600):
    objs = [bpy.data.objects[n] for n in names]
    mat = K.preview_mat()
    xs = 0.0; placed = []
    for o in objs:
        o.data.materials.clear(); o.data.materials.append(mat)
        bb = np.array([o.matrix_world @ v.co for v in o.data.vertices])
        w = bb[:, 0].max() - bb[:, 0].min()
        o.location = (xs - bb[:, 0].min(), 0, 0); xs += w + gap; placed.append(o)
    bpy.context.view_layer.update()
    for o in K.scene.objects: o.hide_render = o not in placed and o.type == 'MESH' and not o.name.startswith('FLOOR')
    allb = np.array([o.matrix_world @ v.co for o in placed for v in o.data.vertices])
    lo, hi = allb.min(0), allb.max(0); c = (lo + hi) / 2; size = float(max(hi[0] - lo[0], (hi[2] - lo[2]) * 2.2))
    if not bpy.data.objects.get('FLOOR'):
        bpy.ops.mesh.primitive_plane_add(size=2000); fl = bpy.context.active_object; fl.name = 'FLOOR'
        fm = bpy.data.materials.new('FLOORM'); fm.use_nodes = True
        fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.32, 0.36, 0.26, 1); fl.data.materials.append(fm)
        sun = bpy.data.lights.new('SUN', 'SUN'); sun.energy = 3.5; sun.angle = 0.15
        so = bpy.data.objects.new('SUN', sun); K.scene.collection.objects.link(so); so.rotation_euler = (math.radians(48), 0, math.radians(-30))
        K.scene.world = K.scene.world or bpy.data.worlds.new('W'); K.scene.world.use_nodes = True
        bg = K.scene.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.55, 0.68, 0.85, 1); bg.inputs['Strength'].default_value = 0.9
        cd = bpy.data.cameras.new('CAM'); cam = bpy.data.objects.new('CAM', cd); K.scene.collection.objects.link(cam); K.scene.camera = cam
    bpy.data.objects['FLOOR'].location = (c[0], c[1], lo[2] + .02)
    cam = bpy.data.objects['CAM']; cam.data.lens = 40
    d = Vector((0.12, -1, 0.42)).normalized()
    cam.location = Vector(c) + d * size * 1.2
    cam.rotation_euler = (Vector(c) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    K.scene.render.resolution_x, K.scene.render.resolution_y = 1800, height
    K.scene.cycles.samples = 48; K.scene.cycles.use_denoising = False
    K.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for o in placed:
        o.location = (0, 0, 0); o.data.materials.clear()
    for o in K.scene.objects: o.hide_render = False

def main():
    K.reset_scene()
    os.makedirs(OUTDIR, exist_ok=True)
    X, Z, H, C, tob = terrain()
    write_terrain(os.path.join(OUTDIR, 'terrain.glb'), H, C)
    if RENDERS:
        os.makedirs(RENDERS, exist_ok=True)
        np.save(os.path.join(RENDERS, 'terrain_C.npy'), C); np.save(os.path.join(RENDERS, 'terrain_H.npy'), H)
    bpy.data.objects.remove(tob)
    for name, fn, kw in GEN:
        vt, cols = fn()
        finish(name, vt, cols, **kw)
    path = os.path.join(OUTDIR, 'world.glb')
    for o in K.scene.objects: o.select_set(o in OBJS)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                              export_skins=False, export_colors=True, export_attributes=False, export_normals=True,
                              export_texcoords=False, export_materials='NONE', export_animations=False, export_extras=False,
                              export_morph=False, export_tangents=False)
    log('wrote', path, os.path.getsize(path) // 1024, 'KB')
    K.pack_glb(path)
    log('packed', path, os.path.getsize(path) // 1024, 'KB')
    if RENDERS:
        lineup(['conifer', 'jungle', 'palm', 'fern', 'bush', 'berries', 'boulder', 'stone', 'stick', 'reed', 'amber'], os.path.join(RENDERS, 'plants.png'))
        lineup(['bones', 'log', 'gate', 'hut', 'totem', 'plat', 'banner'], os.path.join(RENDERS, 'outpost.png'), gap=1.5)
        lineup(['floor', 'wall', 'door', 'roof', 'fire', 'bed', 'torch', 'spikes'], os.path.join(RENDERS, 'pieces.png'), gap=.6)
        lineup(['conifer_lo', 'jungle_lo', 'palm_lo', 'bush_lo', 'boulder_lo', 'lava'], os.path.join(RENDERS, 'lo.png'))
        log('rendered')

if __name__ == '__main__':
    main()

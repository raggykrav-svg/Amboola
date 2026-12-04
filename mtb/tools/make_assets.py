# Amboola MTB: builds the detailed scenery models in Blender and exports them as one GLB.
#
#   blender -b --factory-startup -noaudio --python mtb/tools/make_assets.py -- mtb/assets/mtb-assets.glb
#
# Every model is made from code (no downloads) and coloured per vertex; trees, bushes and rocks have Cycles
# ambient occlusion baked into their colours (buildings are painted), so the game gets depth without textures. Models (glTF, +Y up):
#   tree_pine, tree_fir, tree_larch   conifers with drooping, jagged branch layers (~11-12 m)
#   tree_juniper, tree_sage, tree_shrub
#   rock_0 .. rock_3                  craggy boulders, about 1 m radius, grey (the game tints them)
#   city_ground, city_floor, city_floor_bal, city_tower   8 x 8 m building floors, 3.2 m tall, walls white
#   city_roof, city_roof_pitch        roof tops (not tinted by the house colour)
import bpy, bmesh, math, random, sys
from mathutils import Vector, noise, Matrix

OUT = sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 32


def lin(hexstr, k=1.0):
    """sRGB hex -> linear rgba (Blender colour attributes are linear)."""
    h = hexstr.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255 * k
        c = min(1.0, c)
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


class Builder:
    """A bmesh with a per-vertex colour layer; parts are added with a colour each."""
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.col = self.bm.verts.layers.float_color.new('Col')

    def paint(self, verts, c):
        for v in verts:
            v[self.col] = c

    def box(self, cx, cy, cz, sx, sy, sz, c, rot=0.0):
        # Blender: X right, Y depth, Z up. cx, cy, cz = centre; sizes along x, y, z
        r = bmesh.ops.create_cube(self.bm, size=1.0)
        vs = r['verts']
        m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1))
        bmesh.ops.transform(self.bm, matrix=m, verts=vs)
        self.paint(vs, c)
        return vs

    def finish(self, ao=True, ao_strength=1.0):
        me = bpy.data.meshes.new(self.name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(self.name, me)
        scene.collection.objects.link(ob)
        # the exporter writes the active colour attribute only
        me.color_attributes.active_color = me.color_attributes['Col']
        me.color_attributes.render_color_index = me.color_attributes.active_color_index
        if ao:
            bake_ao(ob, ao_strength)
        return ob


def bake_ao(ob, strength, floor=0.42):
    """Cycles AO baked into a second colour attribute, then multiplied into the base colours.
    Each model is baked on its own (the others are hidden), and the darkening is capped at `floor`."""
    me = ob.data
    for o in scene.objects: o.hide_render = o is not ob
    base = me.color_attributes['Col']
    aoa = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
    me.color_attributes.active_color = aoa
    mat = bpy.data.materials.new(ob.name + '_bake'); mat.use_nodes = True
    me.materials.append(mat)
    for o in scene.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    scene.render.bake.target = 'VERTEX_COLORS'
    scene.cycles.bake_type = 'AO'
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    for i in range(len(base.data)):
        a = aoa.data[i].color[0]
        a = max(floor, 1.0 - (1.0 - a) * strength)
        c = base.data[i].color
        base.data[i].color = (c[0] * a, c[1] * a, c[2] * a, 1.0)
    me.color_attributes.remove(me.color_attributes['AO'])
    me.color_attributes.active_color = me.color_attributes['Col']
    me.materials.clear()
    for o in scene.objects: o.hide_render = False


# ------------------------------------------------------------------ conifers
def conifer(name, H, R0, layers, green, tip, seed, droop=0.45, jag=14, slim=0.82, bark='#4a3424'):
    rnd = random.Random(seed)
    b = Builder(name)
    bm = b.bm
    # trunk: a tapered 7-sided cylinder
    r = bmesh.ops.create_cone(bm, cap_ends=False, segments=7, radius1=0.26, radius2=0.05, depth=H * 0.95)
    bmesh.ops.translate(bm, vec=(0, 0, H * 0.475), verts=r['verts'])
    for v in r['verts']:
        v[b.col] = lin(bark, 0.8 + 0.3 * rnd.random())
    g0, gt = lin(green), lin(tip)
    for k in range(layers):
        t = k / (layers - 1)
        y = H * (0.16 + 0.78 * t)
        rad = R0 * (1 - t * slim) * (0.88 + 0.24 * rnd.random())
        hgt = rad * 0.9 + 0.5
        rot = rnd.random() * math.tau
        top = bm.verts.new((0, 0, y + hgt * 0.55))
        inner, rim = [], []
        for i in range(jag):
            a = rot + i / jag * math.tau
            ri = rad * 0.5 * (0.9 + 0.2 * rnd.random())
            inner.append(bm.verts.new((math.cos(a) * ri, math.sin(a) * ri, y + hgt * 0.12)))
            # jagged drooping tips: every other rim vertex reaches further out and lower
            far = 1.0 if i % 2 == 0 else 0.68
            rr = rad * far * (0.85 + 0.3 * rnd.random())
            rim.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, y - droop * rad * far + 0.15 * rnd.random())))
        under = bm.verts.new((0, 0, y - droop * rad * 0.35))
        for i in range(jag):
            j = (i + 1) % jag
            bm.faces.new((top, inner[i], inner[j]))
            bm.faces.new((inner[i], rim[i], rim[j], inner[j]))
            bm.faces.new((rim[j], rim[i], under))
        shade = 0.82 + 0.3 * t
        top[b.col] = tuple(min(1, c * shade * 1.05) for c in gt[:3]) + (1,)
        for v in inner: v[b.col] = tuple(c * shade for c in g0[:3]) + (1,)
        for i, v in enumerate(rim):
            mix = 0.75 if i % 2 == 0 else 0.35
            v[b.col] = tuple((g0[c] * (1 - mix) + gt[c] * mix) * shade for c in range(3)) + (1,)
        under[b.col] = tuple(c * 0.45 for c in g0[:3]) + (1,)
    return b.finish(ao_strength=0.85)


# ------------------------------------------------------------------ blobby bushes (juniper, sage, shrub)
def blob(b, center, radius, squash, c_top, c_bot, seed, sub=1):
    r = bmesh.ops.create_icosphere(b.bm, subdivisions=sub, radius=radius)
    vs = r['verts']
    for v in vs:
        p = v.co
        n = noise.noise(Vector((p.x * 1.7 + seed, p.y * 1.7, p.z * 1.7)))
        v.co = Vector((p.x * (1 + 0.28 * n), p.y * (1 + 0.28 * n), p.z * squash * (1 + 0.22 * n))) + Vector(center)
        h = (p.z / radius) * 0.5 + 0.5
        v[b.col] = tuple(c_bot[i] * (1 - h) + c_top[i] * h for i in range(3)) + (1,)
    return vs


def juniper(name, seed):
    rnd = random.Random(seed)
    b = Builder(name)
    bark = lin('#5a4330')
    # a twisted trunk of three leaning segments
    pts = [Vector((0, 0, 0)), Vector((0.15, 0.05, 0.7)), Vector((-0.1, 0.12, 1.4)), Vector((0.05, -0.05, 2.0))]
    for a, c in zip(pts, pts[1:]):
        d = c - a
        r = bmesh.ops.create_cone(b.bm, cap_ends=False, segments=5, radius1=0.14, radius2=0.09, depth=d.length)
        rot = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        bmesh.ops.transform(b.bm, matrix=Matrix.Translation((a + c) / 2) @ rot, verts=r['verts'])
        b.paint(r['verts'], bark)
    for k, (x, y, z, rr) in enumerate([(0.2, 0.1, 1.6, 1.05), (-0.65, -0.2, 2.15, 0.85), (0.55, -0.45, 2.35, 0.8), (0.0, 0.5, 2.6, 0.75), (-0.15, -0.1, 2.95, 0.6)]):
        blob(b, (x, y, z), rr, 0.75, lin('#6f7f48'), lin('#34421f'), seed + k, sub=2)
    return b.finish(ao_strength=0.9)


def bush(name, seed, specs, sub=2):
    b = Builder(name)
    for k, (x, y, z, rr, sq, top, bot) in enumerate(specs):
        blob(b, (x, y, z), rr, sq, lin(top), lin(bot), seed + k * 3, sub)
    return b.finish(ao_strength=0.9)


# ------------------------------------------------------------------ rocks
def rock(name, seed, stretch):
    b = Builder(name)
    r = bmesh.ops.create_icosphere(b.bm, subdivisions=4, radius=1.0)
    off = Vector((seed * 3.1, seed * 1.7, seed * 0.9))
    for v in r['verts']:
        p = v.co.copy()
        big = noise.fractal(p * 0.9 + off, 0.6, 2.0, 3)
        sharp = noise.ridged_multi_fractal(p * 2.2 + off, 0.8, 2.2, 3, 0.9, 2.0)
        k = 0.82 + 0.28 * big + 0.07 * sharp
        q = Vector((p.x * k * stretch[0], p.y * k * stretch[1], p.z * k * stretch[2]))
        if q.z < -0.25: q.z = -0.25 + (q.z + 0.25) * 0.25          # flattened underside (sits on the ground)
        v.co = q
        # grey with darker cracks and lighter upper faces; the game tints it with the venue's rock colour
        g = 0.78 + 0.18 * (p.z * 0.5 + 0.5) - 0.12 * max(0.0, sharp - 0.6)
        v[b.col] = (g, g, g, 1)
    # facet it: collapse to about a quarter of the triangles for a chiselled look
    ob = b.finish(ao=False)
    mod = ob.modifiers.new('dec', 'DECIMATE'); mod.ratio = 0.28
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier='dec')
    bake_ao(ob, 0.9)
    return ob


# ------------------------------------------------------------------ city buildings: 8 x 8 m floors, 3.2 m tall
W, FH = 8.0, 3.2
WALL, FRAME, GLASS, SILL, DARK = lin('#ffffff'), lin('#f4f1ea'), lin('#2b3644'), lin('#cfcac0'), lin('#3a3430')


def faces4():
    # (outward normal x, y), and the axis along the face
    return [((0, -1), (1, 0)), ((0, 1), (-1, 0)), ((-1, 0), (0, -1)), ((1, 0), (0, 1))]


def window(b, nx, ny, ax, ay, u, z0, ww, wh, inset_glass=True, shutters=False):
    """A window on the face with outward normal (nx, ny), at distance u along the face, sill height z0."""
    half = W / 2
    cx, cy = nx * half + ax * u, ny * half + ay * u
    rot = math.atan2(ax and ay or ay, ax) if False else math.atan2(ay, ax)
    # glass (just proud of the wall), a frame around it, a sill below, a lintel above
    b.box(cx + nx * 0.02, cy + ny * 0.02, z0 + wh / 2, ww, 0.04, wh, GLASS, rot)
    f = 0.12
    for dz in (0, wh):
        b.box(cx + nx * 0.06, cy + ny * 0.06, z0 + dz, ww + 2 * f, 0.1, f, FRAME, rot)
    for du in (-ww / 2, ww / 2):
        b.box(cx + ax * du + nx * 0.06, cy + ay * du + ny * 0.06, z0 + wh / 2, f, 0.1, wh, FRAME, rot)
    b.box(cx + ax * 0 + nx * 0.07, cy + ay * 0 + ny * 0.07, z0 + wh / 2, 0.06, 0.08, wh, FRAME, rot)   # mullion
    b.box(cx + nx * 0.14, cy + ny * 0.14, z0 - 0.08, ww + 0.4, 0.28, 0.12, SILL, rot)
    if shutters:
        for s in (-1, 1):
            b.box(cx + ax * s * (ww / 2 + 0.38) + nx * 0.06, cy + ay * s * (ww / 2 + 0.38) + ny * 0.06, z0 + wh / 2, 0.6, 0.06, wh + 0.1, lin('#ffffff', 0.9), rot)


def floor_module(name, balcony=False, tower=False):
    b = Builder(name)
    # the wall block (slightly inset so the corners read)
    b.box(0, 0, FH / 2, W, W, FH, WALL)
    # a cornice band at the top of every floor
    b.box(0, 0, FH - 0.12, W + 0.18, W + 0.18, 0.22, SILL)
    for (nx, ny), (ax, ay) in faces4():
        if tower:
            # a glass curtain wall band with thin vertical mullions
            rot = math.atan2(ay, ax)
            b.box(nx * (W / 2 + 0.02), ny * (W / 2 + 0.02), FH * 0.52, W - 0.6, 0.04, FH * 0.72, lin('#6f8aa6'), rot)
            for i in range(7):
                u = -W / 2 + 0.3 + i * (W - 0.6) / 6
                b.box(nx * (W / 2 + 0.06) + ax * u, ny * (W / 2 + 0.06) + ay * u, FH * 0.52, 0.08, 0.1, FH * 0.72, lin('#d8dde2'), rot)
            continue
        for u in (-2.4, 0.0, 2.4):
            window(b, nx, ny, ax, ay, u, 0.95, 1.2, 1.55, shutters=balcony)
        if balcony and ny != 0:
            rot = math.atan2(ay, ax)
            cx, cy = nx * (W / 2 + 0.55), ny * (W / 2 + 0.55)
            b.box(cx, cy, 0.85, 3.4, 1.1, 0.16, SILL, rot)                         # slab
            b.box(cx + nx * 0.5, cy + ny * 0.5, 1.4, 3.4, 0.06, 0.05, DARK, rot)    # rail
            for i in range(9):
                u = -1.6 + i * 0.4
                b.box(cx + nx * 0.5 + ax * u, cy + ny * 0.5 + ay * u, 1.15, 0.04, 0.04, 0.55, DARK, rot)
            for s in (-1, 1):
                b.box(cx + ax * s * 1.68, cy + ay * s * 1.68, 1.15, 0.05, 1.05, 0.55, DARK, rot)
    return b.finish(ao=False)


def ground_module(name):
    b = Builder(name)
    b.box(0, 0, FH / 2, W, W, FH, WALL)
    b.box(0, 0, 0.35, W + 0.12, W + 0.12, 0.7, lin('#9a948a'))                  # plinth
    b.box(0, 0, FH - 0.15, W + 0.3, W + 0.3, 0.3, SILL)                          # cornice over the ground floor
    for k, ((nx, ny), (ax, ay)) in enumerate(faces4()):
        rot = math.atan2(ay, ax)
        cx, cy = nx * W / 2, ny * W / 2
        # a door, and a wide shop window
        b.box(cx + ax * -2.3 + nx * 0.03, cy + ay * -2.3 + ny * 0.03, 1.15, 1.2, 0.06, 2.3, lin('#5a3a26'), rot)
        b.box(cx + ax * -2.3 + nx * 0.07, cy + ay * -2.3 + ny * 0.07, 2.36, 1.5, 0.1, 0.14, FRAME, rot)
        b.box(cx + ax * 1.2 + nx * 0.03, cy + ay * 1.2 + ny * 0.03, 1.55, 3.4, 0.05, 1.7, GLASS, rot)
        b.box(cx + ax * 1.2 + nx * 0.07, cy + ay * 1.2 + ny * 0.07, 2.45, 3.6, 0.1, 0.12, FRAME, rot)
        b.box(cx + ax * 1.2 + nx * 0.07, cy + ay * 1.2 + ny * 0.07, 0.72, 3.6, 0.12, 0.1, FRAME, rot)
        if k % 2 == 0:   # a striped awning over the shop
            b.box(cx + ax * 1.2 + nx * 0.6, cy + ay * 1.2 + ny * 0.6, 2.75, 3.8, 1.2, 0.08, lin('#c8553d'), rot)
    return b.finish(ao=False)


def roof_module(name, pitched=False):
    b = Builder(name)
    if pitched:
        tile = lin('#a5523a')
        r = bmesh.ops.create_cone(b.bm, cap_ends=True, segments=4, radius1=W * 0.76, radius2=0.01, depth=3.0)
        bmesh.ops.rotate(b.bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 4, 3, 'Z'), verts=r['verts'])
        bmesh.ops.translate(b.bm, vec=(0, 0, 1.5), verts=r['verts'])
        b.paint(r['verts'], tile)
        b.box(1.8, 1.4, 2.2, 0.7, 0.7, 1.8, lin('#8c7a6a'))                      # chimney
    else:
        grey = lin('#8a8680')
        b.box(0, 0, 0.06, W, W, 0.12, lin('#6e6a64'))
        for (nx, ny), (ax, ay) in faces4():                                      # parapet
            b.box(nx * (W / 2 - 0.12), ny * (W / 2 - 0.12), 0.45, (W if ny else 0.24) , (W if nx else 0.24), 0.9, grey)
        b.box(-1.8, 1.6, 0.6, 1.6, 1.2, 1.0, lin('#b8b4ac'))                       # air conditioning box
        b.box(2.0, -1.8, 1.0, 1.4, 1.4, 1.8, lin('#9a9690'))                       # stair house
        r = bmesh.ops.create_cone(b.bm, cap_ends=True, segments=10, radius1=0.8, radius2=0.8, depth=1.6)
        bmesh.ops.translate(b.bm, vec=(1.6, 2.2, 1.9), verts=r['verts']); b.paint(r['verts'], lin('#7a6a5a'))   # water tank
        for x, y in ((0.95, 1.45), (2.25, 1.45), (0.95, 2.95), (2.25, 2.95)):
            b.box(x, y, 0.6, 0.08, 0.08, 1.0, DARK)
    return b.finish(ao=False)


# ------------------------------------------------------------------ build everything
objs = []
objs.append(conifer('tree_pine', 11.5, 2.5, 8, '#1d3a20', '#3f6a34', 1, droop=0.5, jag=14))
objs.append(conifer('tree_fir', 11.0, 2.7, 9, '#1f4430', '#3e6e4a', 2, droop=0.42, jag=16, slim=0.86))
objs.append(conifer('tree_larch', 10.5, 2.3, 7, '#4e6e2a', '#9cb04e', 3, droop=0.3, jag=12, slim=0.8, bark='#5a4030'))
objs.append(juniper('tree_juniper', 4))
objs.append(bush('tree_sage', 5, [(0, 0, 0.32, 0.55, 0.62, '#a6ae86', '#5e6648'), (0.45, 0.2, 0.25, 0.4, 0.6, '#9aa27a', '#5a6244'), (-0.35, -0.25, 0.22, 0.38, 0.6, '#a2aa80', '#5c6446')]))
objs.append(bush('tree_shrub', 6, [(0, 0, 0.42, 0.7, 0.7, '#4f7a36', '#1f3a18'), (0.55, 0.25, 0.32, 0.5, 0.7, '#4a7232', '#1d3616'), (-0.45, -0.3, 0.3, 0.5, 0.7, '#52803a', '#203c1a')]))
for k, st in enumerate([(1.0, 1.0, 0.75), (1.25, 0.85, 0.6), (0.9, 1.1, 0.9), (1.15, 1.0, 0.5)]):
    objs.append(rock('rock_%d' % k, k * 7 + 3, st))
objs.append(ground_module('city_ground'))
objs.append(floor_module('city_floor'))
objs.append(floor_module('city_floor_bal', balcony=True))
objs.append(floor_module('city_tower', tower=True))
objs.append(roof_module('city_roof'))
objs.append(roof_module('city_roof_pitch', pitched=True))

for o in scene.objects: o.select_set(o in objs)
for o in objs:
    print('MODEL', o.name, len(o.data.polygons), 'faces')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_colors=True, export_apply=True, export_materials='NONE',
                          use_selection=True, export_normals=False, export_texcoords=False)
print('WROTE', OUT)

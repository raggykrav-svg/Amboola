# Export a rigged character .blend (c01_valentina ... c05_rosa) for GOLD TIDE's streets.
#   blender -b c01_valentina.blend --python export_character_blend.py -- <out.glb> [atlasSize] [highTris] [lowTris]
# The game needs many people on screen at once, so each character becomes:
# - one skinned mesh in two levels of detail (near and far), both on the original skeleton
# - one material with one texture atlas (color + alpha for hair cards and brows), baked from all of its materials
# - the 'Stand' pose baked in as the rest pose, so "no rotation" means standing with the arms down
# Teeth, tongue and eyelashes are dropped; pieces without bone weights (chains, collars) are bound to the nearest
# spine bone. The walk, run, drive and ride motions are made in the game by rotating these bones.
import bpy, bmesh, sys, os
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]
ATLAS = int(args[1]) if len(args) > 1 else 1536
HIGH = int(args[2]) if len(args) > 2 else 9000
LOW = int(args[3]) if len(args) > 3 else 1800
D, C = bpy.data, bpy.context

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def activate(o):
    for s in C.selected_objects: s.select_set(False)
    o.select_set(True); C.view_layer.objects.active = o

rig = [o for o in D.objects if o.type == 'ARMATURE'][0]
for o in list(D.objects):
    if o.type in ('CAMERA', 'LIGHT') or (o.type == 'MESH' and (len(o.data.vertices) == 0 or any(k in o.name for k in ('Teeth', 'Tongue', 'Eyelashes')))):
        D.objects.remove(o, do_unlink=True)
    elif o.type not in ('MESH', 'ARMATURE'):
        D.objects.remove(o, do_unlink=True)
meshes = [o for o in D.objects if o.type == 'MESH']
for o in [rig] + meshes:
    o.hide_viewport = False; o.hide_set(False); o.hide_select = False
for col_ in D.collections: col_.hide_viewport = False
for lc in C.view_layer.layer_collection.children: lc.exclude = False; lc.hide_viewport = False

# ---------------------------------------------------------------- weights for unrigged pieces
SPINE = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01']
for o in meshes:
    deform = {b.name for b in rig.data.bones if b.use_deform}
    names = {g.index: g.name for g in o.vertex_groups}
    has = any(names.get(g.group) in deform and g.weight > 0.01 for v in o.data.vertices for g in v.groups)
    if has: continue
    # weights copied from the nearest point of the body, so a collar or chain bends with the neck and chest
    src = [b for b in meshes if b.name.endswith('_body')][0]
    activate(o)
    dt = o.modifiers.new('wt', 'DATA_TRANSFER'); dt.object = src
    dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}; dt.vert_mapping = 'POLYINTERP_NEAREST'
    dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.datalayout_transfer(modifier='wt')
    bpy.ops.object.modifier_move_to_index(modifier='wt', index=0)
    bpy.ops.object.modifier_apply(modifier='wt')
    # but not from the arms: a lapel or chain must not stretch when the hands go up
    ARMS = ('upperarm', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky')
    armg = {g.index for g in o.vertex_groups if g.name.startswith(ARMS)}
    keepg = {g.index for g in o.vertex_groups if g.name in deform and g.index not in armg}
    for v in o.data.vertices:
        tot = sum(g.weight for g in v.groups if g.group in keepg)
        for g in v.groups:
            if g.group in armg or g.group not in keepg: g.weight = 0.0
            elif tot > 0: g.weight /= tot
        if tot <= 0: (o.vertex_groups.get('spine_03') or o.vertex_groups.new(name='spine_03')).add([v.index], 1.0, 'REPLACE')
    if not any(m.type == 'ARMATURE' for m in o.modifiers):
        a = o.modifiers.new('arm', 'ARMATURE'); a.object = rig
    print('weights for', o.name, 'from the body')

# ---------------------------------------------------------------- bake the Stand pose in as the rest pose
rig.animation_data_create(); rig.animation_data.action = D.actions['Stand']
C.scene.frame_set(1)
for o in meshes:
    activate(o)
    if o.data.shape_keys: o.shape_key_clear()
    for m in list(o.modifiers):
        if m.type == 'ARMATURE': bpy.ops.object.modifier_apply(modifier=m.name)
        else: o.modifiers.remove(m)
activate(rig)
bpy.ops.object.mode_set(mode='POSE')
bpy.ops.pose.select_all(action='SELECT')
bpy.ops.pose.armature_apply(selected=False)
bpy.ops.object.mode_set(mode='OBJECT')
rig.animation_data.action = None
for pb in rig.pose.bones: pb.matrix_basis.identity()

# ---------------------------------------------------------------- one UV layer per piece, same name (join matches by name)
for o in meshes:
    ls = o.data.uv_layers
    if not len(ls): ls.new(name='UVMap')
    keep = next((u for u in ls if u.active_render), ls[0])
    for u in [u for u in ls if u != keep]: ls.remove(u)
    ls[0].name = 'UVMap'

# ---------------------------------------------------------------- body skin under clothes is removed
# (decimated clothing would otherwise let it poke through): a body vertex is covered when a ray along its normal hits
# a garment within 6 cm; faces whose corners are all covered go
from mathutils.bvhtree import BVHTree
SKIP = ('Necklace', 'Hoop', 'Aviator', 'Tattoo', 'Chain', 'Pendant', 'Earring', 'Ring', 'Watch', 'Bracelet', 'Eye', 'Hair', 'Brow')
body0 = [o for o in meshes if o.name.endswith('_body')][0]
cover = [o for o in meshes if o is not body0 and len(o.data.polygons) > 150 and not any(k in o.name for k in SKIP)]
if cover:
    dg = C.evaluated_depsgraph_get()
    cbm = bmesh.new()
    for o in cover:
        t = bmesh.new(); t.from_mesh(o.data); t.transform(o.matrix_world); tm = bpy.data.meshes.new('tmp'); t.to_mesh(tm); t.free()
        cbm.from_mesh(tm); bpy.data.meshes.remove(tm)
    tree = BVHTree.FromBMesh(cbm)
    bb = bmesh.new(); bb.from_mesh(body0.data)
    mw = body0.matrix_world; nm = mw.to_3x3().inverted().transposed()
    covered = set()
    for v in bb.verts:
        p = mw @ v.co; n = (nm @ v.normal).normalized()
        hit = tree.ray_cast(p - n * 0.002, n, 0.06)
        if hit[0] is not None: covered.add(v.index)
    dead = [f for f in bb.faces if all(v.index in covered for v in f.verts)]
    # what stays under a garment's edge sinks 1 cm, and the garments stand out 4 mm, so decimation can't cross them
    for v in bb.verts:
        if v.index in covered: v.co -= v.normal * 0.01
    for o in cover:
        for v in o.data.vertices: v.co += v.normal * 0.004
    print('hidden body faces removed', len(dead), 'of', len(bb.faces))
    bmesh.ops.delete(bb, geom=dead, context='FACES')
    bb.to_mesh(body0.data); bb.free(); cbm.free()

# ---------------------------------------------------------------- decimate per piece, then join
total = sum(tris(o) for o in meshes)
body = [o for o in meshes if o.name.endswith('_body')][0]
hair = [o for o in meshes if 'Hair' in o.name]
rest = [o for o in meshes if o is not body and o not in hair]
budget = {body: HIGH * 0.42}
hsum = sum(tris(o) for o in hair) or 1
for o in hair: budget[o] = HIGH * 0.22 * tris(o) / hsum
rsum = sum(tris(o) for o in rest) or 1
for o in rest: budget[o] = max(24, HIGH * 0.36 * tris(o) / rsum)
def decimate(o, ratio, group=None):
    activate(o)
    m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True
    if group: m.vertex_group = group; m.invert_vertex_group = True; m.vertex_group_factor = 1.0
    bpy.ops.object.modifier_apply(modifier='dec')
for o in meshes:
    r = min(1.0, budget[o] / max(1, tris(o)))
    if r >= 0.98: continue
    if o is body and 'head' in o.vertex_groups:
        # the face keeps its shape: the whole body is reduced evenly until the head is about 1800 triangles, then
        # only the rest of the body (a decimate with the head group inverted leaves the head alone)
        head_i = o.vertex_groups['head'].index
        head_tris = sum(len(p.vertices) - 2 for p in o.data.polygons if all(any(g.group == head_i and g.weight > 0.5 for g in o.data.vertices[i].groups) for i in p.vertices))
        r1 = min(1.0, 1800 / max(1, head_tris))
        if r1 < 0.98: decimate(o, r1)
        r2 = min(1.0, budget[o] / max(1, tris(o)))
        if r2 < 0.98: decimate(o, r2, 'head')
        print('body: head', head_tris, '->', round(head_tris * r1), 'body now', tris(o))
    else: decimate(o, r)
activate(body)
for o in meshes: o.select_set(True)
bpy.ops.object.join()
me = body.data
print('joined tris', tris(body), 'from', total)

# ---------------------------------------------------------------- texture atlas: new UVs, bake color and alpha
# Textures painted on the original UVs (skin, hair, eyes, shoes) keep that layout, scaled into their own cell of the
# atlas, so the face stays one piece at a good resolution (overlapping hair cards read the same texels, which is fine).
# Clothing whose patterns tile past the 0..1 square gets fresh unique UVs (smart project) in its own quarter.
src_uv = me.uv_layers[0].name
nl = len(me.loops)
uv0 = np.empty(nl * 2, np.float32); me.uv_layers[src_uv].data.foreach_get('uv', uv0); uv0 = uv0.reshape(-1, 2)
pmat = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', pmat)
pstart = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', pstart)
ptot = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', ptot)
lmat = np.repeat(pmat, ptot)
kind = {}
for i, m in enumerate(me.materials):
    sel = uv0[lmat == i]
    if not len(sel): continue
    inside = sel.min() > -0.02 and sel.max() < 1.02
    name = m.name if m else ''
    flat = False
    if m and m.use_nodes:
        b = m.node_tree.nodes.get('Principled BSDF')
        flat = b is not None and not b.inputs['Base Color'].is_linked and not b.inputs['Alpha'].is_linked
    kind[i] = 'skin' if name.endswith('_Skin') else 'flat' if flat else 'hair' if (inside and name.startswith('Hair')) else 'cell' if inside else 'smart'
cells = {}
for i in kind:
    if kind[i] == 'skin': cells[i] = (0.0, 0.5, 0.5)
hairs = [i for i in kind if kind[i] == 'hair']
for n, i in enumerate(hairs):
    cells[i] = (0.0, 0.0, 0.5) if len(hairs) == 1 else ((n % 2) * 0.25, (n // 2) * 0.25, 0.25)
small = [(0.5 + 0.125 * (k % 4), 0.125 * (k // 4), 0.125) for k in range(12)] + [(0.25 + 0.0625 * (k % 4), 0.0625 * (k // 4), 0.0625) for k in range(16)]
others = sorted((i for i in kind if kind[i] == 'cell'), key=lambda i: -int(np.sum(lmat == i)))
for n, i in enumerate(others): cells[i] = small[n] if n < len(small) else (0.9375, 0.4375, 0.0625)
# one plain color (a stripe, a gold chain, a button): a small solid square, every corner at its middle
for n, i in enumerate(i for i in kind if kind[i] == 'flat'): cells[i] = (0.25 + 0.03125 * (n % 8), 0.25 + 0.03125 * (n // 8), 0.03125)
atlas_uv = me.uv_layers.new(name='atlas')
me.uv_layers.active = atlas_uv
for u in me.uv_layers: u.active_render = (u.name == src_uv)
# the faces that are not projected below sit far outside the square for now (they are placed afterwards); otherwise
# the projection packs its islands around them as obstacles and squeezes the clothes into a sliver
park = np.empty(nl * 2, np.float32); atlas_uv.data.foreach_get('uv', park); park = park.reshape(-1, 2)
park[~np.isin(lmat, [i for i in kind if kind[i] == 'smart'])] = (-50.0, -50.0)
atlas_uv.data.foreach_set('uv', park.ravel())
activate(body)
bpy.ops.object.mode_set(mode='EDIT')
C.scene.tool_settings.use_uv_select_sync = True  # pack_islands follows the mesh selection
bpy.ops.mesh.select_mode(type='FACE')
bpy.ops.mesh.select_all(action='DESELECT')
bm = bmesh.from_edit_mesh(me)
smart = [i for i in kind if kind[i] == 'smart']
for f in bm.faces:
    if f.material_index in smart: f.select_set(True)
bm.select_flush_mode()
bmesh.update_edit_mesh(me)
print('smart faces', sum(1 for f in bm.faces if f.select))
if smart:
    # smart project; if a few folded slivers stretch the layout into a strip, retry with tighter charts, and as a
    # last resort give every face its own box
    def layout():
        b2 = bmesh.from_edit_mesh(me); ul = b2.loops.layers.uv['atlas']
        us = [l[ul].uv for f in b2.faces if f.select for l in f.loops]
        w = max(u.x for u in us) - min(u.x for u in us); h = max(u.y for u in us) - min(u.y for u in us)
        return min(w, h) / max(w, h, 1e-9)
    for ang in (1.15, 0.7, 0.45, None):
        if ang is None: bpy.ops.uv.lightmap_pack(PREF_CONTEXT='SEL_FACES', PREF_MARGIN_DIV=0.2)
        else: bpy.ops.uv.smart_project(angle_limit=ang, island_margin=0.004, scale_to_bounds=False)
        sq = layout(); print('clothes layout', ang, round(sq, 2))
        if sq >= 0.45: break
    bpy.ops.uv.pack_islands(margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')
uv = np.empty(nl * 2, np.float32); me.uv_layers['atlas'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
for i in kind:
    msk = lmat == i
    if kind[i] == 'smart': uv[msk] = np.array([0.5, 0.5]) + uv[msk] * 0.5
    elif kind[i] == 'flat':
        x, y, sz = cells[i]; uv[msk] = np.array([x + sz / 2, y + sz / 2])
    else:
        x, y, sz = cells[i]
        uv[msk] = np.array([x, y]) + np.clip(uv0[msk], 0.0, 1.0) * sz
me.uv_layers['atlas'].data.foreach_set('uv', uv.ravel())
print('atlas cells', {(me.materials[i].name if me.materials[i] else i): (kind[i], cells.get(i)) for i in kind})

col = D.images.new('atlas_col', ATLAS, ATLAS, alpha=False)
alp = D.images.new('atlas_alpha', ATLAS, ATLAS, alpha=False)
C.scene.render.engine = 'CYCLES'; C.scene.cycles.device = 'CPU'; C.scene.cycles.samples = 1
C.scene.render.bake.margin = 16

def target_nodes(img):
    for m in me.materials:
        if not m or not m.use_nodes: continue
        n = m.node_tree.nodes.get('__atlas') or m.node_tree.nodes.new('ShaderNodeTexImage')
        n.name = '__atlas'; n.image = img
        for x in m.node_tree.nodes: x.select = False
        n.select = True; m.node_tree.nodes.active = n

# a hair shell is seen as strands over scalp: its color is baked as the strands blended over the skin's mean tone,
# by the shell's own alpha (which the alpha bake below then treats as solid)
skin_mean = None
for m in me.materials:
    if m and m.name.endswith('_Skin'):
        t = next((n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and 'col' in n.image.name), None)
        if t: px_ = np.empty(len(t.image.pixels), np.float32); t.image.pixels.foreach_get(px_); skin_mean = px_.reshape(-1, 4)[:, :3].mean(0)
for m in me.materials:
    if not m or 'HairShell' not in m.name or skin_mean is None: continue
    nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
    if not (b.inputs['Base Color'].is_linked and b.inputs['Alpha'].is_linked): continue
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    nt.links.new(b.inputs['Alpha'].links[0].from_socket, mix.inputs['Factor'])
    mix.inputs['A'].default_value = (*[float(x) for x in skin_mean], 1)
    nt.links.new(b.inputs['Base Color'].links[0].from_socket, mix.inputs['B'])
    nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    print('hair shell over skin', m.name, skin_mean.round(3))
target_nodes(col)
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, use_clear=True)
# alpha: every material temporarily emits its alpha
for m in me.materials:
    if not m or not m.use_nodes: continue
    nt = m.node_tree; b = nt.nodes.get('Principled BSDF'); out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if not b or not out: continue
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 1
    # a hair shell (a short cut painted on a cap over the scalp) fades strand by strand; clipped at 0.5 that leaves
    # bare scalp, so the shell is baked solid
    if 'HairShell' in m.name: em.inputs['Color'].default_value = (1, 1, 1, 1)
    elif b.inputs['Alpha'].is_linked: nt.links.new(b.inputs['Alpha'].links[0].from_socket, em.inputs['Color'])
    else: a = b.inputs['Alpha'].default_value; em.inputs['Color'].default_value = (a, a, a, 1)
    nt.links.new(em.outputs[0], out.inputs['Surface'])
# the alpha map starts opaque: outside the islands it must not be 0, or blurred (mipmapped) seams turn into holes
alp.pixels.foreach_set(np.ones(ATLAS * ATLAS * 4, np.float32))
target_nodes(alp)
bpy.ops.object.bake(type='EMIT', use_clear=False)

px = np.empty(ATLAS * ATLAS * 4, np.float32); col.pixels.foreach_get(px)
pa = np.empty(ATLAS * ATLAS * 4, np.float32); alp.pixels.foreach_get(pa)
px = px.reshape(-1, 4); px[:, 3] = pa.reshape(-1, 4)[:, 0]
img = D.images.new('atlas', ATLAS, ATLAS, alpha=True)
img.pixels.foreach_set(px.ravel()); img.pack()

# one material for the whole character
mat = D.materials.new('character'); mat.use_nodes = True
nt = mat.node_tree; b = nt.nodes.get('Principled BSDF')
tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img
uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'atlas'
nt.links.new(uvn.outputs[0], tex.inputs[0])
nt.links.new(tex.outputs['Color'], b.inputs['Base Color']); nt.links.new(tex.outputs['Alpha'], b.inputs['Alpha'])
b.inputs['Roughness'].default_value = 0.8; b.inputs['Metallic'].default_value = 0
mat.blend_method = 'CLIP'
me.materials.clear(); me.materials.append(mat)
me.uv_layers.remove(me.uv_layers[src_uv])
me.uv_layers['atlas'].active = True; me.uv_layers['atlas'].active_render = True
body.name = 'lod0'; me.name = 'lod0'

# ---------------------------------------------------------------- far level of detail
activate(body); bpy.ops.object.duplicate()
low = C.view_layer.objects.active; low.name = 'lod1'; low.data.name = 'lod1'
m = low.modifiers.new('dec', 'DECIMATE'); m.ratio = min(1.0, LOW / max(1, tris(low))); m.use_collapse_triangulate = True
activate(low); bpy.ops.object.modifier_apply(modifier='dec')
print('lod0 tris', tris(body), 'lod1 tris', tris(low))
for o in (body, low):
    if not any(m.type == 'ARMATURE' for m in o.modifiers):
        a = o.modifiers.new('arm', 'ARMATURE'); a.object = rig
    o.parent = rig

# ---------------------------------------------------------------- export
for o in D.objects: o.select_set(o in (rig, body, low))
C.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_skins=True, export_animations=False,
    export_morph=False, export_apply=False, export_yup=True, export_image_format='WEBP', export_image_quality=82,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6)
print('wrote', OUT, os.path.getsize(OUT))

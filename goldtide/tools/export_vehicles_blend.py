# Export a vehicle .blend (hypercar, police car, MotoGP bike) for GOLD TIDE.
#   blender -b hypercar.blend --python export_vehicles_blend.py -- <out.glb> <high|low> [maxTexture]
# - drops the studio, cameras and lights
# - swaps the *_Render materials (procedural or mix-shader) for their plain textured twins (CarPaint, Glass, ...)
# - merges look-alike dark and metal materials, joins everything but the wheels into one 'Body'
# - wheels keep their names (Wheel_FL/FR/RL/RR or Wheel_Front/Rear) with the origin at the hub
# - decimates (high: about 30k triangles, low: about 5k), shrinks textures, faces +Z in glTF (the game's forward)
import bpy, bmesh, sys, os, math
from mathutils import Matrix

args = sys.argv[sys.argv.index('--') + 1:]
OUT, LEVEL = args[0], args[1]
MAXTEX = int(args[2]) if len(args) > 2 else 1024
TARGET = 30000 if LEVEL == 'high' else 5000
D = bpy.data

# ---------------------------------------------------------------- clean the scene
for o in list(D.objects):
    if o.type in ('CAMERA', 'LIGHT') or o.name in ('Studio',):
        D.objects.remove(o, do_unlink=True)
meshes = [o for o in D.objects if o.type == 'MESH']

# ---------------------------------------------------------------- materials
mats = {m.name: m for m in D.materials}
def twin(name):
    base = name[:-len('_Render')]
    for cand in (base, base + '.001', base.replace('Lens', 'Lens.001')):
        m = mats.get(cand)
        if m and m.use_nodes and m.node_tree.nodes.get('Principled BSDF'): return m
    return None
for o in meshes:
    for s in o.material_slots:
        if s.material and s.material.name.endswith('_Render'):
            t = twin(s.material.name)
            if t: s.material = t

def principled(m):
    return m.node_tree.nodes.get('Principled BSDF') if m and m.use_nodes and m.node_tree else None
def has_tex(m):
    p = principled(m)
    return bool(p and (p.inputs['Base Color'].is_linked))
def emissive(m):
    p = principled(m)
    if not p: return False
    s = p.inputs.get('Emission Strength')
    return bool(s and s.default_value > 0.05)
def new_mat(name, color, metal, rough):
    m = D.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1); p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rough
    return m
DARK_GLOSS = new_mat('GT_DarkGloss', (0.015, 0.015, 0.016), 0.0, 0.25)
DARK_MATTE = new_mat('GT_DarkMatte', (0.02, 0.02, 0.021), 0.0, 0.75)
METAL = new_mat('GT_Metal', (0.55, 0.55, 0.57), 1.0, 0.3)
KEEP = ('CarPaint', 'fairing', 'Glass', 'Lens', 'LED', 'Light', 'Caliper', 'Plate', 'Screen', 'Spring', 'ForkInner', 'Shock', 'Tyre', 'Fog', 'Reverse', 'Dash')
def merge_target(m):
    """Plain untextured, non-glowing materials collapse into three shared looks."""
    if m is None or any(k in m.name for k in KEEP) or has_tex(m) or emissive(m): return None
    p = principled(m)
    if not p: return None
    (r, g, b, _), metal, rough = p.inputs['Base Color'].default_value, p.inputs['Metallic'].default_value, p.inputs['Roughness'].default_value
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if lum < 0.06 and metal < 0.75: return DARK_GLOSS if rough < 0.45 else DARK_MATTE
    if metal >= 0.75 or lum > 0.3: return METAL
    return DARK_MATTE
for o in meshes:
    for s in o.material_slots:
        t = merge_target(s.material)
        if t: s.material = t

# ---------------------------------------------------------------- textures: shrink, keep packed
for img in D.images:
    if img.size[0] == 0: continue
    w, h = img.size
    lim = MAXTEX if LEVEL == 'high' else min(MAXTEX, 512)
    if max(w, h) > lim:
        k = lim / max(w, h); img.scale(max(4, int(w * k)), max(4, int(h * k)))
    if not img.packed_file:
        try: img.pack()
        except Exception: pass

# ---------------------------------------------------------------- hierarchy, wheels, join
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
for o in list(D.objects):
    if o.type == 'EMPTY': D.objects.remove(o, do_unlink=True)
wheels = [o for o in meshes if o.name.startswith('Wheel')]
body_parts = [o for o in meshes if o not in wheels]

def decimate(o, ratio):
    if ratio >= 0.98: return
    m = o.modifiers.new('dec', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = max(0.02, ratio); m.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.object.modifier_apply(modifier='dec')
tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
total = sum(tris(o) for o in meshes)
ratio = min(1.0, TARGET / max(1, total))
for o in meshes:
    t = tris(o)
    floor = 120 if LEVEL == 'low' else 400
    if t > floor: decimate(o, max(ratio, floor / t))

# wheels: origin at the hub (bounding-box center)
for w in wheels:
    bpy.ops.object.select_all(action='DESELECT'); w.select_set(True); bpy.context.view_layer.objects.active = w
    bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
# join the rest into one body (the low level joins the wheels too: far away they need not turn)
join = body_parts + (wheels if LEVEL == 'low' else [])
bpy.ops.object.select_all(action='DESELECT')
for o in join: o.select_set(True)
bpy.context.view_layer.objects.active = join[0]
bpy.ops.object.join()
body = bpy.context.view_layer.objects.active; body.name = 'Body'
bpy.ops.object.origin_set(type='ORIGIN_CURSOR')  # world origin: ground under the vehicle's center

# face +Z in glTF (Blender -Y): turn everything 180 degrees about the up axis, around the world origin
rot = Matrix.Rotation(math.pi, 4, 'Z')
for o in [o for o in D.objects if o.type == 'MESH']:
    o.matrix_world = rot @ o.matrix_world
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
# (wheel origins moved with the rotation; their mesh data was rotated in place, so hubs stay centered)

kept = [o for o in D.objects if o.type == 'MESH']
print('EXPORT', LEVEL, 'objects', [o.name for o in kept], 'tris', sum(tris(o) for o in kept), 'materials', sorted({s.material.name for o in kept for s in o.material_slots if s.material}))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
    export_image_format='JPEG', export_jpeg_quality=82, export_materials='EXPORT', export_lights=False, export_cameras=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6)
print('WROTE', OUT, os.path.getsize(OUT) // 1024, 'KB')

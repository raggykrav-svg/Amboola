# Export one Isla Fuego vehicle (its RIG_* armature and everything parented to it) as a GLB for the game.
#   blender -b --disable-autoexec jeep_ranger.blend --python export_vehicle.py -- <out.glb> [RIG name]
#   blender -b --disable-autoexec world.blend --python export_vehicle.py -- truck.glb RIG_truck_armored_A
# - every part is unparented from its bone and moved into the rig's own space (the vehicle sits at the origin)
# - the vehicle is turned so it drives along +Z in glTF (the game's forward); +X is its left side
# - wheels keep their names (WHEEL_FL ...) with the origin at the hub; doors, the hatch and the steering wheel
#   get their origin on their hinge (the bone head), so the game can swing them
# - seats, lights and the chase camera stay as empty nodes (SEAT_*, LIGHT_*, CAM_chase); COL_body is kept as a
#   hidden box the game reads for collisions
import bpy, sys, os
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]
D = bpy.data
rigs = [o for o in D.objects if o.type == 'ARMATURE']
rig = D.objects[args[1]] if len(args) > 1 else rigs[0]
print('rig', rig.name, 'bones', [(b.name, tuple(round(c, 3) for c in b.head_local)) for b in rig.data.bones])

def descendants(o):
    out = []
    for c in o.children:
        out.append(c); out += descendants(c)
    return out
parts = descendants(rig)
TURN = Matrix.Rotation(3.141592653589793, 4, 'Z')           # blender +Y forward -> -Y, which glTF writes as +Z
TO_LOCAL = TURN @ rig.matrix_world.inverted()

hinge = {}
for o in parts:
    if o.parent_type == 'BONE' and o.parent_bone in rig.data.bones:
        hinge[o.name] = (TURN @ rig.data.bones[o.parent_bone].head_local.to_4d()).to_3d()
mats = {o.name: TO_LOCAL @ o.matrix_world for o in parts}
for o in parts:
    o.parent = None
for o in parts:
    o.matrix_world = mats[o.name]
bpy.context.view_layer.update()

def set_origin(o, p):
    """Move the object's origin to the point p (rig space) without moving its geometry."""
    if o.type != 'MESH':
        return
    inv = o.matrix_world.inverted()
    lp = inv @ p
    o.data.transform(Matrix.Translation(-lp))
    o.matrix_world = o.matrix_world @ Matrix.Translation(lp)

for o in parts:
    base = o.name.split('.')[0]
    if base.startswith(('DOOR_', 'REAR_DOOR', 'HATCH')) and o.name in hinge:
        set_origin(o, hinge[o.name])
    if base.startswith('WHEEL_') or base == 'SPARE_wheel':
        # the hub: the middle of the wheel's own bounding box
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
        set_origin(o, sum(bb, Vector()) / 8)

D.objects.remove(rig, do_unlink=True)
for o in list(D.objects):
    if o not in parts:
        D.objects.remove(o, do_unlink=True)
# names without the .001 suffixes so every vehicle uses the same node names
for o in parts:
    o.name = o.name.split('.')[0]

bpy.ops.object.select_all(action='DESELECT')
for o in parts:
    o.hide_set(False); o.hide_viewport = False; o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
for o in parts:
    print('  part', o.name, o.type, tuple(round(c, 3) for c in o.matrix_world.translation))
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
    export_texcoords=True, export_normals=True, export_materials='EXPORT', export_vertex_color='NONE',
    export_cameras=False, export_lights=False, export_extras=True, export_animations=False)
print('wrote', OUT, os.path.getsize(OUT))

# Read world.blend (island + parks + the six vehicles put together) for the game.
#   blender -b --disable-autoexec world.blend --python export_world.py -- <out dir>
# Writes <out dir>/world.json: where each of the six vehicles stands (jeep_ranger A and B, suv_tour A and B,
# truck_armored A, orb_ride A), the tropical sun (direction, colour, strength), the Nishita sky settings and the
# overview camera. The armored truck and the orb ride are only in world.blend; export_vehicle.py makes their GLBs.
import bpy, sys, os, json, math
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]
os.makedirs(OUT, exist_ok=True)
D = bpy.data

def game(v):
    return [round(v.x, 3), round(v.z, 3), round(-v.y, 3)]

vehicles = []
for o in D.objects:
    if o.type == 'ARMATURE' and o.name.startswith('RIG_'):
        name = o.name[4:]
        kind = name.rsplit('_', 1)[0]
        e = o.matrix_world.to_euler()
        # the rig's forward is its +Y; in the game a vehicle with yaw 0 drives along +Z (south).
        fwd = o.matrix_world.to_3x3() @ Vector((0, 1, 0))
        gx, gz = fwd.x, -fwd.y
        yaw = math.atan2(gx, gz)
        vehicles.append({'id': name, 'kind': kind, 'p': game(o.matrix_world.translation), 'yaw': round(yaw, 4)})

sun = None
for o in D.objects:
    if o.type == 'LIGHT' and o.data.type == 'SUN':
        d = o.matrix_world.to_3x3() @ Vector((0, 0, 1))      # towards the sun
        sun = {'dir': game(d), 'color': [round(c, 3) for c in o.data.color], 'energy': o.data.energy}
sky = None
w = D.worlds[0] if D.worlds else None
if w and w.use_nodes:
    for n in w.node_tree.nodes:
        if n.type == 'TEX_SKY':
            sky = {'type': n.sky_type, 'sun_elevation': n.sun_elevation, 'sun_rotation': n.sun_rotation,
                   'altitude': n.altitude, 'air': n.air_density, 'dust': n.dust_density, 'ozone': n.ozone_density}
cam = D.objects.get('CAM_overview')
camera = None
if cam:
    f = cam.matrix_world.to_3x3() @ Vector((0, 0, -1))
    camera = {'p': game(cam.matrix_world.translation), 'look': game(f), 'lens': cam.data.lens}
with open(os.path.join(OUT, 'world.json'), 'w') as fh:
    json.dump({'vehicles': vehicles, 'sun': sun, 'sky': sky, 'camera': camera}, fh, indent=1)
print(json.dumps({'vehicles': vehicles, 'sun': sun, 'sky': sky, 'camera': camera}, indent=1))

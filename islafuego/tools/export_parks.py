# Export parks.blend (the Isla Fuego park buildings) for the game.
#   blender -b --disable-autoexec parks.blend --python export_parks.py -- <out dir>
# Writes into <out dir>:
#   parks.glb    every visible park mesh (Draco), names kept so the game can find gates, signs, lights and water
#   parks.json   colliders (COL_* boxes as oriented boxes, COL_fence_* as wall segments), walkable floors
#                (FLOOR_* triangles), and the SPAWN_*, MARK_* and PARK_* markers
# Game (x, y, z) = blender (x, z, -y); a yaw in the game turns about +Y: game yaw = blender z rotation.
import bpy, sys, os, json, math
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]
os.makedirs(OUT, exist_ok=True)
D = bpy.data

def game(v):
    return [round(v.x, 3), round(v.z, 3), round(-v.y, 3)]

boxes, walls, floors, markers = [], [], [], {}
for o in D.objects:
    if o.type == 'EMPTY':
        if o.name.split('_')[0] in ('SPAWN', 'MARK', 'PARK', 'SITE'):
            markers[o.name] = {'p': game(o.matrix_world.translation), 'yaw': round(o.matrix_world.to_euler().z, 4),
                               'group': o.users_collection[0].name if o.users_collection else ''}
        continue
    if o.type != 'MESH':
        continue
    mw = o.matrix_world
    vs = [mw @ v.co for v in o.data.vertices]
    if o.name.startswith('COL_') and len(vs) == 8:
        # an oriented box: its axes are the object's own rotation about z
        yaw = mw.to_euler().z
        c, s = math.cos(-yaw), math.sin(-yaw)
        loc = [(v.x * c - v.y * s, v.x * s + v.y * c) for v in vs]
        x0, x1 = min(p[0] for p in loc), max(p[0] for p in loc)
        y0, y1 = min(p[1] for p in loc), max(p[1] for p in loc)
        z0, z1 = min(v.z for v in vs), max(v.z for v in vs)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        # back to world
        wx, wy = cx * math.cos(yaw) - cy * math.sin(yaw), cx * math.sin(yaw) + cy * math.cos(yaw)
        boxes.append({'name': o.name, 'c': [round(wx, 3), round((z0 + z1) / 2, 3), round(-wy, 3)],
                      'h': [round((x1 - x0) / 2, 3), round((z1 - z0) / 2, 3), round((y1 - y0) / 2, 3)],
                      'yaw': round(yaw, 4)})
    elif o.name.startswith('COL_'):
        # fence walls: vertical quads; keep the bottom edge of each as a 2D segment with its height range
        for p in o.data.polygons:
            q = [vs[i] for i in p.vertices]
            zs = [v.z for v in q]
            lo = sorted(q, key=lambda v: v.z)[:2]
            a, b = lo
            if (Vector((a.x, a.y)) - Vector((b.x, b.y))).length < 0.05:
                continue
            walls.append({'name': o.name, 'a': [round(a.x, 3), round(-a.y, 3)], 'b': [round(b.x, 3), round(-b.y, 3)],
                          'y0': round(min(zs), 3), 'y1': round(max(zs), 3)})
    elif o.name.startswith('FLOOR_'):
        me = o.data
        me.calc_loop_triangles()
        tris = []
        for t in me.loop_triangles:
            tris.append([game(vs[i]) for i in t.vertices])
        floors.append({'name': o.name, 'tris': tris})

with open(os.path.join(OUT, 'parks.json'), 'w') as f:
    json.dump({'boxes': boxes, 'walls': walls, 'floors': floors, 'markers': markers}, f, separators=(',', ':'))
print('boxes', len(boxes), 'walls', len(walls), 'floors', len(floors), 'markers', len(markers))

vis = [o for o in D.objects if o.type == 'MESH' and not o.name.startswith(('COL_', 'FLOOR_'))]
bpy.ops.object.select_all(action='DESELECT')
for o in vis:
    o.hide_set(False); o.select_set(True)
bpy.context.view_layer.objects.active = vis[0]
path = os.path.join(OUT, 'parks.glb')
bpy.ops.export_scene.gltf(
    filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
    export_texcoords=True, export_normals=True, export_materials='EXPORT', export_vertex_color='NONE',
    export_cameras=False, export_lights=False, export_extras=True, export_animations=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
    export_draco_position_quantization=16, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12)
print('wrote', path, os.path.getsize(path), 'meshes', len(vis))

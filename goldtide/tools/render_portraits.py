# A portrait of a character .blend for the "Who are you?" screen: head and shoulders down to the waist, in the
# 'Stand' pose, three-quarter view, soft studio light, transparent background.
#   blender -b c01_valentina.blend --python render_portraits.py -- <out.png> [width=480] [height=640]
import bpy, sys, math
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]
W = int(args[1]) if len(args) > 1 else 480
H = int(args[2]) if len(args) > 2 else 640
D, C = bpy.data, bpy.context

rig = [o for o in D.objects if o.type == 'ARMATURE'][0]
rig.animation_data_create(); rig.animation_data.action = D.actions['Stand']; C.scene.frame_set(1)
for o in list(D.objects):
    if o.type in ('CAMERA', 'LIGHT'): D.objects.remove(o, do_unlink=True)
for o in D.objects:
    if o.type == 'MESH': o.hide_render = len(o.data.vertices) == 0
C.view_layer.update()

head = rig.matrix_world @ rig.pose.bones['head'].head
# the character faces -Y; the camera stands in front and a little to its right, looking at the chest and face
aim = Vector((head.x, head.y, head.z - 0.22))
ang = math.radians(22)
dist = 1.55
cam = D.objects.new('cam', D.cameras.new('cam')); C.scene.collection.objects.link(cam)
cam.location = aim + Vector((math.sin(ang) * dist, -math.cos(ang) * dist, 0.06))
cam.rotation_euler = (aim - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.lens = 50
C.scene.camera = cam

def light(name, kind, energy, loc, size=1.0, color=(1, 1, 1)):
    L = D.lights.new(name, kind); L.energy = energy; L.color = color
    if kind == 'AREA': L.size = size
    o = D.objects.new(name, L); C.scene.collection.objects.link(o)
    o.location = aim + Vector(loc)
    o.rotation_euler = (aim - o.location).to_track_quat('-Z', 'Y').to_euler()
    return o

light('key', 'AREA', 95, (1.2, -1.4, 0.7), 1.4, (1.0, 0.95, 0.88))
light('fill', 'AREA', 45, (-1.5, -1.0, 0.1), 2.0, (0.85, 0.9, 1.0))
light('rim', 'AREA', 90, (-0.6, 1.3, 0.6), 0.8, (1.0, 0.85, 0.6))

sc = C.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x = W; sc.render.resolution_y = H; sc.render.resolution_percentage = 100
sc.world = sc.world or D.worlds.new('w'); sc.world.use_nodes = True
bg = sc.world.node_tree.nodes.get('Background')
if bg: bg.inputs[0].default_value = (0.35, 0.36, 0.4, 1); bg.inputs[1].default_value = 0.6
sc.view_settings.view_transform = 'Standard'
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('portrait', OUT)

"""
LIMASSOL HEAT — Blender asset builder.

Builds the game's cars, people, buildings, guns, boat, plane, tank and cargo ship
as low-poly meshes and exports them as GLB files, using the same proportions as
the in-browser procedural models in ../src/models.js.

Run with Blender 4.2 or newer:

    blender -b --factory-startup --python tools/make_assets.py -- --out ../assets

It writes sedan.glb, taxi.glb, supercar.glb, police.glb, person.glb, person_cop.glb,
building.glb, pistol.glb, rifle.glb, speedboat.glb, plane.glb, tank.glb and
cargo_ship.glb. The browser game does not need them to run — it builds the same
shapes in code — but they are handy for renders, turntables and for swapping in
higher-detail models later.
"""

import bpy
import os
import sys
import math
import os
import sys
import argparse


def clean():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)


def material(name, color, metallic=0.1, roughness=0.6, emission=None):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (*color, 1)
        bsdf.inputs['Roughness'].default_value = roughness
        bsdf.inputs['Metallic'].default_value = metallic
        if emission:
            bsdf.inputs['Emission Color'].default_value = (*emission, 1)
            bsdf.inputs['Emission Strength'].default_value = 2.0
    return m


def cube(name, size, loc, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    obj.data.materials.append(material)
    return obj


def cyl(name, radius, depth, loc, material, rot=(0, 0, 0), verts=16):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, location=loc, rotation=rot, vertices=verts)
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(material)
    return obj


def sphere(name, radius, loc, material):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=loc, segments=12, ring_count=8)
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(material)
    return obj


def make_car(name, paint_rgb, length=4.5, width=1.82, roof=1.4, taxi=False, police=False, low=False):
    paint = material(f'{name}_paint', paint_rgb, 0.3, 0.5)
    glass = material(f'{name}_glass', (0.05, 0.09, 0.12), 0.1, 0.8)
    rubber = material(f'{name}_tyre', (0.05, 0.05, 0.06), 0.95, 0.0)
    chrome = material(f'{name}_rim', (0.8, 0.82, 0.85), 0.3, 0.9)

    top = 0.6 if low else 0.74
    cube(f'{name}_body', (width, length, top), (0, 0, top / 2 + 0.15), paint)
    cube(f'{name}_cabin', (width * 0.84, length * 0.5, roof - top), (0, -0.1, top + (roof - top) / 2 + 0.15), glass)
    cube(f'{name}_roof', (width * 0.8, length * 0.36, 0.06), (0, -0.1, roof + 0.18), paint)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(f'{name}_wheel', 0.34, 0.24, (sx * (width / 2 - 0.02), sy * length * 0.31, 0.34), rubber,
                rot=(0, 1.5708, 0))
            cyl(f'{name}_rim', 0.2, 0.26, (sx * (width / 2 - 0.02), sy * length * 0.31, 0.34), chrome,
                rot=(0, 1.5708, 0), verts=10)
        cube(f'{name}_headlight', (0.36, 0.06, 0.14), (sx * width * 0.3, length / 2 - 0.03, top * 0.75),
             material(f'{name}_light', (1, 0.95, 0.8), 0.2, 0.0, (1, 0.92, 0.7)))
    cube(f'{name}_grille', (width * 0.86, 0.08, 0.16), (0, length / 2 - 0.02, top * 0.38),
         material(f'{name}_black', (0.08, 0.09, 0.1), 0.7, 0.1))
    if taxi:
        cube(f'{name}_sign', (0.6, 0.24, 0.18), (0, 0, roof + 0.24),
             material(f'{name}_taxi_sign', (1, 0.8, 0.2), 0.4, 0.0, (1, 0.75, 0.1)))
    if police:
        cube(f'{name}_bar', (1.1, 0.3, 0.12), (0, 0, roof + 0.2), material(f'{name}_blue', (0.1, 0.2, 1), 0.3, 0.0, (0.1, 0.2, 1)))
        cube(f'{name}_bar2', (1.1, 0.3, 0.12), (0, 0.35, roof + 0.2), material(f'{name}_red', (1, 0.1, 0.1), 0.3, 0.0, (1, 0.1, 0.1)))
    return [o for o in bpy.data.objects if o.name.startswith(name)]


def make_person(name, shirt_rgb, pants_rgb, skin_rgb, cop=False):
    skin = material(f'{name}_skin', skin_rgb, 0.85, 0.0)
    shirt = material(f'{name}_shirt', shirt_rgb, 0.9, 0.0)
    pants = material(f'{name}_pants', pants_rgb, 0.95, 0.0)
    hair = material(f'{name}_hair', (0.12, 0.08, 0.05), 1.0, 0.0)
    cube(f'{name}_torso', (0.38, 0.24, 0.52), (0, 0, 1.16), shirt)
    sphere(f'{name}_head', 0.125, (0, 0, 1.6), skin)
    cube(f'{name}_hair', (0.27, 0.26, 0.09), (0, 0, 1.68), hair)
    for sx in (-1, 1):
        cube(f'{name}_leg', (0.14, 0.17, 0.82), (sx * 0.1, 0, 0.49), pants)
        cube(f'{name}_shoe', (0.15, 0.26, 0.1), (sx * 0.1, 0.04, 0.05), material(f'{name}_shoe', (0.06, 0.06, 0.06), 1.0, 0.0))
        cube(f'{name}_arm', (0.11, 0.13, 0.6), (sx * 0.245, 0, 1.08), shirt)
    if cop:
        cube(f'{name}_cap', (0.3, 0.3, 0.1), (0, 0, 1.76), material(f'{name}_capmat', (0.08, 0.12, 0.2), 0.9, 0.0))


def make_building(name, w=18, d=16, h=24):
    wall = material(f'{name}_wall', (0.92, 0.88, 0.78), 0.9, 0.0)
    glass = material(f'{name}_win', (0.1, 0.16, 0.2), 0.2, 0.6, (1, 0.75, 0.4))
    cube(f'{name}_body', (w, d, h), (0, 0, h / 2), wall)
    floors = max(2, int(h / 3.2))
    for f in range(floors):
        for side in (-1, 1):
            for i in range(4):
                cube(f'{name}_window', (2.2, 0.12, 1.4), (-w / 2 + 3 + i * (w - 6) / 3, side * d / 2, 2.2 + f * 3.2), glass)
    cube(f'{name}_roof', (w + 0.6, d + 0.6, 0.5), (0, 0, h + 0.2), material(f'{name}_roofmat', (0.62, 0.58, 0.52), 1.0, 0.0))


def make_gun(name, long=False):
    metal = material(f'{name}_metal', (0.1, 0.11, 0.13), 0.45, 0.8)
    grip = material(f'{name}_grip', (0.09, 0.09, 0.1), 0.8, 0.1)
    length = 0.7 if long else 0.3
    cube(f'{name}_slide', (0.05, length, 0.1), (0, 0.1, 0), material(f'{name}_metal', (0.15, 0.17, 0.19), 0.45, 0.8))
    cube(f'{name}_grip', (0.05, 0.1, 0.17), (0, -0.1, -0.12), material(f'{name}_gripmat', (0.1, 0.11, 0.12), 0.8, 0.0))
    if long:
        cube(f'{name}_stock', (0.05, 0.24, 0.1), (0, -0.5, 0.02), material(f'{name}_stockmat', (0.1, 0.1, 0.1), 0.8, 0.0))


def make_boat(name='speedboat'):
    hull = material(f'{name}_hull', (0.95, 0.96, 0.95), 0.25, 0.1)
    deck = material(f'{name}_deck', (0.78, 0.66, 0.48), 0.9, 0.0)
    cube(f'{name}_hull', (2.4, 6.4, 1.0), (0, 0, 0.5), hull)
    cube(f'{name}_deck', (2.2, 5.8, 0.1), (0, 0, 1.02), deck)
    cube(f'{name}_screen', (2.1, 0.08, 0.5), (0, 0.2, 1.3), material(f'{name}_glass', (0.05, 0.1, 0.12), 0.1, 0.8))


def make_plane(name='plane'):
    body = material(f'{name}_body', (0.94, 0.95, 0.94), 0.4, 0.2)
    cyl(f'{name}_fuselage', 0.6, 8, (0, 0, 1.6), body, rot=(1.5708, 0, 0))
    cube(f'{name}_wing', (11, 1.9, 0.18), (0, 0, 1.85), body)
    cube(f'{name}_tail', (4, 0.9, 0.14), (0, -3.6, 1.9), body)
    cube(f'{name}_fin', (0.14, 1.2, 1.4), (0, -3.6, 2.5), material(f'{name}_red', (0.7, 0.2, 0.1), 0.5, 0.1))
    cube(f'{name}_canopy', (1.0, 2.2, 0.6), (0, 1.4, 2.1), material(f'{name}_glass', (0.05, 0.1, 0.12), 0.1, 0.8))


def make_tank(name='tank'):
    army = material(f'{name}_army', (0.29, 0.32, 0.22), 0.85, 0.1)
    dark = material(f'{name}_dark', (0.17, 0.18, 0.14), 0.9, 0.1)
    cube(f'{name}_hull', (3.0, 6.2, 1.0), (0, 0, 1.0), army)
    for sx in (-1, 1):
        cube(f'{name}_track', (0.8, 6.4, 0.9), (sx * 1.75, 0, 0.55), dark)
    cyl(f'{name}_turret', 1.2, 0.8, (0, 0.2, 1.95), army, verts=10)
    cyl(f'{name}_barrel', 0.15, 4.2, (0, 2.4, 2.15), dark, rot=(1.5708, 0, 0), verts=8)


def make_cargo(name='cargo_ship'):
    hull = material(f'{name}_hull', (0.55, 0.18, 0.14), 0.75, 0.1)
    deck = material(f'{name}_deck', (0.36, 0.38, 0.4), 0.9, 0.1)
    white = material(f'{name}_white', (0.9, 0.92, 0.93), 0.6, 0.1)
    cube(f'{name}_hull', (20, 96, 7), (0, 0, 3.5), hull)
    cube(f'{name}_deck', (18, 88, 0.3), (0, 0, 7.1), deck)
    cube(f'{name}_bridge', (14, 9, 9), (0, -34, 11.5), white)
    for row in range(5):
        for col in range(3):
            cube(f'{name}_container', (4.2, 9, 2.5), (-6 + col * 4.4, -30 + row * 10, 8.5),
                 material(f'{name}_c{i}', [(0.7, 0.23, 0.16), (0.17, 0.36, 0.54), (0.85, 0.64, 0.25)][(row + col) % 3], 0.85, 0.1))


def export(names, out_dir):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in bpy.data.objects:
        if any(obj.name.startswith(n) for n in names):
            obj.select_set(True)
    path = f'{out_dir}/{names[0]}.glb'
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in list(bpy.data.objects):
        if any(obj.name.startswith(n) for n in names):
            bpy.data.objects.remove(obj, do_unlink=True)
    print('wrote', path)


def main():
    import sys
    import os
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = '../assets'
    if '--out' in argv:
        out = argv[argv.index('--out') + 1]
    os.makedirs(out, exist_ok=True)

    make_car('sedan', (0.78, 0.81, 0.83))
    export(['sedan'], out)
    make_car('taxi', (0.91, 0.77, 0.23), taxi=True)
    export(['taxi'], out)
    make_car('supercar', (0.85, 0.25, 0.18), length=4.6, width=2.0, roof=1.06, low=True)
    export(['supercar'], out)
    make_car('police', (0.95, 0.96, 0.93), police=True)
    export(['police'], out)

    make_person('person', (0.17, 0.44, 0.54), (0.13, 0.16, 0.19), (0.85, 0.68, 0.55))
    export(['person'], out)
    make_person('person_cop', (0.13, 0.19, 0.31), (0.11, 0.14, 0.18), (0.85, 0.68, 0.55), cop=True)
    export(['person_cop'], out)

    make_building('building')
    export(['building'], out)

    make_pistol = lambda: (cube('pistol_slide', (0.05, 0.3, 0.1), (0, 0.02, 1.4), material('gun_metal', (0.13, 0.15, 0.17), 0.45, 0.8)),
                           cube('pistol_grip', (0.05, 0.1, 0.17), (0, -0.08, 1.24), material('gun_grip', (0.14, 0.15, 0.16), 0.7, 0.0)))
    make_pistol()
    export(['pistol'], out)

    make_boat()
    export(['speedboat'], out)
    make_plane()
    export(['plane'], out)
    make_tank()
    export(['tank'], out)
    make_cargo()
    export(['cargo_ship'], out)


if __name__ == '__main__':
    main()

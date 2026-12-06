"""
LIMASSOL HEAT — 20 character archetypes (Blender builder).

Generates the 20 party-archetype people from the reference image as distinct
low-poly characters — each with unique clothing, accessories and pose — and
exports each as a GLB.  Run with Blender 4.2+:

    blender -b --factory-startup --python tools/make_characters.py -- --out ../assets/characters

Writes rich_guy.glb, angry_guy.glb, party_girl.glb, drunk_guy.glb, cool_guy.glb,
dj.glb, fighter_girl.glb, crying_girl.glb, funny_guy.glb, calm_one.glb,
tough_guy.glb, victim.glb, sneaky_guy.glb, jealous_guy.glb, baddie.glb,
dancer.glb, street_guy.glb, sleeper.glb, gamer.glb, chiller.glb.

Each character stands on Z=0 and faces +Y (glTF +Z after export).  Limbs are
separate objects (ArmL, ArmR, LegL, LegR, Head) so the game can animate them.
"""

import bpy, math, os, sys

# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------

def clean():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)


def mat(name, hexcol, rough=0.7, metal=0.1, emit=0):
    h = hexcol.lstrip('#')
    c = tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*c, 1)
        b.inputs['Emission Strength'].default_value = emit
    return m


def cube(name, sx, sy, sz, x, y, z, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = (sx / 2, sy / 2, sz / 2)
    o.data.materials.append(m)
    return o


def cyl(name, r, d, x, y, z, m, rot=(0, 0, 0), v=14):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, location=(x, y, z), rotation=rot, vertices=v)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(m)
    return o


def sph(name, r, x, y, z, m, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, z), segments=14, ring_count=10)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(m)
    return o


def cone(name, r1, r2, d, x, y, z, m, rot=(0, 0, 0), v=12):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=d, location=(x, y, z), rotation=rot)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(m)
    return o


# ---------------------------------------------------------------------------
# base body
# ---------------------------------------------------------------------------

SKIN_TONES = {
    'light':    (0.93, 0.80, 0.66),
    'medium':   (0.86, 0.66, 0.50),
    'tan':      (0.72, 0.52, 0.38),
    'dark':     (0.52, 0.36, 0.26),
    'deep':     (0.38, 0.25, 0.18),
}


def build_body(prefix, cfg):
    """cfg keys: skin, shirt, pants, hair, dress, hair_col, skin_tone,
    crop(bool), shirtless(bool), pose('stand'|'sit'|'crouch'|'sprawl')"""
    parts = []
    skin_col = cfg.get('skin', SKIN_TONES['medium'])
    skin = mat(f'{prefix}_skin', _to_hex(skin_col), 0.85)
    shirt_col = cfg.get('shirt', '#2c6f8a')
    shirt = mat(f'{prefix}_shirt', shirt_col, 0.9)
    pants_col = cfg.get('pants', '#22282f')
    pants = mat(f'{prefix}_pants', pants_col, 0.95)
    hair_col = cfg.get('hair_col', '#2a1c14')
    hair_m = mat(f'{prefix}_hair', hair_col, 1.0)
    shoe = mat(f'{prefix}_shoe', '#181818', 1.0)

    pose = cfg.get('pose', 'stand')
    crop = cfg.get('crop', False)
    shirtless = cfg.get('shirtless', False)
    is_dress = 'dress' in cfg

    # ---- torso ----
    torso_h = 0.48 if crop else 0.52
    torso_mat = skin if shirtless else (mat(f'{prefix}_dress', cfg['dress'], 0.88) if is_dress else shirt)
    parts.append(cube(f'{prefix}_torso', 0.38, 0.24, torso_h, 0, 0, 1.16, torso_mat))

    # neck
    parts.append(cube(f'{prefix}_neck', 0.13, 0.13, 0.08, 0, 0, 1.42, skin))

    # ---- head ----
    parts.append(sph(f'{prefix}_head', 0.125, 0, 0, 1.60, skin))

    # hair
    hair_style = cfg.get('hair_style', 'short')
    if hair_style == 'short':
        parts.append(cube(f'{prefix}_hair', 0.27, 0.26, 0.09, 0, 0, 1.68, hair_m))
    elif hair_style == 'long':
        parts.append(cube(f'{prefix}_hair', 0.27, 0.26, 0.09, 0, 0, 1.68, hair_m))
        parts.append(cube(f'{prefix}_hair_back', 0.27, 0.08, 0.3, 0, 0.14, 1.5, hair_m))
    elif hair_style == 'cap':
        pass  # cap added by accessory caller
    elif hair_style == 'bun':
        parts.append(cube(f'{prefix}_hair', 0.27, 0.26, 0.09, 0, 0, 1.68, hair_m))
        parts.append(sph(f'{prefix}_bun', 0.08, 0, 0, 1.8, hair_m))

    # ---- arms ----
    arm_mat = skin if (shirtless or crop) else (torso_mat if is_dress else shirt)
    for sx, side in [(-1, 'L'), (1, 'R')]:
        arm = cube(f'{prefix}_arm{side}', 0.11, 0.13, 0.6, sx * 0.245, 0, 1.08, arm_mat)
        parts.append(arm)
        parts.append(cube(f'{prefix}_hand{side}', 0.09, 0.10, 0.14, sx * 0.245, 0, 0.76, skin))

    # ---- legs ----
    leg_mat = mat(f'{prefix}_dress', cfg.get('dress', '#22282f'), 0.88) if is_dress else pants
    if pose == 'sprawl':
        # sprawled: legs go forward on ground
        for sx, side in [(-1, 'L'), (1, 'R')]:
            parts.append(cube(f'{prefix}_leg{side}', 0.14, 0.17, 0.82, sx * 0.1, 0.4, 0.12, leg_mat))
            parts.append(cube(f'{prefix}_shoe{side}', 0.15, 0.26, 0.1, sx * 0.1, 0.78, 0.05, shoe))
    elif pose == 'sit':
        # sitting: torso lowered, legs forward
        for sx, side in [(-1, 'L'), (1, 'R')]:
            parts.append(cube(f'{prefix}_leg{side}', 0.14, 0.17, 0.82, sx * 0.1, 0.35, 0.4, leg_mat))
            parts.append(cube(f'{prefix}_shoe{side}', 0.15, 0.26, 0.1, sx * 0.1, 0.72, 0.05, shoe))
    elif pose == 'crouch':
        for sx, side in [(-1, 'L'), (1, 'R')]:
            parts.append(cube(f'{prefix}_leg{side}', 0.14, 0.17, 0.5, sx * 0.12, 0, 0.25, leg_mat))
            parts.append(cube(f'{prefix}_shoe{side}', 0.15, 0.26, 0.1, sx * 0.12, 0.04, 0.05, shoe))
    else:  # stand
        for sx, side in [(-1, 'L'), (1, 'R')]:
            parts.append(cube(f'{prefix}_leg{side}', 0.14, 0.17, 0.82, sx * 0.1, 0, 0.49, leg_mat))
            parts.append(cube(f'{prefix}_shoe{side}', 0.15, 0.26, 0.1, sx * 0.1, 0.04, 0.05, shoe))

    return parts


def _to_hex(rgb):
    return '#' + ''.join(f'{int(c * 255):02x}' for c in rgb)


# ---------------------------------------------------------------------------
# accessories
# ---------------------------------------------------------------------------

def add_sunglasses(prefix, m_dark, m_frame=None):
    parts = []
    fm = m_frame or mat(f'{prefix}_sglframe', '#1a1a1a', 0.4)
    for sx in (-1, 1):
        parts.append(cube(f'{prefix}_lens{sx}', 0.1, 0.04, 0.06, sx * 0.07, -0.1, 1.60, m_dark))
        parts.append(cube(f'{prefix}_frame{sx}', 0.11, 0.02, 0.02, sx * 0.07, -0.08, 1.63, fm))
    parts.append(cube(f'{prefix}_bridge', 0.04, 0.02, 0.02, 0, -0.1, 1.60, fm))
    return parts


def add_headphones(prefix, m_band, m_cup):
    parts = []
    parts.append(cube(f'{prefix}_hpband', 0.3, 0.06, 0.04, 0, -0.02, 1.78, m_band))
    for sx in (-1, 1):
        parts.append(cube(f'{prefix}_hpcup{sx}', 0.12, 0.1, 0.14, sx * 0.14, -0.04, 1.60, m_cup))
    return parts


def add_cap(prefix, m_cap, m_brim=None):
    parts = []
    brim = m_brim or m_cap
    parts.append(cyl(f'{prefix}_cap', 0.15, 0.1, 0, 0, 1.76, m_cap, v=12))
    parts.append(cube(f'{prefix}_brim', 0.24, 0.14, 0.03, 0, -0.1, 1.73, brim, rot=(0.1, 0, 0)))
    return parts


def add_beanie(prefix, m_beanie):
    parts = []
    parts.append(cyl(f'{prefix}_beanie', 0.16, 0.14, 0, 0, 1.74, m_beanie, v=12))
    return parts


def add_hood(prefix, m_hood):
    parts = []
    parts.append(cube(f'{prefix}_hood', 0.42, 0.42, 0.2, 0, 0.02, 1.56, m_hood))
    return parts


def add_chains(prefix, m_gold):
    parts = []
    for i in range(3):
        parts.append(cyl(f'{prefix}_chain{i}', 0.008, 0.4, 0.02 * i, 0, 1.30 - i * 0.01, m_gold, rot=(0, 1.5708, 0)))
    parts.append(sph(f'{prefix}_pendant', 0.03, 0, 0, 1.26, m_gold))
    return parts


def add_solo_cup(prefix, m_red, hand='R', z=0.76):
    parts = []
    sx = 1 if hand == 'R' else -1
    parts.append(cone(f'{prefix}_cup', 0.06, 0.04, 0.12, sx * 0.245, 0, z + 0.1, m_red, rot=(0, 0, 0)))
    return parts


def add_bottle(prefix, m_bottle, m_label, hand='R', z=0.76):
    parts = []
    sx = 1 if hand == 'R' else -1
    parts.append(cyl(f'{prefix}_bottle', 0.03, 0.18, sx * 0.245, 0, z + 0.12, m_bottle, v=8))
    parts.append(cyl(f'{prefix}_bottlecap', 0.025, 0.04, sx * 0.245, 0, z + 0.22, m_label, v=8))
    return parts


def add_champagne(prefix, m_glass, m_gold, hand='R', z=0.76):
    parts = []
    sx = 1 if hand == 'R' else -1
    parts.append(cyl(f'{prefix}_champ', 0.025, 0.2, sx * 0.245, 0, z + 0.14, m_glass, v=8))
    parts.append(sph(f'{prefix}_champ_top', 0.03, sx * 0.245, 0, z + 0.24, m_gold, scale=(1, 1, 0.3)))
    return parts


def add_controller(prefix, m_ctrl, hand='R', z=0.76):
    parts = []
    sx = 1 if hand == 'R' else -1
    parts.append(cube(f'{prefix}_ctrl', 0.1, 0.14, 0.04, sx * 0.245, 0.03, z + 0.08, m_ctrl))
    for kx in (-1, 1):
        parts.append(cyl(f'{prefix}_stick{kx}', 0.012, 0.03, sx * 0.245 + kx * 0.03, 0.03, z + 0.12, m_ctrl, v=6))
    return parts


def add_tie(prefix, m_tie):
    parts = []
    parts.append(cube(f'{prefix}_tie', 0.05, 0.02, 0.2, 0, -0.11, 1.2, m_tie))
    return parts


def add_choker(prefix, m_choker):
    parts = []
    parts.append(cyl(f'{prefix}_choker', 0.07, 0.03, 0, 0, 1.42, m_choker, rot=(1.5708, 0, 0), v=10))
    return parts


def add_tattoo_sleeves(prefix, m_ink):
    parts = []
    for sx, side in [(-1, 'L'), (1, 'R')]:
        parts.append(cube(f'{prefix}_tat{side}', 0.115, 0.135, 0.3, sx * 0.245, 0, 0.95, m_ink))
    return parts


# ---------------------------------------------------------------------------
# the 20 archetypes
# ---------------------------------------------------------------------------

ARCHETYPES = []


def archetype(key, label, fn):
    ARCHETYPES.append((key, label, fn))


def make_rich_guy(p):
    parts = build_body(p, dict(skin=SKIN_TONES['light'], shirt='#1a1a1a', pants='#1a1a1a',
                               hair_style='short', hair_col='#3a2a18'))
    gold = mat(f'{p}_gold', '#ffd700', 0.3, 0.9, 1)
    parts += add_chains(p, gold)
    parts += add_champagne(p, mat(f'{p}_glass', '#0a0a0a', 0.1, 0.2), gold)
    return parts


def make_angry_guy(p):
    parts = build_body(p, dict(skin=SKIN_TONES['tan'], shirt='#1a1a1a', pants='#1a1a1a',
                               hair_col='#1a1a1a', pose='crouch'))
    hood_m = mat(f'{p}_hood', '#1a1a1a', 0.95)
    parts += add_hood(p, hood_m)
    return parts


def make_party_girl(p):
    parts = build_body(p, dict(skin=SKIN_TONES['light'], dress='#c62828', hair_col='#5a3a20',
                               hair_style='long', pose='sit'))
    red_cup = mat(f'{p}_cup', '#d32f2f', 0.5)
    parts += add_solo_cup(p, red_cup, 'R', z=0.76)
    return parts


def make_drunk_guy(p):
    parts = build_body(p, dict(skin=SKIN_TONES['medium'], shirt='#f0e6d2', pants='#37465c',
                               hair_col='#5a4a3a', hair_style='short'))
    tie = mat(f'{p}_tie', '#8b0000', 0.8)
    parts += add_tie(p, tie)
    bottle = mat(f'{p}_bottle', '#2d4a2d', 0.3)
    label = mat(f'{p}_label', '#d4a017', 0.5)
    parts += add_bottle(p, bottle, label, 'R')
    return parts


def make_cool_guy(p):
    parts = build_body(p, dict(skin=SKIN_TONES['deep'], shirt='#1a1a1a', pants='#1a1a1a',
                               hair_col='#0a0a0a', hair_style='short'))
    sgl = mat(f'{p}_lens', '#0a0a0a', 0.05, 0.3)
    parts += add_sunglasses(p, sgl)
    return parts


def make_dj(p):
    parts = build_body(p, dict(skin=SKIN_TONES['medium'], shirt='#1a1a1a', pants='#1a1a1a',
                               hair_col='#2a1c14', hair_style='short'))
    hband = mat(f'{p}_hband', '#1a1a1a', 0.5)
    hcup = mat(f'{p}_hcup', '#0a0a0a', 0.3)
    parts += add_headphones(p, hband, hcup)
    # DJ deck in front
    deck = mat(f'{p}_deck', '#0a0a0a', 0.4, 0.2, 0.5)
    parts.append(cube(f'{p}_deck', 0.8, 0.4, 0.1, 0, 0.5, 0.9, deck))
    parts.append(cube(f'{p}_deck_light', 0.7, 0.04, 0.02, 0, 0.5, 0.96, mat(f'{p}_dl', '#4b0082', 0.2, 0.1, 2)))
    return parts


def make_fighter_girl(p):
    parts = build_body(p, dict(skin=SKIN_TONES['light'], shirt='#1a1a1a', pants='#1a1a1a',
                               crop=True, hair_col='#1a1a1a', hair_style='short'))
    return parts


def make_crying_girl(p):
    parts = build_body(p, dict(skin=SKIN_TONES['light'], dress='#f0f0f0', hair_col='#8a6a40',
                               hair_style='long'))
    # hands covering face
    skin = mat(f'{p}_skin', _to_hex(SKIN_TONES['light']), 0.85)
    for sx in (-1, 1):
        parts.append(cube(f'{p}_handface{sx}', 0.12, 0.04, 0.1, sx * 0.09, -0.12, 1.58, skin))
    return parts


def make_funny_guy(p):
    parts = build_body(p, dict(skin=SKIN_TONES['medium'], shirt='#f0f0f0', pants='#2f3b32',
                               hair_col='#3a2a18', hair_style='short'))
    red_cup = mat(f'{p}_cup', '#d32f2f', 0.5)
    parts += add_solo_cup(p, red_cup, 'R')
    return parts


def make_calm_one(p):
    parts = build_body(p, dict(skin=SKIN_TONES['tan'], shirt='#8a8a8a', pants='#37465c',
                               hair_col='#2a1c14', pose='sit'))
    return parts


def make_tough_guy(p):
    parts = build_body(p, dict(skin=SKIN_TONES['medium'], shirtless=True, pants='#1a1a1a',
                               hair_col='#1a1a1a', hair_style='short'))
    ink = mat(f'{p}_ink', '#1a1a2a', 0.9)
    parts += add_tattoo_sleeves(p, ink)
    return parts


def make_victim(p):
    parts = build_body(p, dict(skin=SKIN_TONES['light'], shirt='#f0f0f0', pants='#1a1a1a',
                               hair_col='#5a3a20', pose='sit'))
    # hands raised
    skin = mat(f'{p}_skin', _to_hex(SKIN_TONES['light']), 0.85)
    for sx, side in [(-1, 'L'), (1, 'R')]:
        parts.append(cube(f'{p}_handup{side}', 0.1, 0.1, 0.14, sx * 0.2, 0, 1.5, skin))
    return parts


def make_sneaky_guy(p):
    parts = build_body(p, dict(skin=SKIN_TONES['tan'], shirt='#1a1a1a', pants='#1a1a1a',
                               hair_col='#1a1a1a', pose='crouch'))
    hood_m = mat(f'{p}_hood', '#1a1a1a', 0.95)
    parts += add_hood(p, hood_m)
    red_cup = mat(f'{p}_cup', '#d32f2f', 0.5)
    parts += add_solo_cup(p, red_cup, 'R', z=0.4)
    return parts


def make_jealous_guy(p):
    parts = build_body(p, dict(skin=SKIN_TONES['medium'], shirt='#1a1a1a', pants='#1a1a1a',
                               hair_col='#2a1c14', hair_style='short'))
    # pointing arm forward
    skin = mat(f'{p}_skin', _to_hex(SKIN_TONES['medium']), 0.85)
    parts.append(cube(f'{p}_pointarm', 0.11, 0.13, 0.5, 0.245, 0.3, 1.2, mat(f'{p}_shirt', '#1a1a1a', 0.9)))
    parts.append(cube(f'{p}_pointhand', 0.09, 0.1, 0.06, 0.245, 0.55, 1.2, skin))
    return parts


def make_baddie(p):
    parts = build_body(p, dict(skin=SKIN_TONES['tan'], shirt='#0a0a0a', pants='#0a0a0a',
                               hair_col='#1a1a1a', hair_style='long', pose='sit'))
    choker = mat(f'{p}_choker', '#2a2a2a', 0.3, 0.5)
    parts += add_choker(p, choker)
    sgl = mat(f'{p}_lens', '#0a0a0a', 0.05, 0.3)
    parts += add_sunglasses(p, sgl)
    return parts


def make_dancer(p):
    parts = build_body(p, dict(skin=SKIN_TONES['light'], shirt='#c0c0c8', pants='#1a1a2a',
                               hair_col='#8a6a40', hair_style='long'))
    # sparkly effect via metallic shirt
    # hair blowing: tilted back
    parts.append(cube(f'{p}_hairblow', 0.27, 0.3, 0.06, 0, 0.08, 1.72, mat(f'{p}_hair', '#8a6a40', 1.0), rot=(0.2, 0, 0)))
    return parts


def make_street_guy(p):
    parts = build_body(p, dict(skin=SKIN_TONES['deep'], shirt='#1a1a1a', pants='#1a1a1a',
                               hair_col='#1a1a1a', pose='crouch'))
    cap_m = mat(f'{p}_cap', '#1a1a1a', 0.8)
    parts += add_cap(p, cap_m)
    # tracksuit stripes
    stripe = mat(f'{p}_stripe', '#f0f0f0', 0.7)
    parts.append(cube(f'{p}_stripe1', 0.39, 0.03, 0.52, 0, 0.08, 1.16, stripe))
    return parts


def make_sleeper(p):
    parts = build_body(p, dict(skin=SKIN_TONES['medium'], shirt='#2a2a3a', pants='#2a2a3a',
                               hair_col='#2a1c14', pose='sprawl'))
    red_cup = mat(f'{p}_cup', '#d32f2f', 0.5)
    parts += add_solo_cup(p, red_cup, 'R', z=0.05)
    return parts


def make_gamer(p):
    parts = build_body(p, dict(skin=SKIN_TONES['light'], shirt='#1a1a1a', pants='#1a1a1a',
                               hair_col='#2a1c14', hair_style='short', pose='sit'))
    hband = mat(f'{p}_hband', '#1a1a2a', 0.5)
    hcup = mat(f'{p}_hcup', '#0a0a0a', 0.3)
    parts += add_headphones(p, hband, hcup)
    ctrl = mat(f'{p}_ctrl', '#1a1a1a', 0.5)
    parts += add_controller(p, ctrl, 'R', z=0.4)
    return parts


def make_chiller(p):
    parts = build_body(p, dict(skin=SKIN_TONES['tan'], shirt='#f0f0f0', pants='#37465c',
                               hair_col='#3a2a18', hair_style='short', pose='sit'))
    sgl = mat(f'{p}_lens', '#0a0a0a', 0.05, 0.3)
    parts += add_sunglasses(p, sgl)
    red_cup = mat(f'{p}_cup', '#d32f2f', 0.5)
    parts += add_solo_cup(p, red_cup, 'R', z=0.4)
    return parts


archetype('rich_guy',   'The Rich Guy',   make_rich_guy)
archetype('angry_guy',  'The Angry Guy',  make_angry_guy)
archetype('party_girl', 'The Party Girl', make_party_girl)
archetype('drunk_guy',  'The Drunk Guy',  make_drunk_guy)
archetype('cool_guy',   'The Cool Guy',   make_cool_guy)
archetype('dj',         'The DJ',         make_dj)
archetype('fighter_girl', 'The Fighter Girl', make_fighter_girl)
archetype('crying_girl', 'The Crying Girl', make_crying_girl)
archetype('funny_guy',  'The Funny Guy',  make_funny_guy)
archetype('calm_one',   'The Calm One',   make_calm_one)
archetype('tough_guy',  'The Tough Guy',  make_tough_guy)
archetype('victim',     'The Victim',     make_victim)
archetype('sneaky_guy', 'The Sneaky Guy', make_sneaky_guy)
archetype('jealous_guy','The Jealous Guy', make_jealous_guy)
archetype('baddie',     'The Baddie',     make_baddie)
archetype('dancer',     'The Dancer',     make_dancer)
archetype('street_guy', 'The Street Guy', make_street_guy)
archetype('sleeper',    'The Sleeper',    make_sleeper)
archetype('gamer',      'The Gamer',      make_gamer)
archetype('chiller',    'The Chiller',    make_chiller)


# ---------------------------------------------------------------------------
# export
# ---------------------------------------------------------------------------

def export_all(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    for key, label, fn in ARCHETYPES:
        clean()
        fn(key)
        bpy.ops.object.select_all(action='DESELECT')
        for o in bpy.data.objects:
            if o.name.startswith(key):
                o.select_set(True)
        path = os.path.join(out_dir, f'{key}.glb')
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True)
        print(f'wrote {path}  ({label})')


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = '../assets/characters'
    if '--out' in argv:
        out = argv[argv.index('--out') + 1]
    export_all(out)
    # Also write an archetype manifest for the game to import
    manifest = os.path.join(out, 'archetypes.json')
    import json
    data = [{'key': k, 'label': l} for k, l, _ in ARCHETYPES]
    with open(manifest, 'w') as f:
        json.dump(data, f, indent=2)
    print(f'wrote {manifest}')


if __name__ == '__main__':
    main()

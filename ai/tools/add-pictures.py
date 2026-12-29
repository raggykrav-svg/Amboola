# Amboola Bot's "Add a bot" pictures, made from the bots' own cut-outs (bots/sprites/): dark
# silhouettes with a red glow, and a glowing red plus. bots/add.webp is the empty room's big
# button (640 by 400); bots/add-face.webp is the bot list's tile, the size of the faces (160).
#   python3 tools/add-pictures.py        (needs Pillow: pip install pillow)
import os
from PIL import Image, ImageDraw, ImageFilter, ImageChops
BOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'bots')
SPR = os.path.join(BOTS, 'sprites') + os.sep
OUT = BOTS
RED = (229, 19, 43)

def silhouette(id, height):
    sp = Image.open(SPR + id + '.webp').convert('RGBA')
    w = round(sp.width * height / sp.height)
    sp = sp.resize((w, height), Image.LANCZOS)
    a = sp.getchannel('A')
    # Dark body with a little of its own shading, so it reads as a robot, not a flat shape.
    gray = sp.convert('L').point(lambda v: 10 + v * 0.10)
    body = Image.merge('RGBA', (gray, gray, gray.point(lambda v: v + 3), a))
    # A red rim: the outline, from the alpha's edge.
    edge = ImageChops.subtract(a, a.filter(ImageFilter.MinFilter(5)))
    rim = Image.new('RGBA', sp.size, RED + (0,))
    rim.putalpha(edge.point(lambda v: min(255, int(v * 1.5))))
    body.alpha_composite(rim)
    return body, a

def glow(layer_alpha, size, offset, radius, strength, color=RED):
    g = Image.new('L', size, 0)
    g.paste(layer_alpha, offset)
    g = g.filter(ImageFilter.GaussianBlur(radius)).point(lambda v: min(255, int(v * strength)))
    out = Image.new('RGBA', size, color + (0,))
    out.putalpha(g)
    return out

def background(W, H):
    bg = Image.new('RGBA', (W, H), (11, 9, 11, 255))
    d = ImageDraw.Draw(bg)
    # A red glow on the floor, and a faint one behind.
    halo = Image.new('L', (W, H), 0)
    hd = ImageDraw.Draw(halo)
    hd.ellipse((W * 0.12, H * 0.70, W * 0.88, H * 1.02), fill=120)
    hd.ellipse((W * 0.25, H * 0.05, W * 0.75, H * 0.75), fill=46)
    halo = halo.filter(ImageFilter.GaussianBlur(W * 0.08))
    red = Image.new('RGBA', (W, H), RED + (0,))
    red.putalpha(halo)
    bg.alpha_composite(red)
    # A neon line on the wall, like the room's.
    line = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(line).rectangle((0, H * 0.06, W, H * 0.06 + max(2, H // 160)), fill=RED + (200,))
    bg.alpha_composite(line.filter(ImageFilter.GaussianBlur(1)))
    return bg

def plus(size, r, at):
    # A glowing red disc with a white plus.
    W, H = size
    cx, cy = at
    layer = Image.new('RGBA', size, (0, 0, 0, 0))
    ring = Image.new('L', size, 0)
    ImageDraw.Draw(ring).ellipse((cx - r * 1.25, cy - r * 1.25, cx + r * 1.25, cy + r * 1.25), fill=255)
    halo = Image.new('RGBA', size, RED + (0,))
    halo.putalpha(ring.filter(ImageFilter.GaussianBlur(r * 0.45)).point(lambda v: int(v * 0.85)))
    layer.alpha_composite(halo)
    d = ImageDraw.Draw(layer)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=RED + (255,), outline=(255, 120, 132, 255), width=max(2, r // 14))
    t = max(3, round(r * 0.2))
    a = round(r * 0.52)
    d.rounded_rectangle((cx - a, cy - t / 2, cx + a, cy + t / 2), radius=t / 2, fill=(255, 255, 255, 255))
    d.rounded_rectangle((cx - t / 2, cy - a, cx + t / 2, cy + a), radius=t / 2, fill=(255, 255, 255, 255))
    return layer

def scene(W, H, cast, plus_r, plus_at, floor):
    img = background(W, H)
    for id, h, cx in cast:
        body, a = silhouette(id, round(H * h))
        x = round(W * cx - body.width / 2)
        y = round(H * floor - body.height)
        img.alpha_composite(glow(a, (W, H), (x, y), max(2, W * 0.012), 0.7), (0, 0))
        img.alpha_composite(body, (x, y))
    img.alpha_composite(plus((W, H), plus_r, plus_at))
    return img.convert('RGB')

# The room's picture: three bots waiting to be made, and the plus in front.
big = scene(640, 400, [('core1', 0.74, 0.22), ('mech9', 0.80, 0.52), ('dash', 0.50, 0.80)], 52, (320, 258), 0.95)
big.save(OUT + '/add.webp', quality=86, method=6)
# The list's tile: one bot's head and shoulders, and the plus in its corner.
tile = scene(160, 160, [('core1', 2.3, 0.40)], 33, (112, 112), 2.38)
tile.save(OUT + '/add-face.webp', quality=88, method=6)
print('ok', big.size, tile.size)

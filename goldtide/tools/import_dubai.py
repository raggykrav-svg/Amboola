#!/usr/bin/env python3
"""Turn the Blender export (tools/export_dubai_blend.py) into GOLD TIDE's Dubai map data.

  blender -b dubai_city.blend --python tools/export_dubai_blend.py -- /tmp/dubai
  python3 tools/import_dubai.py /tmp/dubai

Writes data/world/dubai_data.js (land, water, islands, roads, landmark places) and assets/dubai/*
(city.glb, props.glb, colliders.json, palms.json, buildings.json). Game coordinates: x east, z south, meters.
"""
import json, math, os, shutil, sys

SRC = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets', 'dubai')
os.makedirs(ASSETS, exist_ok=True)
load = lambda n: json.load(open(os.path.join(SRC, n)))
land, roads, cols, blds, inst = load('land.json'), load('roads.json'), load('colliders.json'), load('buildings.json'), load('instances.json')
R1 = lambda v: round(v, 1)

def simplify(pts, tol=0.6):
    """Drop points that lie on the line between their neighbours (the strips are resampled every few meters)."""
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        ax, az = out[-1]; bx, bz = pts[i]; cx, cz = pts[i + 1]
        dx, dz = cx - ax, cz - az; L = math.hypot(dx, dz) or 1
        if abs((bx - ax) * dz - (bz - az) * dx) / L > tol: out.append(pts[i])
    out.append(pts[-1])
    return [[R1(x), R1(z)] for x, z in out]

# ---------------------------------------------------------------- roads with Dubai names
NS_NAMES = {  # north-south streets by their x position
    -11700: 'Al Seef Street', -10800: 'Al Marsa Street', -9900: 'Al Sufouh Road', -9000: 'Knowledge Village Road',
    -8100: 'Al Barsha Road', -7200: 'Umm Suqeim Street', -6300: 'Al Manara Street', -5400: 'Al Thanya Street',
    -4500: 'Al Hadiqa Street', -3600: 'Al Safa Street', -2700: 'Al Wasl Junction', -1800: 'Al Meydan Road',
    -900: 'Sheikh Mohammed bin Rashid Boulevard West', 0: 'Burj Khalifa Street', 900: 'Financial Centre Road',
    1800: 'Al Mustaqbal Street', 2700: 'Al Saada Street', 3600: 'Trade Centre Road', 4500: 'Zabeel Road',
    5400: 'Al Diyafa Street', -8600: 'Palm Jumeirah Trunk',
}
out_roads = []
szr = 0
for i, r in enumerate(roads):
    pts = simplify(r['pts'])
    (x0, z0), (x1, z1) = r['pts'][0], r['pts'][-1]
    closed = math.hypot(x1 - x0, z1 - z0) < 1
    w = r['w'][0]
    if r['mat'] == 'Road_SZR':
        szr += 1
        rd = {'id': 'szr_%d' % szr, 'name': 'Sheikh Zayed Road', 'kind': 'highway', 'lanes': 3}
    elif closed:
        rd = {'id': 'mbr_boulevard', 'name': 'Sheikh Mohammed bin Rashid Boulevard', 'kind': 'arterial', 'lanes': 1, 'closed': True}
        pts = pts[:-1]
    elif abs(x1 - x0) < 1:
        name = NS_NAMES.get(int(round(x0)), 'Al Wasl Street')
        rd = {'id': 'ns_%d' % int(round(x0)) + ('_n' if z0 < -500 and max(z0, z1) < 0 else ''), 'name': name, 'kind': 'arterial', 'lanes': 2}
    else:
        zmid = (z0 + z1) / 2
        name = 'Jumeirah Beach Road' if zmid < -1500 else 'Al Wasl Road' if zmid < 0 else 'Al Khail Road' if zmid > 2000 else 'First Al Khail Street'
        rd = {'id': name.lower().replace(' ', '_'), 'name': name, 'kind': 'arterial', 'lanes': 2}
    rd['ctrl'] = pts
    rd['width'] = w
    out_roads.append(rd)
ids = {}
for rd in out_roads:  # unique ids
    ids[rd['id']] = ids.get(rd['id'], 0) + 1
    if ids[rd['id']] > 1: rd['id'] += '_%d' % ids[rd['id']]

# ---------------------------------------------------------------- land and water
desert = land['Ground_Desert'][0]
urban = land['Ground_Urban'][0]
palm = land['Palm_Jumeirah_Island']
water = [{'id': 'business_bay', 'name': 'Dubai Water Canal', 'polys': land['BusinessBay_Canal']},
         {'id': 'marina', 'name': 'Dubai Marina', 'polys': land['Marina_Channel']},
         {'id': 'fountain', 'name': 'Burj Lake', 'polys': land['BurjKhalifa_Water']}]
r1poly = lambda P: [[R1(x), R1(z)] for x, z in P]

# ---------------------------------------------------------------- landmarks (named places for postcards and discovery)
LM = {
    'BurjKhalifa_Tower': ('dubai.burj_khalifa', 'Burj Khalifa'), 'DubaiMall_Block': ('dubai.dubai_mall', 'The Dubai Mall'),
    'DT_OperaTower': ('dubai.opera', 'Dubai Opera District'), 'DT_AddressDowntown': ('dubai.address_downtown', 'Address Downtown'),
    'DT_AddressBoulevard': ('dubai.address_boulevard', 'Address Boulevard'), 'Landmark_BurjAlArab': ('dubai.burj_al_arab', 'Burj Al Arab'),
    'Landmark_JumeirahBeachHotel_Wave': ('dubai.jumeirah_beach_hotel', 'Jumeirah Beach Hotel'), 'Palm_Atlantis_Hotel': ('dubai.atlantis', 'Atlantis, The Palm'),
    'Marina_CayanTwist': ('dubai.cayan', 'Cayan Tower'), 'Landmark_MuseumOfTheFuture': ('dubai.museum_future', 'Museum of the Future'),
    'SZR_EmiratesTower_Office': ('dubai.emirates_towers', 'Emirates Towers'), 'SZR_WorldTradeCentre': ('dubai.wtc', 'Dubai World Trade Centre'),
    'Landmark_DubaiFrame': ('dubai.frame', 'Dubai Frame'), 'BurjAlArab_Bridge': ('dubai.burj_bridge', 'Burj Al Arab Bridge'),
}
marks = []
for b in blds:
    if b['name'] in LM:
        i, n = LM[b['name']]
        marks.append({'id': i, 'name': n, 'x': b['x'], 'z': b['z'], 'h': b['h']})
metro_names = ['Marina Metro', 'Internet City Metro', 'Mall of the Emirates Metro', 'Business Bay Metro', 'Financial Centre Metro', 'Emirates Towers Metro', 'Trade Centre Metro']
ms = sorted([b for b in blds if b['name'].startswith('Metro_Station')], key=lambda b: b['x'])
for k, b in enumerate(ms):
    marks.append({'id': 'dubai.metro_%d' % k, 'name': metro_names[k] if k < len(metro_names) else 'Metro Station', 'x': b['x'], 'z': b['z'], 'h': b['h'], 'metro': True})
extra = [('dubai.fountain', 'The Dubai Fountain', 390, 250), ('dubai.palm', 'Palm Jumeirah', -8600, -1400), ('dubai.marina_walk', 'Dubai Marina Walk', -10500, 60),
         ('dubai.jumeirah_beach', 'Jumeirah Public Beach', -3500, -2200), ('dubai.kite_beach', 'Kite Beach', -4800, -1930),
         ('dubai.zabeel_park', 'Zabeel Park', 4500, 600), ('dubai.business_bay', 'Business Bay Promenade', 0, 1750), ('dubai.autodrome', 'Dubai Autodrome', -6000, 3900),
         ('dubai.desert_camp', 'Al Qudra Desert Camp', 2000, 4400), ('dubai.jebel_ali', 'Jebel Ali Beach', -12200, 600)]
for i, n, x, z in extra: marks.append({'id': i, 'name': n, 'x': x, 'z': z, 'h': 0})

# ---------------------------------------------------------------- write the module
js = ['// Dubai map data generated by tools/import_dubai.py from the Blender city (do not edit by hand).',
      '// Game coordinates: x east, z south (north is -z), meters.']
js.append('export const DUBAI_DESERT = %s;' % json.dumps(r1poly(desert), separators=(',', ':')))
js.append('export const DUBAI_URBAN = %s;' % json.dumps(r1poly(urban), separators=(',', ':')))
js.append('export const DUBAI_PALM = %s;' % json.dumps([r1poly(p) for p in palm], separators=(',', ':')))
js.append('export const DUBAI_WATER = %s;' % json.dumps([{**w, 'polys': [r1poly(p) for p in w['polys']]} for w in water], separators=(',', ':')))
js.append('export const DUBAI_ROADS = %s;' % json.dumps(out_roads, separators=(',', ':')))
js.append('export const DUBAI_LANDMARKS = %s;' % json.dumps(marks, separators=(',', ':')))
# the Gulf shore: z of the coast (north edge of the land) every 100 m of x
def coast_z(x):
    zs = []
    for a in range(len(desert)):
        (xa, za), (xb, zb) = desert[a], desert[a - 1]
        if (xa > x) != (xb > x): zs.append(za + (x - xa) / (xb - xa) * (zb - za))
    return min(zs) if zs else None
coast = [[x, R1(coast_z(x))] for x in range(-12800, 7201, 100) if coast_z(x) is not None]
js.append('export const DUBAI_COAST = %s;' % json.dumps(coast, separators=(',', ':')))
open(os.path.join(ROOT, 'data', 'world', 'dubai_data.js'), 'w').write('\n'.join(js) + '\n')

# ---------------------------------------------------------------- assets
TAGS = ['building', 'landmark', 'pier', 'viaduct']
flat = []
for c in cols:
    flat += [R1(c['x']), R1(c['z']), round(c['hx'], 2), round(c['hz'], 2), round(c['ang'], 3), R1(c['y0']), R1(c['y1']), TAGS.index(c['tag']) if c['tag'] in TAGS else 0]
json.dump({'stride': 8, 'tags': TAGS, 'data': flat}, open(os.path.join(ASSETS, 'colliders.json'), 'w'), separators=(',', ':'))
palms = {k: [[R1(a[0]), R1(a[1]), R1(a[2]), round(a[3], 3), round(a[4], 2), round(a[5], 2)] for a in v] for k, v in inst.items() if k.startswith('PalmTree')}
json.dump(palms, open(os.path.join(ASSETS, 'palms.json'), 'w'), separators=(',', ':'))
json.dump([{k: b[k] for k in ('name', 'x', 'z', 'h', 'w', 'd')} for b in blds], open(os.path.join(ASSETS, 'buildings.json'), 'w'), separators=(',', ':'))
for n in ('city.glb', 'props.glb'): shutil.copy(os.path.join(SRC, n), os.path.join(ASSETS, n))
print('roads', len(out_roads), 'landmarks', len(marks), 'colliders', len(cols), 'palms', sum(len(v) for v in palms.values()))
for f in sorted(os.listdir(ASSETS)): print(' ', f, os.path.getsize(os.path.join(ASSETS, f)) // 1024, 'KB')
print('  dubai_data.js', os.path.getsize(os.path.join(ROOT, 'data', 'world', 'dubai_data.js')) // 1024, 'KB')

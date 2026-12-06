# AMBERWILD

A survival game on a lost island in one page: gather, craft, build a camp, tame raptors and triceratops, break the Red
Hand outpost and face the Tyrant. It is also a claude.ai artifact:
https://claude.ai/artifact/DvVsL2fYWCjoDWJ4WrmqKx

```
amberwild/
  index.html        the whole game (three.js r169 from jsDelivr, no build step)
  assets/
    dinos.glb       the seven dinosaurs, skinned, with light versions, saddles and hats     (2.4 MB)
    world.glb       trees, plants, rocks, amber, giant bones, the outpost, build pieces,
                    a cloud and the lava lake                                             (0.5 MB)
    terrain.glb     the island's heights and ground colours                               (0.3 MB)
  tools/
    make_dinos.py   Blender script that builds dinos.glb
    make_world.py   Blender script that builds world.glb and terrain.glb
```

All the dinosaurs and the world are modelled in Blender by these two scripts. The page loads the three files at start
(`loadAssets()` in `index.html`) from `assets/`, and where there is no such folder, as on claude.ai, from the artifact's
own assets at `/_blob/<id>` (the `BLOB` table in `index.html`). If a file cannot be fetched either way, that part of
the game uses its original procedural models, so `index.html` also works on its own.

## Building the assets

Blender 4.0, headless:

```bash
blender -b --factory-startup -noaudio --python amberwild/tools/make_dinos.py -- amberwild/assets/dinos.glb
blender -b --factory-startup -noaudio --python amberwild/tools/make_world.py -- amberwild/assets
```

About 45 s and 10 s. `--renders DIR` adds Cycles pictures of every model; `make_dinos.py --only raptor,rex` builds some.

- **Dinosaurs** are sculpted from code as signed-distance models (ellipsoids and round cones in smooth unions, eye
  sockets and nostrils carved out), meshed with surface nets, smoothed and decimated in Blender, then given jaws,
  eyes, teeth, claws, horns, frills, plates, feathers and wing membranes. Colours are painted per vertex and Cycles
  ambient occlusion is baked in. Each has an armature in the game's rest pose with bones named like the parts of the
  game's procedural rig (`body`, `neck0`…, `head`, `jaw`, `tail0`…, `hipL`/`knL`/`anL`, `armL`, `hipFL`/`knFL`…,
  `wingL`/`wtipL`), so the game's own walk cycle and attacks drive them.
- **The island** is the game's height formula, ported exactly, with Blender noise added: ridged rock on the hills,
  gullies down the volcano, a lip on the crater. The places the game needs flat (camp, outpost, the Tyrant's basin,
  the lake) are left as they were. Ground colours follow the game's biomes with more variety, and Cycles AO is baked
  from the terrain itself.

## File formats

`dinos.glb` and `world.glb` are glTF 2.0 with `KHR_mesh_quantization`: positions float, normals int8, colours uint16
(linear, AO included), skin weights uint8, indices uint16. Meshes are found by node name.

- `dinos.glb`, per species `<key>` (`compy raptor trike stego bronto ptero rex`): `<key>` (full model), `<key>_lod1`
  (about a quarter of the triangles), and for the raptor and triceratops `<key>_saddle`, `<key>_crown`,
  `<key>_helm`, all skinned to the armature node `RIG_<key>`. Its extras: `joints` (`name:parent:x,y,z;…`, rest
  positions in the model), `rest_rx` (`name:angle,…`, the rest turn of each bone about x) and `seat_y` (rider height
  above the body bone). The page builds the bones from these and works out the bind matrices itself. A vertex
  attribute `_MASK` (r back vs belly, g stripe pattern, b keep this colour, a baked AO) lets the page repaint a tamed
  animal in a shop skin.
- `world.glb`: `conifer jungle palm fern bush berries boulder stone stick reed amber bones log gate hut totem plat
  banner floor wall door roof fire bed torch spikes cloud lava`, plus `conifer_lo jungle_lo palm_lo bush_lo
  boulder_lo` for far copies. Each sits where the game places it (origin on the ground).
- `terrain.glb`: a GLB with no meshes (claude.ai takes 3D models as assets, not `.bin` files) whose binary chunk is
  `AWT1`: the 4 bytes `AWT1`, uint32 points per side (257), then int16 heights in centimetres row by row (z then x,
  3 m apart, from -384 m), padded to 4 bytes, then sRGB bytes (r, g, b) per point. Its JSON names the two parts as
  buffer views.

## How the page uses them

- `buildTerrain()` takes heights and colours from `terrain.glb`; everything that reads the ground (`hAt`, biomes,
  grass, the map, where trees grow) follows from it.
- Trees, palms, bushes and boulders are instanced with two models: the full one near the camera and the `_lo` one
  beyond the detail distance of the graphics preset (55 / 75 / 105 m). Ferns, berries, stones, sticks and reeds are
  not drawn far away.
- Each dinosaur is one `SkinnedMesh` (plus saddle and hat) with its own bones; the light model takes over with
  distance. In the views measured by the run skill the Blender version draws about 190 draw calls and 1.0 M triangles
  where the procedural one drew 660 and 1.5 M.

Run and check it with the `run-amberwild` skill (`.claude/skills/run-amberwild/`).

## Updating the claude.ai artifact

claude.ai serves no `.glb` files beside a page, so the three files are uploaded to the artifact as assets (the
artifact declares the `assets` capability). After rebuilding one, upload it again as an asset of the artifact, put its
new id in `BLOB` in `index.html`, and publish `index.html`. `AW_BLOB=1` in the run skill serves the files the way
claude.ai does, to check the table.

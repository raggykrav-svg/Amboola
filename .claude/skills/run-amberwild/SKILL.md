---
name: run-amberwild
description: Run, screenshot, play-test or check AMBERWILD (amberwild/index.html), the separate one-page Three.js survival game on a lost island (gather, build, tame raptors and triceratops, fight the Red Hand outpost and the Tyrant) whose dinosaurs and world are Blender models built by amberwild/tools/make_dinos.py and make_world.py. Not the Amboola racing game, ISLA FUEGO, GOLD TIDE, MTB or Villa Oliva. Use when asked to run Amberwild, take screenshots of its dinosaurs, island, outpost or menus, check a change to it or to its Blender assets, or compare it with the procedural fallback.
---

AMBERWILD lives in `amberwild/`: `index.html` (the whole game, one module script; three.js r169 is imported from
jsDelivr), the Blender assets in `assets/` (`dinos.glb`, `world.glb`, `terrain.glb`) and the Blender scripts that
make them in `tools/`. It is also a claude.ai artifact, where the three files are the artifact's assets (`BLOB` in
`index.html`). Read `amberwild/README.md` for the asset formats, how the page uses them and how to update the
artifact. If an asset fails to load the game falls back to its original procedural models.

## Run and screenshot

From the repository root:

```bash
node .claude/skills/run-amberwild/driver.mjs /tmp/amber-shots '[{"frames":2,"shot":"title"}]'
```

It serves the repository at `http://amber.test/`, answers the three.js import with the copy in
`islafuego/vendor/three` (same r169), blocks Google Fonts (unless `AW_FONTS=1`), uses SwiftShader WebGL and prints `loaded in N s`, one line
per step and `no page errors` (exit code 1 on page errors). Loading takes about 3 s.

Steps (JSON array, 2nd argument), each processed in the order eval → frames → snap → shot:

| step | effect |
|---|---|
| `{"eval": "js"}` / `{"eval": "@path.js"}` | run JS in the page; promises are awaited; the result is printed (first 4000 characters) |
| `{"frames": n}` | step n frames of 1/60 s without drawing |
| `{"snap": "name"}` | save `<outDir>/name.png` as the canvas is (after an eval that drew a frame itself) |
| `{"shot": "name"}` | step one frame, draw it and save `<outDir>/name.png` |

Env: `AW_VIEWPORT=1280x720`, `AW_DSF=2` (sharper pictures for people), `AW_Q=low|med|high` (graphics preset written
to the save before boot), `AW_FRESH=1` (wipe the save first), `AW_NOASSETS=1` (answer `assets/*` with 404 to see
the procedural fallback), `AW_BLOB=1` (as on claude.ai: `assets/*` answers 404 and the files are served at
`/_blob/<id>` as the page's `BLOB` table maps them), `AW_LOG=1` (echo the page console), `AW_FONTS=1` (let the page
load its Google Fonts, as on claude.ai; needed to judge the title lockup, whose fallback font is much wider),
`AW_SAVE=save.json` (start from that save, e.g. `JSON.stringify(amberwild.S)` of a game in progress, to see Continue),
`AW_REDUCED=1` (prefers-reduced-motion).

The page's own loop is stopped once the title is up (`window.__manual`); frames only advance through steps.

## The title film

The title screen plays five shots of the island at golden hour (`SHOTS` in `index.html`: the shore, the lake rim, the
high meadow, the volcano, the ash basin), each with its own cast of scripted animals and a camera that frames its
subject right of the logo on a wide screen and above it on a tall one. `amberwild.film` holds its state (`i` shot,
`t` time in the shot, `cast`, `shot.cam(t)`); `amberwild.filmShot(i)` cuts to a shot. To look at a moment of a shot:

```bash
node .claude/skills/run-amberwild/driver.mjs /tmp/amber-shots '[{"eval":"document.fonts.ready.then(() => new Promise(r => setTimeout(() => r(1), 2500)))"},
 {"eval":"const f = amberwild.film; amberwild.filmShot(4); f.first = false; window.__skipRender = true; while (f.t < 6) amberwild.tick(1 / 30); window.__skipRender = false","shot":"rex-roar"}]'
```

Wait about 2.5 s first (the letterbox bars and the logo animate in on real time), and run with `AW_FONTS=1`.

## Pictures of the dinosaurs

`zoo.js` puts animals down with their AI frozen and draws from a chosen camera:

```bash
node .claude/skills/run-amberwild/driver.mjs /tmp/amber-shots '[{"eval":"@.claude/skills/run-amberwild/zoo.js"},
 {"eval":"one(\"raptor\", 5.5, 1, {}, {tamed: true, saddle: true, state: \"follow\", equip: {skin: \"s_bubble\", hat: \"h_crown\"}})","snap":"raptor"},
 {"eval":"one(\"rex\", 15, 2, {walk: .6, jaw: 1})","snap":"rex"},
 {"eval":"one(\"ptero\", 6, -1.5, {flap: .35}, {fy: 3})","snap":"ptero"}]'
```

`one(key, distance, height, o, dinoOptions)`: one animal on the spawn beach seen three-quarters from the front
(`o`: `lod: 1` light model, `walk: .6`, `jaw: 1`, `flap: .3`, `yaw`). `zoo(list, cam, look, o)` and `draw(n)` for
several at once. Species: `compy raptor trike stego bronto ptero rex`; shop skins `s_bubble s_obsidian s_glacier`,
hats `h_crown h_helm` (raptor and triceratops only, they are the ones that can be tamed).

`stats.js` prints draw calls and triangles for four views; run it with and without `AW_NOASSETS=1` to compare.

## `window.amberwild` (debug handle)

`S` (the save: `inv`, `tools`, `equip`, `tames`, `builds`, `flags`, `opt.q`), `player` (`x y z`, `cy` camera yaw,
`mount`, `near` / `nearF` after `findNear()`, call `.go()` on them), `dinos` (each `Dino` has `key`, `sp`, `x z y yaw`,
`state`, `rig` (bones by name), `lods` and `setLod(i)` when it is a Blender model, `hurt(dmg, from)`, `tame()`,
`build()`), `Dino` (constructor `new Dino(key, x, z, opts)`), `npcs`, `outpost`, `builds`, `tick(dt)`, `startPlay()`,
`setBuild(on)`, `findNear()`, `gain(item, n)`, `addAmber(n)`, `keys` (held keys: `keys.KeyW = true`), `inp`, `hAt(x, z)`,
`POI` (`spawn`, `volcano`, `lake`, `outpost`, `rex`), `camera`, `scene`, `renderer`, `SPECIES`, `mode`,
`ASSET` (what loaded: `terrain`, `world`, `dinos`), `DG` (per species: `joints`, `order`, `geo`, `inv`), `I` (the
instanced props: `conifer jungle palm fern bush berries boulder stone stick reed amber`, each with `m`, `lo`, `mats`).

Riding: put a tamed, saddled animal next to the player, `findNear()`, then `player.near.go()` (label `Ride …`).

## Rebuilding the assets

Blender 4.0 (`apt-get install blender` after `apt-get update`) runs headless:

```bash
blender -b --factory-startup -noaudio --python amberwild/tools/make_dinos.py -- amberwild/assets/dinos.glb
```

```bash
blender -b --factory-startup -noaudio --python amberwild/tools/make_world.py -- amberwild/assets
```

About 45 s and 10 s. Add `--renders DIR` to either for Cycles pictures of every model. The dinosaur script takes a
file path, the world script a folder.

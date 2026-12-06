---
name: run-islafuego
description: Run, screenshot, play-test or check ISLA FUEGO (islafuego/index.html), the separate Three.js dinosaur-park game on a volcano island built from the developer's Blender files (world, island, parks, jeep_ranger, suv_tour), not the Amboola racing game, GOLD TIDE, MTB or Villa Oliva. Use when asked to run ISLA FUEGO, take screenshots of its island, park, cars, dinosaurs or menus, play its 15 challenges automatically with the bots, calibrate medals, or check that a change to it works.
---

ISLA FUEGO lives in `islafuego/`: `index.html` plus ES modules in `src/`, the exported Blender assets in `assets/`,
Three.js r169 in `vendor/` (import map, no build step, nothing from a CDN) and the Blender export scripts in
`tools/`. It is separate from the racing game; never edit `index.html` at the repository root for ISLA FUEGO work.
Read `islafuego/README.md` for the layout of the code.

## Run and screenshot (agent path)

From the repository root:

```bash
node .claude/skills/run-islafuego/driver.mjs /tmp/isla-shots '[{"frames":30,"shot":"title"}]'
```

It serves the repository at `http://isla.test/`, blocks Google Fonts, uses SwiftShader WebGL and prints
`loaded in N s`, one line per step and `no page errors` (exit code 1 on page errors). The island builds in about 2 s.

Steps (JSON array, 2nd argument), each processed in the order click → key → wait → eval → frames → shot:

| step | effect |
|---|---|
| `{"click": "css"}` | click an element (`#title-menu [data-a=free]`, `#panel [data-a=continue]`, `[data-tab=paint]`) |
| `{"key": "KeyW", "hold": 800}` | press a key, held for `hold` ms (live mode) |
| `{"wait": 500}` | wait real milliseconds |
| `{"eval": "js"}` / `{"eval": "@path.js"}` | run JS in the page; promises are awaited; the result is printed (first 4000 characters) |
| `{"frames": n}` | simulate n frames of 1/60 s (test mode only) |
| `{"shot": "name"}` | render and save `<outDir>/name.png` |

Env: `IF_Q=low|medium|high` (default low; high has shadows), `IF_VIEWPORT=1280x720`, `IF_DSF=2` (sharper screenshots
for people), `IF_MOBILE=1` (touch phone; with `IF_VIEWPORT=844x390` or `390x844`), `IF_LOG=1` (echo the page
console), `IF_PARAMS="&…"` (extra query string), `IF_LIVE=1` (no `?test=1`: the page runs its own loop, real key
input works, but SwiftShader is slow). The game itself reads `?q=low|medium|high` and `?test=1`.

Without `IF_LIVE` the page loads with `?test=1`: its loop is paused, `isla.step(dt, n)` runs n game frames without
drawing and `isla.render()` draws one. A shot renders on demand (about 2 s at 1280×720, 3 s at High with `IF_DSF=2`).

## `window.isla` (debug handle)

`game`, `world`, `THREE`, `camera`, `scene`, `renderer`, `input`, `menus`, `step(dt, n)`, `render()`,
`play(where)` (skip the title: `'dock'`, on foot), `challenge(id)` (start a challenge with its talking and countdown).

- `isla.game.challenges`: `run` (the running challenge `R`: `R.phase` intro / countdown / go / end, `R.t`, `R.car`,
  `R.result.level` 3 gold … 0 none), `end()`, `finish(ok, value)`, `beacons`, `feedSpot()`, `bowl`, `stunt`.
- `isla.game.vehicles`: `list`, `spawn(kind, x, y, z, yaw, id)` (kinds `jeep_ranger`, `suv_tour`, `truck_armored`,
  `orb_ride`); a vehicle has `p`, `v`, `yaw`, `place(x, y, z, yaw)`, `tow()`, `speedKmh`, `contacts` and an autopilot:
  `v.auto = { path: [[x, y, z], …], i: 0, speed: 30, loop: false, boost: true }`.
- `isla.game.dinos`: `list` (each has `key`, `name`, `p`, `state`, `home`), `herds.valley`, `byName('Big Rex')`,
  `inFence(name, x, z)`, `inView(camera)`.
- `isla.game.glitch.begin('bighead')` starts a FUEGO-9000 glitch (`moon`, `bighead`, `swap`, `reverse`, `disco`,
  `pixel`, `rainbow`, `bouncy`, `slowmo`, `wireframe`, `tiny`, `chickens`, `fisheye`); `stop()` ends it.
- `isla.game.world`: `groundAt(x, z, maxY)`, `terrainH(x, z)`, `waterAt(x, z)`, `markers` (`SPAWN_*`, `MARK_*`,
  `PARK_*`, `SITE_*` from parks.blend and island.blend), `gates` (`entrance`, `herbivore`, `predator`, `raptor`),
  `setGate(name, open)`, `collide(x, z, r, y0, y1)`.
- Scripted input: `isla.input.bot = { move: { x, y }, hold: new Set(['sprint']), tap: new Set(['use']) }` (actions:
  `use`, `horn`, `emote` (dance), `map`, `photo`, `jump`, `sprint`, …); set it back to `null` after.
- `isla.game.player`: `p`, `vehicle`, `teleport(x, y, z, yaw)`, `emote`.
- `isla.menus`: `togglePhoto()`, `snap()`, `openMap()`, `closeAll()`, `togglePause()`, `startChallenge(id)`.

Coordinates: metres, game (x, y, z) = Blender (x, z, -y), north is -z, a yaw faces (sin yaw, cos yaw). Places:
Ferry Dock (126, 1763), Park Gate (106, 1443), Visitor Centre (40, 980), Helipad (-230, 1010), Control Room
(300, 1000), Raptor Pen (-110, -340), Predator Paddock (-560, 60; gate -393, 63), Herbivore Valley (330, -520; herd
near 368, -563), Volcano Lookout (-330, -980), Stunt Park (720, 160), Lagoon (838, 597), West Beach (-1142, 958).

## Play the challenges with the bots

`bots.js` (next to this file) plays every challenge: `botWelcome`, `botRoute(id, speed, opts)` (lagoon, volcano,
beach, grand), `botFoot(id, getList)` (hats, raptors; it runs around buildings with a grid path-finder,
`footPath`), `botPoints(id, getPts, speed, opts)` (eggs, storm), `botTour`,
`botFeed`, `botBowl`, `botAir`, `botDisco`, `botSafari`. Three ready suites (the game runs without drawing between
shots, so a whole suite takes about 10 s):

```bash
for s in races foot fun; do node .claude/skills/run-islafuego/driver.mjs /tmp/isla-$s "$(cat .claude/skills/run-islafuego/suite-$s.json)" > /tmp/isla-$s.log 2>&1 & done; wait; grep -h '^eval' /tmp/isla-*.log
```

Typical results (0.4.1): welcome 45 s gold, lagoon 33 s gold, volcano 18 s gold, beach 75 s gold, grand 124 s gold,
hats 25 s gold, raptors 15 to 100 s, eggs 71 s gold, storm 140 to 170 s (the bot drives straight lines and bumps into
buildings), tour 84 % happy silver, feed 41 to 67 s, bowling 6 to 8 pins, air 6 to 8 s, disco 6 to 9 dancers,
safari gold. A medal change should leave gold reachable for a good human driver and bronze for a kid.

## Gotchas

- Eval output is cut at 4000 characters: keep a long result in `window._dbg` and read it back with several
  `{"eval": "window._dbg.slice(0, 1800)"}` steps.
- To hold your own camera for a shot, `isla.game.cam.update = () => {}` and then set `isla.camera` (each frame
  otherwise puts the chase camera back).
- Toasts and the photo polaroid time out in real time, so fast-forwarded frames can stack several on one shot.
- Dinosaurs far from the camera are hidden (`d.mesh.visible` false) until you get near.
- A `place()`/`teleport` must go through `v.place()` (it resets the suspension); moving `v.p` directly and stepping
  makes the dampers see a jump.
- Colliders are boxes and fence walls from `parks.json`, plus `world.polys`: the real six-sided outlines of the
  Visitor Centre hall and fountain (`OUTLINES` in `world.js`, used while their boxes keep the measured size).

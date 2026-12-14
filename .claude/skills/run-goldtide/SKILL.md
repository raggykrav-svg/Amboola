---
name: run-goldtide
description: Run, screenshot, play-test or check GOLD TIDE (goldtide/index.html), the separate Three.js open-world crime game set in Dubai (the city and its hypercar, police car and MotoGP bike come from the developer's Blender files) and built from the GOLD TIDE design document (not the Amboola racing game, MTB or Villa Oliva). Use when asked to run GOLD TIDE, take screenshots of its Dubai city or menus, play its missions automatically, or check that a change to it works.
---

GOLD TIDE lives in `goldtide/`: `index.html` plus ES modules in `src/` and data in `data/` (no build step; Three.js
r169 from `goldtide/vendor/` through an import map). It is separate from the racing game; never edit `index.html` at the
repository root for GOLD TIDE work. Read `goldtide/README.md` for the layout and `goldtide/docs/` for the decision
notes, the implementation log and known issues.

## Run and screenshot (agent path)

From the repository root:

```bash
node .claude/skills/run-goldtide/driver.mjs /tmp/gt-shots '[{"frames":30,"shot":"title"}]'
```

It serves the repository at `http://goldtide.test/` (three.js r169 and its Draco decoder are in `goldtide/vendor/`,
so nothing loads from a CDN), blocks Google Fonts, uses SwiftShader WebGL, and prints `loaded in N s`, one line per
step and `no page errors` (exit code 1 on page errors). The world builds in about 5 s.

Steps (JSON array, 3rd argument), each processed in the order click → key → wait → eval → frames → shot:

| step | effect |
|---|---|
| `{"click": "css"}` | click an element (e.g. `#title [data-a=new]`, `.modal [data-a=go]`) |
| `{"key": "KeyW", "hold": 800}` | press a key, held for `hold` ms (live mode) |
| `{"wait": 500}` | wait real milliseconds |
| `{"eval": "js"}` / `{"eval": "@path.js"}` | run JS in the page; promises are awaited and the result printed |
| `{"frames": n}` | simulate n ticks of 1/60 s (test mode only) |
| `{"shot": "name"}` | render and save `<outDir>/name.png` |
| `{"save": "rec.webm", "from": "window.__rec"}` | save a long result to `<outDir>/rec.webm` (a base64 string is decoded to bytes; `"base64": false` writes JSON) |

Env: `GT_PARAMS="&start=new"` (extra query; `start=new|free|continue` skips the title screen and the "Who are you?"
picker; add `&who=zoe` to play as one of the seven characters), `GT_Q=low|mid|high`
(default low), `GT_VIEWPORT=1280x720`, `GT_MOBILE=1` (touch phone; use with `GT_VIEWPORT=844x390` or `390x844`),
`GT_LOG=1` (echo the page console), `GT_LIVE=1` (no `?test=1`: the page runs its own loop so real key and click
input works; frames are slow in SwiftShader, so expect a few simulated seconds per real minute).

Challenges #40–#50 live in `goldtide.game.challenges` (`.S` holds progress, `.prompts(char)` lists the prompts where
the player stands, `.complete(id)` grants a reward). Their dialogue and teleports run on game time or a short page
timer, and `{"wait": s}` does not advance game time: step with `goldtide.step(1/60, n)` (or `frames`) instead.
`goldtide.tp(x, z)` lands on the ground, not on a roof; to stand on the roof show's stage set `char.pos` directly.

Interiors live in `goldtide.game.interiors`: `.doorsIn(i, j)` lists the doors of the 100 m area (i, j) (an area's
doors are worked out on first use), `.doorInfo(door)` says hotel / restaurant / house and its name, `.enter(door)`
goes in (`.burjDoor` is the Burj Khalifa), `.leave()` comes out, `.ride('l122' | 'l124' | 'l148' | 'lobby')` takes
the Burj elevator (charges the ticket; add cash first). Rooms stand at x -12350, z -5050, y 320. A shot right after
`enter`, `leave` or `ride` catches the fade: add `{"wait": 1}` before `{"shot"}`.

Sound: `goldtide.game.audio.unlock()` starts audio in a test; `audio.sampleInfo` lists the loaded ElevenLabs files
(`assets/audio`), `audio.S` the loops (each `{ s, g }`; read `g.gain.value`), `audio.density` the people and cars
counted near the camera. Audio updates in `goldtide.step` (the frame), not in `game.step`. To hear a run, connect
`audio.master` to a `MediaStreamDestination`, record it with `MediaRecorder`, and save it with the `save` step.
Speed limits: `src/world/speed_signs.js` exports `speedLimitKmh(edge)`, `policeLimitKmh(edge)` and
`limitEdgeFor(roads, vehicle)`; `goldtide.game.world.speedSigns` holds the roadside signs (`spots`, `count`). The HUD
sign is `#h-veh .limit` (classes `over`, `danger`); a traffic stop emits `wanted:stop`.
Sandline (phone app) is `goldtide.game.sandline`: `.reports` (drivers' reports; filled on the first tick of each game
hour, so step once before reading), `.live()`, `.items()`, `.report()`, `.alerts`; events `sandline:alert` and
`sandline:report`. `g.phone.open('sandline')` shows the app; `g.mapView.open({ sandline: true })` its map.

Without `GT_LIVE`, the page loads with `?test=1`: its animation loop is paused and the driver calls
`goldtide.step(dt, n)` and `goldtide.render()`. A 1280×720 Low frame renders in 2–4 s.

## `window.goldtide` (debug handle)

`game` (everything: `game.player.char`, `game.vehicles`, `game.missions`, `game.wanted`, `game.world`, `game.hud`,
`game.phone`, `game.mapView`, `game.menus`, `game.activities`, `game.flow`, …), `THREE`, `step(dt, n)` (n ticks then one
frame), `render()`, `tp(x, z)` (teleport the player or their vehicle; x east, z south, metres), `time(h)`,
`weather(id)` (e.g. `weather.squall`). `game.step(1/60)` and `game.frame(dt)` are the raw loop pieces.

Useful places (Dubai; x east, z south, the Gulf is north): Camila's walk-up in Al Quoz `(-2709, 1067)`, the Burj
Khalifa `(0, 0)`, Sheikh Zayed Road `(1200, -900)`, the Business Bay canal `(0, 1700)`, the Marina `(-10500, 60)`,
the Palm trunk `(-8600, -1200)`, the Burj Al Arab `(-5850, -1962)`, the Autodrome `(-5600, 3650)`, the desert road
`(0, 4100)`. A mission place `{ x, z }` in `data/missions/` is still in Solara coordinates; it is translated at load
by `src/world/solara_to_dubai.js`.

Every car, police car and bike is one of the developer's three Blender vehicles (`goldtide/assets/vehicles/`,
`src/vehicles/user_vehicles.js`): spawn any catalog id and `vehicle.spec` is `veh.hypercar`, `veh.police` or
`veh.motogp` (`vehicle.baseSpec` keeps the catalog entry). Seats are measured per model (`SEATS`); a hypercar shows two
people and hides riders past that. To re-export a model, see goldtide/README.md ("Updating the vehicles from Blender").
Pedestrians, traffic drivers, riders and vendors are the seven Blender characters (`goldtide.game.humans.user.live`
holds the ones in the world; `goldtide.game.humans.user.alloc({ user: 'rosa' })` and `.pose(h, { x, y, z, yaw, stance })`
show one anywhere). To re-export them, see "Updating the characters from Blender".

The Dubai city comes from `dubai_city.blend` through `goldtide/tools/export_dubai_blend.py` (needs Blender 4.2+;
`curl -sSL https://download.blender.org/release/Blender4.2/blender-4.2.3-linux-x64.tar.xz | tar xJ -C /tmp/blender`)
and `goldtide/tools/import_dubai.py` (see goldtide/README.md).

## Test scripts (`tests/`)

Load `tests/autopilot.js` first; it registers `window.autopilot`, which plays whatever mission step is active
(teleports to targets, skips lines, picks choice `autopilot.choice`, knocks out hostiles, clicks debriefs and retries)
and starts the next available mission unless `autopilot.autoStart = false`. `autopilot.run(seconds, untilFn)` steps the
game without rendering and returns `{ completed, fails, active, step, stuck }`; `autopilot.log` lists every step and
`STUCK` entries.

```bash
# all 18 Act 1 missions from a new game (about 30 s); set autopilot.choice = 1 or 2 for the other branches
GT_PARAMS="&start=new" node .claude/skills/run-goldtide/driver.mjs /tmp/gt '[{"eval":"@.claude/skills/run-goldtide/tests/autopilot.js"},{"eval":"autopilot.run(4800, () => goldtide.game.missions.done.size >= 18).then(r => JSON.stringify(r))"}]'
# mission positions inside buildings or in open water
GT_PARAMS="&start=free" node .claude/skills/run-goldtide/driver.mjs /tmp/gt '[{"eval":"@.claude/skills/run-goldtide/tests/positions.js"}]'
# saves, a street race, taxi, courier, fishing, collectibles, events, a stunt jump
GT_PARAMS="&start=free" node .claude/skills/run-goldtide/driver.mjs /tmp/gt '[{"eval":"@.claude/skills/run-goldtide/tests/autopilot.js"},{"eval":"@.claude/skills/run-goldtide/tests/free_roam.js"}]'
# driving: airborne hops on the longest roads (window.SPECS, window.NROADS); expect hops 0
GT_PARAMS="&start=free" node .claude/skills/run-goldtide/driver.mjs /tmp/gt '[{"eval":"@.claude/skills/run-goldtide/tests/driving.js"}]'
# character voices: every named line has a clip, plays, holds its subtitle, ducks the radio
GT_PARAMS="&start=free" node .claude/skills/run-goldtide/driver.mjs /tmp/gt '[{"eval":"@.claude/skills/run-goldtide/tests/voices.js"}]'
# challenge trailers: all 11 play every shot and restore the game; first-track auto-play, skip, wanted refusal, score
GT_PARAMS="&start=free" node .claude/skills/run-goldtide/driver.mjs /tmp/gt '[{"eval":"@.claude/skills/run-goldtide/tests/trailers.js"}]'
# story jobs: all 10 play from the Challenges app through the arrival scene to the debrief; XP once; cleanup (about 6 min)
GT_PARAMS="&start=free&who=marcus" node .claude/skills/run-goldtide/driver.mjs /tmp/gt '[{"eval":"@.claude/skills/run-goldtide/tests/autopilot.js"},{"eval":"@.claude/skills/run-goldtide/tests/story_jobs.js"}]'
# Al Qudra Airport: 7 parked planes, steal the jet (two stars), take off and climb, radar, stand refilled
GT_PARAMS="&start=free" node .claude/skills/run-goldtide/driver.mjs /tmp/gt '[{"eval":"@.claude/skills/run-goldtide/tests/airport.js"}]'
# record trailers to MP4 (about 10 min each with software rendering; ids or "all")
node .claude/skills/run-goldtide/record_trailer.mjs /tmp/gt-trailers jumps endurance
# night trailers (lights, concert, crown) look cleaner at low quality: mid adds a heavy window bloom
GT_Q=low node .claude/skills/run-goldtide/record_trailer.mjs /tmp/gt-trailers lights concert crown
# shooting: a traffic car's tire (flat, no fire, driver crashes and runs), bodywork until it explodes, people by gun
GT_PARAMS="&start=free" node .claude/skills/run-goldtide/driver.mjs /tmp/gt '[{"eval":"@.claude/skills/run-goldtide/tests/shooting.js"}]'
# named screens: set window.SCREEN to drive, drive2, downtown, beach, night, phone, phone_story, map, pause, help, shop, photo
GT_PARAMS="&start=free" node .claude/skills/run-goldtide/driver.mjs /tmp/gt '[{"eval":"window.SCREEN=\"night\""},{"eval":"@.claude/skills/run-goldtide/tests/screens.js","shot":"night"}]'
```

## Human path

`npx http-server -p 8765 .` from the repository root, then open `http://localhost:8765/goldtide/` (ES modules do
not load from `file://`). Add `?q=low|mid|high`, `?start=free`, `?fly` (free camera) as needed.

## Gotchas

- The autopilot must run in `game.uiSystems` (it does): gameplay systems pause while a menu or debrief is open.
- `input.consume(action)` keeps a press consumed until the key is released; UI layers that handle a key must consume
  it, or the gameplay layer sees it in the same tick (that is how a mission photo once also opened Photo Mode).
- Mission and place positions go through `world.reachable` (out of the water, onto a street when deep inside a
  city block, out of buildings) and docks through `world.quay`; piers and bridge decks over water count as ground
  (`world.standAt`).
- Dubai's main roads are about 900 m apart: anything that looks for a road near a random point needs a radius of a
  few hundred meters.
- The sky dome and terrain blocks follow the camera; a view built by moving `game.camera` directly needs a
  `goldtide.render()` (which runs a frame) before the picture is right.
- Hostile followers should use the `pursue` behaviour; `follow` teleports a friendly follower who falls 80 m behind.

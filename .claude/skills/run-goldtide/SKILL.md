---
name: run-goldtide
description: Run, screenshot, play-test or check GOLD TIDE (goldtide/index.html), the separate Three.js open-world crime game built from the GOLD TIDE design document (not the Amboola racing game, MTB or Villa Oliva). Use when asked to run GOLD TIDE, take screenshots of Solara or its menus, play its missions automatically, or check that a change to it works.
---

GOLD TIDE lives in `goldtide/`: `index.html` plus ES modules in `src/` and data in `data/` (no build step; Three.js
r169 from jsdelivr through an import map). It is separate from the racing game; never edit `index.html` at the
repository root for GOLD TIDE work. Read `goldtide/README.md` for the layout and `goldtide/docs/` for the decision
notes, the implementation log and known issues.

## Run and screenshot (agent path)

From the repository root:

```bash
node .claude/skills/run-goldtide/driver.mjs /tmp/gt-shots '[{"frames":30,"shot":"title"}]'
```

It serves the repository at `http://goldtide.test/`, loads three.js from a local `npm pack` copy (the sandbox proxy
breaks the CDN for Chromium), blocks Google Fonts, uses SwiftShader WebGL, and prints `loaded in N s`, one line per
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

Env: `GT_PARAMS="&start=new"` (extra query; `start=new|free|continue` skips the title screen), `GT_Q=low|mid|high`
(default low), `GT_VIEWPORT=1280x720`, `GT_MOBILE=1` (touch phone; use with `GT_VIEWPORT=844x390` or `390x844`),
`GT_LOG=1` (echo the page console), `GT_LIVE=1` (no `?test=1`: the page runs its own loop so real key and click
input works; frames are slow in SwiftShader, so expect a few simulated seconds per real minute).

Without `GT_LIVE`, the page loads with `?test=1`: its animation loop is paused and the driver calls
`goldtide.step(dt, n)` and `goldtide.render()`. A 1280×720 Low frame renders in 2–4 s.

## `window.goldtide` (debug handle)

`game` (everything: `game.player.char`, `game.vehicles`, `game.missions`, `game.wanted`, `game.world`, `game.hud`,
`game.phone`, `game.mapView`, `game.menus`, `game.activities`, `game.flow`, …), `THREE`, `step(dt, n)` (n ticks then one
frame), `render()`, `tp(x, z)` (teleport the player or their vehicle; x east, z south, metres), `time(h)`,
`weather(id)` (e.g. `weather.squall`). `game.step(1/60)` and `game.frame(dt)` are the raw loop pieces.

Useful places: Camila's walk-up `(-235, 95)`, downtown `(1450, 300)`, Ocean Avenue `(2450, 0)`, Amber Pier
`(3000, 1210)`, Westyard `(-1950, 1090)`, Pine Flat speedway `(-2200, -3150)`, the Keys `(3000, 4300)`.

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
- Hand-placed mission positions go through `world.snapOut`, which pushes them out of building footprints; piers and
  bridge decks over water count as ground (`world.standAt`).
- Hostile followers should use the `pursue` behaviour; `follow` teleports a friendly follower who falls 80 m behind.

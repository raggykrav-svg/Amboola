# ISLA FUEGO — Dinosaur Park · Volcano Island

A browser game for everyone, from kids to grown-ups: you are the new park ranger on Isla Fuego, a volcano island full
of funny dinosaurs and a very nervous park computer called FUEGO-9000. Drive the park's cars, walk, swim, dance with
dinosaurs, take their photos and play 15 challenges. Nobody gets hurt: when a dinosaur "gets" you, you see cartoon
stars and a funny message.

The island, the park and the cars come from the developer's Blender files: `island.blend` (the terrain, roads,
rivers, volcanoes and plants), `parks.blend` (the park buildings, fences, gates and markers), `world.blend` (everything
put together, the sun and sky, and the Rhino Truck and the Bubble Orb), `jeep_ranger.blend` and `suv_tour.blend`.

![The title screen](../media/islafuego-title.jpg)

## Play

- **Online:** [raggykrav-svg.github.io/Amboola/islafuego/](https://raggykrav-svg.github.io/Amboola/islafuego/).
- **On your computer:** browsers do not load ES modules from `file://`. Serve the repository root and open
  `/islafuego/`:

  ```bash
  npx http-server -p 8765 .
  ```

  Then open <http://localhost:8765/islafuego/>.
- **URL options:** `?q=low|medium|high` graphics preset (also in ⚙ Settings) · `?test=1` paused loop for automated tests.

Keyboard and mouse, a standard gamepad and touch screens all work. Your medals, eggs, photos and unlocks are saved
in the browser.

## What is in this build (0.4.1)

![Driving the valley, Rex's Lunch, the Dino Disco and BIG HEAD MODE](../media/islafuego-play.jpg)

- **The whole island from your Blender files:** about 4.2 × 4.2 km with three volcanoes (Monte Fuego with its lava
  flows, Sombra with its crater lake, and Viejo), two rivers, the lagoon, beaches, 47,000 plants and rocks, the roads
  and bridges, the tour rail, and the park: the ferry dock, the main gate, the Visitor Centre, the Control Room, the
  helipad, the Raptor Pen, the Predator Paddock and Herbivore Valley, with gates that open when you honk.
- **Four cars:** the Ranger Jeep (fast and bouncy), the Tour Car (press T and it drives the tour by itself), the
  Rhino Truck (heavy and unstoppable) and the Bubble Orb (a rolling glass ball that floats). Arcade physics: every
  wheel has its own spring and damper, so the cars bounce over bumps, fly off crests and land again; the handbrake
  drifts; turbo; a horn per car; doors that swing. Flip over and FUEGO-9000 flips you back.
- **Funny dinosaurs, each with a temper:** hat-stealing Compies, Raptors who play tag and can't resist dancing, Big
  Rex (do NOT pet Big Rex), proud Trikes who headbutt, sleepy Stegos, Tanky the Ankylosaurus who bonks cars with his
  tail club, Longnecks who sneeze on you and Pteros in the sky. Pet them, honk at them, dance with them (G) and they
  dance back.
- **15 challenges, 45 medals** (see below), with a talking cast: Chief Ranger Lola, Professor Bones and FUEGO-9000.
- **Glitches:** every now and then FUEGO-9000 glitches: moon gravity, big heads, a dino disco, size swap, left is
  right, 144p, rainbow cars, a bouncy castle island, slow-mo, no textures, a pocket-sized ranger, chicken sounds and a
  fish-eye lens. A glitch cube drops nearby: drive or walk into it to fix things. Every glitch also switches itself
  off, and safety nets put you and your car back if anything goes wrong (fell through the world, stuck, flipped,
  drowned the engine, drove into lava).
- **The island map** (M) with every challenge (click one to start it), the **minimap**, and the **photo camera** (P):
  zoom, snap, and every new kind of dinosaur fills a page of the **Dino Book**.
- **30 golden eggs** hidden around the island; **hats and paint jobs** to unlock in the Ranger Locker.
- **Sound and music made in code** (WebAudio): engines, horns, dinosaur voices, footsteps, the talk-box babble, the
  jingles and three little songs. No sound files.
- **Phones and tablets:** a joystick for the left thumb, look around with the right, and big buttons for the rest.

![The island map](../media/islafuego-map.jpg)

## Controls

| | Keyboard and mouse | Gamepad |
|---|---|---|
| Walk / drive | W A S D or the arrows | left stick, RT / LT gas and brake |
| Look around | mouse (click the game to lock it), wheel to zoom | right stick |
| Run / turbo | Shift | RB |
| Jump / handbrake | Space | Ⓐ |
| Get in and out, pet, grab, start a challenge | E | Ⓨ |
| Horn (opens gates) | H | Ⓑ |
| Dance / wave | G / Q | D-pad ⬅ |
| Camera view, lights | C, L | LB |
| Tour autopilot (Tour Car) | T | D-pad ➡ |
| Stuck? Get towed or flipped | hold R | hold Ⓧ |
| Map, photo camera, pause | M or Tab, P, Esc | Back, D-pad ⬇, Start |

## The challenges

Walk or drive into a glowing beacon, or pick one on the map or in the Challenges menu.

| | Challenge | What you do | 🥇 / 🥈 / 🥉 |
|---|---|---|---|
| 🛻 | Welcome Aboard | first day: jeep from the ferry dock to the park gate, honk it open | 1:02 / 1:25 / 2:50 |
| 🎩 | Hat Snatchers | on foot: catch the four Compies who ran off with the gift-shop hats, two of them behind the Visitor Centre | 0:40 / 1:10 / 2:30 |
| 🥚 | Runaway Eggs | collect 8 dino eggs in the valley before they hatch | 1:20 / 1:55 / 2:55 |
| 📸 | Photo Safari | photograph 4 different kinds of dinosaur | 1:10 / 1:50 / 3:40 |
| 🏁 | Lagoon Rally | checkpoints along the lagoon road | 0:38 / 0:46 / 1:10 |
| 🔮 | Beach Ball Blast | roll the Bubble Orb down the west beach road | 1:20 / 1:32 / 2:10 |
| 🌋 | Volcano Hill Climb | up the twisty road to the volcano lookout | 0:21 / 0:27 / 0:45 |
| 🚐 | Smooth Operator | the tour with four tourists: stop at the viewpoints, no bumps, no spilled coffee | 85 / 65 / 40 % happy |
| 🍔 | Rex's Lunch | Rhino Truck + giant burger up Big Rex's feeding hill, honk to drop it, then get out | 0:48 / 1:06 / 1:50 |
| 🎳 | Helipad Bowling | two rolls of the Bubble Orb at ten giant pins | 10 / 8 / 5 pins |
| 🚀 | Big Air Show | as much air time as you can in 60 s at the stunt park | 9 / 6 / 3 s |
| 🦖 | Raptor Tag | on foot: tag the four Raptors (they stop to dance, sneak up then) | 0:48 / 1:20 / 2:40 |
| 🪩 | Dino Disco | find the herd, hop out and dance; dinosaurs come over to dance with you | 7 / 5 / 3 dancers |
| 👾 | Glitch Storm | drive into 8 glitch cubes around the Visitor Centre while everything glitches | 1:35 / 2:10 / 3:10 |
| 🏆 | The Grand Tour | the whole 4 km tour loop, flat out | 2:25 / 2:55 / 4:20 |

The medal times were set with bots that play every challenge (see Tests below), so gold needs a good run and bronze
is there for everyone.

## How it is made

No build step: `index.html` loads the ES modules in `src/` and Three.js r169 from `vendor/` through an import map;
nothing comes from a CDN.

| file | what it does |
|---|---|
| `src/main.js` | boot, quality presets, the main loop, the `window.isla` debug handle |
| `src/game.js` | the ranger, the cars, getting in and out, the horn and gates, towing and the safety nets |
| `src/world.js` | the island from the Blender exports: terrain, roads, rivers, lava, the park, plants, sky; ground, water and collision queries |
| `src/player.js` | the ranger: built and animated in code; walks, runs, jumps, swims |
| `src/vehicles.js` | the four cars and their physics, the autopilot used by the Tour Car and the bots |
| `src/dinos.js`, `src/dinobuild.js` | the dinosaurs' brains (tempers, herds, fences) and their bodies (one skinned mesh each, made in code) |
| `src/challenges.js`, `src/props.js` | the 15 challenges, beacons, eggs, rings, bowling pins, ramps, the burger |
| `src/glitch.js` | FUEGO-9000's glitches and the glitch cubes |
| `src/menus.js`, `src/ui.js` | title, menus, results, the map and minimap, photo mode, the Dino Book, HUD, toasts, touch buttons |
| `src/camera.js`, `src/input.js`, `src/audio.js`, `src/fx.js`, `src/progress.js` | camera, controls, sound, particles, saved progress |

`assets/` holds what the Blender scripts in `tools/` export: the terrain as a height grid (`terrain.bin`), the roads,
rivers and volcano as Draco GLBs, the plants (`veg.glb` + `veg.bin`, one entry per plant), the park (`parks.glb` and
its colliders and markers in `parks.json`), the four cars, and the sun, sky and car spots from `world.blend`. Game
(x, y, z) = Blender (x, z, -y): north is -z.

### Updating from Blender

Blender 4.2 or newer, run in the background:

```bash
blender -b --disable-autoexec island.blend --python islafuego/tools/export_island.py -- islafuego/assets/island
```

```bash
blender -b --disable-autoexec parks.blend --python islafuego/tools/export_parks.py -- islafuego/assets/parks
```

```bash
blender -b --disable-autoexec world.blend --python islafuego/tools/export_world.py -- islafuego/assets/world
```

```bash
blender -b --disable-autoexec jeep_ranger.blend --python islafuego/tools/export_vehicle.py -- islafuego/assets/vehicles/jeep_ranger.glb
```

The Tour Car is the same with `suv_tour.blend`; the Rhino Truck and the Bubble Orb come out of `world.blend` with their
rig name as the last argument (`… -- islafuego/assets/vehicles/truck_armored.glb RIG_truck_armored_A`, and
`orb_ride.glb RIG_orb_ride_A`). The game finds things by their Blender names
(`ROAD_*`, `WATER_*`, `TERRAIN_*`, `SCATTER_*`, `COL_*`, `GATE_*`, `SPAWN_*`, `MARK_*`, `SEAT_*`, `WHEEL_*`, …), so keep
those when you edit the files.

## Tests

`.claude/skills/run-islafuego/` has a headless driver (Playwright + SwiftShader) that loads the game, runs scripted
steps and takes screenshots, and `bots.js`, which plays all 15 challenges by itself. See its `SKILL.md`.

## Changes

- **0.4.1** The Visitor Centre's glass hall and its fountain collide along their real six-sided outlines (their boxes
  made invisible walls and left only a 1 m slit beside each wing), the entrance canopy's columns are solid, the hat
  thieves hide at the four corners of the Visitor Centre instead of spawning inside the hall, and fleeing dinosaurs
  no longer run into walls. The test bots run around buildings and play all of Hat Snatchers.
- **0.4.0** Rex's Lunch can be finished (the feeding crane stands in a steep river pool no truck could climb: the
  drop spot is now on dry ground beside it), the rivers are drawn from both sides (parts were invisible), dinosaurs come
  over to the Dino Disco, photos count the dinosaur in the middle of the picture, a quick Retry no longer shuts the
  paddock gate in your face, flipped cars settle and hop back onto their wheels instead of being launched into the
  sky, a safety net for impossible speeds, low ledges like the helipad edge can be driven onto, gentler stunt-ramp
  rails, a fairer tutorial, Raptor Tag and tour-braking tuning, and medal times set from bot runs.
- **0.3.0** Menus, the island map, photo mode with the Dino Book, sound and music.
- **0.2.0** 15 challenges, golden eggs, the FUEGO-9000 glitches, playable online.
- **0.1.0** The volcano island, the park, four drivable cars and the dinosaurs.

# Design decisions

Short notes on the choices that shaped this build, and why. The design document is engine-agnostic (section 1.3);
these are the places where the browser build had to choose.

## 1. The browser and Three.js instead of Godot

The document's default engine is Godot 4. This repository is a set of browser games published on GitHub Pages, so
GOLD TIDE is built the same way: plain ES modules, Three.js r169 from a CDN, no install and no build step. The
document's vocabulary maps like this:

| Document | Here |
|---|---|
| scene | a module that builds meshes into the Three.js scene (`src/world/*.js`) |
| resource / data asset | a JavaScript data module (`data/**/*.js`) |
| signal | an `EventBus` event (`src/core/events.js`) |
| autoload service | an object on the `game` instance (`game.time`, `game.wanted`, `game.missions` …) |

`src/systems.js` installs every service in simulation order, so the order is written in one place.

## 2. The design document stays the source of truth

`tools/import_design_doc.py` parses the catalogs in the document (vehicles, weapons, regions, districts, landmarks,
interiors, weather, fauna, factions, characters, activities, random events, radio stations, the 68-mission story
index) into `data/catalog/*.js`, and derives the numbers the code needs (top speed, mass, grip, damage, rate of
fire, magazine). Changing the document and re-running the tool updates the game; hand-written tuning lives
separately in `data/tunables/`.

## 3. Everything is made in code

There are no downloaded models, textures or recordings. Terrain comes from coastline polygons and distance fields,
buildings from kit rules per district, facades and signs from canvas drawings (with invented brands), vehicles from
parts per body style, and people from instanced primitive puppets with a shared animation rig. The whole game is
about 2 MB, loads in a few seconds and has no licensing questions. The cost is a stylized, blocky look.

## 4. Fixed-step simulation

Gameplay runs at a fixed 1/60 s step with render interpolation (`src/main.js`), and every random choice comes from
a named, seeded stream (`src/core/rng.js`). The same inputs give the same results, which is what lets the headless
autopilot replay missions. `?test=1` stops the page's own loop so tests can step it.

## 5. Missions are data

Each mission in `data/missions/act1.js` is a list of steps with labels, choices, branches, timers, fail conditions,
checkpoints and rewards; `src/missions/missions.js` and `steps.js` run them. One engine serves every mission, the
same steps build the street races, and a retry from a checkpoint replays exactly the setup steps that ran before it
(spawns, orders, flags) rather than guessing.

Hand-placed mission coordinates are pushed out of building footprints at run time (`world.snapOut`), so moving a
building does not strand a mission target inside a wall.

## 6. Sound: ElevenLabs recordings plus synthesis

Footsteps, car and motorbike engines, tyre screech, police sirens, city traffic and crowd chatter are sounds made for
the game with ElevenLabs sound effects (`assets/audio`, 1.6 MB, listed in its README), mixed live by the game: engine
loops are crossfaded and pitched by rpm, sirens get a Doppler shift, the crowd grows with the number of people near
you. Gunfire, explosions, impacts, weather, waves, insects, gulls and UI blips are still WebAudio graphs, and every
recorded sound falls back to its synthesized version if its file has not loaded. Radio music is generated live from
each station's style (tempo, scale, chords, drum pattern, instruments); the track titles are labeled placeholders a
developer can replace with licensed or original recordings. DJ lines are shown as subtitles and can be spoken by the
device's speech voice (a setting).

Characters' lines are recorded voices (`assets/voice`, 123 clips, 5.1 MB), not the device's speech voice: 20
ElevenLabs voices cast by character (the two leads, Rooker, Inez, July and the other regulars each get their own;
minor speakers share one with somebody they never meet). A clip is found by speaker plus the exact line text, so a
changed line simply goes silent until it is recorded again, and it plays the same in the conversation box and in
subtitles. Text messages, the player's own lines, objectives and TV, radio and audio-tour chatter stay unvoiced: they
are read, not heard, and recording them would have spent most of the remaining voice budget on background lines.

Challenge trailers are shot in the running game rather than pre-rendered video: they cost nothing to download,
show the city as it looks on the player's own device, and stay true when the world changes. The same frames are
recorded to MP4 for sharing. Their music is generated from each trailer's cut list, so the hits land on the cuts
without any recorded audio (and without spending the ElevenLabs budget).

## 7. Money is whole dollars

Cash on hand plus a stash at safehouses (document 6.8): a death or arrest costs a bill taken from cash first, never a
whole fortune. All amounts are integers.

## 8. Readability over realism at night

A soft fill light follows the current lead after dark, and night ambient light is lifted, so the character stays
visible away from street lamps. Street-lamp pools are decals, not lights, to keep the light count low.

## 9. Touch screens get their own layout

On touch devices the minimap moves to the top left, a move stick sits bottom left and action buttons form a grid
bottom right (three columns on narrow screens), with small Map and Menu buttons under the minimap.

## 10. Dubai from the developer's Blender file

The developer supplied a Blender model of Dubai and asked for the game to take place there instead of Solara.
Rather than rebuild the game around a new map by hand, the file drives everything:

- **What is drawn** is the file: buildings, landmarks and the metro, joined per 1 km chunk and material, Draco
  compressed (2.5 MB). Palms are instanced. Low-rise chunks are culled by distance; chunks with towers over 150 m stay
  so the skyline is always there.
- **What is solid** comes from the file too: one oriented box per building (low-rise blocks are split into their
  loose parts), metro piers, the landmarks' parts (so cars pass under the Dubai Frame's bridge).
- **Where you can drive** is the game's own road network, laid along centerlines rebuilt from the file's road
  quads, so traffic, lanes, signals, GPS and races work unchanged. A few links the file leaves out are added (the
  Palm crescent, the Burj Al Arab causeway, desert roads to the Autodrome and two airfields).
- **The ground** is rasterized from the file's land and water outlines: the Gulf shore, the Palm, the canal, the
  Marina and the Burj lake. Dubai is flat; the desert rolls into dunes.
- **The story** keeps its ids and data. Each Solara region maps onto a Dubai area that plays the same part, and every
  position is then made reachable. This kept all 18 Act 1 missions, the activities and the saves working, at the cost
  of dialogue that still mentions Solara names.

## 11. Three Blender vehicles for every car, police car and bike

The developer supplied a hypercar, a police car and a MotoGP bike from Blender and asked for them to replace every
car, police car and bike in the city. The catalog keeps its 95 entries (missions, saves, shops and agencies name
them by id), and `userSpecId` in `src/vehicles/user_vehicles.js` turns each road vehicle into one of the three when it
spawns: cars into the hypercar, cars in a police livery into the police car, motorcycles and bicycles into the bike.
Boats, helicopters and planes are unchanged. The three get their own handling numbers.

- **Looks:** each vehicle is a level of detail pair (about 30,000 triangles near the camera, 5,000 from 38 m). The
  paint texture is recolored in the shader per vehicle, so traffic is not one color and the respray garage works.
  Lights reuse the game's shared head, tail and siren materials, so night driving and sirens work as before.
- **Draw calls:** glTF splits a part into one mesh per material, and every mesh is drawn again for shadows. At load
  each body and wheel is merged into one mesh per kept material (paint, textures, glass, lights) plus one mesh for
  all the plain materials, whose color, metalness and roughness move into vertex attributes. A hypercar went from
  56 draws to 17 up close and from 24 to 7 far away; Dubai traffic is back to 220–260 draws on Low.
- **Seats** are measured in each cabin (hip height, position, roof height). The game's people are stylized and tall
  for a 1.1 m high hypercar, so a seated person reclines and, if the head would still reach the roof, is drawn a
  little smaller (about 80 % in the hypercar, 90 % in the police car). The story was written for four-seat cars, so
  the hypercar keeps four seats: two in view, and riders past that (an escort while the partner rides along, a taxi
  fare) ride out of sight rather than being left on the curb. The bike's second rider sits on its tail.
- **No hops:** cars used to follow any walkable surface up to 1.3 m above them, so they jumped onto low walls,
  blocks and steps. Their wheels now follow only the terrain and the road surfaces (curbs, ramps, bridge decks);
  everything else is an obstacle to drive around. People no longer step up onto a stopped vehicle's roof, and a jump
  never lands them on top of a car or bike.

## 12. Story jobs open with an arrival scene, in the running world

The story jobs were asked for as "you arrive, and a trailer shows you getting out of the car and looking at the bad
guy". The scene is played live in the city, not pre-rendered: the player's own car and lead, the real place and
time of day, and the target who then runs, drives or fights in the same spot, so there is no cut between the scene
and play. It starts when you drive close (26 m), so it plays wherever you come from. The lead is walked by a
scripted input rather than teleported, and the target walks up to meet them so both are in the frame. The jobs reuse
the mission engine, so their mechanics (chase, tail, fight, escort, choice) and the test autopilot come for free;
they are flagged `challenge` so the story map and Act 1 counts ignore them.

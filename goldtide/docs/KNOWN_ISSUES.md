# Known issues

What is missing or rough in build 0.3.0 (2026-12-02). Fixed items move to the bottom with the date and commit.

## Not built yet

- **Acts 2, 3, 4 and the epilogue** (50 of the 68 story missions). The phone's Story app lists them from the design
  document and marks them "not built yet". The heist planner (design phase 14) is not built.
- **Walk-in interiors.** Shops, clinics, safehouses and mission interiors are doorways with menus and prompts, and
  mission scenes that the design places indoors happen at the door or in the street.
- **Weather is one state for the whole map.** The design asks for regional forecasts (a storm on the ridge while the
  Keys are still gold).
- **Cinematics** are camera shots with subtitles, not animated scenes. There is no voice acting; only the radio can
  speak, through the device's speech voice.
- **About 15 of the 41 activities in the design catalog are built** (listed in the README). Not built yet: the
  sports (basketball, golf, tennis, volleyball, surfing), hunting, diving, player businesses, burglary, bounties,
  fight nights, shooting ranges, boat races, airboat trials, flight challenges, heavy haul, impound recovery jobs,
  sky jumps, karaoke and club minigames, the Bloom social app, scattered records, the Pine Flat Derby and calendar
  events.

- **Dubai (from the Blender file):** the file's textures were not included (they live in folders next to the
  .blend), so buildings use flat colors by material name plus a generated window grid. Road surfaces are the game's
  own, laid along the centerlines rebuilt from the file's roads, so they can differ slightly from the file's road
  meshes. Interchanges on Sheikh Zayed Road are level crossings with traffic lights. Each low-rise block is many
  small collision boxes; some gaps between them are walkable alleys and some are not.
- **One car, one police car, one bike:** every car is the hypercar (in many colors), so vans, trucks, buses and
  taxis from the story are hypercars too, and a mission that hands you a pickup or a box truck hands you a hypercar.
  Police SUVs, motorcycle officers and the SWAT truck are the police car. The hypercar shows two people; a third or
  fourth rider (an escort while your partner rides along, a taxi fare) still gets in but rides out of sight. A second
  rider on the bike sits on its tail. Boats, helicopters and planes are still the simple built-in models.
- **Seated people are scaled down a little** in the hypercar (to about 80 %) and the police car (about 90 %) so their
  heads stay under the roof; the game's people are tall for a 1.1 m high car. Hands do not hold the steering wheel.
- **Mission dialogue still names Solara places** (Little Cartagena, Westyard, the Saffron Span…); the places
  themselves now sit on their Dubai stand-ins (see the README).

## Rough edges

- People, boats, helicopters and planes are made of simple shapes; next to the Blender cars they look stylized.
- Performance has only been measured in software rendering (the test machine has no GPU): about 0.6–1.2 ms of
  simulation per tick and 220–340 draw calls in Dubai on the Low preset (with traffic and a police chase). Each
  detailed vehicle is about 30,000 triangles, so a busy street is about 500,000 triangles. Real frame rates on phones
  are unmeasured.
- Vehicle handling is arcade; planes and helicopters are simplified.
- Some mission characters spawn close to a wall and are pushed out on their first step.
- Radio music is generated placeholder music, by design (see DESIGN_DECISIONS.md, section 6).
- Pedestrian and traffic density is modest so phones can keep up.

## Fixed

- 2026-12-02 (`9e41504`): a mission `branch` step jumped to its target even when its condition was false.
- 2026-12-02 (`9e41504`): retrying from a checkpoint skipped the setup steps it should replay.
- 2026-12-02 (`9e41504`): a consumed key press fired again while the key was held (Esc could reopen the pause menu).
- 2026-12-02 (`59163b2`): mission targets inside buildings, dock points in open water, pursuers that teleported back
  so they could never be lost, and a mission photo that also opened Photo Mode.
- 2026-12-02 (`0a11261`): throwing your last grenade after buying a melee weapon left an empty item in hand and
  crashed; pepper fog and the extinguisher could not fire; loading a save dropped the melee weapon.
- 2026-12-02 (`27e9be0`): on the Mid and High presets most of the screen could go black near the horizon. Terrain skirts had
  zero-length normals (two-sided triangles cancel out), which became NaN pixels that the bloom pass spread. Stars
  below the horizon could also divide by zero.
- 2026-12-02 (Dubai): the sky dome stayed at the map's center, so the sky went black more than 9 km away; it now
  follows the camera. Terrain was drawn in 745 small tiles; it is now drawn in 512 m blocks with fog culling.
- 2026-12-02 (vehicles): cars hopped onto low walls, blocks and steps, and people could stand on a stopped car's
  roof or land on one from a jump. Drivers' heads stuck out through the roof of the new hypercar and police car.
  Far-away hypercars showed the model's own green instead of their color, and the respray garage tinted the glass.
- 2026-12-03 (loading): the game loaded three.js and its model decoder from a CDN (jsdelivr); where that was slow
  or blocked the page sat on "Waking up the coast…" forever. Both now ship with the game (`vendor/three/`), and the
  loading screen names the problem (old browser, no WebGL, a failed download) with a Reload button.

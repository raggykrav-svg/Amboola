# Known issues

What is missing or rough in build 0.1.0 (2026-12-02). Fixed items move to the bottom with the date and commit.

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
- **Mission dialogue still names Solara places** (Little Cartagena, Westyard, the Saffron Span…); the places
  themselves now sit on their Dubai stand-ins (see the README).

## Rough edges

- People and vehicles are made of simple shapes; the look is stylized, not realistic.
- Performance has only been measured in software rendering (the test machine has no GPU): about 0.6–1.2 ms of
  simulation per tick and 220–340 draw calls in Dubai on the Low preset. Real frame rates on phones are unmeasured.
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

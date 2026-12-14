# GOLD TIDE — A Dubai Story

An open-world crime action game that runs in the browser, set in **Dubai**. The city comes from the developer's
Blender model (`dubai_city.blend`); the game is built from the GOLD TIDE master design document
([`docs/GOLD_TIDE_master_prompt.md`](docs/GOLD_TIDE_master_prompt.md)): two leads, Camila "Cami" Ortega and Wade
Harlan, get pulled into the hunt for a hard drive called the Tide Ledger.

The story was first written for an invented city called Solara; its places now sit on matching parts of Dubai
(see below). The people, companies, brands, radio stations and music are invented.

## Play

- **Online:** [raggykrav-svg.github.io/Amboola/goldtide/](https://raggykrav-svg.github.io/Amboola/goldtide/).
- **On your computer:** the game uses ES modules, which browsers do not load from `file://`. Serve the repository root and open `/goldtide/`:

  ```bash
  npx http-server -p 8765 .
  ```

  Then open <http://localhost:8765/goldtide/>.
- **URL options:** `?q=low|mid|high` graphics preset · `?start=new|free` skip the title screen · `?seed=N` world seed ·
  `?fly` free camera · `?test=1` paused loop for automated tests.

Keyboard and mouse, a standard gamepad, and touch screens all work. Pick **Low** graphics in Settings on older
laptops and phones.

## What is in this build (0.9.1)

- **Dubai, from your Blender file:** about 18 × 8.5 km of city between the Gulf and the desert — the Burj Khalifa
  and Downtown, the Dubai Mall and the lake, Business Bay and its canal, Sheikh Zayed Road with its towers and the
  metro, DIFC and the Museum of the Future, Zabeel and the Dubai Frame, Al Quoz, Jumeirah and its beaches, the Burj
  Al Arab and Jumeirah Beach Hotel, Media City, the Marina with the Cayan Tower, Palm Jumeirah and Atlantis — plus
  the Al Qudra desert with the Autodrome. Burj Khalifa Road runs from the desert road straight up onto Downtown's
  plaza at the foot of the tower, and cars drive onto the plaza from any side. 24 districts, about 40 named roads, 1,700 palms, lit windows at night, a tide,
  and 16 weather states.
- **Two leads** with their own homes, skills and money; switch between them after mission 3. The other one becomes
  your partner: follow, wait, meet at the pin, get in the car, and revive when downed.
- **Your three Blender vehicles:** every car on the road, at the dealers and in the missions is the hypercar
  (`hypercar.blend`, each one in its own color), every police car is the police car (`police_car.blend`), and every
  motorcycle and bicycle is the MotoGP bike, the Axira RX1 (`motogp.blend`). Boats (14), helicopters (6) and planes
  (4) still come from the design catalog. Cars stay on the ground (no hops over curbs or obstacles), and people cannot
  climb or jump onto cars and bikes. Traffic obeys signals; owned cars are delivered by the garage app.
- **Choose who you are:** New Game and Free Roam open a "Who are you?" screen with a picture of each of your seven
  characters; the one you pick is the body you play in (it follows whichever lead the story gives you, Camila or
  Wade; the other lead keeps their own look as your partner). **Continue** picks up where you left off: the game
  saves the moment it starts, every 90 seconds (also during missions; an unfinished mission waits at its start
  marker), and whenever you close or leave the tab.
- **Your seven Blender characters are the people of the city:** Valentina, Marcus, Danny, Salvatore, Rosa, Zoe and Erik walk
  the streets, drive the traffic, ride the motorbikes (about one vehicle in six), run the market stalls and cower,
  run or fall when shooting starts. The police, the story characters and the people in challenges and street
  events are drawn as them too (each character always gets the same one of the seven); only animals are not.
- **Doors on every building, and rooms behind them:** walk up to any door and press the prompt to go in. Each
  building is a hotel (marble lobby, reception, sofas, a chandelier; book a room to sleep and heal), a restaurant
  (tables of people eating, a waiter, a chef at the pass; order from its menu) or someone's home (living room with the
  TV on, kitchen, bedroom, and the people who live there). The same door always opens onto the same place.
- **Al Qudra Airport:** the desert runway now has an airport: a terminal with a glass front and the airport's
  name, a control tower, three hangars, an apron with taxi lines, runway lights and seven parked planes (three
  business jets, a tour plane, two light planes and a stunt biplane, ✈ on the map at the end of Airfield Road). Any of
  them can be stolen: get in, line up on the runway and take off (hold sprint for throttle, W/S to climb or dive,
  A/D to bank). Stealing one sets off the alarm (two stars), and the airport radar keeps the police on the plane
  for 40 seconds. The stand gets a new plane once you are gone. Jets now have a proper jet body and more thrust.
- **Ten story jobs (#51–#60):** short stories in the phone's Challenges app, each with its own place, villain and
  ending: a bag thief in the fruit souk, a getaway driver in Business Bay, a protection racket in Al Quoz, a fake
  taxi at the Dubai Mall, a kidnapped chef at Jebel Ali, a midnight street-racing grudge at the Autodrome, a stolen
  valet supercar at Atlantis, smugglers at Port Rashid at dawn, a blackmailing photographer at sunset and a
  hit-and-run driver. You drive to the place, and an arrival scene plays: letterbox and title card, the car pulls up,
  your lead gets out and walks toward the bad guy, who turns, walks up and talks; a close-up of their reaction, and
  then you play the job (a foot chase, a car chase, a fight, a tail, an escort, a choice). Space skips the scene.
  Each job pays cash and challenge XP (XP once; finished jobs can be replayed). The new lines are subtitled but not
  voiced yet.
- **A trailer for every long challenge:** the first time you track one of the 11 long challenges (#40–#50), a 15–20 s
  cinematic plays in the game itself: camera shots of its real places at its own time of day (the street-light tour
  and the roof concert at night, the fishing job at sunrise), a stunt car taking the ramp, the banner plane on the
  airstrip, the lost van behind its padlock, captions, letterbox bars, an original score and a title card with the
  reward. Space, Enter or a click skips it, and the **▶ Trailer** button in the Challenges app replays it any time
  (not during a mission or while wanted). Each trailer is also recorded to an MP4 to share
  (`.claude/skills/run-goldtide/record_trailer.mjs`).
- **Characters speak:** every story and challenge line spoken by a character is voiced (123 lines, made with
  ElevenLabs), each character with their own voice. The subtitle stays up until they finish, the radio and the street
  go quieter while they talk, and phone calls and voicemails sound like a phone. Objectives, text messages and TV or
  radio chatter stay text only.
- **Real sounds made with ElevenLabs:** footsteps on pavement and on sand (a different step each time), a V8 car
  engine that rises from idle to a high-revs roar with your speed, the motorbike engine, tyre screech when you skid,
  police sirens (a wail, and a fast yelp when the car is close, with a Doppler shift as it passes), city traffic, and
  crowd chatter in Arabic and English that gets louder the more people are around you (a second crowd joins on a
  packed street, and busy restaurants are full of voices).
- **Speed limits:** every road has a posted limit in km/h (streets and desert tracks 50, city roads 60, the desert
  road 90, highways 110). Round red-and-white signs stand on the right just past every junction and again every
  400 m, and a sign beside the speedometer shows the limit of the road you are on and the speed the police stop you
  at: 20 km/h over the limit. It turns amber when you are over the limit and flashes red when a patrol that sees you
  would pull you over. The speedometer now shows km/h (mph is in Settings).
- **Sandline, the phone's driving app** (an original app made for the game): a live map with your route and the
  police: police cars and officers around you right now, plus patrols and speed traps reported by other drivers all
  over the city (with who reported them and how long ago). The app shows how many reports are on your route, lets
  you report police yourself (points when there really is police nearby) and, with alerts on, warns you on the HUD
  ("Police patrol ahead, 300 m") and shows police badges on the minimap. Reports are real: drive up to one and the
  patrol car is there, so speeding past it can still get you pulled over.
- **Inside the Burj Khalifa:** the entrance is on the tower's podium at the end of Burj Khalifa Road. The lobby has
  wood and stone walls, a pool with 196 brass cymbals on stems, the tower drawn in gold on the feature wall, and the
  elevators to At the Top. Ride up to the At.mosphere restaurant (level 122, 442 m), At the Top (level 124, 452 m,
  with telescopes) or At the Top SKY (level 148, 555 m, a lounge with refreshments). Each floor has the tower's own
  outline and floor-to-ceiling glass, and the real city lies below.
- **57 weapons**: melee, pistols, shotguns, rifles, bows, less-lethal tools, grenades and Molotovs (two set-piece
  weapons only appear in missions).
- **Wanted levels** with ten agencies (city police, sheriff, troopers, port, coast, rangers, campus, plant security,
  Palladium Ward, airport). Witnesses report crimes after a moment; break line of sight and leave the search circle
  to lose them, respray the car, or talk down a traffic stop.
- **The story so far: all 18 Act 1 missions**, from *Guava and Debt* to *July Is a Month*, with branching choices,
  stealth, tails, chases, escorts, races, photos and fights, checkpoints, fail reasons and a debrief. Acts 2 to 4 are
  listed in the phone's Story app with their design summaries and marked as not built yet.
- **Long challenges #40–#50** in the phone's Challenges app, with XP and levels (a level every 2,500 XP), a **Track**
  button that puts the next step on the HUD and the map, and rewards: cash, outfits, a juice stall, the Lost Van, an
  AMBOOLA endurance livery, a wanted cool-down perk and the **AMBOOLA Monarch**. Solara Bay places are played by
  Dubai areas (Midtown → DIFC, Palmetto Flats → Al Quoz, Neon Pier → the JBR jetty, Coral Ridge → Al Barsha, The
  Mangroves → Dubai Marina, Sunset Keys → Palm Jumeirah, Old Harbor → Port Rashid):
  #40 Hundred Clean Jumps · #41 Palmetto Loan · #42 Sky Banner (a plane towing an AMBOOLA banner round Downtown twice)
  · #43 Street Light Tour (30 lamp boxes, at night) · #44 Old Harbor Fishing Job (pier and boat fishing, the fish
  market, a king fish) · #45 City Story: The Lost Van (5 parts and a chase) · #46 AMBOOLA Endurance (50 km) ·
  #47 Roof Concert (speakers up the stairs, a generator, police to talk down) · #48 Wanted Poster Clean-Up (12 posters
  with your face, then the print shop) · #49 Triple Property (three new homes you can buy) · #50 Solara Crown.
  The hypercar is now the **AMBOOLA Hypercar**.
- **Things to do:** Night Line street races (8 Dubai routes, including the Goldshore Grand Prix by day and the Neon
  Night Circuit; most at night), Autodrome legal races, 10 desert stunt jumps, taxi
  shifts, courier jobs, fishing at 5 jetties and quays, 24 cats to find, 40 Tide Tokens, postcards of 31 Dubai sights from photo mode, and
  random world events (a mugging, a breakdown, a lost dog, a gator in a pool, the Rooster Mayor, a street performer…).
- **Places:** safehouses (sleep, save, stash cash), clinics, police lobbies (pay a fine), food, guns, clothes, car
  dealers, respray garages, City Impound, Sunloft stores (shop or rob), seven Red Line metro stops, a water taxi
  from Jumeirah to Atlantis, boat rentals at the Marina and the canal, and helicopter charters (one at the Burj Al Arab).
- **The phone:** messages, contacts, story, evidence board, challenges, map, weather and tide, wallet, garage,
  property, Night Line, radio, camera.
- **15 radio stations** whose music is generated live in the browser in each station's style, with DJ breaks, ads and
  news interruptions during chases and storms.
- **Street markets:** six outdoor markets beside the road (two in Al Quoz near where the story starts, Meydan,
  the Boulevard, the Financial Centre and Sports City), marked M on the map. The fruit stalls sell fruit that heals;
  the gun stall sells everything from a pocket pistol to a sniper rifle at half the shop price. The stronger the gun,
  the fewer shots a person takes: the weakest pistol needs about seven body shots, a shotgun two, a sniper rifle one.
- **Shooting vehicles:** bodywork damage sets a car on fire and it explodes a few seconds later (about 16 pistol
  shots; more shots into a burning car blow it sooner). A shot to a tire flattens it instead: no fire, no explosion,
  but the driver loses control, swerves toward the flat side, crashes or stops, and runs. A flat tire on your own car
  pulls to one side and throws sparks; a respray fixes it.
- **Driving:** cars and bikes stay on the road over crests and dips like an arcade racer; only the stunt ramps
  launch them.
 when you reach someone in a mission, everything they say stays on screen in a box, and the game
  waits until you press Space, Enter or E (or click). After that, the map opens on the next place to go, with
  the route and the distance.
- **Accessibility:** subtitles on by default with speaker names and sizes, colorblind palettes, high contrast, reduced
  flashing, aim assist levels, remappable keys, hold times, no timed dialogue choices, and difficulty for wanted
  levels and combat.
- **Saves:** autosave plus 10 slots in the browser.

## Controls

| | Keyboard and mouse | Gamepad |
|---|---|---|
| Move / drive | W A S D | left stick, triggers for gas and brake |
| Look / aim / fire | mouse · right button · left button | right stick · LT · RT |
| Sprint · jump · crouch | Shift · Space · C | L3 · A · B |
| Interact · get in or out | E · F | D-pad right · Y |
| Reload · throw · next weapon | R · G · wheel or 1–6 | X · RB · LB |
| Handbrake · horn · siren · camera | Space · H · N · V | A · L3 · — · R3 |
| Radio | , and . (/ off) | D-pad left / right |
| Phone · map · pause | P · M · Esc | D-pad up · View · Menu |
| Partner order · switch lead | X · Z | D-pad down · D-pad left |
| Photo mode | K | — |

Touch screens get a move stick, drag-to-look, and buttons that change between walking and driving.

## How the code is organized

No build step: `index.html` loads Three.js r169 from a CDN through an import map, then `src/main.js`.

| Folder | What lives there |
|---|---|
| `src/core/` | events, fixed 60 Hz clock and time of day, seeded random streams, settings, input actions, saves, spatial grids, interactions, strings |
| `src/world/` | terrain from the coastline, the road graph and its meshes, the Dubai city loader (`dubai_city.js`), the Solara-to-Dubai map (`solara_to_dubai.js`), sky, water and tide, weather, particles, pathfinding |
| `src/actors/` | the human model, characters, the player, camera, pedestrians, combat AI, the partner |
| `src/vehicles/` | vehicle physics (cars, bikes, boats, helicopters, planes), models, traffic |
| `src/combat/`, `src/wanted/` | weapons and damage; the wanted service and police |
| `src/missions/` | the mission service and its step types, markers, story flags |
| `src/activities/`, `src/economy/`, `src/game/` | side content, money, places and shops, game flow, discovery, stats, garage, photo mode |
| `src/ui/`, `src/audio/` | HUD, menus, map and GPS, phone, dialogue, touch controls; sound (ElevenLabs recordings in `assets/audio`, character voices in `assets/voice`, plus synthesis) and the radio |
| `vendor/three/` | three.js r169, the add-ons the game uses and the Draco decoder, served with the game so nothing loads from a CDN |
| `data/catalog/` | catalogs generated from the design document by `tools/import_design_doc.py` |
| `assets/dubai/`, `data/world/dubai_data.js` | the Dubai city, made from the Blender file by `tools/export_dubai_blend.py` and `tools/import_dubai.py` |
| `assets/vehicles/`, `src/vehicles/user_vehicles.js` | the hypercar, police car and MotoGP bike, made from the Blender files by `tools/export_vehicles_blend.py` |
| `assets/characters/`, `src/actors/user_humans.js` | the seven people of the city, made from the Blender files by `tools/export_character_blend.py`, animated by turning bones |
| `data/missions/`, `data/world/`, `data/tunables/`, `data/localization/` | Act 1 missions as data, the Dubai layout (`layout.js`; `layout_solara.js` is the story's original map), tuning numbers, English strings |

Missions are data: each one is a list of steps (`goto`, `talk`, `choice`, `chase`, `tail`, `race`, `photo`, `fight`,
`escort`, `stealth_begin`, …) that `src/missions/missions.js` runs. See `docs/DESIGN_DECISIONS.md` for why things are
built the way they are, `docs/IMPLEMENTATION_LOG.md` for what each phase added and how it was checked, and
`docs/KNOWN_ISSUES.md` for what is missing or rough.

## Testing

`node .claude/skills/run-goldtide/driver.mjs <outDir> '<steps>'` (from the repository root) loads the game in headless
Chromium, runs JavaScript in the page and saves screenshots. Its folder also has the mission autopilot, which plays all
18 Act 1 missions end to end, and checks for mission positions and free-roam activities. See
`.claude/skills/run-goldtide/SKILL.md`.

## Updating the city from Blender

```bash
blender -b dubai_city.blend --python goldtide/tools/export_dubai_blend.py -- /tmp/dubai
python3 goldtide/tools/import_dubai.py /tmp/dubai
```

The first command (Blender 4.2 or newer) writes the city model in 1 km chunks with Draco compression, the palms,
the collision boxes (one per building), road centerlines rebuilt from the road surface, and the land and water
outlines. The second turns them into `assets/dubai/` and `data/world/dubai_data.js`, names the roads and lists the
sights. Materials are matched by name in `src/world/dubai_city.js` (`LOOKS`), because the file's textures live in
folders that are not part of the game.

## Updating the vehicles from Blender

```bash
blender -b hypercar.blend --python goldtide/tools/export_vehicles_blend.py -- goldtide/assets/vehicles/hypercar.glb high 1024
blender -b hypercar.blend --python goldtide/tools/export_vehicles_blend.py -- goldtide/assets/vehicles/hypercar_low.glb low
```

Run it for each file (`police_car.blend` → `police`, `motogp.blend` → `motogp`; the police car and the bike used 2048
for the detailed textures). The script keeps the wheels as separate objects named `Wheel_FL`, `Wheel_FR`, `Wheel_RL`,
`Wheel_RR` (or `Wheel_Front`, `Wheel_Rear`) so they can turn, joins the rest into one body, merges look-alike dark and
metal materials, decimates to about 30,000 triangles (detailed) or 5,000 (far away) and turns the model to face the
game's forward. In the game (`src/vehicles/user_vehicles.js`), the paint material named `CarPaint` (hypercar) or
`fairing` (bike) takes each vehicle's color, light materials become the game's head, tail and siren lights, and
`SEATS` says where people sit in each cabin.

## Updating the characters from Blender

```bash
blender -b c01_valentina.blend --python goldtide/tools/export_character_blend.py -- goldtide/assets/characters/valentina.glb
```

The portraits on the "Who are you?" screen come from `tools/render_portraits.py` (Cycles, waist up, transparent):

```bash
blender -b c01_valentina.blend --python goldtide/tools/render_portraits.py -- valentina.png
```

then saved as `goldtide/assets/characters/portraits/valentina.webp`.

Run the exporter for each character (`c02_marcus` → `marcus`, `c03_danny` → `danny`, `c04_salvatore` → `salvatore`,
`c05_rosa` → `rosa`, `c09_zoe` → `zoe`, `c10_erik` → `erik`). Optional arguments after the output: texture size (1536), near triangles (9000), far triangles
(1800). The file needs the UE-style rig (`pelvis`, `spine_01`…`head`, `upperarm_l`…, `thigh_l`…) and a `Stand`
action; the script bakes that pose in, so a new character should stand with its arms down in `Stand`. To add another
person, export it the same way and add it to `USER_PEOPLE` in `src/actors/user_humans.js`.

## How Solara became Dubai

| Story area (Solara) | Dubai |
|---|---|
| Little Cartagena (Camila's home) | Al Quoz |
| Citrine Bay core, canal wards | Downtown Dubai and Business Bay |
| Lantern Row (night market) | DIFC and Trade Centre |
| Amber Shore (beaches, Ocean Avenue) | Jumeirah beaches and Umm Suqeim |
| North Palisades (estates) | Jumeirah |
| Iron Dock (port, Westyard) | Port Rashid and Al Karama |
| White Heron (suburbs, stadium) | Al Barsha and Sports City |
| CSU campus | Media City and Internet City |
| Mangrove Reach | Dubai Marina |
| Gulfveil (industry) | Jebel Ali |
| Saffron Keys | Palm Jumeirah |
| Ridge County (Wade's home, Pine Flat Speedway) | Al Qudra desert and the Autodrome |

Each story position keeps its relative place inside its area (`src/world/solara_to_dubai.js`), then moves to the
nearest reachable spot: out of the water, out of buildings, and onto a street when it lands deep inside a block.
Mission dialogue still uses some Solara names.

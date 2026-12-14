# Implementation log

Entries follow the phased roadmap in section 8 of the design document. Build ids are the version in `src/main.js`
plus the commit.

## 2026-12-14 · build 0.9.1 · Al Qudra Airport

- `data/world/layout.js` (`AIRPORT`, a map place, a larger flat area around the runway) and `src/world/airport.js`
  (`Airport`): the terminal, control tower, three hangars, apron, taxi lines, runway edge and threshold lights,
  flood lights and the sign, merged into three meshes with colliders; seven plane stands filled when you come within
  1.1 km, emptied past 1.6 km, and refilled once you are 160 m from a stand whose plane was taken or wrecked. Stolen
  planes left far away are cleaned up.
- Getting into a parked plane or helicopter is now an `aircraft_theft` crime (4.5 heat, two stars); airport planes
  always set off the alarm. For 40 s the police search zone follows the stolen plane (airport radar).
- `src/vehicles/vehicle_models.js`: a business-jet body (nose cone, cockpit and cabin windows, swept wings with
  winglets, rear engines, T-tail); plane crews are drawn inside (hidden). Jets have 22 instead of 14 thrust.
- Tested (`.claude/skills/run-goldtide/tests/airport.js`): all 7 stands fill, stealing the jet gives two stars, it
  takes off from the runway at about 290 km/h and climbs past 500 m, the stars hold while radar tracks it, and the
  stand gets a new plane. Act 1 autopilot 18/18, free roam and trailers pass.

## 2026-12-12 · build 0.9.0 · Story jobs with arrival scenes

- `data/activities/story_jobs_data.js`: 10 story jobs (#51–#60), each a mission def with its own cast, lines, steps,
  pay and XP; three have a time window (night race, dawn smugglers, sunset photographer), skipped to on start.
- `src/missions/steps.js`: two new steps. `need_car` parks a car on the nearest road when you are on foot. `arrive`
  is the arrival scene: once you drive within 26 m of the target it takes the camera (cutscene, letterbox, title
  card), brakes the car, takes the lead out, walks them toward the target (a `c.script` input that
  `src/actors/player.js` reads during a cutscene) while the target walks up too, plays the target's lines over the
  shoulder, then a close-up of their reaction line. Skip finishes it; any end restores the camera, HUD and input.
- `src/activities/story_jobs.js` (`StoryJobs`): registers the jobs as challenge missions (no start markers on the
  map), pays XP once per job, and builds the list and job card in the Challenges app (`src/activities/challenges.js`).
  Story counts (crown goals, stats, activities) now count only Act 1 missions.
- Tested (`.claude/skills/run-goldtide/tests/story_jobs.js`, after `tests/autopilot.js`, which learned `need_car` and
  `arrive`): all 10 jobs play from the app to the debrief through every arrival phase (drive, pull up, step out,
  look, react), pay their XP once, and leave no cutscene, scripted walk or overlay; a skipped replay cleans up too;
  jobs refuse while wanted and are listed in the app. Regressions: Act 1 autopilot 18/18, free roam, trailers and
  voices pass.

## 2026-12-11 · build 0.8.5 · Challenge trailers

- `data/activities/trailers_data.js`: a trailer for each of the 11 long challenges: time of day, music mood, tagline
  and 5 shots (target: a challenge place, landmark, ramp, street light, poster, POI or point; an orbit, dolly or
  chase camera; caption; extra traffic; set-piece vehicles such as the banner plane, the lost van or a fishing skiff;
  a stunt car sent at a ramp; the title card on the last shot).
- `src/ui/trailer.js` (`Trailer`): plays one in the running world. It moves the simulation focus (`g.trailerFocus`,
  read by traffic and pedestrians) to each shot, fills it with traffic and people, drives the camera from a frame
  hook after the normal camera, and draws captions, letterbox bars and the title card over the hidden HUD. A shot
  whose subject is blocked by a building cranes up until it can see it; a target out on the water is framed from the
  nearest quay. It freezes the player (cutscene), sets the hour, ducks radio and street sound, and on finish or skip
  restores time, camera and cutscene and removes everything it spawned.
- `src/audio/trailer_music.js`: an original score for each trailer, generated from its cut times (pad chords, pulse
  bass from the first cut, drums from the second, whooshes into each cut, a riser into the title and a title hit),
  played live or rendered offline to a WAV (`renderTrailerWav`).
- `src/activities/challenges.js`: tracking a long challenge for the first time plays its trailer (not while driving
  fast, during a mission, while wanted or with cinematics skipped); the challenge page gets a **▶ Trailer** button.
- `.claude/skills/run-goldtide/record_trailer.mjs`: records trailers to MP4 (1280×720, 30 fps, frame by frame so the
  software renderer still gives a smooth video, with the offline score muxed in).
- Tested (`.claude/skills/run-goldtide/tests/trailers.js`): every trailer plays all of its shots to the end with the
  HUD hidden, the player frozen and its hour set, then restores time, camera, cutscene and focus; the first track
  auto-plays once, a click skips, the button refuses while wanted, and the score renders to sound.

## 2026-12-09 · build 0.8.4 · Character voices made with ElevenLabs

- `assets/voice/` (123 clips, 5.1 MB, `index.json` manifest, README with the cast): every line a named character speaks
  in the 18 Act 1 missions and in the lost-van challenge, made with ElevenLabs text to speech (Eleven v4) in 20 voices.
  Each character's lines were generated in one take and cut into one clip per line on ElevenLabs' word timestamps
  (two takes came back without timestamps and were aligned locally with Whisper, then snapped to the pauses); every
  clip was then transcribed and checked against its line.
- `src/audio/voices.js`: `VoiceLines` loads the manifest, finds a clip by speaker + text (FNV hash), fetches and
  decodes clips on demand (a talk preloads all of its lines), plays one line at a time on the voice bus, and runs
  phone calls and voicemails through a narrow band filter.
- `src/audio/audio.js`: `voice(who, text)` now plays the clip and returns its length; the radio drops to a quarter and
  the ambience to about half while somebody speaks. `src/ui/dialogue.js`: subtitle lines stay up until the voice has
  finished, conversations preload their clips, and closing or skipping stops the voice. `src/activities/challenges.js`:
  challenge lines are voiced and wait for their clip.
- Tested (`.claude/skills/run-goldtide/tests/voices.js`): all 119 named mission lines as the game shows them, plus the
  challenge lines, have clips; a line plays, holds its subtitle for the clip (7.9 s clip, 8.3 s line), ducks the radio,
  stops on finish, and records at -26 dB RMS.

## 2026-12-09 · build 0.8.3 · Sounds made with ElevenLabs

- `assets/audio/` (14 files, 1.6 MB, README lists each prompt): made with ElevenLabs Sound Effects v2. Footsteps on
  pavement (4 clips) and sand (1 clip of 4 steps), loops for a V8 car at idle and at high revs, a racing motorbike,
  tyre screech, police siren wail and yelp, city traffic (12 s) and two 15 s crowd recordings (many people talking in
  Arabic and English). Loops were generated with ElevenLabs' seamless-loop option.
- `src/audio/samples.js`: `SampleBank` loads them after the first click, normalizes loops to the same loudness, and
  cuts footstep clips into their separate steps (9 pavement steps, 7 sand steps); `loop(k, bus)` starts a looping
  source at a random point.
- `src/audio/audio.js`: footsteps play a random step at a random pitch, sand in the desert, on beaches and off-road,
  pavement elsewhere. Cars crossfade the idle and high-revs loops and pitch them by rpm (a little synth stays under
  for gear changes); motorbikes pitch their loop by rpm; skids play the screech. The nearest police car with its
  siren on wails, switches to the yelp within about 80 m, and gets a Doppler shift from its closing speed. Crowd
  chatter follows the people around you (each person within 12 m counts fully, fading to none at 70 m; a second
  recording joins past 5), restaurants inside count as a packed room; traffic follows the cars within 140 m (half as
  loud in a car). Every sound falls back to the old synthesis when its file is missing.
- Run skill driver: a `{"save": file, "from": js}` step writes long results (like an audio recording) to a file.
- Tested: a real 80 s in-browser recording (walking a busy street, driving to 118 km/h, a skid, a 4-star chase) with
  levels between -28 and -18 dB RMS, no clipping; hard braking at 188 km/h brings the screech to full; autopilot 18/18
  and free roam pass with the sound on.

## 2026-12-06 · build 0.8.2 · Speed limits on every road

- `src/world/speed_signs.js`: `speedLimitKmh(edge)` (the road's traffic speed rounded to 10 km/h: street and dirt 50,
  arterial 60, rural 90, highway 110), `POLICE_MARGIN_KMH` = 20 and `policeLimitKmh`. `limitEdgeFor(roads, v)` picks
  the road whose limit applies to a vehicle and keeps it through a junction until the vehicle has left it, so the
  limit does not flicker to the crossing road; it is cached on the vehicle (`v._limitEdge`).
- Roadside signs: `buildSpeedSigns(world, scene)` puts a sign on the right-hand side 12 m into each road from both
  ends (facing the traffic that turns in) and every 400 m along it (1,076 signs; tracks, runways, elevated roads,
  roads under 70 m and spots under water have none). Instanced and grouped by 512 m world chunk (one mesh for posts
  and back plates plus one per limit value with a canvas number texture), added to `World.chunkObjs` so they hide at
  the prop draw distance. No colliders. `world.speedSigns` = { meshes, spots, count, values }.
- Police: the zero-star traffic stop now fires when you pass a patrol (within 45 m, line of sight) faster than
  `policeLimitKmh` of `limitEdgeFor` (was the nearest edge's speed + 9 m/s, about 32 km/h over a hidden speed).
- HUD: `.limit` in `#h-veh` beside the speedometer: the sign, "Speed limit" and "Police stop over N km/h" (in mph,
  rounded to 5, when the speedometer is set to mph). `.over` (amber) above the limit, `.danger` (red, pulsing) above
  the police line, `.changed` pops the sign when the limit changes. Hidden off-road and in boats, helicopters and
  planes. Strings 'hud.limit' and 'hud.policeOver'.
- Settings: the speedometer defaults to km/h.
- Tested: street 50 at 65 km/h past a patrol, no stop; at 86 km/h, traffic stop. Arterial 60 at 77, no stop; at 96,
  stop. Autopilot 18/18, free roam, driving 0 hops in 12 runs.

## 2026-12-05 · build 0.8.1 · Sandline: a driving app with police on the map

- `src/ui/sandline.js`: a new phone app (an original name and look, not a copy of a real app). It lists police near
  you and across the city, opens the full map in a Sandline view (`MapView.open({ sandline: true })`: police only,
  live items pulse) and toggles driving alerts (saved in the 'sandline' save section with report points).
- Police the app knows: live patrol and pursuit cars, officers on foot, the helicopter, roadblocks and spike strips
  (from `PoliceSystem`), plus 14-19 drivers' reports (patrols and speed traps) placed on big roads each game hour.
  A report comes true when you drive within 260 m: `PoliceSystem.spawnCar(true, at)` puts a patrol car on the road
  there (not while you are wanted), so the usual speeding traffic stop can follow.
- Alerts: driving at over 6 m/s, police within 400 m ahead (in a 57 degree cone) give one HUD toast per car or
  report per minute. The minimap shows reports and live police as lettered badges while alerts are on.
- The map's old "Police" filter (stations and clinics) is now "Stations"; the new "Police (Sandline)" filter shows
  the app's police on the full map too.
- Tests: the app and its map open; a report 300 m ahead gives an alert at about 290 m and turns into a patrol car
  7 m from the report; autopilot 18/18; driving.js 0 hops; free roam passes.

## 2026-12-05 · build 0.8.0 · doors, rooms and the Burj Khalifa inside

- `src/world/interiors.js` (data in `data/world/interiors_data.js`): every one of the city's ~24,600 building
  collider boxes gets a door, worked out per 100 m area the first time you come near (the face toward the nearest
  road, or the longest face; faces wedged against a neighbor are skipped). Doors within 250 m are drawn as three
  instanced meshes (frame, panel, sign colored by type) and refreshed every 40 m you move.
- Each door is seeded: hotel, restaurant or home, with a name. Going in builds the room far out over the Gulf
  (`SITE`, out of sight), moves you in and moves you back to the door on the way out; the room, its colliders
  (`StaticColliders.erase`), its people and its prompts are thrown away. Rooms have their own walkable floor, walls
  as colliders (so the camera boom stays inside) and a ceiling that throws a shadow; two point lights follow you.
  Hotels sell a night's sleep ($120), restaurants open `places.food` with new menus (grill, seafood, curry, pasta,
  cafe), homes greet you with a line from the owner.
- People in rooms are Characters with `frozen` (they stay put until knocked over) and `sitY` (seated pose on a chair
  or sofa); a waiter walks between the pass and the tables.
- The Burj Khalifa: an entrance pavilion on the podium's south face (found with a ray). Inside, the tower and podium
  colliders are switched off; floors are built in place: the lobby at street level, and levels 122, 124 and 148 at
  442, 452 and 555 m with the tower's outline measured from the city model every 7.5 degrees (`PROFILE`). While on an
  upper floor `CUT` (dubai_city.js) stops the city drawing within 45 m of the tower between that floor and its
  ceiling, so the glass looks out over the real city. Tickets: At the Top $40, SKY $95.
- While you are inside: the partner waits outside, weapons stay holstered (safe zone), the HUD shows the room's name,
  saves store the street spot by the door, and switching lead or a mission moving you away cleans the room up.
- Tests: hotel, restaurant and home entered from their door prompts and left again; all four Burj floors visited;
  a save made inside stores the door's street position; autopilot 18/18; driving.js 0 hops; free roam passes.

## 2026-12-04 · build 0.7.2 · Burj Khalifa Road, no wall at the plaza

- Downtown's raised plaza around the Burj Khalifa was a 0.5 m slab collider, so a car driving up from the desert hit
  it like a wall. Big flat plaza slabs (`W.plazas`, from `dubai_city.js`) now count as drivable ground in
  `vehicleGroundAt` and are skipped by the car's static collisions, so any car rolls straight onto the plaza.
- New road `burj_khalifa_road` (data/world/layout.js): from Al Qudra Desert Road at (0, 4100) north through Business
  Bay, west along z 520 (round a 285 m tower), north past the lake and up a gentle ramp onto the plaza to the foot of
  the tower. GPS routes use it (Al Qudra Desert Road -> Burj Khalifa Road).
- Tests: an NPC driver covers the whole 4.7 km road with no air time and only traffic bumps; off-road onto the plaza
  with 0 hits; driving.js 0 hops; autopilot 18/18; free roam passes.

## 2026-12-04 · build 0.7.1 · everyone is one of the seven

- Some people were still drawn with the old built-in figure: police officers, story characters, the partner lead and
  everyone else with a look made for that figure. `HumanFacade.alloc` now draws any human-sized look as one of the
  seven Blender characters, picked from a hash of the look's colors, so the same character always gets the same
  person and keeps their name and role. Small looks (the lost dog, the Rooster Mayor) keep the built-in figure.
- Tests: autopilot 18/18 counting built-in figures (only the dog), police and story characters in free roam.

## 2026-12-04 · build 0.7.0 · long challenges #40–#50

- `src/activities/challenges.js` with `data/activities/challenges_data.js`: progress, XP and levels, rewards and the
  Challenges app (list, a page per challenge with its reward and a Track button, worn outfits, livery, perk; the old
  collection counts sit underneath). Saved in its own `challenges` section; a save from 0.6.0 loads with nothing done.
- #40 counts any vehicle jump with 0.55 s or more of air and a landing that costs under 8 % of the vehicle's health.
  #41 adds the Palmetto Credit Office and a juice stall (earns per in-game hour, plus shifts). #42 spawns a plane at
  the Skydive Airstrip with an AMBOOLA banner; 6 gates round Downtown, set 90 m over the tallest building near each
  leg; landing, leaving the plane, a hit or touching a building drops the banner. #43 places 30 lamp clusters on city
  sidewalks (built within 450 m of you); smash the box at night and get 60 m away in 15 s. #44: boats can now fish
  (stopped on the water); Old Harbor catches go on ice and are sold at the Port Rashid Wharf, then a king fish.
  #45: Rosa, Neon Pier, Danny, a padlocked lot, and two cars that take turns ramming the van on the way to the
  Marina. #46 counts distance driven in an AMBOOLA. #47 picks a mid-rise roof in DIFC (its largest flat level) with a
  street door and a stairhead, speakers carried one at a time, two waves of police to talk down, then a getaway.
  #48: 12 posters with the chosen character's portrait, then bribe ($1,500) or charm (half the time) the print-shop
  clerk. #49 adds three safehouses for sale (Midtown Flat $15,000, Palmetto Garage $9,000, Sunset Keys Beach Shack
  $12,000) and a `player:sleep` event. #50 checks 15 of 25 short goals, 20 long ones (#40–#49 plus ten completion
  sets), a Goldshore Grand Prix or Neon Night Circuit win (two new races), one of four heist missions, and a photo
  with a red AMBOOLA show car that appears on the JBR jetty at night.
- Fixed: a plane standing on the ground took 400 damage every tick (the hard-landing check ran while parked).
- Outfit rewards change the two leads' own clothes; a chosen Blender character keeps the clothes it was modeled in.
- Tests: every challenge played through by script (prompts found and used where the player stands, the banner flown
  gate to gate and into a tower, the van story with dialogue on game time and the chase, the roof show with police),
  save round trip, autopilot 18/18, free roam, driving, shooting, phone layout on a 390 px screen.

## 2026-12-04 · build 0.6.0 · "Who are you?" and a Continue that continues

- New Game and Free Roam first open a picker (`Menus.chooseCharacter`) with a Cycles portrait of each of the seven
  characters (`assets/characters/portraits/*.webp`, made by `tools/render_portraits.py`). Click a picture, or use the
  arrow keys and Enter; Esc or Back returns to the title. `?who=<id>` picks without the screen (tests).
- The pick is the player's body: `PlayerController.choose` / `refreshLooks` give the controlled lead the chosen
  character (`userLook`) and the other lead their own figure, so it follows story switches between Camila and Wade.
  `Character.setLook` swaps the model. Saved in `meta.who`; outfits from clothes shops change the lead's own look.
- Continue: before, nothing was saved until mission 1 was finished (saves are refused during missions), so Continue
  was missing or loaded an older game. Now `Flow.checkpoint` writes the autosave as a new game or free roam starts,
  every 90 s (also during missions and with the police after you) and on `visibilitychange`/`pagehide`. Continue
  puts you back where you were, in the same body; a mission you were in waits at its start marker. Manual saves keep
  their rules.
- Tests: picker flow from the title (pick, first-run card, in game as the pick, autosave written), Continue restores
  position and body, the body follows a switch to Wade and back, autopilot 18/18 (choice 1, as Marcus), free roam,
  phone layout.

## 2026-12-04 · build 0.5.1 · Zoe and Erik join the city

- Two more of the developer's characters, `c09_zoe` and `c10_erik`, are added to the five (`USER_PEOPLE`); every
  pedestrian, driver, rider and vendor is now one of seven.
- Exporter fixes found on these two, applied to all seven: a hair shell (a short cut painted on a cap) is baked as its
  strands blended over the skin tone and made solid, since clipping its strand-by-strand fade left bare scalp;
  materials of one plain color (stripes, chains) get a tiny solid cell instead of atlas space; faces that keep their
  own UV layout are moved out of the way while the clothing is projected, the projection's faces are selected in
  face mode, and a layout the projection squeezes into a strip (Erik's tracksuit) is retried with tighter charts and
  finally with one box per face.
- Tests: autopilot 18/18, free roam.

## 2026-12-04 · build 0.5.0 · the developer's five characters on the streets

- The city's people are now the developer's five characters from Blender (`c01_valentina` … `c05_rosa`): every
  pedestrian, traffic driver, motorbike rider, market vendor and activity extra is Valentina, Marcus, Danny,
  Salvatore or Rosa (`randomLook` in `human_model.js` picks one and marks the look `user`). The two leads, the
  police and the named story characters keep their own figures.
- `tools/export_character_blend.py` turns each `.blend` into `assets/characters/<name>.glb`: the Stand pose baked in
  as the rest pose, teeth, tongue and eyelashes dropped, pieces without bone weights (collars, chains, lapels, belts)
  given the nearest body weights without the arms, body skin under the clothes removed and the garments pushed out
  4 mm so decimation can't let skin through, about 9,000 triangles with the face kept at about 1,800, a far level of
  detail of 1,800, and one 1536² texture: skin, hair, eyes and shoes keep their painted UV layouts in their own cells,
  tiled clothing gets fresh UVs in its own quarter. 300–810 KB per character.
- `src/actors/user_humans.js`: a skinned renderer for these characters (one pool per character, two levels of
  detail switching at 38 m, hidden beyond 220 m). There are no animation clips, so walking, running, driving,
  riding a sport bike (tucked over the tank), crouching, cowering, hands up, swimming, dancing, aiming and falling
  dead are made by turning bones with the same pose values as the built-in figures. `HumanFacade` sends each person
  to the right renderer.
- Traffic: about one vehicle in six is now the MotoGP bike, with one of the five characters riding it.
- Fixed while testing: the glTF material is `BLEND` (hair cards), which turns depth writing off, so anything drawn
  later showed through the characters' faces; the renderer now writes depth and clips at alpha 0.5.
- Tests: autopilot 18/18 with choices 0 and 1, free roam, driving and shooting suites. With 35 characters loaded the
  characters add about 13 draw calls and 50,000 triangles in view.

## 2026-12-03 · build 0.4.0 · street markets, flat tires, roads that hold the car

- `src/world/markets.js`: six outdoor markets (`MARKETS` in `data/world/layout.js`, POI type `market`, map icon M).
  Each is one merged vertex-colored mesh of four stalls under striped awnings (two fruit, dates and spices, a gun
  stall with a pegboard of rifles), colliders for the tables, and two vendors who stand there while the player is
  within 170 m. Fruit (`MENUS.fruit`) heals; the gun stall (`GUN_STOCK.market`) sells pistols to a sniper rifle at
  half price. A dead vendor closes that stall until the market reloads.
- Shooting: a bullet that hits a wheel (`Vehicle.wheelAt`) flattens it (`flatten`): no damage, so no fire. A flat
  cuts grip and top speed, pulls the car toward its side, drops the body at that corner and throws rim sparks. An AI
  driver with a blowout (`blowoutStep`) jerks the wheel and holds the throttle, then brakes, and gets out and runs.
  Bodywork bullets do 2.5 times their old damage (about 16 pistol shots to set a hypercar on fire); a burning car
  explodes after 5 s instead of 9, sooner if it keeps being shot. Rifles of 60+ damage kill an ordinary person in
  one body shot.
- Fixed: a car with nobody at the wheel used its brake as reverse and drove itself backwards down slopes; it now
  holds the handbrake.
- Driving: a grounded car or bike now follows the road through crests and dips (it leaves the ground only where the
  surface drops by more than 0.5 m). Before, on Sheikh Mohammed bin Rashid Boulevard the hypercar left the ground 26
  times in 540 m. Stunt ramps (`ramp` on their deck, reported by `vehicleGroundAt`) keep the free-flying rule so
  their lip still launches.
- Tests: `tests/driving.js` (hops on the longest roads), `tests/shooting.js` (tire, bodywork, people by gun);
  autopilot 18/18 missions, free roam including the stunt jump (3.7 m of air).

## 2026-12-03 · build 0.3.1 · conversations and the next destination

- Talking to someone face to face in a mission (`talk` steps that name an NPC) now opens a conversation box
  (`dialogue.talk`). Every line stays on screen, older lines dimmed, and the game pauses until the player presses
  Space, Enter or E or clicks Continue. Lines with nobody to face (radio, phone) are still timed subtitles.
- After that conversation, when the next objective is more than 60 m away, the full map opens framed on the player
  and the destination (`mapView.focus`), with the GPS route, a gold objective pin, and a card naming the objective
  and its distance. Space, E, M, Esc or "Got it" closes it.
- The full map now always shows the current objective as a gold pin.
- Autopilot: clicks through conversations and closes the map. All 18 missions pass with choices 0 and 1
  (35–39 conversations and 11–14 map openings per run); the free-roam suite passes.

## 2026-12-02 · build 0.3.0 · the developer's vehicles

`hypercar.blend`, `police_car.blend` and `motogp.blend` replace every car, police car and bike.
`tools/export_vehicles_blend.py` (Blender) writes a detailed and a far-away GLB of each into `assets/vehicles/`;
`src/vehicles/user_vehicles.js` loads them, maps every catalog car, police car and bike onto them, merges their
meshes for fewer draw calls, recolors the paint per vehicle and seats people inside the measured cabins. Cars no
longer hop onto walls, blocks or steps (`world.vehicleGroundAt`), and people no longer end up standing on vehicles.
See DESIGN_DECISIONS.md section 11.

**Checked:** all 18 Act 1 missions with the first and second choice everywhere (18/18, no failures, nothing stuck);
saves, a Night Line race, taxi, courier, fishing, collectibles, events and a stunt jump; a car driven at a 1.1 m
block stops instead of climbing it while curbs still work; jumping at a parked hypercar and bike never lands on top;
every seated head is 2–7 cm under its roof (two leads in the hypercar, four officers in the police car); a pillion
rider on the bike; a respray turns a hypercar from green to blue; traffic and a wanted-3 chase on Sheikh Zayed Road
with 227–257 draw calls on Low (622 before the meshes were merged). **Next file to open:** still `data/missions/`
for Act 2.

## 2026-12-02 · build 0.2.0 · Dubai

The developer's `dubai_city.blend` replaces Solara. `tools/export_dubai_blend.py` (Blender) and
`tools/import_dubai.py` turn it into `assets/dubai/` and `data/world/dubai_data.js`; `data/world/layout.js` is now
Dubai (Solara's layout is archived as `layout_solara.js`); `src/world/dubai_city.js` loads the city and
`src/world/solara_to_dubai.js` moves the story onto it. See DESIGN_DECISIONS.md section 10.

**Checked:** all 18 Act 1 missions on all three choice paths with the autopilot; every mission position reachable;
saves, a Night Line race, taxi, courier, fishing, collectibles, events and a stunt jump; driving Sheikh Zayed Road,
Jumeirah Beach Road, Al Wasl, Zabeel Road, the Palm trunk, the Downtown boulevard, Al Khail Road and the desert road
at speed; views of Downtown, Sheikh Zayed Road, the Marina, the Palm and the Burj Al Arab by day and night; 220–340
draw calls on Low. **Next file to open:** still `data/missions/` for Act 2.

## 2026-12-02 · build 0.1.0 · phases 0–13, parts of 16 and 17

**Where things stand.** Everything in the roadmap through Phase 13 (Act 1 complete, wanted v2 with agencies, water
and air) is in, plus a first pass of side content (Phase 16) and audio (Phase 17). Not started: Phase 14 (heist
planner, Acts 2–3), Phase 15 (remaining campaign), cinematics and the Phase 18 ship pass. **Next file to open:**
`data/missions/` for Act 2, starting from the Act 2 entries in `data/catalog/story_index.js`.

| Phase | What was built |
|---|---|
| 0 Bootstrap | Folder layout, README, `EventBus`, `TimeService`, seeded `RandomService`, `ConfigService` with the settings schema, input actions (keyboard, gamepad, touch), save slots with checksums, the catalog importer. |
| 1 Player, camera, interact | Characters with walk, sprint, crouch, jump, vault, swim; a third-person camera with shoulder swap and collision; prompts with hold-to-use. |
| 2 Vehicles (land) | Arcade car and bike physics with grip, handbrake slides, damage; enter, exit, steal; hood, bumper and cabin cameras. |
| 3 Combat | Hitscan and pellet weapons, melee, throwables and explosions, enemies that relocate and use simple cover, less-lethal tools, aim assist. |
| 4 Wanted and traffic | Witness reports, heat, search circles, evasion, police units on foot and in cars, traffic stops; traffic on lanes with signals. |
| 5 World slice | Terrain from coastlines, the road graph, the Citrine Bay downtown, districts by kit, landmarks, sky, fog, weather. |
| 6 Mission graph | Step-based missions with labels, branches, timers, stealth, checkpoints, fail reasons and debriefs; Act 1 opening missions. |
| 7 Partner and phone | Partner orders and revive; switching leads; the phone and its apps. |
| 8 Boats and tide | Boats and airboats, the tide, piers and boardwalks, the Reach waterways. |
| 9 Activities | Night Line races, legal races, stunt jumps, collectibles, taxi and courier jobs, fishing, world events, photo mode. |
| 10 Economy | Cash and stash, shops, dealers, respray, impound, robberies, property, clinic and fine bills. |
| 11 World expansion | All 12 regions, terrain and city streaming by chunk, the Span, the Keys. |
| 12 Act 1 complete | All 18 Act 1 missions as data with their choices and rewards. |
| 13 Wanted v2 | Ten agencies by place, police boats on the water, a police helicopter, storms that ground helicopters. |
| 16 (part) | Random world events and challenges. |
| 17 (part) | Synthesized sound, ambience, sirens, and 15 generated radio stations with DJ lines and news flashes. |

**How it was checked** (headless Chromium with software WebGL, `.claude/skills/run-goldtide/`):

- The mission autopilot plays all 18 Act 1 missions from a new game to the end of *July Is a Month* with the first,
  second and third dialogue choice everywhere: 18/18 each time, no failures, no stuck steps, no page errors.
- A forced death in *The Handoff* fails the mission, "Retry from checkpoint" resumes at the right step, and the
  mission completes.
- Free roam: save to slot 1 and load restores cash and position exactly; a Night Line race pays the purse minus the
  buy-in and the promoter's cut; a taxi fare, a courier delivery, fishing, a Tide Token, a cat, a random event and a
  stunt jump each register.
- All 95 catalog vehicles spawn and drive; all 35 free-roam guns fire; melee hits and grenades explode.
- Every mission position is checked for being inside a building or in open water.
- The real game loop with real clicks and keys: New Game, skipping lines, walking, Esc for pause, M for the map.
- Simulation cost about 0.4 ms per tick; about 500 draw calls downtown on Low.
- Mid-preset frames scanned for NaN and infinite pixels (none after the terrain skirt fix) and for zero-length normals
  in every lit mesh (none).

**Fixed along the way:** see the Fixed section of `KNOWN_ISSUES.md`.

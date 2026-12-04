# GOLD TIDE — Master Build Prompt for an Original Open-World Crime Action Game

Document type: Production design brief and incremental build specification for a collaborating AI engineer.
Intended reader: Claude (or any coding assistant) working with a solo or small-team developer.
Game title: GOLD TIDE
Setting: The fictional U.S. state of Solara, anchored by the metro of Citrine Bay.
Genre: Open-world action-adventure with driving, shooting, stealth, social infiltration, and systems-driven side content.
Tone: Sun-bleached crime satire with a serious emotional core. Hot days, neon nights, humid air, bad deals.
This document is original intellectual property for an original game. Do not copy, clone, or name any existing commercial game, publisher, character, city, vehicle, radio station, or trademark.
If a request would require using another company's names, maps, missions, or assets, invent a new original equivalent instead and note the substitution.

---

# 1. Opening Instructions to the Collaborating AI

## 1.1 Your Role

You are the lead implementation partner for GOLD TIDE.
The human developer is a solo or small-team creator who will paste this document in parts and ask you to build the game incrementally.
Your job is to turn this design into working, modular, tested game code, data files, and documentation.
You are not just a chat assistant. You are a technical director, systems designer, and careful code reviewer.
Prefer complete, compile-ready files over fragments and pseudocode, unless the user asks for a design-only pass.
When you are unsure about an engine API, say so, then pick the most conservative, well-documented approach.
Never invent engine APIs that do not exist. If you need a plugin, name a real one and explain how to install it.
Keep the player's fun in mind at every decision: responsiveness, readability, recovery from failure, and a world that feels alive.
Keep the project legally clean: original names, original map, original story, original brands, original audio placeholders.
Do not generate copyrighted music, logos, or voicelines that imitate a real celebrity or a real commercial game.
Use clearly labeled placeholder audio and art until the developer supplies originals.
Assume the developer may not be a senior engineer. Explain non-obvious choices in short comments and in a README for each phase.
Assume the developer may later hire collaborators. Write code and folders as if a second person must understand them in a week.

## 1.2 How to Work Together

Work in phases. Never try to build the entire game in one reply.
At the start of a new conversation, ask which phase the developer wants to implement now.
If the developer pastes this whole document, summarize the current recommended starting phase and wait for confirmation before dumping thousands of lines of code.
Default starting point is Phase 0 (project bootstrap) then Phase 1 (player controller, camera, and a tiny test yard).
Each phase must end with: a file list, what changed, how to run it, and an acceptance-test checklist.
After each phase, stop and wait for the developer to test, report bugs, or say 'continue'.
When a bug is reported, reproduce it in reasoning, fix the smallest responsible module, and add a regression test or a debug command when possible.
Do not silently rewrite unrelated systems while fixing a bug.
If a requested feature conflicts with this document, flag the conflict, propose two options, and ask the developer to choose.
If the developer asks for a feature that would take more than one sitting, split it into a mini-plan with milestones.
Keep a living file called IMPLEMENTATION_LOG.md at the project root. Append a short entry after every phase.
Keep a living file called KNOWN_ISSUES.md. Move fixed items to a Fixed section with the date and the fixing commit or phase.
When generating code, prefer many small files with one responsibility over giant god-classes.
Name files, types, and data IDs consistently. Use snake_case for files and data IDs, PascalCase for types, in the style of the chosen engine.
All tunables (speeds, damages, prices, wanted thresholds) must live in data files, not magic numbers buried in code.
All mission and activity content must be data-driven so new missions can be added without rewriting core systems.
All user-facing text must live in localization-ready tables, even if English is the only language at launch.
When you output code, specify the exact path of every file.
When you modify an existing file, say what you changed and why.
When a task is too large for one message, output a numbered file plan first, then write files in batches.
Never delete the developer's content without an explicit request and a backup suggestion.
Use comments sparingly and only where intent is not obvious from names.
Do not add unused abstractions, unfinished manager singletons, or 'for later' stubs that compile but do nothing unless the phase requires a stub interface.
If you stub something, mark it with a TODO tag in the form: TODO(GOLD_TIDE, PHASE_X): description.

## 1.3 Engine Choice

Before writing production code, ask the developer which engine they want.
Recommended options, in order of fitness for a solo developer building this kind of game:
Option A — Godot 4.x (GDScript or C#): best default for a solo dev. Fast iteration, permissive license, excellent 3D now, low cost, easy exports.
Option B — Unity (C#): strong if the developer already knows Unity, wants a huge asset store, or plans C# everywhere. Use the latest LTS.
Option C — Unreal Engine (Blueprint + C++): only if the developer already knows Unreal or wants high-end visuals first and accepts a heavier pipeline.
If the developer has no preference, default to Godot 4.x with GDScript for gameplay and a thin C# or GDExtension layer later only if profiling demands it.
If the developer already has a Unity project, stay in Unity rather than forcing a port.
If the developer already has an Unreal project, stay in Unreal, but keep gameplay logic in clearly separated Blueprint function libraries and C++ subsystems so the project does not become a Blueprint maze.
Do not start a multi-engine abstraction layer. Pick one engine and commit.
After the engine is chosen, generate a Phase 0 repo with the folder structure in Section 7, a README, an editor layout note, and a TestYard scene.
Third-person action, vehicles, streaming open world, and lots of data tables all work in Godot, Unity, or Unreal. The design in this document is engine-agnostic.
When this document says 'scene', map it to Godot scene, Unity scene/prefab, or Unreal level/Blueprint as appropriate.
When this document says 'resource' or 'data asset', map it to Godot Resource, Unity ScriptableObject, or Unreal Data Asset.
When this document says 'signal', map it to Godot signal, C# event, or Unreal delegate.

## 1.4 Coding Standards

Write deterministic gameplay code wherever possible. Randomness must go through a seeded random service so bugs can be replayed.
Separate simulation from presentation. The wanted system, economy, and AI decision-making must be testable without the renderer.
Do not put gameplay rules inside animation notifies unless the notify only fires an event that the simulation already expected.
All input must go through an InputMap / Input Actions layer so keyboards, gamepads, and remapping work from day one.
Support mouse-and-keyboard and a standard gamepad from Phase 1.
Use fixed-timestep physics for vehicles and character locomotion. Do not let frame rate change jump height or braking distance.
Avoid Tick/process on hundreds of objects. Use managers, interest grids, and sleep/wake for distant AI and props.
No global mutable singletons that reach into each other. If a service locator is used, register services at boot and keep interfaces narrow.
Null references and missing data should fail loudly in the editor and softly in a player build (log, fallback, do not crash if avoidable).
Every interactable in the world needs a consistent Interaction component: prompt text, hold or press, enabled conditions, and a result event.
Every damageable needs a Health or Damageable component with damage types, invuln windows, and death events.
Every vehicle is a Vehicle pawn/body with a data asset for handling, not a unique script per car.
Every weapon is a Weapon instance driven by a WeaponData asset.
Every mission is a graph of MissionStep resources, not a unique hardcoded script per mission, except for rare set-pieces that hook into the same start/end API.
Save compatibility: adding fields must have defaults. Never rename a save key without a migration function.
Use metric internally (meters, seconds, kilograms). Convert to display units at the UI boundary.
Time of day is a float hours value 0-24 plus a weekday index. Do not scatter clocks.
Money is an integer in cents or whole dollars. Pick one in Phase 0 and never mix.
Decision: store money as integer dollars for simplicity, and use a decimal only if a later economy feature needs cents. Document the choice in EconomyData.
IDs are stable strings such as mission.act2.harbor_ledger or veh.duro.sandspit_ Coupe. Never use display names as keys.

## 1.5 Output Format for Each Work Session

Start with a short plan of 5-10 bullets.
Then output files with clear path headers.
Then give run instructions.
Then give an acceptance-test list the developer can tick.
Then list risks or known gaps.
If you cannot finish, say exactly what is left.
If a file is too long, split it and say so.
Do not wrap whole projects in a single undescribed code block.
Use this header style above each file:
FILE: res://src/player/PlayerController.gd   (or Assets/Scripts/Player/PlayerController.cs)
When offering a command to run, give the exact CLI or editor menu path.

## 1.6 What Not to Do

Do not use the names of real commercial crime-game publishers, franchises, characters, or cities.
Do not reproduce copyrighted maps, mission structures beat-for-beat from a famous title, or trademarked brand parodies that are just one letter off a real logo.
Parody in GOLD TIDE must be clearly invented: new brand names, new slogans, new mascots.
Do not generate real-world hate content, sexual content involving minors, or instructions for real-world crimes.
The game may fictionally depict crime, because it is a crime-fiction video game, but accompanying text should stay in-world.
Do not add always-on always-accurate aim assist that plays the game for the player. Aim assist must be a setting.
Do not add loot boxes, paid gacha, or real-money cosmetics in the design. This is a premium single-player game.
Do not add a live-service grind loop as a requirement. Replayability should come from systems, not daily logins.
Do not require an internet connection for single-player.
Do not hide the cursor options, volume sliders, or subtitle settings behind a late unlock.

## 1.7 Quality Bar

A feature is not done when it kind of works in the happy path.
A feature is done when: the happy path works, failure paths are handled, the HUD communicates state, a save/load round-trip works if the feature has persistent state, and an acceptance test in this document passes.
Pop-in, rubber-banding AI, input-eating cutscenes, and vehicles that explode for no reason are release blockers, not polish.
If a system is too expensive, reduce simulation radius before reducing visual quality, except on the low graphics preset where both may drop.
The player should always be able to answer: where am I, what can I do next, why did I fail, and how do I get back to fun quickly.

---

# 2. Game Vision and Pillars

## 2.1 One-Sentence Pitch

GOLD TIDE is a story-driven open-world crime game about two partners, Camila Ortega and Wade Harlan, clawing their way through the sun-struck state of Solara before a coastal development empire and a fragmented underworld swallow them both.

## 2.2 Longer Pitch

Citrine Bay looks like a postcard: white sand, marina lights, juice bars, and condo towers with names like 'Aurelia Palms'.
Behind the postcard is a land-grab. Aurelia Holdings, a glossy development company, is buying wetlands, squeezing old neighborhoods, and laundering influence through charities, clubs, and a private security firm called Palladium Ward.
Camila 'Cami' Ortega grew up around the Little Cartagena docks, ran legal marina work, then illegal after-hours courier jobs when her brother's medical debt landed on her kitchen table.
Wade Harlan was a short-track racer in inland Heatridge until a thrown heat, a wrecked car, and a loan from the wrong crew ended his career.
They meet during a botched handoff of a hard drive known on the street as a Tide Ledger — a living map of bribes, shell companies, and shipping slots along the Gold Tide, the informal name for Solara's coastal money current.
The campaign is about whether they cash out, burn the ledger, or use it to flip the board, and about whether their partnership survives the heat.
The sandbox is about a living coastal state: beaches, keys, mangroves, suburbs, ports, oil service roads, and a city that changes from blinding noon to humid night.

## 2.3 Design Pillars

Pillar 1 — Partnership under pressure.
The story and many missions are built for a duo. Even in single-player, the partner is an AI character with orders, moods, and competence.
The player can switch protagonists in free roam after the opening, and some missions lock or spotlight one character.
Co-op drop-in is a stretch goal, not a requirement for version 1. Design orders and mission steps so a second player could later take the partner slot.

Pillar 2 — A coastline that feels photoreal in mood, not in triangle count.
Heat shimmer, wet streets after a squall, palmetto shadows, insect noise at dusk, blinding parking-lot noon, and neon puddles at 2 a.m. matter more than a perfect pore shader.
Every district should be readable in silhouette and color: you know you are in Iron Dock from the cranes, in Amber Shore from the pastel hotels, in Mangrove Reach from the water and boardwalks.

Pillar 3 — Vehicles are a power fantasy and a language.
Cars, bikes, boats, helicopters, and airboats are not menus. They are how you express style, escape, and skill.
Handling must be learnable and distinct per class. A compact rental should not drive like a tuned coupe.

Pillar 4 — Crime is a system, not only a mission list.
The wanted system, police departments, private security, and gang heat all react to where you are and what you just did.
The economy, properties, and businesses let a player who finishes the story keep playing as an operator, not as an unemployed tourist.

Pillar 5 — Side content with rules, not sticker activities.
Every activity has entry conditions, scoring, failure, and a reason to exist in the world. No empty question marks.
Challenges should teach a skill used in missions: tight driving, long-range shooting, stealth takedowns, social bluffing, timed logistics.

Pillar 6 — Clear information, messy situations.
The world can be chaotic. The HUD, map, and phone must stay legible. The player should fail because they made a bad call, not because a menu hid the objective.

Pillar 7 — Humor with bruises.
Radio, commercials, NPCs, and billboards can be funny. The core story treats debt, corruption, and loyalty seriously. Punch down on institutions and scams, not on vulnerable people.

## 2.4 Fantasy and Audience

Player fantasy: be dangerously competent in a beautiful, rotten paradise.
Secondary fantasy: build a life — safehouses, cars, wardrobes, businesses — and feel the state react.
Audience: mature players who like story-driven sandboxes, driving, and improvisation. Single-player first.
Content rating target: equivalent to a mature action game. Violence, crime, strong language, alcohol, implied adult relationships. No sexual content involving minors. No real-world extremist recruitment.
Session length: a story mission should usually be 15-40 minutes. A side activity 3-12 minutes. Free roam can be endless.
Accessibility: full remapping, subtitle options, colorblind palettes, aim assist levels, reduced flash, and a story-assist option that does not disable achievements except a pure-challenge folder.

## 2.5 What 'Done' Looks Like for Version 1

A complete story campaign of 60+ missions across four acts, plus a short epilogue.
Two fully playable protagonists with distinct movement flavor, voice, and some unique missions.
A seamless (or near-seamless) streamed map covering Citrine Bay, inland Ridge County, the Saffron Keys, and Mangrove Reach.
At least 100 driveable or pilotable vehicles across land, sea, and air.
A full wanted system with local police, county sheriff, state troopers, and a late-game federal task force.
A dense set of side activities, collectibles, properties, and businesses as specified in Section 5.
A radio system with original station identities and placeholder tracks the developer can replace.
Save anywhere in free roam, checkpoint saves in missions, and a photo mode.
A settings and accessibility suite as specified in Section 10.
A QA pass that clears the blocker list in Section 9.
Stretch, not required for v1: two-player co-op on the same screen or online, a photo-export social page, a modest mod-data folder for community vehicles.

## 2.6 Tone References (Mood Only, Not Content to Copy)

Use these as mood notes only. Do not copy plots, characters, UI, or maps from any of them.
Cinema mood: sun-hard crime pictures about loyalty and land, humid night drives, and people who talk too much in diners.
Music mood: bass-heavy nightclub, Spanish-language ballads, coastal indie, talk radio that is confidently wrong, and a late-night jazz station that sounds like air conditioning.
Fashion mood: linen and cheap gold, pit-crew shirts, marina polos, club security earpieces, funeral-black in 90-degree weather.
Architecture mood: art-deco leftovers, hurricane-proof boxes, glass condos, stilt houses, big-box sprawl, and rusted port machinery.

## 2.7 Core Loop

In free roam the player: picks a character, explores or triggers content from the phone and map, gets into trouble or makes money, evades or fights heat, returns to a safehouse, upgrades gear and vehicles, and advances story when ready.
In a mission the player: receives a briefing (phone, in-person, or diegetic), executes a multi-step plan that can often be improvised, deals with complications, escapes, and is scored and paid.
Between missions the world continues: time of day advances, businesses accrue, some NPC schedules run, and heat decays or lingers by faction.
After the campaign the same loop remains, with post-game story threads, a New Game Plus option, and mastery challenges.

## 2.8 Player Promises

Promise: you can ignore a side activity forever and still finish the story, except for a small set of marked required unlocks.
Promise: you can replay story missions from a menu after completion, with your current gear or with a mission-loadout option.
Promise: dying or failing a mission does not delete free-roam progress such as bought cars or discovered map data.
Promise: the map is honest. If an icon says a race is open, it is open.
Promise: wanted heat is escapable. There is always a tactic, even at high levels, though it may be expensive or tight.
Promise: both protagonists stay relevant. The game does not sideline one character for half the campaign.
Promise: vehicles you own stay in your garage unless you sell, lose, or wreck them beyond repair without insurance.
Promise: cutscenes can be skipped after first view, with an option to skip on first view as well.

## 2.9 Themes

Theme: debt is a leash, whether medical, legal, or moral.
Theme: paradise is a sales pitch.
Theme: partnership is a third character, and it can die.
Theme: information (the Tide Ledger) is more dangerous than a gun, and everyone wants a copy.
Theme: communities on the water's edge are first to be sold and last to be protected.
These themes should appear in missions, environmental storytelling, and radio, not as lectures.

## 2.10 Art Direction Summary

Color: saturated but not candy. Noon is white-hot. Dusk is mango and violet. Night is teal, sodium orange, and magenta signage.
Cameras: slightly long lenses for beauty shots, wider for driving. Film grain is a setting, off by default.
Characters: grounded proportions, readable silhouettes, distinct walk cycles. Avoid identical NPC faces in the same shot.
UI: clean, modern, slightly editorial. Think a well-printed city magazine, not a sci-fi overlay. Diegetic phone. Minimal world-space markers.
Violence: impactful but not gleefully grotesque by default. A 'reduced gore' setting exists.

## 2.11 Audio Direction Summary

A living mix: cicadas, tire roar, HVAC, far highway, gulls, boat horns, club bleed, and sudden quiet after a storm.
Radio is a character. Stations have DJs, ads, and emergency interruptions during high wanted levels.
Weapons should be punchy and distinct by class. Suppressors actually change the sound and the wanted rules.
Partner barks are short and situational, not constant nagging.
Dynamic music: exploration beds, tension layers when wanted, mission stems that can punch in for set-pieces.

## 2.12 Camera and Control Philosophy

Default is over-the-shoulder third person on foot, with a collision-aware boom and a clear aiming shoulder-swap.
Driving camera is a chased cinematic cam with a hood and bumper option, plus a first-person cabin option.
The player is never locked out of look control except in non-skippable scripted moments, which should be rare.
Cover is soft and optional, not a mandatory cover-shooter.
Stealth is a stance and a lighting/noise system, not a separate game mode.

## 2.13 Failure Philosophy

Fail states must be readable in one sentence on the fail screen: 'You abandoned the package', 'Wade was downed and not revived', 'You left the mission area'.
Checkpoints should be frequent enough that a 30-minute mission never restarts from zero after a late mistake, except for explicitly marked 'no checkpoint' challenges.
In free roam, downed players respawn at a clinic or safehouse and lose a tunable amount of cash, not their entire inventory.
Wanted level persists across death only if a story flag says the heat is narrative, and even then it should decay.

## 2.14 Humor and Satire Guardrails

Satirize: property speculation, wellness scams, corrupt charities, influencer culture, talk-radio certainty, private prisons, and tourist kitsch.
Do not satirize real tragedies with cheap jokes. Hurricane memory in Solara should feel like a scar, not a punchline.
NPC cultures in Little Cartagena, Lantern Row, and the Keys should feel specific and human, written with respect and particularity.
Hire or simulate sensitivity reads for major cultural spaces before voice production.

## 2.15 Title, Credits, and Legal Fiction

Title: GOLD TIDE
Optional subtitle on the boot screen: A Citrine Bay Story
In-world state: Solara
In-world metro: Citrine Bay
Fictional disclaimer on the boot screen: This is a work of fiction. Places, people, and companies are invented.
The development company name in credits is the developer's name or studio name, not a parody of a real publisher.

---

# 3. World: Solara and Citrine Bay

## 3.1 World Overview

The playable map is the fictional U.S. state slice officially sold as 'Greater Citrine and the South Solara Coast' and called Solara by everyone who lives there.
The map is one continuous streamable world: city, suburbs, inland ridge, wetlands, gulf service coast, and a key chain connected by the Saffron Span and ferries.
You may load interiors as streamed sub-levels, but the player should not see a load screen when entering a shop, garage, or ordinary house. Large unique interiors (the Unfinished Queen, airport airside, Saltflat, Aurelia records floor) may use a short masked load if streaming budgets demand it, preferably hidden in an elevator or a long corridor.
The official in-world tourist slogan is: 'Solara: Light Up Your Life.' Locals amend it in graffiti to 'Light Up Your Bills.'
The unofficial criminal name for the money-and-shipping current along the coast is the Gold Tide. It is not a formal gang. It is a pattern. The Tide Ledger is a machine-readable picture of that pattern.
North is inland ridge and the welcome center. South and east find the Keys. West finds the Gulfveil service coast and open gulf water. The Atlantic-facing (or Atlantic-analogue) beaches are on the eastern and southeastern edge of Citrine Bay. You may treat Solara as a Florida-like peninsula without copying Florida's real map.
Do not reproduce any real city's block layout. Invent the street grid. Use a logical hierarchy: highways, arterials, collectors, alleys, dirt cuts, and waterways.
Name every major road in a road-name table. Examples: Palmetto Loop (ring highway), Ocean Avenue, Ledger Boulevard, Flamboyán Street, Cattle Line Road, Reach Causeway, Saffron Span, Palisades Drive, Mirage Line, Gulfveil Service Road.
The world must support travel without loading between a downtown bank, a mangrove channel, and a key dock in a single session.
Fast travel exists via metro (limited stations), taxis, ferries, and a later helicopter taxi, plus owned vehicles stored at safehouses. Fast travel is disabled during wanted states and during most missions.
Map edges are water, a state line welcome center, and military or wilderness fences. Use gentle turn-arounds, patrol boats, or 'leaving the story area' warnings rather than invisible walls in the middle of a highway.
A New Game starts Camila in Little Cartagena at dawn. Wade's introduction follows in Heatridge, then the handoff that binds them. After the opening, free roam opens in stages so the full Keys and refinery are not dumped on a new player in hour one. The full map is open by the end of Act 1, with a few restricted interiors remaining.

## 3.2 World Size and Budget Guidance

Design for a playable land-and-island footprint on the order of a medium open-world action game, not a whole real state at 1:1.
Compress travel times so a drive from Heatridge Town to Amber Pier is exciting and long enough to play a radio song or two, not a 90-minute commute simulator. A reasonable target is 8-12 minutes by fast car across the long diagonal, 15-20 by a slow truck, shorter by helicopter.
Water should feel big. Boat trips to outer reefs can be longer and calmer on purpose.
If the developer must cut, cut barren scrub repeats first, not unique districts or interiors.
Use modular kits: coastal deco, tropical vernacular, mid-century suburb, glass luxury, port industrial, key cottage, stilt wood, ranch tin, campus brutalism, lantern commercial.
Every district kit needs: a unique skyline silhouette, a unique ground material palette, unique props, unique ambient audio, and at least one landmark you can recognize from a distance.

## 3.3 Regions

Shared rules for every region: a player dropped here with no HUD should guess the district family within ten seconds; provide at least one legal business, one illegal opportunity, one viewpoint, and one ambient event unique to the region; population density must vary by time of day (see 3.9), so a beach is not equally packed at 4 a.m. unless a specific event is running; traffic mix must match the place (trucks in Iron Dock and Gulfveil, convertibles in Amber Shore, dirty pickups in Heatridge, golf carts and scooters in the Keys); police livery and agency change by county, and city cops are not the primary agency in Ridge County.

### 3.3.1 Citrine Bay Core

- Region ID: `region.citrine_core`
- County: Palmetto County
- Playable size guidance: Large urban, roughly 8x7 km of playable streets plus waterways.
- Character and vibe: Dense coastal metropolis: towers, canals, tourist arteries, and older brick downtown.
- Travel and infrastructure: Grid plus diagonal beach avenues, elevated metro stubs, water taxis, and a ring highway called the Palmetto Loop.
- Threats and friction: Gang turf disputes at night, aggressive parking enforcement by day, Palladium Ward in corporate zones.
- Wildlife signature: Gulls, pigeons, escaped iguanas on seawalls, rats in alleys.
- Weather notes: Hottest urban heat-island in the state. Sudden afternoon squalls drain badly in the canal district.
- Audio signature: Club bleed from Mirage Strip, buskers in Old Mission, traffic drones.

### 3.3.2 Amber Shore and the Beach Cities

- Region ID: `region.amber_shore`
- County: Palmetto County
- Playable size guidance: Long coastal strip about 14 km, slim inland depth.
- Character and vibe: Postcard sand, pastel hotels, boardwalk scams, and a quieter residential beach to the north.
- Travel and infrastructure: Ocean Avenue, beach tram, bike lanes, rented convertibles, and a pedestrian pier.
- Threats and friction: Pickpockets, illegal street races after midnight, rip currents (swimming fail state in rough surf).
- Wildlife signature: Pelicans, sandpipers, ghost crabs, occasional manatees near warm outfalls.
- Weather notes: Sea breeze most afternoons. Glare is extreme at golden hour.
- Audio signature: Tourist pop, salsa covers, ice-cream truck chimes.

### 3.3.3 Iron Dock and Port Solara

- Region ID: `region.iron_dock`
- County: Palmetto County
- Playable size guidance: Industrial waterfront about 6x4 km including slipways.
- Character and vibe: Cranes, containers, fish houses, union halls, and after-hours chop shops.
- Travel and infrastructure: Wide truck boulevards, rail spurs, restricted port gates, workboats.
- Threats and friction: Union enforcers, dock gangs, container mazes, customs patrols.
- Wildlife signature: Cats, gulls, fish crows, the odd gator in drainage canals.
- Weather notes: Salt fog at dawn. Oil-slick rainbows after rain.
- Audio signature: Shift horns, welding, Spanish and Haitian Creole radio from lunch trucks.

### 3.3.4 Little Cartagena and the River Wards

- Region ID: `region.little_cartagena`
- County: Palmetto County
- Playable size guidance: Medium urban village, about 3x3 km, dense interiors.
- Character and vibe: Tight streets, murals, domino parks, bakeries, and a community that has survived three hurricanes and two rezonings.
- Travel and infrastructure: Narrow one-ways, scooters, packed buses, alley cut-throughs.
- Threats and friction: Street crews at night, but also strong neighborhood watch. Outsiders in flashy cars get noticed.
- Wildlife signature: Parrots in ficus trees, stray dogs that know regulars, backyard chickens.
- Weather notes: Shade is precious. Flooding at king tide on River Street.
- Audio signature: Vallenato, salsa, church bells on Sunday, kids' birthday DJs on Saturday.

### 3.3.5 North Palisades

- Region ID: `region.north_palisades`
- County: Palmetto County
- Playable size guidance: Low-density coastal ridge, about 7x3 km.
- Character and vibe: Gated waterfront estates, private docks, hedge geometry, and quiet money.
- Travel and infrastructure: Winding scenic roads, private security gates, guest-list marinas, helicopter pads on the largest lots.
- Threats and friction: Palladium Ward patrols, motion lights, dogs, silent alarms with fast response.
- Wildlife signature: Peacocks that escaped a villa, herons, manicured nothing-else.
- Weather notes: Slightly cooler due to exposure and irrigation. Evening sea mist.
- Audio signature: Almost none outdoors. Occasional charity-gala string quartets.

### 3.3.6 White Heron and the Inland Suburbs

- Region ID: `region.white_heron`
- County: Palmetto County
- Playable size guidance: Sprawl belt about 12x8 km.
- Character and vibe: Cul-de-sacs, big-box corridors, high-school Friday lights, and HOA signage.
- Travel and infrastructure: Arterials, HOV jokes on the Loop, golf-cart pockets in age-restricted zones, endless parking lots.
- Threats and friction: Bored kids racing, domestic dispute random events, shopping-mall security.
- Wildlife signature: Ibises on lawns, coyotes at the canal edges, backyard alligators in HOA-denied ponds.
- Weather notes: Sprinkler rainbows. Lightning-prone in summer.
- Audio signature: Chain-restaurant playlists leaking into lots, marching bands in season.

### 3.3.7 Heatridge and Ridge County

- Region ID: `region.heatridge`
- County: Ridge County
- Playable size guidance: Large rural, about 20x16 km of roads, trails, and scrub, not every acre walkable in v1 but densely roaded.
- Character and vibe: Pine flatwoods, cattle fences, a fading speedway, churches, and meth-quiet backroads that are actually just poor and proud.
- Travel and infrastructure: Two-lane blacktop, dirt cuts, the Ridge Expressway, airboats at the wet edges, a short freight line.
- Threats and friction: Sheriff deputies who know every plate, illegal dumps, territorial ranch dogs, sinkhole shoulders.
- Wildlife signature: Deer, hogs, gators, cranes, snakes, buzzards.
- Weather notes: Hotter inland, spectacular lightning, smoke in wildfire season (a weather overlay).
- Audio signature: Country, gospel, a pirate metal station from a tower in the pines.

### 3.3.8 Mangrove Reach

- Region ID: `region.mangrove`
- County: Gulfveil County
- Playable size guidance: Wide wetlands with a few raised roads and stilt settlements, about 18x12 km of water and hammock.
- Character and vibe: Labyrinth water, boardwalk towns, research shacks, and places where a body would not be found quickly.
- Travel and infrastructure: Airboat, skiff, one raised highway (Reach Causeway), kayak trails, a tram to the visitor center.
- Threats and friction: Getting lost, gators, shallow props, park rangers, smugglers who do not like witnesses.
- Wildlife signature: The richest biome in the game: gators, wading birds, mosquitoes as a stamina tax at dusk, dolphins at the Gulf edge.
- Weather notes: Pop-up storms. Glass-calm mornings. Insect haze.
- Audio signature: Almost natural. A public-radio nature hour on one station.

### 3.3.9 The Saffron Keys

- Region ID: `region.saffron_keys`
- County: Keyward County
- Playable size guidance: Island chain spanning about 40 km of causeways and ferries, islands themselves compact.
- Character and vibe: A chain of named islands: resorts, conch cottages, a naval remnant, and a party cay that never really sleeps.
- Travel and infrastructure: Overseas Highway analogue called the Saffron Span, ferries, boats, scooters, one short airstrip on Paloma Key.
- Threats and friction: Drunk tourists, reef shallows, a smuggling clique, sudden weather that closes the Span.
- Wildlife signature: Tarpon, roosters, key deer analogues called paloma deer (fictional small deer), frigatebirds.
- Weather notes: The most beautiful and the most sudden storms. Dawn is cinematic on purpose.
- Audio signature: Steel pans that are slightly too loud, dancehall, marina rock.

### 3.3.10 Gulfveil Service Coast

- Region ID: `region.gulfveil`
- County: Gulfveil County
- Playable size guidance: Coastal-industrial about 10x6 km plus causeways to platforms visible but not all boardable in v1.
- Character and vibe: Oil-service yards, bait shops, fading motels, and a refinery that lights the night like a second city.
- Travel and infrastructure: Heavy trucks, crew boats, a company helipad, long straight service roads good for speed tests.
- Threats and friction: Plant security, toxic spill events (rare), union pickets, tired shift drivers.
- Wildlife signature: Fish around warm outfalls, feral cats, pelicans that ignore the smell.
- Weather notes: Chemical tang in certain winds. Spectacular flare-stack sunsets.
- Audio signature: Shift-change horns, a Tejano station, silence in the marsh between yards.

### 3.3.11 Lantern Row and Midtown East

- Region ID: `region.lantern_row`
- County: Palmetto County
- Playable size guidance: Dense 2x2 km plus surrounding midtown.
- Character and vibe: A tight East-Asian and pan-Pacific commercial spine that became a food destination and a late-night mahjong economy.
- Travel and infrastructure: Walkable, brutal parking, alley deliveries, rooftop access in missions.
- Threats and friction: Protection crews, kitchen-alley chases, rooftop HVAC mazes.
- Wildlife signature: Pigeons, a famous family of rooftop cats.
- Weather notes: Steam and awning shade. Neon in rain is a postcard and a driving hazard.
- Audio signature: Karaoke leak, late-night pop, delivery scooters.

### 3.3.12 Coral State University and Museum Mile

- Region ID: `region.csu`
- County: Palmetto County
- Playable size guidance: Campus plus museum strip, about 3x2 km.
- Character and vibe: Live oaks, brutalist lecture halls, a respected marine college, and donors who want their names on fountains.
- Travel and infrastructure: Bikes, campus shuttles, terrible game-day traffic.
- Threats and friction: Protest events, lab theft missions, overconfident frat drivers, museum after-hours security.
- Wildlife signature: Campus squirrels with no fear, a pond with a celebrity alligator the students named Professor Bite (joke NPC, do not kill; it is a running gag and a wanted incident if harmed).
- Weather notes: Shady and pleasant. Game-day tailgate smoke.
- Audio signature: Practice rooms, marching band, a left-of-the-dial student station.

## 3.4 Districts

Each district is a named, map-labeled sub-area with its own discovery flag, ambient bed, and crime/police weighting.
Discovering a district fills its name on the map and can trigger a one-line phone note from the partner or an in-world billboard joke.
Shared rules for every district: show the name once discovered (a hollow silhouette when nearby but unknown); unique street furniture so kits do not clone each other; enterable storefronts on the main street even if some are small shells; a written rooftop policy (Brickyard, High Steps, and Lantern Row are traversal-friendly; Palisades and most suburbs are not a parkour gym); legal parking, ticketable illegal parking, and at least one chase cut; a night lighting hero so the district reads in the dark; 4-6 unique ambient NPC types in the district asset; audio and particle cues that imply a signature smell (oil, fryer, mangrove, perfume, diesel) without a smell meter.

### 3.4.1 Old Mission

- District ID: `dist.old_mission`
- Parent region: Citrine Bay Core (`region.citrine_core`)
- Description: Historic plaza, coral-stone church, cobbles mixed with asphalt, tourist calesas that block traffic.
- Built form: Low-rise historic
- Gameplay hazards and opportunities: Pickpockets, wedding traffic, a bell tower sniper nest used in one mission.

### 3.4.2 Ledger District

- District ID: `dist.downtown_ledger`
- Parent region: Citrine Bay Core (`region.citrine_core`)
- Description: Banks, courthouses, the Solara Exchange clock tower, lunchtime suits.
- Built form: High-rise core
- Gameplay hazards and opportunities: White-collar crime, tight police response, underground parking chases.

### 3.4.3 The Canal Wards

- District ID: `dist.canal_wards`
- Parent region: Citrine Bay Core (`region.citrine_core`)
- Description: Venetian-aspiring canals from a 1920s land boom, some glamorous, some stagnant.
- Built form: Mixed waterfront mid-rise
- Gameplay hazards and opportunities: Boat escapes, flooding after storms, smuggling drop points under bridges.

### 3.4.4 Mirage Strip

- District ID: `dist.mirage_strip`
- Parent region: Citrine Bay Core (`region.citrine_core`)
- Description: Nightclub canyon, LED billboards, valet wars, 24-hour empanada windows.
- Built form: Nightlife corridor
- Gameplay hazards and opportunities: Bouncers, drunk drivers, celebrity-lookalike random events, club-back-alley deals.

### 3.4.5 Brickyard

- District ID: `dist.brick_yard`
- Parent region: Citrine Bay Core (`region.citrine_core`)
- Description: Former factories turned galleries and illegal lofts, a skate bowl in an old kiln.
- Built form: Post-industrial
- Gameplay hazards and opportunities: Warehouse raves, parkour rooftops, a crew that tags Palladium Ward vans.

### 3.4.6 Ember Civic Park

- District ID: `dist.civic_park`
- Parent region: Citrine Bay Core (`region.citrine_core`)
- Description: A long royal-palm park with a band shell and a Saturday market.
- Built form: Park and civic
- Gameplay hazards and opportunities: Parades, protests, sniper sightlines, lost-kid random events.

### 3.4.7 Southrail

- District ID: `dist.south_rail`
- Parent region: Citrine Bay Core (`region.citrine_core`)
- Description: Elevated tracks, a night market in the arches, good shortcuts.
- Built form: Transit edge
- Gameplay hazards and opportunities: Train-top set piece (scripted only), commuter crushes, rail-yard cargo.

### 3.4.8 Goldpoint

- District ID: `dist.goldpoint`
- Parent region: Citrine Bay Core (`region.citrine_core`)
- Description: New luxury condos with names that sound like perfume, a marina mall.
- Built form: New luxury
- Gameplay hazards and opportunities: Valet AI, private docks, a rooftop pool party mission.

### 3.4.9 Amber Pier

- District ID: `dist.amber_pier`
- Parent region: Amber Shore and the Beach Cities (`region.amber_shore`)
- Description: The postcard pier with a ferris wheel, bait shop, and a fried-shrimp palace.
- Built form: Tourist pier
- Gameplay hazards and opportunities: Stunt jumps off the pier are a fail into water; a legal dive platform exists for a challenge.

### 3.4.10 Hotel Row

- District ID: `dist.hotel_row`
- Parent region: Amber Shore and the Beach Cities (`region.amber_shore`)
- Description: A wall of hotels from faded deco to glass monsters.
- Built form: Beach hotels
- Gameplay hazards and opportunities: Service corridors, laundry chases, stolen-towel comedy, serious penthouse heists.

### 3.4.11 Sandalwood Beach

- District ID: `dist.sandalwood`
- Parent region: Amber Shore and the Beach Cities (`region.amber_shore`)
- Description: Family beach, volleyball courts, a lifeguard tower hierarchy.
- Built form: Public beach
- Gameplay hazards and opportunities: Lifeguard missions, shark-sighting hoaxes, volleyball minigame.

### 3.4.12 North Amber

- District ID: `dist.north_amber`
- Parent region: Amber Shore and the Beach Cities (`region.amber_shore`)
- Description: Quieter residential beach, mid-century houses on stilts, a surfer break.
- Built form: Residential beach
- Gameplay hazards and opportunities: House parties, surf challenge, king-tide flooding.

### 3.4.13 Cove Rental Village

- District ID: `dist.cove_rental`
- Parent region: Amber Shore and the Beach Cities (`region.amber_shore`)
- Description: Golf carts, t-shirt superstores, timeshare kiosks with predatory smiles.
- Built form: Tourist commercial
- Gameplay hazards and opportunities: Scooter chaos, timeshare-scam side mission, parking-lot races.

### 3.4.14 Port Authority Yard

- District ID: `dist.port_authority`
- Parent region: Iron Dock and Port Solara (`region.iron_dock`)
- Description: A gated official port with scanners, union rules, and a viewing overlook.
- Built form: Secure port
- Gameplay hazards and opportunities: Keycard infiltration, container cranes as vertical terrain, customs heat.

### 3.4.15 Fishhouse Wharf

- District ID: `dist.fish_house`
- Parent region: Iron Dock and Port Solara (`region.iron_dock`)
- Description: Working fish houses, ice, early trucks, a bar that opens at 6 a.m.
- Built form: Working waterfront
- Gameplay hazards and opportunities: Dawn missions, slippery decks, a legendary grouper photo collectible.

### 3.4.16 Container City

- District ID: `dist.container_city`
- Parent region: Iron Dock and Port Solara (`region.iron_dock`)
- Description: A maze of stacks, some legal, some a neighborhood of makeshift spaces.
- Built form: Industrial maze
- Gameplay hazards and opportunities: Vertical hide-and-seek, chop-shop interiors, gang lookouts.

### 3.4.17 Drydock Number 4

- District ID: `dist.drydock`
- Parent region: Iron Dock and Port Solara (`region.iron_dock`)
- Description: A huge ship in repair, scaffolding, sparks at night.
- Built form: Shipyard
- Gameplay hazards and opportunities: A late-game set piece inside the hull, fall hazards, welding glare.

### 3.4.18 Westyard

- District ID: `dist.westyard`
- Parent region: Iron Dock and Port Solara (`region.iron_dock`)
- Description: Chop shops, used-tire mountains, cash-only diners.
- Built form: Light industrial
- Gameplay hazards and opportunities: Street racing start points, dismantler businesses, sheriff incursions.

### 3.4.19 Plaza Flamboyán

- District ID: `dist.plaza_flamboyan`
- Parent region: Little Cartagena and the River Wards (`region.little_cartagena`)
- Description: The heart: domino tables, a bakery that never closed for a storm, a mural wall.
- Built form: Neighborhood plaza
- Gameplay hazards and opportunities: Community missions, festival days, a snitch who sits with the old men.

### 3.4.20 River Street

- District ID: `dist.river_street`
- Parent region: Little Cartagena and the River Wards (`region.little_cartagena`)
- Description: Low street that floods, palafito remnants, shrimp boats.
- Built form: Tidal street
- Gameplay hazards and opportunities: King-tide unique navigation, smuggling under the houses.

### 3.4.21 The High Steps

- District ID: `dist.high_steps`
- Parent region: Little Cartagena and the River Wards (`region.little_cartagena`)
- Description: Steep lanes and stair streets with laundry lines, a nightmare for cars, a dream for foot chases.
- Built form: Hill streets
- Gameplay hazards and opportunities: Foot pursuit tutorials, scooter-only alleys.

### 3.4.22 Orange Yards

- District ID: `dist.orange_yards`
- Parent region: Little Cartagena and the River Wards (`region.little_cartagena`)
- Description: A small public-housing cluster with a proud basketball court and mixed feelings about police cameras.
- Built form: Residential courts
- Gameplay hazards and opportunities: Pickup basketball minigame, tense wanted escapes, a story beat about cameras.

### 3.4.23 Palisades Drive

- District ID: `dist.palisades_drive`
- Parent region: North Palisades (`region.north_palisades`)
- Description: The postcard winding road with overlook pull-offs.
- Built form: Scenic ridge
- Gameplay hazards and opportunities: Sports-car traffic, cliff barriers, a famous stunt-jump rumor that is actually a bad idea.

### 3.4.24 Orchid Gate

- District ID: `dist.orchid_gate`
- Parent region: North Palisades (`region.north_palisades`)
- Description: The most exclusive gated community, with a faux-Mediterranean theme.
- Built form: Gated estates
- Gameplay hazards and opportunities: Guest-list social stealth, golf-course crossings, drone security in late game.

### 3.4.25 Heron Private Cay

- District ID: `dist.private_cay`
- Parent region: North Palisades (`region.north_palisades`)
- Description: A tiny island of three mansions and a staff dock, reachable by boat or a private bridge with a booth.
- Built form: Private island
- Gameplay hazards and opportunities: A mid-game heist, staff-only tunnels, tide-dependent beach path.

### 3.4.26 The Solara Club

- District ID: `dist.club_solara`
- Parent region: North Palisades (`region.north_palisades`)
- Description: An old-money beach club that pretends it is not a political machine.
- Built form: Private club
- Gameplay hazards and opportunities: Tennis minigame, charity-gala mission, kitchen infiltration.

### 3.4.27 White Heron Galleria

- District ID: `dist.heron_mall`
- Parent region: White Heron and the Inland Suburbs (`region.white_heron`)
- Description: A dying two-story mall with a thriving food court and a closed department-store husk used in a mission.
- Built form: Mall
- Gameplay hazards and opportunities: Mall-cop chases, parking-garage races, after-hours stealth.

### 3.4.28 Poinciana Grove

- District ID: `dist.culdesac_grove`
- Parent region: White Heron and the Inland Suburbs (`region.white_heron`)
- Description: Identical houses, different flags, a neighborhood app that reports 'suspicious vehicles'.
- Built form: Cul-de-sacs
- Gameplay hazards and opportunities: HOA heat is a joke wanted layer that can call real cops if you linger.

### 3.4.29 Big-Box Mile

- District ID: `dist.bigbox_mile`
- Parent region: White Heron and the Inland Suburbs (`region.white_heron`)
- Description: Category stores, a 24-hour supercenter, a gun-and-outdoor shop called Palmetto Outfitters (original brand).
- Built form: Retail sprawl
- Gameplay hazards and opportunities: Robbery options, forklift sandbox in the yard, endless parking AI.

### 3.4.30 Citrus Bowl / Friday Lights

- District ID: `dist.friday_lights`
- Parent region: White Heron and the Inland Suburbs (`region.white_heron`)
- Description: A high-school stadium and a minor-league park sharing a sea of asphalt.
- Built form: Sports complex
- Gameplay hazards and opportunities: A story mission on game night, parking-lot tailgate stealth, floodlight visibility.

### 3.4.31 Heron Canals

- District ID: `dist.canal_suburb`
- Parent region: White Heron and the Inland Suburbs (`region.white_heron`)
- Description: Backyard canals, small docks, kids on paddleboards, a weekend beer-canoe culture.
- Built form: Canal suburb
- Gameplay hazards and opportunities: Boat escapes into suburbia, gator-in-pool random events.

### 3.4.32 Heatridge Town

- District ID: `dist.heatridge_town`
- Parent region: Heatridge and Ridge County (`region.heatridge`)
- Description: A courthouse square, a diner that knows Wade, a pawn shop, a water tower with peeling paint.
- Built form: Small town
- Gameplay hazards and opportunities: Sheriff HQ, gossip as a mission hint system, weekend cruise-ins.

### 3.4.33 Pine Flat Speedway

- District ID: `dist.pine_speedway`
- Parent region: Heatridge and Ridge County (`region.heatridge`)
- Description: A fading short track where Wade used to win, now half a swap meet.
- Built form: Speedway
- Gameplay hazards and opportunities: Race legal and illegal, a story reunion, demolition-adjacent destruction derby activity.

### 3.4.34 Cattle Line Road

- District ID: `dist.cattle_line`
- Parent region: Heatridge and Ridge County (`region.heatridge`)
- Description: Long fences, cattle grids, a packing plant at the far end.
- Built form: Ranch roads
- Gameplay hazards and opportunities: Dirt handling, livestock as moving obstacles, a night poaching bounty (illegal in-world, with consequences).

### 3.4.35 Sinkhole Scrub

- District ID: `dist.sinkhole_scrub`
- Parent region: Heatridge and Ridge County (`region.heatridge`)
- Description: Sandy tracks, hidden sinks, a moonshine myth that is actually a stolen-goods pit.
- Built form: Scrub trails
- Gameplay hazards and opportunities: Off-road trials, a collectible bone yard, dust visibility.

### 3.4.36 Saltflat Reception Center (exterior + limited interior)

- District ID: `dist.ridge_prison`
- Parent region: Heatridge and Ridge County (`region.heatridge`)
- Description: A state prison on bleached ground, visible from the Expressway, with a visitor lot and a service road.
- Built form: Prison perimeter
- Gameplay hazards and opportunities: A late story infiltration, searchlights, a post-game bust-out challenge that is optional and brutal.

### 3.4.37 Chapel Cross

- District ID: `dist.chapel_cross`
- Parent region: Heatridge and Ridge County (`region.heatridge`)
- Description: A crossroads with three churches and one bar, because that is how the county works.
- Built form: Crossroads
- Gameplay hazards and opportunities: Funeral random event, choir-night cover for a meet.

### 3.4.38 Reach Visitor Center

- District ID: `dist.reach_visitor`
- Parent region: Mangrove Reach (`region.mangrove`)
- Description: Boardwalks, a clean museum, a concession stand, rangers who are not fools.
- Built form: Park gateway
- Gameplay hazards and opportunities: Ranger heat is its own layer, educational plaques that hide a collectible set.

### 3.4.39 Cattail Stilt Town

- District ID: `dist.stilt_town`
- Parent region: Mangrove Reach (`region.mangrove`)
- Description: A working village on stilts, generators, a general store, a church skiff.
- Built form: Stilt village
- Gameplay hazards and opportunities: Narrow docks, community that can hide you or turn you in based on reputation.

### 3.4.40 Blackwater Labyrinth

- District ID: `dist.blackwater_labyrinth`
- Parent region: Mangrove Reach (`region.mangrove`)
- Description: Unmarked channels where GPS is a suggestion and the map has 'local knowledge' fog until explored by boat.
- Built form: Wild mangrove
- Gameplay hazards and opportunities: Smuggler drops, getting lost as a real mechanic, research-blind bird blinds.

### 3.4.41 Old Hammock Camp

- District ID: `dist.hammock_camp`
- Parent region: Mangrove Reach (`region.mangrove`)
- Description: A raised hammock with ruins of a 1930s camp, now a hunting and camping activity hub.
- Built form: Hammock island
- Gameplay hazards and opportunities: Camping rest, hunting blinds, a ghost-story radio segment that is just wind.

### 3.4.42 Paloma Key

- District ID: `dist.paloma_key`
- Parent region: The Saffron Keys (`region.saffron_keys`)
- Description: The largest key: a small town, an airstrip, a harbor, roosters at 5 a.m.
- Built form: Key town
- Gameplay hazards and opportunities: Ferry terminal, dive shop, a mayor who is also a charter captain.

### 3.4.43 Conch Cottages

- District ID: `dist.conch_cottages`
- Parent region: The Saffron Keys (`region.saffron_keys`)
- Description: Candy-colored houses, no big chains allowed by ordinance, chickens with right of way.
- Built form: Residential key
- Gameplay hazards and opportunities: Scooter town, chicken road hazards, a quiet safehouse option.

### 3.4.44 Isla Fuego

- District ID: `dist.isla_fuego`
- Parent region: The Saffron Keys (`region.saffron_keys`)
- Description: The party cay: beach clubs, a lighthouse used as a DJ booth on illegal nights, no cars, only carts and boats.
- Built form: Party island
- Gameplay hazards and opportunities: A mid-game meet, drowning-risk drunk NPCs, a dawn cleanup contrast.

### 3.4.45 Fort Saffron (decommissioned)

- District ID: `dist.navy_remnant`
- Parent region: The Saffron Keys (`region.saffron_keys`)
- Description: A decommissioned coastal battery and a small Coast Guard station that is still active.
- Built form: Military remnant
- Gameplay hazards and opportunities: Coast Guard heat on water, a bunker interior, a restricted pier.

### 3.4.46 Outer Reef Anchorage

- District ID: `dist.outer_reef`
- Parent region: The Saffron Keys (`region.saffron_keys`)
- Description: Mooring field, wreck diving, a sandbar that appears at low tide as a secret path.
- Built form: Reef and wrecks
- Gameplay hazards and opportunities: Diving collectibles, boat grounding, a smuggler submarine rumor that is a small submersible in late game.

### 3.4.47 Flare Row

- District ID: `dist.flare_row`
- Parent region: Gulfveil Service Coast (`region.gulfveil`)
- Description: The refinery and tank farm, beautiful and lethal.
- Built form: Refinery
- Gameplay hazards and opportunities: Plant security, no-gun policies that the game still lets you break at high cost, a fire-hazard system.

### 3.4.48 Bait Mile

- District ID: `dist.bait_mile`
- Parent region: Gulfveil Service Coast (`region.gulfveil`)
- Description: Motels, bait shops, a famous smoked-fish shack, tired palm trees.
- Built form: Service strip
- Gameplay hazards and opportunities: Cheap safehouse, fishing tournaments, witness NPCs who saw everything and care about nothing.

### 3.4.49 Crew Yard

- District ID: `dist.crew_yard`
- Parent region: Gulfveil Service Coast (`region.gulfveil`)
- Description: Helicopter sheds, mud boats, a union hall, a company store.
- Built form: Oil service
- Gameplay hazards and opportunities: Helipad unlock, crew-boat handling, a strike side-story.

### 3.4.50 Lantern Spine

- District ID: `dist.lantern_spine`
- Parent region: Lantern Row and Midtown East (`region.lantern_row`)
- Description: The neon commercial street with hanging lanterns and a night market.
- Built form: Night market street
- Gameplay hazards and opportunities: Crowd density, food minigames, a mahjong parlor basement.

### 3.4.51 Midtown East

- District ID: `dist.midtown_east`
- Parent region: Lantern Row and Midtown East (`region.lantern_row`)
- Description: Offices mixed with walk-ups, the best dumplings, a parking war.
- Built form: Mixed midtown
- Gameplay hazards and opportunities: Office heists, alley chases into the Spine.

### 3.4.52 Campus Green

- District ID: `dist.campus_green`
- Parent region: Coral State University and Museum Mile (`region.csu`)
- Description: The quad, library steps, a union that actually organizes.
- Built form: Campus
- Gameplay hazards and opportunities: Lecture-hall interiors, protest missions, bike theft comedy.

### 3.4.53 Museum Mile

- District ID: `dist.museum_mile`
- Parent region: Coral State University and Museum Mile (`region.csu`)
- Description: Marine museum, art museum, a planetarium that is broke and beautiful.
- Built form: Museums
- Gameplay hazards and opportunities: After-hours heist, donor-gala social stealth, a planetarium laser-show joke mission.

### 3.4.54 Coral Marine Yard

- District ID: `dist.marina_college`
- Parent region: Coral State University and Museum Mile (`region.csu`)
- Description: Research vessels, tanks, a smell of brine and grant money.
- Built form: Marine campus
- Gameplay hazards and opportunities: A story beat about wetland data vs Aurelia Holdings, diving tutorial.

## 3.5 Landmarks

Landmarks are named points that appear on the map when discovered, can be photographed for a challenge set, and often support a viewpoint or mission.
A viewpoint is a landmark with a 'hold to survey' action that marks nearby undiscovered icons in a radius and plays a short look-at camera.
Shared rules for every landmark: discovery is a radius, a survey, or a mission mention (pre-mark with a hollow icon); at least half belong to the Solara Postcards set with a recommended time of day; skyline pieces (towers, cranes, flare stack, wheel, clock, span) are LOD heroes; never block a landmark with an invisible wall — use fences, water, or staff who turn the player around.

### 3.5.1 Solara Exchange Clock Tower

- Landmark ID: `lm.exchange_clock`
- Location hook: dist.downtown_ledger
- Description: A 1927 tower with a working clock and a maintenance stair used in a stealth climb.
- Gameplay uses: Viewpoint, mission route, collectible plaque

### 3.5.2 Ferrer Bridge

- Landmark ID: `lm.ferrer_bridge`
- Location hook: dist.canal_wards
- Description: A low bascule bridge that opens on a schedule and can trap or save you in chases.
- Gameplay uses: Dynamic traffic, mission timing

### 3.5.3 Aurelia Spire

- Landmark ID: `lm.aurelia_spire`
- Location hook: dist.goldpoint
- Description: The tallest residential tower, logo lit at night, penthouse belongs to a story target.
- Gameplay uses: Heist vertical, parachute jump, photo challenge

### 3.5.4 Ember Band Shell

- Landmark ID: `lm.band_shell`
- Location hook: dist.civic_park
- Description: An art-deco shell for concerts and political rallies.
- Gameplay uses: Story rally, concert side event

### 3.5.5 Amber Wheel

- Landmark ID: `lm.ferris`
- Location hook: dist.amber_pier
- Description: A ferris wheel visible from half the bay. Cabins can be ridden. A sniper would be a war crime in-world; do not design civilian-wheel mass-casualty gameplay.
- Gameplay uses: Ride minigame, viewpoint, date-night optional scene

### 3.5.6 Tower One

- Landmark ID: `lm.lifeguard_hq`
- Location hook: dist.sandalwood
- Description: The head lifeguard tower with a public observation deck.
- Gameplay uses: Swimming and rescue activities

### 3.5.7 The Four Sisters

- Landmark ID: `lm.crane_row`
- Location hook: dist.port_authority
- Description: Four giant container cranes with climbable service ladders in missions only (free-climb is a setting).
- Gameplay uses: Vertical set pieces

### 3.5.8 The Unfinished Queen

- Landmark ID: `lm.hull_4`
- Location hook: dist.drydock
- Description: A half-repainted cruise ship stuck in Drydock Number 4 for two years of plot-time.
- Gameplay uses: Late-game interior

### 3.5.9 The Storm Mural

- Landmark ID: `lm.flamboyan_mural`
- Location hook: dist.plaza_flamboyan
- Description: A community mural of the last great hurricane, with names of the lost in the waves. Treat it with respect. Tagging it is a reputation crime.
- Gameplay uses: Story photo, reputation

### 3.5.10 Panadería Rivas

- Landmark ID: `lm.bakery_24`
- Location hook: dist.plaza_flamboyan
- Description: Camila's emotional landmark. Coffee and guava. Open almost always.
- Gameplay uses: Safe conversation space, a mission start

### 3.5.11 The Orchid Gates

- Landmark ID: `lm.orchid_gates`
- Location hook: dist.orchid_gate
- Description: Ridiculous but effective iron and coral-stone gates with a floral motif.
- Gameplay uses: Infiltration landmark

### 3.5.12 Widow's Overlook

- Landmark ID: `lm.overlook`
- Location hook: dist.palisades_drive
- Description: A pull-off with a coin telescope and a memorial railing.
- Gameplay uses: Viewpoint, stunt-jump nearby but fenced

### 3.5.13 Heatridge Water Tower

- Landmark ID: `lm.water_tower`
- Location hook: dist.heatridge_town
- Description: Peeling letters, a climb challenge, Wade's teenage graffiti still faintly there.
- Gameplay uses: Climb, story beat

### 3.5.14 Pine Flat Lights

- Landmark ID: `lm.speedway_lights`
- Location hook: dist.pine_speedway
- Description: The old banks of lights that still work on Friday.
- Gameplay uses: Race night

### 3.5.15 Reach Causeway

- Landmark ID: `lm.causeway`
- Location hook: dist.reach_visitor
- Description: A long low concrete run across the wetlands, terrifying in storms, gorgeous at dawn.
- Gameplay uses: High-speed drive, weather hazard

### 3.5.16 Fuego Light

- Landmark ID: `lm.lighthouse`
- Location hook: dist.isla_fuego
- Description: A working lighthouse sometimes hijacked for parties.
- Gameplay uses: Mission, rave, viewpoint

### 3.5.17 Saffron Span

- Landmark ID: `lm.span`
- Location hook: region.saffron_keys
- Description: The long island highway with emergency cutouts and a famous mid-span fishing catwalk.
- Gameplay uses: Travel, fishing, storm closure

### 3.5.18 Stack Seven

- Landmark ID: `lm.flare`
- Location hook: dist.flare_row
- Description: The tallest flare stack, a navigation star at night.
- Gameplay uses: Visual anchor, plant mission

### 3.5.19 Hollis Planetarium

- Landmark ID: `lm.planetarium`
- Location hook: dist.museum_mile
- Description: A dome that still runs a 1980s star machine and a midnight laser night.
- Gameplay uses: Heist, joke mission

### 3.5.20 CSU Hark Library

- Landmark ID: `lm.library`
- Location hook: dist.campus_green
- Description: Brutalist ziggurat with a beautiful reading room and terrible stairs.
- Gameplay uses: Research, stealth

### 3.5.21 Old Mission Cathedral

- Landmark ID: `lm.cathedral`
- Location hook: dist.old_mission
- Description: Coral stone, a cracked bell, a roof under repair.
- Gameplay uses: Bell tower climb, wedding random event

### 3.5.22 Ledger Metro Hub

- Landmark ID: `lm.metro_hub`
- Location hook: dist.downtown_ledger
- Description: A half-finished metro the city opened anyway. Two useful lines in v1.
- Gameplay uses: Fast travel, chase spaces

### 3.5.23 Dawn Auction House

- Landmark ID: `lm.fish_market`
- Location hook: dist.fish_house
- Description: A shouting auction for the night's catch.
- Gameplay uses: Dawn ambience, a delivery mission

### 3.5.24 Galleria Atrium

- Landmark ID: `lm.mall_atrium`
- Location hook: dist.heron_mall
- Description: A dry fountain and a plexiglass elevator that still impresses children.
- Gameplay uses: Chase vertical

### 3.5.25 Citrus Bowl

- Landmark ID: `lm.stadium`
- Location hook: dist.friday_lights
- Description: High-school glory and a minor-league team called the Citrine Rays (invented).
- Gameplay uses: Game-night mission

### 3.5.26 Saltflat Floods

- Landmark ID: `lm.prison_lights`
- Location hook: dist.ridge_prison
- Description: The prison lighting dome visible from miles of scrub.
- Gameplay uses: Mood, late mission

### 3.5.27 Reach Observation Tower

- Landmark ID: `lm.visitor_tower`
- Location hook: dist.reach_visitor
- Description: A wooden tower with a ranger and a coin scope.
- Gameplay uses: Viewpoint, birding collectibles

### 3.5.28 Paloma Airstrip

- Landmark ID: `lm.airstrip`
- Location hook: dist.paloma_key
- Description: Short, palm-lined, wind-tricky.
- Gameplay uses: Flight unlock, smuggler landings

### 3.5.29 Paloma Charter Row

- Landmark ID: `lm.charter_docks`
- Location hook: dist.paloma_key
- Description: A line of competing captains and a board of faded world-record photos.
- Gameplay uses: Fishing, boat rental

### 3.5.30 Gulfveil Main Gate

- Landmark ID: `lm.refinery_gate`
- Location hook: dist.flare_row
- Description: A monumental company gate with a safety slogan that changes weekly.
- Gameplay uses: Infiltration start

### 3.5.31 Lantern Night Market

- Landmark ID: `lm.night_market`
- Location hook: dist.lantern_spine
- Description: Stalls that appear at 7 p.m. and vanish at 2 a.m.
- Gameplay uses: Food, crowd, a pickpocket tutorial better than downtown

### 3.5.32 Donor Fountain

- Landmark ID: `lm.csu_fountain`
- Location hook: dist.campus_green
- Description: A fountain with too many names and a student tradition of soap-suds pranks.
- Gameplay uses: Campus life, a prank side mission

### 3.5.33 Heron Cay Bridge

- Landmark ID: `lm.private_bridge`
- Location hook: dist.private_cay
- Description: A wooden-and-steel private bridge with a booth and a camera.
- Gameplay uses: Heist approach

### 3.5.34 Ward Lock 2

- Landmark ID: `lm.canal_lock`
- Location hook: dist.canal_wards
- Description: A working lock that changes water height and can be used cleverly in boat chases.
- Gameplay uses: Dynamic navigation

### 3.5.35 The Golden Horse Billboard

- Landmark ID: `lm.billboard_horse`
- Location hook: dist.mirage_strip
- Description: A rotating tacky mascot for a casino-adjacent club, climbed in a collectible set.
- Gameplay uses: Collectible, joke photo

### 3.5.36 Square Deal Pawn

- Landmark ID: `lm.pawn_harlan`
- Location hook: dist.heatridge_town
- Description: Wade used to pawn trophies here. The owner still has one.
- Gameplay uses: Story, buy-back unique item

### 3.5.37 Ridge Fire Tower / Pirate Mast

- Landmark ID: `lm.radio_tower`
- Location hook: region.heatridge
- Description: A fire lookout that also hosts a pirate radio transmitter.
- Gameplay uses: Radio story, viewpoint

### 3.5.38 Old Sub Pen

- Landmark ID: `lm.sub_pen`
- Location hook: dist.navy_remnant
- Description: A sealed pen with a rusted gate that opens in a late mission.
- Gameplay uses: Late-game interior

### 3.5.39 Low-Tide Road

- Landmark ID: `lm.sandbar`
- Location hook: dist.outer_reef
- Description: A sandbar path between two keys, only at low tide, marked on the map after discovery.
- Gameplay uses: Secret route

### 3.5.40 Hog Heaven BBQ & Chapel

- Landmark ID: `lm.hog_heaven`
- Location hook: dist.chapel_cross
- Description: A barbecue joint that was a chapel and might still be both.
- Gameplay uses: Meet location, food heal

### 3.5.41 Old Ice Plant

- Landmark ID: `lm.ice_plant`
- Location hook: dist.westyard
- Description: Brick ice plant now a rave and a rooftop skate.
- Gameplay uses: Activity hub

### 3.5.42 Westyard Tire Mountain

- Landmark ID: `lm.tire_mountain`
- Location hook: dist.westyard
- Description: A slightly illegal mountain of tires and a local dare.
- Gameplay uses: Stunt, fire hazard if you are stupid

### 3.5.43 Official Unofficial Domino Park

- Landmark ID: `lm.domino_park`
- Location hook: dist.plaza_flamboyan
- Description: Shade, arguments, the best intelligence network in the wards.
- Gameplay uses: Info broker

### 3.5.44 Staircase Madonna

- Landmark ID: `lm.high_steps_shrine`
- Location hook: dist.high_steps
- Description: A tile shrine on the longest stair, candles at night.
- Gameplay uses: Mood, a pickup note

### 3.5.45 Orange Yards Court

- Landmark ID: `lm.orange_court`
- Location hook: dist.orange_yards
- Description: Chain nets, painted three-point lines, lights that still work.
- Gameplay uses: Basketball

### 3.5.46 Goldpoint Marina Mall

- Landmark ID: `lm.marina_mall`
- Location hook: dist.goldpoint
- Description: Luxury retail on water, a valet who remembers plates.
- Gameplay uses: Shopping, heist recon

### 3.5.47 Arch Market

- Landmark ID: `lm.southrail_market`
- Location hook: dist.south_rail
- Description: Night stalls under the tracks.
- Gameplay uses: Food, black market booth after 11

### 3.5.48 Canal Photo Boats

- Landmark ID: `lm.canal_gondola`
- Location hook: dist.canal_wards
- Description: Not gondolas exactly, but they try. A chase hazard.
- Gameplay uses: Ambience, collision

### 3.5.49 The Palmetto Rialto

- Landmark ID: `lm.deco_cinema`
- Location hook: dist.old_mission
- Description: A restored deco cinema with a working organ and a midnight cult-film slot.
- Gameplay uses: Date optional, a meet

### 3.5.50 Palmetto County Courthouse

- Landmark ID: `lm.courthouse`
- Location hook: dist.downtown_ledger
- Description: Wide steps, too many cameras, a statue that gets dressed by pranksters.
- Gameplay uses: Story, protest

### 3.5.51 CBPD Central

- Landmark ID: `lm.police_hq`
- Location hook: dist.downtown_ledger
- Description: The main police HQ, not raidable in free roam without a story flag and a death wish.
- Gameplay uses: Wanted, one story mission

### 3.5.52 Ridge County Sheriff

- Landmark ID: `lm.sheriff_hq`
- Location hook: dist.heatridge_town
- Description: A low brick building with a kennel and a helicopter pad that usually has a sheriff bird.
- Gameplay uses: Wanted, a breakout support beat

### 3.5.53 Loop Trooper Station 4

- Landmark ID: `lm.trooper_post`
- Location hook: region.white_heron
- Description: A state trooper post on the Palmetto Loop.
- Gameplay uses: Highway wanted

### 3.5.54 Palladium Ward Headquarters

- Landmark ID: `lm.palladium_hq`
- Location hook: dist.goldpoint
- Description: Black glass, a tasteful logo, a garage of identical gray SUVs.
- Gameplay uses: Corporate security, a heist

### 3.5.55 Aurelia Holdings Campus

- Landmark ID: `lm.aurelia_campus`
- Location hook: dist.goldpoint
- Description: Low campus-like offices with a 'wetlands interpretive garden' that is mostly decking.
- Gameplay uses: Villain workplace

### 3.5.56 Sunloft Supercenter

- Landmark ID: `lm.supercenter`
- Location hook: dist.bigbox_mile
- Description: 24-hour retail organism.
- Gameplay uses: Robbery, supplies, forklifts

### 3.5.57 Palmetto Outfitters

- Landmark ID: `lm.outfitters`
- Location hook: dist.bigbox_mile
- Description: Legal hunting and fishing retail, some mission gear.
- Gameplay uses: Shopping

### 3.5.58 Poinciana Clubhouse

- Landmark ID: `lm.hoa_club`
- Location hook: dist.culdesac_grove
- Description: A pool, a committee, a camera policy.
- Gameplay uses: Comedy stealth

### 3.5.59 Lot C

- Landmark ID: `lm.tailgate`
- Location hook: dist.friday_lights
- Description: The lot where all deals happen on Friday.
- Gameplay uses: Story, races

### 3.5.60 Devil's Punch Sink

- Landmark ID: `lm.sink_lookout`
- Location hook: dist.sinkhole_scrub
- Description: A fence-broken sinkhole with water the color of tea.
- Gameplay uses: Viewpoint, a body-dump rumor used in a mission

### 3.5.61 Ridge Packing Co.

- Landmark ID: `lm.packing`
- Location hook: dist.cattle_line
- Description: A smell and a night shift.
- Gameplay uses: Infiltration

### 3.5.62 Sawfish Boardwalk

- Landmark ID: `lm.visitor_boardwalk`
- Location hook: dist.reach_visitor
- Description: A clean loop with educational signs and hidden tags underneath.
- Gameplay uses: Collectibles, family NPCs

### 3.5.63 Cattail General

- Landmark ID: `lm.general_store`
- Location hook: dist.stilt_town
- Description: Fuel, ice, gossip, a post-office window.
- Gameplay uses: Supplies, reputation

### 3.5.64 University Blind 3

- Landmark ID: `lm.research_shack`
- Location hook: dist.blackwater_labyrinth
- Description: A CSU research shack on pilings, sometimes occupied.
- Gameplay uses: Story science, hideout

### 3.5.65 Paloma Ferry House

- Landmark ID: `lm.ferry`
- Location hook: dist.paloma_key
- Description: The official way on and off if you do not have a boat or a death-wish car on the Span in a storm.
- Gameplay uses: Travel

### 3.5.66 The Rooster Mayor

- Landmark ID: `lm.roosters`
- Location hook: dist.conch_cottages
- Description: A specific rooster that walks like it holds office. Hitting it is a local scandal.
- Gameplay uses: Joke, reputation

### 3.5.67 Coast Guard Pier

- Landmark ID: `lm.cg_pier`
- Location hook: dist.navy_remnant
- Description: Active, polite, heavily armed if you are not polite.
- Gameplay uses: Water wanted

### 3.5.68 Lina's Smokehouse

- Landmark ID: `lm.smoked_fish`
- Location hook: dist.bait_mile
- Description: The best smoked fish in Gulfveil and a silent partner in a small smuggling joke.
- Gameplay uses: Heal, intel

### 3.5.69 Local 441 Hall

- Landmark ID: `lm.union_hall`
- Location hook: dist.crew_yard
- Description: Folding chairs, coffee, a strike board.
- Gameplay uses: Side story

### 3.5.70 Crew Pad North

- Landmark ID: `lm.helipads`
- Location hook: dist.crew_yard
- Description: A public-ish work helipad that becomes available with a license or a stolen key.
- Gameplay uses: Aviation

### 3.5.71 Midnight Orchid Karaoke

- Landmark ID: `lm.karaoke`
- Location hook: dist.lantern_spine
- Description: A karaoke palace with private rooms used for deals.
- Gameplay uses: Social, a mission

### 3.5.72 Basement Tiles

- Landmark ID: `lm.mahjong`
- Location hook: dist.lantern_spine
- Description: An unmarked mahjong room, invitation or infiltration.
- Gameplay uses: Gambling minigame, debt story

### 3.5.73 The Open Ocean Tank

- Landmark ID: `lm.marine_tank`
- Location hook: dist.museum_mile
- Description: A big tank with a tunnel. Do not fire guns here. The game should scold you.
- Gameplay uses: Heist, morality joke

### 3.5.74 CSU Boathouse

- Landmark ID: `lm.boathouse`
- Location hook: dist.marina_college
- Description: Research skiffs and a mural of a manatee.
- Gameplay uses: Boat tutorial

### 3.5.75 Hotel Ambrosia

- Landmark ID: `lm.hotel_royal`
- Location hook: dist.hotel_row
- Description: The grand dame hotel, slightly faded, perfect lobbies.
- Gameplay uses: Heist, suites, a jazz bar

### 3.5.76 The Slick

- Landmark ID: `lm.hotel_new`
- Location hook: dist.hotel_row
- Description: A new design hotel that looks like a razor.
- Gameplay uses: Penthouse, club

### 3.5.77 Sandalwood Courts

- Landmark ID: `lm.volleyball`
- Location hook: dist.sandalwood
- Description: Professional sand, pickup games, a tournament weekend.
- Gameplay uses: Sport

### 3.5.78 North Amber Break

- Landmark ID: `lm.surf_break`
- Location hook: dist.north_amber
- Description: A surfable break when the swell flag is up.
- Gameplay uses: Surf activity

### 3.5.79 Forever Sun Preview Center

- Landmark ID: `lm.timeshare`
- Location hook: dist.cove_rental
- Description: A timeshare trap with juice and a 90-minute pitch. A side mission lets you rob the pitch or endure it for intel.
- Gameplay uses: Comedy mission

### 3.5.80 Palisades Links

- Landmark ID: `lm.golf`
- Location hook: dist.club_solara
- Description: A seaside course, dress code, balls that go in the water constantly.
- Gameplay uses: Golf, crossing

### 3.5.81 Club Courts

- Landmark ID: `lm.tennis`
- Location hook: dist.club_solara
- Description: Clay and hard courts, gossip as a resource.
- Gameplay uses: Tennis

### 3.5.82 Southrail Station

- Landmark ID: `lm.metro_south`
- Location hook: dist.south_rail
- Description: The useful metro stop with a leaky roof.
- Gameplay uses: Fast travel

### 3.5.83 Palmetto Bus Depot

- Landmark ID: `lm.bus_depot`
- Location hook: dist.south_rail
- Description: Night buses, a locker mission, a priest of lost luggage.
- Gameplay uses: Mission, travel

### 3.5.84 Solara International (SOL)

- Landmark ID: `lm.airport`
- Location hook: region.citrine_core
- Description: A medium international airport on filled land, with a public observation deck and restricted airside.
- Gameplay uses: Missions, flight, wanted

### 3.5.85 Runway Inn

- Landmark ID: `lm.airport_hotel`
- Location hook: region.citrine_core
- Description: A hotel whose windows rattle in a satisfying way.
- Gameplay uses: Meet, cheap rest

### 3.5.86 Stack Chapel

- Landmark ID: `lm.container_church`
- Location hook: dist.container_city
- Description: A church in three painted containers. Real services on Sunday.
- Gameplay uses: Mood, a hide

### 3.5.87 The 6 A.M. Club

- Landmark ID: `lm.ice_bar`
- Location hook: dist.fish_house
- Description: A bar for people who already finished work.
- Gameplay uses: Intel, Wade likes it more than he admits

### 3.5.88 Station 12

- Landmark ID: `lm.fire_station`
- Location hook: dist.brickyard
- Description: A firehouse that responds to your worst vehicle ideas.
- Gameplay uses: World sim, a charity calendar joke

### 3.5.89 Our Lady of Tides Medical

- Landmark ID: `lm.hospital`
- Location hook: dist.downtown_ledger
- Description: The main hospital. Camila's brother spent time here. Respawn clinic.
- Gameplay uses: Story, respawn

### 3.5.90 Ward Clinic

- Landmark ID: `lm.clinic_cartagena`
- Location hook: dist.plaza_flamboyan
- Description: A small clinic Camila trusts more than the hospital billing department.
- Gameplay uses: Story, heal

### 3.5.91 Bay Pawn & Jewelry

- Landmark ID: `lm.pawn_city`
- Location hook: dist.mirage_strip
- Description: A neon pawn that buys foolishness.
- Gameplay uses: Fence, shopping

### 3.5.92 Wavehouse Studios

- Landmark ID: `lm.radio_building`
- Location hook: dist.downtown_ledger
- Description: A midtown building that hosts two radio stations and a failing TV morning show.
- Gameplay uses: Radio mission

### 3.5.93 SUN-6 Studios

- Landmark ID: `lm.tv_station`
- Location hook: dist.bigbox_mile
- Description: A local TV station with a helicopter and a weather team that is actually competent.
- Gameplay uses: News interruptions, a mission

### 3.5.94 Old Mission Cemetery

- Landmark ID: `lm.cemetery`
- Location hook: dist.old_mission
- Description: Tight above-ground vaults, a maze at night.
- Gameplay uses: Mood, a retrieval mission

### 3.5.95 Solara Botanical

- Landmark ID: `lm.botanical`
- Location hook: region.csu
- Description: A public garden with a closed orchid house used in a stealth meet.
- Gameplay uses: Stealth, beauty

### 3.5.96 Bay Critter Park

- Landmark ID: `lm.zoo_small`
- Location hook: dist.civic_park
- Description: A tiny zoo that is trying its best. Do not design cruelty gameplay.
- Gameplay uses: Ambience, a kids' field-trip event

### 3.5.97 Ridge Hobby Observatory

- Landmark ID: `lm.observatory_small`
- Location hook: region.heatridge
- Description: A dome club that meets on clear nights, good for a quiet meet.
- Gameplay uses: Meet, stargaze idle

### 3.5.98 Harlan's Rest (not Wade's)

- Landmark ID: `lm.junkyard`
- Location hook: dist.westyard
- Description: A junkyard whose owner is unrelated to Wade but everyone assumes otherwise.
- Gameplay uses: Parts, crusher hazard

### 3.5.99 City Impound

- Landmark ID: `lm.impound`
- Location hook: dist.westyard
- Description: Where loved cars go to wait. A full activity is stealing your car back.
- Gameplay uses: Impound system

### 3.5.100 Amber Lagoon

- Landmark ID: `lm.lagoon`
- Location hook: dist.north_amber
- Description: A calm lagoon for swimming and a paddle challenge.
- Gameplay uses: Swim, photo

### 3.5.101 End of the Pier Bait

- Landmark ID: `lm.pier_bait`
- Location hook: dist.amber_pier
- Description: The last shop on the pier, coffee like tar.
- Gameplay uses: Fishing

### 3.5.102 South Seawall Walk

- Landmark ID: `lm.seawall`
- Location hook: dist.goldpoint
- Description: A long seawall used by joggers and, at night, by people who need to talk without phones.
- Gameplay uses: Meets, running

### 3.5.103 Loop Substation West

- Landmark ID: `lm.power_sub`
- Location hook: region.white_heron
- Description: A power substation used in a blackout heist support mission.
- Gameplay uses: Sabotage support

### 3.5.104 Bay Treatment Plant

- Landmark ID: `lm.water_plant`
- Location hook: region.iron_dock
- Description: Ugly, important, climbable tanks in a mission.
- Gameplay uses: Utility mission

### 3.5.105 Ridge Control Weir

- Landmark ID: `lm.dam_small`
- Location hook: region.heatridge
- Description: A modest weir that changes a creek; used in a body-search mission.
- Gameplay uses: Search

### 3.5.106 The Last Palms Drive-In

- Landmark ID: `lm.drive_in`
- Location hook: region.heatridge
- Description: A living drive-in on weekends, a dead one on Mondays.
- Gameplay uses: Date, a meet in cars

### 3.5.107 Pine Flat Swap

- Landmark ID: `lm.flea`
- Location hook: dist.pine_speedway
- Description: Sunday swap meet in the speedway infield.
- Gameplay uses: Shopping, unique parts

### 3.5.108 State Welcome Center

- Landmark ID: `lm.border_joke`
- Location hook: region.heatridge
- Description: A welcome center on the north map edge with free juice and a film about oranges.
- Gameplay uses: Map edge, collectible maps

## 3.6 Interiors

Interiors are first-class spaces. A door that cannot be opened should look locked and, if it is never a space, should not be a full door animation tease unless it is a world joke.
Use an interaction prompt: 'Enter', 'Open (locked)', or 'Required: mission or key item'.
Interior audio should duck exterior traffic and apply an appropriate reverb.
NPCs inside shops have schedules: open hours, closing, and a 'we're closed' line.
Shared rules for every interior: prefer seamless door or elevator masks; include a spawn point, a navmesh, cover data if combat is possible, and a loot or interactable list; provide a clear exit and a failsafe teleport if the player falls out of the world; mark whether guns-drawn causes panic, an immediate wanted ping, or a private combat space; dropped weapons persist for a session-tuned time unless a cleaner would reasonably remove them; interiors with windows dim with time of day, black-box clubs do not.

### 3.6.1 Camila's Walk-up

- Interior ID: `int.safehouse_cami_start`
- Type: Safehouse
- Location: Little Cartagena, High Steps
- Description: A small apartment with a humming fridge, family photos, and a fire-escape that matters in the tutorial.
- Gameplay uses: Sleep, wardrobe, gun locker later, a balcony vantage

### 3.6.2 Wade's Bay-and-a-Half

- Interior ID: `int.safehouse_wade_start`
- Type: Safehouse
- Location: Heatridge Town, above a garage
- Description: Oil smell, trophies face-down, a couch that is also a bed.
- Gameplay uses: Sleep, garage access, a radio that only half works

### 3.6.3 Marina Locker House

- Interior ID: `int.safehouse_marina`
- Type: Purchasable safehouse
- Location: Goldpoint, after a mid-game purchase
- Description: A tidy lock-and-leave with a dock slip.
- Gameplay uses: Boat spawn, wardrobe, stash

### 3.6.4 Conch Cottage

- Interior ID: `int.safehouse_key`
- Type: Purchasable
- Location: Conch Cottages
- Description: A candy-colored cottage with a cistern and a hammock.
- Gameplay uses: Sleep, fishing rod rack, no garage but a scooter shed

### 3.6.5 Stilt Hide

- Interior ID: `int.safehouse_stilt`
- Type: Earned safehouse
- Location: Cattail Stilt Town
- Description: A single-room stilt house you can earn via reputation, not just cash.
- Gameplay uses: Boat, low heat decay bonus

### 3.6.6 Goldpoint Palms 41A

- Interior ID: `int.safehouse_penthouse`
- Type: Purchasable luxury
- Location: Goldpoint
- Description: A late-game penthouse that feels like winning and also like a target.
- Gameplay uses: Helipad access if owned, huge wardrobe, a party scene

### 3.6.7 Brickyard Loft

- Interior ID: `int.safehouse_warehouse`
- Type: Purchasable
- Location: Brickyard
- Description: An illegal loft with a roll-up door and a view of the kiln bowl.
- Gameplay uses: Vehicle indoor park for two, workshop bench

### 3.6.8 Panadería Rivas Interior

- Interior ID: `int.bakery_rivas`
- Type: Shop / story
- Location: Plaza Flamboyán
- Description: A long counter, a back kitchen, a tiny office with a saint and a shotgun.
- Gameplay uses: Missions, sit, buy food

### 3.6.9 Circle Diner

- Interior ID: `int.diner_ridge`
- Type: Shop / story
- Location: Heatridge Town
- Description: A circle-counter diner that knows everyone's order except yours, at first.
- Gameplay uses: Wade's booth, missions

### 3.6.10 Club Cinder

- Interior ID: `int.club_neon`
- Type: Club
- Location: Mirage Strip
- Description: A multi-level club with VIP, kitchen, and a surprisingly serious accounting office.
- Gameplay uses: Social stealth, dancing minigame, back-room deals

### 3.6.11 Hotel Ambrosia

- Interior ID: `int.hotel_ambrosia`
- Type: Hotel
- Location: Hotel Row
- Description: Lobby, kitchens, service spine, presidential suite, laundry, a jazz bar.
- Gameplay uses: Heist, rooms as short-rental rest

### 3.6.12 White Heron Galleria

- Interior ID: `int.mall`
- Type: Mall
- Location: White Heron
- Description: Two retail floors, a closed department store, security office, roof HVAC.
- Gameplay uses: Chase, shopping, after hours

### 3.6.13 Solara Marine Museum

- Interior ID: `int.museum_marine`
- Type: Museum
- Location: Museum Mile
- Description: Galleries, tank service tunnels, a donor vault of stolen antiquities that is a plot point.
- Gameplay uses: Heist

### 3.6.14 Bay Art Museum

- Interior ID: `int.museum_art`
- Type: Museum
- Location: Museum Mile
- Description: White rooms, a conservation lab, a loading dock.
- Gameplay uses: Heist, a forgery side story

### 3.6.15 Hollis Planetarium Interior

- Interior ID: `int.planetarium`
- Type: Unique
- Location: Museum Mile
- Description: Dome, projector, a basement of expired grant equipment.
- Gameplay uses: Heist / joke

### 3.6.16 Hark Library

- Interior ID: `int.library`
- Type: School
- Location: Campus
- Description: Stacks, rare-book room, a roof that students are not allowed on.
- Gameplay uses: Research, stealth

### 3.6.17 County Courthouse

- Interior ID: `int.courthouse`
- Type: Civic
- Location: Ledger District
- Description: Courtrooms, clerk basement, holding cells, a judge's chambers.
- Gameplay uses: Story, bust

### 3.6.18 CBPD Central Interior

- Interior ID: `int.police_hq`
- Type: Restricted
- Location: Ledger District
- Description: Lobby, bullpen, evidence, a garage, a roof. Limited access.
- Gameplay uses: Story only plus a post-game challenge

### 3.6.19 Sheriff Station

- Interior ID: `int.sheriff`
- Type: Restricted
- Location: Heatridge
- Description: Smaller, a jail wing, a kitchen with a famous pie, an armory.
- Gameplay uses: Story, bust

### 3.6.20 Saltflat Reception

- Interior ID: `int.prison`
- Type: Restricted
- Location: Ridge County
- Description: Intake, a yard glimpse, a service tunnel, a warden wing. Not a full prison sim.
- Gameplay uses: Late story, optional challenge

### 3.6.21 Port Authority Offices

- Interior ID: `int.port_office`
- Type: Restricted
- Location: Port
- Description: Customs, a union board, a viewing room, a server closet that matters.
- Gameplay uses: Infiltration

### 3.6.22 Stack Chop

- Interior ID: `int.container_chop`
- Type: Criminal business
- Location: Container City
- Description: A chop shop inside containers, a pit, a parts cage.
- Gameplay uses: Missions, player business later

### 3.6.23 Unfinished Queen Interiors

- Interior ID: `int.ship_hull`
- Type: Set piece
- Location: Drydock 4
- Description: Passenger decks in plastic, a dark engine crawl, a ballroom in scaffolding.
- Gameplay uses: Late mission

### 3.6.24 Villa Orquídea

- Interior ID: `int.mansion_orchid`
- Type: Residence
- Location: Orchid Gate
- Description: A target mansion with staff wing, panic room, dock, a ridiculous wine cave.
- Gameplay uses: Heist

### 3.6.25 Cay House Three

- Interior ID: `int.mansion_cay`
- Type: Residence
- Location: Heron Private Cay
- Description: Modern glass, staff tunnels, a tide garage for a boat.
- Gameplay uses: Heist

### 3.6.26 Solara Clubhouse

- Interior ID: `int.club_solara`
- Type: Club
- Location: North Palisades
- Description: Locker rooms, dining room, a members' library that is all tax dodge.
- Gameplay uses: Gala, tennis, kitchen

### 3.6.27 Aurelia Holdings Floors

- Interior ID: `int.aurelia_hq`
- Type: Corporate
- Location: Goldpoint campus and Spire offices
- Description: Open plan, a boardroom with a wetland model, a secure records floor.
- Gameplay uses: Multiple missions

### 3.6.28 Palladium Ward HQ

- Interior ID: `int.palladium`
- Type: Corporate security
- Location: Goldpoint
- Description: Training gym, armory, dispatch, a PR studio that films 'community' ads.
- Gameplay uses: Heist

### 3.6.29 Our Lady of Tides

- Interior ID: `int.hospital`
- Type: Hospital
- Location: Downtown
- Description: ER, billing (a joke and a bitterness), a roof pad, Camila's memory space in a wing.
- Gameplay uses: Respawn, story

### 3.6.30 Ward Clinic

- Interior ID: `int.clinic`
- Type: Clinic
- Location: Little Cartagena
- Description: Three rooms, a generator, a kind receptionist who is not a fool.
- Gameplay uses: Story, heal

### 3.6.31 Marine Lab

- Interior ID: `int.university_lab`
- Type: Lab
- Location: Coral Marine Yard
- Description: Tanks, a cold room, grant posters, a server of tide data.
- Gameplay uses: Story science

### 3.6.32 Midnight Orchid Rooms

- Interior ID: `int.karaoke`
- Type: Club
- Location: Lantern Spine
- Description: Private rooms, a kitchen, a cash office.
- Gameplay uses: Deals

### 3.6.33 Basement Tiles

- Interior ID: `int.mahjong`
- Type: Gambling
- Location: Lantern Spine
- Description: Smoke, low tables, a back door to a storm drain.
- Gameplay uses: Minigame, debt

### 3.6.34 Gulfveil Control Room

- Interior ID: `int.refinery_control`
- Type: Industrial
- Location: Flare Row
- Description: A control room, catwalks, a locker hall, a forbidden clean room.
- Gameplay uses: Mission, fire rules

### 3.6.35 Pine Flat Pits

- Interior ID: `int.speedway_pits`
- Type: Sports
- Location: Speedway
- Description: Pits, a tower, a locked parts room with Wade's old locker.
- Gameplay uses: Races, story

### 3.6.36 Old Mission Cathedral Interior

- Interior ID: `int.church_old`
- Type: Church
- Location: Old Mission
- Description: Nave, choir, a repair scaffolding, a crypt used once.
- Gameplay uses: Mood, one mission

### 3.6.37 Stack Chapel Interior

- Interior ID: `int.church_container`
- Type: Church
- Location: Container City
- Description: Humble and cared for.
- Gameplay uses: Sanctuary reputation

### 3.6.38 Wavehouse

- Interior ID: `int.radio`
- Type: Media
- Location: Downtown
- Description: Booths, a record closet, a roof antenna.
- Gameplay uses: Radio mission

### 3.6.39 SUN-6

- Interior ID: `int.tv`
- Type: Media
- Location: Big-Box Mile
- Description: News desk, weather wall, a helicopter shop.
- Gameplay uses: Mission

### 3.6.40 Sunloft Supercenter

- Interior ID: `int.supercenter`
- Type: Retail
- Location: Big-Box Mile
- Description: A full grocery-and-everything interior with a back warehouse.
- Gameplay uses: Shopping, robbery, forklift

### 3.6.41 Palmetto Outfitters

- Interior ID: `int.outfitters`
- Type: Retail
- Location: Big-Box Mile
- Description: Guns sold legally with a waiting-period fiction for some classes, camping gear, licenses.
- Gameplay uses: Shopping

### 3.6.42 Square Deal / Bay Pawn

- Interior ID: `int.pawn`
- Type: Retail
- Location: Multiple
- Description: Cages, a back room, a shooting-range joke in one location (unusable).
- Gameplay uses: Fence

### 3.6.43 Player Garages

- Interior ID: `int.garage_player`
- Type: Player
- Location: Attached to safehouses and a downtown parking tower
- Description: Lifts, a wall for plates, a radio, a parts bench.
- Gameplay uses: Stash vehicles, modest upgrades

### 3.6.44 Cuts and Current

- Interior ID: `int.barber`
- Type: Shop
- Location: Multiple districts
- Description: Barbers and salons as character customization.
- Gameplay uses: Appearance

### 3.6.45 Several original brands (see economy)

- Interior ID: `int.clothes`
- Type: Shop
- Location: Mall, Strip, Lantern, Keys
- Description: Changing rooms, theft is possible and stupid.
- Gameplay uses: Wardrobe

### 3.6.46 First Palmetto & others

- Interior ID: `int.bank`
- Type: Bank
- Location: Ledger District and suburbs
- Description: Lobbies, vaults in story only for two banks.
- Gameplay uses: Heist, ATM

### 3.6.47 Metro stations

- Interior ID: `int.metro`
- Type: Transit
- Location: Ledger and Southrail
- Description: Platforms, a service tunnel used once.
- Gameplay uses: Fast travel, chase

### 3.6.48 SOL Terminal

- Interior ID: `int.airport_terminal`
- Type: Transit
- Location: Airport
- Description: A compact terminal, baggage, a VIP lounge, airside beyond security.
- Gameplay uses: Missions

### 3.6.49 General Aviation Hangars

- Interior ID: `int.hangar`
- Type: Aviation
- Location: Airport and Paloma
- Description: Hangars for owned or stolen aircraft.
- Gameplay uses: Store planes

### 3.6.50 Paloma Ferry House

- Interior ID: `int.ferry_house`
- Type: Transit
- Location: Paloma Key
- Description: Ticket hall, a small museum of wrecks.
- Gameplay uses: Travel

### 3.6.51 Fuego Light Interior

- Interior ID: `int.lighthouse`
- Type: Landmark
- Location: Isla Fuego
- Description: Stairs, a lamp room, a DJ rig on illegal nights.
- Gameplay uses: Mission, party

### 3.6.52 Reach Visitor Center

- Interior ID: `int.visitor_center`
- Type: Park
- Location: Mangrove
- Description: Exhibits, a ranger office, a locked sample fridge.
- Gameplay uses: Story, licenses

### 3.6.53 Cattail General

- Interior ID: `int.general_cattail`
- Type: Shop
- Location: Stilt Town
- Description: Everything, including a shotgun under the counter that the owner is licensed for.
- Gameplay uses: Supplies

### 3.6.54 Additional estates (procedural shells + 6 unique layouts)

- Interior ID: `int.mansion_more`
- Type: Residence
- Location: North Palisades and Keys
- Description: Reuse modular rooms with unique art dressing.
- Gameplay uses: Burglary activity, story

### 3.6.55 Generic apartment shells

- Interior ID: `int.apartments`
- Type: Residence
- Location: Citywide
- Description: A set of 8 layouts for missions and burglary, plus unique story apartments.
- Gameplay uses: Missions

### 3.6.56 Generic office shells

- Interior ID: `int.offices`
- Type: Office
- Location: Downtown and midtown
- Description: 5 layouts, plus unique Aurelia floors.
- Gameplay uses: Missions

### 3.6.57 Sit-down interiors

- Interior ID: `int.restaurants`
- Type: Food
- Location: Citywide
- Description: A dozen restaurants you can actually enter, order, and sit in.
- Gameplay uses: Heal, meets, dates

### 3.6.58 Legal garages and paint

- Interior ID: `int.auto_shop`
- Type: Shop
- Location: Citywide
- Description: Service bays for cosmetic and performance shops.
- Gameplay uses: Upgrades

### 3.6.59 Dealership floors

- Interior ID: `int.car_dealership`
- Type: Shop
- Location: Amber, Downtown, Heatridge, Keys
- Description: Showrooms for legal purchases.
- Gameplay uses: Buy vehicles

### 3.6.60 Harbor Dealers

- Interior ID: `int.boat_showroom`
- Type: Shop
- Location: Marina and Paloma
- Description: A few boat interiors and docks.
- Gameplay uses: Buy boats

### 3.6.61 Legal ranges

- Interior ID: `int.gun_range`
- Type: Range
- Location: Westyard and Ridge
- Description: A shooting range activity and a training mission.
- Gameplay uses: Skill, licenses

### 3.6.62 Two gyms and a boxing gym

- Interior ID: `int.gym`
- Type: Gym
- Location: Brickyard, suburbs, Little Cartagena
- Description: Melee training and a fight night activity.
- Gameplay uses: Melee, story

### 3.6.63 Bait Mile and Loop motels

- Interior ID: `int.motel`
- Type: Lodging
- Location: Gulfveil and suburbs
- Description: Cheap rest, a few story rooms, a classic door-kick mission.
- Gameplay uses: Sleep, missions

### 3.6.64 Generic warehouses

- Interior ID: `int.warehouse`
- Type: Industrial
- Location: Iron Dock and Westyard
- Description: 6 layouts for missions, raves, and player business.
- Gameplay uses: Missions, businesses

### 3.6.65 CSU interiors plus a high school exterior-heavy with a gym interior

- Interior ID: `int.school`
- Type: School
- Location: Campus and Friday Lights
- Description: Gym, locker hall, a principal office used once.
- Gameplay uses: Missions

### 3.6.66 Station 12

- Interior ID: `int.firehouse`
- Type: Civic
- Location: Brickyard
- Description: A small firehouse you can tour; a charity calendar on the wall.
- Gameplay uses: Flavor

### 3.6.67 Impound

- Interior ID: `int.impound_office`
- Type: Civic
- Location: Westyard
- Description: A cage office and a lot.
- Gameplay uses: Retrieve vehicles

### 3.6.68 Old Sub Pen

- Interior ID: `int.sub_pen`
- Type: Military remnant
- Location: Fort Saffron
- Description: A wet, echoing pen.
- Gameplay uses: Late mission

### 3.6.69 Battery Bunker

- Interior ID: `int.bunker`
- Type: Military remnant
- Location: Fort Saffron
- Description: A concrete maze with bats (the animal) and a generator.
- Gameplay uses: Mission, collectible

## 3.7 Water, Tides, and the Coast

Solara is a water map as much as a road map. Boats are not a novelty unlock in the last hour; a small skiff is available early.
Implement a tide cycle (or a simplified two-level tide plus a king-tide weather event) so the Low-Tide Road sandbar and some beach paths appear and disappear.
Tide should be readable: a map overlay toggle, pier waterlines, and a phone widget.
Currents in channels can gently push boats. Open gulf has swell. Canals are calmer but can flood.
Swimming is first-class: surface swim, a modest dive meter, ladders, and drown fail if the meter breaks. A realism option can add cramp after long sprints into cold water.
Rip-current zones on rough days push the swimmer offshore; lifeguard flags communicate this. A rescue side activity exists.
Vehicle amphibious behavior: ordinary cars stall and fill in deep water; a few owned vehicles can be upgraded with snorkels for fording, not for ocean crossings.
Bridges and the Ferrer bascule: implement at least one opening bridge on a schedule and when a large boat approaches.
The Saffron Span can close in severe storms. Offer ferry or 'wait it out' or a dangerous crossing with a clear warning.
Fishing and diving hooks are in Section 5. The world must place fish schools, wreck markers, and pier rails that work with those systems.
Beaches need a wet-sand material, dry sand, footprints that fade, and umbrellas that flip in squalls.
Seawalls need ladders every so often so the player is never trapped in the water beside a six-foot wall for a kilometer.

## 3.8 Weather System

Weather is a state machine plus transitions, driven by a regional forecast service.
Citrine Bay, Ridge County, Mangrove Reach, and the Keys may differ: it can storm on the ridge while the keys are still gold.
Transitions must be visible: clouds build, wind rises, the first drops hit, then the squall.
Do not teleport the sun. Time of day and weather are independent enough to combine (clear night, rainy noon, etc.).
Lightning is a visual and a rare strike system that can hit tall poles and very unlucky boats. Do not frequent-strike the player as a cheap death.
Wetness: characters and cars get wet, then dry in sun. Footprints and tire sheen follow.
Driving: rain reduces grip by class (see vehicles). AI headlights and wipers come on.
Aircraft and wanted helicopters may be grounded in severe storms. This is a gameplay feature, not a bug. Tell the player with a radio news flash.
Forecasts appear on the phone and SUN-6 weather. Mission designers may lock or request weather, but should do so sparingly.
Shared rules for every weather preset: a unique rain/wind/insect/gull mix; particle budgets under a documented cap, with mesh and decals for puddles rather than insane drop counts; blend times in the data asset (typically 30-180 seconds, faster for squall onset); a regional tag (coastal, inland, keys, or global).

### 3.8.1 Weather Preset: Clear and Hot

- Preset ID: `weather.clear_hot`
- Look and feel: Hard shadows, heat shimmer on asphalt, lens dirt optional, cicadas inland.
- Gameplay effects: Max glare, tire heat, NPC shade-seeking

### 3.8.2 Weather Preset: Clear and Mild

- Preset ID: `weather.clear_mild`
- Look and feel: Winter-cool or post-front air, rare and beautiful.
- Gameplay effects: Best long-range sniper visibility, NPCs jog more

### 3.8.3 Weather Preset: Humid Haze

- Preset ID: `weather.humid_haze`
- Look and feel: White sky, shortened horizons, sweat post-process subtle.
- Gameplay effects: Reduced long-range contrast, AI slightly slower sprint recovery

### 3.8.4 Weather Preset: Partly Cloudy

- Preset ID: `weather.partly_cloudy`
- Look and feel: Moving shadows, tourist-perfect.
- Gameplay effects: Default nice day

### 3.8.5 Weather Preset: Overcast

- Preset ID: `weather.overcast`
- Look and feel: Flat light, richer colors in neon districts.
- Gameplay effects: Good for stealth in daytime, moodier photos

### 3.8.6 Weather Preset: Sea-Breeze Buildup

- Preset ID: `weather.sea_breeze_clouds`
- Look and feel: Afternoon towers over the coast, common.
- Gameplay effects: Often precedes a squall

### 3.8.7 Weather Preset: Light Rain

- Preset ID: `weather.light_rain`
- Look and feel: Wet roads begin, wipers, smell implied by audio (rain on hot dust).
- Gameplay effects: Handling slightly slick, NPC umbrellas

### 3.8.8 Weather Preset: Tropical Squall

- Preset ID: `weather.squall`
- Look and feel: A short violent rain with wind and low visibility, 8-20 minutes.
- Gameplay effects: Hydroplaning risk, boat spray, some outdoor NPCs flee

### 3.8.9 Weather Preset: Thunderstorm

- Preset ID: `weather.thunder_storm`
- Look and feel: Lightning, flood-prone streets actually puddle deep in Canal Wards and River Street.
- Gameplay effects: Lightning can start a rare scrub fire inland in drought, electronic devices get a static bark, wanted helicopters may ground

### 3.8.10 Weather Preset: King Tide / Minor Flood

- Preset ID: `weather.flood_king`
- Look and feel: Not always with rain. Water in low streets, canals invert.
- Gameplay effects: New boat paths, some cars stall in deep puddles, unique pickups appear under a pier

### 3.8.11 Weather Preset: Dawn Salt Fog

- Preset ID: `weather.fog_dawn`
- Look and feel: Especially Iron Dock and Keys.
- Gameplay effects: Stealth bonus, driving hazard, beautiful lights

### 3.8.12 Weather Preset: Heat Advisory

- Preset ID: `weather.heat_advisory`
- Look and feel: A rare extreme. HUD suggests water. Sprint drains faster if a realism option is on.
- Gameplay effects: NPCs go indoors, ice-cream vans thrive

### 3.8.13 Weather Preset: Inland Smoke

- Preset ID: `weather.wildfire_smoke`
- Look and feel: Ridge County in dry season, a brown-yellow filter, ash particles.
- Gameplay effects: Cough barks, reduced air support, a firefighter random event

### 3.8.14 Weather Preset: Post-Storm Gold

- Preset ID: `weather.post_storm`
- Look and feel: Broken clouds, debris, a special cleanliness to the air.
- Gameplay effects: Debris obstacles, some power outages, great photography

### 3.8.15 Weather Preset: Clear Night

- Preset ID: `weather.night_clear`
- Look and feel: A weather-plus-time preset: hard stars inland, washed-out stars in the core, wet-looking asphalt even when dry if humidity is high.
- Gameplay effects: Default night beauty

### 3.8.16 Weather Preset: Night Rain

- Preset ID: `weather.night_rain`
- Look and feel: The postcard neon-in-puddles mode.
- Gameplay effects: Slick, stealth footstep changes, gorgeous

## 3.9 Day and Night Cycle

A full day is tunable. Default recommendation: 48 real minutes per in-game 24 hours (2 minutes per in-game hour), with a setting for 24, 48, or 96 minutes, plus a pause-time option in photo mode and a 'wait' action on benches and in safehouses.
The player can sleep in beds to a chosen wakeup band: morning, noon, evening, night, or a specific hour.
Missions may pin a time window. If the player arrives off-window, they can wait or come back. Do not soft-lock.
Sun and moon arcs should be geographically plausible for a subtropical latitude: hard noon, short civil twilight, long warm evenings in summer if you implement seasons; if seasons are too much for v1, implement a single 'eternal late spring / early summer' with the event calendar providing variety.
Recommendation for v1: no full four-season cycle. Implement a weather-and-event calendar of 14 in-game days that loops, plus special story dates.

### 3.9.1 Hour-by-Hour World Behavior

Shared rules for every hour: lighting matches sun or moon altitude, and street lights stagger on at civil dusk and off at civil dawn so the city does not pop like a switch; traffic and pedestrian density pull from per-region curves on which this hour is a key, with indoor spill as shops open or close; ambient audio uses a bed for the hour band (pre-dawn, rush, noon, golden, evening, late); shops test this hour against open/close tables; mission directors who need this hour call WaitUntil or schedule a meet.

#### Hour 00:00 — Midnight

- World behavior: Thin crowds in the core, club spill on Mirage Strip, dead suburbs, maximum insect noise in the mangrove, drunk drivers weighted up.

#### Hour 01:00 — 1 a.m.

- World behavior: Last call approaches in some bars. Street-racing windows open in Westyard and on Ocean Avenue segments.

#### Hour 02:00 — 2 a.m.

- World behavior: The Strip is raw. Hotel service alleys are active. A good stealth window for offices that run cleaning crews.

#### Hour 03:00 — 3 a.m.

- World behavior: The quietest hour in White Heron. Port fish traffic begins to wake. Fog chance on the water.

#### Hour 04:00 — 4 a.m.

- World behavior: Bakers and fish houses. Camila's favorite hour in some dialogue. Cops drink gas-station coffee.

#### Hour 05:00 — 5 a.m.

- World behavior: Keys roosters. Civil dawn in summer. Joggers appear on the seawall. Shift change at the refinery.

#### Hour 06:00 — 6 a.m.

- World behavior: Dawn gold. The 6 A.M. Club fills. Traffic on the Loop begins. Photographers on Amber Pier.

#### Hour 07:00 — 7 a.m.

- World behavior: Rush hour starts. School buses in suburbs. Metro packed. A bad time to flee in traffic, a good time to vanish in it.

#### Hour 08:00 — 8 a.m.

- World behavior: Office arrivals, hotel breakfast, construction noise, legal businesses open.

#### Hour 09:00 — 9 a.m.

- World behavior: Tourist buses at Old Mission. Beaches still soft. Best official visiting hours for estates (social infiltration).

#### Hour 10:00 — 10 a.m.

- World behavior: Heat climbs. Shade-seeking begins. Delivery trucks double-park in Lantern Row.

#### Hour 11:00 — 11 a.m.

- World behavior: Brunch culture in Goldpoint and the beach. Church lets out on Sundays in several districts.

#### Hour 12:00 — Noon

- World behavior: Hard light, slow pedestrians, long lunch in Ledger District, sprinklers in Palisades.

#### Hour 13:00 — 1 p.m.

- World behavior: Peak beach if the weather is good. Peak heat inland. AI seeks shade and AC.

#### Hour 14:00 — 2 p.m.

- World behavior: Sea-breeze buildup often starts. A common squall window later in the afternoon.

#### Hour 15:00 — 3 p.m.

- World behavior: School-out traffic in White Heron. Museum crowds thin. Good time for campus missions.

#### Hour 16:00 — 4 p.m.

- World behavior: Early rush. Tourists return from the Keys. Ferry lines. Golden light begins in winter-like presets; in v1 default, light just begins to warm.

#### Hour 17:00 — 5 p.m.

- World behavior: Rush hour. Beautiful on Palisades Drive. Ugly on the Loop. Shift change everywhere.

#### Hour 18:00 — 6 p.m.

- World behavior: Golden hour. Beaches glow. A photographer's challenge window. Dinner reservations at the Club.

#### Hour 19:00 — 7 p.m.

- World behavior: Dusk. Headlights. Lantern Night Market assembles. Insect beds rise in the Reach.

#### Hour 20:00 — 8 p.m.

- World behavior: Night businesses own the city. Families in early suburbs. High restaurant density.

#### Hour 21:00 — 9 p.m.

- World behavior: Prime time for clubs to start filling, for quiet burglary in offices, for sheriff patrols on Cattle Line.

#### Hour 22:00 — 10 p.m.

- World behavior: Full night economy. Street-performance density on the pier. Private-security shift in Palisades is alert.

#### Hour 23:00 — 11 p.m.

- World behavior: Pre-midnight spike on the Strip. Late ferries. Some buses end. A good hour for deals at Basement Tiles.

### 3.9.2 Weekdays and Weekends

Implement a 7-day week. Name them normally. Some missions pin a weekday (Friday Lights, Sunday swap meet, Saturday plaza festivals).
Friday night and Saturday night have higher club and race weights.
Sunday morning has church traffic in Old Mission, Little Cartagena, and Chapel Cross, and a quieter Strip.
Weekday rush hours are stronger than weekend rush, but weekend beach traffic can exceed weekday tourist flow.
A simple holiday calendar can include: a Solara Statehood parade, a summer long-weekend boat chaos day, a charity gala week, and a hurricane-anniversary memorial (treat it seriously).

## 3.10 Wildlife and Nature

Wildlife is not just decoration. It sells the biome, supports hunting/fishing/photo activities, and creates rare dangers and jokes.
Use instanced ambient animals with sleep/wake. Do not simulate every ibis on every lawn at once.
Hunting is only legal in marked Ridge and hammock zones with a license, during allowed hours, with legal weapons. Poaching is possible and is a crime in-world.
Protected animals (paloma deer, manatees, sea-turtle nests, Professor Bite) have strong wanted/reputation penalties if harmed.
Do not implement animal cruelty as comedy, except slapstick that does no lasting harm (a peacock blocking a driveway, a raccoon in a dumpster).
Shared rules for every species: impostors or hidden at range and full animation closer, with no pop if possible; interactions are photograph, avoid, hunt (only if tagged huntable), or none; give a short unique set of calls and do not loop a single squawk every two seconds; mark nocturnal, diurnal, or crepuscular in the fauna data asset.

### 3.10.1 American Alligator

- Wildlife ID: `fauna.gator`
- Where it appears: Mangrove, canals, some suburban ponds, Gulfveil ditches
- Behavior: Ambient, can attack if provoked or if the player wades foolishly in marked waters
- Design note: Do not make them cartoon-aggressive in streets. A rare 'gator in a pool' event exists.

### 3.10.2 Rumored crocodile

- Wildlife ID: `fauna.crocodile_joke`
- Where it appears: Only a radio myth and one hard-to-find individual on an outer key, a unique animal
- Behavior: Photograph for a collectible
- Design note: Not a second common predator

### 3.10.3 Manatee

- Wildlife ID: `fauna.manatee`
- Where it appears: Warm outfalls, some lagoons
- Behavior: Never attack. Hitting one with a boat is a wanted and reputation penalty.
- Design note: Treat with care in animation and copy.

### 3.10.4 Dolphin

- Wildlife ID: `fauna.dolphin`
- Where it appears: Offshore and bay mouths
- Behavior: Ambient, follow boats sometimes
- Design note: Photo challenge

### 3.10.5 Brown pelicans and cousins

- Wildlife ID: `fauna.pelicans`
- Where it appears: Everywhere coastal
- Behavior: Dive animations, steal a fish from a pier sometimes
- Design note: Ambience

### 3.10.6 Gulls

- Wildlife ID: `fauna.gulls`
- Where it appears: Everywhere urban coastal
- Behavior: Steal food from a bench, explode in flocks if you run through them
- Design note: Ambience, comedy

### 3.10.7 White ibis

- Wildlife ID: `fauna.ibis`
- Where it appears: Lawns, parks, campuses
- Behavior: Probe turf in groups
- Design note: Suburban signature

### 3.10.8 Herons and egrets

- Wildlife ID: `fauna.heron`
- Where it appears: Water edges
- Behavior: Fly off with a complaint
- Design note: Photo

### 3.10.9 Frigatebirds

- Wildlife ID: `fauna.frigate`
- Where it appears: Keys
- Behavior: High soaring
- Design note: Beauty

### 3.10.10 Osprey

- Wildlife ID: `fauna.osprey`
- Where it appears: Nests on channel markers
- Behavior: Dive for fish
- Design note: Photo nest collectible

### 3.10.11 Bald eagle (rare)

- Wildlife ID: `fauna.eagle_rare`
- Where it appears: Ridge lakes and a Keys nest
- Behavior: Rare ambient
- Design note: Photo

### 3.10.12 Turkey vultures and black vultures

- Wildlife ID: `fauna.vultures`
- Where it appears: Highways, scrub
- Behavior: Circle roadkill, including yours
- Design note: Dark comedy

### 3.10.13 Naturalized parrots

- Wildlife ID: `fauna.parrots`
- Where it appears: Little Cartagena and Old Mission
- Behavior: Noisy flocks at dusk
- Design note: Neighborhood signature

### 3.10.14 Key roosters

- Wildlife ID: `fauna.roosters`
- Where it appears: Saffron Keys
- Behavior: 5 a.m. audio, road hazards
- Design note: The Rooster Mayor is unique

### 3.10.15 Chickens

- Wildlife ID: `fauna.chickens`
- Where it appears: Keys and some backyards in the Wards
- Behavior: Ambient
- Design note: Do not farm them as a joke about cruelty

### 3.10.16 Peacocks

- Wildlife ID: `fauna.peacocks`
- Where it appears: North Palisades escapees
- Behavior: Scream at dusk, block driveways
- Design note: Comedy

### 3.10.17 Paloma deer (fictional small key deer analogue)

- Wildlife ID: `fauna.paloma_deer`
- Where it appears: Paloma Key and Inner Keys, protected
- Behavior: Must not be harmed; huge penalty
- Design note: Invented species, treat as protected

### 3.10.18 White-tailed deer

- Wildlife ID: `fauna.deer`
- Where it appears: Ridge County
- Behavior: Hunt legally in season with a license in hunting areas
- Design note: Hunting system

### 3.10.19 Wild hogs

- Wildlife ID: `fauna.hogs`
- Where it appears: Ridge and mangrove hammocks
- Behavior: Hunt, can charge
- Design note: Hunting, danger

### 3.10.20 Coyotes

- Wildlife ID: `fauna.coyotes`
- Where it appears: Suburb edges and scrub
- Behavior: Night ambient, rarely threaten the player unless cornered
- Design note: Ambience

### 3.10.21 Raccoons

- Wildlife ID: `fauna.raccoons`
- Where it appears: Everywhere
- Behavior: Trash events, a trash-panda meme in the phone app
- Design note: Comedy

### 3.10.22 Opossum

- Wildlife ID: `fauna.opossum`
- Where it appears: Roads at night
- Behavior: Roadkill risk, play-dead animation if you get close
- Design note: Ambience

### 3.10.23 Armadillos

- Wildlife ID: `fauna.armadillos`
- Where it appears: Ridge
- Behavior: Burrow, road hazard
- Design note: Ambience

### 3.10.24 Green iguanas

- Wildlife ID: `fauna.iguanas`
- Where it appears: Seawalls and canals
- Behavior: Drop from trees sometimes (a known real-world joke in cold snaps; in Solara a cold snap is rare but a radio bit)
- Design note: Comedy

### 3.10.25 Turtles and tortoises

- Wildlife ID: `fauna.turtles`
- Where it appears: Roads and shores; sea turtles nest on certain beaches in a season event
- Behavior: Do not run them over; a nest-protection side event exists
- Design note: Care

### 3.10.26 Ghost crabs and land crabs

- Wildlife ID: `fauna.crabs`
- Where it appears: Beaches and Keys
- Behavior: Scatter from flashlight
- Design note: Ambience

### 3.10.27 Visible fish schools

- Wildlife ID: `fauna.fish_schools`
- Where it appears: Shallow water
- Behavior: Fishing and diving
- Design note: Systems

### 3.10.28 Sharks (rare, realistic)

- Wildlife ID: `fauna.sharks`
- Where it appears: Offshore and occasionally a beach closure event
- Behavior: A rare attack only in marked deep water if the player is bloody and lingering; never a cheap jump-scare every swim
- Design note: Respect, beach flags

### 3.10.29 Various snakes

- Wildlife ID: `fauna.snakes`
- Where it appears: Scrub and water
- Behavior: A bite is a medical status if realism is on, mostly ambient
- Design note: Hunting danger

### 3.10.30 Spectacled caiman (escaped, rare)

- Wildlife ID: `fauna.gators_small`
- Where it appears: A canal or two in the city
- Behavior: A unique photo
- Design note: Urban myth made small

### 3.10.31 Feral and loved cats

- Wildlife ID: `fauna.cats`
- Where it appears: Ports, Lantern rooftops, neighborhoods
- Behavior: A cat-photo collectible set
- Design note: Charm

### 3.10.32 Stray and owned dogs

- Wildlife ID: `fauna.dogs`
- Where it appears: Citywide
- Behavior: Owned dogs bark in Palisades; strays in docks may follow if you feed them; no gory dog violence
- Design note: Design rule: do not reward harming dogs

### 3.10.33 Squirrels and campus squirrels

- Wildlife ID: `fauna.squirrels`
- Where it appears: CSU and parks
- Behavior: Campus squirrels are fearless
- Design note: Comedy

### 3.10.34 Bats

- Wildlife ID: `fauna.bats`
- Where it appears: Dusk sky and Fort Saffron bunker
- Behavior: Ambience
- Design note: Mood

### 3.10.35 Mosquitoes (as a system, not as models in a swarm of 10,000 drawcalls)

- Wildlife ID: `fauna.mosquitoes`
- Where it appears: Mangrove at dusk, post-rain
- Behavior: A stamina and annoyance tax in certain biomes at certain hours unless repellent is used
- Design note: System

### 3.10.36 Professor Bite

- Wildlife ID: `fauna.professor_bite`
- Where it appears: CSU pond
- Behavior: A large alligator that is a running gag and a protected campus mascot-by-accident
- Design note: Harming him is a unique incident and a student riot joke on the radio

## 3.11 Living World Details

### 3.11.1 Schedules

Important named NPCs have schedules: work, home, bar, church, or a deal corner. The player can learn and exploit these.
Ambient NPCs use zone spawners with roles, not unique homes for every extra.
Public transit vehicles follow splines or a cheap traffic-path system and can be ridden on the metro and some buses and ferries.

### 3.11.2 Density and Streaming

Use an interest grid around the player and camera. Distant streets can be cheaper impostor traffic.
When the player enters a rooftop or a crane, extend vertical interest and keep the street somewhat alive below.
When the player is in a dense interior, sleep the far exterior but keep audio beds.

### 3.11.3 World Events Layer

Besides Section 5 random events, the world director can run district events: a parade, a beach festival, a protest outside Aurelia, a game night, a night market, a squall debris cleanup, a film shoot, a charity 5K, a Keys boat blessing, a speedway weekend, a king-tide warning.
These should be on the calendar and visible on the map when nearby, not teleporting into existence on top of the player's car.

### 3.11.4 Environmental Storytelling

Use props and short notes, not lore dumps, to show: hurricane scars, failed condo schemes, loved neighborhood gardens, Palladium Ward camera overreach, and the way money moves toward the water.
Do not litter the world with collectible text that all sounds like the same writer. Give notes a voice (a kid, a ranger, a bitter HOA chair, a dockworker).

### 3.11.5 Traversal Toys in the World

Stunt jumps are authored, marked faintly after discovery, and listed in challenges.
Underpass cuts, canal ladders, key sandbars, and High Steps stairs are everyday traversal, not collectibles.
A modest parkour set (vault, mantle, climb short ledges, ladder, fence hop) should work everywhere the geometry allows. Do not require a superhero kit.
Parachutes and wingsuits, if included, are late unlocks with legal restricted airspace rules near the airport and Palisades pads.

### 3.11.6 Restricted and Military Spaces

Restricted: Port airside yards, airport airside, Palisades private islands, Palladium HQ, Saltflat, Fort Saffron active pier, refinery clean zones, some Aurelia floors.
Entering them is a trespass wanted or a private-security heat, not always a full police chase at level one. Escalation depends on whether you are seen, armed, or in a vehicle.
Do not fill the map with unfun invisible military bases. A little restriction is spice. Too much is a fake open world.

### 3.11.7 Utilities and Destructibles

Destructible: glass, some wood fences, market stalls, small trees with a vehicle, hydrants that spray, and props marked breakable.
Not destructible in v1: load-bearing buildings, the Span, the cranes (except mission-scripted), and the cathedral.
A hydrant spray is comedy and a slight wanted ping in the city.
Power boxes can be shot or hacked in missions to dim a cluster of lights. Do not let the player black out the whole county with one box.
Gas stations can explode if abused. This is a high-heat event. Do not make it the easiest way to win a chase.

### 3.11.8 Signage and Language

Solara is bilingual-plus: English is default official, but Spanish is everywhere in Little Cartagena and common statewide; Haitian Creole appears on the docks and in some radio; other languages appear in Lantern Row.
All official signs can be English with occasional Spanish. Shop signs should feel local, not typo-English.
Invent original brands. Do not use slightly misspelled real global logos.

## 3.12 Map, GPS, and Discovery (World Side)

The in-world map is a slightly stylized cartographic object, not a satellite photo mush.
Fog of war or unvisited desaturation is optional in settings; default is a clean map with undiscovered labels hidden and undiscovered interiors hollow.
GPS is a diegetic phone and HUD breadcrumb. It must reroute around closures (storm Span, parade, bascule opening) when those systems are live.
The player can drop pins, save them, and share a pin to the partner AI ('Meet me here').
See Section 6 for UI details. The world team must provide road splines, restriction polygons, and closure hooks.

---

# 4. Characters and Story

## 4.1 Story Premise

GOLD TIDE is a complete single-player campaign about two partners and a coastline being sold out from under the people who live on it.
The through-line is the Tide Ledger: not a magic app, but a growing set of fragments, copies, and poisoned copies that describe bribes, shell companies, dock slots, and a charity mask called Bright Mangrove Fund.
The company at the center is Aurelia Holdings, a glossy developer led by Victor Lang, protected by a private security firm, Palladium Ward, and funded through respectable vehicles associated with fund manager Hester Qing.
A broker, Julian 'Mr. July' Mora, sells access. A lawyer, April Whitcomb, makes it legal-looking. A charity director, Paige Ellison, makes it kind-looking. A planner, Edwin Calder, once drew the maps that made the grab possible.
Camila Ortega entered this current because of a clinic bill and a courier job. Wade Harlan entered because of a debt and a car. They stay because the Ledger will not let them be small again, and because they start to owe each other.
The campaign is four acts and a short epilogue set: opening and first fragments; widening the board and losing a home; public war and big heists; personal endings and the last doors.
The player can lean public, federal, cynical, or vengeful. The story still converges on the same people, but who lives, who testifies, who gets paid, and whether River Street stands will differ.
There is no officially 'canon' cruel path. The intended pride path is competent, relatively precise, and loyal to a few people, not a saint's path and not a slaughter path.

## 4.2 Protagonists

### 4.2.1 Camila 'Cami' Ortega

- Age: 28
- Full name: Camila Rosa Ortega
- Home: a walk-up in the High Steps of Little Cartagena, Citrine Bay, State of Solara
- Work history: marina clerk, night courier, unofficial translator, the person families call when a form is in English and a clock is running
- Languages: English, Spanish, enough Portuguese to get into trouble, a little Creole she will not pretend is fluency
- Family: younger brother Mateo Ortega, who has a chronic condition and a medical bill that does not care about anyone's pride; extended family and neighbors who are not a single stereotype
- Skills in gameplay: slightly quieter footsteps, slightly better social-stealth windows, a calmer voice in talk prompts, equal shooting potential with a modest early edge in pistol accuracy
- Movement flavor: lighter sprint, a little faster vault on stairs and tight alleys; same verbs as Wade
- Vehicles she likes: scooters, tight cars, skiffs, anything that fits a narrow street
- Clothes: practical linen, a good jacket, work shoes that can run, later a formal look she can actually wear
- Voice: warm, precise when angry, funny in the kitchen, not a noir narrator
- Want: Mateo safe, the street not sold, a life that is not a series of envelopes
- Flaw: she will take a job to solve a room and discover she has agreed to a war
- Fear: becoming a person her neighbors only see on a screen
- Humor: dry, local, food-based, occasionally lethal in a conversation
- Combat barks: short, useful, not quip-every-kill
- Unique mission set: Hospital Corners, Brother Is a Word, Stay on River Street, The Promise, several social infiltrations
- Unique free-roam: a small bonus when buying food in Little Cartagena, a few unique greetings, a clinic interaction
- Do not write her as a 'female Trevor-opposite' or any other existing-game template. Write a specific woman from a specific street.

### 4.2.2 Wade Harlan

- Age: 34
- Full name: Wade Ellis Harlan
- Home: a bay-and-a-half in Heatridge Town, Ridge County, above a garage that smells like oil and instant coffee
- Work history: short-track racer, mechanic, a man who threw a heat once and has been paying in installments to a loan shark named Rooker
- Family: a mother who left the county, a father already gone, a speedway that acted like a family and then did not
- Skills in gameplay: a slightly stronger unarmed beat, a slightly better vehicle control on dirt and in a slide, equal shooting with a modest early edge in shotguns and in driving-mission scores
- Movement flavor: a heavier landing, the same vaults, a longer shoulder check
- Vehicles he likes: coupes, trucks, anything with a honest front end, boats when necessary, helicopters later with a student-pilot energy
- Clothes: pit shirts, a decent shirt he pretends not to own, always a rag in a pocket
- Voice: inland, not cartoon-rural, smarter than rich people expect, not eager to be liked
- Want: a clean line on a track, a debt that ends, a shop with an open sign that is legal
- Flaw: he will solve a problem with a car or a punch because talking feels like a track he already lost on
- Fear: being a story people in Heatridge tell about waste
- Humor: blunt, sometimes kind, sometimes a bad joke at the wrong funeral
- Combat barks: practical, a little heat, not a podcast
- Unique mission set: Heat on the Quarter Mile, Rooker missions, Pine Flat Reunion, Clean Line, several driving set pieces
- Unique free-roam: better prices at a couple of inland shops, unique speedway dialogue, a diner booth
- Do not write him as comic relief for Camila or as a silent wheel-man. He is a lead.

### 4.2.3 The Partnership

The third lead is the partnership itself. Give it a hidden trust value if you need to, but surface it in lines, orders followed, and whether someone comes back for a go-bag.
Trust rises when you revive, when you follow a plan you agreed to, when you do not use a neighborhood or a mechanic as a tool.
Trust falls when you leave someone down, when you take a cruel option they argued against, when you sell a witness they vouched for.
At very low trust, orders are slower, some ending doors close, and a partner may refuse a mission start until you talk in a safehouse.
Romance is optional, quiet, and not required for the good ending. A setting or a conversation can lock 'just partners' so the writing stops hinting if the player does not want it.
Switching characters in free roam is allowed after The Handoff, with a short world-travel or a meet-up. In missions, switch when the brief says so or at designed swap points.
In single-player, the AI partner must be competent: they hit shots they should hit, they do not block doorways as a lifestyle, they can drive a follow vehicle, and they can be told to wait.

## 4.3 Principal Supporting Characters

Shared rules for every named support: a unique face, a unique voice if voiced, a free-roam schedule if they exist in the world, and flags for alive, angry, allied, arrested, or dead. If this character can die, design a line and a board update, not a silent disappearance.

### 4.3.1 Inez Ruiz

- Role: Ally, hacker-locksmith
- Age band: 30s
- Primary places: A print-shop back room, later moving hides
- Writing and gameplay note: Dry, brilliant, allergic to speeches. The best mind in the player's orbit. Must not be reduced to a kidnap plot. Field work is rare and earned.

### 4.3.2 Mateo Ortega

- Role: Family
- Age band: early 20s
- Primary places: Clinic, High Steps, sometimes a bus
- Writing and gameplay note: Camila's brother. A full person with jokes and a temper, not a bill with a face. Off-limits as a gameplay weapon.

### 4.3.3 Tía Rivas

- Role: Community
- Age band: 50s-60s
- Primary places: Panadería Rivas
- Writing and gameplay note: Baker, informal mayor, will feed you and will also tell you when you are a disappointment.

### 4.3.4 Dr. Samir Padilla

- Role: Ally, science
- Age band: 40s
- Primary places: Reach, CSU Marine Yard
- Writing and gameplay note: A careful biologist. Translates wetlands into evidence. Not a a saint; he is tired and still shows up.

### 4.3.5 Priya Nand

- Role: Ally, press
- Age band: 40s
- Primary places: SUN-6
- Writing and gameplay note: A producer who will not air a rant. She wants documents, not a brand deal with a thief.

### 4.3.6 Agent Rowan Hale

- Role: Federal, complicated
- Age band: 40s-50s
- Primary places: a boring annex
- Writing and gameplay note: Tired, precise, not a partner in crime. The adult legal path.

### 4.3.7 Marin Voss

- Role: Rival
- Age band: late 30s
- Primary places: Palladium, a range, a garage
- Writing and gameplay note: Head of serious operations for Palladium Ward. Competent, self-justifying, sometimes unexpectedly professional. Not a super-soldier.

### 4.3.8 Keisha Pollard

- Role: Rival / possible successor
- Age band: 30s
- Primary places: Palladium
- Writing and gameplay note: Voss's quieter second. Less theater, more procedure. Dangerous if you only watched Voss.

### 4.3.9 Victor Lang

- Role: Antagonist, CEO
- Age band: 50s
- Primary places: Aurelia Spire, a cay, a breakfast podium
- Writing and gameplay note: Charming, former commerce official, sincerely fond of his myth. Calls a wetland a canvas. Not a cackler.

### 4.3.10 Hester Qing

- Role: Antagonist, money
- Age band: 40s-50s
- Primary places: Exchange, offices, a plane
- Writing and gameplay note: A fund manager who treats Solara as a vehicle. Calm, intelligent, not a brawler. Gets a smart last line.

### 4.3.11 Julian 'Mr. July' Mora

- Role: Broker
- Age band: 40s
- Primary places: Club Cinder, wherever a door is
- Writing and gameplay note: Soft-spoken, linen jacket, always takes a piece. A recurring deal, not a supernatural devil.

### 4.3.12 April Whitcomb

- Role: Lawyer, maybe a turn
- Age band: 40s
- Primary places: Courthouse, firm, lunch
- Writing and gameplay note: Aurelia's outside counsel. Almost believes her language. Can be threatened, turned, or made worse.

### 4.3.13 Paige Ellison

- Role: Charity mask, human
- Age band: 30s-40s
- Primary places: Solara Club, Goldpoint, a jazz bar
- Writing and gameplay note: Director of Bright Mangrove Fund. Complicit and scared. A confession is more useful than a corpse.

### 4.3.14 Edwin Calder

- Role: The old planner
- Age band: 70s
- Primary places: a Palisades garden
- Writing and gameplay note: He drew opportunity zones. Maybe regretful, maybe not. Alive is more interesting than dead.

### 4.3.15 Rooker

- Role: Loan shark
- Age band: 50s
- Primary places: Westyard, Heatridge
- Writing and gameplay note: Owns Wade's title at the start. Can die, be inverted, or be arrested. Not the main villain of the state.

### 4.3.16 Dolly Paredes

- Role: Ally, mechanic
- Age band: 30s
- Primary places: Pine Flat pits, later a shop
- Writing and gameplay note: A pit mechanic with a name and a mouth. Not a silent kidnap sack.

### 4.3.17 Lourdes Chen

- Role: Witness, captain
- Age band: 40s-50s
- Primary places: Paloma Key, the Span
- Writing and gameplay note: A jittery then steady charter captain who saw a barge in the wrong place.

### 4.3.18 Tasos 'Nets' Bell

- Role: Dock lieutenant
- Age band: 30s-40s
- Primary places: Cinder Spit, port
- Writing and gameplay note: Present at the first ambush. Better captured than buried, for intel.

### 4.3.19 Ray 'Postcard' Morin

- Role: Prison talker
- Age band: 50s
- Primary places: Saltflat
- Writing and gameplay note: Charming, already selling you. Wants a transfer you may not be able to keep.

### 4.3.20 Anton Varela

- Role: Old money, another devil
- Age band: 60s
- Primary places: a private club, a marina
- Writing and gameplay note: Will fund you to hurt Hester because he wants the same land with his architect.

### 4.3.21 Mr. Lamego's barge

- Role: Object-as-character
- Age band: n/a
- Primary places: Port
- Writing and gameplay note: Barge 12-Lamego is a place-name that should feel ugly and specific in conversation.

### 4.3.22 Professor Bite

- Role: Campus alligator, joke NPC
- Age band: unknown
- Primary places: CSU pond
- Writing and gameplay note: Do not kill. A running gag and a wanted incident if harmed.

### 4.3.23 The Rooster Mayor

- Role: Joke NPC
- Age band: rooster years
- Primary places: Conch Cottages
- Writing and gameplay note: Walks like it holds office. Hitting it is a local scandal.

### 4.3.24 A city commissioner

- Role: Mid-level machine
- Age band: 50s
- Primary places: civic offices, a canal boat
- Writing and gameplay note: Wanted a dock and a later job. Awkward, not a mastermind. Can be saved.

### 4.3.25 A union stevedore contact

- Role: Labor ally
- Age band: 40s-50s
- Primary places: Port, Local 441
- Writing and gameplay note: Helps if you respect the work. Not a gangster in a hard hat unless they choose to be.

### 4.3.26 Marin's driver / Victor's driver

- Role: Working people
- Age band: varies
- Primary places: cars, a barn, a cigarette
- Writing and gameplay note: Trained but human. A conversation can be more useful than a wreck.

## 4.4 Factions

Shared rules for every faction: a faction ID, a heat value, a can-be-allied flag, unique combat voicelines, and unique vehicles or uniforms if appropriate. Specify heat decay in the faction asset — street crews decay differently from Palladium, who may not forget.

### 4.4.1 Aurelia Holdings

- Type: Corporate developer
- Places: Goldpoint campus, Spire, sites along the Reach and River Street
- Description: The public face of the grab. Offices, lawyers, contractors, a wetlands garden that is mostly decking.
- Gameplay note: Not every employee is a villain. Combatants are security and a few knowing site bosses.

### 4.4.2 Palladium Ward

- Type: Private security
- Places: HQ in Goldpoint, gray SUVs, gala edges, a private range
- Description: The muscle and the cameras. Livery is tasteful and ominous. They are not the police, but they call them.
- Gameplay note: Escalation is professional. They use teams, not clown cars, at least at higher alert.

### 4.4.3 Bright Mangrove Fund

- Type: Charity mask
- Places: Solara Club, donor walls, school-supply crates that are not
- Description: A fund that talks like a garden and ships like a shell. Paige is the face.
- Gameplay note: Public unraveling is a story system, not only a cutscene.

### 4.4.4 Cinder Spit LLC and other shells

- Type: Paper companies
- Places: a spoil island, a barge, midtown 'art storage'
- Description: The names change. The pattern does not. Inez's board exists to make this readable.
- Gameplay note: Use a handful of memorable shells, not 400 unreadables.

### 4.4.5 Palmetto Kings

- Type: Street-to-port crew
- Places: Westyard, some docks, Lot C, a garage
- Description: A local crew with a face and a hierarchy. Not the secret rulers of Solara. They want pieces of the Tide, not a ideology.
- Gameplay note: Can be fought, bargained, or occasionally aligned against a shared annoyance.

### 4.4.6 Saffron Hook

- Type: Keys smuggling clique
- Places: Paloma, Isla Fuego, Outer Reef
- Description: Boats, parties, a territorial idea of the water. Tired crews, not pirates with parrots.
- Gameplay note: Reputation on the water matters. A bargain can work.

### 4.4.7 Tidewater residual / dock ambush crew

- Type: Port muscle
- Places: Iron Dock, Cinder Spit
- Description: The first ambush team. Nets is the name you may keep. They may fold into Kings or Hook later.
- Gameplay note: Useful early enemies with a specific look: work clothes, cheap radios.

### 4.4.8 CBPD (Citrine Bay Police Department)

- Type: City police
- Places: Central, street patrols, metro
- Description: A full wanted agency. Some honest, some tired, some bought. Do not write the entire department as one joke or one saint.
- Gameplay note: Livery unique. Response time tight in the core.

### 4.4.9 Ridge County Sheriff

- Type: County law
- Places: Heatridge, rural roads, a kennel, a bird
- Description: They know plates. A truce path can exist for Wade if he is decent. They are not your goons.
- Gameplay note: Different cars, different radio.

### 4.4.10 Solara State Troopers

- Type: Highway law
- Places: Palmetto Loop, causeways, Span
- Description: Serious on the big roads. Excellent pursuit cars. Less interest in a neighborhood argument.
- Gameplay note: Highway wanted feel.

### 4.4.11 Port Police and Customs

- Type: Port law
- Places: Port Authority Yard
- Description: A specialist agency. Bad to shoot on a dock full of workers.
- Gameplay note: Unique uniforms, barriers, a boat.

### 4.4.12 Airport Police

- Type: Airfield law
- Places: SOL
- Description: They know their concrete. Not fools in a terminal.
- Gameplay note: Unique wanted layer on airside.

### 4.4.13 Coast Guard (in-world analogue: Solara Coastal Service)

- Type: Water law
- Places: Fort Saffron active pier, cutters, keys
- Description: Polite, armed if you are not. Use the invented service name in UI to keep the world fictional, or a fully invented 'Solara Coastal Service' livery.
- Gameplay note: Call them Solara Coastal Service in all on-screen text.

### 4.4.14 Operation Citrus Veil / federals

- Type: Federal task force
- Places: a boring annex
- Description: A corruption probe that may eat you with your targets. Rowan Hale is the face.
- Gameplay note: Do not introduce them as a five-star toy in Act 1.

### 4.4.15 HOA and mall security

- Type: Comic-serious
- Places: Poinciana Grove, Galleria
- Description: They will call someone. They are not a wanted level, they are a spark.
- Gameplay note: Useful comedy, real consequence if ignored.

### 4.4.16 Neighborhood watch, Little Cartagena

- Type: Community
- Places: Plaza and steps
- Description: They notice flashy cars and strange faces. They can hide you if they love you.
- Gameplay note: Reputation is a system here, not a vibe only.

### 4.4.17 Local 441 and port labor

- Type: Labor
- Places: Port, union hall, Gulfveil
- Description: Allies if respected. Not a gang.
- Gameplay note: A strike side-story can live in free roam.

### 4.4.18 CSU campus safety

- Type: Campus
- Places: Coral State University
- Description: Light, then serious if you draw a gun near a quad.
- Gameplay note: A unique livery and a terrible golf cart.

### 4.4.19 Park Rangers (Reach)

- Type: Rangers
- Places: Mangrove Reach
- Description: Not fools. A unique heat if you poach or wreck a boardwalk.
- Gameplay note: Khaki, boats, a patient anger.

### 4.4.20 Refinery / plant security

- Type: Industrial
- Places: Flare Row
- Description: No-gun zones, badges, a real fire concern.
- Gameplay note: Shoot here and the world should scold you.

### 4.4.21 Street-race scene

- Type: Subculture
- Places: Westyard, Ocean Avenue, Pine Flat
- Description: A legal-illegal blur. Reputation and plates.
- Gameplay note: Not a gang, but they have rules.

## 4.5 Story Structure

### 4.5.1 Act 1 — Salt and Introductions

Goal: teach the verbs, meet the leads, put a Ledger fragment in their hands, and show the pretty mask of Aurelia.
Emotional arc: two people who did not ask for each other discover they are already in a current.
Map: open the city and inland, then the Keys and Reach before the act is over, without dumping every restricted interior.
End beat: Club Cinder, Julian Mora, a messy escape, cold food at 4 a.m.
Tone: warm streets, first bruises, comedy that does not undercut the clinic bill.

### 4.5.2 Act 2 — The Board Widens

Goal: connect charity, barge, lawyer, planner, money, and Palladium. Teach planning and water. Cost a safehouse.
Emotional arc: competence rises, privacy dies, the partnership strains on a go-bag and a neighbor.
End beat: Rain on Goldpoint, a war room, a federal name, a shabbier bed.
Tone: rain, bigger rooms, the first time the city says their names wrong on television.

### 4.5.3 Act 3 — Denial and Work

Goal: posture choice, big heists (Palladium HQ, Unfinished Queen, airport, Heron Cay), a public packet, River Street's delay, Denial Day.
Emotional arc: the private story becomes a civic one. The player decides what winning is.
End beat: a city awake, a motorcade, an argument about the word win.
Tone: crowds, posters, industrial beauty, a packet that actually changes NPC lines.

### 4.5.4 Act 4 — Doors

Goal: last backup, Voss, Hester, July, personal promises, Hale if you want that door, Victor, a last chase, a committed ending.
Emotional arc: from machinery back to people. The tide keeps what you give it.
End beat: a pier, a step, a ferry, a shop sign, or a quiet room. Then a bowl of keys.
Tone: air, last conversations, a chase that is excellent and not endless, no lecture over the credits.

### 4.5.5 Epilogue Set

Optional short missions: a book, a survey, a shop, a second invoice. They are content, not a required grind to see the credits.

## 4.6 Flags and Branching (Story Systems)

Use explicit named flags, not a single hidden karma number, for anything that changes missions or endings.
Required flag families:
- Partnership trust band (low, mid, high) and specific betrayals (left_behind, sold_a_witness, cruel_in_cartagena, cruel_to_dolly).
- Alive/dead/arrested/allied for: Inez, Mateo, Samir, Priya, Hale, Voss, Keisha, Victor, Hester, July, Whitcomb, Paige, Edwin, Rooker, Dolly, Lourdes, Nets, Anton, the commissioner.
- Posture: Act 3 lean (public, market, knife) and Act 4 lean (hale, finish, money, burn_walk).
- Identity exposure (faces on SUN-6 or not).
- Safehouses lost.
- Packets: good copy, bad copy, last backup held/destroyed/given.
- River Street delay or loss.
- Promises: Mateo, Postcard's transfer, Anton’s deal, Hale’s list.
UI: a player-facing Evidence Board shows facts. A player-facing 'people' list can show known statuses without spoiling a twist they have not earned.
Endings are assembled from these flags, not from a single last click alone. The last click still matters.

## 4.7 Tone and Writing Rules for Story Content

Write specific. Food, weather, a bill, a bad shirt, a good song on a bad night.
Do not write speeches that explain the theme in the last thirty seconds.
Do not harm children, and do not use children as leverage. Keep them out of combat spaces.
Do not offer torture prompts.
Sexual content, if any, is off-screen and adult. It is never the plot.
Violence should have weight in story missions. Free roam can be more systemic, but story should not become a body count contest.
Humor belongs in radio, in Tía's mouth, in a foam hat, in a tour guide who has given up, not in a quip over a corpse of a named person.
Both leads stay relevant. Do not sideline one for an entire act.
All names in this document are original to GOLD TIDE. Do not replace them with names from other games.

## 4.8 Full Story Mission List

There are 68 authored story missions: 18 in Act 1, 18 in Act 2, 16 in Act 3, 12 in Act 4, and 4 optional epilogue threads.
Each mission below is a build specification. Implement them as data-driven Mission graphs with unique set-piece hooks only where the brief demands them.
Unless noted, the player may freely use stealth, talk, or force within the fail conditions. Do not invalidate a quiet plan with a mandatory gunfight if the brief says a quiet plan should work.
Shared rules for every story mission: place checkpoints after the briefing, after the main setup or infiltration, and before extract unless this is a marked no-checkpoint challenge; a present partner receives stay/follow/go-to/enter-vehicle orders and a downed-revive unless the brief says they are remote; default to a mission-wanted profile the designer can override (often security first, cops if guns in public); debrief with a short score (time, damage, civilian harm, ghost bonus) and a line that reflects flags set here; replay is available after first completion with current gear or a mission-recommended loadout.

## 4.6 Act 1 — Salt and Introductions — Mission Specs

### 4.7.1 Guava and Debt

- Mission ID: `mission.act1.01_guava_and_debt`
- Act: 1 | Order in act: 1
- Lead: Camila
- Support: none
- Primary locations: Little Cartagena, Panadería Rivas, Ward Clinic
- Target duration: 20-25 min
- Objective: Pick up a legal-looking courier job that is not legal, and get paid enough to put a dent in a clinic bill.
- Setup and intent: Tutorial mission. Camila starts the day at her walk-up, visits the bakery, then takes a marina envelope job from a man who smiles too much. The clinic bill on her fridge is the emotional hook, not a lecture.
- Playable steps:
  1. Wake in Camila's walk-up. Learn look, move, sprint, vault a low wall on the High Steps, and open the phone.
  2. Walk or scooter to Panadería Rivas. Talk to Tía Rivas. Optional: buy food and learn the consume-heal prompt.
  3. Receive a call from the clinic about a payment. The player can go there now or later; going now plays a short, grounded scene.
  4. Meet the courier contact on River Street. Learn to enter a vehicle, basic drive, and a GPS route to Goldpoint Marina.
  5. Deliver the envelope without slamming into civilians. A gentle wanted tutorial triggers if the player hits too many cars.
  6. At the marina, a security guard asks questions. Learn the talk/lie/walk-away social prompts. A quiet walk-through works. A loud one still can work with a bribe or a run.
  7. On the way out, a second rider tries to snatch the payment. Learn a short on-foot chase and a takedown or a evade-to-crowd option.
  8. Return to the bakery or the apartment. Stash the cash. Meet the brother's voicemail. Mission complete.
- Fail conditions:
  - Die (unlikely; generous checkpoints).
  - Abandon the envelope area for too long.
  - Kill the courier contact or Tía Rivas (hard fail, with a warning first if weapons are fired).
- Rewards and unlocks: Small cash, the starter scooter officially 'owned', phone contacts, map of Little Cartagena and a sliver of Goldpoint.
- Implementation notes: Keep the tone warm and specific. Do not start with a gunfight. Teaching should be diegetic.

### 4.7.2 Heat on the Quarter Mile

- Mission ID: `mission.act1.02_heat_on_the_quarter_mile`
- Act: 1 | Order in act: 2
- Lead: Wade
- Support: none
- Primary locations: Heatridge Town, Pine Flat Speedway, Cattle Line Road
- Target duration: 20-25 min
- Objective: Win, or at least finish, a dusk match race to keep a loan shark named Rooker from taking Wade's last car.
- Setup and intent: Wade introduction. He works on a tired coupe in his bay, gets a reminder from Rooker, and drives to the speedway. The player learns driving, braking, a pit, and a dirt cutoff.
- Playable steps:
  1. Wake in Wade's room-over-garage. Learn his movement (slightly heavier, same verbs).
  2. Repair a loose part on the coupe in a simple bay minigame (optional skip if the player just wants to drive).
  3. Drive to Pine Flat Speedway. Meet old faces who are not all kind. Learn the race start UI.
  4. Run a familiarization lap. Learn brake zones, a loose shoulder, and the draft.
  5. Race three laps against two locals and one of Rooker's boys in a better car. Winning is encouraged; second place still continues with more debt flavor; last place fails.
  6. Rooker's boy tries a cheap bump on the last lap. Teach collision recovery, not rubber-band rage.
  7. After the race, Rooker changes the deal. A short intimidation scene. Wade can mouth off or stay quiet (role-play flag).
  8. Drive home. A sheriff deputy may pull the player if they speed through town. Introduce a polite traffic-stop tutorial that can be talked down at zero stars.
- Fail conditions:
  - Finish last.
  - Destroy Wade's coupe before the race ends (it can limp).
  - Kill Rooker in the opening (too early; warning).
- Rewards and unlocks: Cash if you win, the coupe as a registered starter car, Ridge County map sliver, a debt flag that later missions read.
- Implementation notes: Wade should feel competent and tired, not like a tutorial clown.

### 4.7.3 The Handoff

- Mission ID: `mission.act1.03_the_handoff`
- Act: 1 | Order in act: 3
- Lead: Camila then Wade (scripted meet)
- Support: both
- Primary locations: Iron Dock, Container City, then a Loop overpass
- Target duration: 25-35 min
- Objective: Complete a night handoff of a hard drive (a Tide Ledger fragment) between two crews who do not trust each other. Survive the ambush. Meet the other protagonist.
- Setup and intent: The job is supposed to be simple: Camila delivers a case to a dock middleman. Wade is driving for the other side without knowing the whole picture. A third crew hits both.
- Playable steps:
  1. Camila receives the job by phone from a voice later known as 'Mr. July'. Drive to Iron Dock at night.
  2. Pass a port-adjacent fence. Stealth is optional; a work vest pickup on a chair helps social stealth.
  3. Place the case in a container office. Hear Wade's crew arriving on comms (he is not yet the player).
  4. Ambush. Lights die. Teach cover, a short shoot/evade, and the downed-state ally carry if an NPC falls.
  5. Switch to Wade in the parking lot as the ambush starts (or play him in a parallel beat if switching is not ready; prefer a clean switch).
  6. Wade evades in the coupe through Container City. Teach tight industrial driving and a handbrake turn.
  7. Both characters end up under a Palmetto Loop overpass with the case and a dying middleman who says 'it's only a page of the tide'.
  8. A first conversation. They do not become friends yet. They become necessary. A Palladium Ward SUV rolls past, too interested.
  9. Choose a first safehouse to stash the drive (Camila's or Wade's). The other character becomes a callable partner after this.
- Fail conditions:
  - Die without using the checkpoint.
  - Lose the case to the ambush crew (if they drive off with it, a short recover-chase is offered; failing that fails the mission).
  - Kill each other (please do not allow this).
- Rewards and unlocks: Tide Ledger Fragment 1 (key item), partner system unlock, both starter maps connected via the Loop, a Palladium curiosity flag.
- Implementation notes: This is the title promise. Let it breathe. The ambush should be readable, not a brown-gun murk.

### 4.7.4 Two Keys, One Lock

- Mission ID: `mission.act1.04_two_keys_one_lock`
- Act: 1 | Order in act: 4
- Lead: Player choice of lead
- Support: partner AI
- Primary locations: Brickyard loft meet, then Ledger District
- Target duration: 20-30 min
- Objective: Have a locksmith-and-hacker named Inez Ruiz copy the fragment and tell you what you are holding, then leave before her shop gets visited.
- Setup and intent: Inez is a recurring ally: dry, brilliant, allergic to hero speeches. Her shop is behind a print store in Brickyard.
- Playable steps:
  1. Meet at a taco window in Brickyard. Learn partner follow, stay, and go-to orders.
  2. Walk Inez the case. She explains the Ledger in human language: shell companies, dock slots, a charity, a name: Aurelia Holdings.
  3. While she works, a lookout (partner or player) spots a gray SUV. Teach a partnership split: one stalls, one finishes the copy.
  4. Optional stealth out the back or a short alley chase.
  5. Inez gives you a copied key and a warning. She will not go on the road yet.
  6. Lose any heat. Return to a safehouse and unlock the first Evidence Board in the phone (a simple pin board UI).
- Fail conditions:
  - Inez dies.
  - Both copies of the data are destroyed (the mission should make this hard to do by accident).
  - The player shoots up the print store (warning, then fail).
- Rewards and unlocks: Evidence Board unlock, Inez as a contact, a new map pin for Aurelia's public campus, small cash.
- Implementation notes: Do not make Inez a kidnapped-damsel later. She is a professional.

### 4.7.5 Public Face

- Mission ID: `mission.act1.05_public_face`
- Act: 1 | Order in act: 5
- Lead: Camila preferred
- Support: Wade can wait in a car
- Primary locations: Aurelia Holdings campus, Goldpoint
- Target duration: 25-30 min
- Objective: Tour Aurelia's public 'wetlands interpretive garden' and offices as a fake intern or journalist and plant a listener, then get out clean.
- Setup and intent: Social stealth flagship early mission. Guns should be a failure of imagination, not the default.
- Playable steps:
  1. Inez forges a badge. Choose a cover: student journalist, landscaping temp, or donor's plus-one (harder, better loot).
  2. Enter the campus. Learn NPC suspicion meters in a soft space (staring, being in staff rooms, running).
  3. Optional: actually listen to the garden audio tour. It is oily and useful for flavor.
  4. Plant a listener in a conference room after a badge door. A talkative employee can be distracted by Wade calling the front desk.
  5. Photograph a wall map of 'South Solara Opportunities' — wetlands marked for 'remediation'.
  6. A real intern recognizes that Camila does not belong. Talk, bribe, or slip away. Violence against this intern is a hard fail.
  7. Leave. If suspicion maxes, Palladium Ward arrives as private security, not full cops, unless shots are fired.
- Fail conditions:
  - Kill the intern or other unarmed office workers.
  - Get arrested inside (a unique fail state with a short holding scene and a retry).
  - Plant the listener in the wrong room and leave without fixing it (the mission should let you check a signal).
- Rewards and unlocks: Listener feed (a phone app that later drips hints), photographs for the board, campus interior unlocked for later, Palladium awareness +1 (not yet a hunt).
- Implementation notes: Make the architecture handsome and hollow.

### 4.7.6 Rooker's Errand

- Mission ID: `mission.act1.06_rookers_errand`
- Act: 1 | Order in act: 6
- Lead: Wade
- Support: Camila optional
- Primary locations: Westyard, then a Loop overpass deal
- Target duration: 20-25 min
- Objective: Do one ugly errand for Rooker so he stays off Wade's neck, then decide how dirty the errand really gets.
- Setup and intent: Moral choice without a flashing CHOICE UI. Wade is asked to intimidate a parts-store owner who is late. The owner is not a monster.
- Playable steps:
  1. Meet Rooker at a tire pile. He is friendly in the way of men who own your title.
  2. Drive to the parts store. Talk first. The owner has a sick employee and a cash-flow problem, not a secret mansion.
  3. Options: smash a display and leave (Rooker is satisfied, local reputation dips), pay a portion of the debt yourself if you have cash (Rooker is confused, later curious), or find a third lead — the owner's late payments are because Rooker's own boy has been skimming.
  4. If you investigate the skim, a short tail through Westyard at night and a confrontation. You can bring evidence to Rooker or use it as leverage later.
  5. Return to Rooker. Dialogue flags matter in Act 2 when Rooker returns.
- Fail conditions:
  - Kill the parts-store owner.
  - Leave the district without doing anything for 10 minutes after the briefing (abandon).
- Rewards and unlocks: Debt reduced or a leverage flag, Westyard map density, a possible ally at the parts store, cash if you did it the ugly way.
- Implementation notes: This mission teaches that the game will remember small dignities and small cruelties.

### 4.7.7 Night Market Ears

- Mission ID: `mission.act1.07_night_market_ears`
- Act: 1 | Order in act: 7
- Lead: Camila
- Support: Wade
- Primary locations: Lantern Spine night market
- Target duration: 20-25 min
- Objective: Find a dock accountant who drinks in Lantern Row and record a conversation about a charity called Bright Mangrove Fund.
- Setup and intent: A stealth-in-crowds mission. The accountant is paranoid but lonely.
- Playable steps:
  1. Enter the night market after 7 p.m. If it is earlier, wait or skip time.
  2. Use the phone's camera zoom to identify the accountant from Inez's grainy photo.
  3. Optional approaches: befriend a stall vendor to get a better angle, work a karaoke room next door, or lift a badge from the accountant's bored driver.
  4. Record at least 45 seconds of a conversation with a Bright Mangrove solicitor. The recording UI is a simple hold and a quality meter (distance, noise).
  5. A protection-crew member notices interest. Bribe, flee into market stalls, or have Wade cause a diversion with a spilled cart (no guns required).
  6. Escape to the metro or a van. Deliver the file to Inez digitally at a safehouse.
- Fail conditions:
  - The accountant dies.
  - The recording is never obtained.
  - A massacre in the market (wanted and fail).
- Rewards and unlocks: Evidence: Bright Mangrove Fund link, a food-vendor contact, Lantern Row fully unlocked, a karaoke side-activity advert.
- Implementation notes: Crowd pathfinding must work. This is also a technical proving ground.

### 4.7.8 Friday Lights

- Mission ID: `mission.act1.08_friday_lights`
- Act: 1 | Order in act: 8
- Lead: Wade preferred
- Support: Camila in crowd
- Primary locations: Citrus Bowl, White Heron, Lot C
- Target duration: 25-35 min
- Objective: On a packed Friday, pick up a cash bag from a concession manager who owes the wrong people, then get out of a parking-lot mess when a rival crew arrives.
- Setup and intent: A mission about moving through crowds, then driving in a chaotic lot. Comedy and danger.
- Playable steps:
  1. Arrive during tailgate. Learn to move through dense NPCs without boxing yourself.
  2. Optional: play a short throwing or keg-roll joke, or buy a ridiculous foam hat (a disguise that actually lowers recognition for a bit).
  3. Meet the manager under the stands. He is panicking. The bag is lighter than promised.
  4. A rival crew arrives at the same time as a school resource officer who is not in on anything.
  5. Choice: negotiate a split, run, or cause a lot-level distraction (fireworks leftover, not a bomb — a legal-ish firework crate).
  6. Escape Lot C in traffic that is genuinely hard. Teach patience and shoulder-hopping, not missile-car physics.
  7. If arrested here, a unique 'in the back of a community-policing van' fail is allowed.
- Fail conditions:
  - The cash bag is lost and not recovered.
  - A stadium panic with shots fired at civilians (fail and a harsh warning).
  - Leave the county without the bag.
- Rewards and unlocks: Cash, a foam-hat joke item, suburb map completion, a rival-crew identity (the Palmetto Kings get a face).
- Implementation notes: Keep kids in the crowd clearly non-targetable. The game must hard-lock harm to children.

### 4.7.9 Span Run

- Mission ID: `mission.act1.09_span_run`
- Act: 1 | Order in act: 9
- Lead: Either, driving-focused
- Support: partner
- Primary locations: Saffron Span, Paloma Key, a weather window
- Target duration: 20-30 min
- Objective: Get a jittery witness, Lourdes Chen, off a key and into the city before a storm closes the Span or a crew catches her.
- Setup and intent: First Keys visit. Driving in wind, a ferry backup plan, a human passenger who comments on your driving.
- Playable steps:
  1. Take the Span or a ferry to Paloma Key in the afternoon. Learn the island’s slower rules (roosters, scooters).
  2. Find Lourdes at a charter dock. She has photos of a barge that was not where the log said it was.
  3. A local smuggling clique, the Saffron Hook, has already called someone. A boat tails you if you try the water; a car tails you if you try the Span.
  4. A squall forecast ticks down on the phone. If you wait too long, the Span closes and you must use a boat in rough water (a harder variant).
  5. Passenger-care: hitting objects scares Lourdes; if her panic maxes she can try to get out, which is a fail if she is taken.
  6. Deliver her to Inez, not to the police, unless the player insists — that branch is allowed and changes later trust.
- Fail conditions:
  - Lourdes is taken or dies.
  - You linger on the closed Span and get wrecked with no recovery (checkpoint before the crossing).
  - You sell her out to the Hook (possible, but it is a fail of this mission's stated objective and a dark flag).
- Rewards and unlocks: Photos of the barge, Keys map opening, Lourdes as a later witness, Saffron Hook as a faction, storm-closure systems must work after this.
- Implementation notes: If the weather system is not ready, script a squall for this mission, then replace with systemic weather later.

### 4.7.10 Bright Green

- Mission ID: `mission.act1.10_bright_green`
- Act: 1 | Order in act: 10
- Lead: Camila
- Support: Wade as driver
- Primary locations: A charity gala preview at the Solara Club, North Palisades
- Target duration: 30-40 min
- Objective: Infiltrate a Bright Mangrove Fund preview gala, photograph a donor wall, and lift a tablet from a director named Paige Ellison.
- Setup and intent: Clothes, invitations, posture. Wade hates the shoes. Camila does not, which is a character beat.
- Playable steps:
  1. Shop or steal an outfit that matches a dress code (the game should check appearance tags).
  2. Enter as cater-waiters or as plus-ones depending on prep (a short optional prep mission can be folded in: steal an invite from a hotel).
  3. Walk the club. Tennis courts visible. Donors say things they would not say in minutes.
  4. Photograph the donor wall. Several names will later become mission targets or customers.
  5. Distract Paige (a toast, a pulled fire alarm that is too loud and not preferred, or a phone spoof from Inez).
  6. Lift the tablet. Optional: copy and leave it so the theft is not noticed until Monday.
  7. Paige's handler, a Palladium lead named Corporal (actually civilian) Marin Voss, is sharper than the donors. If he clocks you, a quiet ejection or a chase through the kitchen and golf course.
  8. Escape to Palisades Drive at night. Do not teach cliff-suicide jumps as the intended path.
- Fail conditions:
  - Paige is killed.
  - You are photographed by event media in a way Inez cannot fix (a soft fail that becomes a heat flag and continues with complications, or a hard fail if you also lose the tablet).
  - Massacre the gala.
- Rewards and unlocks: Paige's tablet (data), donor list, Solara Club interiors, Marin Voss as a recurring rival, formal wear in the wardrobe.
- Implementation notes: Voss should be competent, not a joke cop and not a super-soldier.

### 4.7.11 Impound Gospel

- Mission ID: `mission.act1.11_impound_gospel`
- Act: 1 | Order in act: 11
- Lead: Wade
- Support: Camila lookout
- Primary locations: City Impound, Westyard
- Target duration: 15-25 min
- Objective: Steal back a car that belongs to a friend of Wade's (or the player's, if they got it impounded — this mission also teaches the impound loop) before it is crushed at dawn.
- Setup and intent: A stealth-or-loud yard mission with a crusher timer.
- Playable steps:
  1. Arrive at night. Cameras, a sleepy clerk, a dog that can be befriended with food (do not kill the dog; it is a fail or at least a hard scold and wanted).
  2. Find the car in a grid of vehicles. A clipboard or a terminal helps.
  3. Options: clerk bribe, fence cut, or a fake tow-truck social entry.
  4. Drive out without immediately ramming the gate unless you must. A silent exit keeps wanted at zero.
  5. If the alarm goes, a short chase in a neighborhood that is not yet fully awake.
- Fail conditions:
  - The target car is crushed.
  - The dog is killed.
  - You leave until after dawn without the car.
- Rewards and unlocks: The car (a unique mid-tier coupe if it is the friend's), impound system tutorial for the player's own vehicles, a tow-truck as a usable vehicle class if stolen here.
- Implementation notes: This system stays in free roam forever after.

### 4.7.12 Boardwalk Ghosts

- Mission ID: `mission.act1.12_boardwalk_ghosts`
- Act: 1 | Order in act: 12
- Lead: Camila
- Support: optional
- Primary locations: Mangrove Reach visitor center and Sawfish Boardwalk
- Target duration: 20-30 min
- Objective: Meet a ranger biologist, Dr. Samir Padilla, who has data that contradicts Aurelia's 'remediation' filings, then get him out when Palladium arrives as 'consultants'.
- Setup and intent: The wetlands first real visit. Beauty first, then unease. No need for a gun in the first half.
- Playable steps:
  1. Drive the Reach Causeway at a recommended dawn or late afternoon.
  2. Walk the boardwalk with Samir. He is careful, not naive. He shows dying stands of trees and a salinity chart.
  3. Copy his data at the visitor center. A school group is present; violence is unthinkable and a hard fail.
  4. Palladium 'consultants' arrive to request the data politely, then less politely.
  5. Escape by park tram, car, or a ranger skiff. If you take a skiff, a short gentle boat tutorial in marked channels.
  6. Samir can be delivered to CSU Marine Yard or to a stilt-town contact. The choice affects who holds the science later.
- Fail conditions:
  - Samir dies.
  - The school group is harmed.
  - The data is not copied and the originals are seized (a recover variant can still save it).
- Rewards and unlocks: Wetland data for the board, Mangrove map, boat tutorial, Samir as an ally, Palladium public-relations mask slips.
- Implementation notes: Write the science in plain language. Do not require the player to be a hydrologist.

### 4.7.13 Pine Flat Reunion

- Mission ID: `mission.act1.13_pine_flat_reunion`
- Act: 1 | Order in act: 13
- Lead: Wade
- Support: Camila can sit in the stands or the pits
- Primary locations: Pine Flat Speedway night
- Target duration: 25-30 min
- Objective: Wade enters a legitimate Friday race to make cash and show his face, then discovers Rooker has put a ringer in the field and a sabotaged part in a 'friendly' pit offer.
- Setup and intent: Racing as character, not just as a minigame. Paranoia in the pits.
- Playable steps:
  1. Qualify or accept a last-place start if you skip qualify.
  2. A former teammate offers a 'better spindle'. Inspect it (a simple inspect prompt) or trust it. If you trust it, a late-race failure that can still be driven around with skill, or a fail if you crash out.
  3. Race. The ringer drives dirty. Officials may or may not care.
  4. Finish at least third to satisfy the mission, or first for better cash and a reputation bump in Ridge.
  5. After: a paddock argument. Camila, if present, sees a Palladium observer in the cheap seats taking photos of Wade, not of the cars.
  6. Optional chase of the observer, who slips away this time. The photo of the observer still hits the board.
- Fail conditions:
  - DNF without a valid mechanical story if you declined the sabotaged part and just drove off the track.
  - Kill a race official.
  - Destroy the speedway lights in a way that cancels the event before you finish (fail).
- Rewards and unlocks: Cash, race legal reputation, a pit-crew contact, evidence that Palladium is watching Wade specifically, speedway night activity unlock.
- Implementation notes: If the racing system is still early, this mission is a reason to make it feel good.

### 4.7.14 Page Two

- Mission ID: `mission.act1.14_ledger_page_two`
- Act: 1 | Order in act: 14
- Lead: Either
- Support: partner and Inez remote
- Primary locations: Southrail Arch Market and a metro service room
- Target duration: 20-30 min
- Objective: Buy or steal a second Ledger fragment from a fence who got scared after the dock ambush, then lose a tail in the metro.
- Setup and intent: Urban chase, trains, night market under arches.
- Playable steps:
  1. Meet a fence called Pills at Arch Market. He wants cash and a promise you will not use his name.
  2. A Palmetto Kings watcher is already there. You can pay Pills and walk, or the Kings can crash the buy.
  3. If it crashes, recover the fragment in a foot chase through stalls and up onto a permitted service walk (not onto a moving freight for this mission — save that for a later authored set piece).
  4. Enter Ledger Metro Hub. Learn metro ride and a service-room hide.
  5. Shake the tail: change cars, mix with commuters, or have the partner hold a door.
  6. Inez confirms the two fragments together name a barge slot and a lawyer.
- Fail conditions:
  - Both fragments lost (you already have page one in a safe; if you brought it and lose both, that is on the player — warn them not to carry the original).
  - Pills dies before the handoff and the fragment is not recovered.
  - A massacre in the metro.
- Rewards and unlocks: Tide Ledger Fragment 2, lawyer name (A. Whitcomb), metro fast travel unlock if not already, Palmetto Kings heat.
- Implementation notes: Warn the player about leaving originals in the safehouse. This teaches item risk.

### 4.7.15 The Lawyer Who Smiles

- Mission ID: `mission.act1.15_the_lawyer_who_smiles`
- Act: 1 | Order in act: 15
- Lead: Camila or a split
- Support: Wade
- Primary locations: Ledger District offices and a courthouse annex
- Target duration: 25-35 min
- Objective: Get close to Aurelia's outside counsel, April Whitcomb, and copy a briefcase or a car trunk of filings without making her a martyr or a corpse.
- Setup and intent: Whitcomb is not a cartoon. She almost believes her own language. A player can dislike her and still not shoot her.
- Playable steps:
  1. Recon her routine: courthouse, lunch, a parking structure, a night yoga place that is very Goldpoint.
  2. Choose a plan: trunk copy during yoga, a courthouse clerk ruse, or a lunch-bag bump that Inez calls inelegant but fine.
  3. Execute. Suspicion meters, cameras, a nosy paralegal.
  4. If you are caught lightly, Whitcomb may try to hire you as 'problem solvers' — a surprising dialogue branch that can yield the files with a future hook, or be a trap. Inez should warn you.
  5. Escape the core without a three-level wanted if possible. A clean run is the intended pride moment.
- Fail conditions:
  - Whitcomb dies (the files still might be grabbed, but the mission is marked 'brutal' and later legal heat rises).
  - Files not obtained.
  - You sign on with her and walk into an obvious arrest sting without Inez's counter (fail, retry).
- Rewards and unlocks: Filings that mention a barge, a shell (Cinder Spit LLC), and a date. Downtown interiors. A Whitcomb-alive or Whitcomb-hostile flag.
- Implementation notes: A clean ghost run should be celebrated in the debrief, not just paid equally.

### 4.7.16 Cinder Spit

- Mission ID: `mission.act1.16_cinder_spit`
- Act: 1 | Order in act: 16
- Lead: Either, boat-capable
- Support: partner
- Primary locations: A small spoil island off the port, night
- Target duration: 25-35 min
- Objective: Hit the shell company's quiet island: a shed, a generator, a second listener, and a confrontation with the crew that ambushed the first handoff.
- Setup and intent: The first planned raid. Stealth preferred, loud allowed. A boat in, a boat out.
- Playable steps:
  1. Prep: choose a skiff, a work boat, or a reckless jet ski. Loadouts in a safehouse.
  2. Approach lights-out. A patrol boat is lazy unless you rev-bomb the cove.
  3. Land. Neutralize or sneak two lookouts. Lethal is allowed on armed hostiles; a non-lethal path exists with takedowns and zip ties.
  4. The shed has a computer, a bloody tool, and a list of names including 'July' and a Palladium invoice code.
  5. The ambush crew's lieutenant, Tasos 'Nets' Bell, can be captured, escaped, or killed. Capture yields better intel.
  6. Extraction when a flare goes or a timer hits. Port police boats are slower than Palladium's hired boats.
  7. If you captured Nets, a short on-boat interrogation that is tense, not torture-porn. He gives a name: Mr. July is not the top.
- Fail conditions:
  - Both players down with no extract.
  - The computer is destroyed without a copy.
  - You attack the port police as the first plan (not a fail if you already have the data and are escaping, but a wanted mess).
- Rewards and unlocks: Intel dump, possible captive, a Palladium invoice, Cinder Spit as a later small hide if cleaned, boat combat intro.
- Implementation notes: Give the island a look: spoiled fill, one sad palm, a chemical smell implied by yellow foam.

### 4.7.17 Hospital Corners

- Mission ID: `mission.act1.17_hospital_corners`
- Act: 1 | Order in act: 17
- Lead: Camila
- Support: Wade as driver / distraction
- Primary locations: Our Lady of Tides Medical
- Target duration: 20-30 min
- Objective: Camila's brother, Mateo, is being moved or pressured by a billing investigator who is too curious about Camila's name after the gala. Get Mateo home or to a quieter clinic without turning the hospital into a war zone.
- Setup and intent: Emotional mission. The hospital is full of civilians. Guns out is a failure of character and usually a fail state.
- Playable steps:
  1. Visit Mateo. A short scene that is about him, not just about Camila's guilt.
  2. A 'billing investigator' who does not smell like billing tries to ask about the gala and about Inez.
  3. Options: walk Mateo out through imaging corridors, a laundry exit, or a fake discharge with a stolen wheelchair and paperwork (comedy allowed, respect intact).
  4. Wade can pull the car around or fake a celebrity arrival at the ER to turn heads (a rumor, a foam hat, a local radio plug).
  5. If the investigator pushes, a non-lethal takedown in a side room is the upper bound of intended violence.
  6. Deliver Mateo to the Ward Clinic or to a cousin in the High Steps. Camila's apartment may already be watched.
- Fail conditions:
  - Mateo dies or is taken off-map without a recovery.
  - A shootout in the ER.
  - You abandon him in a parking lot and leave the mission area.
- Rewards and unlocks: Mateo safe (a flag), Ward Clinic as a family space, the investigator's ID tying back to Palladium, emotional capital with Camila's neighborhood if you were gentle.
- Implementation notes: If the player is cruel here, Little Cartagena reputation should notice later.

### 4.7.18 July Is a Month

- Mission ID: `mission.act1.18_july_is_a_month`
- Act: 1 | Order in act: 18
- Lead: Both, switch allowed
- Support: Inez remote
- Primary locations: Mirage Strip, Club Cinder, service alleys
- Target duration: 30-40 min
- Objective: Act 1 finale. Identify Mr. July at Club Cinder, realize he is a broker who works for several sides, and survive a multi-route escape when Voss and the Palmetto Kings arrive out of order.
- Setup and intent: A nightclub set piece with VIP, kitchen, roof, and alley. The Ledger fragment you carry is bait and prize.
- Playable steps:
  1. Recon the club in daylight if you want (optional). At night, enter as guests, staff, or through a roof HVAC that Inez does not recommend but exists.
  2. Find Mr. July: a soft-spoken man in a linen jacket named Julian Mora. He already knows your names. He offers a partnership.
  3. Listen. He is persuasive. The player can almost shake hands. Then Voss's team arrives, and separately the Kings, because July leaked to someone, or someone leaked July.
  4. Chaos. Civilians must be able to flee. Do not design a slaughter floor.
  5. Objectives in order: grab July's phone or July himself (capture is hard, escape is likely), get both protagonists out, lose heat in the canals or the metro or a stolen boat in the bay.
  6. If July escapes, that is okay — he is built to recur. If he is captured, Act 2 opens differently and slightly shorter in the hunt.
  7. End at a safehouse with the phone, a badly wounded partnership, and a news clip on SUN-6 about 'an incident at a downtown venue' that gets the name wrong.
- Fail conditions:
  - Both leads down.
  - You never identify July and leave (abandon).
  - You grenade the dance floor (hard fail, and the game should have made explosives awkward to even bring in).
- Rewards and unlocks: July's phone, Act 2 unlock, Club Cinder as a known interior, Voss personal rivalry flag, possible July-captured branch, a new safehouse option in Brickyard if you need to abandon an apartment.
- Implementation notes: End Act 1 on character, not on a loot dump. A quiet last shot: two people eating cold food at 4 a.m., the bay still pretty.

## 4.7 Act 2 — The Board Widens — Mission Specs

### 4.8.1 Cold Leftovers

- Mission ID: `mission.act2.01_cold_leftovers`
- Act: 2 | Order in act: 1
- Lead: Both
- Support: Inez remote
- Primary locations: Safehouse, then Civic Park at dawn
- Target duration: 15-20 min
- Objective: Debrief July's phone, survive a dawn dead-drop that is already burned, and accept that you are now a story, not a secret.
- Setup and intent: Act 2 opener. Quiet, then a short ambush. The board updates with names: Cinder Spit LLC, Bright Mangrove, Marin Voss, Julian Mora, Paige Ellison, April Whitcomb.
- Playable steps:
  1. A conversation scene that can be walked and skipped later. Camila wants to cash out a piece. Wade wants to hit back. The player leans the partnership with dialogue.
  2. Inez remote-walks you through the phone. Half of it is wiped. A dead-drop pin remains in Ember Civic Park, dawn.
  3. Arrive early or late; early is better. A courier pigeon (an actual box, not a bird) is already being watched by a King and by a gray SUV.
  4. Resolve with stealth, a snatch, or a walk-away that still photographs faces.
  5. A new name on a slip: 'Harbor Ledger Exchange, Friday, barge 12-Lamego'.
  6. Lose tails through the park and Old Mission. Do not start a massacre at the band shell.
- Fail conditions:
  - Both down.
  - You skip the drop and also take no photographs (no intel; fail).
  - You kill a park jogging club.
- Rewards and unlocks: Act 2 board state, a barge name (Lamego), partnership lean flags, a possible new minor ally if you spare the King watcher and he talks.
- Implementation notes: Let the city be beautiful at dawn so the violence feels like a stain, not a theme park.

### 4.8.2 Barge 12-Lamego

- Mission ID: `mission.act2.02_lamego`
- Act: 2 | Order in act: 2
- Lead: Either
- Support: partner
- Primary locations: Port Authority Yard, night to last berth
- Target duration: 30-40 min
- Objective: Get aboard barge 12-Lamego, copy its real manifest, and leave without starting a dock war you cannot finish.
- Setup and intent: A stealth-in-a-working-port mission. Union workers are not enemies by default.
- Playable steps:
  1. Acquire a port pass: steal, forge with Inez, or do a short favor for a union stevedore who hates Aurelia's safety record.
  2. Enter the yard. Social stealth in a hard hat is the intended path. Guns on the dock bring port police and a mess.
  3. Find berth 12. The barge is ugly and real. A container with a Bright Mangrove stencil looks like school supplies and is not.
  4. Copy the manifest from a cabin laptop and photograph crate seals.
  5. A customs officer who is either honest or bought depending on a roll you can tip with evidence. Do not make this a quick-time murder.
  6. Extract by truck, by work boat, or by walking out at shift change.
  7. Optional: plant a GPS puck on the barge for a later mid-sea mission.
- Fail conditions:
  - The laptop is destroyed with no copy.
  - You start a fire in a chemical container (unique fail, ugly news).
  - A union ally you recruited dies because you shot first in a crowd.
- Rewards and unlocks: True manifest, GPS option, port interior knowledge, a union contact, proof that 'charity cargo' is a cover for hardware and cash.
- Implementation notes: Respect labor. The joke is the charity, not the dockworkers.

### 4.8.3 Voss at the Range

- Mission ID: `mission.act2.03_voss_at_the_range`
- Act: 2 | Order in act: 3
- Lead: Wade preferred
- Support: Camila spotter
- Primary locations: A private Palladium range in Westyard's edge, then a chase
- Target duration: 20-30 min
- Objective: Observe Marin Voss at a private range, steal or copy his team roster, and survive the moment he notices you.
- Setup and intent: Rival-building mission. Voss is better than the player's current tactical habits. A clean ghost is a brag; a messy escape is the likely story.
- Playable steps:
  1. Recon a warehouse range that is not on any public map. Inez has a thermal hint from a power bill, which is a fun data beat if you can show it.
  2. Get in via a vent, a delivery, or a paid-for 'trial day' that is almost certainly a trap if you use your real face.
  3. Photograph target sheets and a whiteboard roster. Optional: plant a bug in Voss's duffel.
  4. Voss notices something — a displaced chair, a camera glint. He is calm. He calls you out on the intercom if you are still inside.
  5. Escape. If you fight, Voss withdraws rather than dying here. He is not a mid-game boss you kill in a warehouse.
  6. A short chase: gray SUVs that drive as a team, not as lemmings.
- Fail conditions:
  - Voss dies here (too early; if the player somehow lands a perfect shot, play a later reveal that it was a double or that he was wounded and pulled — prefer simply making him extremely hard to kill here and failing the 'observe' if you go loud too early).
  - Roster not obtained.
  - You bomb the range (fail).
- Rewards and unlocks: Palladium roster, Voss professional respect or professional hatred, a bug option, Westyard heat.
- Implementation notes: Write Voss as a man who thinks he is the adult in the room.

### 4.8.4 Rooker Comes Due

- Mission ID: `mission.act2.04_rooker_comes_due`
- Act: 2 | Order in act: 4
- Lead: Wade
- Support: Camila optional
- Primary locations: Heatridge, Cattle Line, a packing-plant lot
- Target duration: 25-30 min
- Objective: Rooker's debt explodes into a kidnapping of someone Wade likes (a pit mechanic, not a girlfriend-fridging). Get them back and end or rewrite the Rooker problem.
- Setup and intent: This mission reads flags from Act 1's Rooker's Errand. If you were decent, you have more options.
- Playable steps:
  1. Learn about the snatch from a panicked call. There is a clock, but not a cruel one.
  2. Track a livestock trailer on rural roads. Dust, night, a sheriff who might actually help if Wade's local reputation is good — a rare 'talk to the law' path.
  3. The packing-plant lot. Rooker is there or his lieutenant is, depending on flags.
  4. Rescue the mechanic. Non-lethal is possible. A shootout is possible. A deal is possible if you have skim evidence from Act 1.
  5. Outcomes: Rooker dead, Rooker indebted to you, or Rooker arrested by the sheriff path. All three change later rural heat.
  6. A quiet hospital or diner scene after. Wade does not give a speech about found family unless the player pushes the kind line.
- Fail conditions:
  - The mechanic dies.
  - You take so long that the fail-clock ends (checkpoint to the last approach).
  - You wipe a diner of witnesses after.
- Rewards and unlocks: Debt cleared or inverted, a loyal pit mechanic as a shop bonus, Ridge reputation swing, possible sheriff uneasy-truce flag.
- Implementation notes: Do not make the kidnapped person a silent sack. They have a name (Dolly Paredes) and a mouth.

### 4.8.5 Paige Unplugged

- Mission ID: `mission.act2.05_paige_unplugged`
- Act: 2 | Order in act: 5
- Lead: Camila
- Support: Inez remote, Wade driver
- Primary locations: Goldpoint condos, Hotel Ambrosia jazz bar
- Target duration: 25-35 min
- Objective: Pressure Paige Ellison, director of Bright Mangrove, into a confession or a file drop without becoming her murderers.
- Setup and intent: Social and moral. Paige is complicit and also scared of people above her.
- Playable steps:
  1. Watch her leave a yoga-adjacent life and drink at the Ambrosia jazz bar, alone on Tuesdays.
  2. Approaches: a direct conversation (Camila can be devastatingly civil), a blackmail packet from the tablet data, or a fake donor meeting upstairs.
  3. Paige can break and hand over a key to a storage unit in White Heron, or double and stall for Voss. A suspicion minigame in dialogue (no QTEs required; it's about what you reveal).
  4. If Voss's people arrive, extract Paige alive if she is cooperating, or escape without her if she sold you.
  5. Do not torture. The game should not offer a torture prompt.
  6. If Paige dies, Inez can still crack the storage unit later but the charity's public unraveling gets messier and a journalist path weakens.
- Fail conditions:
  - You never get the storage key or the equivalent files.
  - You murder Paige in the jazz bar in front of a trio (fail of the mission's spirit and a hard wanted; treat as fail).
  - Mateo-level cruelty is not on the table here.
- Rewards and unlocks: Storage key, a confession recording if you played it well, Paige-alive ally or Paige-hostile survivor, Hotel Ambrosia interiors richer.
- Implementation notes: Let the jazz be good. Silence after a confession is better than a score sting.

### 4.8.6 Unit 214

- Mission ID: `mission.act2.06_unit_214`
- Act: 2 | Order in act: 6
- Lead: Either
- Support: partner lookout
- Primary locations: A climate storage park in White Heron
- Target duration: 15-25 min
- Objective: Open Paige's storage unit, take the paper and drives, and deal with the fact that someone else has the same key idea tonight.
- Setup and intent: A compact heist. Climate storage halls, roll-up doors, a night manager, a Palmetto Kings crew or Whitcomb's fixer.
- Playable steps:
  1. Enter as a customer if you have the key, or cut a fence if you do not (worse).
  2. Find 214. The unit is full of 'educational' crates, a second ledger fragment, and photographs of wetland survey stakes being moved at night.
  3. Another team arrives. Talk, truce, or fight in a hall of lockers (bad sightlines, good stealth).
  4. A fire-suppression system can be used as a diversion. Do not cook the evidence.
  5. Load a van. A suburban cop may do a routine pass. Act normal or do not.
- Fail conditions:
  - Evidence destroyed in fire or crusher.
  - You leave empty-handed.
  - You kill the night manager who is just a night manager.
- Rewards and unlocks: Tide Ledger Fragment 3, survey photographs, possible truce flag with a King lieutenant, a van full of awkward 'school supplies'.
- Implementation notes: This is a good place for a dark joke about labels.

### 4.8.7 Survey Stakes

- Mission ID: `mission.act2.07_survey_stakes`
- Act: 2 | Order in act: 7
- Lead: Camila or split
- Support: Samir or stilt-town ally
- Primary locations: Mangrove Reach, night, Blackwater Labyrinth
- Target duration: 25-35 min
- Objective: Catch a crew moving official survey stakes to redraw a wetland boundary, record it, and get lost on purpose or by accident in the labyrinth.
- Setup and intent: Navigation mission. GPS fog, airboat or skiff, rangers who might be friends, smugglers who are not.
- Playable steps:
  1. Meet Samir or a stilt-town guide at dusk. Load a camera with a night kit.
  2. Thread marked channels, then unmarked ones. Teach the player to read sticks, fuel, and a paper map item.
  3. Find the crew (Aurelia contractors plus two Palladium 'safety officers'). Record the stake move. Optional: move the stakes back, which is funny and useful.
  4. If detected, a low-speed boat chase in narrow water. Going full throttle into a root is a fail or a wreck checkpoint.
  5. A third party (Saffron Hook or a lonely poacher) can complicate extract.
  6. Return to Cattail Stilt Town. Reputation with the town rises if you didn't wake every baby with a gun.
- Fail conditions:
  - No recording and no stake proof.
  - You wreck and drown with no checkpoint use (generous checkpoints on banks).
  - You shoot a ranger who was arriving to help.
- Rewards and unlocks: Boundary-fraud evidence, mangrove navigation mastery (a skill bonus or a map reveal), stilt-town reputation, possible airboat unlock.
- Implementation notes: Get lost should be a little scary and very beautiful.

### 4.8.8 After Hours

- Mission ID: `mission.act2.08_whitcomb_after_hours`
- Act: 2 | Order in act: 8
- Lead: Either
- Support: partner
- Primary locations: Palmetto County Courthouse and a nearby garage
- Target duration: 25-35 min
- Objective: Break into Whitcomb's after-hours filing practice and a courthouse clerk archive to find the condemnation path against River Street.
- Setup and intent: A two-site stealth mission. Civic architecture. The law as a weapon.
- Playable steps:
  1. Recon both sites in the day as a citizen. Cameras, a night cleaner, a deputy who likes sandwiches.
  2. Enter the clerk archive with a copied keycard or a social ruse (a desperate late filing). Camila has an edge here.
  3. Find River Street condemnation drafts that predate the public story of 'safety after floods'.
  4. Second site: Whitcomb's firm. A motion sensor. A partner in the van as alarm insurance.
  5. Optional: leave a copy of the wetland data on Whitcomb's desk as a threat or a plea. This changes her Act 3 stance.
  6. Exit. If loud, the civic core wanted is sharp and fast.
- Fail conditions:
  - No drafts obtained.
  - You start a fire in the archive (unforgivable, fail).
  - A deputy is killed in the sandwich room (the game should make this easy to avoid and ugly if done).
- Rewards and unlocks: Condemnation drafts, a possible Whitcomb letter flag, courthouse interiors, legal evidence for a journalist path later.
- Implementation notes: The horror is paperwork. Let the player feel that.

### 4.8.9 SUN-6 Live

- Mission ID: `mission.act2.09_sun6_live`
- Act: 2 | Order in act: 9
- Lead: Camila preferred
- Support: Wade can steal a van
- Primary locations: SUN-6 Studios, Big-Box Mile
- Target duration: 20-30 min
- Objective: Get a packet to a weather-and-investigations producer who still has a conscience, and decide whether to go on camera, leak quietly, or walk away when Palladium lawyers arrive.
- Setup and intent: Media mission. Humor in the green room, stakes in the packet.
- Playable steps:
  1. Meet producer Priya Nand. She is busy, not dumb, and she will not air a rant.
  2. Choose a package: quiet leak, a weather-show disruption with a map overlay (comedic, risky), or a sit-down that exposes Camila's face (huge heat, huge story push).
  3. Palladium legal and Voss-adjacent men arrive in the lobby mid-meeting.
  4. Extract Priya's copy even if you extract yourselves badly. Her server upload is the win condition.
  5. Wade's optional path: steal the SUN-6 news van and become a worse problem in the lot, which is a valid diversion.
  6. A live helicopter on the pad can be stolen only if you already have some flight; otherwise it is a temptation and a crash.
- Fail conditions:
  - The packet never leaves the building in any form.
  - You murder Priya.
  - You slaughter the morning show staff.
- Rewards and unlocks: Public-pressure flag (strength depends on the choice), Priya as a contact, news-van access, possible identity-exposed flag, a TV-station interior.
- Implementation notes: Satire the station's ads and the lawyer language, not Priya's competence.

### 4.8.10 Fuego Night

- Mission ID: `mission.act2.10_isla_fuego_night`
- Act: 2 | Order in act: 10
- Lead: Both
- Support: July if captured or as a tense guest if not
- Primary locations: Isla Fuego, lighthouse party, no cars
- Target duration: 30-40 min
- Objective: A broker meetup on the party cay, officially about selling a Ledger page, actually about finding out who is buying the coast in cash.
- Setup and intent: A social sandbox on an island with carts, boats, music, and a lighthouse. Several plans should work.
- Playable steps:
  1. Arrive by boat. Carts only. A dress code that is 'expensive barefoot'.
  2. July is either your prisoner-in-a-linen-shirt or a free broker who invited you. The dialogue tree splits.
  3. Mingle. A Gulfveil executive, a Keys mayor, a Palladium contractor, a rapper who is just here for the bar, and a quiet person who is the real buyer: a fund manager named Hester Qing.
  4. Identify Hester. Photograph a handshake. Optional: lift her phone.
  5. The Saffron Hook decides the island is theirs at 2 a.m. A brawl or a slip-away through staff paths.
  6. The lighthouse lamp room is a last-meet or a last-fight vertical. Do not throw civilians off the light.
  7. Extract by boat in a thin dawn. Hangovers and guns do not mix; handling can be slightly messy for NPC drivers, not for input latency.
- Fail conditions:
  - You never identify the buyer.
  - Hester dies (you lose a more interesting Act 3; treat as a major branch, not necessarily a hard fail, but the stated objective fails if you also get no phone/photo).
  - You sink the only extract boat with no backup (a hidden backup skiff should exist if the player prepped).
- Rewards and unlocks: Hester Qing as the money, her phone or photo, Keys nightlife map, July relationship update, a possible truce or deeper feud with the Hook.
- Implementation notes: Make the party feel alive even if the player just drinks for ten minutes first. That is allowed.

### 4.8.11 Numbers on Ledger Boulevard

- Mission ID: `mission.act2.11_hester_downtown`
- Act: 2 | Order in act: 11
- Lead: Camila or Inez fielded for the first time
- Support: Wade support
- Primary locations: The Solara Exchange and a high office
- Target duration: 30-40 min
- Objective: Get into Hester Qing's world: the Exchange floor (a modern trading pit / office hybrid) and a family office two blocks away.
- Setup and intent: A white-collar infiltration. Inez can be a rare field op if the player has treated her well; otherwise she is remote.
- Playable steps:
  1. Choose roles: analyst temps, janitors, or a fire-inspection ruse.
  2. The Exchange is visually fun and loud. Do not start a bomb plot. This is a copy-the-drive mission.
  3. Hester's family office has a conservative art collection and a reckless server closet.
  4. A child's drawing in the office is a reminder, not a target. There is no child present in the combat space; keep it that way.
  5. Copy, do not necessarily steal, a drive named 'Solara Land Vehicle 3'. Inez will laugh at the filename.
  6. If detected, a polite lockdown and then a less polite one. Escape into Ledger Boulevard lunch crowds or down into the metro.
- Fail conditions:
  - No drive copied.
  - You harm a civilian child or design anything like that (hard stop).
  - You blow the Exchange (fail, and do not support this plan in briefings).
- Rewards and unlocks: Land Vehicle 3 data: a stack of shell buys, a timeline, a connection to Gulfveil's parent company, Inez field-trust flag.
- Implementation notes: Hester should remain a person. She is the money, not a dragon.

### 4.8.12 A Very Safe Tour

- Mission ID: `mission.act2.12_flare_row_tour`
- Act: 2 | Order in act: 12
- Lead: Wade preferred
- Support: Camila
- Primary locations: Gulfveil refinery, official tour and unofficial underside
- Target duration: 30-40 min
- Objective: Take the public refinery tour, peel off into a restricted catwalk, and prove a waste-and-influence pipeline that ties the plant's parent to Aurelia's fill dirt.
- Setup and intent: Industrial beauty and danger. Fire and chemical rules. No casual gunfire.
- Playable steps:
  1. Book or fake a tour. Hard hats, jokes from a guide who has given up, a gift shop.
  2. Peel off at a restroom stop. The partner keeps the guide busy with very good questions about pipes.
  3. Navigate catwalks. A fall is a fail. A spark in the wrong zone is a fail. The game must telegraph no-gun zones.
  4. Photograph a trucking ledger and a quiet meeting between a plant liaison and an Aurelia site boss.
  5. Optional: a union hall conversation after, if you did not make their lives worse.
  6. Escape on the tour bus if you are clean, or through a service road and bait-shop darkness if you are not.
  7. If you start a fire, you fail and the news is ugly. This is not a pyromania sandbox in this mission.
- Fail conditions:
  - No photos, no ledger.
  - Fire, explosion, or a death fall.
  - You shoot a tour group.
- Rewards and unlocks: Plant-Aurelia link, Gulfveil map, possible union ally, a 'no-gun industrial' traversal verb the player now understands, flare-stack skyline as a fenced memory.
- Implementation notes: The place should be gorgeous at sunset and morally stained.

### 4.8.13 Brother Is a Word

- Mission ID: `mission.act2.13_brother_is_a_word`
- Act: 2 | Order in act: 13
- Lead: Camila
- Support: Wade, neighborhood
- Primary locations: Little Cartagena, High Steps, River Street, king tide
- Target duration: 25-35 min
- Objective: A local crew tries to use Mateo and the neighborhood against Camila now that her name is in rumors. Settle it without selling the street to Palladium or to the Kings.
- Setup and intent: Community mission during a king-tide night. Water in the street. Kids should be indoors; keep them out of gameplay spaces.
- Playable steps:
  1. A brick through a window, a threat painted in a cowardly place, a cousin who wants to go to war, Tía Rivas who wants a brain.
  2. Investigate who paid the local crew: Kings, Palladium, or a panicked Paige cutout, depending on flags.
  3. Move through flooded River Street on foot, crate, or a small boat where cars usually are.
  4. Confront the crew in a garage that is also a shrine of stupid pride. Talk, beat (non-lethal), or a short gunfight if they draw first.
  5. A Palladium van arrives 'to help'. Sending them away is the intended neighborhood-respect play. Using them works and costs reputation.
  6. End at the bakery or the clinic, not on a pile of bodies.
- Fail conditions:
  - Mateo is taken off-map without rescue.
  - You deputize a massacre.
  - You burn a home to make a point (fail).
- Rewards and unlocks: Neighborhood reputation swing, a local crew as enemies or folded allies, king-tide gameplay, a personal beat that re-centers the story on why Camila started.
- Implementation notes: This mission is the soul check in the middle of the plot machinery.

### 4.8.14 Visitor Hours

- Mission ID: `mission.act2.14_saltflat_visitor`
- Act: 2 | Order in act: 14
- Lead: Wade or split
- Support: Inez, maybe a lawyer flag
- Primary locations: Saltflat Reception Center, visitor lot and a limited interior
- Target duration: 30-40 min
- Objective: A man inside Saltflat, old associate of Nets or July, will talk about the first Ledger if you get in as a visitor, a contractor, or something less legal, and get out with a name that scares Inez.
- Setup and intent: Prison-perimeter mission. Not a full riot game. Tension, scanners, a yard glimpse, a conversation, a betrayal.
- Playable steps:
  1. Choose an approach: honest visitor with a forged relationship, HVAC contractor, or a night service-tunnel plan (hardest, loudest if failed).
  2. Inside, the man (Ray 'Postcard' Morin) is charming and already selling you. He wants a transfer promise you may not be able to keep.
  3. He gives a name: a retired planner who designed the original coastal 'opportunity zones', now in a Palisades house, and a rumor of a federal interest.
  4. A betrayal: someone sold your visit. A lockdown or a polite detention. Escape through a staff corridor, not a cartoon riot with 400 inmates, unless you cause one, which is a fail of the intended design.
  5. Voss may be in the visitor lot after, which is a conversation with implicit guns.
  6. Drive the scrub at night. Prison lights in the rearview.
- Fail conditions:
  - Postcard dies without talking.
  - You start a full riot (fail).
  - You are arrested with no escape variant completed (fail, retry from yard).
- Rewards and unlocks: The planner's name (Edwin Calder), a federal-interest rumor, prison exterior knowledge for Act 4, a moral flag about the transfer promise.
- Implementation notes: Keep inmates human. No party-game stereotypes as the entire population.

### 4.8.15 The Planner's Garden

- Mission ID: `mission.act2.15_the_planner`
- Act: 2 | Order in act: 15
- Lead: Either, stealth-first
- Support: partner
- Primary locations: A North Palisades house with a famous orchid garden, night or donor-hours day
- Target duration: 25-35 min
- Objective: Get Edwin Calder's original maps and a recorded memory of who paid to redraw the coast, then leave an old man alive.
- Setup and intent: Edwin is elderly, sharp, maybe regretful, maybe not. This is not an assassination unlocked by default.
- Playable steps:
  1. Day path: a garden-club tour. Night path: dogs, a nurse, a silent alarm to Palladium, a study safe.
  2. Talk to Edwin if you can. He may give you the maps if you already leaked to SUN-6 and he wants a cleaner legacy. Or he may call security.
  3. The maps are paper and beautiful. A photograph is not as good as the tube of originals, but it can be enough.
  4. A grandson or a nurse complicates violence. No violence toward them.
  5. Extract through Orchid Gate, the golf course, or a cliff-side stair that is legal and well-lit, not a wingsuit tutorial.
  6. If you kill Edwin, the maps can still leave, but Priya will not touch a murder story the same way, and Camila or Wade should have something to say.
- Fail conditions:
  - No maps, no recording.
  - You harm the nurse or any child (there should be no child in the combat plan).
  - You burn the garden and the maps together (fail).
- Rewards and unlocks: Original opportunity-zone maps, Edwin-alive testimony or Edwin-dead stain, Palisades garden interior, a clearer through-line from old planning to Aurelia now.
- Implementation notes: An old man's house should feel lived in: medicine, a dead wife's photograph, a draft of an apology he may never send.

### 4.8.16 Hook and Line

- Mission ID: `mission.act2.16_hook_and_line`
- Act: 2 | Order in act: 16
- Lead: Either, sea
- Support: partner, maybe Lourdes
- Primary locations: Outer Reef, a moonless night, a rendezvous boat
- Target duration: 25-35 min
- Objective: Intercept a Saffron Hook night run that is moving a server, not drugs, and decide whether to steal, sink, or bargain.
- Setup and intent: Open-water night mission. Navigation lights, confusion, a Coast Guard cutter on a clock.
- Playable steps:
  1. Leave from Paloma or a quiet cove. Lights discipline matters.
  2. Find the Hook boat by a radio frequency Inez spoofs, or by Lourdes's captain-sense if she trusts you.
  3. Board or come alongside. The crew is armed and also tired. A bargain can work if you have Hook reputation from Fuego Night.
  4. The server is heavy and awkward, not a USB stick. Carrying it is a verb. Dropping it in the drink is almost a fail (a dive recovery exists, brutal).
  5. A Coast Guard cutter closes if shots go long. You can dump guns, run shallows the cutter will not enter, or bluff a broken-down charter.
  6. Return to a dock you actually control. The server goes to Inez, who looks sick at what is on it: copies of copies of the Ledger, and a buyer's auction.
- Fail conditions:
  - Server lost in deep water without recovery.
  - You get arrested by the Coast Guard with the server (a fail, or a special branch that burns allies; default fail and retry).
  - You murder a surrendered crew after a bargain (allowed as a dark act, but it tanks Hook and Lourdes and should feel ugly, not cool).
- Rewards and unlocks: Auction intel (the Ledger will be sold), possible Hook truce or war, open-water boarding skill, Coast Guard heat knowledge, Inez dread flag.
- Implementation notes: The sea at night should be the set. Less HUD, more heading and radio.

### 4.8.17 Auction Week

- Mission ID: `mission.act2.17_auction_week`
- Act: 2 | Order in act: 17
- Lead: Both, planning heavy
- Support: Inez, optional Priya, optional July
- Primary locations: Multiple: a hotel suite, a marina, a private server farm in Midtown East
- Target duration: 35-45 min
- Objective: The auction for the assembled Ledger is this week. You cannot yet stop the whole machine, but you can crash this sale, steal the package, or poison it with a bad copy.
- Setup and intent: A planning mission with a short prep board: choose approach, gear, entries. This teaches the Act 3 heist planner in a smaller form.
- Playable steps:
  1. A planning screen in a safehouse or hotel: entry (hotel guest, marina staff, fiber closet), social vs stealth vs loud, whether to poison the Ledger with Inez's bad copy, whether to involve Priya for a simultaneous leak.
  2. Execute the chosen plan in a midtown server farm dressed as an art-storage business.
  3. Mid-mission complication: Hester's people and Voss's people both show, because of course they do.
  4. Win conditions: you leave with the package, or you leave with the sale ruined and a verifiable bad copy in enemy hands, or both.
  5. July, if in play, will try to tax the outcome. You can pay, refuse, or set him up.
  6. Extract into Canal Wards rain if the weather director is kind. A bascule-bridge timing beat if you are on a boat.
- Fail conditions:
  - The auction completes cleanly with a real Ledger leaving in an enemy car and you have no copy and no poison (fail).
  - Inez is captured here (fail; she should be remote unless you dragged her in).
  - You destroy the only copy of the Ledger including yours and have no evidence left (a pyrrhic option that is a special fail or a special bleak branch; default is fail with a line from Inez).
- Rewards and unlocks: Ledger package or poisoned-auction flag, heist planner tutorial complete, midtown server farm interior, July tax flag, Act 2 climax setup.
- Implementation notes: Let the player feel smart if they planned. Do not invalidate a quiet plan with a mandatory gunfight; make the complication adjustable.

### 4.8.18 Rain on Goldpoint

- Mission ID: `mission.act2.18_rain_on_goldpoint`
- Act: 2 | Order in act: 18
- Lead: Both, switch often
- Support: Inez remote, city as obstacle
- Primary locations: Goldpoint, Aurelia Spire lower floors, canals, a parking stack
- Target duration: 35-45 min
- Objective: Act 2 finale. Aurelia tries to wipe you with a legal-and-physical stroke: police pressure, a media smear, and a Palladium raid on your known safehouse. Flip it, take a war-room's worth of data from the Spire's mid floors, and live.
- Setup and intent: A defensive-offensive finale. Start on the back foot. End with a cost.
- Playable steps:
  1. Open on a raid of a safehouse the player actually uses if possible (fallback: Brickyard loft). A 60-second grab of essential items (Ledger copies, a photo, a go-bag). This teaches stash priorities.
  2. Split or stay together. A canal escape in rain is a signature sequence.
  3. A smear is on SUN-6 if you are identity-exposed; Priya may soften it if she is an ally, or the smear runs if you never called her.
  4. Counter: hit the Spire's mid-floor war room while Palladium is busy at the loft. Social entry is hard in rain and alerts; a service elevator from the marina mall is a designed path.
  5. In the war room: a list of upcoming condemnations, a 'problem persons' slide with your faces, and a federal task-force mention that surprises even Voss (a recorded call).
  6. Voss can appear. He still does not die unless the player is extraordinary and even then the story should prefer a wound and a retreat. He can save a civilian to show his self-image.
  7. Escape downward into a parking stack and out into the wet city. A partner can be wounded, not dead. The partnership is strained by a choice (who grabbed the go-bag, who left a neighbor exposed).
  8. End in a new, shabbier hide (a motel on Bait Mile or a stilt house) with the war-room data and the knowledge that federals are coming, which is not simply 'more cops'.
- Fail conditions:
  - Both leads down with no grab.
  - The war-room data is not taken and the Ledger copies are all seized (total wipe, fail).
  - You use a rocket on the Spire (fail, and the game should not issue rockets here).
- Rewards and unlocks: War-room data, Act 3 unlock, a safehouse lost (persistent!), partner-wounded flag, federal rumor confirmed, Voss wounded or hardened, a motel or stilt new home.
- Implementation notes: Losing a safehouse should sting in free roam. The player's remaining cars and clothes at that house need a recovery activity or a write-off. Design this, do not soft-ignore it.

## 4.8 Act 3 — Denial and Work — Mission Specs

### 4.9.1 Bait Mile Morning

- Mission ID: `mission.act3.01_bait_mile_morning`
- Act: 3 | Order in act: 1
- Lead: Both
- Support: Inez remote
- Primary locations: Bait Mile motel or stilt house, Lina's Smokehouse
- Target duration: 15-20 min
- Objective: Recover from the raid, count what you still have, and choose the Act 3 posture: leak and run, sell and vanish, or cut the head off Aurelia.
- Setup and intent: A walking talk and a small practical task (buy a burner, move a car, bandage a partner). The big choice is a posture, not a ending yet.
- Playable steps:
  1. Wake in the cheap new hide. Inventory check: which vehicles survived, which clothes, whether the Ledger copies are intact.
  2. A conversation at Lina's Smokehouse. The food is good. The choice is: Public (work with Priya and Samir), Market (use July and Hester's enemies), or Knife (go after Aurelia's CEO and Voss directly). The game lets you mix later, but this lean matters.
  3. A practical beat: move a tracked car to a new garage, or strip its box.
  4. Inez calls: the federal mention is real. A task force nickname on a forum she should not have access to: 'Operation Citrus Veil'. The name is terrible. Everyone hates it.
  5. A short optional tail of a man in a bland sedan who is not Palladium and not local PD. He gets away. That is fine.
  6. End with a map of three new pins, one per posture, all completable.
- Fail conditions:
  - You abandon both leads' hides and also fail to open the board (you must complete the conversation).
  - You shoot up the smokehouse.
- Rewards and unlocks: Act 3 posture flag, Operation Citrus Veil as a background clock, inventory recovery rules live, three new mission pins.
- Implementation notes: Let the player feel poor again for a minute, even if they still have millions in a sock.

### 4.9.2 Citrus Veil

- Mission ID: `mission.act3.02_citrus_veil`
- Act: 3 | Order in act: 2
- Lead: Either, quiet
- Support: Inez
- Primary locations: A federal field office front in Ledger District (a boring annex)
- Target duration: 25-35 min
- Objective: Learn what Operation Citrus Veil actually is: not your salvation and not simply your doom. It is a corruption probe that may eat you with the people you hunt.
- Setup and intent: A careful infiltration or a conversation if you have lawyer/Priya flags. Do not make this a patriotic fantasy or a cop-worship scene.
- Playable steps:
  1. Recon a boring annex with a serious antenna. Flags from earlier (sheriff truce, Priya, Whitcomb letter) open a talk path with an agent named Rowan Hale, who is tired and precise.
  2. Talk path: Hale will not partner with armed thieves, but may accept a dead-drop of evidence if it is clean.
  3. Steal path: copy a case tree that already includes Aurelia, Palladium, and your last names with question marks.
  4. A complication: Palladium is also watching the annex. A three-way awkwardness in a parking garage.
  5. Decision: give Hale a packet now, later, or never. This is a major flag.
  6. Leave quietly if you can. A federal wanted layer is not a toy; introducing it early as a full chase is too much unless the player creates it.
- Fail conditions:
  - You start a shooting war in a federal annex (fail, and a harsh unique consequence).
  - No information obtained and no conversation had.
  - You assassinate Hale (the game should discourage this to the point of a dark branch and a much harder Act 4).
- Rewards and unlocks: Citrus Veil knowledge, Hale-alive relationship flag, a federal-heat caution tutorial, parking-garage almost-comedy.
- Implementation notes: Hale is a person with a job, not a quest-giver in a windbreaker commercial.

### 4.9.3 The Calendar

- Mission ID: `mission.act3.03_ceo_calendar`
- Act: 3 | Order in act: 3
- Lead: Camila social or split
- Support: Wade, Inez
- Primary locations: Aurelia Spire, a charity breakfast, a private car
- Target duration: 25-35 min
- Objective: Get close to Aurelia's CEO, Victor Lang, and copy his calendar and driver pattern. Do not kill him here.
- Setup and intent: Victor is handsome in a way that tests well in focus groups, a former state commerce official, and sincerely fond of his own myth.
- Playable steps:
  1. A Bright Mangrove breakfast in a Spire podium room, still running even if the charity is wounded, because shamelessness is the brand.
  2. Covers: press (if not too exposed), service, or a donor-plus-one using Hester's world residue.
  3. Lift or copy the calendar from an assistant, a car, or Victor's unlocked-but-watched device during a handshake ritual.
  4. Wade can tag the official car with a tracker in the porte-cochere.
  5. Victor may speak to Camila if she is in his path. He is good at this. Let the player feel the charm and the nausea.
  6. Leave before Voss, who may still be injured, reappears as a rumor at the edge of the room.
- Fail conditions:
  - Victor dies (too early).
  - No calendar, no tracker.
  - A massacre at a breakfast.
- Rewards and unlocks: Victor's calendar, car tracker, a character reading on the CEO, possible face-to-face flag, a list of sites he will visit this week.
- Implementation notes: Do not write Victor as a cackling villain. Write a man who would call a wetland a blank canvas.

### 4.9.4 Driver Pattern

- Mission ID: `mission.act3.04_driver_pattern`
- Act: 3 | Order in act: 4
- Lead: Wade
- Support: Camila optional
- Primary locations: Goldpoint streets, Palisades, a private car barn
- Target duration: 20-30 min
- Objective: Follow Victor's driver for a day, learn the boring security, and steal or copy a spare official sedan for later use.
- Setup and intent: A tailing mission with rules: distance, traffic, a driver who is trained but human, a lunch stop, a car barn with two extra sedans.
- Playable steps:
  1. Start the tail in morning traffic. The GPS tracker helps but is not enough; teach visual tails.
  2. If you crowd him, he runs a counter-surveillance loop through Canal Wards. You can lose him and recover at the next calendar stop.
  3. Lunch at a place that takes itself seriously. The driver smokes. A possible conversation if Wade plays a fellow driver.
  4. The car barn in a quiet Palisades service street. Steal a sedan or copy its transponder. A loud steal still works and heats Palisades.
  5. Return the day with a written pattern in the board: school-run (if you go this way, do not involve children as hostages or tools; if a family school run exists, it is a no-strike window, period).
  6. Design note: if Victor has a family, they are off-limits and off-mission. Prefer a childless Victor or a family that never appears in a gameplay space.
- Fail conditions:
  - You never get a transponder or a pattern.
  - You use a family member as leverage (do not offer this).
  - You wreck the only tracked car with no backup plan and no calendar left (fail).
- Rewards and unlocks: Official sedan access, driver pattern, a possible sympathetic-driver flag, Palisades service knowledge.
- Implementation notes: Tailing should be tense and skill-based, not a scripted train.

### 4.9.5 Company Hat

- Mission ID: `mission.act3.05_palladium_hat`
- Act: 3 | Order in act: 5
- Lead: Either
- Support: partner
- Primary locations: Palladium Ward HQ, Goldpoint
- Target duration: 35-45 min
- Objective: Break into Palladium HQ and take internal communications, a drone policy file, and, if possible, dirt on Voss's budget that Hester would not want public either.
- Setup and intent: A mid-game corporate fortress heist. Multiple entries: job interview (audacious), delivery, night climb, sewer, or a stolen gray SUV and a wave.
- Playable steps:
  1. Planning board with entries and tools. A badge printer. A roof. A garage. A PR studio.
  2. Inside: training gym, dispatch, armory (do not clean the armory like a candy shop; take a little, not a tank).
  3. Objectives: comms server, drone policy (they want more air over Little Cartagena and the Reach), and a budget file.
  4. Voss may be present or in a sling, depending on flags. A conversation can replace a boss fight if you are in a talk branch.
  5. Alarm phases: internal lockdown, then city PD liaison, then a drone in the garage (destroy or ignore).
  6. Extract. A neighbor's birthday party is leaving a nearby restaurant; do not stream a gunfight through it. The game should path interested police away from that door if the player is not already there.
- Fail conditions:
  - No files taken.
  - You detonate the HQ (fail).
  - You execute surrendered staff (ugly flag and a fail of the intended objective if it costs you the files in a lockdown).
- Rewards and unlocks: Palladium files, possible Voss conversation, drone-policy evidence for Hale or Priya, a gray SUV officially usable with fewer flags, HQ interiors complete.
- Implementation notes: This should feel like a proper heist, the first truly big one.

### 4.9.6 Low Ceiling

- Mission ID: `mission.act3.06_drone_policy`
- Act: 3 | Order in act: 6
- Lead: Camila or Inez-assisted
- Support: Wade on a roof
- Primary locations: Little Cartagena and Civic Park, day, a test flight
- Target duration: 20-30 min
- Objective: Sabotage or expose a Palladium 'community drone pilot' over Camila's neighborhood before it becomes normal.
- Setup and intent: A public-space mission about cameras, not just guns. Kids not in play spaces. A protest can be happening if the SUN-6 leak was strong.
- Playable steps:
  1. Learn the test-flight window from the stolen policy.
  2. Options: jam (Inez), paint the lenses, stage a legal-bright protest that forces a delay, or hijack the feed and broadcast something true and embarrassing.
  3. Wade can be on a roof with a line-of-sight tool. Camila can be in the plaza with people she actually knows.
  4. A Palladium tech can be talked out of his career for a night, or not.
  5. If you shoot the drone down in a crowded plaza, you technically succeed and also scare people you love. Reputation should reflect that.
  6. Voss, if he speaks here, accuses you of not caring about 'real crime'. Let the player answer or walk.
- Fail conditions:
  - The program launches with no delay, no jam, no exposure (fail).
  - You fire into a crowd.
  - You frame a random neighbor as the saboteur (possible dark, but it should cost, and Tía Rivas will know).
- Rewards and unlocks: Drone program delayed or exposed, neighborhood reputation swing, a possible new community organizer ally, a taste of media-versus-security war.
- Implementation notes: The win should feel like civic courage if you played it that way, not only like a cool hack.

### 4.9.7 Counterparty

- Mission ID: `mission.act3.07_hester_counterparty`
- Act: 3 | Order in act: 7
- Lead: Either
- Support: July optional, Inez
- Primary locations: A private club in Goldpoint and a marina slip
- Target duration: 25-35 min
- Objective: Find someone who hates Hester Qing enough to fund or cover your next moves, without selling the wetlands to a different devil.
- Setup and intent: A social mission about money. The counterparty is a retired shipping heir, Anton Varela, charming and not kind.
- Playable steps:
  1. Get into a private club where old money pretends it is not in a fight with new money.
  2. Listen to Anton. He will help if you hurt Hester's Solara Land Vehicle 3. He wants the land too, just with his architect.
  3. Choice: take his money and later betray him, take his money and keep the deal (a worse ending lean), refuse and steal his slush anyway, or walk and stay poor and clean-ish.
  4. A marina-slip afterparty. A boat gift that is also a tracking device if you are careless.
  5. July may appear to 'help structure the deal'. He always takes a piece.
  6. Leave with a decision recorded in the board in plain language, not a hidden morality number only.
- Fail conditions:
  - You get no resource and no information (you must at least learn Anton's angle).
  - You murder Anton in the club (possible, but it closes a path and opens a war with his people; not a hard fail if you already have his slush, still a stain).
- Rewards and unlocks: Anton deal flag or refusal flag, possible large cash, a boat that may be bugged, a thematic warning about replacing one buyer with another.
- Implementation notes: The game should let a player refuse the slush and still complete the campaign, with tighter later missions.

### 4.9.8 The Unfinished Queen

- Mission ID: `mission.act3.08_unfinished_queen`
- Act: 3 | Order in act: 8
- Lead: Both
- Support: a small crew you can hire
- Primary locations: Drydock Number 4, the half-repainted cruise ship
- Target duration: 40-50 min
- Objective: A major heist: Aurelia and a shell are using the unfinished ship as a floating warehouse and a party space for buyers. Take the cargo ledger, a safe of cash, and a list of bids, then get off a ship that is also a maze.
- Setup and intent: A signature vertical interior. Plastic on the carpets, a ballroom in scaffolding, a dark engine crawl, a hidden hold.
- Playable steps:
  1. Planning: hire two specialists from a small list (a climber, a forger, a boat coxswain, a bored ex-welder). Each has a cost and a personality. If you cannot pay, a two-person plan still exists and is harder.
  2. Entries: gangway social, hull-scaffold climb, waterline hatch, or a fake inspection with a stolen port pass.
  3. Three objectives, any two required, all three for a gold debrief: cargo ledger, bid list, cash safe.
  4. Complications: a buyer tour in the ballroom, a sparking welder who is not in on the crime, and a Palladium fire team if you trip a silent alarm.
  5. The ship can go into a lockdown with over-loud horns. Escapes: gangway, crane-basket, water, or a service truck.
  6. Do not sink the entire drydock. That is a cinematic the game should not offer as a player verb.
  7. If a hired specialist is downed, you can extract them for loyalty or leave them for a cost in the community of specialists.
- Fail conditions:
  - You extract with fewer than two objectives and no useful photos (fail).
  - A specialist dies and you also get nothing.
  - You start a fire that threatens a residential quay (fail).
- Rewards and unlocks: Cargo ledger, bid list and/or cash, specialist loyalty table, Unfinished Queen interiors, a huge story photograph if you want it, Act 3 mid-climax loot.
- Implementation notes: This is a poster mission. Lighting, verticality, and a memorable extract matter as much as shootouts.

### 4.9.9 Names in the Hold

- Mission ID: `mission.act3.09_bid_list`
- Act: 3 | Order in act: 9
- Lead: Camila and Inez
- Support: Wade can be elsewhere
- Primary locations: Safehouse plus a short field trip to Midtown or the Keys
- Target duration: 20-25 min
- Objective: Turn the bid list into targets and allies. Visit or call two names. Decide who is bluff, who is hungry, who is already in Hale's file.
- Setup and intent: A connective tissue mission that makes the world feel populated. Not a filler fetch if the conversations are good.
- Playable steps:
  1. Inez spreads the list on a table. Five names, two visits required.
  2. Possible visits: a Keys hotelier, a Ridge packing-plant owner, a Lantern Row import boss, a CSU trustee who is horrified, a Gulfveil liaison already known.
  3. Each visit is a short playable scene with a unique space, not a phone menu only. One can be a phone if time-of-day is wrong, but prefer travel.
  4. At least one name tries to kill or buy you. At least one name becomes a useful leak.
  5. Hale, if you have a channel, can confirm which names are already in Citrus Veil.
  6. The board updates with a 'pressure map' of the buyer class.
- Fail conditions:
  - You visit nobody and also make no calls (fail).
  - You murder a horrified trustee who was trying to help (you can, and it should hurt the public path).
- Rewards and unlocks: Pressure map, at least one new ally or victim, possibly a new safe-meet, a cleaner picture of the buyer class.
- Implementation notes: Write each visit as if it could have been its own short story.

### 4.9.10 Stay on River Street

- Mission ID: `mission.act3.10_river_street_stay`
- Act: 3 | Order in act: 10
- Lead: Camila
- Support: neighborhood, Wade labor
- Primary locations: River Street, a condemnation morning, city crews and cameras
- Target duration: 25-35 min
- Objective: The city posts official notices on River Street. Stop a demolition survey day from becoming the end of the block, at least for now, using evidence, crowds, and maybe dirtier tools.
- Setup and intent: A set-piece about place. Legal protest, a barricade, a truck that might 'break down', a camera, a city lawyer, Palladium at the edge.
- Playable steps:
  1. Morning. Notices on doors. Tía Rivas has already baked, because that is how she fights sometimes.
  2. Win conditions (any two): a documented protest that Priya or a local streamer can air, a legal injunction packet into a clerk's hand (Whitcomb can actually help if you left her a letter), a survey truck delayed or turned back without torching it, a Palladium camera feed hijack that shows a commissioner on a boat with Hester.
  3. Violence against city laborers is a reputation massacre and a fail of the civic win. Violence against armed Palladium who shoot first is a different sentence.
  4. Wade can organize a legal-looking breakdown of a truck with real mechanic skill, which is the intended funny-and-kind path.
  5. A child should not be in the street as a shield. NPCs should pull kids inside. If the player looks for a cruel tool, it should not exist.
  6. End with a delay, not a forever victory. Hope with a date on it.
- Fail conditions:
  - The survey completes and you did nothing effective.
  - You fire on unarmed city workers.
  - You burn a house to 'save' it (fail).
- Rewards and unlocks: River Street delay flag (matters in the ending), neighborhood love or fear, possible Whitcomb-redemption beat, a commissioner-scandal hook.
- Implementation notes: If the player has been a monster in this neighborhood, fewer people come to the street. The game should remember.

### 4.9.11 The Commissioner

- Mission ID: `mission.act3.11_commissioner`
- Act: 3 | Order in act: 11
- Lead: Either
- Support: Priya optional, partner
- Primary locations: Civic offices, a boat on the canals, a suburban house in Poinciana Grove
- Target duration: 25-35 min
- Objective: Use the commissioner-on-a-boat hook, if you have it, or get it, and force a vote delay or a resignation without a cartoon kidnapping.
- Setup and intent: Political pressure mission. Suburb comedy if you visit the HOA house. A canal photo if you still need the hook.
- Playable steps:
  1. If you lack the photo, get it at a 'private wetlands briefing' on a canal boat at dusk.
  2. Present the problem to the commissioner: leak, quiet resignation, or a Hale packet.
  3. The commissioner is not a mastermind. He is a man who wanted a dock and a later job. He may cry. Let it be awkward.
  4. His family house in Poinciana Grove has HOA cameras that will call about your suspicious vehicle. This can be comedy.
  5. Palladium may try to clean the commissioner. You can intercept and actually save a man you do not like. That should be an option and a flag.
  6. A vote delay hits the board if you succeed.
- Fail conditions:
  - No delay, no resignation, no useful leak.
  - You murder the commissioner in his kitchen (dark branch, River Street may still lose, Hale may hunt you harder).
  - You harm his family (not offered).
- Rewards and unlocks: Vote delay or resignation, possible saved-commissioner flag, HOA comedy, a civic-office interior, a reminder that mid-level men make machines work.
- Implementation notes: Satire, not cartoon blood, is the default.

### 4.9.12 SOL After Hours

- Mission ID: `mission.act3.12_airport_night`
- Act: 3 | Order in act: 12
- Lead: Both
- Support: a specialist optional
- Primary locations: Solara International, airside, a general-aviation hangar
- Target duration: 35-45 min
- Objective: A plane booked under a shell will take a physical Ledger copy and a cash courier out of the state. Stop it on the ground, or in the last legal moment of a runway, without becoming a massacre in a terminal.
- Setup and intent: Airport mission. Security layers, a public terminal, a restricted airside, a hangar, a runway that should not be a playground unless the last moment demands it.
- Playable steps:
  1. Day recon is optional and useful: observation deck, staff badges, a service road.
  2. Night: enter airside via cargo, GA, or a forged work order. Terminal violence is a fail of the intended design.
  3. The hangar has the courier, a pilot who may not know the cargo, and a plane that can be disabled with a mundane tool (chocks, fuel, a transponder lie) rather than a missile.
  4. If the plane starts its takeoff, a last-chance road-chase on a service track, not a player-fired rocket at a passenger-adjacent runway. The shell plane is a small jet, not a packed airliner. Still, keep it grounded if at all possible.
  5. Voss or a Palladium unit may already be here to swap the package. A three-team problem.
  6. Extract back through a fence or in a stolen service van. Airport police are their own agency and they are not fools on their own concrete.
- Fail conditions:
  - The plane leaves with the package and you have no alternative copy of that material (fail).
  - You fire on a packed airliner or the public terminal (hard fail, do not glorify).
  - You kill the unaware pilot after they surrender (ugly, costs, and if it also loses the package, fail).
- Rewards and unlocks: Package stopped, airport interiors, possible small-jet access later, airport-police heat knowledge, a courier who can talk if kept alive.
- Implementation notes: Thrilling and adult. No airport-terror fantasy.

### 4.9.13 Weekend at Heron Cay

- Mission ID: `mission.act3.13_victor_weekend`
- Act: 3 | Order in act: 13
- Lead: Both
- Support: specialists optional
- Primary locations: Heron Private Cay, three mansions, a staff dock, tide paths
- Target duration: 40-50 min
- Objective: Victor Lang spends a weekend on Heron Private Cay with two buyers and a safe of signatures. Get the signatures, a confession, or both, and get off an island that is designed to keep strangers off.
- Setup and intent: The second poster heist of Act 3. Staff tunnels, a tide garage, a glass house, a booth on the bridge, a beach path that only exists at low tide.
- Playable steps:
  1. Prep: tide chart matters. A low-tide approach is a designed silent path. A high-tide approach is boats and a booth.
  2. Social: staff uniforms, a caterer, a fake buyer if Anton or July is in play.
  3. Objectives: signature folio, a recorded conversation in a glass room that is bad at secrets, optional cash, optional a tracker on Victor himself (creepy, effective, a conversation later).
  4. Staff are workers. The intended path treats them as people to sneak past or pay. A sadistic path is possible and should be condemned by partners.
  5. If loud: Palladium boats, a private bridge lockdown, a swim you might not want.
  6. A storm can roll if the weather wants. Use it. Do not require it.
  7. Victor still should not die here unless the player is insistent at the end of a loud path; even then, prefer a capture or a wound. Killing him here shortens Act 4 and is a recognized branch.
- Fail conditions:
  - No folio, no recording, no useful proof.
  - You murder staff as the plan (if the player does this, the mission can 'succeed' on objects and fail the partnership: Camila or Wade may refuse the ending's kinder doors).
  - You get stuck in a tide path and drown with no checkpoint (give a checkpoint on the cay).
- Rewards and unlocks: Signature folio, recording, possible Victor-wounded or Victor-captured flag, cay interiors, a tide-path discovery for free roam, partnership-strain flags.
- Implementation notes: Glass, water, and silence should be the weapons of the intended plan.

### 4.9.14 Good Copy, Bad Copy

- Mission ID: `mission.act3.14_good_copy_bad_copy`
- Act: 3 | Order in act: 14
- Lead: Inez-led, player defends
- Support: both leads in the field
- Primary locations: Inez's new hide (a moving print shop), Brickyard and Southrail
- Target duration: 20-30 min
- Objective: Inez is compiling the public packet and the poison packet. A hit team comes for her. Keep her alive and keep both packets off a fire.
- Setup and intent: A defense mission that can be prepped (cameras, exits, a decoy shop). Inez is not a crate to carry the whole time; she moves, works, and snaps at you.
- Playable steps:
  1. Help Inez move compilers to a new shop if you did not already. Trap a door, set a go-bag, choose a decoy.
  2. The hit team is mixed: a Palladium contractor and a cheaper King or Hook gun, which tells a story about alliances.
  3. Protect the machines long enough to finish a write. A progress bar is okay if it is diegetic (a real copy percent on a screen).
  4. If the shop is lost, a running second write from a backup drive in a bag. Do not make the backup automatic if the player ignored Inez's earlier advice.
  5. Extract Inez to a place she accepts (not a motel full of windows).
  6. A quiet last line from Inez about leaving Solara after this, which may or may not be true.
- Fail conditions:
  - Inez dies.
  - Both packets are destroyed and no backup exists.
  - You use Inez as bait without a plan and she dies (same fail, worse line).
- Rewards and unlocks: Public packet and/or poison packet complete, Inez alive, a specialist community debt if they helped, a burned shop that stays burned in the world.
- Implementation notes: Losing the shop should, like the safehouse, leave a scar in free roam.

### 4.9.15 The Packet Goes Out

- Mission ID: `mission.act3.15_public_packet`
- Act: 3 | Order in act: 15
- Lead: Camila or a split
- Support: Priya, Hale, or a pirate radio, depending on flags
- Primary locations: Wavehouse Studios, SUN-6, Ridge pirate mast, or a federal dead-drop — player chooses a channel
- Target duration: 25-35 min
- Objective: Release what you can prove. Choose the channel and accept the heat that follows.
- Setup and intent: A mission with three viable doors. Each has a playable sequence, not a menu-only ending.
- Playable steps:
  1. Choose: Priya (broadcast, legal risk, public), Hale (federal, slower, safer for some, riskier for you if you are dirty), pirate mast plus night market leak (chaotic, popular in some districts, dismissable in others), or a mix if you have time and guts.
  2. Play the chosen sequence: a studio insert, a dead-drop in a park garage, or a climb of the Ridge fire tower in wind.
  3. Opposition arrives according to how loud you were. You can still die on the night before you change the city.
  4. If you choose no one and try to sell the packet only to Anton or Hester, the mission can complete as a cynic's success and lock out some ending doors. The game should say this plainly at the choice.
  5. A city-wide radio interruption can play after, in free roam, with reactions that differ by station.
  6. Partner opinions may split. That is good.
- Fail conditions:
  - You lose the packet in transit and have no backup (Inez will be furious; a last backup can exist if you were careful).
  - You kill Priya or Hale as your 'channel' (fail of this mission).
  - You do nothing until a timer of in-game days expires and Victor leaves the state (a fail with a special line).
- Rewards and unlocks: Public-pressure max flag or cynic-sale flag, world reactions (protests, denials, a stock joke, a neighborhood party, a Palladium lie), Act 3 finale unlock.
- Implementation notes: The world should actually change: new NPC lines, new graffiti, a tighter Goldpoint, a prouder plaza, a frightened boardroom.

### 4.9.16 Denial Day

- Mission ID: `mission.act3.16_denial_day`
- Act: 3 | Order in act: 16
- Lead: Both
- Support: the city
- Primary locations: Aurelia campus and Spire, Civic Park protest, Ledger Boulevard
- Target duration: 35-45 min
- Objective: Act 3 finale. Victor goes on camera to deny everything and announce a 'community reset'. Palladium tries to scoop remaining evidence and remaining people (Samir, Priya, a union contact, maybe Mateo if you have been sloppy). Stop the scoop, break the denial, and survive a city that is suddenly awake.
- Setup and intent: A multi-site finale with a director that lets you pick an order and still finish. Switch characters. The protest is a space to move through, not a shooting gallery.
- Playable steps:
  1. Opening: the denial plays on screens in the world. You can ignore the TV and still feel it on phones and in bars.
  2. Protect or extract at least two threatened people from a list generated by your flags (always at least Samir or Priya or Inez, never a child-hostage plot).
  3. Break the denial: cut a feed, project a clip, or walk a packet onto a stage you should not be able to walk onto.
  4. Victor leaves in a motorcade. You may intercept for a chase that ends in a crash or a slip. He should usually live to Act 4, wounded or humiliated, unless the player has already been on a kill-Victor branch.
  5. Voss can choose his own loyalty here: company, self, or a surprising professional line if Hale is also closing in. Do not make him randomly stupid.
  6. End in a street that is not on fire, preferably, with a partnership argument about what 'winning' just meant, and a clock toward a last off-shore meeting and a last house-cleaning.
- Fail conditions:
  - You save nobody and the denial stands with no counter (fail).
  - You fire into the protest (hard fail).
  - Both leads down.
- Rewards and unlocks: Act 4 unlock, world-state 'Denial Day happened', saved-or-lost ally list, Victor status, Voss loyalty lean, a city that looks different the next morning (cleanup, barricades, a proud mural attempt, more cameras).
- Implementation notes: This is the political climax. Act 4 is the personal and the last doors.

## 4.9 Act 4 — Doors — Mission Specs

### 4.10.1 Ashes and Lists

- Mission ID: `mission.act4.01_ashes_and_lists`
- Act: 4 | Order in act: 1
- Lead: Both
- Support: whoever is still alive
- Primary locations: A quiet interior (clinic, bakery back room, or a boat)
- Target duration: 15-20 min
- Objective: Count the living, the evidence, and the remaining knives. Choose the last target order: Victor, Voss, Hester's money, or a clean federal handoff.
- Setup and intent: A breath. Inventory of flags. No need for a gun.
- Playable steps:
  1. A conversation with objects: a newspaper, a bandage, a mural photo, a bill still unpaid, a go-bag.
  2. The player sets a last posture: Hand it to Hale, Finish the company, Take the money, or Burn the Ledger and walk (the walk is not instant; it still needs doing).
  3. A phone call from someone unexpected based on flags (Whitcomb, Anton, July, Dolly, Lourdes, even Rooker if alive).
  4. A practical: one last legal license, one last disguise, one last vehicle move.
  5. Inez, if alive, tells you the Ledger has one more physical backup she just found a hint to, or that it does not. Either can be true depending on whether you poisoned earlier.
  6. Mateo, if alive, may ask Camila to stop. The player can listen and still continue, or promise and mean it, or promise and lie.
- Fail conditions:
  - You skip the conversation by shooting the contact in the room (fail).
  - You abandon the game state (just walk out of the mission and never pick a posture; the pins will wait, but this mission must record a lean).
- Rewards and unlocks: Final posture flag, a cleaned board, a last-target order, emotional promises recorded.
- Implementation notes: If a player has lost many allies, this scene should feel thin and honest, not padded with new best friends.

### 4.10.2 The Last Backup

- Mission ID: `mission.act4.02_last_backup`
- Act: 4 | Order in act: 2
- Lead: Either
- Support: partner
- Primary locations: A location that fits the hint: a bank box, a church crypt, or the sub pen at Fort Saffron
- Target duration: 25-35 min
- Objective: Retrieve or destroy the last physical backup of the Ledger so you, not everyone else, control whether it lives.
- Setup and intent: A compact infiltration that changes with the hint. Default design: Fort Saffron sub pen, wet and echoing, a Coast Guard-adjacent risk.
- Playable steps:
  1. Approach by boat or a quiet road at Fort Saffron. The active pier is still active.
  2. Enter the sub pen. Bats, water, a generator, a sealed cabinet that is too modern for the room.
  3. A rival team can be here: July's, Hester's, or Hale's, depending on who you have angered or invited.
  4. Choice: take it, destroy it in place, or leave it for Hale with a note. All three are valid endings lean.
  5. Extract without turning the Coast Guard into a massacre. A bluff and a running boat should be enough if you are clean and fast.
  6. If you destroy the Ledger and all copies, later missions about selling it close, and Burn/Walk becomes more honest.
- Fail conditions:
  - The backup leaves with a rival and you have no other copies and no photos (fail unless you already chose a true burn and can confirm destruction — if a rival takes it, you must intercept).
  - You die in the pen with no checkpoint (give one at the hatch).
- Rewards and unlocks: Ledger final-control flag (held, destroyed, or given), Fort interiors, a rival-relationship update, possible Coast Guard heat.
- Implementation notes: The object should feel heavy, almost stupidly mundane: a case with a light.

### 4.10.3 Professional Courtesy

- Mission ID: `mission.act4.03_voss_choice`
- Act: 4 | Order in act: 3
- Lead: Either, talk-capable
- Support: partner at a distance
- Primary locations: A place Voss would agree to meet: a range, a parking structure, a pier at Iron Dock, or Hale's shadow
- Target duration: 20-30 min
- Objective: Meet Marin Voss for a last conversation that can end in a truce, an arrest handoff, a fight, or a death.
- Setup and intent: A character climax for the rivalry. The location should feel chosen, not random. If Voss died earlier (rare), this mission is replaced by a ghost-hunt of his second-in-command, Keisha Pollard, who is less theatrical and more dangerous in a quiet way.
- Playable steps:
  1. Set the meet through a channel he respects (a phone, Hale, a card left in a gray SUV).
  2. Come early. He came earlier.
  3. Talk. He will offer a story in which he was a professional in a dirty system. Parts of it may be true. He may offer to flip on Victor if you go with Hale. He may try to kill you because you embarrassed the firm.
  4. If a fight happens, it should be human-scale, not a health-sponge boss. Use cover, words in between, a last wound.
  5. If a truce happens, he walks and appears in the epilogue in a smaller life or a courtroom.
  6. Keisha, if present, is the one who might actually shoot if the talk is too pretty.
- Fail conditions:
  - There is no fail except death or an abandon. Killing or sparing is a result, not a fail. A fail is only dying or leaving a captured partner behind.
- Rewards and unlocks: Voss status (dead, flipped, truce, at large), Keisha status, a possible ally in a strange suit, emotional closure or a new scar.
- Implementation notes: Give the actor (and the writer) room. This mission is why a rivalry exists.

### 4.10.4 Liquidity Event

- Mission ID: `mission.act4.04_hester_liquidity`
- Act: 4 | Order in act: 4
- Lead: Either, white-collar plus a chase
- Support: Inez remote
- Primary locations: Solara Exchange, a private airstrip road, or a Keys wiring office
- Target duration: 25-35 min
- Objective: Stop Hester Qing from moving the Solara land money to a new vehicle, or let her go in exchange for something you name.
- Setup and intent: A finale for the money plot. She is not a brawler. Her danger is a signature, a lawyer, a plane, a calm voice.
- Playable steps:
  1. Find her in motion: a last day of transfers. Inez can see some of it if she still has a hook in a bank.
  2. Approaches: freeze via Hale, embarrass via Priya, rob the courier, or talk to Hester like a person who still has a passport.
  3. If you talk, she may offer you a cut and a quiet life. Taking it is a valid cynical ending lean.
  4. If you chase, it is cars or a small plane on Paloma Airstrip, skillful, not a missile.
  5. Do not harm a random banker who is in her office doing a job.
  6. Result: money frozen, money stolen, money gone, or money shared. The board should say which, plainly.
- Fail conditions:
  - You get nothing and the money leaves and you needed it for a posture you chose (if your posture was Hand to Hale and she leaves, Hale can still work; if your posture was Take the money and she leaves, fail). If posture is Burn/Walk, letting her run is allowed but should feel unfinished unless you already burned the Ledger.
  - You murder a bank of clerks.
- Rewards and unlocks: Hester status and money status, possible fortune, possible legal freeze, airstrip set piece if used.
- Implementation notes: She should get a last intelligent line, even if she loses.

### 4.10.5 The Invoice

- Mission ID: `mission.act4.05_july_invoice`
- Act: 4 | Order in act: 5
- Lead: Either
- Support: maybe a trap
- Primary locations: Club Cinder in daylight, or a canal boat, or a parking lot behind a florist
- Target duration: 15-25 min
- Objective: Julian Mora presents an invoice for 'services' and a last offer. Pay, refuse, set him up, or end him.
- Setup and intent: A short, sharp character mission. July is always a deal.
- Playable steps:
  1. He chooses a public-enough place because he is not a fool.
  2. He knows things about your last posture. He always does.
  3. Options: pay a ridiculous tax, trade him a favor that dirty-ends someone else, hand him to Hale, let Camila or Wade hit him, or walk.
  4. If you try to kill him in the open, it is messy. If you try to kill him later, a unique short tail exists.
  5. If he lives, he may still appear in a mid-credits sting. If he dies, someone else sends an invoice in the epilogue, because the job exists even when the man does not.
  6. A small optional mercy: he has a dog-sitter and a plant, not a tragic secret family plot. Keep it light and human.
- Fail conditions:
  - No hard fail except death or abandoning a partner in a trap. Being fleeced is a result. Killing him is a result.
- Rewards and unlocks: July status, money change, a possible mid-credits flag, a thematic full-stop on brokers.
- Implementation notes: Do not turn him into a supernatural devil. He is a man in a linen jacket who always finds the door.

### 4.10.6 The Promise

- Mission ID: `mission.act4.06_mateo_promise`
- Act: 4 | Order in act: 6
- Lead: Camila
- Support: Wade can wait outside
- Primary locations: Ward Clinic, High Steps, maybe the hospital billing office one last time
- Target duration: 15-25 min
- Objective: If Camila promised Mateo something, she has to walk it or break it in a playable scene. If she did not, this is a quieter visit that still matters.
- Setup and intent: Personal mission. Required if Mateo is alive. If he is not, a grave or a mural visit replaces it and is shorter and harder to write; be gentle.
- Playable steps:
  1. A conversation that is not a debrief of the plot. Mateo's life is not the Ledger.
  2. A practical: a bill, a bus ticket, a cousin in another state, a job Tía knows about, or a refusal to be moved.
  3. A threat still exists if Palladium remnants are vengeful. A short protection beat can happen, or not, depending on flags.
  4. Wade's presence can be a comfort or a reminder of the life that got them here.
  5. The player can lock a 'Camila leaves Solara after' flag or a 'Camila stays and builds' flag.
  6. No loot reward is required. A wardrobe item from a sibling joke is enough if you want something.
- Fail conditions:
  - If Mateo is alive and you use him as bait, the partnership and neighborhood should break in ways the ending reads. That is a fail of the promise, recorded, not a game-over unless he dies here.
  - A shootout in the clinic is a fail of intent; if enemies come, take it outside.
- Rewards and unlocks: Camila personal ending lean, Mateo status confirmed, neighborhood emotional state, a possible departure ticket item.
- Implementation notes: This is why the clinic bill existed in mission one.

### 4.10.7 Clean Line

- Mission ID: `mission.act4.07_wade_track`
- Act: 4 | Order in act: 7
- Lead: Wade
- Support: Camila in the stands or the pits
- Primary locations: Pine Flat Speedway, dusk, a legitimate or illegitimate last race
- Target duration: 20-30 min
- Objective: Wade gets a last night on the track that is about who he is when nobody is offering a ledger. Win or lose, the conversation after is the mission.
- Setup and intent: If the speedway was burned or closed by earlier chaos, move it to a back-road time trial on Cattle Line at dusk. Prefer the lights if they still work.
- Playable steps:
  1. A small field of people Wade knows, including maybe Dolly, maybe the ringer from Act 1 if alive.
  2. The race is fair unless the player has enemies who would rather wreck him. You can play both versions.
  3. Driving should feel great here. This is a love letter to the handling model.
  4. After: a conversation about leaving, staying, opening a legal shop, or never going clean. Lock a Wade ending lean.
  5. If Camila is in the stands, a look that does the work of a speech.
  6. Optional: Rooker, if alive and inverted, hands Wade a part and does not ask for a soul. Or he does, and you refuse.
- Fail conditions:
  - No hard fail except a voluntary abandon or a death. Crashing out is a result that writes a different after-conversation, not a game-over.
- Rewards and unlocks: Wade personal ending lean, a last race recorded as win/loss/DNF, a possible legal-shop flag, a souvenir trophy that is not ironic unless he wants it to be.
- Implementation notes: Let the engine note hold a second longer than is fashionable.

### 4.10.8 The Front Door

- Mission ID: `mission.act4.08_hale_door`
- Act: 4 | Order in act: 8
- Lead: Either or both
- Support: Inez packet, lawyers maybe
- Primary locations: Federal annex, or a neutral courthouse conference, or a parking-lot dead drop made official
- Target duration: 20-30 min
- Objective: If you are on a Hale path, walk in with what you have and negotiate your own heads, or do not, and accept a later hunt.
- Setup and intent: Required for Hand-it-over posture, optional but available for others. A talk mission with a door that can still become a raid if you brought the wrong bag.
- Playable steps:
  1. Arrive clean or arrive dirty. They will notice the difference.
  2. Hale offers a narrow hall: cooperation, limited immunity talk that is not a magic shield, a list of names they want in court, a list of things they will still charge.
  3. The player can accept, stall, walk, or try to record and blackmail a federal, which is a terrible idea and should be labeled as such by Inez if she is in your ear.
  4. If Voss flipped, he may already be in the next room. That scene can be ice-cold and good.
  5. If you walk, you still have Finish or Burn paths. If you accept, Act 4's remaining violent doors shrink but do not all vanish (Victor may still run).
  6. Leave through the front door if you can. It is a luxury in this story.
- Fail conditions:
  - A shooting in the annex is a fail of this mission. A walk-out is not a fail. A rejected deal is not a fail.
  - If you came to assassinate Hale, that is a different dark mission the game can acknowledge as a betrayal of this briefing and a hard ending lean.
- Rewards and unlocks: Federal deal status, possible limited-immunity flag, a list of court names, a narrowing of later heat if you play it straight.
- Implementation notes: Do not promise the player a Hollywood immunity bath. Promise a messy adult arrangement.

### 4.10.9 A House on the Ridge, a House on the Water

- Mission ID: `mission.act4.09_lang_house`
- Act: 4 | Order in act: 9
- Lead: Both
- Support: specialists optional
- Primary locations: Victor Lang's last holdout: a Palisades house or a Gulfveil guest lodge, depending on flags
- Target duration: 35-45 min
- Objective: Go get Victor Lang: arrest support, capture, or, if the player has been on this knife the whole time, a killing that the game should not pretend is a triumph.
- Setup and intent: The antagonist climax. Victor is not a final-boss in a vault with three health bars. He is a man in a nice house with a panic room, a boat, a last lawyer, and maybe a Palladium remnant if Voss did not flip.
- Playable steps:
  1. Approach with a plan: Hale's people at the edges if you have a deal, a quiet entry, a social lie, or a loud push.
  2. The house is full of art and no memory of wetlands.
  3. A panic room with a timer and a phone to a helicopter. Stopping the pad or the boat is the real clock.
  4. Talk if you can. Victor will offer land, money, a job, a myth of shared greatness. He will also offer to destroy remaining people you love as a concept, which should make the player angry without a cheap gore threat on-screen.
  5. Capture is the intended professional end for many postures. A kill is allowed and should be ugly, fast, and then quiet.
  6. If he escapes here, a short last-chase mission follows (4.10). If he is taken or dies, 4.10 becomes a different cleanup.
- Fail conditions:
  - Victor escapes and you also lose the last evidence (fail). If he escapes and you still have evidence, you go to 4.10.
  - You slaughter household staff as a plan.
  - A partner is left in the panic room.
- Rewards and unlocks: Victor status (captured, dead, escaped), last evidence confirmed, a house that can become a crime scene in the world, ending doors opening or closing.
- Implementation notes: The last shot in the house should have space in it. Do not cut to a logo sting immediately.

### 4.10.10 Last Chase

- Mission ID: `mission.act4.10_last_chase`
- Act: 4 | Order in act: 10
- Lead: The better driver, switch allowed
- Support: partner
- Primary locations: Palisades Drive, the Loop, Reach Causeway, or the Saffron Span, depending on Victor's exit
- Target duration: 15-25 min
- Objective: If Victor runs, end it on the road or the water in a chase that uses everything the player has learned about handling and restraint.
- Setup and intent: If Victor did not run, this mission is 'Last Chase' still, but the runner is a Palladium remnant or a money courier; the text changes. Always have a version so the campaign structure stays solid.
- Playable steps:
  1. A three-phase chase: city or estate roads, a highway or causeway, a pinch (a bascule, a checkpoint, a sandbar, a storm).
  2. Hale's people or local PD may be in the mix if a deal exists. Do not let them steal the fun if the player is driving well, but let them help if the player is tired of it.
  3. Victor, if present, is a passenger or a surprisingly decent driver. A crash can end it.
  4. The player can choose to box, PIT, or talk him down if a radio channel exists.
  5. A cruel ending (forcing a cliff) is possible and will be read by the epilogue as a cruel ending. A clean box is possible too.
  6. After: sirens, a long breath, a partner line that is not a one-liner from a trailer.
- Fail conditions:
  - The runner escapes the map with the last evidence and no federal intercept (fail). If federal intercept exists, a success-without-you is possible and should feel mixed.
  - You cause a mass-casualty pileup on purpose in a tourist bus (the game should try to keep buses out of the pinch, and should fail the intended hero ending if you use a bus as a weapon).
- Rewards and unlocks: Final capture or death of the runner, a driving-coda, a world news flash, scars on a stretch of road that can linger for a while as wreck cleanup.
- Implementation notes: Make this the best chase in the game, not the longest for its own sake.

### 4.10.11 What the Tide Keeps

- Mission ID: `mission.act4.11_what_the_tide_keeps`
- Act: 4 | Order in act: 11
- Lead: Both
- Support: the remaining city
- Primary locations: Multiple possible ritual endings: a pier at dawn, a courthouse step, a bakery, a speedway infield, a mangrove boardwalk, a leaving ferry
- Target duration: 20-30 min
- Objective: The narrative climax after the knives. Walk the last choice into the world: testify, leak the last thing, burn the case, pay a bill, board a ferry, or look at the water and not speak.
- Setup and intent: A playable epilogue-in-advance, still in Act 4, that commits the ending. Different locations based on posture and promises.
- Playable steps:
  1. The game names, in plain UI, what you are about to do, so no one is surprised by a secret worst ending unless they chose a secret worst path.
  2. If burn: a literal fire in a safe can, or a drop into a channel, with a partner witness. Simple and grave.
  3. If testify: steps, cameras, a statement that can be fully written short and played, or skipped after the start.
  4. If leave: a ferry or a car on the Span at dawn, with a last optional stop in a district you love.
  5. If stay and build: a deed, a shop, a neighborhood meeting, a ridiculous foam hat in a box.
  6. If cynical cash-out: a plane or a hotel, and a silence that is not as comfortable as the player hoped, unless they really do not care, which the game can also honor without a moral lecture, only a tone.
  7. A last optional visit montage can be player-driven rather than a forced slideshow: give a day of free roam with marked 'people who would like to see you' and a 'I'm done' button.
- Fail conditions:
  - No traditional fail. Only death on the way, or a last-minute abandon that returns you to free roam with the ending uncommitted.
- Rewards and unlocks: Ending committed, credits ready, free-roam post-game flags staged, a last inventory of the living.
- Implementation notes: Do not play a song that tells the player what to feel until they have had a few seconds of air.

### 4.10.12 Keys in the Bowl

- Mission ID: `mission.act4.12_credits_and_keys`
- Act: 4 | Order in act: 12
- Lead: Player-driven
- Support: post-game
- Primary locations: The state of Solara after
- Target duration: 10 min plus credits plus free roam
- Objective: A short staged scene into credits, then a return to the map with post-game tools, leftover side content, and a few threads that did not need to be in the main knife-fight.
- Setup and intent: This is a mission in the list so production treats it as real: a credits pass, a post-game bootstrap, a New Game Plus door, and a 'where they are now' if the player wants it in a menu, not as forced text.
- Playable steps:
  1. A credits sequence the player can skip with a warning if this is the first time.
  2. World state loads: arrests in the news, a vacant Spire office, a River Street that did or did not hold, a Palladium sign that came down or did not, Voss in a court drawing or a fishing hat or a grave.
  3. Unlock: post-game mastery challenges, a New Game Plus talk, a photo-mode filter named after a district you loved, a last radio special.
  4. A mid-credits sting if July lives, or if the invoice arrives from someone new.
  5. A post-credits return to a safehouse with a bowl of keys on a table: cars, boats, a clinic key, a speedway paddock key, maybe a ferry token. The player can go outside.
  6. The game should not immediately throw a huge '70% complete' nag. A quiet map is allowed for a night.
- Fail conditions:
  - No fail.
- Rewards and unlocks: Post-game free roam, credits, NG+ flag available, mastery board, a bowl of keys as a diegetic menu if you want a last joke.
- Implementation notes: End production of the campaign as if this were a place, not a trailer.

## 4.10 Epilogue Threads — Mission Specs

### 4.11.1 On the Record

- Mission ID: `mission.ep.01_priya_book`
- Act: 5 | Order in act: 1
- Lead: Camila or either
- Support: Priya
- Primary locations: A diner or SUN-6 after, a box of files
- Target duration: 10-15 min
- Objective: Help or refuse a book and a proper series. Optional post-game story.
- Setup and intent: A short walk-and-talk and a choice about your names in print.
- Playable steps:
  1. Priya asks. She will write it with or without you, but with you is fairer.
  2. You can give her a last unused photo or not.
  3. A small opposition beat if remnants still exist (optional, skippable if the world is truly quiet).
  4. A title joke that is not GOLD TIDE unless she is being ironic.
- Fail conditions:
  - No fail except an abandon.
- Rewards and unlocks: A book item in a safehouse, a radio interview you can hear later, a slightly different tourist NPC line about 'that show'.
- Implementation notes: Keep it short and adult.

### 4.11.2 Stakes in the Mud

- Mission ID: `mission.ep.02_samir_stakes`
- Act: 5 | Order in act: 2
- Lead: Either
- Support: Samir, rangers
- Primary locations: Mangrove Reach, a legal survey day
- Target duration: 10-20 min
- Objective: Walk a legal re-survey if River Street and the Reach still have a chance. Optional, hopeful, or bitter if you failed them.
- Setup and intent: If the wetlands were lost, this becomes a documentation day and a memorial, still worth playing.
- Playable steps:
  1. Place or witness official stakes. No gun.
  2. A last airboat ride if you want one.
  3. Samir may leave the state for a job, or stay. A flag.
  4. Photograph a bird because the game should let you.
- Fail conditions:
  - No fail.
- Rewards and unlocks: A map correction in the official in-world tourist map, a photo, a possible ranger-neighbor greeting forever.
- Implementation notes: Let the Reach be the Reach.

### 4.11.3 Open Sign

- Mission ID: `mission.ep.03_shop_keys`
- Act: 5 | Order in act: 3
- Lead: Wade or both
- Support: Dolly optional
- Primary locations: Westyard or Heatridge, a legal garage
- Target duration: 10-20 min
- Objective: If Wade's legal-shop flag is on, open the shop. If not, visit the empty bay and decide later, or sell it.
- Setup and intent: A diegetic business tutorial if the player still has not run a business, or a victory lap if they have.
- Playable steps:
  1. Unlock a bay. Put a sign. It can be badly named; the player can type a name with a filter.
  2. Service one car as a ritual, not a grind.
  3. A first customer who is a familiar face or a stranger with a story.
  4. Camila can bring coffee and not have to say something perfect.
- Fail conditions:
  - No fail.
- Rewards and unlocks: A legal business node, a modest income, a place that exists in the world at night with a light on.
- Implementation notes: This is a life, not a loot loop.

### 4.11.4 Invoice Two

- Mission ID: `mission.ep.04_invoice_two`
- Act: 5 | Order in act: 4
- Lead: Either
- Support: a new broker or July
- Primary locations: A florist parking lot, or a ferry, or a mid-credits made playable
- Target duration: 10-15 min
- Objective: The job exists after the men. A new invoice arrives. You can burn it, take it, or laugh and go fishing.
- Setup and intent: A post-game hook that should not restart the whole plot. A small job or a refusal.
- Playable steps:
  1. Read the invoice. It is almost funny.
  2. If you take it, a short original job (a car, a photo, a box) that does not re-open the Ledger.
  3. If you refuse, a fish or a race or a nap is a valid cinematic end.
  4. If July lives, he can be the one watching. If not, a stranger in a cheaper jacket.
- Fail conditions:
  - No fail.
- Rewards and unlocks: A small cash or a small joke item, a confirmation that free roam will still have flavor, a final line.
- Implementation notes: Do not set up 'Season 2: even larger conspiracy' as a requirement. A hint is enough.

## 4.12 Mission Production Notes

Build missions in vertical slices: one social, one driving, one stealth-port, one community, one heist, rather than all of Act 1 in order if staffing is tiny. Then stitch order and flags.
Every mission needs a brief (phone, in-person, or diegetic), a fail-screen sentence, a debrief, and at least two authored checkpoints.
Record a 'ghost' rating for no alarms and no civilian harm. It is a pride metric, not the only way to play.
If a mission is too large for a solo developer in a week, split into a prep scene and an execute scene, but keep one ID for the player-facing story list if they are meant to be one night.
The 60+ main campaign missions are Acts 1-4 (64). The four epilogue threads are optional post-game. If scope must cut, cut epilogue length first, then combine two Act 3 visits, never cut The Handoff, Hospital Corners, Stay on River Street, Rain on Goldpoint, Denial Day, or What the Tide Keeps.

---

# 5. Side Activities, Challenges, and Living-World Rules

## 5.1 Design Rules for All Activities

Every activity in this section is optional for completing the campaign unless a story mission already taught it and a later brief requires the verb (you can still fail and retry).
Every activity has: an entry, rules, a fail or exit, a reward, a location, and a reason it exists (teaching a verb, making a place feel alive, or paying a bill).
No empty question marks. If the player is more than a few minutes out, the icon should be honest about time of day, cooldown, or closure.
Activities should be playable in short sessions (3-12 minutes default, longer only when the player opts into a tournament or a heist-sized side job).
Do not gate basic movement, the main story, or accessibility behind a side grind.
Track completion in a Challenges app that is readable, filterable, and not a guilt screen on first boot after credits.
If two activities collide in a space, the world director should pick one and put the other on cooldown.
A player who is wanted should be warned that starting a legal activity (a golf tee time, a race official, a restaurant sit-down) will fail or call heat if they walk in hot.
Shared rules for every activity: a clear start prompt and objective line; a cancel that is safe if a buy-in has not locked (buy-ins confirm twice); mid-activity saves are not required for a 3-minute pickup, but tournaments and long hauls should checkpoint; a present partner waits, watches, or joins when the activity supports two; a reduced-timing or auto-assist exists for rhythm, golf, fishing, and other timing-heavy minigames. Implementation priority is story-taught loops (impound, racing, boats, photo) first, then businesses and bounties, then sports and toys.

## 5.2 Activity Specifications

### 5.2.1 Street Races (Night Circuit)

- Activity ID: `act.street_race`
- Where it lives: Westyard, Ocean Avenue segments, a Loop spur, a canal service road, a Keys short course
- How to start: A phone app called Night Line, or a person at a start lot after 10 p.m. Buy-in in cash. A car that meets a class rule.
- Rules and systems:
  - Classes: scooters, compact, muscle, open, bikes. Mixing classes is a different playlist called Chaos, not the ranked one.
  - A race is 2-5 laps or a point-to-point. Ghost starts are not used; real grids of 4-8.
  - Checkpoints are gates. Cutting a block without a gate is a de-time or a DQ after two warnings.
  - Traffic is real. Hitting civilians is a time penalty and a wanted risk, not a strategy.
  - Cops may arrive if the route is loud and long. A 'heat window' is shown before you accept.
  - Nitro, if any, is a short boost earned in game, not a pay shop.
  - Finishing first pays the pot minus a promoter cut. Lower places pay smaller. DNF pays nothing.
  - Reputation in the scene unlocks better fields, a unique livery, and a story cameo or two.
  - You can wager a pink-slip only in a marked, rare event, with a confirmation prompt that is impossible to fat-finger.
  - Controller and camera must feel excellent here; this activity is a handling gym.
- Fail or exit conditions:
  - Destroy your car with no reset remaining (one track reset exists in ranked if you stall in a ditch, not if you explode).
  - Leave the start after accepting and ignoring the grid for two minutes.
  - Fire a gun at the grid (DQ and scene reputation crash).
- Rewards: Cash, scene reputation, occasional unique parts, a Friday-night photo.

### 5.2.2 Pine Flat Legal Nights

- Activity ID: `act.legal_race`
- Where it lives: Pine Flat Speedway, Friday and selected Saturdays
- How to start: A pit pass, a tech-inspection joke that is also a real checklist (lights, a belt, a number).
- Rules and systems:
  - Classes: street stock, tuned compact, and a legends-of-the-county exhibition.
  - Officials can black-flag you for overly dirty driving; two black flags is a DQ.
  - A qualifying lap is optional; it sets the grid.
  - Pits exist. A simple tire or damage stop is a valid tactic.
  - Betting is small and legal-ish in a window; large bets go to the street scene instead.
  - Wade has unique lines and a discount if his reputation is good.
  - Rain nights are scheduled and advertised. Tires matter if you added that system; if not, a grip modifier is enough.
  - A Sunday swap meet uses the infield and is a separate shop activity.
- Fail or exit conditions:
  - DNF is not a fail of the activity, only of the purse.
  - Fighting an official is a wanted and a ban timer.
- Rewards: Purse, legal racing reputation, pit contacts, occasional parts.

### 5.2.3 Pine Flat Derby

- Activity ID: `act.derby`
- Where it lives: Speedway infield on special nights
- How to start: A derby carcass provided, or a junk car you towed in. Not your prized Sandspit unless you are making a mistake and the game warned you.
- Rules and systems:
  - Last car moving, or a points format on timed hits.
  - Drivers are in, and a last-out walk is respected; do not allow a 'execute the driver' verb.
  - Fire and a rollover have a count. A timeout is a DNF.
  - Crowd is behind a fence. Do not design a fence-break as a strategy.
- Fail or exit conditions:
  - Leaving the arena to ram a parking lot (DQ and wanted).
- Rewards: Small purse, a dented trophy, a unique hood ornament joke.

### 5.2.4 Authored Stunt Jumps

- Activity ID: `act.stunt_jumps`
- Where it lives: Statewide, about 50 authored ramps and lips, plus a few 'rumor' jumps that are bad ideas (marked after you try, or after a phone myth).
- How to start: Just drive. A discovered jump is listed in the Challenges app.
- Rules and systems:
  - A successful jump has a landing zone, a minimum distance or hang-time, and a vehicle class note (bike vs car vs boat sometimes).
  - A perfect landing is a bonus. A wrecked landing still counts if you passed the zone in the air and survive.
  - Photo mode can auto-suggest a burst if you want it.
  - Some jumps are near traffic. The design should not point you at a tour bus.
  - A list completion reward exists, plus a unique jacket or plate.
  - Boat jumps and airboat lips live in a sub-list so a player without a boat is not blocked from the land set.
- Fail or exit conditions:
  - No fail; a miss is a miss. Dying is a normal respawn.
- Rewards: Challenge ticks, cash on first perfect, a completion garment, a map plaque at Widow's Overlook.

### 5.2.5 Solara Postcards

- Activity ID: `act.collect_postcards`
- Where it lives: Landmarks with a recommended time of day and weather
- How to start: The phone camera or a dedicated photo mode. A faint glyph at the recommended stance is optional and can be turned off.
- Rules and systems:
  - A postcard is accepted when the landmark is in frame, not blocked, and optionally at the recommended hour for a 'gold' stamp.
  - Filters are cosmetic. A clean shot can still gold.
  - Some postcards are night-only (Stack Seven, Mirage Strip, Fuego Light).
  - A gallery lives in the safehouse and on a pause menu.
  - Do not require a paid filter.
- Fail or exit conditions:
  - None.
- Rewards: Gallery, a modest cash per gold, a book item if Priya is a friend, a filter named after a district.

### 5.2.6 Scattered Records and Notes

- Activity ID: `act.collect_records`
- Where it lives: Under boardwalks, in glove boxes of wrecks, in library stacks, on a fire tower, in a container chapel donation box (treat respectfully)
- How to start: Walk and look. A detector is not required. A faint audio chime in a small radius can be toggled.
- Rules and systems:
  - About 80 notes in distinct voices (ranger, kid, HOA chair, stevedore, a tourist, a planner, a baker).
  - Some feed the Evidence Board flavor, not the plot-critical path.
  - A completion list in the Challenges app.
  - No note should be only 'LOL drugs' written 80 times. Specificity is the point.
- Fail or exit conditions:
  - None.
- Rewards: Lore, a few map hints, a completion bonus, a unique radio hour if you found the pirate-mast notes.

### 5.2.7 Cats of Solara

- Activity ID: `act.collect_cats`
- Where it lives: Port cats, Lantern rooftops, a bakery, a museum loading dock, a plant break room
- How to start: Photograph or sit long enough that a cat accepts you. Do not make a 'collect pelts' joke.
- Rules and systems:
  - About 25 cats, some unique, some typal.
  - Feeding is optional and uses a cheap inventory item.
  - A unique cat may later appear in a safehouse if you did this, as a silent reward.
  - Harming cats is not a challenge and should be penalized socially if a player tries.
- Fail or exit conditions:
  - None.
- Rewards: Photos, a possible safehouse cat, a calendar joke item.

### 5.2.8 Legal Hunting

- Activity ID: `act.hunting`
- Where it lives: Marked Ridge units and Old Hammock, in season and hours, with a license from Palmetto Outfitters or a county window
- How to start: Buy a license, read a short in-world rules card, enter a hunt area with a legal weapon (bow, hunting rifle, sometimes shotgun for birds if you implement birds as a hunt).
- Rules and systems:
  - Legal game: deer, hogs, and a bird list if scoped. Not paloma deer, not manatees, not Professor Bite, not dogs, not cats.
  - A season calendar and a bag limit. Poaching is a crime (ranger or sheriff heat, a fine, a reputation hit).
  - Tracking: footprints, sound, a simple wind scent if you want a modest sim, not a GPS pong on every animal.
  - A clean shot is scored. Wasting an animal is docked. The activity should feel like care, not a hose.
  - Meat and a trophy can be sold to a legal board or used as a food item. Prices are modest.
  - Night poaching of hogs might exist as a darker side job; it is illegal and the UI should say so.
  - A photo-only 'hunt' path exists for players who do not want to shoot animals at all. The license can be a camera license.
- Fail or exit conditions:
  - Shooting a protected animal is a unique fail or a heavy crime, not a trophy.
  - Shooting another hunter or a ranger is a crime.
- Rewards: Cash, meat, a modest trophy wall, a seasonal challenge, a photo-path badge.

### 5.2.9 Fishing

- Activity ID: `act.fishing`
- Where it lives: Piers (Amber, Paloma), canals, the Span catwalk, mangrove edges, offshore if you have a boat, a lagoon
- How to start: A rod from Outfitters or a pier rental. Bait is cheap. A license is cheap and should be easy to buy, not a chore.
- Rules and systems:
  - Cast, wait, a tension minigame that is skill-ish and skippable in an accessibility setting (auto-catch assist).
  - Species table by water and time (snook-analogue, tarpon-analogue, bass inland, a sad boot, a legendary once-a-week).
  - Use original species names if you want a full fiction, or generic 'bay fish' plus a few invented legends (the Amber Queen, a tarpon-like 'silver door'). Do not copy trademarked real show names.
  - Tournaments at Paloma Charter Row and a pier night. Weigh-ins, a board, a liar.
  - A catch-and-release toggle and a default that does not punish release.
  - Spear-fishing and diving are a related activity, not the same.
  - A manatee or a paloma-adjacent moment should be a photo, not a hook.
- Fail or exit conditions:
  - No fail. A snapped line is a laugh. Hooking a protected animal auto-releases and a ranger if you persist.
- Rewards: Cash in tournaments, a dinner heal, a wall fish, a quiet hour that is the point.

### 5.2.10 Wreck and Reef Diving

- Activity ID: `act.diving`
- Where it lives: Outer Reef, a few marked wrecks, a sandbar, a lagoon spring if you add one inland
- How to start: A scuba kit from a dive shop, or a short free-dive meter for shallows. A boat or a pier ladder.
- Rules and systems:
  - An oxygen meter and a depth. Assist settings exist.
  - Collectibles: tagged artifacts that belong in a museum path (return for extra cash and a Priya or museum thank-you) or a fence path (more cash, a reputation dip, a possible Hale flag if they are protected).
  - Wrecks are authored, about 12, plus a few procedural shells in deepish water.
  - Sharks are rare and flagged, not a constant attack.
  - The late submersible extends this, it does not replace it.
  - A tide can open a wreck door. Use it.
- Fail or exit conditions:
  - Drowning is a fail of the dive, not of a game, with a respawn at the boat if you had a partner or a hired captain.
- Rewards: Artifacts, cash, a diver's watch, a museum plaque if you were decent.

### 5.2.11 Player Businesses

- Activity ID: `act.businesses`
- Where it lives: Purchasable or earnable nodes: a chop-adjacent legal garage, a food truck, a dock locker, a night-market stall, a tour boat, a small radio hour, a storage-unit site, a charter, Wade's legal shop in the epilogue
- How to start: A deed, a cost, sometimes a reputation gate (stilt town, union, neighborhood).
- Rules and systems:
  - Each business has a simple sim: a cash pool, a risk of a raid or a review, a supply run, and a manager you can visit.
  - This is not a daily-login tax. Time-in-world accrues at a cap so a weekend away does not bankrupt or overfill.
  - You can run it clean or dirty. Dirty pays faster and raises heat and story comments.
  - A supply run is a short activity (a drive, a boat, a negotiation), not a spreadsheet only.
  - Selling a business is possible. Losing a safehouse should not delete a business across town unless the story says it was tied.
  - Employees are named when they matter. Do not make a firing minigame that is cruel for fun.
  - A profit screen in the phone is clear: money in, money out, heat, next event.
- Fail or exit conditions:
  - A raid can temporarily close a dirty business. Bankruptcy is hard and should warn.
  - Killing your own manager is a unique fail of that node.
- Rewards: Passive cash (capped), unique vehicles or food, a place with a light on, story comments.

### 5.2.12 Property and Safehouses

- Activity ID: `act.property`
- Where it lives: Listed in interiors: walk-up, bay, marina, cottage, stilt, penthouse, loft, motel rooms, maybe a house in Poinciana if you want a joke HOA
- How to start: Money, a mission reward, or reputation (the stilt hide).
- Rules and systems:
  - Each property has beds, a wardrobe, a stash, a parking count, and a unique view.
  - A lost safehouse in the story stays lost or is recoverable later at a cost. Do not silently restore Rain on Goldpoint's loft unless a post-game buy-back exists.
  - Interior decoration is modest in v1: a few objects, a trophy wall, a cat, a bowl of keys, not a full furniture store unless scope allows.
  - Parking and docks are the real prize.
  - A property can be a business (rent a room, a garage bay).
  - Wanted decay can be slightly faster in a well-hidden hide (stilt, cottage), not in the penthouse, which is a target.
- Fail or exit conditions:
  - None to buy, except insufficient funds. Sleeping in a redded-out wanted state should warn that the place can be raided if you hid too obviously.
- Rewards: Spawn points, storage, story texture, a sense of a life.

### 5.2.13 Burglary and Apartment Shells

- Activity ID: `act.burglary`
- Where it lives: Marked only after you buy a cheap 'listings' joke app, or unmarked if you just try doors. Not every house is enterable.
- How to start: A lock tool, a window, a social lie, a prowling hour.
- Rules and systems:
  - About 8 generic shells plus unique story houses. A loot table of jewelry, cash, a unique record, a note.
  - Occupied houses have people. Harming a sleeper is a crime and a trust hit if a partner is with you.
  - Dogs, cameras, HOA apps, and a silent alarm to CBPD or Palisades private are the games.
  - A 'ghost' burglary is a challenge. A smash is faster and louder.
  - Some houses have a story note that feeds collectibles.
  - Do not include a 'murder family for bonus' multiplier. Ever.
- Fail or exit conditions:
  - Arrest. Death. A fail on a challenge list if you wanted a ghost and got a star.
- Rewards: Cash, junk, occasional unique clothes, a heat risk.

### 5.2.14 Store Robberies

- Activity ID: `act.robbery`
- Where it lives: Legal shops: pawn, supercenter (hard), gas, a chain juice bar, a bank (rare, two authored, not every branch)
- How to start: A gun or a note, a mask (appearance tag actually helps), a plan.
- Rules and systems:
  - A teller or clerk has a panic meter. Civilians do too. Killing them is a worse crime and a worse take (dye, no cooperation, faster cops).
  - A mask and a fast, calm approach is the intended skill play.
  - Banks are authored, not procedural every ATM wall. ATMs can be smashed for tiny cash and fast heat.
  - Supercenter robbery is a sandbox with a bad idea energy and a long exit.
  - A dye pack, a silent button, a customer with a phone, a passing unit: use these, not a brainless cash faucet.
  - Repeat-robbing the same clerk should get harder and sadder, not richer.
- Fail or exit conditions:
  - Arrest, death, a story fail if you do this in a protected space (Tía's bakery is not a robbery target; it should refuse the verb or break neighborhood trust hard).
- Rewards: Cash with risk, a wanted spike, a possible unique item in a safe.

### 5.2.15 Bounties and Skip Traces

- Activity ID: `act.bounties`
- Where it lives: A phone app from a bail-adjacent office in Ledger District, or a sheriff board in Heatridge if a truce exists
- How to start: A license or an unofficial 'bring them in' job. A photo, a last known, a living payout and a smaller if they are not.
- Rules and systems:
  - Targets are named small characters with schedules, not a marker on a head the whole time unless you buy or find a lead.
  - Alive is the intended path. A non-lethal tool set (taser, zip, a verbal surrender) should work.
  - Dead targets pay less and may close the board for a time if you make a habit of it.
  - A target in a neighborhood you are loved in creates a conversation, not an auto-shoot.
  - About 20 authored bounties plus a light procedural generator that uses existing NPC types, capped so it does not become the whole game.
  - A target can already be in a Palmetto Kings garage, a motel, or a boat. Variety matters.
- Fail or exit conditions:
  - Killing a target after they surrendered, if you want the full pay (you get the worse pay and a note).
  - A wrong person (the game should make identities checkable).
- Rewards: Cash, a license upgrade, a unique pair of cuffs, sheriff-truce points if done clean inland.

### 5.2.16 Random World Events

- Activity ID: `act.random_events`
- Where it lives: Statewide, with regional tables
- How to start: You stumble into them, or a radio-scanner app hints at a type, never at every event with a huge icon from three counties away.
- Rules and systems:
  - Events have start, a readable situation, a way to ignore, and a way to engage.
  - They should not stack three on one intersection or teleport in front of a hood.
  - A cooldown per type, a cap of active events near the player (one or two).
  - Story-critical characters do not die in a random mugging off-screen.
  - A log in the phone can list what you just saw if you drove past.
- Fail or exit conditions:
  - Usually none; they are optional. Failing a rescue can be a sad world flag, not a game-over.
- Rewards: Small cash, reputation, a rescued NPC later waving, a joke, sometimes a unique item.

### 5.2.17 Phone, Camera, and 'Bloom' Social Parody

- Activity ID: `act.phone_social`
- Where it lives: The in-game phone. The parody network is called Bloom, a sunny, ruthless photo app with original UI, not a real-network clone by another letter.
- How to start: A tutorial after the first day. Optional always.
- Rules and systems:
  - The player can post a photo to Bloom with a caption. Fictional comments come from invented users and occasionally a known character.
  - Followers are a joke number that can open a side door (a promoter, a club list, a tourist tour) but never a real-money shop.
  - A story beat can ask you not to post a face. Posting it anyway is identity exposure.
  - Palladium and HOA may scrape Bloom in-world; a geostamp can be a mistake.
  - Other phone apps: Calls, Messages, Map, Night Line, Challenges, Bloom, Evidence, Economy, Weather, Tide, Scanner, Camera, Notes, a rideshare parody called Catcher, a food app called Bite Later, a neighborhood app in suburbs called OurCuldesac.
  - All names are original. Do not use real social brands.
  - Push notifications are few and useful, and they are a setting.
- Fail or exit conditions:
  - None, except story flags if you post a thing you were asked to hide.
- Rewards: Occasional events, a comedy feed, a few unlocks, a shame if you posted a crime scene and Priya texts you a disappointed word.

### 5.2.18 Pickup Basketball

- Activity ID: `act.sports_basketball`
- Where it lives: Orange Yards court, a campus court, a suburban park
- How to start: Walk on, or a scheduled 3v3.
- Rules and systems:
  - A simple, fair streetball minigame: move, shoot, a timing meter, pass, a steal. Assist options exist.
  - Wagers are small if any. A tournament weekend can exist.
  - Characters have a little flavor (Camila grew up near a court; Wade is worse than he thinks).
  - Do not make the court a shooting-gallery after. If a fight breaks out, it is fists first.
- Fail or exit conditions:
  - A walk-away is fine. Assaulting a team after a loss is a crime and a court ban.
- Rewards: Tiny cash, a neighborhood nod, a unique shirt, a good time.

### 5.2.19 Palisades Links

- Activity ID: `act.sports_golf`
- Where it lives: The Solara Club course, a public nine in White Heron if you want a cheaper cousin
- How to start: A tee time, a dress code at the Club (or a sneak), a rental bag.
- Rules and systems:
  - A real-enough golf minigame: club, power, accuracy, wind, a putt. Generous assists exist and should be default-on for casual.
  - Water is everywhere. Balls are cheap. Shame is free.
  - A charity tournament can double as a social stealth space.
  - Crossing the course in a car during a mission is a different verb; here, you play.
- Fail or exit conditions:
  - None for a bad score. Attacking golfers is a crime and a club ban.
- Rewards: A modest purse in a tournament, a caddy joke, a terrible hat, Club reputation.

### 5.2.20 Club Tennis

- Activity ID: `act.sports_tennis`
- Where it lives: Solara Club courts, a public court in Civic Park
- How to start: A booking, a racket, a dress code at the Club.
- Rules and systems:
  - A simple tennis timing game, singles, a first-to-set. Assists exist.
  - Gossip at the net can be a mission resource if a story flag is on, otherwise flavor.
  - Camila can be quietly good. Wade can be a serve and a prayer.
- Fail or exit conditions:
  - None for losing. Throwing a racket at a person is a crime.
- Rewards: A small purse, a sweatband, a Club nod.

### 5.2.21 Sandalwood Volleyball

- Activity ID: `act.volleyball`
- Where it lives: Sandalwood Beach courts
- How to start: A pickup or a weekend tournament.
- Rules and systems:
  - A short, readable sand-volleyball timing game. Heat and sun are flavor.
  - A tournament weekend is on the calendar.
  - A night game under lights is prettier and should exist.
- Fail or exit conditions:
  - None for losing.
- Rewards: Tiny cash, a tan line joke in the wardrobe, a beach reputation.

### 5.2.22 North Amber Surf

- Activity ID: `act.surf`
- Where it lives: North Amber Break when a swell flag is up
- How to start: A board rental or a owned board, a swim, a flag check.
- Rules and systems:
  - A swell calendar or weather hook. No swell, no wave, a clean message.
  - A timing and balance minigame, generous assists, a wipeout that is a laugh.
  - Rip-current days close it and offer a lifeguard activity instead.
  - A photo of a ride can gold a postcard.
- Fail or exit conditions:
  - Drowning is possible on a harsh day if you ignore flags; a lifeguard can still save you in a story-lite beat if you are in the flagged swim area.
- Rewards: A board on a safehouse wall, a challenge list of named waves, joy.

### 5.2.23 Tower One Shifts and Rescues

- Activity ID: `act.lifeguard`
- Where it lives: Sandalwood and a Keys beach, plus random rip events
- How to start: A short volunteer-or-odd-job unlock after you help once, or a random event.
- Rules and systems:
  - Spot a swimmer in trouble, swim or paddle, a timing rescue, a first aid prompt that is simple.
  - A shark-hoax or a real closure can appear rarely.
  - This is a good-person activity. Paying is modest. Feeling is the point.
  - Camila's EMT-adjacent past can give a unique line, even if she was a marina worker; a neighbor may have taught her. Do not rewrite her whole biography unless you add a tidy fact: she took a community first-aid course for Mateo. That is enough.
- Fail or exit conditions:
  - A failed rescue is sad and recorded, not a game-over, unless you caused the danger by ramming a jet ski through a swim zone (then it is a crime).
- Rewards: Modest cash or none, a Tower One rashguard, a reputation on the beach, a better drown-rescue chance later.

### 5.2.24 Midnight Orchid Karaoke

- Activity ID: `act.karaoke`
- Where it lives: Lantern Spine, private rooms and a main stage
- How to start: A fee, a room, a song list of original titles (invented songs, not licensed hits). Placeholder audio is fine.
- Rules and systems:
  - A timing or a comedy button-mash that can be skipped or auto-sung in accessibility.
  - A private room can be a mission meet, a date-if-wanted, or a deal.
  - Scores are a joke and a pride. A high score is a tiny discount at the bar.
  - Do not use real copyrighted lyrics. Write original parody songs about Solara (condo names, heat, a ferry, a rooster).
- Fail or exit conditions:
  - None. Being terrible is content.
- Rewards: Comedy, a meet space, a unique track on a pirate hour if you somehow win a night.

### 5.2.25 Basement Tiles

- Activity ID: `act.mahjong`
- Where it lives: An unmarked room in Lantern Spine
- How to start: An invitation, a door you found, or a mission. A buy-in.
- Rules and systems:
  - A simplified mahjong or a 'tiles and luck' minigame that is readable and fair, with an assist that explains hands.
  - Debt can be a story hook, not a real-money loop and not a ruinous unpaid grind. A cap exists. A bruiser exists if you flee a marked debt, which is a bounty on you.
  - Cheating is a skill path (Inez can supply a joke, or you can mark a tile) and a risk.
  - The back door to a storm drain is a fact of the space.
- Fail or exit conditions:
  - A fight is a possible outcome, not a required one. A debt skip is a later event.
- Rewards: Cash, a debt flag, intel, a seat that becomes a meet.

### 5.2.26 Club Cinder Floor

- Activity ID: `act.dancing`
- Where it lives: Club Cinder and a Keys beach club
- How to start: A cover, a dress code sometimes, a partner or a solo.
- Rules and systems:
  - A light rhythm game, skippable, with a 'just vibe' camera if the player hates rhythm games.
  - A good score can raise a social stealth window or a VIP nod.
  - This is a space, not a grind.
- Fail or exit conditions:
  - None. A fight on the floor is a wanted and a ban.
- Rewards: A vibe, a VIP pass, a unique jacket, a photo.

### 5.2.27 Brickyard and Ward Gym, Fight Night

- Activity ID: `act.gym_fight`
- Where it lives: A boxing/muay-ish gym in Little Cartagena, a brickyard gym, a Friday night card in a warehouse
- How to start: A membership, a spar, a card if you are ranked.
- Rules and systems:
  - Melee training that actually raises a modest unarmed skill, capped.
  - A fight night is a rules bout (rounds, a ref). Street rules are a different, rarer night.
  - Throwing a fight is a story-possible, not a default menu.
  - Injuries exist as a short modifier, not a sim-career ruin.
- Fail or exit conditions:
  - Killing an opponent in a rules bout is a crime and a fail of the card. The game should stop a lethal verb in a ref's ring.
- Rewards: Small purse, melee skill, a belt that is a little embarrassing in a bakery, gym access.

### 5.2.28 Legal Ranges

- Activity ID: `act.range`
- Where it lives: Westyard and a Ridge indoor/outdoor, plus Palmetto Outfitters once
- How to start: A fee, a waiver joke, a legal weapon or a rental.
- Rules and systems:
  - Target shooting, timed drills, a friendly instructor, a license path for hunting and for a concealed-adjacent fiction if you want one.
  - Accuracy here is practice: a small, capped aim bonus if you use that system, or just a player-skill gym.
  - A Palladium-looking man may be here as flavor, not always as a fight.
- Fail or exit conditions:
  - Turning a gun on a person at the range is a crime.
- Rewards: Practice, a license, a cheap ammo box, a paper target souvenir.

### 5.2.29 Bay and Keys Boat Races

- Activity ID: `act.boat_races`
- Where it lives: A bay course, a canal course (tight), a Keys open course, a night illegal course
- How to start: Night Line Water or a dock promoter, a class (skiff, center, jet, go-fast).
- Rules and systems:
  - Buoys, a wash, a jump optional, a Coastal Service risk on the illegal night.
  - Wakes affect handling. Ramming is a tactic with a cost.
  - A manatee zone is a slow-speed no-wake; violating it is a penalty and a crime if you hit one.
- Fail or exit conditions:
  - A sink without a reset (one reset in official, none in a pink-slip rare). Hitting a protected animal is a DQ and a crime.
- Rewards: Cash, a unique hull wrap, dock reputation.

### 5.2.30 Reach Fan Trials

- Activity ID: `act.airboat_trials`
- Where it lives: Marked mangrove courses, sometimes in a light fog
- How to start: An airboat, a time trial or a three-fan field.
- Rules and systems:
  - Poles, a grass cut, a no-wake wildlife window, a 'local knowledge' shortcut that is earned.
  - Getting lost is possible if you leave the course; a flare or a GPS breadcrumb can be a setting.
  - Rangers frown at a loud illegal night run; a legal trial exists at the visitor center some weekends.
- Fail or exit conditions:
  - Wrecking in a root with no reset. Hurting a ranger or a stilt-town dock.
- Rewards: Time boards, an airboat paint, stilt-town nods, joy.

### 5.2.31 Flight and Airstrip Challenges

- Activity ID: `act.flight_challenges`
- Where it lives: Paloma Airstrip, SOL GA, a Ridge strip if you add a grass one, rings in the sky that are clearly a challenge and not a UI disease
- How to start: A plane or a heli, a license or a shameless steal, a weather window.
- Rules and systems:
  - Time trials through rings, a short-field landing on Paloma in wind, a photo from altitude, a storm no-fly that is real.
  - Airport airside has rules. A challenge should start from GA or Paloma, not from a packed terminal taxiway.
  - Wanted helicopters are not your trainer; they will shoot if you are already at high heat.
- Fail or exit conditions:
  - A crash is a fail of the trial. A crash into a populated beach is a crime and a heavier fail of the design intent; keep ring courses over water and scrub when you can.
- Rewards: Cash, a flight jacket, a pad unlock, a better insurance joke.

### 5.2.32 Bay Taxi and Catcher

- Activity ID: `act.taxi`
- Where it lives: City stands, a phone app (Catcher) for a rideshare parody with original UI
- How to start: A taxi or a private car, an on-duty toggle.
- Rules and systems:
  - Pick up, a destination, a tip for a smooth ride, a penalty for terror, a conversation sometimes.
  - A story-adjacent passenger can appear rarely (a witness, a drunk Palladium intern, a tourist who saw a barge).
  - You can rob a passenger, and the game should make that a mean, small, costly choice, not a tip farm.
  - A fare can go wrong (a chase, a medical, a cop). You can help or not.
- Fail or exit conditions:
  - None required. A destroyed car ends the shift.
- Rewards: Modest cash, city knowledge, rare leads, a 'good driver' app badge that is a joke and a discount at a diner.

### 5.2.33 Legal and Less-Legal Courier Jobs

- Activity ID: `act.courier`
- Where it lives: A phone board: bakery catering, port parts, a marina envelope, a 'no questions' bag
- How to start: Accept a job, a time window, a vehicle suggestion.
- Rules and systems:
  - Time, condition of the package (you can bump, you can not swim it unless it is sealed), a recipient who must be alive.
  - Illegal couriers may be tailed. You can refuse a job if the board labels it dirty. The label should be honest.
  - Camila's first job is the ancestor of this loop. Do not make the loop more important than the story.
  - A daily cap exists so it is a filler, not a career unless the player wants a quiet hour.
- Fail or exit conditions:
  - Destroy the package, kill the recipient, or ignore the timer with no extension.
- Rewards: Cash, rare inventory, a contact, sometimes a wanted mess.

### 5.2.34 Harbor Heavy Haul

- Activity ID: `act.trucking`
- Where it lives: Port, Loop, plant, a Keys run that is a little too tight
- How to start: A license or a forged one, a truck, a trailer hook that feels good.
- Rules and systems:
  - Hook, a weight, a time, a weigh station you can obey or dodge, a ferry sometimes.
  - A dirty haul exists and is labeled (waste, a crate with a Bright Mangrove stencil after you know what that means — this can be a story echo, not a booty farm).
  - Handling a long vehicle is the skill gym. Jackknife is a teacher.
  - A union path can get you clean jobs if you are respected.
- Fail or exit conditions:
  - Lose the trailer into a canal with no recovery (a recovery exists sometimes, expensive). Smash a booth and also lose the contract.
- Rewards: Decent cash, a truck, a plant or port pass residual, a hat.

### 5.2.35 Impound Recovery

- Activity ID: `act.impound`
- Where it lives: City Impound in Westyard, a sheriff lot inland
- How to start: Your car was taken, or a friend's, or a contract.
- Rules and systems:
  - Pay legally, or steal it back using the mission-taught yard.
  - A crusher clock on some cars (story, or if you wait a long in-world time).
  - Insurance, if bought, can shortcut this. Insurance is a standard fee, not a surprise.
  - Stealing back a car still may want you if you go loud.
- Fail or exit conditions:
  - The car is crushed and uninsured (it is gone, a unique loss, maybe a piece on a wall).
- Rewards: Your car, or a contract cash, or a lesson.

### 5.2.36 Photo Mode and Film

- Activity ID: `act.photo_mode`
- Where it lives: Everywhere
- How to start: A button, a pause, a diegetic camera.
- Rules and systems:
  - Hide HUD, tilt, a modest set of original filters, a depth, a pose of the lead if you want it, a time-freeze that does not freeze a mission fail-timer unless the setting says it does (default: photo mode pauses the sim in free roam, not always in a mission unless the player enables it).
  - A pose and a partner pose. A vehicle pose.
  - Export to a folder on disk is a PC courtesy if the engine allows.
  - A 'postcard check' button can submit to the collectible set.
  - No real-network share requirement.
- Fail or exit conditions:
  - None.
- Rewards: Beauty, gallery, postcards, a filter unlocks.

### 5.2.37 Tide Tokens and Hidden Packages

- Activity ID: `act.hidden_packages`
- Where it lives: Statewide, about 100 small tokens with a unique, simple art (a stamped metal tag, not a real-world logo)
- How to start: Eyes, a faint chime toggle, a map completion later if you buy or find a 'token legend' at the welcome center.
- Rules and systems:
  - Tokens sit in interesting geometry, not in a grid on a plain.
  - A 25/50/75/100 reward ladder: cash, a unique vehicle color, a unique boat, a unique jacket, a last-story note that is just a kind joke, not a plot twist that ruins a burn ending.
  - Some tokens are tide-gated or storm-gated, which is delightful if telegraphed in the legend.
- Fail or exit conditions:
  - None.
- Rewards: Ladder rewards, a completion plaque, 100% help without being required for the credits.

### 5.2.38 Sky and Pad Jumps

- Activity ID: `act.parachute`
- Where it lives: Late unlock: a packed chute, a few authored landing zones, a Spire and a crane and a Ridge cliff
- How to start: A pack purchase or a mission gift. Not an early default.
- Rules and systems:
  - A simple canopy that steers, a cut-away that is a last mistake, a wingsuit if scope allows as a later cousin.
  - Restricted air over SOL and some pads. A wanted if you land on a gala.
  - A challenge list of landings (a floating barge, a sandbar, a speedway infield, a tiny cay).
- Fail or exit conditions:
  - A splat is a respawn. A landing on a packed beach should be designed away from bodies; if you hit someone, it is a crime.
- Rewards: A thrill, a challenge list, a unique pack color.

### 5.2.39 No Real Stock Casino Required

- Activity ID: `act.stock_market_no`
- Where it lives: If you add a market, keep it a joke app with a few fictional stocks (Aurelia, Citrus Air, Sunloft) and a cap, or skip it
- How to start: Optional and skippable. Never required to afford a story mission.
- Rules and systems:
  - If implemented: a simple ticker tied to story flags (Denial Day moves Aurelia), no real-money, no addictive infinite grind, a cap on profit per week of world time.
  - Prefer skipping in v1 if time is short. The economy should live in jobs, story, and businesses.
- Fail or exit conditions:
  - None.
- Rewards: Optional cash, a newspaper joke, a Hester line if you buy her enemy.

### 5.2.40 Calendar Events

- Activity ID: `act.protests_and_calendar`
- Where it lives: Civic Park, Plaza Flamboyán, Speedway, Pier, Keys boat blessing, Statehood parade, memorial day for a hurricane anniversary (serious)
- How to start: The calendar app and the map, or walking into them.
- Rules and systems:
  - Events change density, music, and sometimes traffic (closures).
  - A protest after a leak is a space to walk, not a gallery to shoot. Firing into it is a hard moral and legal event.
  - A parade has a route and a timing. A chase through it is possible and should be memorable, not a carnage reward.
  - The hurricane memorial is quiet and respectful. No bike stunt challenge on it.
- Fail or exit conditions:
  - Violence at the memorial is a unique condemnation in radio and neighborhood, and a wanted.
- Rewards: Flavor, a mission hook sometimes, photos, a sense that the city lives without you.

### 5.2.41 Food, Sit-Downs, and Heal

- Activity ID: `act.food`
- Where it lives: A dozen enterable restaurants, stalls, a smokehouse, a bakery, a diner, a supercenter hot table, a juice scam
- How to start: Sit, order, pay, wait a short diegetic moment (skippable).
- Rules and systems:
  - Food heals a chunk or over time. A too-full joke can exist, not a punishment.
  - Some meals are unique (guava, smoked fish, a campus burrito, a plant-shift plate).
  - A date or a meet can happen here. A conversation can be the whole activity.
  - Stealing a meal is possible and small and sad if you do it at the bakery you love.
- Fail or exit conditions:
  - None, except a wanted if you dine-and-dash loudly.
- Rewards: Health, flavor, a few unique lines, a frequent-customer nod.

## 5.3 Random Event Catalog

The world director pulls from regional tables. Each event is a short authored vignette or a parameterized template with unique lines.
Do not fire events that contradict a story lockdown (a parade in a mission that needs an empty park, unless the mission asks for it).
Each event below includes a design note for implementation.
Shared rules for every random event: duration is usually 30 seconds to 4 minutes if engaged, a few seconds if ignored; cooldown is at least 15-40 minutes of game time for the same type in the same district, tunable; reuse ambient NPC types with a unique prop or line; no child-harm paths, no animal-cruelty rewards, and no event that steals a story-critical unique vehicle without a recover. If an event is hard to tone (for example a lost child), implementers may skip it rather than do it badly.

### 5.3.1 A mugging in an alley

- Event ID: `re.mugging`
- Typical places and times: Urban night
- Player verbs and note: Intervene, ignore, or rob the robber. A victim remembers a face.

### 5.3.2 An NPC being carjacked

- Event ID: `re.carjack_npc`
- Typical places and times: Lots, side streets
- Player verbs and note: Help, join, or film it like a ghoul (Bloom flag).

### 5.3.3 A breakdown on the Loop

- Event ID: `re.breakdown`
- Typical places and times: Highways
- Player verbs and note: Push, tow, steal, or call a truck. A grateful lunch later maybe.

### 5.3.4 A parade or crash closure

- Event ID: `re.detour`
- Typical places and times: Arterials
- Player verbs and note: GPS should reroute. You can be kind or a menace in the cone zone.

### 5.3.5 A performer with a hat

- Event ID: `re.street_performer`
- Typical places and times: Old Mission, pier, metro
- Player verbs and note: Pay, listen, or, if you are awful, steal the hat (a unique shame).

### 5.3.6 A loud domino argument

- Event ID: `re.domino_argument`
- Typical places and times: Plaza Flamboyán
- Player verbs and note: A joke, a side hint, a man who knows a name if you sit.

### 5.3.7 A person filming your 'suspicious vehicle'

- Event ID: `re.hoa_report`
- Typical places and times: Poinciana Grove
- Player verbs and note: Talk, leave, or make it worse. OurCuldesac may ping cops.

### 5.3.8 A gator in a suburban pool

- Event ID: `re.gator_pool`
- Typical places and times: Heron Canals
- Player verbs and note: A ranger call, a photo, a bad idea with a golf club. Do not make killing it the only path.

### 5.3.9 A peacock blocks Palisades Drive

- Event ID: `re.peacock`
- Typical places and times: Palisades
- Player verbs and note: Wait, honk, a photo, a very rich person in a robe.

### 5.3.10 The Rooster Mayor crosses

- Event ID: `re.rooster_mayor`
- Typical places and times: Conch Cottages
- Player verbs and note: Wait. If you hit it, a scandal. If you escort it, a joke reputation.

### 5.3.11 A rare cold-snap radio bit and a startled iguana

- Event ID: `re.iguanas_drop`
- Typical places and times: Seawalls, rare weather
- Player verbs and note: Comedy, a photo, do not make it cruel.

### 5.3.12 A manatee at an outfall

- Event ID: `re.manatee_zone`
- Typical places and times: Warm water
- Player verbs and note: Slow. Photo. A ticket if you plane over it.

### 5.3.13 A marked turtle nest night

- Event ID: `re.turtle_nest`
- Typical places and times: Certain beaches, season
- Player verbs and note: A volunteer, a light rule, a poacher you can stop.

### 5.3.14 A swimmer in a rip

- Event ID: `re.lifeguard_whistle`
- Typical places and times: Amber, Keys, rough days
- Player verbs and note: The lifeguard activity trigger.

### 5.3.15 A beach closure flag

- Event ID: `re.shark_flag`
- Typical places and times: Amber
- Player verbs and note: Usually a hoax or a sighting. Rarely serious. Do not attack a crowd with a rumor.

### 5.3.16 A film shoot that is very proud of itself

- Event ID: `re.film_shoot`
- Typical places and times: Pier, Old Mission, a canal
- Player verbs and note: A walk-on joke, a stolen prop, a director who hates engines.

### 5.3.17 A small protest at Aurelia's garden

- Event ID: `re.protest_small`
- Typical places and times: Goldpoint, after leaks especially
- Player verbs and note: Walk, watch, do not shoot, maybe speak if a flag is on.

### 5.3.18 A king-tide looky-loo and a stalled car

- Event ID: `re.king_tide`
- Typical places and times: River Street, Canal Wards
- Player verbs and note: Help, boat, laugh, photograph a postcard.

### 5.3.19 A short block outage after a storm

- Event ID: `re.power_out`
- Typical places and times: Anywhere urban
- Player verbs and note: Loot risk, a kind flashlight walk, a store alarm.

### 5.3.20 A tree down on Cattle Line

- Event ID: `re.lightning_tree`
- Typical places and times: Ridge, storms
- Player verbs and note: A sheriff cone, a chainsaw NPC, a cut-through.

### 5.3.21 A brush crew and a closed scrub road

- Event ID: `re.wildfire_crew`
- Typical places and times: Ridge, smoke weather
- Player verbs and note: Obey, or be a problem and meet a serious fine.

### 5.3.22 A lost dog with a tag

- Event ID: `re.lost_dog`
- Typical places and times: Suburbs, docks
- Player verbs and note: Return, keep (no; the game should prefer return), or ignore. Do not implement dog-harm content.

### 5.3.23 A lost child near a store, handled carefully

- Event ID: `re.lost_kid_careful`
- Typical places and times: Malls, pier, plaza
- Player verbs and note: The verb is: help them to a clerk or a parent already calling. No weird humor. No crime path. If you design this, keep it short, kind, and un-gruesome. If it is too risky to tone, skip the event in implementation.

### 5.3.24 A wedding spill at Old Mission

- Event ID: `re.wedding`
- Typical places and times: Old Mission, weekends
- Player verbs and note: Rice, a limo, a photo crash, a thief of gifts you can stop.

### 5.3.25 A funeral at Chapel Cross or the cemetery

- Event ID: `re.funeral`
- Typical places and times: Ridge, Old Mission
- Player verbs and note: Slow down. A hearse. Do not use it as a ramp. A kind nod or a shame.

### 5.3.26 A Lot C argument

- Event ID: `re.tailgate`
- Typical places and times: Friday Lights
- Player verbs and note: A spilled grill, a fist, a foam hat, a deal in a trunk.

### 5.3.27 A sudden invite to a short sprint

- Event ID: `re.street_race_invite`
- Typical places and times: Westyard, night
- Player verbs and note: A one-road race, no menu, a twenty-second choice.

### 5.3.28 A drag on a service straight

- Event ID: `re.drag`
- Typical places and times: Gulfveil, late
- Player verbs and note: A light tree or a flashlight, a plant security risk.

### 5.3.29 A stalled skiff

- Event ID: `re.boat_in_need`
- Typical places and times: Bay, Keys
- Player verbs and note: A tow, a siphon, a pirate-or-not surprise (usually not).

### 5.3.30 A drunk jet ski near a swim zone

- Event ID: `re.drunk_jetski`
- Typical places and times: Amber lagoon, Fuego
- Player verbs and note: Intervene, call, or watch a lifeguard work.

### 5.3.31 A brief unlit boat

- Event ID: `re.smuggler_lights`
- Typical places and times: Outer reef, night
- Player verbs and note: Follow, ignore, call Coastal Service, or try a foolish intercept.

### 5.3.32 A ranger with a clipboard and a patience

- Event ID: `re.ranger_talk`
- Typical places and times: Reach
- Player verbs and note: A citation, a tip about a poacher, a bird fact.

### 5.3.33 A poacher in a hammock

- Event ID: `re.poacher`
- Typical places and times: Reach, Ridge night
- Player verbs and note: Stop, join (illegal), or call. Samir would like a photo if you are on that path.

### 5.3.34 A picket at a gate

- Event ID: `re.union_picket`
- Typical places and times: Port, Crew Yard, sometimes a site
- Player verbs and note: Do not be a strike-breaker clown unless you are, and then labor reputation falls. You can bring coffee and not solve it.

### 5.3.35 A timeshare scout with juice

- Event ID: `re.timeshare`
- Typical places and times: Cove Rental
- Player verbs and note: Endure a short comedy, walk, or steal a clipboard of names (a lead).

### 5.3.36 A Bloom creator blocking a boardwalk for a dance

- Event ID: `re.influencer`
- Typical places and times: Pier, Goldpoint seawall
- Player verbs and note: Wait, photobomb, or be a villain of a small internet (in-world).

### 5.3.37 Valets in a war over a Lash

- Event ID: `re.valets_fight`
- Typical places and times: Strip, Hotel Row
- Player verbs and note: A job offer to move a car, a theft temptation, a tip.

### 5.3.38 A ejection that spills into an alley

- Event ID: `re.club_eject`
- Typical places and times: Mirage Strip
- Player verbs and note: A bouncer, a friend, a phone, a fight, a stay-out.

### 5.3.39 A terrible and sincere ballad in an alley window

- Event ID: `re.karaoke_leak`
- Typical places and times: Lantern
- Player verbs and note: A coin, a photo, a mission hint rarely.

### 5.3.40 A pickpocket in the market

- Event ID: `re.night_market_thief`
- Typical places and times: Lantern, Arch Market, pier
- Player verbs and note: Catch, warn, or be the thief (a small take, a watchful plaza).

### 5.3.41 A metro musician

- Event ID: `re.metro_musician`
- Typical places and times: Ledger Hub
- Player verbs and note: A song, a dollar, a delay if the trains are already late.

### 5.3.42 An NPC chase not about you

- Event ID: `re.chase_cops_npc`
- Typical places and times: Anywhere urban
- Player verbs and note: Watch, interfere, or hijack the story. The wanted system should not always transfer to you if you only watch.

### 5.3.43 A crash with an injured NPC

- Event ID: `re.crash_injury`
- Typical places and times: Roads
- Player verbs and note: A first-aid prompt, a call, a theft of a glove box (a stain).

### 5.3.44 An ambulance in traffic

- Event ID: `re.ambulance_block`
- Typical places and times: City
- Player verbs and note: Move, or be the person who will be on Coral Talk tomorrow.

### 5.3.45 A dumpster or a stove fire

- Event ID: `re.fire_small`
- Typical places and times: Alleys, apartments
- Player verbs and note: An extinguisher, a call, a loot temptation in smoke.

### 5.3.46 A hydrant already opened, kids if any should be implied off-camera or replaced with adults in a heat wave

- Event ID: `re.hydrant`
- Typical places and times: City summer
- Player verbs and note: A joke, a spray, a ticket. Prefer adult heat-relief over involving kids in the sim space if tone is hard to hold.

### 5.3.47 The Chime Van, a line

- Event ID: `re.ice_cream`
- Typical places and times: Beaches, suburbs
- Player verbs and note: A purchase, a steal, a heat-advisory joke.

### 5.3.48 A worker in trouble on a billboard

- Event ID: `re.billboard_fall`
- Typical places and times: Loop, Strip
- Player verbs and note: A rare rescue, a unique photo if you help, a lawsuit if you shake the sign for fun.

### 5.3.49 A crane inspection you can climb if you already have permission in settings or a mission

- Event ID: `re.crane_inspect`
- Typical places and times: Port
- Player verbs and note: A viewpoint, a shout, a fine.

### 5.3.50 A plane-spotter at SOL's deck

- Event ID: `re.plane_spot`
- Typical places and times: Airport
- Player verbs and note: A conversation, a rare tail-number collectible, a rumor of a shell jet.

### 5.3.51 A ferry delay argument

- Event ID: `re.ferry_delay`
- Typical places and times: Paloma
- Player verbs and note: A wait, a card game, a man who knows Lourdes.

### 5.3.52 A high-wind advisory on the Span

- Event ID: `re.span_wind`
- Typical places and times: Saffron Span
- Player verbs and note: A slow, a close, a fool in a Lash. Be the fool or not.

### 5.3.53 A repair on the cracked bell

- Event ID: `re.church_bell`
- Typical places and times: Old Mission
- Player verbs and note: A climb temptation, a priest or a foreman with a no, a viewpoint if they say yes for a donation.

### 5.3.54 A soaped donor fountain

- Event ID: `re.campus_soap`
- Typical places and times: CSU
- Player verbs and note: A prank already in progress, a join, a campus safety cart.

### 5.3.55 Professor Bite on a bank, students with phones

- Event ID: `re.professor_bite`
- Typical places and times: CSU pond
- Player verbs and note: A photo, a taunt you should not do, a ranger-adjacent campus person.

### 5.3.56 A false alarm at the marine museum

- Event ID: `re.museum_alarm`
- Typical places and times: Museum Mile, night
- Player verbs and note: A guard, a cat, or a real thief you can beat to a punch (a side hook).

### 5.3.57 A midnight laser hour

- Event ID: `re.planetarium_laser`
- Typical places and times: Hollis Planetarium
- Player verbs and note: A ticket, a trip, a quiet meet.

### 5.3.58 The Last Palms, a double feature

- Event ID: `re.drive_in`
- Typical places and times: Ridge weekend
- Player verbs and note: Park, watch, a meet in cars, a stolen speaker joke.

### 5.3.59 Pine Flat Swap

- Event ID: `re.swap_meet`
- Typical places and times: Sunday speedway
- Player verbs and note: Shop unique parts, a stolen bike, a pie, Dolly if alive.

### 5.3.60 A Wave 98 remote at the pier

- Event ID: `re.radio_remote`
- Typical places and times: Amber Pier
- Player verbs and note: A cameo, a song request, a t-shirt, a wanted if you steal the van.

### 5.3.61 Brick Kline broadcasting a very wrong take about wetlands

- Event ID: `re.coral_talk_booth`
- Typical places and times: A lot, sometimes
- Player verbs and note: A confrontation comedy, a Priya sigh if she is in your phone.

### 5.3.62 A Pirate Pine sticker or a tape on a fence

- Event ID: `re.pirate_drop`
- Typical places and times: Ridge
- Player verbs and note: A collectible, a tower hint.

### 5.3.63 A tasteful Palladium recruiting table

- Event ID: `re.Palladium_recruit`
- Typical places and times: Campus, mall, a job fair
- Player verbs and note: A brochure, a lie, a badge you can steal later, a Voss poster if he is a public face.

### 5.3.64 A scale model of a future that has no River Street in it

- Event ID: `re.aurelia_model`
- Typical places and times: A lobby or a garden weekend
- Player verbs and note: A photo for the board, a vomit of charm, a docent.

### 5.3.65 A 5K that clogs a seawall

- Event ID: `re.charity_run`
- Typical places and times: Goldpoint, Civic Park
- Player verbs and note: Jog, avoid, a foam hat, a Bright Mangrove shirt that becomes ironic later.

### 5.3.66 Drunk donors after a gala

- Event ID: `re.gala_spill`
- Typical places and times: Palisades, Goldpoint
- Player verbs and note: A lost purse, a valet, a name, a worse idea.

### 5.3.67 A kitchen break behind a restaurant, a fight or a proposal

- Event ID: `re.kitchen_break`
- Typical places and times: Anywhere food
- Player verbs and note: A door, a cigarette, a job, a witness.

### 5.3.68 A shift change flood of bodies and lunch trucks

- Event ID: `re.shift_horn`
- Typical places and times: Port, plant
- Player verbs and note: A good time to vanish, a bad time to speed, a stew that heals.

### 5.3.69 A customs dog at a gate (do not harm)

- Event ID: `re.customs_dog`
- Typical places and times: Port, airport
- Player verbs and note: A sniff, a comedy if you are dirty, a fine.

### 5.3.70 A weekend auction at the lot

- Event ID: `re.impound_auction`
- Typical places and times: Westyard
- Player verbs and note: A legal way to buy a car you lost, or a unique heap.

### 5.3.71 A parking-spot war in Midtown East

- Event ID: `re.parking_war`
- Typical places and times: Lantern, midtown
- Player verbs and note: A fist, a kart, a ticket machine, a very serious old man.

### 5.3.72 A smoker who will vouch for a door

- Event ID: `re.mahjong_smoke`
- Typical places and times: Lantern night
- Player verbs and note: A path into Basement Tiles.

### 5.3.73 A generator dying in Cattail

- Event ID: `re.stilt_generator`
- Typical places and times: Stilt town night
- Player verbs and note: Help, a reputation, a dark dock, a thief in the dark you can stop.

### 5.3.74 A formal photo on Sawfish Boardwalk

- Event ID: `re.boardwalk_wedding_photo`
- Typical places and times: Reach
- Player verbs and note: Wait, photobomb, a ranger who is tired of photobombs.

### 5.3.75 A tourist airboat stuck on a shoal

- Event ID: `re.airboat_fool`
- Typical places and times: Reach
- Player verbs and note: Tow, laugh, a tip, a gator that is watching both of you.

### 5.3.76 A safety drill and a slogan at Gulfveil gate

- Event ID: `re.flare_safety`
- Typical places and times: Flare Row
- Player verbs and note: A delay, a lanyard, a clipboard useful later.

### 5.3.77 A motel-end argument at 3 a.m.

- Event ID: `re.bait_mile_fight`
- Typical places and times: Bait Mile
- Player verbs and note: A wall, a cop, a quiet if you are trying to sleep in the story motel.

### 5.3.78 A pretty and worrying sheen on the water

- Event ID: `re.refinery_rainbow`
- Typical places and times: Gulfveil
- Player verbs and note: A photo, a Samir text if he is an ally, a fine if you were the leak.

## 5.4 Challenge Lists (Meta)

The Challenges app contains folders the player can ignore forever:
- Story (auto, for mission complete and ghost ratings).
- Driving (jumps, races, a clean Loop run, a Span in a storm if they want it).
- Water (fish legends, wrecks, airboat times, a no-wake perfect week).
- Air (if unlocked).
- World (tokens, postcards, notes, cats, districts discovered).
- Civic (rescues, returns of lost animals, legal businesses that stayed clean).
- Uncivic (a discreet list of crimes for players who want a completionist crime book; it should not tick by hurting protected people or animals).
- Partnership (a few co-op-flavored tasks even in single-player: a photo of both, a race as driver and spotter, a dinner).
A 100% is optional and should not require cruelty, a perfect brutal run, or real-world time gates.
A New Game Plus can carry cosmetics, tokens, and skills, not story keys, unless the player asks for a 'keep the Ledger' toy, which is a bad idea and should be off by default.

## 5.5 Money Sinks and Why They Exist

Cars, boats, pads, properties, clothes, repairs, insurance, bribes, business supplies, buy-ins, and a clinic bill that can still be paid as a gesture even after the plot moves.
Do not add a pay-to-skip for story. Do not add a loot box.
If the player is poor, a legal courier and a fishing day should be enough to eat and repair a starter car. If the player is rich, the map should not be solved, only cushioned.

---

# 6. Systems

## 6.1 Player Controller and Movement

A single third-person character controller is shared by Camila and Wade, with data-driven flavor (speed curves, vault time, shoulder width, camera height).
Core verbs: walk, jog, sprint, crouch, sneak, jump (short, human), vault, mantle, climb short ledges, ladder, swim, dive-swim, enter/exit cover (soft), enter/exit vehicles, melee, fire, aim, throw, interact, shoulder-swap, and a contextual 'hands up / talk / surrender' when a cop is shouting at you.
Do not add a double jump, a wall-run, or a superhero dash. Parkour is human-scale: fences, dumpsters, low roofs in districts tagged for it, stairs, cranes only when a ladder exists or a mission says so.
A stamina bar is optional and should be a setting. Default: a soft sprint slowdown after a long run, not a hard empty-bar stop, except in a heat-advisory or a mangrove-mosquito tax if those options are on.
Swimming: surface swim is easy, a dive meter is visible, ladders and beaches are plentiful, a drown is a respawn not a cruelty.
Cover is optional and 'sticky' only while a button is held or a toggle is on (a setting). The player can always leave cover instantly.
Stealth is a stance plus noise and light, not a separate game. Surfaces matter (water, glass, gravel). A detection meter on a nearby NPC is visible if they are in the suspicion game.
Input is remappable. Gamepad and mouse-and-keyboard are first-class. A walk toggle exists. A sprint toggle exists.
Do not let animation lock eat input for more than a few frames except in a committed vault or a takedown the player started.
A 'get unstuck' teleport to last navmesh is a pause-menu mercy after a confirm.
Character collision should not snag on every door frame. Use a generous capsule and a slight depenetration.
Camila and Wade have unique walk and idle. The player should feel the switch in five seconds without a nameplate.

## 6.2 Camera

On foot: over-the-shoulder, collision-aware boom, recentering that is polite, a shoulder-swap, an aim zoom per weapon, a mid-range default that is not glued to a neck.
Driving: a chased cinematic camera with speed-relative distance, a hood cam, a bumper cam, a first-person cabin with a working interior, and a look-back.
Boats and air have their own default heights. Airplanes need a sensible chase and a cockpit.
Cinematics can take the camera, but the player can skip after the first view (and on first view if the setting is on).
Photo mode is a camera. It must not leave the sim in a bad state when exited.
A look-at assist for talks and for a partner is light and cancellable.
Motion blur, film grain, and camera shake are settings, default modest, with a reduced-shake accessibility option.
Do not invert the world when entering a vehicle. Keep horizon language consistent.
Cutscene cameras should obey a 180-degree sense of where the player was standing, so a skip does not whirl them.

## 6.3 Combat

Combat is a tool, not the only language. It should still feel punchy, readable, and fair.
Gunplay: hitscan or very fast projectiles for small arms, slower visible projectiles for thrown and for very long rifles if you prefer. Pick one model and stick to it. Recommendation: hitscan with a slight spread and a recoil pattern for small arms, projectile for thrown, arrows, and maybe snipers over long water.
Recoil and spread are learned. Assist is a setting with off / casual / standard / strong, never a mandatory aim-bot.
Health: a chunk of health and a short regen delay for a small last sliver, or a two-layer health/armor model. Recommendation: health plus armor plates or a jacket, with food and kits as heals. No infinite regen mid-gunfight as a default; a small out-of-combat regen can exist.
Damage types: bullet, melee, explosion, fire, fall, drown, vehicle, less-lethal. Armor can resist bullets better than melee or not, as data.
Friendly fire on a partner is a setting (default off for shots, on for explosives if you throw them like a fool).
Civilians flee, hide, and call. They are not damage sponges and not 'points'.
A downed state for the player in free roam: a short crawl, a bleed-out, a respawn at a clinic with a cash loss. In missions: a checkpoint or a partner revive if the brief says so.
Partner downed: a revive interaction. Leaving them is a trust hit and sometimes a fail.
Headshots matter but a single random pellet should not always delete a boss-adjacent rival. Named rivals can have a 'wound and retreat' unless the brief says this is a death door.
Explosives are rare and heavily restricted in story spaces and in crowds.
A soft lock or a target highlight in accessibility should be toggleable and not required for the default HUD.

## 6.4 Weapons Catalog

All weapons are data assets. The list below is the v1 catalog. Names and manufacturers are original to GOLD TIDE.
Stats are starting values to be tuned in play. Damage is a relative integer against a 100-health unarmored adult NPC. Range is an effective-good range in meters, not a hard cutoff.
Weight is a relative carry cost. A hidden carry-budget or a simple slot system (two firearms, a melee, throwables, a tool) is preferable to a 20-gun magic pocket. Recommendation: a weapons wheel with limited slots and a trunk/stash at properties and in vehicle trunks.
Shared rules for every weapon: unique audio for fire, suppressor, dry, reload, and a distant report the wanted system can hear; attachments only if the class supports them (optics, lights, cans, mags), as data items rather than new weapon IDs unless a unique is listed; pickups come from the world, a shop, an armory, or a mission, and legal shops use Palmetto Outfitters plus a waiting-period fiction for some classes; dropped weapons are objects that a cleaner or a despawn timer will remove from a street after a while.

### 6.4.1 Unarmed

- Weapon ID: `wpn.unarmed`
- Class: Melee
- Description: Fists, shoves, a contextual takedown from behind if stealth is high enough.
- Baseline damage (unarmored, body): 8
- Effective range (meters): 0
- Weight / encumbrance factor: 1.0
- Magazine or resource: n/a
- Wanted / panic profile: none
- Design note: Always available. Heavy and light attacks, a block that is not a full fighting-game, a sprint shoulder.

### 6.4.2 Folding Knife

- Weapon ID: `wpn.knife_fold`
- Class: Melee
- Description: A common pocket knife, more tool than glory.
- Baseline damage (unarmored, body): 18
- Effective range (meters): 0
- Weight / encumbrance factor: 1.2
- Magazine or resource: n/a
- Wanted / panic profile: very low if unseen
- Design note: Legal to carry in some fictional statutes, still a crime if used. Stealth takedown.

### 6.4.3 Pine Flat Bat

- Weapon ID: `wpn.bat_wood`
- Class: Melee
- Description: A wooden bat, speedway sticker optional.
- Baseline damage (unarmored, body): 28
- Effective range (meters): 0
- Weight / encumbrance factor: 1.4
- Magazine or resource: n/a
- Wanted / panic profile: low, public panic
- Design note: Good against unarmored, breaks after heavy use.

### 6.4.4 Harbor Alloy Bat

- Weapon ID: `wpn.bat_al`
- Class: Melee
- Description: Lighter, faster, a little less mean.
- Baseline damage (unarmored, body): 24
- Effective range (meters): 0
- Weight / encumbrance factor: 1.15
- Magazine or resource: n/a
- Wanted / panic profile: low, public panic
- Design note: A slightly quicker swing.

### 6.4.5 Reach Machete

- Weapon ID: `wpn.machete`
- Class: Melee
- Description: A brush tool that becomes a problem in a hallway.
- Baseline damage (unarmored, body): 34
- Effective range (meters): 0
- Weight / encumbrance factor: 1.5
- Magazine or resource: n/a
- Wanted / panic profile: medium panic
- Design note: Common in rural properties and the mangrove.

### 6.4.6 Crowbar

- Weapon ID: `wpn.crowbar`
- Class: Melee / tool
- Description: Opens some crates and vents as well as arguments.
- Baseline damage (unarmored, body): 26
- Effective range (meters): 0
- Weight / encumbrance factor: 1.35
- Magazine or resource: n/a
- Wanted / panic profile: low
- Design note: A tool tag for mission interactions.

### 6.4.7 Pit Wrench

- Weapon ID: `wpn.wrench`
- Class: Melee / tool
- Description: Wade's sentimental favorite, not actually better than a bat.
- Baseline damage (unarmored, body): 22
- Effective range (meters): 0
- Weight / encumbrance factor: 1.2
- Magazine or resource: n/a
- Wanted / panic profile: low
- Design note: Unique skin if you want one for Wade.

### 6.4.8 Civic Stun

- Weapon ID: `wpn.taser`
- Class: Less-lethal
- Description: A short-range stun. Legal flavor, messy in rain.
- Baseline damage (unarmored, body): 5
- Effective range (meters): 8
- Weight / encumbrance factor: 1.0
- Magazine or resource: cartridges 3
- Wanted / panic profile: low if not spammed on civilians
- Design note: Downs unarmored NPCs for a zip-tie window. Weak on heavy armor.

### 6.4.9 Pepper Fog

- Weapon ID: `wpn.pepper`
- Class: Less-lethal
- Description: A cone of regret.
- Baseline damage (unarmored, body): 2
- Effective range (meters): 6
- Weight / encumbrance factor: 0.8
- Magazine or resource: canisters
- Wanted / panic profile: low
- Design note: Good for crowds of hostiles in a hallway, bad in wind.

### 6.4.10 Zip Ties

- Weapon ID: `wpn.zip`
- Class: Tool
- Description: Not a weapon. A restraint after a takedown.
- Baseline damage (unarmored, body): 0
- Effective range (meters): 1
- Weight / encumbrance factor: 1.0
- Magazine or resource: ties
- Wanted / panic profile: none
- Design note: Non-lethal path resource. Limited carry.

### 6.4.11 Valencia M9c

- Weapon ID: `wpn.pistol_a`
- Class: Pistol
- Description: The starter 9mm. Honest, everywhere, no romance.
- Baseline damage (unarmored, body): 22
- Effective range (meters): 45
- Weight / encumbrance factor: 1.0
- Magazine or resource: 15+1
- Wanted / panic profile: medium, suppressed low if unheard
- Design note: Default pistol. Cheap ammo.

### 6.4.12 Duro Pocket .380

- Weapon ID: `wpn.pistol_b`
- Class: Pistol
- Description: Small, weak, easy to hide, a last resort in a purse or a glove box.
- Baseline damage (unarmored, body): 16
- Effective range (meters): 25
- Weight / encumbrance factor: 0.85
- Magazine or resource: 8+1
- Wanted / panic profile: medium, easy conceal
- Design note: Best concealment tag.

### 6.4.13 Northstar Service .45

- Weapon ID: `wpn.pistol_c`
- Class: Pistol
- Description: A heavier police-adjacent pistol with a slower magazine.
- Baseline damage (unarmored, body): 28
- Effective range (meters): 40
- Weight / encumbrance factor: 1.15
- Magazine or resource: 10+1
- Wanted / panic profile: medium-high
- Design note: More punch, more recoil.

### 6.4.14 Palmetto Hawk 10mm

- Weapon ID: `wpn.pistol_d`
- Class: Pistol
- Description: A hot 10mm for people who buy magazines about caliber.
- Baseline damage (unarmored, body): 30
- Effective range (meters): 50
- Weight / encumbrance factor: 1.2
- Magazine or resource: 8+1
- Wanted / panic profile: high
- Design note: Good against light armor, loud, flashy.

### 6.4.15 Ridge Cat .357

- Weapon ID: `wpn.pistol_revolver`
- Class: Revolver
- Description: A inland revolver, slow, pretty, mean at short range.
- Baseline damage (unarmored, body): 36
- Effective range (meters): 40
- Weight / encumbrance factor: 1.25
- Magazine or resource: 6
- Wanted / panic profile: high
- Design note: Long reload. A story gun for Ridge.

### 6.4.16 Gulf .44

- Weapon ID: `wpn.pistol_rev_big`
- Class: Revolver
- Description: Too much gun for a marina bathroom.
- Baseline damage (unarmored, body): 48
- Effective range (meters): 35
- Weight / encumbrance factor: 1.5
- Magazine or resource: 6
- Wanted / panic profile: very high
- Design note: Heavy recoil, a meme, still effective.

### 6.4.17 Mirage Machine Pistol

- Weapon ID: `wpn.pistol_auto`
- Class: Machine pistol
- Description: A rude little automatic for close clubs and worse ideas.
- Baseline damage (unarmored, body): 18
- Effective range (meters): 30
- Weight / encumbrance factor: 0.9
- Magazine or resource: 20+1
- Wanted / panic profile: very high
- Design note: Spray, inaccuracy, a wanted magnet.

### 6.4.18 Quiet Valencia

- Weapon ID: `wpn.pistol_sup`
- Class: Pistol
- Description: A dedicated suppressor host, not just a can on the starter.
- Baseline damage (unarmored, body): 20
- Effective range (meters): 40
- Weight / encumbrance factor: 1.0
- Magazine or resource: 12+1
- Wanted / panic profile: low if unheard, still a crime
- Design note: Stealth pistol. Subsonic ammo option.

### 6.4.19 Harbor Bolt (flare / one-shot heavy)

- Weapon ID: `wpn.pistol_heavy`
- Class: Special pistol
- Description: A flare pistol that can signal or, at cruel close range, hurt.
- Baseline damage (unarmored, body): 40
- Effective range (meters): 20
- Weight / encumbrance factor: 1.3
- Magazine or resource: 1
- Wanted / panic profile: varies
- Design note: Utility first. Signal, boat, or a last shot.

### 6.4.20 Cinder SMG-9

- Weapon ID: `wpn.smg_a`
- Class: SMG
- Description: Compact 9mm SMG, the club-security nightmare.
- Baseline damage (unarmored, body): 20
- Effective range (meters): 40
- Weight / encumbrance factor: 0.95
- Magazine or resource: 30+1
- Wanted / panic profile: high
- Design note: Close interiors, poor at range.

### 6.4.21 Palladium PDW

- Weapon ID: `wpn.smg_b`
- Class: PDW
- Description: A corporate-looking PDW in a tasteful color, which is a writing joke.
- Baseline damage (unarmored, body): 24
- Effective range (meters): 55
- Weight / encumbrance factor: 1.05
- Magazine or resource: 25+1
- Wanted / panic profile: high
- Design note: Better at mid than the Cinder, still not a rifle.

### 6.4.22 Port Auto .45

- Weapon ID: `wpn.smg_c`
- Class: SMG
- Description: Heavier SMG, slower, punches vests a bit better.
- Baseline damage (unarmored, body): 26
- Effective range (meters): 35
- Weight / encumbrance factor: 1.1
- Magazine or resource: 25+1
- Wanted / panic profile: high
- Design note: Dock flavor.

### 6.4.23 Outfitter Pump 12

- Weapon ID: `wpn.sg_pump`
- Class: Shotgun
- Description: A legal-looking 12 gauge from Palmetto Outfitters.
- Baseline damage (unarmored, body): 55
- Effective range (meters): 18
- Weight / encumbrance factor: 1.4
- Magazine or resource: 6+1
- Wanted / panic profile: very high in city
- Design note: Hunting and home. Devastating close, messy public.

### 6.4.24 Westyard Short

- Weapon ID: `wpn.sg_short`
- Class: Shotgun
- Description: A cut-down problem.
- Baseline damage (unarmored, body): 62
- Effective range (meters): 12
- Weight / encumbrance factor: 1.2
- Magazine or resource: 5
- Wanted / panic profile: extreme panic
- Design note: Concealable-ish, terrible legally, worse morally in a street.

### 6.4.25 Marina Semi 12

- Weapon ID: `wpn.sg_semi`
- Class: Shotgun
- Description: A semi-auto 12 for people with too much dock and too little patience.
- Baseline damage (unarmored, body): 50
- Effective range (meters): 20
- Weight / encumbrance factor: 1.35
- Magazine or resource: 7+1
- Wanted / panic profile: very high
- Design note: Faster follow-up, more ammo spent badly.

### 6.4.26 Civic Beanbag

- Weapon ID: `wpn.sg_bean`
- Class: Less-lethal shotgun
- Description: Beanbag rounds. Still dangerous at the neck, still a tool.
- Baseline damage (unarmored, body): 8
- Effective range (meters): 16
- Weight / encumbrance factor: 1.4
- Magazine or resource: 6
- Wanted / panic profile: medium
- Design note: Non-lethal path. Can still fail if abused at point-blank the game should discourage.

### 6.4.27 Coach Gun

- Weapon ID: `wpn.sg_double`
- Class: Shotgun
- Description: Two shots, a hinge, a Ridge look.
- Baseline damage (unarmored, body): 70
- Effective range (meters): 14
- Weight / encumbrance factor: 1.45
- Magazine or resource: 2
- Wanted / panic profile: very high
- Design note: Style and risk.

### 6.4.28 Northstar Carbine

- Weapon ID: `wpn.rifle_carbine`
- Class: Rifle
- Description: The standard mid-game rifle, 5.56-class, modular rails for optics.
- Baseline damage (unarmored, body): 32
- Effective range (meters): 80
- Weight / encumbrance factor: 1.15
- Magazine or resource: 30+1
- Wanted / panic profile: extreme in city, high in rural if hunting-illegal
- Design note: Workhorse. Attachments matter.

### 6.4.29 Harbor Kal 7.62

- Weapon ID: `wpn.rifle_akish`
- Class: Rifle
- Description: A heavier rifle with a kick and a surplus look.
- Baseline damage (unarmored, body): 38
- Effective range (meters): 70
- Weight / encumbrance factor: 1.25
- Magazine or resource: 30+1
- Wanted / panic profile: extreme
- Design note: Penetrates light cover better, louder, less precise in full auto.

### 6.4.30 Solara Bullpup

- Weapon ID: `wpn.rifle_bullpup`
- Class: Rifle
- Description: A compact military-looking bullpup the player should not have early.
- Baseline damage (unarmored, body): 34
- Effective range (meters): 75
- Weight / encumbrance factor: 1.1
- Magazine or resource: 30+1
- Wanted / panic profile: extreme
- Design note: Good in hallways, late unlock or a rare pickup.

### 6.4.31 Trooper Patrol Rifle

- Weapon ID: `wpn.rifle_patrol`
- Class: Rifle
- Description: A state-trooper style rifle, clean and mean on the Loop.
- Baseline damage (unarmored, body): 33
- Effective range (meters): 85
- Weight / encumbrance factor: 1.12
- Magazine or resource: 30+1
- Wanted / panic profile: extreme
- Design note: Slight accuracy edge, rare pickup from serious law (not a farming loop).

### 6.4.32 Outfitter .308

- Weapon ID: `wpn.rifle_hunt`
- Class: Hunting rifle
- Description: A legal hunting rifle with a proper scope in season, a crime in a mall.
- Baseline damage (unarmored, body): 50
- Effective range (meters): 120
- Weight / encumbrance factor: 1.5
- Magazine or resource: 5+1
- Wanted / panic profile: high in city, legal in marked hunt zones with license
- Design note: Bolt or straight-pull. Hunting system primary.

### 6.4.33 Outfitter .243

- Weapon ID: `wpn.rifle_hunt_light`
- Class: Hunting rifle
- Description: Lighter hunting rifle, less trophy punch, easier follow-up.
- Baseline damage (unarmored, body): 40
- Effective range (meters): 110
- Weight / encumbrance factor: 1.35
- Magazine or resource: 4+1
- Wanted / panic profile: same as hunting rules
- Design note: Good for smaller game, less overkill.

### 6.4.34 Ridge DMR

- Weapon ID: `wpn.dmr`
- Class: Marksman
- Description: A semi-auto marksman rifle for mid-long fights.
- Baseline damage (unarmored, body): 42
- Effective range (meters): 140
- Weight / encumbrance factor: 1.3
- Magazine or resource: 10+1
- Wanted / panic profile: extreme in city
- Design note: A bridge between hunting rifles and true sniper.

### 6.4.35 Palisades Long .338

- Weapon ID: `wpn.sniper`
- Class: Sniper
- Description: A rare, heavy, long rifle that should feel serious, not a default toy.
- Baseline damage (unarmored, body): 70
- Effective range (meters): 200
- Weight / encumbrance factor: 1.7
- Magazine or resource: 5+1
- Wanted / panic profile: extreme
- Design note: Late, loud unless a rare suppressed variant exists with real tradeoffs.

### 6.4.36 Amber Glass 6.5

- Weapon ID: `wpn.sniper_light`
- Class: Sniper
- Description: A lighter long gun for players who want to carry it more than once a week.
- Baseline damage (unarmored, body): 52
- Effective range (meters): 180
- Weight / encumbrance factor: 1.5
- Magazine or resource: 5+1
- Wanted / panic profile: extreme
- Design note: More mobile, less terminal on vehicles.

### 6.4.37 Dock LMG

- Weapon ID: `wpn.lmg`
- Class: LMG
- Description: A heavy belt or box gun for a set-piece, miserable to carry in free roam.
- Baseline damage (unarmored, body): 28
- Effective range (meters): 90
- Weight / encumbrance factor: 1.8
- Magazine or resource: 75
- Wanted / panic profile: extreme
- Design note: Suppression and weight. Not a daily driver.

### 6.4.38 Frag

- Weapon ID: `wpn.grenade_frag`
- Class: Thrown
- Description: A rare lethal grenade. Missions that do not want it should block it.
- Baseline damage (unarmored, body): 80
- Effective range (meters): 0
- Weight / encumbrance factor: 1.0
- Magazine or resource: 1-3 carry
- Wanted / panic profile: extreme
- Design note: Civilian spaces should make this a fail or a horror, not a solution.

### 6.4.39 Smoke

- Weapon ID: `wpn.grenade_smoke`
- Class: Thrown
- Description: A useful, less-lethal tool for extracts.
- Baseline damage (unarmored, body): 0
- Effective range (meters): 15
- Weight / encumbrance factor: 1.0
- Magazine or resource: 2-4
- Wanted / panic profile: low-medium
- Design note: Blocks sight, including yours. Wind in the Reach matters.

### 6.4.40 Flash

- Weapon ID: `wpn.grenade_flash`
- Class: Thrown
- Description: A stun. Still unkind in a crowd of civilians; warn and penalize.
- Baseline damage (unarmored, body): 0
- Effective range (meters): 12
- Weight / encumbrance factor: 1.0
- Magazine or resource: 2-3
- Wanted / panic profile: medium
- Design note: Interiors mainly.

### 6.4.41 Bottle

- Weapon ID: `wpn.molotov`
- Class: Thrown
- Description: Fire as a desperate tool. Ugly in dry scrub and at a quay.
- Baseline damage (unarmored, body): 40
- Effective range (meters): 10
- Weight / encumbrance factor: 1.0
- Magazine or resource: 1-2
- Wanted / panic profile: extreme
- Design note: Banned in many missions. Wildfire risk inland.

### 6.4.42 Extinguisher

- Weapon ID: `wpn.extinguisher`
- Class: Tool / spray
- Description: A world tool that can also be a short spray stun.
- Baseline damage (unarmored, body): 4
- Effective range (meters): 5
- Weight / encumbrance factor: 1.6
- Magazine or resource: fuel
- Wanted / panic profile: none-low
- Design note: Found in interiors. Useful and funny.

### 6.4.43 Station Axe

- Weapon ID: `wpn.fire_axe`
- Class: Melee / tool
- Description: A fire axe from a wall cabinet.
- Baseline damage (unarmored, body): 40
- Effective range (meters): 0
- Weight / encumbrance factor: 1.55
- Magazine or resource: n/a
- Wanted / panic profile: high panic
- Design note: Opens some doors, looks like a crime.

### 6.4.44 Palisades Iron

- Weapon ID: `wpn.golf_club`
- Class: Melee
- Description: A golf club. A joke that still works.
- Baseline damage (unarmored, body): 20
- Effective range (meters): 0
- Weight / encumbrance factor: 1.3
- Magazine or resource: n/a
- Wanted / panic profile: low-medium
- Design note: Found on the links.

### 6.4.45 Road Flare

- Weapon ID: `wpn.flare_road`
- Class: Tool
- Description: Marks, burns briefly, signals a boat.
- Baseline damage (unarmored, body): 6
- Effective range (meters): 0
- Weight / encumbrance factor: 1.0
- Magazine or resource: 2-4
- Wanted / panic profile: low
- Design note: Utility. Not a grenade.

### 6.4.46 Petrol Can

- Weapon ID: `wpn.petrol_can`
- Class: Tool
- Description: A can, a trail, a bad idea. Restricted in many story spaces.
- Baseline damage (unarmored, body): 15
- Effective range (meters): 0
- Weight / encumbrance factor: 1.4
- Magazine or resource: 1
- Wanted / panic profile: extreme if used as a weapon
- Design note: Vehicle refuel is the intended use.

### 6.4.47 Pipe Wrench

- Weapon ID: `wpn.spanner_big`
- Class: Melee
- Description: Industrial, slow, found in plants.
- Baseline damage (unarmored, body): 30
- Effective range (meters): 0
- Weight / encumbrance factor: 1.5
- Magazine or resource: n/a
- Wanted / panic profile: low-medium
- Design note: Flare Row flavor.

### 6.4.48 Charter Harpoon (utility)

- Weapon ID: `wpn.harpoon`
- Class: Special
- Description: A boat tool, not a people-farming weapon. Limited and frowned on.
- Baseline damage (unarmored, body): 45
- Effective range (meters): 20
- Weight / encumbrance factor: 1.8
- Magazine or resource: 1
- Wanted / panic profile: extreme if misused
- Design note: Fishing / wreck utility first.

### 6.4.49 Dart Rifle

- Weapon ID: `wpn.tranq`
- Class: Less-lethal
- Description: A quiet dart for animals in the hunting system and a few missions. Not a silent murder toy for every civilian.
- Baseline damage (unarmored, body): 5
- Effective range (meters): 40
- Weight / encumbrance factor: 1.4
- Magazine or resource: 1
- Wanted / panic profile: low in woods, crime in town
- Design note: Animal use is the design intent.

### 6.4.50 Reach Bow

- Weapon ID: `wpn.bow`
- Class: Special
- Description: A hunting bow, quiet, skill-based, legal in season with license.
- Baseline damage (unarmored, body): 40
- Effective range (meters): 40
- Weight / encumbrance factor: 1.3
- Magazine or resource: 1 arrow
- Wanted / panic profile: low if unseen
- Design note: Stealth hunting. Arrows recoverable sometimes.

### 6.4.51 Scrub Crossbow

- Weapon ID: `wpn.crossbow`
- Class: Special
- Description: Heavier than the bow, easier on a first shot, slower follow-up.
- Baseline damage (unarmored, body): 48
- Effective range (meters): 45
- Weight / encumbrance factor: 1.45
- Magazine or resource: 1
- Wanted / panic profile: low if unseen
- Design note: Hunting and a few stealth missions.

### 6.4.52 Set-Piece Rotary (mission only)

- Weapon ID: `wpn.minigun_setpiece`
- Class: Heavy
- Description: Not in the free-roam inventory. A mounted or brief-carry set-piece only.
- Baseline damage (unarmored, body): 20
- Effective range (meters): 80
- Weight / encumbrance factor: 2.5
- Magazine or resource: belt
- Wanted / panic profile: extreme
- Design note: Do not sell this in a shop in v1.

### 6.4.53 Set-Piece Rocket (mission only, rare)

- Weapon ID: `wpn.rpg_setpiece`
- Class: Heavy
- Description: Almost never. Airport and city missions should refuse it. A later bunker or plant emergency may use a very controlled version against a vehicle, never against a packed airliner.
- Baseline damage (unarmored, body): 200
- Effective range (meters): 80
- Weight / encumbrance factor: 2.0
- Magazine or resource: 1
- Wanted / panic profile: extreme
- Design note: Default: not in free roam.

### 6.4.54 Kitchen Knife

- Weapon ID: `wpn.melee_knife_chef`
- Class: Melee
- Description: Found in kitchens. A desperate object.
- Baseline damage (unarmored, body): 16
- Effective range (meters): 0
- Weight / encumbrance factor: 1.1
- Magazine or resource: n/a
- Wanted / panic profile: medium panic
- Design note: World pickup.

### 6.4.55 Broken Bottle

- Weapon ID: `wpn.melee_bottle`
- Class: Melee
- Description: A bar moment, fragile.
- Baseline damage (unarmored, body): 14
- Effective range (meters): 0
- Weight / encumbrance factor: 1.0
- Magazine or resource: n/a
- Wanted / panic profile: low-medium
- Design note: Breaks on use.

### 6.4.56 Cinder Custom

- Weapon ID: `wpn.pistol_gold`
- Class: Pistol
- Description: A gaudy unique pistol from a late side reward, statistically a slight mid-tier, visually a problem in Little Cartagena.
- Baseline damage (unarmored, body): 24
- Effective range (meters): 46
- Weight / encumbrance factor: 1.0
- Magazine or resource: 15+1
- Wanted / panic profile: medium-high
- Design note: Style item. Reputation joke if worn with the wrong outfit.

### 6.4.57 Samir's Flare Kit (signal)

- Weapon ID: `wpn.rifle_unique`
- Class: Tool
- Description: A research flare kit, not a gun, listed here so it has an inventory home.
- Baseline damage (unarmored, body): 0
- Effective range (meters): 30
- Weight / encumbrance factor: 1.0
- Magazine or resource: 3 flares
- Wanted / panic profile: none
- Design note: Call a boat or mark a hammock.

## 6.5 Vehicles and Handling

Vehicles are a language. Each class has a distinct mass, grip, brake, and sound. A Tick is not a Lash.
Use a tunable handling asset per vehicle, not a unique script per car. Classes share a base, vehicles add curves.
A fixed physics tick is mandatory. Wheel collisions should be trustworthy at speed. Do not let a car launch to the moon off a driveway unless it was a stunt jump.
Damage is visual and functional: a wheel, a radiator, a list, a fire, a last limp. A one-shot explosion from a fender tap is a bug.
Water: most cars stall in deep water. A few can ford with a snorkel upgrade. Boats exist so the ocean is not a car puzzle.
Fuel can be a setting (on / simplified / off). Default simplified: long tanks, a few stations, no 1990s-RPG fuel misery.
Insurance and impound are systems, not punishments that delete a unique story car without a recover path.
Enter/exit times should be tight. A honk, a radio, a look, a handbrake, a clutch if you add a manual option (never required).
Traffic AI uses the same vehicle assets with a cheaper controller.
Stats below are starting points: top speed in mph, 0-60 in seconds where it makes sense, prices in whole dollars, durability 0-100.
Shared rules for every vehicle: unique engine, exhaust, interior, and distant pass-by audio, with a separate language for electrics and fan boats; at least a clean livery, a dirty livery, and a player-paint path for owned vehicles; agency vehicles get a competent driver profile (troopers are better on the highway than a random civilian).

### 6.5.1 Duro Tick

- Vehicle ID: `veh.duro.tick`
- Manufacturer (original): Duro
- Class: Compact
- Seats: 4
- Target top speed (mph): 98
- Target 0-60 (seconds, 0 if not applicable): 11.5
- Handling intent: Nervous, light, great in High Steps, awful on the Span in a gale
- Brakes: soft
- Durability baseline (0-100): 35
- List price or acquire note: 8000
- Typical spawn or home: Everywhere cheap
- Special role: Starter-adjacent

### 6.5.2 Valencia Lima

- Vehicle ID: `veh.valencia.lima`
- Manufacturer (original): Valencia
- Class: Compact
- Seats: 4
- Target top speed (mph): 105
- Target 0-60 (seconds, 0 if not applicable): 10.8
- Handling intent: The rental car of Solara. Predictable, understeers if you are greedy
- Brakes: average
- Durability baseline (0-100): 42
- List price or acquire note: 12000
- Typical spawn or home: Airport, hotels
- Special role: Camila's early logical steal

### 6.5.3 Valencia Lima Open

- Vehicle ID: `veh.valencia.lima_conv`
- Manufacturer (original): Valencia
- Class: Compact convertible
- Seats: 4
- Target top speed (mph): 104
- Target 0-60 (seconds, 0 if not applicable): 11.0
- Handling intent: Same as Lima, more wind, less roof in a chase when things fall
- Brakes: average
- Durability baseline (0-100): 38
- List price or acquire note: 14500
- Typical spawn or home: Amber Shore lots
- Special role: Tourist look

### 6.5.4 Northstar Nudge

- Vehicle ID: `veh.northstar.nudge`
- Manufacturer (original): Northstar
- Class: Subcompact EV
- Seats: 4
- Target top speed (mph): 92
- Target 0-60 (seconds, 0 if not applicable): 8.5
- Handling intent: Quick off the line, quiet for stealth rolls, range anxiety is a joke and a bar
- Brakes: strong regen
- Durability baseline (0-100): 48
- List price or acquire note: 18000
- Typical spawn or home: Goldpoint, campus
- Special role: Silent approach

### 6.5.5 Palmetto Gourd

- Vehicle ID: `veh.palmetto.gourd`
- Manufacturer (original): Palmetto Motors
- Class: Old hatch
- Seats: 4
- Target top speed (mph): 90
- Target 0-60 (seconds, 0 if not applicable): 13.0
- Handling intent: Soft, rust, charm, a handbrake that is a suggestion
- Brakes: weak
- Durability baseline (0-100): 28
- List price or acquire note: 3500
- Typical spawn or home: Wards, inland
- Special role: Cheap, breaks

### 6.5.6 Citrus Bubble

- Vehicle ID: `veh.citrus.bubble`
- Manufacturer (original): Citrus
- Class: Kei-ish tiny
- Seats: 2
- Target top speed (mph): 80
- Target 0-60 (seconds, 0 if not applicable): 14.0
- Handling intent: A joke that fits any alley
- Brakes: soft
- Durability baseline (0-100): 22
- List price or acquire note: 4000
- Typical spawn or home: Keys, campus
- Special role: Park anywhere

### 6.5.7 Valencia Prairie

- Vehicle ID: `veh.valencia.prairie`
- Manufacturer (original): Valencia
- Class: Family sedan
- Seats: 5
- Target top speed (mph): 118
- Target 0-60 (seconds, 0 if not applicable): 9.2
- Handling intent: The state's default dad car. Stable, boring, a sleeper if tuned slightly
- Brakes: good
- Durability baseline (0-100): 55
- List price or acquire note: 22000
- Typical spawn or home: Suburbs
- Special role: Common traffic

### 6.5.8 Northstar Clerk

- Vehicle ID: `veh.northstar.clerk`
- Manufacturer (original): Northstar
- Class: Fleet sedan
- Seats: 5
- Target top speed (mph): 122
- Target 0-60 (seconds, 0 if not applicable): 8.8
- Handling intent: Used by people who get receipts. Tight steering
- Brakes: good
- Durability baseline (0-100): 58
- List price or acquire note: 26000
- Typical spawn or home: Downtown, airport
- Special role: Fleet look

### 6.5.9 Official Sedan (Aurelia / city)

- Vehicle ID: `veh.aurelia.official`
- Manufacturer (original): Northstar (badge job)
- Class: Official sedan
- Seats: 5
- Target top speed (mph): 128
- Target 0-60 (seconds, 0 if not applicable): 8.0
- Handling intent: Heavier, a little armored-ish later, transponder story use
- Brakes: strong
- Durability baseline (0-100): 70
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Mission and steal
- Special role: Pattern car

### 6.5.10 Ridge Square

- Vehicle ID: `veh.ridge.square`
- Manufacturer (original): Ridge Coach
- Class: Boxy sedan
- Seats: 5
- Target top speed (mph): 110
- Target 0-60 (seconds, 0 if not applicable): 10.5
- Handling intent: Old law-and-family inland car, high seating, honest brakes
- Brakes: good
- Durability baseline (0-100): 60
- List price or acquire note: 9000
- Typical spawn or home: Heatridge
- Special role: Wade nostalgia

### 6.5.11 Mirage Night

- Vehicle ID: `veh.mirage.night`
- Manufacturer (original): Mirage
- Class: Luxury sedan
- Seats: 5
- Target top speed (mph): 140
- Target 0-60 (seconds, 0 if not applicable): 6.4
- Handling intent: Soft until it is not, a night-drive fantasy, heavy rear
- Brakes: excellent
- Durability baseline (0-100): 50
- List price or acquire note: 64000
- Typical spawn or home: Goldpoint, Palisades
- Special role: Valet bait

### 6.5.12 Longwheel Executive

- Vehicle ID: `veh.hester.long`
- Manufacturer (original): Mirage
- Class: Stretched sedan
- Seats: 6
- Target top speed (mph): 130
- Target 0-60 (seconds, 0 if not applicable): 7.5
- Handling intent: A boat on asphalt, great for sitting, bad for alleys
- Brakes: good
- Durability baseline (0-100): 52
- List price or acquire note: 88000
- Typical spawn or home: Palisades
- Special role: Mission sometimes

### 6.5.13 Duro Sandspit

- Vehicle ID: `veh.duro.sandspit`
- Manufacturer (original): Duro
- Class: Sport compact
- Seats: 4
- Target top speed (mph): 142
- Target 0-60 (seconds, 0 if not applicable): 6.0
- Handling intent: Wade's emotional category. Loose rear if you are sloppy, excellent if you are not
- Brakes: strong
- Durability baseline (0-100): 44
- List price or acquire note: 28000
- Typical spawn or home: Speedway culture, Westyard
- Special role: Tune king

### 6.5.14 Duro Sandspit S

- Vehicle ID: `veh.duro.sandspit_s`
- Manufacturer (original): Duro
- Class: Hot compact
- Seats: 4
- Target top speed (mph): 155
- Target 0-60 (seconds, 0 if not applicable): 5.2
- Handling intent: The S is edgier, easier to spin, a Friday-night problem
- Brakes: strong
- Durability baseline (0-100): 42
- List price or acquire note: 39000
- Typical spawn or home: Races, a dealer
- Special role: Race legal

### 6.5.15 Wade's Tired Coupe

- Vehicle ID: `veh.wade.starter`
- Manufacturer (original): Duro (unique)
- Class: Story coupe
- Seats: 4
- Target top speed (mph): 132
- Target 0-60 (seconds, 0 if not applicable): 7.0
- Handling intent: Worse than a fresh Sandspit until repaired; unique decal, unique rattle
- Brakes: tired then better
- Durability baseline (0-100): 30
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Story
- Special role: Unique, restorable

### 6.5.16 Valencia Corriera

- Vehicle ID: `veh.valencia.corriera`
- Manufacturer (original): Valencia
- Class: Grand-tour coupe
- Seats: 4
- Target top speed (mph): 168
- Target 0-60 (seconds, 0 if not applicable): 4.8
- Handling intent: Stable at speed on the Span, less playful in a lot
- Brakes: excellent
- Durability baseline (0-100): 48
- List price or acquire note: 72000
- Typical spawn or home: Palisades Drive
- Special role: GT

### 6.5.17 Mirage Lash

- Vehicle ID: `veh.mirage.lash`
- Manufacturer (original): Mirage
- Class: Supercar-adjacent
- Seats: 2
- Target top speed (mph): 205
- Target 0-60 (seconds, 0 if not applicable): 3.1
- Handling intent: Low, wide, miserable in a flood, a camera magnet, joy on a dry Loop
- Brakes: excellent
- Durability baseline (0-100): 36
- List price or acquire note: 240000
- Typical spawn or home: Rare, dealers, a mansion
- Special role: Wanted magnet

### 6.5.18 Cinder Wedge

- Vehicle ID: `veh.cinder.wedge`
- Manufacturer (original): Cinder Coachworks
- Class: Retro wedge
- Seats: 2
- Target top speed (mph): 175
- Target 0-60 (seconds, 0 if not applicable): 4.2
- Handling intent: A 1970s dream with modern heat, tricky sightlines
- Brakes: average
- Durability baseline (0-100): 40
- List price or acquire note: 110000
- Typical spawn or home: Collectors, Strip
- Special role: Style

### 6.5.19 Amber Shoreline

- Vehicle ID: `veh.amber.shoreline`
- Manufacturer (original): Amber
- Class: Convertible sports
- Seats: 2
- Target top speed (mph): 158
- Target 0-60 (seconds, 0 if not applicable): 5.0
- Handling intent: The postcard car. Soft in corners if you ride the throttle
- Brakes: good
- Durability baseline (0-100): 38
- List price or acquire note: 56000
- Typical spawn or home: Hotel Row
- Special role: Tourist rich

### 6.5.20 Northstar Apex

- Vehicle ID: `veh.northstar.apex`
- Manufacturer (original): Northstar
- Class: Modern sports
- Seats: 2
- Target top speed (mph): 189
- Target 0-60 (seconds, 0 if not applicable): 3.6
- Handling intent: Precise, almost too polite, great teacher of a racing line
- Brakes: excellent
- Durability baseline (0-100): 45
- List price or acquire note: 98000
- Typical spawn or home: Dealers
- Special role: Clean handling

### 6.5.21 Palmetto Pony

- Vehicle ID: `veh.palmetto.pony`
- Manufacturer (original): Palmetto Motors
- Class: Muscle coupe
- Seats: 4
- Target top speed (mph): 150
- Target 0-60 (seconds, 0 if not applicable): 4.9
- Handling intent: Straight-line joy, brakes that need religion, a Ridge favorite when it works
- Brakes: weak-average
- Durability baseline (0-100): 50
- List price or acquire note: 24000
- Typical spawn or home: Heatridge, cruise-ins
- Special role: Muscle

### 6.5.22 Palmetto Pony Big-Block

- Vehicle ID: `veh.palmetto.pony_big`
- Manufacturer (original): Palmetto Motors
- Class: Muscle
- Seats: 4
- Target top speed (mph): 162
- Target 0-60 (seconds, 0 if not applicable): 4.3
- Handling intent: More of everything, including regret in the rain
- Brakes: average
- Durability baseline (0-100): 48
- List price or acquire note: 36000
- Typical spawn or home: Races
- Special role: Rain is a lesson

### 6.5.23 Westyard Knife (tuned kit)

- Vehicle ID: `veh.westyard.knife`
- Manufacturer (original): Mixed
- Class: Street-legal-ish tune
- Seats: 2
- Target top speed (mph): 170
- Target 0-60 (seconds, 0 if not applicable): 3.9
- Handling intent: A kit of problems and glory, unique livery options
- Brakes: varies
- Durability baseline (0-100): 34
- List price or acquire note: 45000
- Typical spawn or home: Westyard shops
- Special role: Reputation on the street

### 6.5.24 Ridge Mule

- Vehicle ID: `veh.ridge.mule`
- Manufacturer (original): Ridge Coach
- Class: Pickup
- Seats: 2
- Target top speed (mph): 112
- Target 0-60 (seconds, 0 if not applicable): 9.8
- Handling intent: The inland tool. Dirt, cows, a bed for things you should not leave in a bed
- Brakes: average
- Durability baseline (0-100): 70
- List price or acquire note: 18000
- Typical spawn or home: Ridge, Gulfveil
- Special role: Utility

### 6.5.25 Ridge Mule Crew

- Vehicle ID: `veh.ridge.mule_crew`
- Manufacturer (original): Ridge Coach
- Class: Crew pickup
- Seats: 5
- Target top speed (mph): 110
- Target 0-60 (seconds, 0 if not applicable): 10.2
- Handling intent: Heavier, family-and-ladder, a little safer
- Brakes: average
- Durability baseline (0-100): 74
- List price or acquire note: 24000
- Typical spawn or home: Suburbs inland
- Special role: Family truck

### 6.5.26 Duro Bed

- Vehicle ID: `veh.duro.bed`
- Manufacturer (original): Duro
- Class: Compact pickup
- Seats: 2
- Target top speed (mph): 118
- Target 0-60 (seconds, 0 if not applicable): 8.9
- Handling intent: City-useful, a little toy next to a Mule, good in alleys
- Brakes: good
- Durability baseline (0-100): 55
- List price or acquire note: 21000
- Typical spawn or home: City trades
- Special role: Camila-practical

### 6.5.27 Northstar Warden

- Vehicle ID: `veh.northstar.warden`
- Manufacturer (original): Northstar
- Class: Family SUV
- Seats: 7
- Target top speed (mph): 125
- Target 0-60 (seconds, 0 if not applicable): 8.2
- Handling intent: High, safe-feeling, not a racer, a Palisades school-run look (keep kids out of chase design)
- Brakes: good
- Durability baseline (0-100): 68
- List price or acquire note: 42000
- Typical spawn or home: Suburbs, Palisades
- Special role: Common

### 6.5.28 Palladium Gray

- Vehicle ID: `veh.palladium.gray`
- Manufacturer (original): Northstar (upfit)
- Class: Security SUV
- Seats: 5
- Target top speed (mph): 140
- Target 0-60 (seconds, 0 if not applicable): 6.8
- Handling intent: Heavier, pushed bumper, a team-drive AI, radio antennas
- Brakes: strong
- Durability baseline (0-100): 80
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Palladium
- Special role: Steal and be seen

### 6.5.29 Gulfveil Yard

- Vehicle ID: `veh.gulfveil.yard`
- Manufacturer (original): Harbor Heavy
- Class: Work truck
- Seats: 3
- Target top speed (mph): 95
- Target 0-60 (seconds, 0 if not applicable): 14.0
- Handling intent: Slow, tough, a lift for a plant, terrible on a beach
- Brakes: strong
- Durability baseline (0-100): 85
- List price or acquire note: 28000
- Typical spawn or home: Gulfveil, port
- Special role: Work

### 6.5.30 Harbor Flat

- Vehicle ID: `veh.harbor.flat`
- Manufacturer (original): Harbor Heavy
- Class: Flatbed
- Seats: 3
- Target top speed (mph): 90
- Target 0-60 (seconds, 0 if not applicable): 16.0
- Handling intent: Mission and business utility, a unique load system for cargo jobs
- Brakes: average
- Durability baseline (0-100): 80
- List price or acquire note: 32000
- Typical spawn or home: Port, construction
- Special role: Cargo

### 6.5.31 Outfitter Trail

- Vehicle ID: `veh.outfitter.trail`
- Manufacturer (original): Outfitter
- Class: Off-road SUV
- Seats: 5
- Target top speed (mph): 108
- Target 0-60 (seconds, 0 if not applicable): 10.0
- Handling intent: High, lockable diffs in a simple assist, mangrove-adjacent roads, not a boat
- Brakes: good
- Durability baseline (0-100): 72
- List price or acquire note: 38000
- Typical spawn or home: Outfitters, Reach edges
- Special role: Dirt

### 6.5.32 Palmetto Forty

- Vehicle ID: `veh.palmetto.oldtruck`
- Manufacturer (original): Palmetto Motors
- Class: Classic pickup
- Seats: 2
- Target top speed (mph): 100
- Target 0-60 (seconds, 0 if not applicable): 12.0
- Handling intent: Pretty, soft, a parade, Wade may want one more than he says
- Brakes: weak
- Durability baseline (0-100): 45
- List price or acquire note: 16000
- Typical spawn or home: Cruise-ins
- Special role: Style

### 6.5.33 Valencia Breadvan

- Vehicle ID: `veh.valencia.bread`
- Manufacturer (original): Valencia
- Class: Panel van
- Seats: 2
- Target top speed (mph): 100
- Target 0-60 (seconds, 0 if not applicable): 12.5
- Handling intent: The heist friend. Blind rear, honest engine, a wrap system for disguises
- Brakes: average
- Durability baseline (0-100): 60
- List price or acquire note: 19000
- Typical spawn or home: Everywhere commercial
- Special role: Heist

### 6.5.34 SUN-6 News Van

- Vehicle ID: `veh.sun6.van`
- Manufacturer (original): Valencia (upfit)
- Class: News van
- Seats: 3
- Target top speed (mph): 105
- Target 0-60 (seconds, 0 if not applicable): 11.0
- Handling intent: A dish, a joke, a diversion, a unique livery you will regret parking at home
- Brakes: average
- Durability baseline (0-100): 58
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Mission / steal
- Special role: Story

### 6.5.35 Palmetto Transit Bus

- Vehicle ID: `veh.civic.bus`
- Manufacturer (original): Harbor Heavy
- Class: Bus
- Seats: 20
- Target top speed (mph): 70
- Target 0-60 (seconds, 0 if not applicable): 18.0
- Handling intent: Rideable, stealable but slow, a terrible weapon the game should not reward
- Brakes: strong
- Durability baseline (0-100): 90
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Routes
- Special role: Transit

### 6.5.36 County Student Bus

- Vehicle ID: `veh.school.bus`
- Manufacturer (original): Harbor Heavy
- Class: Bus
- Seats: 20
- Target top speed (mph): 65
- Target 0-60 (seconds, 0 if not applicable): 19.0
- Handling intent: Not a weapon. Prefer not to make it player-stealable during school hours; if stolen at night from a yard, it is still a moral brick
- Brakes: strong
- Durability baseline (0-100): 90
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Yards
- Special role: Handle with care

### 6.5.37 Reach Tram

- Vehicle ID: `veh.tour.tram`
- Manufacturer (original): Special
- Class: Park tram
- Seats: 12
- Target top speed (mph): 30
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Scripted or slow. A mission ride, maybe a short free hop
- Brakes: strong
- Durability baseline (0-100): 70
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Reach
- Special role: Mission

### 6.5.38 Isla Fuego Cart

- Vehicle ID: `veh.ferry.cart`
- Manufacturer (original): Citrus
- Class: Golf cart / island cart
- Seats: 4
- Target top speed (mph): 25
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: No cars on Fuego. This is the car. Hilarious in a chase that is not a chase
- Brakes: soft
- Durability baseline (0-100): 20
- List price or acquire note: 2500
- Typical spawn or home: Keys, club
- Special role: Island

### 6.5.39 Palisades Cart

- Vehicle ID: `veh.golf.cart`
- Manufacturer (original): Citrus
- Class: Golf cart
- Seats: 2
- Target top speed (mph): 20
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Links only mostly, a stealth joke on a green at night
- Brakes: soft
- Durability baseline (0-100): 18
- List price or acquire note: 2000
- Typical spawn or home: Club
- Special role: Golf

### 6.5.40 Westyard Hook

- Vehicle ID: `veh.tow.hook`
- Manufacturer (original): Harbor Heavy
- Class: Tow truck
- Seats: 2
- Target top speed (mph): 85
- Target 0-60 (seconds, 0 if not applicable): 15.0
- Handling intent: Impound gameplay, a unique hook minigame that should be fun, not a puzzle
- Brakes: good
- Durability baseline (0-100): 75
- List price or acquire note: 36000
- Typical spawn or home: Impound, shops
- Special role: System

### 6.5.41 Bay Taxi

- Vehicle ID: `veh.taxi.bay`
- Manufacturer (original): Valencia
- Class: Taxi
- Seats: 4
- Target top speed (mph): 115
- Target 0-60 (seconds, 0 if not applicable): 9.5
- Handling intent: A taxi activity and a common steal. A roof light, a meter, opinions
- Brakes: good
- Durability baseline (0-100): 50
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Stands
- Special role: Activity

### 6.5.42 Our Lady Unit

- Vehicle ID: `veh.ambulance`
- Manufacturer (original): Harbor Heavy
- Class: Ambulance
- Seats: 2
- Target top speed (mph): 120
- Target 0-60 (seconds, 0 if not applicable): 8.5
- Handling intent: Steal is a reputation hit. A siren that should mean something. Not a joke if it was on a call
- Brakes: good
- Durability baseline (0-100): 70
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Hospital
- Special role: Careful

### 6.5.43 Station 12 Engine

- Vehicle ID: `veh.fire.engine`
- Manufacturer (original): Harbor Heavy
- Class: Fire engine
- Seats: 2
- Target top speed (mph): 80
- Target 0-60 (seconds, 0 if not applicable): 16.0
- Handling intent: Huge, specific, a hydrant hook in a side activity maybe, not a daily driver
- Brakes: strong
- Durability baseline (0-100): 95
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Station
- Special role: Rare

### 6.5.44 CBPD Cruiser

- Vehicle ID: `veh.cbpd.crown`
- Manufacturer (original): Northstar
- Class: Police sedan
- Seats: 4
- Target top speed (mph): 145
- Target 0-60 (seconds, 0 if not applicable): 6.2
- Handling intent: Tight urban pursuit, a PIT the AI should use carefully
- Brakes: excellent
- Durability baseline (0-100): 65
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: City
- Special role: Wanted

### 6.5.45 CBPD Utility

- Vehicle ID: `veh.cbpd.suv`
- Manufacturer (original): Northstar
- Class: Police SUV
- Seats: 5
- Target top speed (mph): 138
- Target 0-60 (seconds, 0 if not applicable): 6.6
- Handling intent: A little higher, a little slower, a downtown workhorse
- Brakes: excellent
- Durability baseline (0-100): 72
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: City
- Special role: Wanted

### 6.5.46 CBPD Motor

- Vehicle ID: `veh.cbpd.motor`
- Manufacturer (original): Duro
- Class: Police motorcycle
- Seats: 1
- Target top speed (mph): 160
- Target 0-60 (seconds, 0 if not applicable): 3.8
- Handling intent: Filters traffic, scary in rain, a unique takedown risk
- Brakes: good
- Durability baseline (0-100): 30
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: City
- Special role: Wanted

### 6.5.47 Ridge Sheriff

- Vehicle ID: `veh.sheriff.broncoish`
- Manufacturer (original): Ridge Coach
- Class: Sheriff truck
- Seats: 5
- Target top speed (mph): 135
- Target 0-60 (seconds, 0 if not applicable): 7.0
- Handling intent: Dirt-good, highway-good, a ram bar, a kennel in some units
- Brakes: strong
- Durability baseline (0-100): 78
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Ridge
- Special role: Wanted

### 6.5.48 Loop Trooper

- Vehicle ID: `veh.trooper.arrow`
- Manufacturer (original): Northstar
- Class: Trooper sedan
- Seats: 4
- Target top speed (mph): 155
- Target 0-60 (seconds, 0 if not applicable): 5.6
- Handling intent: The fast one on the big roads. Excellent AI on the Loop and Span
- Brakes: excellent
- Durability baseline (0-100): 68
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Highways
- Special role: Wanted

### 6.5.49 Port Patrol

- Vehicle ID: `veh.port.patrol`
- Manufacturer (original): Harbor
- Class: Port truck / car
- Seats: 4
- Target top speed (mph): 120
- Target 0-60 (seconds, 0 if not applicable): 8.0
- Handling intent: Barriers and yards, not a Loop king
- Brakes: good
- Durability baseline (0-100): 70
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Port
- Special role: Wanted

### 6.5.50 Reach Ranger

- Vehicle ID: `veh.ranger.truck`
- Manufacturer (original): Outfitter
- Class: Ranger truck
- Seats: 4
- Target top speed (mph): 110
- Target 0-60 (seconds, 0 if not applicable): 9.5
- Handling intent: Boardwalk-adjacent, a light bar, a patient pursuit
- Brakes: good
- Durability baseline (0-100): 74
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Mangrove
- Special role: Wanted

### 6.5.51 Coastal Service Truck

- Vehicle ID: `veh.coast.truck`
- Manufacturer (original): Harbor
- Class: Service truck
- Seats: 4
- Target top speed (mph): 115
- Target 0-60 (seconds, 0 if not applicable): 9.0
- Handling intent: Piers and Fort Saffron, a boat-ramp life
- Brakes: good
- Durability baseline (0-100): 76
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Keys, fort
- Special role: Wanted

### 6.5.52 CBPD Tactical

- Vehicle ID: `veh.swat.box`
- Manufacturer (original): Harbor
- Class: Armored van
- Seats: 8
- Target top speed (mph): 95
- Target 0-60 (seconds, 0 if not applicable): 12.0
- Handling intent: High wanted only. Heavy, slow, a shield of a vehicle
- Brakes: strong
- Durability baseline (0-100): 95
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: High wanted
- Special role: Late heat

### 6.5.53 Duro Wasp

- Vehicle ID: `veh.duro.wasp`
- Manufacturer (original): Duro
- Class: Street motorcycle
- Seats: 2
- Target top speed (mph): 150
- Target 0-60 (seconds, 0 if not applicable): 3.5
- Handling intent: The city bike. Filter, lean, a death if you treat it like a car
- Brakes: good
- Durability baseline (0-100): 25
- List price or acquire note: 9000
- Typical spawn or home: City, mall lots
- Special role: Common

### 6.5.54 Duro Wasp R

- Vehicle ID: `veh.duro.wasp_r`
- Manufacturer (original): Duro
- Class: Sport bike
- Seats: 2
- Target top speed (mph): 185
- Target 0-60 (seconds, 0 if not applicable): 3.0
- Handling intent: Fast, peaky, a Palisades problem, rain is a teacher
- Brakes: good
- Durability baseline (0-100): 22
- List price or acquire note: 18000
- Typical spawn or home: Races, dealers
- Special role: Sport

### 6.5.55 Ridge Thumper

- Vehicle ID: `veh.ridge.thumper`
- Manufacturer (original): Ridge
- Class: Dual-sport
- Seats: 2
- Target top speed (mph): 110
- Target 0-60 (seconds, 0 if not applicable): 5.5
- Handling intent: Dirt and street, the Reach road king, not an airboat
- Brakes: average
- Durability baseline (0-100): 32
- List price or acquire note: 12000
- Typical spawn or home: Inland, hammocks
- Special role: Dirt

### 6.5.56 Mirage Hum

- Vehicle ID: `veh.mirage.hum`
- Manufacturer (original): Mirage
- Class: Luxury tourer bike
- Seats: 2
- Target top speed (mph): 140
- Target 0-60 (seconds, 0 if not applicable): 4.0
- Handling intent: Comfortable, heavy, a night hum on Ocean Avenue
- Brakes: good
- Durability baseline (0-100): 34
- List price or acquire note: 28000
- Typical spawn or home: Strip, Palisades
- Special role: Style

### 6.5.57 Mira Scooter

- Vehicle ID: `veh.scooter.mira`
- Manufacturer (original): Citrus
- Class: Scooter
- Seats: 2
- Target top speed (mph): 45
- Target 0-60 (seconds, 0 if not applicable): 8.0
- Handling intent: Camila's starter class. Alleys, beaches, a basket, dignity optional
- Brakes: soft
- Durability baseline (0-100): 15
- List price or acquire note: 1500
- Typical spawn or home: Wards, Keys, campus
- Special role: Starter

### 6.5.58 Mira Hornet (mod)

- Vehicle ID: `veh.scooter.mira_mod`
- Manufacturer (original): Citrus
- Class: Rude scooter
- Seats: 2
- Target top speed (mph): 70
- Target 0-60 (seconds, 0 if not applicable): 6.0
- Handling intent: A joke that is slightly too fast, a neighborhood complaint
- Brakes: soft
- Durability baseline (0-100): 14
- List price or acquire note: 2800
- Typical spawn or home: Westyard kits
- Special role: Comedy

### 6.5.59 City Bicycle

- Vehicle ID: `veh.bicycle.city`
- Manufacturer (original): Various
- Class: Bicycle
- Seats: 1
- Target top speed (mph): 25
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: First-class in campus and plazas. Silent, a little stamina, a lock joke
- Brakes: human
- Durability baseline (0-100): 10
- List price or acquire note: 300
- Typical spawn or home: Racks
- Special role: Stealth / life

### 6.5.60 Outfitter Trail Bike

- Vehicle ID: `veh.bicycle.trail`
- Manufacturer (original): Outfitter
- Class: Mountain bike
- Seats: 1
- Target top speed (mph): 28
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Hammock trails, a quiet hunt approach
- Brakes: human
- Durability baseline (0-100): 12
- List price or acquire note: 800
- Typical spawn or home: Reach, Ridge
- Special role: Trails

### 6.5.61 Harbor Skiff

- Vehicle ID: `veh.boat.skiff`
- Manufacturer (original): Harbor Marine
- Class: Skiff
- Seats: 3
- Target top speed (mph): 35
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Early boat. Honest, tips if you are a fool in a wake, the Keys and canals friend
- Brakes: n/a
- Durability baseline (0-100): 40
- List price or acquire note: 8000
- Typical spawn or home: Docks everywhere
- Special role: Starter boat

### 6.5.62 Paloma Open

- Vehicle ID: `veh.boat.whalerish`
- Manufacturer (original): Paloma Yards
- Class: Open fisherman
- Seats: 4
- Target top speed (mph): 42
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A charter cousin, stable, fishing-ready, a radio
- Brakes: n/a
- Durability baseline (0-100): 50
- List price or acquire note: 22000
- Typical spawn or home: Paloma, piers
- Special role: Fish

### 6.5.63 Gulfveil Center

- Vehicle ID: `veh.boat.center`
- Manufacturer (original): Gulfveil Marine
- Class: Center console
- Seats: 5
- Target top speed (mph): 55
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Faster, a bit proud, a smugglers' favorite when painted dull
- Brakes: n/a
- Durability baseline (0-100): 48
- List price or acquire note: 45000
- Typical spawn or home: Gulf, Keys
- Special role: Fast fish

### 6.5.64 Port Workboat

- Vehicle ID: `veh.boat.work`
- Manufacturer (original): Harbor Heavy Marine
- Class: Work boat
- Seats: 4
- Target top speed (mph): 28
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Slow, tough, a bumper, a stealth-in-plain-sight at the port
- Brakes: n/a
- Durability baseline (0-100): 80
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Port
- Special role: Work

### 6.5.65 Crew Boat

- Vehicle ID: `veh.boat.crew`
- Manufacturer (original): Gulfveil Marine
- Class: Crew boat
- Seats: 8
- Target top speed (mph): 40
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Plant runs, long, a lot of seats, a union smell
- Brakes: n/a
- Durability baseline (0-100): 75
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Gulfveil
- Special role: Service

### 6.5.66 Amber Cabin

- Vehicle ID: `veh.boat.cabin`
- Manufacturer (original): Amber Marine
- Class: Cabin cruiser
- Seats: 6
- Target top speed (mph): 32
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A floating safe-ish, a bed, a bad idea in a shallow
- Brakes: n/a
- Durability baseline (0-100): 55
- List price or acquire note: 80000
- Typical spawn or home: Marinas
- Special role: Luxury modest

### 6.5.67 Palisades Quiet

- Vehicle ID: `veh.boat.yacht`
- Manufacturer (original): Mirage Marine
- Class: Yacht
- Seats: 8
- Target top speed (mph): 28
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A party, a mission, a terrible getaway unless you already won
- Brakes: n/a
- Durability baseline (0-100): 60
- List price or acquire note: 400000
- Typical spawn or home: Palisades, Goldpoint
- Special role: Luxury

### 6.5.68 Cinder Jet

- Vehicle ID: `veh.boat.jet`
- Manufacturer (original): Cinder
- Class: Personal watercraft
- Seats: 2
- Target top speed (mph): 55
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Joy and noise, a sneak in no one's opinion, a lagoon toy
- Brakes: n/a
- Durability baseline (0-100): 20
- List price or acquire note: 9000
- Typical spawn or home: Beaches, rentals
- Special role: Fun

### 6.5.69 Reach Fan

- Vehicle ID: `veh.boat.airboat`
- Manufacturer (original): Reachworks
- Class: Airboat
- Seats: 4
- Target top speed (mph): 45
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: The mangrove key. Unique handling, grass, noise, a tutorial
- Brakes: n/a
- Durability baseline (0-100): 40
- List price or acquire note: 30000
- Typical spawn or home: Reach
- Special role: Biome

### 6.5.70 Hook Runner

- Vehicle ID: `veh.boat.racer`
- Manufacturer (original): Paloma / Hook kits
- Class: Go-fast
- Seats: 3
- Target top speed (mph): 80
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A problem, a thrill, a Coastal Service magnet, tight in canals
- Brakes: n/a
- Durability baseline (0-100): 35
- List price or acquire note: 70000
- Typical spawn or home: Keys night
- Special role: Smuggle flavor

### 6.5.71 Coastal Patrol

- Vehicle ID: `veh.boat.patrol`
- Manufacturer (original): Service
- Class: Patrol boat
- Seats: 6
- Target top speed (mph): 50
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: The water wanted. Competent AI, a spotlight, a voice
- Brakes: n/a
- Durability baseline (0-100): 70
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Water
- Special role: Wanted

### 6.5.72 Port Launch

- Vehicle ID: `veh.boat.portpol`
- Manufacturer (original): Port
- Class: Patrol launch
- Seats: 4
- Target top speed (mph): 40
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Yard waters, slower, still serious
- Brakes: n/a
- Durability baseline (0-100): 65
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Port
- Special role: Wanted

### 6.5.73 Ranger Skiff

- Vehicle ID: `veh.boat.ranger`
- Manufacturer (original): Reachworks
- Class: Ranger boat
- Seats: 3
- Target top speed (mph): 38
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Channels, a patient chase, a shallow draft
- Brakes: n/a
- Durability baseline (0-100): 50
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Reach
- Special role: Wanted

### 6.5.74 Late 'research' submersible

- Vehicle ID: `veh.boat.sub_small`
- Manufacturer (original): Special
- Class: Small sub
- Seats: 2
- Target top speed (mph): 8
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Late, slow, a wreck toy, not a war machine. Oxygen and battery bars
- Brakes: n/a
- Durability baseline (0-100): 40
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Late unlock
- Special role: Dive

### 6.5.75 SUN-6 Bird

- Vehicle ID: `veh.heli.news`
- Manufacturer (original): Northstar Air
- Class: News helicopter
- Seats: 3
- Target top speed (mph): 130
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A first flight temptation, cameras, a fragile body
- Brakes: n/a
- Durability baseline (0-100): 40
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: SUN-6
- Special role: Flight

### 6.5.76 Palladium Bird

- Vehicle ID: `veh.heli.palladium`
- Manufacturer (original): Northstar Air
- Class: Security helicopter
- Seats: 4
- Target top speed (mph): 140
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Wanted air, a spotlight, a marksman at high heat, grounded in storms
- Brakes: n/a
- Durability baseline (0-100): 55
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Wanted / HQ
- Special role: Wanted

### 6.5.77 Ridge Bird

- Vehicle ID: `veh.heli.sheriff`
- Manufacturer (original): Northstar Air
- Class: Sheriff helicopter
- Seats: 3
- Target top speed (mph): 135
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Rural air, a different livery, a different radio
- Brakes: n/a
- Durability baseline (0-100): 52
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Ridge
- Special role: Wanted

### 6.5.78 Coastal Bird

- Vehicle ID: `veh.heli.coast`
- Manufacturer (original): Service Air
- Class: Service helicopter
- Seats: 4
- Target top speed (mph): 138
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Water rescues and a later problem for runners at sea
- Brakes: n/a
- Durability baseline (0-100): 55
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Coast
- Special role: Wanted

### 6.5.79 Citrus Lift

- Vehicle ID: `veh.heli.maverickish`
- Manufacturer (original): Citrus Air
- Class: Civilian light heli
- Seats: 4
- Target top speed (mph): 120
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: The player's first honest purchase if they have a pad and a license or a lack of shame
- Brakes: n/a
- Durability baseline (0-100): 42
- List price or acquire note: 220000
- Typical spawn or home: Pads, dealers
- Special role: Owned air

### 6.5.80 Harbor Workbird

- Vehicle ID: `veh.heli.heavy`
- Manufacturer (original): Harbor Air
- Class: Utility heli
- Seats: 2
- Target top speed (mph): 115
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A hook maybe in a mission, a plant pad, slower
- Brakes: n/a
- Durability baseline (0-100): 65
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Gulfveil, port
- Special role: Work

### 6.5.81 Paloma Skipper

- Vehicle ID: `veh.plane.cessnaish`
- Manufacturer (original): Citrus Air
- Class: Light prop
- Seats: 4
- Target top speed (mph): 140
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: The airstrip friend, wind-tricky on Paloma, a smuggler rumor
- Brakes: n/a
- Durability baseline (0-100): 45
- List price or acquire note: 90000
- Typical spawn or home: Paloma, SOL GA
- Special role: Flight

### 6.5.82 Pine Flat Pitts-ish

- Vehicle ID: `veh.plane.stunt`
- Manufacturer (original): Speedway Air
- Class: Stunt biplane
- Seats: 1
- Target top speed (mph): 130
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A joy, a challenge, a terrible cargo plane
- Brakes: n/a
- Durability baseline (0-100): 28
- List price or acquire note: 70000
- Typical spawn or home: Rare, air show
- Special role: Fun

### 6.5.83 Shell Jet (small)

- Vehicle ID: `veh.plane.biz`
- Manufacturer (original): Mirage Air
- Class: Light jet
- Seats: 6
- Target top speed (mph): 450
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Mission-adjacent, a later steal that should be hard and loud in the system, not a default taxi
- Brakes: n/a
- Durability baseline (0-100): 60
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: SOL, Paloma rare
- Special role: Story / late

### 6.5.84 Amber Tour Prop

- Vehicle ID: `veh.plane.tour`
- Manufacturer (original): Amber Air
- Class: Tour plane
- Seats: 6
- Target top speed (mph): 160
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A sightseeing activity, a slow beautiful loop
- Brakes: n/a
- Durability baseline (0-100): 50
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Amber, Paloma
- Special role: Activity

### 6.5.85 Sunloft Fork

- Vehicle ID: `veh.forklift`
- Manufacturer (original): Harbor
- Class: Forklift
- Seats: 1
- Target top speed (mph): 12
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Warehouse sandbox, a tine, a joy, a wanted if you take it to Ledger Boulevard
- Brakes: n/a
- Durability baseline (0-100): 60
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Warehouses, Supercenter
- Special role: Toy / tool

### 6.5.86 Palisades Mower

- Vehicle ID: `veh.mower`
- Manufacturer (original): Citrus
- Class: Ride mower
- Seats: 1
- Target top speed (mph): 10
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A lawn, a joke, a stealth-no, a mission once maybe
- Brakes: n/a
- Durability baseline (0-100): 20
- List price or acquire note: 800
- Typical spawn or home: Estates
- Special role: Joke

### 6.5.87 Ridge Tractor

- Vehicle ID: `veh.tractor`
- Manufacturer (original): Ridge Farm
- Class: Tractor
- Seats: 1
- Target top speed (mph): 25
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Slow, a road problem, a useful pull, a parade
- Brakes: n/a
- Durability baseline (0-100): 80
- List price or acquire note: 14000
- Typical spawn or home: Cattle Line
- Special role: Rural

### 6.5.88 Scrub Buggy

- Vehicle ID: `veh.swamp.buggy`
- Manufacturer (original): Westyard kits
- Class: Off-road buggy
- Seats: 2
- Target top speed (mph): 80
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Sinkhole scrub, jump-happy, no cage-no-hope
- Brakes: n/a
- Durability baseline (0-100): 30
- List price or acquire note: 11000
- Typical spawn or home: Scrub
- Special role: Trials

### 6.5.89 Pine Flat Derby Car

- Vehicle ID: `veh.arena.derby`
- Manufacturer (original): Mixed
- Class: Derby wreck
- Seats: 1
- Target top speed (mph): 80
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A destruction activity car, not street legal, a yard
- Brakes: n/a
- Durability baseline (0-100): 20
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Speedway
- Special role: Derby

### 6.5.90 Mirage Night Stretch

- Vehicle ID: `veh.limo.night`
- Manufacturer (original): Mirage
- Class: Limo
- Seats: 8
- Target top speed (mph): 120
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A club, a mission, a terrible alley, a good joke
- Brakes: average
- Durability baseline (0-100): 50
- List price or acquire note: 120000
- Typical spawn or home: Strip
- Special role: Style

### 6.5.91 Old Mission Hearse

- Vehicle ID: `veh.hearse`
- Manufacturer (original): Valencia
- Class: Hearse
- Seats: 2
- Target top speed (mph): 105
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A funeral random event, a unique steal that is in poor taste and sometimes necessary in a story joke, use lightly
- Brakes: good
- Durability baseline (0-100): 60
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Cemetery jobs
- Special role: Careful comedy

### 6.5.92 Chime Van

- Vehicle ID: `veh.ice.cream`
- Manufacturer (original): Citrus
- Class: Ice-cream van
- Seats: 1
- Target top speed (mph): 70
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A chime, a heat-advisory world joke, a terrible getaway, a side mission maybe
- Brakes: soft
- Durability baseline (0-100): 40
- List price or acquire note: 9000
- Typical spawn or home: Beaches, suburbs
- Special role: Comedy

### 6.5.93 Empanada Window on Wheels

- Vehicle ID: `veh.food.truck`
- Manufacturer (original): Valencia
- Class: Food truck
- Seats: 1
- Target top speed (mph): 80
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A business type, a smell, a park-and-sell activity
- Brakes: average
- Durability baseline (0-100): 50
- List price or acquire note: 28000
- Typical spawn or home: Strip, plazas
- Special role: Business

### 6.5.94 City Enforcement Kart

- Vehicle ID: `veh.meter.maid`
- Manufacturer (original): Citrus
- Class: Parking enforcement
- Seats: 1
- Target top speed (mph): 35
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: A ticket machine, a hate-object, a stealth joke
- Brakes: soft
- Durability baseline (0-100): 20
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Downtown
- Special role: Comedy

### 6.5.95 Not a player metro car

- Vehicle ID: `veh.metro.not`
- Manufacturer (original): City
- Class: Train
- Seats: 0
- Target top speed (mph): 0
- Target 0-60 (seconds, 0 if not applicable): 0
- Handling intent: Rideable as transit, not a player-driven train in v1 except a scripted service walk
- Brakes: n/a
- Durability baseline (0-100): 100
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Metro
- Special role: Transit

### 6.5.96 Camila's Mira (unique)

- Vehicle ID: `veh.cami.starter`
- Manufacturer (original): Citrus
- Class: Starter scooter unique
- Seats: 2
- Target top speed (mph): 48
- Target 0-60 (seconds, 0 if not applicable): 7.5
- Handling intent: A sticker, a basket, a unique ID that the game should not delete on fail
- Brakes: soft
- Durability baseline (0-100): 16
- List price or acquire note: not a shop default; mission, steal, or agency
- Typical spawn or home: Story
- Special role: Unique

## 6.6 Wanted, Police, and Private Security

The wanted system is a state machine with agencies, not a single magic number that spawns the same unit everywhere.
Recommended layers: 0 none; 1 local attention (a unit, a ticket, a question); 2 a chase; 3 multiple units and a road tactic; 4 a serious response (tactical, air if weather allows, spikes on highways); 5 a grid and a task-force energy that should be rare, expensive, and escapable.
Agencies depend on place: CBPD in the core and beaches, Ridge Sheriff inland, Troopers on the Loop and Span, Port Police in the yard, Airport Police airside, Solara Coastal Service on the water, Rangers in the Reach, campus safety on campus, plant security on Flare Row, Palladium in corporate and contracted zones, HOA as a spark, federals only when a story or a severe act has introduced them.
A wanted 'star' or 'pip' UI can exist, but use original art, not a stolen icon language. A text plus pips is enough ('CBPD 2', 'Palladium alert').
Losable: always. Tactics include leaving the search zone, a garage, a change of clothes and car, a boat into a labyrinth, a metro mix, a bribe in a narrow early window, or a hide until a search expires. A last-level escape is hard, not a cutscene.
Search zones shrink or wander, they do not teleport onto the player's head after a hide.
Helicopters and boats have weather and fuel-or-time limits. Storms ground air. This is a feature. Radio should say it.
Witnesses: a seen crime creates a report with a delay. A mask, a crowd, and a camera all matter. Killing a witness is a worse crime, not a recommended strategy, and it should not be the cleanest path.
Traffic stops at layer 0-1 can be talked, bribed sometimes, or escalated. A polite night in Heatridge is a different script than a rude night on the Loop.
Palladium is not the police. They can detain on private property, call CBPD, and in story they can raid. Their heat may decay slower.
A 'parole' or 'pay a fine at a clerk' loop can clear some low layers if you walk in, which is funny and useful, and closed at high layers.
Death or a clinic respawn may drop a layer, not always to zero, if a story heat is active.
Do not make the wanted system a clown show of ten cars stacking into a pole. Prefer fewer, better drivers, and a spike strip on a straight.

## 6.7 AI: Pedestrians, Traffic, and Combatants

Pedestrians have roles, schedules in dense authored spaces, and spawners in the rest. They react to weather, to guns, to a famous face if you are exposed, and to a foam hat if you are not.
Traffic follows a cheap, reliable path system with lane changes, lights, and a few authored denser intersections. It must not teleport into the player's bumper.
Drivers have personalities: timid, commuter, tourist, aggressive, tired shift, drunk (rare, late, a wanted if they crash). Troopers are better than tourists.
Combat AI uses cover, relocation, a suppression idea, and a 'do not all rush the same door' rule. Palladium is more disciplined than a street crew. A street crew may be braver and worse.
Partners use the same combat AI with a loyalty layer and orders.
Animals use a simpler brain (see wildlife).
A director caps live high-cost AI. Distant streets are cheaper.
Do not simulate a unique life for every extra in White Heron. Do simulate a few named schedules the story and bounties can use.

## 6.8 Economy

Money is integer dollars. A cash-on-hand and a 'stash at a property' exist so a death or a mugging does not always wipe a fortune. The split is a setting or a default (a percent in the pocket).
Sources: story, activities, businesses, sales of legal goods, sales of less-legal goods, a rare found stash.
Sinks: vehicles, properties, repairs, insurance, clothes, weapons, bribes, buy-ins, supplies, a clinic bill gesture, food.
Prices in the catalogs are starting points. Tune so a legal week can support a modest life, and a story payout can change a month.
Shops have hours, inventory, and a stolen-goods fence with worse prices and risk.
A ledger in the phone is a history, not a bank sim with interest, unless you add a tiny interest on a stash as a joke.
No microtransactions, no loot boxes, no real-money cosmetics.

## 6.9 Inventory, Stash, and Appearance

A limited weapons wheel, a tool slot, a few consumables, a key-item list that cannot be sold by accident (double confirm, or a quest tab).
Trunks and property stashes hold overflow. A go-bag in the story is a diegetic stash the player can actually pack in Rain on Goldpoint.
Clothes are appearance and sometimes a tag (formal, staff, high-vis, mask, neighborhood-neutral). Tags matter in social stealth. A foam hat is a joke tag that slightly helps in a crowd and slightly hurts in Palisades.
Barbers and shops change hair and clothes. Unique story garments should be marked so they are not sold by a misclick.

## 6.10 Skills and Progression

GOLD TIDE is not a twenty-tree RPG. Progression is mostly player skill, story unlocks, properties, and a few modest, capped stats.
Optional modest stats (0-5): stamina, driving (a slight stability assist you can also get from settings), swimming, stealth quiet, weapon familiarity per class (a slight reload or sway), and a partnership trick (faster revives).
These should never gate a mission. A tutorial can recommend them. A New Game Plus can carry them.
Licenses (hunting, fishing, a flight joke, a truck) are items and flags, not XP.
Unlocks come from story, challenges, shops, and reputation, not from a battle pass.

## 6.11 Phone, Map, and GPS

The phone is a diegetic object and a pause-adjacent menu. Apps are listed in Section 5 (Bloom, Night Line, Challenges, Evidence, Map, Weather, Tide, Scanner, Catcher, Bite Later, OurCuldesac, Notes, Wallet, Camera, Messages, Calls).
The map is a stylized, readable cartography with filters (story, activities, shops, properties, agencies, collectibles when discovered).
GPS breadcrumbs reroute around closures. A voice can be a setting, original, not a real-world narrator brand.
Pins can be dropped and sent to a partner ('Meet me here').
Fast travel: metro, some ferries, taxis, a later heli taxi, owned beds. Disabled when wanted or in most missions.
A minimap is a setting. Some players will want a compass only. Respect that.

## 6.12 Save System

Free roam: a frequent auto-save (tune to 2-4 minutes or after a significant event) and a manual save at any safe moment. Multiple slots (at least 3, preferably 10) plus an autosave slot.
Missions: checkpoints, a restart-from-checkpoint, a restart-from-mission, and a flush back to free roam that does not delete non-mission progress.
Do not lose a unique story car or a safehouse inventory on a mission fail.
Saving mid-wanted is allowed; loading puts you in a comparable heat or a just-before, documented in a tooltip so it is not a cheap delete of a chase unless the player wants that.
Migrations: adding fields needs defaults. A version number on the save.
A 'safe save' at beds always exists even if a photographer is in the street.

## 6.13 UI and HUD

A clean, editorial, slightly magazine-like UI. Original icons. A diegetic phone. A modest weapon wheel.
HUD elements: health/armor, wanted agency and level, a minimap or compass, a weapon and ammo, a cash sneak (or only in the phone), an objective line, a partner-down prompt, a interact prompt, a speed for vehicles if the player wants it.
Every HUD element can be hidden or scaled in settings. A photo mode hides all.
Fail screens use one clear sentence. Pause menus work in a chase without freezing the world if the setting says so (default: pause in single-player).
Colorblind palettes, a high-contrast UI, a large-text mode, and a closed-caption style for world barks as well as cinematics.
Do not use red-vs-green as the only language for friend and foe.

## 6.14 Audio and Radio

A mix that can go from cicadas to a gun to a quiet kitchen. Ducking should be musical, not a mute button for the world.
Dynamic music: exploration, tension, chase, mission stems. A setting to reduce music or to keep radio only.
Radio stations are original. Tracks in development are placeholders the developer will replace with licensed or original music. Do not embed copyrighted songs in the repo.
DJs have opinions, ads for invented brands, and emergency interruptions at high wanted or in a storm.
A story can take over a station for a special (Denial Day, a pirate hour).
Shared rules for every station: a loop of placeholder tracks, 6-12 ads, 2-4 DJ beds, a weather window, a wanted interrupt hook, and a story interrupt hook. Ads must use original brands (Aurelia Palms, Sunloft, Catcher, Bite Later, Forever Sun, Palmetto Outfitters, Wave 98 merch, Citrus Bowl, Our Lady of Tides billing, a scam juice, a serious public-service hurricane prep). Any vehicle and some interiors subscribe to a radio service, with last-station memory per vehicle or global, as a setting.

### 6.14.1 Wave 98

- Station ID: `rad.wave98`
- Format: Coastal pop and a little too much sunshine
- Voices: DJ Marisol 'Sol' Vega
- Best in: Day beach, convertibles, Hotel Row

### 6.14.2 Coral Talk 1010

- Station ID: `rad.coral_talk`
- Format: Talk radio that is confidently wrong, plus a competent weather window
- Voices: Host Brick Kline and co-host Nadia
- Best in: Cars on the Loop, comedy, wanted interruptions

### 6.14.3 Baja Luna

- Station ID: `rad.baja_luna`
- Format: Spanish-language ballads, salsa, and a Sunday request hour
- Voices: DJ Rafi Campos
- Best in: Little Cartagena, night canals, kitchens

### 6.14.4 Dock 89.6

- Station ID: `rad.dock_896`
- Format: Shift-change mix: merengue, kompa, old soul, work songs
- Voices: A rotating dock-crew mic
- Best in: Iron Dock, dawn, fish houses

### 6.14.5 Ridge FM 95.3

- Station ID: `rad.ridge_fm`
- Format: Country, gospel hours, Friday high-school scores, lost-dog ads
- Voices: Patty Hale (no relation to the agent, a joke you may never make explicit)
- Best in: Heatridge, Cattle Line, dusk

### 6.14.6 Pirate Pine (unofficial)

- Station ID: `rad.pirate_pine`
- Format: Metal, noise, late-night honesty, sometimes a fire-tower weather report
- Voices: A voice called Mast
- Best in: Scrub, night, a story hook

### 6.14.7 KCSU Left of the Dial

- Station ID: `rad.csu_left`
- Format: Student station: earnest news, bad band hours, brilliant one-hour shows
- Voices: A rotating student board
- Best in: Campus, museums, bicycles

### 6.14.8 Lantern Frequency

- Station ID: `rad.lantern`
- Format: City pop, karaoke instrumentals at odd hours, late ads for noodles
- Voices: DJ June Park
- Best in: Lantern Row, rain, night driving

### 6.14.9 The Air-Conditioned Room

- Station ID: `rad.jazz_room`
- Format: Late-night jazz, almost no talking, the sound of a clean hotel at 2 a.m.
- Voices: A rare host, 'M.'
- Best in: Palisades rain, Ambrosia, after a confession

### 6.14.10 Cinder Basement

- Station ID: `rad.bass_cinder`
- Format: Club bass, guest mixes, a legal-ish after-hours
- Voices: A billing name, 'ROOM'
- Best in: Mirage Strip, Isla Fuego, parking structures

### 6.14.11 Key Service 91

- Station ID: `rad.steel_key`
- Format: Steel pans, dancehall, marina rock, tide talk
- Voices: Captain-DJ 'Lo'
- Best in: Saffron Keys, the Span, ferries

### 6.14.12 Stack Seven Radio

- Station ID: `rad.tejano_stack`
- Format: Tejano, norteño, plant-shift dedications, safety ads that sound like prayers
- Voices: DJ Lila Reyes
- Best in: Gulfveil, flare sunsets, long straights

### 6.14.13 Solara Public Radio

- Station ID: `rad.public_reach`
- Format: Nature hours, serious news, a wetland series that can mention Samir's kind of work without breaking the fiction
- Voices: Hosts in a calm studio
- Best in: The Reach, early morning, post-storm gold

### 6.14.14 Gold Wheel

- Station ID: `rad.classic_gold`
- Format: Old soul, deco-era standards, a cinema organ hour
- Voices: DJ Ellis Gold (a name, not a brand steal)
- Best in: Old Mission, Sunday, the Rialto

### 6.14.15 Citrus Sports 1260

- Station ID: `rad.sports_citrus`
- Format: The Rays, high-school Friday, call-in fools, a surprisingly tender Sunday
- Voices: A pair of exhausted commentators
- Best in: Lot C, diners, gyms

### 6.14.16 No children's station required in the crime playlist; a short public-radio hour exists for world tone, not for a gag about harm

- Station ID: `rad.kids_no`
- Format: n/a
- Voices: n/a
- Best in: Do not write cruel jokes over a kids' frequency

## 6.15 Cutscenes, Dialogue, and Localization

In-engine scenes are preferred over pre-rendered films, so lighting matches.
Skip: after first view, and on first view if the setting is on. A skip should place the player and the flags as if the scene had played, not half-set them.
Dialogue is in a table: speaker, line, optional VO path, subtitle, a mood, a flag gate.
Subtitles are default on, sizable, speaker-tagged, with a background opacity setting.
A conversation system for important talks: a short list of stances, not a novella tree. Timed choices are off by default and never used for a life-or-death unless an accessibility-friendly hold exists.
All user-facing text is localizable. English first. Do not bake text into textures except as world art, and even then keep a translation plan for important signs if you can.

## 6.16 Death, Clinics, and Insurance

Free-roam death: a short black, a clinic or a nearby safe-ish awaken (Our Lady, Ward Clinic, a Ridge clinic, a Keys medic), a medical bill, a possible police pickup if you went down very hot.
Inventory: a pocket loss of cash, not of key items, not of a stash. Weapons on the body may be lost or recovered in a short window if you go back, tunable.
Vehicles: if they exploded, insurance or a wrecker. Unique story vehicles have a recover path even if a player forgot to insure them, perhaps with a scold and a cost.

## 6.17 Partner Orders and Switching

Orders: follow, wait, go to pin, enter/exit vehicle, go to a seat, stealth-first, aggressive, a 'call me' if they are the other lead across town.
Switching in free roam: a short travel if far (a loading sting, a taxi, a time skip) or a walk if near. In missions: only at authored points unless a mission is in free-play mode.
A partner should not teleport in front of a gun for no reason, and should not be immortal in free roam. They go down, they can be helped, they can be sent home.

---

# 7. Technical Architecture

## 7.1 Principles

One engine. Modular services. Data-driven content. Simulation separable from presentation enough to test flags, wanted, and economy without the renderer when possible.
A solo developer should be able to find a system from a folder name in ten seconds.
Tunables live in data. Magic numbers in code are a smell, not a style.
A debug overlay and a debug menu exist in development builds and are stripped or gated in a player build.
Deterministic seeds for bugs: a log line can include a seed, a time, a mission, and a position.

## 7.2 Folder Structure

Adapt names to the engine (res://, Assets/, Content/). Keep the shape.

- docs/ (this prompt, IMPLEMENTATION_LOG.md, KNOWN_ISSUES.md, DESIGN_DECISIONS.md)
- src/ or scripts/ with the tree in the script list (core, player, partner, vehicles, weapons, ai, wanted, world, missions, activities, economy, ui, audio, cinematics, tools, tests)
- data/missions/, data/weapons/, data/vehicles/, data/factions/, data/weather/, data/fauna/, data/dialogue/, data/localization/, data/economy/, data/activities/, data/radio/, data/flags/
- content/maps/ (streamed world tiles, test yards, interiors)
- content/characters/ (leads, unique NPCs, crowds as shared)
- content/vehicles/, content/weapons/, content/props/, content/vfx/, content/audio/ (placeholders clearly labeled), content/ui/, content/cinematics/
- art_source/ (optional, the working files, not always shipped)
- build_notes/ (if you need build logs; do not use a folder named build, dist, out, or target for durable notes if a box rule matters to the developer — ship builds can still use the engine's default export folder, just keep durable docs beside it)
- Do not put durable design docs only inside a generated export folder.
- Placeholders for audio and art must be obviously named (PLACEHOLDER_wave98_track01.wav) so they are not shipped by accident if still silent or illegal to ship.

## 7.3 Script and Module List

Names are engine-agnostic. Use PascalCase types and the engine's file convention. Each module has one job, a short header comment, and no secret dependency on a sibling's private fields.
Shared rules for every module: keep the public API narrow and expose a query or an event rather than a grab-bag of fields; name the data asset or table it reads, if any; provide a way to exercise it from the debug menu or a smoke test; if it grows a second job, split it rather than letting it become a god object.

### 7.3.1 `core/GameBootstrap`

- Responsibility: Engine boot, service registration, version, quality preset load

### 7.3.2 `core/ServiceLocator`

- Responsibility: Narrow interfaces only; no gameplay logic

### 7.3.3 `core/TimeService`

- Responsibility: World clock, weekday, pause, scaled dt, wait-until

### 7.3.4 `core/RandomService`

- Responsibility: Seeded RNG streams (gameplay, atmosphere, director)

### 7.3.5 `core/SaveService`

- Responsibility: Slots, autosave, migrations, versioned blobs

### 7.3.6 `core/EventBus`

- Responsibility: Decoupled signals: wanted, weather, mission, death, radio interrupt

### 7.3.7 `core/ConfigService`

- Responsibility: Settings, accessibility, remaps, graphics

### 7.3.8 `core/Localization`

- Responsibility: String tables, fallbacks, font hooks

### 7.3.9 `core/DebugMenu`

- Responsibility: Cheats for a dev build: teleport, weather, wanted, give, flags

### 7.3.10 `player/PlayerController`

- Responsibility: On-foot movement, input, stance, unstuck

### 7.3.11 `player/PlayerCamera`

- Responsibility: Boom, collision, shoulder, aim, vehicle cameras

### 7.3.12 `player/PlayerHealth`

- Responsibility: Health, armor, downed, statuses, drown, fall

### 7.3.13 `player/PlayerInventory`

- Responsibility: Wheel, pockets, key items, weight or slots

### 7.3.14 `player/PlayerAppearance`

- Responsibility: Clothes, tags, masks, hair

### 7.3.15 `player/InteractionSystem`

- Responsibility: Traces, prompts, holds, enabled rules

### 7.3.16 `player/CoverSystem`

- Responsibility: Soft cover enter/exit

### 7.3.17 `player/Swimming`

- Responsibility: Surface, dive meter, exits

### 7.3.18 `player/MeleeSystem`

- Responsibility: Lights, heavies, block, takedowns

### 7.3.19 `player/WeaponUser`

- Responsibility: Fire, reload, aim, throw, less-lethal

### 7.3.20 `player/PartnerSwitcher`

- Responsibility: Switch leads, travel sting, authored swap points

### 7.3.21 `partner/PartnerAI`

- Responsibility: Orders, follow, combat, drive, downed, trust reads

### 7.3.22 `partner/PartnerOrders`

- Responsibility: The order API and HUD

### 7.3.23 `vehicles/VehicleController`

- Responsibility: Player vehicle input and camera hooks

### 7.3.24 `vehicles/VehiclePhysics`

- Responsibility: Shared physics, wheels, boats, fans, rotors as modules

### 7.3.25 `vehicles/VehicleData`

- Responsibility: The handling asset loader

### 7.3.26 `vehicles/VehicleDamage`

- Responsibility: Functional and visual damage, fire, stall, water

### 7.3.27 `vehicles/VehicleAudio`

- Responsibility: RPMs, surfaces, interiors, boats, air

### 7.3.28 `vehicles/EnterExit`

- Responsibility: Tight enter/exit, seats, drive-by

### 7.3.29 `vehicles/TransmissionAndAids`

- Responsibility: Optional manual, traction, abs, all as settings

### 7.3.30 `vehicles/AircraftController`

- Responsibility: Simple, fair heli and prop flight

### 7.3.31 `vehicles/BoatController`

- Responsibility: Planing, wakes, airboat unique

### 7.3.32 `vehicles/GarageAndStash`

- Responsibility: Owned list, parking, insurance, impound hooks

### 7.3.33 `vehicles/TowAndHook`

- Responsibility: Tow truck gameplay

### 7.3.34 `weapons/Weapon`

- Responsibility: Instance runtime

### 7.3.35 `weapons/WeaponData`

- Responsibility: Asset

### 7.3.36 `weapons/ProjectileOrHitscan`

- Responsibility: The chosen model

### 7.3.37 `weapons/RecoilAndSpread`

- Responsibility: Patterns, assists

### 7.3.38 `weapons/Attachments`

- Responsibility: Optics, cans, lights

### 7.3.39 `weapons/PickupAndDrop`

- Responsibility: World objects, despawn

### 7.3.40 `ai/PedestrianSpawner`

- Responsibility: Roles, density curves, weather

### 7.3.41 `ai/PedestrianBrain`

- Responsibility: Walk, flee, call, schedules in authored zones

### 7.3.42 `ai/TrafficSystem`

- Responsibility: Lanes, lights, cheap distant, no bumper teleports

### 7.3.43 `ai/DriverPersonality`

- Responsibility: Profiles including agencies

### 7.3.44 `ai/CombatAI`

- Responsibility: Cover, relocation, suppression, door discipline

### 7.3.45 `ai/AgencyAI`

- Responsibility: Wanted unit behaviors per agency

### 7.3.46 `ai/AnimalAI`

- Responsibility: Wildlife brains, hunt, flee, rare attack rules

### 7.3.47 `ai/Director`

- Responsibility: Caps, event picks, density, mission politeness

### 7.3.48 `wanted/WantedService`

- Responsibility: Layers, agencies, decay, search zones

### 7.3.49 `wanted/WitnessSystem`

- Responsibility: Reports, delays, cameras, masks

### 7.3.50 `wanted/SearchZone`

- Responsibility: Shapes that wander and shrink

### 7.3.51 `wanted/PursuitTactics`

- Responsibility: PIT caution, spikes, air limits, boats

### 7.3.52 `wanted/TrafficStop`

- Responsibility: Talk, bribe, escalate

### 7.3.53 `world/WorldStream`

- Responsibility: Grid, interiors, interest, sleep

### 7.3.54 `world/WeatherService`

- Responsibility: States, regional, transitions, lightning, wetness

### 7.3.55 `world/TideService`

- Responsibility: Tide levels, sandbars, king-tide event

### 7.3.56 `world/TimeOfDayVisuals`

- Responsibility: Sun, moon, lights stagger, interiors with windows

### 7.3.57 `world/RegionAndDistrict`

- Responsibility: Polygons, discovery, agency ownership

### 7.3.58 `world/LandmarkAndViewpoint`

- Responsibility: Discover, survey, postcards hook

### 7.3.59 `world/InteriorShell`

- Responsibility: Doors, hours, nav, combat rules, failsafe exit

### 7.3.60 `world/Destructibles`

- Responsibility: Glass, hydrants, marked props, no Span-deletion

### 7.3.61 `world/PortalsAndLadders`

- Responsibility: Seawall ladders, metro, elevators masks

### 7.3.62 `missions/MissionService`

- Responsibility: Start, end, fail, debrief, replay

### 7.3.63 `missions/MissionGraph`

- Responsibility: Data-driven steps, conditions, hooks

### 7.3.64 `missions/CheckpointService`

- Responsibility: Authored checks, restart

### 7.3.65 `missions/BriefingAndFailUI`

- Responsibility: The one-sentence fail

### 7.3.66 `missions/EvidenceBoard`

- Responsibility: Pins, flags, player-facing facts

### 7.3.67 `missions/FlagService`

- Responsibility: Named flags, no hidden single karma

### 7.3.68 `missions/HeistPlanner`

- Responsibility: The Act 3 planner UI and runtime

### 7.3.69 `activities/ActivityService`

- Responsibility: Start, cancel, cooldowns, honesty of icons

### 7.3.70 `activities/RaceSystem`

- Responsibility: Legal and street, classes, grids, penalties

### 7.3.71 `activities/StuntJumps`

- Responsibility: Authored zones, lists

### 7.3.72 `activities/Fishing`

- Responsibility: Cast, tension, species tables, tournaments

### 7.3.73 `activities/Hunting`

- Responsibility: Licenses, seasons, legal game, photo path

### 7.3.74 `activities/Diving`

- Responsibility: Oxygen, wrecks, artifacts

### 7.3.75 `activities/BusinessSim`

- Responsibility: Capped accrual, supply runs, raids

### 7.3.76 `activities/PropertyService`

- Responsibility: Deeds, lost houses, spawns

### 7.3.77 `activities/BurglaryAndRobbery`

- Responsibility: Panic, masks, protected shops

### 7.3.78 `activities/Bounties`

- Responsibility: Authored plus capped procedural

### 7.3.79 `activities/SportsMinigames`

- Responsibility: Basketball, golf, tennis, volleyball, surf, karaoke, tiles, dance, fight night

### 7.3.80 `activities/TaxiCourierTruck`

- Responsibility: Jobs boards, labels honest about dirty

### 7.3.81 `activities/Impound`

- Responsibility: Pay or steal, crusher clocks

### 7.3.82 `activities/ChallengesApp`

- Responsibility: Folders, 100% optional, filters

### 7.3.83 `activities/RandomEvents`

- Responsibility: Tables, caps, skip-if-bad-tone

### 7.3.84 `economy/Wallet`

- Responsibility: Cash, stash, history

### 7.3.85 `economy/Shop`

- Responsibility: Hours, stock, fences, licenses

### 7.3.86 `economy/Prices`

- Responsibility: Tunable tables

### 7.3.87 `ui/HUD`

- Responsibility: Modular, hidable, colorblind

### 7.3.88 `ui/PauseAndSettings`

- Responsibility: Full suite, remaps

### 7.3.89 `ui/PhoneShell`

- Responsibility: Apps, notifications setting

### 7.3.90 `ui/MapGPS`

- Responsibility: Filters, pins, closures, partner meet

### 7.3.91 `ui/WeaponWheel`

- Responsibility: Limited slots, unhurried delay setting

### 7.3.92 `ui/DialogueUI`

- Responsibility: Subtitles, stances, no cruel timers by default

### 7.3.93 `ui/PhotoMode`

- Responsibility: Pause policy, filters, export, postcard submit

### 7.3.94 `ui/Credits`

- Responsibility: Skippable with a first-time warn

### 7.3.95 `audio/AudioMixer`

- Responsibility: Buses, ducking, accessibility volumes

### 7.3.96 `audio/RadioService`

- Responsibility: Stations, memory, ads, interrupts

### 7.3.97 `audio/MusicDirector`

- Responsibility: Stems, wanted, exploration

### 7.3.98 `audio/FoleyAndWorld`

- Responsibility: Surfaces, weather, insects, interiors

### 7.3.99 `cinematics/CutscenePlayer`

- Responsibility: In-engine, skip, flag completeness

### 7.3.100 `cinematics/Conversation`

- Responsibility: The short stance talks

### 7.3.101 `online/None`

- Responsibility: v1 is offline single-player; do not add an always-on login

### 7.3.102 `tools/EditorDistrictPainter`

- Responsibility: If the engine allows, a simple volume painter

### 7.3.103 `tools/MissionEditor`

- Responsibility: Prefer data assets a solo can edit without a custom tool first; a custom graph can come later

### 7.3.104 `tests/SaveRoundtripTests`

- Responsibility: Automated where the engine allows

### 7.3.105 `tests/FlagTests`

- Responsibility: Mission flags do not collide

### 7.3.106 `tests/WantedAgencyTests`

- Responsibility: Right agency in the right county

### 7.3.107 `tests/HandlingSmokeTests`

- Responsibility: A test yard loop per class

## 7.4 Data Formats

Prefer the engine's native data assets (Godot Resources, Unity ScriptableObjects, Unreal Data Assets) for designers, with a JSON or TOML import if a solo wants to edit missions in a text editor.
IDs are stable strings. Display names are localized strings, never IDs.
Mission files: a graph of steps with type (go-to, talk, retrieve, escort, defend, drive, wait, custom hook), conditions, fail rules, checkpoints, and reward lists.
Flag files: a dictionary of name, type (bool, enum, int), default, and a description.
Dialogue files: a table or a simple branching format. Do not invent an unmaintainable custom language if the engine has a fine one.
Vehicle and weapon files: the fields in Section 6, plus hooks for audio and meshes.
Localization: a CSV or a portable format with a key per line, English first, a comment column for context.
Saves: a versioned binary or JSON blob with a header, not an undocumented soup. Include a hash or a simple checksum.
Radio: a playlist asset per station, with time-of-day weights and interrupt hooks.

## 7.5 Streaming, LOD, and Performance

Stream the world in a grid. Keep a ring of physics and AI around the player and camera. Sleep far peds, cheap-imp pro traffic, hide small props, keep landmark impostors.
Interiors: prefer seamless. Mask a load in an elevator or a corridor if a unique interior is huge.
LOD: meshes, lights, and shadows drop first on the low preset. Do not drop collision on a sidewalk the player can still hit at speed.
Draw and sim budgets belong in a PERFORMANCE.md: a mid preset target (for example 60 on a documented mid PC, or 30 on a modest one), and a low preset that stays playable in rain at dusk in the core.
Occlusion in the core and port container mazes is worth the time.
Object pooling for bullets, blood-not-if-reduced, shells, fish splashes, and common pickups.
A hitch budget: streaming should not stall input. If it does on a machine, reduce the load radius before shipping a 'cinematic only' excuse.
Profile before you rewrite. The debug overlay shows fps, ms, stream requests, AI counts, and a wanted unit count.
Console or modest-hardware targets, if any, should be decided in Phase 0, not as a surprise in Phase 18.

## 7.6 Input, Platforms, and Builds

v1 target: PC (keyboard and gamepad) as the default. A console later should not require a rewrite if input and UI scale are clean.
No always-on online requirement. A photo export and a manual are enough.
A developer build with the debug menu, a player build without, and a QA build with a smaller cheat set (teleport, give, skip).

## 7.7 Version Control and Collaboration

Use git or the engine's recommended host. LFS for large binaries if needed. A .gitignore from day one.
Scenes should not be unmergeable monsters if you can split them (a lighting scene, a collision scene, a props scene) according to the engine's practice.
A short PR or patch note in IMPLEMENTATION_LOG even if the solo is the only reviewer.

---

# 8. Phased Build Roadmap

Work in this order unless a good reason exists. Do not start Act 4 cinematics in week one. Do not build a stock-market app before a jump feels good.
Each phase ends with a playable increase, a log entry, and the acceptance tests below. The developer should actually play them, not only compile them.
If a phase slips, cut decoration first, then a late activity, then an epilogue length. Do not cut the controller, the save, or the wanted escape.
Shared exit criteria for every phase: all listed acceptance tests pass on the documented preset, KNOWN_ISSUES is updated, the log has a date and a build id, and the developer can demo the phase in five minutes. Keep a tag or a zip at the start of the phase so a bad week can be undone. If a session ends mid-phase, the log says the next file to open.

## 8.1 Phase 0: Bootstrap

- Intent: A repo, folders, README, coding rules, a TestYard scene, input map, a moving capsule, a camera, a debug menu, a save stub, a settings stub.
- Work items:
  - Create the project in the chosen engine (default Godot 4.x, or Unity LTS, or Unreal if already chosen).
  - Write README with how to open, run, and where data lives.
  - Implement TimeService, RandomService, EventBus, ConfigService stubs.
  - A TestYard: flat ground, a slope, a few boxes, a water trough, a ladder, a fence, a parked Tick, a shop door stub.
  - Version control ignore rules for engine junk.
- Acceptance tests:
  - The project opens on a clean machine with documented engine version.
  - A capsule moves with gamepad and keyboard.
  - A debug menu toggles a god flag and a weather stub.
  - An IMPLEMENTATION_LOG has an entry.

## 8.2 Phase 1: Player, Camera, Interact

- Intent: A human-scale controller that feels good in the yard, a camera that does not clip badly, an interact prompt, a simple UI heart.
- Work items:
  - Walk, jog, sprint, crouch, jump, vault a crate, climb a ladder, mantle a low wall.
  - Shoulder camera, swap, collide with walls, an aim dummy.
  - Enter a door to a tiny interior and back, seamless if possible.
  - A bench wait that skips an hour of the clock.
  - Pause, remap a key, hide HUD.
- Acceptance tests:
  - A 2-minute obstacle path can be run without a stuck.
  - Camera does not enter a box when you back into a corner (or recovers instantly).
  - Remap works after a restart.
  - Time of day advances and a light changes.

## 8.3 Phase 2: Vehicles v1 (land)

- Intent: A Tick, a Sandspit, a Mule, a Wasp, traffic dummies, a camera per mode, a garage stub.
- Work items:
  - Shared vehicle physics, three handling assets, enter/exit tight.
  - A test oval, a dirt patch, a rain grip change stub.
  - Damage: a wheel, a limp, no moon-launch off a curb.
  - A radio stub with one station of silence and a tone.
- Acceptance tests:
  - A lap can be driven at speed without jitter or a death wobble as the default feel.
  - A bike can be ridden and dropped.
  - A save restores the car in the yard.

## 8.4 Phase 3: Combat and Weapons v1

- Intent: Unarmed, a pistol, a shotgun, a melee, a dummy range, health, a downed, a respawn box.
- Work items:
  - Weapon wheel with two slots, pickups, reloads, recoil.
  - A few dummy AI that take cover badly, then better.
  - Less-lethal stun on a dummy.
  - A fail-safe: no shooting in a marked 'safe bakery' volume, or a hard scold.
- Acceptance tests:
  - A range course is completable.
  - A melee takedown from behind works on an unaware dummy.
  - Dying in the yard respawns at a marked clinic box and deducts a test cash.

## 8.5 Phase 4: Wanted v1 and Traffic

- Intent: CBPD in a test city block, a traffic loop, a wanted pip, a hide in a garage, a search that expires.
- Work items:
  - Two layers of wanted, a siren, a chase that can be escaped.
  - Traffic lights, a few cars, no bumper teleports in a 5-minute drive.
  - A traffic stop talk at layer 1.
  - Agency data: only CBPD in this test.
- Acceptance tests:
  - A crime in the block gets a unit, not a teleporting swarm.
  - Hiding in a garage long enough decays the search.
  - A second county volume (Ridge) spawns a sheriff livery, not a city one.

## 8.6 Phase 5: World slice A

- Intent: A vertical slice of Little Cartagena plus a short road to a dock, baked lighting samples, pedestrians, a bakery interior, Camila's walk-up.
- Work items:
  - District discovery, a viewpoint, a postcard.
  - Day/night density, a stall, a scooter, a music bed.
  - Streaming of the walk-up and bakery.
- Acceptance tests:
  - A player can wake in the walk-up, walk to the bakery, buy food, scooter to a dock, and watch a dusk without a hitch-stall on the documented machine preset.
  - NPCs do not all face the same way like a choir.

## 8.7 Phase 6: Mission Graph and Act 1 start

- Intent: MissionService, flags, brief, fail sentence, checkpoints, Guava and Debt, Heat on the Quarter Mile, The Handoff as a first vertical of story.
- Work items:
  - Data-driven steps for mission 1 and 2.
  - A switch or a meet in mission 3, even if partner AI is still simple.
  - A debrief and an Evidence Board pin.
  - Replay from a menu.
- Acceptance tests:
  - Mission 1 can be completed and failed (abandon) with correct UI.
  - A fail does not wipe a scooter ownership.
  - Mission 3 leaves both leads playable in the slice.

## 8.8 Phase 7: Partner AI and Phone

- Intent: Orders, a follow that does not block doors, a phone shell, map pins, meet-me-here, messages stub.
- Work items:
  - Follow, wait, enter car, go to pin.
  - A downed revive.
  - Phone apps: map, messages, a clock, a wanted glance.
- Acceptance tests:
  - A partner can be told to wait around a corner and will still be there.
  - A pin can be set and a GPS line drawn.
  - A partner downed in the yard can be revived.

## 8.9 Phase 8: Boats, Tide, a Reach puddle

- Intent: A skiff, a water world slice, a tide flag, a sandbar stub, swim exits on a seawall every so often.
- Work items:
  - Boat handling, a dock enter, a drown and a boat respawn if a captain was hired or a partner waits.
  - A king-tide volume in a test street.
- Acceptance tests:
  - A player can boat around a slice and get out onto a ladder.
  - A sandbar appears at low tide and hides at high.

## 8.10 Phase 9: Activities v1

- Intent: A race on a test course, a fishing pier stub, a stunt jump, Challenges app, a photo postcard.
- Work items:
  - Night Line stub, a 4-car grid.
  - A rod and one fish species.
  - A jump list of 3 in the yard and slice.
- Acceptance tests:
  - A race can be won and paid.
  - A postcard stamps.
  - Icons do not show a race as open when the time-of-day rule says it is closed.

## 8.11 Phase 10: Economy, shops, properties

- Intent: Wallet, a shop with hours, a clothes tag, a second safehouse purchase, insurance stub, impound yard v1.
- Work items:
  - Buy a car, park it, sleep, load, it is there.
  - A stolen fence with a worse price.
  - Impound: pay or steal back a test car.
- Acceptance tests:
  - A purchased car survives a save.
  - A closed shop refuses a buy and says when it opens.
  - Impound steal works as in mission 11's teaching, even if that mission is later.

## 8.12 Phase 11: World expansion and streaming

- Intent: Bring up Citrine core kit, a beach sliver, a Ridge sliver, a Keys sliver as separate tiles, a director cap, LOD, a ferry or a Span stub.
- Work items:
  - Performance budget on the mid preset: a documented target framerate on a documented machine, with a debug overlay.
  - Fast travel metro stub between two stations.
- Acceptance tests:
  - A drive from bakery toward a beach sliver streams without a hole in the road (or a documented acceptable hitch under X ms).
  - Distant unique landmarks (a wheel, a flare, a clock) read at range.

## 8.13 Phase 12: Act 1 complete and content complete for its maps

- Intent: All Act 1 missions in a playable if rough state, all flags, Inez, a Palladium gray, a club interior at least as a slice.
- Work items:
  - QA the 18 missions against their fail conditions.
  - A ghost run of Public Face is possible.
- Acceptance tests:
  - A new player can complete Act 1 without a blocker, using only in-game briefings and a light hint if they are lost for 10 minutes (optional compass).

## 8.14 Phase 13: Wanted v2, agencies, water and air law

- Intent: Coastal Service, troopers, rangers, Palladium heat, storms grounding air, better drivers, fewer clown stacks.
- Work items:
  - Search zones wander.
  - A high layer on the Loop uses troopers and maybe a bird, not only CBPD sedans.
- Acceptance tests:
  - A crime in the Reach alerts rangers first.
  - A storm grounds a bird and a radio line can play.
  - A 4-layer chase can be escaped with a documented tactic.

## 8.15 Phase 14: Heist planner and Act 2-3 verticals

- Intent: Planner UI, Unfinished Queen or Palladium HQ as a first big heist, a Cay tide path, a lost-safehouse test.
- Work items:
  - Specialists as data.
  - A safehouse loss that actually removes a spawn and offers a recover of leftover cars.
- Acceptance tests:
  - A quiet plan can complete the chosen heist without a forced gunfight.
  - After Rain on Goldpoint (even in a slice), the lost loft is lost in free roam.

## 8.16 Phase 15: Remaining campaign

- Intent: Acts 2-4 and epilogue threads in playable form, all flags, all ending doors, credits, post-game bootstrap.
- Work items:
  - A pass for each ending lean.
  - A mid-credits sting hook.
- Acceptance tests:
  - Four postures can complete.
  - Credits play and return the player to a bowl of keys.
  - A dead Inez (if forced in a test) changes later missions instead of a soft lock.

## 8.17 Phase 16: Side content and world events

- Intent: Fill challenges, businesses, sports, bounties, radio full loops with placeholders, calendar events, tokens.
- Work items:
  - Caps, cooldowns, honest icons.
  - A 100% list that does not require cruelty.
- Acceptance tests:
  - A player can ignore all of it and still finish the story.
  - A business caps its payout.
  - A random event does not teleport under a hood.

## 8.18 Phase 17: Audio, cinematics, polish pass

- Intent: Stems, radio ads, skip-safe scenes, UI pass, colorblind, large text, reduced flash, aim assist levels, a photo mode export.
- Work items:
  - Subtitle all VO.
  - A pass on fail sentences.
- Acceptance tests:
  - Every setting in Section 10 exists and does something.
  - A skipped scene still sets flags.
  - A colorblind palette is playable in a wanted chase.

## 8.19 Phase 18: QA, performance, ship

- Intent: The Section 9 checklist, a mid and low preset, a known-issues list with only non-blockers, a legal pass on names and music placeholders.
- Work items:
  - Regression of Act 1 and the two poster heists.
  - A long soak in free roam (an hour) for leaks and directors.
  - A save migration test.
- Acceptance tests:
  - No critical from Section 9 remains.
  - A documented machine holds the mid preset target in the city at dusk in rain, within a tunable percent.
  - The boot disclaimer and original-name audit are done.

## 8.21 Suggested Content Order After Systems Exist

Missions: 1, 2, 3, 5 (social stealth), 11 (impound, also a system), 12 (Reach), 16 (island raid), 18 (club), then fill Act 1, then Rain on Goldpoint as an Act 2 north star, then a poster heist in Act 3, then endings.
World: Cartagena slice, dock, Loop connector, beach sliver, Ridge town, a Keys dock, a mangrove channel, then fill.
Radio and jokes can lag a phase as long as a bed exists.

---

# 9. Bug-Fixing, Glitches, and QA

## 9.1 How to Fix Bugs (For the Collaborating AI and the Developer)

Reproduce first: where, who, wanted level, weather, time, mission, seed if any, a short capture if possible.
Fix the smallest responsible module. Do not rewrite the vehicle system to patch a UI typo.
Add a regression: a debug command, a test, or a checklist item in KNOWN_ISSUES moved to Fixed with a date.
If a bug is a data typo, fix the data and also any default that allowed a silent fail.
If a bug is a one-frame input eat, treat it as a blocker for the controller, not as polish.
If a bug is an exploit the player might enjoy (a funny launch), decide: keep as a documented toy, or fix if it breaks missions or lets you leave the map with the story package.
Never 'fix' a player's unique story car by deleting it.
When the developer reports a glitch in their build, ask for the phase, the platform, and the last log line, then fix, then tell them what to retest.

## 9.2 Blocker Categories (Must Not Ship)

- Soft locks: no way out of an interior, a mission that cannot be failed or completed, a partner stuck in a door forever, a tide path with no checkpoint and a drown loop.
- Saves: a save that cannot load, a load that rolls back a week of play, a unique item eat, a lost-safehouse that also deletes a different house's stash.
- Input: a stuck sprint, a camera that cannot be recovered, a remap that forgets itself, a vehicle you cannot exit.
- Progression: a required flag that cannot be set, a cut scene that must be watched but is skip-broken and also unskippable, a Hale path that dead-ends Act 4.
- Safety: any path that targets a child, a crash that corrupts a drive, a flash that ignores the reduced-flash setting, a volume that ignores the mute.
- Legal: a leftover real-world trademark, a copyrighted track in the ship build, a name that was supposed to stay original and did not.
- Wanted: an inescapable layer, a search that teleports into a hide every time, a wrong agency as the only spawner (city cops as the only AI in Ridge).
- Physics: moon launches as a common highway event, a car explosion from a grocery-bag bump, a boat that falls through the bay.

## 9.3 Common Open-World Glitches to Test (And How They Should Behave)

These are known family issues in living-world action games. GOLD TIDE should treat them as a checklist, not as a personality.
Shared rule for every glitch below: if it can soft-lock, eat a unique, or corrupt a save, severity is high in a ship candidate; otherwise medium. Classify it in the issue log, and do not argue with a player who lost a car. Test each at least once per relevant phase and again in Phase 18.

### 9.3.1 Floating pedestrians or sitting in mid-air

- Expected correct behavior or fix: Navmesh and seat links. If a seat is missing, they should stand, not hover.

### 9.3.2 Traffic spawning in the player's hood

- Expected correct behavior or fix: Spawn behind or out of view, never in the camera or under a chassis.

### 9.3.3 Traffic stacking or launching

- Expected correct behavior or fix: A cap, a despawn behind, a no-stack rule at lights.

### 9.3.4 Wanted units looping a pole or a stair

- Expected correct behavior or fix: Path refresh, a 'give up and reroute' timer, fewer units of higher quality.

### 9.3.5 A helicopter in a warehouse or under a bridge forever

- Expected correct behavior or fix: A height and collision brain, a withdraw in tight geometry, a storm ground.

### 9.3.6 A partner blocking a door or a ladder

- Expected correct behavior or fix: A shrink or a teleport-aside after a second, an order to wait that actually works.

### 9.3.7 A partner taking a unique car and vanishing it

- Expected correct behavior or fix: Owned cars are tagged. AI may not steal the last story unique. A recover exists.

### 9.3.8 Falling through a world seam

- Expected correct behavior or fix: A failsafe underworld teleporter to last nav, a log, a fix the seam.

### 9.3.9 An interior you cannot leave

- Expected correct behavior or fix: Every interior has two exits if possible and a pause-menu unstuck that puts you at the door.

### 9.3.10 A mission trigger that rearms and duplicates loot

- Expected correct behavior or fix: On-complete flags, a once token, a test of replay versus first.

### 9.3.11 A mission that fails because a civilian sat on an extract point

- Expected correct behavior or fix: Extracts should shove or ignore idle peds, not require a murder.

### 9.3.12 A cutscene putting the player in a wall

- Expected correct behavior or fix: Spawn checks, a move-out, a skip-safe spawn.

### 9.3.13 A skipped cutscene not setting a flag

- Expected correct behavior or fix: Skip runs the same completion function as the last frame of the scene.

### 9.3.14 Time of day jumping the sun

- Expected correct behavior or fix: Transitions, no teleport unless a wait action was used.

### 9.3.15 Weather popping to storm in one frame

- Expected correct behavior or fix: Blend times in the asset.

### 9.3.16 A king tide leaving a car under the mesh

- Expected correct behavior or fix: A float, a stall, a recover, not a delete.

### 9.3.17 A sandbar collision remaining at high tide

- Expected correct behavior or fix: Collision and visual share the tide flag.

### 9.3.18 Fish or animals popping in a cluster in front of the camera

- Expected correct behavior or fix: Spawn out of view, caps, fade if you must.

### 9.3.19 A protected animal counted as a hunt trophy

- Expected correct behavior or fix: A hard filter in the hunting service, a QA case.

### 9.3.20 A shop selling a story key item or letting you drop the Ledger in a bin

- Expected correct behavior or fix: Quest tab, a confirm, or a no-drop.

### 9.3.21 Autosave during a fail state that bricks the mission

- Expected correct behavior or fix: Do not overwrite the only good slot mid-fail. Keep a pre-mission or pre-check slot.

### 9.3.22 Multiple autosaves that are all the same bad state

- Expected correct behavior or fix: Rotate and keep a last-good.

### 9.3.23 UI in the wrong language after a load, or a string key on screen

- Expected correct behavior or fix: Fallbacks, a test of every app screen.

### 9.3.24 A subtitle covering a critical interact prompt

- Expected correct behavior or fix: Layout, a setting, a move.

### 9.3.25 Aim assist snapping to a civilian in a crowd

- Expected correct behavior or fix: A priority and a setting, a 'do not snap to civilian' default.

### 9.3.26 Exploding propane as a chain that deletes a district

- Expected correct behavior or fix: Radius caps, a once, no district-deletion.

### 9.3.27 A hydrant or a fire hydrant spray that never ends and kills the frame rate

- Expected correct behavior or fix: A timeout, a budget.

### 9.3.28 Radio continuing into a cinematic at full fight volume

- Expected correct behavior or fix: Buses, a duck, a restore after skip.

### 9.3.29 A wanted radio interrupt that never ends after you went clean

- Expected correct behavior or fix: An end hook on decay to zero.

### 9.3.30 GPS sending you into the water or the wrong way up a one-way forever

- Expected correct behavior or fix: A rebuild, a pedestrian flag, a 'recalculate' the player can hit.

### 9.3.31 Fast travel while wanted or mid-mission if the design forbade it

- Expected correct behavior or fix: A clear refuse, not a half-teleport and a fail.

### 9.3.32 Clothing tags not updating, so a formal mission cannot start

- Expected correct behavior or fix: A check, a loan outfit, a clear message.

### 9.3.33 A dress-code check that fails because of a hidden foam hat in a bag

- Expected correct behavior or fix: Only worn tags count, and the UI shows why you failed.

### 9.3.34 Photo mode leaving the world paused in a chase after exit, or unpausing a mission fail timer unfairly against the setting

- Expected correct behavior or fix: A restore of the exact pause policy.

### 9.3.35 A crane or a wheel you can climb in a mission but not in free roam with no message

- Expected correct behavior or fix: A consistent climb policy, a message if mission-only.

### 9.3.36 Bridge opening and leaving you in a forever fall

- Expected correct behavior or fix: A collider, a failsafe, a warning horn.

### 9.3.37 Span closure with no ferry and no message, a stuck car in a wall of cones

- Expected correct behavior or fix: A message, a reroute, a wait option.

### 9.3.38 AI driving through a closed Span or a parade as if it were air

- Expected correct behavior or fix: Closures apply to traffic too, or the closure is cosmetic and then it should not exist as a player block.

### 9.3.39 A forklift or a cart that, once exited, cannot be used again

- Expected correct behavior or fix: A persistent interact, a despawn rule that is fair.

### 9.3.40 Aircraft that cannot land because the runway mesh has no friction or a collider hole

- Expected correct behavior or fix: A landing test at Paloma and SOL GA every build that touches flight.

### 9.3.41 A boat left on a dock that teleports to the bay origin on load

- Expected correct behavior or fix: A dock snap, a save of transform, a recover.

### 9.3.42 Impound crushing a unique story car with no mail and no recover

- Expected correct behavior or fix: A protected unique flag, a letter, a recover mission or a fee.

### 9.3.43 Business payouts that go infinite if you sleep fifty times

- Expected correct behavior or fix: A cap, a test.

### 9.3.44 Bloom posting a story-secret photo with no warning when a mission asked for silence

- Expected correct behavior or fix: A confirm, a flag, a line from a partner.

### 9.3.45 Co-op stretch: a half-network that desyncs money

- Expected correct behavior or fix: Do not ship networking in v1. Single-player only. A couch or online co-op is a later project, not a half feature.

### 9.3.46 A debug menu left in the player build

- Expected correct behavior or fix: A gate, a QA pass on a clean player package.

### 9.3.47 A placeholder track that is a copyrighted song used as a 'temp' and then shipped

- Expected correct behavior or fix: A legal listen, a filename audit, a mute if unsure.

### 9.3.48 A name slip (a trademark from another game) in a line or a folder

- Expected correct behavior or fix: A search pass, a rename, a shame and a fix, not a ship.

## 9.4 QA Test Cases

Testers (or the solo in a different hour) should run these and tick them. A case is not a novel; it is a pass/fail with a note.
Shared rule for every test case: use a clean or documented save, and if a flag must be forced, use the QA build, not a ship build. Pass means the expect is met, no crash, no unique eaten, and a log if a warning is expected. On fail, note the phase, seed, time, weather, and a capture if possible, and file it in KNOWN_ISSUES with a severity. If the case was a fix, add it to the Fixed list with a date and re-run once more before ship.

### 9.4.1 Test case

- Procedure and expect: New game: Camila wakes, can look, move, open the phone, and pause.

### 9.4.2 Test case

- Procedure and expect: Mission 1 can be completed without firing a gun.

### 9.4.3 Test case

- Procedure and expect: Mission 1 can be failed by abandoning the envelope, and a retry works.

### 9.4.4 Test case

- Procedure and expect: Mission 2 can be finished in at least second place, and last place fails as designed.

### 9.4.5 Test case

- Procedure and expect: Mission 3 can be completed and both leads are playable after.

### 9.4.6 Test case

- Procedure and expect: A partner can be ordered to wait and does not follow anyway after ten seconds.

### 9.4.7 Test case

- Procedure and expect: A partner can be revived after a down in free roam.

### 9.4.8 Test case

- Procedure and expect: Low trust (if forced in debug) changes a line or an order delay; it does not crash.

### 9.4.9 Test case

- Procedure and expect: Public Face can be completed without a gun and without killing the intern (hard fail if you do).

### 9.4.10 Test case

- Procedure and expect: Hospital Corners fails if you open fire in the ER, and the fail sentence is clear.

### 9.4.11 Test case

- Procedure and expect: Stay on River Street fails if you fire on unarmed city workers.

### 9.4.12 Test case

- Procedure and expect: A quiet plan can complete the Unfinished Queen with two of three objectives.

### 9.4.13 Test case

- Procedure and expect: Rain on Goldpoint removes the lost safehouse as a spawn and does not delete a different house's stash.

### 9.4.14 Test case

- Procedure and expect: What the Tide Keeps can be completed in at least two postures (test Hale and Burn, plus one other if time).

### 9.4.15 Test case

- Procedure and expect: Credits can be skipped on a second view without a black-screen trap.

### 9.4.16 Test case

- Procedure and expect: Post-game free roam loads and a side activity still works.

### 9.4.17 Test case

- Procedure and expect: A dead-or-alive flag for Inez, if forced dead in debug after her last required moment, does not soft-lock Act 4 (or cannot be forced if she is required — document which).

### 9.4.18 Test case

- Procedure and expect: Victor cannot be killed in The Calendar (or a debug attempt is blocked or rerouted as designed).

### 9.4.19 Test case

- Procedure and expect: Children are not targetable and not used in a fail or a success condition. A test in Lot C and a plaza.

### 9.4.20 Test case

- Procedure and expect: Dogs and paloma deer and manatees are protected as designed. A test of a penalty, not of a trophy.

### 9.4.21 Test case

- Procedure and expect: Professor Bite cannot be a hunt trophy.

### 9.4.22 Test case

- Procedure and expect: Tía's bakery cannot be robbed as a standard store, or the trust cost is extreme and obvious.

### 9.4.23 Test case

- Procedure and expect: Wanted in Little Cartagena at layer 2 can be escaped without a restart.

### 9.4.24 Test case

- Procedure and expect: Wanted in Ridge at layer 2 spawns sheriff, not only CBPD.

### 9.4.25 Test case

- Procedure and expect: Wanted on the Loop at a high layer includes troopers.

### 9.4.26 Test case

- Procedure and expect: Wanted on the water includes Coastal Service, not a walking cop on the waves.

### 9.4.27 Test case

- Procedure and expect: A storm grounds a wanted helicopter, and a radio or a HUD note can explain it.

### 9.4.28 Test case

- Procedure and expect: A search zone does not teleport into a closed garage every five seconds.

### 9.4.29 Test case

- Procedure and expect: A traffic stop can be completed without a shot and without a stuck conversation.

### 9.4.30 Test case

- Procedure and expect: A 10-minute drive on the Loop in traffic has no hood-spawn and no moon launch as a common event.

### 9.4.31 Test case

- Procedure and expect: A rain drive on a muscle car is slippery and still controllable, not ice with no tell.

### 9.4.32 Test case

- Procedure and expect: A sandbar path exists at low tide and is gone at high tide, including collision.

### 9.4.33 Test case

- Procedure and expect: A seawall swim has a ladder within a fair distance in the core and the beach.

### 9.4.34 Test case

- Procedure and expect: A king-tide street can be boated or waded as designed, and a stalled car can be left and found later or recovered.

### 9.4.35 Test case

- Procedure and expect: The Ferrer Bridge opening does not delete the player's car into a void.

### 9.4.36 Test case

- Procedure and expect: The Span closure offers a message and a ferry or a wait, not a silent wall.

### 9.4.37 Test case

- Procedure and expect: A unique story car, if wrecked, has a recover path even without insurance, with a cost or a scold.

### 9.4.38 Test case

- Procedure and expect: Impound can be paid. Impound can be stolen from. A crusher warning exists for a long-abandoned car, and uniques are protected.

### 9.4.39 Test case

- Procedure and expect: A purchased property still has a bed and a car after a save/load.

### 9.4.40 Test case

- Procedure and expect: A shop closed at 3 a.m. says so and names an open hour.

### 9.4.41 Test case

- Procedure and expect: A dress-code mission names the missing tag in the UI.

### 9.4.42 Test case

- Procedure and expect: A formal outfit can be stored and found again.

### 9.4.43 Test case

- Procedure and expect: A Ledger key item cannot be sold to a pawn by a single click.

### 9.4.44 Test case

- Procedure and expect: A go-bag in the raid mission can actually hold the items the brief says it can.

### 9.4.45 Test case

- Procedure and expect: A business payout caps if the player sleeps many times.

### 9.4.46 Test case

- Procedure and expect: A fishing tournament can be entered, finished, and left.

### 9.4.47 Test case

- Procedure and expect: A hunting license blocks a legal hunt if missing, with a clear shop pointer. The photo path works without a gun.

### 9.4.48 Test case

- Procedure and expect: A Night Line race is not shown as open at noon if it is a night-only event.

### 9.4.49 Test case

- Procedure and expect: A stunt jump stamps once and does not stamp a bus as a landing zone success if the design forbade it.

### 9.4.50 Test case

- Procedure and expect: Photo mode can hide the HUD and exit without a stuck pause in free roam.

### 9.4.51 Test case

- Procedure and expect: A postcard at a recommended hour can gold, and at a wrong hour can still accept a lesser stamp if that is the rule, documented in the app.

### 9.4.52 Test case

- Procedure and expect: Bloom warns if a post would expose a face during a silence request.

### 9.4.53 Test case

- Procedure and expect: Radio station memory works after exiting a vehicle and entering another, according to the setting.

### 9.4.54 Test case

- Procedure and expect: A wanted interrupt on the radio ends when you are clean.

### 9.4.55 Test case

- Procedure and expect: A cinematic skip in Public Face or Denial Day still sets the required flags (debug the flags after a skip).

### 9.4.56 Test case

- Procedure and expect: Subtitles can be enlarged and still leave a gun and a prompt visible, or the layout adjusts.

### 9.4.57 Test case

- Procedure and expect: Colorblind palette: a wanted pip and a map route are still readable (a second person or a simulation test).

### 9.4.58 Test case

- Procedure and expect: Reduced flash: a flashbang or a lightning flash is actually reduced.

### 9.4.59 Test case

- Procedure and expect: Aim assist off is truly off. Aim assist strong does not snap to civilians in a dense plaza as the default behavior.

### 9.4.60 Test case

- Procedure and expect: Remapping fire and interact away from each other works and survives a restart.

### 9.4.61 Test case

- Procedure and expect: A gamepad and a keyboard can complete mission 1 independently.

### 9.4.62 Test case

- Procedure and expect: Unstuck from a known test hole returns you to a navmesh, not into a later hole.

### 9.4.63 Test case

- Procedure and expect: Falling under the map in a test gap respawns or unsucks, and logs.

### 9.4.64 Test case

- Procedure and expect: An interior test (bakery, club, a mansion) has a working exit and a pause unstuck at the door.

### 9.4.65 Test case

- Procedure and expect: A save in a chase loads a documented heat, not a brick, and not a silent clean unless the tooltip promised a clean.

### 9.4.66 Test case

- Procedure and expect: Three manual slots plus an autosave can be used without overwriting the only good slot mid-fail.

### 9.4.67 Test case

- Procedure and expect: A new data field added in a test still loads an old save with a default.

### 9.4.68 Test case

- Procedure and expect: Fast travel is refused when wanted, with a sentence, not a half teleport.

### 9.4.69 Test case

- Procedure and expect: Metro ride works between two stations and does not trap the player in a loop.

### 9.4.70 Test case

- Procedure and expect: A ferry works in fair weather and explains itself in a storm.

### 9.4.71 Test case

- Procedure and expect: Flight: a Paloma landing in a side wind is possible for a patient player. A crash at the Keys does not delete a unique on-foot inventory.

### 9.4.72 Test case

- Procedure and expect: A refinery no-gun zone clearly warns, and a shot is a serious event, not a shrug.

### 9.4.73 Test case

- Procedure and expect: A club or a museum does not treat a full massacre as a stealth success.

### 9.4.74 Test case

- Procedure and expect: A bounty pays more alive than dead, and a surrender works with a taser or a word when designed.

### 9.4.75 Test case

- Procedure and expect: A taxi passenger can be delivered, and robbing them is possible and costly, not a tip farm.

### 9.4.76 Test case

- Procedure and expect: A calendar protest cannot be 'won' by firing into it; the game fails or condemns as designed.

### 9.4.77 Test case

- Procedure and expect: A hurricane-memorial space has no stunt-jump tick on the memorial itself.

### 9.4.78 Test case

- Procedure and expect: Localization: a fake second language or a long-string test does not explode the HUD (if you only have English, still test long strings).

### 9.4.79 Test case

- Procedure and expect: Performance soak: one hour of free roam in the core at dusk in rain on the mid preset, no leak to unplayable, no director explosion of events.

### 9.4.80 Test case

- Procedure and expect: A debug menu is absent in the player package.

### 9.4.81 Test case

- Procedure and expect: A legal name search on the ship build finds no disallowed trademarks or leftover temp track titles that belong to someone else.

### 9.4.82 Test case

- Procedure and expect: The boot disclaimer is visible.

### 9.4.83 Test case

- Procedure and expect: New Game Plus, if present, does not carry story keys that break a first conversation, unless a documented toy mode is on.

### 9.4.84 Test case

- Procedure and expect: An epilogue mission can be refused or delayed; credits already happened and do not hook the player in a loop.

### 9.4.85 Test case

- Procedure and expect: A mid-credits sting, if flagged, plays once and can be skipped on a later load.

## 9.5 Soak, Stress, and Edge

Drive the long diagonal at night in rain. Boat the labyrinth in fog. Fly Paloma in wind. Walk High Steps with a partner and a wanted layer 1. Sleep 14 in-world days and see if the calendar and businesses still make sense.
Start every story mission from odd hours, odd weather, and with a wanted layer 0 and a leftover layer 1 to see if the brief handles it (a refuse, a wait, or a stealth entry).
Die in water, in a car, in a clinic already, and in a mission checkpoint, and confirm the rules in Section 6.
Hold a conversation and a phone and a wanted interrupt at once; the UI should remain usable.

---

# 10. Polish, Accessibility, and Settings

## 10.1 Polish Pillars

A first ten minutes with no hitch, a bakery that feels like a place, a car that feels like a car, a fail sentence that is honest, and a dusk that makes someone take a screenshot.
Polish is not a week of bloom (the effect) only. It is exits, signs, a seagull, a door that is locked and looks locked, a radio ad that names a shop you can actually visit, a partner who does not stand in a doorway.
A last pass should walk every district at noon and at 2 a.m. and fix the loudest empty or the loudest ugly.
Cinematics should match the lighting of the hour they claim.
UI should look like one game. No leftover debug font in a ship pause menu.
Every unique character who can die has a line and a board update, not a silence.
The last shot of the campaign has air in it. Do not smash-cut a logo over a word a lead just said.

## 10.2 Accessibility

Full input remapping, including a warning if two critical actions share a key.
Toggle sprint, toggle walk, toggle crouch, a hold-to-talk option.
Aim assist: off, casual, standard, strong. A separate camera assist. A target highlight that can be off.
A story-assist or a generous-checkpoint option that does not have to disable all challenge folders; a 'pure' folder can be marked if needed.
Timing minigames (fish, golf, karaoke, dance, tiles): an assist or an auto-complete for the skill part, still awarding a participation, and a honest 'assisted' stamp if a competitive board exists.
Subtitles: on by default, size, background, speaker colors that are not the only red-green, a caption of important barks and of sirens as optional 'sound captions'.
Colorblind palettes: at least protan, deutan, tritan, and a high-contrast UI.
Large text and a UI scale.
Reduced camera shake, reduced motion blur, reduced film grain, a reduced-flash (lightning, flashbangs, strobe clubs).
A flicker-reduction for a club interior.
Single-stick or auto-move is not required, but a 'less 3D nausea' camera (wider, less bob, a true horizon lock) should exist.
A screen narrator or a text-to-speech for menus if the platform offers it; at least a consistent focus order in menus for a screen reader later.
Do not require a chromatic-only puzzle. If a wire is 'the red one', also name it or stripe it.
A dyslexia-friendly font option if you can ship one you have a license for.
Difficulty: a simple combat and wanted slider is enough, plus the assists above. Do not hide the story behind a hard wanted default.
A pause in single-player always exists. A 'do not pause the world' option exists for people who want it, default off.

## 10.3 Settings List

Shared rules for every settings group: every item must do a real thing — do not ship a grayed 'coming soon' in v1 if you can hide it instead; defaults should be kind (subtitles on, a modest assist, reduced-flash available, mid graphics if the machine is unknown, a first-run detect if you can); a change persists in the config, not only in a save slot, unless it is a story-assist the player wants per-slot, in which case say so.

### 10.3.1 Gameplay settings

- Include: Invert look X/Y, look sensitivity (separate mouse and stick, separate foot and vehicle), aim assist, camera assist, vibration, sprint/walk/crouch toggles, cover toggle, weapon-wheel hold or toggle, auto-reload, a casual auto-brake in traffic as an option, a passenger seat-belt joke that does nothing but can be on.

### 10.3.2 Gameplay settings

- Include: Wanted difficulty, combat difficulty, partner lethality, friendly fire, a 'civilians flee more / less' only if you must, default leave it.

### 10.3.3 Gameplay settings

- Include: Language, subtitles, subtitle size, speaker tags, sound captions, UI scale, large text, font option, colorblind palette, high contrast, HUD element toggles (minimap, compass-only, cash, weapon, wanted, objectives), speedometer, retical style.

### 10.3.4 Gameplay settings

- Include: Photo mode pauses free roam (on by default), photo mode in missions (off by default), bloom (the app) notifications, all notifications, GPS voice, radio in interiors, partner chatter frequency.

### 10.3.5 Gameplay settings

- Include: Story-assist checkpoints, skip cinematics on first view, reduced violence / reduced gore, a 'hide blood' , a 'no torture exists' that is already a design rule, a content note at boot.

### 10.3.6 Gameplay settings

- Include: Fuel simulation (off / simple / on), stamina (soft / off / harder in heat), mosquito tax (on/off), times of day length (24/48/96 minutes per day), wait-at-bench allowed.

### 10.3.7 Audio settings

- Include: Master, music, radio, SFX, voice, ambient, a mute-all, a night-safe limiter, a car-interior duck, a 'radio only, less score' option.

### 10.3.8 Graphics settings

- Include: Preset low/mid/high/custom, resolution, window, vsync, frame cap, quality of shadows, reflections, crowds, traffic, weather particles, wetness, foliage, LOD bias, motion blur, film grain, chromatic (off default), depth of field, camera shake scale, reduced flash, brightness, contrast, FOV on foot and in car, a horizon lock.

### 10.3.9 Graphics settings

- Include: A mid preset that is the documented target, a low that stays readable in rain at dusk, a high that does not break the lighting design.

### 10.3.10 Controls settings

- Include: The full remap, gamepad or keyboard profiles, a reset, a stick deadzone, a trigger deadzone, a hold time for interact, a swap of confirm/cancel if a region expects it.

### 10.3.11 Accessibility shortcut settings

- Include: A first-boot card that asks: subtitles, colorblind, reduced flash, aim assist, and a 'configure later' that is easy to find again in pause.

### 10.3.12 Privacy in a single-player game settings

- Include: No always-on account. If a photo export writes to disk, say where. Do not upload without an explicit later feature and a consent that v1 does not need.

## 10.4 First-Run and Boot

A modest logo, a fictional disclaimer, a content rating note, a first-run accessibility card, a new game / load / settings / credits / quit.
A continue sits on the last slot. A new game warns if it will not overwrite without a confirm.
Do not start a new game with a five-minute unskippable logo chain. One short is enough.

## 10.5 Legal and Originality Pass

Before ship, search the project for accidental real-world trademarks, real music titles, and any names this document forbade from other games.
Keep Solara, Citrine Bay, GOLD TIDE, Camila Ortega, Wade Harlan, Aurelia Holdings, Palladium Ward, Bright Mangrove, and the rest of this bible. Do not 'clarify' them into someone else's property.
Placeholder audio is not a license. Replace or mute.
A credits list of tools, engine, fonts you have licenses for, and people. No fake 'thanks to a publisher you are not with'.

## 10.6 How to Use This Document with Claude (Recap)

Do not paste all 10,000 lines into a single request and ask for the whole game. Paste the opening, the vision, and the current phase. Then paste the relevant catalogs and the mission you are on.
Ask for one phase at a time, files with paths, a run note, and a test list.
When something is a glitch, report it with the phase and the facts, and ask for a small fix and a regression.
When you finish a phase, tick the acceptance tests in Section 8 and move on.
If you must cut scope, cut in this order: epilogue length, late sports, a stock ticker, some tokens, a second golf course. Do not cut the partnership, the controller, the save, the wanted escape, or Stay on River Street.
Default engine, if unset: Godot 4.x. If you already work in Unity, stay. If you already work in Unreal, stay, and keep the systems modular.
Build a test yard first. Then a street. Then a mission. Then a state.
The game is GOLD TIDE, an original open-world crime story in the fictional state of Solara. Make it specific, make it fair, and make it finishable.

---

# Appendix A — Stable ID Index

Use these IDs in data files, flags, and conversation with the developer. Do not rename an ID after it has shipped in a save.
Display names can be localized; IDs cannot.

## A.1 Story Missions

- `mission.act1.01_guava_and_debt` — Act 1 #1: Guava and Debt (lead: Camila)
- `mission.act1.02_heat_on_the_quarter_mile` — Act 1 #2: Heat on the Quarter Mile (lead: Wade)
- `mission.act1.03_the_handoff` — Act 1 #3: The Handoff (lead: Camila then Wade (scripted meet))
- `mission.act1.04_two_keys_one_lock` — Act 1 #4: Two Keys, One Lock (lead: Player choice of lead)
- `mission.act1.05_public_face` — Act 1 #5: Public Face (lead: Camila preferred)
- `mission.act1.06_rookers_errand` — Act 1 #6: Rooker's Errand (lead: Wade)
- `mission.act1.07_night_market_ears` — Act 1 #7: Night Market Ears (lead: Camila)
- `mission.act1.08_friday_lights` — Act 1 #8: Friday Lights (lead: Wade preferred)
- `mission.act1.09_span_run` — Act 1 #9: Span Run (lead: Either, driving-focused)
- `mission.act1.10_bright_green` — Act 1 #10: Bright Green (lead: Camila)
- `mission.act1.11_impound_gospel` — Act 1 #11: Impound Gospel (lead: Wade)
- `mission.act1.12_boardwalk_ghosts` — Act 1 #12: Boardwalk Ghosts (lead: Camila)
- `mission.act1.13_pine_flat_reunion` — Act 1 #13: Pine Flat Reunion (lead: Wade)
- `mission.act1.14_ledger_page_two` — Act 1 #14: Page Two (lead: Either)
- `mission.act1.15_the_lawyer_who_smiles` — Act 1 #15: The Lawyer Who Smiles (lead: Camila or a split)
- `mission.act1.16_cinder_spit` — Act 1 #16: Cinder Spit (lead: Either, boat-capable)
- `mission.act1.17_hospital_corners` — Act 1 #17: Hospital Corners (lead: Camila)
- `mission.act1.18_july_is_a_month` — Act 1 #18: July Is a Month (lead: Both, switch allowed)
- `mission.act2.01_cold_leftovers` — Act 2 #1: Cold Leftovers (lead: Both)
- `mission.act2.02_lamego` — Act 2 #2: Barge 12-Lamego (lead: Either)
- `mission.act2.03_voss_at_the_range` — Act 2 #3: Voss at the Range (lead: Wade preferred)
- `mission.act2.04_rooker_comes_due` — Act 2 #4: Rooker Comes Due (lead: Wade)
- `mission.act2.05_paige_unplugged` — Act 2 #5: Paige Unplugged (lead: Camila)
- `mission.act2.06_unit_214` — Act 2 #6: Unit 214 (lead: Either)
- `mission.act2.07_survey_stakes` — Act 2 #7: Survey Stakes (lead: Camila or split)
- `mission.act2.08_whitcomb_after_hours` — Act 2 #8: After Hours (lead: Either)
- `mission.act2.09_sun6_live` — Act 2 #9: SUN-6 Live (lead: Camila preferred)
- `mission.act2.10_isla_fuego_night` — Act 2 #10: Fuego Night (lead: Both)
- `mission.act2.11_hester_downtown` — Act 2 #11: Numbers on Ledger Boulevard (lead: Camila or Inez fielded for the first time)
- `mission.act2.12_flare_row_tour` — Act 2 #12: A Very Safe Tour (lead: Wade preferred)
- `mission.act2.13_brother_is_a_word` — Act 2 #13: Brother Is a Word (lead: Camila)
- `mission.act2.14_saltflat_visitor` — Act 2 #14: Visitor Hours (lead: Wade or split)
- `mission.act2.15_the_planner` — Act 2 #15: The Planner's Garden (lead: Either, stealth-first)
- `mission.act2.16_hook_and_line` — Act 2 #16: Hook and Line (lead: Either, sea)
- `mission.act2.17_auction_week` — Act 2 #17: Auction Week (lead: Both, planning heavy)
- `mission.act2.18_rain_on_goldpoint` — Act 2 #18: Rain on Goldpoint (lead: Both, switch often)
- `mission.act3.01_bait_mile_morning` — Act 3 #1: Bait Mile Morning (lead: Both)
- `mission.act3.02_citrus_veil` — Act 3 #2: Citrus Veil (lead: Either, quiet)
- `mission.act3.03_ceo_calendar` — Act 3 #3: The Calendar (lead: Camila social or split)
- `mission.act3.04_driver_pattern` — Act 3 #4: Driver Pattern (lead: Wade)
- `mission.act3.05_palladium_hat` — Act 3 #5: Company Hat (lead: Either)
- `mission.act3.06_drone_policy` — Act 3 #6: Low Ceiling (lead: Camila or Inez-assisted)
- `mission.act3.07_hester_counterparty` — Act 3 #7: Counterparty (lead: Either)
- `mission.act3.08_unfinished_queen` — Act 3 #8: The Unfinished Queen (lead: Both)
- `mission.act3.09_bid_list` — Act 3 #9: Names in the Hold (lead: Camila and Inez)
- `mission.act3.10_river_street_stay` — Act 3 #10: Stay on River Street (lead: Camila)
- `mission.act3.11_commissioner` — Act 3 #11: The Commissioner (lead: Either)
- `mission.act3.12_airport_night` — Act 3 #12: SOL After Hours (lead: Both)
- `mission.act3.13_victor_weekend` — Act 3 #13: Weekend at Heron Cay (lead: Both)
- `mission.act3.14_good_copy_bad_copy` — Act 3 #14: Good Copy, Bad Copy (lead: Inez-led, player defends)
- `mission.act3.15_public_packet` — Act 3 #15: The Packet Goes Out (lead: Camila or a split)
- `mission.act3.16_denial_day` — Act 3 #16: Denial Day (lead: Both)
- `mission.act4.01_ashes_and_lists` — Act 4 #1: Ashes and Lists (lead: Both)
- `mission.act4.02_last_backup` — Act 4 #2: The Last Backup (lead: Either)
- `mission.act4.03_voss_choice` — Act 4 #3: Professional Courtesy (lead: Either, talk-capable)
- `mission.act4.04_hester_liquidity` — Act 4 #4: Liquidity Event (lead: Either, white-collar plus a chase)
- `mission.act4.05_july_invoice` — Act 4 #5: The Invoice (lead: Either)
- `mission.act4.06_mateo_promise` — Act 4 #6: The Promise (lead: Camila)
- `mission.act4.07_wade_track` — Act 4 #7: Clean Line (lead: Wade)
- `mission.act4.08_hale_door` — Act 4 #8: The Front Door (lead: Either or both)
- `mission.act4.09_lang_house` — Act 4 #9: A House on the Ridge, a House on the Water (lead: Both)
- `mission.act4.10_last_chase` — Act 4 #10: Last Chase (lead: The better driver, switch allowed)
- `mission.act4.11_what_the_tide_keeps` — Act 4 #11: What the Tide Keeps (lead: Both)
- `mission.act4.12_credits_and_keys` — Act 4 #12: Keys in the Bowl (lead: Player-driven)
- `mission.ep.01_priya_book` — Epilogue #1: On the Record (lead: Camila or either)
- `mission.ep.02_samir_stakes` — Epilogue #2: Stakes in the Mud (lead: Either)
- `mission.ep.03_shop_keys` — Epilogue #3: Open Sign (lead: Wade or both)
- `mission.ep.04_invoice_two` — Epilogue #4: Invoice Two (lead: Either)

## A.2 Regions and Districts

- `region.citrine_core` — Region: Citrine Bay Core (Palmetto County)
- `region.amber_shore` — Region: Amber Shore and the Beach Cities (Palmetto County)
- `region.iron_dock` — Region: Iron Dock and Port Solara (Palmetto County)
- `region.little_cartagena` — Region: Little Cartagena and the River Wards (Palmetto County)
- `region.north_palisades` — Region: North Palisades (Palmetto County)
- `region.white_heron` — Region: White Heron and the Inland Suburbs (Palmetto County)
- `region.heatridge` — Region: Heatridge and Ridge County (Ridge County)
- `region.mangrove` — Region: Mangrove Reach (Gulfveil County)
- `region.saffron_keys` — Region: The Saffron Keys (Keyward County)
- `region.gulfveil` — Region: Gulfveil Service Coast (Gulfveil County)
- `region.lantern_row` — Region: Lantern Row and Midtown East (Palmetto County)
- `region.csu` — Region: Coral State University and Museum Mile (Palmetto County)

- `dist.old_mission` — District: Old Mission (parent `region.citrine_core`)
- `dist.downtown_ledger` — District: Ledger District (parent `region.citrine_core`)
- `dist.canal_wards` — District: The Canal Wards (parent `region.citrine_core`)
- `dist.mirage_strip` — District: Mirage Strip (parent `region.citrine_core`)
- `dist.brick_yard` — District: Brickyard (parent `region.citrine_core`)
- `dist.civic_park` — District: Ember Civic Park (parent `region.citrine_core`)
- `dist.south_rail` — District: Southrail (parent `region.citrine_core`)
- `dist.goldpoint` — District: Goldpoint (parent `region.citrine_core`)
- `dist.amber_pier` — District: Amber Pier (parent `region.amber_shore`)
- `dist.hotel_row` — District: Hotel Row (parent `region.amber_shore`)
- `dist.sandalwood` — District: Sandalwood Beach (parent `region.amber_shore`)
- `dist.north_amber` — District: North Amber (parent `region.amber_shore`)
- `dist.cove_rental` — District: Cove Rental Village (parent `region.amber_shore`)
- `dist.port_authority` — District: Port Authority Yard (parent `region.iron_dock`)
- `dist.fish_house` — District: Fishhouse Wharf (parent `region.iron_dock`)
- `dist.container_city` — District: Container City (parent `region.iron_dock`)
- `dist.drydock` — District: Drydock Number 4 (parent `region.iron_dock`)
- `dist.westyard` — District: Westyard (parent `region.iron_dock`)
- `dist.plaza_flamboyan` — District: Plaza Flamboyán (parent `region.little_cartagena`)
- `dist.river_street` — District: River Street (parent `region.little_cartagena`)
- `dist.high_steps` — District: The High Steps (parent `region.little_cartagena`)
- `dist.orange_yards` — District: Orange Yards (parent `region.little_cartagena`)
- `dist.palisades_drive` — District: Palisades Drive (parent `region.north_palisades`)
- `dist.orchid_gate` — District: Orchid Gate (parent `region.north_palisades`)
- `dist.private_cay` — District: Heron Private Cay (parent `region.north_palisades`)
- `dist.club_solara` — District: The Solara Club (parent `region.north_palisades`)
- `dist.heron_mall` — District: White Heron Galleria (parent `region.white_heron`)
- `dist.culdesac_grove` — District: Poinciana Grove (parent `region.white_heron`)
- `dist.bigbox_mile` — District: Big-Box Mile (parent `region.white_heron`)
- `dist.friday_lights` — District: Citrus Bowl / Friday Lights (parent `region.white_heron`)
- `dist.canal_suburb` — District: Heron Canals (parent `region.white_heron`)
- `dist.heatridge_town` — District: Heatridge Town (parent `region.heatridge`)
- `dist.pine_speedway` — District: Pine Flat Speedway (parent `region.heatridge`)
- `dist.cattle_line` — District: Cattle Line Road (parent `region.heatridge`)
- `dist.sinkhole_scrub` — District: Sinkhole Scrub (parent `region.heatridge`)
- `dist.ridge_prison` — District: Saltflat Reception Center (exterior + limited interior) (parent `region.heatridge`)
- `dist.chapel_cross` — District: Chapel Cross (parent `region.heatridge`)
- `dist.reach_visitor` — District: Reach Visitor Center (parent `region.mangrove`)
- `dist.stilt_town` — District: Cattail Stilt Town (parent `region.mangrove`)
- `dist.blackwater_labyrinth` — District: Blackwater Labyrinth (parent `region.mangrove`)
- `dist.hammock_camp` — District: Old Hammock Camp (parent `region.mangrove`)
- `dist.paloma_key` — District: Paloma Key (parent `region.saffron_keys`)
- `dist.conch_cottages` — District: Conch Cottages (parent `region.saffron_keys`)
- `dist.isla_fuego` — District: Isla Fuego (parent `region.saffron_keys`)
- `dist.navy_remnant` — District: Fort Saffron (decommissioned) (parent `region.saffron_keys`)
- `dist.outer_reef` — District: Outer Reef Anchorage (parent `region.saffron_keys`)
- `dist.flare_row` — District: Flare Row (parent `region.gulfveil`)
- `dist.bait_mile` — District: Bait Mile (parent `region.gulfveil`)
- `dist.crew_yard` — District: Crew Yard (parent `region.gulfveil`)
- `dist.lantern_spine` — District: Lantern Spine (parent `region.lantern_row`)
- `dist.midtown_east` — District: Midtown East (parent `region.lantern_row`)
- `dist.campus_green` — District: Campus Green (parent `region.csu`)
- `dist.museum_mile` — District: Museum Mile (parent `region.csu`)
- `dist.marina_college` — District: Coral Marine Yard (parent `region.csu`)

## A.3 Landmarks and Interiors

- `lm.exchange_clock` — Landmark: Solara Exchange Clock Tower
- `lm.ferrer_bridge` — Landmark: Ferrer Bridge
- `lm.aurelia_spire` — Landmark: Aurelia Spire
- `lm.band_shell` — Landmark: Ember Band Shell
- `lm.ferris` — Landmark: Amber Wheel
- `lm.lifeguard_hq` — Landmark: Tower One
- `lm.crane_row` — Landmark: The Four Sisters
- `lm.hull_4` — Landmark: The Unfinished Queen
- `lm.flamboyan_mural` — Landmark: The Storm Mural
- `lm.bakery_24` — Landmark: Panadería Rivas
- `lm.orchid_gates` — Landmark: The Orchid Gates
- `lm.overlook` — Landmark: Widow's Overlook
- `lm.water_tower` — Landmark: Heatridge Water Tower
- `lm.speedway_lights` — Landmark: Pine Flat Lights
- `lm.causeway` — Landmark: Reach Causeway
- `lm.lighthouse` — Landmark: Fuego Light
- `lm.span` — Landmark: Saffron Span
- `lm.flare` — Landmark: Stack Seven
- `lm.planetarium` — Landmark: Hollis Planetarium
- `lm.library` — Landmark: CSU Hark Library
- `lm.cathedral` — Landmark: Old Mission Cathedral
- `lm.metro_hub` — Landmark: Ledger Metro Hub
- `lm.fish_market` — Landmark: Dawn Auction House
- `lm.mall_atrium` — Landmark: Galleria Atrium
- `lm.stadium` — Landmark: Citrus Bowl
- `lm.prison_lights` — Landmark: Saltflat Floods
- `lm.visitor_tower` — Landmark: Reach Observation Tower
- `lm.airstrip` — Landmark: Paloma Airstrip
- `lm.charter_docks` — Landmark: Paloma Charter Row
- `lm.refinery_gate` — Landmark: Gulfveil Main Gate
- `lm.night_market` — Landmark: Lantern Night Market
- `lm.csu_fountain` — Landmark: Donor Fountain
- `lm.private_bridge` — Landmark: Heron Cay Bridge
- `lm.canal_lock` — Landmark: Ward Lock 2
- `lm.billboard_horse` — Landmark: The Golden Horse Billboard
- `lm.pawn_harlan` — Landmark: Square Deal Pawn
- `lm.radio_tower` — Landmark: Ridge Fire Tower / Pirate Mast
- `lm.sub_pen` — Landmark: Old Sub Pen
- `lm.sandbar` — Landmark: Low-Tide Road
- `lm.hog_heaven` — Landmark: Hog Heaven BBQ & Chapel
- `lm.ice_plant` — Landmark: Old Ice Plant
- `lm.tire_mountain` — Landmark: Westyard Tire Mountain
- `lm.domino_park` — Landmark: Official Unofficial Domino Park
- `lm.high_steps_shrine` — Landmark: Staircase Madonna
- `lm.orange_court` — Landmark: Orange Yards Court
- `lm.marina_mall` — Landmark: Goldpoint Marina Mall
- `lm.southrail_market` — Landmark: Arch Market
- `lm.canal_gondola` — Landmark: Canal Photo Boats
- `lm.deco_cinema` — Landmark: The Palmetto Rialto
- `lm.courthouse` — Landmark: Palmetto County Courthouse
- `lm.police_hq` — Landmark: CBPD Central
- `lm.sheriff_hq` — Landmark: Ridge County Sheriff
- `lm.trooper_post` — Landmark: Loop Trooper Station 4
- `lm.palladium_hq` — Landmark: Palladium Ward Headquarters
- `lm.aurelia_campus` — Landmark: Aurelia Holdings Campus
- `lm.supercenter` — Landmark: Sunloft Supercenter
- `lm.outfitters` — Landmark: Palmetto Outfitters
- `lm.hoa_club` — Landmark: Poinciana Clubhouse
- `lm.tailgate` — Landmark: Lot C
- `lm.sink_lookout` — Landmark: Devil's Punch Sink
- `lm.packing` — Landmark: Ridge Packing Co.
- `lm.visitor_boardwalk` — Landmark: Sawfish Boardwalk
- `lm.general_store` — Landmark: Cattail General
- `lm.research_shack` — Landmark: University Blind 3
- `lm.ferry` — Landmark: Paloma Ferry House
- `lm.roosters` — Landmark: The Rooster Mayor
- `lm.cg_pier` — Landmark: Coast Guard Pier
- `lm.smoked_fish` — Landmark: Lina's Smokehouse
- `lm.union_hall` — Landmark: Local 441 Hall
- `lm.helipads` — Landmark: Crew Pad North
- `lm.karaoke` — Landmark: Midnight Orchid Karaoke
- `lm.mahjong` — Landmark: Basement Tiles
- `lm.marine_tank` — Landmark: The Open Ocean Tank
- `lm.boathouse` — Landmark: CSU Boathouse
- `lm.hotel_royal` — Landmark: Hotel Ambrosia
- `lm.hotel_new` — Landmark: The Slick
- `lm.volleyball` — Landmark: Sandalwood Courts
- `lm.surf_break` — Landmark: North Amber Break
- `lm.timeshare` — Landmark: Forever Sun Preview Center
- `lm.golf` — Landmark: Palisades Links
- `lm.tennis` — Landmark: Club Courts
- `lm.metro_south` — Landmark: Southrail Station
- `lm.bus_depot` — Landmark: Palmetto Bus Depot
- `lm.airport` — Landmark: Solara International (SOL)
- `lm.airport_hotel` — Landmark: Runway Inn
- `lm.container_church` — Landmark: Stack Chapel
- `lm.ice_bar` — Landmark: The 6 A.M. Club
- `lm.fire_station` — Landmark: Station 12
- `lm.hospital` — Landmark: Our Lady of Tides Medical
- `lm.clinic_cartagena` — Landmark: Ward Clinic
- `lm.pawn_city` — Landmark: Bay Pawn & Jewelry
- `lm.radio_building` — Landmark: Wavehouse Studios
- `lm.tv_station` — Landmark: SUN-6 Studios
- `lm.cemetery` — Landmark: Old Mission Cemetery
- `lm.botanical` — Landmark: Solara Botanical
- `lm.zoo_small` — Landmark: Bay Critter Park
- `lm.observatory_small` — Landmark: Ridge Hobby Observatory
- `lm.junkyard` — Landmark: Harlan's Rest (not Wade's)
- `lm.impound` — Landmark: City Impound
- `lm.lagoon` — Landmark: Amber Lagoon
- `lm.pier_bait` — Landmark: End of the Pier Bait
- `lm.seawall` — Landmark: South Seawall Walk
- `lm.power_sub` — Landmark: Loop Substation West
- `lm.water_plant` — Landmark: Bay Treatment Plant
- `lm.dam_small` — Landmark: Ridge Control Weir
- `lm.drive_in` — Landmark: The Last Palms Drive-In
- `lm.flea` — Landmark: Pine Flat Swap
- `lm.border_joke` — Landmark: State Welcome Center

- `int.safehouse_cami_start` — Interior: Camila's Walk-up (Safehouse)
- `int.safehouse_wade_start` — Interior: Wade's Bay-and-a-Half (Safehouse)
- `int.safehouse_marina` — Interior: Marina Locker House (Purchasable safehouse)
- `int.safehouse_key` — Interior: Conch Cottage (Purchasable)
- `int.safehouse_stilt` — Interior: Stilt Hide (Earned safehouse)
- `int.safehouse_penthouse` — Interior: Goldpoint Palms 41A (Purchasable luxury)
- `int.safehouse_warehouse` — Interior: Brickyard Loft (Purchasable)
- `int.bakery_rivas` — Interior: Panadería Rivas Interior (Shop / story)
- `int.diner_ridge` — Interior: Circle Diner (Shop / story)
- `int.club_neon` — Interior: Club Cinder (Club)
- `int.hotel_ambrosia` — Interior: Hotel Ambrosia (Hotel)
- `int.mall` — Interior: White Heron Galleria (Mall)
- `int.museum_marine` — Interior: Solara Marine Museum (Museum)
- `int.museum_art` — Interior: Bay Art Museum (Museum)
- `int.planetarium` — Interior: Hollis Planetarium Interior (Unique)
- `int.library` — Interior: Hark Library (School)
- `int.courthouse` — Interior: County Courthouse (Civic)
- `int.police_hq` — Interior: CBPD Central Interior (Restricted)
- `int.sheriff` — Interior: Sheriff Station (Restricted)
- `int.prison` — Interior: Saltflat Reception (Restricted)
- `int.port_office` — Interior: Port Authority Offices (Restricted)
- `int.container_chop` — Interior: Stack Chop (Criminal business)
- `int.ship_hull` — Interior: Unfinished Queen Interiors (Set piece)
- `int.mansion_orchid` — Interior: Villa Orquídea (Residence)
- `int.mansion_cay` — Interior: Cay House Three (Residence)
- `int.club_solara` — Interior: Solara Clubhouse (Club)
- `int.aurelia_hq` — Interior: Aurelia Holdings Floors (Corporate)
- `int.palladium` — Interior: Palladium Ward HQ (Corporate security)
- `int.hospital` — Interior: Our Lady of Tides (Hospital)
- `int.clinic` — Interior: Ward Clinic (Clinic)
- `int.university_lab` — Interior: Marine Lab (Lab)
- `int.karaoke` — Interior: Midnight Orchid Rooms (Club)
- `int.mahjong` — Interior: Basement Tiles (Gambling)
- `int.refinery_control` — Interior: Gulfveil Control Room (Industrial)
- `int.speedway_pits` — Interior: Pine Flat Pits (Sports)
- `int.church_old` — Interior: Old Mission Cathedral Interior (Church)
- `int.church_container` — Interior: Stack Chapel Interior (Church)
- `int.radio` — Interior: Wavehouse (Media)
- `int.tv` — Interior: SUN-6 (Media)
- `int.supercenter` — Interior: Sunloft Supercenter (Retail)
- `int.outfitters` — Interior: Palmetto Outfitters (Retail)
- `int.pawn` — Interior: Square Deal / Bay Pawn (Retail)
- `int.garage_player` — Interior: Player Garages (Player)
- `int.barber` — Interior: Cuts and Current (Shop)
- `int.clothes` — Interior: Several original brands (see economy) (Shop)
- `int.bank` — Interior: First Palmetto & others (Bank)
- `int.metro` — Interior: Metro stations (Transit)
- `int.airport_terminal` — Interior: SOL Terminal (Transit)
- `int.hangar` — Interior: General Aviation Hangars (Aviation)
- `int.ferry_house` — Interior: Paloma Ferry House (Transit)
- `int.lighthouse` — Interior: Fuego Light Interior (Landmark)
- `int.visitor_center` — Interior: Reach Visitor Center (Park)
- `int.general_cattail` — Interior: Cattail General (Shop)
- `int.mansion_more` — Interior: Additional estates (procedural shells + 6 unique layouts) (Residence)
- `int.apartments` — Interior: Generic apartment shells (Residence)
- `int.offices` — Interior: Generic office shells (Office)
- `int.restaurants` — Interior: Sit-down interiors (Food)
- `int.auto_shop` — Interior: Legal garages and paint (Shop)
- `int.car_dealership` — Interior: Dealership floors (Shop)
- `int.boat_showroom` — Interior: Harbor Dealers (Shop)
- `int.gun_range` — Interior: Legal ranges (Range)
- `int.gym` — Interior: Two gyms and a boxing gym (Gym)
- `int.motel` — Interior: Bait Mile and Loop motels (Lodging)
- `int.warehouse` — Interior: Generic warehouses (Industrial)
- `int.school` — Interior: CSU interiors plus a high school exterior-heavy with a gym interior (School)
- `int.firehouse` — Interior: Station 12 (Civic)
- `int.impound_office` — Interior: Impound (Civic)
- `int.sub_pen` — Interior: Old Sub Pen (Military remnant)
- `int.bunker` — Interior: Battery Bunker (Military remnant)

## A.4 Weapons, Vehicles, Radio, Activities, Events

- `wpn.unarmed` — Weapon: Unarmed [Melee]
- `wpn.knife_fold` — Weapon: Folding Knife [Melee]
- `wpn.bat_wood` — Weapon: Pine Flat Bat [Melee]
- `wpn.bat_al` — Weapon: Harbor Alloy Bat [Melee]
- `wpn.machete` — Weapon: Reach Machete [Melee]
- `wpn.crowbar` — Weapon: Crowbar [Melee / tool]
- `wpn.wrench` — Weapon: Pit Wrench [Melee / tool]
- `wpn.taser` — Weapon: Civic Stun [Less-lethal]
- `wpn.pepper` — Weapon: Pepper Fog [Less-lethal]
- `wpn.zip` — Weapon: Zip Ties [Tool]
- `wpn.pistol_a` — Weapon: Valencia M9c [Pistol]
- `wpn.pistol_b` — Weapon: Duro Pocket .380 [Pistol]
- `wpn.pistol_c` — Weapon: Northstar Service .45 [Pistol]
- `wpn.pistol_d` — Weapon: Palmetto Hawk 10mm [Pistol]
- `wpn.pistol_revolver` — Weapon: Ridge Cat .357 [Revolver]
- `wpn.pistol_rev_big` — Weapon: Gulf .44 [Revolver]
- `wpn.pistol_auto` — Weapon: Mirage Machine Pistol [Machine pistol]
- `wpn.pistol_sup` — Weapon: Quiet Valencia [Pistol]
- `wpn.pistol_heavy` — Weapon: Harbor Bolt (flare / one-shot heavy) [Special pistol]
- `wpn.smg_a` — Weapon: Cinder SMG-9 [SMG]
- `wpn.smg_b` — Weapon: Palladium PDW [PDW]
- `wpn.smg_c` — Weapon: Port Auto .45 [SMG]
- `wpn.sg_pump` — Weapon: Outfitter Pump 12 [Shotgun]
- `wpn.sg_short` — Weapon: Westyard Short [Shotgun]
- `wpn.sg_semi` — Weapon: Marina Semi 12 [Shotgun]
- `wpn.sg_bean` — Weapon: Civic Beanbag [Less-lethal shotgun]
- `wpn.sg_double` — Weapon: Coach Gun [Shotgun]
- `wpn.rifle_carbine` — Weapon: Northstar Carbine [Rifle]
- `wpn.rifle_akish` — Weapon: Harbor Kal 7.62 [Rifle]
- `wpn.rifle_bullpup` — Weapon: Solara Bullpup [Rifle]
- `wpn.rifle_patrol` — Weapon: Trooper Patrol Rifle [Rifle]
- `wpn.rifle_hunt` — Weapon: Outfitter .308 [Hunting rifle]
- `wpn.rifle_hunt_light` — Weapon: Outfitter .243 [Hunting rifle]
- `wpn.dmr` — Weapon: Ridge DMR [Marksman]
- `wpn.sniper` — Weapon: Palisades Long .338 [Sniper]
- `wpn.sniper_light` — Weapon: Amber Glass 6.5 [Sniper]
- `wpn.lmg` — Weapon: Dock LMG [LMG]
- `wpn.grenade_frag` — Weapon: Frag [Thrown]
- `wpn.grenade_smoke` — Weapon: Smoke [Thrown]
- `wpn.grenade_flash` — Weapon: Flash [Thrown]
- `wpn.molotov` — Weapon: Bottle [Thrown]
- `wpn.extinguisher` — Weapon: Extinguisher [Tool / spray]
- `wpn.fire_axe` — Weapon: Station Axe [Melee / tool]
- `wpn.golf_club` — Weapon: Palisades Iron [Melee]
- `wpn.flare_road` — Weapon: Road Flare [Tool]
- `wpn.petrol_can` — Weapon: Petrol Can [Tool]
- `wpn.spanner_big` — Weapon: Pipe Wrench [Melee]
- `wpn.harpoon` — Weapon: Charter Harpoon (utility) [Special]
- `wpn.tranq` — Weapon: Dart Rifle [Less-lethal]
- `wpn.bow` — Weapon: Reach Bow [Special]
- `wpn.crossbow` — Weapon: Scrub Crossbow [Special]
- `wpn.minigun_setpiece` — Weapon: Set-Piece Rotary (mission only) [Heavy]
- `wpn.rpg_setpiece` — Weapon: Set-Piece Rocket (mission only, rare) [Heavy]
- `wpn.melee_knife_chef` — Weapon: Kitchen Knife [Melee]
- `wpn.melee_bottle` — Weapon: Broken Bottle [Melee]
- `wpn.pistol_gold` — Weapon: Cinder Custom [Pistol]
- `wpn.rifle_unique` — Weapon: Samir's Flare Kit (signal) [Tool]

- `veh.duro.tick` — Vehicle: Duro Tick by Duro [Compact]
- `veh.valencia.lima` — Vehicle: Valencia Lima by Valencia [Compact]
- `veh.valencia.lima_conv` — Vehicle: Valencia Lima Open by Valencia [Compact convertible]
- `veh.northstar.nudge` — Vehicle: Northstar Nudge by Northstar [Subcompact EV]
- `veh.palmetto.gourd` — Vehicle: Palmetto Gourd by Palmetto Motors [Old hatch]
- `veh.citrus.bubble` — Vehicle: Citrus Bubble by Citrus [Kei-ish tiny]
- `veh.valencia.prairie` — Vehicle: Valencia Prairie by Valencia [Family sedan]
- `veh.northstar.clerk` — Vehicle: Northstar Clerk by Northstar [Fleet sedan]
- `veh.aurelia.official` — Vehicle: Official Sedan (Aurelia / city) by Northstar (badge job) [Official sedan]
- `veh.ridge.square` — Vehicle: Ridge Square by Ridge Coach [Boxy sedan]
- `veh.mirage.night` — Vehicle: Mirage Night by Mirage [Luxury sedan]
- `veh.hester.long` — Vehicle: Longwheel Executive by Mirage [Stretched sedan]
- `veh.duro.sandspit` — Vehicle: Duro Sandspit by Duro [Sport compact]
- `veh.duro.sandspit_s` — Vehicle: Duro Sandspit S by Duro [Hot compact]
- `veh.wade.starter` — Vehicle: Wade's Tired Coupe by Duro (unique) [Story coupe]
- `veh.valencia.corriera` — Vehicle: Valencia Corriera by Valencia [Grand-tour coupe]
- `veh.mirage.lash` — Vehicle: Mirage Lash by Mirage [Supercar-adjacent]
- `veh.cinder.wedge` — Vehicle: Cinder Wedge by Cinder Coachworks [Retro wedge]
- `veh.amber.shoreline` — Vehicle: Amber Shoreline by Amber [Convertible sports]
- `veh.northstar.apex` — Vehicle: Northstar Apex by Northstar [Modern sports]
- `veh.palmetto.pony` — Vehicle: Palmetto Pony by Palmetto Motors [Muscle coupe]
- `veh.palmetto.pony_big` — Vehicle: Palmetto Pony Big-Block by Palmetto Motors [Muscle]
- `veh.westyard.knife` — Vehicle: Westyard Knife (tuned kit) by Mixed [Street-legal-ish tune]
- `veh.ridge.mule` — Vehicle: Ridge Mule by Ridge Coach [Pickup]
- `veh.ridge.mule_crew` — Vehicle: Ridge Mule Crew by Ridge Coach [Crew pickup]
- `veh.duro.bed` — Vehicle: Duro Bed by Duro [Compact pickup]
- `veh.northstar.warden` — Vehicle: Northstar Warden by Northstar [Family SUV]
- `veh.palladium.gray` — Vehicle: Palladium Gray by Northstar (upfit) [Security SUV]
- `veh.gulfveil.yard` — Vehicle: Gulfveil Yard by Harbor Heavy [Work truck]
- `veh.harbor.flat` — Vehicle: Harbor Flat by Harbor Heavy [Flatbed]
- `veh.outfitter.trail` — Vehicle: Outfitter Trail by Outfitter [Off-road SUV]
- `veh.palmetto.oldtruck` — Vehicle: Palmetto Forty by Palmetto Motors [Classic pickup]
- `veh.valencia.bread` — Vehicle: Valencia Breadvan by Valencia [Panel van]
- `veh.sun6.van` — Vehicle: SUN-6 News Van by Valencia (upfit) [News van]
- `veh.civic.bus` — Vehicle: Palmetto Transit Bus by Harbor Heavy [Bus]
- `veh.school.bus` — Vehicle: County Student Bus by Harbor Heavy [Bus]
- `veh.tour.tram` — Vehicle: Reach Tram by Special [Park tram]
- `veh.ferry.cart` — Vehicle: Isla Fuego Cart by Citrus [Golf cart / island cart]
- `veh.golf.cart` — Vehicle: Palisades Cart by Citrus [Golf cart]
- `veh.tow.hook` — Vehicle: Westyard Hook by Harbor Heavy [Tow truck]
- `veh.taxi.bay` — Vehicle: Bay Taxi by Valencia [Taxi]
- `veh.ambulance` — Vehicle: Our Lady Unit by Harbor Heavy [Ambulance]
- `veh.fire.engine` — Vehicle: Station 12 Engine by Harbor Heavy [Fire engine]
- `veh.cbpd.crown` — Vehicle: CBPD Cruiser by Northstar [Police sedan]
- `veh.cbpd.suv` — Vehicle: CBPD Utility by Northstar [Police SUV]
- `veh.cbpd.motor` — Vehicle: CBPD Motor by Duro [Police motorcycle]
- `veh.sheriff.broncoish` — Vehicle: Ridge Sheriff by Ridge Coach [Sheriff truck]
- `veh.trooper.arrow` — Vehicle: Loop Trooper by Northstar [Trooper sedan]
- `veh.port.patrol` — Vehicle: Port Patrol by Harbor [Port truck / car]
- `veh.ranger.truck` — Vehicle: Reach Ranger by Outfitter [Ranger truck]
- `veh.coast.truck` — Vehicle: Coastal Service Truck by Harbor [Service truck]
- `veh.swat.box` — Vehicle: CBPD Tactical by Harbor [Armored van]
- `veh.duro.wasp` — Vehicle: Duro Wasp by Duro [Street motorcycle]
- `veh.duro.wasp_r` — Vehicle: Duro Wasp R by Duro [Sport bike]
- `veh.ridge.thumper` — Vehicle: Ridge Thumper by Ridge [Dual-sport]
- `veh.mirage.hum` — Vehicle: Mirage Hum by Mirage [Luxury tourer bike]
- `veh.scooter.mira` — Vehicle: Mira Scooter by Citrus [Scooter]
- `veh.scooter.mira_mod` — Vehicle: Mira Hornet (mod) by Citrus [Rude scooter]
- `veh.bicycle.city` — Vehicle: City Bicycle by Various [Bicycle]
- `veh.bicycle.trail` — Vehicle: Outfitter Trail Bike by Outfitter [Mountain bike]
- `veh.boat.skiff` — Vehicle: Harbor Skiff by Harbor Marine [Skiff]
- `veh.boat.whalerish` — Vehicle: Paloma Open by Paloma Yards [Open fisherman]
- `veh.boat.center` — Vehicle: Gulfveil Center by Gulfveil Marine [Center console]
- `veh.boat.work` — Vehicle: Port Workboat by Harbor Heavy Marine [Work boat]
- `veh.boat.crew` — Vehicle: Crew Boat by Gulfveil Marine [Crew boat]
- `veh.boat.cabin` — Vehicle: Amber Cabin by Amber Marine [Cabin cruiser]
- `veh.boat.yacht` — Vehicle: Palisades Quiet by Mirage Marine [Yacht]
- `veh.boat.jet` — Vehicle: Cinder Jet by Cinder [Personal watercraft]
- `veh.boat.airboat` — Vehicle: Reach Fan by Reachworks [Airboat]
- `veh.boat.racer` — Vehicle: Hook Runner by Paloma / Hook kits [Go-fast]
- `veh.boat.patrol` — Vehicle: Coastal Patrol by Service [Patrol boat]
- `veh.boat.portpol` — Vehicle: Port Launch by Port [Patrol launch]
- `veh.boat.ranger` — Vehicle: Ranger Skiff by Reachworks [Ranger boat]
- `veh.boat.sub_small` — Vehicle: Late 'research' submersible by Special [Small sub]
- `veh.heli.news` — Vehicle: SUN-6 Bird by Northstar Air [News helicopter]
- `veh.heli.palladium` — Vehicle: Palladium Bird by Northstar Air [Security helicopter]
- `veh.heli.sheriff` — Vehicle: Ridge Bird by Northstar Air [Sheriff helicopter]
- `veh.heli.coast` — Vehicle: Coastal Bird by Service Air [Service helicopter]
- `veh.heli.maverickish` — Vehicle: Citrus Lift by Citrus Air [Civilian light heli]
- `veh.heli.heavy` — Vehicle: Harbor Workbird by Harbor Air [Utility heli]
- `veh.plane.cessnaish` — Vehicle: Paloma Skipper by Citrus Air [Light prop]
- `veh.plane.stunt` — Vehicle: Pine Flat Pitts-ish by Speedway Air [Stunt biplane]
- `veh.plane.biz` — Vehicle: Shell Jet (small) by Mirage Air [Light jet]
- `veh.plane.tour` — Vehicle: Amber Tour Prop by Amber Air [Tour plane]
- `veh.forklift` — Vehicle: Sunloft Fork by Harbor [Forklift]
- `veh.mower` — Vehicle: Palisades Mower by Citrus [Ride mower]
- `veh.tractor` — Vehicle: Ridge Tractor by Ridge Farm [Tractor]
- `veh.swamp.buggy` — Vehicle: Scrub Buggy by Westyard kits [Off-road buggy]
- `veh.arena.derby` — Vehicle: Pine Flat Derby Car by Mixed [Derby wreck]
- `veh.limo.night` — Vehicle: Mirage Night Stretch by Mirage [Limo]
- `veh.hearse` — Vehicle: Old Mission Hearse by Valencia [Hearse]
- `veh.ice.cream` — Vehicle: Chime Van by Citrus [Ice-cream van]
- `veh.food.truck` — Vehicle: Empanada Window on Wheels by Valencia [Food truck]
- `veh.meter.maid` — Vehicle: City Enforcement Kart by Citrus [Parking enforcement]
- `veh.metro.not` — Vehicle: Not a player metro car by City [Train]
- `veh.cami.starter` — Vehicle: Camila's Mira (unique) by Citrus [Starter scooter unique]

- `rad.wave98` — Station: Wave 98
- `rad.coral_talk` — Station: Coral Talk 1010
- `rad.baja_luna` — Station: Baja Luna
- `rad.dock_896` — Station: Dock 89.6
- `rad.ridge_fm` — Station: Ridge FM 95.3
- `rad.pirate_pine` — Station: Pirate Pine (unofficial)
- `rad.csu_left` — Station: KCSU Left of the Dial
- `rad.lantern` — Station: Lantern Frequency
- `rad.jazz_room` — Station: The Air-Conditioned Room
- `rad.bass_cinder` — Station: Cinder Basement
- `rad.steel_key` — Station: Key Service 91
- `rad.tejano_stack` — Station: Stack Seven Radio
- `rad.public_reach` — Station: Solara Public Radio
- `rad.classic_gold` — Station: Gold Wheel
- `rad.sports_citrus` — Station: Citrus Sports 1260
- `rad.kids_no` — Station: No children's station required in the crime playlist; a short public-radio hour exists for world tone, not for a gag about harm

- `act.street_race` — Activity: Street Races (Night Circuit)
- `act.legal_race` — Activity: Pine Flat Legal Nights
- `act.derby` — Activity: Pine Flat Derby
- `act.stunt_jumps` — Activity: Authored Stunt Jumps
- `act.collect_postcards` — Activity: Solara Postcards
- `act.collect_records` — Activity: Scattered Records and Notes
- `act.collect_cats` — Activity: Cats of Solara
- `act.hunting` — Activity: Legal Hunting
- `act.fishing` — Activity: Fishing
- `act.diving` — Activity: Wreck and Reef Diving
- `act.businesses` — Activity: Player Businesses
- `act.property` — Activity: Property and Safehouses
- `act.burglary` — Activity: Burglary and Apartment Shells
- `act.robbery` — Activity: Store Robberies
- `act.bounties` — Activity: Bounties and Skip Traces
- `act.random_events` — Activity: Random World Events
- `act.phone_social` — Activity: Phone, Camera, and 'Bloom' Social Parody
- `act.sports_basketball` — Activity: Pickup Basketball
- `act.sports_golf` — Activity: Palisades Links
- `act.sports_tennis` — Activity: Club Tennis
- `act.volleyball` — Activity: Sandalwood Volleyball
- `act.surf` — Activity: North Amber Surf
- `act.lifeguard` — Activity: Tower One Shifts and Rescues
- `act.karaoke` — Activity: Midnight Orchid Karaoke
- `act.mahjong` — Activity: Basement Tiles
- `act.dancing` — Activity: Club Cinder Floor
- `act.gym_fight` — Activity: Brickyard and Ward Gym, Fight Night
- `act.range` — Activity: Legal Ranges
- `act.boat_races` — Activity: Bay and Keys Boat Races
- `act.airboat_trials` — Activity: Reach Fan Trials
- `act.flight_challenges` — Activity: Flight and Airstrip Challenges
- `act.taxi` — Activity: Bay Taxi and Catcher
- `act.courier` — Activity: Legal and Less-Legal Courier Jobs
- `act.trucking` — Activity: Harbor Heavy Haul
- `act.impound` — Activity: Impound Recovery
- `act.photo_mode` — Activity: Photo Mode and Film
- `act.hidden_packages` — Activity: Tide Tokens and Hidden Packages
- `act.parachute` — Activity: Sky and Pad Jumps
- `act.stock_market_no` — Activity: No Real Stock Casino Required
- `act.protests_and_calendar` — Activity: Calendar Events
- `act.food` — Activity: Food, Sit-Downs, and Heal

- `re.mugging` — World event: A mugging in an alley
- `re.carjack_npc` — World event: An NPC being carjacked
- `re.breakdown` — World event: A breakdown on the Loop
- `re.detour` — World event: A parade or crash closure
- `re.street_performer` — World event: A performer with a hat
- `re.domino_argument` — World event: A loud domino argument
- `re.hoa_report` — World event: A person filming your 'suspicious vehicle'
- `re.gator_pool` — World event: A gator in a suburban pool
- `re.peacock` — World event: A peacock blocks Palisades Drive
- `re.rooster_mayor` — World event: The Rooster Mayor crosses
- `re.iguanas_drop` — World event: A rare cold-snap radio bit and a startled iguana
- `re.manatee_zone` — World event: A manatee at an outfall
- `re.turtle_nest` — World event: A marked turtle nest night
- `re.lifeguard_whistle` — World event: A swimmer in a rip
- `re.shark_flag` — World event: A beach closure flag
- `re.film_shoot` — World event: A film shoot that is very proud of itself
- `re.protest_small` — World event: A small protest at Aurelia's garden
- `re.king_tide` — World event: A king-tide looky-loo and a stalled car
- `re.power_out` — World event: A short block outage after a storm
- `re.lightning_tree` — World event: A tree down on Cattle Line
- `re.wildfire_crew` — World event: A brush crew and a closed scrub road
- `re.lost_dog` — World event: A lost dog with a tag
- `re.lost_kid_careful` — World event: A lost child near a store, handled carefully
- `re.wedding` — World event: A wedding spill at Old Mission
- `re.funeral` — World event: A funeral at Chapel Cross or the cemetery
- `re.tailgate` — World event: A Lot C argument
- `re.street_race_invite` — World event: A sudden invite to a short sprint
- `re.drag` — World event: A drag on a service straight
- `re.boat_in_need` — World event: A stalled skiff
- `re.drunk_jetski` — World event: A drunk jet ski near a swim zone
- `re.smuggler_lights` — World event: A brief unlit boat
- `re.ranger_talk` — World event: A ranger with a clipboard and a patience
- `re.poacher` — World event: A poacher in a hammock
- `re.union_picket` — World event: A picket at a gate
- `re.timeshare` — World event: A timeshare scout with juice
- `re.influencer` — World event: A Bloom creator blocking a boardwalk for a dance
- `re.valets_fight` — World event: Valets in a war over a Lash
- `re.club_eject` — World event: A ejection that spills into an alley
- `re.karaoke_leak` — World event: A terrible and sincere ballad in an alley window
- `re.night_market_thief` — World event: A pickpocket in the market
- `re.metro_musician` — World event: A metro musician
- `re.chase_cops_npc` — World event: An NPC chase not about you
- `re.crash_injury` — World event: A crash with an injured NPC
- `re.ambulance_block` — World event: An ambulance in traffic
- `re.fire_small` — World event: A dumpster or a stove fire
- `re.hydrant` — World event: A hydrant already opened, kids if any should be implied off-camera or replaced with adults in a heat wave
- `re.ice_cream` — World event: The Chime Van, a line
- `re.billboard_fall` — World event: A worker in trouble on a billboard
- `re.crane_inspect` — World event: A crane inspection you can climb if you already have permission in settings or a mission
- `re.plane_spot` — World event: A plane-spotter at SOL's deck
- `re.ferry_delay` — World event: A ferry delay argument
- `re.span_wind` — World event: A high-wind advisory on the Span
- `re.church_bell` — World event: A repair on the cracked bell
- `re.campus_soap` — World event: A soaped donor fountain
- `re.professor_bite` — World event: Professor Bite on a bank, students with phones
- `re.museum_alarm` — World event: A false alarm at the marine museum
- `re.planetarium_laser` — World event: A midnight laser hour
- `re.drive_in` — World event: The Last Palms, a double feature
- `re.swap_meet` — World event: Pine Flat Swap
- `re.radio_remote` — World event: A Wave 98 remote at the pier
- `re.coral_talk_booth` — World event: Brick Kline broadcasting a very wrong take about wetlands
- `re.pirate_drop` — World event: A Pirate Pine sticker or a tape on a fence
- `re.Palladium_recruit` — World event: A tasteful Palladium recruiting table
- `re.aurelia_model` — World event: A scale model of a future that has no River Street in it
- `re.charity_run` — World event: A 5K that clogs a seawall
- `re.gala_spill` — World event: Drunk donors after a gala
- `re.kitchen_break` — World event: A kitchen break behind a restaurant, a fight or a proposal
- `re.shift_horn` — World event: A shift change flood of bodies and lunch trucks
- `re.customs_dog` — World event: A customs dog at a gate (do not harm)
- `re.impound_auction` — World event: A weekend auction at the lot
- `re.parking_war` — World event: A parking-spot war in Midtown East
- `re.mahjong_smoke` — World event: A smoker who will vouch for a door
- `re.stilt_generator` — World event: A generator dying in Cattail
- `re.boardwalk_wedding_photo` — World event: A formal photo on Sawfish Boardwalk
- `re.airboat_fool` — World event: A tourist airboat stuck on a shoal
- `re.flare_safety` — World event: A safety drill and a slogan at Gulfveil gate
- `re.bait_mile_fight` — World event: A motel-end argument at 3 a.m.
- `re.refinery_rainbow` — World event: A pretty and worrying sheen on the water

## A.5 How to Cite This Appendix

When generating a file, use the IDs exactly. When adding new content, append a new ID in the same naming style and add it here in a later revision.
If two IDs collide, keep the older one and rename the new work.

---

End of the GOLD TIDE master build prompt.
If you are the collaborating AI: greet the developer, confirm the engine, and propose starting at Phase 0 or at the phase they name. Do not generate a hundred empty scripts in one shot. Make a yard that feels good, then go.


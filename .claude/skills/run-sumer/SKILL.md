---
name: run-sumer
description: Run, screenshot or test Sumer, the Limassol walking game in sumer/ (Three.js, separate from Amboola). Use when asked to run Sumer, take pictures of Limassol in the game, check a change to sumer/js/*.js works in the real page, or rebuild the city data (sumer/data/limassol.bin.gz).
---

Sumer is a static page: `sumer/index.html` loads ES modules from `sumer/js/` and the city file `sumer/data/limassol.bin.gz`. Three.js 0.169.0 and earcut 3.0.1 come from jsDelivr through an import map. There is no build step. All paths here are relative to the repo root.

## Run it headless (agent path)

```bash
node .claude/skills/run-sumer/driver.mjs /tmp/sumer-shots
```

- About 1 to 2 minutes. It prints `title after N s`, one `eval {...}` line per step and `shot <file>` per picture, then `no page errors` (exit 0) or the errors (exit 1).
- The default steps take: `title`, `molos` (with people), a walk and a run, `third` (third person), `sunset`, `night`, `drone` (Dasoudi beach) and `map`. Look at the PNGs.
- The first run fetches three and earcut with `npm pack` into `/tmp/sumer-cache` (`SUMER_CACHE` to change it). Google Fonts are skipped, so the page uses system fonts.
- `Q=low|medium|high|ultra` picks the graphics level (default medium). `DPR=2` gives sharp pictures for people to see (slower). `TOUCH=1` with `390 844` as the last two arguments gives the phone layout.

Custom steps: pass a JSON list as the 2nd argument. Each step can have `eval` (JS or `@file.js`; the value is printed), `press` (a key), `wait` (ms, default 300) and `shot` (file name). The helpers from `helpers.js` are already loaded:

| helper | what it does |
|---|---|
| `__go(x, z, yaw, pitch, mode)` | start playing if needed, teleport to x, z (metres; origin near the castle, x east, z south; yaw 0 faces north, -0.785 faces north-east), build the area, render. `mode` is `first` or `third`. Returns the street and district names, triangles, draw calls. |
| `__walk(['KeyW', 'ShiftLeft'], secs)` | hold keys for game seconds; returns the distance moved, `swim`, the street |
| `__live(secs)` | let people, cars and trees update; returns their counts |
| `__drone(x, y, z, yaw, pitch)` | drone camera |
| `__click('tMenu')` | press a button by id and return which panels are open (Playwright `page.click` times out under SwiftShader) |
| `__tris()` | triangles per kind of object |
| `__getIn(x, z)` | walk to the parked car nearest (x, z) and press E; returns the car |
| `__drive(['KeyW', 'KeyA'], secs)` | hold driving keys; returns km/h, the top speed reached, position, street |
| `__startJob('taxi' \| 'food' \| 'race')` | walk into a job marker and press E |
| `__pol()` / `__run(secs, every)` | police state: stars, seen, lost/bust timers, each police car `[mode, metres from you, km/h]`; `__run` steps the game and samples it |
| `__carAt(...__jobGoal())` | put the car, stopped, at the job's current goal: steps a job forward (pickup, drop, delivery, checkpoint) |

Good spots: the Molos `352, 196, -0.785`; Agia Napa Cathedral `230, 170, 0, 0.18`; the beach under the ONE tower `1990, -1180, -0.75, 0.42`; Dasoudi beach `3990, -1930, -2.0`; old town street at night `46, -277, 0` with `sumer.setTime('night')`.

### How the driver works

- `window.__manualFrames = true` stops the page's own frame loop, because SwiftShader renders slowly. The helpers call `sumer.step(dt)` (game logic) and `sumer.render()`.
- Screenshots get a 180 s timeout. Ultra with `DPR=2` frames take several seconds each in SwiftShader.
- `window.sumer` exposes `city`, `player`, `env`, `forest`, `life`, `scene`, `camera`, `renderer`, `setTime(k)`, `startPlay(x, z, yaw)`, `openMap()`, `bigmap()`, `landmarks()`, `found`, `stats`, `state()`, `step(dt)`, `render()`, `hud()` and `warm()`.

## Run it yourself (human path)

`npx http-server -p 8080 .` in the repo and open <http://localhost:8080/sumer/>. Opening the file directly does not work, because the browser blocks `fetch` of the data file from `file://`.

## Things that broke before (check them after changes)

- **The flat ground does not write depth.** Ground, markings, the sea, the far land, the sky and the stars are drawn in order (`renderOrder`), so anything transparent drawn after them shows on top of the ground. The stars must stay opaque.
- **Big triangles lose precision.** The sea is a ring mesh centred on the camera. A single 240 km plane gave a grey sea.
- **The sky is a full-screen quad, not three's sky box** (`screenSpaceSky` in `env.js`). The box's faces crossed behind the camera and SwiftShader drew one of them as a big flat white triangle in the sky.
- **Things placed per chunk must stay inside their chunk.** Garden trees that landed past the chunk edge floated in the sea.
- **Face winding.** `quad3(a, b, c, d)` uses the normal (b - a) x (d - a), so check new faces from both sides.

## Graphics pipeline (Medium and up)

- `js/post.js`: the scene renders into an MSAA half-float target with a float `DepthTexture`; three's `GTAOPass` makes ambient occlusion from that depth alone (`setGBuffer(depth)`, normals rebuilt from depth, no second scene pass); one full-screen pass multiplies AO, a slight warm grade, desaturation and vignette, then tone maps (Neutral) to the screen. Low skips all of it (ACES, direct render). Everything renders through `draw()` in `main.js` (`sumer.render()` in tests); `renderer.info` is reset per frame so the triangle count covers all passes (shadows included).
- The flat ground does not write depth, so `city.js` adds a depth-only copy of each ground mesh (`mats.groundDepth`, renderOrder -4.5) when AO is on; without it there is no AO where walls meet the street. Road markings use polygonOffset to stay above it.
- `sumer.post.debugAO(true)` shows the AO image alone. Dense leaf crowns over-darken with a large GTAO `thickness`; keep it small.
- Trees on Medium+ come from `js/leafy.js`: alpha-tested cards with the painted atlas from `makeLeafAtlas()` (`textures.js`), round-crown normals tilted up, no normal flip on card backs, alpha boosted in small mipmaps (otherwise far trees thin out), `customDepthMaterial` for leaf-shaped shadows. Only trees inside the sun's shadow box are in the shadow-casting mesh (`forest.near`); the rest of the near ring is `forest.nearNS`.
- Exposure per time of day: `exp` (ACES, Low) and `expN` (Neutral, post) in `TIMES` in `env.js`.
- Cars (`js/cars.js`): bodies are lofted cross-sections; each triangle carries a surface kind (`aKind`: paint, glass, trim, chrome, tyre, head/tail light, white/yellow plate, grille) that one clear-coat material turns into the right look; paint comes from the instance colour. `buildCar(type, low)`: about 2,500 triangles near, about 190 far. Parked cars are placed per street piece (`grp.userData.parked` in `city.js`) and drawn by `CarField` (near/far by `carNear`, nothing beyond `carFar`, far ones cast no shadow); driving cars are in `life.js` (near/far too, lights on at dusk and night). Watch the triangle count after touching them: one early version drew 8.7 million triangles a frame.
- Per-face values that feed a hash must be `flat varying` (facade `vInfo`, car `vKind`): interpolated equal values differ in the last bits, and the hash turned lit windows at night into white noise.

## Driving, GPS, jobs (the open-world part)

- `js/drive.js` (`Driving`): E next to a parked car takes it out of its street piece (`grp.userData.parked`, colliders removed, `city.detailVersion++`) and gives you a real mesh; arcade physics (steer, throttle, brake, handbrake drift, three collision circles pushed out of building edges, trunks, parked/left/traffic cars and people; the sea, ponds, piers and rocks stop it); chase camera on an arc (never lerp the camera position: it cut through buildings) or the driver's seat on the right. Cars you get out of stay (`left`, up to 6).
- `js/route.js` (`Router`): an 8 m grid of the streets (bit 1 roads, bit 2 footpaths) and A* with a bounding window; a 2.5 km route takes about 3 ms.
- `js/jobs.js` (`Jobs`): markers (taxi near the Old Port, souvlaki in the old town, race on the seafront), job states, payments to `wallet` (localStorage `sumer.money`), the GPS route (refreshed when you are 25 m off it), and the 36 real speed cameras (point type 7 in the city file): above 70 km/h within 22 m, one fine per pass.
- E (or the phone's 🚗 button, or gamepad Y) does the first of: start the job at a marker, get out, get into the nearest car. Map teleport stops a job and leaves the car.
- People wait and traffic brakes when you drive at them (`life.update(..., inCar)`); people are solid for a slow car (below 3 m/s); a faster car knocks them over (`life.knock`, `driving.onKnock` → 2 stars), they lie on the ground for 8 s and disappear.

## Police (js/police.js)

- Stars (`police.wanted`, 0-5) come from: a speed camera above 100 km/h, hitting a car above 9 m/s (`driving.onHit` → `police.crash`), hitting a police car, speeding (> 80 km/h) where a patrol sees you, and 45 s of being seen in a chase. Each reason has an 8 s cooldown.
- Patrol cars (`q.patrols`) drive to random spots; chase cars (`stars + 1` from 3 stars, up to `q.policeMax`) spawn 130-240 m away out of sight. They follow `router.route` (A* on the street grid, then pulled onto the street centre lines by `onRoads`, which keeps them out of building corners), drive straight at you only in the last 22 m, brake for the sharpest bend within braking distance (`turnAhead`), do three-point turns when you are behind them, and squeeze past parked cars and trees for 3 s (`ghost`) when they make no progress for 3.5 s. A chase car that gets no closer for 15 s is replaced.
- They know where you are while they see you (line of sight over the 1 m raster, < 95 m) and for a few seconds after; then they search where they saw you last (`police.last`). You lose them after being unseen and away from that spot (60 + 15 × stars m) for 4 + 2 × stars s.
- Busted: a chase car within 7.5 m (8.5 m on foot) while you are below 2.5 m/s for 3 s. The car is impounded, the fine is 50 € a star, and after 1.8 s (game time, not a timer) you walk out of Limassol Central Police HQ (OpenStreetMap). Map teleport and the drone are blocked while wanted.
- Things that went wrong while building it: parked cars used to sit inside junctions and blocked every turn (city.js now keeps parked cars 4 m clear of other streets); real-time `setTimeout`s for the bust sequence never fired inside a fast-forwarded test, so game timers drive it.

## Rebuilding the city data

See `sumer/README.md` → *Rebuilding the city data*. The Python tools are in `sumer/tools/`: `extract.py`, then `build_data.py`, then `pack.py`; the places to find are in `landmarks.json`. The OSM extract of Cyprus from geo2day.com works from the cloud container (Geofabrik and overpass-api.de were blocked there).

## Banks, chat, challenges

- `js/heist.js` (`Heist`): 9 banks at real Limassol bank locations (`BANKS`, made-up names); the door spot is the nearest pavement or street (`city.surfaceAt` 5, 6 or 7). E at the green beam starts `grab` (alarm via `sound.alarm`, 1 star), cash rises while you stay within 5 m (max 12 s), stars at €1,200/2,400/3,600/4,400. Leaving the circle (or getting in a car) calls `run()`: 2-3 chase cars with `police.spawnAt(x, z, ry, hold)` on road points 10-45 m from the door, facing it, standing still for `hold` seconds. `police.onEscape` pays the cash (`heist.escaped()`), `police.onBust` drops it. A robbed bank is closed for 300 game seconds.
- Car theft: entering a `parked` car (not one you left) with people within 22 m or a police car that sees you within 70 m adds 1 star after 0.9 game seconds (`witness` in `main.js`, game time, not `setTimeout`).
- `js/chat.js` (`Chat`): T next to a person (`life.nearest(x, z, 3.2)`) opens `#chat`; the person stops and faces you (`p.talk`), the player turns to them. Scripted answers; "Where should I go?" sets the GPS (`jobs.setTarget`) to an unfound place. While it is open the game ignores keys (Esc or T closes), pointer lock is released without pausing, and on phones the touch controls hide (`body.chatting`).
- `js/phone.js` (`Phone`): contacts (localStorage `sumer.contacts`, made-up 555-01xx numbers), keypad, calls. The chat's “📱 Your number?” calls `phone.ask(person)` (20 % say no, nobody while you are wanted). Calls run on game time (`phone.later`, `phone.update`): ringing 2.5-5 s, then answer / sleepy at night / voicemail. Options: how, go (GPS), tip, meet (`life.addFriend` puts a still person at a pavement spot near a famous place when you are within 90 m; arriving within 6 m pays €30), help (`police.lower(1)`, never the last star, 10 min per friend). Incoming calls every 4-7 game minutes (`phone.nextIn`), `#ring` bar, P answers. While the phone is open its keys come first (1-6 options, digits on the keypad, Tab, Enter, Backspace, P/Esc close) and movement keys still work.
- `js/houses.js` (`Houses`): 8 properties at real buildings (`HOUSES`: centroid of a building from the city file, type, price); the door is the nearest pavement or street spot, the FOR SALE sign stands beside it on the street side (checked with `city.surfaceAt` so it is never inside a wall). Owned ids in localStorage `sumer.houses`. E at the door: `openBuy` (state `menu`, `#buy` panel) or `goHome`.
- `js/home.js` (`Home`): the inside is its own `THREE.Scene`, built once per type (`HOME_TYPES`: house, flat, villa, penthouse) from boxes merged per material (`Kit`, `mergeGeometries`), with canvas textures (floors, tiles, rug, paintings, the TV, the window panorama `viewCanvas(kind, time)`). `draw()` in `main.js` renders `home.inside.scene` instead of the city (also through `post`, swapping `post.scene` and `post.ao.scene`) and sets the exposure; the camera's matrix is updated by `home.update`. While inside, `tick` runs only the home, the phone and the challenges (the city, people, traffic and police wait). Walls and furniture are boxes in `solid` (circle-box push-out). Lights: a hemisphere light, a directional "window" light and 4 ceiling lamps, all set by `home.setTime(time)`. A missing `scene.add` of the hemisphere light once made every room nearly black: check the light list if a room is dark.
- Phone apps (`js/phone.js`): `phone.app` is `home`, `phone`, `msgs`, `market` or `biz`; `render()` builds the HTML and skips the DOM when nothing changed (a 1 s refresh would otherwise eat taps). Messages: `phone.post(thread, name, text)` (threads are contact ids, `market` and `biz`), unread counts in `sumer.unread`, the badge on the 📱 button.
- `js/business.js` (`Business`): 6 businesses at real buildings; `rate(b)` = (200 + (people - 1) × 300/9) × busy × (1 + 0.1 × (level - 1)), paid every `HOUR` (60 s of game time); level = 1 + earned / 3000. `invite(person)` from the chat's “💼 Work for me?” (30 % say no). Staff stand outside (`life.addFriend`) within 80 m.
- `js/market.js` (`Market`) + `js/furniture.js` (`ITEMS`, `buildItem`): two shops; `openShop` renders into `#shopc`; an order reserves a free spot (`homeSpots(type)` in `home.js`: 6 places against walls, 7 in big homes) in the room you said, or a random one. Delivery: pack 20 s, then a van (`buildCar` type 4) follows `router.route` at 21 m/s, unloads 10 s, and the item goes into `market.furniture` (localStorage `sumer.furniture`); `home.placeFurniture()` builds the delivered things into the home scene (`Kit.place` turns them to face the room). Orders and furniture survive a reload; a van on the way is routed again.
- `js/taxi.js` (`Taxi`): `call(dest)` spawns a taxi 160-320 m away (`jobs.randomSpot`) that follows `router.route` to `jobs.roadPoint` near you; E next to it (`board`) starts the ride: `tick` calls `taxi.update` instead of the player or car, the player is carried along and the camera follows; `getOut(skip)` pays and puts you on the pavement.
- `js/lights.js` (`Lights`): signals (point type 3) grouped within 30 m into junctions; each has a reference road direction (`jobs.roadPoint(...).ry`) and a 20 s cycle; poles only within 170 m. Running a red = the car within 9 m of the junction centre at > 4 m/s while its axis is red → `police.addWanted(1, …, 'redlight')`.
- `js/fuel.js` (`Fuel`): 18 stations at fuel canopies (buildings with `minH > 1.5` and a thin roof); `car.fuel` 0-1 per car (parked cars 0.3-0.9, kept when you leave a car), used in `Driving.update` (1 tank = 8 km); `driving.noFuel(c)` cuts the throttle. E at a pump within 9 m, stopped: `fuel.fill()` (game-time filling, then paid).
- Testing these: put money in with `sumer.wallet.add(100000)`, buy with `document.getElementById('bBuy').click()`, shop with clicks on `#shopc [data-item=…]`, `[data-room=…]`, `[data-act="pay"]`, then step about 250 s of game time for a delivery.
- `js/challenges.js` (`Challenges`): 21 goals (localStorage `sumer.challenges`), checked 4 times a second from `main.js` and from hooks (`jobs.onDone`, `police.onEscape`, chat `onTalk`). Reward toasts are queued (`showToast` waits for the one on screen).
- Phone tests: put `Math.random = () => 0.5` while a call rings (so the friend answers), `sumer.phone.startCall(sumer.phone.contacts[0])`, step 6 s, `sumer.phone.choose('meet')`.
- Test helpers: `__rob(i, secs)` robs bank i for secs game seconds and steps out; `__flee()` moves you 500 m away and runs until the police lose you.

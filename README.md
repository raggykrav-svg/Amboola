# AMBOOLA — Tokyo Open World

A browser driving game: take 59 cars (Porsche GT cars and SUVs, the whole Tesla lineup, Lamborghinis, Ferraris, McLarens, Bugattis, Koenigseggs and Toyota GR cars) through an open-world, Tokyo-inspired city covered in neon signs and Porsche billboards.

## 🎮 [PLAY NOW → raggykrav-svg.github.io/Amboola](https://raggykrav-svg.github.io/Amboola/)

Free, in your browser: no download, no install, no account. It works on computers (keyboard or gamepad) and on phones and tablets (touch controls). A fast computer gives the best graphics; pick **Low** graphics (title screen → ⚙ Settings, or in the garage) on older laptops and phones.

**▶ Watch the trailer:** [media/amboola-trailer.mp4](media/amboola-trailer.mp4) (66 s with sound, recorded from the real game: drag races, all the Blender cars, buying and upgrading, races, drift, outlaw and police)

[![Amboola trailer](media/amboola-trailer-poster.jpg)](media/amboola-trailer.mp4)

Everything is in one file, `index.html`: the city, the cars, the physics and the sound. No build step and no install.

## 🤖 New: Amboola AI, an AI you can chat with

A chat app in red and black: sign in with Google, Microsoft or Apple, pick what you're interested in (reading, planning, discovering), and chat with **Amboola**. Every new chat greets you by name, with a different greeting each time: *What's going on, Alex?*, *What's up, Alex?*, *Ready when you are, Alex. What's the plan?* and more than 40 others.

**▶ The code, and how to run it and put it online: [`ai/`](ai/)** (`cd ai`, `npm install`, `npm start`)

![Chatting with Amboola, with the models button under the message box](media/amboola-ai-chat.jpg)
![Coding mode, with the levels of Amboola 4.4 open: Fast, Medium, High and MEGAcode](media/amboola-ai-coding.jpg)
![Run: a game playing right in the chat](media/amboola-ai-run.jpg)
![The app tested the game, found a bug, and Amboola fixed it with an edit](media/amboola-ai-tests.jpg)
![A picture drawn in the chat, while 5 other chats are still answering](media/amboola-ai-pictures.jpg)
![The voice assistant: listening, and Amboola answering out loud](media/amboola-ai-voice.jpg)
![Connect apps: search, then sign in to the app on the web](media/amboola-ai-apps.jpg)
![On a phone: sign-in, Coding mode with MEGAcode, and the 5-hour and weekly limits](media/amboola-ai-phone.jpg)

*The pictures come from the demo mode, so the game, its bug and its fix, the sunset and the spoken answer are small demos built into the server, not made by the AI.*

- **Its own AI, on your device:** **Amboola 2.1** and **Amboola 4.4** run right on your phone or computer, in the browser, with no key and no server: free, private, outside the usage limits, and offline once downloaded (about 0.5 GB and 1.4 GB, once). They're built on Qwen3.5, free open models made by Alibaba's Qwen team (Apache 2.0), and [`ai/open/prompt.js`](ai/open/prompt.js) teaches them to be Amboola: its name, who it's talking with, the date, how long to answer at each level, how to write programs that work with Run, honesty and safety. They use the graphics chip (WebGPU) when the browser can, and the processor otherwise. Being small, they make more mistakes than a big online AI, so before they answer a question of fact they check Amboola's fact book (every country, U.S. state and chemical element, and hundreds of everyday facts), work sums out with a calculator, and read the start of a Wikipedia article when the book doesn't have it (only the question is sent; Settings can switch it off). On new questions that took 2.1 from 66% right to 88%, and 4.4 from 84% to 92%: see [Getting facts right](ai/README.md#getting-facts-right). **Amboola 4.4**, the smartest on your device and its best coder, answers chats within about 1 second on Fast and 2 on Medium once it's ready, on a device with a graphics chip (on a processor alone it gives one short sentence, in a few seconds), and at High in Coding mode and with MEGAcode it makes **pro builds**: it plans the app or game, writes it, and the app tests it while 4.4 fixes and reviews it against the plan, in up to about 10 minutes. See [Amboola 4.4](ai/README.md#amboola-44-answers-in-a-second-or-two-and-pro-builds).
- **Claude, the extra choice:** for hard coding and big projects, **Claude**, an AI model made by Anthropic, answers with a Claude API key or an Amboola server, and [`ai/brain.js`](ai/brain.js) teaches it Amboola's personality and skills: explaining, planning, book picks, homework, coding, writing, languages, honesty and safety. On the server it can search the web for news and live info. Only Claude messages count toward the usage limits.
- **Amboola's own models, trained from zero:** **Amboola 1.3** and **Amboola 1.5** are small AI models the Amboola team trained from zero, on one computer, with no graphics card. They run right on your device, in the browser: free, offline once downloaded, and outside the usage limits. On **Fast** they answer within 2 seconds, once the model is ready on the device. They look facts up in a memory of 13,000 Simple English Wikipedia articles and coding lessons, and with MEGAcode they plan a game that Amboola's game kit builds (10 kinds of games). They're tiny (6 and 16 million parameters; Amboola 2.1 has 800 million and ChatGPT hundreds of billions), so for real work Amboola 4.4 or Claude is far stronger. How they were made: [`ai/own/README.md`](ai/own/README.md).
- **Models:** the models button under the message box picks **Amboola 2.1** (quick and light, the one at the start), **Amboola 4.4** (smarter, best on a computer), **Auto**, which picks 2.1 or 4.4 and how hard it thinks for each message, right on your device, Amboola 1.3 and 1.5, or **Claude**. Double-click a model to pick its level: **Fast** for easy things, **Medium** for most things, **High** for long texts and deeper thinking, and **MEGAcode** for coding whole apps and games. MEGAcode unlocks when you connect GitHub. On the models on your device it builds a game Amboola's game kit knows in seconds (and 4.4 makes other apps and games as pro builds, in up to about 10 minutes); with Claude it uses Anthropic's most capable model open to everyone, takes about 10 minutes and counts as 5 messages.
- **Coding mode:** the switch at the top of the sidebar. Amboola has a big coding playbook (3D with Three.js, realistic lighting and materials, car and character physics, sound, touch controls), writes the whole app or game, and the **Run** button on the code plays it right in the chat. Download it to keep it or put it online.
- **Tests and fixes, like a coding agent:** the app tests every program Amboola writes, in a small test window that plays it for a few seconds. When it finds a bug, Amboola fixes it on its own (up to 2 times in a row, then with a **Fix it** button), and errors you hit in **Run** get a **Fix it** button too. Changes come as small edits you can see with **Changes**, and a loop that never ends is stopped after 3 seconds instead of freezing the app. With Claude, each fix counts as 1 message.
- **Pictures:** ask Amboola to draw a poster, a logo, a card or a wallpaper and the picture appears right in the chat, with no code to paste. Tap it to see it big, **Save** it as a PNG, or **Share** it from a phone. Amboola draws with code, so its pictures are illustrations, not photos.
- **Pictures from the web:** ask to see something real (*show me a picture of a tiger*, *what does a narwhal look like?*) and Amboola shows real, free pictures of it from Wikipedia, with who made each one, with every model. Only the words for what you want to see go to Wikipedia.
- **Download the app:** the download button in the corner installs Amboola on your phone, tablet or computer, with its own icon, and it opens and answers even without internet, with the models on your device.
- **Claude without a server:** on the GitHub Pages site and the downloaded app, **Add a Claude key** (Settings, Claude) switches on the Claude choice. The key stays on your device.
- **Voice assistant:** the sound-wave button next to Send. Talk to Amboola and it answers out loud in a few plain sentences, then listens again, like a phone call; tap the big red circle to interrupt it. The conversation stays in the chat, every reply has a **Listen** button, and Settings has the voice, the speed and the language you speak. Inside Claude it uses Claude's own dictation and voices.
- **10 chats at once:** start new chats while others are still answering. Up to 10 can answer at the same time, and 5 of them can be coding. A red dot shows which ones are working.
- **Connect apps:** the picture button in the bottom-left corner opens a search of 54 apps: AI apps (ChatGPT, Gemini, Claude, Copilot…), messages (WhatsApp, Telegram, Discord, Signal…), MEGAcode apps (GitHub, Blender, Unreal Engine, Unity, Godot, Roblox Studio…) and more (Gmail, Spotify, YouTube…). Pick one and its own sign-in page opens on the web; if you're already signed in there, it recognizes you. **Your devices** opens Find My or Find My Device to find your phone, iPad or MacBook.
- **Settings:** the gear next to it shows your usage, like Claude's: a generous 5-hour limit (300 messages) and a weekly limit (2,000 messages) for Claude that reset on their own, the models on this device (Download and Remove), and the voice settings.
- **Works on phones** and can be added to the home screen like an app. [`ai/README.md`](ai/README.md) also has a checklist for making it popular.

## 🦖 New: ISLA FUEGO, a dinosaur park on a volcano island

A separate game in this repo (the racing game is unchanged): you are the new park ranger on Isla Fuego, a volcano island full of funny dinosaurs and a very nervous park computer. The island, the park and the cars come from your Blender files (`world.blend`, `island.blend`, `parks.blend`, `jeep_ranger.blend` and `suv_tour.blend`).

**▶ Play: [raggykrav-svg.github.io/Amboola/islafuego/](https://raggykrav-svg.github.io/Amboola/islafuego/)** · the code and its own README are in [`islafuego/`](islafuego/)

![ISLA FUEGO title screen](media/islafuego-title.jpg)
![Driving the valley, Rex's Lunch, the Dino Disco and BIG HEAD MODE](media/islafuego-play.jpg)

- **Four cars to drive:** the Ranger Jeep, the Tour Car (press T and it drives the tour by itself), the armored Rhino Truck and the Bubble Orb, a rolling glass ball that floats on water. Walk, run, jump and swim between them.
- **Funny dinosaurs:** Raptors who play tag and steal hats, Big Rex (who does NOT want to be petted), headbutting Trikes, sleepy Stegos, Tanky the Ankylosaurus who bonks cars with his tail club, Longnecks who sneeze on you, hat-thieving Compies and Pteros in the sky. Pet them, honk at them, dance with them. Nobody gets hurt: you just see cartoon stars.
- **15 challenges, 45 medals:** the first-day tutorial, Hat Snatchers, Runaway Eggs, Photo Safari, Lagoon Rally, Beach Ball Blast, Volcano Hill Climb, Smooth Operator (keep four tourists happy), Rex's Lunch (deliver a giant burger to Big Rex), Helipad Bowling with the Bubble Orb, the Big Air Show stunt park, Raptor Tag, Dino Disco, Glitch Storm and The Grand Tour. Walk or drive into a glowing beacon to start one.
- **Glitches:** FUEGO-9000, the park computer, keeps glitching: moon gravity, big heads, a dino disco, size swap (tiny Rex, giant Compies), left-is-right steering, 144p, rainbow cars, bouncy ground, slow motion, no textures, pocket-sized ranger, chicken sounds and a fish-eye lens. Find the glitch cube and drive into it to fix things.
- **30 golden eggs** are hidden around the island, and hats and paint jobs unlock as you play. Your progress is saved in the browser.
- **The island map** (M) shows every challenge (click one to start it), a minimap shows what is around you, and the **photo camera** (P) fills your **Dino Book** with every kind of dinosaur you snap. Music and sound are made in code.
- **Controls:** W A S D or the arrows walk and drive, the mouse looks around (click to lock it), Space jumps (handbrake in a car), Shift runs (turbo in a car), E gets in and out and does things, H honks, G dances, Q waves, C changes the camera, hold R to get unstuck. Gamepads work too.

## 🚵 New: Amboola MTB, big-mountain bike finals

A separate game in this repo (the racing game is unchanged): a mountain bike game with fifteen finals, huge jumps and cliff drops, tricks, and crashes that depend on how you fall. Fall very hard and the rescue helicopter flies you to the hospital.

**▶ Play: [raggykrav-svg.github.io/Amboola/mtb/](https://raggykrav-svg.github.io/Amboola/mtb/)** · the whole game is [`mtb/index.html`](mtb/index.html)

![A superman over the red desert in front of the crowd](media/mtb-hero.jpg)
![The pine forest, the Alps finish and the desert canyon](media/mtb-tracks.jpg)
![A crash, the rescue helicopter in the canyon, and the hospital with the X-ray](media/mtb-crash.jpg)

- **Fifteen finals:** **Red Rock Ridge**, a freeride final on red sandstone ridges in the desert, scored by five judges: cliff drops, a canyon gap, a wooden step-down called The Sender, The Big One and a flip jump in front of the crowd. **Black Pine Valley**, a downhill final through a steep pine forest, timed: rock gardens, roots, a road gap lined with fans and a wooden Big Hit. **Alpenglow**, the world final in the Alps: big berms, a glacier drop, a ski-road gap and the final jump in front of the grandstand. **Fire Mountain**, a mega freeride final on a smoking volcano at sunset: a 2-second crater gap, the Mega Sender and The Abyss. **Frozen Peak**, a downhill race on packed snow: cornice drops, a piste gap and a Big Air finale. **Emerald Gorge**, a freeride final over a green, misty river gorge: the Gorge gap, a bridge gap, the Mist drop and the Emerald Sender. **Moon Mesa**, a freeride final on pink sandstone towers at dusk: the Moon gap, the Giant step-down, a 9 m Star drop and the Moon Sender. **Thunder Ridge**, a big-mountain freeride final in the style of the famous desert ridge events: knife-edge ridges of pale shale on the steepest mountain in the game, a 2.5-second Shale kicker, a 40 m deep canyon gap, a wooden drop, a 10 m drop called The Cliff and a flip off the final ridge. **Golden Woods**, a downhill race over golden autumn slopes: the Golden gap, a 9 m Maple drop, a road gap and the Big Oak step-down. **Giant Dunes**, a freeride final on huge sand dunes: a 40 m deep dune gap, an 11 m Sand cliff, the Dune step-down and the Sky Sender. **Speedy**, a speed record run: a 100 m tall 80° wall of snow and ice, no jumps, about **300 km/h** at the bottom. **Four city downhills** in the style of the big urban races: **Colour Hill**, straight down a steep harbour city of colourful houses (Market stairs, a Rooftop ramp, the Long stairs, a Street gap, a Container gap and a Plaza gap), and **Old Town**, an evening race through brick and stone streets with five flights of stairs, a Castle-wall drop, a Market gap and a Rooftop gap; **Skyline**, down through a city of glass and concrete towers in the blue evening light (Rooftop gap, Car-park drop, Highway gap, Crane gap and the Skyline Sender); and **Sun Coast**, white houses with blue roofs on an island cliff (whitewashed stairs, a Chapel drop, a Harbour gap and a huge Beach ramp). The stairs are real steps you bounce down, with concrete walls on both sides. All fifteen are original tracks in the style of the big freeride and downhill finals.
- **Big jumps that work:** every kicker and drop is shaped for the speed you can carry into it, and its landing is built so every speed in a window lands softly. Before each jump a **speed check** bar shows that window: pedal if you are too slow, brake if you are too fast. Too slow and you case the landing; too fast and you overshoot to the flat.
- **Tricks:** backflips and front flips (S or W in the air: pull back on the lip for a backflip), 360s and 720s (A and D), superman (J), no-hander (K) and tailwhip (L), and combos like a 360 tailwhip. Land straight and with the tricks finished: Perfect, Clean or Sketchy.
- **How you fall matters:** when you crash, the rider and the bike tumble down the hill on their own (ragdoll physics), and every body part that hits the ground counts. The game names the crash (over the bars, cased it, looped out, landed sideways, overshot to flat, washed out, hit a tree, into the canyon) and shows a body map. A few scrapes: get back on. A sprain: the medics patch you up. A broken bone or a concussion: the rescue helicopter winches you up on a stretcher and flies you to the **hospital**, where you see your X-ray with the cracked bones, casts, a sling or a leg in traction, a heart monitor, balloons and a get-well card.
- **Finals:** two runs, the best one counts, against nine rival riders. Split times in the downhill, judges' points in the freeride, then the leaderboard and gold, silver or bronze. Your best times, medals, backflips and hospital visits are saved.
- **Huge jumps, really fast bike:** take-offs up to 36°, drops up to 10 m and up to 2.5 s in the air; keep pedalling and never brake and you reach **120 km/h or more on every track** (riding help still slows you just enough for corners, rock gardens and the jumps). Every jump is built for the speed you can really carry to its lip.
- **Scenery modelled in Blender:** the pines, firs, larches, junipers and bushes (layered, drooping, jagged branches), the craggy boulders and the city buildings (shop fronts and doors, framed windows with sills, iron balconies, cornices, rooftop tanks, terracotta roofs, glass towers) are built by a Blender script (`mtb/tools/make_assets.py`) with ambient occlusion baked into their colours, and loaded from `mtb/assets/mtb-assets.glb` (136 KB). On Low quality, and if the file can't load, the simple shapes are used.
- **It feels fast:** the camera drops low and close as you speed up, the view widens, the ground rumbles through the bike (more in rock gardens), the edges blur, white speed lines rush past and the wind roars. Speed lines can be switched off in ⚙ Settings.
- **Free ride:** ride any mountain with no clock.
- **Controls:** W pedal, S brake, A and D steer, Space hold and let go to jump (pop), Shift tuck, R back on the track, C camera (chase, close, helmet, TV), Esc pause. Gamepads work (triggers pedal and brake). On phones: a joystick (push up to pedal, down to brake) and Jump, Superman, No hands and Tailwhip buttons.
- **Riding help** (⚙ Settings): Light steers along the line when you let go, brakes to the right speed before jumps and levels the bike in the air; Strong also pedals for you; Off is all you.
- **Rider and bike:** your name, race number and the colours of your jersey, helmet and bike.
- **Graphics and sound:** Low, Medium, High and Ultra. Everything is made in code: the mountains, the tracks, the trees, the crowd, the bike and the rider. The sound is made in code too: tyres, the freehub buzz, wind, landings, the crowd, air horns and cowbells, the start beeps, the helicopter and the heart monitor, plus a commentator voice you can switch off.

## 🏡 New: Villa Oliva, a house to walk through

A separate game in this repo (the racing game is unchanged): the white house on Tasoulas Alkiviadou street in Agios Athanasios, Limassol, built from the June 2026 landscape plan, with the street and the neighbourhood around it.

**▶ Play: [raggykrav-svg.github.io/Amboola/villa/](https://raggykrav-svg.github.io/Amboola/villa/)** · the whole game is [`villa/index.html`](villa/index.html)

![From Tasoulas Alkiviadou street, and the living room](media/villa-living.jpg)
![The plot from above, with the lower street in front](media/villa-views.jpg)

- **The site:** the plot (about 76 × 48 m) in terraces from the lower street (▽ 196.50) up to the upper road (▽ 204.31), with retaining walls and steps. The streets and houses around it come from OpenStreetMap; roof colours from an aerial photo.
- **The buildings:** the main house with living and dining room, kitchen round an open courtyard, covered veranda and roof terrace; the round stair tower with its curved stair down to the street; the carport; the master bedroom pavilion; the long building on the upper road with the entrance lounge, gym with table tennis and two garages.
- **The garden:** lap pool and rill, citrus walk, swimming pond with a timber sauna and a tea pavilion with a cold plunge, natural playground with a tree house and zipline, fire pit, round table for ten by the barbecue, pickleball court, outdoor gym, giant chess, play lawn with swings, greenhouse; olives, stone pines, cypresses, lemons and oranges, lavender, agaves and grasses.
- **Controls:** W A S D walk, mouse looks (click to lock), Shift runs, Space jumps, E sits (sofas, benches, the swing), N changes the time of day, M opens the map (tap a place to go there), V flies the drone. On phones: left thumb walks, right thumb looks.
- **Graphics:** Low, Medium, High and Ultra in ⚙ Settings. At dusk the lamps, pool lights, path lights, string lights and the fire come on.

## 🌴 New: GOLD TIDE, an open-world crime story in Dubai

A separate game in this repo (the racing game is unchanged): an open-world crime action game set in **Dubai**, built from the GOLD TIDE design document. The city comes from your Blender model (`dubai_city.blend`): the Burj Khalifa, Sheikh Zayed Road, Business Bay, the Marina, Palm Jumeirah, the Burj Al Arab and the desert. Every car is your hypercar, every police car is your police car and every bike is your MotoGP bike (`hypercar.blend`, `police_car.blend`, `motogp.blend`). Two leads, Camila "Cami" Ortega and Wade Harlan, get pulled into the hunt for a hard drive called the Tide Ledger. The people, companies and brands are invented.

**▶ Play: [raggykrav-svg.github.io/Amboola/goldtide/](https://raggykrav-svg.github.io/Amboola/goldtide/)** · the code is in [`goldtide/`](goldtide/) ([README](goldtide/README.md))

![The title screen over Downtown Dubai, Sheikh Zayed Road, the Marina skyline and Downtown at night](media/goldtide-hero.jpg)

- **Dubai:** about 18 × 8.5 km between the Gulf and the desert: Downtown and the Dubai Mall, Business Bay and its canal, Sheikh Zayed Road with its towers and the metro, DIFC, the Museum of the Future, the Dubai Frame, Al Quoz, Jumeirah and its beaches, the Burj Al Arab, the Marina and the Cayan Tower, Palm Jumeirah and Atlantis, and the Al Qudra desert with the Autodrome. Windows light up at night.
- **The story:** all 18 missions of Act 1, with choices, stealth, tails, chases, races, photos and fights. Acts 2 to 4 are listed in the phone and marked as not built yet.
- **The world:** 95 vehicles (cars, bikes, boats, helicopters, planes), 57 weapons, traffic, pedestrians, and wanted levels with ten police agencies.
- **Things to do:** night street races on Dubai roads, desert stunt jumps, taxi and courier jobs, fishing, cats and Tide Tokens to find, postcards of 31 Dubai sights in photo mode, random events, shops, safehouses, the metro and 15 radio stations whose music is made live in the browser.
- **Controls:** W A S D move, mouse looks and aims, F gets in and out, E interacts, P phone, M map, Esc pause. Gamepads and touch screens work too.

## The title screen 🏁

![The title screen, Settings and Challenges](media/title-screen.jpg)

The game opens on a night-time Tokyo stage made in Blender: a big 3D **AMBOOLA** logo in black and red, a striped sunset sun, the city with lit windows and Tokyo Tower, a neon grid floor, two checkered flags and two searchlights sweeping the sky. Your own car (the one you picked last time, in its paint) spins on the podium. Three buttons:

- **▶ PLAY**: go to your garage (press Enter too).
- **⚙ SETTINGS**:
  - **Graphics:** Low, High, Ultra or **HD**.
  - **Game mode:** 😊 Easy, 🙂 Medium or 😈 Hard. On Easy, race rivals drive slower, drag racers start late and the jungle lions and monkeys run slower. On Hard, everyone is quicker.
  - **Sound:** on or off.
  - **Race music:** the AMBOOLA songs, 🦂 Scorpions songs on Spotify (or your own playlist), or off.
- **🏆 CHALLENGES**: every challenge in the game and whether you did it yet: 39 missions, 9 story chapters, 20 badges and 7 secret cars. Done ones are green with a ✅, and the bar shows how many you did in all.

To come back to the title screen: in the garage press **💾 SAVE & QUIT → 🏠 TITLE SCREEN**.

## How to play

**Option 1 — just open it:** download `index.html` and double-click it. Chrome, Edge, Firefox and Safari all work.
An internet connection is needed the first time, because Three.js and the fonts load from a CDN.

**Option 2 — GitHub Pages:** in the repo go to *Settings → Pages*, choose *Deploy from a branch*, pick the branch and `/ (root)`,
then open the URL it gives you.

**Option 3 — local server:** `npx http-server .` and open `http://localhost:8080`.

## Money

You start with **$20,000** and a free **Toyota GR86**. Every other car costs its real US price, from $30,000 for the GR86 to $5.8 million for the Bugatti Divo. In the garage, cars you don't own show their price, and the big button says **BUY** when you can afford one, or how much more you need. You can only drive, race or do jobs in cars you own.

Ways to earn money:
| Job | Pay |
|---|---|
| **Races** | 1st 5% of your car's price (at least $10,000), 2nd 3% (≥ $5,000), 3rd 2% (≥ $3,500), others $1,500+. Faster, pricier cars win more. |
| **Drag races** | Win: 3% of your car's price (at least $7,500; ×1.6 for the half mile). Lose: $750. Red light: nothing. |
| **Taxi** | VIP fares, about $350–2,000 each, plus a tip for arriving fast without crashing |
| **Outlaw** | Money safes hold $2,000–8,000; you keep what you stash at a hideout (busted = you lose what you carry) |
| **Police** | Arrest the outlaw: his cash + a $3,500 reward |
| **Drift** | Drift and skill chains pay 15¢ per point when the chain is banked (up to $20,000 a chain) |
| **Stunts** | Jumps, flips, spins, barrel rolls and loops add points to your skill chain, which pays out the same way |
| **Speed cameras** | A new personal best pays $12 for every km/h over 150; beating the #1 racer on a camera pays $10,000 |
| **Night meets** | Win a street race and you win the other racer's car. If you lose, you pay the stake |
| **Desert rally** | $6,000 a finish, more for a record or a fast time, and **double in the AMBOOLA Yuki** |

Your wallet shows in yellow at the top right while driving and next to the title in the garage. It is saved in the browser. Press **💾 SAVE & QUIT** in the garage to save everything (money, cars, upgrades, your car and its paint colour, time of day) and stop. Next time you open the game, you carry on where you left off. Older saves that still held yen are converted once, at ¥150 = $1.

## Upgrades

Press **🔧 UPGRADE** in the garage (on a car you own) to tune it. Each car has its own upgrades:
| Upgrade | Levels | Per level |
|---|---|---|
| **Engine** | 5 | +7% power (more acceleration and top speed) |
| **Tires** | 5 | +5% grip: less wheelspin, faster corners, shorter braking |
| **Turbo** | 3 | +6% power, stacks with the engine |
| **Weight** | 3 | −3.5% weight |
| **Spoiler** | 3 | more downforce, so more grip at high speed |
| **Nitro** | 3 | a 2.5 / 3.5 / 4.5 s tank. Hold **SHIFT** (or **X**, the **N₂O** touch button, or gamepad **B**) for a big extra push that works even in grip-limited hypercars. It refills slowly. |

A fully tuned car with nitro is about 1–2 s quicker over the quarter mile.

Each level costs a bit more than the last, and the price scales with the car. The panel shows your power, top speed, 0–100, quarter-mile time and grip before and after, measured with the game's real physics. For example, a fully tuned GR86 (Engine 5, Tires 3) drops from 14.1 s to 12.8 s over the quarter mile.

## ⚡ Super Upgrade: engine swaps

Press **⚡ SUPER UPGRADE · エンジン**, right under 🔧 UPGRADE in the garage, on any car you own. It opens an engine shop. Buy a **V4, V6, V8, V10, V12, V16, V20 or V24** and it goes straight into the car. The V4 costs $15,000, so a brand-new game can afford it straight away. Then the car revs it for you: two blips, a pull to the limiter, and a crackle back to idle.

![The SUPER UPGRADE engine shop: a GT3 RS with a race V12 in it](media/super-upgrade.jpg)

- **Every engine fits every car:** the GR86, the Bugattis, the Teslas, the taxis, the 1950s classics.
- **A bigger engine is always faster.** Each engine makes its own power, or multiplies the car's own power, whichever is more:
  - **V4:** 450 PS or ×1.15
  - **V24:** 5,000 PS or ×2.7
  - So a small car gets the engine's full power, and a hypercar still gets the multiplier.
  - Top speed grows with the power, up to 700 km/h before the 🔧 upgrades.
- **The game checks it with its real physics:** in all 130 cars, every engine beats the one below it, and the stock engine, over 0–100 km/h and the quarter mile.
- **Every engine comes with:**
  - its own 8-speed seamless-shift gearbox, geared for the new top speed;
  - wider tyres, for more pull off the line. A car that already spins its wheels still gets quicker with every size up.
- **Electric cars** get a gearbox, an exhaust and a fuel tank (⛽ instead of ⚡). They also get 1.45× the power, because a motor's instant pull with no gear changes is worth that much.
- **Every engine sounds different:**
  - a raspy 11,000 rpm race V4 and a twin-turbo V6;
  - a deep cross-plane V8 burble;
  - screaming race V10 and V12;
  - a quad-turbo V16 whoosh and a twenty-cylinder wail;
  - the quad-turbo V24's thunder.
- **A bought engine stays with that car.** Swap between the engines you bought, or put the stock engine back, for free.
- **The 🔧 upgrades stack on top.** With every upgrade too, a V24 car reaches 700–800 km/h (a GR86 722, the Devel Sixteen 807).
- The garage, the panel and the driving HUD all show the engine in the car (**⚡ V24**).
- **Selling a car** pays back half of what its engines cost. The engines go with the car.
- **Drag bosses** always race on their stock engines.

| Engine | Price | Makes | Toyota GR86 (power · top speed · ¼ mile) | Bugatti Chiron Super Sport |
|---|---|---|---|---|
| **Stock** | — | — | 234 PS · 226 km/h · 14.12 s | 1,601 PS · 440 km/h · 8.89 s |
| **V4** | $15,000 | 450 PS or ×1.15 | 450 PS · 281 km/h · 12.13 s | 1,841 PS · 461 km/h · 8.43 s |
| **V6** | $50,000 | 700 PS or ×1.25 | 700 PS · 326 km/h · 11.57 s | 2,001 PS · 474 km/h · 8.27 s |
| **V8** | $100,000 | 1,000 PS or ×1.4 | 1,000 PS · 367 km/h · 11.22 s | 2,241 PS · 492 km/h · 8.01 s |
| **V10** | $200,000 | 1,350 PS or ×1.55 | 1,350 PS · 405 km/h · 10.93 s | 2,481 PS · 509 km/h · 7.75 s |
| **V12** | $400,000 | 1,800 PS or ×1.75 | 1,800 PS · 446 km/h · 10.62 s | 2,801 PS · 530 km/h · 7.51 s |
| **V16** | $800,000 | 2,600 PS or ×2 | 2,600 PS · 504 km/h · 10.29 s | 3,201 PS · 554 km/h · 7.28 s |
| **V20** | $1,500,000 | 3,600 PS or ×2.3 | 3,600 PS · 562 km/h · 9.96 s | 3,682 PS · 581 km/h · 6.99 s |
| **V24** | $2,500,000 | 5,000 PS or ×2.7 | 5,000 PS · 627 km/h · 9.63 s | 5,000 PS · 643 km/h · 6.67 s |

The quarter-mile times come from the game's own physics (the same test the panel runs), with no 🔧 upgrades.

## 💥 Crash mode

Press **Esc** (pause), then **💥 CRASH: OFF** at the bottom of the menu to turn it **ON**. It stays on until you turn it off. With crash mode on, crashes are realistic:

- **The car crumples where it hits.** Bigger crashes make deeper dents, and a hard head-on crash also buckles the doors and the roof. The dents stay until you repair the car.
- **Pieces fly:** paint chips, glass and plastic bits, with a glass-and-metal crunch.
- **Parts fall off:**
  - A hard crash knocks the **front or rear bumper** off, grille and lamps included.
  - A big head-on crash throws the **hood** into the air.
  - A hard side hit tears a **door** off, and you can see into the car.
  - A really big hit at a corner rips a **wheel** off. It bounces and rolls away, while the car drops onto that corner, pulls to that side and scrapes sparks from the hub.
  - The parts lie on the road for about a minute.
  - Lost parts stay lost until the car is repaired, even if you change cars and come back.
- **Slow motion:** a crash over about 40 km/h plays in slow motion, with **💥 CRASH!** and the impact speed on screen.
- **Rollovers:** a hard hit on the side of the car flips it into a roll. A huge head-on crash tumbles it over the nose. It can land on its roof, then it rolls back onto its wheels. Other hard hits spin the car round.
- **A smashed car drives badly:** a crushed front loses power and smokes.
- **🔥 Fire:**
  - A really hard crash, about 70 km/h into something solid, sets the car on fire. Flames come out of the engine, black smoke pours off it, you hear it crackle, and it loses power.
  - Press **R** for the tow truck to put it out. Leave it burning and after 12 seconds the fuel tank **explodes 💥**: a fireball throws the car into the air, blows panels off and leaves it burnt black and totaled.
- **🚗🔥 Traffic crashes too:**
  - Ram a city car hard and it gets thrown and tumbles. At about 65 km/h or more it also catches fire.
  - Every half a minute or so, a traffic car somewhere ahead of you swerves into another one. Both are wrecked and one usually catches fire.
  - A burning wreck explodes a few seconds later. Keep your distance!
- **TOTALED:** crash it badly enough (hitting a building at about 90 km/h is enough) and the car is totaled. It only has a fifth of its power and smokes even when it stands still. Press **R** and the tow truck takes it away and brings it back fixed, for free. You can also repair it in the garage.

Turn crash mode **OFF** and the cars look brand new again, and nothing dents.

## Drag races

**💀 Drag bosses:** three quarter-mile boss races against **fully upgraded** cars that react fast at the green. Each one unlocks after you beat the one before. A boss pays its big prize the first time you win, and 10% on rematches:
| Boss | Rival | Prize | You'll need about |
|---|---|---|---|
| 1 · Street King | maxed Toyota GR Yaris (10.96 s) | $40,000 | an upgraded GR Supra |
| 2 · Midnight Turbo | maxed Porsche 911 Turbo S (8.73 s) | $300,000 | a tuned supercar with nitro |
| 3 · The Final Boss | maxed Bugatti Bolide (7.08 s) | $2,500,000 | a maxed hypercar, nitro and a perfect launch |

The **🚦 DRAG RACE** button in the garage (or **RACES → 🚦 DRAG**) takes you to the **Amboola Dragway** north of Fujimi Speedway, a two-lane strip with a grandstand and a timing board. Pick the **Quarter Mile** (402 m) or the **Half Mile** (805 m). Your rival is a car with a similar quarter-mile time (a touch quicker), driven by the same physics as yours.
- **The tree:** the two white stage lights come on, then the three ambers, then **green**. Hit the throttle on green.
- **Red light:** if you press the throttle during the ambers, you jumped the start and lose.
- **Results:** reaction time, ET (elapsed time), trap speed and total for both cars. Your best ET per distance is saved.
- **Tip:** manual-gearbox cars need you to shift (Q/E). Press **M** for auto, or practise your shifts.

## Missions, daily bonus, selling cars

- **🏆 Missions** (garage button): 24 goals that pay automatically when you reach them, with a banner and a sound.
  - **Driving:** win a drag race ($2,000), win 10 drag races ($25,000), win a circuit race ($5,000), win 5 circuit races ($40,000), deliver 10 taxi passengers ($8,000), arrest 3 outlaws ($15,000), stash $50,000 as the outlaw ($20,000), bank a 2,500-point drift chain ($10,000).
  - **Building your garage:** max every upgrade on one car ($30,000), own 5 cars ($25,000), own a $1M+ car ($100,000), own a Bugatti ($250,000), have $1,000,000 in your wallet ($50,000).
  - **Exploring:** drive the Wangan Highway to Amboola Beach ($10,000), climb the Snow Pass to the Ski Village ($15,000), visit all three countries ($100,000), land the jet ($20,000).
  - **Driving fun:** land a flip ($5,000), land 10 flips ($25,000), ride a loop ($8,000), get photographed at 300 km/h ($15,000), win a night street race ($10,000), finish the desert rally ($20,000).
  - **Final goal:** beat all 3 drag bosses ($500,000).
- **📅 Daily bonus:** come back on a new day and collect free money. It grows every day you keep your streak: $5,000 on day 1, up to $20,000 on day 7 and after. Miss a day and the streak starts again.
- **💸 Sell cars:** the red **SELL** button under UPGRADE sells the car for 60% of its price plus half of what you spent upgrading it and on its ⚡ Super Upgrade engines. Tap twice to confirm. You always keep at least one car.

## Customizing · カスタム

Pick a car you own in the garage and press **🎨 CUSTOMIZE**. Everything is free, shows on the turntable straight away, is saved for that car, and goes with you when you drive.
- **Rims:** gloss black, satin black, silver, gunmetal, bronze, gold, white, red, neon blue or chrome.
- **Brake calipers:** red, yellow, acid green, blue, orange, pink, black or silver.
- **Window tint:** light, limo black, blue mirror, gold mirror or an oil-slick rainbow.
- **Decals & stickers:** racing stripes, a side stripe, a race number (each car has its own number), flames, a Tokyo livery with 東京 on the doors, a checkered band, or a set of sponsor stickers. Choose from 8 decal colours.
- **Neon underglow:** a glowing light under the car in pink, cyan, lime, purple, red, gold or ice white. It looks best at night.
- **Interior:** pick the colours inside the car, then look with the inside view (**V**):
  - **Seats:** black, racing red, tan, cream, white, ocean blue, mint, purple, orange or pink.
  - **Stitching:** red, yellow, lime, cyan, orange, pink, white or gold.
  - **Trim:** carbon fibre, brushed aluminium, gold, piano black or red.
  - **Ambient light:** glowing strips along the dashboard and doors in ice blue, neon pink, red, purple, lime, amber or white.
- **RESET** puts the car back to stock. Selling a car also clears its customizing.

The decals are painted inside the car's own paint, so they follow every curve and never flicker or float off the body.

## Feel the gas and the brake 🏎💨

Every car now *feels* its power and its brakes, and how much depends on the car:

![A Porsche Cayenne parked, at full gas and braking hard](media/feel.jpg)

- **The body moves.** Put your foot down and the car squats back on its springs. Brake hard and the nose dives, then bounces back when you stop. Soft cars (SUVs, the bus, the trucks, Rolls-Royces) move a lot, and race cars and hypercars barely move.
- **The camera feels it.** Behind the car, the camera falls back as the car pulls away and the view widens. When you brake, the camera surges towards the car and tips down. Inside the car, your head is pushed back into the seat and thrown forward under braking.
- **Shakes and jolts:** a kick at every gear change, wheelspin shudder on a hard launch, and ABS judder when you stamp on the brake at speed.
- **Rumble:** a gamepad vibrates with all of it, and with crashes too. Phones give a tiny buzz at each gear change.

Everything follows the car's real acceleration, so a Bugatti launch hits hard and the bus feels gentle.

## Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | Throttle |
| `S` / `↓` | Brake, then hold to reverse |
| `A` `D` / `←` `→` | Steer |
| `Space` | Handbrake (drift) |
| `C` | Camera: chase / far chase / **inside the car** / hood / bumper (on phones and tablets: the 🎥 button at the top) |
| `M` | Automatic ↔ manual gearbox |
| `Q` / `E` | Shift down / up (manual) |
| `T` | Time of day: day / sunset / night |
| `Y` | Weather: rain / clear |
| `U` | Season: spring / summer / autumn / winter |
| `R` | Put the car back on the road |
| In the air | `S` backflip · `W` front flip · `A` `D` spin · `Space` + `A` `D` barrel roll · `Shift` nitro rocket |
| `Enter` | Start a race at a race marker, challenge a racer at a night meet, or use a ring (ferry, bus stop, jobs, HQ) |
| `P` / `Esc` | Pause, change car, sound on/off |
| `H` | Show controls |

Gamepads work too: RT/LT for throttle and brake, the left stick steers, A is the handbrake, Y changes camera, LB/RB shift, and Start pauses. On phones and tablets, touch buttons appear on screen.

## Cars

**🔍 Search:** the box above the car list in the garage finds any car. Type a name, a brand or a kind of car (`lambo`, `911`, `ferrari sf`, `electric`, `suv`, `f1`) and the list shows only the cars that match. Press Enter to pick the first one, Esc or ✕ to show all the cars again, and **/** to jump to the box.

**GT:** 911 GT3 RS · 911 GT3 · 911 GT3 Touring · 911 S/T · 911 GT2 RS · 911 Turbo S · 718 Cayman GT4 RS · 718 Spyder RS · 911 Dakar
**Hypercar:** 918 Spyder
**Electric:** Taycan Turbo GT
**SUV:** Cayenne Turbo GT · Cayenne Turbo E-Hybrid · Macan Turbo Electric
**Lamborghini:** Revuelto · Aventador SVJ · Temerario · Huracán STO · Huracán Sterrato · Urus Performante
**Ferrari:** SF90 Stradale · LaFerrari · 812 Competizione · 12Cilindri · 296 GTB · F8 Tributo · Purosangue
**McLaren:** W1 · Senna · P1 · 765LT · 750S · Artura · GTS
**Bugatti:** Tourbillon · Chiron Super Sport · Chiron Pur Sport · Divo · Veyron Super Sport · Bolide
**Koenigsegg:** Jesko Absolut · Jesko Attack · Regera · Gemera · CC850 · Agera RS
**Toyota:** GR Supra · GR86 · GR Yaris · GR Corolla · Land Cruiser GR Sport · GR GT
**Tesla:** Roadster (next-gen) · Roadster (2008) · Model S Plaid · Model 3 Performance · Model X Plaid · Model Y Performance · Cybertruck Cyberbeast · Cybercab 🤖

The Teslas have their own body shapes: glass roofs, smooth grille-less noses, and a flat-panel Cybertruck with a full-width light bar. They also get extra paints: Pearl White, Ultra Red, Stealth Grey, Quicksilver, Deep Blue, and brushed Stainless Steel for the Cybertruck. The next-gen Roadster uses Tesla's announced prototype figures (0–100 km/h in 1.9 s, 400 km/h).

The Lamborghinis have sharp, angular wedge bodies. The Ferraris come in three shapes: curvy mid-engine berlinettas, long-nosed front-engine V12 GTs, and the Purosangue. Both brands get their own paints: Verde Mantis, Arancio Borealis, Viola Pasifae, Rosso Corsa, Giallo Modena and Blu Pozzi.

The McLarens have a low mid-engine body with a teardrop cabin. The Bugattis have a wide, rounded body with the horseshoe grille, and the Bolide is a very low track car. The new paints are Papaya Orange, Volcano Blue, Bugatti Blue and Argent Silver. The Bugatti Tourbillon (2.0 s to 100 km/h, 445 km/h) and the track-only Bolide (500 km/h) are the fastest cars in the game.

### See-through windows, seats and number plates (like Forza Horizon 5) 🪟

![Before and after: see-through windows, the cabin inside, and a Japanese number plate](media/forza-cars.jpg)

Every Blender car you can drive now has:
- **Real windows you can see through.** They have a dark tint and a black band round the edge, like real car glass. The window tint in Customize still works: *Limo black* hides the inside, *Light* shows it all.
- **A cabin inside:** seats with headrests and side bolsters, a dashboard with glowing screens, a steering wheel on the right (like Japanese cars), a centre console and a gear lever. Long cars like the bus get rows of seats. The Tesla Cybercab drives itself, so it has just two seats and one big screen: no steering wheel, no dials and no gear lever, inside and out.
- **Wing mirrors** with a rounded housing, chrome mirror glass and a slim arm to the door.
- **Japanese number plates** on the front and the back: a white plate with green letters showing the town (品川, 横浜, 富士山…), a class number, a hiragana and a number like `50-43`. Each car always keeps its own number.

When you sit inside the car (C), you see the brand's own cockpit instead.

### The Blender Porsches

![All 14 Porsches built in Blender](media/porsches-blender.jpg)

All 14 Porsches are real 3D models built in [Blender](https://www.blender.org/). Each one is made entirely by Python script, at its real dimensions (length, width, height, wheelbase and wheel sizes). 

**The 911s are traced from the real car.** Their shape comes from a measured 1:25 drawing of the 992 GT3 RS (side, top, front and back views). Its wheelbase came out at exactly the real 2,457 mm, so the scale is right. The roof line, the window shapes, the wide rear hips, the round headlights that bulge out of the front fenders, the thin light bar and the bumpers all follow that drawing. All seven 911s (GT3 RS, GT3, GT3 Touring, S/T, GT2 RS, Turbo S and Dakar) share this new body.

Each car has its own details:

| Car | What makes it look right |
|---|---|
| **911 GT3 RS** | Swan-neck wing with DRS flap, hood vents, fender louvres, carbon roof |
| **911 GT3** | Narrower body, single swan-neck wing, hood nostrils |
| **911 GT3 Touring** | No wing, just a pop-up spoiler, silver window trim |
| **911 S/T** | Carbon hood and roof, ducktail, bronze magnesium wheels |
| **911 GT2 RS** | Huge wing on uprights, NACA ducts, fender gills, big titanium pipes |
| **911 Turbo S** | Wide body with big intakes in the rear fenders, active wing, square pipes |
| **911 Dakar** | Raised on all-terrain tyres, black arch cladding, roof rack with spotlights, red tow hooks |
| **718 Cayman GT4 RS** | Mid-engine body, big side intakes, air intakes in the rear side windows, swan-neck wing |
| **718 Spyder RS** | Open top with seats and steering wheel, low windscreen, humps behind the seats, ducktail |
| **918 Spyder** | 1.17 m tall, carbon roof panels, flying buttresses, exhausts that exit on top |
| **Taycan Turbo GT** | 4 doors, 4-point LED headlights, carbon roof, aero wheels |
| **Cayenne Turbo GT** | Coupé roofline, carbon roof, roof and tailgate spoilers, centre titanium pipes |
| **Cayenne Turbo E-Hybrid** | Tall SUV roof with roof rails and spoiler, twin double pipes |
| **Macan Turbo Electric** | Split headlights (thin LED strip on top, main lights below), glass roof, no exhausts |

They all have the full-width light bars, gloss-black window trim, forged wheels and coloured brake calipers.

In the game you can still change the paint, the brake lights and headlights still glow, and the wheels still spin and steer. If a model can't load, the game falls back to the old built-in shape.

![The 911 GT3 RS in close-up: front, rear, side, and in the game's garage](media/gt3rs-blender.jpg)

**How the models are made:**
- [`models/blender/carkit.py`](models/blender/carkit.py) holds the building blocks:
  - **Body:** smooth curved surfaces lofted through a table of cross-sections.
  - **Cut-outs:** wheel wells and cockpits cut out of the body.
  - **Details:** glass, vents and lights projected onto the body surface.
  - **Parts:** wings, swan necks, mirrors, exhausts and wheels.
  - **Finishing:** see-through windows with a cabin behind them (`open_cabin`) and number plates (`number_plates`), added to every car automatically.
- [`models/blender/carshape.py`](models/blender/carshape.py) draws a body from a car's real measurements and a few outline points (see [Real shapes](#real-shapes-for-every-car-)).
- [`models/blender/porsches.py`](models/blender/porsches.py) describes each car using those blocks.

To change a car, edit its section and rebuild it ([Blender 4.2](https://www.blender.org/download/) or newer):

```bash
blender -b --factory-startup --python models/blender/porsches.py -- --car gt3rs              # one car
blender -b --factory-startup --python models/blender/porsches.py -- --car all                # all 14 (about 2 minutes)
blender -b --factory-startup --python models/blender/porsches.py -- --car 918 --renders renders/ --sheet
```

Each car is written to `models/<id>.glb`, plus `models/<id>.glb.js` (the same model as a script file, so double-clicking `index.html` still works).
- `--renders` saves studio pictures from Blender's Cycles renderer.
- `--sheet` puts several views in one picture.
- `--blend car.blend` saves a file you can open and edit in Blender.

### The Blender Lamborghinis and Ferraris

![All 13 Lamborghinis and Ferraris built in Blender](media/supercars-blender.jpg)

The 6 Lamborghinis and 7 Ferraris are Blender models too. They are made the same way, in [`models/blender/supercars.py`](models/blender/supercars.py). The Lamborghinis have sharp, folded wedge shapes; the Ferraris have soft, flowing curves.
- **Lamborghini:** Y-shaped LED lights, hexagonal exhausts and black rear grilles.
  - The **Aventador SVJ** and **Huracán STO** get big wings on posts (the STO also has a roof scoop and a shark fin).
  - The **Huracán Sterrato** is raised on off-road tyres, with light pods on the nose and roof rails.
  - The **Urus Performante** is the sharp-edged super SUV.
- **Ferrari:** slim swept headlights.
  - The **SF90** has high-exit pipes and the **LaFerrari** three centre pipes.
  - The **296 GTB** has a ducktail and one centre pipe, and the **F8** has round twin tail lights.
  - The **812 Competizione** has its louvred rear window, and the **12Cilindri** the black band across its nose.
  - The **Purosangue** is the four-door Ferrari.

```bash
blender -b --factory-startup --python models/blender/supercars.py -- --car all     # or --car svj,f8
```

### The Blender McLarens and Bugattis

![All 13 McLarens and Bugattis built in Blender](media/hypercars-blender.jpg)

The 7 McLarens and 6 Bugattis are Blender models too, in [`models/blender/hypercars.py`](models/blender/hypercars.py).
- **McLaren:** teardrop cabins, "eye socket" headlights, and the intake scooped into each door.
  - The **Senna** has a huge two-part wing and glass door panels, and the **P1** a big active wing.
  - The **765LT** has a longtail lip and four centre pipes, and the **Artura** one high centre pipe.
  - The **GTS** is the grand tourer with a glass hatch.
- **Bugatti:** the horseshoe grille, the C-shaped line on each side, a spine over the roof, four-point lights and quad centre pipes.
  - The **Chiron Pur Sport** and **Divo** have fixed wings; the Divo also has a roof fin and fin-shaped tail lights.
  - The **Veyron** has round tail lights and roof scoops.
  - The **Bolide** is a 1 m-tall track car with X lights, a roof scoop, a shark fin and a giant wing.

```bash
blender -b --factory-startup --python models/blender/hypercars.py -- --car all     # or --car senna,bolide
```

### The Blender Teslas

![All 7 Teslas built in Blender](media/teslas-blender.jpg)

The 8 Teslas are Blender models too, in [`models/blender/teslas.py`](models/blender/teslas.py). That makes **every one of the 47 cars** a Blender model. The Teslas have smooth noses with no grille, slim swept headlights, glass roofs, flush door handles and aero wheels.
- The fronts have LED eyebrow lamps with twin projectors, a lower intake with a body-coloured bar, and air curtains at the corners.
- The **Model S** and **Model 3** are sleek sedans; the **Model Y** and **Model X** are crossovers. The X has its huge windscreen running over the front seats and falcon-wing door seams.
- The **next-gen Roadster** has a removable glass roof, and the **2008 Roadster** is an open two-seater with a roll hoop.
- The **Cybertruck** is built from flat stainless-steel panels with sharp edges, full-width light bars front and back, black arch cladding and off-road tyres.
- The **Cybercab** is a gold two-seat robotaxi: one big butterfly door each side, a glass roof, thin light bars right across the nose and the tail, closed aero wheel covers, and no steering wheel inside.

```bash
blender -b --factory-startup --python models/blender/teslas.py -- --car all     # or --car cyberbeast
```

### Koenigsegg and Toyota

![Koenigsegg and Toyota cars built in Blender](media/koenigsegg-toyota-blender.jpg)

Two more brands, built in Blender the same way: [`models/blender/koenigsegg.py`](models/blender/koenigsegg.py) and [`models/blender/toyota.py`](models/blender/toyota.py).
- **Koenigsegg:** Jesko Absolut (480 km/h, rear fins), Jesko Attack (huge swan-neck wing), Regera (Direct Drive hybrid), Gemera (four-seat mega-GT), CC850 (6-speed manual, turbine wheels) and Agera RS (the 447 km/h record car). They share a narrow bubble canopy with a carbon targa roof, ring tail lights and a high centre exhaust.
- **Toyota GAZOO Racing:** GR Supra (turbo straight-six, ducktail), GR86 (boxer, manual), GR Yaris and GR Corolla (rally hot hatches, manual, AWD), Land Cruiser GR Sport (raised on off-road tyres, chrome-bar grille, roof rails) and GR GT (front-mid V8 hybrid flagship).

They have their own engine sounds: the Supra's straight-six, the GR86's boxer rumble and the GR Yaris/Corolla three-cylinder. They also bring new paints: Tang Orange, Naked Carbon, Emotional Red, Nitro Yellow and Precious Metal.

Each car's physics is built from its real published figures: power, weight, redline, top speed, drivetrain and gear count. From those the game works out a torque curve, gear ratios and drag. For example, the GT3 RS reaches 100 km/h in about 3.2 s. The cars also have their own gearboxes (PDK, manual or single-speed EV), rev limiters, traction limits, downforce, brake distances, drifting and body roll. There are 30 paint colours.

### BMW, Audi and the Devel Sixteen
All made in Blender (`models/blender/bmw_audi.py`) and listed at the bottom of the garage.

| Car | Power | Top speed | 0–100 | Price |
| --- | --- | --- | --- | --- |
| BMW M2 | 480 PS | 285 km/h | 4.0 s | $65,000 |
| BMW M4 CSL | 550 PS | 307 km/h | 3.6 s | $140,000 |
| BMW M5 (V8 hybrid saloon) | 727 PS | 305 km/h | 3.5 s | $121,000 |
| BMW XM Label (super-SUV) | 748 PS | 290 km/h | 3.8 s | $185,000 |
| Audi R8 V10 GT | 620 PS | 320 km/h | 3.4 s | $250,000 |
| Audi RS 6 Avant GT (estate) | 630 PS | 305 km/h | 3.3 s | $165,000 |
| Audi RS e-tron GT performance (electric) | 925 PS | 250 km/h | 2.5 s | $170,000 |
| Audi RS Q8 performance | 640 PS | 305 km/h | 3.6 s | $140,000 |
| **Devel Sixteen** (quad-turbo V16, from Dubai) | **5,005 PS** | **560 km/h** | **1.8 s** | $2,000,000 |

BMWs have the twin kidney grille, Audis have the big Singleframe grille with the four rings (and the R8 has its carbon sideblades and a big wing), and the Devel Sixteen has a long fighter-jet canopy, two tail fins and one huge V16 exhaust.

### Mercedes-AMG and Rolls-Royce
Made in Blender too (`models/blender/merc_rolls.py`).

| Car | Power | Top speed | 0–100 | Price |
| --- | --- | --- | --- | --- |
| Mercedes-AMG GT Black Series | 730 PS | 325 km/h | 3.2 s | $325,000 |
| Mercedes-AMG ONE (a Formula 1 engine!) | 1,063 PS | 352 km/h | 2.9 s | $2,700,000 |
| Mercedes-AMG G 63 (the "brick") | 585 PS | 240 km/h | 4.5 s | $180,000 |
| Mercedes-AMG C 63 S E PERFORMANCE | 680 PS | 280 km/h | 3.4 s | $85,000 |
| Rolls-Royce Phantom | 571 PS | 250 km/h | 5.3 s | $460,000 |
| Rolls-Royce Cullinan (SUV) | 600 PS | 250 km/h | 5.2 s | $400,000 |
| Rolls-Royce Spectre (electric) | 584 PS | 250 km/h | 4.5 s | $420,000 |

The Mercedes cars have the vertical-slat grille with the three-pointed star. The G 63 has round lamps, side pipes and a spare wheel on the back. The Rolls-Royces have the tall chrome grille and the little silver Spirit of Ecstasy on the bonnet.

### Ford, Chevrolet, Nissan, Honda and Pagani
Made in Blender (`models/blender/more_brands.py`): the **Ford Mustang Dark Horse** (5.0 V8, manual, three-bar tail lights, $60,000), the **Chevrolet Corvette Z06** (mid-engine flat-plane V8, 680 PS, $115,000), the **Nissan GT-R NISMO** "Godzilla" (four round tail lights, 600 PS, $220,000), the **Honda NSX Type S** (hybrid V6, 608 PS, $170,000) and the **Pagani Utopia** (twin-turbo V12 with a manual gearbox and the four-pipe exhaust, 864 PS, $3,100,000).

### The classics 🏁 (1954–1973)
![The Toyota 2000GT, Jaguar E-Type, Ferrari 250 GTO, Mercedes-Benz 300 SL and Porsche 911 Carrera RS 2.7, photographed in Blender](media/classics.jpg)

Made in Blender (`models/blender/classics.py`) from each car's real length, width, height, wheelbase and tyre sizes. They have what makes an old car look old: thin chrome bumpers, round lamps in chrome rings or under glass covers, wire wheels with knock-off spinners, tall narrow tyres and chrome window frames. None of the modern add-ons: no carbon splitter, no diffuser, no shark-fin aerial. They drive like old cars too, with four- and five-speed manual gearboxes, slower gear changes and much less grip than a modern car. Each one reaches 100 km/h in its real time (the physics bench gives 8.6 s for the 2000GT and 6.0 s for the 250 GTO) and goes as fast as the real one. Find them at the end of the garage list, under **CLASSICS**.

| Car | Year | Engine | Power | Weight | Top speed | 0–100 | Price |
|---|---|---|---|---|---|---|---|
| Toyota 2000GT | 1967 | 2.0 L twin-cam straight-six | 150 PS | 1,120 kg | 220 km/h | 8.6 s | $1,200,000, or win it in 🏁 Grandpa's Classics |
| Jaguar E-Type | 1961 | 3.8 L straight-six | 269 PS | 1,234 kg | 241 km/h | 7.1 s | $280,000 |
| Ferrari 250 GTO | 1962 | 3.0 L V12 | 300 PS | 1,000 kg | 280 km/h | 6.1 s | $48,400,000 |
| Mercedes-Benz 300 SL "Gullwing" | 1954 | 3.0 L fuel-injected straight-six | 215 PS | 1,295 kg | 250 km/h | 8.8 s | $1,600,000 |
| Porsche 911 Carrera RS 2.7 | 1973 | 2.7 L flat-six | 210 PS | 975 kg | 245 km/h | 5.8 s | $950,000 |

The 250 GTO is one of the most valuable cars in the world (only 36 were made); the 2000GT was Japan's first supercar (351 were made). The straight-sixes have their own engine sound.

### HD photos from Blender 📸

The game's own car models, photographed in Blender's Cycles renderer at full HD (1920 × 1080), like the pictures in a car magazine. **130 cars have one:** every car in the garage except the secret AMBOOLA Golden Tora and the year-3000 Enforcer. That includes the challenge special editions, the seven F1 teams, the five classics, the AMBOOLA Helicopter and the AMBOOLA Jet, each in its own garage colour. Every picture is in [`media/hd-cars/`](media/hd-cars/).

![HD Blender photos of every car in the garage](media/hd-cars.jpg)

![The 911 GT3 RS at golden hour](media/hd-cars/gt3rs-sunset.jpg)

![The Koenigsegg Jesko on a wet neon street](media/hd-cars/jesko-neon.jpg)

![The McLaren W1 in the photo studio](media/hd-cars/w1-studio.jpg)

**In the garage:** a car with HD photos shows them as small pictures in its info panel. Tap one to see it full screen, then flip through all of them with the arrows (or ← →). **🚗 SEE IT IN THE GARAGE** picks the car in the photo, and Esc closes. Every other car has a **📸 HD PHOTO GALLERY** button.

There are three sets to shoot a car on:
- **Studio:** a dark photo studio with a big soft light overhead, long strip lights that draw bright lines along the car's sides, blue and orange rim lights, and a glowing backdrop, on a glossy floor.
- **Sunset:** golden hour on an empty desert road, with a low sun, long shadows, puddles that mirror the car, and mountains in the haze.
- **Neon:** a wet street at night with pink and blue neon tubes reflecting in the paint and the puddles.

Every car gets real car-paint shading for the photos: tiny metal flakes under a mirror-smooth clear coat, see-through windows with the seats and dashboard behind them, carbon-fibre weave, rubber tyres and glowing lamps. The front wheels are turned towards the camera, and the number plates show the same Japanese number as in the game.

To take a photo of any car (Blender 4.2):

```bash
blender -b --factory-startup --python models/blender/supercars.py -- --car sf90 --photo photos/ --looks studio,sunset,neon --views front34,rear34
```

`--looks` picks the sets, and `--views` picks the angles (`front34`, `rear34`, `side`, `low`, `front`, `top`). `--samples` and `--size` set the quality (default 128 and `1920x1080`; the garage photos use 64, which is just as clean). A full-quality photo takes about 4–8 minutes on a 4-core computer, so try `--samples 16 --size 960x540` first for a quick preview.

`--paint '#hex'` paints the car another colour, and `--key` saves the photo under another car's name. That's how the special editions and the F1 teams are photographed on their base car; the F1 teams also use `--livery '#hex' --helmet '#hex'`. The helicopter and the jet aren't car-kit models, so they have their own commands:

```bash
blender -b --factory-startup --python models/blender/photo.py -- --heli --photo photos/
blender -b --factory-startup --python models/blender/photo.py -- --glb jet.glb --key amboolajet --photo photos/ --looks sunset
```

The jet only exists in the game's three.js code, so `jet.glb` is exported from the running game first (`.claude/skills/run-amboola/jet-export.js`). When a new photo is added to `media/hd-cars/` (with its thumbnail in `thumbs/`), `python3 .claude/skills/run-amboola/hd-photos.py` updates the garage's list.

## 🤖 The Tesla Cybercab ($20,000)

The Cybercab drives itself!
1. Pick it in the garage and press **DRIVE**. The map opens straight away: **where do you want to go?** Search for a place or click anywhere on the map.
2. Press **🤖 DRIVE ME THERE**. Now choose **how fast** it may go, from 30 km/h up to its top speed of 200 km/h.
3. Sit back. The Cybercab follows the GPS arrows: it keeps to the left lane, slows down for corners, waits behind cars or overtakes them, and turns round if it has to. It can drive to every place on the map: across Tokyo, up Mt. Amboola, to the beach, the snow and all the countries (but not to the Moon).
- The bar at the top shows where it is going. **−** and **+** change the speed, **■ STOP** (or brake, or steer) gives you back the wheel.
- When it arrives, press **🗺 WHERE NEXT?**.
- **Races:** in a race the Cybercab drives your **best race on that track**, from any car you ever raced there, exactly the way you drove it. If you have no best race there yet, it drives its own racing line. Press **🙌 TAKE THE WHEEL** to drive the rest yourself.
- **🚀 Race mode:** the Cybercab works out how fast the quickest hypercar in the race can go, and then drives just fast enough to **win**: it beats the Bugattis, the Koenigseggs and even the Shadow King. (If you take the wheel, race mode switches off.)
- **Launch control:** 0–100 km/h in **1.2 seconds**.

## 🚀 The flying Tesla Roadster

The new **Tesla Roadster** has rocket thrusters! While you drive it, press **V** (or the **🚀 FLY** button) and it lifts off on four blue flames.
- **W / S** fly forwards and backwards, **A / D** turn, **Space / ↑** go up, **Shift / ↓** go down. On a phone: gas, brake, left, right, handbrake = up, nitro = down.
- Top speed in the air: **500 km/h**. Fly over the skyscrapers, out to sea or all the way to the countries.
- Land on a street and you drive on at the speed you touched down. Land on a roof to park up there.

## 💥 Smash things (like Forza Horizon 5)

![A lamp flying, a London phone box smashed, sparks off a wall](media/smash.jpg)

Crash into almost anything except a building and it breaks!
- **What breaks:** trees, palm trees, cherry trees and the pines in the Swiss Alps and round Mt. Fuji. Also street lamps (in every country), vending machines, London's red phone boxes, beach umbrellas, Paris café umbrellas, the snow village lanterns, the neon poles at the night meet, and the tyre stacks in the Stunt Park.
- **How things break:** heavy things like trees snap and topple over the way you hit them. Lighter things (lamps, phone boxes, umbrellas, tyres) are thrown ahead of the car, tumbling through the air, bouncing and landing on their side. Pieces and dust fly everywhere, and each thing has its own sound: crack-thud for wood, a metal clang, glass crunch, a rubber thump.
- **Fast or slow:** smash things at speed and you blast straight through, only losing a little speed (more for a tree than for an umbrella). Creep into them slowly and you just bump them.
- **Buildings, walls and big rocks don't break:** hit one hard and sparks fly, dust puffs up, the camera shakes and the car stops.
- Broken things grow back the next time you come by.
- **City cars** you ram hard (about 30 km/h faster than them) get **WRECKED**: they fly up, tumble and land on their wheels, their side or their roof, smoking. A tow truck takes them away after a while.
- Every smash gives you skill points: 🌴 TIMBER!, 💡 LAMP DOWN, 🥤 VENDING SMASH, ☎️ PHONE BOX SMASH, ⛱️ UMBRELLA SMASH, 🛞 TYRE WALL, 🚧 POLE DOWN, 💥 WRECKED!

## 🏎 More driving fun

![Stunts, dents, speed cameras, night meets and the Dubai desert](media/driving-fun.jpg)

### Stunt ramps and loops 🛹
- **AMBOOLA Stunt Park:** two city blocks right next to where you start (on your left, behind the big orange sign). It has a kicker that sends you over the road onto a landing ramp, a Hot-Wheels-style **loop**, a tabletop, a kicker back the other way, and a little flip wedge.
- **In every country** the streets have no traffic, so the ramps are right on the roads: a **street jump** over a crossroads, a **loop**, a **MEGA RAMP** (fly about 20 m high) and flip wedges. The orange shapes on the map show where they are.
- **Tricks:** in the air press **S** for a backflip, **W** for a front flip, **A/D** to spin, and **Space + A/D** to barrel roll. Nitro fires you along like a rocket. If you hold the gas when you leave the ramp, the car flies straight until you let go, so you don't flip by accident.
- **Points:** air time, distance and height, plus 2,200 for each flip, 1,600 for each roll and 1,100 for each 360° spin. Combos are worth more, and a **PERFECT LANDING** gives ×1.5. Land on your roof and it's a **WIPEOUT**: the chain is lost and the roof gets dented.
- **Loops:** go in at about **70 km/h or more** and you ride all the way round (+2,500). Too slow and you roll back, or fall off the top.

### Car damage 🔧
**Now switched off:** crashing never damages your car any more, and old dents are gone. (To bring damage back, set `NO_DAMAGE = false` in index.html.) How it worked:
- Crashes dent the car exactly where it was hit: the **front or rear bumper**, the **doors** on either side, or the **roof** after a wipeout. The bodywork really bends and gets scuffed.
- A small car picture next to the speedometer turns yellow, orange and red as each part gets hurt. A smashed front smokes and loses a little power.
- Dents stay on the car (they are saved). Fix them in the garage with **🔧 REPAIR DENTS**. The price depends on the damage and on how expensive the car is.

### Speed cameras 📸 (オービス)
- Seven camera gantries: two on each sea bridge (Cyprus, Italy, Dubai) and one on the Wangan Highway.
- Drive at one fast and it **FLASHES**: you get a photo of your car with your speed printed on it, the camera's LED board shows your speed, and you go on its leaderboard against the AMBOOLA street racers (the top one is over 400 km/h).
- See every board and your best photos with **📸 SPEED CAMS** in the garage or the pause menu.

### Night street-race meets 🌙
- After dark (press **T**, or **🌙 NIGHT MEET** in the pause menu, which also sets a GPS route), street racers park their neon cars in the **Stunt Park** and in the new **harbour car park**.
- Stop in front of them and press **Enter** (or tap the pink sign) to see three racers. Each one shows their car, its power and your stake.
- The race goes to a finish across the city: follow the arrows, or take any shortcut you like. **Win and their car is yours**, in their colour and with its neon underglow. **Lose and you pay the stake.** If you already own that car, you win money instead.
- There are 9 racers, from Midnight Sora in a GR Yaris to **The Midnight King** in a Bugatti Chiron Super Sport.

### Dubai desert 🏜 (for the AMBOOLA Yuki)
- Drive east out of Dubai town (or pick **Dubai Desert** on the map) into nearly 2 × 1.5 km of golden dunes. They have gentle slopes on one side and steep drops on the other, so you **fly off the crests**.
- **Soft sand:** low supercars slide about and slow down, AWD cars cope, and rally cars keep their grip. The **AMBOOLA Yuki** is best of all, followed by the 911 Dakar, the Huracán Sterrato and the Land Cruiser. Sand flies up behind the wheels.
- **The desert rally:** drive through the start arch and race through **10 flag gates**. The next gate has a gold light beam, and the HUD arrow points to it. Your best time is saved, and the prize is **doubled in the Yuki**.
- An oasis you can splash through, palm trees, rocks, and camels with red saddle blankets. The camel was made in Blender (`models/blender/camel.py`).

## 🌍 Everything new: the big update

### Six countries and Mt. Fuji
- **Paris 🇫🇷:** the Eiffel Tower, the Arc de Triomphe and a café square.
- **New York 🇺🇸:** glass skyscrapers, the Empire State Building, Central Park and the Statue of Liberty on her island.
- **Swiss Alps 🇨🇭:** wooden chalets with snowy roofs, fir trees, a village church, a fondue hut and huge snowy peaks with the twisted Matterhorn. It snows there and the roads are slippery.
- **Mt. Fuji up close 🗻:** drive out of the **west edge** of Tokyo through the green **FUJI FIVE LAKES** gate. A 5.4 km road through cedar forest takes you to a lake village right under the mountain: Lake Kawaguchi with a red torii in the water, the five-storey **Chureito pagoda** among cherry trees, an onsen with steam, old houses and paper lanterns. The jet can land there too. Getting there completes **FUJI-SAN** (+$50,000), and visiting all six countries completes **GLOBETROTTER** (+$200,000).

### Getting around
- **Bridge traffic:** cars and trucks drive on all the sea bridges.
- **The AMBOOLA Ferry ⛴:** stop in the blue ring at the **Ferry Terminal** on the harbour road (between the Italy and New York bridges), pick a country and buy a **$1,500 ticket**. Your car rides on the open deck while the ferry sails out, and it docks on the south shore of the country. Every country has a ferry back. Press **Enter** to skip the trip. **SAILOR** mission: 3 trips.
- **The jet takes off and lands on runways:** it starts at the west end of **Tokyo Airport** (north of the city) or the country's airstrip. Hold **W** to race down the runway; it lifts off at about 260 km/h. Press **L** near an airport and the autopilot flies the approach, lands, and brakes to a stop.

### Things to do in every country
- **Grand Prix:** a 2-lap street race against 3 rivals. $25,000 to win.
- **Delivery jobs:** pizza in Italy, souvenirs in Cyprus, gold in Dubai and more, with 3 drops against the clock.
- **🌍 World Race ($1,000,000):** from the harbour in Tokyo over the sea to Italy, round the town, all the way back, along the harbour and over to Dubai. About 60 km against 3 rivals.
- **Police everywhere 🚨:** police cars wait with radar on the bridges (200 km/h limit), in every town (130) and on the Wangan. Speed past one and it chases you. Get **400 m** away for 3 seconds to escape (and get paid), or stop near it and you're **BUSTED** and pay a fine.

### The AMBOOLA City Bus 🚌 ($250,000)
- A 50-seat yellow bus, made in Blender (`models/blender/bus.py`), at the bottom of the AMBOOLA list in the garage.
- Stop at a **🚌 bus stop** (Tokyo harbour, every country's town gate, Mt. Fuji) and pick where to go. 50 passengers climb aboard, and the GPS shows the way.
- You earn **$2,000 per passenger**, and more for long trips. Crashes scare passengers off! **BUS DRIVER** mission: carry 200 people.

### AMBOOLA HQ and the Trophy Room 🏆
- AMBOOLA has a glass headquarters next to the GT Center. Your **seven best cars** stand on turning platforms on its two floors, and a **gold cup** appears on the trophy shelf for every mission you finish.
- Stop in the gold ring outside to open the **Trophy Room**: your cars, places visited, secret cars found, records, every trophy, and hints for the secret cars.

### Secret cars 🔑
- A rare car is hidden in **every country and at Mt. Fuji**, under a dusty cover with a faint gold shimmer. Drive up to it slowly and it's yours! If you already have that car, you get a big cash reward instead.
- The hints are in the Trophy Room. Find all 7 for **TREASURE HUNTER** (+$500,000).

### Story mode 📖
- Nine chapters, from **a poor taxi driver** with one old car to **the boss of AMBOOLA**: taxi rides, your first race wins, crossing the sea, buying a bus, outrunning the police, finding a secret car, the World Race, and finally the Tora Zero.
- Your current goal is shown under the car name. Tap it to read the story so far. Each chapter pays a reward.

### Seasons 🌸☀️🍁❄️
- **Spring:** cherry blossom and pink petals falling. **Summer:** deep green trees. **Autumn:** red and gold trees and leaves blowing about. **Winter:** snow falling on Tokyo, white parks, and slippery roads.
- The game starts on the season of the real month. Press **U** (or **SEASON** in the pause menu) to change it.

### Even more fun 🎉
- **⭐ Daily challenge:** a new mini-mission every day (jump 40 m, reach 300 km/h, take the ferry…) for $30,000. It is shown under your story goal.
- **📷 Photo mode:** press **F** (or PHOTO MODE in the pause menu). Swing the camera round your car, pick a filter and **save the picture**.
- **📻 Radio:** press **B** to switch between AMBOOLA FM, TOKYO LO-FI and HIGHWAY ROCK. The music is made live by the game.
- **⛽ Fuel:** a tank lasts about 90 km. Fill up at a gas station (4 in Tokyo, one in every country town and at Fuji). If it runs out, press **R** for roadside help ($500).
- **🫧 Car wash:** sand, snow, rain and jungle mud make your car dirty; the AMBOOLA Car Wash next to the Stunt Park (or the Jungle Car Wash in South Africa) makes it shine.
- **🔧 Tuning shop (in CUSTOMIZE):** rear wings (up to a MEGA wing), aero and rally body kits, neon wheels, and loud exhausts that pop flames.
- **🐕 Pet dog:** turn on the Shiba in CUSTOMIZE → Pet. It rides with its head out of the window and barks at the police. Made in Blender (`models/blender/dog.py`). The cat was switched off once, because it stuck out of the door of low cars. It now fits, and you can pick it again in CUSTOMIZE → Pet.

![The inside view: dashboard, dials, steering wheel and mirror](media/inside-view.jpg)

- **🎥 Inside the car:** press **C** (or 🎥 on a phone) until it says INSIDE. You sit in the driver's seat and look out over the bonnet. There is a dashboard with live dials (speed, gear and a rev light bar), a steering wheel with your red gloves that turns when you steer, a middle screen, a rear-view mirror, the windscreen pillars, the roof and the doors. Every car gets a cockpit that fits its shape. Mud on the screen splats right in front of you.

![Inside a Porsche, Ferrari, Bugatti, Pagani, Mercedes-AMG and Rolls-Royce](media/brand-interiors.jpg)

- **🏎 Real brand interiors:** each brand has its own cockpit, made in Blender from photos and descriptions of the real cars (`models/blender/interiors.py`). The dials are drawn live in that brand's style.
- **✨ HD cockpits:** every cockpit is sculpted, not built from boxes:

  ![The 911 GT3 RS cockpit before and after the HD redesign](media/inside-view-hd.jpg)

  - **Dashboard:** smooth and curved round you, with contrast stitching along its edge, a metal or carbon trim band, and (in the cars that have it) a thin line of ambient light.
  - **Dials:** a stitched, curved hood over them.
  - **Doors:** rolled, stitched tops with chrome handles.
  - **Around you:** rounded pillars, sun visors, a frameless mirror, cup holders, and sculpted bucket seats (carbon shells in the track cars).
  - **Steering wheel:** thumb grips, stitching, an airbag pad, button panels and metal shift paddles.

  In the game the materials look real too. The leather has a soft sheen and a fine grain, Alcantara and Race-Tex look velvety, carbon fibre shows its woven pattern under a clear coat, the metal is finely brushed and piano black is glossy. A soft daylight fills the cabin (it follows the time of day), and the glossy parts reflect the street. On Ultra and HD graphics the dials and screens are drawn twice as sharp.
  - **Porsche 911 GT3 RS:** five round dials, a Race-Tex dash with yellow stitching, carbon bucket seats, and four mode dials and a yellow stripe on the wheel.
  - **Tesla:** a yoke and one big screen (the Cybercab has no steering wheel at all!).
  - **Lamborghini Revuelto:** a hexagon of light for the revs, the Y-shaped frame round the middle screen, the passenger's own screen, four rotary dials on the wheel and a red flip cover over the start switch.
  - **Ferrari SF90:** the curved 16-inch dial screen, shift lights and haptic touch pads on the wheel, a red start button and a yellow rev counter.
  - **McLaren W1:** the dial pod on the steering column, a floating screen, and the W1's smaller wheel, flat at the top and bottom, with just two buttons (BOOST and AERO) and shift lights in the rim.
  - **Bugatti:** the silver C-line with its glowing light strip, four console knobs with little screens and watch-like dials up to 500 km/h.
  - **Koenigsegg:** carbon everywhere, orange leather and a little screen on the wheel that turns with you.
  - **Toyota GR:** big round vents and red stitching.
  - **BMW M:** red M1/M2 buttons and the blue-purple-red M stripe.
  - **Audi Sport:** a wide Virtual Cockpit and a red start button.
  - **Devel Sixteen:** fighter-jet switches and green displays.
  - **Mercedes-AMG:** four round turbine vents.
  - **Rolls-Royce:** hundreds of stars in the roof and more in the passenger's side of the dash (the Illuminated Fascia).
  - **Ford Mustang:** one glass panel for both screens and a cue-ball gear knob.
  - **Chevrolet Corvette:** the squared-off wheel and the wall of buttons.
  - **Honda NSX:** the big round mode dial.
  - **Pagani:** cream analogue dials, round vents and the open metal gear gate.

  ![Inside the Nissan GT-R NISMO and the AMBOOLA Tora](media/nissan-amboola-interiors.jpg)

  - **Nissan GT-R NISMO:** red NISMO stitching, the three R-mode switches, a red ENGINE START button and big paddles behind the wheel.
  - **AMBOOLA:** neon light lines, a see-through hologram speed display floating over the dash, a gold tiger start button and the AMBOOLA name in lights. The seats and gear knob are in your car's colour.
- **🗜 Junkyard:** by the harbour (east). The car crusher squashes the car you drive into a cube and pays you for the parts.
- **🏠 Your own mansion:** Amboola Hills (north-west of the city), $1,000,000. Pool, palm trees, a helipad and your best cars on the drive; at home your butler fills the tank and washes the car.

### London 🇬🇧, Egypt 🇪🇬, the undersea tunnel and the Moon 🌙
- **London:** Big Ben with its four clock faces, the London Eye turning slowly, a palace with guards in red, phone boxes and double-decker buses. **Egypt:** the Sphinx, an obelisk and three great pyramids in the desert. Each has its own sea bridge from the harbour (that makes **8 countries**).
- **Undersea tunnel 🌊:** from the sand at the south-east corner of Amboola Beach, a glass tunnel dives 20 m under the sea, with fish, seaweed and blue water all round. It comes up on **Volcano Island 🌋**: black rock, a smoking volcano with a glowing crater, and three **lava rivers** to jump with the ramps. Touch the lava and you're sent back!
- **The Moon:** fly the AMBOOLA Jet to **Moon 🌙** (it's on the jet's list). Grey dust and craters, a black sky with stars and the Earth, the AMBOOLA moon base with domes and a flag, and big ramps. **Gravity is one sixth of Earth's**, so jumps last for ages. The 🚀 ring flies you home.

### South Africa 🇿🇦: the big jungle 🌴

![A jungle trail under the leaf roof, and the jungle camp](media/south-africa-jungle.jpg)

- **Getting there:** its own sea bridge from the harbour, the ferry, the jet, or **South Africa** in the map's place list (that makes **9 countries**).
- **One huge jungle:** dirt trails run between walls of palms, tall jungle trees, ferns and hanging vines. A thick roof of leaves hides the sky, so it is dark and green in there, with only little spots of sunlight. Find **The Giant Tree** in the middle.
- **Mud everywhere:** the trails are dirt, so your car gets dirty fast. Mud flies off your wheels, and driving through a **mud puddle** goes 💦 SPLASH! and splats mud on the screen too.
- **Make it shine again:** drive back to the camp at the start and use the **🫧 Jungle Car Wash** ($50), or pick *Jungle Car Wash* on the map. The brushes clean off all the mud and your car shines again.
- **Things to do:** the Jungle Grand Prix race, banana deliveries, the runway for the jet, a gas station and a bus stop at the camp.
- **🦁 Animals:** lions (big males with a mane, and lionesses) and monkeys live along the trails. They walk around, sit and roar, and jump out of the way when you drive at them. Made in Blender (`models/blender/jungle_animals.py`).

![A lion chasing the car down a jungle trail, and a monkey riding on the roof](media/taiyo-hunt.jpg)

- **🧩 The Taiyō Hunt:** when you arrive in South Africa, the hunt starts. A line on the trail shows you the way to the **2 golden pieces of the AMBOOLA Taiyō** (the Sun Engine and the Golden Wheel). Look for their orange light shining up through the leaves.
  - **The animals chase you!** Lions run after you and jump out of the trees ahead of you. If a lion catches you, you lose a ❤️. Lose all 3 and you go back to the camp.
  - **Monkeys** jump onto your roof, slow you down and throw a 🍌 at your window. Shake them off by steering left, right, left, right.
  - The camp clearing is safe: the animals never come in there.
  - Find both pieces and the **AMBOOLA Taiyō** is yours. You swap straight into it, and it is in your garage too. You can only win it this way. Play again at the **🧩 Taiyō Hunt** ring in the camp; once you own the Taiyō, finishing the hunt pays $100,000.

### Cyprus 🇨🇾: the Troodos Mountains ⛰️

![Racing up the Troodos trail with the rival trucks, climbing a rocky wall, and the start panel](media/troodos.jpg)

- **A giant mountain:** at the west edge of the Cyprus town stands **Troodos**, **520 m high: twice as big as Mt. Amboola** in Tokyo. It is covered in a pine forest, with rocks and boulders everywhere and **Olympos**, the summit, on top (with its two white radar domes, a mast and the Cyprus flag).
- **The trail:** a 2.1 km dirt road winds up through the forest to the summit, with **three rocky walls 40° steep**. Find it on the map: *Troodos Mountains* (the foot of the trail) or *Olympos Summit*.
- **🚙 The AMBOOLA Troodos 4×4:** a special lifted off-road truck made in Blender (`models/blender/troodos.py`): big mud tyres, a bull bar with a winch, a snorkel, a roof basket with spot lights and a spare wheel on the back. It climbs the walls easily. Low sports cars spin their wheels and slide back down!
- **Stop in the orange ring at the start** and pick:
  - **🏁 RACE TO THE TOP:** you and 5 Cypriot drivers (Andreas, Eleni, Nikos, Maria and Yiannis), all in Troodos 4×4 trucks. Drive through the 6 gates to the finish arch on the summit. Win **$50,000**, and the first time you win, **the truck is yours!** The rivals are faster on the walls, you are faster on the flat parts.
  - **🚙 TAKE THE TRUCK:** borrow the truck and hike up the mountain your way, no race. It goes back (and you get your own car back) when you drive into town.
  - **🚗 MY CAR:** try the trail in your own car.
- **Bumpy dirt:** nobody goes much faster than 80 km/h on the rocky trail, and it is full of rocks and loose dirt. The tyres **stay on the ground** over the rocks and ruts: no more jumping off every bump. Instead the car **shakes**: the body nods and rocks on its springs, the camera shakes with it and a gamepad rumbles. Only a real ledge (over a metre) still throws you in the air.
- **🛣 The asphalt road:** a second way up, for every car. A smooth 4 km mountain road with hairpin bends climbs from the end of the town's street to the summit, with red-and-white posts and a **steel crash barrier** on the drop side, so you bounce back instead of falling down the mountain. It never crosses the dirt trail's walls.
- **No more glitches on the mountain road:** the crash barrier is one smooth steel W-beam that follows the road up the hill (no more floating, stepped blocks), on posts set into the ground, with no gaps a car can slip through. Near the road, the trail and Platres the mountain ground is now 2 m detail (1.5 m on the summit) and the car drives on exactly the ground you see: it doesn't float over it, sink into the grass or fall under the road, and the road no longer hovers over the mountain. The ground between the two legs of a hairpin is a smooth slope, the road has a soft shoulder, Platres' square slopes with the road, and the camera stays out of the mountainside and out of Platres' houses.

  ![The Troodos road: the new barrier round a hairpin, the hairpins from above, and the barrier along the drop](media/troodos-road.jpg)

- **🏘 Platres:** halfway up the road (about 80 m high) is the real Troodos village: stone houses with red tile roofs, a church with a bell tower, a little square with a fountain, café umbrellas and people. Find it on the map: *Platres*.
- **A thick pine forest:** more than 10,000 trees cover the mountain now.
- **GPS:** *Olympos Summit* takes the asphalt road (unless you are already on the trail).

### AMBOOLA Hotels 🏨 and walking 🚶

![Getting out at the Cyprus hotel, the reception, relaxing on the sofa, and the Swiss Alps hotel](media/hotels.jpg)

- **A hotel in every country:** Tokyo (just across the road from where you start), Cyprus, Italy, Dubai, Paris, New York, the Swiss Alps, London, Egypt and a Jungle Lodge in South Africa. Each has a glass lobby, its name in lights and a car park out front. Find them on the map: they are the **H** squares, and *AMBOOLA Hotel …* in the place list.
- **The car park is full of cars:** 12 parked cars of every kind, from McLarens and Ferraris to Teslas and Toyotas, different every time you come.
- **🚶 GO OUT:** stop on the ring in the car park and press the **GO OUT** button (or Enter). You climb out of your car and walk!
  - **W / S** walk, **A / D** turn, **SHIFT** runs, **SPACE** jumps. On a phone: the pedals walk and steering turns.
  - The glass doors slide open when you walk up. The lady at the reception waves hello.
- **😌 RELAX:** sit on the sofa or in the bubbling **🫧 hot tub** and relax. When you feel great, the hotel valet fills your tank and washes your car (and you get $500).
- **🛏 SLEEP:** at the reception you can sleep in a cosy room upstairs until the morning.
- **🚗 SIT:** walk back to your car and press **SIT** to get back in and drive on.

### People on the streets 🚶‍♀️ and traffic jams 🚧

![A traffic jam after a crash, road works with a digger, people on the pavements, and the GPS going round a jam](media/people-and-jams.jpg)

- **Lots of people** walk on the pavements in Tokyo and in all the country towns, in all kinds of clothes. Some stop to chat. If you drive at them, they **jump out of the way** with their arms in the air, so **nobody ever gets hurt**.
- **Traffic jams:** sometimes there is a **crash** (two crashed cars and a police car with flashing lights) or **road works** (barriers, cones, a digger and a worker) on a Tokyo street. The cars wait behind it in both lanes, **up to 50 cars**, and city cars that drive up join the back of the queue. When it is cleared, they all drive off one after another.
- **On the map:** a jam is a **red line** with a **!** sign on the minimap and the big map. The **GPS finds another way round** it, and tells you if a new jam is on your way.

### Challenges 🏆

![The pizza tower in Italy, the camel race in Dubai, Eiffel Tower laps in Paris, the London buses, the frozen lake in the Alps and the road to the pyramids](media/challenges.jpg)

- **20 challenges:** two in every country and two in Tokyo. Each one has a gold ring on the street: stop on it and press **Enter** (or tap). Win **1, 2 or 3 ⭐** ($3,000, $6,000 or $12,000).
- **🏆 Golden trophies:** do both challenges in a country and you win its **golden trophy, $25,000** and a **special-edition car** (find it in your garage):

  | Where | Challenges | Prize car |
  |---|---|---|
  | 🗼 Tokyo | 🔑 **Hotel Hide and Seek**: walk round the hotel lobby and find the golden key (🔥 = close!) · 🪝 **Traffic Jam Hero**: tow the 2 crashed cars to the green tow zone | Nissan GT-R Neon Night |
  | 🇨🇾 Cyprus | 🧀 **Halloumi Hurry**: hot halloumi on the roof, up to Olympos before it gets cold · 🪨 **Aphrodite's Rock Jump**: fly off the pink beach ramp and land close to the rock | Porsche 911 Dakar Aphrodite |
  | 🇮🇹 Italy | 🍕 **Pizza Tower**: 3 customers with 10 pizzas on the roof (every bump knocks one off) · 🏎 **Ferrari Parade**: follow the red Ferrari, not too close, not too far | Ferrari SF90 Tricolore |
  | 🇦🇪 Dubai | 🏜 **Dune Bash**: fly over 10 sand dunes · 🐫 **Camel Race**: beat 3 racing camels to the oasis | Bugatti Chiron Golden Falcon |
  | 🇫🇷 Paris | 🗼 **Eiffel Tower Laps**: 3 laps through the yellow gates · 🥐 **Croissant Catch**: 20 floating croissants in 2 minutes | Bugatti Divo Bleu de France |
  | 🇺🇸 New York | 🚕 **Yellow Taxi Rush**: pick up 4 people waving on the pavement · 🚁 **Skyscraper Search**: fly the helicopter through 5 stars on the skyscrapers | Ford Mustang Big Apple |
  | 🇨🇭 Swiss Alps | ⚪ **Snowball Run**: a giant snowball rolls after you! · ⛸ **Ice Drift**: slide on the new **frozen lake** for 60 s | Mercedes-AMG G 63 Matterhorn |
  | 🇬🇧 London | 🕰 **Big Ben Beat**: get to Big Ben before the 12th BONG · 🚌 **Double-Decker Dodge**: dodge the red buses (3 lives) | Rolls-Royce Spectre Royal Green |
  | 🇪🇬 Egypt | 💰 **Pyramid Treasure**: drive over the new **causeway** to the pyramids and find 3 chests · 🦁 **Sphinx Riddle**: 3 riddles, drive to the right answer and stop on it | Lamborghini Urus Pharaoh |
  | 🇿🇦 South Africa | 🦁 **Lion Escape**: drive 3 people back to the camp while lions chase you · 🐒 **Monkey Mischief**: get your 5 bananas back from the monkeys | Toyota Land Cruiser Safari |

- **🧩 Can't win one?** Every prize car is also for sale in the garage, like any other car (its price has a 🧩 next to it).
- **🏆 CHALLENGES board:** in the pause menu. It shows your stars for every challenge, and **GO** sets the GPS to one.
- **Smarter GPS in the towns:** the route now follows the streets (round the stunt loops and the Empire State Building) instead of going straight through the houses.

### The sea 🌊

![Waves, under the sea, and coming out wet](media/sea.jpg)

- **The sea moves like a real sea:** waves roll across it with white foam on the tops. Boats bob up and down on them.
- **Drive right in.** You can drive into the sea off the Tokyo harbour quay, or down the beach of any country island (the Dubai desert too). The car splashes in, floats for a moment and then sinks to the sandy sea floor, 11 m down.
- **Under the water:**
  - The screen turns blue, bubbles rise and light ripples across the sand.
  - Seaweed sways and little fish swim round your car.
  - The car can still drive along the bottom, slowly.
  - Up from below you can see the waves moving on the surface.
- **50 seconds to get out!** A big timer counts down, and an arrow shows the nearest way out.
  - Drive back up a beach.
  - Or drive at the Tokyo quay: the car jumps out of the water like a dolphin 🐬.
- **Too slow?** The coastguard rescues you 🛟 and brings you back to the town of the country you are in. Press **R** to be rescued straight away.
- **Wet car:** the sea washes your car clean. For a while after, it drips water and leaves dark wet patches on the ground behind it. They show up best on the Dubai desert sand.
- Your first dive earns the **🐠 Deep diver** badge.

### Faster loading on phones
- Only your own car's model loads at the start; the others load quietly in the background while you drive.
- If a phone runs out of graphics memory, the 3D picture can stop while the game goes on (the speedometer and the map still move). Then a **🔄 THE GRAPHICS ARE RESTARTING…** card shows. When the picture comes back the game switches to lighter graphics so it doesn't happen again. If it hasn't come back after 6 seconds, tap **RELOAD**: your cars, money and stars are saved.
- **Fixed:** the car on screen froze at the start of story chapters, while the speedometer, the map and the race went on. It happened with any car that has stripes, a number or stickers (the Mega Taxi, or a car you decorated in the shop). Those cars draw normally again. If one thing in the world can't be drawn, the game now leaves just that thing out instead of freezing the picture. If the picture still can't be drawn for a few seconds, a **😵 THE PICTURE GOT STUCK** card offers a reload.

## The world

- A 1.6 × 1.6 km city grid with left-hand traffic, as in Japan. Taxis, kei cars, vans and trucks drive around, stop for you and turn at junctions.
- A scramble crossing with giant video screens that cycle through the ads, plus rooftop and wall billboards.
- Vertical neon signs, vending machines, street lamps and cherry-blossom parks.
- A Tokyo-Tower-style landmark, a temple with a pagoda and torii gates, and an elevated expressway (Shuto) with its own traffic.
- A harbour district by the sea, and Mt. Fuji on the horizon (you can drive there now).
- The Amboola GT Center showroom, where you start.
- **30 Amboola boards** to smash, **6 speed traps**, and **skill chains** for drifting, near misses and high speed.

## Map, search and GPS

**Click the minimap**, or press **N** (also P → MAP · SEARCH, or the gamepad Back button), to open the full map of the city, the mountain and all six race tracks.

- **Search** by typing in the box, in English or Japanese: districts (Shibuya 渋谷, Ginza 銀座, Akihabara…), landmarks (Tokyo Tower, Sensō-ji Temple, Scramble Crossing, Amboola GT Center), the Mt. Amboola viewpoint (展望台), race tracks and speed traps. Press **Enter** to pick the first result.
- **Drop a pin** by clicking anywhere on the map. Pins snap to the nearest road, the mountain road or a track.
- **Move around:** drag to pan, use the mouse wheel or **+ / −** to zoom, **◎** centres on your car and **⤢** shows the whole map.
- Each place shows its distance by road, and three choices:
  - **SET ROUTE:** blue arrows on the road and a blue line on the minimap guide you there, including over the mountain. A bar at the top shows the distance left, **TURN AROUND** tells you when you're facing the wrong way, and **ARRIVED · 到着** shows when you get there.
  - **TRAVEL HERE:** fast travel. You appear there straight away.
  - **🏁 RACE** (for tracks): starts that race.

## 🚀 AMBOOLA 3000 · the future

![The year 3000: the neon city with its megatowers and the dancing robot hologram, a neon street, year-3000 Paris with flying cars, robot people, the Enforcer 3000, the flying-car lanes, the giant transformer on Mt. Amboola and folded into a hover-truck, and the FUTURE button in the garage](media/future.jpg)

In the garage, press **🚀 FUTURE · 3000** (just above the car search). That's the **time machine**: the screen warps, the year counts up from **2026 to 3000**, and you drive on in the future.
- **The roads are the same, but not the city.** Every building is a year-3000 tower made in Blender:
  - glass towers striped with neon;
  - huge concrete apartment blocks with balconies and blade signs;
  - chrome spires with a needle on top;
  - neon pagodas with glowing eaves;
  - capsule houses and hangars.
- **Megatowers:** five giant towers (300 to 380 m) rise in the middle of Tokyo, and more stand on the skyline. There's the arcology pyramid, the twin spires joined by sky bridges, and the ring tower with spinning halo rings.
- **Adverts everywhere, like on TV.** Every tower has animated screens for eight year-3000 brands: AMBOOLA SKY flying cars, SYNTH-COLA, ROBO-PUP v9, NEON RAMEN, MOON TRIPS, ZERO-G KICKS, HOLO GAMES and ROBO ARMS. The billboards and the big screens at the scramble crossing show them too.
- **Holograms** float over the city:
  - the giant AMBOOLA 3000 logo over the crossing;
  - a koi fish swimming round the ring tower;
  - a robot dancing on top of the arcology;
  - a car turning above the twin spires.
- **Flying cars, lots of them:** 260 of them (90 on phones) cruise in six sky lanes over the streets, from 26 to 130 m up. There are sedans, yellow sky taxis, sports flyers, cargo drones and flying police. The cars in the street hover over the road too.
- **Robot people:** everyone walking on the pavements is a robot (chrome, white, black, gold or coloured) with glowing eyes.
- **The police of the year 3000:** in **OUTLAW** they chase you in the **AMBOOLA Enforcer 3000**, an armoured black-and-white cruiser with glowing light strips. At 4 and 5 stars, **flying police cars** hunt you from the sky. You can buy an Enforcer 3000 in the garage too (FUTURE, $300,000).
- **A giant transformer robot on every mountain:** Mt. Amboola, the Shirayuki Snow Pass, Mt. Fuji, the volcano, the Troodos mountains and the five peaks of the Swiss Alps. Each one **moves every second**: it waves, points at you, shows its muscles, punches, looks round, stomps (you feel it if you're close) and cheers. About every half a minute it **folds down into a giant hover-truck**, turns about, and stands up again.
- The countries' towns are year-3000 towns too, and the air is a violet neon haze at night.
- Press **⏪ BACK TO 2026** in the garage to come home. The game remembers which year you were in.

## 🛣️ Road racing

Races on real tarmac roads against five rival drivers. Traffic and police are cleared off the course. Stop in a race's ring on the map (or pick it in **RACES · レース**), the grid lines up two by two, and the lights go out.

| Race | Kind | Length | Win |
|---|---|---|---|
| 🏙 Shibuya Street Circuit | 3 laps round tight city blocks | 3.7 km | $30,000 |
| 🌃 Ginza Night Loop | 2 laps of long boulevards and a fast chicane | 6.9 km | $45,000 |
| ⭕ Tokyo Ring | 1 lap round the whole city on the outer roads | 5.7 km | $60,000 |
| ⚡ Neon Zigzag Sprint | corner after corner across the city | 2.5 km | $35,000 |
| 🛣️ Wangan Highway Sprint | flat out down the harbour road and the Wangan to the beach | 2.9 km | $50,000 |
| 🗻 Fuji Lakes Sprint | out of the west gate, down the narrow lakes road to Mt. Fuji | 5.5 km | $55,000 |
| 🌊 Undersea Tunnel Sprint | from Amboola Beach under the sea to Volcano Island | 2.8 km | $60,000 |

Second place pays 40 % of the prize and third pays 25 %. Your best winning time is saved for every race. The arrows on the road show the way, and a short cut across a block doesn't count. Win all seven to become **👑 Road Racing Champion** (+$250,000).

## 📖 Stories

Seven short stories of three chapters each. In every chapter somebody tells you what to do on a card at the bottom of the screen (tap it, or press Enter, for the next line). They lend you the right car for the scene, and you play it for 1 to 3 stars ($12,000 / $22,000 / $40,000). The next chapter of each story waits in a glowing ring on the map and in the map search. **📖 STORIES** in the pause menu lists every chapter, and PLAY takes you straight there. Finish a story and its car is yours.

**🏁 Grandpa's Classics** (Grandpa Kenji; prize: the Toyota 2000GT)
1. **The Old Garage:** drive Kenji's 1967 Toyota 2000GT from Kenji Motors to the Classic Car Show. Every bump is a scratch: arrive without one for 3 stars.
2. **The Classic Cup:** 2 laps round the show in his Jaguar E-Type, against a Ferrari 250 GTO, a Mercedes 300 SL, a Porsche 911 RS and another 2000GT.
3. **The Mountain Legend:** the race Kenji lost in 1967. Beat Count Rossi's Ferrari 250 GTO down the lakes road to Mt. Fuji in the 2000GT. Rossi gives you a 4-second start, but his GTO has twice the power, so win it in the corners.

**🎬 Lights, Camera, AMBOOLA!** (Director Mika; prize: the Ford Mustang Dark Horse)
1. **The Camera Car:** stay in the shot, 8 to 35 m behind the camera car, for 70 seconds.
2. **The Big Jump:** fly the hero car off the stunt ramp over a line of trucks (3 tries; 55 m for 3 stars).
3. **The Chase Scene:** drive past four film cameras before the bad guys in their black G 63s box you in.

**🌋 Fire Mountain** (Dr. Aiko; prize: the Porsche 911 Dakar)
1. **Sensor Run:** put six sensors all over Volcano Island, jumping the lava rivers.
2. **Lava Bombs:** carry four rock samples to the Volcano Lab while lava bombs fall.
3. **Eruption!:** race the lava wave from the lab, through the undersea tunnel, to the beach.

**🕵️ Tokyo Undercover** (Inspector Tanaka; prize: the Lamborghini Revuelto)
1. **The Tail:** in a black Nissan GT-R, follow a suspect's green Urus 15 to 70 m behind for 75 seconds. Get closer than 15 m and he sees you.
2. **Ask Around:** in the AMBOOLA taxi (nobody looks twice at a taxi), stop next to four informants all over Tokyo in 150 seconds.
3. **Catch the Ghost:** in the police Lamborghini Revuelto, catch the gang boss's black Bugatti Chiron on the Wangan. Stay within 10 m of him for 3 seconds before he reaches the beach.

**⚡ Electric Dreams** (Engineer Ren; prize: the Tesla Roadster)
1. **Battery Saver:** drive a Tesla Model S Plaid across Tokyo to Ren's lab before the battery runs out. The faster you drive, the faster it empties.
2. **The Electric Mile:** beat Rico's Ferrari SF90 down a 1.4 km straight in the Model S Plaid.
3. **Crash Test:** smash through 10 crash-test walls around the streets in the Cybertruck Cyberbeast, at 40 km/h or more, in 100 seconds.

**🚒 Hero Day** (Captain Hana; prize: the AMBOOLA Fire Engine)
1. **Three Fires:** in the Fire Engine, stop next to each of three fires around Tokyo and hold still while the hose sprays for 3 seconds.
2. **Tow Away:** in the Tow Truck, hook up three broken-down cars, one at a time, and bring each back to the repair shop.
3. **The Mayor's Ride:** drive the Mayor (and his hot cup of tea) to City Hall in a Rolls-Royce Phantom. Every bump, and every spell over 60 km/h, is a mistake.

**🏎️ Racing School** (Coach Mai; prize: the McLaren Senna)
1. **Hot Lap:** one flying lap round four city blocks in a 911 GT3 RS; under 50 seconds for 3 stars.
2. **The Slalom:** drive through 12 gates of orange cones in a BMW M4 CSL. Each missed gate adds 3 seconds.
3. **The Grand Prix:** two laps through the city in the AMBOOLA F1 car against Ferrari, Red Bull, Mercedes, McLaren and Aston Martin.

## 🎉 Parties

![The AMBOOLA party in Tokyo Bay, the GAZOO Racing party under Mt. Fuji, the Troodos party on the summit, the Tokyo flood, a broken car on Yas Marina and a hidden AMBOOLA car](media/parties.jpg)

Five festivals, like the Horizon Festival in Forza Horizon 5:
- **When they open:** the first one opens by itself when you have **$3,000,000**. Each next one opens when you've won the one before and have **$4,000,000**.
- **How you win one:** each party starts with a challenge. Win it and the party is yours:
  - **$4,000,000**
  - **The festival:** a stage with a big screen and a light show, fireworks, a dancing crowd, flags, food tents, a big wheel and the party's hero car on a turntable.
  - **Your own garage there**, with all your cars: stop in its ring to change car, and you drive out at the party. Your best cars stand on show in front.
- **Finding them:** open **P → 🎉 PARTIES** to start a challenge or go to a party. Parties you own are on the map too: search for them and press **TRAVEL HERE**.
- **Music:** every party plays its own song while you're there, made for the game like the race songs. It gets louder as you drive in and fades away as you leave, and the radio waits until you've gone:

  | Party | Song |
  |---|---|
  | 🏁 GAZOO Racing | GAZOO RACING ANTHEM (racing synth) |
  | 🏎️ Yas Marina | YAS MARINA NIGHTS (Arabian night-time house) |
  | ⛰️ Troodos | OLYMPOS SUMMIT DANCE (a Greek bouzouki dance) |
  | 💖 AMBOOLA | AMBOOLA PARTY (J-pop) |
  | 🌍 All World | WORLD FESTIVAL (big festival dance) |

  With 🎸 Spotify music on, a Scorpions song plays instead.

| Party | Where | The challenge |
|---|---|---|
| 🏁 **GAZOO Racing Party** | Under Mt. Fuji | **The Great Tokyo Flood.** The biggest storm ever floods Tokyo and the water keeps rising. Follow the blue arrows to the **5 giant drains** and drive into each one to open it. You have 10 minutes, or Tokyo becomes a sea and the **Toyota GAZOO Racing** cars parked by the road drown. |
| 🏎️ **Dubai Yas Marina Party** | An island by the Yas Marina Circuit | **Yas Marina Rescue.** 8 cars have broken down round the circuit, smoking, with orange lights and beams. Drive the track and find all 8. |
| ⛰️ **Troodos Uphill Party** | On top of the Troodos mountain | **Platres Is Burning.** You get the **AMBOOLA Fire Engine**. Houses in Platres catch fire one after another: follow the red arrows, let go of the gas next to a burning house, and the roof cannon sprays it out. Save all 8 houses within 10 minutes, and don't let any of them burn down. |
| 💖 **Tokyo AMBOOLA Party** | An island in Tokyo Bay | **Find the AMBOOLA Cars.** All 20 AMBOOLA Sport cars are hidden on Tokyo's streets under pink beams. Follow the pink arrows and find every one. |
| 🌍 **All World Party** | An island between the sea bridges | **The World Tour.** Pick one car, then win **1st place in every race** with it: all 8 circuits, the quarter- and half-mile drag races, every country's Grand Prix and the World Race (20 races). |

![The PARTIES menu](media/parties-menu.jpg)

## Outlaw

Pick any car in the garage and press **💰 OUTLAW**, or choose **P → OUTLAW** while driving.

- **Steal:** green money safes are hidden all over the city, with light beams and green squares on the minimap. Drive through one to crack it for ¥3,000–12,000.
![Five wanted stars: a police Corvette with its light bar rams you](media/wanted-stars.jpg)

- **Wanted stars ★★★★★:** cracking a safe makes you wanted, and the stars at the top of the screen show how badly. Every ~35 s the police keep you in sight adds a star, and ramming their cars makes it worse.

  | Stars | Who's chasing you |
  |---|---|
  | ★ | 10 police cars |
  | ★★ | 20 police cars |
  | ★★★ | 40 police cars |
  | ★★★★ | 50 police cars + a police helicopter |
  | ★★★★★ | 60 police cars + 2 police helicopters |

  The police cars are **Chevrolet Corvette Z06s and Ford Mustang Dark Horses** in black and white, with flashing light bars. They drive like the race opponents: each car's own power, weight and grip, braking for the corners, front wheels that steer, and a body that leans and dives. They have speed limits:

  | Stars | Straights | Corners |
  |---|---|---|
  | ★ | 100 km/h | 50 km/h |
  | ★★ | 105 km/h | 52 km/h |
  | ★★★ | 110 km/h | 55 km/h |
  | ★★★★ | 115 km/h | 57 km/h |
  | ★★★★★ | 120 km/h | 60 km/h |

  They brake before a corner and only turn hard once they're slow enough. Close up, they match your speed instead of flying past. The helicopters shine a searchlight on you from the sky.
![A police car flips after you ram it](media/cop-smash.jpg)

- **Smash them:** ram a police car hard (you driving into it at more than about 22 km/h, about 36 km/h closing speed; a police car running into you doesn't count) and it crumples where you hit it, flips and tumbles with glass, paint and light-bar pieces flying, then lies smoking on the road. You plough on, and police cars that drive into a wreck pile up too. Every wreck brings more backup and makes your wanted level climb faster.
- **Escape:** get out of sight of every police car (300 m) and helicopter (230 m) and the stars start to blink. No new police join while they can't see you. Stay hidden for 10 seconds, or reach a hideout, and you've escaped. The helicopters fly at about 200 km/h, so a fast car can outrun them.
- **Escape from five stars:** you get **a random car you don't have yet and $1,000,000**.
- **Don't get caught:** if a police car pins you while you're stopped or crawling, the **BUSTED** bar fills, they take everything you're carrying, and the chase ends.
- **Take it to a hideout:** press **G** or the **🏠 HIDEOUT ROUTE** button, and purple arrows on the road lead you to the nearest hideout (隠れ家). Stop there to stash the money for good. The police can't arrest you at a hideout.

Your stashed total is saved. **P → END OUTLAW** stops.

## Police

Pick any car in the garage and press **🚓 POLICE**, or choose **P → POLICE** while driving. Now you're the one doing the chasing.

- **Find the outlaw:** an AI outlaw in a fast sports car (a 911 Turbo S, McLaren W1, Ferrari and so on) is cracking the money safes around the city. Red arrows on the road and a flashing red-and-white dot on the minimap lead you to him. The bar at the top shows his car, his distance, how much money he has, and whether he's **LOOTING**, **FLEEING** or **ESCAPING**.
- **He runs:** when you get close he flees. Once he has enough money he races to a hideout.
- **Catch him:** just **touch his car** with yours. He's arrested on the spot and **you get all the money he had**, plus a ¥5,000 reward.
- **Hideouts are safe for him:** you **can't arrest him at a hideout** (隠れ家). If he gets there with the money, he stashes it and gets away. Then a new outlaw appears somewhere in the city.

Your police rewards are saved. **P → END POLICE DUTY** stops.

## AMBOOLA · our own car company 🚕

**AMBOOLA** is the game's own car brand, at the bottom of the car list. Its first car is the **AMBOOLA Mega Taxi**, from a drawing by the game's creator.
- **The car:** a 6.6 m stretched taxi with 20 seats, light blue with red tiger stripes and **AMBOOLA** on the sides. It has a taxi sign on the roof with a red spiky crest and two horns, a tall rear fin with red spikes, a long black stripe and red-spoked wheels.
- **Price:** $100,000. Twin-turbo V8, 408 PS, 0–100 in 5.9 s, 220 km/h.
- **Mega taxi jobs:** press **🚕 TAXI** in the Mega Taxi.
  - A crowd of **20 passengers** waits at the kerb. Stop next to them and they get in one by one; the HUD shows **SEATS x/20**.
  - Then drive them to **4 stops**, where 5 people get off at each.
  - Every passenger pays **$10,000**, so one full load is worth **$200,000**. After the last stop, a new crowd is waiting.
- **Customizing:** the tiger stripes are the default *Amboola tiger* decal. In 🎨 CUSTOMIZE you can recolour them, swap them for another design, or remove them, and RESET brings the tiger back. You can also pick the *Amboola tiger* livery for any other car.

The Blender script is [`models/blender/amboola.py`](models/blender/amboola.py).

### AMBOOLA Sport: 20 sports cars

The AMBOOLA range also has **20 sports cars**, the fastest cars in the game through the corners and on the straights. They all share the AMBOOLA look: tiger stripes, an "A"-shaped grille and fang headlights. The wild ones add a red spike crest and horns. They were built in Blender by [`models/blender/amboola_concepts.py`](models/blender/amboola_concepts.py).

| Car | Top speed | 0–100 | Power | Price |
| --- | --- | --- | --- | --- |
| **Tora Zero** (fan car, fastest of all) | 540 km/h | 1.5 s | 3,000 PS | $8,000,000 |
| Hayabusa (speed record) | 520 km/h | 2.4 s | 1,900 PS | $5,000,000 |
| Kaze (longtail) | 505 km/h | 2.3 s | 1,600 PS | $2,800,000 |
| Tora (flagship) | 480 km/h | 2.0 s | 1,850 PS | $3,200,000 |
| Shogun (W16) | 470 km/h | 1.9 s | 2,000 PS | $4,500,000 |
| Kuro (stealth) | 450 km/h | 2.2 s | 1,700 PS | $3,000,000 |
| Raiden (electric) | 440 km/h | 2.1 s | 2,200 PS | $2,400,000 |
| Kasai (fire) | 420 km/h | 1.9 s | 1,600 PS | $2,200,000 |
| Ryu (dragon) | 410 km/h | 2.2 s | 1,300 PS | $1,600,000 |
| Taiyō (solar electric) | 400 km/h | 2.1 s | 1,500 PS | $1,200,000 |
| Oni (track monster, most grip after Tora Zero) | 395 km/h | 1.8 s | 1,400 PS | $2,900,000 |
| Hoshi (luxury GT) | 370 km/h | 3.5 s | 1,000 PS | $650,000 |
| Samurai R | 360 km/h | 2.5 s | 1,050 PS | $950,000 |
| Neon (electric) | 350 km/h | 2.4 s | 1,100 PS | $520,000 |
| Tsunami (GT) | 350 km/h | 3.4 s | 950 PS | $480,000 |
| Sakura GT | 340 km/h | 3.6 s | 830 PS | $420,000 |
| Kaminari (speedster) | 330 km/h | 3.0 s | 900 PS | $750,000 |
| Kitsune | 305 km/h | 3.4 s | 520 PS | $180,000 |
| Yuki (rally, for the Snow Pass) | 300 km/h | 2.7 s | 720 PS | $260,000 |
| Mini Tora (cheapest) | 280 km/h | 3.8 s | 400 PS | $95,000 |

The 0–100 times are what the game's physics really gives (rear-wheel-drive cars lose a little at launch).

## Car commercials · 広告 📺

The game plays a short TV-style ad for a car:
- **When you open the game:** a different car each time. It goes through **every car in the game**, so the brands take turns.
- **When you buy a car:** your new car, in your paint and with your custom parts, ending with **NOW IN YOUR GARAGE**.
- **Any car, any time:** pick a car in the garage and press **📺 ITS AD**.
- **📺 ALL CARS AD:** one big commercial with **every car in the game**. They race past one after another down the rainy neon street, brand by brand, each with its name, power, top speed and price, and it ends with *"WHICH ONE IS YOURS?"*. It's about 2 minutes long, and you can skip it at any time.

Each ad is about 13 seconds long and has four shots, with letterbox bars and flash cuts:
1. A dark studio, with one light sweeping over the car and the brand's tagline.
2. The car racing at you down a rainy, neon-lit Tokyo street at night, with the name and engine.
3. A side tracking shot, with power, 0–100 and top speed counting up.
4. A hero turntable shot with the title card and price.

You hear the car's own engine. When the game first opens, tap **🔊 TAP FOR SOUND** to switch the sound on. Skip at any time with **SKIP**, Esc, Enter or Space. The ads are made up for this fan game and are not real ads from any car maker.

## Countries: Cyprus 🇨🇾, Italy 🇮🇹, Dubai 🇦🇪, Paris 🇫🇷, New York 🇺🇸 and the Swiss Alps 🇨🇭

Six countries lie out to sea, south of Tokyo (Paris, New York and the Alps are described above). Each is joined to the city by its own 6-lane sea bridge. The bridges leave from gates on the harbour edge (the south side of the city), each marked with a big sign. You can also take the ferry.

- **By car:** drive over the bridge. It takes about 5 minutes in a GR86, and less in a fast car. There are distance signs every 5 km, and a "TOKYO" sign for the way back.
- **Cyprus · ΚΥΠΡΟΣ:** white and sandstone houses with terracotta roofs, palm and olive trees, Kolossi Castle, the Kourion columns and stage, a domed church, and Aphrodite's Rock in the sea.
- **Italy · ITALIA:** ochre and terracotta palazzi, cypress trees, the Colosseum, the leaning tower, and a piazza with a fountain.
- **Dubai · دبي:** glass towers, the Burj Khalifa with a red light on top, the sail-shaped Burj Al Arab on its own island, a gold-domed mosque with minarets, palms and sand.
- **Missions:** each country gives +2,000 skill points the first time you arrive. Visiting all three completes **WORLD TRAVELLER** (+$100,000).

### The AMBOOLA Jet ✈ ($100,000)

Buy the **AMBOOLA Jet** in the garage (bottom of the AMBOOLA list) and press **✈ FLY**.
- **Controls:** **W/S** throttle up to **20,000 km/h** (Mach 16), **A/D** to turn, **↑/↓** to climb and dive. On phones, use the gas and brake buttons for throttle and the steer buttons to turn.
- **Autopilot:** click **Tokyo, Mt. Fuji or any country** on the right and the jet steers there for you. It slows down for turns so it never misses the airport. The list shows how far each place is and how many seconds it takes.
- **Landing:** when you are within 3 km of an airport, press **L** (or the yellow LAND button). You land at the runway and get out in your last car, ready to drive.
- **Missions:** your first landing completes **FIRST FLIGHT** (+$20,000).

## Weather · rain 🌧

Pick **🌧 Rain** under *Weather* in the garage, press **Y** while driving, or use **WEATHER** in the pause menu. It works in every time of day, but night rain in the city is the one to see.
- **Rain:** streaks fall around you and slant when you drive fast. The sky turns grey, the haze gets thicker, and at night lightning flashes over the city, followed by thunder a moment later.
- **Wet roads that reflect the neon:** the streets get wet over a few seconds. Signs, street lamps, headlights and your own car are mirrored in the road and smeared like they are on real wet asphalt. Puddles give sharper reflections, and raindrops make little ripples in them. The highway and mountain roads get a wet shine too.
- **Driving:** wet roads have 18% less grip, so brake earlier and be gentle on the throttle. The tyres throw up spray behind the car and hiss on the wet road, and you hear the rain (quieter in the hood camera).
- **Graphics:** on Medium/High/Ultra the reflections are real. On Low they're a cheaper sheen, so phones stay smooth.

## Wangan Highway & Amboola Beach 🏖

- **Getting there:** drive east along the harbour road (the street just north of the seawall) to the green **ETC toll gate**.
- **The Wangan Highway (湾岸線):** six lanes with a central barrier, concrete barriers on both sides, street lamps and green gantry signs. It runs along the coast on a viaduct, with traffic going both ways at 80–120 km/h, driving on the left like in Japan. The traffic slows down behind you.
- **Amboola Bay Bridge:** a white suspension bridge across the bay, about 30 m above the water, with lights along its cables at night.
- **Amboola Beach:** an island beach town. You can drive anywhere in town:
  - streets of pastel shops and hotels, with neon signs that light up at night (かき氷, SURF SHOP, ラーメン, BEACH BAR…);
  - palm trees, a sandy beach with umbrellas, towels, a lifeguard tower and a volleyball net;
  - a long wooden pier you can drive along to a Ferris wheel at the end;
  - a lighthouse whose beam sweeps the bay at night.
- **First visit:** +2,000 skill points and the **Beach Trip** mission.

## Shirayuki Snow Pass ❄️

- **Getting there:** drive out of the north edge of the city through the red gate marked **白雪山 SNOW PASS**. The road crosses the plain between Kanto Short Circuit and Fujimi Speedway to a snowy mountain.
- **The pass:** five long switchback legs with hairpin bends, about 5 km long and climbing to about 210 m. It has yellow guardrails, red-and-white snow poles and snow-laden pine forest.
- **Driving it:** it snows on the mountain, and the snowy road has 20% less grip. With **Y**/Rain on, the snowfall gets heavier.
- **Shirayuki Ski Village:** a square of wooden chalets with snowy roofs and warm lit windows: a ski lodge, an onsen with steam rising, a ramen shop, a café and a ski rental. There's a lit tree in the middle, and a chairlift runs up to the summit.
- **First visit:** +2,000 skill points and the **Snow Chaser** mission.

The map (**N**) lists all of it: Amboola Beach, Beach Pier, Wangan Highway, Amboola Bay Bridge, Shirayuki Ski Village and Snow Pass. You can set a GPS route through the right gate, or fast-travel there. **R** puts you back on the highway or the pass.

## Mt. Amboola

There's a big forested mountain on the bay, south-west of the city. You can see it from the streets.

- **Getting there:** drive west to the red torii gate at the end of the west-edge road; the minimap shows it. Through the gate, a 2.8 km road winds twice around the mountain as it climbs, with guardrails and pine forest on both sides.
- **Driving it:** hills feel real. Climbing slows the car and going downhill speeds it up, and the car tilts with the road.
- **The top:** a viewpoint plaza at 208 m with railings, telescopes, a Japanese shelter, a torii gate and lamps. The haze clears as you climb, so the whole city and the sea are in view. You get +2,000 skill points the first time you reach the summit.
- **The scenic view:** stop on the plaza and wait about 2 seconds. The camera glides out over the railing and slowly pans across Tokyo. It's especially good at sunset and at night. Press any drive key to carry on.
- **Getting back:** drive back down and through the gate, and you're in the city again. **R** puts you back on the mountain road.

## Races

There are six race tracks just outside the city. You can see them from the city streets.

| Track | Where | Length | Laps |
|---|---|---|---|
| **Amboola Grand Prix Circuit** | East of the city | 4.05 km, technical, with lots of corners | 3 |
| **Fujimi Speedway** | North, under Mt. Fuji | 4.01 km with a 1.4 km main straight | 3 |
| **Bayside Oval** | West | 2.47 km, flat out | 5 |
| **Akagi Mountain Pass** | North-east | 3.41 km, narrow, with hairpins and walls right at the edge | 2 |
| **Kanto Short Circuit** | North-west | 1.93 km, tight club circuit | 4 |
| **Sakura Ring** | Far east | 8.54 km, flowing endurance loop | 1 |
| **Daytona International Speedway** 🇺🇸 | Far south | 3.9 km tri-oval with 31° banked turns: flat out all the way round | 3 |
| **Yas Marina Circuit** 🇦🇪 | South-east, in the sand | 5.1 km Formula 1 circuit under the lights, with the marina and the Yas hotel | 2 |

**Daytona:** the turns lean over like a wall, so you can go round them very fast. There are big grandstands and the tall start tower.

**Yas Marina:** the track goes **under the Yas hotel**, like the real one. It has the real hotel's shape, looked up on the web:
- two oval towers, one on each side of the track
- a steel bridge over the track joining them
- a huge wavy roof made of diamond-shaped glass panels; at night it glows and changes colour

There are pit garages, grandstands, the marina with boats, and a theme-park roof next to the track.

**Formula 1 cars 🏎:** seven F1 cars (Ferrari, Red Bull, Mercedes, McLaren, Aston Martin, Alpine and AMBOOLA colours), at the bottom of the garage for $9,000,000 each. They have 1,026 PS, weigh only 798 kg and do 0–100 km/h in 2.3 s. F1 cars race other F1 cars. The inside view puts you in the cockpit with the halo and a steering wheel with its own screen.

**How to start a race:**
- **From the garage:** pick your car, press **🏁 RACES**, and choose a track.
- **While driving:** drive into a glowing race marker on the city's edge road (a coloured ring with a light beam and a sign), then press **Enter** or tap the prompt.
- **From the pause menu:** press **P / Esc → RACES**.

You race against 5 AI rivals whose power-to-weight is close to your car's. The rivals follow a racing line, brake for corners and overtake. There is a start-light countdown, then a live position and lap display, standings, a wrong-way warning, and **R** to reset onto the track.

After the finish you get a results table and skill points: 5,000 for a win, 3,000 for 2nd, 2,000 for 3rd. Your best race time and best lap for each track are saved. **P → LEAVE RACE** takes you back to the city.

## Lots of traffic 🚗🚗🚗

In **Settings → TRAFFIC**, or with the 🚗 **TRAFFIC** button in the pause menu, you can fill Tokyo with cars: **Normal, 1,000, 3,000, 6,000 or 10,000**.
- The cars follow their lanes and queue behind each other.
- They stop at red lights: one road is green for 18 seconds, then the crossing road.
- They also stop behind you, so you can make a jam.

The game only draws the cars near you, so even 10,000 cars stay smooth.

## Taxi jobs

In the garage, pick **any car** and press **🚕 TAXI**, or choose **P → TAXI JOB** while driving. Your car stays exactly as it is.

1. **Find the passenger.** A passenger waits at the roadside, waving, under a yellow ring and light beam.
   - The minimap draws the route along the streets in yellow.
   - Glowing arrows on the road show the way, lane by lane. If the route starts behind you, the game says **TURN AROUND**.
2. **Pick them up** by stopping next to them. They get in and tell you where to go, for example Ginza, Shibuya, Akihabara, Odaiba Harbor or near Tokyo Tower. The route turns green and a timer starts.
3. **Drop them off** by stopping at the green marker. You get a fare based on the distance, plus a tip for arriving early. Crashes shrink the tip, and arriving late means no tip and a lower fare.
4. **Keep going.** The next passenger appears right away. The job bar at the top shows the task, distance, time left, money earned and number of fares. Your all-time earnings are saved. **P → END TAXI SHIFT** stops.

## 60 FPS ⚡

The game keeps itself at **60 frames a second**. It's on by default. To turn it off, or to show the FPS counter, use **⚙ SETTINGS → 60 FPS** or **Frame rate** in the garage.

- **Lighter to draw:** each frame now draws about half the triangles it used to, and a quarter to a third fewer things (draw calls):
  - **Trees and street lamps:** only the ones near you are drawn (650 m on High). Only the ones within 170 m cast shadows, and the far trees use a simpler crown.
  - **People on the pavements:** only the ones you can see are drawn, with a lighter model (they're seen from a car).
  - **Small far-off things** (parked cars, kiosks, signs) aren't drawn once they're tiny dots, and nothing past the fog is drawn at all.
  - **Reflections:** the car's live reflection and the wet road's mirror skip the far trees and the crowd, and update a little less often on High.
- **Holds 60 by itself:** if your computer or phone can't keep up, the game steps down one level at a time. It first makes the picture a little softer, then updates the car reflection less often and draws trees and far things less far, and at the very bottom it switches off anti-aliasing and bloom. When it has run at a steady 60 for a few seconds it tries one level better. If your screen or battery saver limits the frame rate, the game notices that lowering the picture doesn't help and goes back to full quality.
- **The FPS counter** shows in the top-left corner: green at 55 or more, yellow from 40, red below that. A ⚡ number shows how many levels down the game had to go.
- **Fixed:** with Low graphics in the rain (the phone setting), the wet road made every frame fail, so the game stopped drawing.

## Graphics

Every Porsche is a Blender-made 3D model (see [Cars](#the-blender-porsches)). Three.js with physically based materials: clear-coat car paint and reflective glass lit by an environment map. It adds dynamic sun shadows, ACES tone mapping, bloom, SMAA anti-aliasing, fog and three times of day with lit windows at night. You can pick HD, Ultra, High or Low graphics in the garage. Low is meant for laptops and phones.

**HD graphics 🖥️** (the top setting, for gaming computers):

![High and HD graphics side by side](media/hd-graphics.jpg)

- **Super-sharp picture:** the game draws at least 1.5× your screen's pixels (up to 2×), so even a normal 1080p screen gets a supersampled picture, plus 4× MSAA and SMAA on top for smooth edges.
- **Ambient occlusion:** soft contact shadows wherever things meet: under the cars and round the tyres, along kerbs, in building corners and on the garage floor. It reads the depth the game already drew, so the world isn't drawn twice. It fades out in the distance and leaves the sky, lamps and neon alone.
- **4K sun shadows** (4096 × 4096, like Ultra).
- **Sharpest reflections:** your car's live street reflection is 512 px a side and updates every frame, and the wet-road reflections are drawn at 70% of the screen size.
- **More detail further away:** the detailed Tokyo buildings reach 1.6× further, the detailed country houses 1.5× further.

**Real-looking buildings 🏙** (every building in Tokyo and in the country towns):

![Tokyo's buildings before and after, by day and by night](media/buildings-hd.jpg)

- **Walls:** concrete and plaster with a fine grain and bumps you can see up close, rain streaks running down the walls, grime along the street, and gravel and weathering on the roofs.
- **Glass:** windows and glass towers are real mirror-like glass. They reflect the sky and its clouds, and each pane is a little different, so a tower's face breaks up like a real one.
- **At night:** every room is lit its own way. Some are bright, some dim and some dark, in warm and cool light, instead of all the windows glowing the same.

**A living world 🌳🌊** (made to look like Forza Horizon 5):

![The turquoise sea by day, sun glitter on the sea at sunset, a Tokyo street at sunset, and sunset light glowing through the leaves](media/world-hd.jpg)

- **Air:** the haze is thicker down low and thinner up high, so far-off hills and towers fade into the sky like real air. Looking towards the sun the haze glows warm and golden, especially at sunset.
- **Trees:** round, bumpy crowns with clumps of leaves, some greener and some yellower. They sway in the wind, and the sun shines through the leaves when it's behind them.
- **Roads:** real asphalt with stones you can see up close, cracks, darker repaired patches and oil stains. The low sun catches the smoother bits, and the rain still makes the roads shiny. The pavements get a fine stone texture too.
- **Sea:** clear turquoise water close by, turning deep blue further out. The ripples no longer repeat in a grid, the sun sparkles on them, and when you look towards a low sun the wave tops glow turquoise where the light shines through them.
- **No glitching:** tree shadows now sway together with the leaves, so the crowns don't flicker. Thin details like road cracks, sea sparkles and ripples fade out smoothly in the distance instead of shimmering.

**Smooth driving 🧈** (no more little freezes while you drive):

- The game gets every building, tree and car ready for the graphics card in the background, a moment after it loads, so nothing has to stop and get ready the first time you drive up to it.
- Switching to the driver's seat no longer freezes: the cockpit is built quietly a few seconds after you start driving.
- The lights in the world stay the same when you switch views or hop into the helicopter, so the game never has to redo all its graphics at once.
- While you drive, the remaining cars load more slowly and in the game's spare moments, and they unpack much faster.
- Tokyo only updates the buildings that change as you drive past, instead of all of them every 25 m.

**More realistic cars 🏎️** (like Forza Horizon 5):

![A car in the street, and its printed tyre and darker sills up close at speed](media/cars-real.jpg)

![Before and after the shading baked in Blender](media/cars-baked-shade.jpg)

- **Shading baked in Blender:** every car model now carries its own shading, worked out in Blender with Cycles ray tracing. Places that see less of the sky are darker, like on a real car: the wheel arches over the tyres, the vents and grilles, the shut lines, the sills over the road, the rim behind the spokes and the cabin behind the glass. It darkens the sky light and the reflections, and the sunlight a little in small hollows.
- **The Porsche 911 GT3 RS and the AMBOOLA Taiyō look like real cars:** the GT3 RS was rebuilt in Blender against photos of the real 992 GT3 RS. It has the big upright oval headlights with dark insides and the 4 LED dots, the two big bonnet vents with carbon fins, a wider nose with a tall black front, corner intakes with blades, louvres on the wings and the big vents behind the front wheels. The Taiyō is now built like a real electric hypercar: low and wide with a cab-forward cabin, slim LED headlights joined by a light line across the nose, a big black mouth, deep intakes behind the doors, a carbon roof, skirts, splitter and diffuser, a red pinstripe, a full-width light bar, Y-spoke wheels and a swan-neck wing.
- **Sharper reflections on High:** your car's live street reflection is twice as sharp as before (256 px a side instead of 128), so the street no longer shows in the paint as blocky smudges.
- **Grounded:** the lower body (sills, the bottom of the bumpers) catches less sky light and fewer reflections, just as a real car does next to the road, so cars sit on the road instead of floating over it.
- **Real tyres:** the brand name is printed round the sidewall (AMBOOLA · P ZERO · 275/35 ZR20), the sidewall rubber has a satin sheen, and the tread is matt.
- **Spinning wheels blur:** as the wheels spin faster the spokes melt into a smooth spinning disc, like in a photo of a fast car.

**Better graphics 🌇** (November 2026):

![Before and now: midday street, the city from above, sunset](media/better-graphics.jpg)

- **Soft shadows in every corner on High and Ultra:** ambient occlusion (it was only on HD before) darkens the places light can't reach well: under the cars, where buildings meet the street, along kerbs, in doorways and between buildings. On slower computers the 60 FPS mode turns it off before it makes the picture softer.
- **Richer midday light:** a stronger sun a little lower in the sky and a softer sky light. Sunlit and shaded sides of buildings look different, buildings throw shadows across the streets, and the colours are deeper instead of washed out.
- **A city in the reflections:** glass towers, windows and car paint reflect a city skyline instead of an empty sky. It has hazy towers by day, dark ones at sunset and lit windows at night.
- **Real autumn leaves and spring petals:** the leaves blowing through Tokyo in autumn are leaf-shaped, in red, orange, gold and brown, and they spin and tumble as they fall. Before, they were round orange dots. Spring's cherry petals are petal-shaped too.

**The Horizon look ☀️** (made to feel like the big open-world racing games):

![Before and after the Horizon look](media/horizon-look.jpg)

- A punchy colour grade: richer colours, more contrast, warm sunlight and cool shadows, a soft dark edge round the picture, and a crisper image.
- **Clouds** drifting across the sky, lit on the side facing the sun, pink-orange at sunset and grey when it rains.
- **Sun flare and light rays** when you look towards the sun. Buildings and clouds block them, just like real sunlight.
- **Live reflections** on your car (High and Ultra): the paint, glass and chrome mirror the real street, buildings and sky as you drive.
- **Showroom shine** on every car: a mirror-smooth clear coat with stronger sky and sun reflections, and tiny metal flakes that sparkle up close on metallic paints. City cars are glossier too.
- **Speed blur** round the edges of the screen above 150 km/h.
- Low graphics keeps the colour grade and the flare, but skips the heavier effects so phones stay smooth.

## Sound

There are no audio files; all sound is generated live with the Web Audio API.
- **🎵 Race music:** every race has its own happy song, written for the game and played live, with drums, bass, chords and a tune. While the lights count down you only hear the drums and bass; at GO the whole song starts with a crash. Every second time round, a harmony joins the tune. Win, and a fanfare plays! The song's name shows where the radio station usually is. The radio rests during races. Switch between the AMBOOLA songs, your Spotify and off with **P → 🎵 MUSIC** (or on the title screen in ⚙ Settings).
- **🦂 Scorpions in races (Spotify):** pick **🦂 SCORPIONS** under Race music (title screen → ⚙ Settings, or **P → 🎵 MUSIC**). Every race then plays its own Scorpions song in Spotify's player above the map. If a race lasts longer than its song, the next song from the mix starts. The music pauses when the race ends or you pause the game. When you are logged in to Spotify in the same browser you hear whole songs; when you are not, Spotify plays 30-second bits. If Spotify can't load (no internet), the AMBOOLA songs play instead.
  - **Circuits:** Amboola Grand Prix *Rock You Like a Hurricane* · Fujimi Speedway *Speedy's Coming* · Bayside Oval *The Same Thrill* · Akagi Pass *Blackout* · Kanto Short Circuit and your own tracks *Now!* · Sakura Ring *No One Like You*
  - **Specials:** drag races *Dynamite* · night meets *Big City Nights* · the Shadow King *Bad Boys Running Wild* · crazy karts *Crazy World* · the World Race ($1,000,000 prize) *Money and Fame* · the Lantern Race *Wind of Change* · the desert rally *Arizona*
  - **Countries:** Cyprus *Coming Home* · Italy *Kicks After Six* · Dubai and Egypt *Arizona* · Paris *Make It Real* · New York *The Same Thrill* · Swiss Alps *Can't Live Without You* · London *Twentieth Century Man* · South Africa *The Zoo* (with the lions and monkeys!)
  - **Your own playlist instead:** press **P → 🎸 MY SPOTIFY PLAYLIST** and paste a link (in Spotify: open the playlist → **Share → Copy link**). **🦂 SCORPIONS RACE MIX** in the same box brings the Scorpions back.
  - **Circuits:**
    - Amboola Grand Prix: *Sunshine Grand Prix* (happy rock)
    - Fujimi Speedway: *Fuji Speed Star* (eurobeat)
    - Bayside Oval: *Bayside Boogie* (disco)
    - Akagi Mountain Pass: *Akagi Eurobeat*
    - Kanto Short Circuit: *Pixel Power* (8-bit)
    - Sakura Ring: *Sakura Festival* (flute and taiko drums)
  - **Specials:**
    - The Shadow King: *Champion's Charge*
    - Crazy karts: *Candy Kart Party*
    - The World Race: *Around the World*
    - Drag races: *Nitro Countdown*
    - Night meets: *Neon Night Drive* (synthwave)
    - The Lantern Race: *Lantern Matsuri*
    - The desert rally: *Desert Dash*
    - Your own tracks: *Pixel Power*
  - **Countries:**
    - Cyprus: *Island Breeze* (steel drums)
    - Italy: *Ciao Velocità* (mandolin)
    - Dubai and Egypt: *Desert Dash*
    - Paris: *Café Turbo* (swing accordion)
    - New York: *Bayside Boogie*
    - Swiss Alps: *Snowy Polka*
    - London: *Double-Decker Pop*
    - South Africa: *Jungle Drums* (marimba and whistle)
- **Combustion engines** are built from individual cylinder firing pulses passed through exhaust resonances. The pulse layers are cross-faded by RPM, so the engines each sound different: Porsche flat-six, V8, the 918's high-revving V8, the Lamborghini and Ferrari V12 shriek, the raspy Huracán V10, flat-plane twin-turbo V8s, the Ferrari 296's and McLaren Artura's twin-turbo V6, Bugatti's deep quad-turbo W16, and the Tourbillon's 9,000 rpm V16. The hybrids (Revuelto, Temerario, SF90, LaFerrari, 296, W1, P1, Artura, Tourbillon) also have an electric-motor whine.
- On top of that: throttle-dependent tone, a rev-limiter stutter, crackles when you lift off, shift cuts, and turbo whistle with blow-off valve on the turbo cars.
- **Porsche electric cars** have motor and inverter whine plus a low synthesized drive sound.
- **Teslas** are almost silent, like the real cars. You hear a clean motor and gear whine that climbs with speed, a regen whine when you lift off, and the low pedestrian-warning hum below 30 km/h.
- **Around the car:** tyre squeal, road rumble, wind noise, crash sounds and board smashes.

---
*Fan-made game. Not affiliated with or endorsed by Porsche, Tesla, Lamborghini, Ferrari, McLaren or Bugatti. Model names are used only to identify the cars.*

## Super fun update 🦖🍌🎢🚤🚁

- **🛻 Tow truck and 🚒 fire engine jobs.** Get them at the AMBOOLA Rescue station: tow broken-down cars to the junkyard, or spray burning buildings with the water cannon.
- **👻 Ghost car.** In races, a see-through blue copy of you drives your best race on that track.
- **⚽ Car soccer.** Play in the AMBOOLA Arena: your car against a robot car with a giant ball. A match lasts 2 minutes.
- **🦖 Monster attack.** Gojira-chan, a friendly giant dinosaur, walks out of the sea and stomps through Tokyo. Rescue the 6 groups of people on its street before it gets to them. Start it from the 🦖 ring.
- **🍌 Crazy races.** Switch on CRAZY MODE in the races list. Drive through ❓ boxes to get a 🚀 rocket, a 🍌 banana or a 🛡 shield, and press **I** to use it.
- **🎢 AMBOOLA Land.** A theme park you reach from the 🎢 ring. Drive the red rollercoaster yourself, up to 34 m high. There is also a loop, jumps, a castle, a Ferris wheel, a carousel and a drop tower.
- **🚤 Boat mode.** Drive down the boat ramp at the harbour (one street west of the Paris bridge) and any car turns into a speedboat. Drive back up the ramp to be a car again.
- **🚁 Helicopter.** Buy it in the garage and press FLY.
  - Controls: **W/S** fly forward and back, **A/D** turn, **↑ or Space** go up, **↓ or Shift** go down.
  - You can land on any roof.
  - Rescue jobs: pick people up from a roof (green beam), then fly them to the 🏥 helipad on AMBOOLA HQ.
  - Press **Enter** on a street to get out and drive.

The new models are made in Blender: `models/blender/work_trucks.py`, `monster.py` and `heli.py`.

## Even MORE fun 🪙🏗️⭐🎆👑🐶

- **🪙 Golden coin hunt.** 100 spinning gold coins are hidden around Tokyo, in every area and on the tallest roofs (bring the helicopter!). Each coin pays $500. Find all 100 to unlock the secret **AMBOOLA Golden Tora**.
- **🏗️ Track builder.** Go to the 🏗 ring in Tokyo.
  - Put down jumps, mega ramps, landings, loops, walls, ⚡ boost pads and 🏁 gates.
  - ↻ turns a piece, and the eraser removes one.
  - Press ▶ DRIVE to race through your gates for a lap time. Your track is saved.
- **⭐ Levels and badges.** Everything you do gives stars. Each level pays a gift and unlocks new paint colours, wheels and horns. Press **J** to honk. See your badges with ⭐ LEVEL & BADGES in the pause menu.
- **🎆 Festival nights.** At night (press T), Tokyo has lanterns over the streets and fireworks. The 🏮 Lantern Race goes through 8 torii gates against the clock.
- **👑 Final boss.** The Shadow King races you when you reach level 15. Beat him for $5,000,000 and the Champion badge.
- **🐱 More pets.** Choose a cat, a parrot or a tiny flying dragon in CUSTOMIZE.

## Even more fun 🪙⭐🎆👑🏗🐉

- **🐈 🦜 🐉 More pets** (CUSTOMIZE): a cat that looks out of the window, a parrot on the roof and a tiny dragon flying above your car. Made in `models/blender/pets.py`.
- **🪙 Golden coin hunt.** 100 spinning coins are hidden all over the world: on Tokyo streets, in every country and area, and on top of skyscrapers (take the helicopter!). Find all 100 to unlock the secret **AMBOOLA Golden Tora**.
- **⭐ Levels and badges.** Everything you do gives stars. Each new level gives you money and unlocks new paint colours, wheels and horns (press **J** to honk). Your badges are under **⭐ LEVEL & BADGES** in the pause menu.
- **🎆 Festival nights.** At night (press **T**), Tokyo has lanterns and fireworks. Win the 🏮 **Lantern Race** through 8 torii gates.
- **👑 The final boss.** The Shadow King races you once you reach level 15 or have almost finished every mission. His ring is outside AMBOOLA HQ.
- **🏗 Track builder.** Put down jumps, loops, walls, boost pads and numbered gates from above, then press ▶ DRIVE and race your own lap.

## Better-looking cars ✨

Every car is now rebuilt in Blender with extra details, added automatically by the shared car kit (`models/blender/carkit.py`):

- **Wheels:** two-tone spokes with a shiny strip down each spoke, drilled brake discs, curved brake calipers with a logo, and grey lettering on the tyres.
- **Body:** windscreen wipers, door handles, a gloss-black sill between the wheels, a badge on the front and the back, a shark-fin antenna on the roof, shut lines round the bonnet, and a honeycomb mesh in the black grilles and air intakes.

Each detail is skipped when a car already has its own version, or when there is nowhere to put it (for example, no antenna on open-top cars). A car script can turn all of them off with `k.no_details = True`.

### Better shapes 🏎️

Every car's body is also sculpted by the kit (`Car.sculpt()`, run just before the wheel wells are cut):

- **Fender flares:** muscular bulges round every wheel, so the doors between them look slimmer.
- **Sculpted bonnet:** the middle of the front lid sits lower than the fender tops.
- **Crisp edges:** a sharper shoulder line from nose to tail, and sharper nose and tail panels.
- **Cut-in nose and tail:** the lower nose and tail are pulled in, so they look like a sharp front and a diffuser instead of a round bar of soap.
- **Tapered tail:** the back narrows a little.
- **Low parts:** a carbon splitter lip under the nose and fins in the rear diffuser.

Buses and trucks only get a light version. A car script can set `k.flare_amt` (0 turns the sculpting off).

### Real shapes for every car 📐

Before, most cars were the same Ferrari body stretched to a new size, so they looked alike. Now every real car has its own shape, worked out from its real size and the way it really looks:

1. **Looked up on the web:** each car's length, width, height and wheelbase, and its design features (the F8's S-duct, the 812's slotted rear window, the GT-R's four round tail lights, the Bugattis' C-line, and so on).
2. **Drawn as a few outlines** in [`models/blender/carshape.py`](models/blender/carshape.py):
   - the side view down the middle (bonnet, windscreen, roof, tail)
   - the shoulder line along the doors
   - the body seen from above
   - the roof seen from above
3. **Built by the shape maker:** it turns those outlines into the body, the glass, the mirrors and the cabin.
4. **Sister cars share one design:** `scaled()` stretches it to each car's real size. Examples:
   - all McLarens from the 750S
   - all Bugattis from the Chiron
   - the Koenigseggs from the Jesko

That covers every Ferrari, Lamborghini, McLaren, Bugatti, Koenigsegg, Toyota, BMW, Audi, Mercedes-AMG, Rolls-Royce and Tesla, plus the Mustang, Corvette, GT-R, NSX, Pagani and Devel. Some cars keep the special shapes they already had:
- the Porsches, traced from a real drawing
- the G 63 brick
- the Cybertruck and Cybercab
- the 2008 Roadster
- the made-up AMBOOLA cars

**No more see-through roofs:** on some cars the side windows reached up onto the roof, so cutting the windows open also cut the roof away, and the car looked like a convertible. The side glass now stops where the body turns into the roof.

### Checked against real photos 📷

Every car was compared with real photos of the real car (from Wikimedia Commons), side by side with a Blender render of our model, and then rebuilt with more real parts:

- **Real headlights:** each one sits in a recess behind a clear glass cover, with a silver reflector, projector lenses and always-on LED daytime lights in the car's own pattern (Porsche's four dots, Lamborghini's Y, Tesla's eyebrow, McLaren's hockey stick). Most headlights were drawn too small, so they are now the real size.
- **Real tail lights:** red glass over a dark-red lamp with bright LED bars inside.
- **Real air intakes:** grilles and intakes are cut into the body instead of being black stickers, with a honeycomb mesh set back inside them. Vents, gills, louvres and scoops are real slots.
- **Tail lights in the right place:** on many cars the tail lights had slipped into the middle of the tail. They now sit at the corners and wrap round the sides, like the real ones (GR86, Supra, Revuelto, Model S, M4, Corvette, Mustang, Phantom and more).
- **Real wheel designs:** each car gets wheels shaped like its real ones. There are Y-spokes (M4 CSL, R8, Chiron Pur Sport), swept "turbine" blades (Taycan, Revuelto, Model S, W1), a cross-spoke lattice (Devel Sixteen, Phantom), aero covers (Cybertruck, Bolide, AMG ONE) and the CC850's "phone dial" with six round holes.
- **Real grilles:** the BMW kidneys, the Audi Singleframe and the Rolls-Royce Pantheon grille are real openings with the slats or vanes set inside, not stickers.
- **Better body lines:** a flat floor with a tight sill, a crisper shoulder line, and a rounded nose where the real car has one (the wedge supercars keep their sharp blade).
- **Fixes for the famous faces:**
  - the 911s have tall front fenders with upright round lamps (the "frog eyes")
  - the GR86 and GR Supra have their long swept lamps and wide grilles
  - the Lamborghinis and Ferraris have bigger lamps and wider mouths
  - the McLarens have their big "eye socket" lamps with an intake under each one
  - the Bugattis have a bigger horseshoe grille that is a real opening, with the number plate moved off it
  - the Koenigseggs have their wide "smile" mouth
  - the Teslas, BMWs, Audis, Mercedes, Rolls-Royces, Mustang, GT-R, Corvette, NSX and Pagani have real-size lamps

In the game, the new parts have their own materials: clear and red lens glass, a shiny lamp reflector, glowing LED strips, and a grille material with real see-through honeycomb holes.

The HD photos in the garage were taken again with the new models. Here are some of them, before and after:

![Before and after: the 911 GT3 RS, Jesko, W1, GR86, Revuelto and Chiron Super Sport](media/cars-before-after.jpg)

### Traffic cars from Blender 🚕

The cars driving around the city are real Blender models now too, made with the same car kit as the cars you drive (`models/blender/traffic.py`):

- **Kei car:** a tall little box car with a sliding door.
- **Taxi:** a tall Tokyo taxi with round lamps, a chrome grille and a glowing roof sign.
- **Sedan:** a family car with a chrome grille.
- **Van:** a one-box van with a tall roof and a sliding door.
- **Truck:** a flat-nosed truck with a big white box.
- **Police car:** white on top and black below, like a real Japanese police car. The red and blue lights on the roof still flash.

They are a lighter version of the kit (simpler tyres, no brake calipers), because dozens are on the road at once. Up close you see the Blender model; far away (70 m, 45 m on phones) the game shows the old simple box car, so the game stays fast. They drive in the city, on the expressway, on the highway and the bridges, and ride on the ferry.

### Tokyo from Blender 🗼

Tokyo itself is rebuilt in Blender too (`models/blender/city_tokyo.py`). Every one of its 2,700 buildings keeps its exact place and height, so crashes and the helicopter's rooftops work just like before:

- **Towers and offices:** blue glass towers with window frames, dark glass towers with fins and a glowing top line, grey offices with sun shades, and white modern buildings with roof gardens.
- **Apartments ("mansions"):** long balconies with railings and air-conditioner units.
- **Shops on every street:** big shop windows with coloured signs and awnings.
- **Japanese houses:** two floors, a tiled roof, a balcony with a laundry pole, and some with a wooden lattice front.
- **Harbour warehouses:** ribbed metal walls, roller doors and skylights.
- **Tokyo Tower:** orange and white, with its observation decks and its lights.
- **The temple:** a five-storey pagoda with a gold spire, the main hall, red torii gates and stone lanterns.
- **New trees and vending machines.** The trees still change with the seasons, with pink cherry blossom in spring.

Buildings close to you are detailed and the rest are simpler, so Tokyo stays fast (on **Graphics: LOW** all of them are the simple kind).

### Countries from Blender 🌍

Every country's town is now made in Blender too (`models/blender/cities.py`, one `city_<country>.py` per country, built with `citykit.py`):

- **🇨🇾 Cyprus:** white houses with blue shutters and solar water heaters on the roofs, stone houses with wooden balconies, palms and olive trees, Kolossi Castle, the old Kourion theatre, Aphrodite's Rock and a church with a red dome.
- **🇮🇹 Italy:** ochre houses with green shutters and red-tile roofs, cypress trees, the Colosseum (you can drive in through its arches), the Leaning Tower and a fountain square.
- **🇦🇪 Dubai:** glass towers with lit tops, the Burj Khalifa, the Burj Al Arab on its island and the Grand Mosque with gold domes.
- **🇫🇷 Paris:** cream apartment blocks with shops, awnings, iron balconies and roof windows, the Eiffel Tower, the Arc de Triomphe (drive through it) and café tables with red parasols.
- **🇺🇸 New York:** stone, brick and glass skyscrapers with water tanks and fire escapes, the Empire State Building with its glowing top, and the Statue of Liberty on her star-shaped island.
- **🇨🇭 Swiss Alps:** wooden chalets with red flowers, carved balconies and snowy roofs, snowy fir trees, the village church and the fondue hut.
- **🇬🇧 London:** brick houses with coloured doors, a pub, Big Ben with its clock faces, the London Eye (its wheel turns), the palace, red phone boxes and red double-decker buses.
- **🇪🇬 Egypt:** sandy houses with wooden balconies, little domes and pigeon towers, date palms, the Sphinx, three stepped pyramids with gold tops and an obelisk.

Windows light up at night. Houses close to you are detailed, and houses far away are simpler, so the game stays fast (on **Graphics: LOW** every house is the simple kind). A country's Blender town loads when you come near it (9 km). Until then, and if it can't load, you see the old box houses.

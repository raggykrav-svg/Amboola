# Amboola AI

A chat app with a red and black look. You sign in, pick what you're interested in, and chat with **Amboola**, an AI that helps you read, plan and discover.

![Amboola AI](og-image.png)

## What's in it

- **Sign-in screen** with *Continue with Google*, *Continue with Microsoft* and *Continue with Apple*.
- **"What are you interested in?"** after you sign in: Reading, Planning and Discovering. Amboola uses your picks to suggest things to ask.
- **A greeting with your name** on every new chat, a different one each time from more than 40: *What's up, Alex?*, *Ready when you are, Alex. What's the plan?* or *Good morning, Alex! What's first today?* (some fit the time of day or the weekend).
- **Connect apps:** the picture button in the bottom-left corner (four tiles and a red plus). It opens a search of 54 apps in groups: **AI apps** (ChatGPT, Gemini, Claude, Copilot and more), **messages** (WhatsApp, Telegram, Discord, Messenger, Signal and more), **MEGAcode apps** (GitHub, Blender, Unreal Engine, Unity, Godot, Roblox Studio, VS Code and more) and everyday apps such as Gmail, Spotify and YouTube. Pick one, and the app's own sign-in page opens on the web. If you're already signed in there, it recognizes you, and you come back and tap *I've signed in*. **Your devices** at the top shows the device you're on and opens Find My (iPhone, iPad, Mac), Find My Device (Android) or Microsoft's devices page to find your others: a web page can't see your other devices by itself.
- **Settings:** the gear next to it. It shows your usage, the **5-hour limit** and the **weekly limit** with when each one resets, Amboola's own models (download or remove them), and the voice settings.
- **A models button** under the message box: pick **Amboola 2.1** (quick and light), **Amboola 4.4** (smarter) or **Amboola 4.5** (the strongest, for realistic 3D games; it needs a graphics chip), free open models that run right on your device with no key, **Auto**, which picks the model and how hard it thinks for each message, **Amboola 1.3** and **Amboola 1.5**, Amboola's own small models, trained from zero, or **Claude**, the extra choice, with a Claude key or an Amboola server. **Double-click a model** (or tap its level) to choose how hard it thinks: **Fast**, **Medium**, **High** or **MEGAcode**. See [Models and levels](#models-and-levels).
- **Coding mode:** the *Mode* switch at the top of the sidebar, under *New chat*. Describe an app or a game and Amboola writes the whole thing. A finished web page gets a **Run** button: the game or app plays right in the chat, in a sealed box, and you can restart it, play it full screen or download it.
- **Tests and fixes, like a coding agent:** in Coding mode the app tests every program Amboola writes or changes. A small test window opens at the top right and plays it for a few seconds (it types, clicks Start, presses keys and drags) while it watches for errors. When something breaks, the app sends Amboola a test report, and Amboola finds the cause and fixes it on its own, up to 2 times in a row; after that, a **Fix it** button does it. Problems while you play in **Run** show in a bar with **Fix it** too. Each fix counts as 1 message, even with MEGAcode.
- **Edits:** to change a program, Amboola sends only the lines that change, and the app puts them into the newest version. Press **Changes** to see exactly what changed, or **Run** to play the new version.
- **No freezing:** a loop in a program that never ends would freeze the whole app, so the app stops any loop that runs for over 3 seconds without a break, and reports its line so Amboola can fix it.
- **Pictures:** ask Amboola to draw something, such as a poster, a logo, a birthday card or a wallpaper, and the picture appears right in the chat. There's no code to copy or paste: tap the picture to see it big, **Save** it as a PNG, **Share** it from a phone, or press **Code** to see how it was drawn. Amboola draws with code (SVG), so its pictures are illustrations, not photos.
- **Pictures from the web:** ask to see something real, like *show me a picture of a tiger*, *send me photos of the Eiffel Tower* or *what does a narwhal look like?*, and Amboola shows real, free pictures of it from Wikipedia above its answer, with who made each one and its license. It works with every model. See [Pictures from the web](#pictures-from-the-web).
- **Download the app:** the download button in the bottom-left corner (or Settings, *Download the app*). It installs Amboola on a phone, tablet or computer with its own icon and window, and it opens even without internet. See [Download the app](#download-the-app).
- **Voice assistant:** the sound-wave button next to Send. Talk, and Amboola answers out loud. The big red circle shows when it's listening, thinking and talking. Stop talking and it sends what you said; tap the circle to send sooner or to interrupt Amboola, and after it answers it listens again by itself. The whole conversation stays in the chat, where spoken messages have a small microphone. Every finished reply also has a **Listen** button. See [The voice assistant](#the-voice-assistant).
- **Updates you choose to get:** a new version downloads by itself, and a notice says when it's ready and what's new, such as a new model (new models show in the models menu as *New · comes with the update*). Press **Update** to get it; until then you keep the version you have, even after closing the app. See [Updates](#updates).
- **Chats that carry on:** close the app while Amboola is answering or building, and when you open it again the chat is there and the reply, the test or the build carries on from where it stopped. What you typed and didn't send is kept too. See [Chats that carry on](#chats-that-carry-on).
- **Amboola Bot:** a second, simpler app with robot helpers you make yourself, who live in a room, for easy questions and for jobs with a time (*make a game, you have 1 day*). It picks its own model, so there's no model menu. Open it from **Amboola Bot** in the sidebar, or at [`./?bot`](https://raggykrav-svg.github.io/Amboola/ai/?bot). See [Amboola Bot](#amboola-bot).
- **10 chats at once:** start a new chat while others are still answering. Up to 10 chats can answer at the same time, and 5 of them can be coding (Coding mode or MEGAcode). A red dot in the chat list shows which ones are working, and a message pops up when an answer is ready in a chat you're not looking at.
- Chat history, web search with sources, copy buttons, and a layout that works on phones. It can be added to a phone's home screen like an app.

![Coding mode, with the levels of Amboola 4.4 open](../media/amboola-ai-coding.jpg)
![Run: a game playing right in the chat](../media/amboola-ai-run.jpg)
![The test found a bug, Amboola fixed it with an edit, and the test passed](../media/amboola-ai-tests.jpg)
![A picture drawn in the chat, while 5 other chats are still answering](../media/amboola-ai-pictures.jpg)
![The voice assistant: listening, and Amboola answering out loud](../media/amboola-ai-voice.jpg)

*These pictures come from the demo mode (`AMBOOLA_FAKE_BRAIN=1`), so the game, its bug and its fix, the sunset and the spoken answer are small demos built into the server, not made by the AI.*

## How Amboola was taught

Amboola has three kinds of models, and you pick one with the models button:

- **Amboola 2.1, 4.4 and 4.5** run right on your device, in the browser. Training a big AI from nothing takes huge data centers, so they're built on **Qwen3.5** (0.8, 2 and 4 billion parameters), free open models made by Alibaba's Qwen team and shared under the Apache 2.0 license. The Amboola team didn't train Qwen3.5 itself: it teaches it to be Amboola with [`open/prompt.js`](open/prompt.js), which gives it its name, who it's talking with, today's date, how long to answer at each level, how to write programs that work with Run, and how to stay honest and keep people safe. They need no key and no server, they're free, they have no usage limits, and they work offline once downloaded (about 0.5 GB, 1.4 GB and 2.9 GB, once). What you type stays on your device, except a question of fact that Amboola's fact book can't answer: that question (only the question) is looked up on Wikipedia, unless you switch that off in Settings. See [Getting facts right](#getting-facts-right).
- **Amboola 1.3 and 1.5** are small models the Amboola team trained from zero, on one computer: see [Amboola's own models](#amboolas-own-models-amboola-13-and-15).
- **Claude**, an AI model made by Anthropic, is the extra choice, for hard coding and big projects. It needs a Claude API key or an Amboola server. Its "teaching" is in [`brain.js`](brain.js): a long set of instructions that gives it Amboola's personality and skills. It covers how to explain things, make plans, recommend books, help with homework, coding, writing and languages, stay honest, keep people safe, and even talk about the Amboola games. It also has web search on the server.

Small models that run on a phone or a laptop know much less than a big online AI and make more mistakes. For a big game or a hard problem, pick Claude.

### Getting facts right

On its own, Amboola 2.1 mixes facts up: asked plainly, it called Ho Chi Minh City the capital of Vietnam and the brain the body's largest organ, and it padded right answers with made-up details. So before 2.1 or 4.4 answers a question of fact or a sum, the app looks it up ([`facts/facts.js`](facts/facts.js)):

1. **Amboola's fact book** ([`facts/general.txt`](facts/general.txt) and [`facts/world.txt`](facts/world.txt)): all 197 countries (capital, continent, population, area, languages and money, and the largest city for 71 of them), every U.S. state's capital, all 118 chemical elements, and about 360 everyday facts about space, the Earth, science, the body, animals, history, inventions, books, music, sports, numbers and food. It's on the device, so it works offline too. `world.txt` is made from [Wikidata](https://www.wikidata.org) (free to use, CC0) and the UN's population estimates by [`facts/build-world.mjs`](facts/build-world.mjs); `general.txt` is written by hand.
2. **A calculator** for sums: *what is 17 × 23*, *15% of 200*, *3/4 of 60*, powers and square roots.
3. **Wikipedia**, when the book has nothing good: the app searches English Wikipedia with the question and reads the start of the article that fits it best. Only the question is sent (with the one before it, for a follow-up), never your chat or who you are. Settings, *Check facts on Wikipedia*, switches it off.

The model reads what was found, is told to answer from it, in a sentence or two, without adding facts or numbers of its own, and picks its single best answer every time (no dice). Under the reply, *From Amboola's fact book* or *Worked out with the calculator* says where the facts came from, and a Wikipedia article shows as a link. Hellos, stories, advice, code and questions about Amboola aren't looked up. A follow-up like *"and its population?"* is looked up together with the question before it.

**How much it helps.** We asked Amboola 2.1 (at Medium, on a computer's processor) 233 questions with a known answer, once on its own and once with the facts, and checked each reply:

| Questions | Amboola 2.1 on its own | With the facts |
| --- | --- | --- |
| 80 common questions (capitals, planets, inventors, the body…) | 65 right (81%) | 80 (100%) |
| 37 harder ones | 20 (54%) | 37 (100%) |
| 12 sums | 12 | 12 |
| 54 new questions, written after the fact book | 32 (59%) | 44 (81%) |
| 50 more new questions, kept back until everything was finished | 33 (66%) | 44 (88%) |
| Replies with numbers that weren't in the question or the facts (made up) | 129 of 233 | 13 of 233 |
| Length of a reply | about 5 sentences | 1 or 2 |
| Time for a reply | 12 seconds | 4 seconds |

To be fair about these numbers: the fact book was written while testing the first 129 questions, so the 100% there shows the lookups work, not how often it's right in general. The new questions are the real test. The first 54 were used to improve how the app finds facts (never the fact book itself), and the last 50 were written after all of that and asked once, so 88% is the fairest number. The misses show what's left: when neither the book nor Wikipedia has the answer, 2.1 still guesses, and it can guess wrong (it said the brain is the largest internal organ). It sometimes picks the wrong Wikipedia article (a soap opera character for "what sport does Serena Williams play"), and it can misread a fact (asked who first flew alone across the Atlantic, it gave Amelia Earhart, the first *woman*). Hellos, stories and the other chat questions were answered as before (5 of 5).

**Amboola 4.4** gets the same facts. Asked the same questions the same way (at Medium, on the same processor), with the facts it got all 80 common questions, all 37 harder ones and all 12 sums, 46 of the 54 new ones (85%) and 46 of the 50 kept back (92%, asked once), with no wrong claims. On its own it got 42 of those 50 (84%), but 24 of its 50 replies had numbers it made up (with the facts, 1), it wrote about 4 sentences a reply instead of 1, and it took twice as long (18 seconds a reply instead of 8). On its own it said Margaret Atwood wrote *Matilda* and that Numa Pompilius was the first emperor of Rome; with the facts it got both right. Its misses with the facts are like 2.1's: questions that neither the book nor Wikipedia answered (it said the Thames is the UK's longest river), the wrong Wikipedia article (a different Serena for "what sport does Serena Williams play") and a misread fact (Amelia Earhart again). Two changes came from 4.4's misses and apply to both models: Wikipedia is searched with *United Kingdom* and *United States* in full (its search took "uk" for the start of "Ukraine"), and an answer to a question of fact that has no facts found is one short sentence with no added numbers. With them 2.1 made up numbers in 10 answers instead of 15, with the same score, and 4.4's score didn't change (175 of the same 183 questions instead of 176: one answer came out differently).

To add facts, write them in `general.txt`, one fact a line (words after `||` only help find the line). To refresh the countries, run `node facts/build-world.mjs` (it needs the internet).

**Coding lessons.** `brain.js` also has a coding playbook that Claude reads in Coding mode and with MEGAcode. It teaches it to work like a careful professional coding agent: understand what's wanted, plan the structure, write complete code with no gaps, test it in its head the way the app will test it, and then say honestly what it checked. It teaches it to fix bugs like a pro (read the error exactly, trace it back to the root cause, fix every copy of the mistake, and never repeat a fix that didn't work), to change a program with small edits instead of writing it all again, and to write programs that never freeze the page. For games that run in a browser it covers one-file HTML games that work with Run, 3D with Three.js (realistic lighting, shadows, reflections, materials for paint, glass, chrome and asphalt, bloom, particles and camera shake), physics with a fixed time step (cars with gears, tire grip, drifting and downforce; characters with jump buffering), sound made with the Web Audio API, touch controls for phones, and keeping it fast. It also covers apps and websites, many other languages and game engines (Python, C#, Unity, Godot, Unreal, Roblox and more), Git and GitHub Pages, debugging, and teaching beginners step by step.

**Is it as good as Claude Code?** For one-page games and apps, the Claude choice works much the same way: it runs on the same kind of Claude model, it plans, it changes programs with edits, and every program gets tested and fixed. But Claude Code works on whole projects with many files on your computer: it runs any command, installs packages, runs real test suites and uses Git. Amboola can't do those things, so for big real projects Claude Code is still far stronger. Teaching (a prompt) can't make the AI model itself smarter; it can only give it a better way of working and better tools.

**Drawing lessons.** `brain.js` also teaches Claude to draw like an illustrator: one clear subject with a background, a middle and a foreground; a small set of colors that fit the mood; light from one side, with gradients, glows and soft shadows; textures such as clouds, water and fur made with SVG filters; and gentle animation, like twinkling stars. It can draw cartoons, stickers, posters, pixel art, logos, maps and charts. It names each picture, makes original ones instead of copying logos or characters, and says honestly that its pictures are illustrations, not photos.

**Want to teach it more?** Edit `open/prompt.js` for Amboola 2.1, 4.4 and 4.5 (reload the page), or `brain.js` for Claude (restart the server), and Amboola follows the new instructions on the next message.

## Models and levels

The models button sits under the message box. Its menu has three groups:

- **Amboola · on your device:** **Amboola 4.5** (the strongest, built on Qwen3.5 4B, about 2.9 GB, for realistic 3D games; it needs a graphics chip), **Amboola 4.4** (smarter, built on Qwen3.5 2B, about 1.4 GB, best on a computer), **Amboola 2.1** (quick and light, built on Qwen3.5 0.8B, about 0.5 GB) and **Auto**. Amboola 2.1 is the one picked at the start. A model downloads once, from Hugging Face, with its first message (or with **Download** in Settings, under *Models on this device*), and the reply shows how far the download got. Then it runs in the browser: on the graphics chip (WebGPU) when the browser has one, and otherwise on the processor, which is much slower, so there its chat answers are kept shorter. Amboola 4.5 runs only on a graphics chip: on the processor the browser runs out of memory for it, so where there's none it says so (and downloads nothing). On the processor it uses several cores at once in Chrome and Edge, from your second visit on (see [Several cores](#several-cores-on-the-processor)). Settings shows which, and **Remove** takes a model off the device.
- **Trained from zero by Amboola · on your device:** Amboola 1.3 and 1.5 (see below).
- **Extra · needs a Claude key or server:** **Claude**. On an Amboola server it uses the model in `AMBOOLA_MODEL_CLAUDE` (see `.env.example`). Where there's no server, as on the GitHub Pages site, it needs a Claude API key: see [Switch on Claude with a key](#switch-on-claude-with-a-key). Only Claude messages count toward the usage limits.

Double-click a model to pick its level. The level decides how much it thinks before it answers and how long the answer may be:

| Level | What it's for | Amboola 2.1, 4.4 and 4.5 | Claude |
| --- | --- | --- | --- |
| **Fast** | Easy things. Answers right away. | A few sentences. 4.4 in a chat: one or two, within about 1 second | Thinks a little; up to 16,000 tokens |
| **Medium** (the default) | The normal one. Good for most things. | A few paragraphs. 4.4 in a chat: a short paragraph, within about 2 seconds. 4.5 in Coding mode: realistic 3D games with Amboola's 3D kit | Thinks more; up to 32,000 tokens |
| **High** | Long texts and deeper thinking. | Thinks first (on a graphics chip), then a long answer. 4.4 and 4.5 in Coding mode: a pro build, up to about 10 minutes (4.5: about 15) | Thinks hard; up to 64,000 tokens |
| **MEGAcode** | Coding: whole apps and games, then tests and fixes them. Needs GitHub connected. | A game Amboola's game kit knows is built in seconds. Other apps 2.1 writes itself, and 4.4 makes a pro build (up to about 10 minutes). 4.5 makes every game itself, in 3D, as a pro build (about 15 minutes) | Anthropic's most capable model; up to 128,000 tokens; can take about 10 minutes and counts as 5 messages |

Every program any model writes is tested by the app, and problems go back to the model to fix.

### Several cores on the processor

Without a graphics chip, 2.1 and 4.4 run on the processor, and a browser lets them use more than one of its cores only on a page that is *cross-origin isolated*. GitHub Pages can't send the header that asks for that, so the app's offline worker (`sw.js`) adds it to the app's pages: `Document-Isolation-Policy`, which Chrome and Edge understand (other browsers ignore it, and the models use one core there, as before). The app then gives the engine 4 threads on a computer with 4 cores or more, and one fewer than its cores below that, so a small device keeps a core for the page (`open/threads.js`; the engine's own choice would be half the cores). The first visit isn't isolated, because the page comes before the offline worker; every visit after it is.

- **How much faster:** in Chrome on the test computer (4 cores, no graphics chip), Amboola 2.1 read its instructions at 14 ms a token instead of 46, and wrote at 0.7 seconds a token instead of 2.5, so the same 60-token answer took 47 seconds instead of 173 (with 2 threads, 88 seconds; with 3, 63). With all 4 busy, the page's timers still ran on time (13 ms late at most, in two runs), so the app stays responsive while it writes.
- **Still slow there:** writing one token at a time is the slow part on the processor in a browser (reading many at once took 14 ms a token, writing 700), far slower than with a graphics chip or in Node (see *On a slow device* below). The 8-bit model files didn't help: they are 70% bigger, and the same answer took 101 seconds instead of 92 (2 threads each), so the app keeps the 4-bit ones.
- **Sign-in still works:** unlike the older way (the COOP and COEP headers), this header leaves sign-in pop-ups alone. Google's and Apple's pop-ups send their answer to the app as a message, which works either way. Microsoft's ends on `redirect.html`, and the app reads that page's address, which works only when both pages are isolated or neither is, so just before it opens that pop-up the app notes whether it is (`auth.js`), and the offline worker isolates `redirect.html` only then.
- **What else it changes:** pictures, scripts and styles from other sites load without cookies (none of them need any), and the Run preview works as before.

### Amboola 4.4: answers in a second or two, and pro builds

Amboola 4.4 is the smartest model that works on any device, with or without a graphics chip, and the best coder of everyday apps and 2D games (for realistic 3D games, see [Amboola 4.5](#amboola-45-realistic-3d-games)).

- **Fast and Medium answer on a clock.** In a chat, 4.4 answers within about **1 second** on Fast and **2 seconds** on Medium, counted from when you send the message, once 4.4 is ready on your device (the first download and start take longer) and isn't busy answering in another chat. When the time is up it ends at the end of a sentence: one or two sentences on Fast, a short paragraph on Medium. Code and pictures in an answer are always written in full, and Coding mode isn't on the clock (a program can't be written in 2 seconds).
- **How it fits in the time.** Reading is the slow part for a model on a device, so as soon as 4.4 is ready it reads the first part of its instructions (who it is and how to answer, which stay the same from question to question) and keeps what it read. Each question then reads only what's new: the question, the facts found for it and the length to answer. The app measures how fast 4.4 reads and writes on your device, and on the clock it gives 4.4 only as much of a long chat and of the facts as fits in the time (the question and its best fact always). Wikipedia gets a second at most.
- **On a slow device.** The time is only reached where 4.4 writes fast enough, which needs a graphics chip (WebGPU). Without one (most phones, and browsers that can't use the graphics chip), 4.4 runs on the processor and writes only a few words a second, so even one sentence can take longer than a second. There the app asks it for one short sentence with the most useful point (it measures how fast 4.4 writes on your device), and the answer comes as soon as it can, but not within the time. On the test computer (4 processor cores, no graphics chip, in Node), 4.4 wrote about 7 tokens (5 words) a second: it answered "hi!" in about 1 second, and one-sentence answers took 2½ to 5½ seconds (*"Here are three ways to sleep better: keep your room cool and dark, avoid screens before bed, and get out of bed if you wake up during the night without checking your phone."*). A graphics chip couldn't be tested there. For quick answers on a phone, pick Amboola 2.1, or 1.3 and 1.5 (within 2 seconds on Fast).
- **High in Coding mode, and MEGAcode, make pro builds.** For a new app or game, 4.4 first writes a short plan (its features, controls, look and parts; you see it above the program), then the whole program, following the plan. The app tests it, and 4.4 fixes what the test found, up to 6 times. Once the program passes, 4.4 checks it against its plan, feature by feature, adds anything missing, and that's tested too. If a later change breaks a program that had passed, the build ends with the last version that passed. A note under the program says how it went (*Pro build: planned, written, tested 3 times, fixed 1 time, reviewed against its plan · 6:40 in all*). A new step starts only if it can finish within about 10 minutes of your message at the speed measured on your device, so a build takes up to about 10 minutes (a little more on a slow device, where even the first program takes long to write). In a pro build 4.4 changes a program with small edits instead of writing it all again, and the app always gives it the program exactly as it is now. Games Amboola's game kit knows (racing, platformers, space shooters, snake and more) are built by the kit in seconds instead, with MEGAcode and in Coding mode at every level.
- **When it gets stuck, it goes back.** A small model sometimes starts writing the same lines over and over until it runs out of room, and then there's no program at the end: in a test at Medium, 4.4's game of a bird flying between pipes wrote `createPipe();` 406 times, for 12 minutes. Now the app watches each answer as 4.4 writes it, and when 4.4 starts copying itself, it goes back to where the copy began and writes on from there, a little differently (at most twice; after that, the answer ends there). Lines that are meant to repeat in a program, like a board's squares or a memory game's cards, are left alone. To be honest about how much it helps: it doesn't make 4.4's programs better, it only stops the stuck ones sooner. Asked again for the two programs that got stuck in the tests below, 4.4 got stuck 3 more times. Once the app went back and 4.4 finished the whole game (in 8½ minutes, where it had written for 12 with no game at the end). Once it went back, but 4.4 got stuck again in a new way. And once 4.4 wrote a line of zeros that the app couldn't see then (now it can). None of those programs worked. Replayed over the 81 different answers 4.4 wrote in these tests, the app steps in on 5, all of them stuck, and never on an answer that wasn't. 4.5 got stuck in a new way in a typing test: it filled its list of words with *cereb, cerebr, cerebri*, then *crust, crust, crystal, crush*… for 20 minutes, never the same letters twice in a row, so the app didn't see it. Now it does: a very long line of a few words over and over, in any order, counts as stuck too. Of the 468 different answers saved from all our tests (chats and programs from 2.1, 4.4 and 4.5), that typing test is the only one where the app now does anything differently. We haven't measured whether 4.5 then finishes the typing test.
- **How well it codes.** On the test computer, 4.4 at Medium in Coding mode was asked for 12 apps and games that were kept back for testing (a notes app, rock paper scissors, a memory card game, a guess-the-number game, a digital clock, a bird flying between pipes, a tip calculator, a button that changes the background color, a brick breaker, a typing speed test, a countdown timer and a shopping list with a total). Each program was tested the way the app tests it, with up to 2 auto-fixes, and then a check used it like a person would (it typed a bill of 100 and looked for the tip, or played the game). **7 of the 12 worked.** The auto-fixes didn't turn any of the other 5 into a working program. We also tried teaching 4.4 to write test steps for its programs first (*click "7", click "+", click "8", click "=", see "15"*), for the app to play, but it wrote fewer working programs that way (**3 of 12**): its steps were often ones the app couldn't read, or wrong, and wrong steps sent a working program into fixes that broke it. So 4.4 keeps its short lesson.
- **To be honest about it:** 4.4 is built on a 2-billion-parameter model. Pro builds make it a careful coder of one-page apps and games, and they catch and fix many of its mistakes, but it still makes more mistakes than a big online AI, and for big or hard projects Claude (the extra choice) is far stronger.

### Amboola 4.5: realistic 3D games

Amboola 4.5 is the strongest model that runs on your device, and the one for realistic 3D games.

- **What it is.** It's built on Qwen3.5 4B, a model twice the size of 4.4's (4 billion parameters against 2), so it follows longer instructions and makes fewer mistakes. It downloads once (about 2.9 GB) and then works offline, like 2.1 and 4.4.
- **It needs a graphics chip.** 4.5 runs only on a graphics chip the browser can use (WebGPU: Chrome and Edge on most computers). On the processor alone the browser runs out of memory for a model this big, so on a device without one 4.5 says so at once, downloads nothing, and 4.4 works there instead. In Settings its row says *needs a graphics chip*. The app never keeps 4.5 and another model in memory together: picking 4.5 lets go of 4.4 or 2.1 first, and the other way round.
- **Realistic 3D games with Amboola's 3D kit.** In Coding mode, 4.5 learns Amboola's 3D kit ([`kit3d/amboola3d.js`](kit3d/amboola3d.js)), a small game engine on top of [Three.js](https://threejs.org). The kit makes the sky and the sun with real-looking light, soft shadows and haze in the distance, grass, sand, snow, dirt, rock or city ground, roads and race tracks, forests, rocks, buildings whose windows light up at night, big mountains far away with snow on top (or red desert rock, or green hills), shiny cars with headlights, people and planes. It drives (with drifting and a speedometer), walks and jumps, flies (planes crash into the mountains), has coins, rings and checkpoint gates to collect, a start screen, a score, a timer, game over and win screens, sounds, and touch buttons on a phone. So a program of 15 to 70 lines from 4.5 is a whole 3D game. Run plays it right in the chat (the app gives the game the kit and Three.js, offline too), and Download saves it as one file that works anywhere. The kit forgives many small mistakes (a sky called *sunny*, a list where one thing was meant), a game has one player (the first thing given to `drive`, `walk` or `fly`), and a game that made a car, a person or a plane but forgot to give it the keys gets them when Start is pressed.
- **Medium is the one for games.** At Medium in Coding mode 4.5 writes the game straight away (on the test computer's processor, 3 to 5 minutes for one; it should be much faster on a good graphics chip, but we couldn't measure that here). High in Coding mode, and MEGAcode, make pro builds like 4.4's (plan, write, test, fix, review), in up to about 15 minutes. With **Auto**, a realistic or 3D game in Coding mode goes to 4.5 at Medium once 4.5 is on your device.
- **How well it does, honestly.** We tested 4.5 at Medium in Coding mode on the test computer, with up to 2 auto-fixes and a check that played each game like a person: it pressed Start, held Up to drive, walk or fly, held Left to turn, and for parkour pressed Space; the player had to be what the game is about (a car in a driving game). The check doesn't see whether a game's goal can be reached, so we also looked at every game. Each test was 3 new games kept back while the kit was made; after each one, the kit was improved for the mistakes 4.5 made, so the next test used games nobody had tried yet.
  - **First test** (a driving game in a city at night, driving through a snowy forest avoiding the trees, parkour jumping between platforms): **none of 4.5's games was really right.** The worlds looked good and ran without errors, but in the city and the forest 4.5 gave the keys to the car and also to a person or a ball, so the camera followed the wrong one, and the parkour game came without its code block, so the app didn't see a program. **4.4 made none of the 3 as 3D games either:** it doesn't know the kit, so it drew the city in 2D, its forest ran out of room before the program ended, and its parkour game tried to load Three.js from the internet. 4.5's games were 15 to 75 lines long; 4.4's attempts, 220 to 290. *Then:* a game got one player, and the app adds the code block a page comes without.
  - **Second test** (a desert rally through checkpoints, a plane over the mountains collecting stars, exploring a forest on foot for treasure chests): the check passed 2 of 3 (the plane game after one auto-fix: it had used `game.stars()`, which the kit doesn't have), but **looking at them, none did everything that was asked.** The rally drove well on a desert track, but its 10 checkpoints were all in one spot 10 m up in the air, so they couldn't be reached. The plane game had no mountains (the kit had none yet) and flew at 1800 km/h (it gave a speed of 500, which the kit then read as metres a second). The treasure game never gave the person the keys, so nothing moved. *Then:* the kit got mountains, checkpoint gates along the road, speeds in km/h for planes as for cars, and the keys for a player the game forgot.
  - **Third test, the kit as it is now** (driving through the mountains collecting fuel cans, a plane over a city at night flying through rings, running around a city collecting coins against the clock): **the check passed 2 of 3.** Looking at them: the fuel game is right (a car on a track among green hills and pine trees, 15 fuel cans to collect in 90 seconds). The city game plays (the kit gave the person the keys, which 4.5 forgot), but it also made 20 extra coins that can be touched again and again for points. The plane game is wrong: 4.5 made a car instead of a plane, 200 m up in the air.
  - 4.4 was tried on the first test only: it doesn't learn the kit, so it can't make these games.
  - While the kit was first made, 4.5 was also tried on 3 other 3D games (racing, a plane through rings, collecting coins on foot); after changes to the kit, all 3 worked, but those games shaped the kit, so they don't count as a test.
- **Everyday apps and 2D games, against 4.4.** We asked 4.5 for the same 12 apps and games that 4.4 was tested on (see 4.4 above), at Medium in Coding mode with up to 2 auto-fixes and the same checks: **4.5 made 10 of the 12 work, 4.4 made 7.** 4.5 made the memory card game, the bird flying between pipes and the shopping list with a total, which 4.4 didn't, and 4.4 made nothing that 4.5 didn't. Both failed rock paper scissors (4.5's game played one round, and then its buttons stayed off) and the typing speed test (4.5 got stuck filling its list of words with *crust, crust, crystal, crush*… until it ran out of room; see *When it gets stuck* above). One auto-fix made things worse: 4.5's first shopping list worked, but the app's test found a pop-up (`alert()`) and sent it back, and 4.5 rewrote it with the 3D kit's `game` commands, which don't belong in a shopping list; its second fix worked again. To be fair about the checks: two were fixed after this test, because they had failed programs that worked (the notes app's box was behind a *+ New note* button; rock paper scissors showed the winner after a moment), and rock paper scissors now has to play a second round too. Both models' programs were checked again the same way: 4.4's results didn't change. This is one run of 12 programs for each model, so read the difference as a good sign, not a proof. On the test computer's processor 4.5 took about twice as long as 4.4 (3½ to 24 minutes for a working program, with its fixes).
- **To be honest about it:** most of the realistic look comes from the kit and Three.js, not from the model: 4.5 writes a short program that says what goes in the world and what the rules are, and the kit draws it. 4.5 is still a small model on a device: it often uses the kit in ways that don't make sense, and a game that looks like a big studio's needs 3D models, textures and months of work that no AI makes in a few minutes. For big or hard projects Claude (the extra choice) is far stronger than any model that runs on a device.

### Amboola's own models: Amboola 1.3 and 1.5

Under *Trained from zero by Amboola · on your device* in the models menu are **Amboola 1.3** and **Amboola 1.5**. The Amboola team trained them from zero, and they run right on your device, in the browser: free, offline once downloaded (13 MB and 23 MB, once), and they never count toward the usage limits. They have the same four levels, and on **Fast** they always finish an answer within 2 seconds of your question (once the model is on the device). With MEGAcode they plan a game, and Amboola's game kit builds the whole game from the plan (10 kinds: racing, platformer, space shooter, snake, brick breaker, flying, pong, endless runner, maze and memory).

They are tiny (6 and 16 million parameters, against 800 million for Amboola 2.1 and hundreds of billions for ChatGPT or Claude), so they're good at small talk, facts they can look up in their memory (13,000 Simple English Wikipedia articles), the coding lessons they were given and planning games, and they often make mistakes with anything else. For real work, pick Amboola 4.4 or Claude. How they were made, how to train them again and where their training text comes from: [`own/README.md`](own/README.md).

### Auto

**Auto** sits with Amboola 2.1, 4.4 and 4.5. Pick it, and for each message Amboola chooses the model and the level (Fast, Medium or High) for you, right on your device:

- It reads the words of your message and the end of the chat, so a "yes, do it" is judged by what it says yes to. A hello, a quick fact or asking to see a real picture gets Fast, a change to your game Medium, and a hard math problem or a whole new game High.
- Harder messages go to Amboola 4.4 once 4.4 is on your device, and to 2.1 until then, so Auto never starts the bigger download by itself.
- In Coding mode, a realistic 3D game ("a realistic racing game", "a 3D flying game"), or a change to one made with Amboola's 3D kit, goes to Amboola 4.5 at Medium, once 4.5 is on your device (to 4.4 until then).
- While Amboola thinks you see what Auto picked and why ("Auto picked Amboola 4.4 · High: a whole new game"), and the reply's tag shows it afterwards. Tap the tag to see why again.
- Auto never picks MEGAcode or Claude, so it's always free and never counts. Pick those yourself for big builds.

### More about the levels

- **GitHub and MEGAcode.** MEGAcode unlocks when you connect GitHub with the apps button in the bottom-left corner. Amboola still can't see or change your GitHub repositories. To put a game online, download it from the Run box and add it to a repository; Amboola explains each step (GitHub Pages hosts it for free).
- **The most capable model.** With Claude, MEGAcode runs on Anthropic's most capable model open to everyone, which costs about twice as much per word as Claude's own model. It needs an API account that keeps data for the standard 30 days (accounts with zero data retention can't use it). If it isn't available, MEGAcode uses Claude's own model on its own. Set `AMBOOLA_MODEL_MEGACODE` in `.env` to pick another model, or to `off` to always use Claude's own model.
- **Cost.** A MEGAcode answer from Claude can be up to 128,000 tokens long, which costs about $5 with the most capable model at today's prices (about $2–3 with Claude's own model). That's why it counts as 5 messages. Fixes after a test count as 1 message and run at the High level. To spend less, set `AMBOOLA_MAX_TOKENS` in `.env` (for example `32000`): it caps the length of every answer.
- **Long requests.** Claude's MEGAcode can take about 10 minutes, and the answer streams the whole time. The server sends a small ping every 15 seconds so the connection stays open, but some hosts end every request after a fixed time (for example 5 minutes). If MEGAcode answers stop early online, check your host's request time limit, or lower `AMBOOLA_MAX_TOKENS`.

## Pictures from the web

When you ask to see something real, the app (not the model) looks for pictures of it on Wikipedia while the model answers:

- **What counts:** *show me a picture of …*, *send me photos of …*, *can I see a pic of …*, *picture of …*, *show me the Eiffel Tower* and *what does … look like?*. Asking Amboola to **draw**, make or design a picture still draws one, and Coding mode never looks. Sayings and ideas (*show me the money*, *what does the future look like?*), videos, charts and memes aren't looked for.
- **Which pictures:** the main picture of the Wikipedia article that best matches what you asked for (Wikipedia's editors chose it). For *pictures* or *photos* (more than one) you get up to 4, the others from the same article in the order it shows them, without maps, flags, logos, charts or long strips. Only pictures from **Wikimedia Commons** are used, where every picture is free to share, and each shows who made it and its license. Tap one to see it full size on Commons; the article is linked under them.
- **The models:** 2.1, 4.4 and Claude are told what the reply shows, so they say what the thing is or looks like instead of saying they can't show pictures. 2.1 and 4.4 check what they say about it as if you'd asked *What is a tiger?* (in the fact book, then on Wikipedia), and Auto gives it to 2.1 on Fast right away. 1.3 and 1.5 answer *What is a tiger?* from their memory, and the picture goes above it.
- **Privacy:** only the words for what you want to see go to Wikipedia (*tiger*, never your chats or who you are), and the pictures load from Wikimedia without telling it which page asked. Turn it off in Settings (*Pictures from the web*); a reply then says so, with a button to turn it back on.

## The voice assistant

Press the sound-wave button next to Send and talk. Amboola hears you, answers out loud, and listens again, like a phone call. Everything you say and everything it answers is saved in the chat as usual.

- **Talking:** the first time, the browser asks to use the microphone: allow it. Stop talking for a moment and Amboola sends what you said; tap the circle to send sooner. Tap it while Amboola talks (or thinks) to interrupt it and say something new. **Mute** pauses the microphone, **End** (or Escape) closes the voice screen.
- **Short spoken answers:** a spoken message tells Amboola that the answer will be read aloud, so it answers in a few plain sentences without lists, links or emoji (the Voice lesson in `brain.js`). Code, pictures and tables still appear in the chat, and Amboola says that they're there. With Auto, a spoken message leans toward Fast, for a quicker answer.
- **Listen** under any finished reply reads it aloud; press it again (or Escape) to stop. Code blocks and pictures are skipped.
- **Settings, Voice:** Amboola's voice (the best one is picked by itself), the speed, the language you speak, *Keep listening* (after Amboola answers, it listens again by itself) and *Read every reply aloud* (also the replies to what you type). **Try the voice** plays a sample.
- **Which browsers:** talking works in Chrome, Edge and Safari, on computers and phones, on `https://` pages or `localhost`. In Firefox the voice button stays hidden (Firefox can't turn speech into text yet), but **Listen** works. Chrome and Edge send your voice to Google's or Microsoft's speech service to turn it into text; Safari uses Apple's. The Amboola server only ever gets the text.
- **Inside Claude** (as an artifact), Amboola uses Claude's own dictation and Claude's voices instead. Tap the circle each time you want to talk, because there the microphone only starts from a tap. Settings offers Claude's four voices.

## Download the app

Amboola installs like an app, without an app store (it's a *progressive web app*). Press the download button in the bottom-left corner:

- **Chrome, Edge, Samsung Internet (computers and Android):** an **Install Amboola** button installs it in a few seconds. If the browser hasn't offered it yet, the sheet shows where its own Install menu is.
- **iPhone and iPad:** the sheet shows the steps: Share, **Add to Home Screen**, **Add**.
- **Safari on a Mac:** File, **Add to Dock**.
- **Firefox on computers** can't install apps, so the sheet suggests Chrome or Edge.
- **Inside Claude,** Claude can install the page as an app for Mac, Windows or Linux from its own menu. There the Claude choice thinks with Claude itself, with no key.

`sw.js` keeps a copy of the app's files, so the installed app opens even without internet, and it never saves answers (`/api/`). New versions come as [updates](#updates) you choose to get. Once installed, the download button hides.

**The installed app answers with no key and no internet** with Amboola 2.1, 4.4, 1.3 and 1.5, once they're downloaded: they run on the device. Only the Claude choice needs a brain: on the GitHub Pages site, a Claude API key (see [Switch on Claude with a key](#switch-on-claude-with-a-key)); installed from a page that runs the Amboola server (your computer or [your own server](#put-it-online)), no key.

## Updates

Amboola gets updates like an app: each version has a number (this one is 17), and you choose when to get a new one.

- **A new version downloads by itself** in the background while you use the app. When it's ready, a notice above the message box says *Version 18 is ready to install*, with what's new in it (for example *New: Amboola 4.6*). **Update** opens the app again with the new version, and *What's new* shows once. The ✕ hides the notice until the app opens again.
- **You keep the version you have until you press Update,** even when the app is closed and opened again, and offline. A version's files are saved together and checked one by one (a file that isn't the one the version lists isn't saved), so a new version that's still arriving on the site can't get mixed into the one you have.
- **New models come with updates.** A model from a version you don't have yet shows at the top of the models menu, under *New · comes with the update*; tapping it shows what the update brings, with **Update now**.
- **Settings, The app** says which version you have, and has **Check for updates** and **What's new** (every version).
- **Fixes** (changed files, with the same version number) arrive by themselves the next time the app opens.
- On your own computer (`localhost`) the app always runs the newest files, so there's nothing to update. Inside Claude, and opened from a file, it updates itself each time it opens.

**Making a release** (for whoever runs the site): change the app, then in `ai/`:

```bash
npm run release -- --new "Amboola 4.6" --note "Amboola 4.6, the strongest model yet." --model 4.6
```

It adds the next version to [`versions.json`](versions.json) (what's new; `--model` takes the model's name and blurb from `config.js`) and writes the version's files and their fingerprints into `sw.js` ([`tools/release.mjs`](tools/release.mjs)). Without `--new` it only updates the list of files, and people get the change as a fix. New files must be added to git first (`git add`), because the list counts the files in git. `npm test` fails while `sw.js`'s list doesn't match the files (`test/updates.test.js`). `MIN_VERSION` in `sw.js` moves everyone onto at least that version the next time they open the app: only for a version that's broken.

## Chats that carry on

Close Amboola while it's answering or building, and when you open it again the chat is still there and carries on:

- While Amboola writes, the chat is saved every couple of seconds, and whenever the app is hidden or closed.
- When the app opens again, the chat that was still answering opens, and the reply carries on from where it stopped (*Carrying on from where it stopped*), with nothing written twice. Amboola 2.1, 4.4 and 4.5 write on from what they had; a pro build keeps its plan, and its time doesn't count the time the app was closed. Amboola 1.3 and 1.5 answer again (they take seconds). Claude reads what it wrote so far and writes the rest, and carrying on counts as 1 message, like a fix.
- A program whose test hadn't run yet is tested, and its build goes on (fixes and the review).
- A reply you stopped stays stopped. When carrying on can't start (too many chats at once, or no messages left), the reply says *The app closed while Amboola was writing this*, with **Carry on**.
- What you typed and didn't send is kept, for each chat. The chat that was open opens again if the app was closed less than an hour ago; after that, a new chat.
- The models run inside the app, so they can't keep writing while it's fully closed: they pick up again when you open it.

## Amboola Bot

Amboola Bot is Amboola AI made simple: robot helpers you make, each with its own job, and no models or levels to pick. Open it from **Amboola Bot** in Amboola AI's sidebar, or at `./?bot`. It installs as its own app, with its own icon (**Download the app**). It uses the same sign-in, and it has its own chats.

- **You start with no bots.** The first time, the room is empty, with a picture to tap: **Make your first bot**. Your bots in the sidebar show an **Add a bot** picture too.
- **Making a bot:** pick how it looks (one of the nine below, each once, so up to nine bots), give it a name (it starts with the look's own; up to 16 letters, numbers, spaces and *-*, and not one of your other bots' names), and press **Make it**. The room builds it: a beam of light, a line rising from its feet to its head, sparks, and then it says hi. It goes by the name you gave it everywhere, also in what the app tells the model (*You are Rover…*). Add more bots with **Add a bot** after your bots in the sidebar.
- **If you used Amboola Bot before this,** you keep the bots you talked to or gave jobs, with their own names. Someone new on the same computer starts with no bots.
- **Two windows at once** (Amboola AI and Amboola Bot, say, installed as two apps): a bot you make shows in the other Amboola Bot window too, and isn't lost when the other window saves its settings. Your bots are saved in this browser, like your chats.

| Look | What it's for | How it moves |
| --- | --- | --- |
| **Core-1** | All-round helper | glides, stretches, looks around and waves |
| **Mech-9** | Builds games and apps | stomps, welds sparks at the desk and lifts things |
| **Dash** | Home and cooking | waddles, folds towels and hops |
| **Scout-4X** | Explorer: facts, places, animals | scuttles, scans with its light and digs |
| **Aero-X** | Quick, short answers | flies: hovers, loops, zooms and spins |
| **Pit-Pro** | Fixes things: bugs, bikes, cars | crouches, drills and checks things |
| **Medic-V** | Health tips (not a doctor) | walks, checks a pulse and stretches |
| **Titan-R** | Big, long jobs | stomps heavily, flexes and punches |
| **Mini-Spark** | Homework buddy | rolls, spins, bounces and beeps |

- **The room:** the bot you picked (tap one in **Your bots**) lives in a room with a bed, a window and a desk with a monitor. It moves around in its own way, thinks while it answers (*…*), and goes to its desk while it works on a job. The game it's testing plays on its monitor.
- **Asleep in bed:** close the app (or leave it for 2 minutes or more), and when you come back the bot is in bed, under the covers, snoring (*Zzz*). Tap it, or start typing, and it gets up, yawns, stretches and says hello. After 3 minutes with nothing to do, it also goes to bed. At night (by your clock) the sky in the window is dark. Browsers play sounds only after your first tap, so the snoring is heard from then on. Settings can turn the naps and the sounds off.
- **It picks the model itself:** each message uses Auto, which picks the model on your device, and the bot never shows model names (*my brain*). Inside Claude, the bots run on Claude. Answers come in about 10 seconds: the bot writes on a clock of 8.5 seconds, and its answers are short and simple.
- **Pictures of what it lists:** ask *How do I cook Ghana food?*, and Dash lists dishes like jollof rice, fufu and waakye, with a real picture of each from Wikipedia (up to 6, with who made each one). Only the dishes' names are looked up. It follows the *Pictures from the web* setting.
- **Apps with the answer ready:** under an answer, buttons open the app that fits, with the answer or the question ready: **YouTube** (*Watch how*), **WhatsApp** (send the answer), **Maps**, **Spotify**, **Calendar**, **Email** and **Share** (on a phone, it sends the answer to any app). A web app can't press buttons inside other apps, so you send or play it there yourself.
- **Jobs with a time:** say what to make and how long the bot has, such as *I want to make a game, you have 1 day* or *Make a to-do list app. You have 30 minutes*. The bot plans it, builds it, tests it, fixes what breaks, and then keeps making it better, round after round, until the time is up (a round about every minute of a long job, never more often than every 30 seconds). A week is the longest job; without a time, it builds it in about 10 minutes. A card shows the time left, the round and what the bot is doing, with **Play**, **See the work** (every round, and the program) and **Stop**, and buttons to give it **1 hour**, **1 day** or **1 week** more. Say just *you have 2 hours* to give the newest job more time. The **Jobs** list in the sidebar has every job. If a round makes the program worse, the bot goes back to the last one that worked.
- **The builder brain:** answers use the small brain (Amboola 2.1, 500 MB, downloaded with the first answer). Jobs need the builder brain (Amboola 4.4, 1.4 GB; a 3D game uses 4.5 when it's on the device), and the bot asks once before downloading it (**Get it**).
- **With the screen off or the lid closed:** the bots' brains run inside the app on your device, so a job works while Amboola Bot is open: on the screen, behind other windows or tabs, and with the screen off, as long as the computer stays awake. A hidden page can't play a game (browsers don't draw it), so the test window waits, and the job doesn't: each new version gets its code checked without running it (`bots/check.js`: every script of the game is compiled, never run, and a mistake is found with its line by acorn, a JavaScript parser in `vendor/acorn`, MIT license). A mistake goes back to the bot to fix, like a test's, and the job carries on. When the page shows again, the newest version is played and tested for real, and if it breaks then, the next round fixes it. Hidden, the browser lets the app run less often, so a job goes a little slower. While a bot works and Amboola Bot is on the screen, the computer doesn't fall asleep by itself (a screen wake lock; Settings, *Keep the computer awake*).
- **Keeping a laptop awake with its lid closed** (plugged in, Amboola Bot left open): on **Windows**, set closing the lid to *Do nothing* and sleep to *Never* when plugged in (search Settings for *lid* and *sleep*); on a **Chromebook** (Settings, Device, Power), turn off *Sleep when cover is closed*, and when idle while charging, pick *Turn off display* instead of *Sleep*; a **Mac** sleeps when its lid closes unless a screen is plugged in, so leave the lid open: Amboola Bot keeps it awake while a bot works. To let a Mac's screen go dark too, turn on *Prevent automatic sleeping on power adapter when the display is off* (System Settings, Battery, Options) and turn off *Keep the computer awake*. Some laptops sleep with the lid closed whatever their settings say; then leave the lid open. The bots' Settings say the same.
- **When the computer is asleep, off, or the app is closed,** nothing runs: the bot naps, and when you open Amboola Bot again it gets up after a few seconds and carries on with the time it has left (if the browser closed the page to save memory, the same). To work with the computer off, a job would have to run on a server that's always on, and the site on GitHub Pages has none. Jobs work in Amboola Bot only: Amboola AI shows the bots' chats and jobs too (with the bot's face), and a job waits there until you open Amboola Bot again.
- **Settings** (the gear): the brains (ready, or how big they are), Sounds, Naps, Keep the computer awake, Pictures from the web, Check facts on Wikipedia, working with the lid closed, the version and updates, Open Amboola AI and Sign out.

The bots' pictures come from the Amboola bot designs (`bots/sprites/`, cut out of their backgrounds, and `bots/faces/`); their moves, sleeping, being built, the room and its sounds are drawn and made by code (`bots/room.js`, with the browser's animations and sounds made with Web Audio: no sound files). The **Add a bot** pictures (`bots/add.webp`, `bots/add-face.webp`) are made from the bots' own cut-outs by `tools/add-pictures.py` (Python with Pillow).

## Switch on Claude with a key

Amboola 2.1, 4.4, 1.3 and 1.5 need no key. Claude, the extra choice, does where there's no Amboola server (the GitHub Pages site, and the app downloaded from it): pick Claude and send a message, and Amboola says *"Claude isn't switched on here"* with an **Add a Claude key** button. It opens Settings, **Claude**:

1. Open [platform.claude.com/settings/keys](https://platform.claude.com/settings/keys), sign in or make an account, and add a little credit (you pay Anthropic for what you use).
2. Press **Create Key** and copy it.
3. Paste it in Settings and press **Switch on**. Amboola checks the key with the smallest possible question first.

Then, when Claude is picked, the page asks Claude straight from the browser (`keybrain.js`), with the same lessons, Coding mode, pictures and the voice assistant as everywhere else. Web search and the server's usage limits aren't there; the app's own limits in Settings still count.

- **The key stays on that device** (in the browser's storage) and only goes to Claude. Anyone who uses that device and browser can use it, so don't save it on a shared computer. **Remove the key** takes it away.
- **Cost:** each answer is billed to the key's account, usually a few cents. Set a monthly spend limit at platform.claude.com.
- Each person uses their own key. To let people use Amboola without a key, run the server instead ([Put it online](#put-it-online)).
- Phones can keep the installed app's storage apart from the browser's, so the app may ask for the key once more.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.12 or newer.

1. Sign Amboola's server in to Claude. The easy way is the browser sign-in from Anthropic's `ant` command-line tool. It uses a Claude Console account, which is separate from claude.ai, and you can create one during the sign-in:

   ```bash
   ant auth login
   ```

   No `ant` yet? On a Mac, install it with `brew install anthropics/tap/ant`; for other computers, see the [CLI quickstart](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart). The sign-in lasts a few weeks; when it runs out, run `ant auth login` again.

   Or create an API key at [platform.claude.com/settings/keys](https://platform.claude.com/settings/keys), copy `.env.example` to `.env` in this folder, and put the key after `ANTHROPIC_API_KEY=` (remove the `#` in front).

   > If you use Claude Code and it warns that its own `/login` is expiring or has ended, run `/login` there first. Otherwise Claude Code can switch to this sign-in without asking, and bill your Console account for it.

2. Install and start it:

   ```bash
   cd ai
   ```

   ```bash
   npm install
   ```

   ```bash
   npm start
   ```

3. Open **http://localhost:8787** and sign in.

**Try it without a Claude account:** `AMBOOLA_FAKE_BRAIN=1 npm start` gives canned demo replies (in Coding mode, a small demo game you can Run: ask for a "buggy" game to watch the test find a bug and Amboola fix it, or a game that "freezes" to watch the app stop an endless loop; ask it to draw something, and you get a demo picture), so you can click through everything. To try many chats at once, add `AMBOOLA_FAKE_SLOW=4` so the demo replies take longer.

**Run the tests:** `npm test`

Each message is charged to the Claude account the server uses. The usage limits keep that under control, and you can also set a monthly spend limit in the Claude Console.

## Turn on real Google, Microsoft and Apple sign-in

Until you do, each sign-in button uses a quick **demo sign-in** that only asks for a name (the screen says so). To make a button real, put its id in [`config.js`](config.js). Ids are public, so they're safe there. Never put a secret in `config.js`.

**Google**
1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**.
2. Under **Authorized JavaScript origins**, add `http://localhost:8787` and your website (for example `https://raggykrav-svg.github.io`).
3. Put the client ID in `auth.google.clientId`.

**Microsoft** (personal, work and school accounts)
1. In the [Microsoft Entra admin center](https://entra.microsoft.com/), go to **App registrations → New registration**.
2. Choose **Accounts in any organizational directory and personal Microsoft accounts**.
3. Add a redirect URI with platform **Single-page application**: `http://localhost:8787/redirect.html`, plus the same page on your website.
4. Put the **Application (client) ID** in `auth.microsoft.clientId`.

**Apple** (needs a paid Apple Developer Program membership, and works only on an `https://` website)
1. In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list/serviceId), create a **Services ID** and turn on **Sign in with Apple**.
2. Add your website's domain, and `https://your-site/…/ai/redirect.html` as a return URL.
3. Put the Services ID in `auth.apple.serviceId` (and that return URL in `auth.apple.redirectUri`).

## Put it online

**One server (simplest).** Any Node host (Render, Railway, Fly.io or your own server) can run `npm start` in the `ai` folder. It serves the app and the AI together. Set these on the host:

- `ANTHROPIC_API_KEY`: a server on the internet can't use your `ant auth login` sign-in.
- `AMBOOLA_TRUST_PROXY=1`, so the limits see each visitor's real address.
- `AMBOOLA_DATA_DIR` pointing to storage that survives restarts, so the limits remember.

Many chats at once work best when the host runs one copy of the server, which is the usual setting. Each open page gets all its answers over one connection to it. With several copies it still works, but each chat then uses its own connection.

**On Render, step by step (the brain on for everyone).** `render.yaml` in the repository's main folder sets it all up:

1. Make a key at [platform.claude.com/settings/keys](https://platform.claude.com/settings/keys) (add some credit there first) and keep the page open.
2. Press [**Deploy to Render**](https://render.com/deploy?repo=https://github.com/raggykrav-svg/Amboola) and sign up or sign in (free).
3. Render shows the service *amboola-ai* and asks for `ANTHROPIC_API_KEY`: paste your key there, then press **Deploy Blueprint**. The key stays secret on Render.
4. Wait for **Live** (a few minutes), then copy the address at the top, for example `https://amboola-ai.onrender.com`. Opening it shows Amboola, working.
5. Put that address in `apiBase` in `config.js` and publish the site again. Now the GitHub Pages site and the downloaded app think with no key and no extra sign-in.

On Render's free plan the server sleeps after 15 minutes with no visitors, so the first answer after a break takes about a minute, and the usage limits start again when it restarts (a paid plan with a disk, and `AMBOOLA_DATA_DIR` pointing to it, keeps them). Every answer is billed to your key's account: set a monthly spend limit at platform.claude.com.

**App on GitHub Pages, AI on a server.** The page at `raggykrav-svg.github.io/Amboola/ai/` can't think on its own, because GitHub Pages can't keep an API key secret. Without a server, Amboola 2.1, 4.4, 1.3 and 1.5 still answer on each person's device, and the Claude choice says *"Claude isn't switched on here"*: each person can [switch it on with their own key](#switch-on-claude-with-a-key). Run the server somewhere else, put its address in `apiBase` in `config.js`, and set `AMBOOLA_ALLOWED_ORIGINS=https://raggykrav-svg.github.io` on the server.

## Usage limits

By default everyone gets **300 messages per 5 hours** and **2,000 per week** with Claude (Amboola 2.1, 4.4, 1.3 and 1.5 run on your device and don't count), so most people never reach a limit: 300 messages is about one a minute for 5 hours straight. A MEGAcode message counts as 5, and a fix after a test counts as 1. Each window starts with your first message and resets on its own, like Claude's limits. Up to **10 chats** can answer at the same time, and **5** of them can be coding. The server enforces all of this for each signed-in person and for each network, and keeps only message counts, never the chats. Change the numbers in `.env` (see `.env.example`) and in `config.js`.

**What it costs you.** On your own server you pay Anthropic for every message. Roughly: a chat answer from Claude costs 2–5 cents, a whole game 20–50 cents, and a MEGAcode build up to about $5. Most people use far less than the limits, but one person who used all 2,000 messages in a week could cost about $80 just chatting, or several hundred dollars coding all the time. If strangers can use your server, lower the limits (for example back to 30 and 200) with `AMBOOLA_SESSION_MESSAGES` and `AMBOOLA_WEEKLY_MESSAGES`. Inside Claude (the artifact), each person's messages use their own Claude plan, so they cost you nothing, and Claude's own usage limits apply too.

## How to make Amboola AI popular

Nobody can promise an app goes viral, but these steps give it the best chance:

1. **Put it online with one short link** (see above) and **turn on Google sign-in first**: most people have a Google account.
2. **Show it off.** Record 20 seconds of Amboola doing something fun (a week plan, a book pick, a wild science fact, a poster it draws for you, or a game it builds with MEGAcode that you then play with Run) and post it on TikTok, YouTube Shorts or Instagram with the link.
3. **The link preview is ready.** `og-image.png` shows up as a picture when you paste the link in WhatsApp, Discord, iMessage or X.
4. **Phones:** visitors can tap *Share → Add to Home Screen* and Amboola opens like a real app with its own icon.
5. **Ask friends to try it**, watch what they ask, and teach Amboola those things in `brain.js`. Answers that feel made for them are what people share.
6. **Launch it** on sites like Product Hunt, and in Discord servers and forums about the things Amboola is good at.
7. **Keep the limits on** as it grows, so a burst of new people doesn't surprise you with a big bill.

## Before a big public launch

- Read Anthropic's usage policies for apps built on Claude. They have extra rules for apps that children use.
- Turn on real sign-in. The server trusts the account id the browser sends and doesn't check sign-in tokens yet. The per-network limit is the backstop. For a big audience, have the server verify Google, Microsoft and Apple sign-in tokens.
- Connected apps are remembered, but Amboola can't read their data yet (the app says so). Reading Gmail, Calendar or Spotify needs each service's own API and permission screen.
- Connecting GitHub, which unlocks MEGAcode, is taken on trust in the same way: the app doesn't check with GitHub. For a big audience, add a GitHub sign-in (an OAuth app) so the server can check it.
- Amboola 2.1 and 4.4 are small open models running on people's own devices, with Amboola's teaching but none of a big online AI's extra safety checks, so they get things wrong more often, and a determined person can talk them into more. Their answers carry a note that they can make mistakes. For a big audience of children, test them with the questions children really ask. The fact book helps a lot, but facts change (populations, records, leaders): run `node facts/build-world.mjs` now and then, and check `general.txt`.
- Credits and licenses: Amboola 2.1, 4.4 and 4.5 are built on [Qwen3.5](https://huggingface.co/Qwen) by Alibaba's Qwen team (Apache 2.0), in the ONNX versions from [onnx-community](https://huggingface.co/onnx-community), and run with [Transformers.js](https://github.com/huggingface/transformers.js) (Apache 2.0, loaded from jsDelivr) and [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT). Their license texts are in [`vendor/transformers/`](vendor/transformers/) and [`vendor/onnxruntime/`](vendor/onnxruntime/). Amboola's 3D kit is built on [Three.js](https://threejs.org) (MIT, in [`vendor/three/`](vendor/three/)). Amboola Bot checks code with the screen off with [acorn](https://github.com/acornjs/acorn) (MIT, in [`vendor/acorn/`](vendor/acorn/)). Keep these credits when you share Amboola.
- Amboola 1.3 and 1.5 learned partly from text that other AI models wrote, and some of those models' licenses have rules for training on their output. Read *Where the training text comes from* in [`own/README.md`](own/README.md) before a big launch. Their memory holds Wikipedia text, shared under CC BY-SA.

## The files

| File | What it does |
| --- | --- |
| `brain.js` | Claude's teaching, as Amboola: personality, skills, safety, the greetings, drawing pictures, short spoken answers for the voice assistant, and the coding playbook for Coding mode and MEGAcode |
| `index.html`, `app.css`, `app.js` | The app: sign-in, interests, chats (10 at once), pictures (drawn, and from the web), models and levels, Coding mode, Run, the tests and fixes, the voice assistant, connect apps and settings |
| `voice.js` | The voice assistant's ears and mouth (the browser's speech, or Claude's inside Claude), and the reader that turns a reply into plain sentences to say while it arrives |
| `program.js` | Reads Amboola's edits and puts them into the newest version of a program |
| `loopguard.js` | Stops a loop that never ends in a program being run or tested, so it can't freeze the app |
| `apps.js` | The apps you can connect, with their icons and sign-in pages |
| `auth.js`, `redirect.html` | Google, Microsoft and Apple sign-in |
| `usage.js` | The 5-hour and weekly limits (used by the app and the server) |
| `auto.js` | Auto: picks the model and level for each message, from its words (used by the app, and by the server for older copies of the app) |
| `markdown.js` | Shows the AI's answers with headings, lists, tables and code, safely; turns drawings into pictures; adds the Run button to finished web pages; and shows edits as cards with their changes |
| `server.js` | Keeps the Claude key secret, runs Claude at the level picked, streams the answers of many chats over one connection, searches the web, enforces limits |
| `config.js` | Public settings: sign-in ids, server address, limits, models and levels |
| `.env.example` | Private server settings (copy to `.env`) |
| `icons/`, `og-image.png`, `manifest.webmanifest` | App icons, the link preview picture and the home-screen app settings |
| `keybrain.js` | The Claude choice from a Claude API key saved on the device, for pages with no server |
| `open/` | Amboola 2.1, 4.4 and 4.5: the worker that runs Qwen3.5 on the device (`worker.js`, which keeps what it read of the instructions, measures its speed and answers on a clock), downloading and removing it (`open.js`), how many cores it uses on the processor (`threads.js`), watching each answer as it's written, to go back when it starts writing the same thing over and over (`repeats.js`), and their teaching (`prompt.js`, with the pro build's plan and review) |
| `timed.js` | The clock: where an answer may end in time (at the end of a sentence, never inside code), for Amboola 4.4 on Fast and Medium and 1.3 and 1.5 on Fast |
| `pictures.js` | Pictures from the web: what counts as asking to see something, and finding free pictures of it on Wikipedia with who made them. See [Pictures from the web](#pictures-from-the-web) |
| `facts/` | What 2.1 and 4.4 check facts in: Amboola's fact book (`general.txt`, `world.txt` and the script that makes `world.txt`), and `facts.js`, which looks a question up in it, works out sums and reads Wikipedia. See [Getting facts right](#getting-facts-right) |
| `kit3d/` | Amboola's 3D kit, for the realistic 3D games Amboola 4.5 makes (`amboola3d.js`: the sky, sun and shadows, ground, roads, trees, rocks, buildings, cars, people and planes, and driving, walking and flying), and `imports.js`, which gives a 3D program the kit and Three.js when it runs, as files inside the page, so 3D games run in Run's sandbox, offline and in a downloaded game |
| `vendor/three/` | [Three.js](https://threejs.org) r169 and the add-ons the kit uses (MIT license, in `LICENSE`), the 3D engine under the kit |
| `vendor/transformers/` | ONNX Runtime Web, the engine that runs Amboola 2.1, 4.4 and 4.5 in the browser on a graphics chip (WebGPU), and the licenses. Transformers.js itself comes from jsDelivr at a pinned version (see its README) |
| `vendor/onnxruntime/` | ONNX Runtime Web's processor build, for devices without WebGPU (downloaded only there), with its license |
| `vendor/acorn/` | [acorn](https://github.com/acornjs/acorn) 8.18.0, a JavaScript parser (MIT license, in `LICENSE`): it finds the line of a mistake when Amboola Bot checks a game's code with the screen off (downloaded the first time there is one) |
| `own/` | Amboola's own models, Amboola 1.3 and 1.5: the trained models, their memory, the engine that runs them in the browser, the game kit for MEGAcode, and how they were trained (`own/train/`). See [`own/README.md`](own/README.md) |
| `sw.js` | Keeps each version of the app on the device, so the installed app opens without internet and keeps its version until you press Update (the engines, the 3D kit and Three.js are saved the first time they're used), and makes the app's pages cross-origin isolated, so 2.1 and 4.4 use several cores on the processor. See [Updates](#updates) |
| `updates.js`, `versions.json` | Updates as the page sees them (which version it runs, whether a newer one is ready, Update), and every version with what's new in it |
| `tools/release.mjs` | `npm run release`: a new version in `versions.json`, and the list of its files in `sw.js` |
| `tools/add-pictures.py` | Makes Amboola Bot's *Add a bot* pictures (`bots/add.webp`, `bots/add-face.webp`) from the bots' cut-outs: `python3 tools/add-pictures.py` (needs Pillow) |
| `bots/`, `bot.webmanifest` | Amboola Bot (`./?bot`): the nine looks, what they're for and how they talk and move, the bots you made and their names, the time a message gives a job, the names of the things an answer lists and the apps it opens (`bots.js`), the room, the moves, sleeping and waking, building a new bot, and the sounds (`room.js`), checking a game's code with the screen off (`check.js`), its look (`bots.css`), the bots' pictures, faces and icons, the Add a bot pictures, and its own app settings for installing it. See [Amboola Bot](#amboola-bot) |
| `resume.js` | Carrying on after the app was closed: which replies and tests were unfinished, which chat opens, and how the rest of Claude's answer joins on. See [Chats that carry on](#chats-that-carry-on) |
| `test/` | Tests (`npm test`) |

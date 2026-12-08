---
name: run-amboola-ai
description: Run, screenshot, test or check Amboola AI (ai/), the chat app with Google/Microsoft/Apple sign-in, interests, connect-apps, usage-limit settings, a models button (Amboola 2.1 and 4.4, with Fast, Medium, High and MEGAcode levels), Coding mode with a Run preview for the code it writes, pictures it draws right in the chat (Save, Share, Code), and up to 10 chats answering at once (5 of them coding), whose Node server (ai/server.js) talks to Claude. Not the Amboola racing game or the other games. Use when asked to run the AI app, take screenshots of it, run its tests, or check that a change to it works.
---

Amboola AI lives in `ai/`: a static page (`index.html`, `app.css`, `app.js` and ES modules) plus a Node server (`server.js`) that serves the page, keeps the Claude credentials, streams replies and enforces the 5-hour and weekly limits and the chats-at-once limits. No build step. `npm install` in `ai/` once.

## Agent path

```bash
node .claude/skills/run-amboola-ai/driver.cjs /tmp/amboola-ai-shots
```

It starts the server with `AMBOOLA_FAKE_BRAIN=1` (canned replies, no Claude call, no credentials) and `AMBOOLA_FAKE_SLOW=3` on a free port with a temporary data folder, then clicks through demo sign-in → interests → home → a chat → connect apps → settings → the models menu and its levels (MEGAcode locked, then unlocked by connecting GitHub) → Coding mode → a MEGAcode reply → the Run preview (and checks that the preview is sandboxed) → 5 coding chats at once and a 6th that is refused, then 2 more chats in Chat mode (7 answering) → a picture: saved as a PNG (it prints the size) and opened big → a phone (iPhone 13) home, levels sheet, menu, picture and Run. About 35 s. It saves PNGs (and the saved picture) and prints `no page errors` or the errors. Copy it and change the steps for other flows.

Selectors: ids in `ai/index.html` (`#input`, `#send`, `#new-chat`, `#chats-label`, `#open-apps`, `#open-settings`, `#apps-search`, `#model-btn`, `#model-menu`, `#run-modal`, `#run-frame`, `#pic-modal`, `#pic-big`, `#pic-save`, `#toast`) and what `app.js` and `markdown.js` draw: `[data-app="<id>"]`, `[data-provider="google"]`, `.interest[data-id="reading"]`, `[data-model="4.4"]` (double-click it for the levels), `[data-levels="4.4"]` (the level pill, one click), `[data-level="megacode"]`, `[data-mode="coding"]`, `.chat-item`, `.chat-item .live-dot` (that chat is answering), `.run-code`, and for pictures `.pic.drawing` (still arriving), `.pic img`, `.pic-open`, `.pic-save`, `.pic-share`, `.pic-code`, `.pic.broken`. Reach the Run preview with `page.frame('run-frame')`. A reply is finished when `.msg.ai:last-child .actions` exists.

Tests (unit tests plus the server API and live channels in demo mode, about 12 s):

```bash
cd ai && npm test
```

## Human path

`cd ai && npm start`, open http://localhost:8787. Real replies need Claude credentials (`ant auth login`, or `ANTHROPIC_API_KEY` in `ai/.env`); without them each reply shows a friendly "isn't signed in to Claude yet" error and the message is refunded. `AMBOOLA_FAKE_BRAIN=1 npm start` gives demo replies; add `AMBOOLA_FAKE_SLOW=4` to make them slower, to try many chats at once.

## Facts worth knowing

- Sign-in buttons use the demo sign-in (asks for a name) until ids are filled in `ai/config.js`; `providerReady()` in `auth.js` decides.
- Inside a Claude artifact the page has no server: `app.js` detects `window.claude` and asks Claude with the `sample` capability instead, counting usage in localStorage. Downloads are blocked there, so a picture's Save and Run's Download copy instead (`CAN_DOWNLOAD`).
- `brain.js` is the system prompt ("the teaching"); `buildSystemPrompt` returns `{core, coding, context}`: the cached core (including the Pictures lessons), the cached coding playbook (only in Coding mode or with MEGAcode, else empty) and the per-person context.
- Models and levels are listed in `ai/config.js`. `server.js` maps them to Claude models (`CLAUDE_MODELS`, overridable with `AMBOOLA_MODEL_44` and `AMBOOLA_MODEL_21`) and to effort and max tokens (`LEVEL_SETTINGS`, capped by `AMBOOLA_MAX_TOKENS`). Requests carry `model`, `level` and `mode`; unknown values fall back to the defaults.
- MEGAcode needs `github` in the person's connected apps: the menu opens the GitHub connect page instead, and the server answers 403 `needs_github` without it. It counts as 5 messages (`cost` on the level). The choices are saved per person in localStorage under `prefs:<id>`.
- Chats at once: `parallel` in `config.js` (`{chats: 10, coding: 5}`; coding means Coding mode or MEGAcode). The page keeps them in `ui.running` and refuses one more with a toast; the server enforces the same per person (`AMBOOLA_PARALLEL_CHATS`, `AMBOOLA_PARALLEL_CODING`) and `AMBOOLA_IP_LIMIT_FACTOR` times that per network, answering 429 with `code: 'busy'`. Stopping a reply frees its place at once.
- Live channel: the page opens one `GET /api/live?channel=<id>` (server-sent events) and posts each message to `POST /api/chat` with `{channel, job}`; the server answers 202 and sends that reply's events on the channel, each tagged with `job`. `POST /api/stop` with `{channel, job}` stops one reply, and closing the page stops all of them. This keeps 10 chats from hitting the browser's limit of six connections to one server. Without a channel (or on 409 `no_channel`), `POST /api/chat` streams the reply itself.
- Pictures: `markdown.js` turns a finished ` ```svg ` block into a picture card (`pictureBlock`, `cleanSvg`, `svgTitle`): an `<img>` with a `data:` URL, so scripts and outside files in the SVG never run, named from the SVG's `<title>`. Save makes a PNG (2048 px on the long side) with a canvas, Share appears only where `navigator.canShare` accepts files (phones), and Code shows the source. A picture that can't be drawn gets `.pic.broken` and a message.
- In demo mode, Coding mode and MEGAcode reply with a small canned canvas game (`DEMO_GAME` in `server.js`; MEGAcode waits 1.5 s first), and a Chat-mode message that asks to draw (draw, picture, poster, logo, wallpaper…) gets a canned red sunset (`DEMO_PICTURE`), so Run and pictures work without credentials. `AMBOOLA_FAKE_SLOW=n` makes every demo wait n times longer.
- Run opens a finished `html` code block in `#run-frame`: `srcdoc` plus `sandbox="allow-scripts allow-pointer-lock allow-forms"` (no `allow-same-origin`, so it can't reach the app's storage). `RUN_SHIM` in `app.js` gives the page in-memory localStorage and cookies so games that save don't crash. Download saves the file as `application/octet-stream`.
- Server settings are environment variables, listed in `ai/.env.example`. Usage counts persist in `ai/data/usage.json` (or `AMBOOLA_DATA_DIR`).

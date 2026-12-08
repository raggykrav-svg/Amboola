---
name: run-amboola-ai
description: Run, screenshot, test or check Amboola AI (ai/), the chat app with Google/Microsoft/Apple sign-in, interests, connect-apps, usage-limit settings, a models button (Amboola 2.1 and 4.4, with Fast, Medium, High and MEGAcode levels), Coding mode and a Run preview for the code it writes, whose Node server (ai/server.js) talks to Claude. Not the Amboola racing game or the other games. Use when asked to run the AI app, take screenshots of it, run its tests, or check that a change to it works.
---

Amboola AI lives in `ai/`: a static page (`index.html`, `app.css`, `app.js` and ES modules) plus a Node server (`server.js`) that serves the page, keeps the Claude credentials, streams replies (`POST /api/chat`, server-sent events) and enforces the 5-hour and weekly limits. No build step. `npm install` in `ai/` once.

## Agent path

```bash
node .claude/skills/run-amboola-ai/driver.cjs /tmp/amboola-ai-shots
```

It starts the server with `AMBOOLA_FAKE_BRAIN=1` (canned replies, no Claude call, no credentials) on a free port with a temporary data folder, clicks through demo sign-in → interests → home → a chat → connect apps → settings → the models menu and its levels (MEGAcode locked, then unlocked by connecting GitHub) → Coding mode → a MEGAcode reply → the Run preview (and checks that the preview is sandboxed), then a phone (iPhone 13) home, levels sheet, menu and Run. It saves PNGs and prints `no page errors` or the errors. Copy it and change the steps for other flows. Selectors: ids in `ai/index.html` (`#input`, `#send`, `#open-apps`, `#open-settings`, `#apps-search`, `#model-btn`, `#model-menu`, `#run-modal`, `#run-frame`) and data attributes drawn by `app.js` (`[data-app="<id>"]`, `[data-provider="google"]`, `.interest[data-id="reading"]`, `[data-model="4.4"]` (double-click it for the levels), `[data-levels="4.4"]` (the level pill, one click), `[data-level="megacode"]`, `[data-mode="coding"]`, `.run-code`). Reach the preview with `page.frame('run-frame')`.

Tests (unit tests plus the server API in demo mode, about 10 s):

```bash
cd ai && npm test
```

## Human path

`cd ai && npm start`, open http://localhost:8787. Real replies need Claude credentials (`ant auth login`, or `ANTHROPIC_API_KEY` in `ai/.env`); without them each reply shows a friendly "isn't signed in to Claude yet" error and the message is refunded. `AMBOOLA_FAKE_BRAIN=1 npm start` gives demo replies.

## Facts worth knowing

- Sign-in buttons use the demo sign-in (asks for a name) until ids are filled in `ai/config.js`; `providerReady()` in `auth.js` decides.
- Inside a Claude artifact the page has no server: `app.js` detects `window.claude` and asks Claude with the `sample` capability instead, counting usage in localStorage.
- `brain.js` is the system prompt ("the teaching"); `buildSystemPrompt` returns `{core, coding, context}`: the cached core, the cached coding playbook (only in Coding mode or with MEGAcode, else empty) and the per-person context.
- Models and levels are listed in `ai/config.js`. `server.js` maps them to Claude models (`CLAUDE_MODELS`, overridable with `AMBOOLA_MODEL_44` and `AMBOOLA_MODEL_21`) and to effort and max tokens (`LEVEL_SETTINGS`, capped by `AMBOOLA_MAX_TOKENS`). Requests carry `model`, `level` and `mode`; unknown values fall back to the defaults.
- MEGAcode needs `github` in the person's connected apps: the menu opens the GitHub connect page instead, and the server answers 403 `needs_github` without it. It counts as 5 messages (`cost` on the level). The choices are saved per person in localStorage under `prefs:<id>`.
- In demo mode, Coding mode and MEGAcode reply with a small canned canvas game (`DEMO_GAME` in `server.js`; MEGAcode waits 1.5 s first), so the Run flow works without credentials.
- Run opens a finished `html` or `svg` code block in `#run-frame`: `srcdoc` plus `sandbox="allow-scripts allow-pointer-lock allow-forms"` (no `allow-same-origin`, so it can't reach the app's storage). `RUN_SHIM` in `app.js` gives the page in-memory localStorage and cookies so games that save don't crash. Download saves the file as `application/octet-stream`.
- Server settings are environment variables, listed in `ai/.env.example`. Usage counts persist in `ai/data/usage.json` (or `AMBOOLA_DATA_DIR`).

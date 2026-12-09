---
name: run-amboola-ai
description: Run, screenshot, test or check Amboola AI (ai/), the chat app with Google/Microsoft/Apple sign-in, interests, connect-apps and usage-limit settings, whose Node server (ai/server.js) talks to Claude. Not the Amboola racing game or the other games. Use when asked to run the AI app, take screenshots of it, run its tests, or check that a change to it works.
---

Amboola AI lives in `ai/`: a static page (`index.html`, `app.css`, `app.js` and ES modules) plus a Node server (`server.js`) that serves the page, keeps the Claude credentials, streams replies (`POST /api/chat`, server-sent events) and enforces the 5-hour and weekly limits. No build step. `npm install` in `ai/` once.

## Agent path

```bash
node .claude/skills/run-amboola-ai/driver.cjs /tmp/amboola-ai-shots
```

It starts the server with `AMBOOLA_FAKE_BRAIN=1` (canned replies, no Claude call, no credentials) on a free port with a temporary data folder, clicks through demo sign-in → interests → home → a chat → connect apps → settings, then a phone (iPhone 13) home and menu, saves PNGs and prints `no page errors` or the errors. Copy it and change the steps for other flows; selectors are ids in `ai/index.html` (`#input`, `#send`, `#open-apps`, `#open-settings`, `#apps-search`, `[data-app="<id>"]`, `[data-provider="google"]`, `.interest[data-id="reading"]`).

Tests (unit tests plus the server API in demo mode, about 2 s):

```bash
cd ai && npm test
```

## Human path

`cd ai && npm start`, open http://localhost:8787. Real replies need Claude credentials (`ant auth login`, or `ANTHROPIC_API_KEY` in `ai/.env`); without them each reply shows a friendly "isn't signed in to Claude yet" error and the message is refunded. `AMBOOLA_FAKE_BRAIN=1 npm start` gives demo replies.

## Facts worth knowing

- Sign-in buttons use the demo sign-in (asks for a name) until ids are filled in `ai/config.js`; `providerReady()` in `auth.js` decides.
- Inside a Claude artifact the page has no server: `app.js` detects `window.claude` and asks Claude with the `sample` capability instead, counting usage in localStorage.
- `brain.js` is the system prompt ("the teaching"); `buildSystemPrompt` returns the cached core and the per-person context separately.
- Server settings are environment variables, listed in `ai/.env.example`. Usage counts persist in `ai/data/usage.json` (or `AMBOOLA_DATA_DIR`).

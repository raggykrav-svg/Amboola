# Amboola AI

A chat app with a red and black look. You sign in, pick what you're interested in, and chat with **Amboola**, an AI that helps you read, plan and discover.

![Amboola AI](og-image.png)

## What's in it

- **Sign-in screen** with *Continue with Google*, *Continue with Microsoft* and *Continue with Apple*.
- **"What are you interested in?"** after you sign in: Reading, Planning and Discovering. Amboola uses your picks to suggest things to ask.
- **A greeting with your name** on every new chat: *What's going on, Alex?* or *What's up, Alex?*
- **Connect apps:** the picture button in the bottom-left corner (four tiles and a red plus). It opens a search of 29 apps, such as Gmail, Spotify, Notion and YouTube. Pick one, and the app's own sign-in page opens on the web. If you're already signed in there, it recognizes you, and you come back and tap *I've signed in*.
- **Settings:** the gear next to it. For now it shows your usage: the **5-hour limit** and the **weekly limit**, with when each one resets.
- Chat history, **Think harder** for tough questions, web search with sources, copy buttons, and a layout that works on phones. It can be added to a phone's home screen like an app.

## How Amboola was taught

Training a brand-new AI from nothing takes huge data centers, so Amboola is built on **Claude**, an AI model made by Anthropic. Its "teaching" is in [`brain.js`](brain.js): a long set of instructions that gives Amboola its name, personality and skills. It covers how to explain things, make plans, recommend books, help with homework, coding, writing and languages, stay honest, keep people safe, and even talk about the Amboola games.

**Want to teach it more?** Edit `brain.js`, restart the server, and Amboola follows the new instructions on the next message.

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

**Try it without a Claude account:** `AMBOOLA_FAKE_BRAIN=1 npm start` gives canned demo replies, so you can click through everything.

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

**App on GitHub Pages, AI on a server.** The page at `raggykrav-svg.github.io/Amboola/ai/` can't think on its own, because GitHub Pages can't keep an API key secret. Without a server it says *"My brain isn't switched on yet."* Run the server somewhere else, put its address in `apiBase` in `config.js`, and set `AMBOOLA_ALLOWED_ORIGINS=https://raggykrav-svg.github.io` on the server.

## Usage limits

By default everyone gets **30 messages per 5 hours** and **200 per week**. Each window starts with your first message and resets on its own. The server enforces the limits for each signed-in person and for each network, and keeps only message counts, never the chats. Change the numbers in `.env` (see `.env.example`) and in `config.js`.

## How to make Amboola AI popular

Nobody can promise an app goes viral, but these steps give it the best chance:

1. **Put it online with one short link** (see above) and **turn on Google sign-in first**: most people have a Google account.
2. **Show it off.** Record 20 seconds of Amboola answering something fun (a week plan, a book pick, a wild science fact) and post it on TikTok, YouTube Shorts or Instagram with the link.
3. **The link preview is ready.** `og-image.png` shows up as a picture when you paste the link in WhatsApp, Discord, iMessage or X.
4. **Phones:** visitors can tap *Share → Add to Home Screen* and Amboola opens like a real app with its own icon.
5. **Ask friends to try it**, watch what they ask, and teach Amboola those things in `brain.js`. Answers that feel made for them are what people share.
6. **Launch it** on sites like Product Hunt, and in Discord servers and forums about the things Amboola is good at.
7. **Keep the limits on** as it grows, so a burst of new people doesn't surprise you with a big bill.

## Before a big public launch

- Read Anthropic's usage policies for apps built on Claude. They have extra rules for apps that children use.
- Turn on real sign-in. The server trusts the account id the browser sends and doesn't check sign-in tokens yet. The per-network limit is the backstop. For a big audience, have the server verify Google, Microsoft and Apple sign-in tokens.
- Connected apps are remembered, but Amboola can't read their data yet (the app says so). Reading Gmail, Calendar or Spotify needs each service's own API and permission screen.

## The files

| File | What it does |
| --- | --- |
| `brain.js` | Amboola's teaching: personality, skills, safety and the greetings |
| `index.html`, `app.css`, `app.js` | The app: sign-in, interests, chat, connect apps and settings |
| `apps.js` | The apps you can connect, with their icons and sign-in pages |
| `auth.js`, `redirect.html` | Google, Microsoft and Apple sign-in |
| `usage.js` | The 5-hour and weekly limits (used by the app and the server) |
| `markdown.js` | Shows the AI's answers with headings, lists, tables and code, safely |
| `server.js` | Keeps the Claude key secret, streams answers, searches the web, enforces limits |
| `config.js` | Public settings: sign-in ids, server address, limits |
| `.env.example` | Private server settings (copy to `.env`) |
| `icons/`, `og-image.png`, `manifest.webmanifest` | App icons, the link preview picture and the home-screen app settings |
| `test/` | Tests (`npm test`) |

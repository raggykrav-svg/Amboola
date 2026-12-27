// Amboola AI settings. The app and the server both read this file.
// Everything here is public (it is sent to every visitor's browser), so never put
// a secret such as an API key or a client secret in it. Secrets go in ai/.env.

export default {
  appName: 'Amboola AI',
  assistantName: 'Amboola',

  // Where the brain server lives. Leave it empty when the server also serves the
  // app (npm start). If the app is hosted somewhere else, such as GitHub Pages,
  // put the server's address here, for example 'https://amboola-ai.onrender.com',
  // and add the app's address to AMBOOLA_ALLOWED_ORIGINS in the server's .env.
  apiBase: '',

  // Sign-in. A provider whose id is empty uses the quick demo sign-in instead,
  // which only asks for a name. README.md explains how to get each id.
  auth: {
    google: { clientId: '' }, // Google Cloud console: OAuth client ID, type "Web application"
    microsoft: { clientId: '', tenant: 'common' }, // Microsoft Entra: App registration, platform "Single-page application"
    apple: { serviceId: '', redirectUri: '' }, // Apple Developer: Services ID with Sign in with Apple
  },

  // The models people pick with the button under the message box. Double-clicking
  // a model shows its levels.
  // Amboola 2.1, 4.4 and 4.5 (open): free open models that run right on the person's device
  // (open/), so they need no key and no server, are free, don't count toward the usage
  // limits and work offline once downloaded. They are Qwen3.5 (Alibaba's Qwen team,
  // Apache 2.0), downloaded from Hugging Face the first time. size: about how many MB.
  // gpu: it runs only on a graphics chip (WebGPU): on the processor the browser runs out of
  // memory for it.
  models: [
    {
      id: '4.5',
      name: 'Amboola 4.5',
      open: { repo: 'onnx-community/Qwen3.5-4B-ONNX', base: 'Qwen3.5 4B', gpu: true },
      size: 2900,
      blurb: "The strongest on your device. Makes realistic 3D games with Amboola's 3D kit. Needs a computer with a graphics chip.",
      levelBlurbs: {
        fast: 'Short answers, and small programs, written straight away.',
        medium: "The normal one. Realistic 3D games (racing, flying, walking around a world) and apps, written and tested in a few minutes.",
        high: 'Coding mode: pro builds that plan, write, test, fix and review a 3D game or an app, in about 15 minutes. Chats: it thinks first.',
        megacode: 'Pro builds of whole realistic 3D games and apps: planned, written, tested, fixed and reviewed, in about 15 minutes.',
      },
    },
    {
      id: '4.4',
      name: 'Amboola 4.4',
      open: { repo: 'onnx-community/Qwen3.5-2B-ONNX', base: 'Qwen3.5 2B' },
      size: 1400,
      blurb: 'Smart, and a strong coder. For hard questions and big projects. Works without a graphics chip too.',
      levelBlurbs: {
        fast: 'Chat answers in about 1 second with a graphics chip: a sentence or two. Without one, a short sentence in a few seconds.',
        medium: 'Chat answers in about 2 seconds with a graphics chip: a short paragraph. Without one, a short sentence in a few seconds.',
        high: 'Coding mode: pro builds that plan, write, test, fix and review a program, in about 10 minutes. Chats: long texts and hard questions.',
        megacode: "Pro builds of whole apps and games: planned, written, tested, fixed and reviewed, in about 10 minutes. Games Amboola's game kit knows take seconds.",
      },
    },
    {
      id: '2.1',
      name: 'Amboola 2.1',
      open: { repo: 'onnx-community/Qwen3.5-0.8B-Text-ONNX', base: 'Qwen3.5 0.8B' },
      size: 500,
      blurb: 'Quick and light. For everyday chats. Works on most phones.',
      levelBlurbs: {
        fast: 'Short answers, right away.',
        medium: 'The normal one. Good for most things.',
        high: 'For long texts and harder questions. With a graphics chip it thinks first, so it takes longer.',
        megacode: "Makes games with Amboola's game kit in seconds, and builds simple apps itself, then tests them.",
      },
    },
    // Amboola's own models: trained from zero by Amboola (own/train/), and run right on
    // the person's device (own/), so they're free, don't count toward the usage limits
    // and work offline once downloaded. They are small, so they know much less than
    // 2.1 and 4.4 and make more mistakes. size: the first download, in MB (the memory
    // both models share is in it, and is downloaded only once).
    {
      id: '1.3',
      name: 'Amboola 1.3',
      own: true,
      size: 13,
      blurb: "Amboola's own small model, trained from zero. Runs on your device: free, and works offline.",
      levelBlurbs: {
        fast: 'Short answers, in 2 seconds at most.',
        medium: 'Answers of a few sentences. Good for most things.',
        high: 'Longer answers that explain more.',
        megacode: "Makes games: racing, platformers, space shooters, snake and more, built with Amboola's game kit and tested. Takes seconds.",
      },
    },
    {
      id: '1.5',
      name: 'Amboola 1.5',
      own: true,
      size: 23,
      blurb: "Amboola's own bigger model, trained from zero. Smarter than 1.3, and still on your device.",
      levelBlurbs: {
        fast: 'Short answers, in 2 seconds at most.',
        medium: 'Answers of a few sentences. Good for most things.',
        high: 'Longer answers that explain more.',
        megacode: "Makes games: racing, platformers, space shooters, snake and more, built with Amboola's game kit and tested. Takes seconds.",
      },
    },
    // The extra choice: Claude, made by Anthropic. It needs an Amboola server, a Claude
    // API key saved on the device (Settings) or the app running inside Claude, and its
    // messages count toward the usage limits. The server picks the Claude model
    // (AMBOOLA_MODEL_CLAUDE in .env.example).
    {
      id: 'claude',
      name: 'Claude',
      badge: 'C',
      cloud: true,
      blurb: 'Made by Anthropic. The smartest choice, for hard coding and big projects. Needs a Claude key or an Amboola server.',
      levelBlurbs: { megacode: 'For coding. Builds whole apps and realistic games with the most capable Claude model, then tests and fixes them. Can take about 10 minutes.' },
    },
  ],
  // How hard the model thinks. cost = how many messages one message uses from the limits
  // (only Claude's messages count: the models on the device use none).
  // needs: 'github' means GitHub must be connected (Connect apps) to use the level.
  // A model's levelBlurbs can describe a level differently for that model.
  levels: [
    { id: 'fast', name: 'Fast', blurb: 'For easy things. Answers right away.', cost: 1 },
    { id: 'medium', name: 'Medium', blurb: 'The normal one. Good for most things, but not the very hardest.', cost: 1 },
    { id: 'high', name: 'High', blurb: 'For long texts and deeper thinking.', cost: 1 },
    { id: 'megacode', name: 'MEGAcode', blurb: 'For coding. Builds whole apps and realistic games, then tests and fixes them. Can take about 10 minutes.', cost: 5, needs: 'github' },
  ],
  // Auto: it picks Amboola 2.1 or 4.4 and the level for each message, from its words
  // (see auto.js). It never picks MEGAcode or Claude, so it's always free.
  auto: { name: 'Auto', blurb: 'Picks Amboola 2.1 or 4.4, and how hard it thinks, for each message.' },
  defaultModel: '2.1',
  defaultLevel: 'medium',

  // How many chats can answer at the same time, and how many of those may be coding
  // (Coding mode or MEGAcode). The server enforces the same numbers.
  parallel: { chats: 10, coding: 5 },

  // Coding: the app tests every program Amboola writes in Coding mode. When a test
  // finds problems, Amboola fixes them on its own up to autoFixRounds times in a row;
  // after that the person presses Fix. Each fix counts as 1 message.
  coding: { autoFixRounds: 2 },

  // Usage limits for Claude's messages, like Claude's own: a 5-hour limit and a
  // weekly limit (the models on the device have none). They are generous: 300
  // messages is about one a minute for 5 hours straight. The server enforces the same
  // numbers (or the ones in .env). On your own server you pay for every message, so
  // lower them if strangers can use it.
  limits: {
    sessionHours: 5,
    sessionMessages: 300,
    weeklyDays: 7,
    weeklyMessages: 2000,
  },
};

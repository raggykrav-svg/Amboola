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
  // a model shows its levels. The server decides which Claude model runs each one
  // (AMBOOLA_MODEL_44 and AMBOOLA_MODEL_21 in .env.example).
  models: [
    { id: '2.1', name: 'Amboola 2.1', blurb: 'Quick and light. For everyday chats.' },
    {
      id: '4.4',
      name: 'Amboola 4.4',
      blurb: 'Smartest. For hard questions and big projects.',
      // On Amboola 4.4, MEGAcode runs on the most capable Claude model (AMBOOLA_MODEL_MEGACODE).
      levelBlurbs: { megacode: 'For coding. Builds whole apps and realistic games with the most capable model, then tests and fixes them. Can take about 10 minutes.' },
    },
  ],
  // How hard the model thinks. cost = how many messages one message uses from the limits.
  // needs: 'github' means GitHub must be connected (Connect apps) to use the level.
  // A model's levelBlurbs can describe a level differently for that model.
  levels: [
    { id: 'fast', name: 'Fast', blurb: 'For easy things. Answers right away.', cost: 1 },
    { id: 'medium', name: 'Medium', blurb: 'The normal one. Good for most things, but not the very hardest.', cost: 1 },
    { id: 'high', name: 'High', blurb: 'For long texts and deeper thinking.', cost: 1 },
    { id: 'megacode', name: 'MEGAcode', blurb: 'For coding. Builds whole apps and realistic games, then tests and fixes them. Can take about 10 minutes.', cost: 5, needs: 'github' },
  ],
  // Auto, the third choice on the model button: it picks the model and level for each
  // message (see auto.js). It never picks MEGAcode, so an Auto message counts as 1.
  auto: { name: 'Auto', blurb: 'Picks the model and how hard it thinks, for each message.' },
  defaultModel: '4.4',
  defaultLevel: 'medium',

  // How many chats can answer at the same time, and how many of those may be coding
  // (Coding mode or MEGAcode). The server enforces the same numbers.
  parallel: { chats: 10, coding: 5 },

  // Coding: the app tests every program Amboola writes in Coding mode. When a test
  // finds problems, Amboola fixes them on its own up to autoFixRounds times in a row;
  // after that the person presses Fix. Each fix counts as 1 message.
  coding: { autoFixRounds: 2 },

  // Usage limits, counted in messages sent, like Claude's: a 5-hour limit and a
  // weekly limit. They are generous: 300 messages is about one a minute for 5 hours
  // straight. The server enforces the same numbers (or the ones in .env). On your own
  // server you pay for every message, so lower them if strangers can use it.
  limits: {
    sessionHours: 5,
    sessionMessages: 300,
    weeklyDays: 7,
    weeklyMessages: 2000,
  },
};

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

  // Usage limits, counted in messages sent. The server enforces the same numbers.
  limits: {
    sessionHours: 5,
    sessionMessages: 30,
    weeklyDays: 7,
    weeklyMessages: 200,
  },
};

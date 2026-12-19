// Sign in with Google, Microsoft or Apple.
// Each provider works for real once its id is filled in config.js and the app is
// served from a web address that the provider knows about (see README.md).
// Until then, providerReady() is false and the app uses the demo sign-in, which
// only asks for a name and sends nothing to Google, Microsoft or Apple.

import CONFIG from './config.js';

const SCRIPTS = {
  google: 'https://accounts.google.com/gsi/client',
  microsoft: 'https://cdn.jsdelivr.net/npm/@azure/msal-browser@3.30.0/lib/msal-browser.min.js',
  apple: 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js',
};

export const PROVIDER_NAMES = { google: 'Google', microsoft: 'Microsoft', apple: 'Apple' };

const onWebsite = () => /^https?:$/.test(location.protocol) && !window.claude;

export function providerReady(provider) {
  const a = CONFIG.auth?.[provider] || {};
  const id = provider === 'apple' ? a.serviceId : a.clientId;
  return Boolean(id) && onWebsite();
}

const loading = {};
function loadScript(src) {
  loading[src] ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load the sign-in script. Check your connection.'));
    document.head.appendChild(s);
  });
  return loading[src];
}

// Load the sign-in scripts early, so the pop-up can open straight from the click.
export function preloadProviders() {
  for (const p of Object.keys(SCRIPTS)) if (providerReady(p)) loadScript(SCRIPTS[p]).catch(() => {});
}

function decodeJwt(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0))));
  } catch {
    return {};
  }
}

async function google() {
  await loadScript(SCRIPTS.google);
  const token = await new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.auth.google.clientId,
      scope: 'openid email profile',
      callback: (r) => (r.error ? reject(new Error(r.error_description || r.error)) : resolve(r.access_token)),
      error_callback: (e) => reject(new Error(e?.type === 'popup_closed' ? 'cancelled' : e?.message || 'Google sign-in failed')),
    });
    client.requestAccessToken();
  });
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('Google sign-in failed');
  const u = await res.json();
  return { id: `google.${u.sub}`, name: u.name || u.given_name || '', email: u.email || '', picture: u.picture || '' };
}

// Microsoft's pop-up ends on redirect.html, and MSAL reads that page's address from this
// one, which works only when both are cross-origin isolated or neither is. The service
// worker (sw.js) isolates the app's pages, so tell it whether this one is, for that page.
export async function noteIsolation(page, isolated = self.crossOriginIsolated === true) {
  try {
    await (await caches.open('isolation')).put(page, new Response(isolated ? '1' : '0'));
  } catch { /* no Cache Storage here (and no service worker): neither page is isolated */ }
}

let msalApp;
async function microsoft() {
  await loadScript(SCRIPTS.microsoft);
  const redirectUri = new URL('redirect.html', location.href).href;
  if (!msalApp) {
    const { clientId, tenant = 'common' } = CONFIG.auth.microsoft;
    msalApp = new window.msal.PublicClientApplication({
      auth: {
        clientId,
        authority: `https://login.microsoftonline.com/${tenant}`,
        redirectUri,
      },
      cache: { cacheLocation: 'sessionStorage' },
    });
    await msalApp.initialize();
  }
  await noteIsolation(redirectUri);
  const r = await msalApp.loginPopup({ scopes: ['User.Read'], prompt: 'select_account' });
  const acc = r.account || {};
  return { id: `microsoft.${acc.homeAccountId || acc.localAccountId}`, name: acc.name || '', email: acc.username || '', picture: '' };
}

async function apple() {
  await loadScript(SCRIPTS.apple);
  const { serviceId, redirectUri } = CONFIG.auth.apple;
  window.AppleID.auth.init({
    clientId: serviceId,
    scope: 'name email',
    redirectURI: redirectUri || new URL('redirect.html', location.href).href,
    state: crypto.randomUUID(),
    usePopup: true,
  });
  const data = await window.AppleID.auth.signIn();
  const claims = decodeJwt(data?.authorization?.id_token || '');
  const n = data?.user?.name || {};
  // Apple shares the name only the first time someone signs in to the app.
  return { id: `apple.${claims.sub}`, name: [n.firstName, n.lastName].filter(Boolean).join(' '), email: data?.user?.email || claims.email || '', picture: '' };
}

const FLOWS = { google, microsoft, apple };

// Resolves to { id, name, email, picture }. Throws Error('cancelled') if the
// person closes the pop-up.
export async function signInWith(provider) {
  try {
    return await FLOWS[provider]();
  } catch (e) {
    const msg = String(e?.message || e?.error || e || '');
    if (/cancel|closed|user_cancelled|popup_closed_by_user/i.test(msg)) throw new Error('cancelled');
    throw new Error(msg || `${PROVIDER_NAMES[provider]} sign-in failed`);
  }
}

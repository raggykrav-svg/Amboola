// Checks app updates in a real browser, the way people get them: the app at an address that isn't
// localhost (so the offline worker, ai/sw.js, works as it does on the web, not as a developer's
// copy), first as it is now, then as a pretend next version with a new model (Amboola 4.6) at the
// same address, as when a new version goes live. The app keeps the version it has, even when it's
// closed and opened again, until Update is pressed; then it has the new one, says what's new once,
// keeps the chats, and opens offline.
//   node .claude/skills/run-amboola-ai/updates.cjs <outDir>
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), net = require('net');
const AI = path.resolve(__dirname, '../../../ai');
const OUT = path.resolve(process.argv[2] || 'amboola-update-shots');
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) errors.push(what); };

// A copy of the app as git has it, with the server's packages linked.
function copyApp(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  for (const f of execFileSync('git', ['ls-files', '-z'], { cwd: AI, encoding: 'utf8' }).split('\0').filter(Boolean)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(path.join(AI, f), path.join(dir, f));
  }
  fs.symlinkSync(path.join(AI, 'node_modules'), path.join(dir, 'node_modules'));
}
// The next version: the same app with Amboola 4.6 (4.5's entry, renamed) and a release for it.
function nextVersion(dir) {
  copyApp(dir);
  const file = path.join(dir, 'config.js');
  const s = fs.readFileSync(file, 'utf8');
  const start = s.indexOf("    {\n      id: '4.5',");
  const end = s.indexOf('\n    },\n', start) + '\n    },\n'.length;
  if (start < 0 || end < start) throw new Error("config.js: couldn't find 4.5's entry");
  const entry = s.slice(start, end).replace("id: '4.5'", "id: '4.6'").replace("name: 'Amboola 4.5'", "name: 'Amboola 4.6'")
    .replace(/blurb: "[^"]*"/, "blurb: 'A pretend new model, for the update check.'");
  fs.writeFileSync(file, s.slice(0, start) + entry + s.slice(start));
  // No git in the copy: the release script counts every file there.
  return execFileSync(process.execPath, ['tools/release.mjs', '--new', 'Amboola 4.6', '--note', 'Amboola 4.6, a new model.', '--model', '4.6'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}
const freePort = () => new Promise((res) => { const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
function startServer(dir, port, data) {
  const child = spawn(process.execPath, ['server.js'], { cwd: dir, env: { ...process.env, PORT: String(port), AMBOOLA_FAKE_BRAIN: '1', AMBOOLA_DATA_DIR: data }, stdio: ['ignore', 'pipe', 'inherit'] });
  return new Promise((res, rej) => {
    let t = '';
    child.stdout.on('data', (d) => { t += d; if (/is running at/.test(t)) res(child); });
    child.on('exit', (code) => rej(new Error(`the server stopped (${code})`)));
  });
}
const stopServer = (child) => new Promise((res) => { child.removeAllListeners('exit'); child.once('exit', res); child.kill(); });

const watch = (page, tag) => {
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${tag}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`));
};
// The version of the files the worker gives this page (its versions.json), and Settings' words.
const filesVersion = (page) => page.evaluate(async () => (await (await fetch('versions.json')).json()).versions[0].version);
const about = async (page) => {
  await page.click('#open-settings');
  await page.waitForSelector('#update-about');
  const text = await page.textContent('#update-about');
  await page.keyboard.press('Escape');
  return text;
};

(async () => {
  const v14 = path.join(OUT, 'app-now'), v15 = path.join(OUT, 'app-next'), profile = path.join(OUT, 'profile'), data = path.join(OUT, 'data');
  for (const d of [profile, data]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
  copyApp(v14);
  const now = JSON.parse(fs.readFileSync(path.join(v14, 'versions.json'), 'utf8')).versions[0].version;
  console.log(nextVersion(v15).trim().split('\n')[0]);
  const next = now + 1;
  const port = await freePort();
  const site = `http://amboola.test:${port}`;
  // amboola.test is this computer; Chromium treats it as a secure site, so the worker runs there
  // (only the full Chromium, channel 'chromium', reads that switch: the headless shell ignores it).
  const launch = () => chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    viewport: { width: 1280, height: 860 },
    args: [`--unsafely-treat-insecure-origin-as-secure=${site}`, '--host-resolver-rules=MAP amboola.test 127.0.0.1', '--no-proxy-server'],
  });
  let server = await startServer(v14, port, data);
  let ctx = await launch();
  try {
    // 1. The app as it is now: signed in, a chat, the worker saves this version.
    let page = ctx.pages()[0] || await ctx.newPage(); watch(page, 'first');
    await page.goto(`${site}/`, { waitUntil: 'networkidle' });
    await page.click('[data-provider="google"]');
    await page.fill('#name-input', 'Alex');
    await page.click('#name-card button[type="submit"]');
    await page.waitForSelector('[data-screen="interests"]:not([hidden])');
    await page.click('.interest[data-id="reading"]');
    await page.click('#interests-go');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload({ waitUntil: 'networkidle' });
    check(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)), 'the offline worker runs the page (not as a developer copy)');
    await page.waitForFunction(() => /Version \d+\. You have the newest version/.test(document.querySelector('#update-about')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
    const first = await about(page);
    check(new RegExp(`Version ${now}\\. You have the newest version`).test(first), `Settings says version ${now}, the newest: “${first}”`);
    check(await page.isHidden('#update-bar'), 'no update notice');
    // Claude (the demo server's canned replies), so nothing downloads.
    await page.click('#model-btn');
    await page.click('#model-menu [data-model="claude"]');
    await page.fill('#input', 'Plan my week');
    await page.click('#send');
    await page.waitForSelector('.msg.ai:last-child .actions');
    await page.click('#new-chat');
    await page.fill('#input', 'Not sent yet');
    await page.waitForTimeout(600);
    await ctx.close();

    // 2. The next version goes live at the same address. The app opens with the version it has,
    // while the next one downloads; then it says the update is ready.
    await stopServer(server);
    server = await startServer(v15, port, data);
    ctx = await launch();
    page = ctx.pages()[0] || await ctx.newPage(); watch(page, 'second');
    await page.goto(`${site}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    await page.waitForSelector('#update-bar:not([hidden])', { timeout: 30000 }).catch(() => {});
    check(await page.isVisible('#update-bar'), 'the notice says an update is ready');
    const bar = await page.textContent('#update-text').catch(() => '');
    check(new RegExp(`Version ${next} is ready to install`).test(bar) && /New: Amboola 4\.6/.test(bar), `it names the version and the new model: “${bar}”`);
    check(await filesVersion(page) === now, `the page still runs version ${now}`);
    check(!await page.$('[data-model="4.6"]'), 'Amboola 4.6 is not in the app yet');
    check(await page.inputValue('#input') === 'Not sent yet', 'what was typed in the new chat is still there');
    await page.screenshot({ path: `${OUT}/u1-ready.png` });
    await page.click('#model-btn');
    await page.waitForSelector('#model-menu:not([hidden])');
    const soon = await page.$('[data-soon="4.6"]');
    check(Boolean(soon), 'the model menu shows Amboola 4.6 under “New · comes with the update”');
    await page.screenshot({ path: `${OUT}/u2-menu.png` });
    if (soon) {
      await soon.click();
      await page.waitForSelector('#news-modal:not([hidden])');
      const news = await page.textContent('#news-modal');
      check(new RegExp(`Version ${next} is ready`).test(news) && /Comes with the update/.test(news) && /Update now/.test(news), 'tapping it opens what the update brings, with Update now');
      await page.screenshot({ path: `${OUT}/u3-news.png` });
      await page.click('#news-modal [data-close]');
    } else await page.keyboard.press('Escape');
    const second = await about(page);
    check(new RegExp(`Version ${now}\\. Version ${next} is ready`).test(second), `Settings: “${second}”`);
    await ctx.close();

    // 3. Closed and opened again: still the version it has, until Update.
    ctx = await launch();
    page = ctx.pages()[0] || await ctx.newPage(); watch(page, 'third');
    await page.goto(`${site}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    await page.waitForSelector('#update-bar:not([hidden])', { timeout: 15000 }).catch(() => {});
    check(await filesVersion(page) === now, `opened again, it still runs version ${now}`);
    check(await page.isVisible('#update-bar'), 'and the notice shows again');

    // 4. Update: the page opens again with the new version, says what's new once, and keeps the chats.
    await Promise.all([page.waitForNavigation({ timeout: 30000 }), page.click('#update-go')]);
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    check(await filesVersion(page) === next, `after Update it runs version ${next}`);
    await page.waitForSelector('#news-modal:not([hidden])', { timeout: 10000 }).catch(() => {});
    const whatsNew = await page.textContent('#news-modal').catch(() => '');
    check(await page.isVisible('#news-modal') && new RegExp(`What's new in version ${next}`).test(whatsNew) && /Amboola 4\.6/.test(whatsNew), "What's new shows, with Amboola 4.6");
    check(Boolean(await page.$('#news-modal [data-try="4.6"]')), 'with Try it for the new model');
    await page.screenshot({ path: `${OUT}/u4-whats-new.png` });
    await page.click('#news-modal [data-try="4.6"]');
    await page.waitForSelector('#news-modal', { state: 'hidden' });
    check(/Amboola 4\.6/.test(await page.textContent('#model-btn')), 'Try it picks Amboola 4.6');
    check(await page.isHidden('#update-bar'), 'no notice now');
    check(await page.$$eval('.chat-item', (l) => l.some((x) => /Plan my week/.test(x.textContent))), 'the chat from before the update is still there');
    const third = await about(page);
    check(new RegExp(`Version ${next}\\. You have the newest version`).test(third), `Settings: “${third}”`);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    await page.waitForTimeout(800);
    check(await page.isHidden('#news-modal'), "What's new shows only once");

    // 5. Offline, the new version still opens.
    await stopServer(server);
    server = null;
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('[data-screen="app"]:not([hidden])', { timeout: 15000 }).catch(() => {});
    check(await page.isVisible('[data-screen="app"]') && await filesVersion(page) === next, `offline, version ${next} still opens`);
    await page.screenshot({ path: `${OUT}/u5-offline.png` });
  } catch (e) {
    errors.push(`crashed: ${e.stack || e.message}`);
    console.log(`FAIL crashed: ${e.message}`);
  } finally {
    await ctx.close().catch(() => {});
    if (server) await stopServer(server);
  }
  console.log(errors.length ? `${errors.length} problem(s):\n  ${errors.join('\n  ')}` : 'no page errors, all checks passed');
  process.exit(errors.length ? 1 : 0);
})();

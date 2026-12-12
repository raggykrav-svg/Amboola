// The app as a static site (like GitHub Pages, no server) switched on with a Claude API key;
// Claude's API is faked, so no real key is needed.
//   node .claude/skills/run-amboola-ai/keybrain.cjs <outDir>   (needs python3 for the static server)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const SITE = fs.mkdtempSync(path.join(os.tmpdir(), 'amboola-site-'));
fs.symlinkSync(path.resolve(__dirname, '../../..'), path.join(SITE, 'Amboola'));
const OUT = path.resolve(process.argv[2] || 'amboola-key-shots');
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8932;
const errors = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) errors.push(what); };
const KEY = 'sk-ant-api03-' + 'x'.repeat(40);
const calls = [];
function sse(text) {
  const parts = text.match(/.{1,12}/gs);
  return [
    { type: 'message_start', message: { id: 'm', content: [] } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    ...parts.map((t) => ({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: t } })),
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: 'end_turn' } },
    { type: 'message_stop' },
  ].map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('');
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: SITE, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1200));
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await ctx.route('https://api.anthropic.com/**', async (route) => {
      const req = route.request();
      const body = JSON.parse(req.postData());
      const h = req.headers();
      calls.push({ model: body.model, stream: body.stream, max: body.max_tokens, key: h['x-api-key'], direct: h['anthropic-dangerous-direct-browser-access'], effort: body.output_config?.effort });
      const cors = { 'access-control-allow-origin': '*' };
      if (h['x-api-key'] !== KEY) return route.fulfill({ status: 401, headers: cors, contentType: 'application/json', body: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) });
      if (body.max_tokens === 1) return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: 'H' }] }) });
      if (!body.stream) return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: '{"model":"2.1","level":"fast","why":"A quick question."}' }] }) });
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse('Black holes are places where gravity is so strong that nothing, not even light, can escape. **Fun fact:** time slows down near them!') });
    });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    await page.goto(`http://127.0.0.1:${PORT}/Amboola/ai/`, { waitUntil: 'networkidle' });
    await page.click('[data-provider="google"]');
    await page.fill('#name-input', 'Alex');
    await page.click('#name-card button[type="submit"]');
    await page.waitForSelector('[data-screen="interests"]:not([hidden])');
    await page.click('.interest[data-id="reading"]');
    await page.click('#interests-go');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');
    await page.fill('#input', 'How do black holes work?');
    await page.keyboard.press('Enter');
    await page.waitForSelector('[data-brain-setup]');
    await page.screenshot({ path: `${OUT}/k1-off.png` });
    await page.click('[data-brain-setup]');
    await page.waitForSelector('#brain-settings:not([hidden])');
    check(await page.evaluate(() => document.activeElement?.id) === 'brain-key', 'the button opens Settings at the key box');
    await page.screenshot({ path: `${OUT}/k2-settings.png` });
    await page.fill('#brain-key', 'hello');
    await page.click('#brain-save');
    check(/doesn't look like/.test(await page.textContent('#brain-error')), 'a wrong-looking key is caught');
    await page.fill('#brain-key', 'sk-ant-api03-' + 'y'.repeat(40));
    await page.click('#brain-save');
    await page.waitForFunction(() => !document.querySelector('#brain-error').hidden && /accept/.test(document.querySelector('#brain-error').textContent));
    check(true, 'a key Claude refuses shows an error');
    await page.fill('#brain-key', KEY);
    await page.click('#brain-save');
    await page.waitForSelector('#brain-state.on');
    check(/Switched on/.test(await page.textContent('#brain-state')), 'the right key switches the brain on');
    await page.screenshot({ path: `${OUT}/k3-on.png` });
    await page.keyboard.press('Escape');
    await page.fill('#input', 'How do black holes work?');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.msg.ai:last-child .actions', { timeout: 15000 });
    const txt = await page.textContent('.msg.ai:last-child');
    check(/nothing, not even light/.test(txt), 'Amboola answers with the key');
    const last = calls[calls.length - 1];
    console.log('calls:', JSON.stringify(calls));
    check(last.key === KEY && last.direct === 'true' && last.stream === true, 'it calls Claude with the key, streaming');
    await page.screenshot({ path: `${OUT}/k4-answer.png` });
    // Auto: picks with a small question first.
    await page.click('#model-btn'); await page.click('#model-menu [data-model="auto"]');
    await page.keyboard.press('Escape').catch(() => {});
    const before = calls.length;
    await page.fill('#input', 'Can you explain in detail how the immune system fights a virus, step by step?');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelectorAll('.msg.ai .actions').length >= 2, null, { timeout: 15000 });
    console.log('auto calls:', JSON.stringify(calls.slice(before)));
    // Reload: the key is remembered.
    await page.reload({ waitUntil: 'networkidle' });
    await page.click('#open-settings');
    check(/Switched on/.test(await page.textContent('#brain-state')), 'after reloading the brain is still on');
    await page.click('#brain-remove');
    await page.waitForSelector('#brain-state.off', { timeout: 5000 }).catch(() => {});
    check(/Switched off/.test(await page.textContent('#brain-state')), 'Remove switches it off');
  } catch (e) { errors.push(`script: ${e.message}`); }
  await browser.close(); srv.kill();
  console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
})();

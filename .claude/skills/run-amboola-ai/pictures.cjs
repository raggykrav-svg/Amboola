// Checks pictures from the web in a real browser: asking to see something real ("show
// me a picture of a tiger") shows free pictures from Wikipedia above the reply, with who
// made them and links, with Amboola 1.3 (on the device), Claude (the demo server) and,
// given the model cache, Amboola 2.1. Only the words for what to see go to Wikipedia;
// drawing still draws; Coding mode never looks; with "Pictures from the web" off the
// reply says so and "Turn them on" finds them. Wikipedia and its pictures are stand-ins
// here (no request leaves the machine), so it checks the app, not Wikipedia.
//   node .claude/skills/run-amboola-ai/pictures.cjs <outDir> [modelCache]
// modelCache: a folder with onnx-community/Qwen3.5-0.8B-Text-ONNX's files (see open.cjs).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const AI = path.resolve(__dirname, '../../../ai');
const OUT = path.resolve(process.argv[2] || 'amboola-picture-shots');
const CACHE = process.argv[3] ? path.resolve(process.argv[3]) : null;
fs.mkdirSync(OUT, { recursive: true });
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amboola-pictures-'));
const errors = [];
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function startServer() {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: AI,
    env: { ...process.env, PORT: '0', AMBOOLA_FAKE_BRAIN: '1', AMBOOLA_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return new Promise((resolve, reject) => {
    let text = '';
    child.stdout.on('data', (d) => {
      text += d;
      const m = text.match(/http:\/\/localhost:(\d+)/);
      if (m) resolve({ child, url: `http://localhost:${m[1]}/` });
    });
    child.on('exit', (code) => reject(new Error(`server exited (${code}); did you run npm install in ai/?`)));
  });
}

// Stands in for Hugging Face (for 2.1): /{owner}/{repo}/resolve/{revision}/{file}.
function startHub(root) {
  const server = http.createServer((req, res) => {
    const m = decodeURIComponent(new URL(req.url, 'http://x').pathname).match(/^\/([^/]+\/[^/]+)\/resolve\/[^/]+\/(.+)$/);
    const file = m && path.join(root, m[1], m[2]);
    const head = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Length, Content-Range' };
    if (!file || !file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.writeHead(404, head); res.end('not here'); return; }
    const size = fs.statSync(file).size;
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      const start = Number(range[1]);
      const end = Math.min(size - 1, range[2] ? Number(range[2]) : size - 1);
      res.writeHead(206, { ...head, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${size}` });
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { ...head, 'Content-Length': size });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

// Wikipedia's answers, by what is searched: the article, its main picture and more.
const commons = (name) => `https://commons.wikimedia.org/wiki/File:${name.replace(/ /g, '_')}`;
const thumb = (name) => `https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/${encodeURIComponent(name.replace(/ /g, '_'))}/960px-${encodeURIComponent(name.replace(/ /g, '_'))}?utm_source=en.wikipedia.org&utm_campaign=imageinfo`;
const fileInfo = (name, artist, license) => ({
  title: `File:${name}`,
  imageinfo: [{ url: thumb(name), thumburl: thumb(name), thumbwidth: 960, thumbheight: 640, width: 3000, height: 2000, mime: 'image/jpeg', descriptionurl: commons(name),
    extmetadata: { Artist: { value: `<a href="//commons.wikimedia.org/wiki/User:${artist}">${artist}</a>` }, LicenseShortName: { value: license } } }],
});
const WIKI = {
  tiger: { title: 'Tiger', description: 'Large cat species', lead: 'Walking tiger female.jpg', more: ['Bengal tiger in the grass.jpg', 'Tiger range map.png', 'Siberian tiger cub.jpg', 'Tiger swimming.jpg'] },
  'Eiffel Tower': { title: 'Eiffel Tower', description: 'Tower in Paris, France', lead: 'Tour Eiffel Wikimedia Commons.jpg', more: ['Eiffel Tower at night.jpg', 'Eiffel Tower from the Champ de Mars.jpg', 'Flag of France.svg', 'Eiffel Tower under construction 1888.jpg'] },
  narwhal: { title: 'Narwhal', description: 'Species of toothed whale', lead: 'Narwhal pod.jpg', more: [] },
  'red panda': { title: 'Red panda', description: 'Small mammal native to the Himalayas', lead: 'Red panda in a tree.jpg', more: [],
    extract: 'The red panda (Ailurus fulgens), also known as the lesser panda, is a small mammal native to the eastern Himalayas and southwestern China. It has dense reddish-brown fur with a black belly and legs, white-lined ears, a mostly white muzzle and a ringed tail.' },
};

(async () => {
  if (!fs.existsSync(path.join(AI, 'own/models/amboola-1.3.bin'))) throw new Error('ai/own/models/amboola-1.3.bin is missing');
  const { child, url } = await startServer();
  const hub = CACHE ? await startHub(CACHE) : null;
  const browser = await chromium.launch();
  const photo = fs.readFileSync(path.join(AI, 'og-image.png')); // stands in for every photo
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
    const searched = []; // what went to Wikipedia's search for pictures
    const factsSearched = []; // what 2.1 and 4.4's fact check searched for
    const wikiAsked = []; // every request to Wikipedia
    await ctx.route(/^https:\/\/en\.wikipedia\.org\/w\/api\.php/, (route) => {
      const q = Object.fromEntries(new URL(route.request().url()).searchParams);
      wikiAsked.push(q);
      let pages = [];
      if (q.generator === 'search' && /extracts/.test(q.prop || '')) {
        // The fact check (facts/facts.js): the start of the article.
        factsSearched.push(q.gsrsearch);
        const w = Object.values(WIKI).find((x) => x.extract && String(q.gsrsearch).toLowerCase().includes(x.title.toLowerCase()));
        if (w) pages = [{ index: 1, title: w.title, extract: w.extract, fullurl: `https://en.wikipedia.org/wiki/${w.title.replace(/ /g, '_')}` }];
      } else if (q.generator === 'search') {
        searched.push(q.gsrsearch);
        const key = Object.keys(WIKI).find((k) => k.toLowerCase() === String(q.gsrsearch).toLowerCase().replace(/s$/, ''));
        const w = WIKI[key];
        if (w) pages = [{ index: 1, title: w.title, pageimage: w.lead.replace(/ /g, '_'), thumbnail: { source: thumb(w.lead) }, description: w.description, fullurl: `https://en.wikipedia.org/wiki/${w.title.replace(/ /g, '_')}` }];
      } else if (q.action === 'parse') {
        const w = Object.values(WIKI).find((x) => x.title === q.page);
        return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
          body: JSON.stringify({ parse: { title: q.page, images: w ? [w.lead, ...w.more].map((n) => n.replace(/ /g, '_')) : [] } }) });
      } else if (q.prop === 'imageinfo') {
        pages = q.titles.split('|').map((t) => t.slice(5).replace(/_/g, ' '))
          .map((name) => (Object.values(WIKI).some((w) => w.lead === name) ? fileInfo(name, 'Jane Doe', 'CC BY-SA 4.0') : fileInfo(name, 'Sam Lee', 'Public domain')));
      }
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ query: { pages } }) });
    });
    const photoAsked = [];
    await ctx.route(/^https:\/\/(upload|thumb)\.wikimedia\.org\//, (route) => { photoAsked.push(route.request().url()); return route.fulfill({ status: 200, contentType: 'image/png', body: photo }); });
    if (hub) {
      await ctx.route(/^https:\/\/huggingface\.co\//, (route) => {
        const u = new URL(route.request().url());
        return route.fulfill({ status: 302, headers: { Location: hub.url + u.pathname.slice(1), 'Access-Control-Allow-Origin': '*' } });
      });
    }
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    const chatBodies = [];
    page.on('request', (r) => { if (r.url().includes('/api/chat')) chatBodies.push(r.postData() || ''); });
    const shot = async (name, p = page) => { await p.waitForTimeout(400); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log(`shot ${name}.png`); };
    const ask = async (text, p = page, timeout = 120000) => {
      await p.fill('#input', text);
      await p.click('#send');
      await p.waitForSelector('.msg.ai:last-child .actions', { timeout });
      // Pictures may come a moment after the words.
      await p.waitForFunction(() => !document.querySelector('.msg.ai:last-child .web-pics.looking'), null, { timeout: 15000 }).catch(() => {});
      await p.waitForTimeout(300);
      return clean(await p.textContent('.msg.ai:last-child .md').catch(() => ''));
    };
    const pictures = (p = page) => p.$$eval('.msg.ai:last-child .web-pic img', (imgs) => imgs.map((i) => ({ src: i.src, loaded: i.complete && i.naturalWidth > 0, referrer: i.referrerPolicy })));
    const pickModel = async (id, p = page) => {
      await p.click('#model-btn');
      await p.waitForSelector(`[data-model="${id}"]`);
      await p.click(`[data-model="${id}"]`);
      await p.waitForTimeout(300);
      await p.keyboard.press('Escape').catch(() => {});
    };

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.click('[data-provider="google"]');
    await page.fill('#name-input', 'Alex');
    await page.click('#name-card button[type="submit"]');
    await page.click('#interests-skip');
    await page.waitForSelector('[data-screen="app"]:not([hidden])');

    // Amboola 1.3, on the device: a picture of a tiger, and what a tiger is.
    await pickModel('1.3');
    let reply = await ask('show me a picture of a tiger');
    let pics = await pictures();
    console.log(`1.3: show me a picture of a tiger -> ${pics.length} picture(s); "${reply.slice(0, 140)}"`);
    check(pics.length === 1 && pics[0].loaded, 'one picture of a tiger, loaded');
    check(pics.every((x) => x.referrer === 'no-referrer'), 'pictures load without saying where from (no referrer)');
    check(photoAsked.length > 0 && photoAsked.every((u) => !/utm_/.test(u)), 'without the tags Wikimedia adds to links');
    check(/tiger/i.test(reply), '1.3 says what a tiger is');
    const caption = clean(await page.textContent('.msg.ai:last-child .web-pics'));
    console.log('caption:', caption);
    check(/Jane Doe · CC BY-SA 4\.0/.test(caption), 'the picture says who made it and its license');
    check(/Wikipedia: Tiger/.test(caption), 'and which article it comes from');
    const links = await page.$$eval('.msg.ai:last-child .web-pics a', (as) => as.map((a) => [a.href, a.target, a.rel]));
    check(links.some(([h]) => h === commons('Walking tiger female.jpg')) && links.some(([h]) => h === 'https://en.wikipedia.org/wiki/Tiger'), 'links to the picture on Commons and to the article');
    check(links.every(([, t, r]) => t === '_blank' && /noopener/.test(r)), 'links open in a new tab, safely');
    check(searched.at(-1) === 'tiger', `only the words "${searched.at(-1)}" went to Wikipedia's search`);
    check(wikiAsked.every((q) => !JSON.stringify(q).includes('Alex')), 'nothing about who they are went to Wikipedia');
    await shot('pictures-01-tiger');

    // More than one: photos of the Eiffel Tower (no flags or maps).
    reply = await ask('can you send me some photos of the Eiffel Tower?');
    pics = await pictures();
    console.log(`1.3: photos of the Eiffel Tower -> ${pics.length} pictures; "${reply.slice(0, 100)}"`);
    check(pics.length === 4 && pics.every((x) => x.loaded), '4 photos of the Eiffel Tower');
    check(pics.every((x) => !/Flag/.test(decodeURIComponent(x.src))), 'no flag among them');
    await shot('pictures-02-eiffel');

    // Drawing still draws; Wikipedia isn't asked.
    const before = searched.length;
    await ask('draw me a picture of a cat');
    check(searched.length === before && (await pictures()).length === 0, 'drawing a cat looks for nothing on the web');

    // Claude (the demo server): the app's note goes with the message, and the picture shows.
    await pickModel('claude');
    const sent = chatBodies.length;
    reply = await ask('what does a narwhal look like?');
    pics = await pictures();
    const body = chatBodies.slice(sent).join('\n');
    console.log(`Claude (demo): narwhal -> ${pics.length} picture(s); "${reply.slice(0, 160)}"`);
    check(pics.length === 1 && pics[0].loaded, 'Claude\'s reply shows a picture of a narwhal');
    check(/A note from the Amboola app: They asked to see a narwhal\. The app found a real picture/.test(body), 'Claude is told the app shows a real picture');
    check(!/<svg/.test(await page.innerHTML('.msg.ai:last-child')) || (await page.$$('.msg.ai:last-child .pic')).length === 0, 'Claude didn\'t draw one instead');
    await shot('pictures-03-claude');

    // Coding mode never looks for pictures.
    await page.click('#new-chat');
    await page.click('[data-mode="coding"]');
    check(await page.getAttribute('[data-mode="coding"]', 'aria-pressed') === 'true', 'Coding mode on');
    const m = searched.length;
    await ask('show me a picture of a tiger');
    check(searched.length === m, 'Coding mode looks for nothing on the web');
    await page.click('[data-mode="chat"]');

    // Off in Settings: the reply says so, and "Turn them on" finds them.
    await page.click('#new-chat');
    await pickModel('1.3');
    await page.click('#open-settings');
    await page.waitForSelector('#web-pictures');
    check(await page.isChecked('#web-pictures'), 'Pictures from the web is on at first');
    await page.click('label:has(#web-pictures)');
    await page.click('#settings-modal [data-close]');
    const n = searched.length;
    await ask('show me a picture of a red panda');
    const off = clean(await page.textContent('.msg.ai:last-child .web-note').catch(() => ''));
    console.log('off:', off);
    check(/Pictures from the web are off/.test(off) && searched.length === n, 'with the setting off it says so and looks for nothing');
    await shot('pictures-04-off');
    await page.click('.msg.ai:last-child [data-web-on]');
    await page.waitForSelector('.msg.ai:last-child .web-pic img', { timeout: 15000 });
    await page.waitForTimeout(500);
    pics = await pictures();
    check(pics.length === 1 && pics[0].loaded && searched.at(-1) === 'red panda', '"Turn them on" finds the picture');

    // After a reload the pictures are still there.
    await page.reload({ waitUntil: 'networkidle' });
    await page.click('.chat-item');
    await page.waitForSelector('.msg.ai:last-child .web-pic img', { timeout: 15000 });
    check((await pictures()).length === 1, 'the picture is still there after a reload');

    // On a phone: the picture fits the screen.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    const fits = await page.$eval('.msg.ai:last-child .web-pic img', (img) => img.getBoundingClientRect().right <= innerWidth);
    check(fits, 'on a phone the picture fits the screen');
    await shot('pictures-05-phone');
    await page.setViewportSize({ width: 1280, height: 900 });

    if (hub) {
      // Amboola 2.1, on the device: the note goes into its instructions, and it says what it is.
      await page.click('#new-chat');
      await pickModel('2.1');
      const asked = Date.now();
      reply = await ask('show me a picture of a red panda', page, 900000);
      pics = await pictures();
      const isolated = await page.evaluate(() => self.crossOriginIsolated);
      console.log(`2.1: red panda -> ${pics.length} picture(s) in ${Math.round((Date.now() - asked) / 1000)} s (download and loading included; ${isolated ? 'isolated, several cores' : 'one core'}); "${reply.slice(0, 200)}"`);
      check(pics.length === 1 && pics[0].loaded, '2.1\'s reply shows a picture of a red panda');
      check(/panda/i.test(reply) && !/can'?t (show|display|send)/i.test(reply), '2.1 says what a red panda is, without saying it can\'t show pictures');
      // What it says is checked as "What is a red panda?", and the article is under the reply.
      console.log(`2.1's fact check searched: ${JSON.stringify(factsSearched)}`);
      check(factsSearched.length > 0 && factsSearched.every((w) => /red panda/i.test(w) && !/picture|show/i.test(w)), '2.1 checks the facts about a red panda, not about "a picture"');
      const cited = await page.$$eval('.msg.ai:last-child .sources a', (as) => as.map((a) => a.textContent));
      check(cited.includes('Wikipedia: Red panda'), 'and the reply links the article it checked');
      check(!/marsupial/i.test(reply), 'it doesn\'t call a red panda a marsupial (it did before the fact check)');
      await shot('pictures-06-21');
    }
  } finally {
    await browser.close();
    child.kill();
    hub?.server.close();
  }
  const real = errors.filter((e) => !/favicon|ResizeObserver/.test(e));
  if (real.length) console.log('errors:\n' + real.join('\n'));
  check(real.length === 0, `no page errors (${real.length})`);
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

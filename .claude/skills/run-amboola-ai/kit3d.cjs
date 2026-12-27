// Amboola's 3D kit in a real browser (headless Chromium, software WebGL), with no model:
// hits() and collect() (lists, points, what game.rocks() made, the callback form), mountains
// (made when asked, out of the way of roads and rings, their slopes, cars and people stopping
// at their feet, planes crashing into them), checkpoints along the road, fly's km/h, and a game
// that forgot to give the player the keys. Waits are in game time, so a busy machine is fine.
//   node .claude/skills/run-amboola-ai/kit3d.cjs [page ...]
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const AI = path.join(__dirname, '../../../ai');
const head = `<!doctype html><html><head><script type="importmap">{"imports":{"three":"/vendor/three/three.module.min.js","three/addons/":"/vendor/three/addons/","amboola3d":"/kit3d/amboola3d.js"}}</script></head><body><script type="module">
import { Game, THREE } from 'amboola3d';
const out = {}; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (game, seconds) => { const t0 = game.time; for (let i = 0; i < 600 && game.time - t0 < seconds; i++) await wait(50); };
const aim = (thing, to) => Math.atan2(-(to.x - thing.position.x), -(to.z - thing.position.z));
`;
const tail = `document.title = 'DONE ' + JSON.stringify(out);</script></body></html>`;
const PAGES = {
  hits: `
const game = new Game({ title: 'T', sky: 'day', ground: 'grass' });
const rocks = game.rocks({ count: 5, area: 200 });
const trees = game.trees({ count: 5, area: 200 });
const city = game.buildings({ count: 3, area: 300 });
const car = game.car({ at: [9999, 0, 9999] });
const person = game.player({ at: [5000, 0, 5000] });
const coins = game.coins({ count: 3, area: 100 });
out.farRocks = game.hits(car, game.rocks) || game.hits(car, rocks) || game.hits(car, trees) || game.hits(car, city);
const r0 = game.made.rocks[0];
car.position.set(r0.x, 0, r0.z);
out.onRock = [game.hits(car, game.rocks), game.hits(car, rocks), game.hits(car, [rocks, trees])];
out.offRockNotTree = game.hits(car, trees);
const b0 = game.made.buildings[0];
car.position.set(b0.x, 0, b0.z);
out.onBuilding = game.hits(car, city);
car.position.set(b0.x, b0.h + 5, b0.z);
out.overBuilding = game.hits(car, city);
out.point = [game.hits(person, { x: 5000, y: 1, z: 5000 }), game.hits(person, new THREE.Vector3(5100, 0, 5000))];
out.vsList = game.hits(person, [car, coins[0]]);
let fired = 0, got = 0;
game.hits(car, game.rocks, (rock) => { fired += 1; out.rockArg = typeof rock.r; });
game.collect(person, game.coins, () => { got += 1; });
game.play();
car.position.set(r0.x, 0, r0.z);
person.position.copy(coins[1].position).setY(0);
await new Promise((r) => setTimeout(r, 1500));
out.fired = fired; out.got = got; out.state = game.state;
`,
  rally: `
const game = new Game({ title: 'Mountain Rally', sky: 'day', ground: 'mountain' });
out.ground = game.opts.ground; out.made = game.made.mountains.length; out.startFlat = game.heightAt(0, 0);
const road = game.road({ shape: 'loop', size: 600 });
out.afterRoad = game.made.mountains.length;
out.roadUnder = Math.max(...road.points.map((p) => game.heightAt(p.x, p.z)));
const gates = game.checkpoints({ count: 8 });
out.gates = gates.length; out.gateOffRoad = +Math.max(...gates.map((g) => game.roadDistance(g.position))).toFixed(2);
out.gateNearStart = +Math.min(...gates.map((g) => g.position.length())).toFixed(0);
const m = game.made.mountains[0];
out.peak = [Math.round(game.heightAt(m.x, m.z)), Math.round(m.h), Math.round(m.r), Math.round(Math.hypot(m.x, m.z))];
out.hitsSlope = [game.hits({ x: m.x, y: 1, z: m.z }, game.mountains), game.hits({ x: m.x, y: m.h * 1.3, z: m.z }, game.mountains)];
// A mountain with flat land 1.4 feet out, on the way from the start.
const out14 = (q) => { const k = 1 - (q.r * 1.4) / Math.hypot(q.x, q.z); return [q.x * k, 0, q.z * k]; };
const mm = game.made.mountains.find((q) => { const [x, , z] = out14(q); return game.heightAt(x, z) === 0; });
const car = game.car({ at: out14(mm) });
const slope = game.car({ at: [mm.x * 0.97, 0, mm.z * 0.97] }); // put on a slope, facing away
out.slopeStart = +game.heightAt(slope.position.x, slope.position.z).toFixed(1);
out.carStart = +game.heightAt(car.position.x, car.position.z).toFixed(2);
car.rotation.y = aim(car, mm);
game.drive(car);
let n = 0; game.collect(car, gates, () => { n += 1; });
let prev = 0; out.over = null;
game.onUpdate(() => { const h = game.heightAt(car.position.x, car.position.z); if (h > 1.5 && !out.over) out.over = { prev: +prev.toFixed(2), h: +h.toFixed(2), t: +game.time.toFixed(2) }; prev = h; });
game.play(); game.keys.add('arrowup');
await until(game, 25);
out.carAtFoot = +game.heightAt(car.position.x, car.position.z).toFixed(2); out.carMoved = +(mm.r * 1.4 - Math.hypot(car.position.x - mm.x, car.position.z - mm.z)).toFixed(0);
game.keys.clear(); car.position.copy(gates[0].position); await wait(400); out.gateTaken = n;
`,
  plane: `
const game = new Game({ title: 'T', ground: 'grass', mountains: true });
const plane = game.plane({ at: [0, 30, 0] });
const rings = game.rings({ count: 12 });
out.ringsClear = rings.every((r) => game.heightAt(r.position.x, r.position.z) === 0);
game.fly(plane, { speed: 500 });
game.play();
const t0 = game.time; await until(game, 1.5);
out.kmh = Math.round(Math.hypot(plane.position.x, plane.position.z) / (game.time - t0) * 3.6);
const m = game.made.mountains.find((q) => q.h > 60) || game.made.mountains[0];
plane.position.set(m.x + m.r * 1.2, 12, m.z); plane.userData.fly.yaw = aim(plane, m); plane.userData.fly.pitch = 0;
await until(game, 8);
out.state = game.state; out.text = document.querySelector('.a3d-screen h1, .a3d-screen h2, .a3d-screen')?.textContent.slice(0, 30);
`,
  forgot: `
const game = new Game({ title: 'Forest Explorer', ground: 'grass' });
const p = game.player({ color: 'green' });
game.trees({ count: 30 });
game.onUpdate(() => {});
game.play();
out.controlled = game.controlled === p; out.walks = Boolean(p.userData.walk);
game.keys.add('arrowup'); await until(game, 1.5); out.walked = +(-p.position.z).toFixed(1);
`,
  ownKeys: `
const game = new Game({ title: 'T' });
const plane = game.plane();
game.onUpdate((dt) => { if (game.key('up')) plane.position.z -= 10 * dt; });
game.play();
out.controlled = game.controlled; out.flies = Boolean(plane.userData.fly);
`,
  hills: `
const game = new Game({ title: 'Hill Run', ground: 'grass' });
out.kinds = [game.made.mountains.length, Math.round(Math.max(...game.made.mountains.map((m) => m.h)))];
const g2 = null;
`,
  noRoad: `
const game = new Game({ title: 'T', ground: 'desert canyon' });
out.ground = game.opts.ground; out.made = game.made.mountains.length;
const gates = game.checkpoints({ count: 5 });
out.gateZ = gates.map((g) => Math.round(g.position.z));
game.mountains({ count: 0 }); out.removed = game.made.mountains.length;
`,
};
// What each page must find.
const WANT = {
  hits: (o) => o.farRocks === false && o.onRock.every(Boolean) && o.offRockNotTree === false && o.onBuilding === true && o.overBuilding === false
    && o.point[0] === true && o.point[1] === false && o.vsList === false && o.rockArg === 'number' && o.fired >= 1 && o.got >= 1 && o.state === 'playing',
  rally: (o) => o.ground === 'rock' && o.made === 16 && o.startFlat === 0 && o.afterRoad >= 10 && o.roadUnder === 0 && o.gates === 8 && o.gateOffRoad < 5
    && o.gateNearStart > 50 && o.hitsSlope[0] === true && o.hitsSlope[1] === false && o.carStart === 0 && o.over === null && o.carAtFoot <= 1.5 && o.carMoved > 20 && o.gateTaken === 1,
  plane: (o) => o.ringsClear && o.kmh > 450 && o.kmh < 550 && o.state === 'over' && /^You crashed/.test(o.text),
  forgot: (o) => o.controlled && o.walks && o.walked > 5,
  ownKeys: (o) => o.controlled === null && o.flies === false,
  hills: (o) => o.kinds[0] === 16 && o.kinds[1] <= 110,
  noRoad: (o) => o.ground === 'sand' && o.made === 16 && o.gateZ.join() === '-90,-180,-270,-360,-450' && o.removed === 0,
};
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u.startsWith('/page/')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(head + PAGES[u.slice(6)] + tail); return; }
  const file = path.join(AI, u);
  if (!file.startsWith(AI) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0;
  for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PAGES)) {
    const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/page/${name}`);
    await page.waitForFunction(() => document.title.startsWith('DONE'), null, { timeout: 120000 }).catch(() => errors.push('timed out'));
    const title = await page.title();
    let o = null;
    try { o = JSON.parse(title.slice(5)); } catch {}
    const ok = !errors.length && o && WANT[name](o);
    if (!ok) bad += 1;
    console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(o), errors.length ? 'errors: ' + errors.join(' | ') : '');
    await page.close();
  }
  await browser.close();
  server.close();
  console.log(bad ? `${bad} FAILED` : 'ALL passed');
  process.exitCode = bad ? 1 : 0;
})();

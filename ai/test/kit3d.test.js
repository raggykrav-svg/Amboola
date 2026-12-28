// Amboola's 3D kit (kit3d/): the realistic 3D games Amboola 4.5 makes. Run and the test
// give a program that imports the kit or Three.js the app's own copies, in an import map of
// data: URLs (kit3d/imports.js), so 3D games work offline and in a downloaded file too. And
// the lesson that teaches 4.5 the kit (open/prompt.js) only uses what the kit really has.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readBlock } from '../tools/release.mjs';
import { wants3d, prepare3d, withImports, importMap, fileName, filesFor, ADDONS, THREE_VERSION } from '../kit3d/imports.js';
import { openFixed } from '../open/prompt.js';

const AI = new URL('../', import.meta.url);
const read = (path) => fs.promises.readFile(new URL(path, AI), 'utf8');
const decode = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64').toString('utf8');
const GAME = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Racer</title></head>
<body><script type="module">
import { Game, THREE } from 'amboola3d';
const game = new Game({ title: 'Racer' });
</script></body></html>`;

test('a program needs the kit when it imports the kit or Three.js, and only then', () => {
  assert.ok(wants3d(GAME));
  assert.ok(wants3d('<script type="module">import * as THREE from "three";</script>'));
  assert.ok(wants3d("<script type=\"module\">const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');</script>"));
  assert.ok(wants3d("<script type=\"module\">import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';</script>"));
  assert.ok(!wants3d('<p>A page about three.js and amboola3d, with no imports.</p>'));
  assert.ok(!wants3d("<script type=\"module\">import { x } from './three.js';</script>"));
  assert.ok(!wants3d('<script>const three = 3;</script>'));
});

test('before the files are read, the import map names this site\'s copies', () => {
  const map = importMap(GAME);
  assert.match(map.amboola3d, /kit3d\/amboola3d\.js$/);
  assert.match(map.three, /vendor\/three\/three\.module\.min\.js$/);
  assert.match(map['three/addons/objects/Sky.js'], /vendor\/three\/addons\/objects\/Sky\.js$/);
});

test('once read, each file is in the page as a data: URL, and add-ons import their neighbours by name', async () => {
  assert.ok(await prepare3d(read));
  assert.equal(filesFor(GAME), null, 'nothing more to wait for');
  const { code, tag } = withImports(GAME);
  assert.equal(code, GAME);
  const map = JSON.parse(tag.match(/^<script type="importmap">(.*)<\/script>$/)[1]).imports;
  for (const name of ['amboola3d', 'three', 'three/addons/objects/Sky.js', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/postprocessing/EffectComposer.js', 'three/addons/shaders/CopyShader.js']) {
    assert.match(map[name], new RegExp(`^data:text/javascript;name=${encodeURIComponent(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')};base64,`), name);
  }
  // The kit is the file as it is; an add-on's "./Pass.js" became its full name.
  assert.equal(decode(map.amboola3d), fs.readFileSync(new URL('kit3d/amboola3d.js', AI), 'utf8'));
  const composer = decode(map['three/addons/postprocessing/EffectComposer.js']);
  assert.match(composer, /from 'three\/addons\/postprocessing\/ShaderPass\.js'/);
  assert.match(composer, /from 'three\/addons\/shaders\/CopyShader\.js'/);
  assert.doesNotMatch(composer, /from '\.\.?\//);
  // What it doesn't keep comes from jsDelivr, at the same version as its own copy.
  assert.equal(map['three/addons/'], `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/`);
  assert.match(fs.readFileSync(new URL('vendor/three/three.module.min.js', AI), 'utf8').slice(0, 300), new RegExp(`const t="${THREE_VERSION.split('.')[1]}"`));
  // Nothing in it can end the script early.
  assert.doesNotMatch(tag.slice(1, -9), /<\/script/i);
});

test('every file the kit and the add-ons import is one the app keeps', async () => {
  await prepare3d(read);
  for (const a of ADDONS) assert.ok(fs.existsSync(new URL(`vendor/three/addons/${a}`, AI)), a);
  const map = JSON.parse(withImports(GAME).tag.match(/>(.*)</)[1]).imports;
  const names = new Set(['three', 'amboola3d', ...ADDONS.map((a) => `three/addons/${a}`)]);
  for (const [name, url] of Object.entries(map)) {
    if (!url.startsWith('data:')) continue;
    for (const m of decode(url).matchAll(/\bfrom\s*'([^']+)'/g)) assert.ok(names.has(m[1]), `${name} imports ${m[1]}`);
  }
  assert.ok(fs.existsSync(new URL('vendor/three/LICENSE', AI)), 'Three.js\'s license is kept with it');
});

test('a program with an import map of its own keeps its entries, and gets the rest', async () => {
  await prepare3d(read);
  const own = `<!DOCTYPE html><html><head><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js"}}</script></head>
<body><script type="module">import * as THREE from 'three'; import { Game } from 'amboola3d';</script></body></html>`;
  const { code, tag } = withImports(own);
  assert.equal(tag, '');
  const map = JSON.parse(code.match(/<script type="importmap">(.*?)<\/script>/)[1]).imports;
  assert.equal(map.three, 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js');
  assert.match(map.amboola3d, /^data:/);
  assert.equal(code.match(/importmap/g).length, 1, 'still one import map');
  // One it can't read is left alone.
  assert.equal(withImports(own.replace('{"imports"', '{imports')), null);
  assert.equal(withImports('<p>No 3D here</p>'), null);
});

test('an error in the kit is named by its file, not by a whole data: URL', () => {
  assert.equal(fileName('data:text/javascript;name=amboola3d;base64,AAAA'), 'amboola3d');
  assert.equal(fileName('data:text/javascript;name=three%2Faddons%2Fobjects%2FSky.js;base64,AAAA'), 'three/addons/objects/Sky.js');
  assert.equal(fileName(`data:text/javascript;base64,${'A'.repeat(5000)}`), 'data:text/javascript;base64…');
  assert.equal(fileName('about:srcdoc'), 'about:srcdoc');
});

test('the lesson that teaches 4.5 the kit only uses what the kit has', () => {
  const kit = fs.readFileSync(new URL('kit3d/amboola3d.js', AI), 'utf8');
  const methods = new Set([...kit.matchAll(/^ {2}(\w+)\(/gm)].map((m) => m[1]));
  const lesson = openFixed({ name: 'Sam' }, { model: '4.5', level: 'medium', mode: 'coding' });
  const used = new Set([...lesson.matchAll(/\bgame\.(\w+)\(/g)].map((m) => m[1]));
  assert.ok(used.size >= 15, `the lesson shows the kit (${used.size} functions)`);
  for (const name of used) assert.ok(methods.has(name), `game.${name}() is in the kit`);
  // Its choices are the kit's.
  for (const sky of ['day', 'sunset', 'night', 'cloudy']) assert.match(kit, new RegExp(`\\n  ${sky}: \\{`), sky);
  for (const ground of ['grass', 'sand', 'snow', 'dirt', 'rock', 'city']) assert.match(kit, new RegExp(`\\n  ${ground}: \\{ colors`), ground);
  for (const kind of ['sports', 'suv', 'police']) assert.match(kit, new RegExp(`'${kind}'`), kind);
  // The kit says where it is, for the app's checks.
  assert.match(kit, /window\.amboolaGame = this/);
});

test('each version saves the code that reads the kit, and the kit is saved the first time it is used', () => {
  const { files, lazy } = readBlock(fs.readFileSync(new URL('sw.js', AI), 'utf8'));
  assert.ok(files['kit3d/imports.js'], 'sw.js saves kit3d/imports.js with each version');
  // The big files (Three.js, about 0.7 MB) aren't downloaded by everyone: the app reads them from
  // this site the first time a 3D game runs, and the service worker keeps them (sw.js, LAZY).
  assert.ok(!files['vendor/three/three.module.min.js'] && lazy['vendor/three/three.module.min.js']);
  assert.ok(lazy['kit3d/amboola3d.js']);
});

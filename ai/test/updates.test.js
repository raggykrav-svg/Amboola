import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import CONFIG from '../config.js';
import { ROOT, manifest, readBlock, readVersions } from '../tools/release.mjs';

// Updates (sw.js, versions.json, tools/release.mjs): sw.js must name this version and the
// fingerprint of each file as it is now. When a file changes and sw.js doesn't, people who
// have the app never get the change: their browsers see the same sw.js and keep the saved files.
const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

test('sw.js names every file of the app as it is now (else: npm run release)', () => {
  const now = readBlock(SW);
  const want = manifest();
  const changed = Object.keys({ ...want.files, ...want.lazy, ...now.files, ...now.lazy })
    .filter((f) => (want.files[f] || want.lazy[f]) !== (now.files[f] || now.lazy[f]));
  assert.deepEqual(changed, [], `These files changed since sw.js was written: run npm run release in ai/ (and add a new version first, with npm run release -- --new "…" --note "…", if version ${now.version} is already live).`);
  assert.equal(now.build, want.build);
});

test('versions.json lists each version, newest first, with what is new in it', () => {
  const { versions } = readVersions();
  assert.ok(versions.length > 0);
  assert.equal(readBlock(SW).version, versions[0].version, 'sw.js is the newest version');
  for (const [i, v] of versions.entries()) {
    assert.ok(Number.isInteger(v.version) && v.version > 0, `version ${v.version}`);
    if (i) assert.ok(v.version < versions[i - 1].version, `${v.version} after ${versions[i - 1].version}`);
    assert.match(v.date, /^\d{4}-\d\d-\d\d$/, `version ${v.version}'s date`);
    if (i) assert.ok(v.date <= versions[i - 1].date, `version ${v.version}'s date`);
    assert.ok(typeof v.title === 'string' && v.title.trim(), `version ${v.version}'s title`);
    assert.ok(Array.isArray(v.notes) && v.notes.length && v.notes.every((n) => typeof n === 'string' && n.trim()), `version ${v.version}'s notes`);
    assert.ok(Array.isArray(v.models), `version ${v.version}'s models`);
    for (const m of v.models) assert.ok(m.id && m.name && m.blurb, `a model in version ${v.version}`);
  }
  // The newest version's new models are in the app, with the same names.
  for (const m of versions[0].models) assert.equal(CONFIG.models.find((x) => x.id === m.id)?.name, m.name, m.id);
});

// The files the app loads, found from index.html: its scripts, styles and icons, then each
// module's imports, workers and `new URL('…', import.meta.url)` files.
function loaded() {
  const seen = new Set();
  const todo = ['index.html', 'redirect.html', 'manifest.webmanifest'];
  const refs = (file, text) => {
    if (file.endsWith('.html')) return [...text.matchAll(/\b(?:src|href)="([^"#:${}]+)"/g)].map((m) => m[1]);
    if (file.endsWith('.webmanifest')) return (JSON.parse(text).icons || []).map((i) => i.src);
    if (!/\.m?js$/.test(file)) return [];
    return [
      ...text.matchAll(/\bimport\s+(?:[\w*{}\s,$]+?\s+from\s+)?['"](\.{1,2}\/[^'"]+)['"]/g),
      ...text.matchAll(/\bimport\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g),
      ...text.matchAll(/new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g),
    ].map((m) => m[1]);
  };
  while (todo.length) {
    const file = todo.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const ref of refs(file, text)) {
      const rel = path.posix.normalize(path.posix.join(path.posix.dirname(file), ref.split(/[?#]/)[0]));
      if (!rel.startsWith('..') && fs.existsSync(path.join(ROOT, rel)) && fs.statSync(path.join(ROOT, rel)).isFile()) todo.push(rel);
    }
  }
  return seen;
}

test('every file the app loads is saved with the version, or the first time it is used', () => {
  const { files, lazy } = readBlock(SW);
  const missing = [...loaded()].filter((f) => f !== 'sw.js' && !files[f] && !lazy[f]);
  assert.deepEqual(missing, [], 'Add these to FILE_RULES in tools/release.mjs (and git add them), then run npm run release.');
  for (const f of ['app.js', 'updates.js', 'open/worker.js', 'own/worker.js', 'kit3d/imports.js', 'facts/general.txt', 'versions.json']) assert.ok(files[f], f);
  assert.ok(Object.keys(lazy).some((f) => f.endsWith('.wasm')), 'the engines, when first used');
  for (const f of ['kit3d/amboola3d.js', 'vendor/three/three.module.min.js']) assert.ok(lazy[f], `${f}, when a 3D game first runs`);
  for (const f of ['server.js', 'sw.js', 'README.md', 'package.json']) assert.equal(files[f], undefined, f);
  assert.ok(!Object.keys(files).some((f) => f.startsWith('test/') || f.startsWith('own/models/') || f.startsWith('own/train/') || f.startsWith('tools/')));
});

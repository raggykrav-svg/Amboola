#!/usr/bin/env node
// Makes a version of Amboola AI for its updates (sw.js). It writes into sw.js the version's
// number (the newest in versions.json), a fingerprint of each of the app's files (the start of
// its SHA-256) and a build id made from them. The browser then sees that sw.js changed, and
// the new worker saves the new files for Update.
//
//   npm run release
//     After changing the app's files: writes their fingerprints into sw.js. When the number
//     stays the same, people who have that version get the changes as a fix, the next time
//     they open the app, without an update.
//   npm run release -- --new "Title" --note "What's new" [--note "…"] [--model 4.6]
//     Adds the next version to versions.json first, with today's date (and, for a model,
//     its name and blurb from config.js), then writes sw.js. People get it with Update.
//
// npm test checks that sw.js matches the files (test/updates.test.js).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SW = path.join(ROOT, 'sw.js');
const VERSIONS = path.join(ROOT, 'versions.json');
const START = '// ---- Written by `npm run release` (tools/release.mjs): don\'t change it by hand. ----';
const END = '// ---- End of what `npm run release` writes. ----';

// The app's files that the browser loads, as paths in ai/: saved with each version (FILES), or
// the first time they're used (LAZY: the engines for 2.1, 4.4 and 4.5, and the 3D kit and
// Three.js, about 0.9 MB, which only 3D games need). Not the server's, the tests', the training's
// or the docs', and not Amboola 1.3 and 1.5's model files, which own/own.js keeps itself.
const FILE_RULES = [
  /^(index|redirect)\.html$/, /^manifest\.webmanifest$/, /^app\.css$/, /^versions\.json$/,
  /^(?!server\.js$|sw\.js$)[\w-]+\.js$/,
  /^icons\/[\w-]+\.png$/, /^facts\/[\w-]+\.(js|txt)$/, /^open\/[\w-]+\.js$/, /^kit3d\/imports\.js$/, /^own\/(kit\/)?[\w-]+\.js$/,
  // Amboola Bot (./?bot): its manifest, code, styles, the bots' faces and the Add a bot pictures.
  /^bot\.webmanifest$/, /^bots\/[\w-]+\.(js|css)$/, /^bots\/faces\/[\w-]+\.webp$/, /^bots\/add(-face)?\.webp$/,
];
// Saved the first time they're used: the bots' pictures in the room, its icons and the sign-in picture.
const LAZY_RULES = [/^vendor\/(onnxruntime|transformers|acorn)\/[\w.-]+\.(mjs|wasm)$/, /^kit3d\/amboola3d\.js$/, /^vendor\/three\/[\w/.-]+\.js$/,
  /^bots\/sprites\/[\w-]+\.webp$/, /^bots\/icons\/[\w-]+\.png$/, /^bots\/group\.webp$/];

export const fingerprint = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 16);

// The files in git (with the new ones added), or every file when there's no git.
function candidates() {
  try {
    return execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
  } catch {
    const out = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const rel = dir ? `${dir}/${e.name}` : e.name;
        if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) walk(rel); } else out.push(rel);
      }
    };
    walk('');
    return out;
  }
}

// This version's files and their fingerprints: { files, lazy, build }.
export function manifest() {
  const files = {};
  const lazy = {};
  for (const rel of candidates().sort()) {
    const into = FILE_RULES.some((r) => r.test(rel)) ? files : LAZY_RULES.some((r) => r.test(rel)) ? lazy : null;
    if (!into || !fs.existsSync(path.join(ROOT, rel))) continue;
    const bytes = fs.readFileSync(path.join(ROOT, rel));
    // GitHub Pages runs Jekyll, which rewrites a file that starts with front matter.
    if (into === files && bytes.subarray(0, 4).toString() === '---\n') throw new Error(`${rel} starts with "---", so GitHub Pages would change it`);
    into[rel] = fingerprint(bytes);
  }
  const build = fingerprint(JSON.stringify([files, lazy])).slice(0, 10);
  return { files, lazy, build };
}

const object = (name, map) => (Object.keys(map).length
  ? `const ${name} = {\n${Object.entries(map).map(([k, v]) => `  '${k}': '${v}',`).join('\n')}\n};` : `const ${name} = {};`);
export const block = ({ version, build, files, lazy }) => [
  START, `const VERSION = ${version};`, `const BUILD = '${build}';`, object('FILES', files), object('LAZY', lazy), END,
].join('\n');

// What sw.js says now: { version, build, files, lazy }.
export function readBlock(source) {
  const start = source.indexOf(START);
  const end = source.indexOf(END);
  if (start < 0 || end < start) throw new Error('sw.js has no part written by npm run release');
  const text = source.slice(start, end);
  const map = (name) => {
    const body = new RegExp(`const ${name} = \\{([^}]*)\\};`).exec(text)?.[1] || '';
    return Object.fromEntries([...body.matchAll(/'([^']+)': '([0-9a-f]+)'/g)].map((m) => [m[1], m[2]]));
  };
  return { version: Number(/const VERSION = (\d+);/.exec(text)?.[1]), build: /const BUILD = '(\w*)';/.exec(text)?.[1], files: map('FILES'), lazy: map('LAZY') };
}
export function writeBlock(source, made) {
  const start = source.indexOf(START);
  const end = source.indexOf(END) + END.length;
  if (start < 0 || end < start) throw new Error('sw.js has no part written by npm run release');
  return source.slice(0, start) + block(made) + source.slice(end);
}

export const readVersions = () => JSON.parse(fs.readFileSync(VERSIONS, 'utf8'));
const today = () => new Date().toISOString().slice(0, 10);

async function main(args) {
  const opt = { notes: [], models: [] };
  for (let i = 0; i < args.length; i += 1) {
    const [flag, value] = [args[i], args[i + 1]];
    if (flag === '--new') { opt.title = value; i += 1; } else if (flag === '--note') { opt.notes.push(value); i += 1; } else if (flag === '--model') { opt.models.push(value); i += 1; } else throw new Error(`What is ${flag}? See the top of tools/release.mjs.`);
  }
  const data = readVersions();
  if (opt.title) {
    if (!opt.notes.length) throw new Error('A new version needs at least one --note: what\'s new in it.');
    const { default: config } = await import(pathToFileURL(path.join(ROOT, 'config.js')).href);
    const models = opt.models.map((id) => {
      const m = config.models.find((x) => x.id === id);
      if (!m) throw new Error(`config.js has no model ${id}`);
      return { id: m.id, name: m.name, blurb: m.blurb };
    });
    data.versions.unshift({ version: (data.versions[0]?.version || 0) + 1, date: today(), title: opt.title, models, notes: opt.notes });
    fs.writeFileSync(VERSIONS, `${JSON.stringify(data, null, 2)}\n`);
  }
  const version = data.versions[0].version;
  const source = fs.readFileSync(SW, 'utf8');
  const was = readBlock(source);
  const made = { version, ...manifest() };
  fs.writeFileSync(SW, writeBlock(source, made));
  const size = (map) => Object.keys(map).reduce((n, f) => n + fs.statSync(path.join(ROOT, f)).size, 0);
  const mb = (n) => `${(n / 1e6).toFixed(1)} MB`;
  console.log(`Version ${version} (build ${made.build}): ${Object.keys(made.files).length} files (${mb(size(made.files))}), and ${Object.keys(made.lazy).length} saved when first used (${mb(size(made.lazy))}).`);
  const changed = Object.keys({ ...made.files, ...made.lazy }).filter((f) => (was.files[f] || was.lazy[f]) !== (made.files[f] || made.lazy[f]));
  const gone = Object.keys({ ...was.files, ...was.lazy }).filter((f) => !made.files[f] && !made.lazy[f]);
  if (!changed.length && !gone.length && was.version === version) { console.log('Nothing changed.'); return; }
  console.log(`Changed: ${[...changed, ...gone.map((f) => `${f} (gone)`)].join(', ') || 'only the number'}.`);
  if (was.version === version && !opt.title) {
    console.log(`It's still version ${version}: people who have it get this as a fix, the next time they open the app. For an update with what's new, run: npm run release -- --new "Title" --note "What's new"`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
}

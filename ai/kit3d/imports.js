// Gives a program that uses Amboola's 3D kit (amboola3d.js) or Three.js the app's own
// copies of them. Run and the test play a program in a sealed frame with a blank origin of
// its own, which can't load files from the app's site the usual way, so the files go into
// the page itself: an import map names each one as a data: URL (about 1 MB in all, read
// from this site once and then kept, and saved for offline use by sw.js). So 3D games run
// offline too, and a downloaded game is one file that works anywhere. Add-ons the app has no
// copy of come from jsDelivr, at the same version (only with internet).

const BASE = new URL('../', import.meta.url);
export const THREE_VERSION = '0.169.0';
// The Three.js add-ons the app keeps (vendor/three/addons/): the ones the kit uses, and a
// few that programs often import themselves.
export const ADDONS = [
  'objects/Sky.js', 'geometries/RoundedBoxGeometry.js', 'controls/OrbitControls.js', 'controls/PointerLockControls.js',
  'environments/RoomEnvironment.js', 'math/ImprovedNoise.js', 'utils/BufferGeometryUtils.js',
  'postprocessing/EffectComposer.js', 'postprocessing/Pass.js', 'postprocessing/RenderPass.js', 'postprocessing/ShaderPass.js',
  'postprocessing/MaskPass.js', 'postprocessing/OutputPass.js', 'postprocessing/UnrealBloomPass.js',
  'shaders/CopyShader.js', 'shaders/LuminosityHighPassShader.js', 'shaders/OutputShader.js',
];
const FILES = {
  three: 'vendor/three/three.module.min.js',
  amboola3d: 'kit3d/amboola3d.js',
  ...Object.fromEntries(ADDONS.map((a) => [`three/addons/${a}`, `vendor/three/addons/${a}`])),
};
const CDN_ADDONS = `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/`;

// The names a program imports: import … from 'x', import 'x', import('x').
const IMPORTS = /\bimport\s*(?:[\w*{}\s,$]+?\s*from\s*)?\(?\s*(['"])([^'"\n]+)\1/g;
const specifiers = (code) => [...String(code).matchAll(IMPORTS)].map((m) => m[2]);
// 'three/examples/jsm/x' is the older name of 'three/addons/x'.
const canonical = (s) => s.replace(/^three\/examples\/jsm\//, 'three/addons/');
const ours = (s) => s === 'three' || s === 'amboola3d' || /^three\/(addons|examples\/jsm)\//.test(s);

// True when a program needs the 3D kit or Three.js from the app.
export const wants3d = (code) => /\bimport\b/.test(String(code)) && specifiers(code).some(ours);

// Each file as a data: URL, and the names it imports itself: name → { url, deps }.
let files = null;
let preparing = null;
// Base64 of a text's UTF-8 bytes.
function base64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
// An add-on's imports of its neighbours ('./Pass.js', '../shaders/CopyShader.js') become
// 'three/addons/…' names, because a data: URL has no folder to look next to.
function pack(name, text) {
  const deps = new Set();
  const out = String(text).replace(/(\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"\n]+)\2/g, (all, lead, q, spec) => {
    let s = spec;
    if (/^\.\.?\//.test(spec) && name.startsWith('three/addons/')) s = new URL(spec, `https://x/${name}`).pathname.slice(1);
    s = canonical(s);
    if (ours(s)) deps.add(s);
    return `${lead}${q}${s}${q}`;
  });
  // The name in the URL says where an error happened (the probe and cleanErrors read it).
  return { url: `data:text/javascript;name=${encodeURIComponent(name)};base64,${base64(out)}`, deps: [...deps] };
}

// Reads the files from this site, once. Resolves to true when they're ready, false when they
// couldn't be read (then the import map points to this site's copies, which work online).
// read(path): a file's text (the tests read them from the disk).
let failedAt = -Infinity;
const fromSite = async (path) => {
  const res = await fetch(new URL(path, BASE));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.text();
};
export function prepare3d(read = fromSite) {
  if (files) return Promise.resolve(true);
  preparing ||= Promise.all(Object.entries(FILES).map(async ([name, path]) => [name, pack(name, await read(path))])).then((list) => { files = Object.fromEntries(list); return true; },
    () => { preparing = null; failedAt = Date.now(); return false; });
  return preparing;
}
// What to wait for before a program that needs the files runs: a promise, or null when it
// needs none, they're ready, or they couldn't be read a moment ago (then it runs without).
export const filesFor = (code) => (!files && wants3d(code) && Date.now() - failedAt > 30000 ? prepare3d() : null);

// The import map for a program: what it imports from the kit and Three.js, and what those
// import in turn. With the files not read yet, it names this site's copies.
export function importMap(code) {
  const map = {};
  const want = specifiers(code).filter(ours);
  const seen = new Set();
  const add = (key, name) => {
    if (!FILES[name]) return;
    map[key] = files ? files[name].url : new URL(FILES[name], BASE).href;
    if (seen.has(name)) return;
    seen.add(name);
    for (const dep of files ? files[name].deps : name === 'amboola3d' ? kitDeps() : ['three']) add(dep, dep);
  };
  for (const s of want) add(s, canonical(s));
  if (Object.keys(map).length) {
    add('three', 'three');
    map['three/addons/'] = CDN_ADDONS; // add-ons the app has no copy of
  }
  return map;
}
// What the kit imports, before its file is read.
const kitDeps = () => ['three', 'three/addons/objects/Sky.js', 'three/addons/geometries/RoundedBoxGeometry.js',
  'three/addons/postprocessing/EffectComposer.js', 'three/addons/postprocessing/RenderPass.js', 'three/addons/postprocessing/UnrealBloomPass.js',
  'three/addons/postprocessing/OutputPass.js', 'three/addons/postprocessing/Pass.js', 'three/addons/postprocessing/ShaderPass.js',
  'three/addons/postprocessing/MaskPass.js', 'three/addons/shaders/CopyShader.js', 'three/addons/shaders/LuminosityHighPassShader.js',
  'three/addons/shaders/OutputShader.js'];

const MAP_TAG = /<script\b[^>]*\btype\s*=\s*["']?importmap["']?[^>]*>([\s\S]*?)<\/script\s*>/i;
// What a program needs to find the kit and Three.js: { code, tag }, where tag is an import
// map to put in at the top of the page (before any of its scripts), or '' when the import map
// went into the program's own one (a page can have only one; the program's own entries stay
// as they are). null when it needs neither, or its own import map can't be read.
export function withImports(code) {
  const map = wants3d(code) ? importMap(code) : null;
  if (!map) return null;
  const own = String(code).match(MAP_TAG);
  const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
  if (!own) return { code, tag: `<script type="importmap">${json({ imports: map })}</script>` };
  let theirs;
  try { theirs = JSON.parse(own[1]); } catch { return null; }
  const merged = json({ ...theirs, imports: { ...map, ...(theirs.imports || {}) } });
  return { code: code.replace(own[0], () => own[0].replace(own[1], () => merged)), tag: '' };
}

// A short name for a file an error happened in: a data: URL from importMap by its name.
export const fileName = (file) => String(file || '').replace(/^data:[^,]*?;name=([^;,]+)[\s\S]*$/, (all, n) => decodeURIComponent(n)).replace(/^(data:[^,]{0,40})[\s\S]*$/, '$1…');

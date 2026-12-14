// Builds kernel.c into kernel.js, which holds the WebAssembly as text so the app can
// load it with its other files and keep it offline. Needs clang with WebAssembly:
//   node own/build-kernel.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const wasm = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'amboola-kernel-')), 'kernel.wasm');
execFileSync('clang', ['--target=wasm32', '-O3', '-msimd128', '-nostdlib', '-Wl,--no-entry', '-Wl,--import-memory', '-Wl,--strip-all',
  '-o', wasm, path.join(here, 'kernel.c')], { stdio: 'inherit' });
const bytes = fs.readFileSync(wasm);
if (!WebAssembly.validate(bytes)) throw new Error('clang made WebAssembly that does not check out');
fs.writeFileSync(path.join(here, 'kernel.js'), `// Built from kernel.c by build-kernel.mjs: change kernel.c and build it again, not this.
export const KERNEL = '${bytes.toString('base64')}';
`);
console.log(`kernel.js: ${bytes.length} bytes of WebAssembly`);

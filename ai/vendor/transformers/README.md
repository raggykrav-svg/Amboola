# Transformers.js, for Amboola 2.1 and 4.4

Amboola 2.1 and 4.4 (built on Qwen3.5) run right in the browser with Transformers.js and
its engine, ONNX Runtime Web. The engine files here are copied unchanged from npm, so they
are served by this site and kept for offline use:

| File | From | License |
| --- | --- | --- |
| `ort-wasm-simd-threaded.asyncify.mjs` and `.wasm` | `onnxruntime-web` 1.31.0-dev.20260914-8d85527a0, `dist/` (the WebGPU build Transformers.js 4.3.2 uses) | MIT (`LICENSE-onnxruntime.txt`) |

Transformers.js itself (`@huggingface/transformers` 4.3.2, `dist/transformers.min.js`,
Apache-2.0, `LICENSE-transformers.txt`) is loaded from jsDelivr at that exact version
(`TRANSFORMERS_URL` in `open/worker.js` and `sw.js`), and `sw.js` keeps a copy for offline
use. It isn't kept in this repository because GitHub's secret scanning mistakes something in
it for a Mistral AI API key (there are no keys in it: it's the library's own code).

On devices without WebGPU, `open/worker.js` hands Transformers.js the processor build of
the same engine from `../onnxruntime/` instead (see its README).

To update: install a newer `@huggingface/transformers` with npm, copy the engine files
from `onnxruntime-web/dist/` (here and in `../onnxruntime/`), and change the version in
`TRANSFORMERS_URL` in both files.

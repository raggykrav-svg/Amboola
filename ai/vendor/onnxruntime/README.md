# ONNX Runtime Web, the processor build, for Amboola 2.1 and 4.4

On a device without a graphics chip the browser can use (WebGPU), Amboola 2.1 and 4.4
run on the processor with these files instead of the engine inside `../transformers/`:
that one is built for WebGPU and leaves out an operation the models need on the
processor (`GatherBlockQuantized`). They are copied unchanged from npm, the same
version Transformers.js 4.3.2 uses:

| File | From | License |
| --- | --- | --- |
| `ort.wasm.min.mjs`, `ort-wasm-simd-threaded.mjs` and `.wasm` | `onnxruntime-web` 1.31.0-dev.20260914-8d85527a0, `dist/` | MIT (`LICENSE.txt`) |

Only devices without WebGPU download them (about 14 MB, once).

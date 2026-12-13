// Amboola 2.1 and 4.4 at work, in a background thread so the page never freezes.
// They are free open models (Qwen3.5, by Alibaba's Qwen team) that Amboola runs right
// on the device with Transformers.js: on the graphics chip (WebGPU) when the device
// has one the browser can use, else on the processor (WebAssembly). The model files
// come from Hugging Face the first time and then stay on the device, in the browser's
// Cache Storage ("transformers-cache"), so after that no internet is needed.
//
// The engine under Transformers.js is ONNX Runtime Web. Its build inside
// transformers.min.js is made for WebGPU and leaves out an operation these models need
// on the processor, so without WebGPU (or with ?cpu, after WebGPU failed) the worker
// hands Transformers.js the processor build from vendor/onnxruntime/ instead.
//
// Messages in: load {model, repo}, ask {job, model, messages, maxTokens, think, sampling},
// stop {job}, forget {model}. Messages out: device, progress, ready, thinking, text, done,
// error, and gpu-failed {model} (the page then starts a new worker with ?cpu).

const VENDOR = new URL('../vendor/', import.meta.url);
// Transformers.js itself comes from jsDelivr, pinned to this exact version (GitHub's secret
// scanning mistakes something in the file for an API key, so it isn't kept in the
// repository). sw.js keeps a copy for offline use. Keep the version in step with sw.js
// and with the engine files in vendor/.
export const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
const CPU_ONLY = new URL(self.location.href).searchParams.has('cpu');

const models = new Map(); // model id → Promise<{ tok, model, device, dtype }>
const queue = []; // asks wait here: one answer is written at a time
let busy = false;
const stops = new Map(); // job → InterruptableStoppingCriteria

// Which way this device runs a model: the graphics chip when it can, 16-bit numbers
// when the chip supports them (smaller and faster), else the processor.
let howPromise = null;
function how() {
  howPromise ||= (async () => {
    if (!CPU_ONLY) {
      try {
        const adapter = await navigator.gpu?.requestAdapter();
        if (adapter) return { device: 'webgpu', dtype: adapter.features.has('shader-f16') ? 'q4f16' : 'q4' };
      } catch { /* no WebGPU here */ }
    }
    return { device: 'wasm', dtype: 'q4' };
  })();
  return howPromise;
}

// Transformers.js, with the engine build for this device.
let toolsPromise = null;
function tools() {
  toolsPromise ||= (async () => {
    const way = await how();
    if (way.device !== 'webgpu') {
      const ort = await import(new URL('onnxruntime/ort.wasm.min.mjs', VENDOR).href);
      ort.env.wasm.wasmPaths = {
        mjs: new URL('onnxruntime/ort-wasm-simd-threaded.mjs', VENDOR).href,
        wasm: new URL('onnxruntime/ort-wasm-simd-threaded.wasm', VENDOR).href,
      };
      globalThis[Symbol.for('onnxruntime')] = ort; // Transformers.js uses this engine when it's set
    }
    const t = await import(TRANSFORMERS_URL);
    t.env.allowLocalModels = false; // models come from Hugging Face, not from this site
    t.env.useBrowserCache = true;
    if (way.device === 'webgpu') {
      t.env.backends.onnx.wasm.wasmPaths = {
        mjs: new URL('transformers/ort-wasm-simd-threaded.asyncify.mjs', VENDOR).href,
        wasm: new URL('transformers/ort-wasm-simd-threaded.asyncify.wasm', VENDOR).href,
      };
    }
    return t;
  })();
  return toolsPromise;
}

// With the processor build, Transformers.js knows no device names, so 'auto' lets the
// engine use what it has: the processor.
const deviceOption = (way) => (way.device === 'webgpu' ? 'webgpu' : 'auto');

function load(id, repo) {
  if (!models.has(id)) {
    const p = (async () => {
      const files = {};
      const progress_callback = (e) => {
        if (e.status !== 'progress' || !e.file || !e.total) return;
        files[e.file] = [e.loaded || 0, e.total];
        const parts = Object.values(files);
        postMessage({ type: 'progress', model: id, loaded: parts.reduce((n, f) => n + f[0], 0), total: parts.reduce((n, f) => n + f[1], 0) });
      };
      const way = await how();
      postMessage({ type: 'device', model: id, ...way });
      const { AutoTokenizer, AutoModelForCausalLM } = await tools();
      const tok = await AutoTokenizer.from_pretrained(repo, { progress_callback });
      try {
        const model = await AutoModelForCausalLM.from_pretrained(repo, { dtype: way.dtype, device: deviceOption(way), progress_callback });
        return { tok, model, ...way };
      } catch (e) {
        if (way.device !== 'webgpu') throw e;
        // The graphics chip couldn't take it (not enough memory, say): the processor can,
        // with the processor build of the engine, in a new worker.
        console.warn(`Amboola ${id}: WebGPU didn't work, so it runs on the processor.`, e);
        postMessage({ type: 'gpu-failed', model: id, message: String(e?.message || e) });
        return new Promise(() => {}); // this worker is about to be replaced
      }
    })();
    models.set(id, p);
    p.then((m) => postMessage({ type: 'ready', model: id, info: { device: m.device, dtype: m.dtype } }),
      (e) => { models.delete(id); postMessage({ type: 'error', model: id, message: String(e?.message || e) }); });
  }
  return models.get(id);
}

// Writes with the model: calls onText with each new piece of text. inputs are the
// tokenizer's { input_ids, attention_mask }. Returns the new token ids and how many.
async function write(m, inputs, maxTokens, sampling, stops, onText) {
  const { TextStreamer } = await tools();
  const streamer = new TextStreamer(m.tok, { skip_prompt: true, skip_special_tokens: false, callback_function: onText });
  const out = await m.model.generate({
    ...inputs,
    max_new_tokens: maxTokens,
    do_sample: sampling.temperature > 0,
    temperature: sampling.temperature || 1,
    top_p: sampling.top_p ?? 0.8,
    top_k: sampling.top_k ?? 20,
    repetition_penalty: sampling.repetition_penalty ?? 1.05,
    streamer,
    stopping_criteria: stops,
  });
  const fresh = out.slice(null, [inputs.input_ids.dims[1], null]);
  return { fresh, count: fresh.dims[1] };
}

const END = /<\|im_end\|>|<\|endoftext\|>/g;

// One answer. With think > 0 the model first thinks (Qwen3.5's thinking mode) for at
// most that many tokens, which the person doesn't see, then answers.
async function answer({ job, model: id, repo, messages, maxTokens = 1024, think = 0, sampling = {}, thinkSampling = sampling }) {
  const m = await load(id, repo);
  if (m.device !== 'webgpu') think = 0; // on the processor, thinking would take minutes
  const { InterruptableStoppingCriteria } = await tools();
  const stop = new InterruptableStoppingCriteria(); // the Stop button
  stops.set(job, stop);
  const started = performance.now();
  let tokens = 0;
  const done = (extra) => postMessage({ type: 'done', job, tokens, ms: performance.now() - started, device: m.device, ...extra });
  try {
    const { tok } = m;
    let inputs = tok.apply_chat_template(messages, { add_generation_prompt: true, return_dict: true, enable_thinking: think > 0 });
    if (think > 0) {
      // Thinking ends at </think>, or when its room runs out.
      const thought = new InterruptableStoppingCriteria();
      let text = '';
      const t = await write(m, inputs, think, sampling.think || thinkSampling, [stop, thought], (piece) => {
        text += piece;
        if (text.includes('</think>')) thought.interrupt();
        postMessage({ type: 'thinking', job, chars: text.length });
      });
      tokens += t.count;
      if (stop.interrupted) { done({ text: '', stopped: true }); return; }
      const end = text.indexOf('</think>');
      const kept = (end >= 0 ? text.slice(0, end) : text).replace(END, '').trimEnd();
      const prompt = tok.decode(inputs.input_ids[0], { skip_special_tokens: false });
      inputs = tok(`${prompt}${kept}\n</think>\n\n`, { add_special_tokens: false });
    }
    let text = '';
    const a = await write(m, inputs, maxTokens, sampling, [stop], (piece) => {
      const clean = piece.replace(END, '');
      if (!clean) return;
      text += clean;
      postMessage({ type: 'text', job, text: clean });
    });
    tokens += a.count;
    const n = a.fresh.dims[1];
    const last = n ? Number(a.fresh[0].data[n - 1]) : -1;
    const ended = [].concat(m.model.generation_config?.eos_token_id ?? tok.eos_token_id).map(Number).includes(last);
    done({ text, cut: n >= maxTokens && !ended, stopped: stop.interrupted });
  } finally {
    stops.delete(job);
  }
}

async function next() {
  if (busy) return;
  const msg = queue.shift();
  if (!msg) return;
  busy = true;
  try {
    await answer(msg);
  } catch (e) {
    postMessage({ type: 'error', job: msg.job, message: String(e?.message || e) });
  } finally {
    busy = false;
    next();
  }
}

self.onmessage = async (e) => {
  const msg = e.data || {};
  if (msg.type === 'load') {
    load(msg.model, msg.repo).catch(() => {});
  } else if (msg.type === 'ask') {
    queue.push(msg);
    next();
  } else if (msg.type === 'stop') {
    const waiting = queue.findIndex((q) => q.job === msg.job);
    if (waiting >= 0) {
      queue.splice(waiting, 1);
      postMessage({ type: 'done', job: msg.job, text: '', tokens: 0, ms: 0, stopped: true });
    } else stops.get(msg.job)?.interrupt();
  } else if (msg.type === 'forget') {
    const m = models.get(msg.model);
    models.delete(msg.model);
    try { (await m)?.model?.dispose?.(); } catch { /* already gone */ }
  }
};

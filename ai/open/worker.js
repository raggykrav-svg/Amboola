// Amboola 2.1, 4.4 and 4.5 at work, in a background thread so the page never freezes.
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
// It reads the start of its instructions once and keeps what it read (a prefix cache), so
// each question only needs its new words read: reading is the slow part on every device.
// It measures how fast it reads and writes here, and on Fast and Medium (limitMs) it
// ends its answer in time, at the end of a sentence (../timed.js).
//
// When an answer starts writing what it already wrote, over and over (or one line that never
// ends), it goes back to where that started and writes on from there differently, or ends
// there when that's in the words after a finished program. A program's test block that runs on is closed after
// its first lines, and an answer that ends after its test steps gets its program's block
// opened, so it goes on to the program (answerGuard in ./repeats.js).
//
// Amboola 4.5 (gpu: true in its messages) runs only on the graphics chip: on the processor
// the browser runs out of memory for it, so there it says it needs one instead of trying.
// It's big (about 3 GB), so it's never on the chip together with another model: getting it
// ready lets go of the others (once they're not answering), and getting another ready lets
// go of it.
//
// Messages in: load {model, repo, gpu}, warm {model, repo, prefix, gpu}, ask {job, model,
// messages, prefix, limitMs, maxTokens, think, sampling, start, gpu}, stop {job}, forget {model}.
// Messages out: device, progress, ready, speed {model, read, write}, thinking, text, rewind
// {job, text} (the answer so far is now just text: it went back, or the guard changed its
// end), done, error, gone {model} (let go of, to make room), and gpu-failed {model} (the page
// then starts a new worker with ?cpu).

import { onClock, endTimed, mix } from '../timed.js';
import { threadsFor } from './threads.js';
import { answerGuard, openFence } from './repeats.js';

const VENDOR = new URL('../vendor/', import.meta.url);
// Transformers.js itself comes from jsDelivr, pinned to this exact version (GitHub's secret
// scanning mistakes something in the file for an API key, so it isn't kept in the
// repository). sw.js keeps a copy for offline use. Keep the version in step with sw.js
// and with the engine files in vendor/.
export const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
const CPU_ONLY = new URL(self.location.href).searchParams.has('cpu');

const models = new Map(); // model id → Promise<{ tok, model, device, dtype }>
const gpuOnly = new Set(); // models that run only on the graphics chip (4.5)
let working = null; // the model reading or writing now (one at a time)
const queue = []; // asks wait here: one answer is written at a time
let busy = false;
const stops = new Map(); // job → InterruptableStoppingCriteria
// What each model read of its instructions, kept: model id → Map(text → { ids, n, cache }),
// newest last. A few, because Coding mode and the voice assistant start differently.
const prefixes = new Map();
const MAX_PREFIXES = 3;
const noPrefix = new Set(); // models where reading with a kept start failed once: not again
// How fast each model reads and writes here: model id → { read, write } in ms a token.
const speeds = new Map();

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
      // Several cores when the page is cross-origin isolated (threads.js).
      ort.env.wasm.numThreads = threadsFor(navigator.hardwareConcurrency, self.crossOriginIsolated === true);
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

// What Amboola says when it can't run a model that needs the graphics chip here.
const NO_GPU = (id) => `Amboola ${id} needs a graphics chip that this browser can use (WebGPU), and it can't use one here. Amboola 4.4 works on this device, or try Chrome or Edge on a computer.`;
const GPU_TOO_SMALL = (id) => `Amboola ${id} couldn't start on this device's graphics chip: it may not have enough memory for it (it needs about 3 GB). Amboola 4.4 works here.`;

// Lets go of a model: its weights on the chip, and what it read and measured.
async function forget(id) {
  const m = models.get(id);
  models.delete(id);
  prefixes.delete(id);
  speeds.delete(id);
  try { (await m?.catch(() => null))?.model?.dispose?.(); } catch { /* already gone */ }
}
// Room on the chip for `id`: a model that needs the graphics chip is never kept there with
// another one. A model that's answering now is let go of later (when id answers).
function makeRoom(id) {
  for (const other of [...models.keys()]) {
    if (other === id || other === working || !(gpuOnly.has(id) || gpuOnly.has(other))) continue;
    forget(other);
    postMessage({ type: 'gone', model: other });
  }
}

function load(id, repo) {
  if (!models.has(id)) makeRoom(id);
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
      if (gpuOnly.has(id) && way.device !== 'webgpu') throw new Error(NO_GPU(id)); // before any download
      postMessage({ type: 'device', model: id, ...way });
      const { AutoTokenizer, AutoModelForCausalLM } = await tools();
      const tok = await AutoTokenizer.from_pretrained(repo, { progress_callback });
      try {
        const model = await AutoModelForCausalLM.from_pretrained(repo, { dtype: way.dtype, device: deviceOption(way), progress_callback });
        // When it reads more than one new token after a kept start, Transformers.js sets
        // pixel_values to null, and a null still counts as a picture to look at: leave it out.
        const prepare = model.prepare_inputs_for_generation?.bind(model);
        if (prepare) {
          model.prepare_inputs_for_generation = (...args) => {
            const inputs = prepare(...args);
            if (inputs && inputs.pixel_values == null) delete inputs.pixel_values;
            return inputs;
          };
        }
        return { tok, model, ...way };
      } catch (e) {
        if (way.device !== 'webgpu') throw e;
        if (gpuOnly.has(id)) throw new Error(GPU_TOO_SMALL(id)); // the processor can't take it either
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

// Writes with the model: calls onText with each new piece of text, and onToken after
// each new token. inputs are the tokenizer's { input_ids, attention_mask }; past, when
// given, is what the model already read of their start (a prefix cache's tensors); rules,
// more rules for its choices (logits processors, like noRepeats). Returns the new token
// ids and how many.
async function write(m, inputs, maxTokens, sampling, stops, onText, { past = null, onToken = null, rules = null } = {}) {
  const { TextStreamer, DynamicCache } = await tools();
  const streamer = new TextStreamer(m.tok, { skip_prompt: true, skip_special_tokens: false, callback_function: onText, token_callback_function: onToken });
  // A new cache object each time: generate() changes the one it gets, and kept tensors
  // must stay as they are for the next question.
  const cache = past ? new DynamicCache({ ...past }) : null;
  try {
    const out = await m.model.generate({
      ...inputs,
      ...(cache ? { past_key_values: cache } : {}),
      max_new_tokens: maxTokens,
      do_sample: sampling.temperature > 0,
      temperature: sampling.temperature || 1,
      top_p: sampling.top_p ?? 0.8,
      top_k: sampling.top_k ?? 20,
      repetition_penalty: sampling.repetition_penalty ?? 1.05,
      streamer,
      stopping_criteria: stops,
      ...(rules ? { logits_processor: rules } : {}),
    });
    const fresh = out.slice(null, [inputs.input_ids.dims[1], null]);
    return { fresh, count: fresh.dims[1] };
  } finally {
    await cache?.dispose(); // the graphics chip's copy of what it read this time
  }
}

// Reads `text` (the start of the instructions) once and keeps what the model made of it.
// On the graphics chip the kept tensors are copied to memory, because generate() frees
// the chip's tensors it gets; they go back to the chip with each question.
async function readPrefix(m, id, text) {
  if (!prefixes.has(id)) prefixes.set(id, new Map());
  const kept = prefixes.get(id);
  if (kept.has(text)) {
    const hit = kept.get(text);
    kept.delete(text);
    kept.set(text, hit); // newest last
    return hit;
  }
  const inputs = m.tok(text, { add_special_tokens: false });
  const n = inputs.input_ids.dims[1];
  const started = performance.now();
  const out = await m.model.generate({ ...inputs, max_new_tokens: 1, do_sample: false, return_dict_in_generate: true });
  const ms = performance.now() - started;
  const cache = {};
  for (const [name, t] of Object.entries(out.past_key_values)) {
    if (t.location === 'gpu-buffer') await t.ort_tensor.getData(true); // now in memory
    cache[name] = t;
  }
  const hit = { ids: Array.from(inputs.input_ids.data), n, cache };
  kept.set(text, hit);
  while (kept.size > MAX_PREFIXES) kept.delete(kept.keys().next().value);
  if (n >= 24) remember(id, { read: ms / n });
  return hit;
}

// A new measure of the speed: the newest counts for half. Tells the page.
function remember(id, r) {
  const was = speeds.get(id) || {};
  const now = { read: mix(was.read, r.read), write: mix(was.write, r.write) };
  speeds.set(id, now);
  postMessage({ type: 'speed', model: id, ...now });
}

// The question's tokens: the kept start (prefix) of the instructions, when the prompt
// begins with it, and the rest read now. Returns { inputs, past, cached }.
async function inputsFor(m, id, text, prefix) {
  const { Tensor, ones } = await tools();
  const start = prefix ? `<|im_start|>system\n${prefix}` : '';
  if (start && text.startsWith(start) && text.length > start.length && !noPrefix.has(id)) {
    const kept = await readPrefix(m, id, start);
    const rest = m.tok(text.slice(start.length), { add_special_tokens: false });
    const ids = [...kept.ids, ...Array.from(rest.input_ids.data)];
    const input_ids = new Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]);
    return { inputs: { input_ids, attention_mask: ones([1, ids.length]) }, past: kept.cache, cached: kept.n };
  }
  return { inputs: m.tok(text, { add_special_tokens: false }), past: null, cached: 0 };
}

// Gets a model ready for the first question before it comes: reads the start of its
// instructions, and measures how fast it reads and writes on this device.
async function warm({ model: id, repo, prefix }) {
  // Getting ready ahead never lets go of another model: only a question does.
  if (!models.has(id) && [...models.keys()].some((o) => o !== id && (gpuOnly.has(id) || gpuOnly.has(o)))) return;
  const m = await load(id, repo);
  if (!prefix || noPrefix.has(id)) return;
  const start = `<|im_start|>system\n${prefix}`;
  if (prefixes.get(id)?.has(start) && speeds.get(id)?.write) return;
  try {
    const kept = await readPrefix(m, id, start);
    if (speeds.get(id)?.write) return;
    // A short greeting, to measure writing.
    const { DynamicCache } = await tools();
    const input = await inputsFor(m, id, `${start}<|im_end|>\n<|im_start|>user\nHi!<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n`, prefix);
    const times = []; // the first put() is the question, then one for each new token
    const cache = new DynamicCache({ ...kept.cache });
    try {
      await m.model.generate({
        ...input.inputs, past_key_values: cache, max_new_tokens: 10, do_sample: false,
        streamer: { put: () => times.push(performance.now()), end: () => {} },
      });
    } finally {
      await cache.dispose();
    }
    if (times.length >= 5) remember(id, { write: (times.at(-1) - times[1]) / (times.length - 2) });
  } catch (e) {
    console.warn(`Amboola ${id}: couldn't keep the start of its instructions here.`, e);
    noPrefix.add(id);
    prefixes.delete(id);
  }
}

const END = /<\|im_end\|>|<\|endoftext\|>/g;

// One answer. With think > 0 the model first thinks (Qwen3.5's thinking mode) for at
// most that many tokens, which the person doesn't see, then answers. prefix: the start of
// the instructions, the same from question to question, so it's read once and kept.
// limitMs: the answer ends within this many ms of the start, at the end of a sentence
// (Fast and Medium on 4.4); 0 for no limit. start: what the answer already has (the app
// closed while it was written): it writes on from there, without thinking first.
async function answer({ job, model: id, repo, messages, prefix = '', limitMs = 0, maxTokens = 1024, think = 0, sampling = {}, thinkSampling = sampling, start = '' }) {
  makeRoom(id);
  const m = await load(id, repo);
  if (m.device !== 'webgpu' || limitMs || start) think = 0; // on the processor, thinking would take minutes
  const { InterruptableStoppingCriteria } = await tools();
  const stop = new InterruptableStoppingCriteria(); // the Stop button
  stops.set(job, stop);
  const started = performance.now();
  const end = limitMs ? started + limitMs : Infinity;
  let tokens = 0;
  const done = (extra) => postMessage({ type: 'done', job, tokens, ms: performance.now() - started, device: m.device, speed: speeds.get(id), ...extra });
  const { tok } = m;
  // Reads without the kept start from now on (it failed on this device).
  const plain = (text, e) => {
    console.warn(`Amboola ${id}: reading with the kept start of its instructions failed here, so it reads them in full.`, e);
    noPrefix.add(id);
    prefixes.delete(id);
    return { inputs: tok(text, { add_special_tokens: false }), past: null, cached: 0 };
  };
  try {
    let prompt = tok.apply_chat_template(messages, { tokenize: false, add_generation_prompt: true, enable_thinking: think > 0 });
    let input;
    try { input = await inputsFor(m, id, prompt, prefix); } catch (e) { input = plain(prompt, e); }
    if (think > 0) {
      // Thinking ends at </think>, or when its room runs out.
      const thought = new InterruptableStoppingCriteria();
      let text = '';
      const t = await write(m, input.inputs, think, sampling.think || thinkSampling, [stop, thought], (piece) => {
        text += piece;
        if (text.includes('</think>')) thought.interrupt();
        postMessage({ type: 'thinking', job, chars: text.length });
      }, { past: input.past });
      tokens += t.count;
      if (stop.interrupted) { done({ text: '', stopped: true }); return; }
      const close = text.indexOf('</think>');
      const kept = (close >= 0 ? text.slice(0, close) : text).replace(END, '').trimEnd();
      prompt = `${prompt}${kept}\n</think>\n\n`;
      try { input = await inputsFor(m, id, prompt, prefix); } catch (e) { input = plain(prompt, e); }
    }
    // The answer, on the clock when it has one (../timed.js), on from its start when it has one.
    const answerFrom = input.inputs.input_ids.dims[1]; // where the answer starts in input_ids
    let text = start;
    if (start) {
      const from = `${prompt}${start}`;
      try { input = await inputsFor(m, id, from, prefix); } catch (e) { input = plain(from, e); }
    }
    const said = []; // its token ids, for the clock
    let readFrom = performance.now();
    let firstAt = 0;
    let lastAt = 0;
    let steps = 0;
    let over = 0;
    let timed = false;
    const clock = new InterruptableStoppingCriteria();
    // Watching the answer (./repeats.js): it goes back when it copies itself, closes a test
    // block that runs on, and opens the program's block after test steps that end the
    // answer. Not on the clock, where answers are short.
    const guard = limitMs ? null : answerGuard(sampling);
    let copying = null; // stops the part being written when the guard says so
    const writeWas = speeds.get(id)?.write || 0;
    const onToken = (t) => {
      const now = performance.now();
      steps += 1;
      if (steps === 1) firstAt = now;
      lastAt = now;
      if (!limitMs) return;
      said.push(...t);
      if (now > end) over += 1;
      const words = tok.decode(said, { skip_special_tokens: true });
      if (onClock({ now, end, firstAt, steps, write: writeWas, text: words, over }) === 'stop') {
        timed = true;
        clock.interrupt();
      }
    };
    const onText = (piece) => {
      const clean = piece.replace(END, '');
      if (!clean) return;
      text += clean;
      postMessage({ type: 'text', job, text: clean });
      if (guard?.see(text, clean)) copying.interrupt();
    };
    let room = maxTokens;
    let partPrompt = `${prompt}${start}`;
    const eos = [].concat(m.model.generation_config?.eos_token_id ?? tok.eos_token_id).map(Number);
    let a;
    let ended = false;
    for (;;) {
      copying = new InterruptableStoppingCriteria();
      const wrote = steps;
      const how = guard || { sampling, rules: null };
      try {
        a = await write(m, input.inputs, room, how.sampling, [stop, clock, copying], onText, { past: input.past, onToken, rules: how.rules });
      } catch (e) {
        if (!input.past || steps > wrote) throw e;
        input = plain(partPrompt, e);
        readFrom = performance.now();
        a = await write(m, input.inputs, room, how.sampling, [stop, clock, copying], onText, { onToken, rules: how.rules });
      }
      tokens += a.count;
      room -= a.count;
      const n = a.fresh.dims[1];
      ended = eos.includes(n ? Number(a.fresh[0].data[n - 1]) : -1);
      if (!guard || stop.interrupted) break;
      // On from where the guard says (it went back, closed the test block, or opened the
      // program's block), or the answer is finished.
      const go = guard.after(text, { ended, room, answerFrom });
      if (!go) break;
      if (go.text !== text) {
        text = go.text;
        postMessage({ type: 'rewind', job, text });
      }
      if (go.done) break;
      partPrompt = `${prompt}${text}`;
      try { input = await inputsFor(m, id, partPrompt, prefix); } catch (e) { input = plain(partPrompt, e); }
    }
    const readTokens = input.inputs.input_ids.dims[1] - input.cached;
    // How fast it read and wrote this time (only from enough tokens to tell, in one go).
    if (!stop.interrupted && steps && !guard?.restarts) {
      remember(id, {
        read: readTokens >= 16 ? (firstAt - readFrom) / readTokens : undefined,
        write: steps >= 6 ? (lastAt - firstAt) / (steps - 1) : undefined,
      });
    }
    // Cut off: out of room, or stuck copying inside a block it didn't finish.
    let cut = guard?.stuck ? openFence(text) !== null : room <= 0 && !ended;
    if (timed) ({ text, cut } = endTimed(text));
    done({ text, cut, late: timed && over > 0, stopped: stop.interrupted, readTokens, cachedTokens: input.cached, rewinds: guard?.rewinds || 0 });
  } finally {
    stops.delete(job);
  }
}

async function next() {
  if (busy) return;
  const msg = queue.shift();
  if (!msg) return;
  busy = true;
  working = msg.model;
  try {
    if (msg.type === 'warm') await warm(msg);
    else await answer(msg);
  } catch (e) {
    if (msg.type === 'ask') postMessage({ type: 'error', job: msg.job, message: String(e?.message || e) });
  } finally {
    busy = false;
    working = null;
    next();
  }
}

self.onmessage = async (e) => {
  const msg = e.data || {};
  if (msg.gpu && msg.model) gpuOnly.add(msg.model);
  if (msg.type === 'load') {
    load(msg.model, msg.repo).catch(() => {});
  } else if (msg.type === 'warm') {
    // Once is enough, and only while nothing else is waiting.
    if (!queue.some((q) => q.type === 'warm' && q.model === msg.model && q.prefix === msg.prefix)) queue.push(msg);
    next();
  } else if (msg.type === 'ask') {
    // Questions go before getting ready for later ones.
    const at = queue.findIndex((q) => q.type === 'warm');
    if (at >= 0) queue.splice(at, 0, msg);
    else queue.push(msg);
    next();
  } else if (msg.type === 'stop') {
    const waiting = queue.findIndex((q) => q.job === msg.job);
    if (waiting >= 0) {
      queue.splice(waiting, 1);
      postMessage({ type: 'done', job: msg.job, text: '', tokens: 0, ms: 0, stopped: true });
    } else stops.get(msg.job)?.interrupt();
  } else if (msg.type === 'forget') {
    await forget(msg.model);
  }
};

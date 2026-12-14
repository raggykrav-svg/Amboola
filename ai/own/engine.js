// Amboola's own models in the browser: reads a trained model file (amboola-1.3.bin
// or amboola-1.5.bin, made by train/export.py) and runs it, one token at a time.
// A GPT-style transformer: token and position embeddings, pre-norm attention and
// MLP blocks (RMSNorm, GELU), tied output embeddings. It runs in a Web Worker, in any
// browser, offline, and in Node for tests. The big sums (matmul, nearly all the work)
// run in WebAssembly SIMD (kernel.c) where the browser has it, which is several times
// quicker, and in plain JavaScript where it doesn't.

import { KERNEL } from './kernel.js';

const MAGIC = 'AMB1';
// The most tokens read in one step: a longer question is read in pieces this big.
export const CHUNK = 64;
// The model goes this far into the WebAssembly memory, after the part the kernel may use.
const HEAP = 131072;

// The kernel, ready to run, or null where this browser has no WebAssembly SIMD.
let kernel;
function simdKernel() {
  if (kernel === undefined) {
    kernel = null;
    try {
      const bytes = Uint8Array.from(atob(KERNEL), (c) => c.charCodeAt(0));
      if (typeof WebAssembly === 'object' && WebAssembly.validate(bytes)) kernel = new WebAssembly.Module(bytes);
    } catch {
      kernel = null;
    }
  }
  return kernel;
}

export class Model {
  // buffer: the model file as an ArrayBuffer. simd: false keeps to plain JavaScript.
  constructor(buffer, { simd = true } = {}) {
    const head = new DataView(buffer, 0, 8);
    const magic = String.fromCharCode(head.getUint8(0), head.getUint8(1), head.getUint8(2), head.getUint8(3));
    if (magic !== MAGIC) throw new Error("This isn't an Amboola model file.");
    const len = head.getUint32(4, true);
    const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, len)));
    this.info = info;
    this.d = info.d;
    this.layers = info.layers;
    this.heads = info.heads;
    this.ctx = info.ctx;
    this.vocab = info.vocab;
    this.eps = info.eps || 1e-5;
    const d = this.d;
    // What one step works in: the tokens being read (x), their sums (h, qkv, y, o, u)
    // and the next token's scores.
    const sizes = { x: CHUNK * d, h: CHUNK * d, qkv: CHUNK * 3 * d, y: CHUNK * d, o: CHUNK * d, u: CHUNK * 4 * d, logits: this.vocab };
    const room = Object.values(sizes).reduce((a, b) => a + b, 0) * 4;

    // With SIMD, the model file and the working space go in the kernel's memory, so the
    // kernel can read them; else they stay in ordinary memory.
    const k = simd ? simdKernel() : null;
    let file = buffer; // holds the model file, from byte `at`
    let at = 0;
    let space; // holds the working space, from byte `work`
    let work = 0;
    if (k) {
      at = HEAP;
      work = at + Math.ceil(buffer.byteLength / 16) * 16;
      const memory = new WebAssembly.Memory({ initial: Math.ceil((work + room) / 65536) });
      new Uint8Array(memory.buffer, at, buffer.byteLength).set(new Uint8Array(buffer));
      const { matmul: sum } = new WebAssembly.Instance(k, { env: { memory } }).exports;
      file = space = memory.buffer;
      this.mm = (out, X, T, W) => sum(out.byteOffset, X.byteOffset, T, W.at, W.sat, W.rows, W.cols);
    } else {
      space = new ArrayBuffer(room);
      this.mm = matmul;
    }
    this.simd = Boolean(k);
    this.work = { att: new Float32Array(this.ctx) };
    for (const [name, n] of Object.entries(sizes)) {
      this.work[name] = new Float32Array(space, work, n);
      work += n * 4;
    }

    const base = at + 8 + len;
    const t = {};
    for (const x of info.tensors) {
      const [rows, cols = 1] = x.shape;
      if (x.kind === 'q8') {
        const q = new Int8Array(file, base + x.data, rows * cols);
        const s = new Float32Array(file, base + x.scales, rows);
        t[x.name] = { rows, cols, q, s, at: q.byteOffset, sat: s.byteOffset };
      } else {
        t[x.name] = { rows, cols, f: new Float32Array(file, base + x.data, rows) };
      }
    }
    this.t = t;
    this.blocks = [];
    for (let i = 0; i < this.layers; i++) {
      const p = (n) => t[`blocks.${i}.${n}`];
      this.blocks.push({ n1: p('n1.weight').f, qkv: p('qkv.weight'), proj: p('proj.weight'), n2: p('n2.weight').f, up: p('up.weight'), down: p('down.weight') });
    }
  }

  get parameters() { return this.info.trained?.parameters || 0; }

  session() { return new Session(this); }
}

// out[t, i] = scale[i] * sum_j W[i, j] * X[t, j], for T rows of X. The weight row is
// read once for up to 4 rows of X, which matters when reading the question (T > 1).
function matmul(out, X, T, W) {
  const { rows, cols, q, s } = W;
  for (let i = 0; i < rows; i++) {
    const w = i * cols;
    const sc = s[i];
    let t = 0;
    for (; t + 3 < T; t += 4) {
      const x0 = t * cols, x1 = x0 + cols, x2 = x1 + cols, x3 = x2 + cols;
      let a0 = 0, a1 = 0, a2 = 0, a3 = 0;
      for (let j = 0; j < cols; j++) {
        const v = q[w + j];
        a0 += v * X[x0 + j]; a1 += v * X[x1 + j]; a2 += v * X[x2 + j]; a3 += v * X[x3 + j];
      }
      out[t * rows + i] = a0 * sc; out[(t + 1) * rows + i] = a1 * sc; out[(t + 2) * rows + i] = a2 * sc; out[(t + 3) * rows + i] = a3 * sc;
    }
    for (; t < T; t++) {
      const x0 = t * cols;
      let a0 = 0, a1 = 0, j = 0;
      for (; j + 1 < cols; j += 2) { a0 += q[w + j] * X[x0 + j]; a1 += q[w + j + 1] * X[x0 + j + 1]; }
      if (j < cols) a0 += q[w + j] * X[x0 + j];
      out[t * rows + i] = (a0 + a1) * sc;
    }
  }
}

function rmsnorm(out, X, T, d, g, eps) {
  for (let t = 0; t < T; t++) {
    const o = t * d;
    let ss = 0;
    for (let j = 0; j < d; j++) ss += X[o + j] * X[o + j];
    const r = 1 / Math.sqrt(ss / d + eps);
    for (let j = 0; j < d; j++) out[o + j] = X[o + j] * r * g[j];
  }
}

const GELU_C = Math.sqrt(2 / Math.PI);
function gelu(X, n) {
  for (let i = 0; i < n; i++) {
    const x = X[i];
    X[i] = 0.5 * x * (1 + Math.tanh(GELU_C * (x + 0.044715 * x * x * x)));
  }
}

// One conversation with the model: remembers what it has read (the attention keys
// and values), so each new token only costs one step. A step works in the model's
// working space, so sessions of one model take turns (they never run at once).
export class Session {
  constructor(model) {
    this.m = model;
    const { d, layers, ctx } = model;
    this.keys = Array.from({ length: layers }, () => new Float32Array(ctx * d));
    this.vals = Array.from({ length: layers }, () => new Float32Array(ctx * d));
    this.pos = 0;
    this.logits = new Float32Array(model.vocab);
  }

  get left() { return this.m.ctx - this.pos; }

  // Reads tokens (the question, or one new token) and leaves the next token's scores in this.logits.
  feed(ids) {
    const m = this.m;
    const { d, heads, eps, mm } = m;
    const T = ids.length;
    if (!T) return this.logits;
    if (this.pos + T > m.ctx) throw new Error('context full');
    if (T > CHUNK) {
      for (let i = 0; i < T; i += CHUNK) this.feed(ids.slice(i, i + CHUNK));
      return this.logits;
    }
    const { x, h, qkv, y, o, u, att } = m.work;
    const tok = m.t['tok.weight'];
    const pos = m.t['pos.weight'];
    for (let t = 0; t < T; t++) {
      const id = ids[t];
      const p = this.pos + t;
      const ts = tok.s[id];
      const ps = pos.s[p];
      for (let j = 0; j < d; j++) x[t * d + j] = tok.q[id * d + j] * ts + pos.q[p * d + j] * ps;
    }
    const hd = d / heads;
    const scale = 1 / Math.sqrt(hd);
    for (let l = 0; l < m.layers; l++) {
      const b = m.blocks[l];
      const K = this.keys[l];
      const V = this.vals[l];
      rmsnorm(h, x, T, d, b.n1, eps);
      mm(qkv, h, T, b.qkv);
      for (let t = 0; t < T; t++) {
        const p = this.pos + t;
        K.set(qkv.subarray(t * 3 * d + d, t * 3 * d + 2 * d), p * d);
        V.set(qkv.subarray(t * 3 * d + 2 * d, t * 3 * d + 3 * d), p * d);
      }
      for (let t = 0; t < T; t++) {
        const p = this.pos + t;
        for (let hh = 0; hh < heads; hh++) {
          const qo = t * 3 * d + hh * hd;
          const ho = hh * hd;
          let max = -Infinity;
          for (let s = 0; s <= p; s++) {
            const ko = s * d + ho;
            let a = 0;
            for (let j = 0; j < hd; j++) a += qkv[qo + j] * K[ko + j];
            a *= scale;
            att[s] = a;
            if (a > max) max = a;
          }
          let sum = 0;
          for (let s = 0; s <= p; s++) { const e = Math.exp(att[s] - max); att[s] = e; sum += e; }
          const yo = t * d + ho;
          for (let j = 0; j < hd; j++) y[yo + j] = 0;
          for (let s = 0; s <= p; s++) {
            const a = att[s] / sum;
            const vo = s * d + ho;
            for (let j = 0; j < hd; j++) y[yo + j] += a * V[vo + j];
          }
        }
      }
      mm(o, y, T, b.proj);
      for (let i = 0; i < T * d; i++) x[i] += o[i];
      rmsnorm(h, x, T, d, b.n2, eps);
      mm(u, h, T, b.up);
      gelu(u, T * 4 * d);
      mm(o, u, T, b.down);
      for (let i = 0; i < T * d; i++) x[i] += o[i];
    }
    this.pos += T;
    // Only the last token's scores are needed.
    const last = x.subarray((T - 1) * d, T * d);
    const fin = h.subarray(0, d);
    rmsnorm(fin, last, 1, d, m.t['norm.weight'].f, eps);
    mm(m.work.logits, fin, 1, tok);
    this.logits.set(m.work.logits);
    return this.logits;
  }
}

// Picks the next token from the scores. recent: the answer's tokens so far, made
// less likely to repeat (penalty), so small models don't go round in circles.
export function pick(logits, { temperature = 0.7, topK = 40, topP = 0.92, penalty = 1.1, recent = [], banned = [], random = Math.random } = {}) {
  const n = logits.length;
  const l = Float32Array.from(logits);
  for (const id of banned) l[id] = -Infinity;
  if (penalty !== 1 && recent.length) {
    const seen = new Set(recent.slice(-96));
    for (const id of seen) l[id] = l[id] > 0 ? l[id] / penalty : l[id] * penalty;
  }
  if (temperature <= 0) {
    let best = 0;
    for (let i = 1; i < n; i++) if (l[i] > l[best]) best = i;
    return best;
  }
  // The top K, best first.
  const idx = [];
  for (let i = 0; i < n; i++) {
    if (l[i] === -Infinity) continue;
    if (idx.length < topK) { idx.push(i); if (idx.length === topK) idx.sort((a, b) => l[b] - l[a]); continue; }
    if (l[i] > l[idx[topK - 1]]) {
      let k = topK - 1;
      while (k > 0 && l[idx[k - 1]] < l[i]) { idx[k] = idx[k - 1]; k--; }
      idx[k] = i;
    }
  }
  if (idx.length < topK) idx.sort((a, b) => l[b] - l[a]);
  const max = l[idx[0]];
  const p = idx.map((i) => Math.exp((l[i] - max) / temperature));
  const total = p.reduce((a, b) => a + b, 0);
  let keep = 0;
  let acc = 0;
  for (; keep < p.length; keep++) { acc += p[keep] / total; if (acc >= topP) { keep++; break; } }
  keep = Math.max(1, Math.min(keep, p.length));
  const sum = p.slice(0, keep).reduce((a, b) => a + b, 0);
  let r = random() * sum;
  for (let k = 0; k < keep; k++) { r -= p[k]; if (r <= 0) return idx[k]; }
  return idx[keep - 1];
}

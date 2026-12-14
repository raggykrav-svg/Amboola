// Amboola's own models in the browser: reads a trained model file (amboola-1.3.bin
// or amboola-1.5.bin, made by train/export.py) and runs it, one token at a time.
// A GPT-style transformer: token and position embeddings, pre-norm attention and
// MLP blocks (RMSNorm, GELU), tied output embeddings. Plain JavaScript with typed
// arrays, so it runs in a Web Worker, in any browser, offline, and in Node for tests.

const MAGIC = 'AMB1';

export class Model {
  // buffer: the model file as an ArrayBuffer.
  constructor(buffer) {
    const head = new DataView(buffer, 0, 8);
    const magic = String.fromCharCode(head.getUint8(0), head.getUint8(1), head.getUint8(2), head.getUint8(3));
    if (magic !== MAGIC) throw new Error("This isn't an Amboola model file.");
    const len = head.getUint32(4, true);
    const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, len)));
    const base = 8 + len;
    this.info = info;
    this.d = info.d;
    this.layers = info.layers;
    this.heads = info.heads;
    this.ctx = info.ctx;
    this.vocab = info.vocab;
    this.eps = info.eps || 1e-5;
    const t = {};
    for (const x of info.tensors) {
      const [rows, cols = 1] = x.shape;
      if (x.kind === 'q8') {
        t[x.name] = { rows, cols, q: new Int8Array(buffer, base + x.data, rows * cols), s: new Float32Array(buffer, base + x.scales, rows) };
      } else {
        t[x.name] = { rows, cols, f: new Float32Array(buffer, base + x.data, rows) };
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
// and values), so each new token only costs one step.
export class Session {
  constructor(model) {
    this.m = model;
    const { d, layers, ctx } = model;
    this.keys = Array.from({ length: layers }, () => new Float32Array(ctx * d));
    this.vals = Array.from({ length: layers }, () => new Float32Array(ctx * d));
    this.pos = 0;
    this.cap = 0;
    this.logits = new Float32Array(model.vocab);
  }

  get left() { return this.m.ctx - this.pos; }

  buffers(T) {
    if (T <= this.cap) return;
    const d = this.m.d;
    this.cap = T;
    this.x = new Float32Array(T * d);
    this.h = new Float32Array(T * d);
    this.qkv = new Float32Array(T * 3 * d);
    this.y = new Float32Array(T * d);
    this.o = new Float32Array(T * d);
    this.u = new Float32Array(T * 4 * d);
    this.att = new Float32Array(this.m.ctx);
  }

  // Reads tokens (the question, or one new token) and leaves the next token's scores in this.logits.
  feed(ids) {
    const m = this.m;
    const { d, heads, eps } = m;
    const T = ids.length;
    if (!T) return this.logits;
    if (this.pos + T > m.ctx) throw new Error('context full');
    this.buffers(T);
    const { x, h, qkv, y, o, u, att } = this;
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
      matmul(qkv, h, T, b.qkv);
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
      matmul(o, y, T, b.proj);
      for (let i = 0; i < T * d; i++) x[i] += o[i];
      rmsnorm(h, x, T, d, b.n2, eps);
      matmul(u, h, T, b.up);
      gelu(u, T * 4 * d);
      matmul(o, u, T, b.down);
      for (let i = 0; i < T * d; i++) x[i] += o[i];
    }
    this.pos += T;
    // Only the last token's scores are needed.
    const last = x.subarray((T - 1) * d, T * d);
    const fin = h.subarray(0, d);
    rmsnorm(fin, last, 1, d, m.t['norm.weight'].f, eps);
    matmul(this.logits, fin, 1, tok);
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

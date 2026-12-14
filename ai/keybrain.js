// Amboola's brain from a Claude API key the person saved on their own device (Settings,
// "Amboola's brain"). The page then asks Claude straight from the browser, so the app works
// without a server: on GitHub Pages, and when it's downloaded. It offers the same `sample`
// the page gets inside Claude, so the rest of the app works the same way.
const API = 'https://api.anthropic.com/v1/messages';
export const KEY_MODELS = { complex: 'claude-opus-5-5', quick: 'claude-haiku-5-5' };
const MAX_TOKENS = { low: 16000, medium: 32000, high: 64000 };

export const looksLikeKey = (k) => /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(String(k || '').trim());

function problem(status, body) {
  const said = body?.error?.message || '';
  const err = new Error(said || `Claude answered with error ${status}.`);
  err.status = status;
  if (status === 401) { err.code = 'bad_key'; err.message = "Claude didn't accept the API key. Check it in Settings, under Amboola's brain."; }
  else if (status === 403) { err.code = 'bad_key'; err.message = "This API key isn't allowed to do that. Check its permissions at platform.claude.com."; }
  else if (status === 429) { err.code = 'slow_down'; err.message = 'Claude asked Amboola to slow down, or the API account has reached its limit. Wait a little, then try again.'; }
  else if (status === 529 || status === 503) { err.code = 'busy'; err.message = 'Claude is very busy right now. Try again in a moment.'; }
  else if (status === 400 && /credit balance/i.test(said)) { err.code = 'no_credit'; err.message = 'The API account has no credit left. Add credit at platform.claude.com, then try again.'; }
  return err;
}

// Reads Claude's answer as it streams: calls onText with the whole text so far.
async function readStream(res, onText) {
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let text = '';
  let stop = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let cut;
    while ((cut = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, cut);
      buf = buf.slice(cut + 2);
      const data = block.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
      if (!data) continue;
      let ev;
      try { ev = JSON.parse(data); } catch { continue; }
      if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') {
        text += ev.delta.text;
        onText?.({ text });
      } else if (ev.type === 'message_delta' && ev.delta?.stop_reason) {
        stop = ev.delta.stop_reason;
      } else if (ev.type === 'error') {
        const err = problem(ev.error?.type === 'overloaded_error' ? 529 : 500, ev);
        err.text = text;
        throw err;
      }
    }
  }
  return { text, stop };
}

export function keySample(key, { fetchImpl = (...a) => fetch(...a) } = {}) {
  const call = async (body, signal) => {
    const res = await fetchImpl(API, {
      method: 'POST',
      signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      let j = null;
      try { j = await res.json(); } catch { /* not JSON */ }
      throw problem(res.status, j);
    }
    return res;
  };

  // input: messages ({role, content}); the first one carries Amboola's instructions.
  async function sample(input, { signal, modelTier = 'complex', effort = 'medium', onText } = {}) {
    const res = await call({
      model: KEY_MODELS[modelTier] || KEY_MODELS.complex,
      max_tokens: MAX_TOKENS[effort] || MAX_TOKENS.medium,
      thinking: { type: 'adaptive' },
      output_config: { effort },
      stream: true,
      messages: input,
    }, signal);
    const { text, stop } = await readStream(res, onText);
    return { text, truncated: stop === 'max_tokens' };
  }

  // A small JSON answer (Auto's pick).
  sample.json = async (prompt, { signal, modelTier = 'quick' } = {}) => {
    const res = await call({
      model: KEY_MODELS[modelTier] || KEY_MODELS.quick,
      max_tokens: 400,
      thinking: { type: 'disabled' },
      messages: [{ role: 'user', content: `${prompt}\n\nAnswer with only the JSON object, nothing else.` }],
    }, signal);
    const j = await res.json();
    const text = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error('No JSON in the answer.');
    return JSON.parse(m[0]);
  };

  return sample;
}

// Checks a key with the smallest possible question before it's saved.
export async function checkKey(key, { fetchImpl = (...a) => fetch(...a), signal } = {}) {
  const res = await fetchImpl(API, {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model: KEY_MODELS.quick, max_tokens: 1, messages: [{ role: 'user', content: 'Hi' }] }),
  });
  if (res.ok) return true;
  let j = null;
  try { j = await res.json(); } catch { /* not JSON */ }
  throw problem(res.status, j);
}

export const maskKey = (k) => (k ? `${k.slice(0, 7)}…${k.slice(-4)}` : '');

// Asks Amboola 2.1 or 4.4 the fact questions in facts-questions.mjs, in Node, with the
// app's real instructions, and scores the answers.
//
//   TJS_DIR=<folder> node facts-eval.mjs [--model 2.1|4.4] [--way plain|facts] [--online]
//     [--facts-in system|user] [--level medium] [--kinds common,harder,math,fresh,chat]
//     [--limit N] [--out answers.jsonl]
//
// --way plain asks the way the app did before the fact book; --way facts (the default)
// asks the way the app does now: with the facts the fact book (and, with --online,
// Wikipedia) has for the question, and the calculator's answer for sums. --facts-in says
// where the facts go: in the instructions (system, as the app does) or after the question.
// 'fresh' and 'fresh2' questions were written after the fact book (fresh2 after the search
// was tuned too, so it's the fairest); 'chat' ones aren't facts and are
// left out of the score (read their answers).
// TJS_DIR is a folder where `npm install @huggingface/transformers@4.3.2` was run; the
// model downloads to TJS_DIR/cache the first time (about 0.5 GB for 2.1, 1.4 GB for 4.4).
// Wikipedia answers are kept in TJS_DIR/wiki-cache.json, so a rerun asks it nothing new.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import { QUESTIONS } from './facts-questions.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return fallback;
  return args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true;
};
const MODEL = opt('model', '2.1') === '4.4' ? '4.4' : '2.1';
const WAY = opt('way', 'facts');
const LEVEL = opt('level', 'medium');
const ONLINE = Boolean(opt('online', false));
const KINDS = String(opt('kinds', 'common,harder,math,fresh,chat')).split(',');
const FACTS_IN = opt('facts-in', 'system') === 'user' ? 'user' : 'system';
const LIMIT = Number(opt('limit', 0)) || Infinity;
const OUT = opt('out', '');
const TJS = process.env.TJS_DIR;
if (!TJS) throw new Error('Set TJS_DIR to a folder with @huggingface/transformers installed.');

const t = await import(pathToFileURL(createRequire(`${TJS}/`).resolve('@huggingface/transformers')).href);
t.env.cacheDir = `${TJS}/cache/`;
const APP = new URL('../../../ai/', import.meta.url);
const prompt = await import(new URL('open/prompt.js', APP).href);
const facts = WAY === 'facts' ? await import(new URL('facts/facts.js', APP).href) : null;
const book = facts ? await facts.loadBook((file) => readFile(new URL(`facts/${file}`, APP), 'utf8')) : null;

// Wikipedia, through a cache on disk, with a plain client name (Wikimedia asks scripts for one).
const wikiFile = `${TJS}/wiki-cache.json`;
let wiki = {};
try { wiki = JSON.parse(await readFile(wikiFile, 'utf8')); } catch { /* first run */ }
async function cachedFetch(url) {
  // A search kept with more results (from an older run) answers one asking for fewer.
  const more = url.replace(/gsrlimit=\d+/, 'gsrlimit=6').replace(/exlimit=\d+/, 'exlimit=6');
  const top = Number(new URL(url).searchParams.get('gsrlimit'));
  if (!wiki[url] && more !== url && wiki[more]?.status === 200) {
    const j = JSON.parse(wiki[more].body);
    if (j?.query?.pages) j.query.pages = j.query.pages.filter((p) => (p.index ?? 1) <= top);
    return new Response(JSON.stringify(j), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (!wiki[url]) {
    let res;
    for (let i = 1; i <= 8; i++) {
      res = await fetch(url, { headers: { 'User-Agent': 'AmboolaFactsEval/1.0 (fact-check test script)' } });
      if (res.status !== 429) break;
      await new Promise((r) => setTimeout(r, 8000 * i)); // Wikipedia is busy: wait longer each time
    }
    wiki[url] = { status: res.status, body: await res.text() };
    await writeFile(wikiFile, JSON.stringify(wiki));
  }
  const { status, body } = wiki[url];
  return new Response(body, { status, headers: { 'content-type': 'application/json' } });
}

// Numbers in an answer that neither the question nor the checked facts have: a sign the
// model made something up ("Lake Victoria covers 6.7 million square kilometers"). Plain
// answers are checked against the same facts, so the two ways can be compared.
const numbersIn = (text) => String(text).replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?/g) || [];
const madeUpNumbers = (answer, known) => {
  const have = new Set(numbersIn(known));
  return [...new Set(numbersIn(answer))].filter((n) => !have.has(n) && Number(n) > 10);
};
const checker = facts || await import(new URL('facts/facts.js', APP).href);
const checkBook = book || await checker.loadBook((file) => readFile(new URL(`facts/${file}`, APP), 'utf8'));

const repo = MODEL === '4.4' ? 'onnx-community/Qwen3.5-2B-ONNX' : 'onnx-community/Qwen3.5-0.8B-Text-ONNX';
const tok = await t.AutoTokenizer.from_pretrained(repo);
const model = await t.AutoModelForCausalLM.from_pretrained(repo, { dtype: 'q4', device: 'cpu' });
const profile = { name: 'Alex Kim' };
const now = new Date('2026-12-14T09:30:00Z');

const list = QUESTIONS.filter((x) => KINDS.includes(x.kind)).slice(0, LIMIT);
const rows = [];
for (const x of list) {
  const started = performance.now();
  let messages;
  let found = null;
  let settings;
  if (facts) {
    found = await facts.findFacts(x.q, { book, online: ONLINE, fetch: cachedFetch });
    messages = prompt.openAsk(profile, [{ role: 'user', content: x.q }], { model: MODEL, level: LEVEL, mode: 'chat', now, timeZone: 'UTC', facts: found, factsIn: FACTS_IN });
    settings = prompt.openSettings({ model: MODEL, level: LEVEL, mode: 'chat', device: 'wasm', facts: found });
  } else {
    messages = [
      { role: 'system', content: prompt.openSystem(profile, { model: MODEL, level: LEVEL, mode: 'chat', now, timeZone: 'UTC', ask: x.q }) },
      { role: 'user', content: x.q },
    ];
    settings = prompt.openSettings({ model: MODEL, level: LEVEL, mode: 'chat', device: 'wasm' });
  }
  const inputs = tok.apply_chat_template(messages, { add_generation_prompt: true, return_dict: true, enable_thinking: false });
  const s = settings.sampling;
  const out = await model.generate({
    ...inputs,
    max_new_tokens: Math.min(settings.maxTokens, 300),
    do_sample: s.temperature > 0,
    temperature: s.temperature || 1,
    top_p: s.top_p ?? 0.8,
    top_k: s.top_k ?? 20,
    repetition_penalty: s.repetition_penalty ?? 1.05,
  });
  const answer = prompt.fixOpenSelf(tok.decode(out.slice(null, [inputs.input_ids.dims[1], null])[0], { skip_special_tokens: true }).trim(), MODEL);
  const right = x.a.test(answer);
  const wrongClaim = Boolean(x.not && x.not.test(answer));
  const checked = found || await checker.findFacts(x.q, { book: checkBook, online: ONLINE, fetch: cachedFetch });
  const madeUp = x.kind === 'chat' ? [] : madeUpNumbers(answer, `${x.q} ${checked.facts.map((f) => f.text).join(' ')}`);
  const row = {
    kind: x.kind, q: x.q, ok: right && !wrongClaim, wrongClaim, madeUp, answer,
    facts: found?.facts?.map((f) => `${f.source}: ${f.text}`) || [],
    promptTokens: inputs.input_ids.dims[1], s: Math.round((performance.now() - started) / 100) / 10,
  };
  rows.push(row);
  console.log(`${row.ok ? 'ok  ' : 'MISS'} [${x.kind}] ${x.q} -> ${answer.replace(/\s+/g, ' ').slice(0, 220)}${madeUp.length ? `\n       made-up numbers? ${madeUp.join(', ')}` : ''}${row.facts.length ? `\n       facts: ${row.facts.join(' | ').slice(0, 300)}` : ''}`);
}
const score = (k) => {
  const r = rows.filter((x) => (k ? x.kind === k : x.kind !== 'chat'));
  return r.length ? `${r.filter((x) => x.ok).length}/${r.length} (${Math.round((100 * r.filter((x) => x.ok).length) / r.length)}%)` : '-';
};
console.log(`\nAmboola ${MODEL} ${LEVEL}, ${WAY}${WAY === 'facts' ? ` (in ${FACTS_IN})` : ''}${ONLINE ? ' + Wikipedia' : ''}: facts ${score()} · common ${score('common')} · harder ${score('harder')} · math ${score('math')} · fresh ${score('fresh')} · fresh2 ${score('fresh2')} · chat ${score('chat')} · wrong claims ${rows.filter((x) => x.wrongClaim).length} · answers with numbers the facts don't have ${rows.filter((x) => x.madeUp.length).length} · ${Math.round(rows.reduce((n, x) => n + x.answer.split(/(?<=[.!?])\s+/).length, 0) / rows.length * 10) / 10} sentences an answer · ${Math.round(rows.reduce((n, x) => n + x.s, 0) / rows.length * 10) / 10} s a question`);
if (OUT) await writeFile(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');

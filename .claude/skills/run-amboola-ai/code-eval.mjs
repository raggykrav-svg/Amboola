// Asks Amboola 4.4 (or 2.1 or 4.5) for programs in Coding mode, in Node, with the app's real
// instructions, then tests each one the way the app does and checks that it really works.
//
//   TJS_DIR=<folder> node code-eval.mjs [--model 4.4|4.5|2.1] [--level medium] [--set tune|held|all|3d]
//     [--only todo,calc] [--fix 2] [--seed 1] [--out rows.jsonl] [--replay rows.jsonl]
//     [--from rows.jsonl] [--app folder]
//
// For each task in code-tasks.mjs:
// - the model writes the program, with the messages the app sends (open/prompt.js) and its
//   settings for Coding mode (open/settings: most tokens, sampling);
// - the app's test plays it: the probe, runDoc and cleanErrors are read from app.js, and the
//   page runs in a sandboxed frame of the test window's size (480 by 300), in Chromium;
// - the task's check plays it again, fresh, in a bigger frame, and says if it works;
// - with --fix N (the app's own number is 2), a program the test finds problems in goes back
//   with the app's test report (reportText from app.js), and the fix is tested and checked.
// Programs only count when they're in a finished ```html block, as in the app. Outside files
// (a library from the web) are refused, as if offline. --seed makes the dice the same from run
// to run (each task and step gets its own). --replay tests the replies saved in an earlier
// --out file again (no model needed), for changing the checks; --from keeps their first
// replies and writes only the fixes. --app tests another copy of the app's folder (ai/),
// such as the live version checked out with `git worktree add`, to compare with it.
// TJS_DIR is a folder where `npm install @huggingface/transformers@4.3.2` was run; the model
// downloads to TJS_DIR/cache the first time (about 1.4 GB for 4.4, 3.1 GB for 4.5).
// Run it as `node --expose-gc code-eval.mjs …` for 4.5: see "Memory" below.
// Programs that import Amboola's 3D kit or Three.js get them as Run gives them (kit3d/), and
// the browser has a software graphics chip for WebGL.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { TASKS, helpers } from './code-tasks.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return fallback;
  return args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true;
};
const MODEL = ['2.1', '4.5'].includes(opt('model', '4.4')) ? opt('model') : '4.4';
const REPOS = { '2.1': 'onnx-community/Qwen3.5-0.8B-Text-ONNX', '4.4': 'onnx-community/Qwen3.5-2B-ONNX', '4.5': 'onnx-community/Qwen3.5-4B-ONNX' };
const LEVEL = opt('level', 'medium');
const SET = opt('set', 'tune');
const ONLY = opt('only', '') ? String(opt('only')).split(',') : null;
const FIXES = Number(opt('fix', 0)) || 0;
const FIXES_SET = args.includes('--fix');
const SEED = Number(opt('seed', 1)) || 1;
const OUT = opt('out', '');
const REPLAY = opt('replay', '');
// --from: the first replies come from an earlier --out file and only the fixes are written
// now, so different ways of fixing can be tried on the same programs.
const FROM = opt('from', '');

const APP = opt('app', '') ? pathToFileURL(`${resolve(String(opt('app')))}/`) : new URL('../../../ai/', import.meta.url);
const prompt = await import(new URL('open/prompt.js', APP).href);
const program = await import(new URL('program.js', APP).href);
const { guardLoops } = await import(new URL('loopguard.js', APP).href);
const { plural, NOT_APPLIED } = await import(new URL('markdown.js', APP).href);
// The guard against copying itself (open/repeats.js), when this copy of the app has it.
const repeats = await import(new URL('open/repeats.js', APP).href).catch(() => null);
// Amboola's 3D kit and Three.js, which Run gives the programs that import them
// (kit3d/imports.js), when this copy of the app has them: read from the disk here.
const kit3d = await import(new URL('kit3d/imports.js', APP).href).catch(() => null);
if (kit3d) await kit3d.prepare3d((path) => readFile(new URL(path, APP), 'utf8'));

// The app's test, read from app.js, so this always tests the way the app does now.
const appSrc = await readFile(new URL('app.js', APP), 'utf8');
const grab = (start, end = '\n}\n', otherwise = null) => {
  const i = appSrc.indexOf(start);
  const j = i < 0 ? -1 : appSrc.indexOf(end, i);
  if (j < 0 && otherwise !== null) return otherwise; // an older app, without it
  if (j < 0) throw new Error(`app.js has no ${start.trim()}`);
  return appSrc.slice(i, j + end.length);
};
const testing = new Function('guardLoops', 'plural', 'NOT_APPLIED', 'REVIEW_ASK', 'withImports', 'fileName', [
  grab('const PROBE = String.raw`', "`.replace(/\\n/g, '');\n"),
  grab('const probeScript = ', ';\n'),
  grab('const RUN_SHIM = ', '";\n'),
  grab('const HARMLESS = ', ';\n'),
  grab('function cleanErrors('),
  grab('function runDoc('),
  grab('function atHead(', '\n}\n', ''),
  grab('function reportText('),
  grab('const stepsMs = ', ';\n', 'const stepsMs = () => 0;'),
  grab('const stepProblem = ', ';\n', "const stepProblem = () => '';"),
  'return { probeScript, cleanErrors, runDoc, reportText, stepsMs, stepProblem };',
].join('\n'))(guardLoops, plural, NOT_APPLIED, prompt.REVIEW_ASK, kit3d?.withImports || (() => null), kit3d?.fileName || String);

// The same dice every run: Math.random (which the sampler uses) from a seed.
let rngState = 1;
const seedFor = (...parts) => {
  let h = 2166136261;
  for (const ch of parts.join('|')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  rngState = h >>> 0 || 1;
};
Math.random = () => {
  rngState = (rngState + 0x6D2B79F5) >>> 0;
  let x = rngState;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

// ---------- The model ----------
let tok = null;
let model = null;
if (!REPLAY) {
  const TJS = process.env.TJS_DIR;
  if (!TJS) throw new Error('Set TJS_DIR to a folder with @huggingface/transformers installed.');
  const t = await import(pathToFileURL(createRequire(`${TJS}/`).resolve('@huggingface/transformers')).href);
  t.env.cacheDir = `${TJS}/cache/`;
  const repo = REPOS[MODEL];
  tok = await t.AutoTokenizer.from_pretrained(repo);
  // Memory: the CPU runtime's memory pool keeps the most it ever held and grows in big steps,
  // and the model's memory of the answer so far is copied out at every word. With 4.5 that
  // passed this machine's 14 GB on a long answer and the process was killed. Without the pool
  // each step gives its memory back, and gc() below (with --expose-gc) frees the old copies
  // soon; the numbers the model works out are the same, it's only a little slower.
  model = await t.AutoModelForCausalLM.from_pretrained(repo, {
    dtype: 'q4', device: 'cpu', session_options: { enableCpuMemArena: false },
  });
  globalThis.TextStreamer = t.TextStreamer;
  globalThis.InterruptableStoppingCriteria = t.InterruptableStoppingCriteria;
}

// One reply, as the worker writes it (open/worker.js): the chat template without thinking,
// and, when the app has it, the worker's watch over the answer (answerGuard).
const END = /<\|im_end\|>|<\|endoftext\|>/g;
async function write(messages, settings) {
  const start = tok.apply_chat_template(messages, { tokenize: false, add_generation_prompt: true, enable_thinking: false });
  const started = performance.now();
  const eos = [].concat(model.generation_config?.eos_token_id ?? tok.eos_token_id).map(Number);
  let promptTokens = 0;
  let answerFrom = 0;
  let text = '';
  let n = 0;
  let room = settings.maxTokens;
  let ended = false;
  let partPrompt = start;
  // The app's watch over an answer (answerGuard in open/repeats.js), when this copy of the
  // app has it, exactly as open/worker.js uses it.
  const guard = repeats?.answerGuard ? repeats.answerGuard(settings.sampling) : null;
  for (;;) {
    const inputs = tok(partPrompt, { add_special_tokens: false });
    if (!answerFrom) answerFrom = promptTokens = inputs.input_ids.dims[1];
    const copying = new globalThis.InterruptableStoppingCriteria();
    const how = guard || { sampling: settings.sampling, rules: null };
    const s = how.sampling;
    const streamer = new globalThis.TextStreamer(tok, {
      skip_prompt: true,
      skip_special_tokens: false,
      callback_function: (piece) => {
        const clean = piece.replace(END, '');
        if (!clean) return;
        text += clean;
        if (guard?.see(text, clean)) copying.interrupt();
      },
      token_callback_function: () => {
        n += 1;
        if (n % 32 === 0) globalThis.gc?.();
        if (n % 500 === 0) process.stderr.write(`  …${n} tokens, ${Math.round((performance.now() - started) / 1000)} s\n`);
      },
    });
    const out = await model.generate({
      ...inputs,
      max_new_tokens: room,
      do_sample: s.temperature > 0,
      temperature: s.temperature || 1,
      top_p: s.top_p ?? 0.8,
      top_k: s.top_k ?? 20,
      repetition_penalty: s.repetition_penalty ?? 1.05,
      streamer,
      stopping_criteria: [copying],
      ...(how.rules ? { logits_processor: how.rules } : {}),
    });
    const fresh = out.slice(null, [inputs.input_ids.dims[1], null]);
    const count = fresh.dims[1];
    room -= count;
    ended = eos.includes(count ? Number(fresh[0].data[count - 1]) : -1);
    if (!guard) break;
    const was = text.length;
    const go = guard.after(text, { ended, room, answerFrom });
    if (!go) break;
    process.stderr.write(`  (${{
      copying: `it was copying itself after ${go.text.length} letters: ${go.done ? 'the answer ends there' : 'back there, and on from there'}`,
      test: `its test block ran on: closed after ${repeats.MOST_TEST_LINES} lines${go.done ? '' : ', and on from there'}`,
      calm: 'the test block it went back in ended: on as usual',
      program: 'it ended after its test steps: the program\'s block opened for it',
    }[go.why]}${go.text.length < was ? `, ${was - go.text.length} letters thrown away` : ''})\n`);
    text = go.text;
    if (go.done) break;
    partPrompt = `${start}${text}`;
  }
  return {
    reply: prompt.fixOpenSelf(text.trim(), MODEL, true),
    tokens: n,
    cut: guard?.stuck ? repeats.openFence(text) !== null : room <= 0 && !ended,
    s: Math.round((performance.now() - started) / 100) / 10,
    promptTokens,
    rewinds: guard?.rewinds || 0,
    closedTest: Boolean(guard?.closed),
    openedProgram: Boolean(guard?.opened),
  };
}

// ---------- The chat, as the app keeps it ----------
// Messages: { role, text, kind?, program? }. As in app.js: contentOf, openMessages and
// needsProgramCopy.
const isReport = (m) => m?.role === 'user' && m.kind === 'test';
const contentOf = (m) => (m.program
  ? `${m.text}\n\n${isReport(m) ? 'The program as it is now' : '(The app attached the newest version of the program, as it is now, so you can change it exactly.)'}\n\n\`\`\`html\n${m.program}\n\`\`\``
  : m.text);
function openMessages(msgs) {
  const list = msgs.map((m) => ({ role: m.role, content: m.role !== 'user' && m.plan ? `${m.plan}\n\n${contentOf(m)}` : contentOf(m) }));
  const { current, base, steps } = program.programHistory(msgs);
  const last = list.at(-1);
  if (current && last?.role === 'user' && !msgs.at(-1)?.program && [...steps.keys()].some((i) => i > base && i < msgs.length)) {
    last.content = `${last.content}\n\n(The app attached the newest version of the program, as it is now, so you can change it exactly.)\n\n\`\`\`html\n${current}\n\`\`\``;
  }
  return list;
}
function needsProgramCopy(msgs) {
  const { current, base, steps } = program.programHistory(msgs);
  if (!current) return false;
  let edits = 0;
  for (const [i, step] of steps) {
    if (i < base) continue;
    if (program.failedChanges(step).length) return true;
    if (i > base && step.edits.length) edits += 1;
  }
  return edits >= 3 || base < msgs.length - 24;
}
const profile = { name: 'Alex Kim' };
const now = new Date('2026-12-19T15:30:00Z');
// plan: true asks for a pro build's plan (500 tokens at most); a plan's text writes the
// program from it (app.js: askOpenReply).
async function ask(msgs, { plan = null } = {}) {
  const c = { model: MODEL, level: LEVEL, mode: 'coding' };
  const settings = prompt.openSettings({ ...c, device: 'webgpu' });
  const current = program.programHistory(msgs).current || '';
  const budget = Math.min(Math.max(12000, current.length + 6000), 60000);
  let messages = prompt.openAsk(profile, openMessages(msgs), { ...c, now, timeZone: 'UTC', budget });
  if (plan === true) {
    const asked = messages.at(-1);
    return write([...messages.slice(0, -1), { role: 'user', content: `${asked.content}\n\n${prompt.PLAN_ASK}` }], { ...settings, maxTokens: 500 });
  }
  if (plan) messages = [...messages, { role: 'assistant', content: plan }, { role: 'user', content: prompt.WRITE_ASK }];
  return write(messages, settings);
}

// ---------- Playing programs in Chromium ----------
const { chromium } = createRequire(import.meta.url)('playwright');
let browser = null;
// With a software graphics chip (SwiftShader), so 3D games get WebGL.
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browserUp = async () => { if (!browser) browser = await chromium.launch({ args: GL }); return browser; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (p, ms, fallback) => Promise.race([p, sleep(ms).then(() => fallback)]);
const HOST = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#222">
<iframe id="f" title="Test window" sandbox="allow-scripts allow-pointer-lock allow-forms" allow="gamepad; accelerometer; gyroscope" referrerpolicy="no-referrer" style="display:block;border:0;background:#fff"></iframe>
<script>addEventListener('message', (e) => { const d = e.data; if (d && d.amboolaTest) window.__probe(d); });</script></body></html>`;

// Opens a program in a frame with the probe; test: the probe plays it (the app's test), or
// plays the program's own test steps.
// gl: WebGL keeps its picture after each frame, so a check can look at a 3D game (only in
// the checks; the app's test sees the page as it is).
const KEEP_PICTURE = '<script>(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){if(/webgl/.test(String(t))){o=Object.assign({},o,{preserveDrawingBuffer:true});}return g.call(this,t,o);};})();</script>';
async function openProgram(code, { test, width, height, steps = null, gl = false }) {
  const b = await browserUp();
  const context = await b.newContext({ viewport: { width: width + 40, height: height + 40 } });
  await context.route(/^https?:/, (route) => route.abort()); // offline: no outside files
  const page = await context.newPage();
  const token = randomUUID();
  const job = { raw: [], blocked: [], heard: 0, alive: 0, loaded: false, visible: null, lookAt: 0, stepped: null, steppedAt: 0 };
  await page.exposeBinding('__probe', (_, d) => {
    if (d.amboolaTest !== token) return;
    job.heard = Date.now();
    if (d.kind === 'alive') job.alive = Date.now();
    else if (d.kind === 'loaded') job.loaded = true;
    else if (d.kind === 'blocked') job.blocked.push(String(d.message || ''));
    else if (d.kind === 'look') { job.visible = d.visible !== false; job.lookAt = Date.now(); }
    else if (d.kind === 'steps') { job.stepped = d; job.steppedAt = Date.now(); }
    else if (['error', 'console', 'load', 'modal'].includes(d.kind) && job.raw.length < 300) job.raw.push(d);
  });
  await page.setContent(HOST);
  await page.$eval('#f', (f, [w, h, doc]) => { f.style.width = `${w}px`; f.style.height = `${h}px`; f.srcdoc = doc; },
    [width, height, testing.runDoc(code, testing.probeScript(token, test, steps) + (gl ? KEEP_PICTURE : ''))]);
  const close = async () => {
    const ok = await within(context.close().then(() => true), 8000, false);
    if (!ok) { await within(browser.close(), 8000); browser = null; } // a frozen page: start again
  };
  return { page, job, close };
}

// The app's test (app.js: nextTest, onTestProbe, endTest): the usual taps, then the
// program's own test steps on a fresh copy, when it has some.
async function testPart(code, steps) {
  const { job, close } = await openProgram(code, { test: true, width: 480, height: 300, steps });
  const started = Date.now();
  const limit = steps ? 5000 + testing.stepsMs(steps) : 14000;
  while (Date.now() - started < limit) {
    if (!steps && job.lookAt && Date.now() - job.lookAt >= 1200) break;
    if (steps && job.steppedAt && Date.now() - job.steppedAt >= 400) break;
    await sleep(100);
  }
  const raw = [...job.raw];
  const frozen = Boolean(job.heard) && Date.now() - Math.max(job.alive, job.heard) > 2500;
  if (frozen) raw.push({ kind: 'frozen', message: 'The page stopped responding during the test (an endless loop, or code that is far too slow)' });
  if (job.visible === false) raw.push({ kind: 'blank', message: 'Nothing showed on the page: it stayed blank' });
  if (steps && job.heard && !frozen) {
    if (!job.stepped) raw.push({ kind: 'step', message: "Your test steps didn't finish" });
    else if (!job.stepped.ok) raw.push({ kind: 'step', message: testing.stepProblem(job.stepped) });
  }
  await close();
  return { raw, heard: Boolean(job.heard), frozen, blocked: job.blocked, stepped: job.stepped };
}
async function appTest(code, steps = []) {
  const a = await testPart(code, null);
  const b = steps.length && a.heard && !a.frozen ? await testPart(code, steps) : null;
  const errors = testing.cleanErrors([...a.raw, ...(b?.raw || [])], code);
  const blocked = [...new Set([...a.blocked, ...(b?.blocked || [])])].slice(0, 3);
  return {
    state: !(a.heard || b?.heard) ? 'skipped' : blocked.length ? 'limited' : errors.length ? 'failed' : 'passed',
    errors, blocked, steps: steps.length, stepsPassed: Boolean(b?.stepped?.ok), stepped: b?.stepped || null,
  };
}

// The task's check, on a fresh copy of the program (no test taps first).
async function works(code, task) {
  const { page, job, close } = await openProgram(code, { test: false, width: 900, height: 600, gl: task.gl });
  const started = Date.now();
  while (!job.loaded && Date.now() - started < (task.gl ? 15000 : 6000)) await sleep(100);
  await sleep(task.gl ? 1500 : 600);
  let result;
  try {
    const frame = page.frames().find((f) => f !== page.mainFrame());
    await within(frame.evaluate(helpers), 5000);
    result = await within(frame.evaluate(task.check), 25000, { ok: false, why: 'the check timed out (the page froze?)' });
  } catch (e) {
    result = { ok: false, why: `the check couldn't run: ${String(e?.message || e).split('\n')[0].slice(0, 160)}` };
  }
  await close();
  return { ...result, errors: testing.cleanErrors(job.raw, code).map((e) => e.message).slice(0, 3) };
}

// ---------- The tasks ----------
// The app's numbers: fixes in a row on their own (config.js), and a pro build's fixes and
// reviews (app.js).
const configSrc = await readFile(new URL('config.js', APP), 'utf8');
const AUTO_FIXES = Number(configSrc.match(/autoFixRounds:\s*(\d+)/)?.[1] ?? 2);
const PRO_FIXES = Number(appSrc.match(/const PRO_FIXES = (\d+)/)?.[1] ?? 6);
const PRO_REVIEWS = Number(appSrc.match(/const PRO_REVIEWS = (\d+)/)?.[1] ?? 1);
const tidyPlan = new Function(`${grab('const tidyPlan = ', ';\n')}\nreturn tidyPlan;`)();
const PRO = prompt.openPro({ model: MODEL, level: LEVEL, mode: 'coding' });
const MOST_FIXES = PRO ? Math.min(PRO_FIXES, FIXES_SET ? FIXES : PRO_FIXES) : FIXES;

const list = TASKS.filter((x) => (ONLY ? ONLY.includes(x.id) : SET === 'all' || x.set === SET));
const saved = REPLAY || FROM ? (await readFile(REPLAY || FROM, 'utf8')).trim().split('\n').map((l) => JSON.parse(l)) : [];
if (OUT) await writeFile(OUT, '');
const rows = [];
const short = (s, n = 140) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
console.log(`Amboola ${MODEL} ${LEVEL}, Coding mode${PRO ? ' (a pro build: plan, write, test, fix, review)' : ''}, ${list.length} tasks (${ONLY ? ONLY.join(',') : SET}), up to ${MOST_FIXES} fixes${PRO ? ` and ${PRO_REVIEWS} review` : ''}, seed ${SEED}${REPLAY ? `, replaying ${REPLAY}` : ''}${FROM ? `, first replies from ${FROM}` : ''}`);
for (const task of list) {
  const msgs = [{ role: 'user', text: task.ask }];
  const old = saved.find((r) => r.id === task.id);
  const steps = [];
  let plan = '';
  let fixes = 0;
  let reviews = 0;
  let bestAt = -1; // the step whose program last passed (pro builds keep it)
  let kept = false;
  for (let n = 0; ; n++) {
    let w;
    if (REPLAY || (FROM && n === 0)) {
      w = old?.steps?.[n];
      if (!w) break;
      // Tidied as this copy of the app tidies an answer (it may tidy more than the one that wrote it).
      w = { ...w, reply: prompt.fixOpenSelf(w.reply, MODEL, true) };
      if (n === 0) plan = old.plan || '';
    } else {
      seedFor(SEED, task.id, n);
      if (n === 0 && PRO) {
        // A pro build plans first (app.js: askOpenReply), then writes from the plan.
        const p = await ask(msgs, { plan: true });
        plan = tidyPlan(p.reply);
        w = await ask(msgs, { plan });
        w.planTokens = p.tokens;
        w.s = Math.round((w.s + p.s) * 10) / 10;
      } else {
        w = await ask(msgs);
      }
    }
    msgs.push({ role: 'assistant', text: w.reply, plan: n === 0 ? plan : '' });
    const history = program.programHistory(msgs);
    const step = history.steps.get(msgs.length - 1);
    const changed = Boolean(step && (step.whole || step.edits.some((e) => e.results.some((r) => r.ok))));
    const failed = program.failedChanges(step);
    const code = step?.code || '';
    const blocks = (w.reply.match(/```[\w-]*/g) || []).join(' ');
    const kind = n === 0 ? 'write' : msgs.at(-2)?.source === 'review' ? 'review' : 'fix';
    const row = { n, kind, reply: w.reply, tokens: w.tokens, planTokens: w.planTokens, cut: w.cut, s: w.s, promptTokens: w.promptTokens, rewinds: w.rewinds || 0, closedTest: Boolean(w.closedTest), openedProgram: Boolean(w.openedProgram), blocks, whole: Boolean(step?.whole), failed, changed };
    if (code && changed) {
      row.test = await appTest(code, program.parseTest ? program.parseTest(history.test) : []);
      row.works = await works(code, task);
      row.code = code;
    } else if (code) {
      row.test = { state: 'skipped', errors: [] }; // nothing changed: the app doesn't test again
    }
    steps.push(row);
    const t = row.test;
    console.log(`${task.id} #${n} ${kind}: ${w.tokens} tokens${w.planTokens ? ` (+${w.planTokens} planning)` : ''}${w.cut ? ' (cut off)' : ''}${w.rewinds ? ` (went back ${w.rewinds}×)` : ''}${w.closedTest ? ' (test block closed)' : ''}${w.openedProgram ? ' (program block opened)' : ''}, ${w.s} s, ${code ? `program ${code.split('\n').length} lines${row.whole ? '' : ' (edited)'}` : `no program [${blocks || 'no code blocks'}]`}${failed.length ? `, ${failed.length} changes didn't fit` : ''}`
      + `${t ? ` · test ${t.state}${t.steps ? ` (${t.steps} own steps${t.stepsPassed ? ' passed' : ''})` : ''}${t.errors.length ? `: ${t.errors.map((e) => short(e.message, e.kind === 'step' ? 220 : 90)).join(' | ')}` : ''}` : ''}`
      + `${row.works ? ` · ${row.works.ok ? 'WORKS' : `doesn't work: ${row.works.why}`}` : ''}`);
    const problems = (t?.state === 'failed' ? t.errors.length : 0) + failed.length;
    // What the app does next (app.js: afterTest).
    let next = null;
    if (PRO) {
      if (!problems && t && t.state !== 'skipped' && code) bestAt = n;
      if (!code && !t) next = null; // no program (cut off, or a review that found nothing): the build ends
      else if (problems && fixes < MOST_FIXES) { fixes += 1; next = 'test'; }
      else if (!problems && t && t.state !== 'skipped' && plan && reviews < PRO_REVIEWS) { reviews += 1; next = 'review'; }
      else if (problems && bestAt >= 0 && bestAt !== n) { kept = true; next = null; }
    } else if (problems && fixes < MOST_FIXES) { fixes += 1; next = 'test'; }
    if (!next) break;
    // The app's message (app.js: sendFix, reportText): a test report, or a review.
    const report = { role: 'user', kind: 'test', source: next, title: program.programTitle(history.current), errors: next === 'test' ? t?.errors || [] : [], failed: next === 'test' ? failed : [], steps: next === 'test' ? t?.steps || 0 : 0, text: '' };
    msgs.push(report);
    if (next === 'review' || needsProgramCopy(msgs)) report.program = program.programHistory(msgs).current;
    report.text = testing.reportText(report);
  }
  // The program the person ends with, and whether it works: a pro build that broke a program
  // that passed ends with the version that passed.
  const tested = steps.filter((s) => s.test && s.test.state !== 'skipped');
  const final = kept ? steps[bestAt] : tested.at(-1);
  const first = steps[0] || {};
  const row = {
    id: task.id, set: task.set, ask: task.ask, plan, steps, kept,
    firstProgram: Boolean(first.test), firstPassed: first.test?.state === 'passed', firstWorks: Boolean(first.works?.ok),
    finalPassed: final?.test?.state === 'passed', finalWorks: Boolean(final?.works?.ok),
    fixes, reviews, tokens: steps.reduce((k, s) => k + (s.tokens || 0) + (s.planTokens || 0), 0), s: Math.round(steps.reduce((k, s) => k + (s.s || 0), 0)),
  };
  rows.push(row);
  if (OUT) await appendFile(OUT, `${JSON.stringify(row)}\n`);
}
if (browser) await browser.close();

const count = (set, key) => {
  const r = rows.filter((x) => !set || x.set === set);
  const n = r.filter((x) => x[key]).length;
  return r.length ? `${n}/${r.length}` : '-';
};
for (const set of [...new Set(rows.map((r) => r.set)), '']) {
  const r = rows.filter((x) => !set || x.set === set);
  if (!r.length || (!set && new Set(rows.map((x) => x.set)).size < 2)) continue;
  console.log(`\n${set || 'all'}: first try: a program ${count(set, 'firstProgram')}, passed the app's test ${count(set, 'firstPassed')}, works ${count(set, 'firstWorks')}`
    + `${MOST_FIXES || PRO ? ` · in the end: passed ${count(set, 'finalPassed')}, works ${count(set, 'finalWorks')}` : ''}`
    + ` · cut off ${r.filter((x) => x.steps.some((s) => s.cut)).length} · ${Math.round(r.reduce((n, x) => n + x.tokens, 0) / r.length)} tokens and ${Math.round(r.reduce((n, x) => n + x.s, 0) / r.length)} s a task`);
}

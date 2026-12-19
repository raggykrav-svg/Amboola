// A small, safe Markdown renderer for the AI's replies.
// All text is escaped before it becomes HTML, raw HTML in a reply is shown as
// text (never run), and only https:// links become clickable. Pictures Amboola
// draws (```svg blocks) are shown as images, where SVG can't run anything, and
// the changes it makes to a program (```edit blocks) as cards with their diff.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ESC[c]);
}

function safeUrl(url) {
  const u = String(url).trim();
  return /^https:\/\/[^\s<>"'`]+$/i.test(u) ? u : null;
}

const link = (href, inner) =>
  `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;

// Inline Markdown: `code`, [links](https://...), bare https links, **bold**,
// *italic*, _italic_, ~~strike~~.
export function inline(text) {
  const slots = [];
  const hold = (html) => `\u0000${slots.push(html) - 1}\u0000`;
  let s = String(text).replace(/\u0000/g, '');
  s = s.replace(/``([^`]+?)``|`([^`\n]+)`/g, (_, a, b) => hold(`<code>${escapeHtml(a ?? b)}</code>`));
  s = s.replace(/\[([^\]\n]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"\n]*")?\s*\)/g, (_, label, url) => {
    const href = safeUrl(url);
    return hold(href ? link(href, inline(label)) : inline(label));
  });
  s = s.replace(/https:\/\/[^\s<>"'`\u0000]*[^\s<>"'`\u0000.,;:!?)\]}*_]/g, (url) => hold(link(url, escapeHtml(url))));
  s = escapeHtml(s);
  s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g, '$1<strong>$2</strong>');
  s = s.replace(/(^|[^\w*])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![\w*])/g, '$1<em>$2</em>');
  s = s.replace(/(^|[^\w])_(?=[^\s_])([^_\n]*?[^\s_])_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => slots[Number(n)]);
}

const FENCE_RE = /^ {0,3}(`{3,}|~{3,})\s*([\w+#.-]*)[^`]*$/;
const HEADING_RE = /^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
const HR_RE = /^ {0,3}([-*_])( *\1){2,} *$/;
const QUOTE_RE = /^ {0,3}>/;
const LIST_RE = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const TABLE_SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const indentOf = (line) => line.match(/^\s*/)[0].replace(/\t/g, '    ').length;
const isTableStart = (lines, i) =>
  lines[i].includes('|') && i + 1 < lines.length && lines[i + 1].includes('|') && TABLE_SEP_RE.test(lines[i + 1]);

function startsBlock(lines, i) {
  const line = lines[i];
  return FENCE_RE.test(line) || HEADING_RE.test(line) || HR_RE.test(line) || QUOTE_RE.test(line) ||
    LIST_RE.test(line) || isTableStart(lines, i);
}

// Code in these languages is a whole page the app can play with its Run button.
const RUNNABLE = new Set(['html', 'htm']);
const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const closeFence = (fence) => new RegExp(`^ {0,3}${fence[0] === '`' ? '`' : '~'}{${fence.length},}\\s*$`);

// The fenced code blocks in a reply, in order, found the same way blocks() finds
// them (blocks inside > quotes aside): [{ lang, code, closed }].
export function fences(src) {
  const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n');
  const found = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(FENCE_RE);
    if (!m) continue;
    const close = closeFence(m[1]);
    const code = [];
    i++;
    while (i < lines.length && !close.test(lines[i])) code.push(lines[i++]);
    found.push({ lang: m[2].toLowerCase(), code: code.join('\n'), closed: i < lines.length });
  }
  return found;
}

// A finished code block (its closing fence has arrived) gets a Run button when it
// holds a web page. The app runs it in a sandboxed frame, never in the page itself.
function codeBlock(lang, code, closed = true, opts = {}) {
  if (lang.toLowerCase() === 'svg') {
    const picture = pictureBlock(code, closed, opts);
    if (picture) return picture;
  }
  if (lang.toLowerCase() === 'edit' && !opts.quoted) {
    // The app worked out each finished edit block in order (opts.edits, see program.js).
    const edit = closed ? opts.edits?.[opts.editCount.n++] : null;
    return editBlock(code, closed, edit);
  }
  return plainCode(lang, code, closed);
}

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// Why a change to a program couldn't be applied (program.js gives the reason).
export const NOT_APPLIED = {
  missing: "its text isn't in the program",
  many: 'its text is in more than one place',
  empty: 'it has nothing to search for',
  noprogram: 'there was no program to change',
};

// Changes Amboola made to the newest program in the chat. The card says what
// happened, and Run, Changes and Copy work on the whole updated program.
function editBlock(code, closed, edit) {
  if (!closed) {
    const n = (code.match(/^\s*>{5,}\s*REPLACE\b/gim) || []).length;
    return '<div class="edit-card drafting"><span class="dots"><i></i><i></i><i></i></span>' +
      `<span>Changing the program${n ? ` · ${plural(n, 'change')} so far` : ''}</span></div>`;
  }
  if (!edit || !edit.results.length) return plainCode('edit', code, true);
  const total = edit.results.length;
  const ok = edit.results.filter((r) => r.ok).length;
  const name = edit.title ? `“${escapeHtml(edit.title)}”` : 'the program';
  const head = ok === total ? `Changed ${name} · ${plural(total, 'change')}`
    : ok ? `Changed ${name} · ${ok} of ${plural(total, 'change')}`
      : `Couldn't change ${name}`;
  const bad = edit.results.map((r, k) => (r.ok ? null : `change ${k + 1} (${NOT_APPLIED[r.why] || NOT_APPLIED.missing})`)).filter(Boolean);
  const warn = bad.length ? `<p class="edit-warn">${icon('i-alert')}<span>Not applied: ${escapeHtml(bad.join('; '))}.</span></p>` : '';
  const acts = (ok ? `<button type="button" class="run-code">${icon('i-play')}Run</button>` : '') +
    `<button type="button" class="edit-toggle" aria-expanded="false">Changes</button>` +
    (ok ? '<button type="button" class="copy-code" title="Copy the whole updated program">Copy</button>' : '');
  const diff = edit.changes.map((ch, k) => {
    const r = edit.results[k];
    const lines = (text, sign, cls) => (text === '' ? [] : text.split('\n')).map((l) => `<span class="${cls}">${sign} ${escapeHtml(l)}</span>`);
    const body = [...lines(ch.search, '-', 'del'), ...lines(ch.replace, '+', 'ins')].join(''); // each line is a block
    return `<div class="hunk${r.ok ? '' : ' bad'}"><div class="hunk-head">Change ${k + 1}${r.ok ? '' : ` · not applied: ${escapeHtml(NOT_APPLIED[r.why] || NOT_APPLIED.missing)}`}</div>` +
      `<pre><code>${body}</code></pre></div>`;
  }).join('');
  return `<div class="edit-card${ok === total ? '' : ' partly'}"><div class="code-bar"><span class="edit-name">${icon('i-code')}<span>${head}</span></span>` +
    `<span class="code-acts">${acts}</span></div>${warn}<div class="edit-diff" hidden>${diff}</div>` +
    `${ok ? plainCode('html', edit.code, true, true) : ''}</div>`;
}

function plainCode(lang, code, closed, hidden = false) {
  // A program's own test (program.js: parseTest), which the app plays after its usual test.
  const label = lang.toLowerCase() === 'test' ? 'Test steps' : escapeHtml(lang.slice(0, 20) || 'code');
  const run = closed && RUNNABLE.has(lang.toLowerCase()) && code.trim()
    ? `<button type="button" class="run-code">${icon('i-play')}Run</button>`
    : '';
  return `<div class="code"${hidden ? ' hidden' : ''}><div class="code-bar"><span>${label}</span><span class="code-acts">${run}` +
    `<button type="button" class="copy-code">Copy</button></span></div>` +
    `<pre><code>${escapeHtml(code)}</code></pre></div>`;
}

// The SVG in a picture block, tidied so every browser draws it: the namespaces it
// needs, and a size taken from its viewBox when it has none. Null if there's no SVG.
export function cleanSvg(code) {
  const text = String(code);
  const start = text.search(/<svg[\s>]/i);
  const end = text.toLowerCase().lastIndexOf('</svg>');
  if (start === -1 || end < start) return null;
  const svg = text.slice(start, end + 6);
  const open = svg.match(/^<svg\b[^>]*>/i)?.[0];
  if (!open) return null;
  let tag = open;
  const attr = (name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1];
  if (!attr('xmlns')) tag = tag.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  if (/\bxlink:/.test(svg) && !attr('xmlns:xlink')) tag = tag.replace(/^<svg/i, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  const box = (attr('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  const size = (v) => (/^\s*\d+(\.\d+)?\s*(px)?\s*$/.test(v || '') ? parseFloat(v) : 0);
  if (box.length === 4 && box[2] > 0 && box[3] > 0 && !(size(attr('width')) && size(attr('height')))) {
    tag = tag.replace(/\s(width|height)\s*=\s*["'][^"']*["']/gi, '').replace(/^<svg/i, `<svg width="${box[2]}" height="${box[3]}"`);
  }
  return tag + svg.slice(open.length);
}

// The picture's name, from its <title>.
export function svgTitle(svg) {
  const raw = String(svg).match(/<title[^>]*>([^<]{1,120})<\/title>/i)?.[1] || '';
  const named = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", '#39': "'" };
  return raw.replace(/&(lt|gt|amp|quot|apos|#39);/g, (_, e) => named[e]).replace(/\s+/g, ' ').trim();
}

// A picture Amboola drew. While it's still arriving it shows how much is drawn;
// then it becomes an <img> of the SVG as a data: URL, where SVG can't run scripts
// or load anything from the internet. Save, Share and Code sit under it.
function pictureBlock(code, closed, opts) {
  if (!closed) {
    const kb = Math.max(1, Math.round(code.length / 1024));
    return `<div class="pic drawing"><span class="dots"><i></i><i></i><i></i></span><span>Drawing a picture · ${kb} KB</span></div>`;
  }
  const svg = cleanSvg(code);
  if (!svg) return null;
  const title = svgTitle(svg) || 'A picture by Amboola';
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const save = opts.canDownload === false
    ? `<button type="button" class="pic-save">${icon('i-copy')}<span>Copy</span></button>`
    : `<button type="button" class="pic-save">${icon('i-download')}<span>Save</span></button>`;
  const share = opts.canShare ? `<button type="button" class="pic-share">${icon('i-share')}<span>Share</span></button>` : '';
  return `<figure class="pic"><button type="button" class="pic-open" aria-label="Show ${escapeHtml(title)} big">` +
    `<img src="${escapeHtml(src)}" alt="${escapeHtml(title)}"></button>` +
    `<figcaption class="pic-bar"><span class="pic-name">${escapeHtml(title)}</span>${save}${share}` +
    `<button type="button" class="pic-code" aria-expanded="false">${icon('i-code')}<span>Code</span></button></figcaption>` +
    '<p class="pic-broken">This picture has a mistake in its drawing, so it can\'t be shown. Ask Amboola to draw it again.</p>' +
    `${plainCode('svg', code, true, true)}</figure>`;
}

function splitRow(line) {
  let s = line.trim().replace(/\\\|/g, '\u0001');
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|').map((c) => c.trim().replace(/\u0001/g, '|'));
}

function table(lines, start) {
  const head = splitRow(lines[start]);
  const align = splitRow(lines[start + 1]).map((c) =>
    c.startsWith(':') && c.endsWith(':') ? ' class="c"' : c.endsWith(':') ? ' class="r"' : '');
  let i = start + 2;
  const rows = [];
  while (i < lines.length && lines[i].trim() && lines[i].includes('|')) rows.push(splitRow(lines[i++]));
  const cell = (tag, text, k) => `<${tag}${align[k] || ''}>${inline(text ?? '')}</${tag}>`;
  const html = '<div class="table-wrap"><table><thead><tr>' +
    head.map((c, k) => cell('th', c, k)).join('') + '</tr></thead><tbody>' +
    rows.map((r) => '<tr>' + head.map((_, k) => cell('td', r[k], k)).join('') + '</tr>').join('') +
    '</tbody></table></div>';
  return { html, next: i };
}

function itemHtml(lines) {
  let first = lines[0];
  let box = '';
  const task = first.match(/^\[( |x|X)\]\s+/);
  if (task) {
    box = `<span class="task${task[1] === ' ' ? '' : ' done'}" aria-hidden="true"></span>`;
    first = first.slice(task[0].length);
  }
  return box + [first, ...lines.slice(1)].map(inline).join('<br>');
}

function list(lines, start) {
  const first = lines[start].match(LIST_RE);
  const indent = indentOf(lines[start]);
  const ordered = /\d/.test(first[2]);
  const items = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j >= lines.length) { i = j; break; }
      const next = lines[j].match(LIST_RE);
      const nextIndent = indentOf(lines[j]);
      if ((next && nextIndent === indent && /\d/.test(next[2]) === ordered) || (nextIndent > indent && items.length)) {
        i = j;
        continue;
      }
      break;
    }
    const m = line.match(LIST_RE);
    const ind = indentOf(line);
    if (m && ind === indent) {
      if (/\d/.test(m[2]) !== ordered) break;
      items.push({ lines: [m[3]], nested: '' });
      i++;
    } else if (m && ind > indent && items.length) {
      const sub = list(lines, i);
      items[items.length - 1].nested += sub.html;
      i = sub.next;
    } else if (!m && ind > indent && items.length && !FENCE_RE.test(line)) {
      items[items.length - 1].lines.push(line.trim());
      i++;
    } else {
      break;
    }
  }
  const tag = ordered ? 'ol' : 'ul';
  const num = ordered ? parseInt(first[2], 10) : 1;
  const startAttr = ordered && num !== 1 ? ` start="${num}"` : '';
  const html = `<${tag}${startAttr}>` +
    items.map((it) => `<li>${itemHtml(it.lines)}${it.nested}</li>`).join('') + `</${tag}>`;
  return { html, next: i };
}

function blocks(lines, opts) {
  let out = '';
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    let m = line.match(FENCE_RE);
    if (m) {
      const close = closeFence(m[1]);
      const code = [];
      i++;
      while (i < lines.length && !close.test(lines[i])) code.push(lines[i++]);
      const closed = i < lines.length;
      i++;
      out += codeBlock(m[2], code.join('\n'), closed, opts);
      continue;
    }
    m = line.match(HEADING_RE);
    if (m) {
      const level = [3, 3, 4, 5, 6, 6][m[1].length - 1];
      out += `<h${level}>${inline(m[2])}</h${level}>`;
      i++;
      continue;
    }
    if (HR_RE.test(line)) { out += '<hr>'; i++; continue; }
    if (QUOTE_RE.test(line)) {
      const inner = [];
      while (i < lines.length && QUOTE_RE.test(lines[i])) inner.push(lines[i++].replace(/^ {0,3}> ?/, ''));
      out += `<blockquote>${blocks(inner, { ...opts, quoted: true })}</blockquote>`;
      continue;
    }
    if (isTableStart(lines, i)) {
      const t = table(lines, i);
      out += t.html;
      i = t.next;
      continue;
    }
    if (LIST_RE.test(line)) {
      const l = list(lines, i);
      out += l.html;
      i = l.next;
      continue;
    }
    const para = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim() && !startsBlock(lines, i)) para.push(lines[i++].trim());
    out += `<p>${para.map(inline).join('<br>')}</p>`;
  }
  return out;
}

// opts.canDownload: false shows Copy instead of Save under pictures.
// opts.canShare: true adds a Share button under pictures.
// opts.edits: the app's results for this reply's finished ```edit blocks, in order.
export function renderMarkdown(src, opts = {}) {
  return blocks(String(src ?? '').replace(/\r\n?/g, '\n').split('\n'), { ...opts, editCount: { n: 0 } });
}

// A small, safe Markdown renderer for the AI's replies.
// All text is escaped before it becomes HTML, raw HTML in a reply is shown as
// text (never run), and only https:// links become clickable.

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
const RUNNABLE = new Set(['html', 'htm', 'svg']);

// A finished code block (its closing fence has arrived) gets a Run button when it
// holds a web page. The app runs it in a sandboxed frame, never in the page itself.
function codeBlock(lang, code, closed = true) {
  const label = escapeHtml(lang.slice(0, 20) || 'code');
  const run = closed && RUNNABLE.has(lang.toLowerCase()) && code.trim()
    ? '<button type="button" class="run-code"><svg aria-hidden="true"><use href="#i-play"/></svg>Run</button>'
    : '';
  return `<div class="code"><div class="code-bar"><span>${label}</span><span class="code-acts">${run}` +
    `<button type="button" class="copy-code">Copy</button></span></div>` +
    `<pre><code>${escapeHtml(code)}</code></pre></div>`;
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

function blocks(lines) {
  let out = '';
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    let m = line.match(FENCE_RE);
    if (m) {
      const fence = m[1];
      const close = new RegExp(`^ {0,3}${fence[0] === '`' ? '`' : '~'}{${fence.length},}\\s*$`);
      const code = [];
      i++;
      while (i < lines.length && !close.test(lines[i])) code.push(lines[i++]);
      const closed = i < lines.length;
      i++;
      out += codeBlock(m[2], code.join('\n'), closed);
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
      out += `<blockquote>${blocks(inner)}</blockquote>`;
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

export function renderMarkdown(src) {
  return blocks(String(src ?? '').replace(/\r\n?/g, '\n').split('\n'));
}

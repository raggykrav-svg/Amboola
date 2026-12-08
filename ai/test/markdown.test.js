import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, inline, escapeHtml } from '../markdown.js';

test('raw HTML in a reply is shown as text, never run', () => {
  const html = renderMarkdown('<script>alert(1)</script> <img src=x onerror=alert(1)>');
  assert.ok(!html.includes('<script'));
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;script&gt;'));
});

test('only https links become clickable', () => {
  assert.ok(!inline('[click](javascript:alert(1))').includes('<a'));
  assert.ok(!inline('[click](http://example.com)').includes('<a'));
  assert.ok(!inline('[click](data:text/html,hi)').includes('<a'));
  const ok = inline('[Amboola](https://example.com/a?b=1&c=2)');
  assert.match(ok, /<a href="https:\/\/example\.com\/a\?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">Amboola<\/a>/);
});

test('quotes cannot break out of a link', () => {
  const a = inline('[x](https://example.com/"onmouseover="alert(1))');
  assert.ok(!/<a [^>]*onmouseover/.test(a));
  const b = inline('see https://example.com/"><img src=x onerror=alert(1)>');
  assert.ok(!b.includes('<img'));
  assert.match(b, /href="https:\/\/example\.com\/"/);
});

test('placeholder characters in the text cannot pull in other HTML', () => {
  const html = inline('a \u00000\u0000 b `code`');
  assert.equal(html, 'a 0 b <code>code</code>');
});

test('bare links stop before trailing punctuation', () => {
  const html = inline('Read https://example.com/page.');
  assert.match(html, /href="https:\/\/example\.com\/page"/);
  assert.ok(html.endsWith('</a>.'));
});

test('bold, italics, strike and code', () => {
  assert.equal(inline('**bold** and *it* and _it_ and ~~no~~'),
    '<strong>bold</strong> and <em>it</em> and <em>it</em> and <del>no</del>');
  assert.equal(inline('`a < b`'), '<code>a &lt; b</code>');
  assert.equal(inline('snake_case_name stays'), 'snake_case_name stays');
  assert.equal(inline('2 * 3 * 4'), '2 * 3 * 4');
});

test('code blocks are escaped and get a copy button', () => {
  const html = renderMarkdown('```js\nlet a = "<b>";\n```');
  assert.match(html, /<div class="code"><div class="code-bar"><span>js<\/span><span class="code-acts"><button type="button" class="copy-code">Copy<\/button><\/span><\/div>/);
  assert.ok(html.includes('<pre><code>let a = &quot;&lt;b&gt;&quot;;</code></pre>'));
  assert.ok(!html.includes('run-code'));
});

test('a finished web page gets a Run button, a half-written one does not', () => {
  const page = '<!DOCTYPE html>\n<html><body><script>go()</script></body></html>';
  const done = renderMarkdown('Here:\n\n```html\n' + page + '\n```\n\nHave fun!');
  assert.match(done, /<button type="button" class="run-code">.*Run<\/button><button type="button" class="copy-code">/);
  assert.ok(done.includes('&lt;script&gt;go()&lt;/script&gt;'));
  assert.ok(!done.includes('<script>'));
  const streaming = renderMarkdown('```html\n' + page);
  assert.ok(streaming.includes('copy-code'));
  assert.ok(!streaming.includes('run-code'));
  assert.ok(!renderMarkdown('```html\n\n```').includes('run-code'));
});

test('headings, lists, quotes and rules', () => {
  assert.equal(renderMarkdown('# Title'), '<h3>Title</h3>');
  assert.equal(renderMarkdown('- a\n- b'), '<ul><li>a</li><li>b</li></ul>');
  assert.equal(renderMarkdown('3. c\n4. d'), '<ol start="3"><li>c</li><li>d</li></ol>');
  assert.equal(renderMarkdown('- a\n  - b\n- c'), '<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>');
  assert.ok(renderMarkdown('- [x] done').includes('class="task done"'));
  assert.equal(renderMarkdown('> quoted'), '<blockquote><p>quoted</p></blockquote>');
  assert.equal(renderMarkdown('---'), '<hr>');
});

test('tables keep their alignment', () => {
  const html = renderMarkdown('| Day | Time |\n| --- | ---: |\n| Mon | 10 min |');
  assert.ok(html.startsWith('<div class="table-wrap"><table>'));
  assert.ok(html.includes('<th>Day</th><th class="r">Time</th>'));
  assert.ok(html.includes('<td>Mon</td><td class="r">10 min</td>'));
});

test('paragraph lines are kept apart', () => {
  assert.equal(renderMarkdown('one\ntwo\n\nthree'), '<p>one<br>two</p><p>three</p>');
  assert.equal(escapeHtml(`"'&`), '&quot;&#39;&amp;');
});

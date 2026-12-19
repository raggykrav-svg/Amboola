import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, inline, escapeHtml, cleanSvg, svgTitle } from '../markdown.js';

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

// The page's own icons are inline <svg><use></svg>; anything else would be live SVG.
const withoutIcons = (html) => html.replace(/<svg aria-hidden="true"><use href="#i-[a-z-]+"\/><\/svg>/g, '');

test('a finished svg block is shown as a picture, never as live SVG', () => {
  const svg = '<svg viewBox="0 0 10 10"><title>Red "dot"</title><script>alert(1)</script><circle r="4" onload="alert(2)"/></svg>';
  const html = renderMarkdown('Here:\n\n```svg\n' + svg + '\n```\n\nLike it?');
  assert.match(html, /<figure class="pic"><button type="button" class="pic-open"/);
  assert.ok(!/<svg|<script|<circle/i.test(withoutIcons(html)));
  const src = html.match(/<img src="([^"]+)"/)[1];
  assert.ok(src.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.ok(!/["<>\s]/.test(src));
  assert.ok(decodeURIComponent(src.split(',')[1]).startsWith('<svg width="10" height="10" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">'));
  assert.match(html, /alt="Red &quot;dot&quot;"/);
  // The code is one tap away (Code), escaped and hidden.
  assert.match(html, /<div class="code" hidden>/);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.endsWith('<p>Like it?</p>'));
});

test('a picture still arriving shows how much is drawn, not code', () => {
  const html = renderMarkdown('```svg\n<svg viewBox="0 0 10 10"><rect');
  assert.match(html, /<div class="pic drawing">.*Drawing a picture · 1 KB/);
  assert.ok(!html.includes('&lt;svg'));
});

test('pictures get Save, or Copy where downloads are blocked, and Share where it works', () => {
  const pic = '```svg\n<svg viewBox="0 0 4 4"></svg>\n```';
  assert.match(renderMarkdown(pic), /class="pic-save">.*?<span>Save<\/span>/);
  assert.match(renderMarkdown(pic, { canDownload: false }), /class="pic-save">.*?<span>Copy<\/span>/);
  assert.ok(!renderMarkdown(pic).includes('pic-share'));
  assert.ok(renderMarkdown(pic, { canShare: true }).includes('class="pic-share"'));
  assert.ok(renderMarkdown('> quoted\n> ```svg\n> <svg viewBox="0 0 4 4"></svg>\n> ```', { canDownload: false }).includes('<span>Copy</span>'));
  // An svg block with no SVG in it stays code, and SVG code no longer gets a Run button.
  const notPic = renderMarkdown('```svg\nnot a picture\n```');
  assert.match(notPic, /<div class="code"><div class="code-bar"><span>svg<\/span>/);
  assert.ok(!notPic.includes('run-code'));
});

test('cleanSvg adds what browsers need to draw a picture', () => {
  assert.equal(
    cleanSvg('Sure! <svg viewBox="0,0,64,32" width="100%"><use xlink:href="#a"/></svg> Done.'),
    '<svg width="64" height="32" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns="http://www.w3.org/2000/svg" viewBox="0,0,64,32"><use xlink:href="#a"/></svg>',
  );
  const sized = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" stroke-width="2"></svg>';
  assert.equal(cleanSvg(sized), sized);
  assert.equal(cleanSvg('<div>no picture</div>'), null);
  assert.equal(cleanSvg('<svg viewBox="0 0 4 4">'), null);
  assert.equal(svgTitle('<svg><title> Fox &amp; hound &lt;3 </title></svg>'), 'Fox & hound <3');
  assert.equal(svgTitle('<svg></svg>'), '');
});

test('an edit block shows as a card with the result of each change', () => {
  const block = '```edit\n<<<<<<< SEARCH\nconst a = 1;\n=======\nconst a = 2;\n>>>>>>> REPLACE\n<<<<<<< SEARCH\nnope\n=======\n<b>x</b>\n>>>>>>> REPLACE\n```';
  const edits = [{
    changes: [{ search: 'const a = 1;', replace: 'const a = 2;' }, { search: 'nope', replace: '<b>x</b>' }],
    results: [{ ok: true, line: 3 }, { ok: false, why: 'missing' }],
    code: '<title>Game</title><script>const a = 2;</script>',
    title: 'Game',
  }];
  const html = renderMarkdown(`Done.\n\n${block}`, { edits });
  assert.match(html, /class="edit-card partly"/);
  assert.match(html, /Changed “Game” · 1 of 2 changes/);
  assert.match(html, /Not applied: change 2 \(its text isn&#39;t in the program\)/);
  assert.match(html, /class="run-code"/);
  assert.match(html, /<span class="del">- const a = 1;<\/span><span class="ins">\+ const a = 2;<\/span>/);
  assert.ok(!html.includes('<b>x</b>'), 'the changes are escaped');
  assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/);
});

test('an edit block still arriving shows progress, and one with nothing applied has no Run', () => {
  const drafting = renderMarkdown('```edit\n<<<<<<< SEARCH\na\n=======\nb\n>>>>>>> REPLACE\n<<<<<<< SEARCH\n');
  assert.match(drafting, /edit-card drafting/);
  assert.match(drafting, /Changing the program · 1 change so far/);
  const none = renderMarkdown('```edit\n<<<<<<< SEARCH\na\n=======\nb\n>>>>>>> REPLACE\n```', {
    edits: [{ changes: [{ search: 'a', replace: 'b' }], results: [{ ok: false, why: 'noprogram' }], code: '', title: '' }],
  });
  assert.match(none, /Couldn't change the program/);
  assert.match(none, /there was no program to change/);
  assert.ok(!none.includes('run-code'));
  // Without the app's results (as in a quoted reply), it's plain code.
  assert.match(renderMarkdown('```edit\nx\n```'), /<pre/);
});

test('a program\'s own test block is labelled Test steps, with no Run button', () => {
  const html = renderMarkdown('```test\nclick "Start"\nsee change\n```');
  assert.match(html, /<div class="code-bar"><span>Test steps<\/span>/);
  assert.match(html, /click &quot;Start&quot;\nsee change/);
  assert.doesNotMatch(html, /run-code/);
});

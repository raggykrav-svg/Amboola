// Amboola's fact book and fact checks (facts/): what 2.1 and 4.4 look up before they
// answer a question of fact or a sum. The book's search, the calculator, which messages
// are questions, the Wikipedia lookup (with a stand-in for Wikipedia) and follow-ups.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  terms, makeBook, loadBook, searchBook, calculate, kindOf, wikiSearchWords, wikiSubject, lookUpWikipedia, findFacts,
} from '../facts/facts.js';

const read = (file) => fs.promises.readFile(new URL(`../facts/${file}`, import.meta.url), 'utf8');
const book = await loadBook(read);
const top = (q) => searchBook(book, q)[0]?.text || '';

// A stand-in for Wikipedia's search: answers from the pages given, and remembers what it was asked.
function fakeWikipedia(pages) {
  const asked = [];
  const fetch = async (url) => {
    const u = new URL(url);
    asked.push(u);
    const words = (u.searchParams.get('gsrsearch') || '').toLowerCase();
    const found = pages
      .filter((p) => p.for.some((w) => words.includes(w)))
      .map((p, i) => ({ title: p.title, index: i + 1, extract: p.extract, fullurl: `https://en.wikipedia.org/wiki/${p.title.replace(/ /g, '_')}` }));
    return new Response(JSON.stringify({ query: { pages: found } }), { status: 200 });
  };
  return { fetch, asked };
}

test('words: synonyms, plurals, "the U.S." and World War II become the same words', () => {
  const sorted = (text) => terms(text).sort();
  assert.deepEqual(sorted('What is the biggest country?'), sorted('which country is largest'));
  assert.deepEqual(terms('the U.S.'), ['usa']);
  assert.deepEqual(terms('the United States of America'), ['usa']);
  assert.deepEqual(terms('World War II'), terms('the second world war'));
  assert.deepEqual(terms('how many people live in Japan'), terms('population of japan'));
  assert.deepEqual(terms('1066 and 2000'), ['1066', '2000'], 'numbers stay whole');
  assert.notDeepEqual(terms('France'), terms('franc'), 'France is not the franc');
  assert.deepEqual(terms('what does NASA stand for'), ['nasa']);
});

test('the book has the countries, the states, the elements and the everyday facts', () => {
  const lines = book.entries.length;
  assert.ok(lines > 600, `${lines} lines`);
  assert.match(top('what is the capital of australia'), /Canberra/);
  assert.match(top('capital of france'), /^France: capital Paris/);
  assert.match(top('what is the capital of the state of florida'), /Tallahassee/);
  assert.match(top('what is the chemical symbol for gold'), /symbol Au/);
  assert.match(top('who invented the telephone'), /Alexander Graham Bell/);
  assert.match(top('how many people live in japan'), /Japan/);
  assert.match(top('what currency does japan use'), /yen/);
  assert.match(top('who painted the mona lisa'), /Leonardo da Vinci/);
  assert.match(top('what is the largest planet'), /Jupiter/);
  assert.match(top('what happened in 1066'), /Hastings/);
});

test('the book finds nothing for what it doesn\'t know, or for questions with nothing to look up', () => {
  assert.deepEqual(searchBook(book, 'who won the 1987 tiddlywinks championship in Peru'), []);
  assert.deepEqual(searchBook(book, 'how many people?'), [], 'only "how many people": too little');
  assert.deepEqual(searchBook(book, 'and times 9?'), [], 'a small number alone is not a question');
  assert.deepEqual(searchBook(null, 'capital of france'), []);
  // A line that only mentions the one thing asked about isn't about it: Wikipedia is asked too.
  const nasa = searchBook(book, 'what does nasa stand for');
  assert.ok(nasa.every((f) => f.cover < 0.8));
});

test('a made-up book: a line must have the question\'s most telling word, best lines first', () => {
  const small = makeBook(`# Rivers
The Nile is the longest river in Africa.
The Thames is the longest river entirely in England. || uk
# Mountains
Ben Nevis is the highest mountain in the United Kingdom.`);
  assert.match(searchBook(small, 'longest river in the uk')[0].text, /Thames/);
  assert.match(searchBook(small, 'what is the tallest mountain in the uk?')[0].text, /Ben Nevis/);
  assert.match(searchBook(small, 'longest river in africa')[0].text, /Nile/);
  assert.deepEqual(searchBook(small, 'longest river in brazil'), [], 'not the Nile for Brazil');
});

test('the calculator: sums in words and signs, percentages, powers, roots', () => {
  assert.deepEqual(calculate('what is 7 times 8'), { shown: '7 × 8', result: '56' });
  assert.equal(calculate('12x12').result, '144');
  assert.equal(calculate('what is 17 * 23').result, '391');
  assert.equal(calculate('what is 1,234 + 5,678').result, '6,912');
  assert.deepEqual(calculate('what is 15% of 200'), { shown: '15% of 200', result: '30' });
  assert.deepEqual(calculate('what is 3/4 of 60'), { shown: '3/4 of 60', result: '45' });
  assert.equal(calculate('whats 0.1 + 0.2').result, '0.3', 'no 0.30000000000000004');
  assert.equal(calculate('2 to the power of 10').result, '1,024');
  assert.equal(calculate('what is the square root of 144').result, '12');
  assert.equal(calculate('what is half of 50').result, '25');
  assert.equal(calculate('what is 100 divided by 8').result, '12.5');
  assert.equal(calculate('what is 2 + 3 * 4').result, '14', 'times before plus');
  assert.equal(calculate('what is 5 divided by 0').result, "not defined: you can't divide by zero");
  assert.equal(calculate('what is 123456789 * 987654321').result, 'about 1.219326 × 10^17');
});

test('the calculator leaves dates, phone numbers and spans of years alone', () => {
  assert.equal(calculate('my birthday is 12/05'), null);
  assert.equal(calculate('call me on 555-1234'), null);
  assert.equal(calculate('world war 2 was 1939-1945'), null);
  assert.equal(calculate('who invented the telephone'), null);
});

test('which messages are questions of fact, sums or chat', () => {
  for (const m of ['what is the capital of australia', 'who invented the telephone?', 'capital of florida', 'in which country is the taj mahal',
    'hi, who invented the telephone?', 'ok what is the capital of france', 'tell me about the moon', 'how tall is mount everest']) {
    assert.equal(kindOf(m), 'fact', m);
  }
  for (const m of ['what is 7 times 8', 'hey whats 12x12', '15% of 80']) assert.equal(kindOf(m), 'math', m);
  for (const m of ['hello', 'thanks!', 'who are you?', 'are you chatgpt', 'what time is it', "what's the weather like today",
    'tell me a short story about a dragon', 'tell me a joke', 'write a poem about cats', 'i feel sad today', 'how do i make friends',
    'make me a snake game', 'what can you do', `explain this:\n\`\`\`js\nlet a = 1;\n\`\`\``]) {
    assert.equal(kindOf(m), 'chat', m);
  }
});

test('the words sent to Wikipedia: the question without its question words', () => {
  assert.equal(wikiSearchWords('Who invented the bicycle?'), 'invented bicycle');
  assert.equal(wikiSubject('who invented the bicycle'), 'bicycle');
  assert.equal(wikiSubject('what does nasa stand for'), 'nasa');
  assert.equal(wikiSubject('what is the fastest snake'), 'snake');
  // Wikipedia's search takes "uk" for the start of "Ukraine", so the names go in full.
  assert.equal(wikiSearchWords('what is the longest river in the uk'), 'longest river United Kingdom');
  assert.equal(wikiSearchWords('who was the first president of the U.S.?'), 'first president United States');
  assert.equal(wikiSearchWords('tell me about ukraine'), 'ukraine');
});

test('Wikipedia: the article that covers the question, its first sentence and the ones that fit', async () => {
  const wiki = fakeWikipedia([
    { for: ['bicycle'], title: 'Bicycle', extract: 'A bicycle, also called a pedal cycle, bike or cycle, is a human-powered vehicle. Bicycles were introduced in the 19th century in Europe.' },
    { for: ['invented', 'bicycle'], title: 'Karl Drais', extract: 'Karl Drais (German: [kaʁl dʁaɪ̯s]; 29 April 1785 – 10 December 1851) was a German inventor. He is regarded as the inventor of the bicycle. He was born in Karlsruhe.' },
  ]);
  const found = await lookUpWikipedia('who invented the bicycle', { fetch: wiki.fetch });
  assert.equal(found.title, 'Karl Drais', 'who-questions are answered by an article about a person');
  assert.equal(found.url, 'https://en.wikipedia.org/wiki/Karl_Drais');
  assert.match(found.text, /^Karl Drais was a German inventor\. He is regarded as the inventor of the bicycle\.$/, 'the pronunciation is left out');
  // It only sends the question: three searches, nothing else about the person.
  assert.ok(wiki.asked.length <= 3);
  for (const u of wiki.asked) {
    assert.equal(u.origin + u.pathname, 'https://en.wikipedia.org/w/api.php');
    assert.ok(['who invented the bicycle', 'invented bicycle', 'bicycle'].includes(u.searchParams.get('gsrsearch')), u.searchParams.get('gsrsearch'));
  }
});

test('Wikipedia: sentences with "No. 14" and "U.S." stay whole; "-est" questions need an article that says it', async () => {
  const sonata = fakeWikipedia([{ for: ['moonlight'], title: 'Piano Sonata No. 14 (Beethoven)', extract: 'The Piano Sonata No. 14 in C♯ minor, Op. 27, No. 2, is a piano sonata composed by Ludwig van Beethoven. It is known as the Moonlight Sonata.' }]);
  const found = await lookUpWikipedia('who composed the moonlight sonata', { fetch: sonata.fetch });
  assert.match(found.text, /^The Piano Sonata No\. 14 in C♯ minor, Op\. 27, No\. 2, is a piano sonata composed by Ludwig van Beethoven\./);
  const rivers = fakeWikipedia([
    { for: ['river'], title: 'Mekong', extract: 'The Mekong (UK: mee-KONG, US: may-KAWNG) is a river in Southeast Asia. It is the longest river in the region.' },
    { for: ['river'], title: 'Par River, Cornwall', extract: 'The Par River is a river in Cornwall, in the United Kingdom.' },
  ]);
  assert.equal(await lookUpWikipedia('what is the longest river in the uk', { fetch: rivers.fetch }), null,
    'not the Mekong (its "UK:" is how to say it) and not a river that isn\'t the longest');
});

test('Wikipedia: nothing when it fails, is slow, or the question isn\'t in English', async () => {
  const broken = async () => { throw new Error('offline'); };
  assert.equal(await lookUpWikipedia('who invented the bicycle', { fetch: broken }), null);
  const slow = (url, { signal }) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
  const t0 = Date.now();
  assert.equal(await lookUpWikipedia('who invented the bicycle', { fetch: slow, timeoutMs: 50 }), null);
  assert.ok(Date.now() - t0 < 2000, 'it gives up after its time');
  let asked = 0;
  assert.equal(await lookUpWikipedia('自転車を発明したのは誰ですか', { fetch: async () => { asked++; } }), null);
  assert.equal(asked, 0);
});

test('findFacts: the calculator for sums, the book for facts, Wikipedia only when the book has nothing good', async () => {
  const wiki = fakeWikipedia([{ for: ['snake'], title: 'Black mamba', extract: 'The black mamba is a venomous snake. It is the fastest snake in Africa, reaching 16 km/h.' }]);
  assert.deepEqual(await findFacts('what is 7 times 8', { book }), { kind: 'math', facts: [{ source: 'calculator', text: 'Calculator: 7 × 8 = 56' }] });
  const canberra = await findFacts('what is the capital of australia', { book, online: true, fetch: wiki.fetch });
  assert.equal(canberra.kind, 'fact');
  assert.ok(canberra.facts.length && canberra.facts.every((f) => f.source === 'book'));
  assert.equal(wiki.asked.length, 0, 'the book had it: Wikipedia isn\'t asked');
  const snake = await findFacts('what is the fastest snake', { book, online: true, fetch: wiki.fetch });
  assert.deepEqual(snake.facts.at(-1), {
    source: 'wikipedia', title: 'Black mamba', url: 'https://en.wikipedia.org/wiki/Black_mamba',
    text: 'Wikipedia, "Black mamba": The black mamba is a venomous snake. It is the fastest snake in Africa, reaching 16 km/h.',
  });
  // Offline (or switched off in Settings), and for anything that isn't a question of fact, nobody is asked.
  const before = wiki.asked.length;
  assert.deepEqual((await findFacts('what is the fastest snake', { book, online: false, fetch: wiki.fetch })).facts, []);
  for (const m of ['i feel sad today', 'tell me a story about a snake', 'who are you', 'what is 2+2']) {
    assert.notEqual((await findFacts(m, { book, online: true, fetch: wiki.fetch })).kind, 'fact', m);
  }
  assert.equal(wiki.asked.length, before);
});

test('findFacts: follow-ups are looked up with the question before them', async () => {
  const facts = async (message, previous) => (await findFacts(message, { book, previous })).facts.map((f) => f.text).join(' ');
  assert.match(await facts('and its population?', 'what is the capital of france'), /^France: .*population about 66/);
  assert.match(await facts('who wrote it?', 'what is harry potter'), /J\.K\. Rowling/);
  assert.match(await facts('tell me more', 'who invented the telephone'), /Bell/);
  const france = await facts('what about france?', 'what is the capital of germany');
  assert.match(france, /France: capital Paris/);
  assert.doesNotMatch(france, /Germany/, 'a new subject is looked up on its own');
});

test('the offline app keeps the fact book', () => {
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of ['facts/facts.js', 'facts/general.txt', 'facts/world.txt']) assert.ok(sw.includes(`'${f}'`), `sw.js keeps ${f}`);
});

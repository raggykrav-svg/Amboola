// Pictures from the web (pictures.js): what counts as asking to see something real,
// and how the pictures are found on Wikipedia (with a stand-in for Wikipedia).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pictureAsk, findPictures, pictureNote, wikimediaUrl, MOST } from '../pictures.js';
import { openSystem } from '../open/prompt.js';

test('asking to see something real is a picture from the web; asking to draw one is not', () => {
  const seen = {
    'show me a picture of a tiger': ['tiger', false],
    'Can you send me photos of the Eiffel Tower please?': ['Eiffel Tower', true],
    'what does a narwhal look like?': ['narwhal', false],
    'picture of the moon': ['moon', false],
    'show me a tiger': ['tiger', false],
    'pictures of tigers': ['tigers', true],
    'i want a picture of a horse': ['horse', false],
    'can i see a pic of a red panda': ['red panda', false],
    'show me the eiffel tower': ['eiffel tower', false],
    'how does saturn look?': ['saturn', false],
    'hey amboola, find me some cute photos of baby otters': ['baby otters', true],
    'Show me a picture of Al Gore': ['Al Gore', false],
    'show me a picture of a sextant': ['sextant', false],
    'show me pictures of money': ['money', true],
    'what does a black hole look like?': ['black hole', false],
  };
  for (const [ask, [subject, many]] of Object.entries(seen)) {
    const got = pictureAsk(ask);
    assert.ok(got, ask);
    assert.equal(got.subject, subject, ask);
    assert.equal(got.many, many, ask);
  }
  assert.equal(pictureAsk('what does a narwhal look like?').asked, 'a narwhal');
  for (const ask of ['draw me a picture of a cat', 'make an image of a castle', 'can you draw a tiger', 'create a picture of a dragon',
    'show me how to code', 'what would the world look like without bees', 'show me a cool game', 'how do I look?',
    'what does it look like', 'send me a message', 'take a picture of me', 'the big picture', 'show me a picture of my house',
    'show me your code', 'show me something cool', 'what is a tiger?', 'tell me about the moon', 'show me a naked person',
    'add a picture of a cat to my website', '```\nshow me a picture of a cat\n```',
    'show me some love', 'show me the money', 'what does the future look like?', 'show me a video of a cat',
    'show me a timeline of ww2', 'show me a graph of sales', 'show me a meme', 'send me a gif of a dancing cat']) {
    assert.equal(pictureAsk(ask), null, ask);
  }
});

// A stand-in for Wikipedia's API, answering as the real one does (pictures come from
// thumb.wikimedia.org or upload.wikimedia.org, with tags saying where the link was found).
function fakeWikipedia({ pages, files, order = files.map((f) => f.title.slice(5)) }) {
  const asked = [];
  const fetch = async (url) => {
    const u = new URL(url);
    const q = Object.fromEntries(u.searchParams);
    asked.push(q);
    assert.equal(u.origin + u.pathname, 'https://en.wikipedia.org/w/api.php');
    assert.equal(q.origin, '*');
    let body;
    if (q.generator === 'search') body = { query: { pages } };
    else if (q.action === 'parse') body = { parse: { title: q.page, images: order.map((n) => n.replace(/ /g, '_')) } };
    else if (q.prop === 'imageinfo') {
      const want = q.titles.split('|').map((t) => t.replace(/_/g, ' '));
      body = { query: { pages: files.filter((f) => want.includes(f.title)).reverse() } }; // in no particular order
    } else body = {};
    return { ok: true, json: async () => body };
  };
  return { fetch, asked };
}
const commons = (name) => `https://commons.wikimedia.org/wiki/File:${name.replace(/ /g, '_')}`;
const thumb = (name) => `https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/${name.replace(/ /g, '_')}/960px-${name.replace(/ /g, '_')}?utm_source=en.wikipedia.org&utm_campaign=imageinfo&utm_content=thumbnail`;
const file = (name, { w = 3000, h = 2000, mime = 'image/jpeg', where = commons(name), artist = '<a href="//commons.wikimedia.org/wiki/User:Jane">Jane Doe</a>', license = 'CC BY-SA 4.0', url = thumb(name) } = {}) => ({
  title: `File:${name}`,
  imageinfo: [{ url, thumburl: url, thumbwidth: 960, thumbheight: Math.round(960 * h / w), width: w, height: h, mime, descriptionurl: where,
    extmetadata: { Artist: { value: artist }, LicenseShortName: { value: license } } }],
});
const TIGER_PAGES = [
  { index: 1, title: 'Tiger shark', pageimage: 'Tiger_shark.jpg', thumbnail: { source: thumb('Tiger shark.jpg') }, description: 'Species of shark', fullurl: 'https://en.wikipedia.org/wiki/Tiger_shark' },
  { index: 2, title: 'Tiger', pageimage: 'Walking_tiger_female.jpg', thumbnail: { source: thumb('Walking tiger female.jpg') }, description: 'Large cat species', fullurl: 'https://en.wikipedia.org/wiki/Tiger' },
  { index: 3, title: 'Tiger (disambiguation)', pageimage: 'X.jpg', thumbnail: { source: thumb('X.jpg') }, description: 'Topics referred to by the same term' },
  { index: 4, title: 'Tigers in India', description: 'no picture' },
];
const TIGER_FILES = [
  file('Walking tiger female.jpg'),
  file('Tiger range map.png', { mime: 'image/png' }),
  file('Flag of India.svg', { mime: 'image/svg+xml' }),
  file('Tiger hunt 1.jpg'),
  file('Tiger hunt 2.jpg'),
  file('Tiger hunt 3.jpg'),
  file('Tiger panorama.jpg', { w: 9000, h: 1200 }),
  file('Bengal tiger in the grass.jpg', { artist: 'Sam Lee', license: 'Public domain', url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Bengal_tiger_in_the_grass.jpg?utm_source=en.wikipedia.org' }),
  file('Tiny tiger.jpg', { w: 200, h: 150 }),
  file('Tiger poster (non-free).jpg', { where: 'https://en.wikipedia.org/wiki/File:Tiger_poster_(non-free).jpg', license: 'Fair use' }),
  file('Tiger skeleton.jpg'),
  file('Tiger swimming.jpg'),
  file('Tigress with cubs.jpg', { url: 'https://example.com/tigress.jpg' }),
  file('Siberian tiger cub.jpg'),
];

test('a picture from the web: the main picture of the best article, from Wikimedia Commons, with its credit', async () => {
  const wiki = fakeWikipedia({ pages: TIGER_PAGES, files: TIGER_FILES });
  const [one, ...rest] = await findPictures('tiger', { fetch: wiki.fetch });
  assert.equal(rest.length, 0, 'one picture when they ask for one');
  // "Tiger" is named with the word they asked for, so it comes before "Tiger shark".
  assert.equal(one.title, 'Tiger');
  assert.equal(one.description, 'Large cat species');
  assert.equal(one.page, 'https://en.wikipedia.org/wiki/Tiger');
  assert.equal(one.file, 'Walking tiger female');
  assert.equal(one.filePage, commons('Walking tiger female.jpg'));
  assert.equal(one.thumb, 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Walking_tiger_female.jpg/960px-Walking_tiger_female.jpg');
  assert.equal(one.artist, 'Jane Doe', 'who made it, as plain text');
  assert.equal(one.license, 'CC BY-SA 4.0');
  assert.ok(one.width > 0 && one.height > 0);
  // Only the words for what they want to see went to Wikipedia.
  assert.equal(wiki.asked[0].gsrsearch, 'tiger');
  assert.equal(wiki.asked[0].pilicense, 'free');
  assert.equal(wiki.asked.length, 2);
});

test('pictures from the web: more photos from the same article, in its order, without maps, flags, frames, strips, small or non-free ones', async () => {
  const wiki = fakeWikipedia({ pages: TIGER_PAGES, files: TIGER_FILES });
  const pictures = await findPictures('tigers', { many: true, fetch: wiki.fetch });
  const names = pictures.map((p) => p.file);
  assert.deepEqual(names, ['Walking tiger female', 'Tiger hunt 1', 'Bengal tiger in the grass', 'Tiger swimming'],
    'the main picture first, then the page\'s own order; one frame of "Tiger hunt"; no map, flag, strip, small, non-free or foreign one');
  assert.equal(pictures.length, MOST);
  assert.ok(pictures.every((p) => p.filePage.startsWith('https://commons.wikimedia.org/')));
  assert.equal(pictures[2].license, 'Public domain');
  assert.equal(pictures[2].thumb, 'https://upload.wikimedia.org/wikipedia/commons/1/12/Bengal_tiger_in_the_grass.jpg', 'without the tags Wikimedia adds');
  assert.ok(pictures.every((p) => !/utm_/.test(p.thumb)));
  assert.equal(wiki.asked.find((q) => q.action === 'parse')?.page, 'Tiger');
  assert.equal(wiki.asked.length, 3, 'search, the page\'s pictures, then who made them');
});

test('only pictures on Wikimedia\'s own servers are shown', () => {
  assert.equal(wikimediaUrl('https://thumb.wikimedia.org/a/b.jpg?utm_source=en.wikipedia.org&utm_campaign=x'), 'https://thumb.wikimedia.org/a/b.jpg');
  assert.equal(wikimediaUrl('https://upload.wikimedia.org/a/b.jpg'), 'https://upload.wikimedia.org/a/b.jpg');
  for (const bad of ['http://upload.wikimedia.org/a.jpg', 'https://upload.wikimedia.org.evil.com/a.jpg', 'https://example.com/a.jpg', 'javascript:alert(1)', '', null]) {
    assert.equal(wikimediaUrl(bad), '', String(bad));
  }
});

test('no picture: nothing on Wikipedia, a main picture that is not free to share, or words in another script', async () => {
  const none = fakeWikipedia({ pages: [{ index: 1, title: 'Zzyzx', description: 'no picture' }], files: [] });
  assert.deepEqual(await findPictures('zzyzx', { fetch: none.fetch }), []);
  const local = fakeWikipedia({ pages: [TIGER_PAGES[1]], files: [file('Walking tiger female.jpg', { where: 'https://en.wikipedia.org/wiki/File:Walking_tiger_female.jpg' })] });
  assert.deepEqual(await findPictures('tiger', { fetch: local.fetch }), []);
  const asked = fakeWikipedia({ pages: TIGER_PAGES, files: TIGER_FILES });
  assert.deepEqual(await findPictures('тигр', { fetch: asked.fetch }), []);
  assert.equal(asked.asked.length, 0);
  // Wikipedia not answering is an error the app turns into "found no picture".
  await assert.rejects(findPictures('tiger', { fetch: async () => ({ ok: false, status: 429, json: async () => ({}) }) }));
});

test('the models are told what the reply shows', () => {
  const found = { subject: 'a tiger', status: 'found', pictures: [{ title: 'Tiger' }] };
  assert.match(pictureNote(found), /found a real picture of it on Wikipedia \(from the article "Tiger"\)/);
  assert.match(pictureNote(found), /don't say you can't show pictures/);
  assert.match(pictureNote({ ...found, pictures: [{ title: 'Tiger' }, { title: 'Tiger' }] }), /2 real pictures/);
  assert.match(pictureNote({ subject: 'a tiger', status: 'none' }), /found no free picture/);
  assert.match(pictureNote({ subject: 'a tiger', status: 'off' }), /turned off in Settings/);
  assert.match(pictureNote({ subject: 'a tiger', status: 'offline' }), /offline/);
  assert.equal(pictureNote({ subject: 'a tiger', status: 'looking' }), '');
  assert.equal(pictureNote(null), '');
  // 2.1 and 4.4 read it with their instructions, after the part they keep (not in Coding mode).
  const note = pictureNote(found);
  assert.ok(openSystem({ name: 'Alex' }, { model: '4.4', level: 'fast', mode: 'chat', pictures: note }).includes(note));
  assert.ok(!openSystem({ name: 'Alex' }, { model: '4.4', level: 'fast', mode: 'coding', pictures: note }).includes(note));
});

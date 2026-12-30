import test from 'node:test';
import assert from 'node:assert/strict';
import { createGifs, readGifCities, readTenor } from '../lib/gifs.js';
import { gifPicture, readGif } from '../public/gifs.js';

const id = (letter) => letter.repeat(32);
const old = (code, page = 'http://geocities.com/fun/') => `<div class="result"><a href="https://web.archive.org/web/2009/${page}"><img width="95" height="87" src="https://blob.gifcities.org/gifcities/${code}.gif"></a></div>`;
const modern = (code, alt = 'a cat') => `<figure><img src="https://media.tenor.com/${code}AAAAM/some-cat.gif" width="180" height="136.6" alt="${alt}" loading="lazy"></figure>`;

test('reads GifCities results, once each, and leaves out obvious adult pages', () => {
  assert.deepEqual(readGifCities(old(id('A')) + old(id('A')) + old(id('B'), 'http://geocities.com/xxxpics/') + old('../../evil') + old(id('C'))), [id('A'), id('C')]);
  assert.deepEqual(readGifCities('<html>changed</html>'), []);
});

test('reads Tenor results, and not its topic pictures', () => {
  const topic = '<img class="img" src="https://media.tenor.com/topic_topicAAAAM/breakfast.gif" loading="lazy">';
  assert.deepEqual(readTenor(topic + modern('RyWAaP5mSwI') + modern('RyWAaP5mSwI') + modern('a4sm-hD7_xM') + modern('nudenudenud', 'nsfw') + modern('../evil')), ['RyWAaP5mSwI', 'a4sm-hD7_xM']);
  assert.deepEqual(readTenor('<html>changed</html>'), []);
  assert.equal(readTenor(Array.from({ length: 60 }, (_, i) => modern(`code_${String(i).padStart(6, '0')}`)).join('')).length, 24);
});

test('searches the right place, once for the same words, and says what went wrong', async () => {
  const asked = [];
  let answer = { ok: true, text: async () => old(id('A')) + modern('RyWAaP5mSwI') };
  let offline = false;
  const search = createGifs({ fetch: async (url) => { asked.push(url); if (!answer) throw new Error('timed out'); return answer; }, offline: () => offline });
  assert.deepEqual(await search('  Dancing   Baby ', 'gif'), { gifs: [id('A')] });
  assert.deepEqual(await search('dancing baby', 'gif'), { gifs: [id('A')] });
  assert.deepEqual(await search("What's up? 50% /né", 'tenor'), { gifs: ['RyWAaP5mSwI'] });
  assert.deepEqual(await search('', 'tenor'), { gifs: ['RyWAaP5mSwI'] });
  assert.deepEqual(asked, ['https://gifcities.org/search?q=dancing+baby&offset=0&page_size=40', 'https://tenor.com/search/whats-up-50-n%C3%A9-gifs', 'https://tenor.com/']);
  for (const nothing of ['', '  ', '?!', undefined, { a: 1 }]) assert.deepEqual(await search(nothing, 'gif'), { gifs: [] });
  for (const place of ['elsewhere', 'constructor', undefined]) assert.ok((await search('cat', place)).problem);
  answer = { ok: false, status: 429 };
  assert.match((await search('cat', 'tenor')).problem, /Tenor is busy/);
  answer = null;
  assert.match((await search('cat', 'gif')).problem, /did not answer/);
  offline = true;
  assert.match((await search('dog', 'tenor')).problem, /internet/);
});

test('a message only counts as a GIF if it is exactly a GIF code', () => {
  assert.deepEqual(readGif(`:gif:${id('Z')}:`), { kind: 'gif', id: id('Z') });
  assert.deepEqual(readGif(':tenor:a4sm-hD7_xM:'), { kind: 'tenor', id: 'a4sm-hD7_xM' });
  assert.match(gifPicture(':tenor:a4sm-hD7_xM:'), / src="https:\/\/media\.tenor\.com\/a4sm-hD7_xMAAAA1\/gif\.webp"/);
  for (const text of ['hello', ':gif:', ':gif:https://example.com/a.gif:', `:gif:${id('a')}:`, `:gif:${id('Z')}: hi`, ':tenor:../../../x:', ':tenor:a4sm"hD7_xM:', ':tenor:a4sm-hD7_xMM:', ':tenor::', ':laugh:', null]) {
    assert.equal(readGif(text), null);
    assert.equal(gifPicture(text), null);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGifs, createGiphyKey, readResults } from '../lib/gifs.js';
import { giphyAddresses, readGif } from '../public/gifs.js';

const id = (letter) => letter.repeat(32);
const result = (code, page = 'http://geocities.com/fun/') => `<div class="result"><a href="https://web.archive.org/web/2009/${page}"><img width="95" height="87" src="https://blob.gifcities.org/gifcities/${code}.gif"></a></div>`;

test('reads the results, once each, and leaves out obvious adult pages', () => {
  const html = result(id('A')) + result(id('A')) + result(id('B'), 'http://geocities.com/xxxpics/') + result('../../evil') + result(id('C'));
  assert.deepEqual(readResults(html), [{ id: id('A'), width: 95, height: 87 }, { id: id('C'), width: 95, height: 87 }]);
  assert.deepEqual(readResults('<html>changed</html>'), []);
});

test('searches once for the same words, and says what went wrong', async () => {
  const asked = [];
  let answer = { ok: true, text: async () => result(id('A')) };
  let offline = false;
  const search = createGifs({ fetch: async (url) => { asked.push(new URL(url).searchParams.get('q')); if (!answer) throw new Error('timed out'); return answer; }, offline: () => offline });
  assert.equal((await search('  Dancing   Baby ')).gifs.length, 1);
  assert.equal((await search('dancing baby')).gifs.length, 1);
  assert.deepEqual(asked, ['dancing baby']);
  for (const nothing of ['', '  ', undefined, { a: 1 }]) assert.deepEqual(await search(nothing), { gifs: [] });
  answer = { ok: false, status: 429 };
  assert.match((await search('cat')).problem, /busy/);
  answer = null;
  assert.match((await search('cat')).problem, /did not answer/);
  offline = true;
  assert.match((await search('dog')).problem, /internet/);
});

test('a message only counts as a GIF if it is exactly a GIF code', () => {
  assert.deepEqual(readGif(`:gif:${id('Z')}:`), { kind: 'gif', id: id('Z') });
  assert.deepEqual(readGif(':giphy:3o7TKSjRrfIPjeiVyM:'), { kind: 'giphy', id: '3o7TKSjRrfIPjeiVyM' });
  for (const text of ['hello', ':gif:', ':gif:https://example.com/a.gif:', `:gif:${id('a')}:`, `:gif:${id('Z')}: hi`, `:gif:${id('Z').slice(1)}":`, ':giphy:../../x:', ':giphy:abc"def:', ':giphy::', ':laugh:', null]) assert.equal(readGif(text), null);
});

test('only shows addresses that are Giphy\'s own', () => {
  const gif = (url) => ({ id: 'abcde12345', images: { fixed_width: { url }, fixed_width_small: { url } } });
  assert.equal(giphyAddresses(gif('https://media2.giphy.com/media/abc/200w.gif?cid=1&ct=g')).big, 'https://media2.giphy.com/media/abc/200w.gif?cid=1&ct=g');
  for (const bad of ['https://example.com/a.gif', 'https://giphy.com.example.com/a.gif', 'http://media.giphy.com/a.gif', 'javascript:alert(1)', undefined]) assert.equal(giphyAddresses(gif(bad)), null);
  assert.equal(giphyAddresses({ ...gif('https://media.giphy.com/a.gif'), id: 'no/good' }), null);
  assert.equal(giphyAddresses(undefined), null);
});

test('the Giphy key goes in the shared folder, or on this PC without one', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'tv-key-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let folder = join(dir, 'drive');
  const mine = createGiphyKey({ cacheFile: join(dir, 'a', 'giphy.json'), folder: () => folder });
  const theirs = createGiphyKey({ cacheFile: join(dir, 'b', 'giphy.json'), folder: () => folder });
  const key = 'aB3'.repeat(10);
  assert.deepEqual(await mine({}), { key: null });
  for (const bad of ['', 'short', `${key} x`, '../../etc/passwd/aaaaaaaaaa', 5, null]) assert.ok((await mine({ key: bad })).problem);
  assert.deepEqual(await mine({ key: ` ${key} ` }), { key });
  assert.deepEqual(await theirs({}), { key }, 'the other TV has it too');
  assert.equal(JSON.parse(await readFile(join(folder, '.together', 'giphy.json'), 'utf8')).key, key);
  folder = null;
  assert.deepEqual(await mine({}), { key: null });
  assert.deepEqual(await mine({ key }), { key });
  assert.deepEqual(await mine({}), { key });
});

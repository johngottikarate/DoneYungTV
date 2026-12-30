import test from 'node:test';
import assert from 'node:assert/strict';
import { createGifs, readResults } from '../lib/gifs.js';
import { gifImage, readGif } from '../public/gifs.js';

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
  assert.equal(readGif(`:gif:${id('Z')}:`), id('Z'));
  assert.ok(gifImage(id('Z')).includes(`https://blob.gifcities.org/gifcities/${id('Z')}.gif`));
  for (const text of ['hello', ':gif:', ':gif:https://example.com/a.gif:', `:gif:${id('a')}:`, `:gif:${id('Z')}: hi`, `:gif:${id('Z').slice(1)}":`, ':laugh:', null]) assert.equal(readGif(text), null);
});

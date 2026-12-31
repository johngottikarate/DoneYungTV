import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROWS, libraryOf, topOf } from '../public/ondemand.js';

const station = (number, name, category, ...shows) => ({ number, name, category, episodes: shows.map((show, i) => ({ id: `${number}/${i}`, show })) });

test('on demand: movies first by channel, then the shows by genre', () => {
  const lists = libraryOf([station(101, 'Cartoons', 'kids', 'Popeye', 'Popeye'), station(145, 'Comedy Movies', 'movies', 'The Wedding Singer', 'Easy A'), station(146, 'Action Movies', 'movies', 'Salt')]);
  assert.deepEqual(lists.map((l) => [l.name, l.titles.map((t) => t.show)]), [
    ['All Movies', ['Easy A', 'Salt', 'The Wedding Singer']], ['Comedy Movies', ['Easy A', 'The Wedding Singer']], ['Action Movies', ['Salt']], ['Kids', ['Popeye']],
  ]);
  assert.equal(lists[3].titles[0].episodes.length, 2);
});

test('on demand: nothing that is live, and something on two channels is listed once', () => {
  const a = station(145, 'Comedy Movies', 'movies', 'Rango', 'News');
  const lists = libraryOf([a, station(147, 'Family Movies', 'movies', 'rango')], (e) => e.show === 'News');
  assert.deepEqual(lists[0].titles, [{ show: 'Rango', station: a, episodes: [a.episodes[0]] }]);
  assert.deepEqual(libraryOf([station(104, 'Live', 'live', 'News')], () => true), []);
});

test('on demand: the picked title is always on the screen', () => {
  for (const count of [0, 1, ROWS, ROWS + 1, 60]) for (let at = 0; at < count; at++) {
    const top = topOf(at, count);
    assert.ok(top >= 0 && at >= top && at < top + ROWS && (count <= ROWS ? top === 0 : top + ROWS <= count));
  }
});

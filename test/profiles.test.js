import test from 'node:test';
import assert from 'node:assert/strict';
import { BANNER, MAX_PROFILE, MAX_REVIEW, cleanProfile, createCopies, createCounter, createProfile, isFavorite, reviewOf } from '../public/profiles.js';

function setup() {
  const clock = { now: 1e12 };
  const disk = { data: null };
  const store = { load: () => JSON.parse(disk.data), save: (d) => { disk.data = JSON.stringify(d); } };
  return { clock, disk, store, open: () => createProfile({ ...store, now: () => clock.now }) };
}
const spidey = { id: 'a.mp4', show: 'Spider-Man', title: 'Interactions', part: 'S1 E2', station: '101 Cartoons' };

test('the watched list: newest first, and one line per episode', () => {
  const { clock, open } = setup();
  const p = open();
  p.watch(spidey);
  p.watch({ ...spidey, id: 'b.mp4', title: 'Two' });
  clock.now += 3600e3;
  p.watch(spidey); // an hour later is still the same time
  assert.deepEqual(p.get().watched.map((w) => [w.title, w.times]), [['Interactions', 1], ['Two', 1]]);
  clock.now += 24 * 3600e3;
  p.watch(spidey);
  assert.equal(p.get().watched[0].times, 2);
  const again = open(); // the TV was turned off and on
  clock.now += 24 * 3600e3;
  again.watch(spidey);
  assert.equal(again.get().watched[0].times, 3);
  assert.equal(again.get().watched.length, 2);
});

test('one review per show, which you can change and delete', () => {
  const { open } = setup();
  const p = open();
  p.rate('Spider-Man', 9, ' Great ');
  p.rate('spider-man', 7, 'Good');
  assert.deepEqual(p.get().reviews.map((r) => [r.stars, r.text]), [[7, 'Good']]);
  assert.equal(reviewOf(open().get(), 'SPIDER-MAN').stars, 7);
  p.rate('Other', 0, 'no stars');
  assert.equal(p.get().reviews.length, 1);
  p.unrate('Spider-Man');
  assert.equal(p.get().reviews.length, 0);
});

test('friends get no file names, no hidden list, and never too much', () => {
  const { open } = setup();
  const p = open();
  p.watch(spidey);
  assert.equal('id' in p.told().watched[0], false);
  p.share(false);
  assert.deepEqual(p.told().watched, []);
  assert.equal(p.get().watched.length, 1);
  for (let i = 0; i < 100; i++) p.rate(`Show ${i}`, 5, '"'.repeat(MAX_REVIEW));
  assert.ok(JSON.stringify(p.told()).length <= MAX_PROFILE);
  assert.equal(p.told().reviews[0].show, 'Show 99');
});

test('favorites: on, off, and only once', () => {
  const { open } = setup();
  const p = open();
  assert.equal(p.favorite('Spider-Man'), true);
  assert.equal(p.favorite('Other'), true);
  assert.deepEqual(open().get().favorites.map((f) => f.show), ['Other', 'Spider-Man']);
  assert.equal(isFavorite(p.told(), 'SPIDER-MAN'), true);
  assert.equal(p.favorite('spider-man'), false);
  assert.deepEqual(p.get().favorites.map((f) => f.show), ['Other']);
  assert.deepEqual(cleanProfile({ favorites: [null, {}, { show: 'A', at: 'x' }] }).favorites, [{ show: 'A', at: 0 }]);
});

test('a banner is a small jpeg or nothing', () => {
  const { open } = setup();
  const p = open();
  const banner = `data:image/jpeg;base64,${'A'.repeat(BANNER.max - 23)}`;
  p.decorate(banner);
  assert.equal(open().get().banner, banner);
  for (let i = 0; i < 100; i++) p.rate(`Show ${i}`, 5, 'x'.repeat(MAX_REVIEW));
  assert.ok(JSON.stringify(p.told()).length <= MAX_PROFILE);
  assert.equal(p.told().banner, banner);
  for (const bad of ['https://example.com/a.jpg', `${banner}AAAA`, 'data:image/svg+xml;base64,AAAA', 5]) assert.equal(cleanProfile({ banner: bad }).banner, '');
  p.decorate('');
  assert.equal(p.get().banner, '');
});

test('every change is newer, also when the clock was set back', () => {
  const { clock, open } = setup();
  const p = open();
  p.describe('one');
  const first = p.get().at;
  clock.now -= 1e9;
  p.describe('two');
  assert.ok(p.get().at > first);
});

test('a profile from another PC is checked', () => {
  for (const bad of [null, 5, 'x', [], { watched: 'x', reviews: {}, about: 5 }]) assert.deepEqual(cleanProfile(bad), { at: 0, about: '', banner: '', avatar: null, hidden: false, favorites: [], watched: [], reviews: [] });
  const p = cleanProfile({ at: 5, watched: [null, { show: 'A', times: -1, at: 'x', extra: 1 }], reviews: [{ show: 'A', stars: 99, text: 'x'.repeat(9999) }, { show: 'B', stars: '5' }] });
  assert.deepEqual(p.watched, [{ show: 'A', title: '', part: '', station: '', at: 0, times: 1 }]);
  assert.deepEqual(p.reviews.map((r) => [r.show, r.stars, r.text.length]), [['A', 10, MAX_REVIEW]]);
});

test('copies: only newer ones count, and they go with the friend', () => {
  const { store } = setup();
  const c = createCopies(store);
  assert.equal(c.hear('x', { at: 5, about: 'new' }), true);
  assert.equal(c.hear('x', { at: 4, about: 'old' }), false);
  assert.equal(createCopies(store).get('x').about, 'new');
  c.only([]);
  assert.equal(c.get('x'), null);
  assert.equal(createCopies(store).get('x'), null);
});

test('something counts after 5 minutes, or half of it, and once', () => {
  const clock = { now: 1e12 };
  const count = createCounter(() => clock.now);
  const run = (id, seconds, duration) => { let n = 0; for (let i = 0; i < seconds; i++) { clock.now += 1000; if (count(id, duration)) n++; } return n; };
  assert.equal(run('a', 290, 1400), 0);
  run('b', 5, 1400); // zapping away and back goes on where it was
  assert.equal(run('a', 20, 1400), 1);
  assert.equal(run('a', 900, 1400), 0);
  assert.equal(run('short', 40, 60), 1);
  assert.equal(run(null, 900), 0);
  clock.now += 8 * 3600e3; // the computer slept
  assert.equal(run('c', 10, 1400), 0);
});

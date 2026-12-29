import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSynopses, pickEpisode, pickShow } from '../lib/synopsis.js';

const show = (id, name, premiered, code) => ({ show: { id, name, premiered, network: { country: { code } } } });

test('picks a show only when the name really matches', () => {
  const offices = [show(1, 'The Office', '2001-07-09', 'GB'), show(2, 'The Office', '2005-03-24', 'US')];
  assert.equal(pickShow('The Office US', offices).id, 2);
  assert.equal(pickShow('the office (2001)', offices).id, 1);
  assert.equal(pickShow('Drake and Josh', [show(3, 'Drake & Josh', '2004-01-11', 'US')]).id, 3);
  assert.equal(pickShow('Space Dogs', [show(4, 'Space Ghost', '1966-09-10', 'US')]), null);
});

test('trusts the title over the number, and refuses a mismatch', () => {
  const list = [{ season: 1, number: 1, name: 'Pilot' }, { season: 1, number: 2, name: 'The Big Storm' }];
  assert.equal(pickEpisode({ season: 1, episode: 1, title: 'The Big Storm' }, list), list[1]);
  assert.equal(pickEpisode({ season: 1, episode: 2, title: 'Big Storm Part 1' }, list), list[1]);
  assert.equal(pickEpisode({ season: 1, episode: 2, title: '' }, list), list[1]);
  assert.equal(pickEpisode({ season: 1, episode: 2, title: 'Lost Keys' }, list), null);
  assert.equal(pickEpisode({ season: 9, episode: 9, title: '' }, list), null);
});

test('fills in synopses, keeps your own, caches, and survives being offline', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'oldschool-'));
  try {
    const calls = [];
    const fetch = async (url) => {
      calls.push(url);
      const body = url.includes('/search/')
        ? [show(7, 'Real Show', '1999-01-01', 'US')]
        : [{ season: 1, number: 1, name: 'Pilot', airdate: '1999-01-01', url: 'https://tvmaze/1', summary: '<p>Tom &amp; Al&#39;s <b>first</b> day.</p>' }];
      return { ok: true, json: async () => body };
    };
    const lineup = () => [{ episodes: [
      { show: 'Real Show', season: 1, episode: 1, title: '' },
      { show: 'Real Show', season: 1, episode: 1, title: '', description: 'Mine.' },
      { show: 'Some Movie', title: '' },
    ] }];
    const file = join(dir, 'cache', 's.json');
    const first = createSynopses(file, { fetch });
    await first.refresh(lineup());
    await first.refresh(lineup());
    assert.equal(calls.length, 2); // one search, one episode list, nothing for the movie

    const offline = createSynopses(file, { fetch: async () => { throw new Error('offline'); }, log() {} });
    const stations = lineup();
    await offline.apply(stations);
    const [a, b, c] = stations[0].episodes;
    assert.equal(a.description, "Tom & Al's first day.");
    assert.equal(a.title, 'Pilot');
    assert.equal(a.source, 'https://tvmaze/1');
    assert.equal(b.description, 'Mine.');
    assert.equal(c.description, undefined);
    await offline.refresh([{ episodes: [{ show: 'Other', season: 1, episode: 1, title: '' }] }]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEpisodeName, scanMedia } from '../lib/scan.js';

const u32 = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32BE(v, i * 4)); return b; };
const box = (type, ...body) => { const b = Buffer.concat(body); return Buffer.concat([u32(b.length + 8), Buffer.from(type), b]); };
const mvhd = (scale, dur) => box('mvhd', u32(0, 0, 0, scale, dur), Buffer.alloc(80));
const plainMp4 = (seconds) => Buffer.concat([box('ftyp', Buffer.from('isom')), box('mdat', Buffer.alloc(500)), box('moov', mvhd(1000, seconds * 1000))]);

const fragmentedMp4 = () => Buffer.concat([
  box('moov', mvhd(1000, 0),
    box('trak', box('tkhd', u32(0, 0, 0, 1, 0, 0)), box('mdia', box('mdhd', u32(0, 0, 0, 600, 0, 0)))),
    box('mvex', box('trex', u32(0, 1, 1, 20, 0, 0)))),
  ...[0, 1, 2].map((i) => box('moof', box('traf', box('tfhd', u32(0, 1)), box('tfdt', u32(0, i * 1200)), box('trun', u32(0, 60))))),
]);

test('episode names', () => {
  assert.deepEqual(parseEpisodeName('Space Dogs - S01E02 - Lift Off.mp4'), { show: 'Space Dogs', season: 1, episode: 2, title: 'Lift Off' });
  assert.deepEqual(parseEpisodeName('space.dogs.s1e12.mp4'), { show: 'space dogs', season: 1, episode: 12, title: '' });
  assert.deepEqual(parseEpisodeName('Space Dogs 3x04 Moon.mp4'), { show: 'Space Dogs', season: 3, episode: 4, title: 'Moon' });
  assert.deepEqual(parseEpisodeName('S02E01.mp4', 'Space Dogs'), { show: 'Space Dogs', season: 2, episode: 1, title: '' });
  assert.deepEqual(parseEpisodeName('Some Movie.mp4'), { show: 'Some Movie', title: '' });
  assert.deepEqual(parseEpisodeName('Pilot.mp4', 'Space Dogs'), { show: 'Space Dogs', title: 'Pilot' });
});

test('scans a media folder', async () => {
  const root = await mkdtemp(join(tmpdir(), 'oldschool-'));
  try {
    await mkdir(join(root, '202 Movies'));
    await mkdir(join(root, '101 Cartoon Zone', 'Space Dogs', 'Season 1'), { recursive: true });
    await mkdir(join(root, 'no number'));
    await writeFile(join(root, '101 Cartoon Zone', 'Space Dogs', 'Season 1', 'S01E01 - Pilot.mp4'), plainMp4(1320));
    await writeFile(join(root, '101 Cartoon Zone', 'broken.mp4'), 'not a video');
    await writeFile(join(root, '101 Cartoon Zone', 'station.json'), JSON.stringify({ callsign: 'TOON', shows: { 'Space Dogs': { rating: 'TV-Y' } } }));
    await writeFile(join(root, '202 Movies', 'Recording.mp4'), fragmentedMp4());

    const { stations, warnings, files } = await scanMedia(root);
    assert.deepEqual(stations.map((s) => [s.number, s.callsign]), [[101, 'TOON'], [202, 'MOVIE']]);
    const [ep, ...rest] = stations[0].episodes;
    assert.equal(rest.length, 0);
    assert.equal(ep.show, 'Space Dogs');
    assert.equal(ep.title, 'Pilot');
    assert.equal(ep.rating, 'TV-Y');
    assert.equal(ep.duration, 1320);
    assert.equal(stations[1].episodes[0].duration, 6); // 3 fragments of 60 samples at 20/600s
    assert.equal(files.size, 2);
    assert.equal(warnings.length, 2);

    // web stations: a new number is a new station, a shared number joins the folder's station
    const web = join(root, '..', `${root.split(/[\\/]/).pop()}-web`);
    await mkdir(web);
    try {
      const episode = (url) => ({ show: 'Web Show', url, duration: 60 });
      await writeFile(join(web, '202 Movies.json'), JSON.stringify({ episodes: [episode('https://example.org/a.mp4'), episode('file:///secret')] }));
      await writeFile(join(web, '700 Free TV.json'), JSON.stringify({ category: 'movies', episodes: [episode('https://example.org/b.mp4')] }));
      await writeFile(join(web, '750 Live.json'), JSON.stringify({ episodes: [{ show: 'Live Show', youtube: 'abcdefghi_-' }, { show: 'Bad id', youtube: 'nope' }] }));
      const both = await scanMedia(root, web);
      assert.deepEqual(both.stations.map((s) => [s.number, s.name, s.episodes.length]), [[101, 'Cartoon Zone', 1], [202, 'Movies', 2], [700, 'Free TV', 1], [750, 'Live', 1]]);
      assert.equal(both.stations[2].episodes[0].src, 'https://example.org/b.mp4');
      const live = both.stations[3].episodes[0];
      assert.equal(live.youtube, 'abcdefghi_-');
      assert.ok(live.duration > 0);
    } finally {
      await rm(web, { recursive: true, force: true });
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

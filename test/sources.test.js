import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLinkCheck, webShows } from '../lib/links.js';
import { createLiveCheck, readTwitch } from '../lib/live.js';
import { scanMedia } from '../lib/scan.js';
import { airings } from '../public/schedule.js';
import { playlistId, readPlaylist, readVideos, seconds, toStation } from '../tools/playlist.js';

const TWITCH = '<title>x - Twitch</title>';
const station = (number, ...episodes) => ({ number, name: `Station ${number}`, episodes });

test('a station can hold Twitch and ordinary YouTube videos, in the order of the file', async () => {
  const root = await mkdtemp(join(tmpdir(), 'tv-'));
  try {
    const web = join(root, 'web');
    await mkdir(web);
    await writeFile(join(web, '300 Twitch.json'), JSON.stringify({ episodes: [{ show: 'A', twitch: 'RiffTrax' }, { show: 'B', twitch: 'no/such name' }] }));
    const videos = ['zzzzzzzzzzz', 'aaaaaaaaaaa', 'mmmmmmmmmmm'].map((id) => ({ id, title: id, duration: 100 }));
    await writeFile(join(web, '301 List.json'), JSON.stringify(toStation('List', [...videos, { id: 'nolength-__', title: 'x' }])));
    const { stations } = await scanMedia(join(root, 'media'), web);
    assert.deepEqual(stations[0].episodes.map((e) => [e.twitch, e.src]), [['rifftrax', 'https://www.twitch.tv/rifftrax']]);
    assert.ok(stations[0].episodes[0].duration > 0);
    assert.deepEqual(stations[1].episodes.map((e) => [e.youtubeVideo, e.duration]), videos.map((v) => [v.id, 100]));
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('a station can take the place of a folder in the shared cloud', async () => {
  const root = await mkdtemp(join(tmpdir(), 'tv-'));
  try {
    const cloud = { files: new Map(), warnings: [], stations: [101, 111].map((number) => ({ number, name: 'Cloud', episodes: [{ id: `c${number}`, show: 'Cloud', title: '', src: '/file/c' }] })) };
    const lineup = async (info) => {
      await writeFile(join(root, '101 List.json'), JSON.stringify({ ...toStation('List', [{ id: 'aaaaaaaaaaa', title: 'One', duration: 100 }]), ...info }));
      return (await scanMedia(join(root, 'media'), root, [cloud])).stations.map((s) => [s.number, s.name, s.episodes.length]);
    };
    assert.deepEqual(await lineup({ replacesCloud: true }), [[101, 'List', 1], [111, 'Cloud', 1]]);
    assert.deepEqual(await lineup({}), [[101, 'Cloud', 2], [111, 'Cloud', 1]]); // without it they join
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('Twitch channels hide while they are offline, and being refused by one site leaves the other alone', async () => {
  assert.equal(readTwitch(`${TWITCH}{"isLiveBroadcast":true}`), true);
  assert.equal(readTwitch(TWITCH), false);
  assert.equal(readTwitch('<html>something else</html>'), null);
  let refuse = false;
  let time = 0;
  const asked = [];
  const check = createLiveCheck({ log() {}, now: () => time, fetch: async (url) => {
    asked.push(new URL(url).hostname);
    if (url.includes('twitch.tv')) return refuse ? { ok: false, status: 429 } : { ok: true, text: async () => (url.endsWith('/on') ? `${TWITCH}"isLiveBroadcast":true` : TWITCH) };
    return { ok: true, text: async () => '{"playabilityStatus":{"status":"OK"},"isLiveNow":true}' };
  } });
  const all = [station(1, { twitch: 'on' }), station(2, { twitch: 'off' }), station(3, { youtube: 'on' }), station(4, { youtubeVideo: 'x' })];
  assert.deepEqual((await check.watchable(all)).map((s) => s.number), [1, 3, 4]);
  refuse = true;
  time += 3600e3;
  assert.deepEqual((await check.watchable(all)).map((s) => s.number), [1, 3, 4]);
  asked.length = 0;
  time += 7 * 60e3; // still in Twitch's pause
  await check.recheck(all);
  assert.deepEqual(asked, ['www.youtube.com']);
});

test('leaves out YouTube videos that are gone or not allowed outside YouTube', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'tv-'));
  try {
    const answers = { ok: 200, blocked: 401, gone: 404, busy: 429 };
    const links = createLinkCheck({ cacheFile: join(dir, 'l.json'), fetch: async (url) => {
      const status = answers[new URL(new URL(url).searchParams.get('url')).searchParams.get('v')];
      return { status, ok: status === 200 };
    } });
    const all = [station(1, ...Object.keys(answers).map((id) => ({ show: id, youtubeVideo: id, src: `https://www.youtube.com/watch?v=${id}` })), { show: 't', twitch: 't', src: 'https://www.twitch.tv/t' })];
    assert.equal(webShows(all).length, 4);
    await links.recheck(all);
    assert.deepEqual((await links.working(all))[0].episodes.map((e) => e.show), ['ok', 'busy', 't']);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('asks about a YouTube video again after a week, and about other videos every day', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'tv-'));
  try {
    let time = 1e12;
    const asked = [];
    const links = createLinkCheck({ cacheFile: join(dir, 'l.json'), now: () => time, fetch: async (url) => { asked.push(new URL(url).hostname); return { ok: true, status: 200 }; } });
    const all = [station(1, { show: 'a', src: 'https://www.youtube.com/watch?v=a' }, { show: 'b', src: 'https://example.org/b.mp4' })];
    const after = async (days) => { time += days * 86400e3; asked.length = 0; await links.recheck(all); return asked.sort(); };
    assert.deepEqual(await after(0), ['example.org', 'www.youtube.com']);
    assert.deepEqual(await after(2), ['example.org']);
    assert.deepEqual(await after(6), ['example.org', 'www.youtube.com']);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('reads a playlist, in both ways YouTube writes one, and past the first 100', async () => {
  assert.equal(playlistId('https://www.youtube.com/watch?v=abcdefghijk&list=PLabc_def-12345&index=2'), 'PLabc_def-12345');
  assert.equal(playlistId('https://www.youtube.com/watch?v=abcdefghijk'), null);
  assert.equal(seconds('1:02:03'), 3723);
  assert.equal(seconds('LIVE'), 0);
  const old = (n) => ({ playlistVideoRenderer: { videoId: `video-${String(n).padStart(5, '0')}`, title: { runs: [{ text: `Part ${n}` }] }, lengthSeconds: '60' } });
  const fresh = { lockupViewModel: { contentId: 'abcdefghijk', metadata: { lockupMetadataViewModel: { title: { content: 'New way' } } }, contentImage: { a: [{ text: '22:05' }] } } };
  assert.deepEqual(readVideos([old(1), fresh, { playlistVideoRenderer: { videoId: 'privateeeee', title: { simpleText: '[Private video]' } } }]).map((v) => [v.title, v.duration]), [['Part 1', 60], ['New way', 1325]]);
  const more = { x: { continuationCommand: { innertubeCommand: { continuationCommand: { token: 'next' } } } } };
  const html = `"INNERTUBE_CLIENT_VERSION":"2.0"<script>var ytInitialData = ${JSON.stringify({ list: [...Array.from({ length: 100 }, (_, i) => old(i)), more] })};</script>`;
  const fetch = async (url, init) => (init.method ? { ok: true, json: async () => [old(99), old(100), old(101)] } : { ok: true, text: async () => html });
  assert.equal((await readPlaylist('PLabc', fetch)).length, 102);
  await assert.rejects(readPlaylist('PLabc', async () => ({ ok: false, status: 429 })), /slow down/);
});

test('a playlist starts again at the first video when it ends', async () => {
  const videos = Array.from({ length: 5 }, (_, i) => ({ id: `video-0000${i}`, title: `Part ${i + 1}`, duration: 600 + i }));
  const { episodes, order } = toStation('List', videos);
  const list = { number: 301, order, episodes: episodes.map((e) => ({ ...e, id: e.youtubeVideo })) };
  const shown = airings(list, 1.8e9, 1.8e9 + 4 * 3600);
  assert.ok(shown.length > 15);
  shown.forEach((a, i) => {
    if (!i) return;
    assert.equal(a.start, shown[i - 1].end); // no gap
    const before = videos.findIndex((v) => v.id === shown[i - 1].episode.id);
    assert.equal(a.episode.id, videos[(before + 1) % 5].id);
  });
});

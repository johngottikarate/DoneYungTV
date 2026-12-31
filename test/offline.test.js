import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLinkCheck } from '../lib/links.js';
import { createLiveCheck } from '../lib/live.js';
import { createNet } from '../lib/net.js';
import { createStartup } from '../lib/startup.js';

const wifi = () => ({ wifi: [{ internal: false }] });
const web = (name) => ({ show: name, src: `https://example.org/${name}.mp4`, duration: 600, id: name });
const local = (name) => ({ show: name, src: `/file/${name}`, duration: 600, id: name });
const stream = (id) => ({ show: id, src: `https://www.youtube.com/watch?v=${id}`, youtube: id, duration: 7200, id });
const station = (number, ...episodes) => ({ number, name: `Station ${number}`, order: 'shuffle', episodes });

test('knows when this PC is offline', async () => {
  let answer = async () => ({ status: 204 });
  const net = createNet({ fetch: () => answer(), interfaces: wifi });
  assert.equal(await net.check(), true);
  answer = async () => { throw new Error('no route'); };
  assert.equal(await net.check(), true); // one miss is a hiccup
  assert.equal(await net.check(), false);
  answer = async () => ({ status: 200 }); // a hotel sign-in page is not the internet
  assert.equal(await net.check(), false);
  answer = async () => ({ status: 204 });
  assert.equal(await net.check(), true);

  let asked = 0;
  const unplugged = createNet({ fetch: async () => { asked++; return { status: 204 }; }, interfaces: () => ({ lo: [{ internal: true }] }) });
  assert.equal(await unplugged.check(), false);
  assert.equal(asked, 0);
});

test('losing the internet is not the same as a stream going offline', async () => {
  let up = true;
  const page = '{"playabilityStatus":{"status":"OK"},"isLiveNow":true}';
  const live = createLiveCheck({
    fetch: async () => { if (!up) throw new Error('no internet'); return { ok: true, text: async () => page }; },
    connected: async () => up, log() {},
  });
  const seen = [];
  await live.recheck([station(1, stream('aaaaaaaaaaa'))], (name, on) => seen.push([name, on]));
  up = false;
  await live.recheck([station(1, stream('aaaaaaaaaaa'))], (name, on) => seen.push([name, on]));
  assert.deepEqual(seen, [['1 Station 1', true], ['1 Station 1', true]]);
});

test('leaves out shows whose link is gone, and only those', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'tv-links-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const answers = { good: 200, gone: 404, busy: 503 };
  let asked = 0;
  const make = () => createLinkCheck({ cacheFile: join(dir, 'c', 'links.json'), fetch: async (url) => { asked++; const s = answers[url.match(/(\w+)\.mp4/)[1]]; return { ok: s === 200, status: s }; } });
  const all = [station(1, web('good'), web('gone'), web('busy'), local('mine')), station(2, web('gone')), station(3)];
  await make().recheck(all);
  assert.equal(asked, 4);
  const left = await make().working(all); // a new start remembers
  assert.deepEqual(left.map((s) => [s.number, s.episodes.map((e) => e.show)]), [[1, ['good', 'busy', 'mine']], [3, []]]);
  asked = 0;
  answers.gone = 200;
  await make().recheck(all); // good was confirmed today; the others get asked again
  assert.equal(asked, 3);
  assert.equal((await make().working(all)).length, 3);
});

function tv({ online = true, offline = false } = {}) {
  const calls = [];
  const stations = [station(1, local('mine')), station(2, web('good'), web('gone')), station(3, stream('aaaaaaaaaaa'), stream('bbbbbbbbbbb'))];
  const scan = async () => ({ stations, warnings: [] });
  scan.lineup = async () => ({ stations: stations.slice(0, 1) });
  const parts = {
    settings: { offline }, scan, wait: 200,
    net: { online: null, async check() { calls.push('net'); return (this.online = online); } },
    update: async () => { calls.push('update'); return ['ok', 'You have the newest version.']; },
    links: { async recheck(_, report) { calls.push('links'); report(web('good'), true); report(web('gone'), false); } },
    videos: { working: async (s) => s, async first() { calls.push('videos'); }, async rest() { calls.push('rest'); }, hidden: async () => [] },
    live: { streams: () => [{ name: '3 Station 3' }, { name: '3 Station 3' }], async recheck(_, report) { calls.push('live'); report('3 Station 3', true); report('3 Station 3', false); } },
    cloud: { status: { drive: true, found: true, videos: 3, unnumbered: 0, reading: 0 }, folder: 'G:/x', async settled() { calls.push('cloud'); } },
  };
  const startup = createStartup(parts);
  return { startup, calls, result: () => Object.fromEntries(startup.state.steps.map((s) => [s.id, `${s.state}: ${s.text}`])) };
}

test('startup checks everything when online', async () => {
  const { startup, calls, result } = tv();
  await Promise.all([startup.start(), startup.start()]); // a second page doesn't start it twice
  assert.deepEqual(calls.slice().sort(), ['cloud', 'links', 'live', 'net', 'rest', 'update', 'videos']);
  assert.equal(calls[0], 'net');
  assert.equal(calls[1], 'update');
  assert.equal(startup.state.mode, 'online');
  assert.ok(startup.state.done);
  const steps = result();
  assert.equal(steps.videos, 'ok: 1 video');
  assert.equal(steps.cloud, 'ok: 3 videos');
  assert.equal(steps.shows, 'warn: 1 of 2 ready. Hidden: gone');
  assert.equal(steps.streams, 'ok: 1 of 2 online');
  assert.match(steps.guide, /^ok: 1 channel, \d+ programs/);
});

test('startup leaves the internet alone when offline', async () => {
  for (const [options, calls] of [[{ online: false }, ['net']], [{ offline: true }, []]]) {
    const { startup, calls: made, result } = tv(options);
    await startup.start();
    assert.deepEqual(made, calls);
    assert.equal(startup.state.mode, 'offline');
    assert.ok(startup.state.done);
    assert.match(result().streams, /^skip/);
    assert.match(result().guide, /^ok/);
  }
});

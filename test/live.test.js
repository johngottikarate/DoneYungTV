import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLiveCheck, readStatus } from '../lib/live.js';

const page = (status, live) => `{"playabilityStatus":{"status":"${status}","playableInEmbed":true},"isLiveNow":${live}}`;
const station = (number, ...episodes) => ({ number, name: `Station ${number}`, episodes });

test('reads a watch page', () => {
  assert.equal(readStatus(page('OK', true)), true);
  assert.equal(readStatus(page('LIVE_STREAM_OFFLINE', true)), false); // YouTube still says "live" during an outage
  assert.equal(readStatus(page('OK', false)), false); // ended: only a recording is left
  assert.equal(readStatus(page('OK', true).replace('InEmbed":true', 'InEmbed":false')), false);
  assert.equal(readStatus(page('LOGIN_REQUIRED', true)), null);
  assert.equal(readStatus('<html>something else</html>'), null);
});

test('hides offline channels, and brings them back', async () => {
  const pages = { aaa: page('OK', true), bbb: page('LIVE_STREAM_OFFLINE', true) };
  let time = 0;
  let online = true;
  let requests = 0;
  const fetch = async (url) => {
    requests++;
    if (!online) throw new Error('no internet');
    return { ok: true, text: async () => pages[new URL(url).searchParams.get('v')] };
  };
  const check = createLiveCheck({ fetch, log() {}, now: () => time });
  const all = [station(1, { id: 'file' }), station(2, { youtube: 'aaa' }), station(3, { youtube: 'bbb' }), station(4)];
  const numbers = async () => (await check.watchable(all)).map((s) => s.number);
  const settle = () => new Promise((done) => setTimeout(done, 5));

  assert.deepEqual(await numbers(), [1, 2, 4]); // right from the first answer
  assert.deepEqual(await numbers(), [1, 2, 4]);
  assert.equal(requests, 2); // and not asked again straight away

  pages.bbb = page('OK', true);
  time += 11 * 60e3;
  await numbers(); // answers at once and checks in the background
  await settle();
  assert.deepEqual(await numbers(), [1, 2, 3, 4]);

  pages.aaa = '<html>unreadable</html>'; // keeps the last known state
  time += 31 * 60e3;
  await numbers();
  await settle();
  assert.deepEqual(await numbers(), [1, 2, 3, 4]);

  online = false;
  time += 61 * 60e3; // old news: waits for a fresh check
  assert.deepEqual(await numbers(), [1, 4]);
});

test('a channel stays through one bad check, and hides after two in a row', async () => {
  let answer = page('OK', true);
  let time = 0;
  const logged = [];
  const fetch = async () => { if (!answer) throw new Error('timed out'); return { ok: true, text: async () => answer }; };
  const check = createLiveCheck({ fetch, log: (line) => logged.push(line), now: () => time });
  const all = [station(2, { youtube: 'aaa' })];
  /** What the guide shows once a check that is due by now has finished. */
  const shown = async (seconds) => {
    time += seconds * 1000;
    await check.watchable(all);
    await new Promise((done) => setTimeout(done, 5));
    return (await check.watchable(all)).length === 1;
  };
  assert.equal(await shown(0), true);

  for (const bad of [null, page('LIVE_STREAM_OFFLINE', true)]) { // no answer, or "offline"
    answer = bad;
    assert.equal(await shown(1810), true, 'one bad check');
    answer = page('OK', true);
    assert.equal(await shown(30), true, 'it was a hiccup');
    answer = bad;
    assert.equal(await shown(1810), true, 'the count started over');
    assert.equal(await shown(10), true, 'not asked again yet');
    assert.equal(await shown(20), false, 'the second one in a row, 30 seconds later');
    answer = page('OK', true);
    assert.equal(await shown(610), true, 'back again');
  }
  assert.deepEqual(logged.map((l) => /online/.test(l)), [true, false, true, false, true]);
});

test('a stream that is off when the TV starts is hidden right away', async () => {
  const check = createLiveCheck({ fetch: async () => ({ ok: true, text: async () => page('LIVE_STREAM_OFFLINE', true) }), log() {}, now: () => 0 });
  assert.deepEqual(await check.watchable([station(2, { youtube: 'aaa' })]), []);
});

test('when YouTube refuses, every channel stays and we leave it alone for a while', async () => {
  let time = 0;
  let asked = 0;
  let refuse = false;
  const fetch = async () => { asked++; return refuse ? { ok: false, status: 429 } : { ok: true, status: 200, text: async () => page('OK', true) }; };
  const check = createLiveCheck({ fetch, log() {}, now: () => time });
  const all = Array.from({ length: 20 }, (_, i) => station(i + 1, { youtube: `v${i}` }));
  const count = async () => { const n = (await check.watchable(all)).length; await new Promise((done) => setTimeout(done, 5)); return n; };
  refuse = true;
  assert.equal(await count(), 20, 'also when the TV just started');
  assert.ok(asked <= 6, 'the rest is not even asked');
  time += 7 * 60e3;
  const before = asked;
  assert.equal(await count(), 20);
  assert.equal(asked, before);
  refuse = false;
  time += 55 * 60e3;
  await count();
  assert.equal(asked, before + 20, 'and then it looks again');
});

test('one page that does not come is not an offline stream, as long as YouTube answers', async () => {
  const fetch = async (url) => { if (url.includes('watch')) throw new Error('reset'); return { ok: true, status: 204 }; };
  const check = createLiveCheck({ fetch, log() {}, now: () => 0 });
  assert.equal((await check.watchable([station(2, { youtube: 'aaa' })])).length, 1);
});

test('asks for a few pages at a time', async () => {
  let open = 0;
  let most = 0;
  const fetch = async () => { most = Math.max(most, ++open); await new Promise((done) => setTimeout(done, 2)); open--; return { ok: true, status: 200, text: async () => page('OK', true) }; };
  const check = createLiveCheck({ fetch, log() {}, now: () => 0 });
  assert.equal((await check.watchable(Array.from({ length: 35 }, (_, i) => station(i + 1, { youtube: `v${i}` })))).length, 35);
  assert.ok(most <= 3, `${most} at once`);
});

test('says when it does not really know if a stream is on', async () => {
  const seen = [];
  const check = createLiveCheck({ fetch: async (url) => (url.includes('aaa') ? { ok: true, text: async () => page('OK', true) } : { ok: false, status: 429 }), log() {} });
  await check.recheck([station(1, { youtube: 'aaa' }), station(2, { youtube: 'bbb' })], (...said) => seen.push(said));
  assert.deepEqual(seen.sort(), [['1 Station 1', true, true], ['2 Station 2', true, false]]);
});

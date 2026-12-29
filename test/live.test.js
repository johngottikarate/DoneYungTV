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
  time += 3 * 60e3;
  await numbers(); // answers at once and checks in the background
  await settle();
  assert.deepEqual(await numbers(), [1, 2, 3, 4]);

  pages.aaa = '<html>unreadable</html>'; // keeps the last known state
  time += 3 * 60e3;
  await numbers();
  await settle();
  assert.deepEqual(await numbers(), [1, 2, 3, 4]);

  online = false;
  time += 60 * 60e3; // old news: waits for a fresh check
  assert.deepEqual(await numbers(), [1, 4]);
});
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIRST, MAX_VIEWERS, createGoLive, createLiveStations, inStereo } from '../public/golive.js';
import { nowPlaying } from '../public/schedule.js';

const settle = () => new Promise((done) => setTimeout(done, 5));
class Peer extends EventTarget {
  iceGatheringState = 'complete';
  connectionState = 'new';
  addTrack() { return { getParameters: () => ({ encodings: [{}] }), setParameters: async (p) => { this.rate = p.encodings[0].maxBitrate; } }; }
  async createOffer() { return { type: 'offer', sdp: 'offer' }; }
  async createAnswer() { return { type: 'answer', sdp: 'answer' }; }
  async setLocalDescription(d) { this.localDescription = d; }
  async setRemoteDescription(d) { this.remote = d; if (d.type === 'offer') this.ontrack({ streams: ['picture'] }); }
  ices = [];
  async addIceCandidate(c) { this.ices.push(c.candidate); }
  close() { this.connectionState = 'closed'; }
}
const track = (kind) => Object.assign(new EventTarget(), { kind, stopped: false, stop() { this.stopped = true; } });
const media = () => { const all = [track('video'), track('audio')]; return { getTracks: () => all, getVideoTracks: () => all.slice(0, 1), getAudioTracks: () => all.slice(1) }; };

/** TVs that are all connected to each other. */
function tvs(...names) {
  const Kind = typeof names.at(-1) === 'function' ? names.pop() : Peer;
  const all = {};
  for (const me of names) {
    const tv = { got: [], failed: [], timers: [] };
    tv.live = createGoLive({
      Peer: Kind, capture: async () => (tv.media = media()), wait: (fn) => tv.timers.push(fn), changed() {},
      send: (to, data) => { if (!all[to]) return false; all[to].live.hear(me, JSON.parse(JSON.stringify(data))); return true; },
      stream: (id, s) => tv.got.push([id, s]), failed: (id, why) => tv.failed.push([id, why]),
    });
    all[me] = tv;
  }
  return all;
}

test('go live: a friend asks, and gets the picture', async () => {
  const { ann, bob } = tvs('ann', 'bob');
  assert.equal(await ann.live.start(), true);
  bob.live.watch('ann', ann.live.id);
  await settle();
  assert.deepEqual(bob.got, [['ann', 'picture']]);
  assert.deepEqual(ann.live.viewers(), ['bob']);
  bob.live.leave();
  assert.deepEqual(ann.live.viewers(), []);
});

test('go live: nobody waits until a PC has found all its addresses', async () => {
  const made = [];
  class Slow extends Peer {
    iceGatheringState = 'gathering'; // and it stays that way
    constructor() { super(); made.push(this); }
    async setLocalDescription(d) { this.localDescription = d; this.onicecandidate?.({ candidate: { candidate: 'early', sdpMid: '0', sdpMLineIndex: 0 } }); }
  }
  const { ann, bob } = tvs('ann', 'bob', Slow);
  await ann.live.start();
  bob.live.watch('ann', ann.live.id);
  await settle();
  assert.deepEqual(bob.got, [['ann', 'picture']]);
  assert.equal(made[0].remote.type, 'answer');
  made[0].onicecandidate({ candidate: { candidate: 'late', sdpMid: '0', sdpMLineIndex: 0 } });
  made[0].onicecandidate({ candidate: null });
  assert.deepEqual(made[1].ices, ['early', 'late']);
  assert.deepEqual(made[0].ices, ['early']);
  for (let i = 0; i < 200; i++) made[0].onicecandidate({ candidate: { candidate: 'more' } });
  assert.ok(made[1].ices.length <= 60);
});

test('go live: a new viewer gets a still picture right away, and the frame rate stays as it was', async () => {
  const made = [];
  class Seen extends Peer { constructor() { super(); made.push(this); } }
  const shared = media();
  const asked = [];
  const usual = { width: { max: 1280 }, frameRate: { max: 30 } };
  Object.assign(shared.getVideoTracks()[0], { getConstraints: () => usual, applyConstraints: async (c) => { asked.push(c); } });
  const ann = createGoLive({ Peer: Seen, capture: async () => shared, wait() {}, changed() {}, send: () => true });
  await ann.start();
  ann.hear('bob', { what: 'want', n: 'x', live: ann.id, quick: true });
  await settle();
  made[0].connectionState = 'connected';
  made[0].onconnectionstatechange();
  await settle();
  assert.deepEqual(asked, [{ width: { max: 1280 }, frameRate: { max: 29 } }, usual]);
});

test('go live: an older version still gets everything in one message', async () => {
  const said = [];
  const ann = createGoLive({ Peer, capture: async () => media(), wait() {}, changed() {}, send: (to, data) => said.push(data) });
  await ann.start();
  ann.hear('old', { what: 'want', n: 'x', live: ann.id });
  await settle();
  assert.deepEqual(said.map((d) => [d.what, Boolean(d.quick)]), [['offer', false]]);
});

test('go live: stopping ends it for everyone, also when the shared window closes', async () => {
  const { ann, bob } = tvs('ann', 'bob');
  await ann.live.start();
  bob.live.watch('ann', ann.live.id);
  await settle();
  ann.media.getVideoTracks()[0].dispatchEvent(new Event('ended'));
  assert.equal(ann.live.id, null);
  assert.ok(ann.media.getTracks().every((t) => t.stopped));
  assert.deepEqual(bob.failed, [['ann', 'gone']]);
  assert.equal(bob.live.watching, null);
});

test('go live: nothing picked means not live, and an old stream is gone', async () => {
  const { ann, bob } = tvs('ann', 'bob');
  const none = createGoLive({ Peer, capture: async () => { throw new Error('NotAllowedError'); }, send() {}, changed() {} });
  assert.equal(await none.start(), false);
  assert.equal(none.id, null);
  bob.live.watch('ann', 'yesterday');
  assert.deepEqual(bob.failed, [['ann', 'gone']]);
  assert.equal(ann.live.viewers().length, 0);
});

test('go live: no more viewers than home internet can take, and only friends stay', async () => {
  const names = Array.from({ length: MAX_VIEWERS + 1 }, (_, i) => `f${i}`);
  const all = tvs('ann', ...names);
  await all.ann.live.start();
  for (const name of names) { all[name].live.watch('ann', all.ann.live.id); await settle(); }
  assert.equal(all.ann.live.viewers().length, MAX_VIEWERS);
  assert.deepEqual(all[names.at(-1)].failed, [['ann', 'full']]);
  all.ann.live.only(['f1']);
  assert.deepEqual(all.ann.live.viewers(), ['f1']);
});

test('go live: a stream that never connects is tried again, and then given up', async () => {
  const { ann, bob } = tvs('ann', 'bob');
  await ann.live.start();
  bob.live.watch('ann', ann.live.id);
  for (let i = 0; i < 5; i++) { await settle(); for (const fn of bob.timers.splice(0)) fn(); }
  assert.deepEqual(bob.failed, [['ann', 'lost']]);
});

test('go live: odd messages from another PC do nothing', async () => {
  const { ann } = tvs('ann');
  await ann.live.start();
  for (const bad of [null, 5, {}, { what: 'want' }, { what: 'answer', n: 'x', sdp: 'y' }, { what: 'offer', n: 'x', sdp: {} }, { what: 'want', n: {}, live: ann.live.id }]) ann.live.hear('eve', bad);
  await settle();
  assert.deepEqual(ann.live.viewers(), []);
});

test('go live: a friend who is live is a channel, with the same number while the TV is on', () => {
  const make = createLiveStations();
  const [a, b] = make([{ id: 'a', name: 'Ann', live: 's1' }, { id: 'b', name: 'Bob', live: 's2' }], (n) => n === FIRST);
  assert.deepEqual([a.number, b.number], [FIRST + 1, FIRST + 2]);
  assert.equal(make([{ id: 'b', name: 'Bob', live: 's2' }])[0], b);
  assert.equal(make([{ id: 'b', name: 'Bob', live: 's3' }])[0].number, b.number);
  assert.equal(nowPlaying(a, Date.now() / 1000).episode.live, 'a');
});

test('go live: sound in stereo, and asking twice changes nothing', () => {
  const once = inStereo('a=fmtp:111 minptime=10;useinbandfec=1\r\n');
  assert.match(once, /stereo=1/);
  assert.equal(inStereo(once), once);
});

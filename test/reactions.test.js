import test from 'node:test';
import assert from 'node:assert/strict';
import { REACTIONS, readReaction } from '../public/reactions.js';
import { playSound, setSounds, SOUND_SETTING, soundsOn } from '../public/sounds.js';

test('a reaction is read back from a chat message, and ordinary messages are left alone', () => {
  for (const r of REACTIONS) assert.equal(readReaction(`:${r.id}:`), r);
  assert.equal(readReaction(' :laugh: ').id, 'laugh');
  for (const text of ['laugh', ':laugh: that was good', ':nope:', '::', '', null, undefined, 5]) assert.equal(readReaction(text), null);
});

test('sounds follow the volume, and stay quiet when muted, switched off or already playing', () => {
  const played = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime(v) { this.top = Math.max(this.top ?? 0, v); } });
  globalThis.AudioContext = class {
    state = 'running'; currentTime = 0; destination = {};
    createOscillator() { return { frequency: param(), connect: (to) => to, start() {}, stop() {} }; }
    createGain() { const g = { gain: param(), connect: (to) => to }; played.push(g); return g; }
  };
  const real = performance.now;
  let clock = 10_000;
  performance.now = () => clock;
  try {
    assert.equal(playSound('message', { muted: true }), false);
    assert.equal(playSound('message', { volume: 0 }), false);
    assert.equal(playSound('no such sound'), false);
    setSounds(false);
    assert.equal(playSound('message'), false);
    assert.equal(SOUND_SETTING[1](), 'Off');
    assert.equal(played.length, 0);

    setSounds(true);
    assert.equal(soundsOn(), true);
    assert.equal(playSound('message', { volume: 1 }), true);
    assert.equal(playSound('message', { volume: 1 }), false, 'a second one at the same time stays quiet');
    const loud = played[0].gain.top;
    clock += 1000;
    played.length = 0;
    assert.equal(playSound('message', { volume: 0.5 }), true);
    assert.equal(played[0].gain.top, loud / 2);
  } finally { performance.now = real; }
});

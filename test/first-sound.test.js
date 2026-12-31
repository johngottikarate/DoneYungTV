import test from 'node:test';
import assert from 'node:assert/strict';

// The page listens on the window. Here that's a list, so a test can press a key.
const listeners = {};
globalThis.addEventListener = (type, act) => { listeners[type] = act; };
const { createFirstSound } = await import('../public/first-sound.js');

function start() {
  const video = { muted: false };
  const said = [];
  let on = 0;
  const sound = createFirstSound(video, { allowed: () => on++, say: (text) => said.push(text) });
  return { video, said, sound, times: () => on, key: (key) => listeners.keydown({ key }), click: () => listeners.click() };
}

test('first sound: a TV that may not make sound starts silent, and the first key turns it on', () => {
  const { video, said, sound, times, key } = start();
  let again = 0;
  sound.refused(() => again++);
  assert.deepEqual([video.muted, again, said], [true, 1, ['Press any key for sound']]);
  key('Shift');
  key('Escape');
  assert.equal(video.muted, true, 'these are not a real press');
  key('g');
  assert.deepEqual([video.muted, times(), sound.justAllowed()], [false, 1, true]);
  key('g');
  assert.equal(times(), 1, 'only the first one');
});

test('first sound: refused again without sound, it asks for a key and does not keep trying', () => {
  const { said, sound } = start();
  let again = 0;
  sound.refused(() => sound.refused(() => again++));
  assert.equal(again, 0);
  assert.equal(said[0], 'Press any key to start the picture');
});

test('first sound: muted with the button stays muted', () => {
  const { video, times, sound, click } = start();
  video.muted = true;
  click();
  assert.deepEqual([video.muted, times(), sound.justAllowed()], [true, 0, false]);
});

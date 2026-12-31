import test from 'node:test';
import assert from 'node:assert/strict';
import { createYouTube } from '../public/youtube.js';

test('at volume 0 YouTube is really silent: its own player would go on at 5%', async (t) => {
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const player = { muted: null, volume: null };
  class Player {
    constructor(_, { events }) { setTimeout(() => events.onReady({})); }
    setVolume(volume) { player.volume = volume; }
    mute() { player.muted = true; }
    unMute() { player.muted = false; }
    playVideo() {}
  }
  globalThis.window = { YT: { Player } };
  globalThis.document = {
    createElement: () => ({}),
    head: { append: () => window.onYouTubeIframeAPIReady() },
  };
  let isReady;
  const ready = new Promise((resolve) => { isReady = resolve; });
  const youtube = createYouTube({ replaceChildren() {} }, { ready: isReady, error: assert.fail });
  youtube.setSound(0, false);
  youtube.play('x');
  await ready;
  assert.equal(player.muted, true); // also when you start the TV at 0
  youtube.setSound(0.05, false);
  assert.deepEqual(player, { muted: false, volume: 5 });
  youtube.setSound(0, false);
  assert.equal(player.muted, true);
  youtube.setSound(0.5, true);
  assert.equal(player.muted, true);
});

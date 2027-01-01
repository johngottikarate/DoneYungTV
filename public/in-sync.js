// Everyone in your chat who is on the same channel sees the same moment. How that's done is in sync.js.

import { current, playing } from './on-now.js';
import { save, settings } from './settings.js';
import { SLOWER, createSync } from './sync.js';
import { toast } from './toast.js';

const LINES = {
  synced: 'In sync with you',
  busy: 'Getting in sync...',
  far: 'Too far apart to sync',
  off: 'Has sync off',
  old: 'Sync needs their TV updated',
};

/** `player` is what's on the screen: spot(), slow(speed, seconds), jump(seconds), again() and steady(). */
export function createInSync({ members, leader, send, player, changed }) {
  const sync = createSync({
    spot: player.spot,
    leader,
    send,
    slow: (seconds) => player.slow(SLOWER, seconds),
    jump: player.jump,
    again() {
      toast('Going back to live, so you are in sync', 4000);
      player.again();
    },
  });
  sync.on = settings.sync;

  let before = ''; // who we were in sync with, and on what
  function look() {
    sync.tick(members().filter((p) => p.direct).map((p) => p.id));
    const synced = members().filter((p) => sync.status(p.id) === 'synced');
    const program = `${playing?.episode.id} `;
    if (synced.length) {
      const now = `${program}${synced.map((p) => p.id)}`;
      if (now !== before) toast(`You're in sync with ${synced.map((p) => p.name).join(' and ')}`, 3000);
      before = now;
    } else if (!before.startsWith(program)) before = '';
  }
  setInterval(look, 1000);

  return {
    hear: (id, beat) => sync.hear(id, beat),
    /** True while a video keeps step with theirs, so the clock doesn't need to do that. */
    get leads() { return sync.leads; },
    /** How it goes with someone in the chat, for under their name. */
    line: (p) => (p.watching && p.watching.channel === current?.number ? LINES[sync.status(p.id)] : undefined),
    /** The K key, and the button in the chat. */
    toggle() {
      settings.sync = sync.on = !settings.sync;
      if (!sync.on) player.steady();
      save();
      toast(sync.on ? 'Sync is on: on the same live channel, your chat sees the same moment' : 'Sync is off', 4000);
      changed();
    },
  };
}

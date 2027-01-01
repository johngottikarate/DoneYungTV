// The panel on the main menu where you pick how the ball dances, and to which song. It dances while this is open, so you
// see what you pick. What there is to pick is in menu-dance.js, and the songs are in menu-song.js.

import { MIGHTS, MOVES, PACES } from './menu-dance.js';
import { createPanel } from './menu-panel.js';
import { pickSong, setLater, sharedSongs, songNow, useShared } from './menu-song.js';
import { save, settings } from './settings.js';

/** How much later than the beat it dances, in beats. For a song where it doesn't feel right, or a slow speaker. */
const LATER = [
  [-0.25, 'Earlier'], [-0.125, 'A bit earlier'], [0, 'On the beat'], [0.125, 'A bit later'], [0.25, 'Later'], [0.5, 'In between'],
];
const NORMAL = { menuMoves: 'spin', menuPace: 'normal', menuMight: 'normal' };
const MINE = ''; // the song you picked on your own PC has no name in the shared folder

/** `follow()` starts or stops the dance, and `closed()` is called when the panel goes. */
export function createDancePanel(el, { follow, closed }) {
  let shared = []; //    the songs in the shared folder
  let busy = false; //   one is being fetched

  const choice = (key, label, about, all) => ({
    label,
    about,
    list() {
      const now = Object.hasOwn(all, settings[key]) ? settings[key] : NORMAL[key];
      return Object.entries(all).map(([id, [name]]) => ({ id, name, on: id === now }));
    },
    pick(id) { settings[key] = id; save(); },
  });

  /** Fetches another song, and dances to it. `get()` answers what went wrong, or null if you changed your mind. */
  async function change(get) {
    if (busy) return;
    busy = true;
    panel.draw();
    const wrong = await get();
    busy = false;
    if (wrong) panel.say(wrong);
    follow();
    if (panel.isOpen()) panel.draw();
  }
  const songs = () => {
    const now = songNow();
    const mine = now && !shared.includes(now.shared) ? [{ id: MINE, name: now.name, on: true }] : [];
    return [...mine, ...shared.map((name) => ({ id: name, name: name.replace(/\.\w+$/, ''), on: now?.shared === name }))];
  };

  const panel = createPanel(el, {
    title: 'Dance',
    closed,
    all: [
      choice('menuMoves', 'Moves', 'Bass shakes with the low sounds. Mix it up does all of them, one after the other.', MOVES),
      {
        label: 'Song',
        about: 'A song in the shared folder is here for everyone.',
        wide: true,
        value: () => (busy ? 'One moment' : songNow()?.name ?? 'None yet'),
        list: songs,
        pick(id) { if (id !== MINE && id !== songNow()?.shared) change(() => useShared(id)); },
      },
      choice('menuPace', 'Speed', 'Half as fast as the song, the same, or twice as fast.', PACES),
      choice('menuMight', 'Strength', 'How far it goes.', MIGHTS),
      {
        label: 'Timing',
        about: 'Does it feel too early or too late? Every song remembers its own.',
        isThere: () => Boolean(songNow()),
        list: () => LATER.map(([id, name]) => ({ id, name, on: (songNow()?.later ?? 0) === id })),
        pick: setLater,
      },
      {
        label: 'Always dance',
        about: 'Off: only while this is open. On: until you click the ball.',
        list: () => [['', 'Off'], ['on', 'On']].map(([id, name]) => ({ id, name, on: Boolean(settings.menuAlways) === Boolean(id) })),
        pick(id) { settings.menuAlways = Boolean(id); save(); follow(); },
      },
      { label: 'Song on this PC', about: 'Pick a music file. Nobody else gets that one.', press: () => change(pickSong) },
      { label: 'Back to normal', about: 'The moves it came with.', press() { Object.assign(settings, NORMAL); setLater(0); save(); } },
      { label: 'Done', about: 'Esc does the same.', press: () => panel.close() },
    ],
  });
  return {
    ...panel,
    open() {
      panel.open();
      follow();
      sharedSongs().then((names) => { shared = names; if (panel.isOpen()) panel.draw(); });
    },
  };
}

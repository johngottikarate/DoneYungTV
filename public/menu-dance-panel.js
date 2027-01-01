// The panel on the main menu where you pick how the ball dances, to which song, and who's on top after a hard spin. It dances
// while this is open, so you see what you pick. What there is to pick is in menu-dance.js, the songs are in menu-song.js, and
// the dancers in menu-dancer.js.

import { MIGHTS, MOVES, PACES } from './menu-dance.js';
import { allDancers, cutOut, dancerAt, screenOf, seenIn } from './menu-dancer.js';
import { createPanel } from './menu-panel.js';
import { pickSong, setLater, sharedSongs, songNow, useShared } from './menu-song.js';
import { save, settings } from './settings.js';

/** How much later than the beat it dances, in beats. For a song where it doesn't feel right, or a slow speaker. */
const LATER = [
  [-0.25, 'Earlier'], [-0.125, 'A bit earlier'], [0, 'On the beat'], [0.125, 'A bit later'], [0.25, 'Later'], [0.5, 'In between'],
];
const NORMAL = { menuMoves: 'spin', menuPace: 'normal', menuMight: 'normal' };
const FIRST = /^dancer$/i; // the one who was here before you could pick is a file called Dancer
const MINE = ''; // the song you picked on your own PC has no name in the shared folder

/** Shows only the part of a picture where the dancer is, with some room to move, and without a green screen. */
function comeCloser(img) {
  const [width, height] = [img.naturalWidth, img.naturalHeight];
  const pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
  pen.drawImage(img, 0, 0);
  const dots = pen.getImageData(0, 0, width, height);
  const screen = screenOf(dots);
  if (screen) cutOut(dots, screen);
  img.classList.toggle('green-screen', Boolean(screen)); // see menu.css
  const box = seenIn(dots);
  if (!box) return;
  const room = (box[3] - box[1]) * 0.12;
  const [left, top, right, bottom] = [box[0], box[1], width - box[2], height - box[3]].map((side) => Math.max(0, side - room));
  img.style.objectViewBox = `inset(${top}px ${right}px ${bottom}px ${left}px)`;
  if (height < 64) img.style.imageRendering = 'pixelated';
}

/** `follow()` starts or stops the dance, `dancer` is from menu-dancer.js, and `closed()` is called when the panel goes. */
export function createDancePanel(el, { follow, dancer, closed }) {
  let shared = []; //    the songs in the shared folder
  let dancers = []; //   the names of who's in there, the first one first
  let busy = false; //   one is being fetched
  let preview = false; // you've been on the row Dancer since you opened this, so they dance on the ball until you close it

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

  const dancerNow = () => dancers.find((name) => name === settings.menuDancer) ?? dancers[0];
  async function pickDancer(name) {
    const before = settings.menuDancer;
    if (name === dancerNow()) return;
    settings.menuDancer = name;
    save();
    if (await dancer.change() || settings.menuDancer !== name) return;
    settings.menuDancer = before; // the picture is broken
    save();
    panel.say(`${name} can't be shown.`);
    if (panel.isOpen()) panel.draw();
  }
  el.addEventListener('load', (e) => comeCloser(e.target), true);

  const panel = createPanel(el, {
    title: 'Dance',
    closed,
    all: [
      choice('menuMoves', 'Moves', 'Bass shakes with the low sounds. Mix it up does all of them, one after the other.', MOVES),
      {
        label: 'Dancer',
        about: 'Close this, and they only come out when you spin the ball as hard as you can.',
        pictures: true,
        isThere: () => dancers.length > 0,
        list: () => dancers.map((name) => ({
          id: name, name: FIRST.test(name) ? 'Original' : name, on: name === dancerNow(), picture: dancerAt(name),
        })),
        pick: pickDancer,
      },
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
    /** If you should see who you're picking right now. */
    previews() {
      if (!panel.isOpen()) preview = false;
      else if (panel.rowNow().pictures && !preview) {
        preview = true;
        dancer.ready();
      }
      return preview;
    },
    open() {
      panel.open();
      follow();
      sharedSongs().then((names) => { shared = names; if (panel.isOpen()) panel.draw(); });
      allDancers().then((names) => { dancers = names; if (panel.isOpen()) panel.draw(); });
    },
  };
}

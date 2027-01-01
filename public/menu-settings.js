// Settings on the ball of the main menu: its sounds and its dance, and there's room for more:
// a new page is one more in PAGES, with a row on the first page that opens it.
//
// A row is { label, open } to go to a page, { label, press } to do something, or { label, value, change }: change(1)
// is the next choice and change(-1) the one before. A row with `level` shows bars, and level(n) sets it.

import { SOUNDS, hear, hum, makeRoom, newSounds, soundNow } from './ball-sounds.js';
import { esc } from './html.js';
import { keyOf } from './keys.js';
import { MOVES } from './menu-dance.js';
import { getSong, pickSong, playSong, sharedSongs, songNow, stopSong, useShared } from './menu-song.js';
import { menuLook } from './menu-style.js';
import { BARS, menuLevel, menuVolumeKey, menuWords, setMenuLevel } from './menu-volume.js';
import { comeBack, stayOn, toMenu } from './menu-way.js';
import { setScreen } from './screen.js';
import { save, settings } from './settings.js';

const setLevel = (level) => {
  setMenuLevel(level);
  hear('pick');
};

/** Picks one of the sounds, or Automatic: the one that goes with the look. */
function soundRow(name, label) {
  const choices = ['', ...Object.keys(SOUNDS[name])];
  const now = () => Math.max(0, choices.indexOf(settings.menuSounds?.[name] ?? ''));
  return {
    label,
    value: () => (now() ? SOUNDS[name][choices[now()]] : `Automatic: ${SOUNDS[name][menuLook()]}`),
    async change(step) {
      const to = choices[(now() + step + choices.length) % choices.length];
      settings.menuSounds = { ...settings.menuSounds, [name]: to };
      save();
      await newSounds();
      if (soundNow(name) === (to || menuLook())) hear(name);
    },
  };
}

const TRY = 8000; // milliseconds. You hear a song this long when you pick it, and that doesn't turn the dance on
let trying = 0;
/** You hear the song here too, in place of the hum. */
async function follow() {
  if (!(trying || settings.menuAlways) || !songNow()) stopSong();
  else if (await playSong()) return makeRoom(true);
  makeRoom(false);
}
function setDance(name, to) {
  settings[name] = to;
  save();
  follow();
}
let problem = ''; // with the song you picked
async function chooseSong() {
  const answer = await pickSong();
  if (answer !== null) newSong(answer);
  return answer === '';
}
async function switchDance() {
  const on = !settings.menuAlways;
  if (on && !songNow() && !await chooseSong()) return;
  clearTimeout(trying);
  trying = 0;
  setDance('menuAlways', on);
  draw();
}
/** There's another song now, or `answer` says why not. You hear it right away. */
function newSong(answer) {
  problem = answer;
  clearTimeout(trying);
  trying = answer ? 0 : setTimeout(() => { trying = 0; follow(); }, TRY);
  follow();
  draw();
}

let shared = []; // the songs in the shared folder
let getting = false;
/** The next or the one before it in the shared folder. */
async function nextSong(step) {
  if (getting) return;
  if (!shared.length) return chooseSong();
  const now = shared.indexOf(songNow()?.shared);
  const to = now < 0 ? 0 : (now + step + shared.length) % shared.length;
  if (to === now) return;
  getting = true;
  const answer = await useShared(shared[to]);
  getting = false;
  if (answer) shared.splice(to, 1); // it doesn't work, so the next time it's skipped
  newSong(answer);
}

const PAGES = {
  main: {
    title: 'Settings',
    rows: [
      { label: 'Sound', open: 'sound' },
      { label: 'Dance', open: 'dance' },
      { label: 'Customize', press: () => comeBack('customize') },
      { label: 'Back to the menu', press: toMenu },
    ],
  },
  sound: {
    title: 'Sound',
    rows: [
      { label: 'Volume', value: menuWords, change: (step) => setLevel(menuLevel() + step), level: setLevel },
      soundRow('turn', 'Turning'),
      soundRow('pick', 'Clicking'),
      soundRow('hum', 'Background'),
      { label: 'Back', open: 'main' },
    ],
    about: () => 'These are only for the main menu. Automatic goes with the look of the menu.',
  },
  dance: {
    title: 'Dance',
    rows: [
      { label: 'Song', value: () => (getting ? 'One moment' : songNow()?.name ?? 'None yet'), change: nextSong },
      { label: 'Pick a song on this PC', press: chooseSong },
      {
        label: 'Dance to it',
        value: () => (settings.menuAlways && songNow() ? 'On' : 'Off'),
        change: switchDance,
      },
      {
        label: 'Moves',
        value: () => MOVES[settings.menuMoves] ?? MOVES.spin,
        change: () => setDance('menuMoves', settings.menuMoves === 'squash' ? 'spin' : 'squash'),
      },
      { label: 'Back', open: 'main' },
    ],
    about: () => problem || 'Songs in the shared folder are here by themselves. '
      + 'With Dance to it on, the ball always dances, until you click it.',
  },
};

const el = document.createElement('section');
el.id = 'menu-settings';
el.setAttribute('aria-label', 'Settings of the main menu');
let page = PAGES.main;
let at = 0;

const bars = () => `<span class="bars">${Array.from({ length: BARS }, (_, i) =>
  `<i data-level="${i + 1}" class="${i < menuLevel() ? 'lit' : ''}"></i>`).join('')}</span>`;
function rowOf({ label, value, change, level }, i) {
  const step = (by, sign) => (change ? `<b data-step="${by}">${sign}</b>` : '');
  const middle = value ? `<em>${level ? bars() : ''}<span>${esc(value())}</span></em>` : '';
  return `<button type="button" data-row="${i}" class="${i === at ? 'on' : ''}">
    <strong>${esc(label)}</strong>${step(-1, '◂')}${middle}${step(1, '▸')}</button>`;
}
function draw() {
  el.innerHTML = `<div><h1>${esc(page.title)}</h1>${page.rows.map(rowOf).join('')}<p>${esc(page.about?.() ?? '')}</p></div>`;
}
function open(name) {
  const from = Object.keys(PAGES).find((key) => PAGES[key] === page);
  page = PAGES[name];
  at = Math.max(0, page.rows.findIndex((row) => name === 'main' && row.open === from));
  draw();
}
function use(row, step = 1) {
  if (row.change) row.change(step);
  else if (row.open) open(row.open);
  else row.press();
  draw();
}

el.addEventListener('click', (e) => {
  const button = e.target.closest('[data-row]');
  if (!button) return;
  at = Number(button.dataset.row);
  const row = page.rows[at];
  const { level } = e.target.dataset;
  if (level) row.level(Number(level));
  else if (!row.level || e.target.dataset.step) return use(row, Number(e.target.dataset.step ?? 1));
  draw();
});
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const pressed = keyOf(e);
  const row = page.rows[at];
  if (pressed === 'up' || pressed === 'down') {
    at = (at + (pressed === 'up' ? -1 : 1) + page.rows.length) % page.rows.length;
    draw();
  } else if (pressed === 'left' || pressed === 'right') {
    if (row.change) use(row, pressed === 'left' ? -1 : 1);
  } else if (pressed === 'select') {
    if (!e.repeat) use(row);
  } else if (pressed === 'exit') {
    if (page === PAGES.main) toMenu();
    else open('main');
  } else if (pressed === 'menu') toMenu();
  else if (menuVolumeKey(pressed)) draw();
  else return;
  e.preventDefault();
});

const fit = () => setScreen(document.getElementById('tv'), settings);
addEventListener('resize', fit);
fit();
stayOn();
draw();
document.body.append(el);
hum(true); // so you hear what you change
follow();
sharedSongs().then((names) => { shared = names; });
getSong().then(draw);

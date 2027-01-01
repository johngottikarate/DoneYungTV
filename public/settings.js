// What you chose on this PC. Every part of the TV may change something in `settings`, and calls save() after it.
// boot.js gives back what was saved before this file reads it, so boot.js may never import this one.

const KEY = 'oldschool-tv';
const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');

export const settings = {
  channel: null,
  volume: 0.7,
  menuVolume: 0.5,
  menuMuted: false,
  menuAlways: false, // the bubble always dances to menuSong: see menu-song.js
  menuMoves: 'spin',
  menuSong: null,
  menuSounds: {}, // { hum, turn, pick }: of which look. Left out is the look you have
  sync: true,
  format: 'fit',
  scanlines: false,
  name: '',
  lastName: '',
  picture: '',
  photo: '',
  size: 'classic',
  look: 'original',
  wallpaper: '',
  colors: {},
  shape: 'keep',
  edges: saved.size === 'crt' ? 'medium' : 'none',
  ...saved,
};

// A hard spin of the ball used to leave this on, and then the ball danced alone from the start.
delete settings.menuDance;

export const save = () => localStorage.setItem(KEY, JSON.stringify(settings));

// Chrome was a look of its own before it became a color of the original look. Whoever had it keeps it.
if (settings.look === 'chrome') {
  settings.look = 'original';
  settings.colors = { ...settings.colors, original: { ...settings.colors?.chrome, main: 'chrome' } };
}

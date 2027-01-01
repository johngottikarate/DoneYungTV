// How loud the sounds of the main menu are. It's their own volume, not the TV's: in the menu's Settings, and with
// the keys + - and M in the menu.

import { newVolume } from './ball-sounds.js';
import { newSongVolume } from './menu-song.js';
import { save, settings } from './settings.js';

export const BARS = 10;

export const menuLevel = () => (settings.menuMuted ? 0 : Math.round(settings.menuVolume * BARS));
export const menuWords = () => (menuLevel() ? `${menuLevel() * 100 / BARS}%` : 'Off');

/** 0 is off, and that remembers how loud they were. */
export function setMenuLevel(level) {
  const to = Math.max(0, Math.min(BARS, level));
  settings.menuMuted = to === 0;
  if (to) settings.menuVolume = to / BARS;
  save();
  newVolume();
  newSongVolume();
}
export const muteMenu = () => setMenuLevel(menuLevel() ? 0 : Math.round(settings.menuVolume * BARS));

/** Takes a button of the remote. False if it's not for the volume. */
export function menuVolumeKey(button) {
  const step = { louder: 1, quieter: -1 }[button];
  if (step) setMenuLevel(menuLevel() + step);
  else if (button === 'mute') muteMenu();
  else return false;
  return true;
}

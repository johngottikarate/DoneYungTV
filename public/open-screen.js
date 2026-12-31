// Which screen is open: startup, tv, guide, details, ondemand, mail, friends, profile, settings, or off.
// Don't forget to import `screen`. Every window has one of its own, about the monitor, so it wouldn't give an error.

import { $ } from './page.js';

export let screen = 'startup';
const listeners = [];

/** Opens a screen. What's on it is drawn by the screen itself. */
export function show(name) {
  screen = $('tv').dataset.screen = name;
  for (const listener of listeners) listener();
}

/** Calls this every time a screen opens. */
export const onShow = (listener) => listeners.push(listener);

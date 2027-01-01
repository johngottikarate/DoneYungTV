// Which screen is open: startup, tv, guide, details, ondemand, mail, friends, profile, settings, or off. The main menu
// has chat, friends and profile (menu-people.js).
// Don't forget to import `screen`. Every window has one of its own, about the monitor, so it wouldn't give an error.

import { $ } from './page.js';

export let screen = 'startup';
/** Where the chat is: next to the picture of the TV. The main menu has a screen of its own for it. */
export let chatScreen = 'tv';
/** True in the main menu. Then there's no picture, so nothing to watch together either. */
export const inMenu = () => chatScreen === 'chat';
/** `yes` is false once the menu is left for an app: that can be the TV. */
export function runInMenu(yes = true) { chatScreen = yes ? 'chat' : 'tv'; }

const listeners = [];

/** Opens a screen. What's on it is drawn by the screen itself. */
export function show(name) {
  screen = $('tv').dataset.screen = name;
  for (const listener of listeners) listener();
}

/** Calls this every time a screen opens. */
export const onShow = (listener) => listeners.push(listener);

// The keys that do the same on every page of the main menu as on the TV: D gets an update, and F is full screen.

import { createOurWindow } from './our-window.js';
import { restartTv } from './updates.js';

const ourWindow = createOurWindow(); // it also keeps the size of the window, and brings full screen back after an update

/** Takes a button of the remote. False if it's not one of these. */
export function menuKey(button) {
  if (button === 'update') restartTv();
  else if (button === 'fullscreen') ourWindow.fullScreen();
  else return false;
  return true;
}

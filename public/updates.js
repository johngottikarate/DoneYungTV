// An update is waiting: you hear it once, on the TV and in the main menu, and get it with D or a click.

import { button } from './html.js';
import { internet, update } from './lineup.js';
import { inMenu, screen } from './open-screen.js';
import { order } from './startup.js';
import { toast, updateToast } from './toast.js';

const KEY = 'oldschool-tv-told'; // for this window: the update we told about, so another app doesn't say it again
let restarting = false;

function isNews() {
  try {
    if (sessionStorage.getItem(KEY) === update) return false;
    sessionStorage.setItem(KEY, update);
  } catch { /* no storage: then you hear it in every app */ }
  return true;
}

/** The button that stays as long as there's an update: in the guide, and next to the ball of the main menu. */
export const updateButton = () => (update
  ? button('class="who-line" data-restart="1"', 'Update ready: press D to restart') : '');

/** The guide has that button, so there the message waits until you go on. */
export function tellUpdate() {
  if (!update || restarting || (!inMenu() && ['guide', 'startup', 'off'].includes(screen))) return;
  if (isNews()) updateToast();
}

/** The internet went or came back. */
export function tellInternet() {
  const { mode, chosen } = internet;
  toast(mode === 'online' ? 'Back online' : chosen ? 'Offline mode is on' : 'No internet. Offline mode is on', 5000);
}

/** Gets the update. The page loads again by itself once the new version is on. */
export async function restartTv() {
  if (restarting) return;
  if (!update) return toast('You have the newest version', 3000);
  restarting = true;
  toast('Getting the update. It restarts by itself', 60000);
  const answer = await order('/api/restart').then((res) => res?.json()).catch(() => null);
  if (answer?.restarting) return;
  restarting = false;
  toast(answer?.problem ?? "That didn't work. Close the TV and open it again", 9000);
}

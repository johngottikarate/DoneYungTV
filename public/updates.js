// An update is waiting: the TV says so once, and gets it when you press D.

import { update } from './lineup.js';
import { screen } from './open-screen.js';
import { order } from './startup.js';
import { toast } from './toast.js';

let told = null; // the update we told about
let restarting = false;

/** The guide has its own button for an update, so there the message waits until you go on. */
export function tellUpdate() {
  if (!update || update === told || restarting || ['guide', 'startup', 'off'].includes(screen)) return;
  told = update;
  toast("There's an update. Press D to restart the TV", 12000);
}

/** Gets the update. The page loads again by itself once the new version is on. */
export async function restartTv() {
  if (restarting) return;
  if (!update) return toast('You have the newest version', 3000);
  restarting = true;
  toast('Getting the update. The TV restarts by itself', 60000);
  const answer = await order('/api/restart').then((res) => res?.json()).catch(() => null);
  if (answer?.restarting) return;
  restarting = false;
  toast(answer?.problem ?? "That didn't work. Close the TV and open it again", 9000);
}

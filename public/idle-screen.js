// The idle screen: in the Original look, a click on our logo lets it bounce around a black screen, like on an
// old DVD player. Any key or click ends it, and does nothing else. The bouncing itself is in saver.js.

import { keyOf } from './keys.js';
import { $ } from './page.js';
import { createSaver } from './saver.js';
import { now } from './time.js';
import { toastShows } from './toast.js';

/** `ended(away)` gets how many seconds it was on. `press` is the remote, for what still works in here. */
export function createIdleScreen({ started, ended, press, fullScreen }) {
  const tv = $('tv');
  const saver = createSaver($('saver'), () => $('logo').querySelector('svg'));
  let since = 0;

  function start() {
    document.activeElement?.blur?.();
    since = now();
    saver.start();
    tv.classList.add('saving');
    started();
  }
  function stop() {
    saver.stop();
    tv.classList.remove('saving');
    ended(now() - since);
  }

  addEventListener('keydown', (e) => { // capture: the key that ends it does nothing else
    if (!saver.on || e.ctrlKey || e.metaKey || e.altKey || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const key = keyOf(e);
    if (key === 'fullscreen') return fullScreen(); // it only gets bigger
    stop();
    if (toastShows() && ['join', 'decline', 'update'].includes(key)) press(key); // what the message asked for
  }, true);

  return { start, stop, fit: saver.fit, get on() { return saver.on; } };
}

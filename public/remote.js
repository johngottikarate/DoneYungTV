// The remote. Every button comes in here: from a key on the keyboard (keys.js), or from another part of the TV that
// presses one for you.

import { keyOf } from './keys.js';
import { screen } from './open-screen.js';

/**
 * `first` are the parts that may take a button before the rest of the TV, in this order: each says true if it did.
 * `buttons` is what a button does on any screen, and `screens` get the ones that are left.
 * `typing` is for the text fields in a part of the page: there, a key is a letter and not a button.
 */
export function createRemote({ turnOn, skipStartup, wake, first, buttons, screens, typing }) {
  function press(key) {
    if (screen === 'off') return turnOn();
    if (screen === 'startup') return skipStartup();
    wake();
    if (first.some((takes) => takes(key))) return;
    if (Object.hasOwn(buttons, key)) return buttons[key]();
    screens[screen]?.press?.(key);
  }

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const field = Object.keys(typing).find((id) => e.target.closest?.(`#${id} input`));
    if (field) return typing[field](e);
    const key = keyOf(e);
    const anyKey = screen === 'off' || screen === 'startup';
    if (anyKey ? ['Tab', 'Shift'].includes(e.key) : !key) return;
    e.preventDefault();
    press(key);
  });

  return { press };
}

// The mouse: what a click does, scrolling, and hiding the pointer when you leave it alone.

import { screen } from './open-screen.js';

const POINTER_STAYS = 4000;

/**
 * `clicks` is a list of [what you clicked, what that does, when]. The first one that fits counts, so the order
 * matters. What you clicked is a CSS selector, and `when(target)` is only there if it doesn't always count.
 * `wheel` has what scrolling does on each screen.
 */
export function createMouse(tv, { turnOn, skipStartup, idleScreen, clicks, wheel }) {
  tv.addEventListener('click', (e) => {
    const { target } = e;
    if (screen === 'off') return turnOn();
    if (screen === 'startup') return skipStartup();
    if (target.id === 'bubbles') return; // bubbles.js
    if (idleScreen.on) {
      idleScreen.stop();
      if (!target.closest('#toast')) return;
    }
    for (const [selector, does, when] of clicks) {
      const clicked = target.closest(selector);
      if (clicked && (!when || when(target))) return does(clicked, e);
    }
  });

  tv.addEventListener('wheel', (e) => {
    if (!e.deltaY || idleScreen.on) return;
    wheel[screen]?.(Math.sign(e.deltaY), e.target);
  }, { passive: true });

  let timer;
  function showPointer() {
    document.body.classList.remove('idle');
    clearTimeout(timer);
    timer = setTimeout(() => document.body.classList.add('idle'), POINTER_STAYS);
  }
  addEventListener('mousemove', showPointer);
  showPointer();
}

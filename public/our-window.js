// Our own window: full screen, and keeping its size and place, so the TV opens the way you left it (lib/window.js).
// This file needs the `screen` of the browser, about the monitor. So it never imports ours from open-screen.js.

import { toast } from './toast.js';

const KEY = 'oldschool-tv-window';
const MINIMIZED = -30000; // Windows puts it this far to the left then

const inTab = matchMedia('(display-mode: browser)').matches; // an ordinary browser tab: not our window, so not ours to keep
const isFull = () => Boolean(document.fullscreenElement) || matchMedia('(display-mode: fullscreen)').matches;

/** How it was the last time: { x, y, width, height }, and full or max. */
function lastWindow() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}

/** The screen the window is on, or the nearest one. */
function monitor() {
  const { availLeft: left = 0, availTop: top = 0, availWidth: width, availHeight: height } = window.screen;
  const has = (x, y) => x > left - 20 && y > top - 20 && x < left + width - 100 && y < top + height - 100;
  return { left, top, width, height, has };
}

let ours = null;
/** There's one window, so the main menu and the TV share this. */
export const createOurWindow = () => (ours ??= create());
function create() {
  let wasFull = Boolean(lastWindow().full) && !isFull() && !inTab;

  function keep() {
    if (document.hidden || inTab) return;
    const full = isFull();
    if (full) wasFull = false;
    else if (wasFull) return; // an update reloaded the page, which ends full screen. The next key or click brings it back
    const { outerWidth: width, outerHeight: height, screenX: x, screenY: y } = window;
    if (!full && (width < 320 || height < 240 || x < MINIMIZED)) return;
    const on = monitor();
    const last = lastWindow();
    let next;
    if (full || (width >= on.width && height >= on.height)) { // then it keeps the size from before, and a place on this same screen
      const place = on.has(last.x, last.y) ? { x: last.x, y: last.y } : { x: on.left + 60, y: on.top + 60 };
      next = { width: last.width, height: last.height, ...place, [full ? 'full' : 'max']: true };
    } else {
      next = { width, height, ...(on.has(x, y) ? { x, y } : {}) };
    }
    if (JSON.stringify(next) === JSON.stringify(last)) return;
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* no storage */ }
  }
  setInterval(keep, 1000); // there's no event for moving a window

  /** What Chrome leaves to us when it opens the window. */
  setTimeout(() => {
    if (inTab || isFull() || screenX < MINIMIZED) return;
    const on = monitor();
    if (lastWindow().max && !wasFull) { // it has no way to open an app window maximized
      if (outerWidth >= on.width && outerHeight >= on.height) return;
      moveTo(on.left, on.top);
      resizeTo(on.width, on.height);
    } else if (!on.has(screenX, screenY)) { // that screen is off or gone now, and it opens there anyway
      moveTo(on.left + 60, on.top + 60);
    }
  }, 300);

  for (const type of ['keydown', 'pointerdown']) {
    addEventListener(type, (e) => {
      if (!wasFull || !e.isTrusted || e.key === 'Escape') return;
      wasFull = false;
      if (isFull() || e.key?.toLowerCase() === 'f') return; // F does it by itself
      document.documentElement.requestFullscreen?.().catch(() => {});
    }, true);
  }

  return {
    /** Into full screen, or out of it. */
    fullScreen() {
      wasFull = false;
      if (document.fullscreenElement) return document.exitFullscreen();
      if (!isFull()) return document.documentElement.requestFullscreen?.().catch(() => toast('Full screen is blocked here'));
      // The window itself opened in full screen (lib/window.js), and a new size ends that.
      const { width = 1120, height = 880 } = lastWindow();
      resizeTo(width, height);
    },
  };
}

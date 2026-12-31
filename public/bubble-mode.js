// Bubble mode: in the Frutiger Aero look, a click on our logo lets the bubbles in the background loose.
// How they look and move is in bubbles.js.

import { createBubbles } from './bubbles.js';
import { isAero, setBubbling, wallpaperNow } from './look.js';
import { screen } from './open-screen.js';
import { $ } from './page.js';
import { settings } from './settings.js';
import { playSound } from './sounds.js';

const EDGE = 0.3; // rem, around the picture they bounce off

/** Where the bubbles are now: the whole screen, around the picture. Null where there are none. */
function area() {
  if (['tv', 'off', 'startup'].includes(screen)) return null;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const all = $('bubbles').getBoundingClientRect();
  const picture = $('picture').getBoundingClientRect();
  return {
    rem,
    edge: Boolean(wallpaperNow()), // or you wouldn't see them on a white one
    w: all.width / rem,
    h: all.height / rem,
    wall: {
      x: (picture.left - all.left) / rem - EDGE,
      y: (picture.top - all.top) / rem - EDGE,
      w: picture.width / rem + EDGE * 2,
      h: picture.height / rem + EDGE * 2,
    },
  };
}

export function createBubbleMode(video) {
  const counter = $('popped');
  const bubbles = createBubbles($('bubbles'), {
    area,
    popped() {
      playSound('pop', { volume: settings.volume, muted: video.muted });
      count();
    },
  });
  function count() {
    counter.hidden = !bubbles.on;
    counter.textContent = bubbles.count ? `${bubbles.count} popped` : 'Click a bubble to pop it, or drag it';
  }
  function toggle() {
    if (bubbles.on) bubbles.stop();
    else bubbles.start();
    setBubbling(bubbles.on);
    count();
  }

  return {
    toggle,
    look: bubbles.look,
    /** The look may be another one now, without bubbles. */
    checkLook() { if (bubbles.on && !isAero()) toggle(); },
  };
}

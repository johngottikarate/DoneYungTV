// Your own colors on the main menu. menu.css has the ones a look comes with, and this turns them into the colors you
// picked: `main` is what everything is made of, and `accent` is the light in it.

import { colorOf, toHex, toLch } from './colors.js';

const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
/** The shared colors this can change. Without a pick they go back to what's in menu.css. */
export const NAMES = [
  'deep', 'mid', 'light', 'text', 'halo', 'row', 'back', 'pill', 'pill-edge', 'logo', 'logo-tv', 'logo-tv-light', 'logo-tv-dark',
].map((name) => `--menu-${name}`);

/** `base` is { '--menu-deep': '#0b2a06', ... } as the look has them. Gives only the ones that change. */
export function menuColors(base, { main, accent }) {
  const body = colorOf(main);
  const lamp = colorOf(accent) ?? body;
  if (!lamp) return {};
  const was = (name) => toLch(base[`--menu-${name}`].slice(0, 7));
  const out = {};
  const set = (name, color, alpha = '') => { out[`--menu-${name}`] = toHex(color) + alpha; };

  if (body) {
    const [from, to] = [toLch(body.from), toLch(body.to)];
    const bright = was('deep').l > 0.4; // the menu by day
    set('deep', { ...from, l: clamp(was('deep').l + (from.l - 0.55) * 0.35, 0.16, 0.6) });
    set('mid', { ...to, l: clamp(was('mid').l + (to.l - 0.62) * 0.5, 0.42, 0.88) });
    const shade = { l: bright ? 0.33 : 0.17, c: Math.min(from.c, 0.07), h: from.h };
    set('halo', shade, bright ? '80' : '');
    set('row', shade, bright ? '99' : 'b3'); // the rows of Settings on the ball
    if (!bright) set('back', { l: 0.08, c: Math.min(from.c, 0.03), h: from.h });
  }
  const glow = toLch(lamp.to);
  set('light', { ...glow, l: clamp(glow.l + 0.12, 0.8, 0.95) });
  set('text', { l: 0.985, c: Math.min(glow.c, 0.02), h: glow.h });

  // Glossy, like the buttons of the TV, and never so light that white text gets lost on it.
  const pill = { ...glow, l: clamp(glow.l, 0.36, 0.6), c: Math.min(glow.c, 0.19) };
  const step = (more) => toHex({ ...pill, l: pill.l + more });
  out['--menu-pill'] = `linear-gradient(180deg, ${step(0.1)}, ${step(0)} 47%, ${step(-0.11)} 51%, ${step(0.02)})`;
  set('pill-edge', { ...glow, l: 0.9, c: Math.min(glow.c, 0.12) });

  set('logo', { ...glow, l: 0.89, c: Math.min(glow.c, 0.09) });
  set('logo-tv', { ...glow, l: clamp(glow.l, 0.66, 0.82) });
  set('logo-tv-light', { ...glow, l: 0.95, c: Math.min(glow.c, 0.08) });
  set('logo-tv-dark', { ...glow, l: 0.46 });
  return out;
}

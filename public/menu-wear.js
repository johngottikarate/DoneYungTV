// Puts the look and the colors of the main menu on the page. Every app of the menu does it when it starts, because you can go from
// one to the other without the ball in between. The TV puts on its own: see look.js.

import { NAMES, menuColors } from './menu-colors.js';
import { menuLook, styleNow } from './menu-style.js';

/** Your own colors go over the ones of the look, and those are only there to read without yours. */
export function wearMenu(page = document.documentElement) {
  for (const one of NAMES) page.style.removeProperty(one);
  page.dataset.look = menuLook();
  const css = getComputedStyle(page);
  const own = menuColors(Object.fromEntries(NAMES.map((one) => [one, css.getPropertyValue(one).trim()])), styleNow());
  for (const [one, value] of Object.entries(own)) page.style.setProperty(one, value);
}

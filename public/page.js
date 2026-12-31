// Putting things on the page.

export const $ = (id) => document.getElementById(id);

/** Only touch the page when something changed, so clicks are never lost to a redraw. */
export function paint(el, html) {
  if (el.painted === html) return;
  el.innerHTML = html;
  el.painted = html;
}

/** Shows something for a while. */
export function flash(el, ms) {
  el.hidden = false;
  clearTimeout(el.timer);
  el.timer = setTimeout(() => { el.hidden = true; }, ms);
}

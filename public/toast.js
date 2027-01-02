// The messages at the bottom of the screen. The volume bar is in the same spot, so only one of the two shows.

import { button, esc } from './html.js';
import { $, flash } from './page.js';
import { pictureOf } from './pictures.js';

const el = $('toast');

export function toast(text, ms = 1800) {
  $('volume').hidden = true;
  el.classList.remove('ask', 'update');
  el.textContent = text;
  flash(el, ms);
}

/** There's an update, with a button to get it. */
export function updateToast() {
  toast('', 12000);
  el.classList.add('ask', 'update');
  delete el.dataset.from; // nobody asked this
  el.innerHTML = `<span>There's an update</span>${button('class="cell on" data-restart="1"', '<span>Restart (D)</span>')}`;
}

/** Someone invites you or wants to join: a pop-up with Accept and Decline, on any screen. */
export function askToast({ id, name, picture }, text) {
  toast('', 15000);
  el.classList.add('ask');
  el.dataset.from = id;
  const answer = (what, look, label) => button(`class="${look}" data-chat="${what}" data-who="${esc(id)}"`, `<span>${label}</span>`);
  el.innerHTML = [
    `${pictureOf(picture, name)}<span><b>${esc(name)}</b> ${text}</span>`,
    answer('yes', 'cell on', 'Accept (J)'),
    answer('no', 'cell', 'Decline (N)'),
  ].join('');
}

export function hideToast() { el.hidden = true; }
export const toastShows = () => !el.hidden;
export const toastSays = (text) => toastShows() && el.textContent === text;
/** The id of who the last question was from, or null if there was another message after it. */
export const askedBy = () => (el.classList.contains('ask') ? el.dataset.from : null);

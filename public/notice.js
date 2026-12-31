// What the TV says in the middle of the picture when there is no picture.

import { esc } from './html.js';
import { $, paint } from './page.js';

const [picture, notice] = ['picture', 'notice'].map($);

/** Without a title, it goes away. */
export function setNotice(title, text = '') {
  notice.hidden = !title;
  if (title) paint(notice, `<b>${esc(title)}</b>${esc(text)}`);
}

/** Says that it's searching if this takes longer than `ms`. `isNeeded()` can still say no by then. */
export function searchAfter(ms, isNeeded = () => true) {
  picture.searching = setTimeout(() => {
    if (isNeeded()) setNotice('Searching for satellite signal...', 'Please stand by. (771)');
  }, ms);
}
export const stopSearching = () => clearTimeout(picture.searching);

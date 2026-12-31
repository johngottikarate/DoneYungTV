// One line for the banner and the guide: who is on, and where.

import { ASKS, isQuestion, place } from './friend-words.js';
import { button, esc } from './html.js';
import { friends } from './saved-people.js';
import { settings } from './settings.js';

const line = (open, name, text) => button(`class="who-line" data-open="${open}"`, `${esc(name)} ${text}`);

export function createWhoLine({ together, chat, members, isWith }) {
  function doing(p) {
    const status = chat.status(p);
    if (isQuestion(status)) return ASKS[status];
    if (isWith(p)) return 'is watching with you';
    if (p.live) return 'is live';
    if (chat.isIn(p)) return 'is in your chat';
    return p.watching ? `is watching ${esc(place(p.watching))}` : 'is on';
  }

  return function whoLine() {
    const people = together.others();
    const p = people.find((other) => isQuestion(chat.status(other))) ?? members()[0] ?? people[0];
    if (p) return line('together', p.name, doing(p));
    const asks = settings.name && together.people().find(({ id }) => friends.status(id) === 'asks');
    return asks ? line('friends', asks.name, 'wants to be friends') : '';
  };
}

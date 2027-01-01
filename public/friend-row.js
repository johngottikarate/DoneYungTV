// A friend in the chat panel: picture, name, what they're up to, and the buttons for what you can do.
// A click on the name shows the rest.

import { isQuestion, place, usingNow } from './friend-words.js';
import { button, esc } from './html.js';
import { icons } from './icons.js';
import { playing } from './on-now.js';
import { inMenu } from './open-screen.js';
import { pictureOf } from './pictures.js';

const ASKING = { invite: 'Invites you', join: 'Wants to join', asked: 'Waiting...' };

export function createFriendRow({ chat, watchAlong, inSync }) {
  function doing(p) {
    const asking = ASKING[chat.status(p)];
    if (asking) return asking;
    const sync = chat.isIn(p) && inSync.line(p);
    if (sync) return sync;
    if (watchAlong.isWith(p)) return 'Watching with you';
    if (p.live) return p.direct ? 'Live now' : 'Live, connecting...';
    return p.watching ? place(p.watching) : usingNow(p);
  }

  function tiles(p, main) {
    const tile = (what, icon, label) => {
      const isMain = main?.[0] === what && main[1] === p.id;
      const title = `${esc(label)}${isMain ? ' (J)' : ''}`;
      const does = `data-chat="${what}" data-who="${esc(p.id)}"`;
      return button(`class="tile ${isMain ? 'on' : ''}" ${does} title="${title}" aria-label="${esc(label)}"`, icons[icon]);
    };
    const status = chat.status(p);
    if (isQuestion(status)) return tile('yes', 'yes', 'Accept') + tile('no', 'no', 'Decline (N)');
    const isOn = playing?.episode.live === p.id;
    const live = p.live && p.direct && !isOn && !inMenu() ? tile('live', 'live', `Watch ${p.name} live`) : '';
    if (status === 'asked') return live + tile('take-back', 'no', 'Take back');
    if (status === 'none') return live + tile('invite', 'invite', `Invite ${p.name}`);
    if (!p.watching || inMenu()) return live;
    if (watchAlong.following === p.id) return live + tile('watch', 'stop', 'Stop watching');
    return watchAlong.isWith(p) ? live : live + tile('watch', 'watch', `Watch with ${p.name}`);
  }

  function more(p) {
    const cell = (does, label) => button(`class="cell goes-on" ${does}`, `<span>${label}</span>`);
    const { title, show } = p.watching ?? {};
    return [
      '<div class="friend-more">',
      title ? `<p>${esc(show)}: ${esc(title)}</p>` : '',
      p.direct ? '' : '<p>Still connecting, so messages take longer.</p>',
      chat.status(p) === 'none' ? cell(`data-chat="ask" data-who="${esc(p.id)}"`, 'Ask to join') : '',
      cell(`data-profile="${esc(p.id)}"`, 'See profile'),
      '</div>',
    ].join('');
  }

  /** `main` is what the J key does (chat-actions.js): that button is orange. */
  return function friendRow(p, { main, open }) {
    const text = `<span><b>${esc(p.name)}</b><small class="${p.live ? 'live' : ''}">${esc(doing(p))}</small></span>`;
    const about = `class="friend-name" data-row="${esc(p.id)}" title="${esc(p.name)}: more"`;
    const row = `<div class="friend">${button(about, pictureOf(p.picture, p.name) + text)}${tiles(p, main)}</div>`;
    return open ? row + more(p) : row;
  };
}

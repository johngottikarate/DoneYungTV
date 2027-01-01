// The Friends screen (A): a tab of the guide. How it looks and moves is in people.js, and here it gets your friends.

import { createFriendActions } from './friend-actions.js';
import { place } from './friend-words.js';
import { internet } from './lineup.js';
import { screen, show } from './open-screen.js';
import { createPeopleScreen } from './people.js';
import { friends } from './saved-people.js';
import { settings } from './settings.js';

const PROBLEMS = {
  'no-folder': 'This needs the shared folder. See Settings, Shared cloud.',
  busy: 'The TV is also open in another window on this PC. Use that one.',
};

/** `company` has the chat and the people in it (company.js), and `icons()` draws the row of buttons under the guide. */
export function createFriendsTab(el, { company, icons, openProfile, openGuide, labels }) {
  const { together, chat, watchAlong, chatActions, panel, username, weDidSomething } = company;
  let cameFrom = 'guide'; // where Esc goes

  const actions = createFriendActions({ together, watchAlong, changed: weDidSomething, draw: () => people.draw() });
  const people = createPeopleScreen(el, {
    icons,
    labels,
    me: () => ({ name: settings.name, picture: settings.picture, wanted: settings.wanted || settings.lastName }),
    problem: () => (internet.mode === 'offline' ? 'Friends need the internet.' : PROBLEMS[together.status] ?? ''),
    people: () => (settings.name ? together.people() : []),
    mine: () => (settings.name ? friends.list() : []),
    status: friends.status,
    where: (p) => place(p.watching),
    with: watchAlong.isWith,
    following: (id) => watchAlong.following === id,
    chat: chat.status,
    ending: () => actions.ending,
    act(what, id) {
      if (what.startsWith('chat-')) return chatActions.act(what.slice(5), id);
      if (what === 'profile') return openProfile(id);
      if (what !== 'message') return actions.act(what, id);
      panel.open();
      panel.focus();
    },
    name: username.ask,
    picture: () => panel.pickPicture(),
    back: leave,
  });

  function open(tab) {
    if (screen !== 'friends') cameFrom = screen === 'tv' ? 'tv' : 'guide';
    actions.forget();
    show('friends');
    people.open(tab);
  }
  function leave() { if (cameFrom === 'tv') show('tv'); else openGuide(); }

  return {
    open,
    toggle() { if (screen === 'friends') leave(); else open(); },
    draw: people.draw,
    press: people.press,
    click: people.click,
    typing: people.typing,
  };
}

// Chat, Profile and Friends on the ball of the main menu. They're the same ones as on the TV, without the picture: no
// watching along, no going live, and no stars or reviews. You can talk with friends who are in the menu or on the TV.
//
// The TV's own screens in index.html are used for it. menu-people.css gives them the colors of the menu.

import { createCompany } from './company.js';
import { USING, isQuestion } from './friend-words.js';
import { howLong } from './friends.js';
import { createFriendsTab } from './friends-tab.js';
import { button, esc } from './html.js';
import { icons } from './icons.js';
import { keyOf } from './keys.js';
import { readInternet } from './lineup.js';
import { menuVolumeKey, menuWords } from './menu-volume.js';
import { stayOn, toMenu } from './menu-way.js';
import { runInMenu, screen, show } from './open-screen.js';
import { $ } from './page.js';
import { createProfileScreen } from './profile-screen.js';
import { friendsWith } from './profile-tab.js';
import { copies, profile } from './saved-people.js';
import { setScreen } from './screen.js';
import { settings } from './settings.js';
import { hideToast, toast } from './toast.js';

const nothing = () => {};
/** What the TV has and the menu doesn't. */
const NO_PLAYER = { spot: () => null, slow: nothing, jump: nothing, again: nothing, steady: nothing };
const NO_STREAMS = { id: null, watching: null, viewers: () => [], hear: nothing, only: nothing, stop: nothing };

/** The button on a friend's profile, for how it is between you in the chat (chat.js): [what it does, what it says]. */
const TALK = { in: ['open', 'Open chat'], asked: ['take-back', 'Take back'], none: ['invite', 'Invite to chat'] };
const ICONS = { tv: 'ondemand', chat: 'chat', profile: 'profile', friends: 'friends', settings: 'settings', menu: 'menu' };

const tv = $('tv');
let started = null;

/** The row at the bottom: from one to the other, and back to the ball. */
function ways() {
  const way = (name, icon, label, key) => {
    const about = `title="${label} (${key})" aria-label="${label}"`;
    return button(`class="${screen === name ? 'on' : ''}" data-way="${name}" ${about}`, `${icons[icon]}<span>${label}</span>`);
  };
  return [
    way('chat', 'chat', 'Chat', 'W'),
    way('profile', 'profile', 'Profile', 'U'),
    way('friends', 'friends', 'Friends', 'A'),
    way('menu', 'menu', 'Main menu', 'Q'),
  ].join('');
}

function start(first) {
  runInMenu();
  tv.classList.add('in-menu');
  const fit = () => setScreen(tv, settings);
  addEventListener('resize', fit);
  fit();

  const company = createCompany({
    video: $('video'),
    player: NO_PLAYER,
    goLive: NO_STREAMS,
    tv: {
      tune: nothing,
      join: nothing,
      carryOn: nothing,
      channelsChanged: nothing,
      makeRoom: nothing,
      drawPeople: () => draw(),
      drawFriends: () => friendsTab.draw(),
      profileChanged: () => draw(),
    },
  });
  const { together, chat, panel, chatActions, reactions } = company;
  const row = document.createElement('div');
  row.className = 'icons ways';
  tv.append(row);

  const friendsTab = createFriendsTab($('friends'), {
    company,
    icons: () => '', // the row at the bottom is there on every screen
    openProfile: (id) => openProfile(id),
    openGuide: () => go(first),
  });
  const profileScreen = createProfileScreen($('profile'), {
    mine: profile,
    copyOf: copies.get,
    me: () => ({ name: settings.name || settings.lastName || 'You', picture: settings.picture }),
    showing: () => null,
    icons: () => '',
    friends: () => friendsWith(together.others()),
    changed: () => together.tellProfile(),
    pickPicture: () => panel.pickPicture(() => openProfile('me', 'edit')),
    close: () => leave('profile'),
    toast,
    ratings: false,
    card,
  });

  /** What a friend is using right now, like on Discord, and the button to talk with them. */
  function card({ id, on, app, started, watching }) {
    if (!on) return '<div class="using off"><p>Not on right now.</p></div>';
    const p = together.others().find((other) => other.id === id);
    const status = p ? chat.status(p) : 'none';
    const [does, label] = isQuestion(status) ? ['yes', 'Accept'] : TALK[status];
    const facts = [
      watching && `${watching.channel} ${watching.station}`,
      watching && [watching.show, watching.title].filter(Boolean).join(': '),
      started && `For ${howLong(started)}`,
    ].filter(Boolean);
    const talk = button(`class="cell on" data-chat="${does}" data-who="${esc(id)}"`, `<span>${label}</span>`);
    return `<div class="using"><i>${icons[ICONS[app]] ?? icons.menu}</i>
      <div><small>Using now</small><b>${esc(app === 'menu' ? 'Main menu' : USING[app] ?? 'Online')}</b>
      ${facts.map((fact) => `<p>${esc(fact)}</p>`).join('')}</div>${talk}</div>`;
  }

  function draw() {
    if (screen === 'friends') friendsTab.draw();
    if (screen === 'profile') profileScreen.refresh();
    row.innerHTML = ways();
  }
  function openProfile(id, tab) {
    show('profile');
    profileScreen.open(id, tab);
    draw();
  }
  function go(name) {
    if (name === 'menu') return toMenu();
    if (name === 'chat') {
      hideToast(); // 'press W' has no use anymore
      panel.open();
    }
    if (name === 'profile') openProfile();
    if (name === 'friends') friendsTab.open();
    draw();
  }
  /** Out of a screen: to the one you picked on the ball, and from there back to the ball. */
  const leave = (name) => go(name === first ? 'menu' : first);

  // ---- keys and clicks ----

  const buttons = {
    menu: toMenu,
    together: () => go('chat'),
    profile: () => go('profile'),
    friends: () => go('friends'),
    join: chatActions.join,
    decline: chatActions.decline,
  };
  function press(key) {
    if (company.pressReact(key) || reactions.press(key)) return;
    if (menuVolumeKey(key)) return toast(`Menu sounds: ${menuWords()}`);
    if (Object.hasOwn(buttons, key)) return buttons[key]();
    if (screen === 'friends') friendsTab.press(key);
    else if (screen === 'profile') profileScreen.press(key);
    else if (key === 'exit') leave('chat');
    else if (key === 'select') panel.focus();
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.('#friends input')) return friendsTab.typing(e);
    if (e.target.closest?.('#together input')) {
      if (e.key === 'Escape') e.target.blur(); // once more goes back
      return;
    }
    const key = keyOf(e);
    if (!key) return;
    e.preventDefault();
    press(key);
  });

  const clicks = [
    ['[data-way]', ({ dataset }) => go(dataset.way)],
    ['[data-chat=open]', () => go('chat')],
    ['[data-chat]', ({ dataset }) => {
      chatActions.act(dataset.chat, dataset.who);
      draw();
    }],
    ['#profile', (_, e) => profileScreen.click(e)],
    ['[data-row]', ({ dataset }) => panel.toggleRow(dataset.row), '#together'],
    ['[data-picture]', () => panel.togglePictures(), '#together'],
    ['[data-profile]', ({ dataset }) => openProfile(dataset.profile), '#together'],
    ['[data-close]', () => leave('chat')],
    ['#together', (_, { target }) => panel.click(target)],
    ['#friends', (_, { target }) => friendsTab.click(target)],
  ];
  tv.addEventListener('click', (e) => {
    for (const [what, does, inside] of clicks) {
      const clicked = e.target.closest(what);
      if (clicked && (!inside || clicked.closest(inside))) return does(clicked, e);
    }
  });
  tv.addEventListener('error', (e) => { if (e.target.matches?.('.face img')) e.target.remove(); }, true); // the letter behind it shows

  // ---- the others ----

  const events = stayOn();
  events.addEventListener('meet', (e) => together.meet(JSON.parse(e.data)));
  async function look() {
    await readInternet();
    together.tell();
    panel.draw();
  }
  events.addEventListener('lineup', look);
  setInterval(look, 30000);
  setInterval(() => {
    company.tick();
    draw();
  }, 1000);
  look();
  return go;
}

/** Opens one of the three: 'chat', 'profile' or 'friends'. */
export function openPeople(name) {
  started ??= start(name);
  started(name);
}

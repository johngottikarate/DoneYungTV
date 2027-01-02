// Profile and Friends on the ball of the main menu, set up like Discord because Chris wants it that way: a column with your friends
// at the left (menu-side.js), and the screen next to it. They're the same ones as on the TV, and it's the same profile: change it
// here and it's changed there. Ratings, reviews and favorites are only on the TV. The chat is an app of its own (menu-chat.js).
//
// The TV's own screens in index.html are used for it. menu-people.css gives them the colors of the menu.

import { createCompany } from './company.js';
import { createFriendsTab } from './friends-tab.js';
import { isQuestion } from './friend-words.js';
import { keyOf } from './keys.js';
import { readInternet } from './lineup.js';
import { menuKey } from './menu-keys.js';
import { profileLook } from './menu-profile.js';
import { askRoom, popUp } from './menu-presence.js';
import { createSide, requestCount } from './menu-side.js';
import { menuVolumeKey, menuWords } from './menu-volume.js';
import { comeBack, stayOn, toMenu } from './menu-way.js';
import { wearMenu } from './menu-wear.js';
import { runInMenu, screen, show } from './open-screen.js';
import { $ } from './page.js';
import { createProfileAvatar } from './menu-profile-avatar.js';
import { createProfileScreen } from './profile-screen.js';
import { friendsWith } from './profile-tab.js';
import { createRoom } from './room.js';
import { copies, profile } from './saved-people.js';
import { setScreen } from './screen.js';
import { settings } from './settings.js';
import { toast } from './toast.js';
import { restartTv, tellInternet, tellUpdate } from './updates.js';

const nothing = () => {};
/** What the TV has and the menu doesn't. */
const NO_PLAYER = { spot: () => null, slow: nothing, jump: nothing, again: nothing, steady: nothing };
const NO_STREAMS = { id: null, watching: null, viewers: () => [], hear: nothing, only: nothing, stop: nothing };

const tv = $('tv');
let started = null;

function start(first) {
  runInMenu();
  wearMenu();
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
      heardRoom: (id, said) => room.hear(id, said),
    },
  });
  const { together, chat, panel, chatActions } = company;
  const room = createRoom({ ask: askRoom, name: () => settings.name, heard: popUp }); // what they write pops up
  const column = document.createElement('aside');
  column.className = 'side';
  tv.append(column);

  const friendsTab = createFriendsTab($('friends'), {
    company,
    icons: () => '', // the column at the left is there on every screen
    labels: { friends: 'All', requests: 'Pending', find: 'Add friend' },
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
    look: profileLook,
    dress: () => comeBack('avatar'),
  });
  const avatar = createProfileAvatar(tv, {
    who: () => (screen === 'profile' ? profileScreen.shown() : null),
    avatarOf: (id) => (id === 'me' ? profile.get() : copies.get(id))?.avatar,
  });
  const side = createSide(column, {
    together,
    people: () => friendsWith(together.others()),
    shown: profileScreen.shown,
    requests: () => requestCount(together.people()),
  });

  function draw() {
    if (screen === 'friends') friendsTab.draw();
    if (screen === 'profile') profileScreen.refresh();
    avatar.draw();
    tv.classList.toggle('no-name', !settings.name);
    side.draw();
  }
  function openProfile(id, tab) {
    show('profile');
    profileScreen.open(id, tab);
    draw();
  }
  function go(name) {
    if (name === 'menu') return toMenu();
    if (name === 'settings' || name === 'chat') return comeBack(name);
    if (name === 'profile') openProfile();
    if (name === 'friends') friendsTab.open();
    draw();
  }
  /** Out of a screen: to the one you picked on the ball, and from there back to the ball. */
  const leave = (name) => go(name === first ? 'menu' : first);

  /** The pictures are drawn in the panel of the chat. */
  function closePictures() {
    panel.close();
    openProfile('me', 'edit');
  }
  /** Yes or no to a friend who asks you to watch together. After a yes you go to the TV, and the chat you have goes along. */
  function answer(yes) {
    const p = together.others().find((other) => isQuestion(chat.status(other)));
    if (!p) return;
    if (!yes) return chatActions.act('no', p.id);
    chat.accept(p);
    together.tell();
    comeBack('tv');
  }

  // ---- keys and clicks ----

  const buttons = {
    menu: toMenu,
    together: () => go('chat'),
    profile: () => go('profile'),
    friends: () => go('friends'),
    join: () => answer(true),
    decline: () => answer(false),
  };
  function press(key) {
    if (menuKey(key)) return;
    if (menuVolumeKey(key)) return toast(`Menu sounds: ${menuWords()}`);
    if (Object.hasOwn(buttons, key)) return buttons[key]();
    if (screen === 'friends') friendsTab.press(key);
    else if (screen === 'profile') profileScreen.press(key);
    else if (key === 'exit') closePictures();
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
    ['[data-restart]', restartTv],
    ['[data-way]', ({ dataset }) => go(dataset.way)],
    ['[data-chat]', ({ dataset }) => answer(dataset.chat === 'yes')],
    ['#profile', (_, e) => profileScreen.click(e)],
    ['[data-picture]', () => panel.togglePictures(), '#together'],
    ['[data-profile]', ({ dataset }) => openProfile(dataset.profile), '.side'],
    ['[data-close]', closePictures],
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

  const events = stayOn(() => (screen === 'friends' ? 'friends' : 'profile')); // or the picture you're picking for it
  events.addEventListener('meet', (e) => together.meet(JSON.parse(e.data)));
  async function look() {
    if (await readInternet()) tellInternet();
    tellUpdate();
    together.tell();
    panel.draw();
  }
  room.sync();
  setInterval(room.sync, 4000);
  events.addEventListener('lineup', look);
  setInterval(look, 30000);
  setInterval(() => {
    company.tick();
    draw();
  }, 1000);
  look();
  return go;
}

/** Opens 'profile' or 'friends'. */
export function openPeople(name) {
  started ??= start(name);
  started(name);
}

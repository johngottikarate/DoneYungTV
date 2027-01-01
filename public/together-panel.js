// The panel next to the picture (W): who is on, inviting and joining, and the chat. You add and remove friends
// on the Friends screen only.

import { createChatLog } from './chat-log.js';
import { isQuestion } from './friend-words.js';
import { createGifs } from './gifs.js';
import { button, esc } from './html.js';
import { internet } from './lineup.js';
import { MAX_TEXT } from './chat-messages.js';
import { MAX_NAME } from './names.js';
import { chatScreen, inMenu, screen, show } from './open-screen.js';
import { $, paint } from './page.js';
import { createPictures, pictureOf, readPicture } from './pictures.js';
import { friends } from './saved-people.js';
import { save, settings } from './settings.js';

const PICK_A_NAME = [
  'Only one person can have it. Everyone with the shared folder can find you by it and add you.',
  'Once you are friends, they see what you watch, and your two PCs connect directly.',
  "For that they learn each other's internet address, with help from a Google server.",
].join(' ');

/** In the empty chat of the main menu. */
const SAY_HI = 'Say hi. GIF looks for GIFs, and R sends a quick reaction.';
const NOBODY_YET = 'Your chat comes here once someone is in it with you.';

const heading = (text, does = '') => `<h3><span>${text}</span>${does}</h3>`;

function title() {
  const face = pictureOf(settings.picture, settings.name);
  const you = button('class="me" data-picture="yes" title="Change your picture" aria-label="Change your picture"', face);
  const close = button('data-close="yes" title="Close (W)" aria-label="Close"', '&times;');
  return `<h2>${settings.name ? you : ''}<span>${inMenu() ? 'Chat' : 'Watch Together'}</span>${close}</h2>`;
}

function syncHeading() {
  const [now, other] = settings.sync ? ['On', 'off'] : ['Off', 'on'];
  const about = `Everyone in the chat sees the same moment of a live channel. Turn it ${other} (K)`;
  return heading('Stay in sync', button(`data-sync="yes" title="${about}"`, now));
}

/**
 * `main()` is what the J key does (chat-actions.js), and `friendRow` draws one friend (friend-row.js).
 * `username(text)` takes a username: { name } or { problem }. `opened()` is called before the panel shows.
 * `notes` are the lines that were already in the chat.
 */
export function createTogetherPanel(el, { together, chat, members, goLive, friendRow, main, username, opened, notes = [] }) {
  const [who, form, words, gif] = ['who', 'say', 'words', 'gif'].map($);
  const log = createChatLog($('log'), { picture: pictureFor, remove: together.unsay, kept: notes });
  let nameProblem = ''; //    why the username you typed here didn't work
  let rowOpen = null; //      id of the friend whose row is open
  let picked = null; //       what to do once you're done with the pictures

  // ---- drawing it ----

  function screenHeading() {
    if (!friends.ids().length || inMenu()) return '';
    if (!goLive.id) return heading('Your screen', button('data-live="key" title="Go live (L)"', 'Go live'));
    const stop = button('data-live="stop" title="Stop streaming (L)"', 'Stop');
    return heading(`Live: ${goLive.viewers().length} watching`, stop);
  }
  function whyNobody() {
    if (together.status === 'busy') return 'The TV is also open in another window on this PC. Use that one.';
    if (together.status === 'no-folder') {
      return internet.mode === 'offline' ? 'This needs the internet.' : 'This needs the shared folder. See Settings, Shared cloud.';
    }
    return friends.ids().length
      ? `None of your friends are ${inMenu() ? 'on' : 'watching'} right now.`
      : 'You have no friends here yet. Press A for the Friends tab.';
  }
  function peopleOn() {
    const people = together.others();
    const asks = (p) => isQuestion(chat.status(p));
    const inChat = people.filter(chat.isIn);
    const online = people.filter((p) => !chat.isIn(p)).sort((a, b) => asks(b) - asks(a) || a.name.localeCompare(b.name));
    const doThis = main();
    const rows = (list) => list.map((p) => friendRow(p, { main: doThis, open: rowOpen === p.id })).join('');
    const leave = button('data-chat="leave" title="Leave the chat"', 'Leave');
    return [
      inChat.length ? heading('In your chat', leave) + rows(inChat) + (inMenu() ? '' : syncHeading()) : '',
      online.length ? heading(`Online (${online.length})`) + rows(online) : '',
      people.length ? '' : `<p class="small">${whyNobody()}</p>`,
    ].join('');
  }
  function pictureFor({ mine, from }) {
    if (mine) return settings.picture;
    return [...together.people(), ...friends.list()].find((p) => p.id === from)?.picture;
  }
  function draw() {
    if (el.hidden) return;
    const { name } = settings;
    const pickName = `<p>Pick a username</p><p class="small" role="status">${esc(nameProblem)}</p><p class="small">${PICK_A_NAME}</p>`;
    paint(who, title() + (name ? screenHeading() + peopleOn() : pickName));
    log.draw();
    $('log').dataset.hint = members().length ? SAY_HI : NOBODY_YET;
    words.placeholder = name ? 'Message' : 'Username';
    words.maxLength = name ? MAX_TEXT : MAX_NAME;
    gif.hidden = !name;
    form.hidden = Boolean(name) && !members().length; // nobody to write to yet
  }

  // ---- open and closed ----

  function open() {
    if (screen !== chatScreen) show(chatScreen);
    opened();
    el.hidden = false;
    $('tv').classList.add('chatting');
    draw();
    if (!settings.name || members().length) words.focus();
  }
  function close() {
    pictures.close();
    gifs.close();
    el.hidden = true;
    $('tv').classList.remove('chatting');
    words.blur();
  }

  // ---- writing ----

  function say(text) {
    log.add({ id: together.say(text), mine: true, name: settings.name, text });
    draw();
  }
  async function takeName(text) {
    nameProblem = 'Checking...';
    draw();
    nameProblem = (await username(text)).problem ?? '';
    if (!nameProblem) {
      words.value = '';
      words.blur();
    }
    draw();
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = words.value.trim();
    if (!text) return;
    if (!settings.name) return takeName(text);
    words.value = '';
    say(text);
  });

  const gifs = createGifs($('gifs'), { send: say, closed: () => words.focus() });
  gif.addEventListener('click', () => gifs.toggle());
  const pictures = createPictures($('pics'), {
    now: () => ({ picture: readPicture(settings.picture), photo: settings.photo }),
    chosen(picture, photo) {
      Object.assign(settings, { picture, photo });
      save();
      together.tell();
    },
    changed(isOpen) {
      if (isOpen) gifs.close();
      el.classList.toggle('picking', isOpen);
      draw();
      if (isOpen) return;
      picked?.();
      picked = null;
    },
  });

  return {
    draw,
    open,
    close,
    isOpen: () => !el.hidden,
    /** The W key: also from another screen. */
    toggle() { if (el.hidden || screen !== chatScreen) open(); else close(); },
    /** A message from a friend, or one they deleted. */
    add(note) {
      if (note.gone) log.forget(note);
      else log.add(note);
      draw();
    },
    /** A click that isn't for something else in the panel. */
    click(target) {
      if (!log.click(target)) return;
      draw();
      words.focus();
    },
    /** For the next app. */
    notes: log.keep,
    /** A line in the chat that nobody typed. */
    note(text) { log.add({ info: true, text }); },
    focus: () => words.focus(),
    /** A key while you're typing here, which isn't for the TV. */
    typing(e) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      close();
    },
    /** More about a friend, or less if it was open. */
    toggleRow(id) {
      rowOpen = rowOpen === id ? null : id;
      draw();
    },
    togglePictures: () => pictures.toggle(),
    /** From another screen: your picture, or a username first if you have none. `after()` is called when you're done. */
    pickPicture(after) {
      open();
      if (!settings.name) return;
      picked = after;
      pictures.open();
    },
  };
}

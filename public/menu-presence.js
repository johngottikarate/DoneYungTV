// On the ball and in the menu's Settings you're on for your friends too, like in the apps. They see where you are, and you hear
// it when someone writes in the chat of the menu (room.js) or invites you. A chat you have on the TV goes along (kept-chat.js).

import { createChat } from './chat.js';
import { isQuestion } from './friend-words.js';
import { createFriendNews } from './friend-news.js';
import { readGif } from './gifs.js';
import { keepChat, takeChat } from './kept-chat.js';
import { internet, readInternet } from './lineup.js';
import { aboutUs } from './our-state.js';
import { runInMenu } from './open-screen.js';
import { $ } from './page.js';
import { readPhoto } from './photos.js';
import { post } from './post.js';
import { readReaction } from './reactions.js';
import { createRoom } from './room.js';
import { copies, friends, profile } from './saved-people.js';
import { settings } from './settings.js';
import { playSound } from './sounds.js';
import { hideToast, toast } from './toast.js';
import { createTogether } from './together.js';
import { restartTv, tellInternet, tellUpdate } from './updates.js';

const nothing = () => {};
export const askRoom = async (data) => (await post('/api/room', data)).json();
/** Someone wrote in the chat of the menu, and you're somewhere else. */
export function popUp({ name, text }) {
  const says = readGif(text) ? ' sent a GIF' : readPhoto(text) ? ' sent a photo' : `: ${readReaction(text)?.label ?? text}`;
  toast(`${name}${says} (W to answer)`, 6000);
}
const ALONE = { end: nothing, keepUp: nothing, checkMembers: nothing };
const NO_STREAMS = { friends: () => [] };

/**
 * `app` is menu, settings or chat, `events` is from stayOn(), and `open(name)` opens another app. Chat gives `heard(note)` for what
 * someone writes, and `changed()` to draw it. `told()` says that there's an update: the ball does that with a button that stays.
 */
export function createPresence({ app, events, open, heard: heardInRoom = popUp, changed = nothing, told = tellUpdate }) {
  const kept = takeChat();
  const chat = createChat({ me: () => together.me, kept: kept.chat });
  const members = () => together.others().filter(chat.isIn);
  const notes = kept.notes;
  const chime = () => playSound('message', { volume: settings.menuVolume, muted: settings.menuMuted });
  const note = (text) => notes.push({ info: true, text });

  function heard(message) {
    if (message.gone) {
      const i = notes.findIndex((one) => one.id === message.id && one.from === message.from);
      if (i >= 0) notes[i] = message;
      return;
    }
    chime();
    if (readReaction(message.text)) return toast(`${message.name} on the TV: ${readReaction(message.text).label}`, 5000);
    notes.push(message);
    toast(`${message.name} on the TV${readGif(message.text) ? ' sent a GIF' : `: ${message.text}`}`, 6000); // that chat is there
  }
  const together = createTogether({
    friends,
    state: () => (settings.name && internet.mode !== 'offline' ? aboutUs(app, chat) : null),
    chat: () => ({ id: chat.id, ids: members().map((p) => p.id) }),
    profile: () => (friends.ids().length ? profile.told() : null),
    message: heard,
    heardProfile: copies.hear,
    heardRoom: (id, message) => room.hear(id, message),
    leaving: () => keepChat({ chat, notes, people: together.others() }),
    changed() {
      if (together.status === 'off') return;
      tellNews(friends.hear(together.people()));
    },
  });
  const tellNews = createFriendNews({
    together, chat, members, note, chime, watchAlong: ALONE, liveChannels: NO_STREAMS, known: kept.seen,
  });

  const room = createRoom({
    ask: askRoom,
    name: () => settings.name,
    nameOf: (id) => together.people().find((p) => p.id === id)?.name,
    tell: together.tellRoom,
    heard(message) {
      if (!readReaction(message.text)) chime();
      heardInRoom(message);
    },
    changed,
  });

  /** Yes or no to whoever asks you something. That's about watching together, so after a yes you go to the TV. */
  function answer(yes) {
    const p = together.others().find((other) => isQuestion(chat.status(other)));
    if (!p) return false;
    hideToast();
    if (yes) chat.accept(p); else chat.decline(p);
    together.tell();
    if (yes) open('tv');
    return true;
  }
  function click(e) {
    if (e.target.closest('[data-restart]')) return restartTv();
    const does = e.target.closest('[data-chat]')?.dataset.chat;
    if (does) answer(does === 'yes');
  }

  runInMenu();
  $('toast').addEventListener('click', click);
  const meet = (e) => together.meet(JSON.parse(e.data));
  async function look() {
    if (await readInternet()) tellInternet();
    together.tell();
    told();
  }
  events.addEventListener('meet', meet);
  events.addEventListener('lineup', look);
  const timer = setInterval(look, 30000);
  const roomTimer = setInterval(room.sync, 4000);
  room.sync();
  look();

  return {
    room,
    together,
    /** A key of the remote. True if it was for this. */
    press(key) {
      if (key === 'join') return answer(true);
      if (key === 'decline') return answer(false);
      const name = { together: 'chat', profile: 'profile', friends: 'friends' }[key];
      if (name) open(name);
      return Boolean(name);
    },
    /** Before an app opens: that one goes on from here. */
    end() {
      clearInterval(timer);
      clearInterval(roomTimer);
      $('toast').removeEventListener('click', click);
      hideToast();
      together.end();
      runInMenu(false);
    },
  };
}

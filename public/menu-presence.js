// On the ball and in the menu's Settings you're on for your friends too, like in the apps. They see where you are, and you hear
// it when they write or invite you. Chat itself is menu-people.js, and your chat goes along to it (kept-chat.js).

import { createChat } from './chat.js';
import { isQuestion } from './friend-words.js';
import { createFriendNews } from './friend-news.js';
import { readGif } from './gifs.js';
import { keepChat, takeChat } from './kept-chat.js';
import { internet, readInternet } from './lineup.js';
import { aboutUs } from './our-state.js';
import { runInMenu } from './open-screen.js';
import { $ } from './page.js';
import { readReaction } from './reactions.js';
import { copies, friends, profile } from './saved-people.js';
import { settings } from './settings.js';
import { playSound } from './sounds.js';
import { hideToast, toast } from './toast.js';
import { createTogether } from './together.js';

const nothing = () => {};
const ALONE = { end: nothing, keepUp: nothing, checkMembers: nothing };
const NO_STREAMS = { friends: () => [] };

/** `app` is menu or settings, `events` is from stayOn(), and `open(name)` opens chat, profile or friends. */
export function createPresence({ app, events, open }) {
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
    if (readReaction(message.text)) return toast(`${message.name}: ${readReaction(message.text).label}`, 5000);
    notes.push(message);
    toast(`${message.name}${readGif(message.text) ? ' sent a GIF' : `: ${message.text}`} (W to answer)`, 6000);
  }
  const together = createTogether({
    friends,
    state: () => (settings.name && internet.mode !== 'offline' ? aboutUs(app, chat) : null),
    chat: () => ({ id: chat.id, ids: members().map((p) => p.id) }),
    profile: () => (friends.ids().length ? profile.told() : null),
    message: heard,
    heardProfile: copies.hear,
    leaving: () => keepChat({ chat, notes, people: together.others() }),
    changed() {
      if (together.status === 'off') return;
      tellNews(friends.hear(together.people()));
    },
  });
  const tellNews = createFriendNews({
    together, chat, members, note, chime, watchAlong: ALONE, liveChannels: NO_STREAMS, known: kept.seen,
  });

  /** Yes or no to whoever asks you something. After a yes you go to the chat. */
  function answer(yes) {
    const p = together.others().find((other) => isQuestion(chat.status(other)));
    if (!p) return false;
    hideToast();
    if (yes) chat.accept(p); else chat.decline(p);
    together.tell();
    if (yes) open('chat');
    return true;
  }
  function click(e) {
    const does = e.target.closest('[data-chat]')?.dataset.chat;
    if (does) answer(does === 'yes');
  }

  runInMenu();
  $('toast').addEventListener('click', click);
  const meet = (e) => together.meet(JSON.parse(e.data));
  const look = () => readInternet().then(together.tell);
  events.addEventListener('meet', meet);
  events.addEventListener('lineup', look);
  const timer = setInterval(look, 30000);
  look();

  return {
    /** A key of the remote. True if it was for this. */
    press(key) {
      if (key === 'join') return answer(true) || (open('chat'), true);
      if (key === 'decline') return answer(false);
      const name = { together: 'chat', profile: 'profile', friends: 'friends' }[key];
      if (name) open(name);
      return Boolean(name);
    },
    /** Before an app opens: that one goes on from here. */
    end() {
      clearInterval(timer);
      $('toast').removeEventListener('click', click);
      hideToast();
      together.end();
      runInMenu(false);
    },
  };
}

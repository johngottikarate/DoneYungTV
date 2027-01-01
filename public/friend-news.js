// Tells you what your friends are up to: who turned on the TV, went live, joined your chat, or wants to be friends.

import { ASKS, isQuestion, place } from './friend-words.js';
import { inMenu } from './open-screen.js';
import { askToast, askedBy, hideToast, toast } from './toast.js';

const CHAT_NEWS = {
  yes: (name) => `${name} said yes. Press W to talk`,
  no: (name) => `${name} said no`,
  late: (name) => `${name} didn't answer`,
  came: (name) => `${name} is in the chat with you. Press W to talk`,
  left: (name) => `${name} left the chat`,
  off: (name) => `${name} turned off the TV`,
};

/**
 * `note(text)` adds a line to the chat, and `chime()` makes the sound of a message. `known` are the friends you already
 * know are on, from the app you were in before.
 */
export function createFriendNews({ together, chat, members, watchAlong, liveChannels, note, chime, known = [] }) {
  const announced = new Set(); // the streams we told about
  let seen = new Map(known.map((p) => [p.id, p])); // id -> how that person was the last time we looked
  const back = Date.now() + 30e3; // until then, who isn't there yet is still connecting

  /** On the TV, W is where you invite them. In the menu it's the chat for everyone. */
  const pressW = () => (inMenu() ? '' : '. Press W');

  function tellLive() {
    for (const p of liveChannels.friends()) {
      if (announced.has(p.live)) continue;
      announced.add(p.live);
      if (inMenu()) continue; // you can only watch it on the TV
      setTimeout(() => toast(`${p.name} is live. Press J to watch`, 9000)); // after the other news about them
      chime();
    }
  }

  function tellWhoIsOn(people, isNewFriend) {
    for (const p of people) {
      const before = seen.get(p.id);
      if (!before) {
        toast(isNewFriend(p)
          ? `You and ${p.name} are friends now${pressW()}`
          : `${p.name} is ${p.watching ? `watching ${place(p.watching)}` : 'on'}${pressW()}`, 5000);
      } else if (p.following === together.me && before.following !== together.me) {
        toast(`${p.name} is watching with you now`, 5000);
      }
      watchAlong.keepUp(p, before);
    }
  }

  /** What happened with the chat, and the questions about it. */
  function tellChat() {
    const told = JSON.stringify(chat.told());
    for (const { what, id, name } of chat.hear(together.others())) {
      if (isQuestion(what)) {
        askToast(together.others().find((p) => p.id === id), ASKS[what]);
        chime();
        continue;
      }
      const text = CHAT_NEWS[what](name);
      toast(text, 5000);
      if (what === 'yes') {
        watchAlong.end();
        note(`You're in a chat with ${name}`);
      }
      if (what === 'came') note(`${name} is in the chat`);
      if (what === 'left' || what === 'off') note(text);
      if (['yes', 'no', 'came'].includes(what)) chime();
    }
    const stillAsks = (p) => p.id === askedBy() && isQuestion(chat.status(p));
    if (askedBy() && !together.others().some(stillAsks)) hideToast(); // answered, or taken back
    if (JSON.stringify(chat.told()) !== told) setTimeout(() => together.tell());
  }

  function tellFriends(news, people) {
    for (const { what, id, name } of news) {
      if (what === 'asks') toast(`${name} wants to be friends. Press A`, 6000);
      else if (!people.some((p) => p.id === id)) toast(`You and ${name} are friends now`, 5000);
      chime();
    }
    if (!news.length) return;
    setTimeout(() => {
      together.tell();
      together.tellProfile();
    });
  }

  /** `news` is what friends.hear() gave: who asks, and who said yes. */
  return function tell(news) {
    const people = together.others();
    tellLive();
    tellWhoIsOn(people, (p) => news.some(({ id }) => id === p.id));
    tellChat();
    watchAlong.checkMembers(members());
    tellFriends(news, people);
    const before = Date.now() < back ? seen : [];
    seen = new Map([...before, ...people.map((p) => [p.id, p])]);
  };
}

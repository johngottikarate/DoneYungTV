// Everything with friends, put together: the chat, watching along, staying in sync, and friends who are live.
// Each of those has a file of its own. Here you see how they hang together.

import { createChat } from './chat.js';
import { createChatActions } from './chat-actions.js';
import { createFriendNews } from './friend-news.js';
import { createFriendRow } from './friend-row.js';
import { readGif } from './gifs.js';
import { createInSync } from './in-sync.js';
import { createLiveChannels } from './live-channels.js';
import { chatScreen, inMenu, screen } from './open-screen.js';
import { keepChat, takeChat } from './kept-chat.js';
import { createOurState } from './our-state.js';
import { $ } from './page.js';
import { createReactions, readReaction } from './reactions.js';
import { copies, friends, profile, watchOtherWindow } from './saved-people.js';
import { settings } from './settings.js';
import { playSound } from './sounds.js';
import { toast, toastSays } from './toast.js';
import { createTogether } from './together.js';
import { createTogetherPanel } from './together-panel.js';
import { createUsername } from './username.js';
import { createWatchAlong } from './watch-along.js';
import { createWhoLine } from './who-line.js';

const TOO_LATE = 2 * 60e3; // a reaction to something of two minutes ago doesn't mean anything anymore

/**
 * `player` is what's in the picture, and `goLive` sends and gets streams (golive.js). `tv` is what we ask of the TV:
 *   tune(station)        to another channel
 *   join(airing)         puts on an episode that a friend already started
 *   carryOn()            the stream you were watching is over, and you're on another channel now
 *   channelsChanged()    someone went live or stopped, so there's a channel more or less
 *   makeRoom()           the panel is about to open
 *   drawPeople()         draws everything outside the panel that shows who is on
 *   drawFriends()        draws the Friends screen only
 *   heardRoom(id, said)  a friend wrote in the chat of the main menu. Only the menu listens to that
 *   profileChanged()     we heard something new about a friend's profile
 */
export function createCompany({ video, player, goLive, tv }) {
  const kept = takeChat(); // from the app you were in before
  const chat = createChat({ me: () => together.me, kept: kept.chat });
  const members = () => together.others().filter(chat.isIn);
  /** As loud as the TV, or in the main menu as loud as the menu. */
  function chime(sound = 'message') {
    const menu = { volume: settings.menuVolume, muted: settings.menuMuted };
    playSound(sound, inMenu() ? menu : { volume: settings.volume, muted: video.muted });
  }
  const drawPanel = () => panel.draw();

  const username = createUsername({ share: () => together.tell(), drawPanel, drawFriends: tv.drawFriends });
  const together = createTogether({
    friends,
    state: () => ourState(),
    profile: () => (friends.ids().length ? profile.told() : null),
    chat: () => ({ id: chat.id, ids: members().map((p) => p.id) }),
    message: heardMessage,
    heardProfile(id, theirs) { if (copies.hear(id, theirs)) tv.profileChanged(); },
    heardLive: (id, data) => goLive.hear(id, data),
    heardRoom: (id, said) => tv.heardRoom?.(id, said),
    heardBeat: (id, beat) => inSync.hear(id, beat),
    changed: othersChanged,
    named: username.given,
    rename: username.lost,
    leaving: () => keepChat({ chat, notes: panel.notes(), people: together.others() }),
  });
  const reactions = createReactions($('tv'), { send: (words) => together.say(words), ready: () => members().length > 0 });
  const watchAlong = createWatchAlong({ together, isIn: chat.isIn, tune: tv.tune, join: tv.join, changed: drawPanel });
  const ourState = createOurState({ video, chat, goLive, watchAlong });
  const inSync = createInSync({
    members,
    leader: () => watchAlong.following,
    send: (id, beat) => together.beat(id, beat),
    player,
    changed: drawPanel,
  });
  const panel = createTogetherPanel($('together'), {
    together,
    chat,
    members,
    goLive,
    friendRow: createFriendRow({ chat, watchAlong, inSync }),
    main: () => chatActions.main(),
    username: (text) => username.ask(text, true),
    opened: tv.makeRoom,
    notes: kept.notes,
  });
  const liveChannels = createLiveChannels({
    together,
    goLive,
    tune: tv.tune,
    openPanel: panel.open,
    channelsChanged: tv.channelsChanged,
    carryOn: tv.carryOn,
  });
  const chatActions = createChatActions({ together, chat, members, watchAlong, liveChannels, panel, changed: weDidSomething });
  const tellNews = createFriendNews({ together, chat, members, watchAlong, liveChannels, note: panel.note, chime, known: kept.seen });
  const whoLine = createWhoLine({ together, chat, members, isWith: watchAlong.isWith });

  function drawAll() {
    panel.draw();
    tv.drawPeople();
  }
  let popUp = {}; // the last message that was on the screen: { id, from, text }
  function heardMessage(note) {
    if (note.gone) {
      panel.add(note);
      const isIt = popUp.id === note.id && popUp.from === note.from;
      if (isIt && toastSays(popUp.text)) toast(`${note.name} deleted a message`, 3000);
      return;
    }
    if (readReaction(note.text) && Date.now() - note.at > TOO_LATE) return;
    const reaction = reactions.incoming(note);
    chime(reaction ? 'reaction' : 'message');
    if (reaction) return; // it's on the screen, so it needs no line in the chat
    if (!panel.isOpen() || screen !== chatScreen) {
      const text = readGif(note.text) ? `${note.name} sent a GIF. Press W to see it` : `${note.name}: ${note.text}`;
      popUp = { id: note.id, from: note.from, text };
      toast(text, 6000);
    }
    panel.add(note);
  }
  let wasOn = false; // until we've been on, off only means that we're starting
  /** There's news from the other TVs. */
  function othersChanged() {
    const news = friends.hear(together.people());
    if (together.status === 'off' && wasOn) { // our own TV went off
      chat.leave();
      watchAlong.end();
    }
    wasOn = together.status !== 'off';
    copies.only(friends.ids());
    goLive.only(friends.ids());
    liveChannels.update();
    tellNews(news);
    drawAll();
  }
  /** We did something with a friend or the chat ourselves. */
  function weDidSomething() {
    othersChanged();
    together.tell();
  }

  watchOtherWindow({
    friendsChanged() {
      panel.draw();
      tv.drawFriends();
    },
    profileChanged: () => together.tellProfile(),
  });

  return {
    together,
    chat,
    members,
    username,
    reactions,
    watchAlong,
    inSync,
    panel,
    liveChannels,
    chatActions,
    whoLine,
    weDidSomething,
    /** Reactions need a chat. Without one, this takes the button and says how you get there. */
    pressReact(key) {
      if (key !== 'react' || members().length) return false;
      if (!settings.name) toast('Press W first to watch together');
      else toast(friends.ids().length ? 'You are not in a chat yet. Press W to invite a friend' : 'Press A first to add a friend');
      return true;
    },
    /** We went live or stopped, or someone came to watch or left. */
    streamsChanged() {
      liveChannels.update();
      together.tell();
      drawAll();
    },
    tick() {
      if (chat.overdue()) othersChanged();
      panel.draw(); // how long you've been friends
    },
  };
}

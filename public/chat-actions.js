// What you can do with a friend who is on: invite them, ask to join, say yes or no, watch along, and leave again.
// Who is in the chat is up to chat.js.

import { isQuestion } from './friend-words.js';
import { playing } from './on-now.js';
import { inMenu } from './open-screen.js';
import { toast } from './toast.js';

/** `panel` is where the chat is (together-panel.js). `changed()` is called after each action. */
export function createChatActions({ together, chat, members, watchAlong, liveChannels, panel, changed }) {
  const asker = () => together.others().find((p) => isQuestion(chat.status(p)));

  /** What it does, and what it says before their name. */
  const actions = {
    yes: [chat.accept, 'You said yes to'],
    no: [chat.decline, 'You said no to'],
    invite: [chat.invite, 'You invited'],
    ask: [chat.askToJoin, 'You asked to join'],
    'take-back': [({ id }) => chat.takeBack(id)],
  };

  function leave() {
    if (chat.id) {
      chat.leave();
      watchAlong.end();
      panel.note('You left the chat');
      changed();
    }
    panel.draw();
  }

  /** One of the actions, live or watch for one person, or leave for the chat. */
  function act(what, id) {
    if (what === 'leave') return leave();
    const p = together.others().find((other) => other.id === id);
    if (!p) return;
    if (what === 'live') return liveChannels.watch(p);
    if (what === 'watch') {
      watchAlong.toggle(p);
      return panel.open();
    }
    const invitedUs = chat.status(p) === 'invite';
    const [does, says] = actions[what];
    does(p);
    if (says) toast(`${says} ${p.name}`, 3000);
    if (what === 'yes' && invitedUs) {
      watchAlong.end();
      panel.note(`You're in a chat with ${p.name}`);
    }
    changed();
    if (what === 'yes') panel.open();
  }

  /** What the J key and the orange button do: the most useful thing for whoever it's about. */
  function main() {
    const asks = asker();
    if (asks) return ['yes', asks.id];
    const people = together.others();
    const live = !inMenu() && liveChannels.friends().find((p) => playing?.episode.live !== p.id);
    if (live && !watchAlong.following) return ['live', live.id];
    const watch = !inMenu() && (people.find((p) => p.id === watchAlong.following)
      ?? members().find((p) => p.watching && !watchAlong.isWith(p)));
    if (watch) return ['watch', watch.id];
    const free = members().length ? [] : people.filter((p) => chat.status(p) === 'none');
    return free.length === 1 ? ['invite', free[0].id] : null; // with more of them it can't know who you mean
  }

  return {
    act,
    main,
    /** The J key. */
    join() {
      const doThis = main();
      panel.open();
      if (doThis) return act(...doThis);
      if (members().length || !together.others().some((p) => chat.status(p) === 'none')) return;
      toast('Click + next to a name to invite them, or press A to pick with the arrow keys', 5000);
    },
    /** The N key. */
    decline() {
      const p = asker();
      if (p) act('no', p.id);
    },
  };
}

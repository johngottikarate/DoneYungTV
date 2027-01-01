// The chat of the main menu, for everyone with the shared folder: you don't need to be friends or invite anyone. lib/room.js keeps
// it in the folder. That can take a moment to get to another PC, so a friend who's on gets your message straight away too.
//
// This has nothing to do with the chat of watching together (chat.js), which is for the people you invited.

import { MAX_TEXT } from './chat-messages.js';
import { text } from './friend-state.js';

const MOST = 200;

/**
 * `ask(data)` is our server, `name()` your username, and `nameOf(id)` what we know someone by. `tell(message)` sends it straight to
 * the friends who are on. `heard(note)` gets what's new since you came, and `changed()` is called when there's something to draw.
 */
export function createRoom({ ask, name, nameOf = () => null, tell = () => {}, heard = () => {}, changed = () => {}, now = Date.now }) {
  const notes = new Map(); // `${from} ${id}` -> { id, from, mine, name, text, at, gone }
  let problem = null; //      no-folder, or late
  let started = false; //     what was there already isn't news

  function put(note, isNews) {
    const key = `${note.from} ${note.id}`;
    const old = notes.get(key);
    if (old && (old.gone || !note.gone)) return false;
    notes.set(key, old ? { ...old, text: '', gone: true } : note);
    if (isNews && !note.mine && !note.gone) heard(note);
    return true;
  }
  /** One message from another PC, so nothing in it is taken for granted. */
  function take(from, message, theirName, isNews = started) {
    const id = text(message?.id, 60);
    const gone = message?.gone === true;
    const words = gone ? '' : text(message?.text, MAX_TEXT);
    if (!id || (!gone && !words.trim())) return false;
    const at = Number.isFinite(message.at) ? Math.min(message.at, now()) : now(); // a clock that's ahead doesn't stay at the bottom
    return put({ id, from, name: nameOf(from) || text(theirName, 20) || 'Someone', text: words, at, gone }, isNews);
  }
  async function sync(data = {}) {
    const answer = await ask({ name: name(), ...data }).catch(() => ({ problem: 'late' }));
    const before = problem;
    problem = answer.problem ?? null;
    let news = problem !== before;
    if (!problem) {
      for (const m of answer.mine) news = put({ ...m, text: m.text ?? '', from: 'me', mine: true, name: name() }, false) || news;
      for (const p of answer.people) for (const m of p.messages) news = take(p.id, m, p.name) || news;
      started = true;
    }
    if (news) changed();
    return !problem;
  }

  return {
    sync,
    get problem() { return problem; },
    /** Oldest first. */
    list: () => [...notes.values()].sort((a, b) => a.at - b.at).slice(-MOST),
    say(words) {
      const message = { id: `${now().toString(36)}-${Math.random().toString(36).slice(2)}`, text: words.slice(0, MAX_TEXT), at: now() };
      put({ ...message, from: 'me', mine: true, name: name() }, false);
      tell(message);
      changed();
      return sync({ say: message });
    },
    unsay(id) {
      put({ id, from: 'me', mine: true, gone: true }, false);
      tell({ id, gone: true, at: now() });
      changed();
      return sync({ unsay: id });
    },
    /** Straight from a friend. */
    hear(from, message) { if (take(from, message, null, true)) changed(); },
  };
}

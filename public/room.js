// The chat of the main menu, for everyone with the shared folder: you don't need to be friends or invite anyone. lib/room.js keeps
// it in the folder. That can take a moment to get to another PC, so a friend who's on gets your message straight away too.
// Three days later a message is gone, unless someone clipped it: clips are for everyone, and stay forever.
//
// This has nothing to do with the chat of watching together (chat.js), which is for the people you invited.

import { MAX_TEXT } from './chat-messages.js';
import { text } from './friend-state.js';

const MOST = 200;
const KEEP = 3 * 24 * 3600e3; // like in lib/room.js
const newId = (at) => `${at.toString(36)}-${Math.random().toString(36).slice(2)}`;

/**
 * `ask(data)` is our server, `name()` your username, and `nameOf(id)` what we know someone by. `tell(message)` sends it straight to
 * the friends who are on. `heard(note)` gets what's new since you came, and `changed()` is called when there's something to draw.
 */
export function createRoom({ ask, name, nameOf = () => null, tell = () => {}, heard = () => {}, changed = () => {}, now = Date.now }) {
  const notes = new Map(); // `${from} ${id}` -> { id, from, mine, name, text, at, gone }
  let clips = []; //          the same, and who clipped it in `by`. `ours` if that was you, maybe with others
  let have = null; //         the number of those clips, so they only come again if something changed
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
  /** A clip is from someone else's PC too, also what it says about who wrote it. */
  function readClip(clip, me) {
    const [id, from, words] = [text(clip.id, 60), text(clip.from, 60), text(clip.text, MAX_TEXT)];
    if (!id || !from || !words.trim()) return null;
    const mine = from === me;
    const who = mine ? name() : nameOf(from) || text(clip.name, 20) || 'Someone';
    const at = Number.isFinite(clip.at) ? Math.min(clip.at, now()) : 0;
    return { id, from: mine ? 'me' : from, mine, name: who, text: words, at, by: text(clip.by, 20) || 'Someone', ours: clip.ours === true };
  }
  const clipOf = (note) => clips.find((clip) => clip.id === note.id && clip.from === note.from);
  const about = ({ id, mine, from }) => ({ id, ...(!mine && { from }) });

  /** Gives what went wrong, or null. */
  async function sync(data = {}) {
    const answer = await ask({ name: name(), have, ...data }).catch(() => ({ problem: 'late' }));
    const before = problem;
    problem = answer.problem ?? null;
    let news = problem !== before;
    if (!problem) {
      for (const m of answer.mine) news = put({ ...m, text: m.text ?? '', from: 'me', mine: true, name: name() }, false) || news;
      for (const p of answer.people) for (const m of p.messages) news = take(p.id, m, p.name) || news;
      if (Array.isArray(answer.clips)) {
        clips = answer.clips.map((clip) => readClip(clip, answer.me)).filter(Boolean);
        have = answer.nr;
        news = true;
      }
      started = true;
    }
    if (news) changed();
    return problem ?? answer.failed ?? null;
  }

  return {
    sync,
    get problem() { return problem; },
    /** Oldest first. */
    list: () => [...notes.values()].filter((note) => now() - note.at < KEEP).sort((a, b) => a.at - b.at).slice(-MOST),
    /** What people clipped, the last one at the end. */
    clips: () => clips,
    clipOf,
    clip: (note) => sync({ clip: about(note) }),
    unclip: (note) => sync({ unclip: about(note) }),
    say(words) {
      const at = now();
      const message = { id: newId(at), text: words.slice(0, MAX_TEXT), at };
      put({ ...message, from: 'me', mine: true, name: name() }, false);
      tell(message);
      changed();
      return sync({ say: message });
    },
    /** `photo` is from shrinkPhoto(). It goes to the folder first, and then your friends hear about it. */
    async sayPhoto(photo) {
      const id = newId(now());
      const wrong = await sync({ say: { id, photo } });
      const note = notes.get(`me ${id}`);
      if (note) tell({ id, text: note.text, at: note.at });
      return note ? null : wrong ?? 'late';
    },
    /** From the clips too, whoever clipped it. */
    unsay(id) {
      if (notes.has(`me ${id}`)) put({ id, from: 'me', mine: true, gone: true }, false);
      clips = clips.filter((clip) => !clip.mine || clip.id !== id);
      tell({ id, gone: true, at: now() });
      changed();
      return sync({ unsay: id });
    },
    /** Straight from a friend. */
    hear(from, message) { if (take(from, message, null, true)) changed(); },
  };
}

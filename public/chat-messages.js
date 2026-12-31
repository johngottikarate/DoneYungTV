// The messages of the chat on their way: sending one, taking one in, and deleting one you sent. They go
// straight to a friend's TV, or through the shared folder if that doesn't work (together.js).
//
// A deleted message goes out again with the same id and `gone` instead of the words. An older version of
// the app skips that, because it has no words, so there the message stays.

import { text } from './friend-state.js';

const KEEP = 10 * 60e3; // how long a message waits in the shared folder
const MOST = 30; //        and how many
export const MAX_TEXT = 300;

/**
 * `me()` is this TV's id and `chat()` gives { id, ids }: the chat we are in and who else is.
 * `others()` are the friends who are on, and `isFriend(id)` says if someone is one.
 * `send(id, note)` sends straight to one friend, and says if that worked. `share()` updates the shared folder.
 * `message(note)` gets each message once: { id, from, name, text, at, gone }.
 */
export function createMessages({ page, me, chat, others, isFriend, send, share, message, now = Date.now }) {
  const waiting = []; //     for whoever is not connected directly
  const got = new Set(); //  the ones we have shown, and the ones we know are deleted
  const sent = new Map(); // id -> a message of ours, so we can still delete it

  /** To everyone it's for. */
  function deliver(note) {
    const readers = others().filter((p) => note.to.includes(p.id));
    const missed = readers.filter((p) => !(p.direct && send(p.id, note)));
    if (!missed.length) return;
    waiting.push(note);
    if (waiting.length > MOST) waiting.shift();
    share();
  }

  return {
    waiting,
    /** Answers with the id of the message. */
    say(words) {
      const id = `${page}-${Math.random().toString(36).slice(2)}`;
      const note = { id, at: now(), text: words.slice(0, MAX_TEXT), chat: chat().id, to: chat().ids };
      sent.set(id, note);
      deliver(note);
      return id;
    },
    /** Deletes a message of ours for everyone who got it. */
    unsay(id) {
      const note = sent.get(id);
      if (!note) return;
      sent.delete(id);
      const at = waiting.indexOf(note);
      if (at >= 0) waiting.splice(at, 1);
      deliver({ id, at: now(), gone: true, chat: note.chat, to: note.to });
      if (at >= 0) share();
    },
    /** From another PC, so nothing in it is taken for granted. It can come more than once. */
    receive(from, note) {
      const id = text(note?.id, 60);
      if (!id || !isFriend(from) || (Array.isArray(note.to) && !note.to.includes(me()))) return;
      const words = `${from} ${id}`; // with who it's from, so nobody can delete what someone else said
      const gone = note.gone === true;
      const key = gone ? `${words} gone` : words;
      if (got.has(key) || !(gone || text(note.text, MAX_TEXT).trim())) return;
      const wasShown = gone && got.has(words);
      if (note.chat && note.chat !== chat().id && !wasShown) return; // from a chat we left, or aren't in yet
      got.add(key).add(words); // the words of a deleted message may still be on their way
      message({
        id,
        from,
        gone,
        name: others().find((p) => p.id === from)?.name ?? 'Someone',
        text: gone ? '' : text(note.text, MAX_TEXT),
        at: Number.isFinite(note.at) ? note.at : 0,
      });
    },
    /** Someone connected directly just now. */
    catchUp(id) {
      for (const note of waiting) if (note.to.includes(id)) send(id, note);
    },
    /** Takes out what waited too long. */
    tidy() { while (waiting.length && now() - waiting[0].at > KEEP) waiting.shift(); },
    stop() { waiting.length = 0; },
  };
}

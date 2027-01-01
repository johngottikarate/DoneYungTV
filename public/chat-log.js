// What was said in the chat, and deleting something you said. A deleted message leaves a line behind
// that says who deleted it. The panel around it is together-panel.js.

import { gifPicture } from './gifs.js';
import { button, esc } from './html.js';
import { paint } from './page.js';
import { photoPicture } from './photos.js';
import { pictureOf } from './pictures.js';

const SHOWN = 60;

/** One line of the chat, see createChatLog. `picture` is of whoever wrote it, and `more` are buttons. */
export function chatLine({ id, info, mine, old, gone, name, text }, picture, time = '', more = '') {
  if (info) return `<p class="info">${esc(text)}</p>`;
  const who = `${pictureOf(picture, name)}<b>${esc(name)}</b>${time && `<time>${time}</time>`}`;
  if (gone) return `<p class="gone">${who} deleted a message</p>`;
  const remove = mine && !old ? button(`data-delete="${esc(id)}" title="Delete this message for everyone"`, 'Delete') : '';
  const words = gifPicture(text) ?? photoPicture(text) ?? esc(text);
  const buttons = more ? `<span class="acts">${more}${remove}</span>` : remove;
  return `<p class="${mine ? 'mine' : ''}">${who} ${words}${buttons}</p>`;
}

/** Takes the words of a message away in `notes`. If the message itself never came, there's a line anyway. */
export function forget(notes, { id, from, mine, name }) {
  const i = notes.findIndex((note) => note.id === id && note.from === from);
  const line = { id, from, mine, name, gone: true };
  if (i < 0) notes.push(line);
  else notes[i] = line;
}

/**
 * `picture(note)` is the picture of whoever wrote it, and `remove(id)` deletes a message of ours on the other TVs.
 * `kept` are the lines from the app you were in before, and `timeOf(note)` is what it says next to the name.
 * `more(note)` are buttons of your own, for your own click. `shown` is how many of the newest you see.
 */
export function createChatLog(el, { picture, remove, kept = [], timeOf = () => '', more = () => '', shown = SHOWN }) {
  const notes = [...kept]; // { id, from, name, text }, `mine` for yours, `gone` if deleted, or `info` for a line that nobody typed.
  //                         `old` ones are from another app, where we can't delete them from anymore
  let drawn = 0; //       how many there were the last time
  let atEnd = true; //    you see the newest, so it stays that way when something is added

  const toEnd = () => { el.scrollTop = el.scrollHeight; };
  el.addEventListener('scroll', () => { atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 10; });
  el.addEventListener('load', () => { if (atEnd) toEnd(); }, true); // a GIF makes the chat longer once it's in

  return {
    add(note) { notes.push(note); },
    /** All of them at once. */
    set(list) { notes.splice(0, notes.length, ...list); },
    /** For the next app. */
    keep: () => notes.slice(-SHOWN).map((note) => ({ ...note, old: true })),
    forget: (note) => forget(notes, note),
    draw() {
      const before = el.painted;
      const was = el.scrollTop;
      if (notes.length > drawn) atEnd = true;
      drawn = notes.length;
      paint(el, notes.slice(-shown).map((note) => chatLine(note, picture(note), timeOf(note), more(note))).join(''));
      if (before === el.painted) return;
      if (atEnd) toEnd();
      else el.scrollTop = was;
    },
    /** True if the click deleted something. */
    click(target) {
      const id = target.closest('[data-delete]')?.dataset.delete;
      const note = notes.find((one) => one.mine && one.id === id && !one.gone);
      if (!note) return false;
      forget(notes, note);
      remove(id);
      return true;
    },
  };
}

// The chat of the main menu: one chat for everyone with the shared folder.
//
// Each PC keeps what it said in one small file in .together/room, and only ever writes its own. So two people can write at the
// same moment, and what you said stays there for whoever comes later. public/room.js puts them together and checks them.
// Everything goes after three days, except what someone clipped (clips.js). The photos are files of their own (photos.js).
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createClips } from './clips.js';
import { clearPhotos, keepPhoto } from './photos.js';

export const ROOM = join('.together', 'room');
const FILE = /^([0-9a-f-]{36})\.json$/;
const MOST = 200; //               messages of one person
const KEEP = 3 * 24 * 3600e3; //   three days, like in public/room.js
const MAX_TEXT = 300;
const MAX_FILE = 300e3; //         a bigger one isn't from us

export function createRoom({ myId, folder, now = Date.now, patience = 3000 }) {
  let mine = null; // what I said, newest last
  let root = null;
  let last = Promise.resolve();
  const known = new Map(); // id -> the last complete file; a sync can leave half a file for a moment
  const clips = createClips({ myId, now });
  const fresh = (m) => now() - m?.at < KEEP;

  async function read(dir, id) {
    try {
      const text = await readFile(join(dir, `${id}.json`), 'utf8');
      const file = JSON.parse(text);
      if (text.length <= MAX_FILE && Array.isArray(file?.messages)) known.set(id, { id, name: file.name, messages: file.messages });
    } catch { /* keep what we had */ }
    return known.get(id);
  }
  /** Takes in something I said, or deletes it. True if my file has to change. */
  async function change({ say, unsay }, at) {
    if (typeof say?.id === 'string' && say.id.length <= 60 && !mine.some((m) => m.id === say.id)) {
      const text = say.photo ? await keepPhoto(at, myId(), say.photo) : say.text;
      if (typeof text !== 'string') return false;
      mine.push({ id: say.id, at: now(), text: text.slice(0, MAX_TEXT) });
      return true;
    }
    const i = mine.findIndex((m) => m.id === unsay && !m.gone);
    if (i < 0) return false;
    mine[i] = { id: mine[i].id, at: mine[i].at, gone: true }; // the words leave the folder
    return true;
  }
  /** Keeps a message for good, or not anymore. Gives what went wrong, or null. */
  async function clip({ clip: add, unclip: remove }, name, at) {
    const { from, id } = add ?? remove;
    const message = { from: from ?? myId(), id };
    if (remove) return clips.remove(at, message).then(() => null);
    const isMine = message.from === myId();
    const messages = isMine ? mine : known.get(message.from)?.messages;
    const found = messages?.find((m) => m?.id === id && !m.gone && typeof m.text === 'string');
    if (!found) return 'late'; // it came straight from a friend, and isn't in the folder yet
    const by = isMine ? name : String(known.get(message.from).name ?? '');
    return clips.add(at, { ...message, name: by.slice(0, 20), text: found.text.slice(0, MAX_TEXT), at: found.at }, name);
  }
  async function work(data) {
    const at = folder();
    if (!at) return { problem: 'no-folder' };
    const dir = join(at, ROOM);
    const first = dir !== root;
    if (first) {
      known.clear();
      clips.forget();
      mine = null;
      root = dir;
    }
    mine ??= (await read(dir, myId()))?.messages ?? [];
    const name = String(data.name ?? '').slice(0, 20);
    const changed = await change(data, at);
    const old = mine.length;
    mine = mine.filter(fresh).slice(-MOST);
    const cleared = mine.length < old;
    if (changed || cleared) {
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, `${myId()}.json`), JSON.stringify({ name, messages: mine }));
    }
    const names = await readdir(dir).catch(() => []);
    const ids = names.map((file) => FILE.exec(file)?.[1]).filter((id) => id && id !== myId());
    for (const id of known.keys()) if (!ids.includes(id)) known.delete(id);
    const others = await Promise.all(ids.map((id) => read(dir, id)));

    if (typeof data.unsay === 'string' && data.unsay.length <= 60) await clips.deleted(at, data.unsay);
    const failed = data.clip || data.unclip ? await clip(data, name, at).catch(() => 'late') : null;
    const kept = await clips.all(at).catch(() => null); // without these there's still the chat
    if (kept && (first || cleared || data.unsay || data.unclip)) {
      await clearPhotos(at, myId(), [...mine, ...kept.mine].map((m) => m.text));
    }
    return {
      me: myId(),
      mine,
      people: others.filter(Boolean).map((p) => ({ ...p, messages: p.messages.slice(-MOST).filter(fresh) })),
      ...(kept && kept.nr !== data.have && { nr: kept.nr, clips: kept.list }), // only if you don't have them yet
      ...(failed && { failed }),
    };
  }

  /**
   * Does what you ask, with your `name`, and answers with everything there is. Never waits long. You can ask { say: { id, text } },
   * or `photo` instead of `text`, { unsay: id }, and { clip: { from, id } } or { unclip }, where no `from` is yourself.
   */
  return function room(data) {
    const late = { problem: 'late' };
    const job = last.then(() => work(data ?? {})).catch(() => late);
    last = job;
    let timer;
    return Promise.race([job, new Promise((done) => { timer = setTimeout(done, patience, late); })]).finally(() => clearTimeout(timer));
  };
}

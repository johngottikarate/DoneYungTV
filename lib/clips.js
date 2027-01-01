// What people clipped from the chat of the main menu. The chat is cleared after a few days, and clips stay forever.
//
// Each PC keeps what it clipped in one file in .together/room/clips, with a copy of the message in it, and only ever writes its own.
// If whoever wrote a message deletes it, that's noted in their file, and it's gone from everyone's clips too.
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ownPhoto } from './photos.js';

export const CLIPS = join('.together', 'room', 'clips');
const FILE = /^([0-9a-f-]{36})\.json$/;
const MOST = 5000; //    of one person
const MAX_FILE = 5e6;

const keyOf = ({ from, id }) => `${from} ${id}`;
const isClip = (c) => typeof c?.from === 'string' && typeof c.id === 'string' && typeof c.text === 'string';
const clean = (data) => ({
  name: typeof data?.name === 'string' ? data.name : '',
  clips: Array.isArray(data?.clips) ? data.clips.filter(isClip) : [],
  gone: Array.isArray(data?.gone) ? data.gone.filter((id) => typeof id === 'string') : [],
});

export function createClips({ myId, now = Date.now }) {
  const known = new Map(); // id -> their last complete file
  let before = '';
  let nr = now(); //          goes up when something changed

  const fileOf = (folder, id) => join(folder, CLIPS, `${id}.json`);
  /** Ours, or nothing if we never had one. A file that can't be read is an error: it must not be written over. */
  async function readMine(folder) {
    const text = await readFile(fileOf(folder, myId()), 'utf8').catch((err) => {
      if (err.code === 'ENOENT') return '{}';
      throw err;
    });
    return clean(JSON.parse(text));
  }
  async function write(folder, mine) {
    const file = fileOf(folder, myId());
    await mkdir(join(folder, CLIPS), { recursive: true });
    await writeFile(`${file}.new`, JSON.stringify(mine)); // first next to it, so there's always a whole one
    await rename(`${file}.new`, file);
  }
  async function readOther(folder, id) {
    try {
      const text = await readFile(fileOf(folder, id), 'utf8');
      if (text.length <= MAX_FILE) known.set(id, clean(JSON.parse(text)));
    } catch { /* keep what we had */ }
  }

  return {
    forget() { known.clear(); },
    readMine,
    /** Keeps this message: { from, id, name, text, at }. Gives what went wrong, or null. */
    async add(folder, message, name) {
      const mine = await readMine(folder);
      if (mine.clips.some((c) => keyOf(c) === keyOf(message))) return null;
      if (mine.clips.length >= MOST) return 'full';
      const text = await ownPhoto(folder, myId(), message.text).catch(() => null);
      if (text == null) return 'late'; // the photo isn't on this PC yet
      const { from, id, at } = message;
      await write(folder, { ...mine, name, clips: [...mine.clips, { from, id, name: message.name, text, at, kept: now() }] });
      return null;
    },
    async remove(folder, message) {
      const mine = await readMine(folder);
      await write(folder, { ...mine, clips: mine.clips.filter((c) => keyOf(c) !== keyOf(message)) });
    },
    /** We deleted something we said ourselves. */
    async deleted(folder, id) {
      const mine = await readMine(folder);
      if (!mine.gone.includes(id)) await write(folder, { ...mine, gone: [...mine.gone, id] });
    },
    /**
     * Everyone's clips, oldest first, each message once: { nr, list, mine }. `nr` only changes if the list does, and `mine` are the
     * ones in our file. `known` messages that were deleted are left out, and out of our own file too.
     */
    async all(folder) {
      const names = await readdir(join(folder, CLIPS)).catch(() => []);
      const ids = names.map((file) => FILE.exec(file)?.[1]).filter((id) => id && id !== myId());
      for (const id of known.keys()) if (!ids.includes(id)) known.delete(id);
      let mine = await readMine(folder);
      await Promise.all(ids.map((id) => readOther(folder, id)));
      const files = new Map([[myId(), mine], ...known]);
      const gone = new Set([...files].flatMap(([from, file]) => file.gone.map((id) => keyOf({ from, id }))));
      if (mine.clips.some((c) => gone.has(keyOf(c)))) {
        mine = { ...mine, clips: mine.clips.filter((c) => !gone.has(keyOf(c))) };
        await write(folder, mine);
        files.set(myId(), mine);
      }
      const found = new Map();
      const kept = [...files].flatMap(([id, file]) => file.clips.map((c) => ({ ...c, by: file.name, ours: id === myId() })));
      for (const clip of kept.sort((a, b) => a.kept - b.kept)) {
        const key = keyOf(clip);
        const first = found.get(key);
        if (first) first.ours ||= clip.ours;
        else if (!gone.has(key)) found.set(key, clip);
      }
      const list = [...found.values()];
      const text = JSON.stringify(list);
      if (text !== before) nr += 1;
      before = text;
      return { nr, list, mine: mine.clips };
    },
  };
}

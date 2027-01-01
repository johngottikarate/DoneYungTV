// The chat of the main menu: one chat for everyone with the shared folder.
//
// Each PC keeps what it said in one small file in .together/room, and only ever writes its own. So two people can write at the
// same moment, and what you said stays there for whoever comes later. public/room.js puts them together and checks them.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const ROOM = join('.together', 'room');
const FILE = /^([0-9a-f-]{36})\.json$/;
const MOST = 50; //                messages of one person
const KEEP = 7 * 24 * 3600e3; //   for a week
const MAX_TEXT = 300;
const MAX_FILE = 100e3; //         a bigger one isn't from us

export function createRoom({ myId, folder, now = Date.now, patience = 3000 }) {
  let mine = null; // what I said, newest last
  let root = null;
  let last = Promise.resolve();
  const known = new Map(); // id -> the last complete file; a sync can leave half a file for a moment

  async function read(dir, id) {
    try {
      const text = await readFile(join(dir, `${id}.json`), 'utf8');
      const file = JSON.parse(text);
      if (text.length <= MAX_FILE && Array.isArray(file?.messages)) known.set(id, { id, name: file.name, messages: file.messages });
    } catch { /* keep what we had */ }
    return known.get(id);
  }
  /** Takes in something I said, or deletes it. True if my file has to change. */
  function change({ say, unsay }) {
    if (typeof say?.id === 'string' && say.id.length <= 60 && typeof say.text === 'string' && !mine.some((m) => m.id === say.id)) {
      mine.push({ id: say.id, at: now(), text: say.text.slice(0, MAX_TEXT) });
      return true;
    }
    const i = mine.findIndex((m) => m.id === unsay && !m.gone);
    if (i < 0) return false;
    mine[i] = { id: mine[i].id, at: mine[i].at, gone: true }; // the words leave the folder
    return true;
  }
  async function work(data) {
    const dir = folder() && join(folder(), ROOM);
    if (!dir) return { problem: 'no-folder' };
    if (dir !== root) {
      known.clear();
      mine = null;
      root = dir;
    }
    mine ??= (await read(dir, myId()))?.messages ?? [];
    const changed = change(data);
    if (changed) {
      mine = mine.filter((m) => now() - m.at < KEEP).slice(-MOST);
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, `${myId()}.json`), JSON.stringify({ name: String(data.name ?? '').slice(0, 20), messages: mine }));
    }
    const names = await readdir(dir).catch(() => []);
    const ids = names.map((name) => FILE.exec(name)?.[1]).filter((id) => id && id !== myId());
    for (const id of known.keys()) if (!ids.includes(id)) known.delete(id);
    const others = await Promise.all(ids.map((id) => read(dir, id)));
    const fresh = (m) => now() - m?.at < KEEP;
    return { me: myId(), mine, people: others.filter(Boolean).map((p) => ({ ...p, messages: p.messages.slice(-MOST).filter(fresh) })) };
  }

  /** Does what you ask ({ say } or { unsay }, with your `name`), and answers with everything there is. Never waits long. */
  return function room(data) {
    const late = { problem: 'late' };
    const job = last.then(() => work(data ?? {})).catch(() => late);
    last = job;
    let timer;
    return Promise.race([job, new Promise((done) => { timer = setTimeout(done, patience, late); })]).finally(() => clearTimeout(timer));
  };
}

// Lets two TVs find each other through the shared Google Drive folder.
//
// Each PC keeps one small file in .together in the shared folder, and only ever writes its own: who is
// watching, what, and what the browsers need to connect to each other directly (public/together.js).
// Google Drive can take a while to pass a file on, so once they are connected they stop relying on it.
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export const DIR = '.together';
const BEAT = 60e3; //      say "still here" this often, even if nothing changed
const STALE = 5 * 60e3; // a TV not heard from for this long is off
const LEASE = 75e3; //     one page at a time speaks for this PC; another may take over after this
const FILE = /^([0-9a-f-]{36})\.json$/;

export function createTogether({ idFile, folder, now = Date.now, patience = 3000 }) {
  let id = null;
  let holder = null; //    the page that speaks for this PC
  let heard = -Infinity; // when it last did
  let written = { path: null, text: '', at: -Infinity };
  let peers = [];
  let working = null;
  const known = new Map(); // file name -> the last complete contents; a sync can leave half a file for a moment

  function myId() {
    if (id) return id;
    try { id = JSON.parse(readFileSync(idFile, 'utf8')).id; } catch { /* first time */ }
    if (!FILE.test(`${id}.json`)) {
      id = randomUUID();
      mkdirSync(dirname(idFile), { recursive: true });
      writeFileSync(idFile, JSON.stringify({ id }));
    }
    return id;
  }

  async function work(dir, state) {
    const text = JSON.stringify(state);
    const path = join(dir, `${myId()}.json`);
    if (path !== written.path || text !== written.text || now() - written.at >= BEAT) {
      await mkdir(dir, { recursive: true });
      await writeFile(path, JSON.stringify({ ...state, id: myId(), at: now() }));
      written = { path, text, at: now() };
    }
    const names = (await readdir(dir)).filter((n) => FILE.test(n) && n !== `${myId()}.json`);
    const found = await Promise.all(names.map(async (name) => {
      try {
        const data = JSON.parse(await readFile(join(dir, name), 'utf8'));
        if (data && typeof data === 'object') known.set(name, { ...data, id: FILE.exec(name)[1] });
      } catch { /* keep what we had */ }
      return known.get(name);
    }));
    peers = found.filter((p) => p && now() - p.at < STALE);
  }

  /** Says goodbye right away. Not async, so it also works while the server is closing. */
  function leave(page) {
    if (page !== undefined && page !== holder) return;
    holder = null;
    heard = -Infinity;
    peers = [];
    if (!written.path) return;
    try { writeFileSync(written.path, JSON.stringify({ id: myId(), at: 0 })); } catch { /* the drive is gone */ }
    written = { path: null, text: '', at: -Infinity };
  }

  return {
    leave,
    id: myId,
    /** Does this page speak for this PC? */
    speaks: (page) => holder !== null && page === holder,
    peers: () => peers,
    /** Tells the others about this TV, and answers with what is known about them. Never waits long. */
    async exchange({ page, state }) {
      if (typeof page !== 'string' || !page) return { status: 'busy' };
      if (!state) { leave(page); return { status: 'off' }; }
      if (page !== holder && now() - heard < LEASE) return { status: 'busy' };
      holder = page;
      heard = now();
      const root = folder();
      if (!root) return { status: 'no-folder' };
      working ??= work(join(root, DIR), state).catch(() => {}).finally(() => { working = null; });
      let timer;
      await Promise.race([working, new Promise((done) => { timer = setTimeout(done, patience); })]);
      clearTimeout(timer);
      return { status: 'on', id: myId(), peers: holder === page ? peers : [] };
    },
  };
}

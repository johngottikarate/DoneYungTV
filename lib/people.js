// Usernames, and finding people by them, without a server or accounts.
//
// Each PC keeps one small profile in .together/people in the shared folder, and only ever writes its own:
// its username, picture and who it added. Unlike the file in .together (lib/together.js), it stays
// when the TV goes off. So you can be found, and get a friend request, while you're away.
//
// Google Drive takes a while to pass files on, so two people can take the same name at the same
// moment. Every TV then settles it the same way: whoever took it first keeps it, the other has to
// pick a new one.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { NAME_RULE, nameKey, readName } from '../public/names.js';

export const PEOPLE = join('.together', 'people');
const LOOK = 10e3; // read the profiles again after this long
const FILE = /^([0-9a-f-]{36})\.json$/;

/**
 * `myId()` is this PC's id, and `key()` what friends need to reach it quickly (lib/meet.js). `others()`
 * gives the TVs that are on, for versions that have no profile yet.
 */
export function createPeople({
  myId, folder, key = () => undefined, others = () => [], now = Date.now, patience = 3000,
}) {
  let root = null;
  let looked = -Infinity;
  let me = null; //             my own profile, as it is in the folder
  let profiles = new Map(); //  id -> profile, for everyone else
  let last = Promise.resolve();

  /** One profile from the folder, if it's a good one. */
  function readProfile(id, text) {
    const p = JSON.parse(text);
    const name = readName(p?.name);
    return name && Number.isFinite(p.claimed) && Number.isFinite(p.at) ? { ...p, id, name } : null;
  }
  async function look(fresh) {
    const dir = folder() && join(folder(), PEOPLE);
    if (dir !== root) {
      root = dir;
      me = null;
      profiles = new Map();
      looked = -Infinity;
    }
    if (!dir) return false;
    if (!fresh && now() - looked < LOOK) return true;
    const names = await readdir(dir).catch((err) => { if (err.code === 'ENOENT') return []; throw err; });
    const found = await Promise.all(names.filter((n) => FILE.test(n)).map(async (n) => {
      const id = FILE.exec(n)[1];
      try {
        const profile = readProfile(id, await readFile(join(dir, n), 'utf8'));
        if (profile) return [id, profile];
      } catch { /* a sync can leave half a file for a moment: keep what we had */ }
      return [id, profiles.get(id)];
    }));
    const all = new Map(found.filter(([, p]) => p));
    me ??= all.get(myId()) ?? null;
    all.delete(myId());
    profiles = all;
    looked = now();
    return true;
  }
  /** Does someone else have this name? With `since`, only someone who had it before then. */
  function taken(name, since = null) {
    const key = nameKey(name);
    const first = (p) => since === null || p.claimed < since || (p.claimed === since && p.id < myId());
    return [...profiles.values()].some((p) => nameKey(p.name) === key && first(p))
      || (since === null && others().some((p) => !profiles.has(p.id) && nameKey(p.name) === key));
  }
  async function write(profile) {
    const same = me && JSON.stringify({ ...profile, at: me.at }) === JSON.stringify(me);
    if (same) return;
    const next = { ...profile, at: now() };
    await mkdir(root, { recursive: true });
    await writeFile(join(root, `${myId()}.json`), JSON.stringify(next));
    me = next;
  }
  /** One thing at a time, and never keep anyone waiting on a slow drive. */
  function queue(work, late, ms) {
    const mine = last.then(work).catch(() => late);
    last = mine;
    let timer;
    return Promise.race([mine, new Promise((done) => { timer = setTimeout(done, ms, late); })]).finally(() => clearTimeout(timer));
  }
  const claimedAt = (name) => (me && nameKey(me.name) === nameKey(name) ? me.claimed : null);
  /** When they added us, or null. The rest of who they added is not for us. */
  const addedUs = (p) => (p.friends && Object.hasOwn(p.friends, myId()) ? p.friends[myId()] : null);
  const list = () => [...profiles.values()].map((p) => ({
    id: p.id,
    name: p.name,
    at: p.at,
    picture: typeof p.picture === 'string' ? p.picture.slice(0, 60) : '',
    photo: p.photo === true,
    added: addedUs(p),
  }));

  return {
    /** Friends who added us too, and have a key: { id, key }. */
    meetable() {
      const hasKey = (p) => typeof p.key === 'string' && p.key.length < 200;
      const both = (p) => me?.friends?.[p.id] > 0 && addedUs(p) > 0;
      return [...profiles.values()].filter((p) => hasKey(p) && both(p)).map(({ id, key: theirs }) => ({ id, key: theirs }));
    },
    /**
     * Keeps my profile up to date: { people, name, rename }. `name` is my username: once I have one, only
     * name() changes it, so a second window that still has the old one can't put it back.
     * `rename` is set if I need another name.
     */
    update: (state) => queue(async () => {
      if (!await look()) return {};
      const name = me ? me.name : readName(state?.name);
      if (!name) return { people: list(), rename: 'rule' };
      let claimed = claimedAt(name);
      if (claimed === null) {
        await look(true);
        claimed = taken(name) ? null : now();
      } else if (taken(name, claimed)) claimed = null;
      if (claimed === null) return { people: list(), rename: 'taken' };
      const photo = String(state.picture ?? '').startsWith('data:'); // a photo is only for friends, so it stays out of here
      const picture = photo ? '' : String(state.picture ?? '').slice(0, 60);
      const friends = state.friends && typeof state.friends === 'object' ? state.friends : {};
      await write({ key: key(), name, claimed, picture, photo, friends });
      return { people: list(), name };
    }, {}, patience),

    /** Is this name free? With `take`, it's mine from then on, and my old one is free again. */
    name: ({ name: text, take = false }) => queue(async () => {
      const name = readName(text);
      if (!name) return { problem: NAME_RULE };
      if (!await look(true)) return { problem: 'Usernames need the shared folder. See Settings, Shared cloud.' };
      const claimed = claimedAt(name);
      if (taken(name, claimed)) return { problem: `${name} is taken. Try another one.` };
      if (take) await write({ picture: '', photo: false, friends: {}, ...me, name, claimed: claimed ?? now() });
      return { name, mine: claimed !== null };
    }, { problem: 'The shared folder did not answer. Try again.' }, patience * 3),
  };
}

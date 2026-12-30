// Channels we share through Google Drive.
//
// Google Drive for desktop shows the cloud as a drive on this PC and fetches a file only when
// it is read. So a folder named "Oldschool TV" in there works like media/, without filling the
// disk. There are no keys or passwords in this app: Google Drive does the signing in.
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { mp4Duration } from './mp4.js';
import { scanFolder } from './scan.js';

export const FOLDER = 'Oldschool TV';
const AT_ONCE = 3;
const RETRY = 60e3;

const isFolder = (path) => stat(path).then((s) => s.isDirectory(), () => false);

/** Where Google Drive may be: its own drive letter, a folder in your user folder, or a Mac's CloudStorage. */
async function drives() {
  const home = homedir();
  const spots = process.platform === 'win32'
    ? [...'DEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => `${letter}:\\`)
    : (await readdir(join(home, 'Library', 'CloudStorage')).catch(() => [])).filter((d) => d.startsWith('GoogleDrive-')).map((d) => join(home, 'Library', 'CloudStorage', d));
  const all = [...spots, home];
  const found = await Promise.all(all.map(async (dir) => await isFolder(join(dir, 'My Drive')) || (dir !== home && await isFolder(join(dir, '.shortcut-targets-by-id')))));
  return all.filter((_, i) => found[i]);
}

/** Our folder, in your own Drive or shared with you, on any of those drives. */
export async function findFolders(roots) {
  if (process.env.CLOUD_DIR) return { drive: true, folders: await isFolder(process.env.CLOUD_DIR) ? [process.env.CLOUD_DIR] : [] };
  roots ??= await drives();
  const places = [];
  for (const root of roots) {
    places.push(join(root, 'My Drive', FOLDER));
    // Folders someone shared with you, once you've picked "Add shortcut to Drive".
    const shared = join(root, '.shortcut-targets-by-id');
    for (const id of await readdir(shared).catch(() => [])) places.push(join(shared, id, FOLDER));
  }
  const there = await Promise.all(places.map(isFolder));
  return { drive: roots.length > 0, folders: places.filter((_, i) => there[i]) };
}

/** Makes the folder in your own Drive. The other person gets it by you sharing it with them. */
export async function makeFolder(roots) {
  const { drive, folders } = await findFolders(roots);
  if (!drive || folders.length) return;
  for (const root of roots ?? await drives()) {
    if (await isFolder(join(root, 'My Drive'))) return mkdir(join(root, 'My Drive', FOLDER));
  }
}

/**
 * Everything here runs in the background, because a cloud can be slow or vanish. scan()
 * answers with what is known so far, and changed() is called when there is more.
 */
export function createCloud({ cacheFile, find = findFolders, read = mp4Duration, changed = () => {}, patience = 4000, now = Date.now }) {
  let state = { drive: false, folders: [], scans: [] };
  let scanning = null;
  let known = null; // "path|size|time" -> seconds, or 0 for a file that isn't a complete mp4
  const waiting = new Map(); // the same key -> path, for lengths we still have to read
  const failed = new Map(); // key -> when to try again
  let measuring = null;

  const load = async () => { known ??= JSON.parse(await readFile(cacheFile, 'utf8').catch(() => '{}')); };
  const store = async () => { await mkdir(dirname(cacheFile), { recursive: true }); await writeFile(cacheFile, JSON.stringify(known)); };

  /** Reading a length means fetching a bit of the file, so it is done once and remembered. */
  async function lengthOf(path) {
    const { size, mtimeMs } = await stat(path);
    const key = `${path}|${size}|${mtimeMs}`;
    if (key in known) return known[key];
    if (!(now() < failed.get(key))) waiting.set(key, path);
    return null; // not known yet
  }

  async function look() {
    await load();
    const { drive, folders } = await find();
    const scans = [];
    for (const folder of folders) scans.push(await scanFolder(folder, { lengthOf, cloud: true }));
    state = { drive, folders, scans };
    measure();
  }

  function measure() {
    if (measuring || !waiting.size) return;
    const work = async () => {
      for (const [key, path] of waiting) {
        if (!waiting.delete(key)) continue;
        try { known[key] = await read(path) ?? 0; } catch { failed.set(key, now() + RETRY); } // the cloud didn't answer: that says nothing about the file
      }
    };
    measuring = Promise.all(Array.from({ length: AT_ONCE }, work)).then(store).catch(() => {}).finally(() => { measuring = null; }).then(look).then(changed);
  }

  const late = (ms) => new Promise((done) => { setTimeout(done, ms).unref?.(); });

  return {
    /** The folders' contents as far as we know them. Never waits long. */
    async scan() {
      scanning ??= look().catch(() => { state = { ...state, scans: [] }; }).finally(() => { scanning = null; });
      await Promise.race([scanning, late(patience)]);
      return state.scans;
    },
    /** Resolves when every video's length has been read. */
    async settled() { while (scanning || measuring) await (scanning ?? measuring); },
    get folder() { return state.folders[0] ?? null; },
    get status() {
      const episodes = state.scans.flatMap((s) => s.stations).flatMap((s) => s.episodes);
      const unnumbered = state.scans.flatMap((s) => s.warnings).filter((w) => w.startsWith('Skipped folder')).length;
      return { drive: state.drive, found: state.folders.length > 0, videos: episodes.length, unnumbered, reading: waiting.size + (measuring && !waiting.size ? 1 : 0) };
    },
  };
}

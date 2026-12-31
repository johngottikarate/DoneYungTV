// Channels we share through Google Drive.
//
// Google Drive for desktop shows the cloud as a drive on this PC and fetches a file only when
// it is read. So the folder we share in there works like media/, without filling the
// disk. There are no keys or passwords in this app: Google Drive does the signing in.
import { execFile } from 'node:child_process';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { BEFORE, FOLDER, NAME } from '../public/brand.js';
import { mp4Duration } from './mp4.js';
import { scanFolder } from './scan.js';

/** What it may be called. With another name, we know it by the .together folder in it. */
const NAMES = [...new Set([FOLDER, NAME, ...BEFORE])];
const MARK = '.together';
const AT_ONCE = 3;
const RETRY = 60e3;

const isFolder = (path) => stat(path).then((s) => s.isDirectory(), () => false);

/** Where Google Drive may be: its own drive letter, a folder in your user folder, or a Mac's CloudStorage. */
async function drives() {
  const home = homedir();
  let spots;
  if (process.platform === 'win32') {
    spots = [...'DEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => `${letter}:\\`);
  } else {
    const storage = join(home, 'Library', 'CloudStorage');
    const inside = await readdir(storage).catch(() => []);
    spots = inside.filter((name) => name.startsWith('GoogleDrive-')).map((name) => join(storage, name));
  }
  const hasDrive = async (dir) => await isFolder(join(dir, 'My Drive'))
    || (dir !== home && await isFolder(join(dir, '.shortcut-targets-by-id')));
  const all = [...spots, home];
  const found = await Promise.all(all.map(hasDrive));
  return all.filter((_, i) => found[i]);
}

/** Our folder after someone gave it another name in Google Drive. */
async function renamed(parents) {
  const foldersIn = async (parent) => {
    const inside = await readdir(parent, { withFileTypes: true }).catch(() => []);
    return inside.filter((entry) => entry.isDirectory()).map((entry) => join(parent, entry.name));
  };
  const all = (await Promise.all(parents.map(foldersIn))).flat().slice(0, 500);
  const marked = await Promise.all(all.map((dir) => isFolder(join(dir, MARK))));
  return all.filter((_, i) => marked[i]);
}

const led = new Map(); // .lnk|time -> where it leads
/** Asks Windows where these .lnk files lead: a line for each. */
function readLinks(paths) {
  const script = [
    '[Console]::OutputEncoding = [Text.Encoding]::UTF8',
    '$s = New-Object -ComObject WScript.Shell',
    '$env:TV_LINKS_TO_READ.Split("|") | ForEach-Object { "" + $s.CreateShortcut($_).TargetPath }',
  ].join('; ');
  const env = { ...process.env, TV_LINKS_TO_READ: paths.join('|') };
  return new Promise((done) => {
    const args = ['-NoProfile', '-NonInteractive', '-Command', script];
    const answer = (err, out) => done(err ? [] : out.split(/\r?\n/));
    execFile('powershell.exe', args, { env, windowsHide: true, timeout: 15000 }, answer);
  });
}
/**
 * Where shortcuts in Google Drive lead to on Windows, going by the .lnk files themselves: what a
 * double-click does. Google Drive doesn't always list a shared folder for programs before it was opened.
 */
async function follow(links) {
  const keyOf = async (path) => `${path}|${await stat(path).then((info) => info.mtimeMs, () => 0)}`;
  const keys = await Promise.all(links.map(keyOf));
  const ask = links.filter((_, i) => !led.has(keys[i]));
  if (ask.length && process.platform === 'win32') {
    const lines = await readLinks(ask);
    ask.forEach((path, i) => { if (lines[i]) led.set(keys[links.indexOf(path)], lines[i].trim()); });
  }
  return keys.map((key) => led.get(key)).filter(Boolean);
}

/** The shortcuts to our folder in one drive. A second one gets " (1)" behind its name. */
async function shortcutsIn(root) {
  const myDrive = join(root, 'My Drive');
  const isOurs = (name) => name.endsWith('.lnk') && NAMES.includes(name.slice(0, -4).replace(/ \(\d+\)$/, ''));
  return (await readdir(myDrive).catch(() => [])).filter(isOurs).map((name) => join(myDrive, name));
}

/**
 * Our folder, in your own Drive or shared with you, on any of those drives. `ids` are the ids it may
 * have in Google Drive, from the invite. If only the shortcut is there and it doesn't lead to a folder
 * we can open, that's in `shortcut`.
 */
export async function findFolders(roots, ids = []) {
  const { CLOUD_DIR } = process.env;
  if (CLOUD_DIR) return { drive: true, folders: await isFolder(CLOUD_DIR) ? [CLOUD_DIR] : [] };
  roots ??= await drives();
  const parents = [];
  for (const root of roots) {
    parents.push(join(root, 'My Drive'));
    // Folders someone shared with you, once you've picked "Add shortcut to Drive".
    const shared = join(root, '.shortcut-targets-by-id');
    for (const id of new Set([...await readdir(shared).catch(() => []), ...ids])) parents.push(join(shared, id));
  }
  const places = parents.flatMap((parent) => NAMES.map((name) => join(parent, name)));
  const there = await Promise.all(places.map(isFolder));
  let folders = places.filter((_, i) => there[i]);
  if (!folders.length) folders = await renamed(parents);
  if (folders.length || !roots.length) return { drive: roots.length > 0, folders };

  const links = (await Promise.all(roots.map(shortcutsIn))).flat();
  for (const path of new Set(await follow(links))) {
    if (NAMES.includes(basename(path)) && await isFolder(path)) return { drive: true, folders: [path] };
  }
  return { drive: true, folders: [], ...(links.length && { shortcut: links[0] }) };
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
export function createCloud({
  cacheFile, ids = [], find = () => findFolders(null, ids), read = mp4Duration, changed = () => {},
  patience = 4000, now = Date.now,
}) {
  let state = { drive: false, folders: [], scans: [] };
  let scanning = null;
  let known = null; // "path|size|time" -> seconds, or 0 for a file that isn't a complete mp4
  const waiting = new Map(); // the same key -> path, for lengths we still have to read
  const failed = new Map(); // key -> when to try again
  let measuring = null;

  const load = async () => { known ??= JSON.parse(await readFile(cacheFile, 'utf8').catch(() => '{}')); };
  const store = async () => {
    await mkdir(dirname(cacheFile), { recursive: true });
    await writeFile(cacheFile, JSON.stringify(known));
  };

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
    const { drive, folders, shortcut = null } = await find();
    // The folder counts from here on: reading what's in it can take long, or fail on one odd file.
    state = { drive, folders, shortcut, scans: folders[0] === state.folders[0] ? state.scans : [] };
    const scans = [];
    for (const folder of folders) scans.push(await scanFolder(folder, { lengthOf, cloud: true }));
    state = { ...state, scans };
    measure();
  }

  function measure() {
    if (measuring || !waiting.size) return;
    const work = async () => {
      for (const [key, path] of waiting) {
        if (!waiting.delete(key)) continue;
        try {
          known[key] = await read(path) ?? 0;
        } catch { // the cloud didn't answer: that says nothing about the file
          failed.set(key, now() + RETRY);
        }
      }
    };
    measuring = Promise.all(Array.from({ length: AT_ONCE }, work))
      .then(store)
      .catch(() => {})
      .finally(() => { measuring = null; })
      .then(look)
      .then(changed);
  }

  const late = (ms) => new Promise((done) => { setTimeout(done, ms).unref?.(); });

  return {
    /** The folders' contents as far as we know them. Never waits long. */
    async scan() {
      scanning ??= look().catch((err) => {
        console.error(`Could not read the shared folder: ${err.message}`);
        state = { ...state, scans: [] };
      }).finally(() => { scanning = null; });
      await Promise.race([scanning, late(patience)]);
      return state.scans;
    },
    /** Resolves when every video's length has been read. */
    async settled() { while (scanning || measuring) await (scanning ?? measuring); },
    get folder() { return state.folders[0] ?? null; },
    /** The shortcut in Google Drive, while it doesn't lead to a folder we can open. */
    get shortcut() { return state.shortcut ?? null; },
    get status() {
      const episodes = state.scans.flatMap((s) => s.stations).flatMap((s) => s.episodes);
      const warnings = state.scans.flatMap((s) => s.warnings);
      return {
        drive: state.drive,
        found: state.folders.length > 0,
        shortcut: Boolean(state.shortcut),
        name: state.folders[0] ? basename(state.folders[0]) : FOLDER,
        videos: episodes.length,
        unnumbered: warnings.filter((text) => text.startsWith('Skipped folder')).length,
        reading: waiting.size + (measuring && !waiting.size ? 1 : 0),
      };
    },
  };
}

// Who can dance on the ball of the main menu: every picture in the folder Dancers of the shared Google Drive folder, and
// the one called Dancer next to that folder, so everyone with the shared folder has them. The ones you've seen are kept in
// .cache/dancer, for when there's no internet. Like the songs, they're never in this project.
import { copyFile, mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { FOLDER as SONGS } from './song.js';

const FOLDER = 'Dancers';
const FIRST = 'dancer'; //  the one you get if you didn't pick any
const PICTURE = /\.(gif|webp|png|jpe?g)$/i;
const MOST = 20e6;
const PATIENCE = 4000; //   milliseconds. A cloud can be slow, or gone

const nameOf = (path) => basename(path, extname(path));
const idOf = (path) => nameOf(path).toLowerCase(); // Windows makes no difference between big and small letters either
const isFirst = (path) => idOf(path) === FIRST;

/** The pictures in this folder: { path, size, at }. */
async function picturesIn(dir) {
  const files = (await readdir(dir)).filter((file) => PICTURE.test(file) && !file.startsWith('.')).map((file) => join(dir, file));
  const all = await Promise.all(files.map(async (path) => {
    const info = await stat(path).catch(() => null);
    return info?.isFile() && info.size <= MOST ? { path, size: info.size, at: info.mtimeMs } : null;
  }));
  return all.filter(Boolean);
}
/** A Map of each name in small letters to its picture, the first one first. The same name twice? Then the first of those counts. */
function sorted(all) {
  const order = (a, b) => isFirst(b.path) - isFirst(a.path) || nameOf(a.path).localeCompare(nameOf(b.path), 'en', { numeric: true });
  const names = new Map();
  for (const one of all.toSorted(order)) if (!names.has(idOf(one.path))) names.set(idOf(one.path), one);
  return names;
}

/** The ones in the shared folder. Null if there is no folder, or no answer. */
async function shared(folder) {
  if (!folder) return null;
  const look = async () => {
    const [here, songs, dancers] = await Promise.all([
      picturesIn(folder), ...[SONGS, FOLDER].map((dir) => picturesIn(join(folder, dir)).catch(() => [])),
    ]);
    return sorted([...[...here, ...songs].filter(({ path }) => isFirst(path)), ...dancers]);
  };
  const late = new Promise((done) => { setTimeout(done, PATIENCE, null).unref(); });
  return Promise.race([look().catch(() => null), late]);
}
const kept = async (dir) => sorted(await picturesIn(dir).catch(() => []));

const coming = new Map(); // the copies being made, so two that ask for the same one don't get in each other's way
/** Copies a picture, if it's new or changed. */
async function bring(one, dir) {
  const to = join(dir, basename(one.path));
  if (!coming.has(to)) coming.set(to, copy(one, to, dir).catch(() => {}).finally(() => coming.delete(to)));
  await coming.get(to);
}
async function copy({ path, size, at }, to, dir) {
  const ours = await stat(to).catch(() => null);
  if (ours?.size === size && ours.mtimeMs >= at) return;
  await mkdir(dir, { recursive: true });
  await copyFile(path, `${to}.new`);
  await rename(`${to}.new`, to);
}

/** The names of everyone who can dance. Without the shared folder it's the ones from last time. */
export async function dancers(folder, dir) {
  const all = await shared(folder) ?? await kept(dir);
  return [...all.values()].map(({ path }) => nameOf(path));
}

/** The path of this one's picture. Is the name gone, or empty? Then it's the first one, and null if there is none at all. */
export async function dancer(folder, dir, name = '') {
  const all = await shared(folder);
  const pick = (from) => from.get(name.toLowerCase()) ?? from.values().next().value;
  const one = all && pick(all);
  if (one) {
    const late = new Promise((done) => { setTimeout(done, PATIENCE).unref(); });
    await Promise.race([bring(one, dir), late]);
  }
  if (all) { // what's gone from the shared folder goes here too, and so does the same one as another kind of file
    const names = new Set([...all.values()].map(({ path }) => basename(path).toLowerCase()));
    const gone = (await picturesIn(dir).catch(() => [])).filter(({ path }) => !names.has(basename(path).toLowerCase()));
    await Promise.all(gone.map(({ path }) => rm(path, { force: true })));
  }
  const ours = await kept(dir);
  return (one ? ours.get(idOf(one.path)) ?? one : pick(ours))?.path ?? null; // not here yet? Then straight from the shared folder
}

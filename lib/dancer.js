// Who dances on the ball of the main menu: a GIF called Dancer in the shared Google Drive folder, so everyone with
// that folder has it. A copy is kept in .cache/dancer, for when there's no internet. Like the songs, it's never in this project.
import { copyFile, mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { FOLDER } from './song.js';

const PICTURE = /^dancer\.(gif|webp|png|jpe?g)$/i;
const MOST = 20e6;
const PATIENCE = 4000; // milliseconds. A cloud can be slow, or gone

async function pictureIn(dir) {
  const name = (await readdir(dir)).find((one) => PICTURE.test(one));
  return name && join(dir, name);
}

/** Copies a new picture, and throws the old one away if it's gone from the shared folder. */
async function bring(folder, dir) {
  const from = await pictureIn(folder) ?? await pictureIn(join(folder, FOLDER)).catch(() => null);
  const kept = await pictureIn(dir).catch(() => null);
  const to = from && join(dir, `dancer${extname(from).toLowerCase()}`);
  if (from) {
    const [theirs, ours] = await Promise.all([stat(from), stat(to).catch(() => null)]);
    if (theirs.size > MOST) return;
    if (theirs.size !== ours?.size || theirs.mtimeMs > ours.mtimeMs) {
      await mkdir(dir, { recursive: true });
      await copyFile(from, `${to}.new`);
      await rename(`${to}.new`, to);
    }
  }
  if (kept && kept !== to) await rm(kept, { force: true });
}

/** The path of the picture, or null if there is none. Without the shared folder it's the one from last time. */
export async function dancer(folder, dir) {
  if (folder) {
    const late = new Promise((done) => { setTimeout(done, PATIENCE).unref(); });
    await Promise.race([bring(folder, dir).catch(() => {}), late]);
  }
  return pictureIn(dir).catch(() => null).then((path) => path ?? null);
}

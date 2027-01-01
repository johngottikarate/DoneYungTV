// The songs for the dance of the main menu. The one you picked is kept in .cache/song and never leaves this PC. Songs in
// the shared Google Drive folder are there for everyone who has that folder.
import { createWriteStream } from 'node:fs';
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';

const MOST = 41e6;
const MUSIC = new Set(['.mp3', '.ogg', '.opus', '.m4a', '.flac', '.wav']);
export const FOLDER = 'Songs'; // in the shared folder. Right in the shared folder itself is fine too
const PATIENCE = 4000; //         milliseconds. A cloud can be slow, or gone

/** The songs in the shared folder, by name: a Map of each to its path. Empty if there are none, or no answer. */
export async function sharedSongs(folder) {
  const songsIn = async (dir) => {
    const inside = await readdir(dir, { withFileTypes: true }).catch(() => []);
    const songs = inside.filter((one) => one.isFile() && !one.name.startsWith('.') && MUSIC.has(extname(one.name).toLowerCase()));
    return songs.map(({ name }) => [name, join(dir, name)]);
  };
  if (!folder) return new Map();
  const late = new Promise((done) => { setTimeout(done, PATIENCE, []).unref(); });
  const all = await Promise.race([Promise.all([songsIn(folder), songsIn(join(folder, FOLDER))]), late]);
  return new Map(all.flat().sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })));
}

/** Saves what this request brings. It only takes the place of the old one once it's all there. Answers with a status. */
export async function keepSong(req, file) {
  if (req.headers['sec-fetch-site'] !== 'same-origin') return 403; // only our own page
  const half = `${file}.new`;
  let size = 0;
  async function* small(parts) {
    for await (const part of parts) {
      size += part.length;
      if (size > MOST) throw new Error('too big');
      yield part;
    }
  }
  await mkdir(dirname(file), { recursive: true });
  try {
    await pipeline(req, small, createWriteStream(half));
    await rename(half, file);
    return 204;
  } catch {
    await rm(half, { force: true });
    return 413;
  }
}

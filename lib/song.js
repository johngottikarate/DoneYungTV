// Keeps the song you picked for the main menu, in .cache/song. It never leaves this PC.
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pipeline } from 'node:stream/promises';

const MOST = 41e6;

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

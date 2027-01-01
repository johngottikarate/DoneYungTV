// The photos in the chat of the main menu. They're in .together/room/photos, and each name starts with the PC that put it there.
// A PC only ever adds and removes its own. So whoever clips a photo gets a copy, and that one stays when the first is cleared.
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const PHOTOS = join('.together', 'room', 'photos');
const NAME = /^[0-9a-f-]{36}-[0-9a-f]{32}$/;
const DATA = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/;
const MOST = 500e3; // characters, see public/photos.js

const codeOf = (name) => `photo:${name}`;
/** The name in a message that is a photo, or null. */
const nameIn = (text) => {
  const name = typeof text === 'string' && text.startsWith('photo:') ? text.slice(6) : '';
  return NAME.test(name) ? name : null;
};

/** Where a photo is, or null if this can't be one. */
export const photoFile = (folder, name) => (folder && NAME.test(name ?? '') ? join(folder, PHOTOS, `${name}.jpg`) : null);

/** Puts a photo in the folder. Gives the message for it, or null if it isn't a photo. */
export async function keepPhoto(folder, myId, data) {
  const base64 = typeof data === 'string' && data.length <= MOST ? DATA.exec(data)?.[1] : null;
  const bytes = Buffer.from(base64 ?? '', 'base64');
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const name = `${myId}-${createHash('sha256').update(bytes).digest('hex').slice(0, 32)}`;
  await mkdir(join(folder, PHOTOS), { recursive: true });
  await writeFile(photoFile(folder, name), bytes);
  return codeOf(name);
}

/** The same message with a photo of our own in it. Fails if the photo isn't here yet. Other messages stay as they are. */
export async function ownPhoto(folder, myId, text) {
  const name = nameIn(text);
  if (!name) return text;
  const own = `${myId}-${name.slice(-32)}`;
  if (own === name) await stat(photoFile(folder, name));
  else await copyFile(photoFile(folder, name), photoFile(folder, own));
  return codeOf(own);
}

/** Removes the photos of ours that are in none of these messages. */
export async function clearPhotos(folder, myId, texts) {
  const used = new Set(texts.map(nameIn));
  const files = await readdir(join(folder, PHOTOS)).catch(() => []);
  const names = files.filter((file) => file.endsWith('.jpg')).map((file) => file.slice(0, -4));
  const old = names.filter((name) => NAME.test(name) && name.startsWith(`${myId}-`) && !used.has(name));
  await Promise.all(old.map((name) => rm(photoFile(folder, name), { force: true }).catch(() => {})));
}

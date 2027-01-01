// Photos in the chat of the main menu. A message only has a code like "photo:<name>": the photo itself is a file in the shared folder
// (lib/photos.js). It's made smaller here first, and drawing it again also leaves out what cameras add, like the place.

import { button, esc } from './html.js';

const CODE = /^photo:([0-9a-f-]{36}-[0-9a-f]{32})$/;
const SIDE = 1280; //     pixels
const MOST = 500e3; //    characters, see lib/photos.js
const AGAIN = 4000;

const sizes = new Map(); // name -> the size of a photo we saw, so its place is there straight away when the chat is drawn again

const address = (name) => `/api/photo?name=${name}`;
/** The name of the photo in a message, or null if it's just a message. */
export const readPhoto = (text) => CODE.exec(text)?.[1] ?? null;
/** How wide it gets: never bigger than it is, and not too high for the chat. */
function sizeOf(name) {
  const [width, height] = sizes.get(name) ?? [];
  return width ? `style="width: min(100%, ${width}px, ${(18 * width) / height}rem); aspect-ratio: ${width} / ${height}"` : '';
}
/** A message as a photo, or null. */
export function photoPicture(text) {
  const name = readPhoto(text);
  const img = `<img src="${address(name)}" alt="Photo" ${sizes.has(name) ? 'decoding="sync"' : 'loading="lazy"'}>`;
  return name && button(`class="photo" data-photo="${esc(name)}" title="See it bigger" ${sizeOf(name)}`, img);
}

/** Makes a photo small enough to share, all of it. */
export async function shrinkPhoto(file) {
  const photo = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const canvas = document.createElement('canvas');
  for (const side of [SIDE, 960, 640]) {
    const scale = Math.min(1, side / Math.max(photo.width, photo.height));
    Object.assign(canvas, { width: Math.max(1, Math.round(photo.width * scale)), height: Math.max(1, Math.round(photo.height * scale)) });
    const draw = canvas.getContext('2d');
    draw.fillStyle = 'white'; // behind see-through pictures
    draw.fillRect(0, 0, canvas.width, canvas.height);
    draw.imageSmoothingQuality = 'high';
    draw.drawImage(photo, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.5]) {
      const code = canvas.toDataURL('image/jpeg', quality);
      if (code.length <= MOST) return code;
    }
  }
  throw new Error('too big');
}

/** A photo can be later than its message: the shared folder brings it. Until then it says so, and tries again. */
export function waitForPhotos(box) {
  const photoOf = (e) => (e.target.matches?.('.photo img') ? e.target : null);
  box.addEventListener('error', (e) => {
    const img = photoOf(e);
    if (!img) return;
    img.parentElement.classList.add('waiting');
    setTimeout(() => { if (img.isConnected) img.src = `${address(img.parentElement.dataset.photo)}&again=${Date.now()}`; }, AGAIN);
  }, true);
  box.addEventListener('load', (e) => {
    const img = photoOf(e);
    if (!img) return;
    sizes.set(img.parentElement.dataset.photo, [img.naturalWidth, img.naturalHeight]);
    img.parentElement.classList.remove('waiting');
  }, true);
}

/** One photo over the whole chat. A click or any key closes it. */
export function createViewer(box) {
  const el = document.createElement('div');
  el.id = 'photo-view';
  el.hidden = true;
  box.append(el);
  const close = () => { el.hidden = true; };
  el.addEventListener('click', close);
  return {
    close,
    get isOpen() { return !el.hidden; },
    open(name) {
      el.innerHTML = `<img src="${address(esc(name))}" alt="Photo">`;
      el.hidden = false;
    },
  };
}

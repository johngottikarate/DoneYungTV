// Profile pictures for Watch Together, in three sections:
//
//   Xbox 360   the pictures the console came with, from Microsoft's own server
//   PS3        the free PlayStation Network ones, from Sony's own server
//   My photo   any picture on this PC
//
// The console pictures aren't ours, so they're not in this project. The TV loads them from where the
// consoles did. Only a code like "x:2000b" goes to the other TV, never a web address, so nobody can
// make it load something from elsewhere. A photo is made small here first, and travels as the picture itself.

import { button, esc } from './html.js';

/**
 * Sony has over 200 of these. Nobody published which were used most, so this is our pick: the first
 * six are the ones people said they saw everywhere, the rest are easy to recognize. To swap one, change its id.
 */
const PS3 = [
  'A0020', // Kratos
  'I0034', // skull with a scythe
  'A0025', // Nathan Drake
  'I0011', // yellow smiley
  'E0038', // bomb
  'E0007', // black cat
  'A0001', // Ratchet
  'A0007', // Sly Cooper
  'E0002', // Helghast
  'E0020', // 8-ball
  'I0002', // penguin
  'I0017', // angry red face
  'J0009', // Ape Escape monkey
  'J0003', // Toro the cat
  'E0013', // lemming
];
export const SECTIONS = {
  xbox: { name: 'Xbox 360', codes: Array.from({ length: 13 }, (_, i) => `x:${(0x20000 + i).toString(16)}`) },
  ps3: { name: 'PS3', codes: PS3.map((id) => `p:${id}`) },
  photo: { name: 'My photo', codes: [] },
};
const KNOWN = new Set([...SECTIONS.xbox.codes, ...SECTIONS.ps3.codes]);
const FOLDERS = { I: 'SCEI', A: 'WWS_A', E: 'WWS_E', J: 'WWS_J' };
const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
export const MAX_PHOTO = 12000; // characters. It has to fit in one message
const SIDE = 112; //              pixels
// Only these. The other keys go on to the rest of the TV (keys.js).
const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'select', ' ': 'select', Escape: 'exit',
};

export const isPhoto = (code, max = MAX_PHOTO) => typeof code === 'string' && code.length <= max && PHOTO.test(code);
/** The code if it's one of ours or a small photo, otherwise ''. Use it on anything from another PC. */
export const readPicture = (code) => (KNOWN.has(code) || isPhoto(code) ? code : '');

function address(code) {
  if (isPhoto(code)) return code;
  const id = code.slice(2);
  return code.startsWith('x:') ? `https://image-ssl.xboxlive.com/global/t.fffe07d1/tile/0/${id}`
    : `https://static-resource.np.community.playstation.net/avatar_m/${FOLDERS[id[0]]}/${id}_m.png`;
}
const image = (code) => `<img src="${address(code)}" alt="" loading="lazy" draggable="false" referrerpolicy="no-referrer">`;
/** Someone's picture, on top of their first letter. That shows if there is no picture or it can't load. */
export function pictureOf(code, name) {
  const letter = ([...String(name ?? '').trim()][0] ?? '?').toUpperCase();
  return `<span class="face">${esc(letter)}${readPicture(code) ? image(code) : ''}</span>`;
}

/** Cuts the middle out of a photo and makes it small. Drawing it again also leaves out what cameras add, like the place. */
export async function shrink(file, width = SIDE, height = SIDE, max = MAX_PHOTO) {
  const photo = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(photo.width / width, photo.height / height);
  const [w, h] = [width * scale, height * scale]; // the part of the photo that's used
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const draw = canvas.getContext('2d');
  draw.fillStyle = 'white'; // behind see-through pictures
  draw.fillRect(0, 0, width, height);
  draw.imageSmoothingQuality = 'high';
  draw.drawImage(photo, (photo.width - w) / 2, (photo.height - h) / 2, w, h, 0, 0, width, height);
  photo.close();
  for (const quality of [0.88, 0.75, 0.6, 0.4, 0.2, 0.05]) {
    const code = canvas.toDataURL('image/jpeg', quality);
    if (isPhoto(code, max)) return code;
  }
  throw new Error('too big');
}

/**
 * `box` is the element to draw in. `now()` gives { picture, photo }: the one in use, and the last photo from this PC.
 * `chosen(picture, photo)` is called for a new one, `changed(open)` when the picker opens or closes.
 */
export function createPictures(box, { now, chosen, changed }) {
  box.tabIndex = -1;
  const tabs = Object.entries(SECTIONS).map(([id, { name }]) => button(`data-section="${id}"`, name));
  box.innerHTML = `
    <div class="tabs">${tabs.join('')}</div>
    <div class="own">
      ${button('class="cell goes-on on" data-browse="yes"', '<span>Choose a photo</span>')}
      <p class="small">The middle of the photo is used, made small. Only friends see it in the app.</p>
    </div>
    <p class="small" role="status" hidden></p><div class="faces"></div>
    ${button('class="cell goes-on" data-code=""', '<span>No picture</span>')}
    <input type="file" accept="image/*" hidden>`;
  const [own, status, faces, input] = ['.own', '[role=status]', '.faces', 'input'].map((s) => box.querySelector(s));
  let section = 'xbox';
  let pick = -1; // the one the arrow keys are on; -1 is the tabs

  const say = (text) => { status.textContent = text; status.hidden = !text; };
  const all = () => [...faces.children];
  function mark(i) {
    pick = i;
    all().forEach((el, n) => el.classList.toggle('on', n === pick));
    all()[pick]?.scrollIntoView({ block: 'nearest' });
  }
  function show(which) {
    section = which;
    say('');
    const { picture, photo } = now();
    for (const tab of box.querySelectorAll('[data-section]')) tab.classList.toggle('on', tab.dataset.section === section);
    own.hidden = section !== 'photo';
    const { name, codes } = SECTIONS[section];
    const shown = section === 'photo' ? [photo].filter(isPhoto) : codes;
    faces.innerHTML = shown.map((code, i) =>
      button(`data-code="${code}" aria-label="${name} picture ${i + 1}" class="${code === picture ? 'used' : ''}"`, image(code))).join('');
    faces.scrollTop = 0;
    pick = -1;
  }
  function open() {
    const { picture } = now();
    box.hidden = false;
    show(isPhoto(picture) ? 'photo' : picture.startsWith('p:') ? 'ps3' : 'xbox');
    box.querySelector('.used')?.scrollIntoView({ block: 'nearest' });
    changed(true);
    box.focus();
  }
  function close() {
    if (box.hidden) return;
    box.hidden = true;
    faces.replaceChildren();
    changed(false);
  }
  function choose(code) {
    chosen(code, now().photo);
    close();
  }

  input.addEventListener('change', async () => {
    const [file] = input.files;
    input.value = ''; // so the same one can be picked again
    if (!file) return;
    say('Getting your photo ready...');
    try {
      const photo = await shrink(file);
      chosen(photo, photo);
      close();
    } catch { say('That file did not work. Try a JPG or PNG.'); }
  });
  faces.addEventListener('error', (e) => {
    e.target.closest('button')?.remove();
    if (!faces.children.length) say('These pictures can\'t be loaded right now.');
  }, true);
  box.addEventListener('click', (e) => {
    const { section: to, browse, code } = e.target.closest('button')?.dataset ?? {};
    if (to) {
      show(to);
      box.focus();
    } else if (browse) input.click();
    else if (code != null) choose(code);
  });
  // The arrow keys: Down goes into the pictures, Up from the top row goes back to the tabs.
  box.addEventListener('keydown', (e) => {
    const key = KEYS[e.key];
    if (!key) return;
    e.preventDefault();
    e.stopPropagation();
    if (key === 'exit') return close();
    const list = all();
    if (pick < 0) {
      const names = Object.keys(SECTIONS);
      const side = { left: -1, right: 1 }[key];
      if (side) show(names[(names.indexOf(section) + side + names.length) % names.length]);
      else if (key === 'down' && list.length) mark(0);
      else if (key === 'select' && section === 'photo') input.click();
      return;
    }
    if (key === 'select') return choose(list[pick].dataset.code);
    const across = Math.max(1, list.filter((el) => el.offsetTop === list[0].offsetTop).length);
    const to = pick + { left: -1, right: 1, up: -across, down: across }[key];
    if (to < list.length) mark(Math.max(-1, to));
  });

  return { open, close, toggle: () => (box.hidden ? open() : close()) };
}

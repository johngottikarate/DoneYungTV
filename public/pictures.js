// Profile pictures for Watch Together, in three sections:
//
//   Xbox 360   the pictures the console came with, from Microsoft's own server
//   PS3        the free PlayStation Network ones, from Sony's own server
//   My photo   any picture on this PC
//
// The console pictures aren't ours, so they're not in this project. The TV loads them from where the
// consoles did. Only a code like "x:2000b" goes to the other TV, never a web address, so nobody can
// make it load something from elsewhere. A photo is made small here first, and travels as the picture itself.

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
  const letter = ([...String(name ?? '').trim()][0] ?? '?').toUpperCase().replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<span class="face">${letter}${readPicture(code) ? image(code) : ''}</span>`;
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
  box.innerHTML = `<div class="tabs">${Object.entries(SECTIONS).map(([id, s]) => `<button type="button" tabindex="-1" data-section="${id}">${s.name}</button>`).join('')}</div>
    <div class="own"><button type="button" tabindex="-1" class="cell goes-on on" data-browse="yes"><span>Choose a photo</span></button><p class="small">The middle of the photo is used, made small. Only friends see it in the app.</p></div>
    <p class="small" role="status" hidden></p><div class="faces"></div>
    <button type="button" tabindex="-1" class="cell goes-on" data-code=""><span>No picture</span></button>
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
    const codes = section === 'photo' ? [photo].filter(isPhoto) : SECTIONS[section].codes;
    faces.innerHTML = codes.map((code, i) => `<button type="button" tabindex="-1" data-code="${code}" aria-label="${SECTIONS[section].name} picture ${i + 1}" class="${code === picture ? 'used' : ''}">${image(code)}</button>`).join('');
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
  function choose(code) { chosen(code, now().photo); close(); }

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
  faces.addEventListener('error', (e) => { e.target.closest('button')?.remove(); if (!faces.children.length) say('These pictures can\'t be loaded right now.'); }, true);
  box.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (button?.dataset.section) { show(button.dataset.section); box.focus(); }
    else if (button?.dataset.browse) input.click();
    else if (button?.dataset.code != null) choose(button.dataset.code);
  });
  // The arrow keys: Down goes into the pictures, Up from the top row goes back to the tabs.
  box.addEventListener('keydown', (e) => {
    const key = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'select', ' ': 'select', Escape: 'exit' }[e.key];
    if (!key) return;
    e.preventDefault();
    e.stopPropagation();
    if (key === 'exit') return close();
    const names = Object.keys(SECTIONS);
    const list = all();
    if (pick < 0) {
      if (key === 'left' || key === 'right') return show(names[(names.indexOf(section) + (key === 'right' ? 1 : -1) + names.length) % names.length]);
      if (key === 'down' && list.length) return mark(0);
      if (key === 'select' && section === 'photo') input.click();
      return;
    }
    if (key === 'select') return choose(list[pick].dataset.code);
    const across = Math.max(1, list.filter((el) => el.offsetTop === list[0].offsetTop).length);
    const to = pick + { left: -1, right: 1, up: -across, down: across }[key];
    if (to < list.length) mark(Math.max(-1, to));
  });

  return { open, close, toggle: () => (box.hidden ? open() : close()) };
}

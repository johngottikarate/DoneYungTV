// GIFs in the Watch Together chat: a search bar, two tabs, and results to click.
//
//   Modern      today's GIFs, from Tenor
//   Old school  GifCities, GIFs from old GeoCities pages
//
// Our server does the searching (lib/gifs.js), and neither one needs an account or a key.
//
// A GIF travels as a normal chat message with only its code in it, like ":tenor:<code>:". It's never
// a web address, so a message can't make the other TV load something from elsewhere.

import { button } from './html.js';
import { post } from './post.js';

const KINDS = {
  tenor: {
    form: /^:tenor:([\w-]{11}):$/,
    address: (id) => `https://media.tenor.com/${id}AAAA1/gif.webp`,
    from: 'GIFs from Tenor',
  },
  gif: {
    form: /^:gif:([A-Z2-7]{32}):$/,
    address: (id) => `https://blob.gifcities.org/gifcities/${id}.gif`,
    from: 'From GifCities, by the Internet Archive',
  },
};
const WAIT = 600; // search this long after the last key

/** The GIF a chat message stands for, as { kind, id }, or null if it is just a message. */
export function readGif(text) {
  for (const [kind, { form }] of Object.entries(KINDS)) {
    const id = form.exec(String(text ?? '').trim())?.[1];
    if (id) return { kind, id };
  }
  return null;
}
/** A chat message as a picture, or null if it is just a message. */
export function gifPicture(text, more = '') {
  const gif = readGif(text);
  return gif && `<img class="gif" src="${KINDS[gif.kind].address(gif.id)}" alt="GIF" referrerpolicy="no-referrer"${more}>`;
}

/** Has our server search. Gives { gifs } with only their codes, or { problem }. */
async function ask(words, from) {
  try {
    return await (await post('/api/gifs', { words, from })).json();
  } catch {
    return { problem: 'That did not work. Try again.' };
  }
}

/** `box` is the element to draw in. `send(text)` sends a chat message. `closed()` is called when it closes. */
export function createGifs(box, { send, closed = () => {} }) {
  box.innerHTML = `
    <div class="tabs">${button('data-kind="tenor"', 'Modern')}${button('data-kind="gif"', 'Old school')}</div>
    <form>
      <input type="text" autocomplete="off" maxlength="50" placeholder="Search GIFs" aria-label="Search GIFs">
      <button type="submit">Find</button>
    </form>
    <p class="small" role="status"></p><div class="found"></div><p class="small from"></p>`;
  const [form, input, status, found, from] = ['form', 'input', '[role=status]', '.found', '.from'].map((s) => box.querySelector(s));
  let kind = 'tenor';
  let asked = null; // what the results are for, or will be
  let gifs = []; //    the messages that send them
  let pick = -1; //    the one the arrow keys are on
  let timer;

  const say = (text) => { status.textContent = text; status.hidden = !text; };
  function mark(i) {
    pick = i;
    [...found.children].forEach((el, n) => el.classList.toggle('on', n === pick));
    if (pick >= 0) found.children[pick].scrollIntoView({ block: 'nearest' });
  }
  function clear() {
    clearTimeout(timer);
    asked = null;
    gifs = [];
    pick = -1;
    found.replaceChildren();
  }
  function show(which) {
    kind = which;
    clear();
    for (const tab of box.querySelectorAll('[data-kind]')) tab.classList.toggle('on', tab.dataset.kind === kind);
    from.textContent = KINDS[kind].from;
    input.focus();
    search();
  }

  async function search() {
    clearTimeout(timer);
    const words = input.value.trim();
    const mine = `${kind} ${words}`;
    if (mine === asked) return;
    clear();
    if (!words && kind === 'gif') return say('Type something, like dancing or pizza.');
    asked = mine;
    say(words ? 'Searching...' : 'Getting what is popular...');
    const answer = await ask(words, kind);
    if (asked !== mine) return; // you typed on, or changed tabs
    if (answer.problem) {
      asked = null;
      return say(answer.problem);
    }
    gifs = answer.gifs.map((id) => `:${kind}:${id}:`).filter(readGif);
    found.innerHTML = gifs.map((text, i) =>
      button(`data-gif="${i}" aria-label="GIF ${i + 1}"`, gifPicture(text, ' loading="lazy"'))).join('');
    found.scrollTop = 0;
    say(gifs.length ? (words ? '' : 'Popular right now') : 'No GIFs found. Try another word.');
  }
  function choose(i) {
    const text = gifs[i];
    if (!text) return;
    close();
    send(text);
  }

  function open() {
    box.hidden = false;
    show(kind);
    input.select();
  }
  function close() {
    if (box.hidden) return;
    clear();
    box.hidden = true;
    closed();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (pick >= 0) choose(pick); else search();
  });
  input.addEventListener('input', () => {
    mark(-1);
    clearTimeout(timer);
    timer = setTimeout(search, WAIT);
  });
  box.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    close();
  });
  input.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 2, ArrowUp: -2, ArrowRight: 1, ArrowLeft: -1 }[e.key]; // two in a row
    if (!step || !gifs.length || (pick < 0 && e.key !== 'ArrowDown')) return; // Left and Right move through your words until you go down
    e.preventDefault();
    if (pick < 0) mark(0);
    else if (pick + step < 0) mark(-1);
    else if (pick + step < gifs.length) mark(pick + step);
  });
  box.addEventListener('click', (e) => {
    const hit = (name) => e.target.closest(`[data-${name}]`)?.dataset[name];
    if (hit('kind')) show(hit('kind'));
    else if (hit('gif')) choose(Number(hit('gif')));
  });

  return { open, close, toggle: () => (box.hidden ? open() : close()) };
}

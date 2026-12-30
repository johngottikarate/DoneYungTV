// GIFs in the Watch Together chat: a search bar, and results to click.
//
// A GIF travels as a normal chat message like ":gif:<its code on GifCities>:". Only the code is
// sent, never a web address, so a message can't make the other TV load something from elsewhere.

const CODE = /^:gif:([A-Z2-7]{32}):$/;
const WAIT = 600; // search this long after the last key

/** The code of the GIF a chat message stands for, or null if it is just a message. */
export const readGif = (text) => CODE.exec(String(text ?? '').trim())?.[1] ?? null;
export const gifImage = (id) => `<img class="gif" src="https://blob.gifcities.org/gifcities/${id}.gif" alt="GIF" referrerpolicy="no-referrer">`;

/** `box` is the element to draw in. `send(text)` sends a chat message. `closed()` is called when it closes. */
export function createGifs(box, { send, closed = () => {} }) {
  box.innerHTML = `<form><input type="text" autocomplete="off" maxlength="60" placeholder="Search GIFs" aria-label="Search GIFs"><button type="submit">Find</button></form>
    <p class="small" role="status"></p><div class="found"></div><p class="small">From GifCities, by the Internet Archive</p>`;
  const [form, input, status, found] = ['form', 'input', '[role=status]', '.found'].map((s) => box.querySelector(s));
  let asked = ''; //  the words the results are for, or will be
  let gifs = [];
  let pick = -1; //   the one the arrow keys are on
  let timer;

  const say = (text) => { status.textContent = text; status.hidden = !text; };
  function mark(i) {
    pick = i;
    [...found.children].forEach((el, n) => el.classList.toggle('on', n === pick));
    if (pick >= 0) found.children[pick].scrollIntoView({ block: 'nearest' });
  }
  async function search() {
    clearTimeout(timer);
    const words = input.value.trim();
    if (words === asked) return;
    asked = words;
    gifs = [];
    pick = -1;
    found.replaceChildren();
    if (!words) return say('Type something, like dancing or pizza.');
    say('Searching...');
    let answer;
    try {
      const res = await fetch('/api/gifs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ words }) });
      answer = await res.json();
    } catch { answer = { problem: 'That did not work. Try again.' }; }
    if (asked !== words) return; // you typed on
    if (answer.problem) { asked = null; return say(answer.problem); }
    gifs = answer.gifs.filter((g) => readGif(`:gif:${g.id}:`));
    found.innerHTML = gifs.map((g, i) => `<button type="button" tabindex="-1" data-gif="${i}" aria-label="GIF ${i + 1}">${gifImage(g.id)}</button>`).join('');
    found.scrollTop = 0;
    say(gifs.length ? '' : 'No GIFs found. Try another word.');
  }
  function choose(i) {
    const gif = gifs[i];
    if (!gif) return;
    close();
    send(`:gif:${gif.id}:`);
  }
  function open() {
    box.hidden = false;
    if (!asked) say('Type something, like dancing or pizza.');
    input.focus();
    input.select();
  }
  function close() {
    if (box.hidden) return;
    clearTimeout(timer);
    box.hidden = true;
    mark(-1);
    closed();
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); if (pick >= 0) choose(pick); else search(); });
  input.addEventListener('input', () => { mark(-1); clearTimeout(timer); timer = setTimeout(search, WAIT); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return close(); }
    const step = { ArrowDown: 2, ArrowUp: -2, ArrowRight: 1, ArrowLeft: -1 }[e.key]; // two in a row
    if (!step || !gifs.length || (pick < 0 && e.key !== 'ArrowDown')) return; // Left and Right move through your words until you go down
    e.preventDefault();
    if (pick < 0) mark(0);
    else if (pick + step < 0) mark(-1);
    else if (pick + step < gifs.length) mark(pick + step);
  });
  found.addEventListener('click', (e) => { const hit = e.target.closest('[data-gif]'); if (hit) choose(Number(hit.dataset.gif)); });

  return { open, close, toggle: () => (box.hidden ? open() : close()) };
}

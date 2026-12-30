// GIFs in the Watch Together chat: a search bar, two tabs, and results to click.
//
//   Modern      Giphy. Needs a free key, which lives in our shared folder and never in this project.
//   Old school  GifCities, GIFs from old GeoCities pages. Needs nothing.
//
// A GIF travels as a normal chat message with only its code in it, like ":giphy:<code>:". It's never
// a web address, so a message can't make the other TV load something from elsewhere.
//
// Giphy's rules, https://developers.giphy.com/docs/api/: the page asks Giphy itself (not our server),
// their GIFs don't share a grid with others, nothing is stored, their addresses are used as they
// come, and "Powered By GIPHY" is shown.

const KINDS = { gif: /^:gif:([A-Z2-7]{32}):$/, giphy: /^:giphy:([A-Za-z0-9]{5,40}):$/ };
const GIPHY = 'https://api.giphy.com/v1/gifs';
const RATING = 'pg-13';
const WAIT = { gif: 600, giphy: 1200 }; // search this long after the last key. Giphy allows 100 an hour.

/** The GIF a chat message stands for, as { kind, id }, or null if it is just a message. */
export function readGif(text) {
  for (const [kind, form] of Object.entries(KINDS)) {
    const id = form.exec(String(text ?? '').trim())?.[1];
    if (id) return { kind, id };
  }
  return null;
}
const image = (src) => `<img class="gif" src="${src.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}" alt="GIF" referrerpolicy="no-referrer">`;
const oldAddress = (id) => `https://blob.gifcities.org/gifcities/${id}.gif`;

/** The addresses in one of Giphy's answers, or null if they aren't Giphy's. */
export function giphyAddresses(gif) {
  const pick = (...names) => names.map((n) => gif?.images?.[n]?.url).find((url) => {
    try { const u = new URL(url); return u.protocol === 'https:' && u.hostname.endsWith('.giphy.com'); } catch { return false; }
  });
  const big = pick('fixed_width', 'downsized', 'original');
  const small = pick('fixed_width_small', 'fixed_width_downsampled', 'fixed_width', 'downsized');
  return readGif(`:giphy:${gif?.id}:`) && big && small ? { id: gif.id, big, small } : null;
}

/**
 * `box` is the element to draw in. `send(text)` sends a chat message. `closed()` is called when it
 * closes, and `changed()` when a GIF in the chat can be shown that couldn't before.
 */
export function createGifs(box, { send, closed = () => {}, changed = () => {}, offline = () => false }) {
  box.innerHTML = `<div class="tabs"><button type="button" tabindex="-1" data-kind="giphy">Modern</button><button type="button" tabindex="-1" data-kind="gif">Old school</button></div>
    <form class="search"><input type="text" autocomplete="off" maxlength="50" placeholder="Search GIFs" aria-label="Search GIFs"><button type="submit">Find</button></form>
    <form class="key" hidden><input type="text" autocomplete="off" maxlength="80" placeholder="Giphy key" aria-label="Giphy key"><button type="submit">Save</button></form>
    <p class="small" role="status"></p><div class="found"></div><p class="small from"></p>`;
  const [form, input, keyForm, keyInput, status, found, from] = ['.search', '.search input', '.key', '.key input', '[role=status]', '.found', '.from'].map((s) => box.querySelector(s));
  let kind = 'giphy';
  let key = null;
  let asked = ''; //  what the results are for, or will be
  let gifs = []; //   { id, small }
  let pick = -1; //   the one the arrow keys are on
  let timer;
  const known = new Map(); // code on Giphy -> its address, '' while asking, or null if it can't be shown

  const HINT = 'Type something, like dancing or pizza.';
  const say = (text) => { status.textContent = text; status.hidden = !text; };
  const ask = (path, body) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
  async function askGiphy(path, more = {}) {
    if (offline()) return { problem: 'GIFs need the internet.' };
    const res = await fetch(`${GIPHY}${path}?${new URLSearchParams({ api_key: key, rating: RATING, ...more })}`, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (res.status === 401 || res.status === 403) return { badKey: true, problem: 'Giphy does not accept this key.' };
    if (res.status === 429) return { problem: 'Giphy allows 100 searches an hour, and they are used up. Try Old school.' };
    if (!res.ok) return { problem: 'Giphy is not working right now. Try Old school.' };
    return res.json();
  }
  async function findKey() {
    try { key = (await ask('/api/gifs/key', {})).key ?? null; } catch { /* keep what we have */ }
    return key;
  }

  function mark(i) {
    pick = i;
    [...found.children].forEach((el, n) => el.classList.toggle('on', n === pick));
    if (pick >= 0) found.children[pick].scrollIntoView({ block: 'nearest' });
  }
  function clear() { clearTimeout(timer); asked = ''; gifs = []; pick = -1; found.replaceChildren(); }
  /** Asks for a Giphy key, with how to get one. */
  function askForKey(problem = '') {
    clear();
    form.hidden = true;
    keyForm.hidden = false;
    say(problem);
    found.innerHTML = `<div class="steps small"><p>Modern GIFs come from Giphy, which needs a free key. One of you gets it, and it works on both TVs.</p>
      <p>1. Make a free account at <a href="https://developers.giphy.com/dashboard/" target="_blank" rel="noreferrer">developers.giphy.com</a>.</p><p>2. Choose Create an API Key, and pick API, not SDK.</p><p>3. Copy the key, paste it above and press Save.</p>
      <p>It is kept in your shared folder, so keep that private.</p></div>`;
    keyInput.focus();
  }
  async function show(which) {
    kind = which;
    clear();
    for (const tab of box.querySelectorAll('[data-kind]')) tab.classList.toggle('on', tab.dataset.kind === kind);
    from.textContent = kind === 'giphy' ? 'Powered By GIPHY' : 'From GifCities, by the Internet Archive';
    form.hidden = false;
    keyForm.hidden = true;
    input.focus();
    if (kind === 'giphy' && !key && !await findKey()) { if (kind === 'giphy' && !box.hidden) askForKey(); return; }
    if (input.value.trim()) search(); else say(HINT);
  }

  async function search() {
    clearTimeout(timer);
    const words = input.value.trim();
    const mine = `${kind} ${words}`;
    if (words && mine === asked) return;
    clear();
    if (!words) return say(HINT);
    asked = mine;
    say('Searching...');
    let answer;
    try {
      if (kind === 'giphy') {
        answer = await askGiphy('/search', { q: words, limit: '24' });
        if (answer.data) answer = { gifs: answer.data.map(giphyAddresses).filter(Boolean) };
      } else {
        answer = await ask('/api/gifs', { words });
        if (answer.gifs) answer = { gifs: answer.gifs.filter((g) => readGif(`:gif:${g.id}:`)).map(({ id }) => ({ id, small: oldAddress(id) })) };
      }
    } catch { answer = { problem: 'That did not work. Try again.' }; }
    if (asked !== mine) return; // you typed on, or changed tabs
    if (answer.badKey) return askForKey(answer.problem);
    if (answer.problem) { asked = ''; return say(answer.problem); }
    gifs = answer.gifs;
    found.innerHTML = gifs.map((g, i) => `<button type="button" tabindex="-1" data-gif="${i}" aria-label="GIF ${i + 1}">${image(g.small)}</button>`).join('');
    found.scrollTop = 0;
    say(gifs.length ? '' : 'No GIFs found. Try another word.');
  }
  function choose(i) {
    const gif = gifs[i];
    if (!gif) return;
    if (gif.big) known.set(gif.id, gif.big);
    const text = `:${kind}:${gif.id}:`;
    close();
    send(text);
  }

  function open() { box.hidden = false; show(kind); input.select(); }
  function close() {
    if (box.hidden) return;
    clearTimeout(timer);
    box.hidden = true;
    mark(-1);
    closed();
  }

  async function look(id) {
    known.set(id, '');
    let address = null;
    try { if (key || await findKey()) address = giphyAddresses((await askGiphy(`/${id}`)).data)?.big ?? null; } catch { /* shown as text */ }
    known.set(id, address);
    changed();
  }
  /** How a chat message looks if it is a GIF, or null if it's just a message. */
  function picture(text) {
    const gif = readGif(text);
    if (!gif) return null;
    if (gif.kind === 'gif') return image(oldAddress(gif.id));
    if (!known.has(gif.id)) look(gif.id);
    const address = known.get(gif.id);
    return address ? image(address) : `<span class="small">${address === '' ? 'Loading a GIF...' : 'sent a GIF that can\'t be shown here. Open GIF, Modern to check the Giphy key.'}</span>`;
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); if (pick >= 0) choose(pick); else search(); });
  keyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    let answer;
    try { answer = await ask('/api/gifs/key', { key: keyInput.value }); } catch { answer = { problem: 'That did not work. Try again.' }; }
    if (!answer.key) return say(answer.problem);
    key = answer.key;
    keyInput.value = '';
    for (const [id, address] of known) if (address === null) known.delete(id); // these may work now
    changed();
    show('giphy');
  });
  input.addEventListener('input', () => { mark(-1); clearTimeout(timer); timer = setTimeout(search, WAIT[kind]); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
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

  return { open, close, picture, toggle: () => (box.hidden ? open() : close()) };
}

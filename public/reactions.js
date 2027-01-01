// Quick reactions while watching together. R opens the row, Left and Right pick, and R or Enter
// sends, so R twice sends the one you used last.
//
// A reaction travels as a normal chat message like ":laugh:", so it needs nothing special to
// get across, directly or through the shared folder.

import { button } from './html.js';
import { chatScreen } from './open-screen.js';

const LINES = 'fill="none" stroke="#3a2500" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';
const HEAD = '<circle cx="12" cy="12" r="10" fill="#ffd23f" stroke="#a86a00" stroke-width="1"/>';
const face = (inside) => `<svg viewBox="0 0 24 24" ${LINES} aria-hidden="true">${HEAD}${inside}</svg>`;
export const REACTIONS = [
  { id: 'laugh', label: 'Ha ha', icon: face('<path d="M6.3 9.6l2-1.6 2 1.6M13.7 9.6l2-1.6 2 1.6"/><path d="M6.5 13h11c-.4 3.2-2.7 5-5.5 5s-5.1-1.8-5.5-5z" fill="#7a1f12"/>') },
  { id: 'wow', label: 'Wow', icon: face('<path d="M8.2 8.4v1.4M15.8 8.4v1.4"/><ellipse cx="12" cy="15.4" rx="2.4" ry="3" fill="#7a1f12"/>') },
  { id: 'love', label: 'Love it', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 16 2 12.6 2 8.6 2 5.5 4.3 3.3 7.2 3.3c2 0 3.8 1.1 4.8 2.9 1-1.8 2.8-2.9 4.8-2.9 2.9 0 5.2 2.2 5.2 5.3 0 4-3 7.4-10 12.4z" fill="#e2483d" stroke="#7a1f12"/></svg>' },
  { id: 'sad', label: 'Aww', icon: face('<path d="M8.2 9v1.2M15.8 9v1.2M8 17.2c1.9-2.4 6.1-2.4 8 0"/><path d="M16.6 12.4c1.3 1.7 1.3 3 0 3s-1.3-1.3 0-3z" fill="#5aa9ff" stroke="#1c5fa8" stroke-width=".7"/>') },
  { id: 'boo', label: 'Boo', icon: face('<path d="M6.5 7.6l3.3 1.7M17.5 7.6l-3.3 1.7M8.4 11v.6M15.6 11v.6M8 17c2.2-1.9 5.8-1.9 8 0"/>') },
];

/** The reaction a chat message stands for, or null if it is just a message. */
export const readReaction = (text) => REACTIONS.find((r) => `:${r.id}:` === String(text ?? '').trim()) ?? null;

const OPEN_FOR = 5000;
const SHOW_FOR = 3500;

/**
 * `tv` is the #tv element. `send(text)` sends a chat message. `ready()` says if there is anyone to
 * send one to. Everything is drawn in one bar at the bottom; see reactions.css for how it stays
 * off YouTube's player.
 */
export function createReactions(tv, { send, ready = () => true }) {
  const bar = document.createElement('div');
  bar.id = 'reactions';
  bar.hidden = true;
  tv.append(bar);
  let pick = 0;
  let open = false;
  let held = false; //  R is being held down: that's one press, not many
  let missed = null; // someone's reaction that came in while you were picking yours
  let timer;
  addEventListener('keydown', (e) => { held = e.repeat; }, true);

  const hideIn = (ms) => { clearTimeout(timer); timer = setTimeout(close, ms); };
  function close() {
    open = false;
    bar.hidden = true;
    bar.replaceChildren();
    clearTimeout(timer);
    if (!missed) return;
    const [name, reaction] = missed;
    missed = null;
    show(name, reaction);
  }
  function draw() {
    bar.className = 'pick';
    const choices = REACTIONS.map(({ label, icon }, i) =>
      button(`data-react="${i}" title="${label}" class="${i === pick ? 'on' : ''}"`, icon));
    bar.innerHTML = `${choices.join('')}<b>${REACTIONS[pick].label}</b>`;
    bar.hidden = false;
    hideIn(OPEN_FOR);
  }
  /** Shows who reacted. If you're just picking one yourself, it waits until you're done. */
  function show(name, reaction) {
    if (open) { missed = [name, reaction]; return; }
    bar.className = 'shown';
    bar.innerHTML = `<i>${reaction.icon}</i><span></span><b>${reaction.label}</b>`;
    bar.querySelector('span').textContent = name; // a name comes from another PC: never as HTML
    bar.hidden = false;
    hideIn(SHOW_FOR);
  }
  function choose(i) {
    pick = i;
    if (!ready()) return close();
    open = false;
    send(`:${REACTIONS[i].id}:`);
    show('You', REACTIONS[i]);
  }

  // Kept away from the TV's own click handling, which would open the guide.
  bar.addEventListener('click', (e) => {
    e.stopPropagation();
    const picked = e.target.closest('[data-react]')?.dataset.react;
    if (picked) choose(Number(picked));
  });

  return {
    close,
    /** Takes a key the way press() in app.js names them. True if it was for us. */
    press(key) {
      if (open && tv.dataset.screen !== chatScreen) close(); // a click took us to a menu
      if (key === 'react') {
        if (held) return true;
        if (open) choose(pick);
        else if (tv.dataset.screen === chatScreen && ready()) {
          open = true;
          draw();
        }
        return true;
      }
      if (!open) return false;
      const side = { left: -1, right: 1 }[key];
      if (side) {
        pick = (pick + side + REACTIONS.length) % REACTIONS.length;
        draw();
        return true;
      }
      if (key === 'select') {
        choose(pick);
        return true;
      }
      close(); // any other key does what it always does
      return key === 'exit';
    },
    /** Give it every message that comes in. True if it was a reaction, so it needs no line in the chat. */
    incoming({ name, text }) {
      const reaction = readReaction(text);
      if (reaction) show(name, reaction);
      return Boolean(reaction);
    },
  };
}

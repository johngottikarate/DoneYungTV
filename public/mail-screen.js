// The Mail screen: the letters on the left, and the one you're on next to it. It only draws and handles keys.
// Which letters there are is up to mailbox.js.

import { button, esc } from './html.js';
import { icons } from './icons.js';
import { topOf } from './ondemand.js';
import { paint } from './page.js';
import { clock, now, weekday } from './time.js';

const ROWS = 5; // as many as fit between the picture and the buttons
const STEP = 0.25; // how much of the letter one press of an arrow key moves

const TAGS = { heading: 'h2', item: 'li', text: 'p' };
const drawLine = ({ kind, text }) => `<${TAGS[kind]}>${esc(text)}</${TAGS[kind]}>`;

/** `row()` is the guide's row of buttons, and `back()` leaves this screen. */
export function createMailScreen(el, { mailbox, row, back }) {
  el.innerHTML = `
    <div class="status"></div>
    <div class="letters" role="menu" aria-label="Letters"></div>
    <article class="panel letter"></article>
    <div class="mode"></div>
    <div class="icons"></div>`;
  const [status, list, page, mode, buttons] =
    ['.status', '.letters', '.letter', '.mode', '.icons'].map((name) => el.querySelector(name));
  let at = 0; //          the letter you're on
  let reading = false; // the arrow keys move the letter, not the list
  let shown = null; //    the id of the letter on the right

  function drawRow(letter, on) {
    const look = [on && (reading ? 'here' : 'on'), mailbox.isNew(letter) && 'new'].filter(Boolean).join(' ');
    return button(
      `class="cell goes-on ${look}" data-letter="${mailbox.letters.indexOf(letter)}"`,
      `${icons[mailbox.isNew(letter) ? 'mail' : 'mailRead']}<div><span>${esc(letter.subject)}</span><em>${esc(letter.date)}</em></div>`,
    );
  }
  function drawLetter(letter) {
    paint(page, letter ? `
      <header><b>${esc(letter.subject)}</b><span>${esc(letter.date)}</span></header>
      <div class="text" tabindex="-1">${letter.lines.map(drawLine).join('')}</div>`
      : '<p class="none">No mail yet.</p>');
    shown = letter?.id;
  }
  const text = () => page.querySelector('.text');
  const fits = () => !text() || text().scrollHeight <= text().clientHeight + 1;

  function draw() {
    const { letters } = mailbox;
    at = Math.max(0, Math.min(at, letters.length - 1));
    const letter = letters[at];
    if (letter?.id !== shown || !letter) drawLetter(letter);
    if (fits()) reading = false;
    const top = topOf(at, letters.length, ROWS);
    paint(list, letters.slice(top, top + ROWS).map((one) => drawRow(one, one === letter)).join(''));
    const count = mailbox.count();
    paint(status, `
      <span class="list-name">Mail</span><span class="date">${weekday(now())}</span><span class="clock">${clock(now())}</span>
      <span class="station">What's new on your TV</span><span class="slot">${count ? `${count} new` : ''}</span>`);
    if (reading) paint(mode, 'Up and down: read on. Left: back to the letters');
    else paint(mode, `Up and down: pick a letter.${fits() ? '' : ' Right: read on.'}`);
    paint(buttons, row());
  }
  /** What's on the screen counts as read. */
  function pick(i) {
    at = Math.max(0, Math.min(i, mailbox.letters.length - 1));
    reading = false;
    draw();
    if (mailbox.letters[at]) mailbox.open(mailbox.letters[at]);
    draw();
  }
  const scroll = (pages) => text()?.scrollBy({ top: pages * text().clientHeight });

  return {
    draw,
    /** Starts at the oldest letter you haven't read, so you read them in order. */
    open() {
      shown = null;
      pick(Math.max(0, mailbox.letters.findLastIndex(mailbox.isNew)));
    },
    press(key) {
      const step = { up: -1, down: 1 }[key];
      const page = { 'page-up': -0.9, 'page-down': 0.9 }[key];
      if (page) return scroll(page);
      if (step) return reading ? scroll(step * STEP) : pick(at + step);
      if (key === 'exit' || (key === 'left' && !reading)) return back();
      if (key === 'left') reading = false;
      if (key === 'right' || key === 'select') reading = true; // draw() turns it off if there's nothing more to read
      draw();
    },
    click(target) {
      const letter = target.closest('[data-letter]');
      if (letter) pick(Number(letter.dataset.letter));
    },
    /** Over the letter, the browser scrolls by itself. */
    wheel(step, target) { if (target.closest('.letters')) pick(at + step); },
  };
}

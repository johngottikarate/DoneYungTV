// Where you rate and review a show, or write something about yourself. It opens in the place of the
// list on the profile screen (profile-screen.js), and takes the keys until it closes.

import { button, esc } from './html.js';
import { MAX_ABOUT, MAX_REVIEW, hasWatched, isFavorite, reviewOf } from './profiles.js';

/** Five stars, with `n` halves lit. */
export function starsOf(n) {
  const five = '★★★★★';
  return `<span class="stars" role="img" aria-label="${n / 2} out of 5 stars"><b style="width:${n * 10}%">${five}</b>${five}</span>`;
}

/**
 * `el` is the profile screen, `mine` your own profile (createProfile). `draw()` draws the screen again,
 * `changed()` is called when your profile changed, and `reviewed()` when a review was saved.
 */
export function createProfileEditor(el, { mine, draw, changed, reviewed, toast }) {
  let edit = null; // { what: 'review' or 'about', show, stars, text, field }

  const box = () => el.querySelector('textarea');

  function review(show) {
    const before = reviewOf(mine.get(), show);
    edit = { what: 'review', show, stars: before?.stars ?? 0, text: before?.text ?? '', field: 0 };
  }
  function writeAbout() {
    edit = { what: 'about', text: mine.get().about, field: 0 };
  }
  function finish() {
    edit = null;
    draw();
  }

  // ---- what's in it, from top to bottom: the stars, the text box, and buttons as [label, what it does] ----

  function fields() {
    if (edit.what === 'about') return [['text'], ['Save', saveAbout], ['Cancel', finish]];
    const { show } = edit;
    const profile = mine.get();
    return [
      ['stars'],
      ['text'],
      ['Save', saveReview],
      [isFavorite(profile, show) ? 'Take off my favorites' : 'Add to my favorites', toggleFavorite],
      reviewOf(profile, show) && ['Delete my review', deleteReview],
      hasWatched(profile, show) && ['Take off my watched list', takeOffWatched],
      ['Cancel', finish],
    ].filter(Boolean);
  }
  function saveAbout() {
    mine.describe(edit.text);
    changed();
    finish();
  }
  function saveReview() {
    if (!edit.stars) {
      edit.field = 0;
      draw();
      return toast('Pick the stars first');
    }
    mine.rate(edit.show, edit.stars, edit.text);
    changed();
    reviewed();
    finish();
  }
  function toggleFavorite() {
    mine.favorite(edit.show);
    changed();
    draw();
  }
  function deleteReview() {
    mine.unrate(edit.show);
    changed();
    finish();
  }
  function takeOffWatched() {
    mine.unwatch(edit.show);
    changed();
    finish();
  }

  // ---- drawing ----

  function drawStars(i, on) {
    const label = edit.stars ? `${edit.stars / 2} out of 5` : 'Left and Right, or click';
    return `<div class="rate ${on}" data-field="${i}">${starsOf(edit.stars)}<small>${label}</small></div>`;
  }
  function drawText(i, on) {
    const [max, label, hint] = edit.what === 'about'
      ? [MAX_ABOUT, 'About me', 'Say something about yourself']
      : [MAX_REVIEW, 'Review', 'Write a review, if you like'];
    return `<textarea class="${on}" data-field="${i}" maxlength="${max}" tabindex="-1"
      aria-label="${label}" placeholder="${hint}">${esc(edit.text)}</textarea>`;
  }
  function html() {
    const all = fields().map(([what], i) => {
      const on = i === edit.field ? 'on' : '';
      if (what === 'stars') return drawStars(i, on);
      if (what === 'text') return drawText(i, on);
      return button(`class="cell ${on}" data-field="${i}"`, `<span>${what}</span>`);
    });
    return `<h2>${edit.what === 'about' ? 'About me' : esc(edit.show)}</h2>${all.join('')}`;
  }

  // ---- keys and clicks ----

  function setStars(n) {
    edit.stars = Math.max(1, Math.min(n, 10));
    edit.field = 0;
    draw();
  }
  /** Presses a button, or starts typing in the text box. */
  function enter(i) {
    edit.field = i;
    const [what, act] = fields()[i];
    if (act) return act();
    draw();
    if (what !== 'text') return;
    box().focus();
    box().selectionStart = box().value.length;
  }

  /** Takes a button of the remote. False if it isn't for here. */
  function press(key) {
    const step = { up: -1, down: 1 }[key];
    const side = { left: -1, right: 1 }[key];
    const onStars = edit.what === 'review' && edit.field === 0;
    if (step) {
      const count = fields().length;
      edit.field = (edit.field + step + count) % count;
      draw();
    } else if (key === 'select') enter(onStars ? 1 : edit.field);
    else if (key === 'exit') finish();
    else if (onStars && side) setStars(edit.stars + side);
    else if (edit.what === 'review' && /^[1-5]$/.test(key)) setStars(Number(key) * 2);
    else return Boolean(side) || /^\d$/.test(key); // nothing to do, but not for the rest of the TV either
    return true;
  }
  function click(e) {
    const stars = e.target.closest('.rate .stars')?.getBoundingClientRect();
    if (stars) return setStars(Math.ceil(((e.clientX - stars.left) / stars.width) * 10));
    const field = e.target.closest('[data-field]')?.dataset.field;
    if (field && e.target !== box()) enter(Number(field));
  }

  el.addEventListener('focusin', (e) => { if (e.target === box()) edit.field = Number(e.target.dataset.field); });
  el.addEventListener('input', (e) => { if (e.target === box()) edit.text = e.target.value; });
  el.addEventListener('keydown', (e) => {
    if (e.target !== box()) return;
    e.stopPropagation(); // typing, not using the remote
    if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) {
      e.preventDefault();
      box().blur();
      if (e.key === 'Enter') edit.field++; // on to Save
      draw();
    }
  });

  return {
    get on() { return Boolean(edit); },
    review,
    writeAbout,
    /** Closes it without saving. The screen isn't drawn again. */
    close() { edit = null; },
    html,
    press,
    click,
  };
}

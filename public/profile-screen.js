// The profile screen: you and your friends on the left, and on the right what they watched and
// what they thought of it. Also where you rate something. The data is in profiles.js.

import { howLong } from './friends.js';
import { pictureOf, shrink } from './pictures.js';
import { BANNER, MAX_ABOUT, MAX_REVIEW, isFavorite, reviewOf } from './profiles.js';

const PEOPLE = 6; // rows on the left
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Five stars, with `n` halves lit. */
export const starsOf = (n) => `<span class="stars" role="img" aria-label="${n / 2} out of 5 stars"><b style="width:${n * 10}%">★★★★★</b>★★★★★</span>`;

/**
 * `mine` is your own profile (createProfile), `copyOf(id)` a friend's, `me()` your { name, picture }.
 * `showing()` is the name of the show that's on, or null.
 * `icons()` is the guide's row of buttons at the bottom.
 * `friends()` gives [{ id, name, picture, since, watching }], `changed()` is called when yours changed.
 */
export function createProfileScreen(el, { mine, copyOf, me, friends, showing, icons, changed, pickPicture, close, toast }) {
  let who = 'me';
  let tab = 'watched';
  let row = -1; //    the row on the right; -1 is the list of people on the left
  let edit = null; // { what: 'review' or 'about', show, stars, text, field }
  let sure = false; // clearing the list asks once more

  const people = () => [{ id: 'me', ...me() }, ...friends()];
  const person = () => people().find((p) => p.id === who) ?? people()[0];
  const profile = () => (who === 'me' ? mine.get() : copyOf(who));
  const tabs = () => (who === 'me' ? ['favorites', 'watched', 'reviews', 'edit'] : ['favorites', 'watched', 'reviews']);
  const ago = (at) => `${howLong(at)} ago`;

  const file = document.createElement('input');
  Object.assign(file, { type: 'file', accept: 'image/*', hidden: true });
  el.after(file);
  file.addEventListener('change', async () => {
    const [photo] = file.files;
    file.value = ''; // so the same one can be picked again
    if (!photo) return;
    try { mine.decorate(await shrink(photo, BANNER.width, BANNER.height, BANNER.max)); } catch { return toast('That file did not work. Try a JPG or PNG', 4000); }
    changed();
    draw();
  });

  // ---- the rows on the right: [html, what Enter does] ----

  function rows() {
    const p = profile();
    if (!p) return [];
    const show = who === 'me' && showing();
    if (tab === 'favorites') return [...(show && !isFavorite(p, show) ? [[`<span>Add what's on</span><small>${esc(show)}</small>`, () => { mine.favorite(show); changed(); }]] : []), ...p.favorites.map((f) => {
      const r = reviewOf(p, f.show);
      return [`<span>${esc(f.show)}</span>${r ? starsOf(r.stars) : who === 'me' ? '<em>Rate it</em>' : ''}<small>Favorite for ${howLong(f.at)}</small>`, () => review(f.show)];
    })];
    if (tab === 'watched') return p.watched.map((w) => {
      const r = reviewOf(p, w.show);
      const facts = [[w.part, w.title].filter(Boolean).join(' '), w.station, ago(w.at), w.times > 1 && `${w.times} times`].filter(Boolean).join(' - ');
      return [`<span>${esc(w.show)}</span>${r ? starsOf(r.stars) : who === 'me' ? '<em>Rate it</em>' : ''}<small>${esc(facts)}</small>`, () => review(w.show)];
    });
    if (tab === 'reviews') return [...(show ? [[`<span>${reviewOf(p, show) ? 'Change your review of' : 'Rate and review'} what's on</span><small>${esc(show)}</small>`, () => review(show)]] : []), ...p.reviews.map((r) => [`<span>${esc(r.show)}</span>${starsOf(r.stars)}<small>${ago(r.at)}</small>${r.text ? `<q>${esc(r.text)}</q>` : ''}`, () => review(r.show)])];
    return [
      [`<span>About me</span><small>${esc(p.about || 'Nothing yet')}</small>`, () => { edit = { what: 'about', text: p.about, field: 0 }; }],
      ['<span>Profile picture</span><small>Xbox 360, PS3, or your own photo</small>', pickPicture],
      [`<span>Banner</span><small>${p.banner ? 'Choose another picture from this PC' : 'A picture from this PC, behind your name'}</small>`, () => file.click()],
      ...(p.banner ? [['<span>Remove banner</span>', () => { mine.decorate(''); changed(); }]] : []),
      [`<span>Friends see what I watched</span><em>${p.hidden ? 'Off' : 'On'}</em><small>${p.hidden ? 'Only you see the list. Reviews still show.' : 'The list of what you watched is on your profile.'}</small>`, () => { mine.share(p.hidden); changed(); }],
      [`<span>${sure ? 'Clear it? Press again' : 'Clear what I watched'}</span><small>Empties the list, also for your friends. Your reviews stay.</small>`, clear],
    ];
  }
  function clear() { if (sure) { mine.clear(); changed(); } sure = !sure; }
  function empty() {
    const p = profile();
    if (!p) return `Nothing from ${esc(person().name)} yet. It comes in once both TVs are on and have this version.`;
    if (tab === 'favorites') return who === 'me' ? 'No favorites yet. Press H while a show is on.' : 'No favorites yet.';
    if (tab === 'reviews') return who === 'me' ? 'No reviews yet. Pick something you watched, or press Y while something is on.' : 'No reviews yet.';
    if (p.hidden && who !== 'me') return `${esc(person().name)} keeps this list to themselves.`;
    return who === 'me' ? 'Nothing yet. Something goes on the list after 5 minutes of watching it. Press Y to rate what is on now.' : 'Nothing yet.';
  }

  // ---- rating, and writing about yourself ----

  /** Opens the stars and the text box for a show or movie. */
  function review(show) {
    const before = reviewOf(mine.get(), show);
    edit = { what: 'review', show, stars: before?.stars ?? 0, text: before?.text ?? '', field: 0 };
  }
  const box = () => el.querySelector('textarea');
  function finish() { edit = null; draw(); }
  function fields() {
    if (edit.what === 'about') return [['text'], ['Save', () => { mine.describe(edit.text); changed(); finish(); }], ['Cancel', finish]];
    const { show } = edit;
    const p = mine.get();
    return [['stars'], ['text'],
      ['Save', () => {
        if (!edit.stars) { edit.field = 0; draw(); return toast('Pick the stars first'); }
        mine.rate(show, edit.stars, edit.text);
        changed();
        [who, tab] = ['me', 'reviews'];
        row = rows().length - mine.get().reviews.length; // the newest review is on top, right below the row to rate what's on
        finish();
      }],
      [isFavorite(p, show) ? 'Take off my favorites' : 'Add to my favorites', () => { mine.favorite(show); changed(); draw(); }],
      reviewOf(p, show) && ['Delete my review', () => { mine.unrate(show); changed(); finish(); }],
      p.watched.some((w) => w.show.trim().toLowerCase() === show.trim().toLowerCase()) && ['Take off my watched list', () => { mine.unwatch(show); changed(); finish(); }],
      ['Cancel', finish]].filter(Boolean);
  }
  function editor() {
    const max = edit.what === 'about' ? MAX_ABOUT : MAX_REVIEW;
    const all = fields().map(([what, act], i) => {
      const on = i === edit.field ? 'on' : '';
      if (what === 'stars') return `<div class="rate ${on}" data-field="${i}">${starsOf(edit.stars)}<small>${edit.stars ? `${edit.stars / 2} out of 5` : 'Left and Right, or click'}</small></div>`;
      if (what === 'text') return `<textarea class="${on}" data-field="${i}" maxlength="${max}" tabindex="-1" aria-label="${edit.what === 'about' ? 'About me' : 'Review'}" placeholder="${edit.what === 'about' ? 'Say something about yourself' : 'Write a review, if you like'}">${esc(edit.text)}</textarea>`;
      return act ? `<button type="button" tabindex="-1" class="cell ${on}" data-field="${i}"><span>${what}</span></button>` : '';
    });
    return `<h2>${edit.what === 'about' ? 'About me' : esc(edit.show)}</h2>${all.join('')}`;
  }
  function setStars(n) { edit.stars = Math.max(1, Math.min(n, 10)); edit.field = 0; draw(); }
  function enter(i) {
    edit.field = i;
    const [what, act] = fields()[i];
    if (act) return act();
    draw();
    if (what === 'text') { box().focus(); box().selectionStart = box().value.length; }
  }

  // ---- drawing ----

  function draw() {
    const all = people();
    const p = person();
    if (p.id !== who) { who = 'me'; row = -1; } // not a friend any more
    if (!tabs().includes(tab)) tab = 'favorites';
    const at = all.findIndex((x) => x.id === who);
    const top = Math.max(0, Math.min(at - 3, all.length - PEOPLE));
    const list = edit ? [] : rows();
    row = Math.min(row, list.length - 1);
    const data = profile();
    const names = { favorites: 'Favorites', watched: 'Watched', reviews: `Reviews${data?.reviews.length ? ` (${data.reviews.length})` : ''}`, edit: 'Edit' };
    const facts = p.watching ? `Watching ${p.watching.channel} ${p.watching.station}` : who === 'me' ? 'This is you' : 'TV is off';
    const html = `
      <header class="${data?.banner ? 'has-banner' : ''}">${data?.banner ? `<img class="banner" src="${esc(data.banner)}" alt="" draggable="false">` : ''}${pictureOf(p.picture, p.name)}<div><h1>${esc(p.name)}</h1><small>${esc(facts)}${p.since ? ` - Friends for ${howLong(p.since)}` : ''}</small><p>${esc(data?.about)}</p></div></header>
      <ol>${all.slice(top, top + PEOPLE).map((x) => `<li><button type="button" tabindex="-1" class="cell ${x.id === who ? 'on' : ''}" data-who="${esc(x.id)}">${pictureOf(x.picture, x.name)}<span>${x.id === 'me' ? 'You' : esc(x.name)}</span></button></li>`).join('')}</ol>
      <div class="panel">${edit ? `<div class="editor">${editor()}</div>` : `<nav>${tabs().map((t) => `<button type="button" tabindex="-1" data-tab="${t}" class="${t === tab ? 'on' : ''}">${names[t]}</button>`).join('')}</nav>
        <div class="list">${list.map(([inside], i) => `<button type="button" tabindex="-1" class="item ${i === row ? 'on' : ''}" data-row="${i}">${inside}</button>`).join('') || `<p>${empty()}</p>`}</div>`}</div>
      <div class="icons">${icons()}</div>`;
    if (el.painted === html) return;
    const scroll = el.querySelector('.list')?.scrollTop ?? 0;
    el.innerHTML = html;
    el.painted = html;
    const now = el.querySelector('.list');
    if (now) { now.scrollTop = scroll; now.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }
  }
  function goTo(where, which) { who = where; [tab, row, sure] = [which ?? (profile()?.favorites.length ? 'favorites' : 'watched'), -1, false]; draw(); }
  function setTab(to) { [tab, sure] = [to, false]; row = rows().length ? 0 : -1; el.painted = null; draw(); const list = el.querySelector('.list'); if (list) list.scrollTop = 0; }
  function use(i) { row = i; const act = rows()[i]?.[1]; if (act !== clear) sure = false; act?.(); draw(); }

  /** Takes a button of the remote. False if it isn't for this screen. */
  function press(key) {
    if (edit) {
      const n = fields().length;
      const stars = edit.what === 'review' && edit.field === 0;
      if (key === 'up' || key === 'down') edit.field = (edit.field + (key === 'down' ? 1 : -1) + n) % n;
      else if (stars && (key === 'left' || key === 'right')) return setStars(edit.stars + (key === 'right' ? 1 : -1)), true;
      else if (edit.what === 'review' && /^[1-5]$/.test(key)) return setStars(Number(key) * 2), true;
      else if (key === 'select') return enter(stars ? 1 : edit.field), true;
      else if (key === 'exit') edit = null;
      else return ['left', 'right'].includes(key) || /^\d$/.test(key);
      draw();
      return true;
    }
    const step = { up: -1, down: 1, 'page-up': -5, 'page-down': 5 }[key];
    const list = rows();
    if (key === 'exit') { if (row < 0) close(); else { row = -1; draw(); } return true; }
    if (row < 0) {
      const all = people();
      if (step) { goTo(all[(all.findIndex((x) => x.id === who) + Math.sign(step) + all.length) % all.length].id); return true; }
      if (key === 'select' || key === 'right') { if (list.length) { row = 0; draw(); } else if (key === 'right') setTab(tabs()[(tabs().indexOf(tab) + 1) % tabs().length]); return true; }
      return key === 'left' || /^\d$/.test(key);
    }
    if (step) { row = Math.max(0, Math.min(row + step, list.length - 1)); sure = false; draw(); return true; }
    if (key === 'left' || key === 'right') {
      const to = tabs()[tabs().indexOf(tab) + (key === 'right' ? 1 : -1)];
      if (to) setTab(to); else if (key === 'left') { row = -1; draw(); }
      return true;
    }
    if (key === 'select') { use(row); return true; }
    return /^\d$/.test(key);
  }

  el.addEventListener('click', (e) => {
    const hit = (name) => e.target.closest(`[data-${name}]`)?.getAttribute(`data-${name}`);
    if (hit('who')) { edit = null; return goTo(hit('who')); }
    if (hit('tab')) return setTab(hit('tab'));
    if (hit('row')) return use(Number(hit('row')));
    const stars = e.target.closest('.rate .stars')?.getBoundingClientRect();
    if (stars) return setStars(Math.ceil(((e.clientX - stars.left) / stars.width) * 10));
    if (hit('field') && e.target !== box()) enter(Number(hit('field')));
  });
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
  el.addEventListener('error', (e) => { if (e.target.matches?.('.face img')) e.target.remove(); }, true); // the letter behind it shows

  return {
    press,
    review(show) { review(show); draw(); },
    /** Shows someone, or you. Without an id it stays where it was, so a half-written review isn't lost. */
    open(id, which) { if (id) edit = null; if (id || !edit) goTo(id ?? 'me', which); else draw(); },
    /** For news from others, and the times. Leaves you alone while you write. */
    refresh() { if (!edit) draw(); },
  };
}

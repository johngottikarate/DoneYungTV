// The profile screen: you and your friends on the left, and on the right what they watched and
// what they thought of it. The data is in profiles.js, and rating something in profile-editor.js.

import { NAME } from './brand.js';
import { usingNow } from './friend-words.js';
import { howLong } from './friends.js';
import { button, esc } from './html.js';
import { pictureOf, shrink } from './pictures.js';
import { createProfileEditor, starsOf } from './profile-editor.js';
import { BANNER, isFavorite, reviewOf } from './profiles.js';

const PEOPLE = 6; // rows on the left

const ago = (at) => `${howLong(at)} ago`;

/**
 * `mine` is your own profile (createProfile), `copyOf(id)` a friend's, `me()` your { name, picture }.
 * `showing()` is the name of the show that's on, or null.
 * `icons()` is the guide's row of buttons at the bottom.
 * `friends()` gives [{ id, name, picture, since, on, watching }], `changed()` is called when yours changed.
 * Without `ratings` there are no stars and reviews in it: in the main menu, where Chris wants them only on the TV.
 * `card(person)` is for the main menu too: what a friend is using right now, above their lists.
 */
export function createProfileScreen(el, {
  mine, copyOf, me, friends, showing, icons, changed, pickPicture, close, toast, ratings = true, card,
}) {
  let who = 'me';
  let tab = 'watched';
  let row = -1; //    the row on the right; -1 is the list of people on the left
  let sure = false; // clearing the list asks once more
  const editor = createProfileEditor(el, { mine, draw, changed, reviewed: showNewReview, toast });

  const people = () => [{ id: 'me', ...me() }, ...friends()];
  const person = () => people().find((p) => p.id === who) ?? people()[0];
  const profile = () => (who === 'me' ? mine.get() : copyOf(who));
  const tabs = () => ['favorites', 'watched', ratings && 'reviews', who === 'me' && 'edit'].filter(Boolean);
  /** What Enter does on a show. */
  const review = (show) => { if (ratings) editor.review(show); };

  // ---- the banner behind your name ----

  const bannerFile = document.createElement('input');
  Object.assign(bannerFile, { type: 'file', accept: 'image/*', hidden: true });
  el.after(bannerFile);
  bannerFile.addEventListener('change', async () => {
    const [photo] = bannerFile.files;
    bannerFile.value = ''; // so the same one can be picked again
    if (!photo) return;
    try {
      mine.decorate(await shrink(photo, BANNER.width, BANNER.height, BANNER.max));
    } catch {
      return toast('That file did not work. Try a JPG or PNG', 4000);
    }
    changed();
    draw();
  });

  // ---- the rows on the right: [html, what Enter does] ----

  function rows() {
    const data = profile();
    if (!data) return [];
    if (tab === 'favorites') return favoriteRows(data);
    if (tab === 'watched') return data.watched.map((item) => watchedRow(data, item));
    if (tab === 'reviews') return reviewRows(data);
    return editRows(data);
  }
  /** What's on right now, on your own profile only. */
  const onNow = () => who === 'me' && showing();
  function ratingOf(data, show) {
    if (!ratings) return '';
    const review = reviewOf(data, show);
    if (review) return starsOf(review.stars);
    return who === 'me' ? '<em>Rate it</em>' : '';
  }

  function favoriteRows(data) {
    const all = data.favorites.map(({ show, at }) => [
      `<span>${esc(show)}</span>${ratingOf(data, show)}<small>Favorite for ${howLong(at)}</small>`,
      () => review(show),
    ]);
    const show = onNow();
    if (show && !isFavorite(data, show)) {
      all.unshift([`<span>Add what's on</span><small>${esc(show)}</small>`, () => { mine.favorite(show); changed(); }]);
    }
    return all;
  }

  function watchedRow(data, { show, title, part, station, at, times }) {
    const episode = [part, title].filter(Boolean).join(' ');
    const facts = [episode, station, ago(at), times > 1 && `${times} times`].filter(Boolean).join(' - ');
    return [
      `<span>${esc(show)}</span>${ratingOf(data, show)}<small>${esc(facts)}</small>`,
      () => review(show),
    ];
  }

  function reviewRows(data) {
    const all = data.reviews.map(({ show, stars, text, at }) => [
      `<span>${esc(show)}</span>${starsOf(stars)}<small>${ago(at)}</small>${text ? `<q>${esc(text)}</q>` : ''}`,
      () => editor.review(show),
    ]);
    const show = onNow();
    if (show) {
      const label = `${reviewOf(data, show) ? 'Change your review of' : 'Rate and review'} what's on`;
      all.unshift([`<span>${label}</span><small>${esc(show)}</small>`, () => editor.review(show)]);
    }
    return all;
  }

  function editRows({ about, banner, hidden }) {
    const bannerHint = banner ? 'Choose another picture from this PC' : 'A picture from this PC, behind your name';
    const alone = `Only you see the list.${ratings ? ' Reviews still show.' : ''}`;
    const sharing = hidden ? alone : 'The list of what you watched is on your profile.';
    const all = [
      [`<span>About me</span><small>${esc(about || 'Nothing yet')}</small>`, editor.writeAbout],
      ['<span>Profile picture</span><small>Xbox 360, PS3, or your own photo</small>', pickPicture],
      [`<span>Banner</span><small>${bannerHint}</small>`, () => bannerFile.click()],
    ];
    if (banner) all.push(['<span>Remove banner</span>', () => { mine.decorate(''); changed(); }]);
    all.push(
      [
        `<span>Friends see what I watched</span><em>${hidden ? 'Off' : 'On'}</em><small>${sharing}</small>`,
        () => { mine.share(hidden); changed(); },
      ],
      [
        `<span>${sure ? 'Clear it? Press again' : 'Clear what I watched'}</span>
        <small>Empties the list, also for your friends.${ratings ? ' Your reviews stay.' : ''}</small>`,
        clearWatched,
      ],
    );
    return all;
  }
  function clearWatched() {
    if (sure) {
      mine.clear();
      changed();
    }
    sure = !sure;
  }

  /** What it says when there are no rows. */
  function empty() {
    const data = profile();
    const own = who === 'me';
    if (!data) return `Nothing from ${esc(person().name)} yet. It comes in once both TVs are on and have this version.`;
    const where = ratings ? '' : ` in ${NAME}`;
    if (tab === 'favorites') return own ? `No favorites yet. Press H while a show is on${where}.` : 'No favorites yet.';
    if (tab === 'reviews') {
      return own ? 'No reviews yet. Pick something you watched, or press Y while something is on.' : 'No reviews yet.';
    }
    const hint = ratings ? ' Press Y to rate what is on now.' : '';
    if (own) return `Nothing yet. Something goes on the list after 5 minutes of watching it.${hint}`;
    return data.hidden ? `${esc(person().name)} keeps this list to themselves.` : 'Nothing yet.';
  }

  // ---- drawing ----

  function draw() {
    if (person().id !== who) { who = 'me'; row = -1; } // not a friend any more
    if (!tabs().includes(tab)) tab = 'favorites';
    const list = editor.on ? [] : rows();
    row = Math.min(row, list.length - 1);
    const inside = editor.on ? `<div class="editor">${editor.html()}</div>` : drawCard() + drawTabs() + drawList(list);
    const html = `
      ${drawHeader()}
      <ol>${drawPeople()}</ol>
      <div class="panel">${inside}</div>
      <div class="icons">${icons()}</div>`;
    if (el.painted === html) return;
    const scroll = el.querySelector('.list')?.scrollTop ?? 0;
    el.innerHTML = html;
    el.painted = html;
    const now = el.querySelector('.list');
    if (!now) return;
    now.scrollTop = scroll;
    now.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }

  const drawCard = () => (card && who !== 'me' ? card(person()) : '');

  function drawHeader() {
    const { name, picture, since, on, watching } = person();
    const data = profile();
    const idle = on ? usingNow(person()) : 'TV is off';
    const doing = watching ? `Watching ${watching.channel} ${watching.station}` : who === 'me' ? 'This is you' : idle;
    return `
      <header class="${data?.banner ? 'has-banner' : ''}">
        ${data?.banner ? `<img class="banner" src="${esc(data.banner)}" alt="" draggable="false">` : ''}
        ${pictureOf(picture, name)}
        <div>
          <h1>${esc(name)}</h1>
          <small>${esc(doing)}${since ? ` - Friends for ${howLong(since)}` : ''}</small>
          <p>${esc(data?.about)}</p>
        </div>
      </header>`;
  }

  function drawPeople() {
    const all = people();
    const at = all.findIndex((p) => p.id === who);
    const top = Math.max(0, Math.min(at - 3, all.length - PEOPLE));
    return all.slice(top, top + PEOPLE).map((p) => {
      const { id, name, picture, on } = p;
      const doing = card && id !== 'me' ? `<small>${on ? esc(usingNow(p)) : 'Offline'}</small>` : '';
      const inside = `${pictureOf(picture, name)}<span>${id === 'me' ? 'You' : esc(name)}${doing}</span>`;
      const cell = button(`class="cell ${id === who ? 'on' : ''}" data-who="${esc(id)}"`, inside);
      return `<li class="${on || id === 'me' ? 'is-on' : ''}">${cell}</li>`;
    }).join('');
  }

  function drawTabs() {
    const reviews = profile()?.reviews.length;
    const names = { favorites: 'Favorites', watched: 'Watched', reviews: `Reviews${reviews ? ` (${reviews})` : ''}`, edit: 'Edit' };
    const buttons = tabs().map((id) => button(`data-tab="${id}" class="${id === tab ? 'on' : ''}"`, names[id]));
    return `<nav>${buttons.join('')}</nav>`;
  }

  function drawList(list) {
    const items = list.map(([inside], i) => button(`class="item ${i === row ? 'on' : ''}" data-row="${i}"`, inside));
    return `<div class="list">${items.join('') || `<p>${empty()}</p>`}</div>`;
  }

  // ---- going around ----

  function goTo(id, which) {
    who = id;
    tab = which ?? (profile()?.favorites.length ? 'favorites' : 'watched');
    row = -1;
    sure = false;
    draw();
  }
  function setTab(to) {
    tab = to;
    sure = false;
    row = rows().length ? 0 : -1;
    el.painted = null;
    draw();
    const list = el.querySelector('.list');
    if (list) list.scrollTop = 0;
  }
  function useRow(i) {
    row = i;
    const act = rows()[i]?.[1];
    if (act !== clearWatched) sure = false;
    act?.();
    draw();
  }
  function showNewReview() {
    who = 'me';
    tab = 'reviews';
    row = rows().length - mine.get().reviews.length; // the newest review is on top, right below the row to rate what's on
  }

  /** Takes a button of the remote. False if it isn't for this screen. */
  function press(key) {
    if (editor.on) return editor.press(key);
    const step = { up: -1, down: 1, 'page-up': -5, 'page-down': 5 }[key];
    return row < 0 ? pressPeople(key, step) : pressList(key, step);
  }
  function pressPeople(key, step) {
    if (key === 'exit') close();
    else if (step) {
      const all = people();
      const at = all.findIndex((p) => p.id === who);
      goTo(all[(at + Math.sign(step) + all.length) % all.length].id);
    } else if ((key === 'select' || key === 'right') && rows().length) {
      row = 0;
      draw();
    } else if (key === 'right') setTab(tabs()[(tabs().indexOf(tab) + 1) % tabs().length]);
    else return ['select', 'left'].includes(key) || /^\d$/.test(key); // nothing to do, but not for the rest of the TV either
    return true;
  }
  function pressList(key, step) {
    const nextTab = tabs()[tabs().indexOf(tab) + (key === 'right' ? 1 : -1)];
    if (key === 'exit' || (key === 'left' && !nextTab)) {
      row = -1;
      draw();
    } else if (step) {
      row = Math.max(0, Math.min(row + step, rows().length - 1));
      sure = false;
      draw();
    } else if (key === 'left' || key === 'right') {
      if (nextTab) setTab(nextTab);
    } else if (key === 'select') useRow(row);
    else return /^\d$/.test(key);
    return true;
  }

  function click(e) {
    const hit = (name) => e.target.closest(`[data-${name}]`)?.getAttribute(`data-${name}`);
    if (hit('who')) {
      editor.close();
      return goTo(hit('who'));
    }
    if (hit('tab')) return setTab(hit('tab'));
    if (hit('row')) return useRow(Number(hit('row')));
    if (editor.on) editor.click(e);
  }

  return {
    press,
    click,
    review(show) { editor.review(show); draw(); },
    /** Shows someone, or you. Without an id it stays where it was, so a half-written review isn't lost. */
    open(id, which) {
      if (id) editor.close();
      if (editor.on) draw(); else goTo(id ?? 'me', which);
    },
    /** For news from others, and the times. Leaves you alone while you write. */
    refresh() { if (!editor.on) draw(); },
  };
}

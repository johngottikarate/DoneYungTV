// The Friends screen: a tab of the guide, like the friends menu of a game console.
//
//   Friends       who is on, what they watch, Invite, Ask to join, Accept, Decline, Message and Remove
//   Requests      who asked you, and who you asked
//   Find people   search for a username and add them
//   Username      pick one, or change it
//
// It only draws and handles keys. Who is a friend is up to friends.js, and usernames to lib/people.js.
import { howLong } from './friends.js';
import { usingNow } from './friend-words.js';
import { button, esc } from './html.js';
import { MAX_NAME, findPeople, readName } from './names.js';
import { inMenu } from './open-screen.js';
import { paint } from './page.js';
import { pictureOf } from './pictures.js';
import { clock, now, weekday } from './time.js';

const TABS = [['friends', 'Friends'], ['requests', 'Requests'], ['find', 'Find people'], ['name', 'Username']];
const FIELD = { find: ['Search for a username', 'Search'], name: ['Your username', 'Save'] };
const ASKING = { invite: 'Invites you to chat', join: 'Wants to join you', asked: 'Has not answered yet' };

/**
 * `tv` is what the app gives us:
 *   icons()       the guide's row of buttons at the bottom
 *   me()          { id, name, picture }
 *   problem()     why this doesn't work right now, or ''
 *   people()      everyone with a username: { id, name, picture, on, watching, direct }
 *   mine()        the friends list: { id, name, picture, friend, since }
 *   status(id)    friend, asked, asks or none
 *   where(p), with(p), following(id), ending()
 *   chat(p)       in, invite, join, asked or none (chat.js)
 *   act(what, id) add, no, take-back, end, keep, message, profile, or chat- and what act() in chat-actions.js does
 *   name(text, take)  asks if a username is free, or takes it: { name } or { problem }
 *   picture(), back()
 *   labels        other names for the tabs, in the main menu
 */
export function createPeopleScreen(el, tv) {
  el.innerHTML = `
    <div class="status"></div><div class="about"></div><div class="tabs"></div>
    <form hidden>
      <input type="text" autocomplete="off" spellcheck="false"><button type="submit" tabindex="-1" class="cell"><span></span></button>
    </form>
    <p class="say" role="status"></p><div class="list"></div><div class="mode"></div><div class="icons"></div>`;
  const [status, about, tabs, form, input, submit, say, list, mode, icons] =
    ['.status', '.about', '.tabs', 'form', 'input', 'form span', '.say', '.list', '.mode', '.icons'].map((s) => el.querySelector(s));
  let tab = 'friends';
  let at = 0; //     the row the arrow keys are on: 0 is the tabs, then the text field if there is one, then the people
  let across = 0; // the button on that row
  let typed = { find: '', name: '' };
  let answer = ''; // what the Username tab says about what you typed
  let timer;

  // ---- the people, and the buttons next to them ----

  const choice = (what, label) => ({ what, label });
  const YES_OR_NO = [choice('add', 'Yes'), choice('no', 'No')];
  const TAKE_BACK = [choice('take-back', 'Take back')];

  function doing(p) {
    const asking = p.on && ASKING[tv.chat(p)];
    if (asking) return asking;
    if (!p.watching) return p.on ? usingNow(p) : 'TV is off';
    const where = tv.with(p) ? 'Watching with you' : tv.where(p);
    return p.watching.show ? `${where}: ${p.watching.show}` : where;
  }
  /** What you can do together with a friend whose TV is on. */
  function together(p) {
    if (inMenu()) return [];
    switch (tv.chat(p)) {
      case 'in': {
        const following = tv.following(p.id);
        const watch = p.watching && (following || !tv.with(p));
        return [...(watch ? [choice('chat-watch', following ? 'Stop' : 'Watch')] : []), choice('message', 'Message')];
      }
      case 'asked': return [choice('chat-take-back', 'Take back')];
      case 'none': return [choice('chat-invite', 'Invite'), choice('chat-ask', 'Ask to join')];
      default: return [choice('chat-yes', 'Accept'), choice('chat-no', 'Decline')];
    }
  }
  function friendButtons(p) {
    const first = p.on ? together(p) : [];
    if (tv.ending() === p.id) return [...first, choice('end', 'Remove?'), choice('keep', 'Keep')];
    return [...first, choice('end', 'Remove'), choice('profile', 'Profile')];
  }

  const byName = (a, b) => a.name.localeCompare(b.name);
  /** A friend as they are now, or as the friends list has them while their TV is off. */
  const latest = (friend, people) => people.find((p) => p.id === friend.id) ?? { ...friend, on: false };

  function friendRows() {
    const people = tv.people();
    const all = tv.mine().filter((f) => f.friend).map((f) => ({ ...latest(f, people), since: f.since }));
    all.sort((a, b) => b.on - a.on || byName(a, b));
    return all.map((p) => ({ p, text: doing(p), buttons: friendButtons(p) }));
  }
  function requestRows() {
    const people = tv.people();
    const asks = people.filter((p) => tv.status(p.id) === 'asks').sort(byName);
    const sent = tv.mine().filter((f) => !f.friend).map((f) => latest(f, people)).sort(byName);
    return [
      ...asks.map((p) => ({ p, text: 'Wants to be friends', buttons: YES_OR_NO })),
      ...sent.map((p) => ({ p, text: 'Has not answered yet', buttons: TAKE_BACK })),
    ];
  }
  function foundRow(p) {
    switch (tv.status(p.id)) {
      case 'friend': return { p, text: 'Is your friend', buttons: [] };
      case 'asked': return { p, text: 'Request sent', buttons: TAKE_BACK };
      case 'asks': return { p, text: 'Wants to be friends', buttons: YES_OR_NO };
      default: return { p, text: p.on ? 'Online' : 'TV is off', buttons: [choice('add', 'Add friend')] };
    }
  }
  /** The rows of this tab: { p, text, buttons } for each person. */
  function rows() {
    if (tab === 'friends') return friendRows();
    if (tab === 'requests') return requestRows();
    if (tab === 'find') return findPeople(tv.people(), typed.find).map(foundRow);
    return [];
  }
  const waiting = () => tv.people().filter((p) => tv.status(p.id) === 'asks').length;
  /** Everything the arrow keys stop at, from top to bottom. */
  const stops = (all) => [null, ...(FIELD[tab] ? ['field'] : []), ...all.filter((r) => r.buttons.length)];

  // ---- the text at the top ----

  function words(all, row) {
    const { name } = tv.me();
    const trouble = tv.problem();
    if (trouble) return trouble;
    if (tab === 'name') {
      return name
        ? `You are ${name}. Your friends stay your friends when you change it, and your old name is free for someone else.`
        : 'Pick a username first. Others can find you by it and add you. Only one person can have it.';
    }
    if (!name) return 'Pick a username first, under Username.';
    if (row?.p) return wordsAbout(row);
    if (tab === 'find') return wordsFound(all.length);
    if (tab === 'friends') {
      if (!all.length) return `No friends yet. Look for someone under ${tv.labels?.find ?? 'Find people'}.`;
      return `${all.filter((r) => r.p.on).length} of ${all.length} online.`;
    }
    if (!all.length) return 'No requests right now.';
    return 'Say yes, and you can see what the other is watching, and invite each other to chat and watch together.';
  }
  function wordsAbout({ p, text }) {
    const facts = [`${p.name}. ${text}`];
    if (p.since) facts.push(`Friends for ${howLong(p.since)}`);
    if (p.on && tv.status(p.id) === 'friend') facts.push(p.direct ? 'Connected' : 'Connecting');
    return `${facts.join('. ').replace(/\.\./g, '.')}.`;
  }
  function wordsFound(count) {
    const search = typed.find.trim();
    if (!search) {
      return 'Search for someone by username, then add them. '
        + 'It works when their TV is off too: they get your request when they\'re back.';
    }
    return count ? `${count} found.` : `Nobody called "${search}". Someone new can take a minute to show up.`;
  }

  // ---- drawing ----

  function draw() {
    if (el.closest('[data-screen]')?.dataset.screen !== 'friends') return;
    const me = tv.me();
    const all = rows();
    const lines = stops(all);
    at = Math.min(at, lines.length - 1);
    const row = lines[at];
    if (row?.buttons) across = Math.min(across, row.buttons.length - 1);
    const online = tv.people().filter((p) => p.on && tv.status(p.id) === 'friend').length;
    paint(status, `
      ${button('class="me" data-do="picture" title="Change your picture" aria-label="Change your picture"', pictureOf(me.picture, me.name))}
      <span class="list-name">Friends</span><span class="date">${weekday(now())}</span><span class="clock">${clock(now())}</span>
      <span class="station">${esc(me.name || 'No username yet')}</span><span class="slot">${online} online</span>`);
    paint(about, `<p>${esc(words(all, row))}</p>`);
    paint(tabs, TABS.map(drawTab).join(''));
    form.hidden = !FIELD[tab];
    if (FIELD[tab]) {
      [input.placeholder, submit.textContent] = FIELD[tab];
      input.setAttribute('aria-label', FIELD[tab][0]);
      input.maxLength = MAX_NAME;
    }
    submit.parentElement.classList.toggle('on', at === 1);
    say.textContent = tab === 'name' ? answer : '';
    paint(list, all.map((r) => drawRow(r, r === row)).join(''));
    if (row?.buttons) list.querySelector('.row-line.on')?.scrollIntoView({ block: 'nearest' });
    paint(mode, 'Arrow keys and Enter, or click. Esc goes back.');
    paint(icons, tv.icons());
  }
  function drawTab([id, label]) {
    const mark = id !== tab ? '' : at ? 'here' : 'on';
    const count = id === 'requests' && waiting() ? ` (${waiting()})` : '';
    return button(`data-tab="${id}" class="cell ${mark}"`, `<span>${tv.labels?.[id] ?? label}${count}</span>`);
  }
  function drawRow({ p, text, buttons }, on) {
    const choices = buttons.map(({ what, label }, i) =>
      button(`data-do="${what}" class="cell goes-on ${on && i === across ? 'on' : ''}"`, `<span>${label}</span>`));
    return `
      <div class="row-line ${on ? 'on' : ''}" data-id="${esc(p.id)}">
        <div class="who">${pictureOf(p.picture, p.name)}<b>${esc(p.name)}</b></div>
        <div class="cell what ${p.on ? 'lit' : ''}"><span>${esc(text)}</span></div>
        ${choices.join('')}
      </div>`;
  }

  // ---- opening it, and going around ----

  function show(which) {
    tab = which;
    at = across = 0;
    answer = '';
    clearTimeout(timer);
    if (FIELD[tab]) input.value = tab === 'name' ? typed.name || tv.me().name : typed.find;
    input.blur();
    draw();
  }
  function goToField() {
    at = 1;
    draw();
    input.focus();
    input.select();
  }
  function open(which) {
    typed = { find: '', name: tv.me().wanted ?? '' };
    show(tv.me().name ? which ?? (waiting() ? 'requests' : 'friends') : 'name');
    if (FIELD[tab]) goToField();
  }
  function act(what, id) {
    if (what === 'picture') return tv.picture();
    tv.act(what, id);
    draw();
  }

  // ---- typing a username ----

  function wordsForName({ name, problem, mine }, take) {
    if (problem) return problem;
    if (take) return `You are ${name} now.`;
    if (!mine) return `${name} is free. Press Enter to take it.`;
    return name === tv.me().name ? 'This is your username.' : `${name} is yours. Press Enter to change it.`;
  }
  /** Asks if what you typed is free. With `take`, it's yours from now on. */
  async function check(take) {
    clearTimeout(timer);
    const text = input.value;
    if (!text.trim()) {
      answer = '';
      return draw();
    }
    if (take) {
      answer = 'Checking...';
      draw();
    }
    const said = await tv.name(text, take);
    if (tab !== 'name' || input.value !== text) return; // you typed on
    answer = wordsForName(said, take);
    if (take && !said.problem) {
      typed.name = '';
      input.blur();
      at = 0;
    }
    draw();
  }
  input.addEventListener('input', () => {
    typed[tab] = input.value;
    clearTimeout(timer);
    if (tab === 'name') {
      answer = '';
      if (readName(input.value)) timer = setTimeout(check, 400);
    }
    draw();
  });
  input.addEventListener('focus', () => {
    if (at === 1) return;
    at = 1;
    draw();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (tab === 'name') return check(true);
    if (stops(rows()).length <= 2) return; // nobody found
    input.blur();
    at = 2;
    across = 0;
    draw();
  });

  // ---- keys and clicks ----

  /** A key from the remote, or a key pressed in the text field that isn't typing. */
  function press(key) {
    const lines = stops(rows());
    const row = lines[at];
    const side = { left: -1, right: 1 }[key];
    if (key === 'exit') return leave();
    if (key === 'up' || key === 'down') return goTo(at + (key === 'down' ? 1 : -1), lines);
    if (at === 0) {
      const names = TABS.map(([id]) => id);
      if (side) show(names[(names.indexOf(tab) + side + names.length) % names.length]);
      else if (key === 'select') press('down');
    } else if (row === 'field') {
      if (key === 'select') goToField();
    } else if (side) {
      across = Math.max(0, Math.min(across + side, row.buttons.length - 1));
      draw();
    } else if (key === 'select') act(row.buttons[across].what, row.p.id);
  }
  /** Esc: first out of the text field, and then off the screen. */
  function leave() {
    if (document.activeElement !== input) return tv.back();
    input.blur();
    at = 0;
    draw();
  }
  function goTo(line, lines) {
    const to = Math.max(0, Math.min(line, lines.length - 1));
    if (to === at) return;
    at = to;
    across = 0;
    if (lines[at] === 'field') return goToField();
    input.blur();
    draw();
  }
  /** Takes a key pressed in the text field. Up, Down and Esc still work there like on the remote. */
  function typing(e) {
    const key = { ArrowUp: 'up', ArrowDown: 'down', Escape: 'exit' }[e.key];
    if (!key) return;
    e.preventDefault();
    press(key);
  }
  function click(target) {
    const hit = (name) => target.closest(`[data-${name}]`)?.getAttribute(`data-${name}`);
    if (hit('tab')) {
      show(hit('tab'));
      if (FIELD[tab]) goToField();
    } else if (hit('do')) act(hit('do'), hit('id'));
  }

  return { open, draw, press, typing, click };
}

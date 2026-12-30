// The Friends screen: a tab of the guide, like the friends menu of a game console.
//
//   Friends       who is on, what they watch, Invite, Ask to join, Accept, Decline, Message and Remove
//   Requests      who asked you, and who you asked
//   Find people   search for a username and add them
//   Username      pick one, or change it
//
// It only draws and handles keys. Who is a friend is up to friends.js, and usernames to lib/people.js.
import { MAX_NAME, findPeople, readName } from './names.js';

const TABS = [['friends', 'Friends'], ['requests', 'Requests'], ['find', 'Find people'], ['name', 'Username']];
const FIELD = { find: ['Search for a username', 'Search'], name: ['Your username', 'Save'] };

/**
 * `tv` is what the app gives us:
 *   paint(el, html), esc(text), face(picture, name), icons()   how the app draws things
 *   me()          { id, name, picture }
 *   problem()     why this doesn't work right now, or ''
 *   people()      everyone with a username: { id, name, picture, on, watching, direct }
 *   mine()        the friends list: { id, name, picture, friend, since }
 *   status(id)    friend, asked, asks or none
 *   where(p), howLong(since), with(p), following(id), ending()
 *   chat(p)       in, invite, join, asked or none (chat.js)
 *   act(what, id) add, no, take-back, end, keep, message, profile, or chat- and what chatAction in app.js does
 *   name(text, take)  asks if a username is free, or takes it: { name } or { problem }
 *   picture(), back()
 */
export function createPeopleScreen(el, tv) {
  const { paint, esc } = tv;
  el.innerHTML = `<div class="status"></div><div class="about"></div><div class="tabs"></div>
    <form hidden><input type="text" autocomplete="off" spellcheck="false"><button type="submit" tabindex="-1" class="cell"><span></span></button></form>
    <p class="say" role="status"></p><div class="list"></div><div class="mode"></div><div class="icons"></div>`;
  const [status, about, tabs, form, input, submit, say, list, mode, icons] = ['.status', '.about', '.tabs', 'form', 'input', 'form span', '.say', '.list', '.mode', '.icons'].map((s) => el.querySelector(s));
  let tab = 'friends';
  let at = 0; //     the row the arrow keys are on: 0 is the tabs, then the text field if there is one, then the people
  let across = 0; // the button on that row
  let typed = { find: '', name: '' };
  let answer = ''; // what the Username tab says about what you typed
  let timer;

  const button = (what, label) => ({ what, label });
  const asking = { invite: 'Invites you to chat', join: 'Wants to join you', asked: 'Has not answered yet' };
  const doing = (p) => (p.on && asking[tv.chat(p)]) || (p.watching ? `${tv.with(p) ? 'Watching with you' : tv.where(p)}${p.watching.show ? `: ${p.watching.show}` : ''}` : p.on ? 'Online' : 'TV is off');
  const together = (p) => ({
    in: [...(p.watching && (tv.following(p.id) || !tv.with(p)) ? [button('chat-watch', tv.following(p.id) ? 'Stop' : 'Watch')] : []), button('message', 'Message')],
    asked: [button('chat-take-back', 'Take back')],
    none: [button('chat-invite', 'Invite'), button('chat-ask', 'Ask to join')],
  }[tv.chat(p)] ?? [button('chat-yes', 'Accept'), button('chat-no', 'Decline')]);
  const remove = (id) => (tv.ending() === id ? [button('end', 'Remove?'), button('keep', 'Keep')] : [button('end', 'Remove')]);

  /** The rows of this tab: { p, text, buttons } for a person, or { head } for a title. */
  function rows() {
    const people = tv.people();
    const live = (f) => people.find((p) => p.id === f.id) ?? { ...f, on: false };
    const byName = (a, b) => a.name.localeCompare(b.name);
    if (tab === 'friends') {
      const all = tv.mine().filter((f) => f.friend).map((f) => ({ ...live(f), since: f.since })).sort((a, b) => b.on - a.on || byName(a, b));
      return all.map((p) => ({ p, text: doing(p), buttons: [
        ...(p.on ? together(p) : []),
        ...remove(p.id),
        ...(tv.ending() === p.id ? [] : [button('profile', 'Profile')]),
      ] }));
    }
    if (tab === 'requests') {
      const asks = people.filter((p) => tv.status(p.id) === 'asks').sort(byName);
      const sent = tv.mine().filter((f) => !f.friend).map(live).sort(byName);
      return [
        ...asks.map((p) => ({ p, text: 'Wants to be friends', buttons: [button('add', 'Yes'), button('no', 'No')] })),
        ...sent.map((p) => ({ p, text: 'Has not answered yet', buttons: [button('take-back', 'Take back')] })),
      ];
    }
    if (tab === 'find') {
      return findPeople(people, typed.find).map((p) => {
        const is = tv.status(p.id);
        const text = { friend: 'Is your friend', asked: 'Request sent', asks: 'Wants to be friends', none: p.on ? 'Online' : 'TV is off' }[is];
        return { p, text, buttons: { friend: [], asked: [button('take-back', 'Take back')], asks: [button('add', 'Yes'), button('no', 'No')], none: [button('add', 'Add friend')] }[is] };
      });
    }
    return [];
  }
  const waiting = () => tv.people().filter((p) => tv.status(p.id) === 'asks').length;
  const lines = (all) => [null, ...(FIELD[tab] ? ['field'] : []), ...all.filter((r) => r.buttons.length)];

  function words(all, row) {
    const me = tv.me();
    const trouble = tv.problem();
    if (trouble) return trouble;
    if (tab === 'name') return me.name ? `You are ${me.name}. Your friends stay your friends when you change it, and your old name is free for someone else.` : 'Pick a username first. Others can find you by it and add you. Only one person can have it.';
    if (!me.name) return 'Pick a username first, under Username.';
    if (row?.p) {
      const facts = [row.p.since && `Friends for ${tv.howLong(row.p.since)}`, tv.status(row.p.id) === 'friend' && row.p.on && (row.p.direct ? 'Connected' : 'Connecting')].filter(Boolean);
      return [`${row.p.name}. ${row.text}`, ...facts].join('. ').replace(/\.\./g, '.') + '.';
    }
    if (tab === 'find') return !typed.find.trim() ? 'Search for someone by username, then add them. It works when their TV is off too: they get your request when they\'re back.' : all.length ? `${all.length} found.` : `Nobody called "${typed.find.trim()}". Someone new can take a minute to show up.`;
    if (all.length) return tab === 'friends' ? `${all.filter((r) => r.p.on).length} of ${all.length} online.` : 'Say yes, and you can see what the other is watching, and invite each other to chat and watch together.';
    return tab === 'friends' ? 'No friends yet. Look for someone under Find people.' : 'No requests right now.';
  }

  function draw() {
    if (el.closest('[data-screen]')?.dataset.screen !== 'friends') return;
    const me = tv.me();
    const all = rows();
    const steps = lines(all);
    at = Math.min(at, steps.length - 1);
    const row = steps[at];
    if (row?.buttons) across = Math.min(across, row.buttons.length - 1);
    const online = tv.people().filter((p) => p.on && tv.status(p.id) === 'friend').length;
    paint(status, `<button type="button" tabindex="-1" class="me" data-do="picture" title="Change your picture" aria-label="Change your picture">${tv.face(me.picture, me.name)}</button>
      <span class="list-name">Friends</span><span class="date">${tv.date()}</span><span class="clock">${tv.clock()}</span>
      <span class="station">${esc(me.name || 'No username yet')}</span><span class="slot">${online} online</span>`);
    paint(about, `<p>${esc(words(all, row))}</p>`);
    paint(tabs, TABS.map(([id, label]) => `<button type="button" tabindex="-1" data-tab="${id}" class="cell ${id === tab ? (at ? 'here' : 'on') : ''}"><span>${label}${id === 'requests' && waiting() ? ` (${waiting()})` : ''}</span></button>`).join(''));
    form.hidden = !FIELD[tab];
    if (FIELD[tab]) {
      [input.placeholder, submit.textContent] = FIELD[tab];
      input.setAttribute('aria-label', FIELD[tab][0]);
      input.maxLength = MAX_NAME;
    }
    submit.parentElement.classList.toggle('on', at === 1);
    say.textContent = tab === 'name' ? answer : '';
    paint(list, all.map((r) => `<div class="row-line ${r === row ? 'on' : ''}" data-id="${esc(r.p.id)}"><div class="who">${tv.face(r.p.picture, r.p.name)}<b>${esc(r.p.name)}</b></div>
      <div class="cell what ${r.p.on ? 'lit' : ''}"><span>${esc(r.text)}</span></div>
      ${r.buttons.map((b, i) => `<button type="button" tabindex="-1" data-do="${b.what}" class="cell goes-on ${r === row && i === across ? 'on' : ''}"><span>${b.label}</span></button>`).join('')}</div>`).join(''));
    if (row?.buttons) list.querySelector('.row-line.on')?.scrollIntoView({ block: 'nearest' });
    paint(mode, 'Arrow keys and Enter, or click. Esc goes back.');
    paint(icons, tv.icons());
  }

  function show(which) {
    tab = which;
    at = across = 0;
    answer = '';
    clearTimeout(timer);
    if (FIELD[tab]) input.value = tab === 'name' ? typed.name || tv.me().name : typed.find;
    input.blur();
    draw();
  }
  function field() { at = 1; draw(); input.focus(); input.select(); }
  function open(which) {
    typed = { find: '', name: tv.me().wanted ?? '' };
    show(tv.me().name ? which ?? (waiting() ? 'requests' : 'friends') : 'name');
    if (FIELD[tab]) field();
  }
  function act(what, id) {
    if (what === 'picture') return tv.picture();
    tv.act(what, id);
    draw();
  }

  async function check(take) {
    clearTimeout(timer);
    const text = input.value;
    if (!text.trim()) { answer = ''; return draw(); }
    if (take) { answer = 'Checking...'; draw(); }
    const said = await tv.name(text, take);
    if (tab !== 'name' || input.value !== text) return; // you typed on
    answer = said.problem ?? (take ? `You are ${said.name} now.` : said.mine ? (said.name === tv.me().name ? 'This is your username.' : `${said.name} is yours. Press Enter to change it.`) : `${said.name} is free. Press Enter to take it.`);
    if (take && !said.problem) { typed.name = ''; input.blur(); at = 0; }
    draw();
  }
  input.addEventListener('input', () => {
    typed[tab] = input.value;
    clearTimeout(timer);
    if (tab === 'name') { answer = ''; if (readName(input.value)) timer = setTimeout(check, 400); }
    draw();
  });
  input.addEventListener('focus', () => { if (at !== 1) { at = 1; draw(); } });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (tab === 'name') return check(true);
    if (lines(rows()).length > 2) { input.blur(); at = 2; across = 0; draw(); }
  });

  /** A key from the remote, or a key pressed in the text field that isn't typing. */
  function press(key) {
    const steps = lines(rows());
    const names = TABS.map(([id]) => id);
    const side = { left: -1, right: 1 }[key];
    if (key === 'exit') { if (document.activeElement === input) { input.blur(); at = 0; return draw(); } return tv.back(); }
    if (key === 'up' || key === 'down') {
      const to = Math.max(0, Math.min(at + (key === 'down' ? 1 : -1), steps.length - 1));
      if (to === at) return;
      at = to;
      across = 0;
      if (steps[at] === 'field') return field();
      input.blur();
      return draw();
    }
    if (at === 0) {
      if (side) return show(names[(names.indexOf(tab) + side + names.length) % names.length]);
      if (key === 'select') return press('down');
      return;
    }
    const row = steps[at];
    if (row === 'field') return key === 'select' ? field() : undefined;
    if (side) { across = Math.max(0, Math.min(across + side, row.buttons.length - 1)); return draw(); }
    if (key === 'select') act(row.buttons[across].what, row.p.id);
  }
  /** Typing in the text field. True if it was really a key for the remote. */
  function typing(e) {
    const key = { ArrowUp: 'up', ArrowDown: 'down', Escape: 'exit' }[e.key];
    if (!key) return;
    e.preventDefault();
    press(key);
  }
  function click(target) {
    const hit = (name) => target.closest(`[data-${name}]`)?.getAttribute(`data-${name}`);
    if (hit('tab')) { show(hit('tab')); if (FIELD[tab]) field(); return; }
    if (hit('do')) return act(hit('do'), hit('id'));
  }

  return { open, draw, press, typing, click };
}

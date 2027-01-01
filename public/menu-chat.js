// Chat on the ball of the main menu: only the chat, for everyone with the shared folder. Chris wants it to be just that, so your
// friends and their profiles are in Profile (menu-people.js). The messages are in room.js.
//
// It uses the chat elements of the TV in index.html. menu-people.css gives them the colors of the menu.

import { createChatLog } from './chat-log.js';
import { MAX_TEXT } from './chat-messages.js';
import { createGifs } from './gifs.js';
import { icons } from './icons.js';
import { button, esc } from './html.js';
import { keyOf } from './keys.js';
import { createPresence } from './menu-presence.js';
import { menuVolumeKey, menuWords } from './menu-volume.js';
import { comeBack, stayOn, toMenu } from './menu-way.js';
import { wearMenu } from './menu-wear.js';
import { MAX_NAME } from './names.js';
import { show } from './open-screen.js';
import { $, paint } from './page.js';
import { createReactions, readReaction } from './reactions.js';
import { setScreen } from './screen.js';
import { settings } from './settings.js';
import { clock } from './time.js';
import { toast } from './toast.js';
import { createUsername } from './username.js';

const PROBLEMS = {
  'no-folder': 'The chat needs the internet and the shared folder. See Settings, Shared cloud in the TV.',
  late: 'The shared folder is slow right now. It tries again by itself.',
};
const PICK = '<p>Pick a username</p><p class="small">Everyone with the shared folder sees it next to what you write.</p>';

const tv = $('tv');
const [panel, who, form, words, gif] = ['together', 'who', 'say', 'words', 'gif'].map($);
let nameProblem = '';

wearMenu();
tv.classList.add('in-menu', 'open-chat');
const fit = () => setScreen(tv, settings);
addEventListener('resize', fit);
fit();

const title = document.createElement('h2');
title.id = 'chat-title';
title.innerHTML = `${icons.chat}<span>Chat<small>Everyone with the shared folder can read and write here</small></span>
  ${button('data-way="menu" title="Main menu (Q)"', 'Main menu')}`;
panel.prepend(title);

const go = (name) => (name === 'menu' ? toMenu() : comeBack(name));
const presence = createPresence({ app: 'chat', events: stayOn(), open: go, heard, changed: draw });
const { room, together } = presence;
const username = createUsername({ share: together.tell, drawPanel: draw, drawFriends: draw });
const reactions = createReactions(tv, { send: room.say, ready: () => Boolean(settings.name) });

const pictureOfNote = ({ mine, from }) => (mine ? settings.picture : together.people().find((p) => p.id === from)?.picture);
/** "5:10 PM", with the day in front if that wasn't today. */
function timeOf({ at }) {
  const day = new Date(at);
  const today = day.toDateString() === new Date().toDateString();
  return `${today ? '' : `${day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, `}${clock(at / 1000)}`;
}
const log = createChatLog($('log'), { picture: pictureOfNote, remove: room.unsay, timeOf });

/** Something new. Our own friend toasts stay, but a message needs none: it's right here. */
function heard(note) {
  reactions.incoming(note);
}
function draw() {
  const { name } = settings;
  tv.classList.toggle('no-name', !name);
  if (!name) paint(who, `${PICK}<p class="small" role="status">${esc(nameProblem)}</p>`);
  log.set(room.list().filter((note) => note.gone || !readReaction(note.text)));
  log.draw();
  $('log').dataset.hint = PROBLEMS[room.problem] ?? 'Nobody wrote anything yet. Say hi!';
  words.placeholder = name ? PROBLEMS[room.problem] ?? 'Message everyone' : 'Username';
  words.maxLength = name ? MAX_TEXT : MAX_NAME;
  gif.hidden = !name;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = words.value.trim();
  if (!text) return;
  if (settings.name) {
    words.value = '';
    return room.say(text);
  }
  nameProblem = 'Checking...';
  draw();
  nameProblem = (await username.ask(text, true)).problem ?? '';
  if (!nameProblem) words.value = '';
  draw();
});
const gifs = createGifs($('gifs'), { send: room.say, closed: () => words.focus() });
gif.addEventListener('click', () => gifs.toggle());

const ways = { menu: 'menu', exit: 'menu', profile: 'profile', friends: 'friends', settings: 'settings' };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('#together input')) {
    if (e.key === 'Escape') e.target.blur(); // once more goes back to the ball
    return;
  }
  const key = keyOf(e);
  if (!key) return;
  e.preventDefault();
  if (reactions.press(key)) return;
  if (menuVolumeKey(key)) toast(`Menu sounds: ${menuWords()}`);
  else if (key === 'select') words.focus();
  else if (Object.hasOwn(ways, key)) go(ways[key]);
  else if (key !== 'together') presence.press(key);
});
panel.addEventListener('click', (e) => {
  const way = e.target.closest('[data-way]')?.dataset.way;
  if (way) go(way);
  else if (log.click(e.target)) words.focus();
});
tv.addEventListener('error', (e) => { if (e.target.matches?.('.face img')) e.target.remove(); }, true); // the letter behind it shows

show('chat');
panel.hidden = false;
draw();
words.focus();

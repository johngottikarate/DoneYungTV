// Chat on the ball of the main menu: only the chat, for everyone with the shared folder. Chris wants it to be just that, so your
// friends and their profiles are in Profile (menu-people.js). Next to it is Clips: what people kept of it. Both are in room.js.
//
// It uses the chat elements of the TV in index.html. menu-people.css gives them the colors of the menu.

import { createChatLog } from './chat-log.js';
import { MAX_TEXT } from './chat-messages.js';
import { createGifs } from './gifs.js';
import { icons } from './icons.js';
import { button, esc } from './html.js';
import { keyOf } from './keys.js';
import { menuKey } from './menu-keys.js';
import { createPresence } from './menu-presence.js';
import { menuVolumeKey, menuWords } from './menu-volume.js';
import { comeBack, stayOn, toMenu } from './menu-way.js';
import { wearMenu } from './menu-wear.js';
import { MAX_NAME } from './names.js';
import { show } from './open-screen.js';
import { $, paint } from './page.js';
import { createViewer, shrinkPhoto, waitForPhotos } from './photos.js';
import { createReactions, readReaction } from './reactions.js';
import { setScreen } from './screen.js';
import { settings } from './settings.js';
import { clock } from './time.js';
import { hideToast, toast } from './toast.js';
import { createUsername } from './username.js';

const PROBLEMS = {
  'no-folder': 'The chat needs the internet and the shared folder. See Settings, Shared cloud in the TV.',
  late: 'The shared folder is slow right now. It tries again by itself.',
};
const ABOUT = {
  chat: 'For everyone with the shared folder. Clears after 3 days',
  clips: 'What people clipped. This stays forever',
};
const PICK = '<p>Pick a username</p><p class="small">Everyone with the shared folder sees it next to what you write.</p>';

const tv = $('tv');
const [panel, who, form, words, gif] = ['together', 'who', 'say', 'words', 'gif'].map($);
let nameProblem = '';
let inClips = false;
const add = document.createElement('button');
Object.assign(add, { id: 'photo', type: 'button', tabIndex: -1, title: 'Share a photo from this PC', textContent: 'Photo' });
gif.before(add);

wearMenu();
tv.classList.add('in-menu', 'open-chat');
const fit = () => setScreen(tv, settings);
addEventListener('resize', fit);
fit();

const title = document.createElement('h2');
title.id = 'chat-title';
title.innerHTML = `${icons.chat}<span>${button('data-room="chat"', 'Chat')}${button('data-room="clips"', 'Clips')}<small></small></span>
  ${button('data-way="menu" title="Main menu (Q)"', 'Main menu')}`;
panel.prepend(title);

const go = (name) => (name === 'menu' ? toMenu() : comeBack(name));
const presence = createPresence({ app: 'chat', events: stayOn(() => 'chat'), open: go, heard, changed: draw });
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
/** Clip or Unclip, and who did it. */
function more(note) {
  const clip = room.clipOf(note);
  const key = `data-clip="${esc(note.id)}" data-from="${esc(note.from)}"`;
  const title = clip?.ours ? 'Not in Clips anymore' : 'Keep it forever, in Clips';
  const by = clip && (clip.ours ? 'Clipped by you' : `Clipped by ${clip.by}`);
  return `${by ? `<em>${esc(by)}</em>` : ''}${button(`${key} title="${title}"`, clip?.ours ? 'Unclip' : 'Clip')}`;
}
const log = createChatLog($('log'), { picture: pictureOfNote, remove: room.unsay, timeOf, more, shown: Infinity });
const viewer = createViewer(panel);
waitForPhotos($('log'));

/** Something new. Our own friend toasts stay, but a message needs none: it's right here. */
function heard(note) {
  reactions.incoming(note);
}
function draw() {
  const { name } = settings;
  tv.classList.toggle('no-name', !name);
  if (!name) paint(who, `${PICK}<p class="small" role="status">${esc(nameProblem)}</p>`);
  for (const el of title.querySelectorAll('[data-room]')) el.classList.toggle('on', (el.dataset.room === 'clips') === inClips);
  title.querySelector('small').textContent = ABOUT[inClips ? 'clips' : 'chat'];
  tv.classList.toggle('in-clips', inClips && Boolean(name));
  log.set(inClips ? room.clips() : room.list().filter((note) => note.gone || !readReaction(note.text)));
  log.draw();
  $('log').dataset.hint = PROBLEMS[room.problem]
    ?? (inClips ? 'Nothing here yet. Point at a message in the chat and click Clip.' : 'Nobody wrote anything yet. Say hi!');
  words.placeholder = name ? PROBLEMS[room.problem] ?? 'Message everyone' : 'Username';
  words.maxLength = name ? MAX_TEXT : MAX_NAME;
  gif.hidden = add.hidden = !name;
}
function open(name) {
  inClips = name === 'clips';
  gifs.close();
  draw();
  $('log').scrollTop = $('log').scrollHeight;
  if (!inClips) words.focus();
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

// ---- photos: with the button, pasted, or dropped on the chat ----

const WRONG = {
  'no-folder': PROBLEMS['no-folder'],
  late: 'That did not work yet. Try again in a moment.',
  full: 'You clipped 5000 things, and that is the most. Unclip something first.',
};
const tell = (wrong) => { if (wrong) toast(WRONG[wrong] ?? WRONG.late, 5000); };
async function sendPhoto(file) {
  if (!file || !settings.name || inClips) return;
  toast('Sending your photo...', 8000);
  let photo;
  try { photo = await shrinkPhoto(file); } catch { return toast('That file is not a picture that works here', 5000); }
  const wrong = await room.sayPhoto(photo);
  if (wrong) tell(wrong); else hideToast();
}
const input = document.createElement('input');
Object.assign(input, { type: 'file', accept: 'image/*', hidden: true });
panel.append(input);
input.addEventListener('change', () => {
  sendPhoto(input.files[0]);
  input.value = ''; // so you can send the same one again
  words.focus();
});
add.addEventListener('click', () => input.click());
const photoIn = (data) => [...data?.files ?? []].find((file) => file.type.startsWith('image/'));
addEventListener('paste', (e) => {
  const file = photoIn(e.clipboardData);
  if (!file) return;
  e.preventDefault();
  sendPhoto(file);
});
addEventListener('dragover', (e) => e.preventDefault()); // without this the page would open the photo instead
addEventListener('drop', (e) => {
  e.preventDefault();
  sendPhoto(photoIn(e.dataTransfer));
});
async function toggleClip({ clip: id, from }) {
  const note = (inClips ? room.clips() : room.list()).find((one) => one.id === id && one.from === from);
  if (note) tell(await (room.clipOf(note)?.ours ? room.unclip(note) : room.clip(note)));
}

const ways = { menu: 'menu', exit: 'menu', profile: 'profile', friends: 'friends', settings: 'settings' };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (viewer.isOpen) {
    e.preventDefault();
    return viewer.close();
  }
  if (e.target.closest?.('#together input')) {
    if (e.key === 'Escape') e.target.blur(); // once more goes back to the ball
    return;
  }
  const key = keyOf(e);
  if (!key) return;
  e.preventDefault();
  if (reactions.press(key)) return;
  if (menuKey(key)) return;
  if (menuVolumeKey(key)) toast(`Menu sounds: ${menuWords()}`);
  else if (key === 'select') words.focus();
  else if (Object.hasOwn(ways, key)) go(ways[key]);
  else if (key !== 'together') presence.press(key);
});
panel.addEventListener('click', (e) => {
  const way = e.target.closest('[data-way]')?.dataset.way;
  const { room: name, photo, clip, from } = e.target.closest('[data-room], [data-photo], [data-clip]')?.dataset ?? {};
  if (way) go(way);
  else if (name) open(name);
  else if (photo) viewer.open(photo);
  else if (clip) toggleClip({ clip, from });
  else if (log.click(e.target)) words.focus();
});
tv.addEventListener('error', (e) => { if (e.target.matches?.('.face img')) e.target.remove(); }, true); // the letter behind it shows

show('chat');
panel.hidden = false;
draw();
words.focus();

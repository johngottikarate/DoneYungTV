// Avatar, a part of your profile in the main menu: where you make yourself. They stand on the stage at the left, and the panel next
// to it has everything you can change, in tabs (avatar-rows.js). What you change is saved right away, in your profile, so friends
// see it there.

import { cleanAvatar, hexOf, isColor, isSame, packed } from './avatar-choices.js';
import { codeOf, fromCode, MOST_SAVED, saved, saveThis, dropSaved, surprise } from './avatar-saved.js';
import { colorsFor, nameOf } from './avatar-colors.js';
import { createAvatarPanel } from './avatar-panel.js';
import { cameAs, tabsFor } from './avatar-rows.js';
import { createStage } from './avatar-stage.js';
import { STARTS } from './avatar-starts.js';
import { emotes } from './avatar/avatar.js';
import { createColorPicker } from './color-picker.js';
import { button } from './html.js';
import { keyOf } from './keys.js';
import { menuKey } from './menu-keys.js';
import { menuVolumeKey, menuWords } from './menu-volume.js';
import { comeBack, stayOn } from './menu-way.js';
import { wearMenu } from './menu-wear.js';
import { shrink } from './pictures.js';
import { profile } from './saved-people.js';
import { setScreen } from './screen.js';
import { save, settings } from './settings.js';

const VIEWS = { full: 'Whole body', bust: 'Closer', face: 'Face' };

const el = document.createElement('section');
el.id = 'menu-avatar';
el.setAttribute('aria-label', 'Your avatar');
el.innerHTML = `<div class="stage"><p class="wait"><i></i>Getting dressed…</p><div class="views"></div></div><aside></aside>`;
const [stageEl, aside] = el.children;
const views = stageEl.querySelector('.views');

const first = STARTS[Math.floor(Math.random() * STARTS.length)];
let now = cleanAvatar(profile.get().avatar ?? first.avatar);
const before = now; // how you came in

// ---- what you change ----

function show() {
  stage.wear(now).then(() => stageEl.classList.add('ready'), (err) => console.error(err));
}
/** `changes` are some of the choices, or a whole avatar. */
function wear(changes) {
  now = cleanAvatar({ ...now, ...changes });
  dressed = true;
  clearTimeout(saving);
  saving = setTimeout(keep, 500); // a slider changes it many times, and friends' TVs hear about each one
  show();
}
let saving = null;
let dressed = Boolean(profile.get().avatar); // somebody who only looks around doesn't get one
function keep() {
  clearTimeout(saving);
  profile.dress(packed(now));
}
/** Somebody else altogether. */
const become = (avatar) => wear(cleanAvatar(avatar));

/** The colors: a part is one of the avatar, or own:nocturne:glow for one of the gear. */
const ownPart = (part) => part.split(':').slice(1);
const colorNow = (part) => {
  if (!part.startsWith('own:')) return now[part];
  const [id, key] = ownPart(part);
  return now.own[id]?.[key] ?? cameAs(now, id)[key]; // the color it came with
};
function pickColor(part, id) {
  if (!isColor(id ?? '')) return;
  if (!part.startsWith('own:')) return wear({ [part]: id ?? '' });
  const [thing, key] = ownPart(part);
  wear({ own: { ...now.own, [thing]: { ...now.own[thing], [key]: id || undefined } } });
}

// ---- the first tab ----

const startRows = () => [
  {
    label: 'Start from',
    about: 'Pick somebody, and change whatever you like.',
    list: () => STARTS.map(({ id, name, avatar }) => ({ id, name, on: isSame(avatar, now) })),
    pick: (id) => become(STARTS.find((one) => one.id === id).avatar),
  },
  { label: 'Surprise me', about: 'Somebody new every time.', press: () => become(surprise()) },
  ...(saved().length ? [{
    label: 'Yours',
    about: 'The ones you saved.',
    list: () => saved().map((avatar, i) => ({ id: i, name: `Mine ${i + 1}`, on: isSame(avatar, now), drop: i })),
    pick: (i) => become(saved()[i]),
  }] : []),
  {
    label: 'Save this one',
    about: 'Keeps it, so you can be somebody else for a day.',
    value: () => `${saved().length}/${MOST_SAVED}`,
    press() {
      const done = saveThis(now);
      panel.say(done ? 'Saved. It\'s under Yours.' : 'You have this one already, or there\'s no room.');
    },
  },
  { label: 'Share', about: 'Send this code to a friend. Got one? Paste it here.', code: () => codeOf(now), press: copy },
  { label: 'How it was', about: 'Back to how you looked when you came in.', press: () => become(before) },
  {
    label: 'Use my face as my picture',
    about: 'The picture friends see in the chat and on their list. You can pick another one on your profile.',
    async press() {
      try {
        settings.picture = await shrink(await stage.picture(448, { view: 'bust', type: 'image/png' }));
        settings.photo = settings.picture;
        save();
        panel.say('That\'s your picture now.');
      } catch (err) {
        console.error(err);
        panel.say('That didn\'t work. Try it again.');
      }
    },
  },
  { label: 'Back to my profile', about: 'That\'s where your friends see you.', press: () => comeBack('profile') },
];
async function copy() {
  try {
    await navigator.clipboard.writeText(codeOf(now));
    panel.say('Copied. Paste it in a message to a friend.');
  } catch {
    aside.querySelector('.code')?.select();
  }
}

// ---- putting it together ----

document.body.append(el);
wearMenu();
const stage = createStage(stageEl, { viewed: drawViews });
function drawViews(view) {
  const all = Object.entries(VIEWS).map(([id, name]) => button(`data-view="${id}" class="${id === view ? 'on' : ''}"`, name));
  views.innerHTML = all.join('');
}
views.addEventListener('click', (e) => { if (e.target.dataset.view) stage.look(e.target.dataset.view); });

const colors = createColorPicker(aside, {
  draw: () => panel.draw(),
  isShown: () => panel.onColor(),
  of: {
    colorsFor: (part) => colorsFor(part),
    picksNow: () => new Proxy({}, { get: (_, part) => colorNow(part) }),
    pickColor,
    colorName: (part) => nameOf(part, colorNow(part)),
    swatch: (_, id) => hexOf(id),
  },
});
colors.now = (part) => hexOf(colorNow(part)) || '';
const me = { get: () => now, wear, play: (id) => stage.play(id), playing: () => stage.playing() };
const panel = createAvatarPanel(aside, {
  tabs: tabsFor(me, { emotes, start: startRows }),
  colors: () => colors,
  went({ view }) {
    if (view !== 'full') stage.rest(); // hold still for the details
    stage.look(view);
  },
  drop: dropSaved,
  pasted(code) {
    const avatar = fromCode(code);
    if (!avatar) return;
    become(avatar);
    panel.say('That\'s you now. Save it if you like it.');
  },
});

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.matches?.('input')) {
    if (e.key === 'Escape') e.target.blur();
    return;
  }
  const key = keyOf(e);
  if (!key) return;
  if (menuVolumeKey(key)) panel.say(`Menu sounds: ${menuWords()}`);
  else if (panel.press(key)) { /* it did something */ }
  else if (['exit', 'menu', 'profile'].includes(key)) comeBack('profile'); // that's where you came from
  else if (e.repeat || !(menuKey(key) || presence?.press(key))) return;
  e.preventDefault();
});
const fit = () => setScreen(document.getElementById('tv'), settings);
addEventListener('resize', fit);
addEventListener('pagehide', () => { if (dressed) keep(); });
fit();
const events = stayOn(() => 'avatar');
let presence = null;
import('./menu-presence.js').then(({ createPresence }) => { // you're on for your friends here too
  presence = createPresence({ app: 'profile', events, open: comeBack });
});
panel.open('start');
show();

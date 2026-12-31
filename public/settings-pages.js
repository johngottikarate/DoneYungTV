// What's in Settings: the main page, Picture, Look and Wallpaper, with all their rows and texts.
//
// A row is { label, value, press, about }. `value()` is what it's set to, `press()` changes it, and `about()` is
// the text next to it. A row with a `part` has colors to pick there instead. `row` of a page is where you came
// in, so going back puts you on it again.

import { sample, soundsNow } from './ball-sounds.js';
import { NAME } from './brand.js';
import { esc } from './html.js';
import { chooseOffline, cloud, internet } from './lineup.js';
import { LOOKS, WALLPAPERS, colorName, isAero, lookNow, normalColors, surprise, wallpaperNow } from './look.js';
import { menuWords, nextMenuLevel } from './menu-volume.js';
import { toMenu } from './menu-way.js';
import { show } from './open-screen.js';
import { EDGES, SHAPES, windowSize } from './screen.js';
import { save, settings } from './settings.js';
import { sizeOf } from './sizes.js';
import { playSound, setSounds, soundsOn } from './sounds.js';
import { order, STREAM } from './startup.js';

export const FORMATS = { fit: 'Original', fill: 'Zoom', stretch: 'Stretch' };

/** The text next to a row is in a <p> already, so this only goes between them. */
const paragraphs = (...texts) => texts.join('</p><p>');
const next = (list, key) => list[(list.indexOf(key) + 1) % list.length];

// ---- the longer texts ----

/** For a TV that came as an .exe: the way into our shared folder, one step at a time. */
const invitation = () => (cloud.drive
  ? paragraphs(
    'You\'re invited to our shared shows. Google Drive is on, so one thing is left.',
    '1. Press Enter. The shared folder opens in your browser.',
    '2. Does Google say you need access? Click Request access, and wait for the yes in your email.',
    '3. Click the folder\'s name at the top, then Organize, Add shortcut, My Drive.',
    'The shows then turn up here by themselves.',
  )
  : paragraphs(
    'You\'re invited to our shared shows. They come through Google Drive, which is free.',
    '1. Press Enter. The Google Drive page opens in your browser. Install it, and sign in with your own Google account.',
    '2. Come back here for the last step.',
    'You can watch TV and add your own shows in the meantime.',
  ));

function aboutCloud() {
  if (cloud.found) {
    const videos = `${cloud.videos} video${cloud.videos === 1 ? '' : 's'}`;
    const reading = cloud.reading ? `, reading ${cloud.reading} more` : '';
    return `${videos}${reading}. Drop mp4s in the "${esc(cloud.name)}" folder on your desktop, `
      + 'inside a channel folder like "201 Cartoons". They show up on everyone\'s TV.';
  }
  if (cloud.shortcut) {
    return paragraphs(
      'Almost there. The shortcut is in your Google Drive, but the folder isn\'t open to the TV yet.',
      '1. Press Enter. The shared folder opens in a window of its own.',
      '2. Do you see the shows in there? Close that window. They turn up here in a moment.',
      'Does it say you have no access? Then ask whoever shared the folder to add your Google account as Editor.',
    );
  }
  if (cloud.invited) return invitation();
  if (cloud.drive) {
    return 'Google Drive is on, but the shared folder isn\'t in it yet. If someone shared one with you, open Google Drive '
      + 'on the web and add a shortcut to it. If not, press Enter to make it, then share it.';
  }
  return 'Share channels through a free Google Drive folder. They stream, so they don\'t fill this PC. The steps are in HANDOFF.md.';
}

function aboutTogether() {
  if (settings.name) {
    return `On, as ${esc(settings.name)}. Your friends can see what you watch, invite you and ask to join you. `
      + 'Others with the shared folder can find you by your username. Press Enter to turn it off. Your username stays yours.';
  }
  const how = settings.lastName ? `Press Enter to turn it on as ${esc(settings.lastName)}.` : 'Off until you pick a username.';
  return `Add friends, see what they are watching, join them, and write to each other. ${how}`;
}

const aboutLook = () => (isAero()
  ? 'Frutiger Aero: glass, bubbles, sky and grass, like computers around 2007. Bright, round and glossy.'
  : paragraphs(
    'The original look, like satellite TV in the 2000s. Under Background you can also make it Chrome: polished grey metal.',
    'Click the logo for the idle screen.',
  ));

const aboutWallpaper = (id) => (id
  ? `</p><img class="wallpaper" src="wallpapers/${id}.jpg" alt=""><p>A real picture from 2007 by the studio Asadal (CC BY 4.0). `
    + 'Press Enter to use it. Click the logo for bubbles.'
  : paragraphs(
    'The normal background: sky, grass and bubbles.',
    'It has a little game, and so do the wallpapers. Click the logo at the top right in any menu, and the bubbles come loose. '
      + 'Drag them around, throw them, or click them to pop them. Click the logo again to stop.',
    'Press Enter to use it.',
  ));

// ---- the pages ----

/**
 * `screen` is the Settings screen itself: { open, leave, draw, refresh, openSizes, openColors, setFit, cameFrom }.
 * The rest comes from the TV, and `startup()` gives { version, commit, checks }.
 */
export function createPages(screen, { press, apply, loadLineup, shareState, openFriends, startup }) {
  const internetRow = {
    label: 'Internet',
    value: () => (internet.chosen ? 'Offline' : 'Automatic'),
    async press() {
      chooseOffline(!internet.chosen);
      screen.draw();
      await order('/api/settings', { offline: internet.chosen });
      await loadLineup();
    },
    about: () => (internet.chosen
      ? 'Offline mode is on. The TV only plays videos on this PC and leaves the internet alone. That also means no updates.'
      : 'The TV uses the internet when there is some. Without it, offline mode turns itself on, '
        + 'and back off when the internet returns.'),
  };
  const cloudRow = {
    label: 'Shared cloud',
    value: () => (internet.mode === 'offline' ? 'Offline' : cloud.found ? 'On' : 'Not set up'),
    async press() {
      await order('/api/cloud');
      await loadLineup();
      screen.refresh();
    },
    about: aboutCloud,
  };
  const togetherRow = {
    label: 'Watch together',
    value: () => settings.name || 'Off',
    press() {
      if (!settings.name && !settings.lastName) return openFriends(); // to pick a username
      if (settings.name) Object.assign(settings, { name: '', lastName: settings.name });
      else settings.name = settings.lastName;
      save();
      shareState();
    },
    about: aboutTogether,
  };
  const checkRow = {
    label: 'Check again',
    value: () => (startup().version ? `v${startup().version}` : ''),
    press() {
      show('startup');
      order('/api/startup');
    },
    about() {
      const { version, commit } = startup();
      const what = 'Runs the startup checks again: internet, updates, shows and which YouTube streams are online.';
      return version ? paragraphs(what, `This is ${esc(NAME)} ${esc(version)}${commit ? `, build ${esc(commit)}` : ''}.`) : what;
    },
  };

  const main = {
    title: 'Settings',
    header() {
      if (internet.mode !== 'offline') return 'Online';
      return internet.chosen ? 'Offline mode, chosen here' : 'Offline mode, no internet';
    },
    rows: [
      internetRow,
      cloudRow,
      {
        label: 'Look',
        value: () => LOOKS[lookNow()],
        press: () => screen.open(look),
        about: () => paragraphs(
          aboutLook(),
          'Press Enter to pick another look, or to give it your own colors. It only changes your own TV.',
        ),
      },
      {
        label: 'Picture',
        value: () => (settings.format === 'fit' ? sizeOf(settings.size).name : FORMATS[settings.format]),
        press: () => screen.open(picture),
        about: () => 'Picture shape, fitting a CRT or another screen, and the old TV look.',
      },
      togetherRow,
      {
        label: 'Sounds',
        value: () => '',
        press: () => screen.open(sounds),
        about: () => 'The sounds of the main menu and of the chat: how loud, which ones, and on or off.',
      },
      checkRow,
      {
        label: 'Main menu',
        value: () => '',
        press: toMenu,
        about: () => 'Turns the TV off and goes back to the bubble. Q does the same from anywhere.',
      },
      { get label() { return screen.cameFrom() === 'guide' ? 'Back to Guide' : 'Back to TV'; }, press: screen.leave },
    ],
    /** Under the text: which streams were on when the TV started. */
    below() {
      const streams = startup().checks?.steps.find((step) => step.id === 'streams')?.items ?? [];
      if (!streams.length || internet.mode !== 'online') return '';
      const list = streams.map(({ state, name }) =>
        `<div class="${state}"><i></i><span>${esc(name)}</span><em>${STREAM[state]}</em></div>`);
      return `<div class="streams"><b>Live streams at the last check</b>${list.join('')}</div>`;
    },
  };

  const picture = {
    title: 'Picture',
    row: 'Picture',
    back: main,
    header: () => `This window: ${windowSize().slice(0, 2).map((n) => Math.round(n * devicePixelRatio)).join(' x ')}`,
    rows: [
      {
        label: 'Picture',
        value: () => FORMATS[settings.format],
        press: () => press('format'),
        about: () => 'How a show that is not 4:3 fits the TV. YouTube channels are left as they are.',
      },
      {
        label: 'Screen size',
        value: () => sizeOf(settings.size).name,
        press: screen.openSizes,
        about: () => 'Fit the TV to a CRT, a wide screen, or one of a list of resolutions.',
      },
      {
        label: 'Shape',
        value: () => SHAPES[settings.shape],
        press: () => screen.setFit({ shape: next(Object.keys(SHAPES), settings.shape) }),
        about: () => 'Keep is right for most screens. If everything looks squeezed on a CRT, choose Stretch: '
          + 'it stretches the TV over the whole window.',
      },
      {
        label: 'CRT edges',
        value: () => EDGES[settings.edges][0],
        press: () => screen.setFit({ edges: next(Object.keys(EDGES), settings.edges) }),
        about: () => 'Old TVs hide the outer edge of the picture. If something is cut off, go up a size until you can see it all.',
      },
      {
        label: 'Old TV look',
        value: () => (settings.scanlines ? 'On' : 'Off'),
        press: () => press('scanlines'),
        about: () => 'Adds scan lines like an old tube TV. YouTube channels are left as they are.',
      },
      { label: 'Back to Settings', press: screen.leave },
    ],
  };

  const look = {
    title: 'Look',
    row: 'Look',
    back: main,
    header: ({ part, label }) => `${LOOKS[lookNow()]}${part ? `: ${label}` : ''}`,
    rows: [
      {
        label: 'Look',
        value: () => LOOKS[lookNow()],
        press() {
          settings.look = next(Object.keys(LOOKS), lookNow());
          apply();
          save();
        },
        about: () => paragraphs(
          aboutLook(),
          'Press Enter for the next look. Each look keeps its own colors, and it only changes your own TV.',
        ),
      },
      {
        label: 'Wallpaper',
        isThere: isAero,
        value: () => WALLPAPERS[wallpaperNow()],
        press: () => screen.open(wallpaper),
        about: () => paragraphs(
          'Backgrounds for Frutiger Aero: the one with the bubbles, and pictures from 2007.',
          'Press Enter to see them.',
        ),
      },
      { label: 'Background', part: 'main', value: () => colorName('main'), press: () => screen.openColors('main') },
      { label: 'Highlight', part: 'accent', value: () => colorName('accent'), press: () => screen.openColors('accent') },
      {
        label: 'Surprise me',
        press: surprise,
        about: () => paragraphs(
          'Two colors at random. Press Enter again for other ones.',
          `Now: ${esc(colorName('main'))} with ${esc(colorName('accent'))}.`,
        ),
      },
      {
        label: 'Normal colors',
        press: normalColors,
        about: () => `Puts back the colors ${LOOKS[lookNow()]} came with. Your other looks keep theirs.`,
      },
      { label: 'Back to Settings', press: screen.leave },
    ],
  };

  const wallpaper = {
    title: 'Frutiger Aero',
    row: 'Wallpaper',
    back: look,
    startAt: () => Object.keys(WALLPAPERS).indexOf(wallpaperNow()),
    header: ({ label }) => label,
    rows: [
      ...Object.entries(WALLPAPERS).map(([id, name]) => ({
        label: name,
        value: () => (isAero() && wallpaperNow() === id ? 'In use' : ''),
        press() {
          Object.assign(settings, { look: 'aero', wallpaper: id });
          apply();
          save();
        },
        about: () => aboutWallpaper(id),
      })),
      { label: 'Back to Look', press: screen.leave },
    ],
  };

  const sounds = {
    title: 'Sounds',
    row: 'Sounds',
    back: main,
    header: () => `Main menu: ${LOOKS[soundsNow()]}`,
    rows: [
      {
        label: 'Menu volume',
        value: menuWords,
        press() {
          nextMenuLevel();
          sample();
        },
        about: () => paragraphs(
          'Each press is a bit louder, and after 100% the menu is silent.',
          'The TV has its own volume. In the menu itself + and - do this too, and M turns it off.',
        ),
      },
      {
        label: 'Style',
        value: () => LOOKS[settings.menuSounds] ?? 'Automatic',
        press() {
          settings.menuSounds = next(['', ...Object.keys(LOOKS)], settings.menuSounds);
          save();
          sample();
        },
        about: () => paragraphs(
          'Each look has its own sounds for the main menu. Automatic goes with the look you have.',
          'Do you like the other ones better? Pick them here, and keep your look.',
        ),
      },
      {
        label: 'Chat sounds',
        value: () => (soundsOn() ? 'On' : 'Off'),
        press() {
          setSounds(!soundsOn());
          playSound('message');
        },
        about: () => 'A short sound when a message or a reaction comes in while you watch together.',
      },
      { label: 'Back to Settings', press: screen.leave },
    ],
  };

  return { main };
}

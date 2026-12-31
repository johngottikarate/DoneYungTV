import { airings, nowPlaying, mayFinish } from './schedule.js';
import { blockLabel, toBlocks } from './blocks.js';
import { icons } from './icons.js';
import { demoStations } from './demo.js';
import { createYouTube } from './youtube.js';
import { createTwitch } from './twitch.js';
import { SIZES, aboutSize, sizeOf } from './sizes.js';
import { createChat } from './chat.js';
import { MAX_TEXT, createTogether } from './together.js';
import { SLOWER, createSync } from './sync.js';
import { createFriends, howLong } from './friends.js';
import { createPeopleScreen } from './people.js';
import { createOnDemand, libraryOf } from './ondemand.js';
import { MAX_NAME } from './names.js';
import { NAME } from './brand.js';
import { logo as ourLogo } from './logo.js';
import { genreName, genreOf, genresOf } from './genres.js';
import { createPictures, isPhoto, pictureOf, readPicture } from './pictures.js';
import { createCopies, createCounter, createProfile } from './profiles.js';
import { createGoLive, createLiveStations } from './golive.js';
import { createProfileScreen } from './profile-screen.js';
import { createReactions, readReaction } from './reactions.js';
import { SOUND_SETTING, playSound } from './sounds.js';
import { createBubbles } from './bubbles.js';
import { createSaver } from './saver.js';
import { createGifs, gifPicture, readGif } from './gifs.js';
import { connect, order, startupScreen } from './startup.js';
import { COLORS, COLUMNS, PARTS, colorOf, ownColor, recolor, slidersOf } from './colors.js';
import { EDGES, SHAPES, setScreen, windowSize } from './screen.js';

const $ = (id) => document.getElementById(id);
const [tv, picture, video, testcard, notice, guideEl, detailsEl, settingsEl, startupEl, banner, entry, volumeEl, toastEl] =
  ['tv', 'picture', 'video', 'testcard', 'notice', 'guide', 'details', 'settings', 'startup', 'banner', 'entry', 'volume', 'toast'].map($);

const HALF_HOUR = 1800;
const WINDOW = 3 * HALF_HOUR; // the guide shows 90 minutes at a time...
const ROWS = 5; //              ...and five channels
const PALETTE = ['#ff8a1f', '#5aa9ff', '#4fc36b', '#e2483d', '#ffd23f', '#c86bff', '#35c9c0'];

document.title = NAME; // also the name of the window
$('logo').innerHTML = ourLogo();
const saved = JSON.parse(localStorage.getItem('oldschool-tv') ?? '{}');
const settings = { channel: null, volume: 0.7, sync: true, format: 'fit', scanlines: false, name: '', lastName: '', picture: '', photo: '', size: 'classic', look: 'original', wallpaper: '', colors: {}, shape: 'keep', edges: saved.size === 'crt' ? 'medium' : 'none', ...saved };
const save = () => localStorage.setItem('oldschool-tv', JSON.stringify(settings));
// Chrome was a look of its own before it became a color of the original look. Whoever had it keeps it.
if (settings.look === 'chrome') Object.assign(settings, { look: 'original', colors: { ...settings.colors, original: { ...settings.colors?.chrome, main: 'chrome' } } });

let stations = []; //  every channel: the lineup, and friends who are live
let lineup = [];
let demo = false;
let cloud = {}; // { drive, found, videos, reading } for the folder we share in Google Drive
let version = ''; // of the app, like 0.1.0
let commit = ''; // and the exact change it has, to compare two TVs in between versions
let update = null; // the newest change that's waiting for a restart
let internet = { mode: 'online', chosen: false }; // chosen = offline mode was picked in Settings
let current = null; //  the station we are tuned to
let previous = null; // number of the channel before it, for PREV
let playing = null; //  { episode, start, end, live } being shown
let screen = 'startup';
const guide = { from: 0, station: null, airing: null, top: 0, category: 'all', menu: null }; // menu: the row picked in the list of genres, or null when it's closed
let details = null; //  { station, airing, item, times, pick }; pick is the row in All Episodes
let bannerIcon = 0;

// ---- helpers ---------------------------------------------------------------

const now = () => Date.now() / 1000;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clock = (t) => new Date(t * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const day = (t) => { const d = new Date(t * 1000); return `${d.getMonth() + 1}/${d.getDate()}`; };
const weekday = (t) => `${new Date(t * 1000).toLocaleDateString('en-US', { weekday: 'short' })} ${day(t)}`;
const length = (s) => { const m = Math.max(1, Math.round(s / 60)); return [m >= 60 && `${Math.floor(m / 60)} hr${m >= 120 ? 's' : ''}`, m % 60 && `${m % 60} min`].filter(Boolean).join(' '); };
const sameAiring = (a, b) => Boolean(a && b) && a.episode.id === b.episode.id && Math.abs(a.start - b.start) < 0.5;

/** One line of guide copy, worded the way the old guide did it. */
function about(e) {
  const aired = e.airdate && new Date(`${e.airdate}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const facts = [e.season != null && `Season ${e.season}, Episode ${e.episode}`, aired].filter(Boolean).join(', ');
  return [`${e.show}.`, e.title && `"${e.title}"`, facts && `(${facts})`, e.description].filter(Boolean).join(' ');
}
/** How an episode is listed when you are choosing one. */
const episodeName = (e) => [e.show, e.season != null && `S${e.season} E${e.episode}`, e.title].filter(Boolean).join('  ');
const logo = (s) => `<div class="logo" style="--c:${esc(s.color ?? PALETTE[s.number % PALETTE.length])}">${s.logo ? `<img src="${esc(s.logo)}" alt="">` : `<b>${esc(s.callsign)}</b>`}</div>`;

/** How wide text is, in units of its own font size. */
const pen = document.createElement('canvas').getContext('2d');
const widths = new Map();
function textWidth(text) {
  if (!widths.has(text)) {
    pen.font = `500 100px ${getComputedStyle(document.body).fontFamily}`;
    widths.set(text, pen.measureText(text).width / 100);
  }
  return widths.get(text);
}
/** The first [font size, line count] that shows all of the text in `width` rem, or null. */
function fitText(text, width, sizes) {
  return sizes.find(([size, maxLines]) => {
    const room = width / size / 1.03; // a little slack for rounding
    let lines = 1;
    let line = '';
    for (const word of text.split(' ')) {
      if (textWidth(word) > room) return false;
      const longer = line ? `${line} ${word}` : word;
      if (textWidth(longer) > room) { lines++; line = word; } else line = longer;
    }
    return lines <= maxLines;
  }) ?? null;
}
/** Can you tell what this is? True if it fits, or if two lines show a good part of it before the "...". */
const MIN_LETTERS = 12;
function legible(text, width) {
  if (fitText(text, width, CELL_SIZES)) return true;
  let shown = '';
  for (const word of text.split(' ')) {
    const more = shown ? `${shown} ${word}` : word;
    if (!fitText(more, width, CELL_SIZES)) break;
    shown = more;
  }
  return shown.length >= MIN_LETTERS;
}
const CELL_SIZES = [[1.35, 1], [1.15, 2], [1.05, 2]];
const CELL_PADDING = 1.7;
const fitStyle = (text, width, sizes) => { const [size, lines] = fitText(text, width, sizes) ?? sizes.at(-1); return `font-size:${size}rem;-webkit-line-clamp:${lines}`; };

/** Only touch the page when something changed, so clicks are never lost to a redraw. */
function paint(el, html) {
  if (el.painted !== html) { el.innerHTML = html; el.painted = html; }
}
function flash(el, ms) {
  el.hidden = false;
  clearTimeout(el.timer);
  el.timer = setTimeout(() => { el.hidden = true; }, ms);
}
function toast(text, ms = 1800) { volumeEl.hidden = true; toastEl.classList.remove('ask'); toastEl.textContent = text; flash(toastEl, ms); }
/** Someone invites you or wants to join: a pop-up with Accept and Decline, on any screen. */
function askToast(p, text) {
  toast('', 15000);
  toastEl.classList.add('ask');
  toastEl.dataset.from = p.id;
  toastEl.innerHTML = `${pictureOf(p.picture, p.name)}<span><b>${esc(p.name)}</b> ${text}</span><button type="button" tabindex="-1" class="cell on" data-chat="yes" data-who="${esc(p.id)}"><span>Accept (J)</span></button><button type="button" tabindex="-1" class="cell" data-chat="no" data-who="${esc(p.id)}"><span>Decline (N)</span></button>`;
}
function show(name) {
  screen = tv.dataset.screen = name;
  if (name !== 'tv') banner.hidden = true;
  fitYouTube();
  setTimeout(tellUpdate);
  bubbles?.look();
}
let toldUpdate = null;
/** Says once that there's an update. The guide has its own button for it, so there it waits until you go on. */
function tellUpdate() {
  if (!update || update === toldUpdate || restarting || ['guide', 'startup', 'off'].includes(screen)) return;
  toldUpdate = update;
  toast('There\'s an update. Press D to restart the TV', 12000);
}

// ---- picture ---------------------------------------------------------------

function setNotice(title, text = '') {
  notice.hidden = !title;
  if (title) paint(notice, `<b>${esc(title)}</b>${esc(text)}`);
}

/**
 * YouTube asks for two things: nothing may cover its player, and it may not be smaller than
 * 200x200. The CSS for .streaming moves the player out from under our banner and pop-ups.
 * In a window too small for the guide's little picture, the stream pauses until you're back.
 * Twitch has the same rules but wants 400x300, so it always pauses there.
 */
const inPlayer = (e) => Boolean(e?.youtube || e?.youtubeVideo || e?.twitch);
const isLiveStream = (e) => Boolean(e?.youtube || e?.twitch || e?.live);
const cramped = () => parseFloat(getComputedStyle(document.documentElement).fontSize) < 14.28;
function fitYouTube() {
  const streaming = inPlayer(playing?.episode);
  const tooSmall = streaming && (saver?.on || screen === 'startup' || (screen !== 'tv' && (playing.episode.twitch || cramped())));
  tv.classList.toggle('streaming', streaming);
  tv.classList.toggle('too-small', tooSmall);
  if (streaming) { if (tooSmall) web.pause(); else web.resume(); }
}
addEventListener('resize', () => { setScreen(tv, settings); fitYouTube(); saver.fit(); if (screen === 'settings') drawSettings(); });
/**
 * Keeps the size and place of our own window, so the TV opens the way you left it (lib/window.js).
 * There's no event for moving a window, so it looks every second.
 */
const WINDOW_KEY = 'oldschool-tv-window';
const inTab = matchMedia('(display-mode: browser)').matches; // an ordinary browser tab: not our window, so not ours to keep
const windowKept = () => { try { return JSON.parse(localStorage.getItem(WINDOW_KEY)) ?? {}; } catch { return {}; } };
const isFull = () => Boolean(document.fullscreenElement) || matchMedia('(display-mode: fullscreen)').matches;
/** The real screen the window is on, or the nearest one. Not `screen`: in this file that's the menu that's open. */
function monitor() {
  const { availLeft: left = 0, availTop: top = 0, availWidth: width, availHeight: height } = window.screen;
  return { left, top, width, height, has: (x, y) => x > left - 20 && y > top - 20 && x < left + width - 100 && y < top + height - 100 };
}
function keepWindow() {
  if (document.hidden || inTab) return;
  const full = isFull();
  if (full) wasFull = false;
  else if (wasFull) return; // an update reloaded the page, which ends full screen. The next key or click brings it back
  const { outerWidth: width, outerHeight: height, screenX: x, screenY: y } = window;
  if (!full && (width < 320 || height < 240 || x < -30000)) return; // minimized
  const on = monitor();
  const kept = windowKept();
  const max = width >= on.width && height >= on.height;
  const next = full || max // then it keeps the size from before, and a place on this same screen
    ? { width: kept.width, height: kept.height, ...(on.has(kept.x, kept.y) ? { x: kept.x, y: kept.y } : { x: on.left + 60, y: on.top + 60 }), [full ? 'full' : 'max']: true }
    : { width, height, ...(on.has(x, y) ? { x, y } : {}) };
  if (JSON.stringify(next) !== JSON.stringify(kept)) try { localStorage.setItem(WINDOW_KEY, JSON.stringify(next)); } catch { /* no storage */ }
}
setInterval(keepWindow, 1000);

/** What Chrome leaves to us when it opens the window. */
setTimeout(() => {
  if (inTab || isFull() || screenX < -30000) return;
  const on = monitor();
  if (windowKept().max && !wasFull) { // it has no way to open an app window maximized
    if (outerWidth < on.width || outerHeight < on.height) { moveTo(on.left, on.top); resizeTo(on.width, on.height); }
  } else if (!on.has(screenX, screenY)) moveTo(on.left + 60, on.top + 60); // that screen is off or gone now, and it opens there anyway
}, 300);

let wasFull = Boolean(windowKept().full) && !isFull() && !inTab;
for (const type of ['keydown', 'pointerdown']) addEventListener(type, (e) => {
  if (!wasFull || !e.isTrusted || e.key === 'Escape') return;
  wasFull = false;
  if (!isFull() && e.key?.toLowerCase() !== 'f') document.documentElement.requestFullscreen?.().catch(() => {}); // F does it by itself
}, true);

function fullScreen() {
  wasFull = false;
  if (document.fullscreenElement) return document.exitFullscreen();
  if (!isFull()) return document.documentElement.requestFullscreen?.().catch(() => toast('Full screen is blocked here'));
  const { width = 1120, height = 880 } = windowKept(); // the window itself opened in full screen (lib/window.js), and a new size ends that
  resizeTo(width, height);
}

function play(airing, live = true, joined = false) {
  playing = airing && { ...airing, live, joined }; // joined: someone else started it, and we keep up with them
  setTimeout(shareState);
  fitYouTube();
  clearTimeout(picture.searching);
  setNotice(null);
  testcard.hidden = true;
  $('pig-channel').textContent = current.number;
  const { src, youtube: stream, youtubeVideo, twitch: channel, live: from } = airing?.episode ?? {};
  if (from) {
    if (playingLive === airing.episode.stream) return; // a new block in the guide, but the same stream
    stopLiveVideo();
    web.stop();
    video.removeAttribute('src');
    video.load();
    picture.classList.add('tuning');
    picture.searching = setTimeout(() => setNotice('Searching for satellite signal...', 'Please stand by. (771)'), 2500);
    playingLive = airing.episode.stream;
    if (from === together.me) showLive(from, new MediaStream(goLive.media.getVideoTracks())); // you hear it from the window itself
    else goLive.watch(from, airing.episode.stream);
    return;
  }
  stopLiveVideo();
  if (inPlayer(airing?.episode)) {
    const next = channel ? twitch : youtube;
    if (web !== next) { web.stop(); web = next; }
    video.removeAttribute('src');
    video.load();
    picture.classList.remove('tuning');
    if (web.showing(channel ?? stream)) return; // a new block in the guide, but the same stream
    picture.searching = setTimeout(() => { if ($('youtube').hidden) setNotice('Searching for satellite signal...', 'Please stand by. (771)'); }, 4000);
    if (youtubeVideo) youtube.play(youtubeVideo, live || joined ? Math.max(0, now() - airing.start) : 0);
    else web.play(channel ?? stream);
    return;
  }
  web.stop();
  if (!src) {
    video.removeAttribute('src');
    video.load();
    picture.classList.remove('tuning');
    testcard.hidden = false;
    const hint = internet.mode === 'offline' ? 'Offline mode plays the videos on this PC, and there are none yet. Add mp4s to the media folder.' : demo ? `Demo station. Add mp4s to media/${current.number} ${current.name}/ to go live.` : `No episodes yet. Add mp4s to this station's folder in media/.`;
    paint(testcard, `<div><b>${esc(airing?.episode.show ?? 'Off the air')}</b><small>${esc(hint)}</small></div>`);
    return;
  }
  picture.classList.add('tuning'); // black until the first frame is ready
  picture.searching = setTimeout(() => setNotice('Searching for satellite signal...', 'Please stand by. (771)'), 2500);
  video.src = src;
}
const WRONG_FORMAT = ['This program cannot be shown. (721)', 'The browser could not play this file. It needs to be an mp4 with H.264 video and AAC audio.'];
const playLive = () => play(nowPlaying(current, now()));
let playingLive = null; // id of the friend's stream that's on, or yours
function stopLiveVideo() {
  if (!playingLive) return;
  playingLive = null;
  goLive.leave();
  video.srcObject = null;
}
function showLive(from, stream) {
  if (playing?.episode.live !== from || video.srcObject === stream) return;
  video.srcObject = stream;
}

// Browsers don't let a page make sound until you press or click something. So the TV
// starts with sound where that's allowed, and otherwise starts silent and turns the
// sound on at the first key or click.
let silenced = false;
let soundOnAt = -Infinity;
function startVideo() {
  if (saver.on) return; // it starts when that ends
  video.play().catch((err) => {
    if (err.name !== 'NotAllowedError') return;
    if (video.muted) return toast('Press any key to start the picture', 6000);
    silenced = video.muted = true;
    toast('Press any key for sound', 6000);
    startVideo();
  });
}
function allowSound() {
  if (!silenced) return;
  silenced = video.muted = false;
  soundOnAt = performance.now();
  toastEl.hidden = true;
  applySettings();
  if (video.readyState) startVideo();
}
// Capture, so the sound is on before the key or click does its own job.
addEventListener('keydown', (e) => { if (!['Escape', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) allowSound(); }, true);
addEventListener('click', allowSound, true);

const playerEvents = (site) => ({
  ready() { clearTimeout(picture.searching); setNotice(null); if (saver.on) web.pause(); },
  blocked() { // same rule as for videos: start silent, and add the sound at the first key or click
    if (video.muted) return toast('Press any key to start the picture', 6000);
    silenced = video.muted = true;
    applySettings();
    web.resume();
    toast('Press any key for sound', 6000);
  },
  ended() {
    if (playing?.episode.youtubeVideo) { if (!playing.live) playLive(); return; } // on the guide's clock, the next one starts by itself
    web.stop();
    setNotice('This station is off the air.', `The ${site} stream has ended. It may have moved to a new link.`);
  },
  error(code) {
    clearTimeout(picture.searching);
    web.stop();
    setNotice('This program cannot be shown. (721)', code == null ? `${site} did not answer. Check your internet connection.` : playing?.episode.youtubeVideo ? `YouTube could not play this video. It may be gone, or not allowed outside YouTube. (${code})` : `YouTube could not play this stream. It may have ended or moved. (${code})`);
    if (code != null && playing?.episode.youtubeVideo && (playing.live || playing.tries)) picture.searching = setTimeout(skipAhead, 6000);
  },
});
/** A video that doesn't play, like a movie that isn't free anymore, would leave the channel empty for hours. So the next one starts early. */
function skipAhead() {
  const { end, after = end, tries = 0 } = playing;
  const next = airings(current, after, after + 1)[0];
  if (!next || next.episode.id === playing.episode.id || tries >= 4) return;
  play({ episode: next.episode, start: now(), end: now() + next.episode.duration, after: next.end, tries: tries + 1 }, false);
  if (screen === 'tv') showBanner(true);
}
const youtube = createYouTube($('youtube'), playerEvents('YouTube'));
const twitch = createTwitch($('youtube'), playerEvents('Twitch')); // the same spot on the screen: only one is on at a time
let web = youtube; // the one that's on
// Clicking YouTube's player pauses it and hands it the keyboard. Nothing may cover the player to stop
// that, so take the keyboard back, start it again, and do what a click on any other picture does.
addEventListener('blur', () => setTimeout(() => {
  if (document.activeElement?.closest?.('#youtube') == null) return;
  document.activeElement.blur();
  window.focus();
  if (document.hidden) return; // it was one of YouTube's own links, and that page is open now
  web.clicked();
  allowSound();
  if (screen === 'tv') press('info');
}, 200));

video.addEventListener('loadedmetadata', () => {
  if (!video.srcObject && (playing?.live || playing?.joined)) video.currentTime = Math.min(Math.max(0, now() - playing.start), Math.max(0, video.duration - 0.2));
  startVideo();
});
video.addEventListener('playing', () => {
  clearTimeout(picture.searching);
  // Sound but no picture: the browser knows the audio format and not the video one.
  if (video.videoWidth) setNotice(null); else setNotice(...WRONG_FORMAT);
  picture.classList.remove('tuning');
});
video.addEventListener('error', () => {
  if (!video.getAttribute('src')) return;
  clearTimeout(picture.searching);
  if (playing?.episode.cloud && video.error?.code !== MediaError.MEDIA_ERR_DECODE) return setNotice(WRONG_FORMAT[0], 'This one is in our Google Drive folder. Drive did not answer, or the video is not an mp4 with H.264 and AAC.');
  setNotice(WRONG_FORMAT[0], /^https:/.test(playing?.episode.src) ? 'It streams from the web, and the site did not answer. Check your internet connection.' : WRONG_FORMAT[1]);
});
video.addEventListener('ended', () => { if (playing && !playing.live) playLive(); });

function tune(station) {
  if (!station) return;
  if (station !== current || !playing?.live) stopFollowing();
  if (station !== current) {
    if (current) previous = current.number;
    current = station;
    if (!station.stream) { settings.channel = station.number; save(); } // a stream is gone tomorrow
    playLive();
  } else if (!playing?.live) {
    playLive();
  }
  bannerIcon = 0;
  showBanner(true);
}

function channelStep(step) {
  const i = stations.indexOf(current);
  tune(stations[(i + step + stations.length) % stations.length]);
}

// ---- channel banner --------------------------------------------------------

const ACTIONS = [
  ['guide', 'Guide', () => openGuide()],
  ['info', 'Program details', () => playing && openDetails(current, playing)],
  ['episodes', 'All episodes', () => openEpisodes(current)],
  ['previous', 'Previous channel', () => press('previous')],
  ['rate', 'Rate and review (Y)', () => press('rate')],
  ['restart', 'Watch from the beginning', () => watch(current, playing?.episode)],
  ['sound', 'Volume', () => press('volume')],
  ['format', 'Picture format', () => press('format')],
  ['scanlines', 'Old TV look', () => press('scanlines')],
  ['fullscreen', 'Full screen', () => press('fullscreen')],
  ['together', 'Watch together', () => press('together')],
  ['settings', 'Settings', () => openSettings()],
];

function drawBanner() {
  const e = playing?.episode;
  const time = !playing ? '' : e.youtube ? 'Live on YouTube' : e.twitch ? 'Live on Twitch' : e.live ? 'Live' : playing.live ? `${clock(playing.start)} to ${clock(playing.end)}` : 'From the beginning';
  paint(banner, `
    <div class="side">${logo(current)}<div>${esc(current.callsign)}</div><div>${current.number}</div></div>
    <div class="main">
      <div class="line"><span>${esc(current.name)}</span><span>${weekday(now())}</span><span>${clock(now())}</span></div>
      <h1 style="${fitStyle(e?.show ?? '', 44, [[2.1, 1], [1.8, 1], [1.5, 1]])}">${esc(e?.show ?? 'Off the air')}</h1>
      <div class="line sub"><span>${esc(e?.rating ?? 'No Rating')}</span>${whoLine()}<span>${time}</span></div>
      <div class="icons">${ACTIONS.map(([icon, label], i) => `<button type="button" tabindex="-1" data-action="${i}" title="${label}" aria-label="${label}" class="${i === bannerIcon ? 'on' : ''}">${icons[icon]}</button>`).join('')}</div>
    </div>
    ${banner.full && e && about(e) !== `${e.show}.` ? `<div class="more"><p>${esc(about(e))}</p></div>` : ''}`);
}
function showBanner(full) {
  if (screen !== 'tv') return;
  banner.full = full;
  drawBanner();
  flash(banner, full ? 9000 : 5000);
}

// ---- guide -----------------------------------------------------------------

const listed = () => (guide.category === 'all' ? stations : stations.filter((s) => genreOf(s) === guide.category));
const earliest = () => Math.floor(now() / HALF_HOUR) * HALF_HOUR;

function focusGuide(station, time) {
  guide.station = station;
  guide.airing = station ? nowPlaying(station, time) : null;
  const row = listed().indexOf(station);
  if (row < guide.top) guide.top = Math.max(0, row);
  if (row >= guide.top + ROWS) guide.top = row - ROWS + 1;
}
function openGuide() {
  if (!listed().includes(current)) guide.category = 'all';
  guide.from = earliest();
  guide.top = Math.max(0, Math.min(listed().indexOf(current) - 1, listed().length - ROWS));
  focusGuide(current, now());
  show('guide');
  drawGuide();
}
/** The list of genres: opens it, on any screen, or closes it. */
function toggleGenres() {
  const open = screen === 'guide' && guide.menu !== null;
  if (screen !== 'guide') openGuide();
  guide.menu = open ? null : Math.max(0, genresOf(stations).findIndex((g) => g.id === guide.category));
  drawGuide();
}
function setGenre(genre) {
  guide.menu = null;
  if (!genre) return drawGuide();
  guide.category = genre.id;
  guide.top = 0;
  focusGuide(listed().includes(guide.station) ? guide.station : listed()[0], Math.max(now(), guide.from));
  drawGuide();
}
/** The moment that up/down lines up on: the visible start of the selected program. */
const guideTime = () => Math.max(guide.airing?.start ?? 0, guide.from, guide.from === earliest() ? now() : 0) + 0.01;

function guideMove(dx, dy) {
  const list = listed();
  if (dy) {
    const row = list.indexOf(guide.station) + dy;
    focusGuide(list[Math.abs(dy) > 1 ? Math.max(0, Math.min(row, list.length - 1)) : (row + list.length) % list.length], guideTime());
  } else if (guide.airing) {
    const a = guide.airing;
    if (dx > 0) {
      if (a.end > guide.from + WINDOW) guide.from += HALF_HOUR;
      else {
        focusGuide(guide.station, a.end + 0.01);
        while (guide.airing.start >= guide.from + WINDOW - 60) guide.from += HALF_HOUR;
      }
    } else if (a.start < guide.from) {
      guide.from = Math.max(earliest(), guide.from - HALF_HOUR);
    } else if (a.start > earliest()) {
      focusGuide(guide.station, a.start - 0.01);
      while (guide.airing.end <= guide.from + 60 && guide.from > earliest()) guide.from -= HALF_HOUR;
    }
  }
  drawGuide();
}
/** Nothing is locked to its time slot: on now joins in progress, anything else plays from the start. */
function guideSelect() {
  const a = guide.airing;
  if (!a || (a.start <= now() && now() < a.end)) { show('tv'); tune(guide.station); }
  else watch(guide.station, guide.airing.episode);
}

/** The program under the mouse. A shared cell holds several, so go by position. */
function pointAt(cell, x) {
  const box = cell.parentElement.getBoundingClientRect();
  const { channel, time, end } = cell.dataset;
  const t = guide.from + ((x - box.left) / box.width) * WINDOW;
  focusGuide(stations.find((s) => s.number === Number(channel)), end ? Math.max(Number(time) + 0.01, Math.min(t, Number(end) - 0.01)) : now());
}

/** The row at the bottom. The Friends screen has it too, because it's a tab of the guide. */
function iconRow(open) {
  const asks = settings.name ? together.people().filter((p) => friends.status(p.id) === 'asks').length : 0;
  const size = `<button type="button" tabindex="-1" data-size title="Screen size: ${sizeOf(settings.size).name}" aria-label="Screen size">${icons.size}</button>`;
  const star = `<button type="button" tabindex="-1" data-open="favorites" title="Favorites, ratings and reviews (U)" aria-label="Favorites, ratings and reviews" class="${open === 'favorites' ? 'on' : ''}">${icons.rate}</button>`;
  const golive = `<button type="button" tabindex="-1" data-live="key" title="${goLive.id ? "You're live. Stop streaming (L)" : 'Go live: share your screen with friends (L)'}" aria-label="Go live" class="${goLive.id ? 'on' : ''}">${icons.live}</button>`;
  const genre = `<button type="button" tabindex="-1" data-open="genres" title="Genres (C)" class="genre ${open === 'guide' ? 'on' : ''}">${icons[guide.category] ?? icons.variety}<span>${esc(genreName(guide.category))}</span></button>`;
  const demand = `<button type="button" tabindex="-1" data-open="ondemand" title="On Demand: start a movie or show whenever you like (B)" aria-label="On Demand" class="${open === 'ondemand' ? 'on' : ''}">${icons.ondemand}</button>`;
  return `${genre}${demand}${size}${star}${golive}
    <button type="button" tabindex="-1" data-open="friends" title="Friends (A)" aria-label="Friends" class="${open === 'friends' ? 'on' : ''}">${icons.together}${asks ? `<b class="count">${asks}</b>` : ''}</button><button type="button" tabindex="-1" data-open="settings" title="Settings" aria-label="Settings">${icons.settings}</button>`;
}
function drawGuide() {
  const { from, station, airing } = guide;
  const to = from + WINDOW;
  const list = listed();
  const at = (t) => ((t - from) / WINDOW) * 100;
  const e = airing?.episode;
  const rows = list.slice(guide.top, guide.top + ROWS).map((s) => {
    const rem = (seconds) => (seconds / WINDOW) * 46.4;
    const readable = (label, seconds) => legible(label, rem(seconds) - CELL_PADDING);
    const cells = toBlocks(airings(s, from, to), from, to, now(), readable).map((block) => {
      const first = block[0];
      const last = block.at(-1);
      const picked = s === station ? block.find((a) => sameAiring(a, airing)) : null;
      const left = Math.max(0, at(first.start));
      const width = Math.min(100, at(last.end)) - left;
      const room = (width / 100) * WINDOW;
      const counted = blockLabel(block, now(), picked);
      const label = !picked || readable(counted, room) ? counted : picked.episode.show;
      const cls = ['cell', first.start < from - 1 && 'from-before', last.end > to + 1 && 'goes-on', picked && 'on'];
      // Marks along the bottom show where each program in a shared cell begins and ends.
      const parts = block.length < 2 ? '' : block.map((a) => {
        const l = Math.max(0, at(a.start));
        return `<i class="part ${a === picked ? 'on' : ''}" style="left:${((l - left) / width) * 100}%;width:${((Math.min(100, at(a.end)) - l) / width) * 100}%"></i>`;
      }).join('');
      return `<button type="button" tabindex="-1" class="${cls.filter(Boolean).join(' ')}" data-channel="${s.number}" data-time="${first.start}" data-end="${last.end}" style="left:${left}%;width:${width}%"><span style="${fitStyle(label, rem(room) - CELL_PADDING, CELL_SIZES)}">${esc(label)}</span>${parts}</button>`;
    });
    const line = cells.join('') || `<button type="button" tabindex="-1" class="cell ${s === station ? 'on' : ''}" data-channel="${s.number}" data-time="0" style="left:0;width:100%"><span>Off the air</span></button>`;
    return `<div class="row-line ${s === station ? 'on' : ''}"><button type="button" tabindex="-1" class="chan" data-tune="${s.number}"><span>${s.number}</span><span>${esc(s.callsign)}</span></button><div class="cells">${line}</div></div>`;
  });
  const marker = 13.2 + 0.464 * at(now());
  paint(guideEl, `
    <div class="status">${station ? logo(station) : ''}
      <span class="list">${esc(genreName(guide.category))}</span>
      <span class="date">${weekday(now())}</span><span class="clock">${clock(now())}</span>
      <span class="station">${station ? `${esc(station.name)} ${station.number}` : ''}</span><span class="slot">${airing ? `${clock(airing.start)} to ${clock(airing.end)}` : ''}</span></div>
    <div class="about"><p>${e ? `${esc(e.show)}. [${esc(e.rating ?? 'No Rating')}] ${esc(about(e).slice(e.show.length + 2))}` : 'Nothing is scheduled on this station.'}</p></div>
    <div class="times"><span class="day">${day(from)}</span>${[0, 1, 2].map((i) => `<span style="left:${8.8 + (i * 46.4) / 3}rem">${clock(from + i * HALF_HOUR)}</span>`).join('')}</div>
    <div class="rows">${rows.join('')}</div>
    <div class="mode">${internet.mode === 'offline' ? '<span>Offline mode: only videos on this PC</span>' : `${update ? '<button type="button" tabindex="-1" class="who-line" data-restart="1">Update ready: press D to restart</button>' : ''}${whoLine()}`}</div>
    ${marker > 59.6 || now() < from ? '' : `<i class="now top" style="left:${marker.toFixed(1)}rem"></i><i class="now bottom" style="left:${marker.toFixed(1)}rem"></i>`}
    <div class="icons">${iconRow('guide')}</div>
    ${guide.menu === null ? '' : `<div class="genres" role="menu" aria-label="Genres">${genresOf(stations).map((g, i) => `<button type="button" tabindex="-1" role="menuitem" class="cell ${i === guide.menu ? 'on' : ''}" data-genre="${i}">${icons[g.id] ?? icons.variety}<span>${esc(g.name)}</span><em>${g.count}</em></button>`).join('')}</div>`}`);
  guideEl.querySelector('.genres .on')?.scrollIntoView({ block: 'nearest' });
}

// ---- program details -------------------------------------------------------

function openDetails(station, airing) {
  details = { station, airing, item: 1, times: null, pick: null, back: screen };
  show('details');
  drawDetails();
}
function openEpisodes(station) {
  const airing = station === current && playing ? playing : nowPlaying(station, now());
  if (!airing) return toast('No episodes on this station yet');
  openDetails(station, airing);
  menuSelect(EPISODES);
}
function closeDetails() {
  if (details.back === 'guide') { show('guide'); drawGuide(); } else if (details.back === 'ondemand') { show('ondemand'); onDemand.draw(); } else show('tv');
}
/** Plays any episode from the beginning, whatever the clock says. */
function watch(station, episode) {
  if (!episode) return;
  if (!episode.src && !episode.live) return toast('Demo program. Add your own mp4s to watch something');
  stopFollowing();
  show('tv');
  if (isLiveStream(episode)) return tune(station); // a live stream has no beginning to go back to
  if (station !== current) { previous = current.number; current = station; settings.channel = station.number; save(); }
  play({ episode, start: now(), end: now() + episode.duration }, false);
  bannerIcon = 0;
  showBanner(true);
}
// ---- On Demand -------------------------------------------------------------

let demandBack = 'guide'; // where it was opened, and where Esc goes
const onDemand = createOnDemand($('ondemand'), {
  paint, esc, icons, logo,
  lists: () => libraryOf(stations, isLiveStream),
  facts: ({ episodes: [e, ...more] }) => (more.length ? `${more.length + 1} episodes` : [e.rating, length(e.duration)].filter(Boolean).join(' - ')),
  about: ({ show: name, episodes }) => (episodes.length > 1 ? `${name}. ${episodes[0].description ?? `${episodes.length} episodes. Pick one to watch.`}` : about(episodes[0])),
  credit: (t) => credit(t.episodes[0]),
  /** A movie starts right away. A show opens its episodes, and I opens the details of either. */
  play({ station, episodes: [e, ...more] }, info) {
    if (!more.length && !info) return watch(station, e);
    openDetails(station, { episode: e, start: now(), end: now() + e.duration });
    if (more.length) menuSelect(EPISODES);
  },
  date: () => weekday(now()),
  clock: () => clock(now()),
  row: () => iconRow('ondemand'),
  fit: (text) => fitStyle(text, 23, CELL_SIZES),
  back: leaveOnDemand,
});
/** The B key, and the button under the guide. */
function openOnDemand() {
  if (screen === 'ondemand') return leaveOnDemand();
  demandBack = screen === 'tv' ? 'tv' : 'guide';
  show('ondemand');
  onDemand.open();
}
function leaveOnDemand() { if (demandBack === 'tv') show('tv'); else openGuide(); }

const MENU = [
  ['Go Back', closeDetails],
  [null, () => { details.times = details.pick = null; drawDetails(); }],
  ['View Channel', () => { show('tv'); tune(details.station); }],
  ['Watch From Start', () => watch(details.station, details.airing.episode)],
  ['All Episodes', () => {
    details.times = null;
    details.pick = Math.max(0, details.station.episodes.findIndex((e) => e.id === details.airing.episode.id));
    drawDetails();
  }],
  ['Other Times', () => {
    const { station, airing } = details;
    details.pick = null;
    details.times = airings(station, now(), now() + 7 * 86400).filter((a) => a.episode.id === airing.episode.id && !sameAiring(a, airing)).slice(0, 11);
    drawDetails();
  }],
  ['Rate and Review', () => rateShow(details.airing.episode.show)],
];
const EPISODES = 4; // where All Episodes sits in MENU
const LIST_ROWS = 8;
function pickMove(step) {
  details.pick = Math.max(0, Math.min(details.pick + step, details.station.episodes.length - 1));
  drawDetails();
}
function menuSelect(i) {
  if (!MENU[i]) return;
  details.item = i;
  MENU[i][1]();
}
function drawDetails() {
  const { station, airing, item, times, pick } = details;
  const e = airing.episode;
  if (pick != null) {
    const list = station.episodes;
    const top = Math.max(0, Math.min(pick - 3, list.length - LIST_ROWS));
    const rows = list.slice(top, top + LIST_ROWS).map((x, i) => `<button type="button" tabindex="-1" class="cell ${top + i === pick ? 'on' : ''}" data-pick="${top + i}"><span style="${fitStyle(episodeName(x), 32, [[1.35, 1], [1.15, 1], [1, 1]])}">${esc(episodeName(x))}</span></button>`);
    return drawPanel(`<div class="episodes">${rows.join('')}</div><p class="clip">${esc(about(list[pick]))}</p>${credit(list[pick])}`, `${pick + 1} of ${list.length}`);
  }
  const body = times
    ? `<p>${times.length ? times.map((a) => `${weekday(a.start)} &nbsp; ${clock(a.start)}`).join('<br>') : 'No other showings in the next 7 days.'}</p>`
    : `<dl><dt>Rating:</dt><dd>${esc(e.rating ?? 'No Rating')}</dd><dt>Start:</dt><dd>${clock(airing.start)}</dd><dt>Length:</dt><dd>${isLiveStream(e) ? 'Live stream' : length(e.duration)}</dd></dl><p class="clip long">${esc(about(e))}</p>${credit(e)}`;
  drawPanel(body, day(airing.start));
}
const credit = (e) => (e.source ? `<a class="credit" href="${esc(e.source)}" target="_blank" rel="noopener" tabindex="-1">Description from ${esc(new URL(e.source).hostname)}${/\bwikipedia\.org$/.test(new URL(e.source).hostname) ? ' (CC BY-SA)' : ''}</a>` : '');
function drawPanel(body, corner) {
  const { station, airing, item } = details;
  const e = airing.episode;
  paint(detailsEl, `
    <h1>${esc(e.show)}</h1>
    <ol>${MENU.map(([label], i) => `<li><i>${i}</i><button type="button" tabindex="-1" data-item="${i}" class="cell ${i === item ? 'on' : ''}"><span style="${fitStyle(label ?? e.show, 13.6, [[1.35, 1], [1.15, 1], [.92, 2]])}">${esc(label ?? e.show)}</span></button></li>`).join('')}</ol>
    ${logo(station)}
    <div class="panel"><header><span>${esc(station.callsign)} - ${station.number}</span><span>${corner}</span></header>${body}</div>`);
}

// ---- settings --------------------------------------------------------------

const FORMATS = { fit: 'Original', fill: 'Zoom', stretch: 'Stretch' };
let choice = 0;
let sizing = null; // { pick, back } while the list of screen sizes is open, on the Settings screen
let lastStartup = null;
/** For a TV that came as an .exe: the way into our shared folder, one step at a time. */
const invitation = () => (cloud.drive
  ? 'You\'re invited to our shared shows. Google Drive is on, so one thing is left.</p><p>1. Press Enter. The shared folder opens in your browser.</p><p>2. Does Google say you need access? Click Request access, and wait for the yes in your email.</p><p>3. Click the folder\'s name at the top, then Organize, Add shortcut, My Drive.</p><p>The shows then turn up here by themselves.'
  : 'You\'re invited to our shared shows. They come through Google Drive, which is free.</p><p>1. Press Enter. The Google Drive page opens in your browser. Install it, and sign in with your own Google account.</p><p>2. Come back here for the last step.</p><p>You can watch TV and add your own shows in the meantime.');
const LOOKS = { original: 'Original', aero: 'Frutiger Aero' }; // looks.css
const ABOUT_LOOK = {
  original: 'The original look, like satellite TV in the 2000s. Under Background you can also make it Chrome: polished grey metal.</p><p>Click the logo for the idle screen.',
  aero: 'Frutiger Aero: glass, bubbles, sky and grass, like computers around 2007. Bright, round and glossy.',
};
const lookNow = () => (Object.hasOwn(LOOKS, settings.look) ? settings.look : 'original');
const SETTINGS = [
  ['Internet', () => (internet.chosen ? 'Offline' : 'Automatic'), async () => {
    internet = { ...internet, chosen: !internet.chosen };
    drawSettings();
    await order('/api/settings', { offline: internet.chosen });
    await loadLineup();
  }, () => (internet.chosen
    ? 'Offline mode is on. The TV only plays videos on this PC and leaves the internet alone. That also means no updates.'
    : 'The TV uses the internet when there is some. Without it, offline mode turns itself on, and back off when the internet returns.')],
  ['Shared cloud', () => (internet.mode === 'offline' ? 'Offline' : cloud.found ? 'On' : 'Not set up'), async () => { await order('/api/cloud'); await loadLineup(); if (screen === 'settings') drawSettings(); }, () => (cloud.found
    ? `${cloud.videos} video${cloud.videos === 1 ? '' : 's'}${cloud.reading ? `, reading ${cloud.reading} more` : ''}. Drop mp4s in the "${esc(cloud.name)}" folder on your desktop, inside a channel folder like "201 Cartoons". They show up on everyone\'s TV.`
    : cloud.shortcut ? 'Almost there. The shortcut is in your Google Drive, but the folder isn\'t open to the TV yet.</p><p>1. Press Enter. The shared folder opens in a window of its own.</p><p>2. Do you see the shows in there? Close that window. They turn up here in a moment.</p><p>Does it say you have no access? Then ask whoever shared the folder to add your Google account as Editor.'
    : cloud.invited ? invitation()
    : cloud.drive ? 'Google Drive is on, but the shared folder isn\'t in it yet. If someone shared one with you, open Google Drive on the web and add a shortcut to it. If not, press Enter to make it, then share it.'
      : 'Share channels through a free Google Drive folder. They stream, so they don\'t fill this PC. The steps are in HANDOFF.md.')],
  ['Look', () => LOOKS[lookNow()], () => openSettings(LOOK), () => `${ABOUT_LOOK[lookNow()]}</p><p>Press Enter to pick another look, or to give it your own colors. It only changes your own TV.`],
  ['Picture', () => (settings.format === 'fit' ? sizeOf(settings.size).name : FORMATS[settings.format]), () => openSettings(PICTURE), () => 'Picture shape, fitting a CRT or another screen, and the old TV look.'],
  ['Watch together', () => settings.name || 'Off', () => { if (settings.name) { Object.assign(settings, { name: '', lastName: settings.name }); save(); shareState(); } else if (settings.lastName) { settings.name = settings.lastName; save(); shareState(); } else openFriends(); }, () => (settings.name
    ? `On, as ${esc(settings.name)}. Your friends can see what you watch, invite you and ask to join you. Others with the shared folder can find you by your username. Press Enter to turn it off. Your username stays yours.`
    : `Add friends, see what they are watching, join them, and write to each other. ${settings.lastName ? `Press Enter to turn it on as ${esc(settings.lastName)}.` : 'Off until you pick a username.'}`)],
  SOUND_SETTING,
  ['Check again', () => (version ? `v${version}` : ''), () => { show('startup'); order('/api/startup'); }, () => `Runs the startup checks again: internet, updates, shows and which YouTube streams are online.${version ? `</p><p>This is ${esc(NAME)} ${esc(version)}${commit ? `, build ${esc(commit)}` : ''}.` : ''}`],
  [() => (cameFrom === 'guide' ? 'Back to Guide' : 'Back to TV'), () => '', () => leaveSettings(), () => ''],
];
const next = (list, key) => list[(list.indexOf(key) + 1) % list.length];
const PICTURE = [
  ['Picture', () => FORMATS[settings.format], () => press('format'), () => 'How a show that is not 4:3 fits the TV. YouTube channels are left as they are.'],
  ['Screen size', () => sizeOf(settings.size).name, () => openSizes(), () => 'Fit the TV to a CRT, a wide screen, or one of a list of resolutions.'],
  ['Shape', () => SHAPES[settings.shape], () => setFit({ shape: next(Object.keys(SHAPES), settings.shape) }), () => 'Keep is right for most screens. If everything looks squeezed on a CRT, choose Stretch: it stretches the TV over the whole window.'],
  ['CRT edges', () => EDGES[settings.edges][0], () => setFit({ edges: next(Object.keys(EDGES), settings.edges) }), () => 'Old TVs hide the outer edge of the picture. If something is cut off, go up a size until you can see it all.'],
  ['Old TV look', () => (settings.scanlines ? 'On' : 'Off'), () => press('scanlines'), () => 'Adds scan lines like an old tube TV. YouTube channels are left as they are.'],
  ['Back to Settings', () => '', () => leaveSettings(), () => ''],
];
// ---- the look, and its colors ----
const PART_NAMES = { main: 'Background', accent: 'Highlight' };
const picksNow = () => ({ ...settings.colors?.[lookNow()] });
/** Chrome is a background of the original look. It has its own textures and shapes too, so in looks.css it's written like a look. */
const CHROME = { id: 'chrome', name: 'Chrome' };
const styleNow = () => (lookNow() === 'original' && picksNow().main === CHROME.id ? 'chrome' : lookNow());
const colorsFor = (part) => (part === 'main' && lookNow() === 'original' ? [...COLORS, CHROME] : COLORS);
/** Frutiger Aero's own pictures. All real ones from 2007, by the studio Asadal: see wallpapers/CREDITS.md. Bubble mode works on all of them. */
const WALLPAPERS = { '': 'Bubbles', meadow: 'Meadow', plane: 'Paper Plane', river: 'River', sunflower: 'Sunflower', water: 'Water' };
const wallpaperNow = () => (lookNow() === 'aero' && Object.hasOwn(WALLPAPERS, settings.wallpaper) ? settings.wallpaper : '');
/** Puts the look, its wallpaper and bubble mode on the page. The colors are read from the page, so they come after. */
function showLook(recolored = false) {
  const { dataset } = document.documentElement;
  const want = { look: styleNow(), wallpaper: wallpaperNow(), bubbles: bubbles?.on ? 'on' : '' };
  if (bubbles?.on && !canBubble()) { bubbles.stop(); want.bubbles = ''; drawPopped(); }
  if (!recolored && Object.entries(want).every(([key, value]) => (dataset[key] ?? '') === value)) return;
  for (const [key, value] of Object.entries(want)) if (value) dataset[key] = value; else delete dataset[key];
  colorTv();
}

// ---- bubble mode: a click on the logo (bubbles.js) ----
const canBubble = () => lookNow() === 'aero';
const drawPopped = () => { $('popped').hidden = !bubbles?.on; $('popped').textContent = bubbles?.count ? `${bubbles.count} popped` : 'Click a bubble to pop it, or drag it'; };
var bubbles = createBubbles($('bubbles'), { // var: the first screen shows before this line
  area() {
    if (['tv', 'off', 'startup'].includes(screen)) return null;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const all = $('bubbles').getBoundingClientRect();
    const p = $('picture').getBoundingClientRect();
    const edge = 0.3;
    return { rem, edge: Boolean(wallpaperNow()), w: all.width / rem, h: all.height / rem, wall: { x: (p.left - all.left) / rem - edge, y: (p.top - all.top) / rem - edge, w: p.width / rem + edge * 2, h: p.height / rem + edge * 2 } };
  },
  popped() { playSound('pop', { volume: settings.volume, muted: video.muted }); drawPopped(); },
});
function bubbleMode() {
  if (!canBubble()) return;
  if (bubbles.on) bubbles.stop(); else bubbles.start();
  showLook();
  drawPopped();
}

// ---- the idle screen: a click on the logo in the Original look (saver.js) ----
var saver = createSaver($('saver'), () => $('logo').querySelector('svg')); // var: see bubbles
let savedAt = 0;
function startSaver() {
  document.activeElement?.blur?.();
  savedAt = now();
  saver.start();
  tv.classList.add('saving');
  fitYouTube(); // pauses it
  video.pause();
}
/** Back to where you were. What's live goes on at live, and your own episode where it stopped. */
function stopSaver() {
  const away = now() - savedAt;
  saver.stop();
  tv.classList.remove('saving');
  if (inPlayer(playing?.episode) && (playing.live || playing.joined) && away > 5) {
    web.stop();
    if (playing.live) playLive(); else play(playing, false, true);
  } else {
    fitYouTube();
    if (video.srcObject || video.getAttribute('src')) startVideo();
  }
}
const logoClick = () => (canBubble() ? bubbleMode() : startSaver());
addEventListener('keydown', (e) => { // capture: the key that ends it does nothing else
  if (!saver.on || e.ctrlKey || e.metaKey || e.altKey || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const key = KEYS[e.key.toLowerCase()];
  if (key === 'fullscreen') return fullScreen(); // it only gets bigger
  stopSaver();
  if (!toastEl.hidden && ['join', 'decline', 'update'].includes(key)) press(key); // what the message asked for
}, true);
const partOf = (row) => (page === LOOK ? { Background: 'main', Highlight: 'accent' }[page[row][0]] : null);
let coloring = null; // { part, at, was } while you go through the colors. `at` past the last color is one of the sliders
const SLIDERS = [['hue', 'Color', 360, 5], ['strong', 'Strength', 100, 5], ['bright', 'Brightness', 100, 5]];
let lookColors = {}; // the look's own colors, as its CSS has them
let plainColors = {}; // and without Chrome
/** Puts the picked colors over the ones from the look. */
function colorTv() {
  const { style } = document.documentElement;
  const names = [...Object.values(PARTS).flat(), '--on', '--on-shade'];
  for (const name of names) style.removeProperty(name);
  const read = () => { const css = getComputedStyle(document.documentElement); return Object.fromEntries(names.map((name) => [name, css.getPropertyValue(name).trim()])); };
  plainColors = lookColors = read();
  const { dataset } = document.documentElement;
  if (dataset.look === 'chrome') { dataset.look = 'original'; plainColors = read(); dataset.look = 'chrome'; }
  for (const [name, value] of Object.entries(recolor(lookColors, picksNow()))) style.setProperty(name, value);
}
function pickColor(part, id) {
  const picks = picksNow();
  if (id) picks[part] = id; else delete picks[part];
  settings.colors = { ...settings.colors, [lookNow()]: picks };
  showLook(true);
  save();
}
const swatches = new Map();
/** What a color looks like in this look. One that goes from one color to another shows both ends. */
function swatch(part, id) {
  if (id === CHROME.id) return 'linear-gradient(180deg, #ffffff, #d5dade 46%, #a9b0b7 52%, #e2e6ea)';
  const key = `${part === 'main' ? lookNow() : styleNow()} ${part} ${id}`;
  if (!swatches.has(key)) {
    const c = recolor(part === 'main' ? plainColors : lookColors, { [part]: id });
    const { from, to } = colorOf(id);
    swatches.set(key, part === 'accent' ? c['--highlight'] : from === to ? `linear-gradient(135deg, ${c['--edge']}, ${c['--bg']} 45%)` : `linear-gradient(135deg, ${from}, ${to})`);
  }
  return swatches.get(key);
}
function openColors(part) { coloring = { part, at: Math.max(0, colorsFor(part).findIndex((c) => c.id === picksNow()[part])), was: picksNow()[part] }; if (picksNow()[part]?.startsWith('own:')) coloring.at = colorsFor(part).length; drawSettings(); }
function closeColors(keep) { if (!keep) pickColor(coloring.part, coloring.was); coloring = null; drawSettings(); }
function slide(part, i, to) {
  const now = slidersOf(picksNow()[part]);
  const [key, , max] = SLIDERS[i];
  now[key] = key === 'hue' ? (to + 360) % 360 : Math.max(0, Math.min(to, max));
  if (key === 'hue' && !now.strong) now.strong = 50; // a grey has no color to change
  pickColor(part, ownColor(now));
  drawSettings();
}
function colorKey(key) {
  const { part, at } = coloring;
  if (key === 'select') return closeColors(true);
  if (key === 'exit') return closeColors(false);
  const list = colorsFor(part); // Chrome is a row of its own under the others
  const slider = at - list.length;
  const side = { left: -1, right: 1 }[key];
  if (slider >= 0 && side) return slide(part, slider, slidersOf(picksNow()[part])[SLIDERS[slider][0]] + side * SLIDERS[slider][3]);
  const up = { up: -1, down: 1, 'page-up': -COLUMNS, 'page-down': COLUMNS }[key];
  if (!side && !up) return;
  let to = at;
  if (side) to = Math.max(0, Math.min(at + side, list.length - 1));
  else if (up < 0) to = slider > 0 ? at - 1 : slider === 0 ? (list.length > COLORS.length ? at - 1 : at - COLUMNS) : at < COLUMNS ? at : at - COLUMNS;
  else to = slider >= 0 ? Math.min(at + 1, list.length + SLIDERS.length - 1) : at + COLUMNS < COLORS.length ? at + COLUMNS : at < COLORS.length ? COLORS.length : at + 1;
  coloring.at = to;
  if (to < list.length) pickColor(part, list[to].id); // you see it on the whole TV right away
  drawSettings();
}
function surprise() {
  const any = () => COLORS[Math.floor(Math.random() * COLORS.length)].id;
  pickColor('main', any());
  pickColor('accent', any());
}
let sliding = null; // the slider you're dragging: { part, i }
function slideTo(e) {
  const { left, width } = settingsEl.querySelector(`[data-slide="${sliding.i}"]`).getBoundingClientRect();
  const [, , max, step] = SLIDERS[sliding.i];
  const to = Math.round(Math.max(0, Math.min((e.clientX - left) / width, 1)) * max / step) * step;
  slide(sliding.part, sliding.i, Math.min(to, sliding.i ? max : max - step));
}
settingsEl.addEventListener('pointerdown', (e) => {
  const bar = e.target.closest('[data-slide]');
  if (!bar || e.button) return;
  sliding = { part: bar.dataset.part, i: Number(bar.dataset.slide) };
  if (coloring) coloring.at = colorsFor(coloring.part).length + sliding.i;
  tv.classList.add('dragging');
  slideTo(e);
});
addEventListener('pointermove', (e) => { if (sliding && screen === 'settings' && partOf(choice)) slideTo(e); });
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { if (sliding) { sliding = null; tv.classList.remove('dragging'); } });
const colorName = (part) => colorsFor(part).find((c) => c.id === picksNow()[part])?.name ?? colorOf(picksNow()[part])?.name ?? 'Normal';
function colorsPanel(part) {
  const id = picksNow()[part];
  const now = slidersOf(id);
  const at = coloring?.part === part ? coloring.at : -1;
  const own = (change) => colorOf(ownColor({ ...now, ...change })).from;
  const tracks = [
    [0, 60, 120, 180, 240, 300, 359].map((hue) => own({ hue, strong: Math.max(now.strong, 40) })),
    [0, 50, 100].map((strong) => own({ strong })), [0, 50, 100].map((bright) => own({ bright })),
  ];
  return `<p class="pick">${esc(colorName(part))}${id ? '' : ' colors of this look'}</p>
    <div class="colors">${colorsFor(part).map((c, i) => `<button type="button" tabindex="-1" data-color="${c.id}" data-part="${part}" title="${c.name}" aria-label="${c.name}" class="${i === at ? 'on' : ''} ${c.id === id ? 'used' : ''}" style="--swatch: ${swatch(part, c.id)}">${c === CHROME ? c.name : ''}</button>`).join('')}</div>
    ${SLIDERS.map(([key, label, max], i) => `<div class="slide ${at === colorsFor(part).length + i ? 'on' : ''}"><b>${label}</b><div data-slide="${i}" data-part="${part}" style="--swatch: linear-gradient(90deg, ${tracks[i].join(', ')})"><i style="left: ${now[key] / max * 100}%"></i></div></div>`).join('')}
    <p class="pick">${coloring ? 'Arrows to look, Enter to keep it, Esc to undo.' : 'Click a color, or press Enter to use the arrows.'}</p>`;
}
const LOOK = [
  ['Look', () => LOOKS[lookNow()], () => { settings.look = next(Object.keys(LOOKS), lookNow()); applySettings(); fitLook(); save(); }, () => `${ABOUT_LOOK[lookNow()]}</p><p>Press Enter for the next look. Each look keeps its own colors, and it only changes your own TV.`],
  ['Background', () => colorName('main'), () => openColors('main'), () => ''],
  ['Highlight', () => colorName('accent'), () => openColors('accent'), () => ''],
  ['Surprise me', () => '', () => surprise(), () => `Two colors at random. Press Enter again for other ones.</p><p>Now: ${esc(colorName('main'))} with ${esc(colorName('accent'))}.`],
  ['Normal colors', () => '', () => { settings.colors = { ...settings.colors, [lookNow()]: {} }; showLook(true); save(); }, () => `Puts back the colors ${LOOKS[lookNow()]} came with. Your other looks keep theirs.`],
  ['Back to Settings', () => '', () => leaveSettings(), () => ''],
];
/** What only Frutiger Aero has. It's on the Look page while that look is on. */
const WALLPAPER_ROW = ['Wallpaper', () => WALLPAPERS[wallpaperNow()], () => openSettings(AERO), () => 'Backgrounds for Frutiger Aero: the one with the bubbles, and pictures from 2007.</p><p>Press Enter to see them.'];
function fitLook() {
  const there = LOOK.includes(WALLPAPER_ROW);
  if (there !== (lookNow() === 'aero')) LOOK.splice(1, there ? 1 : 0, ...(there ? [] : [WALLPAPER_ROW]));
}
const AERO = [
  ...Object.entries(WALLPAPERS).map(([id, name]) => [name, () => (lookNow() === 'aero' && wallpaperNow() === id ? 'In use' : ''), () => { settings.look = 'aero'; settings.wallpaper = id; applySettings(); save(); }, () => (id
    ? `</p><img class="wallpaper" src="wallpapers/${id}.jpg" alt=""><p>A real picture from 2007 by the studio Asadal (CC BY 4.0). Press Enter to use it. Click the logo for bubbles.`
    : 'The normal background: sky, grass and bubbles.</p><p>It has a little game, and so do the wallpapers. Click the logo at the top right in any menu, and the bubbles come loose. Drag them around, throw them, or click them to pop them. Click the logo again to stop.</p><p>Press Enter to use it.')]),
  ['Back to Look', () => '', () => leaveSettings(), () => ''],
];
let page = SETTINGS;
let cameFrom = 'tv'; // the guide or the TV: where Settings was opened, and where it goes back to
function openSettings(to = SETTINGS) {
  fitLook();
  if (screen !== 'settings') cameFrom = screen === 'guide' ? 'guide' : 'tv';
  const from = screen === 'settings' ? new Map([[LOOK, 'Look'], [PICTURE, 'Picture'], [AERO, 'Wallpaper']]).get(page) : null; // going back, you're on the row you came from
  choice = to === AERO ? Object.keys(WALLPAPERS).indexOf(wallpaperNow()) : Math.max(0, to.findIndex(([label]) => label === from));
  page = to;
  coloring = null;
  sizing = null;
  show('settings');
  drawSettings();
}
/** One step back: from Picture or Look to Settings, and from there to where you were. */
function leaveSettings() {
  if (page === AERO) return openSettings(LOOK);
  if (page !== SETTINGS) return openSettings();
  if (cameFrom === 'guide') openGuide(); else show('tv');
}
function setFit(change) { Object.assign(settings, change); applySettings(); save(); }
const SIZE_ROWS = 7;
function openSizes() {
  if (screen !== 'settings') cameFrom = screen === 'guide' ? 'guide' : 'tv';
  sizing = { pick: SIZES.indexOf(sizeOf(settings.size)), back: screen };
  show('settings');
  drawSettings();
}
function closeSizes() {
  const { back } = sizing;
  sizing = null;
  if (back === 'settings') drawSettings(); else if (back === 'guide') { show('guide'); drawGuide(); } else show('tv');
}
function sizeMove(step) { sizing.pick = Math.max(0, Math.min(sizing.pick + step, SIZES.length - 1)); drawSettings(); }
/** Uses it right away and keeps the list open, so you can see it and try another. */
function sizeSelect(i) {
  sizing.pick = i;
  const { id } = SIZES[i];
  // CRT comes with room at the edges. Set another amount under CRT edges, and it stays while you use CRT.
  if (id === 'crt' && settings.edges === 'none') settings.edges = 'medium';
  if (id !== 'crt' && settings.size === 'crt') settings.edges = 'none';
  setFit({ size: id });
  drawSettings();
}
function drawSizes() {
  const { pick } = sizing;
  const top = Math.max(0, Math.min(pick - 3, SIZES.length - SIZE_ROWS));
  const [w, h, ratio] = windowSize();
  const used = sizeOf(settings.size);
  paint(settingsEl, `
    <h1>Screen Size</h1>
    <ol>${SIZES.slice(top, top + SIZE_ROWS).map((s, i) => `<li><button type="button" tabindex="-1" data-pick-size="${top + i}" class="cell ${top + i === pick ? 'on' : ''}"><span>${s.name}</span><em>${s === used ? 'In use' : s.shape ?? ''}</em></button></li>`).join('')}</ol>
    <div class="panel"><header><span>${SIZES[pick].name}</span><span>${pick + 1} of ${SIZES.length}</span></header><p>${aboutSize(SIZES[pick], w, h, ratio, settings.shape === 'fill')}</p>
      <p>This window is ${Math.round(w * ratio)} x ${Math.round(h * ratio)}. Press F to use the whole screen.</p><p>Up and Down to look, Enter to use it, Esc to go back.</p></div>`);
}
function drawSettings() {
  if (sizing) return drawSizes();
  const streams = lastStartup?.steps.find((s) => s.id === 'streams')?.items ?? [];
  const status = internet.mode === 'offline' ? (internet.chosen ? 'Offline mode, chosen here' : 'Offline mode, no internet') : 'Online';
  paint(settingsEl, `
    <h1>${page === PICTURE ? 'Picture' : page === LOOK ? 'Look' : page === AERO ? 'Frutiger Aero' : 'Settings'}</h1>
    <ol>${page.map(([label, value], i) => `<li><button type="button" tabindex="-1" data-setting="${i}" class="cell ${i === choice ? 'on' : ''}"><span>${typeof label === 'function' ? label() : label}</span><em>${value()}</em></button></li>`).join('')}</ol>
    <div class="panel"><header><span>${page === PICTURE ? `This window: ${windowSize().slice(0, 2).map((n) => Math.round(n * devicePixelRatio)).join(' x ')}` : page === AERO ? page[choice][0] : page === LOOK ? `${LOOKS[lookNow()]}${partOf(choice) ? `: ${PART_NAMES[partOf(choice)]}` : ''}` : status}</span></header>${partOf(choice) ? colorsPanel(partOf(choice)) : `<p>${page[choice][3]()}</p>`}
      ${page === SETTINGS && streams.length && internet.mode === 'online' ? `<div class="streams"><b>Live streams at the last check</b>${streams.map((s) => `<div class="${s.state}"><i></i><span>${esc(s.name)}</span><em>${s.state === 'on' ? 'Online' : 'Offline'}</em></div>`).join('')}</div>` : ''}</div>`);
}
function changeSetting(i) { choice = i; coloring = null; page[i][2](); if (screen === 'settings') drawSettings(); }

// ---- watching together ------------------------------------------------------

const [togetherEl, whoEl, logEl, sayEl, wordsEl] = ['together', 'who', 'log', 'say', 'words'].map($);
let following = null; // id of the person we watch with; we go where they go until we change the channel
let matching = false; // true while we tune to what they watch, which isn't us changing the channel
let start = 0; //        when what we watch began, as last told to the others
const log = [];
let seen = new Map(); // id -> how that person was the last time we looked

const [FRIENDS, PROFILE, COPIES] = ['oldschool-tv-friends', 'oldschool-tv-profile', 'oldschool-tv-profiles'];
const storedAs = (key) => ({
  load() { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  save(data) { try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* it still counts for now */ } },
});
const friends = createFriends(storedAs(FRIENDS));
const profile = createProfile(storedAs(PROFILE));
const copies = createCopies(storedAs(COPIES)); // the last we heard of our friends' profiles
addEventListener('storage', (e) => { if (e.key === FRIENDS) { friends.reload(); drawTogether(); friendsScreen.draw(); } if (e.key === PROFILE) { profile.reload(); together.tellProfile(); } }); // the TV in another window
let nameProblem = ''; // why the username you typed next to the picture didn't work
let ending = null; // id of the friend you're about to remove: it asks once more

const chat = createChat({ me: () => together.me });
const members = () => together.others().filter(chat.isIn);
const together = createTogether({
  friends,
  chat: () => ({ id: chat.id, ids: members().map((p) => p.id) }),
  state() {
    if (!settings.name || !current || !playing || internet.mode === 'offline' || screen === 'off') return null;
    const e = playing.episode;
    const began = !playing.live && !playing.joined && video.readyState ? now() - video.currentTime : playing.start;
    if (Math.abs(began - start) > 2) start = began; // small hiccups aren't news
    const alone = !friends.ids().length;
    const mine = { name: settings.name, picture: alone && isPhoto(settings.picture) ? '' : readPicture(settings.picture), friends: friends.told() };
    if (alone) return mine; // nobody to show it to, so it doesn't leave this PC
    return { ...mine, ...chat.told(), live: goLive.id, following, watching: { channel: current.number, station: current.name, episode: e.id, show: e.show, title: e.title ?? '', live: playing.live, start } };
  },
  profile: () => (friends.ids().length ? profile.told() : null),
  heardProfile(id, theirs) { if (copies.hear(id, theirs)) profileScreen.refresh(); },
  heardLive: (id, data) => goLive.hear(id, data),
  heardBeat: (id, beat) => sync.hear(id, beat),
  changed: othersChanged,
  named(name) { Object.assign(settings, { name, lastName: name }); save(); drawTogether(); friendsScreen.draw(); },
  rename(why) {
    toast(why === 'taken' ? `Someone else already has the username ${settings.name}. Press A to pick another` : 'Your name needs a small change. Press A to pick a username', 9000);
    Object.assign(settings, { name: '', lastName: '', wanted: settings.name });
    save();
    shareState();
    drawTogether();
    friendsScreen.draw();
  },
  message(note) {
    if (readReaction(note.text) && Date.now() - note.at > 2 * 60e3) return; // too late to mean anything
    const reaction = reactions.incoming(note);
    playSound(reaction ? 'reaction' : 'message', { volume: settings.volume, muted: video.muted });
    if (reaction) return; // it's on the screen, so it needs no line in the chat
    log.push(note);
    if (togetherEl.hidden || screen !== 'tv') toast(readGif(note.text) ? `${note.name} sent a GIF. Press W to see it` : `${note.name}: ${note.text}`, 6000);
    drawTogether();
  },
});
const reactions = createReactions(tv, { send: (words) => together.say(words), ready: () => members().length > 0 });
const shareState = () => together.tell();
// ---- at the same moment (sync.js) ----
const sync = createSync({
  spot() {
    if (screen === 'off' || !playing) return null;
    const { episode: e } = playing;
    if (e.youtube) { const s = youtube.spot(); return s && { ...s, key: `youtube ${e.youtube}`, file: false }; }
    if (e.youtubeVideo) { const s = youtube.spot(); return s && { ...s, key: e.id, file: true }; }
    return e.src && video.readyState > 2 ? { key: e.id, at: video.currentTime, playing: !video.paused && !video.seeking && !video.ended, file: true } : null;
  },
  leader: () => following,
  send: (id, beat) => together.beat(id, beat),
  slow: (seconds) => web.slow(SLOWER, seconds),
  jump(seconds) { if (playing?.episode.youtubeVideo) youtube.jump(seconds); else video.currentTime = Math.max(0, Math.min(video.currentTime + seconds, video.duration - 0.2)); },
  again() { toast('Going back to live, so you are in sync', 4000); web.again(); },
});
sync.on = settings.sync;
let wasSynced = ''; // who we were in sync with, and on what
function keepSync() {
  sync.tick(members().filter((p) => p.direct).map((p) => p.id));
  const synced = members().filter((p) => sync.status(p.id) === 'synced');
  const text = synced.length ? `${playing?.episode.id} ${synced.map((p) => p.id)}` : wasSynced.startsWith(`${playing?.episode.id} `) ? wasSynced : '';
  if (text !== wasSynced && synced.length) toast(`You're in sync with ${synced.map((p) => p.name).join(' and ')}`, 3000);
  wasSynced = text;
}
setInterval(keepSync, 1000);
function syncKey() {
  settings.sync = sync.on = !settings.sync;
  if (!sync.on) web.steady();
  save();
  toast(sync.on ? 'Sync is on: on the same live channel, your chat sees the same moment' : 'Sync is off', 4000);
  drawTogether();
}
const SYNC_LINES = { synced: 'In sync with you', busy: 'Getting in sync...', far: 'Too far apart to sync', off: 'Has sync off', old: 'Sync needs their TV updated' };
const syncLine = (p) => (chat.isIn(p) && p.watching?.channel === current?.number ? SYNC_LINES[sync.status(p.id)] : undefined);

const isWith = (p) => chat.isIn(p) && (following === p.id || (p.following && p.following === together.me));
const ASKS = { invite: 'invites you to chat', join: 'wants to join you' };
const asksUs = (p) => Object.hasOwn(ASKS, chat.status(p));
const isStream = (w) => Boolean(w?.episode.startsWith('live-'));
const place = (w) => (!w ? 'nothing' : isStream(w) ? w.station : `${w.channel} ${w.station}`); // a stream has another number on every TV

// ---- going live: sharing your screen with friends ----
const goLive = createGoLive({
  send: (id, data) => together.tellLive(id, data),
  stream: showLive,
  failed(id, why) {
    if (playing?.episode.live !== id) return;
    clearTimeout(picture.searching);
    setNotice(...(why === 'full' ? ['This stream is full.', 'Too many people are watching already. Try again later.']
      : why === 'gone' ? ['This station is off the air.', 'The stream has ended.']
        : ['The stream does not come through.', 'Change the channel and come back to try again.']));
  },
  changed() { liveChanged(); shareState(); drawTogether(); if (screen === 'guide') drawGuide(); if (!banner.hidden) drawBanner(); },
});
const liveStations = createLiveStations();
const liveFriends = () => together.others().filter((p) => p.live && (p.direct || goLive.watching === p.id));
const withLive = () => [...lineup, ...liveStations([
  ...(goLive.id && together.me ? [{ id: together.me, name: settings.name, live: goLive.id, mine: true }] : []), ...liveFriends(),
], (n) => lineup.some((s) => s.number === n))];
/** Adds and removes the channels of whoever is live. */
function liveChanged() {
  const next = withLive();
  if (next.length === stations.length && next.every((s, i) => s === stations[i])) return;
  stations = next;
  if (!current || screen === 'off') return;
  if (guide.station && !stations.includes(guide.station)) focusGuide(stations.find((s) => s.number === guide.station.number) ?? stations[0], now());
  if (screen === 'details' && !stations.includes(details.station)) show('tv');
  if (!stations.some((s) => genreOf(s) === guide.category)) guide.category = 'all';
  if (guide.menu !== null) guide.menu = Math.min(guide.menu, genresOf(stations).length - 1);
  if (!current.stream || stations.includes(current)) return;
  const gone = current;
  current = stations.find((s) => s.number === gone.number) ?? stations.find((s) => s.number === previous) ?? stations[0];
  if (!current.stream) toast(gone.episodes[0].live === together.me ? 'You stopped streaming' : `${gone.who} stopped streaming`, 5000);
  playLive();
  if (screen === 'tv') showBanner(false);
}
let stopAsked = 0;
/** The L key and the button in the guide. Stopping asks once more, because people are watching. */
async function liveKey() {
  if (goLive.id) {
    if (Date.now() - stopAsked < 5000) return goLive.stop();
    stopAsked = Date.now();
    return toast(`You're live. Press L again to stop`, 5000);
  }
  if (!settings.name) { openTogether(); return toast('Pick a username first, so friends can see that it\'s you', 5000); }
  if (internet.mode === 'offline' || !together.me) return toast('Going live needs the internet and the shared folder', 5000);
  if (!friends.ids().length) return toast('Add a friend first. Press A', 5000);
  if (!await goLive.start()) return toast('Nothing was picked, so you\'re not live', 4000);
  show('tv');
  tune(stations.find((s) => s.stream === goLive.id));
  toast(goLive.media.getAudioTracks().length ? 'You\'re live. Your friends can watch now' : 'You\'re live, but without sound. To share it, stop and turn on the sound where you pick', 7000);
}
/** On to the channel of a friend who is live. */
function watchLive(p) {
  const station = stations.find((s) => s.episodes[0]?.live === p.id);
  if (!station) return toast(`Still connecting to ${p.name}. Try again in a moment`, 4000);
  if (screen !== 'tv') show('tv');
  tune(station);
}
const announced = new Set();
setInterval(() => { if (goLive.id && (screen === 'off' || !settings.name || internet.mode === 'offline')) goLive.stop(); }, 1000);

let restarting = false;
/** Gets the update. The page loads again by itself once the new version is on. */
async function restartTv() {
  if (restarting) return;
  if (!update) return toast('You have the newest version', 3000);
  restarting = true;
  toast('Getting the update. The TV restarts by itself', 60000);
  const answer = await order('/api/restart').then((r) => r?.json()).catch(() => null);
  if (answer?.restarting) return;
  restarting = false;
  toast(answer?.problem ?? 'That didn\'t work. Close the TV and open it again', 9000);
}

/** One line for the banner and the guide: who is on, and where. */
function whoLine() {
  const p = together.others().find(asksUs) ?? members()[0] ?? together.others()[0];
  const asks = !p && settings.name && together.people().find((x) => friends.status(x.id) === 'asks');
  if (asks) return `<button type="button" tabindex="-1" class="who-line" data-open="friends">${esc(asks.name)} wants to be friends</button>`;
  if (!p) return '';
  return `<button type="button" tabindex="-1" class="who-line" data-open="together">${esc(p.name)} ${ASKS[chat.status(p)] ?? (isWith(p) ? 'is watching with you' : p.live ? 'is live' : chat.isIn(p) ? 'is in your chat' : p.watching ? `is watching ${esc(place(p.watching))}` : 'is on')}</button>`;
}
function stopFollowing() {
  if (!following || matching) return;
  const p = together.others().find((x) => x.id === following);
  following = null;
  if (p) toast(`You stopped watching with ${p.name}. You're still in the chat`);
  drawTogether();
  setTimeout(shareState);
}
/** Puts on what they are watching, at the moment they are at. */
function match(p) {
  const w = p.watching;
  const station = w && stations.find((s) => (isStream(w) ? s.episodes[0]?.id === w.episode : s.number === w.channel));
  if (!station) { toast(isStream(w) ? `You can't see that stream: you aren't friends with who is live, or still connecting` : w ? `Your TV doesn't have channel ${w.channel}` : `${p.name} isn't watching anything`); return false; }
  const episode = station.episodes.find((e) => e.id === w.episode);
  matching = true;
  try {
    if (w.live || isLiveStream(episode)) {
      if (station !== current || !playing?.live) tune(station);
      if (screen !== 'tv') show('tv');
      if (playing?.episode.id !== w.episode) toast(`Your channel ${w.channel} has other videos, so you may not see the same thing`, 5000);
    } else if (!episode) {
      toast("Your TV doesn't have that video. Put it in the shared folder to watch it together", 5000);
      return false;
    } else if (playing?.joined && playing.episode.id === episode.id) {
      playing.start = w.start;
      playing.end = w.start + episode.duration;
    } else {
      if (station !== current) { previous = current.number; current = station; settings.channel = station.number; save(); }
      if (screen !== 'tv') show('tv');
      play({ episode, start: w.start, end: w.start + episode.duration }, false, true);
      showBanner(true);
    }
  } finally { matching = false; }
  return true;
}
/** Watch what someone in the chat watches, or stop doing that. */
function watchWith(p) {
  if (following === p.id) return stopFollowing();
  if (isWith(p)) return toast(`${p.name} is already watching with you`);
  if (!match(p)) return;
  following = p.id;
  shareState();
}
/** yes, no, invite, ask, take-back or watch for one person, or leave for the chat. */
function chatAction(what, id) {
  const p = together.others().find((x) => x.id === id);
  if (what === 'leave') { leaveChat(); return drawTogether(); }
  if (!p) return;
  if (what === 'live') return watchLive(p);
  if (what === 'watch') { watchWith(p); return openTogether(); }
  if (what === 'yes') { const invited = chat.status(p) === 'invite'; chat.accept(p); toast(`You said yes to ${p.name}`, 3000); if (invited) { following = null; note(`You're in a chat with ${p.name}`); } }
  if (what === 'no') { chat.decline(p); toast(`You said no to ${p.name}`, 3000); }
  if (what === 'invite') { chat.invite(p); toast(`You invited ${p.name}`, 3000); }
  if (what === 'ask') { chat.askToJoin(p); toast(`You asked to join ${p.name}`, 3000); }
  if (what === 'take-back') chat.takeBack(id);
  othersChanged();
  shareState();
  if (what === 'yes') openTogether();
}
function leaveChat() {
  if (!chat.id) return;
  chat.leave();
  following = null;
  note('You left the chat');
  othersChanged();
  shareState();
}
/** What the J key and the orange button do: the most useful thing for whoever it's about. */
function mainAction() {
  const people = together.others();
  const p = people.find(asksUs);
  if (p) return ['yes', p.id];
  const live = liveFriends().find((x) => playing?.episode.live !== x.id);
  if (live && !following) return ['live', live.id];
  const watch = people.find((x) => following === x.id) ?? members().find((x) => x.watching && !isWith(x));
  if (watch) return ['watch', watch.id];
  const free = members().length ? [] : people.filter((x) => chat.status(x) === 'none');
  return free.length === 1 ? ['invite', free[0].id] : null; // with more of them it can't know who you mean
}
function joinKey() {
  const main = mainAction();
  openTogether();
  if (main) return chatAction(...main);
  if (!members().length && together.others().some((p) => chat.status(p) === 'none')) toast('Click + next to a name to invite them, or press A to pick with the arrow keys', 5000);
}
function declineKey() {
  const p = together.others().find(asksUs);
  if (p) chatAction('no', p.id);
}
/** A line in the chat that nobody typed. */
const note = (text) => log.push({ info: true, text });
/** Tells what happened with the chat and the questions about it. */
function chatNews() {
  const told = JSON.stringify(chat.told());
  for (const { what, id, name } of chat.hear(together.others())) {
    if (Object.hasOwn(ASKS, what)) {
      askToast(together.others().find((p) => p.id === id), ASKS[what]);
      playSound('message', { volume: settings.volume, muted: video.muted });
      continue;
    }
    const [line, time = 5000] = {
      yes: [`${name} said yes. Press W to talk`],
      no: [`${name} said no`],
      late: [`${name} didn't answer`],
      came: [`${name} is in the chat with you. Press W to talk`],
      left: [`${name} left the chat`],
      off: [`${name} turned off the TV`],
    }[what];
    toast(line, time);
    if (what === 'yes') { following = null; note(`You're in a chat with ${name}`); }
    if (what === 'came') note(`${name} is in the chat`);
    if (what === 'left' || what === 'off') note(line);
    if (what !== 'left' && what !== 'off' && what !== 'late') playSound('message', { volume: settings.volume, muted: video.muted });
  }
  if (toastEl.classList.contains('ask') && !together.others().some((p) => p.id === toastEl.dataset.from && asksUs(p))) toastEl.hidden = true; // answered, or taken back
  if (JSON.stringify(chat.told()) !== told) setTimeout(shareState);
}
const sameThing = (a, b) => a && b && a.channel === b.channel && isStream(a) === isStream(b) && (!isStream(a) || a.episode === b.episode) && a.live === b.live && (a.live || (a.episode === b.episode && Math.abs(a.start - b.start) < 3));
function othersChanged() {
  const news = friends.hear(together.people());
  if (together.status === 'off') { chat.leave(); following = null; } // our own TV went off
  copies.only(friends.ids());
  const people = together.others();
  goLive.only(friends.ids());
  liveChanged();
  for (const p of liveFriends()) {
    if (announced.has(p.live)) continue;
    announced.add(p.live);
    setTimeout(() => toast(`${p.name} is live. Press J to watch`, 9000)); // after the other news about them
    playSound('message', { volume: settings.volume, muted: video.muted });
  }
  for (const p of people) {
    const before = seen.get(p.id);
    if (!before) toast(news.some((n) => n.id === p.id) ? `You and ${p.name} are friends now. Press W` : `${p.name} is ${p.watching ? `watching ${place(p.watching)}` : 'on'}. Press W`, 5000);
    else if (p.following === together.me && before.following !== together.me) toast(`${p.name} is watching with you now`, 5000);
    if (following === p.id && before && !sameThing(before.watching, p.watching) && !match(p)) { following = null; setTimeout(shareState); }
  }
  chatNews();
  if (following && !members().some((p) => p.id === following)) { following = null; setTimeout(shareState); } // they left, so we stay on this channel
  for (const { what, id, name } of news) {
    if (what === 'asks') toast(`${name} wants to be friends. Press A`, 6000);
    else if (!people.some((p) => p.id === id)) toast(`You and ${name} are friends now`, 5000);
    playSound('message', { volume: settings.volume, muted: video.muted });
  }
  if (news.length) setTimeout(() => { shareState(); together.tellProfile(); });
  seen = new Map(people.map((p) => [p.id, p]));
  drawTogether();
  if (!banner.hidden) drawBanner();
  if (screen === 'guide') drawGuide();
  friendsScreen.draw();
}
/** Add, say yes, say no, or remove. */
function friendAction(what, id) {
  const name = together.people().find((p) => p.id === id)?.name ?? friends.list().find((f) => f.id === id)?.name ?? 'Someone';
  if (what === 'end' && ending !== id) { ending = id; return friendsScreen.draw(); }
  ending = null;
  if (what === 'add') {
    if (friends.status(id) === 'none') toast(`Friend request sent to ${name}`, 3000);
    friends.add(id, name);
  }
  if (what === 'no') friends.decline(id);
  if (what === 'take-back') friends.remove(id);
  if (what === 'end') { if (following === id) stopFollowing(); friends.remove(id); }
  othersChanged();
  shareState();
}
/** The A key: the Friends screen. */
function friendsKey() {
  if (screen === 'friends') return leaveFriends();
  openFriends();
}

// ---- the Friends screen, a tab of the guide --------------------------------

let friendsBack = 'guide'; // where it was opened, and where Esc goes
const problems = { 'no-folder': 'This needs the shared folder. See Settings, Shared cloud.', busy: 'The TV is also open in another window on this PC. Use that one.' };
const friendsScreen = createPeopleScreen($('friends'), {
  paint, esc, howLong,
  face: pictureOf,
  icons: () => iconRow('friends'),
  date: () => weekday(now()),
  clock: () => clock(now()),
  me: () => ({ name: settings.name, picture: settings.picture, wanted: settings.wanted || settings.lastName }),
  problem: () => (internet.mode === 'offline' ? 'Friends need the internet.' : problems[together.status] ?? ''),
  people: () => (settings.name ? together.people() : []),
  mine: () => (settings.name ? friends.list() : []),
  status: friends.status,
  where: (p) => place(p.watching),
  with: isWith,
  following: (id) => following === id,
  chat: chat.status,
  ending: () => ending,
  act(what, id) {
    if (what.startsWith('chat-')) return chatAction(what.slice(5), id);
    if (what === 'profile') return openProfile(id);
    if (what === 'message') { openTogether(); return wordsEl.focus(); }
    friendAction(what, id);
  },
  name: takeName,
  picture() { openTogether(); if (settings.name) pics.open(); },
  back: leaveFriends,
});
function openFriends(tab) {
  if (screen !== 'friends') friendsBack = screen === 'tv' ? 'tv' : 'guide';
  ending = null;
  show('friends');
  friendsScreen.open(tab);
}
function leaveFriends() { if (friendsBack === 'tv') show('tv'); else openGuide(); }
/** Asks if a username is free. With `take`, it's ours from now on. Answers { name } or { problem }. */
async function takeName(name, take) {
  let said;
  try {
    const res = await fetch('/api/people/name', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, take }) });
    said = await res.json();
  } catch { return { problem: 'That did not work. Try again.' }; }
  if (take && said.name) { Object.assign(settings, { name: said.name, lastName: said.name, wanted: '' }); save(); shareState(); drawTogether(); toast(`You are ${said.name} now`, 3000); }
  return said;
}
function openTogether() {
  if (screen !== 'tv') show('tv');
  banner.hidden = true;
  togetherEl.hidden = false;
  tv.classList.add('chatting');
  drawTogether();
  if (!settings.name || members().length) wordsEl.focus();
}
function closeTogether() {
  pics.close();
  gifs.close();
  togetherEl.hidden = true;
  tv.classList.remove('chatting');
  wordsEl.blur();
}
let rowOpen = null; // id of the friend whose row is open
const title = () => `<h2>${settings.name ? `<button type="button" tabindex="-1" class="me" data-picture="yes" title="Change your picture" aria-label="Change your picture">${pictureOf(settings.picture, settings.name)}</button>` : ''}<span>Watch Together</span><button type="button" tabindex="-1" data-close="yes" title="Close (W)" aria-label="Close">&times;</button></h2>`;
/** The panel next to the picture: who is on, inviting and joining, and the chat. Friends are added and removed in the Friends tab only. */
function drawTogether() {
  if (togetherEl.hidden) return;
  const people = together.others();
  const everyone = together.people();
  const mine = friends.list();
  const main = mainAction();
  // One short line for each friend: picture, name, what they're up to, and one button. Clicking the name shows the rest.
  const isMain = (what, id) => main?.[0] === what && main[1] === id;
  const tile = (what, icon, label, id) => `<button type="button" tabindex="-1" class="tile ${isMain(what, id) ? 'on' : ''}" data-chat="${what}" data-who="${esc(id)}" title="${esc(label)}${isMain(what, id) ? ' (J)' : ''}" aria-label="${esc(label)}">${icons[icon]}</button>`;
  const more = (data, label) => `<button type="button" tabindex="-1" class="cell goes-on" ${data}><span>${label}</span></button>`;
  const line = (p) => ({ invite: 'Invites you', join: 'Wants to join', asked: 'Waiting...' }[chat.status(p)] ?? syncLine(p) ?? (isWith(p) ? 'Watching with you' : p.live ? (p.direct ? 'Live now' : 'Live, connecting...') : p.watching ? place(p.watching) : 'Online'));
  const tiles = (p) => ({
    in: p.watching && (following === p.id || !isWith(p)) ? (following === p.id ? tile('watch', 'stop', 'Stop watching', p.id) : tile('watch', 'watch', `Watch with ${p.name}`, p.id)) : '',
    asked: tile('take-back', 'no', 'Take back', p.id),
    none: tile('invite', 'invite', `Invite ${p.name}`, p.id),
  }[chat.status(p)] ?? tile('yes', 'yes', 'Accept', p.id) + tile('no', 'no', 'Decline (N)', p.id));
  const liveTile = (p) => (p.live && p.direct && playing?.episode.live !== p.id && !asksUs(p) ? tile('live', 'live', `Watch ${p.name} live`, p.id) : '');
  const friendRow = (p) => `<div class="friend"><button type="button" tabindex="-1" class="friend-name" data-row="${esc(p.id)}" title="${esc(p.name)}: more">${pictureOf(p.picture, p.name)}<span><b>${esc(p.name)}</b><small class="${p.live ? 'live' : ''}">${esc(line(p))}</small></span></button>${liveTile(p)}${tiles(p)}</div>${rowOpen === p.id ? `<div class="friend-more">
      ${p.watching?.title ? `<p>${esc(p.watching.show)}: ${esc(p.watching.title)}</p>` : ''}${p.direct ? '' : '<p>Still connecting, so messages take longer.</p>'}
      ${chat.status(p) === 'none' ? more(`data-chat="ask" data-who="${esc(p.id)}"`, 'Ask to join') : ''}${more(`data-profile="${esc(p.id)}"`, 'See profile')}</div>` : ''}`;
  const inChat = people.filter(chat.isIn);
  const online = people.filter((p) => !chat.isIn(p)).sort((a, b) => asksUs(b) - asksUs(a) || a.name.localeCompare(b.name));
  const none = {
    'no-folder': internet.mode === 'offline' ? 'This needs the internet.' : 'This needs the shared folder. See Settings, Shared cloud.',
    busy: 'The TV is also open in another window on this PC. Use that one.',
  }[together.status] ?? (friends.ids().length ? 'None of your friends are watching right now.' : 'You have no friends here yet. Press A for the Friends tab.');
  paint(whoEl, !settings.name
    ? `${title()}<p>Pick a username</p><p class="small" role="status">${esc(nameProblem)}</p><p class="small">Only one person can have it. Everyone with the shared folder can find you by it and add you. Once you are friends, they see what you watch, and your two PCs connect directly. For that they learn each other's internet address, with help from a Google server.</p>`
    : [title(),
      !friends.ids().length ? '' : goLive.id ? `<h3><span>Live: ${goLive.viewers().length} watching</span><button type="button" tabindex="-1" data-live="stop" title="Stop streaming (L)">Stop</button></h3>` : '<h3><span>Your screen</span><button type="button" tabindex="-1" data-live="key" title="Go live (L)">Go live</button></h3>',
      inChat.length ? `<h3><span>In your chat</span><button type="button" tabindex="-1" data-chat="leave" title="Leave the chat">Leave</button></h3>${inChat.map(friendRow).join('')}<h3><span>Stay in sync</span><button type="button" tabindex="-1" data-sync="yes" title="Everyone in the chat sees the same moment of a live channel. Turn it ${settings.sync ? 'off' : 'on'} (K)">${settings.sync ? 'On' : 'Off'}</button></h3>` : '',
      online.length ? `<h3><span>Online (${online.length})</span></h3>${online.map(friendRow).join('')}` : '',
      people.length ? '' : `<p class="small">${none}</p>`,
    ].join(''));
  const had = logEl.painted;
  paint(logEl, log.slice(-60).map((n) => n.info ? `<p class="info">${esc(n.text)}</p>` : `<p class="${n.mine ? 'mine' : ''}">${pictureOf(n.mine ? settings.picture : (everyone.find((p) => p.id === n.from) ?? mine.find((f) => f.id === n.from))?.picture, n.name)}<b>${esc(n.name)}</b> ${gifPicture(n.text) ?? esc(n.text)}</p>`).join(''));
  if (had !== logEl.painted) logEl.scrollTop = logEl.scrollHeight;
  wordsEl.placeholder = settings.name ? 'Message' : 'Username';
  wordsEl.maxLength = settings.name ? MAX_TEXT : MAX_NAME;
  $('gif').hidden = !settings.name;
  sayEl.hidden = Boolean(settings.name) && !members().length; // nobody to write to yet
}
function sayWords(words) {
  log.push({ mine: true, name: settings.name, text: words });
  together.say(words);
  drawTogether();
}
const gifs = createGifs($('gifs'), { send: sayWords, closed: () => wordsEl.focus() });
$('gif').addEventListener('click', () => gifs.toggle());
const pics = createPictures($('pics'), {
  now: () => ({ picture: readPicture(settings.picture), photo: settings.photo }),
  chosen(picture, photo) { Object.assign(settings, { picture, photo }); save(); shareState(); },
  changed(open) {
    if (open) gifs.close();
    togetherEl.classList.toggle('picking', open);
    drawTogether();
  },
});
tv.addEventListener('error', (e) => { if (e.target.matches?.('.face img')) e.target.remove(); }, true); // the letter behind it shows
logEl.addEventListener('load', () => { logEl.scrollTop = logEl.scrollHeight; }, true); // a GIF makes the chat longer once it's in
sayEl.addEventListener('submit', async (e) => {
  e.preventDefault();
  const words = wordsEl.value.trim();
  if (!words) return;
  if (!settings.name) {
    nameProblem = 'Checking...';
    drawTogether();
    nameProblem = (await takeName(words, true)).problem ?? '';
    if (!nameProblem) { wordsEl.value = ''; wordsEl.blur(); }
    return drawTogether();
  }
  wordsEl.value = '';
  sayWords(words);
});

// ---- profiles -----------------------------------------------------------------

const profileScreen = createProfileScreen($('profile'), {
  mine: profile,
  copyOf: copies.get,
  me: () => ({ name: settings.name || settings.lastName || 'You', picture: settings.picture }),
  showing: () => playing?.episode.show ?? null,
  icons: () => iconRow('favorites'),
  friends: () => friends.list().filter((f) => f.friend).map((f) => ({ ...f, watching: together.others().find((p) => p.id === f.id)?.watching })),
  changed: () => together.tellProfile(),
  pickPicture() { openTogether(); if (settings.name) pics.open(); },
  close: closeProfile,
  toast,
});
let profileFrom = 'tv';
/** Opens the profile of a friend by id, or yours. */
function openProfile(id, tab) {
  if (screen !== 'profile') profileFrom = ['guide', 'details', 'friends', 'ondemand'].includes(screen) ? screen : 'tv';
  show('profile');
  profileScreen.open(id, tab);
}
function closeProfile() {
  if (profileFrom === 'guide') { show('guide'); drawGuide(); } else if (profileFrom === 'details') { show('details'); drawDetails(); } else if (profileFrom === 'friends') { show('friends'); friendsScreen.draw(); } else if (profileFrom === 'ondemand') { show('ondemand'); onDemand.draw(); } else show('tv');
}
function rateShow(name) { openProfile('me'); profileScreen.review(name); }

const watchedEnough = createCounter();
/** Puts what's on in your list once you've watched enough of it. */
function countWatching() {
  const e = playing?.episode;
  const on = e && (inPlayer(e) ? !$('youtube').hidden && !tv.classList.contains('too-small') : e.src && !video.paused && video.readyState > 2);
  const id = isLiveStream(e) && !e.live ? `stream ${current.number}` : e?.id;
  if (!watchedEnough(on ? id : null, e?.youtube || e?.twitch ? Infinity : e?.duration)) return;
  profile.watch({ id, show: e.show, title: e.title ?? '', part: e.season != null ? `S${e.season} E${e.episode}` : '', station: `${current.number} ${current.name}` });
  together.tellProfile();
}

// ---- channel number entry --------------------------------------------------

function digit(d) {
  entry.value = (entry.hidden ? '' : entry.value) + d;
  entry.textContent = entry.value;
  entry.hidden = false;
  clearTimeout(entry.timer);
  entry.timer = setTimeout(enterNumber, entry.value.length >= 4 ? 300 : 1600);
}
function enterNumber() {
  clearTimeout(entry.timer);
  entry.hidden = true;
  const wanted = Number(entry.value);
  const pool = screen === 'guide' ? listed() : stations;
  const nearest = pool.reduce((a, b) => (Math.abs(b.number - wanted) < Math.abs(a.number - wanted) ? b : a), pool[0]);
  if (screen === 'guide') { focusGuide(nearest, guideTime()); drawGuide(); } else if (screen === 'tv') tune(nearest);
}

// ---- sound and picture settings --------------------------------------------

function applySettings() {
  video.volume = settings.volume;
  youtube.setSound(settings.volume, video.muted);
  twitch.setSound(settings.volume, video.muted);
  video.dataset.format = settings.format;
  $('scanlines').hidden = !settings.scanlines;
  showLook();
  setScreen(tv, settings);
  fitYouTube();
}
function drawVolume() {
  const lit = video.muted ? 0 : Math.round(settings.volume * 20);
  const label = video.muted ? 'Turn the sound on (M)' : 'Mute (M)';
  toastEl.hidden = true;
  volumeEl.classList.toggle('picking', pickingVolume);
  paint(volumeEl, `<button type="button" tabindex="-1" data-mute="yes" title="${label}" aria-label="${label}">${icons[video.muted ? 'muted' : 'sound']}</button><div class="bars" title="Click or drag to set the volume">${Array.from({ length: 20 }, (_, i) => `<i class="${i < lit ? 'lit' : ''}"></i>`).join('')}</div><b>${video.muted ? 'Mute' : `${lit * 5}%`}</b>`);
  keepVolume();
}
let pickingVolume = false; // opened to pick a level, so the arrow keys are for the volume and not for the channels
const volumeOpen = () => pickingVolume && !volumeEl.hidden;
const keepVolume = () => flash(volumeEl, pickingVolume ? 6000 : 1800);
function volumeKey() {
  if (volumeOpen()) { volumeEl.hidden = true; return; }
  pickingVolume = true;
  drawVolume();
}
function setVolume(level) {
  silenced = video.muted = false;
  settings.volume = Math.max(0, Math.min(1, Math.round(level * 20) / 20));
  applySettings();
  save();
  drawVolume();
}
/** The level at this spot of the bars. All the way to the left of them is silent. */
function volumeAt(x) {
  const { left, width } = volumeEl.querySelector('.bars').getBoundingClientRect();
  return Math.ceil((x - left) / width * 20) / 20;
}
const dragging = (on) => tv.classList.toggle('dragging', on); // while you drag, YouTube's player doesn't get the mouse
volumeEl.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.target.closest('.bars')) return;
  e.preventDefault();
  pickingVolume = true;
  volumeEl.setPointerCapture(e.pointerId);
  dragging(true);
  setVolume(volumeAt(e.clientX));
});
volumeEl.addEventListener('pointermove', (e) => {
  if (!tv.classList.contains('dragging')) return keepVolume();
  if (e.buttons & 1) return setVolume(volumeAt(e.clientX));
  volumeEl.releasePointerCapture(e.pointerId); // let go somewhere we couldn't see it
  dragging(false);
});
volumeEl.addEventListener('lostpointercapture', () => dragging(false));
volumeEl.addEventListener('wheel', (e) => { e.preventDefault(); if (e.deltaY) setVolume(settings.volume - Math.sign(e.deltaY) * 0.05); }, { passive: false });

// ---- every button, from the keyboard or the mouse ----

function power() {
  if (screen === 'off') {
    if (!stations.length) return; // still starting up
    show('tv');
    current = null;
    tune(stations.find((s) => s.number === settings.channel) ?? stations[0]);
  } else {
    following = null;
    goLive.stop();
    closeTogether();
    reactions.close();
    show('off');
    shareState();
    playing = null;
    entry.hidden = volumeEl.hidden = toastEl.hidden = true;
    clearTimeout(picture.searching);
    web.stop();
    stopLiveVideo();
    video.removeAttribute('src');
    video.load();
  }
}

function press(key) {
  if (screen === 'off') return power();
  if (screen === 'startup') return leaveStartup();
  if (video.paused && playing?.episode.src && video.readyState > 1 && !video.ended) video.play().catch(() => {});
  fitYouTube();
  if (key === 'react' && !members().length) return toast(settings.name ? (friends.ids().length ? 'You are not in a chat yet. Press W to invite a friend' : 'Press A first to add a friend') : 'Press W first to watch together');
  if (volumeOpen()) {
    const step = { left: -0.05, down: -0.05, right: 0.05, up: 0.05 }[key];
    if (step) return setVolume(settings.volume + step);
    if (key === 'select' || key === 'exit') return volumeKey();
    if (!['mute', 'louder', 'quieter', 'volume'].includes(key)) volumeEl.hidden = true;
  } else pickingVolume = false;
  if (reactions.press(key)) return;
  if (screen === 'profile' && profileScreen.press(key)) return;

  if (key === 'update') return restartTv();
  if (key === 'category') return toggleGenres();
  if (screen === 'guide' && guide.menu !== null) {
    const all = genresOf(stations);
    const step = { up: -1, down: 1 }[key];
    if (step) { guide.menu = (guide.menu + step + all.length) % all.length; return drawGuide(); }
    if (key === 'select') return setGenre(all[guide.menu]);
    if (key) setGenre(null); // anything else closes it
    if (['exit', 'left', 'right', 'page-up', 'page-down'].includes(key)) return;
  }

  if (key === 'episodes') return openEpisodes(screen === 'guide' ? guide.station : screen === 'details' ? details.station : current);
  if (/^\d$/.test(key) && ['friends', 'ondemand'].includes(screen)) return;
  if (/^\d$/.test(key)) return screen === 'details' ? menuSelect(Number(key)) : digit(key);
  switch (key) {
    case 'power': return power();
    case 'settings': return screen === 'settings' && !sizing ? show('tv') : openSettings();
    case 'guide': return screen === 'guide' ? show('tv') : openGuide();
    case 'mute':
      // If this same press just turned the sound on, don't turn it straight back off.
      if (performance.now() - soundOnAt > 300) video.muted = !video.muted;
      applySettings();
      return drawVolume();
    case 'volume': return volumeKey();
    case 'louder': return setVolume(settings.volume + 0.05);
    case 'quieter': return setVolume(settings.volume - 0.05);
    case 'previous': {
      const back = stations.find((s) => s.number === previous);
      if (back) { show('tv'); tune(back); }
      return;
    }
    case 'format': {
      const modes = ['fit', 'fill', 'stretch'];
      settings.format = modes[(modes.indexOf(settings.format) + 1) % modes.length];
      applySettings(); save();
      return toast(`Picture: ${FORMATS[settings.format]}`);
    }
    case 'together': return togetherEl.hidden || screen !== 'tv' ? openTogether() : closeTogether();
    case 'profile': return screen === 'profile' ? closeProfile() : openProfile();
    case 'rate': case 'favorite': { // whatever you're looking at, or else what's on
      const e = (screen === 'guide' ? guide.airing : screen === 'details' ? details.airing : screen === 'ondemand' ? { episode: onDemand.picked()?.episodes[0] } : playing)?.episode;
      if (!e) return toast('Nothing is on right now');
      if (e.live) return toast('This is a live stream, not a show', 3000);
      if (key === 'rate') return rateShow(e.show);
      toast(profile.favorite(e.show) ? `${e.show} is a favorite now` : `${e.show} is off your favorites`, 3000);
      return together.tellProfile();
    }
    case 'join': return joinKey();
    case 'decline': return declineKey();
    case 'live': return liveKey();
    case 'friends': return friendsKey();
    case 'ondemand': return openOnDemand();
    case 'sync': return syncKey();
    case 'size': return screen === 'settings' && sizing ? closeSizes() : openSizes();
    case 'scanlines': settings.scanlines = !settings.scanlines; applySettings(); return save();
    case 'fullscreen': return fullScreen();
  }

  if (key === 'select' && !entry.hidden) return enterNumber();

  if (screen === 'friends') return friendsScreen.press(key);
  if (screen === 'ondemand') return onDemand.press(key);
  if (screen === 'settings' && sizing) {
    const step = { up: -1, down: 1, 'page-up': -SIZE_ROWS, 'page-down': SIZE_ROWS }[key];
    if (step) return sizeMove(step);
    if (key === 'select' || key === 'right') return sizeSelect(sizing.pick);
    if (key === 'exit' || key === 'left') return closeSizes();
  } else if (screen === 'settings') {
    if (coloring) return colorKey(key);
    if (key === 'up' || key === 'down') { choice = (choice + (key === 'down' ? 1 : -1) + page.length) % page.length; return drawSettings(); }
    if (key === 'select' || key === 'right' || key === 'left') return changeSetting(choice);
    if (key === 'exit') return leaveSettings();
  } else if (screen === 'tv') {
    const step = { up: 1, 'page-up': 1, down: -1, 'page-down': -1 }[key];
    if (step) return channelStep(step);
    if (key === 'exit') { if (banner.hidden) closeTogether(); banner.hidden = true; }
    if (key === 'select' && banner.hidden && !togetherEl.hidden) return settings.name && !members().length ? joinKey() : wordsEl.focus();
    if (key === 'info') return banner.hidden || !banner.full ? showBanner(true) : (banner.hidden = true);
    if (key === 'select') return banner.hidden ? showBanner(false) : ACTIONS[bannerIcon][2]();
    if (key === 'left' || key === 'right') {
      if (!banner.hidden) bannerIcon = (bannerIcon + (key === 'right' ? 1 : -1) + ACTIONS.length) % ACTIONS.length;
      showBanner(!banner.hidden && banner.full);
    }
  } else if (screen === 'guide') {
    const move = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], 'page-up': [0, -ROWS], 'page-down': [0, ROWS] }[key];
    if (move) return guideMove(...move);
    if (key === 'select') return guideSelect();
    if (key === 'info' && guide.airing) return openDetails(guide.station, guide.airing);
    if (key === 'exit') return show('tv');
  } else if (screen === 'details' && details.pick != null) {
    const step = { up: -1, down: 1, 'page-up': -LIST_ROWS, 'page-down': LIST_ROWS }[key];
    if (step) return pickMove(step);
    if (key === 'select') return watch(details.station, details.station.episodes[details.pick]);
    if (key === 'exit' || key === 'left') { details.pick = null; return drawDetails(); }
  } else if (screen === 'details') {
    if (key === 'up' || key === 'down') { details.item = (details.item + (key === 'down' ? 1 : -1) + MENU.length) % MENU.length; drawDetails(); }
    if (key === 'select' || key === 'right') return menuSelect(details.item);
    if (key === 'exit' || key === 'left' || key === 'info') return closeDetails();
  }
}

const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'select', ' ': 'select',
  Escape: 'exit', Backspace: 'exit', PageUp: 'page-up', PageDown: 'page-down',
  g: 'guide', i: 'info', e: 'episodes', p: 'previous', m: 'mute', f: 'fullscreen', c: 'category', d: 'update', v: 'format', s: 'scanlines', z: 'size', w: 'together', j: 'join', n: 'decline', k: 'sync', l: 'live', a: 'friends', b: 'ondemand', r: 'react', u: 'profile', y: 'rate', h: 'favorite', t: 'settings', o: 'power',
  '+': 'louder', '=': 'louder', '-': 'quieter', _: 'quieter',
};
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('#friends input')) return friendsScreen.typing(e); // typing, not using the remote
  if (e.target.closest?.('#together input')) { if (e.key === 'Escape') { e.preventDefault(); closeTogether(); } return; } // typing, not using the remote
  const key = /^\d$/.test(e.key) ? e.key : KEYS[e.key] ?? KEYS[e.key.toLowerCase()];
  if (screen === 'off' || screen === 'startup' ? !['Tab', 'Shift'].includes(e.key) : key) {
    e.preventDefault();
    press(key);
  }
});
tv.addEventListener('click', (e) => {
  if (screen === 'off') return power();
  if (screen === 'startup') return leaveStartup();
  if (e.target.id === 'bubbles') return; // bubbles.js
  if (saver.on) { stopSaver(); if (!e.target.closest('#toast')) return; }
  if (e.target.closest('#logo')) return logoClick();
  if (e.target.closest('#profile') && !e.target.closest('.icons')) return; // it takes its own clicks
  const hit = (name) => e.target.closest(`[data-${name}]`)?.getAttribute(`data-${name}`);
  if (e.target.closest('#volume')) return hit('mute') ? press('mute') : undefined;
  const station = (n) => stations.find((s) => s.number === Number(n));
  if (hit('restart')) return restartTv();
  if (hit('open') === 'genres') return toggleGenres();
  if (screen === 'guide' && guide.menu !== null) { // a click next to the list only closes it
    setGenre(genresOf(stations)[hit('genre') ?? -1]);
    if (!e.target.closest('.icons')) return;
  }
  if (hit('action')) { bannerIcon = Number(hit('action')); return ACTIONS[bannerIcon][2](); }
  if (hit('pick')) return watch(details.station, details.station.episodes[hit('pick')]);
  if (hit('color')) { if (coloring) coloring.at = colorsFor(hit('part')).findIndex((c) => c.id === hit('color')); pickColor(hit('part'), hit('color')); return drawSettings(); }
  if (hit('slide')) return; // see the pointer below
  if (hit('setting')) return changeSetting(Number(hit('setting')));
  if (hit('item')) return menuSelect(Number(hit('item')));
  if (e.target.closest('.icons [data-size]')) return openSizes();
  if (hit('pick-size')) return sizeSelect(Number(hit('pick-size')));
  if (hit('live')) return hit('live') === 'stop' ? goLive.stop() : liveKey();
  if (hit('chat')) return chatAction(hit('chat'), hit('who'));
  if (hit('sync')) return syncKey();
  if (hit('row')) { rowOpen = rowOpen === hit('row') ? null : hit('row'); return drawTogether(); }
  if (hit('picture')) return pics.toggle();
  if (hit('profile')) return openProfile(hit('profile'));
  if (hit('open') === 'favorites') return openProfile('me', 'favorites');
  if (hit('open') === 'friends') return screen === 'friends' ? undefined : openFriends();
  if (hit('open') === 'ondemand') return screen === 'ondemand' ? undefined : openOnDemand();
  if (hit('open')) return hit('open') === 'together' ? openTogether() : openSettings();
  if (hit('close')) return closeTogether();
  if (e.target.closest('#together')) return;
  if (e.target.closest('#friends')) return friendsScreen.click(e.target);
  if (e.target.closest('#ondemand')) return onDemand.click(e.target);
  if (hit('tune')) { show('tv'); return tune(station(hit('tune'))); }
  if (hit('channel')) { pointAt(e.target.closest('[data-channel]'), e.clientX); return guideSelect(); }
  if (e.target.closest('#picture')) return screen === 'tv' ? press('info') : show('tv');
});
guideEl.addEventListener('mousemove', (e) => {
  if (guide.menu !== null) {
    const row = e.target.closest('[data-genre]')?.dataset.genre;
    if (row && Number(row) !== guide.menu) { guide.menu = Number(row); drawGuide(); }
    return;
  }
  const cell = e.target.closest('[data-channel]');
  if (!cell) return;
  pointAt(cell, e.clientX);
  drawGuide();
});
guideEl.addEventListener('contextmenu', (e) => {
  const cell = e.target.closest('[data-channel]');
  if (!cell) return;
  e.preventDefault();
  pointAt(cell, e.clientX);
  if (guide.airing) openDetails(guide.station, guide.airing);
});
tv.addEventListener('wheel', (e) => {
  if (!e.deltaY || saver.on) return;
  if (screen === 'guide' && guide.menu === null) guideMove(0, Math.sign(e.deltaY));
  if (screen === 'ondemand') onDemand.wheel(e.target, Math.sign(e.deltaY));
  if (screen === 'details' && details.pick != null) pickMove(Math.sign(e.deltaY));
  if (screen === 'settings' && sizing) sizeMove(Math.sign(e.deltaY));
}, { passive: true });

let idle;
function awake() {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle = setTimeout(() => document.body.classList.add('idle'), 4000);
}
addEventListener('mousemove', awake);
awake();

// ---- the clock that runs it all --------------------------------------------

function tick() {
  if (screen === 'off' || !current || saver.on) return;
  if (playing?.live && now() >= playing.end && !(playing.episode.youtubeVideo && mayFinish(youtube.spot()?.left, now() - playing.end))) playLive();
  // Catch up after the computer slept or the stream stalled.
  if (!video.srcObject && (playing?.live || playing?.joined) && !sync.leads && video.readyState > 2 && !video.seeking && !video.ended) {
    const expected = now() - playing.start;
    if (Math.abs(video.currentTime - expected) > (following ? 3 : 20) && expected < video.duration - 1) video.currentTime = expected;
  }
  if (!banner.hidden) drawBanner();
  countWatching();
  if (screen === 'profile') profileScreen.refresh();
  if (chat.overdue()) othersChanged();
  drawTogether(); // how long you've been friends
  friendsScreen.draw();
  if (screen === 'ondemand') onDemand.draw();
  if (screen === 'guide') {
    if (guide.from < earliest()) guide.from = earliest();
    if (guide.airing && guide.airing.end <= guide.from) focusGuide(guide.station, now());
    drawGuide();
  }
}

let lineupText = '';
async function loadLineup() {
  let text = '{"stations":[]}'; // with no server (GitHub Pages, say) the demo still runs
  try {
    const res = await fetch('/api/lineup');
    if (res.ok) text = await res.text();
    else if (lineupText) return;
  } catch {
    if (lineupText) return;
  }
  if (text === lineupText) return;
  lineupText = text;
  const { mode = 'online', chosen = false, cloud: shared = {}, stations: real, update: ready = null } = JSON.parse(text);
  cloud = shared;
  update = ready;
  setTimeout(tellUpdate); // after the other news in here
  const switched = mode !== internet.mode;
  internet = { mode, chosen };
  demo = !real.some((s) => s.episodes.length);
  lineup = demo ? demoStations : real;
  if (demo && mode === 'offline') lineup = [{ number: 100, name: 'Offline Mode', callsign: 'OFFLN', category: 'variety', episodes: [] }];
  stations = withLive();
  if (!current || screen === 'off') return;
  // Files were added or removed while the TV is on: stay on the same channel number.
  const gone = !stations.some((s) => s.number === current.number);
  if (switched) toast(mode === 'online' ? 'Back online' : chosen ? 'Offline mode is on' : 'No internet. Offline mode is on', 5000);
  else if (gone) toast(`Channel ${current.number} went offline`);
  current = stations.find((s) => s.number === current.number) ?? stations[0];
  if (gone) showBanner(true);
  const fresh = (s, e) => s.episodes.find((x) => x.id === e?.id) ?? e;
  if (playing) playing.episode = fresh(current, playing.episode);
  if (gone) playLive();
  else if (playing?.live !== false && nowPlaying(current, now())?.episode.id !== playing?.episode.id) playLive();
  if (screen === 'details') {
    const picked = details.pick != null && details.station.episodes[details.pick].id;
    details.station = stations.find((s) => s.number === details.station.number) ?? current;
    details.airing = { ...details.airing, episode: fresh(details.station, details.airing.episode) };
    if (picked) details.pick = Math.max(0, details.station.episodes.findIndex((x) => x.id === picked));
    if (details.station.episodes.length) drawDetails(); else show('tv');
  }
  if (!stations.some((s) => genreOf(s) === guide.category)) guide.category = 'all';
  if (guide.menu !== null) guide.menu = Math.min(guide.menu, genresOf(stations).length - 1);
  if (screen === 'settings') drawSettings();
  if (screen === 'guide') { focusGuide(stations.find((s) => s.number === guide.station?.number) ?? current, guideTime()); drawGuide(); }
}

// ---- starting up -----------------------------------------------------------

let leaving = false;
/** Off the startup screen and on to the guide. */
async function leaveStartup() {
  if (leaving) return;
  leaving = true;
  await loadLineup();
  if (current) show('tv'); // "Check again" in Settings: the TV was on all along
  else { screen = 'off'; power(); if (current) openGuide(); } // the guide comes first, with the channel in its small picture
  if (cloud.invited && !cloud.found && !settings.invited) { // the first time only
    settings.invited = true;
    save();
    openSettings();
    choice = SETTINGS.findIndex(([label]) => label === 'Shared cloud');
    drawSettings();
  }
  leaving = false;
}
connect({
  version: (v) => { version = v.version ? String(v.version) : ''; commit = v.commit ?? ''; },
  startup(state) {
    lastStartup = state;
    if (screen === 'startup' && state.running) paint(startupEl, startupScreen(state, version));
    if (!state.done) return;
    if (screen !== 'startup') { loadLineup(); return; }
    if (!startupEl.firstChild) return leaveStartup(); // the TV was already running: nothing to show
    paint(startupEl, startupScreen(state, version));
    setTimeout(() => { if (screen === 'startup') leaveStartup(); }, 1200); // time to read how it ended
  },
  lineup: () => { if (screen !== 'startup') loadLineup(); },
  meet: (data) => together.meet(data),
  missing: leaveStartup,
});
for (const event of ['online', 'offline']) addEventListener(event, () => order('/api/check'));

applySettings();
setInterval(tick, 250);
setInterval(() => { if (screen !== 'startup') loadLineup(); }, 30000);

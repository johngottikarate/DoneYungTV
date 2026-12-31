// Starts the TV and connects its parts. Each part has a file of its own, and gets here what it needs from the others.

import { createBanner } from './banner.js';
import { NAME } from './brand.js';
import { createBubbleMode } from './bubble-mode.js';
import { createCompany } from './company.js';
import { createDetails } from './details.js';
import { about, credit, freshEpisode, isLiveStream, stationLogo } from './episodes.js';
import { createFirstSound } from './first-sound.js';
import { CELL_SIZES, fitStyle } from './fit-text.js';
import { createFriendsTab } from './friends-tab.js';
import { createGoLive } from './golive.js';
import { createGuide } from './guide.js';
import { esc } from './html.js';
import { createIconRow } from './icon-row.js';
import { icons } from './icons.js';
import { createIdleScreen } from './idle-screen.js';
import { internet, readLineup, stations } from './lineup.js';
import { logo as ourLogo } from './logo.js';
import { isAero } from './look.js';
import { createMail } from './mail.js';
import { createMouse } from './mouse.js';
import { setNotice } from './notice.js';
import { createNumberEntry } from './number-entry.js';
import { current, playing, setCurrent, setPlaying } from './on-now.js';
import { createOnDemand, libraryOf } from './ondemand.js';
import { onShow, screen, show } from './open-screen.js';
import { createOurWindow } from './our-window.js';
import { $, paint } from './page.js';
import { createPictureSettings } from './picture-settings.js';
import { createPlayer } from './player.js';
import { createProfileTab } from './profile-tab.js';
import { createRemote } from './remote.js';
import { friends } from './saved-people.js';
import { airings, nowPlaying } from './schedule.js';
import { setScreen } from './screen.js';
import { settings } from './settings.js';
import { createSettingsScreen } from './settings-screen.js';
import { createStartingUp } from './starting-up.js';
import { order } from './startup.js';
import { clock, now, runningTime, weekday } from './time.js';
import { hideToast, toast } from './toast.js';
import { createTuner } from './tuner.js';
import { createTvScreen } from './tv-screen.js';
import { restartTv, tellUpdate } from './updates.js';
import { createVolume } from './volume.js';
import { createWebPlayer } from './web-player.js';

const [tv, picture, video] = ['tv', 'picture', 'video'].map($);

document.title = NAME; // also the name of the window
$('logo').innerHTML = ourLogo();

/** Every button of the remote. Many parts of the TV press one for you. */
const press = (key) => remote.press(key);

onShow(() => {
  if (screen !== 'tv') banner.hide();
  web.fit();
  setTimeout(tellUpdate);
  bubbleMode.look();
});

// ---- picture ---------------------------------------------------------------

addEventListener('resize', () => {
  setScreen(tv, settings);
  web.fit();
  idleScreen.fit();
  settingsScreen.refresh();
});
const ourWindow = createOurWindow();

const sound = createFirstSound(video, {
  allowed() {
    hideToast();
    applySettings();
    if (video.readyState) player.startVideo();
  },
  say: toast,
});

const GONE = [100, 101, 150]; // YouTube's own words for: it's gone, or it doesn't play outside YouTube. Other numbers can be this PC
const playerEvents = (site) => ({
  ready() { clearTimeout(picture.searching); setNotice(null); if (idleScreen.on) web.pause(); },
  blocked() { // same rule as for videos: start silent, and add the sound at the first key or click
    sound.refused(() => {
      applySettings();
      web.resume();
    });
  },
  ended() {
    if (playing?.episode.youtubeVideo) { if (!playing.live) playLive(); return; } // on the guide's clock, the next one starts by itself
    web.stop();
    setNotice('This station is off the air.', `The ${site} stream has ended. It may have moved to a new link.`);
  },
  error(code) {
    clearTimeout(picture.searching);
    web.stop();
    setNotice('This program cannot be shown. (721)', code == null ? `${site} did not answer. Check your internet connection.` : playing?.episode.youtubeVideo ? `YouTube doesn't play this one here${GONE.includes(code) ? ', so the TV hides it from now on' : ''}. Something else starts in a moment. (${code})` : `YouTube could not play this stream. It may have ended or moved. (${code})`);
    if (code == null || !playing?.episode.youtubeVideo) return;
    if (GONE.includes(code)) order('/api/failed', { video: playing.episode.youtubeVideo }); // hidden from now on (lib/videos.js)
    if (!playing.joined) picture.searching = setTimeout(skipAhead, 6000);
  },
});
/** A video that doesn't play, like a movie that isn't free anymore, would leave the channel empty for hours. So the next one starts early. */
function skipAhead() {
  if (!playing.live && !playing.tries) return playLive(); // picked from a list, like On Demand: back to what's on
  const { end, after = end, tries = 0 } = playing;
  const next = airings(current, after, after + 1)[0];
  if (!next || next.episode.id === playing.episode.id || tries >= 4) return;
  play({ episode: next.episode, start: now(), end: now() + next.episode.duration, after: next.end, tries: tries + 1 }, false);
  banner.show(true);
}

const web = createWebPlayer({
  events: playerEvents,
  isCovered: () => idleScreen.on,
  clicked() {
    sound.allow();
    if (screen === 'tv') press('info');
  },
});
const goLive = createGoLive({
  send: (id, data) => together.tellLive(id, data),
  stream: (from, stream) => player.showStream(from, stream),
  failed: (from, why) => player.streamFailed(from, why),
  changed: () => company.streamsChanged(),
});
const player = createPlayer(video, {
  web,
  goLive,
  sound,
  me: () => together.me,
  isIdle: () => idleScreen.on,
  changed: () => together.tell(),
});
const { play, playLive } = player;

const { tune, watch, step: channelStep, goBack } = createTuner({
  play,
  playLive,
  leaveFriend: () => watchAlong.stop(),
  announce: () => banner.announce(),
});

// ---- On Demand -------------------------------------------------------------

let demandBack = 'guide'; // where it was opened, and where Esc goes
const onDemand = createOnDemand($('ondemand'), {
  paint, esc, icons, logo: stationLogo,
  lists: () => libraryOf(stations, isLiveStream),
  facts: ({ episodes: [e, ...more] }) => (more.length ? `${more.length + 1} episodes` : [e.rating, runningTime(e.duration)].filter(Boolean).join(' - ')),
  about: ({ show: name, episodes }) => (episodes.length > 1 ? `${name}. ${episodes[0].description ?? `${episodes.length} episodes. Pick one to watch.`}` : about(episodes[0])),
  credit: (t) => credit(t.episodes[0]),
  /** A movie starts right away. A show opens its episodes, and I opens the details of either. */
  play({ station, episodes: [e, ...more] }, info) {
    if (!more.length && !info) return watch(station, e);
    details.open(station, { episode: e, start: now(), end: now() + e.duration });
    if (more.length) details.showEpisodes();
  },
  date: () => weekday(now()),
  clock: () => clock(now()),
  row: () => iconRow('ondemand'),
  fit: (text, width = 23) => fitStyle(text, width, CELL_SIZES),
  back: leaveOnDemand,
});
/** The B key, and the button under the guide. */
function openOnDemand() {
  if (screen === 'ondemand') return leaveOnDemand();
  demandBack = screen === 'tv' ? 'tv' : 'guide';
  show('ondemand');
  onDemand.open();
}
function leaveOnDemand() { if (demandBack === 'tv') show('tv'); else guide.open(); }

// ---- a click on the logo ---------------------------------------------------

const bubbleMode = createBubbleMode(video);
const idleScreen = createIdleScreen({
  started: player.pause,
  ended: player.goOn,
  press,
  fullScreen: ourWindow.fullScreen,
});

// ---- watching together ------------------------------------------------------

const company = createCompany({
  video,
  player,
  goLive,
  tv: {
    tune,
    join(airing) {
      play(airing, false, true);
      banner.show(true);
    },
    carryOn() {
      playLive();
      banner.show(false);
    },
    channelsChanged() {
      guide.checkStation();
      if (screen === 'details' && !stations.includes(details.station)) show('tv');
      guide.checkGenre();
    },
    makeRoom: () => banner.hide(),
    drawPeople() {
      banner.refresh();
      if (screen === 'guide') guide.draw();
      friendsTab.draw();
    },
    drawFriends: () => friendsTab.draw(),
    profileChanged: () => profileTab.refresh(),
  },
});
const { together, members, reactions, watchAlong, inSync, panel, liveChannels, chatActions, whoLine } = company;
tv.addEventListener('error', (e) => { if (e.target.matches?.('.face img')) e.target.remove(); }, true); // the letter behind it shows

// ---- the guide, and what goes with it --------------------------------------

/** Back to a screen the way you left it. */
function backTo(name) {
  show(name);
  const screens = { guide, details, friends: friendsTab, ondemand: onDemand, mail };
  screens[name]?.draw();
}
const iconRow = createIconRow({
  genre: () => guide.genre,
  asks: () => (settings.name ? together.people().filter((p) => friends.status(p.id) === 'asks').length : 0),
  mail: () => mail.count(),
  isLive: () => Boolean(goLive.id),
});
/** The line in the guide and the banner. A friend goes first, because mail can wait. */
const newsLine = () => whoLine() || mail.line();
const details = createDetails($('details'), { tune, watch, rate: (name) => profileTab.rate(name), backTo });
const guide = createGuide($('guide'), { tune, watch, openDetails: details.open, iconRow, whoLine: newsLine });
const mail = createMail($('mail'), { iconRow, openGuide: guide.open });
const banner = createBanner($('banner'), {
  press,
  openGuide: guide.open,
  openDetails: details.open,
  openEpisodes: details.openEpisodes,
  openSettings: () => settingsScreen.open(),
  watch,
  whoLine: newsLine,
});

const friendsTab = createFriendsTab($('friends'), {
  company,
  icons: () => iconRow('friends'),
  openProfile: (id) => profileTab.open(id),
  openGuide: guide.open,
});
const profileTab = createProfileTab($('profile'), {
  company,
  player,
  icons: () => iconRow('favorites'),
  backTo,
  inFrontOfYou,
});

const numberEntry = createNumberEntry($('entry'), {
  otherUse(digit) {
    if (screen !== 'details') return ['friends', 'ondemand', 'mail'].includes(screen);
    details.choose(digit);
    return true;
  },
  /** To the channel with this number, or the nearest one. In the guide you only go to its row. */
  entered(wanted) {
    const pool = screen === 'guide' ? guide.listed() : stations;
    const nearest = pool.reduce((a, b) => (Math.abs(b.number - wanted) < Math.abs(a.number - wanted) ? b : a), pool[0]);
    if (screen === 'guide') guide.goTo(nearest);
    else if (screen === 'tv') tune(nearest);
  },
});

// ---- settings ---------------------------------------------------------------

const { apply: applySettings, nextFormat, toggleScanlines } = createPictureSettings({ video, web, bubbleMode });
const volume = createVolume($('volume'), { video, sound, apply: applySettings });
const settingsScreen = createSettingsScreen($('settings'), {
  press,
  apply: applySettings,
  loadLineup,
  shareState: () => together.tell(),
  openFriends: friendsTab.open,
  openGuide: guide.open,
  backTo,
  startup: () => startingUp.info,
});

// ---- every button, from the keyboard or the mouse ----

function turnOn() {
  if (!stations.length) return; // still starting up
  show('tv');
  setCurrent(null);
  tune(stations.find((s) => s.number === settings.channel) ?? stations[0]);
}
function turnOff() {
  watchAlong.end();
  goLive.stop();
  panel.close();
  reactions.close();
  show('off');
  together.tell();
  setPlaying(null);
  numberEntry.close();
  volume.close();
  hideToast();
  player.stop();
}

/** The episode you're looking at, or else what's on. */
function inFrontOfYou() {
  if (screen === 'guide') return guide.airing?.episode;
  if (screen === 'details') return details.airing?.episode;
  if (screen === 'ondemand') return onDemand.picked()?.episodes[0];
  return playing?.episode;
}

const buttons = {
  // screens
  guide: () => (screen === 'guide' ? show('tv') : guide.open()),
  category: guide.toggleGenres,
  episodes() {
    if (screen === 'guide') return details.openEpisodes(guide.station);
    details.openEpisodes(screen === 'details' ? details.station : current);
  },
  ondemand: openOnDemand,
  mail: mail.toggle,
  friends: friendsTab.toggle,
  profile: profileTab.toggle,
  settings: settingsScreen.toggle,
  size: settingsScreen.toggleSizes,
  // the TV itself
  power: turnOff,
  previous: goBack,
  fullscreen: ourWindow.fullScreen,
  format: nextFormat,
  scanlines: toggleScanlines,
  update: restartTv,
  mute: volume.mute,
  volume: volume.toggle,
  louder: () => volume.change(1),
  quieter: () => volume.change(-1),
  // friends
  together: panel.toggle,
  join: chatActions.join,
  decline: chatActions.decline,
  sync: inSync.toggle,
  live: liveChannels.press,
  rate: profileTab.rateThis,
  favorite: profileTab.favoriteThis,
};

/** While the list of genres is open, it takes the arrow keys. These two still do what they always do. */
const pressGenres = (key) => screen === 'guide' && !['category', 'update'].includes(key) && guide.pressGenres(key);
const tvScreen = createTvScreen({ step: channelStep, banner, panel, members, join: chatActions.join });

const remote = createRemote({
  turnOn,
  skipStartup: () => startingUp.leave(),
  wake: player.wake,
  first: [
    company.pressReact,
    volume.press,
    reactions.press,
    (key) => screen === 'profile' && profileTab.press(key),
    pressGenres,
    numberEntry.press,
  ],
  buttons,
  screens: {
    tv: tvScreen,
    guide,
    details,
    friends: friendsTab,
    ondemand: onDemand,
    mail,
    settings: settingsScreen,
  },
  typing: { friends: friendsTab.typing, together: panel.typing },
});

const stay = () => {}; // the click was for this, and there's nothing left to do
createMouse(tv, {
  turnOn,
  skipStartup: () => startingUp.leave(),
  idleScreen,
  clicks: [
    ['#logo', () => (isAero() ? bubbleMode.toggle() : idleScreen.start())],
    ['#settings', (_, { target }) => settingsScreen.click(target)],
    ['#profile', (_, e) => profileTab.click(e), (target) => !target.closest('.icons')],
    ['#volume [data-mute]', () => press('mute')],
    ['#volume', stay],
    ['[data-restart]', restartTv],
    ['[data-open=genres]', guide.toggleGenres],
    ['#tv', stay, (target) => screen === 'guide' && guide.clickGenres(target)], // an open list of genres closes first
    ['[data-action]', ({ dataset }) => banner.click(Number(dataset.action))],
    ['#details', (_, { target }) => details.click(target)],
    ['.icons [data-size]', settingsScreen.openSizes],
    ['[data-live=stop]', goLive.stop],
    ['[data-live]', liveChannels.press],
    ['[data-chat]', ({ dataset }) => chatActions.act(dataset.chat, dataset.who)],
    ['[data-sync]', inSync.toggle],
    ['[data-row]', ({ dataset }) => panel.toggleRow(dataset.row)],
    ['[data-picture]', panel.togglePictures],
    ['[data-profile]', ({ dataset }) => profileTab.open(dataset.profile)],
    ['[data-open=favorites]', () => profileTab.open('me', 'favorites')],
    ['[data-open=friends]', () => { if (screen !== 'friends') friendsTab.open(); }],
    ['[data-open=ondemand]', () => { if (screen !== 'ondemand') openOnDemand(); }],
    ['[data-open=mail]', () => { if (screen !== 'mail') mail.toggle(); }],
    ['[data-open=together]', panel.open],
    ['[data-open=settings]', () => settingsScreen.open()],
    ['[data-close]', panel.close],
    ['#together', stay],
    ['#friends', (_, { target }) => friendsTab.click(target)],
    ['#ondemand', (_, { target }) => onDemand.click(target)],
    ['#mail', (_, { target }) => mail.click(target)],
    ['[data-tune]', ({ dataset }) => {
      show('tv');
      tune(stations.find((s) => s.number === Number(dataset.tune)));
    }],
    ['[data-channel]', (cell, { clientX }) => guide.click(cell, clientX)],
    ['#picture', () => (screen === 'tv' ? press('info') : show('tv'))],
  ],
  wheel: {
    guide: guide.wheel,
    details: details.wheel,
    settings: settingsScreen.wheel,
    ondemand: (step, target) => onDemand.wheel(target, step),
    mail: mail.wheel,
  },
});

// ---- the clock that runs it all --------------------------------------------

function tick() {
  if (screen === 'off' || !current || idleScreen.on) return;
  player.tick(inSync.leads ? Infinity : watchAlong.following ? 3 : 20);
  banner.refresh();
  profileTab.count();
  if (screen === 'profile') profileTab.refresh();
  company.tick();
  friendsTab.draw();
  if (screen === 'ondemand') onDemand.draw();
  if (screen === 'mail') mail.draw();
  if (screen === 'guide') guide.tick();
}

async function loadLineup() {
  const news = await readLineup();
  if (!news) return;
  setTimeout(tellUpdate); // after the other news in here
  liveChannels.add(); // right away, because until then `stations` is still the old lineup
  if (!current || screen === 'off') return;
  // Files were added or removed while the TV is on: stay on the same channel number.
  const gone = !stations.some((s) => s.number === current.number);
  if (news.switched) toast(internet.mode === 'online' ? 'Back online' : internet.chosen ? 'Offline mode is on' : 'No internet. Offline mode is on', 5000);
  else if (gone) toast(`Channel ${current.number} went offline`);
  setCurrent(stations.find((s) => s.number === current.number) ?? stations[0]);
  if (gone) banner.show(true);
  if (playing) playing.episode = freshEpisode(current, playing.episode);
  if (gone) playLive();
  else if (playing?.live !== false && !(now() < playing?.end && current.episodes.some((x) => x.id === playing.episode.id)) // a movie that left the channel moves the others, but never cuts off what you're watching
    && nowPlaying(current, now())?.episode.id !== playing?.episode.id) playLive();
  if (screen === 'details') {
    details.newLineup();
  }
  guide.checkGenre();
  settingsScreen.refresh();
  if (screen === 'guide') guide.goTo(stations.find((s) => s.number === guide.station?.number) ?? current);
}

// ---- starting up -----------------------------------------------------------

const startingUp = createStartingUp($('startup'), {
  loadLineup,
  turnOn,
  openGuide: guide.open,
  openSettings: settingsScreen.open,
  meet: together.meet,
  started: mail.check,
});
for (const event of ['online', 'offline']) addEventListener(event, () => order('/api/check'));

applySettings();
setInterval(tick, 250);
setInterval(() => { if (screen !== 'startup') loadLineup(); }, 30000);

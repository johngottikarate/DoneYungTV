// Serves the UI, the channel lineup and the video files. No dependencies.
import { createServer } from 'node:http';
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanMedia } from './lib/scan.js';
import { createCloud, makeFolder } from './lib/cloud.js';
import { createGifs } from './lib/gifs.js';
import { createLiveCheck } from './lib/live.js';
import { createLinkCheck } from './lib/links.js';
import { createVideoCheck, videosOf } from './lib/videos.js';
import { createNet } from './lib/net.js';
import { createStartup } from './lib/startup.js';
import { createTogether } from './lib/together.js';
import { createPeople } from './lib/people.js';
import { createMeet } from './lib/meet.js';
import { createSaved } from './lib/saved.js';
import { GET_DRIVE, makeShows, openFolder, openInBrowser, readInstalled } from './lib/installed.js';
import { dancer, dancers } from './lib/dancer.js';
import { folderOnce, shortcutOnce, showsOnce } from './lib/shortcut.js';
import { readLetters } from './lib/patch-notes.js';
import { keepSong, sharedSongs } from './lib/song.js';
import { newer, update, version } from './lib/update.js';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC = join(HERE, 'public');
const VERSION = JSON.parse(readFileSync(join(HERE, 'package.json'), 'utf8')).version ?? '';
const installed = readInstalled(HERE); // set if this TV came as an .exe
const MEDIA = process.env.MEDIA_DIR || installed?.shows || join(HERE, 'media');
const STATIONS = join(HERE, 'stations');
const CACHE = join(HERE, '.cache');
const SONG = join(CACHE, 'song'); // for the main menu: see lib/song.js
const DANCERS = join(CACHE, 'dancer'); // and lib/dancer.js
let port = Number(process.env.PORT || 4206);
const HOST = process.env.HOST || '127.0.0.1'; // HOST=0.0.0.0 opens it to your home network

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
};

// How we were started. start.js can start us again after an update, and TV_APP means we run
// behind the TV's own window, so closing the window turns us off.
const APP = Boolean(process.env.TV_APP);
const RESTART = 75;
const BUSY = 76;
const BUILD = `${process.pid}-${Date.now()}`; // a page from before a restart sees this change and reloads
const started = process.env.TV_STARTED || basename(process.argv[1] ?? '') === 'start.js';

const SETTINGS = join(CACHE, 'settings.json');
const settings = { offline: false };
try { Object.assign(settings, JSON.parse(readFileSync(SETTINGS, 'utf8'))); } catch { /* none saved yet */ }

const net = createNet();
const live = createLiveCheck({ connected: net.probe });
const links = createLinkCheck({ cacheFile: join(CACHE, 'links.json') });
const videos = createVideoCheck({ cacheFile: join(CACHE, 'videos.json'), changed: () => tell('lineup', {}) });
const cloud = createCloud({ cacheFile: join(CACHE, 'cloud.json'), ids: installed?.invite ? [basename(installed.invite)] : [], changed: () => tell('lineup', {}) });
const together = createTogether({ idFile: join(CACHE, 'together.json'), folder: () => (isOffline() ? null : cloud.folder) });
const meet = createMeet({
  keyFile: join(CACHE, 'meet.pem'),
  myId: together.id,
  heard: (from, data) => tell('meet', { from, data }),
  ready: () => tell('meet', {}),
});
const people = createPeople({
  myId: together.id,
  key: () => meet.key,
  others: together.peers,
  folder: () => (isOffline() ? null : cloud.folder),
});
const saved = createSaved(join(CACHE, 'saved.json'));
process.on('exit', () => together.leave());
const isOffline = () => settings.offline || net.online === false;
const findGifs = createGifs({ offline: isOffline });
let files = new Map();
let lastWarnings = '';

async function scan() {
  if (net.online === null && !settings.offline) await net.check();
  const result = await scanMedia(MEDIA, STATIONS, isOffline() ? [] : await cloud.scan(), { anyName: Boolean(installed) });
  files = result.files;
  const text = result.warnings.join('\n');
  if (text && text !== lastWarnings) console.warn(text);
  lastWarnings = text;
  return result;
}

/** Leaves out dead links, videos that don't play here, and channels that are offline. */
const playable = async (stations) => live.watchable(await videos.working(await links.working(stations)));

/** What can be watched right now. Offline that is only the videos on this PC. */
async function lineup() {
  const result = await scan();
  const offline = isOffline();
  const onThisPc = (s) => ({ ...s, episodes: s.episodes.filter((e) => e.src.startsWith('/file/')) });
  const stations = offline
    ? result.stations.map(onThisPc).filter((s, i) => s.episodes.length || !result.stations[i].episodes.length)
    : await playable(result.stations);
  return { stations, warnings: result.warnings, mode: offline ? 'offline' : 'online', chosen: settings.offline, cloud: { ...cloud.status, invited: Boolean(installed?.invite) }, update: waiting[0] ?? null };
}
scan.lineup = lineup;

// ---- talking to open pages -------------------------------------------------

const pages = new Set();
const message = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
function tell(event, data) { for (const page of pages) page.write(message(event, data)); }

const desktop = started && process.platform === 'win32' && process.env.TV_SHORTCUT !== 'off';

if (installed) await makeShows(MEDIA).then(() => desktop && showsOnce(HERE, MEDIA)).catch((err) => console.error(err.message));

/** Someone with an invite is still getting into the shared folder: notice by ourselves when they are. */
async function waitForFolder() {
  if (!installed?.invite || cloud.folder || isOffline()) return;
  await cloud.scan();
  if (!cloud.folder) return;
  if (desktop) await folderOnce(HERE, cloud.folder).catch(() => {});
  tell('lineup', {});
}
setInterval(waitForFolder, 10000).unref();
/** A TV that stays on keeps checking too. It only asks about what wasn't checked lately. */
async function checkVideos() {
  if (startup.state.done && !isOffline()) await videos.rest((await scan()).stations);
}
setInterval(() => checkVideos().catch(() => {}), 1800e3).unref();

/** The player said no to this video. */
async function videoFailed({ video }) {
  if (isOffline()) return;
  const ours = videosOf((await scan()).stations).some((e) => e.youtubeVideo === video);
  if (ours) await videos.failed(video);
}

const startup = createStartup({
  settings, net, live, links, videos, scan, cloud,
  shortcut: desktop ? () => shortcutOnce(HERE) : null,
  cloudShortcut: desktop ? (folder) => folderOnce(HERE, folder) : null,
  async update() {
    const wentBack = /^Went back/.test(process.env.TV_NEWS ?? '');
    if (process.env.TV_NEWS) return [wentBack ? 'warn' : 'ok', process.env.TV_NEWS.replace(/\n\s*- /g, ' / ').replace(': / ', ': ')];
    if (!process.env.TV_STARTED) return started ? ['ok', 'Checked by npm start'] : ['skip', 'Only checked by npm start'];
    const news = await update(HERE);
    console.log(news);
    if (!news.startsWith('Updated')) return [news.startsWith('You have') ? 'ok' : 'warn', news];
    process.send({ news });
    setTimeout(() => process.exit(RESTART), 200);
    return new Promise(() => {}); // the new version takes over from here
  },
}, (state) => tell('startup', state));

function openPage(res, inMenu) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
  pages.add(res);
  if (!inMenu && !startup.state.steps.length) startup.start(); // the first page with the TV open is what turns it on
  const hello = { build: BUILD, version: VERSION, commit: running?.slice(0, 7) ?? '', startup: startup.state };
  res.write(`retry: 700\n${message('hello', hello)}`);
  res.on('close', () => {
    pages.delete(res);
    leaveIfAlone(15000);
  });
}
let leaving;
function leaveIfAlone(ms) {
  if (!APP) return;
  clearTimeout(leaving);
  leaving = setTimeout(() => { if (!pages.size) process.exit(0); }, ms);
}

/** Is there something new in main while the TV is on? Open pages then offer to restart. */
let waiting = []; // what's new, newest first
const running = process.env.TV_STARTED && process.send ? await version(HERE) : null; // null: we can't restart ourselves
async function lookForUpdate() {
  if (!running || isOffline() || !pages.size) return;
  const news = await newer(HERE, running);
  if (!news.length || news[0] === waiting[0]) return; // no answer isn't news either
  waiting = news;
  tell('lineup', {});
}
setInterval(lookForUpdate, (Number(process.env.TV_LOOK) || 180) * 1000).unref();

/** Gets the update and starts again. The window stays open, and loads the new version by itself. */
async function restart() {
  if (!running) return { problem: 'Close the TV and open it again to get the update.' };
  const news = await update(HERE);
  console.log(news);
  if (!/^(Updated|You have)/.test(news)) return { problem: news };
  process.send({ news });
  setTimeout(() => process.exit(RESTART), 300);
  return { restarting: true };
}

/** Has the internet gone, or come back? Open pages get a new lineup if so. */
async function checkNet() {
  if (settings.offline) return;
  const before = net.online;
  const after = await net.check();
  if (before === null || before === after) return;
  console.log(after ? 'Back online.' : 'No internet. Offline mode is on.');
  if (after) live.forget();
  tell('lineup', {});
}
setInterval(checkNet, 15000).unref();

async function change({ offline }) {
  if (typeof offline !== 'boolean') return;
  settings.offline = offline;
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(SETTINGS, JSON.stringify(settings));
  if (!offline) {
    await net.check();
    live.forget();
  }
  tell('lineup', {});
}

const ORDERS = {
  '/api/settings': change,
  '/api/check': checkNet,
  // Looks for the shared folder now, and makes it if there is a Google Drive without one.
  '/api/cloud': async () => {
    if (isOffline()) return;
    // With an invite there is a folder already, so never make a second one: show the way in.
    await cloud.scan();
    if (!cloud.folder && cloud.shortcut) {
      openFolder(cloud.shortcut); // like a double-click: after that, Google Drive shows it to programs too
      await new Promise((done) => { setTimeout(done, 4000); });
    } else if (installed?.invite) {
      if (!cloud.folder) openInBrowser(cloud.status.drive ? installed.invite : GET_DRIVE);
    } else await makeFolder();
    await cloud.scan();
    if (desktop && cloud.folder) await folderOnce(HERE, cloud.folder).catch(() => {});
  },
  '/api/startup': () => { startup.start(); },
  '/api/restart': restart,
  // How this version does, for start.js. See public/works.js.
  '/api/how/menu': () => { process.send?.({ works: 'menu' }); },
  '/api/how/tv': () => { process.send?.({ works: 'tv' }); },
  '/api/how/failed': () => { process.send?.({ fails: true }); },
  '/api/failed': videoFailed,
  '/api/together': async (data) => {
    const answer = await together.exchange(data);
    if (answer.status !== 'on') { if (answer.status !== 'busy') meet.stop(); return answer; }
    const found = await people.update(data.state);
    if (together.speaks(data.page)) meet.update(people.meetable()); // not if it said goodbye while we looked
    return { ...answer, ...found, meet: meet.open };
  },
  '/api/meet': async ({ page, to, data }) => ({ sent: together.speaks(page) && !isOffline() && await meet.send(to, data) }),
  '/api/people/name': (data) => people.name(data),
  '/api/saved': ({ keep }) => (keep ? saved.keep(keep) : { saved: saved.read() }),
  '/api/gifs': (data) => findGifs(data.words, data.from),
};
/** Only our own page may give orders, not some other site you have open. */
function isOurPage({ headers }) {
  return ['same-origin', undefined].includes(headers['sec-fetch-site']) && /^application\/json/.test(headers['content-type'] ?? '');
}
/** Not some old phone on your home network that can't show the TV anyway. */
const isThisPc = ({ socket }) => /^(::1|(::ffff:)?127\.0\.0\.1)$/.test(socket.remoteAddress ?? '');
async function order(req, res, path) {
  if (!isOurPage(req) || (path.startsWith('/api/how/') && !isThisPc(req))) return res.writeHead(403).end();
  let body = '';
  // The first carries messages, connection details and your profile. The second is all a browser can save.
  const most = { '/api/together': 90000, '/api/meet': 30000, '/api/saved': 6e6 }[path] ?? 1000;
  req.setEncoding('utf8'); // keeps a letter whole when it arrives in two pieces
  for await (const part of req) {
    body += part;
    if (body.length > most) return res.writeHead(413).end();
  }
  let data;
  try { data = JSON.parse(body || '{}') ?? {}; } catch { return res.writeHead(400).end(); }
  const answer = await ORDERS[path](data);
  if (answer) res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(answer));
  else res.writeHead(204).end();
}

/** The shared folder, or null. The main menu asks for songs before the TV is on, so the folder may not be found yet. */
async function shared() {
  if (isOffline()) return null;
  if (!cloud.folder) await cloud.scan();
  return cloud.folder;
}
const songs = async () => sharedSongs(await shared());

/** Sends a file, honouring Range so the browser can jump into the middle of an episode. */
async function sendFile(req, res, path) {
  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) return res.writeHead(404).end('Not found');
  const headers = {
    'Content-Type': TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  };
  let start = 0;
  let end = info.size - 1;
  let status = 200;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(end, Number(range[2]));
    } else {
      start = Math.max(0, info.size - Number(range[2]));
    }
    if (start > end) return res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end();
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
  }
  headers['Content-Length'] = Math.max(0, end - start + 1);
  res.writeHead(status, headers);
  if (req.method === 'HEAD' || info.size === 0) return res.end();
  const stream = createReadStream(path, { start, end });
  stream.on('error', () => res.destroy());
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}

const server = createServer(async (req, res) => {
  try {
    const { pathname, searchParams } = new URL(req.url, 'http://tv');
    const path = decodeURIComponent(pathname);
    if (req.method === 'POST' && Object.hasOwn(ORDERS, path)) return await order(req, res, path);
    if (req.method === 'POST' && path === '/api/song') return res.writeHead(await keepSong(req, SONG)).end();
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    if (path === '/api/events') return openPage(res, searchParams.has('menu'));
    if (path === '/api/ping') return res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"app":"oldschool-ui"}');
    if (path === '/api/song') {
      const shared = searchParams.get('shared');
      const file = shared == null ? SONG : (await songs()).get(shared);
      return file ? await sendFile(req, res, file) : res.writeHead(404).end('Not found');
    }
    if (path === '/api/songs') {
      const body = JSON.stringify([...(await songs()).keys()]);
      return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(body);
    }
    if (path === '/api/dancer') {
      const file = await dancer(await shared(), DANCERS, searchParams.get('name') ?? '');
      return file ? await sendFile(req, res, file) : res.writeHead(204).end(); // it's fine to have none
    }
    if (path === '/api/dancers') {
      const body = JSON.stringify(await dancers(await shared(), DANCERS));
      return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(body);
    }
    if (path === '/api/mail') {
      const body = JSON.stringify(await readLetters(HERE));
      return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(body);
    }
    if (path === '/api/internet') {
      await shared();
      const body = JSON.stringify({ mode: isOffline() ? 'offline' : 'online', chosen: settings.offline });
      return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(body);
    }
    if (path === '/api/lineup') {
      const body = JSON.stringify(await lineup());
      return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(body);
    }
    if (path.startsWith('/file/')) {
      if (!files.size) await scan();
      const file = files.get(path.slice(6));
      return file ? await sendFile(req, res, file) : res.writeHead(404).end('Not found');
    }
    if (path === '/' && req.headers['sec-fetch-dest'] === 'document' && isThisPc(req)) process.send?.({ page: true });
    const target = normalize(join(PUBLIC, path === '/' ? 'index.html' : path));
    if (!target.startsWith(PUBLIC + sep)) return res.writeHead(403).end();
    await sendFile(req, res, target);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(err instanceof URIError ? 400 : 500);
    res.end();
  }
});

server.on('error', (err) => {
  if (err.code !== 'EADDRINUSE') throw err;
  if (APP && port < 4300) return server.listen(++port, HOST); // something else has that number: use the next one
  console.error(`Port ${port} is in use. Is the TV already on? Open http://localhost:${port}, or pick another with PORT.`);
  process.exit(BUSY);
});
server.on('listening', () => {
  const url = `http://localhost:${port}`;
  console.log(`TV is on:  ${url}`);
  console.log(`Your own videos go in ${MEDIA}`);
  process.send?.({ url });
  leaveIfAlone(120000); // the window never opened
});
server.listen(port, HOST);

// Serves the UI, the channel lineup and the video files. No dependencies.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanMedia } from './lib/scan.js';
import { createSynopses } from './lib/synopsis.js';
import { createLiveCheck } from './lib/live.js';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC = join(HERE, 'public');
const MEDIA = process.env.MEDIA_DIR || join(HERE, 'media');
const STATIONS = join(HERE, 'stations');
const PORT = Number(process.env.PORT || 4206);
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
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
};

const synopses = createSynopses(join(HERE, '.cache', 'synopses.json'));
const live = createLiveCheck();
let files = new Map();
let lastWarnings = '';

async function lineup() {
  const result = await scanMedia(MEDIA, STATIONS);
  files = result.files;
  const text = result.warnings.join('\n');
  if (text && text !== lastWarnings) console.warn(text);
  lastWarnings = text;
  const stations = await live.watchable(result.stations); // leaves out YouTube channels that are offline
  await synopses.apply(stations);
  synopses.refresh(stations); // runs in the background; the page picks up what it finds
  return { stations, warnings: result.warnings };
}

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
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    const path = decodeURIComponent(new URL(req.url, 'http://tv').pathname);
    if (path === '/api/lineup') {
      const body = JSON.stringify(await lineup());
      return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(body);
    }
    if (path.startsWith('/file/')) {
      if (!files.size) await lineup();
      const file = files.get(path.slice(6));
      return file ? await sendFile(req, res, file) : res.writeHead(404).end('Not found');
    }
    const target = normalize(join(PUBLIC, path === '/' ? 'index.html' : path));
    if (!target.startsWith(PUBLIC + sep)) return res.writeHead(403).end();
    await sendFile(req, res, target);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(err instanceof URIError ? 400 : 500);
    res.end();
  }
});

server.listen(PORT, HOST, async () => {
  const { stations } = await lineup();
  const count = stations.reduce((n, s) => n + s.episodes.length, 0);
  console.log(`TV is on:  http://localhost:${PORT}`);
  console.log(`${stations.length} stations, ${count} episodes. Your own videos go in ${MEDIA}`);
});

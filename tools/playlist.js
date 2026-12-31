// Turns a YouTube playlist into a station, so its videos play one after another without downloading them:
//   npm run playlist -- "<playlist link>" 144 "Channel Name"
// It only writes down which videos are in the playlist and how long they are.
import { access, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const playlistId = (link) => String(link).match(/(?:[?&]list=|^)([\w-]{12,})/)?.[1] ?? null;

/** "1:02:03" in seconds. */
export const seconds = (clock) => (/^\d+(:\d\d){1,2}$/.test(clock) ? clock.split(':').reduce((all, n) => all * 60 + Number(n), 0) : 0);

/** Every value under one of these names, anywhere in YouTube's page data. */
function* named(data, names) {
  if (!data || typeof data !== 'object') return;
  for (const [key, value] of Object.entries(data)) {
    if (names.includes(key)) yield [key, value]; else yield* named(value, names);
  }
}
/** Where the next part of a long playlist is. YouTube sometimes wraps one continuationCommand in another. */
function nextPart(data) {
  for (const [, c] of named(data, ['continuationCommand'])) {
    const token = c?.token ?? nextPart(c);
    if (token) return token;
  }
  return null;
}

/** YouTube has an older and a newer way to write a video down. In the newer one, the length is a text on the picture. */
const readOlder = (video) => ({
  id: video.videoId,
  title: video.title?.runs?.map((run) => run.text).join('') ?? video.title?.simpleText,
  duration: Number(video.lengthSeconds),
});
const readNewer = (video) => ({
  id: video.contentId,
  title: video.metadata?.lockupMetadataViewModel?.title?.content,
  duration: Math.max(0, ...[...named(video.contentImage, ['text'])].map(([, text]) => seconds(text))),
});
/** The videos in YouTube's page data. */
export function readVideos(data) {
  const videos = [];
  for (const [kind, found] of named(data, ['playlistVideoRenderer', 'lockupViewModel'])) {
    const video = kind === 'playlistVideoRenderer' ? readOlder(found) : readNewer(found);
    if (/^[\w-]{11}$/.test(video.id) && video.title && video.duration > 0) videos.push(video); // no length: private, deleted or live
  }
  return videos;
}

export async function readPlaylist(id, fetch = globalThis.fetch) {
  const ask = async (url, init) => {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(res.status === 429 ? 'YouTube asks us to slow down. Try again later' : `YouTube answered ${res.status}`);
    return res;
  };
  const html = await (await ask(`https://www.youtube.com/playlist?list=${id}&hl=en`, { headers: { 'Accept-Language': 'en' } })).text();
  const text = html.match(/ytInitialData\s*=\s*(\{.*?\});\s*<\/script>/s)?.[1];
  if (!text) throw new Error('YouTube did not show this playlist');
  let data = JSON.parse(text);
  const videos = readVideos(data);
  const version = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1];
  // A page has 100 videos at most. The rest comes in parts, the way it does when you scroll down.
  for (let more = nextPart(data), part = 0; more && version && videos.length >= 100 && part < 50; part++) {
    data = await (await ask('https://www.youtube.com/youtubei/v1/browse', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: version, hl: 'en' } }, continuation: more }),
    })).json();
    const next = readVideos(data);
    videos.push(...next);
    more = next.length ? nextPart(data) : null;
  }
  return [...new Map(videos.map((v) => [v.id, v])).values()];
}

/** What goes in stations/<number> <name>.json. */
export const toStation = (name, videos) => ({
  callsign: name.replace(/[^a-z0-9]/gi, '').slice(0, 5).toUpperCase(), category: 'variety', color: '#5a4fcf', order: 'sequential',
  episodes: videos.map((v) => ({ show: name, title: v.title, youtubeVideo: v.id, duration: v.duration })),
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [link, number, ...words] = process.argv.slice(2);
  const name = words.join(' ').replace(/[<>:"/\\|?*]/g, '').trim();
  const id = playlistId(link);
  if (!id || !/^\d{1,4}$/.test(number) || !name) {
    console.log('Use it like this: npm run playlist -- "<playlist link>" 144 "Channel Name"');
    process.exitCode = 1;
  } else {
    const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'stations', `${number} ${name}.json`);
    try {
      if (await access(file).then(() => true, () => false)) throw new Error(`${file} is already there`);
      const videos = await readPlaylist(id);
      if (!videos.length) throw new Error('No videos found. A private playlist cannot be read');
      await writeFile(file, `${JSON.stringify(toStation(name, videos), null, 2)}\n`);
      console.log(`${videos.length} videos, ${(videos.reduce((n, v) => n + v.duration, 0) / 3600).toFixed(1)} hours: ${file}`);
    } catch (err) {
      console.error(err.message);
      process.exitCode = 1;
    }
  }
}

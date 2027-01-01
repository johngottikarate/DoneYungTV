// Turns folders of videos into a channel lineup.
//
//   media/<number> <station name>/<any subfolders>/<episode>.mp4   videos on this computer
//   the same folders in Google Drive                             videos we share, see cloud.js
//   stations/<number> <station name>.json                          videos streamed from the web
//
// Whatever has the same number becomes one station.
import { readdir, readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, basename, extname, relative } from 'node:path';
import { mp4Duration } from './mp4.js';
import { FOLDER as SONGS } from './song.js';

const VIDEO = new Set(['.mp4', '.m4v']);
const LOGO = /^logo\.(png|jpe?g|webp|gif|svg)$/i;
const durations = new Map(); // path|size|mtime -> seconds

const tidy = (s) => s.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '');

// "1080p.WEB-DL.x264-GROUP" and friends, from downloaded or ripped files.
const KINDS = String.raw`\d{3,4}[pi]|web(?:-?dl|-?rip|(?=[\s._-]+(?:x|h\.?)26))|blu-?ray|b[dr]rip|dvd(?:-?rip)?|hdtv`;
const CODECS = String.raw`x26[45]|h\.?26[45]|hevc|xvid`;
const RELEASE = new RegExp(String.raw`[\s._([-]+(?:${KINDS}|${CODECS})\b.*$`, 'i');

/** "Show - S01E02 - Title.mp4" -> { show, season, episode, title } */
export function parseEpisodeName(file, folderShow) {
  const name = basename(file, extname(file)).replace(RELEASE, '');
  const m = name.match(/^(.*?)[\s._-]*(?:s(\d{1,2})[\s._-]*e(\d{1,3})|\b(\d{1,2})x(\d{1,3})\b)(.*)$/i);
  if (m) {
    return {
      show: tidy(m[1]) || folderShow || 'Untitled',
      season: Number(m[2] ?? m[4]),
      episode: Number(m[3] ?? m[5]),
      title: tidy(m[6]),
    };
  }
  const dash = name.split(/\s+-\s+/);
  if (dash.length > 1) return { show: tidy(dash[0]), title: tidy(dash.slice(1).join(' - ')) };
  return folderShow ? { show: folderShow, title: tidy(name) } : { show: tidy(name), title: '' };
}

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(path)));
    else if (VIDEO.has(extname(entry.name).toLowerCase())) out.push(path);
  }
  return out;
}

async function localLength(path) {
  const { size, mtimeMs } = await stat(path);
  const key = `${path}|${size}|${mtimeMs}`;
  if (!durations.has(key)) durations.set(key, await mp4Duration(path));
  return durations.get(key) ?? 0;
}

/** The show a file belongs to, going by its folder ("Season 2" folders don't count). */
function folderShow(stationDir, file) {
  const parts = relative(stationDir, file).split(/[\\/]/).slice(0, -1);
  return parts.filter((p) => !/^(season|series|s)\s*\d+$/i.test(p)).map(tidy).pop();
}

/** Where videos go that were dropped in without a channel folder. */
const LOOSE = { number: 100, name: 'New Videos', callsign: 'NEW' };

const NAME = /^(\d{1,4})[\s._-]+(.+)$/;
const callsignFor = (name) => name.replace(/[^a-z0-9]/gi, '').slice(0, 5).toUpperCase();

/** A YouTube live stream has no length, so the guide shows it in blocks this long. */
const LIVE_BLOCK = 2 * 3600;

/**
 * An entry in stations/*.json: { url, duration } for an mp4, { youtube } for a YouTube live stream,
 * { youtubeVideo, duration } for an ordinary YouTube video, or { twitch } for a Twitch channel.
 */
function webEpisode({ url, youtube, youtubeVideo, twitch, ...e }) {
  if (/^[\w-]{11}$/.test(youtube)) {
    e = { ...e, youtube, duration: LIVE_BLOCK };
    url = `https://www.youtube.com/watch?v=${youtube}`;
  } else if (/^[\w-]{11}$/.test(youtubeVideo)) {
    e = { ...e, youtubeVideo };
    url = `https://www.youtube.com/watch?v=${youtubeVideo}`;
  } else if (twitch && /^\w{2,25}$/.test(twitch)) {
    e = { ...e, twitch: twitch.toLowerCase(), duration: LIVE_BLOCK };
    url = `https://www.twitch.tv/${e.twitch}`;
  }
  if (!/^https:\/\//.test(url) || !(e.duration > 0)) return null;
  return { title: '', ...e, id: createHash('sha1').update(url).digest('hex').slice(0, 16), src: url };
}

/** Stations whose episodes stream from a web address instead of a file. */
async function webStations(dir, warnings) {
  const stations = [];
  for (const file of dir ? await readdir(dir).catch(() => []) : []) {
    const m = basename(file, '.json').match(NAME);
    if (!m || !file.endsWith('.json')) continue;
    try {
      const info = JSON.parse(await readFile(join(dir, file), 'utf8'));
      const name = info.name ?? tidy(m[2]);
      const episodes = info.episodes.map(webEpisode).filter(Boolean);
      if (info.order === 'sequential') episodes.forEach((e, i) => { e.place = i + 1; }); // the order they're written in, like a playlist
      const usual = { callsign: callsignFor(name), category: 'variety', color: null, order: 'shuffle', logo: null };
      stations.push({ ...usual, ...info, number: Number(m[1]), name, episodes });
    } catch (err) {
      warnings.push(`Skipped stations/${file}: ${err.message}`);
    }
  }
  return stations;
}

/**
 * Reads one folder of stations. `lengthOf(path)` gives seconds, 0 for a bad file, or null for
 * "not known yet". An id comes from the path inside the folder, so a video has the same id on
 * everyone's PC, whether they have a copy or stream it. With `anyName`, a folder without a
 * channel number isn't skipped: what's in it plays on the channel for loose videos.
 */
export async function scanFolder(root, { lengthOf = localLength, cloud = false, anyName = false } = {}) {
  const stations = [];
  const warnings = [];
  const files = new Map(); // id -> absolute path; the only files the server will hand out

  const expose = (path) => {
    const id = createHash('sha1').update(relative(root, path).replaceAll('\\', '/')).digest('hex').slice(0, 16);
    files.set(id, path);
    return `/file/${id}`;
  };

  async function read(paths, path, info = {}) {
    const episodes = [];
    for (const file of paths.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
      const duration = await lengthOf(file);
      if (duration === 0) warnings.push(`Skipped ${file}: could not read its length (is it a complete mp4?)`);
      if (!duration) continue;
      const parsed = parseEpisodeName(file, folderShow(path, file));
      const src = expose(file);
      episodes.push({
        id: src.slice(6),
        ...parsed,
        ...info.shows?.[parsed.show],
        ...info.episodes?.[basename(file)],
        duration,
        src,
        ...(cloud && { cloud }),
      });
    }
    return episodes;
  }

  const dirs = await readdir(root, { withFileTypes: true }).catch(() => []);
  const unnumbered = [];
  for (const dir of dirs) {
    if (!dir.isDirectory() || dir.name.startsWith('.') || dir.name.toLowerCase() === SONGS.toLowerCase()) continue;
    const m = dir.name.match(NAME);
    if (!m && anyName) {
      unnumbered.push(...await walk(join(root, dir.name)));
      continue;
    }
    if (!m) {
      warnings.push(`Skipped folder "${dir.name}": name it "<channel number> <station name>", like "201 Cartoons"`);
      continue;
    }
    const path = join(root, dir.name);
    const number = Number(m[1]);
    if (stations.some((s) => s.number === number)) {
      warnings.push(`Skipped folder "${dir.name}": channel ${number} is already taken`);
      continue;
    }

    let info = {};
    try {
      info = JSON.parse(await readFile(join(path, 'station.json'), 'utf8'));
    } catch (err) {
      if (err.code !== 'ENOENT') warnings.push(`Ignored ${dir.name}/station.json: ${err.message}`);
    }

    const episodes = await read(await walk(path), path, info);

    const name = info.name ?? tidy(m[2]);
    const logo = (await readdir(path)).find((f) => LOGO.test(f));
    stations.push({
      number,
      name,
      callsign: info.callsign ?? callsignFor(name),
      category: info.category ?? 'variety',
      color: info.color ?? null,
      order: info.order ?? 'shuffle',
      logo: logo ? expose(join(path, logo)) : null,
      episodes,
    });
  }
  const isVideo = (entry) => entry.isFile() && !entry.name.startsWith('.') && VIDEO.has(extname(entry.name).toLowerCase());
  const loose = dirs.filter(isVideo).map((entry) => join(root, entry.name));
  const episodes = await read([...loose, ...unnumbered], root);
  if (episodes.length) {
    const same = stations.find((s) => s.number === LOOSE.number);
    if (same) same.episodes.push(...episodes);
    else stations.push({ ...LOOSE, category: 'variety', color: null, order: 'shuffle', logo: null, episodes });
  }
  return { stations, warnings, files };
}

const order = (a, b) => (a.place ?? 0) - (b.place ?? 0)
  || a.show.localeCompare(b.show, 'en')
  || (a.season ?? 0) - (b.season ?? 0)
  || (a.episode ?? 0) - (b.episode ?? 0)
  || a.title.localeCompare(b.title, 'en', { numeric: true })
  || a.id.localeCompare(b.id);

/** The whole lineup: this PC's folder, then `clouds` (more results of scanFolder), then the web. */
export async function scanMedia(root, webDir, clouds = [], { anyName = false } = {}) {
  const { stations, warnings, files } = await scanFolder(root, { anyName });
  const add = (station) => {
    const same = stations.find((s) => s.number === station.number);
    if (!same) return stations.push({ ...station, episodes: [...station.episodes] });
    // A video that is both here and in the cloud plays from here.
    same.episodes.push(...station.episodes.filter((e) => !same.episodes.some((x) => x.id === e.id)));
    same.logo ??= station.logo;
    same.color ??= station.color;
  };
  const web = await webStations(webDir, warnings);
  // The shared folder's videos stay there, but don't play.
  const replaced = new Set(web.filter((s) => s.replacesCloud).map((s) => s.number));
  for (const cloud of clouds) {
    for (const [id, path] of cloud.files) if (!files.has(id)) files.set(id, path);
    warnings.push(...cloud.warnings);
    cloud.stations.filter((s) => !replaced.has(s.number)).forEach(add);
  }
  // One order for everyone, wherever the videos came from: the schedule depends on it.
  for (const s of stations) s.episodes.sort(order);
  web.forEach(add);
  stations.sort((a, b) => a.number - b.number);
  return { stations, warnings, files };
}

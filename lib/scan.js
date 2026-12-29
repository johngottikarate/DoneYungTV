// Turns folders of videos into a channel lineup.
//
//   media/<number> <station name>/<any subfolders>/<episode>.mp4   videos on this computer
//   stations/<number> <station name>.json                          videos streamed from the web
//
// A folder and a .json with the same number become one station.
import { readdir, readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, basename, extname, relative } from 'node:path';
import { mp4Duration } from './mp4.js';

const VIDEO = new Set(['.mp4', '.m4v']);
const LOGO = /^logo\.(png|jpe?g|webp|gif|svg)$/i;
const durations = new Map(); // path|size|mtime -> seconds

const tidy = (s) => s.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '');

// "1080p.WEB-DL.x264-GROUP" and friends, from downloaded or ripped files.
const RELEASE = /[\s._([-]+(?:\d{3,4}[pi]|web(?:-?dl|-?rip|(?=[\s._-]+(?:x|h\.?)26))|blu-?ray|b[dr]rip|dvd(?:-?rip)?|hdtv|x26[45]|h\.?26[45]|hevc|xvid)\b.*$/i;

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

async function durationOf(path, warnings) {
  const { size, mtimeMs } = await stat(path);
  const key = `${path}|${size}|${mtimeMs}`;
  if (!durations.has(key)) durations.set(key, await mp4Duration(path));
  const seconds = durations.get(key);
  if (!seconds) warnings.push(`Skipped ${path}: could not read its length (is it a complete mp4?)`);
  return seconds;
}

/** The show a file belongs to, going by its folder ("Season 2" folders don't count). */
function folderShow(stationDir, file) {
  const parts = relative(stationDir, file).split(/[\\/]/).slice(0, -1);
  return parts.filter((p) => !/^(season|series|s)\s*\d+$/i.test(p)).map(tidy).pop();
}

const NAME = /^(\d{1,4})[\s._-]+(.+)$/;
const callsignFor = (name) => name.replace(/[^a-z0-9]/gi, '').slice(0, 5).toUpperCase();

/** A YouTube live stream has no length, so the guide shows it in blocks this long. */
const LIVE_BLOCK = 2 * 3600;

/** An entry in stations/*.json: { url, duration } for an mp4, or { youtube } for a YouTube live stream. */
function webEpisode({ url, youtube, ...e }) {
  if (/^[\w-]{11}$/.test(youtube)) {
    e = { ...e, youtube, duration: LIVE_BLOCK };
    url = `https://www.youtube.com/watch?v=${youtube}`;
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
      stations.push({ callsign: callsignFor(name), category: 'variety', color: null, order: 'shuffle', logo: null, ...info, number: Number(m[1]), name, episodes });
    } catch (err) {
      warnings.push(`Skipped stations/${file}: ${err.message}`);
    }
  }
  return stations;
}

export async function scanMedia(root, webDir) {
  const stations = [];
  const warnings = [];
  const files = new Map(); // id -> absolute path; the only files the server will hand out

  const expose = (path) => {
    const id = createHash('sha1').update(relative(root, path).replaceAll('\\', '/')).digest('hex').slice(0, 16);
    files.set(id, path);
    return `/file/${id}`;
  };

  const dirs = await readdir(root, { withFileTypes: true }).catch(() => []);
  for (const dir of dirs) {
    if (!dir.isDirectory() || dir.name.startsWith('.')) continue;
    const m = dir.name.match(NAME);
    if (!m) {
      warnings.push(`Skipped folder "${dir.name}": name it "<channel number> <station name>", like "101 Cartoons"`);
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

    const episodes = [];
    const paths = (await walk(path)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    for (const file of paths) {
      const duration = await durationOf(file, warnings);
      if (!duration) continue;
      const parsed = parseEpisodeName(file, folderShow(path, file));
      const src = expose(file);
      episodes.push({ id: src.slice(6), ...parsed, ...info.shows?.[parsed.show], ...info.episodes?.[basename(file)], duration, src });
    }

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
  for (const web of await webStations(webDir, warnings)) {
    const local = stations.find((s) => s.number === web.number);
    if (local) local.episodes.push(...web.episodes);
    else stations.push(web);
  }
  stations.sort((a, b) => a.number - b.number);
  return { stations, warnings, files };
}

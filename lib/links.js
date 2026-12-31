// Checks that the shows we stream from the web are still there, so dead links don't become dead channels.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const DAY = 86400e3;
const AT_ONCE = 6;
const isYouTube = (url) => /^https:\/\/www\.youtube\.com\/watch/.test(url);
/** There are hundreds of YouTube videos, and one that's gone is skipped while you watch. So once a week is enough for those. */
const goodFor = (url) => (isYouTube(url) ? 7 * DAY : DAY);

export function createLinkCheck({ cacheFile, fetch = globalThis.fetch, now = Date.now }) {
  let known = null; // address -> { ok, at }
  const load = async () => { known ??= JSON.parse(await readFile(cacheFile, 'utf8').catch(() => '{}')); };

  /** true = there, false = gone, null = no clear answer (busy, slow), which doesn't count against it. */
  async function ask(url) {
    try {
      if (isYouTube(url)) { // the video page always answers, also for a video that's gone
        const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(10000) });
        return res.ok ? true : [400, 401, 403, 404].includes(res.status) ? false : null; // 401 and 403: private, or not allowed outside YouTube
      }
      const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10000) });
      return res.ok ? true : res.status === 404 || res.status === 410 ? false : null;
    } catch {
      return null;
    }
  }

  /** Asks about every show not confirmed in the last day, or week for YouTube. Calls report(show, ok) as answers arrive. */
  async function recheck(stations, report = () => {}) {
    await load();
    const list = webShows(stations);
    const work = async () => {
      for (let e; (e = list.shift());) {
        const before = known[e.src];
        if (before?.ok && now() - before.at < goodFor(e.src)) { report(e, true); continue; }
        const ok = await ask(e.src);
        if (ok !== null) known[e.src] = { ok, at: now() };
        report(e, ok);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    await mkdir(dirname(cacheFile), { recursive: true });
    await writeFile(cacheFile, JSON.stringify(known));
  }

  /** Leaves out shows whose link is known to be gone. */
  async function working(stations) {
    await load();
    return stations.map((s) => ({ ...s, episodes: s.episodes.filter((e) => known[e.src]?.ok !== false) }))
      .filter((s, i) => s.episodes.length || !stations[i].episodes.length);
  }

  return { recheck, working };
}

export const webShows = (stations) => stations.flatMap((s) => s.episodes).filter((e) => !e.youtube && !e.twitch && /^https:/.test(e.src));

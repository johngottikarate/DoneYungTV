// Finds out by itself which YouTube videos and movies still play, so nobody has to tell us. YouTube's address
// for sites that show its videos (oEmbed) says which ones are deleted, private or not allowed outside YouTube.
// It doesn't know about money or age limits: the player notices those, and then we remember it (failed).
// Don't read the video pages for this. YouTube takes a home that opens hundreds of them for a robot.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { airings } from '../public/schedule.js';

const HOUR = 3600e3;
const NOW = HOUR; //          what's on now is asked about again after this long, when the TV starts
const GOOD = 48 * HOUR; //    everything else that plays
const BAD = 3 * HOUR; //      what doesn't: maybe it's back
const FAILED = 7 * 24 * HOUR; // what the player itself refused, whatever YouTube says about it
const PAUSE = HOUR / 4; //    leave YouTube alone this long after it refused
const GAP = 2000; //          one at a time, with this in between
const SOON = 6 * 3600; //      seconds: what's on within this time goes first
const AT_ONCE = 4; //         only for the few that are on right now
const BATCH = 20; //          use and keep the answers after this many, so nothing is lost when the TV goes off

const INFO = 'https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=';
const NO = [400, 401, 403, 404]; // gone, private, or not allowed outside YouTube

const isVideo = (e) => Boolean(e.youtubeVideo);
export const videosOf = (stations) => stations.flatMap((s) => s.episodes).filter(isVideo);

/** `changed()` is called when something has to be hidden or can come back. */
export function createVideoCheck({ cacheFile, fetch = globalThis.fetch, now = Date.now, gap = GAP, ...on }) {
  const { log = console.log, changed = () => {} } = on;
  let known = null; // id -> { ok, at, player }; player: the player itself refused it
  let quietUntil = -Infinity;
  let sweeping = null;
  const load = async () => { known ??= JSON.parse(await readFile(cacheFile, 'utf8').catch(() => '{}')); };
  const keep = async () => { await mkdir(dirname(cacheFile), { recursive: true }); await writeFile(cacheFile, JSON.stringify(known)); };
  const dead = (id) => known[id]?.ok === false;
  const due = (id, good) => { const k = known[id]; return !k || now() - k.at >= (k.ok ? good : k.player ? FAILED : BAD); };

  async function ask(id) {
    if (now() < quietUntil) return null;
    try {
      const res = await fetch(INFO + id, { signal: AbortSignal.timeout(10000) });
      const answer = res.ok ? true : NO.includes(res.status) ? false : res.status === 429 ? 'slow' : null;
      res.body?.cancel().catch(() => {});
      if (answer !== 'slow') return answer;
      if (now() >= quietUntil) log('YouTube asks us to slow down, so checking the videos goes on later');
      quietUntil = now() + PAUSE;
    } catch { /* no answer says nothing about the video */ }
    return null;
  }

  /**
   * Takes over a round of answers in one go, because every change moves the programs after it.
   * When most of what played yesterday is suddenly gone, it's YouTube's answer that changed and not the videos.
   */
  function settle(answers) {
    const lost = [...answers].filter(([id, ok]) => !ok && !dead(id));
    const fine = [...answers].filter(([, ok]) => ok);
    const odd = lost.length > 4 && lost.length > fine.length;
    if (odd) log(`${lost.length} videos seem to be gone at once. That can't be right, so they stay`);
    let moved = false;
    for (const [id, ok] of [...fine, ...(odd ? [] : [...answers].filter(([, yes]) => !yes))]) {
      if (dead(id) !== !ok) moved = true;
      known[id] = { ok, at: now() };
    }
    return moved;
  }

  /** Only what's on right now, so the TV doesn't start with something that doesn't play. `isOn(station)` gives the episode. */
  async function first(stations, isOn, report = () => {}) {
    await load();
    const list = [...new Set(stations.map(isOn).filter((e) => e && isVideo(e)).map((e) => e.youtubeVideo))];
    const answers = new Map();
    let done = 0;
    const work = async () => {
      for (let id; (id = list.shift());) {
        const ok = due(id, NOW) ? await ask(id) : null;
        if (ok !== null) answers.set(id, ok);
        report(++done);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    settle(answers);
    if (answers.size) await keep();
  }

  /** The videos to ask about: first what's on in the next hours, and then the ones we know least about. */
  function queue(stations) {
    const at = now() / 1000;
    const soon = stations.flatMap((s) => airings(s, at, at + SOON))
      .filter((a) => isVideo(a.episode))
      .sort((a, b) => a.start - b.start)
      .map((a) => a.episode.youtubeVideo);
    const rest = videosOf(stations).map((e) => e.youtubeVideo).sort((a, b) => (known[a]?.at ?? 0) - (known[b]?.at ?? 0));
    return [...new Set([...soon, ...rest])].filter((id) => due(id, GOOD));
  }

  async function round(stations) {
    await load();
    const list = queue(stations);
    let answers = new Map();
    const use = async () => {
      if (!answers.size) return;
      const moved = settle(answers);
      answers = new Map();
      await keep();
      if (moved) changed();
    };
    for (const id of list) {
      const ok = await ask(id);
      if (now() < quietUntil) break;
      if (ok !== null) answers.set(id, ok);
      if (answers.size >= BATCH) await use();
      await new Promise((go) => setTimeout(go, gap));
    }
    await use();
  }

  return {
    first,
    /** Everything that wasn't checked lately, calmly and in the background. */
    rest: (stations) => sweeping ??= round(stations).finally(() => { sweeping = null; }),
    /** The player said no while someone was watching: hide it right away. */
    async failed(id) {
      await load();
      if (dead(id)) return;
      known[id] = { ok: false, at: now(), player: true };
      await keep();
      changed();
    },
    /** What is hidden now. */
    async hidden(stations) { await load(); return videosOf(stations).filter((e) => dead(e.youtubeVideo)); },
    /** The stations without what doesn't play. */
    async working(stations) {
      await load();
      return stations.map((s) => ({ ...s, episodes: s.episodes.filter((e) => !isVideo(e) || !dead(e.youtubeVideo)) }))
        .filter((s, i) => s.episodes.length || !stations[i].episodes.length);
    },
  };
}

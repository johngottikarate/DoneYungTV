// Finds the published synopsis for each episode on TVmaze (tvmaze.com, CC BY-SA).
// Nothing here ever writes a description: no confident match means it stays blank.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const API = 'https://api.tvmaze.com';
const DAY = 86400e3;
const RETRY = 10 * 60e3;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const plain = (html) => (html ?? '')
  .replace(/<br\s*\/?>|<\/p>/gi, ' ')
  .replace(/<[^>]*>/g, '')
  .replace(/&(#x?[\da-f]+|\w+);/gi, (whole, e) => {
    if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? whole;
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  })
  .replace(/\s+/g, ' ').trim();

/** "The Office (US)" and "the office us" compare equal. */
const simple = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '');
const COUNTRY = { us: 'US', usa: 'US', uk: 'GB', au: 'AU', ca: 'CA' };

/** Splits "Battlestar Galactica 2004" or "The Office US" into a name plus the hint. */
function splitHint(name) {
  const s = simple(name);
  const m = s.match(/^(.+) (us|usa|uk|au|ca|(?:19|20)\d\d)$/);
  return m ? { full: s, base: m[1], year: /^\d/.test(m[2]) ? m[2] : null, country: COUNTRY[m[2]] ?? null } : { full: s, base: s };
}

export function pickShow(name, results) {
  const { full, base, year, country } = splitHint(name);
  const shows = results.map((r) => r.show);
  return shows.find((s) => simple(s.name) === full)
    ?? shows.find((s) => splitHint(s.name).base === base
      && (!year || s.premiered?.startsWith(year))
      && (!country || (s.network ?? s.webChannel)?.country?.code === country))
    ?? null;
}

const words = (s) => new Set(simple(s).split(' ').filter((w) => w.length > 2));

export function pickEpisode(file, list) {
  const title = file.title && simple(file.title);
  // The title is the best evidence: DVD and streaming numbering often differ from TV order.
  const sameTitle = title ? list.filter((e) => simple(e.name) === title) : [];
  const numbered = list.find((e) => e.season === file.season && e.number === file.episode);
  if (sameTitle.length) return sameTitle.includes(numbered) ? numbered : sameTitle[0];
  if (!numbered || !title) return numbered ?? null;
  // Right number, but a title with nothing in common is probably a different episode.
  const theirs = words(numbered.name);
  return [...words(file.title)].some((w) => theirs.has(w)) ? numbered : null;
}

export function createSynopses(cacheFile, { fetch = globalThis.fetch, log = console.warn, now = Date.now } = {}) {
  let shows = null; // simplified show name or "#id" -> { at, retry, episodes }
  let running = null;
  const reported = new Set();
  const once = (text) => { if (!reported.has(text)) { reported.add(text); log(text); } };

  async function get(path) {
    const res = await fetch(API + path, { headers: { 'User-Agent': 'oldschool-ui' }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`TVmaze answered ${res.status}`);
    return res.json();
  }

  async function lookUp(name, id) {
    if (!id) {
      const results = await get(`/search/shows?q=${encodeURIComponent(name)}`);
      let show = pickShow(name, results);
      const { base, full } = splitHint(name);
      if (!show && base !== full) show = pickShow(name, await get(`/search/shows?q=${encodeURIComponent(base)}`));
      if (!show) {
        const close = results.slice(0, 3).map((r) => `${r.show.name} = ${r.show.id}`).join(', ');
        once(`No synopses for "${name}": no TVmaze show has that name.${close ? ` If it is one of these, put its number in station.json: ${close}` : ''}`);
        return [];
      }
      id = show.id;
    }
    return (await get(`/shows/${Number(id)}/episodes`)).map((e) => ({
      season: e.season, number: e.number, name: e.name, airdate: e.airdate || null, url: e.url, summary: plain(e.summary),
    }));
  }

  const keyFor = (e) => (e.tvmaze ? `#${e.tvmaze}` : simple(e.show));
  const wanted = (e) => !e.description && (e.season != null || e.title);
  const load = async () => { shows ??= JSON.parse(await readFile(cacheFile, 'utf8').catch(() => '{}')); };

  /** Adds what we already know. Fast, and never goes online. */
  async function apply(stations) {
    await load();
    for (const e of stations.flatMap((s) => s.episodes)) {
      const match = wanted(e) && pickEpisode(e, shows[keyFor(e)]?.episodes ?? []);
      if (!match) continue;
      e.title ||= match.name;
      e.airdate ??= match.airdate;
      if (match.summary) Object.assign(e, { description: match.summary, source: match.url });
    }
  }

  /** Goes online for shows we have not looked up yet, one at a time. */
  function refresh(stations) {
    return running ??= (async () => {
      await load();
      const missing = new Map(stations.flatMap((s) => s.episodes).filter(wanted).map((e) => [keyFor(e), e]));
      for (const [key, e] of missing) {
        const known = shows[key];
        if (known && now() < known.retry) continue;
        try {
          shows[key] = { episodes: await lookUp(e.show, e.tvmaze), retry: now() + DAY };
        } catch (err) {
          once(`Could not reach TVmaze for "${e.show}" (${err.message}). Trying again in 10 minutes.`);
          shows[key] = { episodes: known?.episodes ?? [], retry: now() + RETRY };
        }
        await mkdir(dirname(cacheFile), { recursive: true });
        await writeFile(cacheFile, JSON.stringify(shows));
      }
    })().catch((err) => log(`Synopsis lookup stopped: ${err.message}`)).finally(() => { running = null; });
  }

  return { apply, refresh };
}

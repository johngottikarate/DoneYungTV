// Searches GifCities, the Internet Archive's collection of GIFs from old GeoCities pages.
// It needs no account or key. There is no official API, so this reads their search page.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const SEARCH = 'https://gifcities.org/search';
const SHOW = 24; //     how many to give at once
const ASK = 40; //      ask for some more, because a few are left out
const KEEP = 10 * 60e3; // remember a search this long
const MOST = 50; //     searches to remember
/** Nobody checks these GIFs. This only leaves out the ones from pages with an obvious address. */
const SKIP = /sex|xxx|porn|nude|naked|erotic|hentai|fetish|nsfw|boob|playboy|hardcore/i;

/** Reads a results page: [{ id, width, height }]. The id is all it takes to show a GIF. */
export function readResults(html) {
  const found = new Map();
  for (const block of html.split('class="result"').slice(1)) {
    const img = block.match(/<img\b[^>]*\/gifcities\/([A-Z2-7]{32})\.gif[^>]*>/);
    if (!img || SKIP.test(block)) continue;
    const size = (name) => Number(img[0].match(new RegExp(`\\b${name}="(\\d+)"`))?.[1]) || null;
    found.set(img[1], { id: img[1], width: size('width'), height: size('height') });
  }
  return [...found.values()].slice(0, SHOW);
}

export function createGifs({ fetch = globalThis.fetch, now = Date.now, offline = () => false } = {}) {
  const known = new Map(); // words -> { at, gifs }
  /** Never throws: { gifs } or { problem }. */
  return async function search(words) {
    const q = typeof words === 'string' ? words.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 60) : '';
    if (!q) return { gifs: [] };
    if (offline()) return { problem: 'GIFs need the internet.' };
    const before = known.get(q);
    if (before && now() - before.at < KEEP) return { gifs: before.gifs };
    try {
      const res = await fetch(`${SEARCH}?${new URLSearchParams({ q, offset: '0', page_size: String(ASK) })}`, { signal: AbortSignal.timeout(10000) });
      if (!res.ok) return { problem: res.status === 429 ? 'GifCities is busy. Try again in a minute.' : 'GifCities is not working right now.' };
      const gifs = readResults(await res.text());
      known.delete(q);
      known.set(q, { at: now(), gifs });
      if (known.size > MOST) known.delete(known.keys().next().value);
      return { gifs };
    } catch { return { problem: 'GifCities did not answer. Try again.' }; }
  };
}

const KEY = /^[A-Za-z0-9]{16,64}$/;
/**
 * The Giphy key, for modern GIFs. It's kept in our private shared folder, so one key works on both
 * TVs, or on this PC when there is no shared folder. Never put one in this project: it's public.
 */
export function createGiphyKey({ cacheFile, folder }) {
  const places = () => [folder() && join(folder(), '.together', 'giphy.json'), cacheFile].filter(Boolean);
  async function read() {
    for (const file of places()) {
      try { const { key } = JSON.parse(await readFile(file, 'utf8')); if (KEY.test(key)) return key; } catch { /* not there */ }
    }
    return null;
  }
  /** Without a key it answers with the one we have. With one, it keeps that. */
  return async ({ key } = {}) => {
    if (key === undefined) return { key: await read() };
    const text = typeof key === 'string' ? key.trim() : '';
    if (!KEY.test(text)) return { problem: "That doesn't look like a Giphy key. It's one long word of letters and numbers." };
    for (const file of places()) {
      try {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, JSON.stringify({ key: text }));
        return { key: text };
      } catch { /* try the next place */ }
    }
    return { problem: 'The key could not be saved.' };
  };
}

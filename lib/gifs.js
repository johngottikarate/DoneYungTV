// Finds GIFs for the Watch Together chat. Neither place needs an account or a key.
//
//   tenor  today's GIFs, from the search pages of tenor.com
//   gif    GifCities, the Internet Archive's GIFs from old GeoCities pages
//
// Neither has an official way in for apps (Tenor's closed in June 2026), so this reads their public
// search pages, one page per search. If a site changes its pages, its reader below needs a fix.

const SHOW = 24; //     how many to give at once
const KEEP = 10 * 60e3; // remember a search this long
const MOST = 50; //     searches to remember
/** Nobody checks these GIFs for us. This only leaves out the ones with an obvious word in them. */
const SKIP = /sex|xxx|porn|nude|naked|erotic|hentai|fetish|nsfw|boob|playboy|hardcore/i;

/** Reads a GifCities results page: the codes of its GIFs. A code is all it takes to show one. */
export function readGifCities(html) {
  const blocks = html.split('class="result"').slice(1).filter((block) => !SKIP.test(block));
  return few(blocks.map((block) => block.match(/<img\b[^>]*\/gifcities\/([A-Z2-7]{32})\.gif/)?.[1]));
}
/** Reads a Tenor page: the codes of its GIFs. Only GIFs have a width there, not the topic pictures. */
export function readTenor(html) {
  const images = (html.match(/<img\b[^>]*>/g) ?? []).filter((img) => / width="/.test(img) && !SKIP.test(img));
  return few(images.map((img) => img.match(/ src="https:\/\/media\.tenor\.com\/([\w-]{11})AAAA/)?.[1]));
}
const few = (codes) => [...new Set(codes.filter(Boolean))].slice(0, SHOW);

const PLACES = {
  tenor: {
    name: 'Tenor',
    read: readTenor,
    // No words: what's popular right now.
    page: (q) => (q ? `https://tenor.com/search/${encodeURIComponent(q.replaceAll(' ', '-'))}-gifs` : 'https://tenor.com/'),
  },
  gif: {
    name: 'GifCities',
    read: readGifCities,
    page: (q) => q && `https://gifcities.org/search?${new URLSearchParams({ q, offset: '0', page_size: '40' })}`,
  },
};

/** Letters and numbers of any language. Tenor can't handle the rest. */
function searchable(words) {
  if (typeof words !== 'string') return '';
  const plain = words.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ');
  return plain.trim().slice(0, 50).trim();
}

export function createGifs({ fetch = globalThis.fetch, now = Date.now, offline = () => false } = {}) {
  const known = new Map(); // address -> { at, gifs }
  /** Never throws: { gifs: [code] } or { problem }. */
  return async function search(words, from) {
    const place = Object.hasOwn(PLACES, from) ? PLACES[from] : null;
    if (!place) return { problem: 'That is not a place with GIFs.' };
    const page = place.page(searchable(words));
    if (!page) return { gifs: [] };
    if (offline()) return { problem: 'GIFs need the internet.' };
    const before = known.get(page);
    if (before && now() - before.at < KEEP) return { gifs: before.gifs };
    try {
      const res = await fetch(page, { headers: { 'User-Agent': 'oldschool-tv/1.0' }, signal: AbortSignal.timeout(10000) });
      if (res.status === 429) return { problem: `${place.name} is busy. Try again in a minute.` };
      if (!res.ok) return { problem: `${place.name} is not working right now. Try the other tab.` };
      const gifs = place.read(await res.text());
      known.delete(page);
      if (gifs.length) known.set(page, { at: now(), gifs });
      if (known.size > MOST) known.delete(known.keys().next().value);
      return { gifs };
    } catch { return { problem: `${place.name} did not answer. Try again.` }; }
  };
}

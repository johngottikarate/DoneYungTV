// The genres in the guide's menu (C). A genre is the "category" in a station's file, and it's in the
// menu as soon as a channel has it. So a new one needs no code.

const ORDER = ['movies', 'kids', 'comedy', 'sports', 'music', 'news']; // the rest by name, and variety last
const place = (id) => (id === 'variety' ? 99 : (ORDER.indexOf(id) + 1 || 50));

export function genreOf({ category }) {
  return (typeof category === 'string' && category.trim().toLowerCase().slice(0, 24)) || 'variety';
}
export const genreName = (id) => (id === 'all' ? 'All Channels' : id.replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()));

/** [{ id, name, count }], with all channels on top. */
export function genresOf(stations) {
  const count = new Map();
  for (const s of stations) count.set(genreOf(s), (count.get(genreOf(s)) ?? 0) + 1);
  const ids = [...count.keys()].sort((a, b) => place(a) - place(b) || a.localeCompare(b));
  return [
    { id: 'all', name: genreName('all'), count: stations.length },
    ...ids.map((id) => ({ id, name: genreName(id), count: count.get(id) })),
  ];
}

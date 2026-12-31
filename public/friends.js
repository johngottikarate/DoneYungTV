// The friends list. Nobody is a friend until both of you say so: one adds, the other accepts.
//
// There are no messages for this. Each TV tells the others who it has added, and when. If you have
// both added each other, you are friends. If only they have, that is a request.
//
// Times are only ever compared with others from the same PC, because two clocks never quite agree.

const SETTLE = 10e3; // a file can be written just after the news it doesn't have yet

/** "5 minutes", "3 days", "1 year and 2 months": how long ago `since` was. */
export function howLong(since, now = Date.now()) {
  const some = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
  const minutes = Math.floor((now - since) / 60e3);
  if (minutes < 1) return 'less than a minute';
  if (minutes < 60) return some(minutes, 'minute');
  if (minutes < 24 * 60) return some(Math.floor(minutes / 60), 'hour');
  // Months and years go by the calendar, so a year is up on the same date.
  const [a, b] = [new Date(since), new Date(now)];
  let months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  const day = new Date(a);
  day.setDate(1);
  day.setMonth(a.getMonth() + months);
  day.setDate(Math.min(a.getDate(), new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate()));
  if (day > b) months--;
  if (months < 1) return some(Math.floor(minutes / 60 / 24), 'day');
  const [years, rest] = [Math.floor(months / 12), months % 12];
  return [years && some(years, 'year'), rest && some(rest, 'month')].filter(Boolean).join(' and ');
}

/** `load()` gives back what `save(data)` was last given, or null. */
export function createFriends({ load, save, now = Date.now }) {
  let added; //    id -> { name, picture, at, theirs, seen }: when I added them, when they added me, and their latest news that said so
  let declined; // id -> the request I said no to, so it doesn't come back. A new one does
  let asking = new Map(); // id -> the request that is open now

  function reload() {
    const data = load();
    const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    added = object(data?.added);
    declined = object(data?.declined);
  }
  const keep = () => save({ added, declined });
  reload();

  function forget(id) {
    if (added[id]?.theirs) declined[id] = added[id].theirs; // what they still say until they hear about it isn't a new request
    delete added[id];
    keep();
  }

  return {
    reload,
    /** True once both of you have added the other. */
    is: (id) => Boolean(added[id]?.theirs),
    /** friend, asked (you did, no answer yet), asks (they did), or none. */
    status: (id) => (added[id] ? (added[id].theirs ? 'friend' : 'asked') : asking.has(id) ? 'asks' : 'none'),
    ids: () => Object.keys(added).filter((id) => added[id].theirs),
    /** Everyone I added. `since` is when the second of you said yes, so it's the same on both TVs. */
    list: () => Object.entries(added).map(([id, { name, picture, at, theirs }]) => ({
      id,
      name,
      picture: picture ?? '',
      friend: Boolean(theirs),
      since: theirs ? Math.max(at, theirs) : null,
    })),
    /** What the others may know: who I added, and when. */
    told: () => Object.fromEntries(Object.entries(added).map(([id, f]) => [id, f.at])),
    /** Asks someone, or says yes to someone who asked. */
    add(id, name) {
      if (added[id]) return;
      added[id] = { name, at: now(), theirs: null, seen: 0 };
      delete declined[id];
      keep();
    },
    /** Ends it, or takes back a request. */
    remove: forget,
    decline(id) {
      if (!asking.has(id)) return;
      declined[id] = asking.get(id);
      asking.delete(id);
      keep();
    },
    /**
     * Takes in the latest about everyone: { id, name, picture, at, direct, added }, where `added` is when they
     * added me, or null. Answers with what is new: [{ what: 'asks' or 'friends', id, name }].
     */
    hear(people) {
      const news = [];
      const before = JSON.stringify([added, declined]);
      const open = new Map();
      for (const p of people) {
        const mine = added[p.id];
        if (!mine) {
          if (p.added == null || p.added === declined[p.id]) continue;
          open.set(p.id, p.added);
          if (asking.get(p.id) !== p.added) news.push({ what: 'asks', id: p.id, name: p.name });
        } else if (p.added != null) {
          if (!mine.theirs) news.push({ what: 'friends', id: p.id, name: p.name });
          Object.assign(mine, { name: p.name, picture: p.picture ?? mine.picture, theirs: p.added, seen: Math.max(mine.seen, p.at) });
        } else if (mine.theirs && p.at > mine.seen + (p.direct ? 0 : SETTLE)) forget(p.id); // they removed me
        else Object.assign(mine, { name: p.name, picture: p.picture ?? mine.picture }); // no picture given: it's a photo we already have
      }
      asking = open;
      if (JSON.stringify([added, declined]) !== before) keep();
      return news;
    },
  };
}

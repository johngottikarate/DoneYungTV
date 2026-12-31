// Checks which YouTube and Twitch live streams can be watched right now, so the lineup only has working channels.

// YouTube refuses a home that asks too much, so a stream that's on is checked less often than one that's off.
// A page is over 1 MB and there are 40 channels, so this is what keeps us welcome.
const FRESH = 30 * 60e3; // check a stream that's on again after this long
const OFF = 10 * 60e3; //   and one that's off, so it's back soon
const STALE = 60 * 60e3; // too old to show: wait for a new check instead
const AGAIN = 20e3; //      check again this soon after a first bad answer
const PAUSE = 60 * 60e3; // leave YouTube alone this long after it refused
const AT_ONCE = 3; //       pages we ask for at the same time

/** Reads a YouTube watch page: true = live, false = offline, null = the page didn't say. */
export function readStatus(html) {
  const status = html.match(/"playabilityStatus":\{"status":"([^"]+)"/)?.[1];
  // LOGIN_REQUIRED can mean YouTube doubts this server, which says nothing about the stream.
  if (!status || status === 'LOGIN_REQUIRED') return null;
  return status === 'OK' && html.includes('"isLiveNow":true') && !html.includes('"playableInEmbed":false');
}

/** Reads a Twitch channel's page the same way. */
export function readTwitch(html) {
  if (html.includes('"isLiveBroadcast":true')) return true;
  return /<title>[^<]*Twitch/.test(html) ? false : null;
}

const SITES = {
  youtube: {
    name: 'YouTube',
    page: (id) => `https://www.youtube.com/watch?v=${id}&hl=en`,
    ping: 'https://www.youtube.com/generate_204',
    read: readStatus,
  },
  twitch: {
    name: 'Twitch',
    page: (id) => `https://www.twitch.tv/${id}`,
    ping: 'https://www.twitch.tv/robots.txt',
    read: readTwitch,
  },
};
/** "youtube abc" or "twitch abc" for a live stream, and null for everything else. */
function streamOf({ youtube, twitch }) {
  if (youtube) return `youtube ${youtube}`;
  return twitch ? `twitch ${twitch}` : null;
}

export function createLiveCheck({
  fetch = globalThis.fetch, log = console.log, now = Date.now, connected = async () => true,
} = {}) {
  const known = new Map(); // stream (see streamOf) -> { live, sure, at, next, bad, checking }
  const quietUntil = { youtube: -Infinity, twitch: -Infinity };
  let busy = 0;
  const queue = [];

  /** The page of one stream, or null if the site refused. */
  async function page(stream) {
    const [site, id] = stream.split(' ');
    if (busy >= AT_ONCE) await new Promise((go) => queue.push(go)); else busy++;
    try {
      if (now() < quietUntil[site]) return null;
      const res = await fetch(SITES[site].page(id), { headers: { 'Accept-Language': 'en' }, signal: AbortSignal.timeout(8000) });
      if (res.status === 429 && now() >= quietUntil[site]) {
        quietUntil[site] = now() + PAUSE;
        log(SITES[site].name + ' asks us to slow down, so the channels stay as they are for a while');
      }
      return res.ok ? await res.text() : null;
    } finally { if (queue.length) queue.shift()(); else busy--; }
  }
  /** Does the site answer at all? If it does, one page that didn't come says nothing about the stream. */
  const reachable = (site) => fetch(SITES[site].ping, { signal: AbortSignal.timeout(5000) }).then(() => true, () => false);

  async function check(id, name) {
    const site = SITES[id.split(' ')[0]];
    const before = known.get(id);
    let live;
    let sure = false; // did the site really tell us?
    let bad = 0; //      bad answers in a row
    try {
      const html = await page(id);
      // An answer we can't read keeps the last known state, and a new channel gets the benefit of the doubt.
      const said = html === null ? null : site.read(html);
      sure = said !== null;
      live = said ?? before?.live ?? true;
    } catch {
      // The site didn't answer. If this PC is the one that's offline, that says nothing about the stream.
      live = await connected() && !await reachable(id.split(' ')[0]) ? false : before?.live ?? true;
    }
    if (!live) {
      bad = (before?.bad ?? 0) + 1;
      // One bad answer can be a hiccup. A channel that was on a moment ago stays until the next one agrees.
      if (bad === 1 && before?.live && now() - before.at < STALE) live = true;
    }
    if (live !== before?.live && (sure || !live)) log(`${name} is ${live ? 'online' : 'offline, so its channel is hidden for now'}`);
    known.set(id, { live, sure, bad, at: now(), next: now() + (bad === 1 ? AGAIN : live ? FRESH : OFF) });
  }

  function refresh(id, name) {
    const entry = known.get(id) ?? { at: -Infinity, next: -Infinity };
    known.set(id, entry);
    return entry.checking ??= check(id, name);
  }

  /** The stations that can be watched. Waits for the answers the first time, then updates in the background. */
  async function watchable(stations) {
    const waiting = [];
    for (const s of stations) {
      for (const e of s.episodes) {
        const stream = streamOf(e);
        if (!stream) continue;
        const { at = -Infinity, next = -Infinity } = known.get(stream) ?? {};
        if (now() < next) continue;
        const checking = refresh(stream, `${s.number} ${s.name}`);
        if (now() - at > STALE) waiting.push(checking);
      }
    }
    await Promise.all(waiting);
    const online = (e) => !streamOf(e) || known.get(streamOf(e)).live;
    return stations
      .filter((s) => !s.episodes.length || s.episodes.some(online))
      .map((s) => ({ ...s, episodes: s.episodes.filter(online) }));
  }

  const streams = (stations) => stations.flatMap(({ number, name, episodes }) => (
    episodes.filter(streamOf).map((e) => ({ id: streamOf(e), name: `${number} ${name}` }))
  ));

  /** Asks about every stream now. Calls report(name, live, sure) as answers arrive. */
  const recheck = (stations, report = () => {}) => Promise.all(streams(stations).map(async ({ id, name }) => {
    await refresh(id, name);
    report(name, known.get(id).live, known.get(id).sure);
  }));

  /** Everything we know is too old, for when the internet comes back. */
  const forget = () => { for (const entry of known.values()) entry.at = entry.next = -Infinity; };

  return { watchable, streams, recheck, forget };
}

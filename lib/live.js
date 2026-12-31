// Checks which YouTube live streams can be watched right now, so the lineup only has working channels.

// YouTube refuses a home that asks too much, so a stream that's on is checked less often than one that's off.
const FRESH = 6 * 60e3; //  check a stream that's on again after this long
const OFF = 2 * 60e3; //    and one that's off, so it's back soon
const STALE = 15 * 60e3; // too old to show: wait for a new check instead
const AGAIN = 20e3; //      check again this soon after a first bad answer
const PAUSE = 15 * 60e3; // leave YouTube alone this long after it refused
const AT_ONCE = 6; //       pages we ask for at the same time

/** Reads a YouTube watch page: true = live, false = offline, null = the page didn't say. */
export function readStatus(html) {
  const status = html.match(/"playabilityStatus":\{"status":"([^"]+)"/)?.[1];
  // LOGIN_REQUIRED can mean YouTube doubts this server, which says nothing about the stream.
  if (!status || status === 'LOGIN_REQUIRED') return null;
  return status === 'OK' && html.includes('"isLiveNow":true') && !html.includes('"playableInEmbed":false');
}

export function createLiveCheck({ fetch = globalThis.fetch, log = console.log, now = Date.now, connected = async () => true } = {}) {
  const known = new Map(); // video id -> { live, at, next, bad, checking }; bad counts the bad answers in a row
  let quietUntil = -Infinity;
  let busy = 0;
  const queue = [];

  /** The page of one stream, or null if YouTube refused. */
  async function page(id) {
    if (busy >= AT_ONCE) await new Promise((go) => queue.push(go)); else busy++;
    try {
      if (now() < quietUntil) return null;
      const res = await fetch(`https://www.youtube.com/watch?v=${id}&hl=en`, { headers: { 'Accept-Language': 'en' }, signal: AbortSignal.timeout(8000) });
      if (res.status === 429 && now() >= quietUntil) {
        quietUntil = now() + PAUSE;
        log('YouTube asks us to slow down, so the channels stay as they are for a while');
      }
      return res.ok ? await res.text() : null;
    } finally { if (queue.length) queue.shift()(); else busy--; }
  }
  /** Does YouTube answer at all? If it does, one page that didn't come says nothing about the stream. */
  const reachable = () => fetch('https://www.youtube.com/generate_204', { signal: AbortSignal.timeout(5000) }).then(() => true, () => false);

  async function check(id, name) {
    const before = known.get(id);
    let live;
    let bad = 0;
    try {
      const html = await page(id);
      // An answer we can't read keeps the last known state, and a new channel gets the benefit of the doubt.
      live = (html === null ? null : readStatus(html)) ?? before?.live ?? true;
    } catch {
      // YouTube didn't answer. If this PC is the one that's offline, that says nothing about the stream.
      live = await connected() && !await reachable() ? false : before?.live ?? true;
    }
    if (!live) {
      bad = (before?.bad ?? 0) + 1;
      // One bad answer can be a hiccup. A channel that was on a moment ago stays until the next one agrees.
      if (bad === 1 && before?.live && now() - before.at < STALE) live = true;
    }
    if (live !== before?.live) log(`${name} is ${live ? 'online' : 'offline, so its channel is hidden for now'}`);
    known.set(id, { live, bad, at: now(), next: now() + (bad === 1 ? AGAIN : live ? FRESH : OFF) });
  }

  function refresh(id, name) {
    const entry = known.get(id) ?? { at: -Infinity, next: -Infinity };
    known.set(id, entry);
    return entry.checking ??= check(id, name);
  }

  /** The stations that can be watched. Waits for YouTube the first time, then updates in the background. */
  async function watchable(stations) {
    const waiting = [];
    for (const s of stations) {
      for (const e of s.episodes) {
        if (!e.youtube) continue;
        const { at = -Infinity, next = -Infinity } = known.get(e.youtube) ?? {};
        if (now() < next) continue;
        const checking = refresh(e.youtube, `${s.number} ${s.name}`);
        if (now() - at > STALE) waiting.push(checking);
      }
    }
    await Promise.all(waiting);
    const online = (e) => !e.youtube || known.get(e.youtube).live;
    return stations
      .filter((s) => !s.episodes.length || s.episodes.some(online))
      .map((s) => ({ ...s, episodes: s.episodes.filter(online) }));
  }

  const streams = (stations) => stations.flatMap((s) => s.episodes.filter((e) => e.youtube).map((e) => ({ id: e.youtube, name: `${s.number} ${s.name}` })));

  /** Asks YouTube about every stream now. Calls report(name, live) as answers arrive. */
  const recheck = (stations, report = () => {}) => Promise.all(streams(stations).map(async ({ id, name }) => {
    await refresh(id, name);
    report(name, known.get(id).live);
  }));

  /** Everything we know is too old, for when the internet comes back. */
  const forget = () => { for (const entry of known.values()) entry.at = entry.next = -Infinity; };

  return { watchable, streams, recheck, forget };
}

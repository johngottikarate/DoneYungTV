// Checks which YouTube live streams can be watched right now, so the lineup only has working channels.

const FRESH = 2 * 60e3; //  check again after this long
const STALE = 10 * 60e3; // too old to show: wait for a new check instead
const AGAIN = 20e3; //      check again this soon after a first bad answer

/** Reads a YouTube watch page: true = live, false = offline, null = the page didn't say. */
export function readStatus(html) {
  const status = html.match(/"playabilityStatus":\{"status":"([^"]+)"/)?.[1];
  // LOGIN_REQUIRED can mean YouTube doubts this server, which says nothing about the stream.
  if (!status || status === 'LOGIN_REQUIRED') return null;
  return status === 'OK' && html.includes('"isLiveNow":true') && !html.includes('"playableInEmbed":false');
}

export function createLiveCheck({ fetch = globalThis.fetch, log = console.log, now = Date.now, connected = async () => true } = {}) {
  const known = new Map(); // video id -> { live, at, bad, checking }; bad counts the bad answers in a row

  async function check(id, name) {
    const before = known.get(id);
    let live;
    let bad = 0;
    try {
      const res = await fetch(`https://www.youtube.com/watch?v=${id}&hl=en`, { headers: { 'Accept-Language': 'en' }, signal: AbortSignal.timeout(8000) });
      // An answer we can't read keeps the last known state, and a new channel gets the benefit of the doubt.
      live = (res.ok ? readStatus(await res.text()) : null) ?? before?.live ?? true;
    } catch {
      // YouTube didn't answer. If this PC is the one that's offline, that says nothing about the stream.
      live = await connected() ? false : before?.live ?? true;
    }
    if (!live) {
      bad = (before?.bad ?? 0) + 1;
      // One bad answer can be a hiccup. A channel that was on a moment ago stays until the next one agrees.
      if (bad === 1 && before?.live && now() - before.at < STALE) live = true;
    }
    if (live !== before?.live) log(`${name} is ${live ? 'online' : 'offline, so its channel is hidden for now'}`);
    known.set(id, { live, bad, at: bad === 1 ? now() - FRESH + AGAIN : now() });
  }

  function refresh(id, name) {
    const entry = known.get(id) ?? { at: -Infinity };
    known.set(id, entry);
    return entry.checking ??= check(id, name);
  }

  /** The stations that can be watched. Waits for YouTube the first time, then updates in the background. */
  async function watchable(stations) {
    const waiting = [];
    for (const s of stations) {
      for (const e of s.episodes) {
        if (!e.youtube) continue;
        const age = now() - (known.get(e.youtube)?.at ?? -Infinity);
        if (age < FRESH) continue;
        const checking = refresh(e.youtube, `${s.number} ${s.name}`);
        if (age > STALE) waiting.push(checking);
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
  const forget = () => { for (const entry of known.values()) entry.at = -Infinity; };

  return { watchable, streams, recheck, forget };
}

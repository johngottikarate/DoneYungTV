// Is this PC on the internet? That is a different question from whether a YouTube stream is
// online, which lib/live.js answers.
import { networkInterfaces } from 'node:os';

// Tiny pages that always answer "204, nothing here". A hotel or airport sign-in page can't fake that over https.
const PROBES = ['https://www.gstatic.com/generate_204', 'https://cp.cloudflare.com/generate_204'];

export function createNet({ fetch = globalThis.fetch, interfaces = networkInterfaces } = {}) {
  let online = null; // null until the first check
  let misses = 0;
  let running = null;

  async function probe() {
    if (!Object.values(interfaces()).flat().some((a) => !a.internal)) return false; // no Wi-Fi, no cable
    const ask = async (url) => {
      const res = await fetch(url, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(4000) });
      if (res.status !== 204) throw new Error(`answered ${res.status}`);
    };
    return Promise.any(PROBES.map(ask)).then(() => true, () => false);
  }

  /** Asks again. One miss while online could be a hiccup, so it takes two in a row to call it offline. */
  function check() {
    return running ??= probe().then((up) => {
      misses = up ? 0 : misses + 1;
      if (up || online === null || misses > 1) online = up;
      return online;
    }).finally(() => { running = null; });
  }

  return { check, probe, get online() { return online; } };
}

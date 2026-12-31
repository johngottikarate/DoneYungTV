// Watching the same thing at the same moment, for the people in one chat.
//
// Every TV starts a YouTube live stream at its own spot, some seconds apart. Most of our streams ignore
// jumping to another spot, and after a pause of a few seconds they often go back to live by themselves.
// Playing slower works on all of them. So the TV that is ahead plays a bit slower until the others are
// there too. One that is far behind starts the stream again, which puts it back near live.
//
// Each second the TVs tell each other where they are, over the direct connection. How long such a
// message is on its way is measured too, so it doesn't matter if the clocks of two PCs don't agree.
// All times here are in seconds.

const ENOUGH = 0.6; //   closer than this is the same moment
const FILE = 1; //       the same for our own videos: jumping there takes a moment, so not for less
export const SLOWER = 0.75; // how fast it plays while it lets the others come closer
const LONGEST = 30; //   play slower for at most this long, and then measure again
const FAR = 8; //        further behind than this, starting the stream again is quicker
const TOO_FAR = 30; //   nobody plays slower for someone this far behind, also not if they started again
const NONSENSE = 900; // not a real difference: an ad has a time of its own
const LOOKS = 4; //      how often to measure before doing something about it
const SETTLE = 3; //     how long the player needs after that
const QUIET = 6; //      no word for this long: they're gone, or have an older version
const AGAIN = 120; //    don't start the stream again more often than this

const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const isTime = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * `spot()` is what this TV shows: { key, at, playing, file }, or null. `key` is the same on every TV that
 * shows the same thing, `at` is how far in it is, and `file` says it's a video of our own.
 * `leader()` is the id of the one we watch along with: for our own videos we go where they are.
 * `send(id, beat)` passes a message on, `slow(s)` plays slower for so many seconds, `jump(s)` moves a
 * video of our own, and `again()` starts the stream again.
 */
export function createSync({ now = () => performance.now() / 1000, spot, leader = () => null, send, slow, jump, again }) {
  const peers = new Map(); // id -> the last we heard of them, and how far we are ahead of them
  let on = true;
  let since = new Map(); //   id -> when we first wrote to them
  let busy = -Infinity; //    until when our own spot says nothing: we're changing it
  let settle = SETTLE; //     gets longer when it keeps not working, so the TV doesn't keep trying
  let restarted = -Infinity;
  let last = null; //         our spot the last time

  /** What we measured no longer counts. */
  function forget() { for (const p of peers.values()) p.ahead = []; }
  /** Our spot, if it moves along like it should. In an ad or while loading it doesn't. */
  function look() {
    const s = spot();
    const t = now();
    if (s?.key !== last?.key) {
      busy = Math.max(busy, t + SETTLE);
      settle = SETTLE;
      forget();
    }
    const same = s && last && s.key === last.key;
    const steady = Boolean(same && s.playing && Math.abs((s.at - last.at) - (t - last.t)) < 0.7);
    if (!last || t - last.t > 0.4 || s?.key !== last.key) last = s && { ...s, t, steady };
    return s && { ...s, ready: on && last.steady && steady && t >= busy };
  }
  function known(id) {
    const p = peers.get(id);
    return p && now() - p.here < QUIET ? p : null;
  }
  const measured = (p) => p.ahead.length >= LOOKS && Math.max(...p.ahead) - Math.min(...p.ahead) < 1.2;

  function change(seconds, doIt) {
    busy = now() + seconds + settle;
    settle = Math.min(settle * 2, 60);
    for (const p of peers.values()) p.ahead = [];
    doIt();
  }

  return {
    get on() { return on; },
    set on(yes) {
      on = Boolean(yes);
      busy = -Infinity;
      settle = SETTLE;
      forget();
    },

    /** Once a second, with the ids of who is in the chat and connected directly. */
    tick(ids) {
      for (const id of [...peers.keys()]) if (!ids.includes(id)) peers.delete(id);
      since = new Map(ids.map((id) => [id, since.get(id) ?? now()]));
      const s = look();
      for (const id of ids) {
        const p = peers.get(id);
        send(id, {
          on,
          key: s?.key ?? null,
          at: s?.at ?? 0,
          ready: Boolean(s?.ready),
          again: now() - restarted < AGAIN,
          sent: now(),
          ...(p && { back: p.sent, held: now() - p.here }),
        });
      }
      if (!s?.ready) return;
      const usable = ids.map(known).filter((p) => p?.ready && p.key === s.key && measured(p));
      const all = usable.map((p) => ({ ...p, by: middle(p.ahead) })); // by: how far we are ahead of them
      if (s.file) {
        const p = all.find((peer) => peer.id === leader());
        if (!p) return;
        if (Math.abs(p.by) > FILE) change(0, () => jump(-p.by)); else settle = SETTLE;
        return;
      }
      const near = all.filter((p) => Math.abs(p.by) < NONSENSE);
      if (!near.length) return;
      const behind = Math.max(...near.map((p) => -p.by));
      if (behind > FAR && now() - restarted > AGAIN) {
        restarted = now();
        return change(0, again);
      }
      const ahead = Math.max(0, ...near.filter((p) => p.by <= (p.again ? TOO_FAR : FAR)).map((p) => p.by));
      if (ahead <= ENOUGH) {
        if (behind <= ENOUGH) settle = SETTLE;
        return;
      }
      const time = Math.min(ahead / (1 - SLOWER), LONGEST);
      change(time, () => slow(time));
    },

    /** What another TV sent. It comes from another PC, so only what we expect counts. */
    hear(id, beat) {
      if (!beat || typeof beat !== 'object' || !isTime(beat.sent) || !isTime(beat.at)) return;
      const t = now();
      const before = peers.get(id);
      const p = {
        id,
        here: t,
        sent: beat.sent,
        on: beat.on === true,
        key: typeof beat.key === 'string' ? beat.key : null,
        ready: beat.ready === true,
        again: beat.again === true,
        trips: before?.trips ?? [],
        ahead: before?.ahead ?? [],
      };
      const trip = isTime(beat.back) && isTime(beat.held) ? t - beat.back - beat.held : NaN;
      if (trip >= 0 && trip < 5) p.trips = [...p.trips, trip].slice(-10);
      const s = look();
      // The quickest trip of the last ones says best how long a message is on its way.
      const same = s?.ready && p.on && p.ready && p.key === s.key && p.trips.length;
      p.ahead = same ? [...p.ahead, s.at - (beat.at + Math.min(...p.trips) / 2)].slice(-LOOKS) : [];
      if (p.key !== s?.key || !p.on) p.synced = false;
      else if (measured(p)) p.synced = Math.abs(middle(p.ahead)) <= (s.file ? FILE : ENOUGH) + 0.3;
      else p.synced = Boolean(before?.synced && before.key === p.key && p.ahead.length);
      peers.set(id, p);
    },

    /** True while a video of our own keeps step with theirs, so the clock doesn't need to do that. */
    get leads() {
      const p = known(leader());
      return Boolean(on && p?.on && p.key && p.key === last?.key && last.file && p.trips.length);
    },

    /** With that person: 'synced', 'busy' (getting there), 'far', 'off' (theirs is), 'old' (their version can't), or null. */
    status(id) {
      if (!on || !last) return null;
      const p = known(id);
      if (!p) return since.has(id) && now() - since.get(id) > 2 * QUIET && !peers.has(id) ? 'old' : null;
      if (p.key !== last.key || (last.file && leader() !== id)) return null;
      if (!p.on) return 'off';
      if (p.synced) return 'synced';
      return measured(p) && Math.abs(middle(p.ahead)) > TOO_FAR ? 'far' : 'busy';
    },
  };
}

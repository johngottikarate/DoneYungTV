// Go live: share a window or a screen from your PC, and friends watch it as a channel. Like in Discord.
//
// The browser asks what to share, and only that is sent. The video goes straight from your PC to each
// friend (WebRTC): not through a server or the shared folder, and nobody saves it. To set that up,
// the two TVs talk over the direct connection they already have (together.js).
//
// Who watches asks with { what: 'want' }. Who is live answers with an 'offer', 'full' or 'gone', and
// gets an 'answer' back. 'bye' ends it. `n` is one attempt, so a late message can't mix two of them up.

const HELPERS = [{ urls: 'stun:stun.l.google.com:19302' }]; // only tells a PC its own internet address
export const MAX_VIEWERS = 5; //    everyone who watches gets a copy of their own, and home internet is slow at sending
const BITRATE = 2.5e6; //           for each of them, at most
const TRIES = 3;
const PATIENCE = 12e3;
const HICCUP = 6e3;
const MAX_SDP = 20000;

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
/** Browsers send speech in mono unless you ask for more, and this is for movies and games. */
export const inStereo = (sdp) => sdp.replace(/useinbandfec=1(?!;stereo)/g, 'useinbandfec=1;stereo=1;sprop-stereo=1;maxaveragebitrate=128000');

const pick = () => navigator.mediaDevices.getDisplayMedia({
  video: { width: { max: 1280 }, height: { max: 720 }, frameRate: { max: 30 } },
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, restrictOwnAudio: true }, // the TV's own sound stays out of it
  systemAudio: 'include', windowAudio: 'window', selfBrowserSurface: 'exclude', surfaceSwitching: 'include',
});

/** All addresses in one message, so nothing has to follow. */
async function describe(pc, description) {
  await pc.setLocalDescription(description);
  await new Promise((done) => {
    const see = () => { if (pc.iceGatheringState === 'complete') done(); };
    pc.addEventListener('icegatheringstatechange', see);
    setTimeout(done, 3000);
    see();
  });
  return pc.localDescription.sdp;
}

/**
 * `send(id, data)` tells one friend something, and is false if they aren't connected.
 * `stream(id, stream)` hands over the picture of who we watch, `failed(id, why)` says it won't come:
 * 'full', 'gone' or 'lost'. `changed()` is called when we go live or stop, or someone comes or goes.
 */
export function createGoLive({ send, stream, failed, changed, capture = pick, Peer = globalThis.RTCPeerConnection, wait = setTimeout }) {
  let mine = null; //          { id, media } while we are live
  const viewers = new Map(); // friend's id -> { n, pc }
  let watching = null; //      { id, live, n, tries, pc, on }

  function dropViewer(id, viewer = viewers.get(id)) {
    if (!viewer || viewers.get(id) !== viewer) return;
    viewers.delete(id);
    viewer.pc.close();
    changed();
  }
  async function serve(id, n) {
    dropViewer(id);
    const pc = new Peer({ iceServers: HELPERS });
    const viewer = { n, pc };
    viewers.set(id, viewer);
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) dropViewer(id, viewer); };
    changed();
    try {
      for (const track of mine.media.getTracks()) {
        const sender = pc.addTrack(track, mine.media);
        if (track.kind !== 'video') continue;
        const settings = sender.getParameters();
        for (const e of settings.encodings ?? []) e.maxBitrate = BITRATE;
        await sender.setParameters(settings).catch(() => {});
      }
      const sdp = await describe(pc, await pc.createOffer());
      if (viewers.get(id) !== viewer) return;
      if (!send(id, { what: 'offer', n, sdp })) dropViewer(id, viewer);
    } catch { dropViewer(id, viewer); }
    wait(() => { if (pc.connectionState !== 'connected') dropViewer(id, viewer); }, PATIENCE * 2);
  }

  function ask() {
    const w = watching;
    w.pc?.close();
    Object.assign(w, { pc: null, on: false, n: newId() });
    w.tries++;
    const { n } = w;
    send(w.id, { what: 'want', live: w.live, n });
    wait(() => { if (watching === w && w.n === n && !w.on) again(w, n); }, PATIENCE);
  }
  function again(w, n) {
    if (watching !== w || w.n !== n) return;
    if (w.tries < TRIES) ask(); else giveUp('lost');
  }
  function giveUp(why) {
    const { id } = watching;
    leave();
    failed(id, why);
  }
  async function receive(w, sdp) {
    const { n } = w;
    const pc = new Peer({ iceServers: HELPERS });
    w.pc?.close();
    w.pc = pc;
    pc.ontrack = (e) => { if (watching === w && w.pc === pc) stream(w.id, e.streams[0]); };
    pc.onconnectionstatechange = () => {
      if (watching !== w || w.pc !== pc) return;
      if (pc.connectionState === 'connected') { w.on = true; w.tries = 0; }
      if (pc.connectionState === 'failed') again(w, n);
      if (pc.connectionState === 'disconnected') wait(() => { if (w.pc === pc && pc.connectionState === 'disconnected') again(w, n); }, HICCUP);
    };
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp });
      const answer = await pc.createAnswer();
      const local = await describe(pc, { type: 'answer', sdp: inStereo(answer.sdp) });
      if (watching === w && w.pc === pc) send(w.id, { what: 'answer', n, sdp: local });
    } catch { again(w, n); }
  }
  function leave() {
    if (!watching) return;
    const w = watching;
    watching = null;
    w.pc?.close();
    send(w.id, { what: 'bye', n: w.n });
  }

  return {
    /** Which stream we are sending, or null. */
    get id() { return mine?.id ?? null; },
    get media() { return mine?.media ?? null; },
    get watching() { return watching?.id ?? null; },
    viewers: () => [...viewers.keys()],
    /** Asks what to share. False if nothing was picked. */
    async start() {
      if (mine) return true;
      let media;
      try { media = await capture(); } catch { return false; }
      if (mine) { for (const t of media.getTracks()) t.stop(); return true; }
      mine = { id: newId(), media };
      for (const track of media.getTracks()) track.contentHint = track.kind === 'video' ? 'motion' : 'music';
      media.getVideoTracks()[0]?.addEventListener('ended', () => { if (mine?.media === media) this.stop(); }); // the shared window was closed
      changed();
      return true;
    },
    stop() {
      if (!mine) return;
      const { media } = mine;
      mine = null;
      for (const [id, viewer] of [...viewers]) { viewers.delete(id); send(id, { what: 'gone', n: viewer.n }); viewer.pc.close(); }
      for (const track of media.getTracks()) track.stop();
      changed();
    },
    /** Watch a friend's stream. `live` is its id. */
    watch(id, live) {
      if (watching?.id === id && watching.live === live) return;
      leave();
      watching = { id, live, n: null, tries: 0, pc: null, on: false };
      ask();
    },
    leave,
    /** Only these can watch: someone you're no longer friends with drops out. */
    only(ids) { for (const id of viewers.keys()) if (!ids.includes(id)) dropViewer(id); },
    /** Something a friend's TV said. It comes from another PC, so nothing in it is taken for granted. */
    hear(id, data) {
      const { what, n, sdp } = data ?? {};
      if (typeof n !== 'string' || n.length > 40) return;
      const text = typeof sdp === 'string' && sdp.length <= MAX_SDP;
      if (what === 'want') {
        if (!mine || data.live !== mine.id) return void send(id, { what: 'gone', n });
        if (!viewers.has(id) && viewers.size >= MAX_VIEWERS) return void send(id, { what: 'full', n });
        return void serve(id, n);
      }
      const viewer = viewers.get(id);
      if (what === 'answer' && text && viewer?.n === n) viewer.pc.setRemoteDescription({ type: 'answer', sdp }).catch(() => dropViewer(id, viewer));
      if (what === 'bye' && viewer?.n === n) dropViewer(id, viewer);
      if (watching?.id !== id || watching.n !== n) return;
      if (what === 'offer' && text) receive(watching, sdp);
      if (what === 'full' || what === 'gone') giveUp(what);
    },
  };
}

// ---- the channels of friends who are live ------------------------------------

export const FIRST = 901;
const BLOCK = 2 * 3600; // a stream has no length, so the guide shows it in blocks
/** Makes the same station again for the same friend, so it keeps its number while the TV is on. */
export function createLiveStations() {
  const numbers = new Map();
  const made = new Map();
  return (people, taken = () => false) => people.map(({ id, name, live, mine }) => {
    if (!numbers.has(id)) { let n = FIRST; while (taken(n) || [...numbers.values()].includes(n)) n++; numbers.set(id, n); }
    const old = made.get(id);
    if (old?.stream === live && old.who === name) return old;
    const station = {
      number: numbers.get(id), name: mine ? 'Your stream' : `${name} Live`, callsign: 'LIVE', category: 'live', color: null, order: 'sequential', logo: null, stream: live, who: name,
      episodes: [{ id: `live-${id}`, live: id, stream: live, show: mine ? "You're live" : `${name} is live`, title: '', duration: BLOCK }],
    };
    made.set(id, station);
    return station;
  });
}

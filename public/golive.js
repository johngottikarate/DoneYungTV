// Go live: share a window or a screen from your PC, and friends watch it as a channel. Like in Discord.
//
// The browser asks what to share, and only that is sent. The video goes straight from your PC to each
// friend (WebRTC): not through a server or the shared folder, and nobody saves it. To set that up,
// the two TVs talk over the direct connection they already have (together.js).
//
// Who watches asks with { what: 'want' }. Who is live answers with an 'offer', 'full' or 'gone', and
// gets an 'answer' back. 'bye' ends it. `n` is one attempt, so a late message can't mix two of them up.
//
// Finding every address of a PC can take seconds, so nobody waits for that: the offer and the answer go
// out right away, and each address follows in an 'ice' message. `quick` says a TV can do that. An older
// version can't, so it still gets everything in one message.

const HELPERS = [{ urls: 'stun:stun.l.google.com:19302' }]; // only tells a PC its own internet address
export const MAX_VIEWERS = 5; //    everyone who watches gets a copy of their own, and home internet is slow at sending
const BITRATE = 2.5e6; //           for each of them, at most
const TRIES = 3;
const PATIENCE = 12e3;
const HICCUP = 6e3;
const MAX_SDP = 20000;
const MAX_ICE = 60; //              addresses we take from one friend, for one attempt

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
/** Browsers send speech in mono unless you ask for more, and this is for movies and games. */
export const inStereo = (sdp) => sdp.replace(
  /useinbandfec=1(?!;stereo)/g,
  'useinbandfec=1;stereo=1;sprop-stereo=1;maxaveragebitrate=128000',
);

const pick = () => navigator.mediaDevices.getDisplayMedia({
  video: { width: { max: 1280 }, height: { max: 720 }, frameRate: { max: 30 } },
  audio: {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    restrictOwnAudio: true, // the TV's own sound stays out of it
  },
  systemAudio: 'include',
  windowAudio: 'window',
  selfBrowserSurface: 'exclude',
  surfaceSwitching: 'include',
});

/**
 * Chrome only sends a shared window when something in it moves, so a paused movie took 3 seconds to
 * show up for someone new. Changing the frame rate for a moment makes it send the picture right away.
 */
async function nudge(track) {
  try {
    const usual = track.getConstraints();
    await track.applyConstraints({ ...usual, frameRate: { max: 29 } });
    await track.applyConstraints(usual);
  } catch { /* then it comes a little later */ }
}
/** Passes on our addresses as they turn up, but not before the message they belong to is out. */
function addresses(pc, tell) {
  let early = [];
  pc.onicecandidate = ({ candidate: c }) => {
    if (!c?.candidate) return;
    const ice = { candidate: c.candidate, sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex };
    if (early) early.push(ice); else tell(ice);
  };
  return () => {
    const all = early;
    early = null;
    for (const ice of all) tell(ice);
  };
}
/** An address a friend's TV sent. One we can't use does no harm, because there are others. */
function takeAddress(to, ice) {
  if (typeof ice?.candidate !== 'string' || ice.candidate.length > 500) return;
  to.ices = (to.ices ?? 0) + 1;
  if (to.ices > MAX_ICE) return;
  to.pc?.addIceCandidate({
    candidate: ice.candidate,
    sdpMid: typeof ice.sdpMid === 'string' ? ice.sdpMid : null,
    sdpMLineIndex: Number.isInteger(ice.sdpMLineIndex) ? ice.sdpMLineIndex : null,
  }).catch(() => {});
}
/** For an older version: all addresses in one message, so nothing has to follow. */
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
  /** Puts our picture and sound on a connection. */
  async function addMedia(pc) {
    for (const track of mine.media.getTracks()) {
      const sender = pc.addTrack(track, mine.media);
      if (track.kind !== 'video') continue;
      const settings = sender.getParameters();
      for (const encoding of settings.encodings ?? []) encoding.maxBitrate = BITRATE;
      await sender.setParameters(settings).catch(() => {});
    }
  }
  /** Sends our stream to a friend who asked for it. */
  async function serve(id, n, quick) {
    dropViewer(id);
    const pc = new Peer({ iceServers: HELPERS });
    const viewer = { n, pc };
    viewers.set(id, viewer);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected' && mine) nudge(mine.media.getVideoTracks()[0]);
      if (['failed', 'closed'].includes(pc.connectionState)) dropViewer(id, viewer);
    };
    changed();
    try {
      await addMedia(pc);
      const here = () => viewers.get(id) === viewer;
      const follow = quick && addresses(pc, (ice) => { if (here()) send(id, { what: 'ice', n, ice }); });
      const offer = await pc.createOffer();
      if (quick) await pc.setLocalDescription(offer);
      const sdp = quick ? offer.sdp : await describe(pc, offer);
      if (!here()) return;
      if (!send(id, { what: 'offer', n, sdp, quick })) return dropViewer(id, viewer);
      if (quick) follow();
    } catch { dropViewer(id, viewer); }
    wait(() => { if (pc.connectionState !== 'connected') dropViewer(id, viewer); }, PATIENCE * 2);
  }

  // In these, `them` is who we were watching when it started. That can be someone else by the time an answer comes.

  /** Asks for the stream, and again if nothing comes. */
  function ask() {
    const them = watching;
    them.pc?.close();
    Object.assign(them, { pc: null, on: false, n: newId(), ices: 0 });
    them.tries++;
    const { n } = them;
    send(them.id, { what: 'want', live: them.live, n, quick: true });
    wait(() => { if (watching === them && them.n === n && !them.on) again(them, n); }, PATIENCE);
  }
  function again(them, n) {
    if (watching !== them || them.n !== n) return;
    if (them.tries < TRIES) ask(); else giveUp('lost');
  }
  function giveUp(why) {
    const { id } = watching;
    leave();
    failed(id, why);
  }
  /** Answers their offer, and hands over the picture once it's there. */
  async function receive(them, sdp, quick) {
    const { n } = them;
    const pc = new Peer({ iceServers: HELPERS });
    them.pc?.close();
    them.pc = pc;
    const here = () => watching === them && them.pc === pc;
    const stillGone = () => them.pc === pc && pc.connectionState === 'disconnected';
    pc.ontrack = (e) => { if (here()) stream(them.id, e.streams[0]); };
    pc.onconnectionstatechange = () => {
      if (!here()) return;
      if (pc.connectionState === 'connected') {
        them.on = true;
        them.tries = 0;
      }
      if (pc.connectionState === 'failed') again(them, n);
      if (pc.connectionState === 'disconnected') wait(() => { if (stillGone()) again(them, n); }, HICCUP);
    };
    try {
      const follow = quick && addresses(pc, (ice) => { if (here()) send(them.id, { what: 'ice', n, ice }); });
      await pc.setRemoteDescription({ type: 'offer', sdp });
      const answer = { type: 'answer', sdp: inStereo((await pc.createAnswer()).sdp) };
      if (quick) await pc.setLocalDescription(answer);
      const local = quick ? answer.sdp : await describe(pc, answer);
      if (!here()) return;
      send(them.id, { what: 'answer', n, sdp: local });
      if (quick) follow();
    } catch { again(them, n); }
  }
  function leave() {
    if (!watching) return;
    const { id, n, pc } = watching;
    watching = null;
    pc?.close();
    send(id, { what: 'bye', n });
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
      if (mine) { // it went live in the meantime
        for (const track of media.getTracks()) track.stop();
        return true;
      }
      mine = { id: newId(), media };
      for (const track of media.getTracks()) track.contentHint = track.kind === 'video' ? 'motion' : 'music';
      const closed = () => { if (mine?.media === media) this.stop(); }; // the shared window, that is
      media.getVideoTracks()[0]?.addEventListener('ended', closed);
      changed();
      return true;
    },
    stop() {
      if (!mine) return;
      const { media } = mine;
      mine = null;
      for (const [id, viewer] of [...viewers]) {
        viewers.delete(id);
        send(id, { what: 'gone', n: viewer.n });
        viewer.pc.close();
      }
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
        return void serve(id, n, data.quick === true);
      }
      const viewer = viewers.get(id);
      if (viewer?.n === n) {
        if (what === 'answer' && text) {
          viewer.pc.setRemoteDescription({ type: 'answer', sdp }).catch(() => dropViewer(id, viewer));
        }
        if (what === 'ice') takeAddress(viewer, data.ice);
        if (what === 'bye') dropViewer(id, viewer);
      }
      if (watching?.id !== id || watching.n !== n) return;
      if (what === 'offer' && text) receive(watching, sdp, data.quick === true);
      if (what === 'ice') takeAddress(watching, data.ice);
      if (what === 'full' || what === 'gone') giveUp(what);
    },
  };
}

// ---- the channels of friends who are live ------------------------------------

export const FIRST = 901;
const BLOCK = 2 * 3600; // a stream has no length, so the guide shows it in blocks
/** Makes the same station again for the same friend, so it keeps its number while the TV is on. */
export function createLiveStations() {
  const numbers = new Map(); // friend's id -> channel number
  const made = new Map(); //    friend's id -> their station
  function numberFor(id, taken) {
    if (!numbers.has(id)) {
      let number = FIRST;
      while (taken(number) || [...numbers.values()].includes(number)) number++;
      numbers.set(id, number);
    }
    return numbers.get(id);
  }
  return (people, taken = () => false) => people.map(({ id, name, live, mine }) => {
    const number = numberFor(id, taken);
    const old = made.get(id);
    if (old?.stream === live && old.who === name) return old;
    const show = mine ? "You're live" : `${name} is live`;
    const station = {
      number,
      name: mine ? 'Your stream' : `${name} Live`,
      callsign: 'LIVE',
      category: 'live',
      color: null,
      order: 'sequential',
      logo: null,
      stream: live,
      who: name,
      episodes: [{ id: `live-${id}`, live: id, stream: live, show, title: '', duration: BLOCK }],
    };
    made.set(id, station);
    return station;
  });
}

// Watching together: who else is on, what they watch, and a chat.
//
// The TVs find each other through small files in our shared folder (lib/together.js), which can take
// a minute. Between friends lib/meet.js does the same in a second. Those files carry a WebRTC offer and
// answer, and with that the two browsers connect directly. From then on everything goes straight from
// one PC to the other. If a home network doesn't allow that, messages keep going through the shared
// folder: slower, but they arrive.

import { cleanState, text } from './friend-state.js';
import { createMessages } from './chat-messages.js';
import { moving } from './menu-way.js';
import { MAX_PHOTO, isPhoto, readPicture } from './pictures.js';
import { post } from './post.js';
import { MAX_PROFILE } from './profiles.js';

const HELPERS = [{ urls: 'stun:stun.l.google.com:19302' }]; // only tells a PC its own internet address
const POLL = 3000;
const GIVE_UP = 4 * 60e3; // the shared folder is slow, so give an offer time to be answered
const LINGER = 90e3; //      a dropped connection may be a hiccup, so don't call them gone right away

/**
 * `state()` gives { name, following, watching } for this TV, or null while it isn't taking part.
 * `chat()` gives { id, ids }: the chat we are in and who else is, for the messages (chat.js).
 * `friends` is the friends list (friends.js). Everyone with the shared folder shows up in `everyone()`,
 * but only friends connect, get messages, and are in `others()`.
 * `people()` also has those whose TV is off, from their profile (lib/people.js).
 * `profile()` gives this TV's profile for friends, or null, and `heardProfile(id, profile)` gets theirs, unchecked.
 * `changed()` is called when something about the others changed, `message(note)` for each message, and
 * `rename(why)` when our username can't be ours: 'taken', or 'rule' if it isn't a proper one.
 * `heardLive(id, data)` gets what a friend's TV says about a stream, unchecked, and `tellLive(id, data)` answers.
 * `named(name)` is called when it was changed in another window on this PC.
 * `heardBeat(id, beat)` gets what a friend's sync.js says, unchecked.
 * `heardRoom(id, message)` gets what a friend says in the chat of the menu (room.js), unchecked.
 * `leaving()` is called right before this app stops, while the chat and the friends are still there.
 */
export function createTogether({
  state, friends, chat, changed, message,
  rename = () => {}, named = () => {}, profile = () => null,
  heardProfile = () => {}, heardLive = () => {}, heardBeat = () => {}, leaving = () => {}, heardRoom = () => {},
}) {
  const page = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`; // this visit to the page
  let me = null; //          this PC's id
  let status = 'off'; //     off, busy (another window has it), no-folder, or on
  let polling = false;
  let ended = false; //      we said goodbye
  let gone = false; //       another app on this page took over
  let told = '';
  const files = new Map(); // id -> what the shared folder says about them
  const links = new Map(); // id -> our direct connection, or the attempt at one
  const heard = new Map(); // id -> { at, state } they last told us directly; state is null when they said goodbye
  const answered = new Map(); // id -> the newest offer we answered
  const met = new Map(); //  id -> { page, at } from their newest quick message (lib/meet.js)
  const calls = new Map(); // id -> { at, gap }: when we last said hello, and how long until we may again
  let reachable = 0; //      since when quick messages can reach us

  const everyone = () => [...new Set([...files.keys(), ...heard.keys()])].map((id) => {
    const direct = Boolean(links.get(id)?.open);
    const file = files.get(id);
    const last = heard.get(id);
    // The shared folder lags behind, so what they told us directly counts until a newer file arrives.
    let newest = null;
    if (!last || (!direct && file?.at > last.at)) newest = file;
    else if (direct || Date.now() - last.here < LINGER) newest = last.state;
    if (!newest) return null;
    const p = { id, direct, at: (newest === file ? file : last).at, ...cleanState(newest, me) };
    if (friends.is(id)) return p;
    const picture = isPhoto(p.picture) ? '' : p.picture;
    return { ...p, picture, chat: null, ask: null, answer: null, following: null, watching: null, live: null, app: null, since: null };
  }).filter(Boolean);
  const others = () => everyone().filter((p) => friends.is(p.id));
  let profiles = []; // of everyone else with a username, whether their TV is on or not
  function people() {
    const all = new Map(everyone().map((p) => [p.id, { ...p, on: true }]));
    for (const raw of profiles) {
      const id = text(raw?.id, 40);
      if (!id || !Number.isFinite(raw.at)) continue;
      const added = Number.isFinite(raw.added) && raw.added > 0 ? raw.added : null;
      const p = { name: text(raw.name, 20) || 'Someone', added, at: raw.at };
      if (!raw.photo) p.picture = readPicture(raw.picture);
      const live = all.get(id);
      if (!live) all.set(id, { id, on: false, direct: false, following: null, watching: null, ...p });
      else if (!live.direct && p.at > live.at) all.set(id, { ...live, ...p });
    }
    return [...all.values()];
  }
  function check() {
    if (ended) return;
    const news = JSON.stringify([status, people()]);
    if (news !== told) {
      told = news;
      changed();
    }
    for (const link of [...links.values()]) {
      if (!friends.is(link.id)) drop(link); // one of us ended it
    }
  }

  const messages = createMessages({
    page,
    me: () => me,
    chat,
    others,
    isFriend: friends.is,
    send: (id, note) => send(links.get(id), { note }),
    share: () => poll(),
    message,
  });

  // ---- the direct connection ----

  function send(link, data) {
    try {
      link.dc.send(JSON.stringify(data));
      return true;
    } catch { return false; }
  }
  /** To every friend we're connected to directly. */
  function sendAll(data) {
    for (const link of links.values()) if (link.open) send(link, data);
  }
  function drop(link) {
    if (links.get(link.id) === link) links.delete(link.id);
    if (link.open && heard.get(link.id)) heard.get(link.id).here = Date.now();
    if (link.open && heard.get(link.id)?.state) { // not on purpose, so find them again
      calls.delete(link.id);
      setTimeout(() => hello(link.id), 1000);
    }
    link.open = false;
    setTimeout(() => link.pc.close(), 300); // lets a goodbye get through
    check();
  }
  function newLink(peer, n) {
    const old = links.get(peer.id);
    if (old) drop(old);
    const pc = new RTCPeerConnection({ iceServers: HELPERS });
    const link = {
      id: peer.id, page: peer.page, n, pc, dc: null,
      open: false, opened: 0, local: null, remote: null, since: Date.now(),
    };
    links.set(peer.id, link);
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && link.open) drop(link); };
    return link;
  }
  function wire(link, dc) {
    link.dc = dc;
    dc.onopen = () => {
      link.open = true;
      link.opened = Date.now();
      calls.delete(link.id);
      link.local = null;
      send(link, { state: state(), at: Date.now() });
      send(link, { profile: profile() }); // on its own, because an older version skips big messages
      messages.catchUp(link.id);
      check();
    };
    dc.onclose = () => drop(link);
    dc.onmessage = (e) => {
      if (typeof e.data !== 'string' || e.data.length > Math.max(MAX_PHOTO, MAX_PROFILE) + 5000) return;
      let data;
      try { data = JSON.parse(e.data); } catch { return; }
      if (data && 'state' in data && Number.isFinite(data.at)) {
        heard.set(link.id, { at: data.at, here: Date.now(), state: data.state });
        check();
      }
      if (data?.note) messages.receive(link.id, data.note);
      if (data?.profile && friends.is(link.id)) heardProfile(link.id, data.profile);
      if (data?.live && friends.is(link.id)) heardLive(link.id, data.live);
      if (data?.room && friends.is(link.id)) heardRoom(link.id, data.room);
      if (data?.beat && friends.is(link.id)) heardBeat(link.id, data.beat);
    };
  }
  /** Our side of the connection as one piece of text, with every address we can be reached at. */
  async function describe(link, description) {
    const { pc } = link;
    await pc.setLocalDescription(description);
    const found = (ms) => new Promise((done) => {
      const see = () => { if (pc.iceGatheringState === 'complete') done(); };
      pc.addEventListener('icegatheringstatechange', see);
      setTimeout(done, ms);
      see();
    });
    await found(1200); // the useful addresses come first, and a slow one shouldn't keep a friend waiting
    if (links.get(link.id) !== link) return;
    introduce(link);
    await found(4000); // the shared folder is slow anyway, so that gets all of them
    link.local = { type: pc.localDescription.type, sdp: pc.localDescription.sdp, n: link.n };
    poll();
  }
  async function accept(link, { type, sdp }) {
    link.remote = sdp;
    await link.pc.setRemoteDescription({ type, sdp });
  }
  /**
   * One side knows the other's addresses long before it's the other way around, and browsers stop
   * knocking after some seconds. A home router only lets the other in while we knock, so keep at it.
   */
  function knock(link) {
    for (const line of link.remote.split(/\r?\n/)) {
      if (line.startsWith('a=candidate:')) link.pc.addIceCandidate({ candidate: line.slice(2), sdpMLineIndex: 0 }).catch(() => {});
    }
  }
  async function connect(peer) {
    let link = links.get(peer.id);
    if (!friends.is(peer.id) || link?.open || !peer.page || peer.at <= heard.get(peer.id)?.at) return;
    if (typeof RTCPeerConnection === 'undefined') return;
    if (link && link.page !== peer.page) { // they opened the TV again
      drop(link);
      link = null;
    }
    const theirs = peer.links?.[page];
    if (me < peer.id) { // one of the two makes the offer: the one whose id comes first
      if (!link || Date.now() - link.since > GIVE_UP) {
        link = newLink(peer, Date.now());
        wire(link, link.pc.createDataChannel('tv'));
        await describe(link, await link.pc.createOffer());
      } else if (theirs?.type === 'answer' && theirs.n === link.n && !link.remote) {
        await accept(link, theirs);
      } else if (link.remote) knock(link);
    } else if (theirs?.type === 'offer' && theirs.n > (answered.get(peer.id) ?? 0)) {
      answered.set(peer.id, theirs.n);
      link = newLink(peer, theirs.n);
      link.pc.ondatachannel = (e) => wire(link, e.channel);
      await accept(link, theirs);
      await describe(link, await link.pc.createAnswer());
    } else if (link?.remote) knock(link);
  }
  /** It didn't work out, so the next try starts from nothing. */
  function giveUp(id) {
    const link = links.get(id);
    if (link && !link.open) drop(link);
  }

  // ---- finding each other quickly (lib/meet.js) ----

  const quick = (id, more = {}) => post('/api/meet', { page, to: id, data: { page, at: Date.now(), ...more } }).catch(() => {});
  /** Our half of the connection, for this visit of theirs. */
  function introduce(link) {
    const { type, sdp } = link.pc.localDescription ?? {};
    if (!sdp || link.open) return;
    const lines = sdp.split(/(?<=\n)/);
    const useful = lines.filter((line) => !/^a=candidate:.* tcptype /.test(line)).join(''); // messages there are short
    quick(link.id, { for: link.page, link: { type, sdp: useful, n: link.n } });
  }
  /** "I'm here." Whoever makes the offer then does. Less and less often, for a friend who doesn't answer. */
  function hello(id) {
    if (ended || !state() || !reachable || !friends.is(id) || links.get(id)?.open) return;
    const last = calls.get(id);
    if (last && Date.now() - last.at < last.gap) return;
    calls.set(id, { at: Date.now(), gap: last ? Math.min(last.gap * 2, 15 * 60e3) : 20e3 });
    quick(id, { ask: true });
  }
  /** Their half of the connection, if it's one for this visit of ours. */
  function usableLink({ for: forPage, link }) {
    if (forPage !== page || !link || !['offer', 'answer'].includes(link.type)) return null;
    if (typeof link.sdp !== 'string' || link.sdp.length >= 20000 || !Number.isFinite(link.n)) return null;
    return { type: link.type, sdp: link.sdp, n: link.n };
  }
  /** A quick message from a friend's TV. It comes from another PC, so nothing in it is taken for granted. */
  async function meet({ from, data } = {}) {
    if (!from) return void poll(); // we can be reached from now on
    if (status !== 'on' || !state() || !friends.is(from)) return;
    const { at, ask } = data ?? {};
    const theirPage = text(data?.page, 60);
    if (!theirPage || !Number.isFinite(at) || at <= met.get(from)?.at) return;
    met.set(from, { page: theirPage, at });
    let link = links.get(from);
    if (link?.open && (link.page !== theirPage || (ask && Date.now() - link.opened > 10e3))) { // they lost us
      heard.delete(from);
      drop(link);
      link = null;
    }
    if (link?.open) return;
    const usable = usableLink(data);
    if (link?.page === theirPage && link.pc.localDescription) {
      const missed = usable ? usable.type === 'offer' && usable.n === link.n : me < from && !link.remote;
      if (missed) return introduce(link);
    }
    if (!usable && ask === true && me > from) quick(from); // they make the offer, and now know we're here
    await connect({ id: from, page: theirPage, at, links: usable ? { [page]: usable } : {} }).catch(() => giveUp(from));
  }

  // ---- the shared folder ----

  /** Says goodbye, unless we only go to another app. */
  function stop() {
    if (status === 'off') return;
    status = 'off';
    const goodbye = new Blob([JSON.stringify({ page, state: null })], { type: 'application/json' });
    navigator.sendBeacon('/api/together', goodbye);
    for (const link of [...links.values()]) {
      if (link.open && !moving && !gone) send(link, { state: null, at: Date.now() });
      drop(link);
    }
    files.clear();
    heard.clear();
    profiles = [];
    messages.stop();
    check();
  }
  async function poll() {
    if (polling || ended) return;
    const mine = state();
    if (!mine) return stop();
    polling = true;
    try {
      messages.tidy();
      const offers = Object.fromEntries([...links.values()].filter((link) => link.local).map((link) => [link.page, link.local]));
      const news = { ...mine, profile: profile(), page, links: offers, notes: messages.waiting };
      const answer = await post('/api/together', { page, state: news }).then((res) => res.json());
      if (state() && !ended) hearFolder(answer, mine);
    } catch { /* our own server is restarting: try again in a moment */ } finally { polling = false; }
  }
  /** What the folder says about us and the others. `mine` is our state from when we asked. */
  function hearFolder(answer, mine) {
    status = answer.status;
    me = answer.id ?? me;
    if (Array.isArray(answer.people)) profiles = answer.people;
    if (state()?.name === mine.name) { // not if it was changed while we asked
      if (answer.rename) rename(answer.rename);
      else if (answer.name && answer.name !== mine.name) named(answer.name);
    }
    files.clear();
    for (const peer of answer.peers ?? []) {
      files.set(peer.id, peer);
      if (peer.profile && friends.is(peer.id)) heardProfile(peer.id, peer.profile);
      const seen = met.get(peer.id);
      if (seen && seen.page !== peer.page && peer.at < seen.at) continue; // from before they opened the TV again
      connect(peer).catch(() => giveUp(peer.id));
    }
    check();
    if (answer.meet && answer.meet !== reachable) {
      reachable = answer.meet;
      calls.clear();
      for (const id of friends.ids()) hello(id);
    }
    if (!answer.meet) reachable = 0;
    for (const id of files.keys()) hello(id); // they're on, but not connected
    for (const peer of files.values()) {
      if (Array.isArray(peer.notes)) for (const note of peer.notes.slice(-30)) messages.receive(peer.id, note);
    }
  }

  function leave() {
    leaving();
    stop();
    ended = true; // one more word after the goodbye, and the next page has to wait its turn
  }
  const comeAlive = () => { ended = false; }; // the browser kept the page, and shows it again
  const timer = setInterval(poll, POLL);
  addEventListener('pagehide', leave);
  addEventListener('pageshow', comeAlive);

  return {
    get me() { return me; },
    get status() { return status; },
    others,
    everyone,
    people,
    meet,
    /** Call when this TV's state changed. */
    tell() {
      const mine = state();
      if (mine) sendAll({ state: mine, at: Date.now() });
      check();
      poll();
    },
    tellLive(id, data) {
      const link = links.get(id);
      return Boolean(link?.open) && friends.is(id) && send(link, { live: data });
    },
    /** Call when this TV's profile changed. */
    tellProfile() {
      if (state()) sendAll({ profile: profile() });
      poll();
    },
    /** For room.js: to the friends who are on. The others get it from the shared folder. */
    tellRoom(message) { sendAll({ room: message }); },
    /** For sync.js: straight to one friend, or not at all. Late would be useless. */
    beat(id, beat) {
      const link = links.get(id);
      if (link?.open) send(link, { beat });
    },
    /** Another app on this page goes on from here (kept-chat.js). */
    end() {
      clearInterval(timer);
      removeEventListener('pagehide', leave);
      removeEventListener('pageshow', comeAlive);
      gone = true;
      leave();
    },
    say: messages.say,
    unsay: messages.unsay,
  };
}

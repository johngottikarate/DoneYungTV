// Watching together: who else is on, what they watch, and a chat.
//
// The TVs find each other through small files in our shared folder (lib/together.js), which can take
// a minute. Between friends lib/meet.js does the same in a second. Those files carry a WebRTC offer and answer, and with that the two browsers connect
// directly. From then on everything goes straight from one PC to the other. If a home network
// doesn't allow that, messages keep going through the shared folder: slower, but they arrive.

import { MAX_PHOTO, isPhoto, readPicture } from './pictures.js';
import { MAX_PROFILE } from './profiles.js';

const HELPERS = [{ urls: 'stun:stun.l.google.com:19302' }]; // only tells a PC its own internet address
const POLL = 3000;
const GIVE_UP = 4 * 60e3; // the shared folder is slow, so give an offer time to be answered
const LINGER = 90e3; //      a dropped connection may be a hiccup, so don't call them gone right away
const KEEP = 10 * 60e3; //   how long a message waits in the shared folder
export const MAX_TEXT = 300;

const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
/** Only what we expect, in the sizes we expect. This comes from another PC. */
function cleanState(s, me) {
  const w = s?.watching;
  const forMe = (o) => (o && typeof o === 'object' && Object.hasOwn(o, me) && Number.isFinite(o[me]?.at) ? o[me] : null);
  const [ask, answer] = [forMe(s?.asks), forMe(s?.answers)];
  return {
    name: text(s?.name, 20) || 'Someone',
    picture: readPicture(s?.picture),
    added: s?.friends && Object.hasOwn(s.friends, me) && Number.isFinite(s.friends[me]) && s.friends[me] > 0 ? s.friends[me] : null, // when they added us as a friend
    live: text(s?.live, 40) || null, // the stream they are sending (golive.js)
    chat: text(s?.chat, 60) || null, // these three are for chat.js
    ask: ask && ['invite', 'join'].includes(ask.what) ? { what: ask.what, at: ask.at } : null,
    answer: answer && { at: answer.at, yes: answer.yes === true },
    following: text(s?.following, 40) || null,
    watching: w && Number.isFinite(w.channel) && Number.isFinite(w.start)
      ? { channel: w.channel, start: w.start, live: Boolean(w.live), episode: text(w.episode, 80), station: text(w.station, 60), show: text(w.show, 100), title: text(w.title, 100) }
      : null,
  };
}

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
 */
export function createTogether({ state, friends, chat, changed, message, rename = () => {}, named = () => {}, profile = () => null, heardProfile = () => {}, heardLive = () => {}, heardBeat = () => {} }) {
  const page = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`; // this visit to the page
  let me = null; //          this PC's id
  let status = 'off'; //     off, busy (another window has it), no-folder, or on
  let polling = false;
  let told = '';
  const files = new Map(); // id -> what the shared folder says about them
  const links = new Map(); // id -> our direct connection, or the attempt at one
  const heard = new Map(); // id -> { at, state } they last told us directly; state is null when they said goodbye
  const answered = new Map(); // id -> the newest offer we answered
  const met = new Map(); //  id -> { page, at } from their newest quick message (lib/meet.js)
  const calls = new Map(); // id -> { at, gap }: when we last said hello, and how long until we may again
  let reachable = 0; //      since when quick messages can reach us
  const waiting = []; //     messages for whoever is not connected directly
  const got = new Set(); //  ids of messages we have shown

  const everyone = () => [...new Set([...files.keys(), ...heard.keys()])].map((id) => {
    const direct = Boolean(links.get(id)?.open);
    const file = files.get(id);
    const last = heard.get(id);
    // The shared folder lags behind, so what they told us directly counts until a newer file arrives.
    const newest = !last || (!direct && file?.at > last.at) ? file : direct || Date.now() - last.here < LINGER ? last.state : null;
    if (!newest) return null;
    const p = { id, direct, at: (newest === file ? file : last).at, ...cleanState(newest, me) };
    return friends.is(id) ? p : { ...p, picture: isPhoto(p.picture) ? '' : p.picture, chat: null, ask: null, answer: null, following: null, watching: null, live: null };
  }).filter(Boolean);
  const others = () => everyone().filter((p) => friends.is(p.id));
  let profiles = []; // of everyone else with a username, whether their TV is on or not
  function people() {
    const all = new Map(everyone().map((p) => [p.id, { ...p, on: true }]));
    for (const raw of profiles) {
      const id = text(raw?.id, 40);
      if (!id || !Number.isFinite(raw.at)) continue;
      const added = Number.isFinite(raw.added) && raw.added > 0 ? raw.added : null;
      const p = { name: text(raw.name, 20) || 'Someone', added, at: raw.at, ...(raw.photo ? {} : { picture: readPicture(raw.picture) }) };
      const live = all.get(id);
      if (!live) all.set(id, { id, on: false, direct: false, following: null, watching: null, ...p });
      else if (!live.direct && p.at > live.at) all.set(id, { ...live, ...p });
    }
    return [...all.values()];
  }
  function check() {
    const text = JSON.stringify([status, people()]);
    if (text !== told) { told = text; changed(); }
    for (const link of [...links.values()]) if (!friends.is(link.id)) drop(link); // one of us ended it
  }

  // ---- the direct connection ----

  const send = (link, data) => { try { link.dc.send(JSON.stringify(data)); return true; } catch { return false; } };
  function receive(from, note) {
    const id = text(note?.id, 60);
    if (!friends.is(from) || (Array.isArray(note?.to) && !note.to.includes(me))) return;
    if (!id || got.has(id) || !text(note.text, MAX_TEXT).trim()) return;
    if (note.chat && note.chat !== chat().id) return; // from a chat we left, or aren't in yet
    got.add(id);
    message({ from, name: others().find((p) => p.id === from)?.name ?? 'Someone', text: text(note.text, MAX_TEXT), at: Number.isFinite(note.at) ? note.at : 0 });
  }
  function drop(link) {
    if (links.get(link.id) === link) links.delete(link.id);
    if (link.open && heard.get(link.id)) heard.get(link.id).here = Date.now();
    if (link.open && heard.get(link.id)?.state) { calls.delete(link.id); setTimeout(() => hello(link.id), 1000); } // not on purpose, so find them again
    link.open = false;
    setTimeout(() => link.pc.close(), 300); // lets a goodbye get through
    check();
  }
  function newLink(peer, n) {
    const old = links.get(peer.id);
    if (old) drop(old);
    const pc = new RTCPeerConnection({ iceServers: HELPERS });
    const link = { id: peer.id, page: peer.page, n, pc, dc: null, open: false, opened: 0, local: null, remote: null, since: Date.now() };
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
      for (const note of waiting) if (note.to.includes(link.id)) send(link, { note });
      check();
    };
    dc.onclose = () => drop(link);
    dc.onmessage = (e) => {
      if (typeof e.data !== 'string' || e.data.length > Math.max(MAX_PHOTO, MAX_PROFILE) + 5000) return;
      let data;
      try { data = JSON.parse(e.data); } catch { return; }
      if (data && 'state' in data && Number.isFinite(data.at)) { heard.set(link.id, { at: data.at, here: Date.now(), state: data.state }); check(); }
      if (data?.note) receive(link.id, data.note);
      if (data?.profile && friends.is(link.id)) heardProfile(link.id, data.profile);
      if (data?.live && friends.is(link.id)) heardLive(link.id, data.live);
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
    if (!friends.is(peer.id) || link?.open || !peer.page || peer.at <= heard.get(peer.id)?.at || typeof RTCPeerConnection === 'undefined') return;
    if (link && link.page !== peer.page) { drop(link); link = null; } // they opened the TV again
    const theirs = peer.links?.[page];
    if (me < peer.id) { // one of the two makes the offer: the one whose id comes first
      if (!link || Date.now() - link.since > GIVE_UP) {
        link = newLink(peer, Date.now());
        wire(link, link.pc.createDataChannel('tv'));
        await describe(link, await link.pc.createOffer());
      } else if (theirs?.type === 'answer' && theirs.n === link.n && !link.remote) await accept(link, theirs);
      else if (link.remote) knock(link);
    } else if (theirs?.type === 'offer' && theirs.n > (answered.get(peer.id) ?? 0)) {
      answered.set(peer.id, theirs.n);
      link = newLink(peer, theirs.n);
      link.pc.ondatachannel = (e) => wire(link, e.channel);
      await accept(link, theirs);
      await describe(link, await link.pc.createAnswer());
    } else if (link?.remote) knock(link);
  }

  // ---- finding each other quickly (lib/meet.js) ----

  const quick = (id, more = {}) => fetch('/api/meet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page, to: id, data: { page, at: Date.now(), ...more } }) }).catch(() => {});
  /** Our half of the connection, for this visit of theirs. */
  function introduce(link) {
    const { type, sdp } = link.pc.localDescription ?? {};
    if (!sdp || link.open) return;
    const useful = sdp.split(/(?<=\n)/).filter((line) => !/^a=candidate:.* tcptype /.test(line)).join(''); // messages there are short
    quick(link.id, { for: link.page, link: { type, sdp: useful, n: link.n } });
  }
  /** "I'm here." Whoever makes the offer then does. Less and less often, for a friend who doesn't answer. */
  function hello(id) {
    if (!state() || !reachable || !friends.is(id) || links.get(id)?.open) return;
    const last = calls.get(id);
    if (last && Date.now() - last.at < last.gap) return;
    calls.set(id, { at: Date.now(), gap: last ? Math.min(last.gap * 2, 15 * 60e3) : 20e3 });
    quick(id, { ask: true });
  }
  /** A quick message from a friend's TV. It comes from another PC, so nothing in it is taken for granted. */
  async function meet({ from, data } = {}) {
    if (!from) return void poll(); // we can be reached from now on
    if (status !== 'on' || !state() || !friends.is(from)) return;
    const { at, ask, link: l } = data ?? {};
    const theirPage = text(data?.page, 60);
    if (!theirPage || !Number.isFinite(at) || at <= met.get(from)?.at) return;
    met.set(from, { page: theirPage, at });
    let link = links.get(from);
    if (link?.open && (link.page !== theirPage || (ask && Date.now() - link.opened > 10e3))) { heard.delete(from); drop(link); link = null; } // they lost us
    if (link?.open) return;
    const usable = data.for === page && l && ['offer', 'answer'].includes(l.type) && typeof l.sdp === 'string' && l.sdp.length < 20000 && Number.isFinite(l.n) ? { type: l.type, sdp: l.sdp, n: l.n } : null;
    const again = link?.page === theirPage && link.pc.localDescription && (usable ? usable.type === 'offer' && usable.n === link.n : me < from && !link.remote);
    if (again) return introduce(link); // they missed it
    if (!usable && ask === true && me > from) quick(from); // they make the offer, and now know we're here
    await connect({ id: from, page: theirPage, at, links: usable ? { [page]: usable } : {} }).catch(() => { const l2 = links.get(from); if (l2 && !l2.open) drop(l2); });
  }

  // ---- the shared folder ----

  const post = (body) => fetch('/api/together', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
  function stop() {
    if (status === 'off') return;
    status = 'off';
    navigator.sendBeacon('/api/together', new Blob([JSON.stringify({ page, state: null })], { type: 'application/json' }));
    for (const link of [...links.values()]) { if (link.open) send(link, { state: null, at: Date.now() }); drop(link); }
    files.clear();
    heard.clear();
    profiles = [];
    waiting.length = 0;
    check();
  }
  async function poll() {
    if (polling) return;
    const mine = state();
    if (!mine) return stop();
    polling = true;
    try {
      while (waiting.length && Date.now() - waiting[0].at > KEEP) waiting.shift();
      const offers = Object.fromEntries([...links.values()].filter((l) => l.local).map((l) => [l.page, l.local]));
      const answer = await post({ page, state: { ...mine, profile: profile(), page, links: offers, notes: waiting } });
      if (!state()) return;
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
        connect(peer).catch(() => { const link = links.get(peer.id); if (link && !link.open) drop(link); });
      }
      check();
      if (answer.meet && answer.meet !== reachable) { reachable = answer.meet; calls.clear(); for (const id of friends.ids()) hello(id); }
      if (!answer.meet) reachable = 0;
      for (const id of files.keys()) hello(id); // they're on, but not connected
      for (const peer of files.values()) if (Array.isArray(peer.notes)) for (const note of peer.notes.slice(-30)) receive(peer.id, note);
    } catch { /* our own server is restarting: try again in a moment */ } finally { polling = false; }
  }

  setInterval(poll, POLL);
  addEventListener('pagehide', stop);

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
      if (mine) for (const link of links.values()) if (link.open) send(link, { state: mine, at: Date.now() });
      check();
      poll();
    },
    tellLive: (id, data) => { const link = links.get(id); return Boolean(link?.open) && friends.is(id) && send(link, { live: data }); },
    /** Call when this TV's profile changed. */
    tellProfile() {
      if (state()) for (const link of links.values()) if (link.open) send(link, { profile: profile() });
      poll();
    },
    /** For sync.js: straight to one friend, or not at all. Late would be useless. */
    beat(id, beat) { const link = links.get(id); if (link?.open) send(link, { beat }); },
    say(words) {
      const note = { id: `${page}-${Math.random().toString(36).slice(2)}`, at: Date.now(), text: words.slice(0, MAX_TEXT), chat: chat().id, to: chat().ids };
      const missed = others().filter((p) => note.to.includes(p.id)).filter((p) => !(p.direct && send(links.get(p.id), { note })));
      if (missed.length) { waiting.push(note); if (waiting.length > 30) waiting.shift(); poll(); }
    },
  };
}

// Introduces two friends' TVs to each other in a second, where Google Drive takes a minute or more.
//
// It uses ntfy.sh, a free public message service. It only carries what the two browsers need to
// connect directly (public/together.js). After that nothing goes through it, and without it
// everything still works through the shared folder.
//
// Nobody else can read it. Each PC has a key of its own: the private half never leaves this PC, the
// public half is in our profile in the shared folder (lib/people.js). Two friends' keys together
// give a secret only those two have, and from that come the scrambling and the topic they meet on.
//
// ntfy.sh doesn't take messages from web pages, only from programs and servers, so the page asks us.
import {
  createCipheriv, createDecipheriv, createPrivateKey, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync, randomBytes,
} from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { deflateRawSync, inflateRawSync } from 'node:zlib';

const SERVICE = 'https://ntfy.sh';
const MOST = 4000; //        ntfy takes 4096 bytes, and makes a file of anything longer
const A_MINUTE = 20; //      it's free for everyone, so we stay far below what it allows (250 a day)
const A_DAY = 150;
const DAY = 24 * 3600e3;
const QUIET = 110e3; //      it says something every 45 seconds, so after this the line is dead
const AGAIN = [5e3, 15e3, 60e3, 300e3]; // wait longer each time it doesn't work
const MAX_FRIENDS = 50;

/** `friends` are { id, key }. `heard(id, data)` is called for a friend's message, and `ready()` when we can be reached. */
export function createMeet({
  keyFile, myId, heard, ready = () => {},
  service = SERVICE, fetch = globalThis.fetch, now = Date.now, waits = AGAIN,
}) {
  let mine = null;
  let friends = new Map(); // id -> { key, secret, topic }
  let line = null; //         the open connection we listen on
  let open = 0; //            when it opened, or 0
  let failed = 0;
  let retry = null;
  let sent = [];

  function keys() {
    if (mine) return mine;
    let secret;
    try { secret = createPrivateKey(readFileSync(keyFile, 'utf8')); } catch { /* first time */ }
    if (secret?.asymmetricKeyType !== 'x25519') {
      secret = generateKeyPairSync('x25519').privateKey;
      mkdirSync(dirname(keyFile), { recursive: true });
      writeFileSync(keyFile, secret.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
    }
    mine = { secret, open: createPublicKey(secret).export({ type: 'spki', format: 'der' }).toString('base64') };
    return mine;
  }
  function pair(id, key) {
    const theirs = createPublicKey({ key: Buffer.from(key, 'base64'), type: 'spki', format: 'der' });
    const shared = diffieHellman({ privateKey: keys().secret, publicKey: theirs });
    const both = Buffer.from(hkdfSync('sha256', shared, '', `meet ${[myId(), id].sort().join(' ')}`, 64));
    return { key, secret: both.subarray(0, 32), topic: `tv${both.subarray(32, 56).toString('hex')}` };
  }
  function lock({ secret }, data) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', secret, iv);
    const body = Buffer.concat([cipher.update(deflateRawSync(JSON.stringify(data))), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
  }
  function unlock({ secret }, text) {
    const all = Buffer.from(text, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', secret, all.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(all.subarray(12, 28));
    const body = Buffer.concat([decipher.update(all.subarray(28)), decipher.final()]);
    return JSON.parse(inflateRawSync(body, { maxOutputLength: 30000 }).toString());
  }

  function take(text) {
    let note;
    try { note = JSON.parse(text); } catch { return; }
    if (note.event === 'open') {
      open = now();
      failed = 0;
      ready();
    }
    if (note.event !== 'message' || typeof note.message !== 'string') return;
    const [id, friend] = [...friends].find(([, { topic }]) => topic === note.topic) ?? [];
    if (!friend) return;
    let said;
    try { said = unlock(friend, note.message); } catch { return; } // not from our friend
    if (said?.from === id) heard(id, said.data); // on this topic we also hear ourselves
  }
  function hangUp() {
    clearTimeout(retry);
    line?.abort();
    line = null;
    open = 0;
  }
  async function listen() {
    hangUp();
    const topics = [...friends.values()].map((f) => f.topic);
    if (!topics.length) return;
    const mineNow = line = new AbortController();
    let quiet;
    const alive = () => {
      clearTimeout(quiet);
      quiet = setTimeout(() => mineNow.abort(), QUIET);
      quiet.unref?.();
    };
    try {
      alive();
      const res = await fetch(`${service}/${topics.join(',')}/json`, { signal: mineNow.signal });
      if (!res.ok) throw new Error(`answered ${res.status}`);
      const decoder = new TextDecoder();
      let rest = '';
      for await (const part of res.body) {
        alive();
        rest += decoder.decode(part, { stream: true });
        const lines = rest.split('\n');
        rest = lines.pop().slice(0, 20000);
        for (const text of lines) if (text && line === mineNow) take(text);
      }
    } catch { /* gone: the shared folder still works, and we try again */ }
    clearTimeout(quiet);
    if (line !== mineNow) return;
    open = 0;
    retry = setTimeout(listen, waits[Math.min(failed++, waits.length - 1)]);
    retry.unref?.();
  }

  return {
    /** The half of our key that others may see. */
    get key() { return keys().open; },
    /** When we could be reached since, or 0. A new number means friends may have missed us before. */
    get open() { return open; },
    /** Who we can meet: only friends who also added us. None closes the line. */
    update(list) {
      const next = new Map();
      for (const { id, key } of list.slice(0, MAX_FRIENDS)) {
        const old = friends.get(id);
        try { next.set(id, old?.key === key ? old : pair(id, key)); } catch { /* not a key */ }
      }
      const same = next.size === friends.size && [...next].every(([id, f]) => friends.get(id) === f);
      friends = next;
      if (same) return;
      failed = 0;
      listen();
    },
    /** Tells one friend's TV something. False if it can't: too much, too often, or no such friend. */
    async send(id, data) {
      const friend = friends.get(id);
      if (!friend) return false;
      sent = sent.filter((at) => at > now() - DAY);
      if (sent.length >= A_DAY || sent.filter((at) => at > now() - 60e3).length >= A_MINUTE) return false;
      const body = lock(friend, { from: myId(), data });
      if (body.length > MOST) return false;
      sent.push(now());
      // Not stored there, and not passed on to phones.
      const address = `${service}/${friend.topic}?cache=no&firebase=no`;
      return fetch(address, { method: 'POST', body, signal: AbortSignal.timeout(8000) }).then((res) => res.ok, () => false);
    },
    stop() {
      friends = new Map();
      hangUp();
    },
  };
}

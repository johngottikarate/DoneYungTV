// The song the bubble of the main menu dances to. It comes from the shared Google Drive folder, or you pick one on your own
// PC. Either way a copy is kept here, so it also plays offline: see lib/song.js. We don't bring one along ourselves, because
// this project is public, and songs belong to whoever made them.

import { FINDER, study } from './beat.js';
import { save, settings } from './settings.js';

const MOST_MB = 40;
const LONGEST = 900; // seconds
const LOUD = 0.13; //   how loud every song plays at full volume, so a quiet one and a loud one come out the same
const FADE = 0.15; //   seconds

const LOW = 120; //     Hz. The bass is under this

let audio = null;
let playing = null; // { source, level, since, long, low }
let asked = 0;
let fresh = null; //   the song you just picked, so it doesn't have to be unpacked twice

/**
 * { name, length, first, finder, loud, shared, later }: what it's called, its beat in seconds and what found it, how loud it
 * is, its name in the shared folder, and how many beats later you want the dance.
 */
export const songNow = () => settings.menuSong ?? null;
const volume = () => (settings.menuMuted ? 0 : settings.menuVolume) * Math.min(3, LOUD / (songNow()?.loud || LOUD));

const decode = async (data) => {
  audio ??= new AudioContext();
  return audio.decodeAudioData(data);
};
/** Listens to the whole song in the background: { beat, loud }. */
async function listenTo(sound) {
  const channels = Array.from({ length: sound.numberOfChannels }, (_, nr) => sound.getChannelData(nr).slice());
  const worker = new Worker(new URL('./beat-worker.js', import.meta.url), { type: 'module' });
  try {
    return await new Promise((done, wrong) => {
      worker.onmessage = ({ data }) => done(data);
      worker.onerror = () => wrong(new Error('It stopped.'));
      worker.postMessage({ channels, rate: sound.sampleRate }, channels.map(({ buffer }) => buffer));
    });
  } finally { worker.terminate(); }
}

/** Uses this file from now on. Answers what went wrong, or an empty text if it's fine. */
export async function useSong(file, shared = '') {
  if (file.size > MOST_MB * 1e6) return `That file is over ${MOST_MB} MB.`;
  let sound;
  try { sound = await decode(await file.arrayBuffer()); } catch { return 'That file has no sound I can play.'; }
  if (sound.duration > LONGEST) return `That song is longer than ${LONGEST / 60} minutes.`;
  const { beat, loud } = await listenTo(sound).catch(() => ({}));
  if (!beat) return 'There\'s no beat in that one.';
  const kept = await fetch('/api/song', { method: 'POST', body: file }).catch(() => null);
  if (!kept?.ok) return 'It could not be saved.';
  settings.menuSong = { name: file.name.replace(/\.\w+$/, '').slice(0, 60), ...beat, finder: FINDER, loud, shared };
  if (timing()[settings.menuSong.name]) settings.menuSong.later = timing()[settings.menuSong.name];
  save();
  stopSong();
  fresh = sound;
  return '';
}

/** For every song you changed it for, by name. */
const timing = () => settings.menuTiming ?? {};
/** Dances this many beats later to this song. Under 0 is earlier. */
export function setLater(beats) {
  if (!songNow()) return;
  const { [songNow().name]: _, ...others } = timing();
  settings.menuTiming = beats ? { ...others, [songNow().name]: beats } : others;
  songNow().later = beats;
  save();
}
/** We got better at finding the beat since this song was picked. */
async function findAgain(sound) {
  const song = songNow();
  if (song.finder === FINDER) return;
  const { beat } = await listenTo(sound).catch(() => ({}));
  if (!beat) return;
  Object.assign(song, beat, { finder: FINDER });
  save();
}

/** The names of the songs in the shared folder. */
export const sharedSongs = () => fetch('/api/songs').then((res) => res.json()).catch(() => []);
/** Uses one of those. Answers like useSong(). */
export async function useShared(name) {
  try {
    const file = await fetch(`/api/song?shared=${encodeURIComponent(name)}`);
    if (!file.ok) return 'That song isn\'t in the shared folder any more.';
    return await useSong(new File([await file.blob()], name), name);
  } catch { return 'The shared folder doesn\'t answer.'; }
}
/** If you have no song yet, you get the first one of the shared folder. True if there is one now. */
export async function getSong() {
  if (songNow()) return true;
  for (const name of await sharedSongs()) if (songNow() || await useShared(name) === '') return true;
  return false;
}

/** Lets you pick a file on this PC. It has to be called from a key or a click. Answers like useSong(), or null if you picked none. */
export function pickSong() {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'audio/*,.ogg,.opus,.flac,.m4a' });
  return new Promise((done) => {
    input.addEventListener('change', () => done(input.files[0] ? useSong(input.files[0]) : null));
    input.addEventListener('cancel', () => done(null));
    input.click();
  });
}

/** Quiet while the window is minimized. */
const look = () => (document.hidden ? audio.suspend() : audio.resume()).catch(() => {});
/** A browser may not allow sound before the first key or click. Then the song starts there. */
function listen(on) {
  for (const event of ['pointerdown', 'keydown']) (on ? addEventListener : removeEventListener)(event, look, true);
  (on ? document.addEventListener : document.removeEventListener).call(document, 'visibilitychange', look);
}

/** Plays it around and around. False if there is none. */
export async function playSong() {
  if (playing) return true;
  const nr = ++asked;
  try {
    let sound = fresh;
    fresh = null;
    if (!sound) {
      const file = await fetch('/api/song');
      if (!file.ok || !songNow()) return false;
      sound = await decode(await file.arrayBuffer());
    }
    if (nr === asked) await findAgain(sound);
    if (nr !== asked) return Boolean(playing); // it was stopped meanwhile
    const source = audio.createBufferSource();
    const level = audio.createGain();
    Object.assign(source, { buffer: sound, loop: true });
    level.gain.value = volume();
    source.connect(level).connect(audio.destination);
    const low = audio.createAnalyser(); // it hears the song before the volume, so a quiet song dances just as well
    low.fftSize = 2048;
    source.connect(new BiquadFilterNode(audio, { type: 'lowpass', frequency: LOW })).connect(low);
    source.start();
    playing = { source, level, since: audio.currentTime, long: sound.duration, low };
    listen(true);
    look();
    return true;
  } catch { return false; }
}
export function stopSong() {
  asked++;
  if (!playing) return;
  const { source, level } = playing;
  playing = null;
  listen(false);
  level.gain.setTargetAtTime(0, audio.currentTime, FADE / 3);
  source.stop(audio.currentTime + FADE);
}
/** Someone changed the volume: see menu-volume.js. */
export function newSongVolume() { playing?.level.gain.setTargetAtTime(volume(), audio.currentTime, 0.05); }

const heard = new Float32Array(2048);
let most = 0; // the loudest bass of the last seconds
let bass = 0;
/** How much bass there is right now, from 0 to 1, next to the loudest of the last seconds. Ask it for every picture. */
export function bassNow(seconds) {
  if (!playing) return (bass = most = 0);
  playing.low.getFloatTimeDomainData(heard);
  const now = Math.sqrt(heard.reduce((sum, v) => sum + v * v, 0) / heard.length);
  most = Math.max(now, most * Math.exp(-seconds / 6), (songNow()?.loud ?? 0) * 0.25); // so a quiet part isn't blown up
  const to = Math.max(0, now / (most || 1) - 0.25) / 0.75;
  bass += (to - bass) * Math.min(1, seconds * (to > bass ? 40 : 9)); // it hits at once, and dies out
  return bass;
}

/** How many beats into the song you are, as you hear it. Null while there's no song. */
export function beatsNow() {
  if (!playing || audio.state !== 'running') return null;
  const at = audio.currentTime - (audio.outputLatency || 0) - playing.since;
  const { length, first, later = 0 } = songNow();
  return at < 0 ? 0 : ((at % playing.long) - first) / length - later;
}

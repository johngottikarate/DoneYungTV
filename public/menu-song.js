// The song the bubble of the main menu dances to. You pick it on your own PC, and it stays there: lib/song.js keeps it.
// We don't bring one along, because this project is public and songs belong to whoever made them.

import { findBeat } from './beat.js';
import { save, settings } from './settings.js';

const MOST_MB = 40;
const LONGEST = 900; // seconds
const LOUD = 0.13; //   how loud every song plays at full volume, so a quiet one and a loud one come out the same
const FADE = 0.15; //   seconds

let audio = null;
let playing = null; // { source, level, since, long }
let asked = 0;

/** { name, length, first, loud }: what it's called, its beat in seconds, and how loud it is. Null if you picked none. */
export const songNow = () => settings.menuSong ?? null;
const volume = () => (settings.menuMuted ? 0 : settings.menuVolume) * Math.min(3, LOUD / (songNow()?.loud || LOUD));

const decode = async (data) => {
  audio ??= new AudioContext();
  return audio.decodeAudioData(data);
};
/** All channels in one. */
function mixed(sound) {
  const all = new Float32Array(sound.length);
  for (let nr = 0; nr < sound.numberOfChannels; nr++) sound.getChannelData(nr).forEach((v, i) => { all[i] += v / sound.numberOfChannels; });
  return all;
}

/** Uses this file from now on. Answers what went wrong, or an empty text if it's fine. */
export async function useSong(file) {
  if (file.size > MOST_MB * 1e6) return `That file is over ${MOST_MB} MB.`;
  let sound;
  try { sound = await decode(await file.arrayBuffer()); } catch { return 'That file has no sound I can play.'; }
  if (sound.duration > LONGEST) return `That song is longer than ${LONGEST / 60} minutes.`;
  const all = mixed(sound);
  const beat = findBeat(all, sound.sampleRate);
  if (!beat) return 'There\'s no beat in that one.';
  const kept = await fetch('/api/song', { method: 'POST', body: file }).catch(() => null);
  if (!kept?.ok) return 'It could not be saved.';
  const loud = Math.sqrt(all.reduce((sum, v) => sum + v * v, 0) / all.length);
  settings.menuSong = { name: file.name.replace(/\.\w+$/, '').slice(0, 60), ...beat, loud };
  settings.menuDance = true;
  save();
  stopSong();
  return '';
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
    const file = await fetch('/api/song');
    if (!file.ok || !songNow()) return false;
    const sound = await decode(await file.arrayBuffer());
    if (nr !== asked) return Boolean(playing); // it was stopped meanwhile
    const source = audio.createBufferSource();
    const level = audio.createGain();
    Object.assign(source, { buffer: sound, loop: true });
    level.gain.value = volume();
    source.connect(level).connect(audio.destination);
    source.start();
    playing = { source, level, since: audio.currentTime, long: sound.duration };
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

/** How many beats into the song you are, as you hear it. Null while there's no song. */
export function beatsNow() {
  if (!playing || audio.state !== 'running') return null;
  const at = audio.currentTime - (audio.outputLatency || 0) - playing.since;
  const { length, first } = songNow();
  return at < 0 ? 0 : ((at % playing.long) - first) / length;
}

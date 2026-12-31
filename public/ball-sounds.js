// The sounds of the main menu: a hum in the background, one when the bubble turns, and one when you click it.
// Every look has its own three, in menu-sounds/, and in Settings you can pick the other ones. Who made them is in the
// credits there.

import { LOOKS, lookNow } from './look.js';
import { settings } from './settings.js';

/** How loud each one plays. The files differ, and measured they come out equal like this, with the hum in the background. */
const LOUD = {
  original: { hum: 0.3, turn: 1, pick: 0.5 },
  aero: { hum: 0.25, turn: 1.1, pick: 0.95 },
};
const SKIP = { 'aero turn': 0.15 }; // seconds of silence at the start of the file
const OVERLAP = 2.5; //  seconds. The hum starts again this long before its end, so you don't hear where it loops
const FADE = 0.7; //     seconds, for the hum to come and go
const PUSH = 1.5; //     radians a second. The bubble has to speed up this much for a new sound
const FASTEST = 9; //    radians a second, for the loudest one
const APART = 200; //    milliseconds between two of the same sound

let audio = null;
const files = {}; //     'aero hum' -> the sound, once it's loaded
let humming = null; //   { level, timer } while there's a hum
let turning = null; //   the last turn, so a new one can take its place
const last = {};

/** Notices every new push, also one while the bubble still turns. Returns true when there should be a sound. */
export function createPushes() {
  let low = 0;
  let peak = 0; // more than 0 while it's speeding up
  return (speed) => {
    if (peak) {
      peak = Math.max(peak, speed);
      if (speed < peak * 0.85) [low, peak] = [speed, 0];
      return false;
    }
    low = Math.min(low, speed);
    if (speed < low + PUSH) return false;
    peak = speed;
    return true;
  };
}
const pushed = createPushes();

/** Whose sounds you hear: the ones you picked, or else the ones of the look. */
export const soundsNow = () => (Object.hasOwn(LOOKS, settings.menuSounds) ? settings.menuSounds : lookNow());
const fileOf = (name) => files[`${soundsNow()} ${name}`];

/** The menu's own volume, see menu-volume.js. */
const volume = () => (settings.menuMuted ? 0 : settings.menuVolume);
/** Someone changed it, so the hum follows. */
export function newVolume() {
  if (!humming?.level) return;
  humming.level.gain.cancelScheduledValues(audio.currentTime);
  humming.level.gain.setTargetAtTime(LOUD[soundsNow()].hum * volume(), audio.currentTime, 0.05);
}

async function load(look = soundsNow()) {
  audio ??= new AudioContext();
  const get = async (name) => {
    const file = await fetch(new URL(`menu-sounds/${look}-${name}.mp3`, import.meta.url));
    files[`${look} ${name}`] ??= await audio.decodeAudioData(await file.arrayBuffer());
  };
  await Promise.all(['hum', 'turn', 'pick'].map(get));
}

/** Plays one now. Returns { source, level }, or null if it can't. */
function play(name, loud = 1) {
  const now = performance.now();
  if (!fileOf(name) || audio.state !== 'running' || volume() <= 0 || now - (last[name] ?? -Infinity) < APART) return null;
  last[name] = now;
  const source = audio.createBufferSource();
  const level = audio.createGain();
  source.buffer = fileOf(name);
  level.gain.value = LOUD[soundsNow()][name] * volume() * loud;
  source.connect(level).connect(audio.destination);
  source.start(0, SKIP[`${soundsNow()} ${name}`] ?? 0);
  return { source, level };
}

// ---- the hum ----

/** One time through the hum. It fades in and out, and the next one starts while it fades out. */
function round() {
  const { duration } = fileOf('hum');
  const source = audio.createBufferSource();
  const level = audio.createGain();
  const start = audio.currentTime;
  source.buffer = fileOf('hum');
  level.gain.setValueAtTime(0, start);
  level.gain.linearRampToValueAtTime(1, start + OVERLAP);
  level.gain.setValueAtTime(1, start + duration - OVERLAP);
  level.gain.linearRampToValueAtTime(0, start + duration);
  source.connect(level).connect(humming.level);
  source.start();
  humming.next = start + duration - OVERLAP;
}
function startHum() {
  if (!humming || humming.level || !fileOf('hum') || audio.state !== 'running') return;
  humming.level = audio.createGain();
  humming.level.gain.setValueAtTime(0, audio.currentTime);
  humming.level.gain.linearRampToValueAtTime(LOUD[soundsNow()].hum * volume(), audio.currentTime + FADE);
  humming.level.connect(audio.destination);
  round();
  humming.timer = setInterval(() => { if (audio.currentTime >= humming.next) round(); }, 200);
}

/** A browser may not allow sound before the first key or click. Then the hum starts there. */
const wake = () => audio?.resume().then(startHum).catch(() => {});
/** No hum while the window is minimized. */
const look = () => (document.hidden ? audio?.suspend() : wake());

/** Turns the hum on or off. On also gets the other two sounds ready. */
export function hum(on) {
  const listen = on ? addEventListener : removeEventListener;
  for (const event of ['pointerdown', 'keydown']) listen(event, wake, true);
  (on ? document.addEventListener : document.removeEventListener).call(document, 'visibilitychange', look);
  if (on) {
    if (humming) return;
    humming = {};
    load().then(wake).catch(() => {}); // no sounds is no reason to have no menu
    return;
  }
  const { level, timer } = humming ?? {};
  humming = null;
  clearInterval(timer);
  if (!level) return;
  level.gain.cancelScheduledValues(audio.currentTime);
  level.gain.setTargetAtTime(0, audio.currentTime, FADE / 4);
  setTimeout(() => level.disconnect(), FADE * 2000);
}

/** Call it for every picture, with how fast the bubble turns in radians a second. */
export function turn(speed) {
  if (!pushed(speed) || !audio) return;
  const before = turning;
  turning = play('turn', 0.4 + 0.6 * Math.min(1, speed / FASTEST));
  if (turning) before?.level.gain.setTargetAtTime(0, audio.currentTime, 0.06);
  else turning = before;
}

/** Lets you hear them in Settings, after you changed something there. */
export async function sample() {
  if (volume() <= 0) return;
  try {
    await load();
    await audio.resume();
    play('turn');
    setTimeout(pick, 700);
  } catch { /* no sound here: then you hear it in the menu */ }
}

/** You clicked the bubble, or picked an app. */
export function pick() {
  if (audio) play('pick');
}

// The sounds of the main menu: a hum in the background, one when the bubble turns, and one when you click it.
// Every look has its own three, in menu-sounds/, and in the menu's Settings you can pick another one for each.
// Who made them is in the credits there.

import { menuLook } from './menu-style.js';
import { settings } from './settings.js';

/** What there is to pick from. A new sound: its name here, how loud below, the file in menu-sounds/, and a credit. */
export const SOUNDS = {
  turn: { original: 'Freaky Alien', aero: 'Resonant Whoosh' },
  pick: { original: 'Low Robotic', aero: 'Gateway' },
  hum: { original: 'Force Field', aero: 'Spacecraft' },
};
/**
 * How loud each one plays. The files differ, and measured they come out about equal like this, with the hum in the background.
 * The hum of aero is nearly all deep bass, which most speakers hardly play, so it has to be higher.
 */
const LOUD = {
  original: { hum: 0.3, turn: 1, pick: 0.5 },
  aero: { hum: 0.5, turn: 1.1, pick: 0.95 },
};
const SKIP = { 'aero-turn': 0.15 }; // seconds of silence at the start of the file
const OVERLAP = 2.5; //  seconds. The hum starts again this long before its end, so you don't hear where it loops
const FADE = 0.7; //     seconds, for the hum to come and go
const PUSH = 1.5; //     radians a second. The bubble has to speed up this much for a new sound
const FASTEST = 9; //    radians a second, for the loudest one
const APART = 200; //    milliseconds between two of the same sound

let audio = null;
const files = {}; //     'aero-hum' -> the sound, once it's loaded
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

/** Which one you hear: the one you picked, or else the one of the look. */
export function soundNow(name) {
  const picked = settings.menuSounds?.[name];
  return Object.hasOwn(SOUNDS[name], picked ?? '') ? picked : menuLook();
}
const keyOf = (name) => `${soundNow(name)}-${name}`;
const fileOf = (name) => files[keyOf(name)];
const loudOf = (name) => LOUD[soundNow(name)][name];

/** The menu's own volume, see menu-volume.js. */
const volume = () => (settings.menuMuted ? 0 : settings.menuVolume);
/** Someone changed it, so the hum follows. */
export function newVolume() {
  if (!humming?.level) return;
  humming.level.gain.cancelScheduledValues(audio.currentTime);
  humming.level.gain.setTargetAtTime(loudOf('hum') * volume(), audio.currentTime, 0.05);
}

async function load() {
  audio ??= new AudioContext();
  await Promise.all(Object.keys(SOUNDS).map(async (name) => {
    const key = keyOf(name);
    if (files[key]) return;
    const file = await fetch(new URL(`menu-sounds/${key}.mp3`, import.meta.url));
    files[key] = await audio.decodeAudioData(await file.arrayBuffer());
  }));
}

/** Plays one now. Returns { source, level }, or null if it can't. */
function play(name, loud = 1) {
  const now = performance.now();
  if (!fileOf(name) || audio.state !== 'running' || volume() <= 0 || now - (last[name] ?? -Infinity) < APART) return null;
  last[name] = now;
  const source = audio.createBufferSource();
  const level = audio.createGain();
  source.buffer = fileOf(name);
  level.gain.value = loudOf(name) * volume() * loud;
  source.connect(level).connect(audio.destination);
  source.start(0, SKIP[keyOf(name)] ?? 0);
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
  humming.key = keyOf('hum');
  humming.level = audio.createGain();
  humming.level.gain.setValueAtTime(0, audio.currentTime);
  humming.level.gain.linearRampToValueAtTime(loudOf('hum') * volume(), audio.currentTime + FADE);
  humming.level.connect(audio.destination);
  round();
  humming.timer = setInterval(() => { if (audio.currentTime >= humming.next) round(); }, 200);
}

/** A browser may not allow sound before the first key or click. Then the hum starts there. */
const wake = () => audio?.resume().then(startHum).catch(() => {});
/** No hum while the window is minimized. */
const look = () => (document.hidden ? audio?.suspend() : wake());

function endHum() {
  const { level, timer } = humming ?? {};
  humming = null;
  clearInterval(timer);
  if (!level) return;
  level.gain.cancelScheduledValues(audio.currentTime);
  level.gain.setTargetAtTime(0, audio.currentTime, FADE / 4);
  setTimeout(() => level.disconnect(), FADE * 2000);
}

/** Turns the hum on or off. On also gets the other two sounds ready. */
export function hum(on) {
  const listen = on ? addEventListener : removeEventListener;
  for (const event of ['pointerdown', 'keydown']) listen(event, wake, true);
  (on ? document.addEventListener : document.removeEventListener).call(document, 'visibilitychange', look);
  if (!on) return endHum();
  humming ??= {};
  load().then(wake).catch(() => {}); // no sounds is no reason to have no menu
}

/** A song plays, so the hum makes room for it. The other two sounds stay. */
export function makeRoom(yes) {
  if (yes) return endHum();
  humming ??= {};
  load().then(wake).catch(() => {});
}

/** Another look, or you picked another sound. The hum changes right away. */
export async function newSounds() {
  if (humming?.key === keyOf('hum')) return load().catch(() => {});
  if (humming) {
    endHum();
    humming = {};
  }
  return load().then(wake).catch(() => {});
}

/** Call it for every picture, with how fast the bubble turns in radians a second. */
export function turn(speed) {
  if (!pushed(speed) || !audio) return;
  const before = turning;
  turning = play('turn', 0.4 + 0.6 * Math.min(1, speed / FASTEST));
  if (turning) before?.level.gain.setTargetAtTime(0, audio.currentTime, 0.06);
  else turning = before;
}

/** Lets you hear one in Settings. */
export const hear = (name) => { if (audio && name !== 'hum') play(name); };

/** You clicked the bubble, or picked an app. */
export function pick() {
  if (audio) play('pick');
}

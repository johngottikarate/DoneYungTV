// The channels, and what else the server tells us along with them.

import { demoStations } from './demo.js';
import { post } from './post.js';

const OFFLINE = { number: 100, name: 'Offline Mode', callsign: 'OFFLN', category: 'variety', episodes: [] };

export let stations = []; // every channel: the lineup, and friends who are live
export let lineup = [];
export let demo = false;
export let cloud = {}; //    { drive, found, videos, reading } for the folder we share in Google Drive
export let update = null; // the newest change that's waiting for a restart
export let internet = { mode: 'online', chosen: false }; // chosen = offline mode was picked in Settings

let lastAnswer = '';

/** Asks the server for the newest. Gives { switched } if something changed: switched is between online and offline. */
export async function readLineup() {
  let answer = '{"stations":[]}'; // with no server (GitHub Pages, say) the demo still runs
  try {
    const res = await fetch('/api/lineup');
    if (res.ok) answer = await res.text();
    else if (lastAnswer) return null;
  } catch {
    if (lastAnswer) return null;
  }
  if (answer === lastAnswer) return null;
  lastAnswer = answer;

  const news = JSON.parse(answer);
  const { mode = 'online', chosen = false } = news;
  const switched = mode !== internet.mode;
  internet = { mode, chosen };
  cloud = news.cloud ?? {};
  update = news.update ?? null;
  demo = !news.stations.some((s) => s.episodes.length);
  lineup = demo ? demoStations : news.stations;
  if (demo && mode === 'offline') lineup = [OFFLINE];
  return { switched };
}

let looked = false;
/**
 * For the main menu, which has no channels: is there internet, and an update? The server finds the shared folder too while
 * it looks. True if the internet went or came back since the last time.
 */
export async function readInternet() {
  try {
    const { update: waiting = null, ...news } = await (await post('/api/internet', {})).json();
    const switched = looked && news.mode !== internet.mode;
    [internet, update, looked] = [news, waiting, true];
    return switched;
  } catch { return false; } // it stays as it was
}

/** Puts the channels of whoever is live after the others. True if that changed something. */
export function addStreams(streams) {
  const next = [...lineup, ...streams];
  if (next.length === stations.length && next.every((s, i) => s === stations[i])) return false;
  stations = next;
  return true;
}

/** Offline mode, picked in Settings. You see it right away, and the server still has to hear about it. */
export function chooseOffline(chosen) { internet = { ...internet, chosen }; }

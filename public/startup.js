// The connection to the server, and the screen it fills in while the TV starts.
// The checks themselves are in lib/startup.js. This file only shows them.

import { esc } from './html.js';
import { comeBack } from './menu-way.js';
import { post } from './post.js';

const WORDS = { wait: '', busy: 'Checking', ok: 'OK', warn: 'Check', skip: 'Skipped' };
export const STREAM = { busy: 'Checking', on: 'Online', off: 'Offline', unsure: 'No answer yet' };

/**
 * Calls on.startup(state) for every change during startup, and on.lineup() when the internet
 * comes or goes. With no server at all (GitHub Pages, say) it calls on.missing().
 */
export function connect(on) {
  const events = new EventSource('/api/events');
  let build = null;
  events.addEventListener('hello', (e) => {
    const hello = JSON.parse(e.data);
    if (build && build !== hello.build) return comeBack(); // the server was updated
    build = hello.build;
    on.version?.(hello);
    on.startup(hello.startup);
  });
  events.addEventListener('startup', (e) => on.startup(JSON.parse(e.data)));
  events.addEventListener('lineup', () => on.lineup());
  events.addEventListener('meet', (e) => on.meet?.(JSON.parse(e.data)));
  events.addEventListener('error', () => {
    if (build) return; // it reconnects by itself
    events.close();
    on.missing();
  });
}

/** Tells the server to do something. It doesn't matter here if that fails. */
export const order = (path, data) => post(path, data).catch(() => {});

export function startupScreen({ steps, done, mode }, version = '') {
  const finished = steps.filter((s) => ['ok', 'warn', 'skip'].includes(s.state)).length;
  const streams = steps.find((s) => s.id === 'streams')?.items ?? [];
  const busy = steps.find((s) => s.state === 'busy');
  const title = done ? (mode === 'offline' ? 'Offline mode' : 'Ready') : 'Searching for satellite signal...';
  const checks = steps.map(({ state, label, text }) =>
    `<li class="${state}"><i></i><span>${esc(label)}</span><em>${esc(text || WORDS[state])}</em></li>`);
  const live = streams.map(({ state, name }) => `<div class="${state}"><i></i><span>${esc(name)}</span><em>${STREAM[state]}</em></div>`);
  const none = `<p>${mode === 'offline' ? 'Not checked in offline mode.' : 'Waiting for the internet check.'}</p>`;
  return `
    <header><b>${title}</b><span>${done ? '' : esc(busy?.label ?? '')}</span></header>
    <ol>${checks.join('')}</ol>
    <div class="streams"><b>Live streams</b>${live.join('') || none}</div>
    <div class="meter"><i style="width:${steps.length ? (finished / steps.length) * 100 : 0}%"></i></div>
    <footer>${done ? '' : 'Press any key to skip to the guide'}</footer>
    <small>${version ? `v${esc(version)}` : ''}</small>`;
}

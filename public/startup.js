// The connection to the server, and the screen it fills in while the TV starts.
// The checks themselves are in lib/startup.js. This file only shows them.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const WORDS = { wait: '', busy: 'Checking', ok: 'OK', warn: 'Check', skip: 'Skipped' };
const STREAM = { busy: 'Checking', on: 'Online', off: 'Offline' };

/**
 * Calls on.startup(state) for every change during startup, and on.lineup() when the internet
 * comes or goes. With no server at all (GitHub Pages, say) it calls on.missing().
 */
export function connect(on) {
  const events = new EventSource('/api/events');
  let build = null;
  events.addEventListener('hello', (e) => {
    const hello = JSON.parse(e.data);
    if (build && build !== hello.build) return location.reload(); // the server was updated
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

export const order = (path, data = {}) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).catch(() => {});

export function startupScreen({ steps, done, mode }, version = '') {
  const finished = steps.filter((s) => ['ok', 'warn', 'skip'].includes(s.state)).length;
  const streams = steps.find((s) => s.id === 'streams')?.items ?? [];
  const busy = steps.find((s) => s.state === 'busy');
  const title = done ? (mode === 'offline' ? 'Offline mode' : 'Ready') : 'Searching for satellite signal...';
  return `
    <header><b>${title}</b><span>${done ? '' : esc(busy?.label ?? '')}</span></header>
    <ol>${steps.map((s) => `<li class="${s.state}"><i></i><span>${esc(s.label)}</span><em>${esc(s.text || WORDS[s.state])}</em></li>`).join('')}</ol>
    <div class="streams"><b>Live streams</b>${streams.length
      ? streams.map((s) => `<div class="${s.state}"><i></i><span>${esc(s.name)}</span><em>${STREAM[s.state]}</em></div>`).join('')
      : `<p>${mode === 'offline' ? 'Not checked in offline mode.' : 'Waiting for the internet check.'}</p>`}</div>
    <div class="meter"><i style="width:${steps.length ? (finished / steps.length) * 100 : 0}%"></i></div>
    <footer>${done ? '' : 'Press any key to skip to the guide'}</footer>
    <small>${version ? `v${esc(version)}` : ''}</small>`;
}

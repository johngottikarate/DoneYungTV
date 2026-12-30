// Runs before the app. If the browser forgot what we saved, the TV gives it back. From then on the
// TV gets a copy of every change. See lib/saved.js.

const ask = (data) => fetch('/api/saved', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
const mine = () => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('oldschool-tv')).sort().map((k) => [k, localStorage.getItem(k)]));

try {
  const { saved } = await (await ask({})).json();
  if (saved && localStorage.getItem('oldschool-tv') === null) for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v);
  let sent = saved ? JSON.stringify(mine()) : '{}';
  // Only after a good answer, so a window that knows nothing never replaces the copy.
  const keep = (send) => {
    const data = mine();
    const now = JSON.stringify(data);
    if (now === sent || now === '{}') return;
    sent = now;
    send({ keep: data });
  };
  setInterval(() => keep((data) => ask(data).catch(() => { sent = ''; })), 1500);
  addEventListener('pagehide', () => keep((data) => navigator.sendBeacon('/api/saved', new Blob([JSON.stringify(data)], { type: 'application/json' }))));
} catch { /* no storage, or no answer: the TV works, it just may not remember */ }

await import('./app.js');

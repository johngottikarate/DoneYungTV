// Runs before the app. If the browser forgot what we saved, the TV gives it back. From then on the
// TV gets a copy of every change. See lib/saved.js.

const inJson = (data) => new Blob([JSON.stringify(data)], { type: 'application/json' });
const ask = (data) => fetch('/api/saved', { method: 'POST', body: inJson(data) });
function mine() {
  const keys = Object.keys(localStorage).filter((key) => key.startsWith('oldschool-tv')).sort();
  return Object.fromEntries(keys.map((key) => [key, localStorage.getItem(key)]));
}

try {
  const { saved } = await (await ask({})).json();
  if (saved && localStorage.getItem('oldschool-tv') === null) {
    for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, value);
  }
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
  addEventListener('pagehide', () => keep((data) => navigator.sendBeacon('/api/saved', inJson(data))));
} catch { /* no storage, or no answer: the TV works, it just may not remember */ }

// The main menu comes first. Only after an update you're back in the app you were in.
// Settings on the ball can ask for the menu with a panel open: customize or dance.
const [{ APPS }, { NAME }, { comingBack }, { itFailed, menuWorks, tvWorks }] = await Promise.all(
  [import('./menu-apps.js'), import('./brand.js'), import('./menu-way.js'), import('./works.js')],
);
document.title = NAME; // also the name of the window
const back = comingBack();
const app = APPS.find(({ id }) => id === back);
const menu = document.getElementById('menu');
try {
  if (app) {
    menu.remove();
    await app.open();
    if (app.id === 'tv') tvWorks(); else menuWorks(); // only the TV itself makes this a version to go back to
  } else {
    const { openMenu } = await import('./menu.js');
    await openMenu(menu, { panel: back });
    menuWorks();
  }
} catch (err) {
  itFailed();
  throw err;
}

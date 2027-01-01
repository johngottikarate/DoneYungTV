// For when a new version shows nothing at all. start.js then puts the one before it back, and this loads the page
// again. It has to work when everything else doesn't, so it's an old-style script that needs no other file.

window.waitForOther = () => {
  let build = null;
  window.waitForOther = () => {};
  const events = new EventSource('/api/events?menu');
  events.addEventListener('hello', (e) => {
    const now = JSON.parse(e.data).build;
    if (build && build !== now && !window.tvWorks) location.reload();
    build = now;
  });
};
setTimeout(() => { if (!window.tvWorks) window.waitForOther(); }, 10000);

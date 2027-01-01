// Tells the server that this version works, or that it doesn't. If it hears nothing for a minute, or something
// failed, start.js puts back the last version that did work. See "The safety net" in HANDOFF.md.

const tell = (path) => fetch(path, {
  method: 'POST', body: new Blob(['{}'], { type: 'application/json' }),
}).catch(() => {});

/** The main menu is there. */
export function menuWorks() {
  window.tvWorks = true; // for safety-net.js
  tell('/api/how/menu');
}
/** The TV itself is there. Now this is a version to go back to. */
export function tvWorks() {
  window.tvWorks = true;
  tell('/api/how/tv');
}
/** Something didn't open at all. */
export function itFailed() {
  window.tvWorks = false;
  window.waitForOther();
  tell('/api/how/failed');
}

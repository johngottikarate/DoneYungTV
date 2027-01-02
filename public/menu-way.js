// The way between the main menu and an app. Going back loads the page again: then nothing of the app keeps running,
// and the menu is the first thing there is. After an update the page loads again too, and then you stay where you were.

const KEY = 'oldschool-tv-open'; // only for this window, until the page has loaded again

/**
 * The server stops when nobody is there, and this tells it we are. A new version loads the page again, and `where()` is the app
 * you're in, to come back to.
 */
export function stayOn(where) {
  const events = new EventSource('/api/events?menu');
  let build = null;
  events.addEventListener('hello', (e) => {
    const hello = JSON.parse(e.data);
    if (build && build !== hello.build) return comeBack(where());
    build = hello.build;
  });
  return events;
}

/** True while we go from one app to another. Then our friends don't get a goodbye: we're back in a moment. */
export let moving = false;

/** Out of the app, back to the main menu. */
export function toMenu() {
  moving = true;
  location.reload();
}

/** Loads the page again and opens the same app, for an update. */
export function comeBack(app = 'tv') {
  try { sessionStorage.setItem(KEY, app); } catch { /* no storage: then it's the menu */ }
  moving = true;
  location.reload();
}
/** The app that asked for that, or null. Only once. */
export function comingBack() {
  try {
    const app = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return app;
  } catch { return null; }
}

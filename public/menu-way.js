// The way between the main menu and an app. Going back loads the page again: then nothing of the app keeps running,
// and the menu is the first thing there is. After an update the page loads again too, and then you stay where you were.

const KEY = 'oldschool-tv-open'; // only for this window, until the page has loaded again

/** Out of the app, back to the main menu. */
export const toMenu = () => location.reload();

/** Loads the page again and opens the same app, for an update. */
export function comeBack(app = 'tv') {
  try { sessionStorage.setItem(KEY, app); } catch { /* no storage: then it's the menu */ }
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

// Starting up: the screen with the checks, until the guide opens. The checks are done by the server (lib/startup.js),
// and what's on the screen is drawn in startup.js.

import { cloud } from './lineup.js';
import { current } from './on-now.js';
import { screen, show } from './open-screen.js';
import { paint } from './page.js';
import { save, settings } from './settings.js';
import { connect, startupScreen } from './startup.js';

/** `meet(data)` gets news about friends, which comes over the same connection. `started()` is for once the TV is on. */
export function createStartingUp(el, { loadLineup, turnOn, openGuide, openSettings, meet, started }) {
  const info = { version: '', commit: '', checks: null }; // which version this is, exactly, and how the last checks went
  let leaving = false;

  /** Off this screen and on to the guide. */
  async function leave() {
    if (leaving) return;
    leaving = true;
    await loadLineup();
    if (current) show('tv'); // "Check again" in Settings: the TV was on all along
    else {
      turnOn();
      if (current) openGuide(); // the guide comes first, with the channel in its small picture
    }
    if (cloud.invited && !cloud.found && !settings.invited) { // the first time only
      settings.invited = true;
      save();
      openSettings('Shared cloud');
    }
    started();
    leaving = false;
  }

  function showChecks(state) {
    info.checks = state;
    const draw = () => paint(el, startupScreen(state, info.version));
    if (screen === 'startup' && state.running) draw();
    if (!state.done) return;
    if (screen !== 'startup') return void loadLineup();
    if (!el.firstChild) return leave(); // the TV was already running: nothing to show
    draw();
    setTimeout(() => { if (screen === 'startup') leave(); }, 1200); // time to read how it ended
  }

  connect({
    version({ version, commit }) {
      info.version = version ? String(version) : '';
      info.commit = commit ?? '';
    },
    startup: showChecks,
    lineup() { if (screen !== 'startup') loadLineup(); },
    meet,
    missing: leave,
  });
  return { info, leave };
}

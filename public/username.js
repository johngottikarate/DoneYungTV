// Your username. Only one person with the shared folder can have it, and lib/people.js looks after that.

import { post } from './post.js';
import { save, settings } from './settings.js';
import { toast } from './toast.js';

function keep(changes) {
  Object.assign(settings, changes);
  save();
}

/** `share()` tells the others. `drawPanel()` and `drawFriends()` show it in the chat and on the Friends screen. */
export function createUsername({ share, drawPanel, drawFriends }) {
  return {
    /** The one you already had, as it's in the shared folder. */
    given(name) {
      keep({ name, lastName: name });
      drawPanel();
      drawFriends();
    },
    /** You can't have it (anymore). */
    lost(why) {
      toast(why === 'taken'
        ? `Someone else already has the username ${settings.name}. Press A to pick another`
        : 'Your name needs a small change. Press A to pick a username', 9000);
      keep({ name: '', lastName: '', wanted: settings.name });
      share();
      drawPanel();
      drawFriends();
    },
    /** Asks if a username is free. With `take`, it's ours from now on. Answers { name } or { problem }. */
    async ask(name, take) {
      let said;
      try {
        const res = await post('/api/people/name', { name, take });
        said = await res.json();
      } catch { return { problem: 'That did not work. Try again.' }; }
      if (take && said.name) {
        keep({ name: said.name, lastName: said.name, wanted: '' });
        share();
        drawPanel();
        toast(`You are ${said.name} now`, 3000);
      }
      return said;
    },
  };
}

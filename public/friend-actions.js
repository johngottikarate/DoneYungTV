// Adding and removing friends. Friends are on both TVs or on neither, and friends.js looks after that.

import { friends } from './saved-people.js';
import { toast } from './toast.js';

/** `changed()` is called after each action, and `draw()` when the Friends screen has to ask something first. */
export function createFriendActions({ together, watchAlong, changed, draw }) {
  let ending = null; // id of the friend you're about to remove: it asks once more

  const nameOf = (id) => [...together.people(), ...friends.list()].find((p) => p.id === id)?.name ?? 'Someone';

  return {
    get ending() { return ending; },
    /** You went somewhere else, so it doesn't ask anymore. */
    forget() { ending = null; },
    /** add (also to say yes), no, take-back, end, or keep. */
    act(what, id) {
      if (what === 'end' && ending !== id) {
        ending = id;
        return draw();
      }
      ending = null;
      if (what === 'add') {
        const name = nameOf(id);
        if (friends.status(id) === 'none') toast(`Friend request sent to ${name}`, 3000);
        friends.add(id, name);
      }
      if (what === 'no') friends.decline(id);
      if (what === 'end' && watchAlong.following === id) watchAlong.stop();
      if (what === 'end' || what === 'take-back') friends.remove(id);
      changed();
    },
  };
}

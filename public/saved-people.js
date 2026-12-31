// What this PC remembers about people: who your friends are, your own profile, and the last we heard of theirs.

import { createFriends } from './friends.js';
import { createCopies, createProfile } from './profiles.js';

const [FRIENDS, PROFILE, COPIES] = ['oldschool-tv-friends', 'oldschool-tv-profile', 'oldschool-tv-profiles'];

const savedAs = (key) => ({
  load() {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  },
  save(data) {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* it still counts for now */ }
  },
});

export const friends = createFriends(savedAs(FRIENDS));
export const profile = createProfile(savedAs(PROFILE));
export const copies = createCopies(savedAs(COPIES));

/** The TV can be open in another window too. What you change there also counts here. */
export function watchOtherWindow({ friendsChanged, profileChanged }) {
  addEventListener('storage', (e) => {
    if (e.key === FRIENDS) {
      friends.reload();
      friendsChanged();
    }
    if (e.key === PROFILE) {
      profile.reload();
      profileChanged();
    }
  });
}

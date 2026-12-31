// The buttons while you're just watching, with no menu open: changing the channel, the banner, and the chat if that's
// next to the picture.

import { settings } from './settings.js';

const STEPS = { up: 1, 'page-up': 1, down: -1, 'page-down': -1 };

/** `step(by)` goes that many channels up or down, and `members()` are the friends in your chat. */
export function createTvScreen({ step, banner, panel, members, join }) {
  /** Goes to the chat, or into it first. Without a name you can't be in one, and the panel asks for it. */
  function toChat() {
    if (settings.name && !members().length) join(); else panel.focus();
  }

  return {
    press(key) {
      if (STEPS[key]) return step(STEPS[key]);
      if (key === 'exit') {
        if (!banner.isOpen()) panel.close();
        return banner.hide();
      }
      if (key === 'select' && panel.isOpen() && !banner.isOpen()) return toChat();
      banner.press(key);
    },
  };
}

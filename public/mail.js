// Mail: the letters (mailbox.js), their screen (mail-screen.js), and how the rest of the TV gets there.

import { button } from './html.js';
import { icons } from './icons.js';
import { createMailScreen } from './mail-screen.js';
import { createMailbox } from './mailbox.js';
import { screen, show } from './open-screen.js';
import { hideToast, toast } from './toast.js';

const KEY = 'oldschool-tv-mail';

/** `iconRow` is from icon-row.js, and `openGuide()` opens the guide. */
export function createMail(el, { iconRow, openGuide }) {
  const mailbox = createMailbox({
    fetchLetters: async () => (await fetch('/api/mail')).json(),
    load: () => JSON.parse(localStorage.getItem(KEY) ?? 'null'),
    save: (data) => localStorage.setItem(KEY, JSON.stringify(data)),
    changed: () => { if (screen === 'mail') page.draw(); },
  });
  let from = 'guide'; // where it was opened, and where Esc goes
  const leave = () => (from === 'tv' ? show('tv') : openGuide());
  const page = createMailScreen(el, { mailbox, row: () => iconRow('mail'), back: leave });

  return {
    ...page,
    count: mailbox.count,
    /** The X key, and the envelope under the guide. */
    toggle() {
      if (screen === 'mail') return leave();
      from = screen === 'tv' ? 'tv' : 'guide';
      hideToast(); // it may still say that there's mail
      show('mail');
      page.open();
    },
    /** For the guide and the banner. */
    line: () => (mailbox.count() ? button('class="who-line" data-open="mail"', `${icons.mail}You have mail`) : ''),
    /** Looks for letters when the TV starts. An update always starts it again, so that's when there can be a new one. */
    async check() {
      await mailbox.refresh();
      const letter = mailbox.news();
      if (letter) toast(`You have mail: ${letter.subject}. Press X`, 6000);
    },
  };
}

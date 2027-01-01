// Your chat goes along from one app on the ball to another: the main menu, Chat and the TV. Each of them starts from nothing,
// so the one you leave puts it here, and the next one takes it. It's only for this window, and gone once you close it.

const KEY = 'oldschool-tv-chat';
const TOO_OLD = 90e3; // by then your friends think you're gone (LINGER in together.js)
const NOTHING = { chat: null, notes: [], seen: [] };

/** { chat, notes, seen }: for createChat, the lines in the chat, and the friends you already know are on. */
export function takeChat(now = Date.now()) {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY));
    return kept && now - kept.at < TOO_OLD ? { ...NOTHING, ...kept } : NOTHING;
  } catch { return NOTHING; }
}

/** `people` are the friends who are on. */
export function keepChat({ chat, notes, people }) {
  const members = people.filter(chat.isIn).map((p) => p.id);
  const data = {
    at: Date.now(),
    chat: { ...chat.keep(), members },
    notes: chat.id ? notes : [],
    seen: people.map(({ id, following, watching }) => ({ id, following, watching })),
  };
  try { sessionStorage.setItem(KEY, JSON.stringify(data)); } catch { /* no storage: then you start with no chat */ }
}

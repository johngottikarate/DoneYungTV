// Who is in the chat with you. Nobody gets in without a yes: you invite someone, or ask to join
// them, and they accept or decline. Being in a chat doesn't change what anyone watches.
//
// There are no messages for this, just like in friends.js. Each TV tells its friends which chat it is
// in, who it asked, and what it answered. A yes to an invite takes over their chat, and after a yes to
// "can I join" the one who asked takes over the chat of the one who said yes.
//
// `at` is when something was asked, on the clock of whoever asked. It's only used to tell one question
// from the next, because two clocks never quite agree.

const WAIT = 5 * 60e3; // a question nobody answers goes away after this
const BACK = 60e3; //     coming from another app, it can take this long before we see the others again

/**
 * `me()` is this TV's id. Everyone below is a friend whose TV is on:
 * { id, name, chat, ask: { what: 'invite' or 'join', at } or null, answer: { at, yes } or null },
 * where `ask` is what they ask us, and `answer` what they said to us.
 * `kept` is what keep() gave in the app you were in before, so you're still in the same chat.
 */
export function createChat({
  me, kept = null, now = Date.now,
  newId = () => `${now().toString(36)}-${Math.random().toString(36).slice(2)}`,
}) {
  let chat = kept?.chat ?? null;
  let last = 0;
  let back = kept ? now() + BACK : 0;
  const asks = new Map(kept?.asks); //    id -> { what, at, name } we asked and wait for
  const answers = new Map(kept?.answers); // id -> { at, yes } we said, until they have seen it
  let known = new Map(); //     id -> the question from them we already told about
  let before = { chat, members: new Map() };

  const isIn = (p) => Boolean(chat) && p.chat === chat;
  const asksUs = (p) => Boolean(p.ask) && !isIn(p) && answers.get(p.id)?.at !== p.ask.at;

  /** A chat of our own, if we aren't in one yet. */
  function begin() {
    if (chat) return;
    chat = newId();
    before = { chat, members: new Map() };
  }
  function put(p, what) {
    if (isIn(p)) return;
    last = Math.max(now(), last + 1);
    asks.set(p.id, { what, at: last, name: p.name });
  }
  function accept(p) {
    if (!asksUs(p)) return;
    if (p.ask.what === 'invite') { if (!p.chat) return; chat = p.chat; } else begin();
    answers.set(p.id, { at: p.ask.at, yes: true });
    asks.delete(p.id);
  }

  return {
    get id() { return chat; },
    isIn,
    /** in, invite or join (what they ask us), asked (we wait for them), or none. */
    status: (p) => (isIn(p) ? 'in' : asksUs(p) ? p.ask.what : asks.has(p.id) ? 'asked' : 'none'),
    /** What our friends may know. */
    told: () => ({
      chat,
      asks: Object.fromEntries([...asks].map(([id, { what, at }]) => [id, { what, at }])),
      answers: Object.fromEntries(answers),
    }),
    /** For the next app. */
    keep: () => ({ chat, asks: [...asks], answers: [...answers] }),
    invite(p) { begin(); put(p, 'invite'); },
    askToJoin(p) { put(p, 'join'); },
    takeBack: (id) => asks.delete(id),
    accept,
    decline(p) { if (asksUs(p)) answers.set(p.id, { at: p.ask.at, yes: false }); },
    leave() {
      chat = null;
      back = 0;
      asks.clear();
      for (const [id, a] of answers) if (a.yes) answers.delete(id);
    },
    /** True when a question of ours has waited long enough. */
    overdue: () => [...asks.values()].some((a) => now() - a.at > WAIT),
    /**
     * Takes in the latest about our friends. Answers with what is new, as [{ what, id, name }]:
     * invite or join (they ask us), yes, no or late (about what we asked), came, left or off (someone in the chat).
     */
    hear(people) {
      const news = [];
      const here = new Map(people.map((p) => [p.id, p]));
      const isBack = now() < back; // we only just got here, so who isn't there yet didn't leave
      for (const [id, ask] of [...asks]) {
        const p = here.get(id);
        const said = p?.answer?.at === ask.at ? p.answer : null;
        const tell = (what) => news.push({ what, id, name: p?.name ?? ask.name });
        if (p && isIn(p)) asks.delete(id);
        else if (said) {
          asks.delete(id);
          if (said.yes && ask.what === 'join' && p.chat) { chat = p.chat; tell('yes'); } else if (!said.yes) tell('no');
        } else if ((!p && !isBack) || now() - ask.at > WAIT) { asks.delete(id); tell('late'); }
      }
      // You both asked at the same moment, so you both want it. One of the two TVs says yes.
      for (const p of people) if (asks.has(p.id) && asksUs(p) && me() < p.id) accept(p);
      for (const [id, a] of [...answers]) {
        if (isBack && !here.has(id)) continue;
        if (here.get(id)?.ask?.at !== a.at) answers.delete(id);
      }

      const open = new Map(people.filter(asksUs).map((p) => [p.id, p.ask.at]));
      for (const [id, at] of open) if (known.get(id) !== at) news.push({ what: here.get(id).ask.what, id, name: here.get(id).name });
      known = open;

      const members = new Map(people.filter(isIn).map((p) => [p.id, p.name]));
      if (before.chat && before.chat === chat) {
        const known = (id) => before.members.has(id) || (isBack && kept.members?.includes(id));
        for (const [id, name] of members) if (!known(id)) news.push({ what: 'came', id, name });
        for (const [id, name] of before.members) if (!members.has(id)) news.push({ what: here.has(id) ? 'left' : 'off', id, name });
      }
      // Alone, and nobody on the way: the chat is over.
      const onTheWay = [...asks.values()].some((a) => a.what === 'invite') || [...answers.values()].some((a) => a.yes);
      if (!isBack && !members.size && !onTheWay) chat = null;
      before = { chat, members };
      return news;
    },
  };
}

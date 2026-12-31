// Which letters there are, and which ones you've read. For now they're all about updates (lib/patch-notes.js).

/**
 * `fetchLetters()` gives the letters, newest first. `load()` gives back what `save(data)` was last given, or null.
 * `changed()` is called when there are other letters than before.
 */
export function createMailbox({ fetchLetters, load, save, changed }) {
  let letters = [];
  const saved = load();
  let read = Array.isArray(saved?.read) ? saved.read : null; // the ids of what you've read. null: never had mail
  let told = Array.isArray(saved?.told) ? saved.told : []; //   the ids we already gave a message about
  const keep = () => save({ read, told });
  const isNew = (letter) => !read?.includes(letter.id);

  return {
    get letters() { return letters; },
    isNew,
    count: () => letters.filter(isNew).length,
    async refresh() {
      const found = await fetchLetters().catch(() => null);
      if (!Array.isArray(found)) return; // no answer: keep what we have
      const before = JSON.stringify(letters);
      letters = found;
      const ids = letters.map((letter) => letter.id);
      if (!read) read = ids.slice(1); // a new TV gets the newest letter, not a pile of old ones
      else read = read.filter((id) => ids.includes(id));
      told = told.filter((id) => ids.includes(id));
      keep();
      if (JSON.stringify(letters) !== before) changed();
    },
    open(letter) {
      if (!isNew(letter)) return;
      read = [...read, letter.id];
      keep();
    },
    /** The newest letter you haven't read, if there was no message about it yet. Gives each one once. */
    news() {
      const fresh = letters.filter((letter) => isNew(letter) && !told.includes(letter.id));
      if (!fresh.length) return null;
      told = [...told, ...fresh.map((letter) => letter.id)];
      keep();
      return fresh[0];
    },
  };
}

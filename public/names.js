// Usernames. Only one person can have a name, and small differences don't count: "El-ijah",
// "elijah" and "ELIJAH" are all the same one, so nobody can pass for someone else that way.

export const MAX_NAME = 20;
export const NAME_RULE = 'Use 2 to 20 letters or numbers. Spaces, dots, - and _ are fine in between.';

/** A tidy username, or null if it can't be one. */
export function readName(text) {
  if (typeof text !== 'string' || text.length > 100) return null;
  const name = text.normalize('NFKC').trim().replace(/\s+/g, ' ');
  return name.length <= MAX_NAME && /^[\p{L}\p{M}\p{N} ._-]+$/u.test(name) && nameKey(name).length >= 2 ? name : null;
}
/** Two names with the same key are the same name. */
export const nameKey = (name) => String(name ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

/** Everyone whose name has these letters in it: the exact name first, then names that start with it. */
export function findPeople(people, words) {
  const key = nameKey(words);
  if (!key) return [];
  function rank(person) {
    const name = nameKey(person.name);
    if (name === key) return 0;
    if (name.startsWith(key)) return 1;
    return name.includes(key) ? 2 : 3;
  }
  return people.map((person) => ({ person, place: rank(person) }))
    .filter(({ place }) => place < 3)
    .sort((a, b) => a.place - b.place || a.person.name.localeCompare(b.person.name))
    .map(({ person }) => person)
    .slice(0, 30);
}

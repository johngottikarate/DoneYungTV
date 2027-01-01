// Which version of the TV last worked on this PC, and which one didn't. In .cache/versions.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const SHA = /^[0-9a-f]{40}$/; // what a version looks like: the name git gives it

/** { good, bad }, or without them if we don't know yet. */
export function versionsOf(dir) {
  try {
    const saved = JSON.parse(readFileSync(join(dir, '.cache', 'versions.json'), 'utf8'));
    return Object.fromEntries(['good', 'bad'].filter((key) => SHA.test(saved?.[key])).map((key) => [key, saved[key]]));
  } catch { return {}; }
}
function keep(dir, versions) {
  mkdirSync(join(dir, '.cache'), { recursive: true });
  writeFileSync(join(dir, '.cache', 'versions.json'), JSON.stringify(versions));
}

/** This version opened the TV, so it's one to go back to. */
export function itWorks(dir, commit) {
  const { good, bad } = versionsOf(dir);
  if (!SHA.test(commit) || good === commit) return;
  keep(dir, { good: commit, ...(bad && bad !== commit && { bad }) });
}
/** This version didn't work, so the TV doesn't get it again. */
export const itFails = (dir, commit) => keep(dir, { ...versionsOf(dir), bad: commit });

export const isBad = (dir, commit) => versionsOf(dir).bad === commit;

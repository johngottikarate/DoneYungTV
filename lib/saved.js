// Keeps a copy of what the window saves (settings, username, friends, profile), in .cache/saved.json.
// The browser's own storage can't be counted on: with a long folder path Chrome doesn't save anything,
// and doesn't say so. The other half is public/boot.js.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const OURS = /^oldschool-tv[\w-]{0,40}$/;
/** Only what the TV itself saves. */
function clean(data) {
  const all = Object.entries(data && typeof data === 'object' ? data : {});
  return Object.fromEntries(all.filter(([key, value]) => OURS.test(key) && typeof value === 'string'));
}

export function createSaved(file) {
  return {
    /** What was kept, or null. */
    read() {
      try {
        const data = clean(JSON.parse(readFileSync(file, 'utf8')));
        return Object.keys(data).length ? data : null;
      } catch { return null; }
    },
    keep(data) {
      const next = clean(data);
      if (!Object.keys(next).length) return; // nothing is never news
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(`${file}.new`, JSON.stringify(next)); // whole or not at all, also if the PC goes off now
      renameSync(`${file}.new`, file);
    },
  };
}

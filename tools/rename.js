// Gives the app a new name:  npm run rename -- "New Name"
// It changes the files here. Everyone gets the name with the update, once it's in main.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const here = new URL('../', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const root = pathToFileURL(process.env.RENAME_IN ? `${process.env.RENAME_IN}/` : here); // the test renames a copy
const { NAME, BEFORE, goodName } = await import(new URL('public/brand.js', root));
const name = (process.argv[2] ?? '').normalize('NFC').trim();
const stop = (text) => { console.error(text); process.exit(1); };
if (!name) stop('Give the new name: npm run rename -- "New Name"');
if (!goodName(name)) stop('Use up to 40 letters, numbers, spaces and . - + !  It has to work as a file name.');
if (name === NAME) stop(`It's already called ${NAME}.`);

function change(file, work) {
  const url = new URL(file, root);
  writeFileSync(url, work(readFileSync(url, 'utf8')));
}
change('public/brand.js', (s) => s
  .replace(/^export const NAME = .*$/m, () => `export const NAME = ${JSON.stringify(name)};`)
  .replace(/^export const BEFORE = .*$/m, () => `export const BEFORE = ${JSON.stringify([NAME, ...BEFORE].filter((n) => n !== name))};`));
for (const file of ['README.md', 'HANDOFF.md']) change(file, (s) => s.replaceAll(NAME, () => name));
console.log(`${NAME} is now ${name}, in public/brand.js, README.md and HANDOFF.md. Run npm test, then put it in main.`);

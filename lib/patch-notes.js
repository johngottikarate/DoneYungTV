// Reads CHANGELOG.md: the versions for the releases page (tools/release.js), and the letters for the TV's mail.
//
// Every version is a letter. What's in main but has no version yet is under "## Next", and every ### there is
// a letter too, so you get mail about an update right away.

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const NEXT = 'Next';

/** The parts under one kind of title: [{ title, notes }]. */
function partsOf(text, mark) {
  return text.split(new RegExp(`^${mark} `, 'm')).slice(1).map((part) => {
    const [title, ...notes] = part.split('\n');
    return { title: title.trim(), notes: notes.join('\n').trim() };
  });
}
const sectionsOf = (text) => partsOf(text.replaceAll('\r\n', '\n'), '##');

/** All versions, newest first: [{ version, notes }]. */
export const versionsIn = (text) => sectionsOf(text)
  .filter(({ title }) => title !== NEXT)
  .map(({ title, notes }) => ({ version: title.split(' ')[0], notes }));

/** What the TV shows is plain text, so the marks for bold, code and links go. */
const plain = (text) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '');

/** One line of a letter: { kind, text }, where `kind` is heading, item or text. */
function lineOf(line) {
  if (/^\*\*[^*]+\*\*$/.test(line)) return { kind: 'heading', text: plain(line) };
  if (line.startsWith('- ')) return { kind: 'item', text: plain(line.slice(2)) };
  return { kind: 'text', text: plain(line) };
}
/** `title` ends with the date, like "0.1.0 (December 31, 2026)". */
function letterOf({ title, notes }) {
  const [, subject, date] = title.match(/^(.*?)\s*\(([^)]*)\)$/) ?? [null, title, ''];
  const lines = notes.split('\n').map((line) => line.trim()).filter(Boolean).map(lineOf);
  return { id: title, subject: /^\d+\.\d+\.\d+$/.test(subject) ? `Version ${subject}` : subject, date, lines };
}

/** The letters about updates, newest first: [{ id, subject, date, lines }]. */
export const lettersIn = (text) => sectionsOf(text)
  .flatMap((section) => (section.title === NEXT ? partsOf(section.notes, '###') : [section]))
  .map(letterOf);

/** The letters that came with this copy of the TV. One that came as an .exe may not have the file yet. */
export const readLetters = (root) => readFile(join(root, 'CHANGELOG.md'), 'utf8').then(lettersIn, () => []);

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// Our rule: someone who opens a file for the first time can read it. So lines and files stay short.

const ROOT = new URL('../', import.meta.url);
const MAX_LINE = 140;
const MAX_FILE = 400; // lines
/** The drawing of an icon and a web address can't be cut in two, so they don't count. */
const UNBREAKABLE = /<(?:path|circle|ellipse|rect)\b[^>]*>|https?:\/\/[^\s'"`)]+/g;

/**
 * What was too long before the rule, as [long lines, lines in a file over the limit].
 * These numbers only go down. Is a file fine now? Then take it off.
 */
const BEFORE = {
  // Chris is changing these lines or the ones next to them, so they wait for his branch.
  'public/app.js': [5, 475],
  'public/ondemand.js': [3, 0],
  'lib/links.js': [1, 0],
  'lib/startup.js': [1, 0],
  'server.js': [2, 0],
};

function tooLong(text) {
  const lines = text.trimEnd().split(/\r?\n/);
  const long = lines.flatMap((line, i) => (line.replace(UNBREAKABLE, '').length > MAX_LINE ? [i + 1] : []));
  return { long, size: lines.length > MAX_FILE ? lines.length : 0 };
}

function codeFiles() {
  const inside = ['public', 'lib', 'tools'].flatMap((folder) => readdirSync(new URL(folder, ROOT), { recursive: true })
    .map((name) => `${folder}/${name.replaceAll('\\', '/')}`));
  return ['server.js', 'start.js', ...inside.filter((name) => /\.(js|css|html)$/.test(name))];
}

test('the code stays readable: no long lines, no huge files', () => {
  const files = codeFiles();
  for (const file of files) {
    const { long, size } = tooLong(readFileSync(new URL(file, ROOT), 'utf8'));
    const [lines, most] = BEFORE[file] ?? [0, 0];
    assert.ok(long.length <= lines, `${file}: a line is longer than ${MAX_LINE} characters. One step per line reads better. Long now: line ${long.join(', ')}`);
    assert.ok(size <= most, `${file} has ${size} lines. Does it do more than one thing? Give the other thing a file of its own.`);
    if (BEFORE[file]) assert.deepEqual([long.length, size], [lines, most], `${file} got better. Lower its numbers in test/readable.test.js, so it stays that way.`);
  }
  for (const file of Object.keys(BEFORE)) assert.ok(files.includes(file), `${file} is gone, so take it off the list in test/readable.test.js`);
});

test('the check notices what is too long, and leaves drawings and addresses alone', () => {
  assert.deepEqual(tooLong(`short\n${'x'.repeat(141)}\n${'x'.repeat(140)}\n`), { long: [2], size: 0 });
  assert.deepEqual(tooLong(`<path d="${'M1 1'.repeat(50)}"/>\nconst PAGE = 'https://example.com/${'x'.repeat(200)}';`), { long: [], size: 0 });
  assert.equal(tooLong('x\n'.repeat(400)).size, 0);
  assert.equal(tooLong('x\n'.repeat(401)).size, 401);
});

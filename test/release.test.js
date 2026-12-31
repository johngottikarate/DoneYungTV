import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { versionsIn } from '../lib/patch-notes.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const number = (version) => version.split('.').reduce((sum, n) => sum * 1000 + Number(n), 0);

test('the version of the app is the newest one in CHANGELOG.md, and every version says what is new', () => {
  const all = versionsIn(read('CHANGELOG.md'));
  assert.equal(all[0].version, JSON.parse(read('package.json')).version, 'package.json and the top of CHANGELOG.md have to say the same version');
  for (const [i, { version, notes }] of all.entries()) {
    assert.match(version, /^\d{1,3}\.\d{1,3}\.\d{1,3}$/);
    assert.ok(notes, `${version} says nothing`);
    if (i) assert.ok(number(version) < number(all[i - 1].version), `${version} is under ${all[i - 1].version}`);
  }
});

test('one version gets its own part of the text only', () => {
  const all = versionsIn('# New\r\n\r\nIntro\r\n\r\n## 0.2.0 (May 1)\r\n\r\n- Two\r\n\r\n## 0.1.0 (April 1)\r\n\r\n**Part**\r\n\r\n- One\r\n');
  assert.deepEqual(all, [{ version: '0.2.0', notes: '- Two' }, { version: '0.1.0', notes: '**Part**\n\n- One' }]);
});

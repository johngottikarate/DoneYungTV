import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

// A name that isn't there, or two files that wait for each other, only shows when the TV starts:
// it stays black. So this looks at every import, without starting anything.

const ROOT = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, ROOT), 'utf8').replace(/^\s*(\/\/|\/?\*).*$/gm, ''); // without the comments
const namesIn = (list) => list.split(',').map((name) => name.trim().split(/\s+as\s+/)).filter(([name]) => name);

/** What a file takes from our other files: [{ from, names }]. */
export function importsOf(code, file) {
  return [...code.matchAll(/^(?:import|export)\s+(?:\{([^}]*)\}\s+from\s+)?'(\.[^']+)';/gm)].map(([, names = '', path]) => ({
    from: new URL(path, new URL(file, 'file:///')).pathname.slice(1),
    names: namesIn(names).map(([name]) => name),
  }));
}
export function exportsOf(code) {
  const declared = [...code.matchAll(/^export\s+(?:async\s+)?(?:const|let|var|function\*?|class)\s+([\w$]+)/gm)].map((m) => m[1]);
  const listed = [...code.matchAll(/^export\s+\{([^}]*)\}/gm)].flatMap((m) => namesIn(m[1]).map((name) => name.at(-1)));
  return new Set([...declared, ...listed]);
}
/** The first circle there is, like ['a.js', 'b.js', 'a.js'], or null. */
export function circleIn(imports) {
  const done = new Set();
  function follow(file, path) {
    if (path.includes(file)) return [...path.slice(path.indexOf(file)), file];
    if (done.has(file)) return null;
    for (const next of imports.get(file) ?? []) {
      const circle = follow(next, [...path, file]);
      if (circle) return circle;
    }
    done.add(file);
    return null;
  }
  for (const file of imports.keys()) {
    const circle = follow(file, []);
    if (circle) return circle;
  }
  return null;
}

const inside = ['public', 'lib', 'tools'].flatMap((folder) => readdirSync(new URL(folder, ROOT), { recursive: true })
  .map((name) => `${folder}/${name.replaceAll('\\', '/')}`));
const files = ['server.js', 'start.js', ...inside.filter((name) => name.endsWith('.js'))];

test('every import is really there', () => {
  for (const file of files) {
    for (const { from, names } of importsOf(read(file), file)) {
      assert.ok(existsSync(new URL(from, ROOT)), `${file} imports ${from}, which doesn't exist`);
      const there = exportsOf(read(from));
      for (const name of names) assert.ok(there.has(name), `${file} imports ${name}, but ${from} doesn't export it`);
    }
  }
});

test('files never import each other in a circle', () => {
  const circle = circleIn(new Map(files.map((file) => [file, importsOf(read(file), file).map(({ from }) => from)])));
  assert.equal(circle, null, `${circle?.join(' -> ')}. Hand one of them what it needs, like createChat({ me }) does.`);
});

test('boot.js loads the app only after it gave back what was saved', () => {
  assert.deepEqual(importsOf(read('public/boot.js'), 'public/boot.js'), []);
});

test('the check notices a wrong import and a circle', () => {
  const importing = `
import { a, b as c } from './x.js';
import {
  d,
} from '../lib/y.js';
import { readFileSync } from 'node:fs';`;
  assert.deepEqual(importsOf(importing, 'public/z.js'), [
    { from: 'public/x.js', names: ['a', 'b'] },
    { from: 'lib/y.js', names: ['d'] },
  ]);
  const exporting = `
export const a = 1;
export async function b() {}
export let c;
export { d, e as f };
const g = 1;`;
  assert.deepEqual([...exportsOf(exporting)], ['a', 'b', 'c', 'd', 'f']);
  assert.deepEqual(circleIn(new Map([['a', ['b']], ['b', ['c']], ['c', ['b']]])), ['b', 'c', 'b']);
  assert.equal(circleIn(new Map([['a', ['b', 'c']], ['b', ['c']], ['c', []]])), null);
});

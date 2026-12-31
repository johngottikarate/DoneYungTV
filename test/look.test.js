import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Our rule: it all stays one UI. The colors and textures are shared, so changing the guide's look
// changes every other screen too. See "The rule: one look" in HANDOFF.md.

const PUBLIC = new URL('../public/', import.meta.url);
const OWN_COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/gi;
/** What was here before the rule. Anything new has to use the shared colors. */
const BEFORE = new Set(['tv', 'picture', 'video', 'youtube', 'testcard', 'notice', 'pig-channel', 'guide', 'details', 'settings', 'startup', 'banner', 'entry', 'volume', 'toast', 'scanlines', 'power']);
const BEFORE_IN = new Set(['style.css', 'pieces.css', 'picture.css', 'banner.css', 'details.css', 'startup.css']);

/** With `before`, the ids in that list may keep their own colors. */
export function ownColors(css, before) {
  const found = [];
  for (const [, selector, body] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/^:root(\[data-look="\w+"\])?$/.test(selector.trim())) continue; // the shared colors themselves, and their values in another look
    const ids = [...selector.matchAll(/#([a-z][\w-]*)/gi)].map((m) => m[1]);
    if (before && ids.every((id) => BEFORE.has(id))) continue;
    for (const [color] of body.matchAll(OWN_COLOR)) found.push(`${selector.trim()} uses ${color}`);
  }
  return found;
}

test('one look: new screens use the shared colors, not their own', () => {
  for (const file of readdirSync(PUBLIC).filter((name) => name.endsWith('.css'))) {
    const found = ownColors(readFileSync(new URL(file, PUBLIC), 'utf8'), BEFORE_IN.has(file));
    assert.deepEqual(found, [], `${file}: use the shared colors at the top of style.css, like var(--edge), or add a new one there. See "The rule: one look" in HANDOFF.md.`);
  }
});

test('every look has its own value for the shared colors, and changes nothing without being picked', () => {
  const css = readFileSync(new URL('looks.css', PUBLIC), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const names = (text) => new Set([...text.matchAll(/(--[a-z-]+):/g)].map((m) => m[1]));
  const shared = names(readFileSync(new URL('style.css', PUBLIC), 'utf8').match(/:root \{([\s\S]*?)\n\}/)[1]);
  for (const [, look, body] of css.matchAll(/:root\[data-look="(\w+)"\] \{([\s\S]*?)\n\}/g)) for (const name of shared) assert.ok(names(body).has(name), `${look} has no ${name}`);
  for (const [, selector] of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) for (const one of selector.trim().split(/,(?![^(]*\))/)) assert.match(one.trim(), /^(:root)?\[data-look="\w+"\]/);
});

test('one look: the check notices a screen with its own colors', () => {
  assert.equal(ownColors('#chat { background: #021e3c; }', true).length, 1);
  assert.equal(ownColors('@media (x) { #chat b { color: rgb(1 2 3); } }', true).length, 1);
  assert.equal(ownColors('#chat { background: var(--panel); } :root { --panel: #021e3c; } #guide { color: #fff; }', true).length, 0);
  assert.equal(ownColors('.anything { color: #fff; }', false).length, 1);
});

test('every file of the page can be read', () => { // the page itself isn't started here, and one wrong quote leaves the TV empty
  for (const file of readdirSync(PUBLIC).filter((name) => name.endsWith('.js'))) {
    const { status, stderr } = spawnSync(process.execPath, ['--check', fileURLToPath(new URL(file, PUBLIC))], { encoding: 'utf8' });
    assert.equal(status, 0, `${file}: ${stderr}`);
  }
});

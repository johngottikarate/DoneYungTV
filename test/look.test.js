import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// Our rule: it all stays one UI. The colors and textures are shared, so changing the guide's look
// changes every other screen too. See "The rule: one look" in HANDOFF.md.

const PUBLIC = new URL('../public/', import.meta.url);
const OWN_COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/gi;
/** What was here before the rule. Anything new has to use the shared colors. */
const BEFORE = new Set(['tv', 'picture', 'video', 'youtube', 'testcard', 'notice', 'pig-channel', 'guide', 'details', 'settings', 'startup', 'banner', 'entry', 'volume', 'toast', 'scanlines', 'power']);

export function ownColors(css, isMain) {
  const found = [];
  for (const [, selector, body] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selector.trim() === ':root') continue; // the shared colors themselves
    const ids = [...selector.matchAll(/#([a-z][\w-]*)/gi)].map((m) => m[1]);
    if (isMain && ids.every((id) => BEFORE.has(id))) continue;
    for (const [color] of body.matchAll(OWN_COLOR)) found.push(`${selector.trim()} uses ${color}`);
  }
  return found;
}

test('one look: new screens use the shared colors, not their own', () => {
  for (const file of readdirSync(PUBLIC).filter((name) => name.endsWith('.css'))) {
    const found = ownColors(readFileSync(new URL(file, PUBLIC), 'utf8'), file === 'style.css');
    assert.deepEqual(found, [], `${file}: use the shared colors at the top of style.css, like var(--edge), or add a new one there. See "The rule: one look" in HANDOFF.md.`);
  }
});

test('one look: the check notices a screen with its own colors', () => {
  assert.equal(ownColors('#chat { background: #021e3c; }', true).length, 1);
  assert.equal(ownColors('@media (x) { #chat b { color: rgb(1 2 3); } }', true).length, 1);
  assert.equal(ownColors('#chat { background: var(--panel); } :root { --panel: #021e3c; } #guide { color: #fff; }', true).length, 0);
  assert.equal(ownColors('.anything { color: #fff; }', false).length, 1);
});

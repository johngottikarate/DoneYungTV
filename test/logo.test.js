import test from 'node:test';
import assert from 'node:assert/strict';
import { NAME } from '../public/brand.js';
import { logo } from '../public/logo.js';

test('the logo has the name of the app, whatever it is', () => {
  assert.match(logo(), new RegExp(`aria-label="${NAME.replace(/[.+]/g, '\\$&')}"`));
  assert.match(logo('Some TV'), /class="name">Some <.*class="tv">TV</);
  assert.match(logo('Toon Time'), /class="name">Toon Time<.*class="tv"></);
  assert.match(logo('TV'), /class="name">TV</);
});

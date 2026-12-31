import test from 'node:test';
import assert from 'node:assert/strict';
import { credit } from '../public/episodes.js';

test('credit: names the site a description came from, and the license when that is Wikipedia', () => {
  assert.match(credit({ source: 'https://en.wikipedia.org/wiki/Gumby' }), /Description from en\.wikipedia\.org \(CC BY-SA\)/);
  assert.match(credit({ source: 'http://example.com/a?b="c"' }), /href="http:\/\/example\.com\/a\?b=&#34;c&#34;".*from example\.com</);
});

test('credit: a source that is not a web address is left out, and never breaks the details', () => {
  for (const source of ['Wikipedia', '', undefined, null, 5, 'https://', 'http://a b', 'javascript:alert(1)', 'file:///C:/x']) {
    assert.equal(credit({ source }), '', String(source));
  }
});

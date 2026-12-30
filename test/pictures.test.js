import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PHOTO, SECTIONS, isPhoto, pictureOf, readPicture } from '../public/pictures.js';

const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

test('the sections have their pictures, each once', () => {
  assert.equal(SECTIONS.xbox.codes.length, 13);
  assert.equal(SECTIONS.ps3.codes.length, 213);
  const all = [...SECTIONS.xbox.codes, ...SECTIONS.ps3.codes];
  assert.equal(new Set(all).size, all.length);
  for (const code of all) assert.equal(readPicture(code), code);
});

test('only our own codes and small photos are let through', () => {
  assert.equal(readPicture(photo), photo);
  for (const bad of [undefined, null, 5, {}, '', 'x:99999', 'p:I0084', 'p:../../x', 'https://example.com/a.png', 'data:image/svg+xml;base64,AAAA', `${photo}" onerror="alert(1)`, `data:image/jpeg;base64,${'A'.repeat(MAX_PHOTO)}`]) assert.equal(readPicture(bad), '');
  assert.equal(isPhoto('x:20000'), false);
});

test('pictures come from the consoles\' own servers, with a letter behind them', () => {
  assert.match(pictureOf('x:2000b', 'Ann'), />A<img src="https:\/\/image-ssl\.xboxlive\.com\/[^"]*\/2000b"/);
  assert.match(pictureOf('p:E0011', 'bob'), />B<img src="https:\/\/static-resource\.np\.community\.playstation\.net\/avatar_m\/WWS_E\/E0011_m\.png"/);
  assert.equal(pictureOf('https://example.com/a.png', '<b>'), '<span class="face">&#60;</span>');
  assert.equal(pictureOf('', ''), '<span class="face">?</span>');
});

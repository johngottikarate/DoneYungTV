import test from 'node:test';
import assert from 'node:assert/strict';
import { genresOf } from '../public/genres.js';

test('the genre menu has what the channels have, and new ones by themselves', () => {
  const list = genresOf(['variety', 'nature', 'kids', 'Kids ', 'true crime', 'movies', undefined].map((category) => ({ category })));
  assert.deepEqual(list.map((g) => `${g.name} ${g.count}`), ['All Channels 7', 'Movies 1', 'Kids 2', 'Nature 1', 'True Crime 1', 'Variety 2']);
  assert.deepEqual(genresOf([]).map((g) => g.id), ['all']);
});

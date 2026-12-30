import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZES, aboutSize, drawnSize, frameFor, sizeOf } from '../public/sizes.js';

test('every size is listed once, and its shape matches its numbers', () => {
  assert.equal(new Set(SIZES.map((s) => s.id)).size, SIZES.length);
  for (const s of SIZES.filter((x) => x.width)) {
    const [w, h] = s.shape.split(':').map(Number);
    assert.ok(Math.abs(s.width / s.height - w / h) < 0.07, `${s.id} is not ${s.shape}`);
  }
});

test('a resolution is drawn at its exact size when there is room', () => {
  assert.deepEqual(drawnSize(sizeOf('640x480'), 1920, 1080), { width: 640, height: 480 });
  // Windows scaling at 150%: 640 screen pixels are 427 CSS pixels
  assert.equal(Math.round(drawnSize(sizeOf('640x480'), 1280, 720, 1.5).width), 427);
});

test('a resolution larger than the window is shrunk and keeps its shape', () => {
  for (const s of SIZES.filter((x) => x.width)) {
    const { width, height } = drawnSize(s, 760, 570);
    assert.ok(width <= 760.01 && height <= 570.01, s.id);
    assert.ok(Math.abs(width / height - s.width / s.height) < 0.001, s.id);
  }
  assert.match(aboutSize(sizeOf('3840x2160'), 760, 570), /shrunk/);
  assert.match(aboutSize(sizeOf('760x570'), 760, 570), /exactly/);
});

test('stretching covers the whole window from any size', () => {
  for (const s of SIZES) {
    const { width, height, stretch } = frameFor(s, true, 1280, 720);
    const [x, y] = stretch.split(', ').map(Number);
    assert.ok(Math.abs(width * x - 1280) < 0.01 && Math.abs(height * y - 720) < 0.01, s.id);
  }
  assert.equal(frameFor(sizeOf('auto'), false, 1280, 720).stretch, '');
});

test('automatic sizes use the whole window, and an unknown one falls back to classic', () => {
  assert.equal(drawnSize(sizeOf('auto'), 760, 570), null);
  assert.equal(sizeOf('nonsense').id, 'classic');
});

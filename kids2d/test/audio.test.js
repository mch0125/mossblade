import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_GAIN, clampVolume } from '../js/audio.js';

test('clampVolume caps and sanitizes', () => {
  assert.equal(MAX_GAIN, 0.35);
  assert.equal(clampVolume(10), 0.35);
  assert.equal(clampVolume(-1), 0);
  assert.equal(clampVolume(NaN), 0);
  assert.equal(clampVolume(0.2), 0.2);
});

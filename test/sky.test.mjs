import test from 'node:test';
import assert from 'node:assert/strict';
import { sunFor } from '../src/sky.js';

test('matahari: tinggi di siang hari, redup pagi, padam malam', () => {
  assert.ok(sunFor(12).elevation > 70);
  assert.equal(sunFor(12).intensity, 1);
  assert.equal(sunFor(21).intensity, 0);
  assert.ok(sunFor(7).intensity > 0 && sunFor(7).intensity < 1);
  assert.equal(sunFor(12).night, 0);
  assert.equal(sunFor(21).night, 1);
  assert.ok(sunFor(17.75).night > 0 && sunFor(17.75).night < 1, 'lampu menyala bertahap saat senja');
});

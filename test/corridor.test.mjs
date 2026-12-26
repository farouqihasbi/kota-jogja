import test from 'node:test';
import assert from 'node:assert/strict';
import { at, axisX, heading } from '../tools/corridor.mjs';

test('sumbu mengikuti Jalan Malioboro', () => {
  assert.equal(axisX(-1606), -200);
  assert.ok(Math.abs(axisX(-1546.5) + 193) < 0.01);
  assert.deepEqual(at(10, -1606), [-190, -1606]);
  assert.ok(Math.abs(heading(-1546.5) - (Math.PI + Math.atan2(14, 119))) < 0.01); // selatan, condong ke barat
  assert.equal(axisX(-2041.7), -255.7); // Titik Nol
  assert.equal(axisX(-2206), -276.8); // ujung Pangurakan di alun-alun
});

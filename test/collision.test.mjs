import test from 'node:test';
import assert from 'node:assert/strict';
import { blocked, buildGrid, move } from '../src/collision.js';

const g = buildGrid([[[0, 0], [10, 0], [10, 10], [0, 10]]]);

test('bebas bergerak di luar bangunan', () => {
  assert.deepEqual(move(g, [-5, 5], [2, 0]), [-3, 5]);
});

test('tembok menahan, juga untuk langkah besar', () => {
  assert.ok(move(g, [-1, 5], [5, 0])[0] <= -0.4);
  assert.ok(move(g, [-1, 5], [100, 0])[0] <= -0.4);
});

test('meluncur sepanjang tembok', () => {
  assert.ok(move(g, [-1, 5], [1, 1])[1] > 5.9);
});

test('terlanjur di dalam bangunan (turun dari terbang): boleh keluar', () => {
  assert.deepEqual(move(g, [5, 5], [1, 0]), [6, 5]);
  assert.ok(move(g, [9, 5], [5, 0])[0] > 13.9);
});

test('mendarat terlalu dekat tembok: bisa menjauh, tidak bisa masuk', () => {
  assert.deepEqual(move(g, [-0.2, 5], [-1, 0]), [-1.2, 5]);
  assert.ok(move(g, [-0.2, 5], [5, 0])[0] < 0);
});

test('tembok tipis tetap menahan', () => {
  const thin = buildGrid([[[0, -10], [0.05, -10], [0.05, 10], [0, 10]]]);
  assert.ok(move(thin, [-2, 0], [6, 0])[0] < 0);
  assert.equal(blocked(thin, 5, 0), false);
});

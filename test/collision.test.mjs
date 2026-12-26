import test from 'node:test';
import assert from 'node:assert/strict';
import { NEAR, RADIUS, blocked, buildGrid, move, nearestFree } from '../src/collision.js';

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

// Tembok baratnya miring 7 derajat (arah 7° ke timur dari utara), seperti Sumbu Filosofi.
const turn = (-7 * Math.PI) / 180;
const tilted = buildGrid([[[0, -20], [10, -20], [10, 20], [0, 20]].map(([x, y]) => (
  [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)]))]);

test('meluncur di tembok miring, ke arah mana pun menyerempetnya', () => {
  for (const bearing of [20, 45, 160]) {
    const a = (bearing * Math.PI) / 180;
    const [x, y] = move(tilted, [-0.5, 0], [8 * Math.sin(a), 8 * Math.cos(a)]);
    assert.ok(Math.hypot(x + 0.5, y) > 4.5, `arah ${bearing}: hanya ${Math.hypot(x + 0.5, y).toFixed(1)} m`);
    assert.equal(blocked(tilted, x, y, 0.39), false, `arah ${bearing}: menembus`);
  }
});

test('mendarat di bangunan yang berdempetan: dipindah ke tempat terbuka', () => {
  const pair = buildGrid([
    [[0, 0], [10, 0], [10, 10], [0, 10]],
    [[10.5, 0], [20.5, 0], [20.5, 10], [10.5, 10]],
  ]);
  const [x, y] = nearestFree(pair, [9.8, 5]);
  assert.equal(blocked(pair, x, y), false);
  const away = y > 5 ? 2 : -2;
  assert.ok(Math.abs(move(pair, [x, y], [0, away])[1] - y - away) < 1e-6);
  assert.deepEqual(nearestFree(pair, [-5, 5]), [-5, 5]);
});

test('bidang dekat kamera tidak menjangkau lewat tembok', () => {
  const halfHeight = NEAR * Math.tan((70 / 2) * (Math.PI / 180));
  const corner = Math.hypot(NEAR, halfHeight, halfHeight * (21 / 9)); // sampai layar ultrawide
  assert.ok(corner < RADIUS, `${corner.toFixed(2)} m`);
});

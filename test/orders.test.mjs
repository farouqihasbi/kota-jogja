import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BECAK_RADIUS } from '../src/becak.js';
import { blocked, buildGrid } from '../src/collision.js';
import { arrived, arrowAngle, fare, nextDestination } from '../src/orders.js';
import { cityRings, dropPoint } from '../src/world.js';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const landmarks = read('src/landmarks.json');

test('ongkos: Rp5.000 + Rp5 per meter, dibulatkan ke ribuan', () => {
  assert.equal(fare(0), 5000);
  assert.equal(fare(1800), 14000);
  assert.equal(fare(333), 7000);
});

test('tujuan berikutnya tidak pernah tempat yang sama', () => {
  const list = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
  assert.equal(nextDestination(list, 'a', () => 0).key, 'b');
  assert.equal(nextDestination(list, 'a', () => 0.999).key, 'c');
});

test('sampai = dekat dan berhenti', () => {
  assert.equal(arrived([0, 0], 0.2, [0, 12]), true);
  assert.equal(arrived([0, 0], -0.2, [0, 12]), true);
  assert.equal(arrived([0, 0], 0.6, [0, 12]), false);
  assert.equal(arrived([0, 0], 0, [0, 12.1]), false);
});

test('panah relatif terhadap arah hadap', () => {
  assert.equal(arrowAngle([0, 0], 0, [0, 10]), 0);
  assert.ok(Math.abs(arrowAngle([0, 0], 0, [10, 0]) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(arrowAngle([0, 0], Math.PI / 2, [0, 10]) + Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(arrowAngle([0, 0], 20 * Math.PI, [10, 0]) - Math.PI / 2) < 1e-9);
});

test('ketujuh titik turun terjangkau becak dari titik awal', () => {
  const grid = buildGrid(cityRings(read('public/data/massing.json'), landmarks));
  const reached = new Set(['0,-15']);
  const queue = [[0, -15]];
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const key = `${nx},${ny}`;
      if (reached.has(key) || nx < -900 || nx > 500 || ny < -2800 || ny > 200) continue;
      if (blocked(grid, nx, ny, BECAK_RADIUS)) continue;
      reached.add(key);
      queue.push([nx, ny]);
    }
  }
  assert.equal(landmarks.length, 7);
  for (const landmark of landmarks) {
    const key = dropPoint(landmark).map((v) => Math.round(v) + 0).join(',');
    assert.ok(reached.has(key), `${landmark.key} (${key}) tak terjangkau`);
  }
});

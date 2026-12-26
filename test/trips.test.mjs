import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGrid } from '../src/collision.js';
import { arrived } from '../src/orders.js';
import { cityRings, dropPoint } from '../src/world.js';
import { findRoute, ride } from './driver.mjs';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));

test('42 perjalanan antar tujuh tempat tanpa macet', () => {
  const landmarks = read('src/landmarks.json');
  const grid = buildGrid(cityRings(read('public/data/massing.json'), landmarks, read('src/icons.json'), read('public/data/street.json')));
  for (const a of landmarks) {
    for (const b of landmarks) {
      if (a === b) continue;
      const [from, to] = [dropPoint(a), dropPoint(b)];
      const route = findRoute(grid, from, (x, y) => Math.hypot(x - to[0], y - to[1]) < 2, 2, 1.8);
      assert.ok(route, `tanpa jalur ${a.key} ke ${b.key}`);
      const seconds = ride(grid, { x: from[0], y: from[1], heading: 0 }, route, (s) => arrived([s.x, s.y], s.speed, to), 1500);
      assert.ok(seconds < 1500, `macet dari ${a.key} ke ${b.key}`);
    }
  }
});

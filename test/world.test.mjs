import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blocked, buildGrid } from '../src/collision.js';
import { cityRings } from '../src/world.js';
import { at } from '../tools/corridor.mjs';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));

test('ikon padat, dan becak lewat di tengah gapura Ketandan', () => {
  const grid = buildGrid(cityRings(read('public/data/massing.json'), read('src/landmarks.json'), read('src/icons.json')));
  assert.ok(blocked(grid, ...at(30, -1750)), 'Pasar Beringharjo');
  assert.ok(blocked(grid, ...at(-80, -1745)), 'Teras Malioboro 1');
  assert.ok(blocked(grid, ...at(-8, -1840)), 'Ngejaman');
  assert.ok(blocked(grid, ...at(12, -1609.1)) && blocked(grid, ...at(12, -1604.9)), 'tiang gapura');
  assert.equal(blocked(grid, ...at(12, -1607), 0.9), false);
});

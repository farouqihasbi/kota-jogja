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

test('ikon selatan padat, tetapi gapura, gerbang benteng, dan gapura masjid bisa dilewati', () => {
  const grid = buildGrid(cityRings(read('public/data/massing.json'), read('src/landmarks.json'), read('src/icons.json')));
  const solid = { BNI: [-296, -2052], 'Kantor Pos': [-215, -2075], 'Bank Indonesia': [-174, -2085], monumen: [-193, -2003], masjid: [-536, -2321], 'Gedung Agung': [-360, -1912], 'Siti Hinggil': [-321, -2570], 'tembok benteng': [-146, -1890] };
  for (const [name, [x, y]] of Object.entries(solid)) assert.ok(blocked(grid, x, y), name);
  const open = { 'gapura timur 1': [-258.2, -2133.2], 'gapura barat 1': [-275.8, -2131.5], 'gapura barat 2': [-281.5, -2170], 'gapura timur 2': [-262.3, -2171.7], benteng: [-149, -1917.5], masjid: [-447.6, -2331.3] };
  for (const [name, [x, y]] of Object.entries(open)) assert.equal(blocked(grid, x, y, 0.9), false, name);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blocked, buildGrid } from '../src/collision.js';
import { cityRings, dropPoint } from '../src/world.js';
import { BECAK_RADIUS } from '../src/becak.js';
import { at } from '../tools/corridor.mjs';
import { findRoute, ride } from './driver.mjs';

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

test('pagar taman Tugu menahan becak, dan becak yang menempel di pagar bisa lepas', () => {
  const landmarks = read('src/landmarks.json');
  const grid = buildGrid(cityRings(read('public/data/massing.json'), landmarks, read('src/icons.json')));
  assert.equal(blocked(grid, ...dropPoint(landmarks.find((l) => l.key === 'tugu')), 2), false, 'titik turun terlalu dekat pagar');
  const away = (x, y) => Math.hypot(x, y) > 11;
  for (let k = 0; k < 16; k += 1) {
    const a = (k * Math.PI) / 8;
    const along = (r) => [r * Math.cos(a), r * Math.sin(a)];
    assert.ok(blocked(grid, ...along(6.5)), `pagar bolong di sudut ${k}`);
    const [x, y] = along(7.05 + BECAK_RADIUS);
    const route = findRoute(grid, [x, y], away, 0.5, 1.05, 40);
    assert.ok(route, `tanpa jalur dari sudut ${k}`);
    for (const turn of [0, 1.6, 3.1, 4.7]) {
      const seconds = ride(grid, { x, y, heading: turn }, route, (s) => away(s.x, s.y), 40, 1.5);
      assert.ok(seconds < 40, `tersangkut di sudut ${k} arah ${turn}`);
    }
  }
});

test('ikon utara padat, dan sumbu dari Tugu sampai Ketandan bebas untuk becak', () => {
  const grid = buildGrid(cityRings(read('public/data/massing.json'), read('src/landmarks.json'), read('src/icons.json')));
  const solid = { gudang: [54, -27], 'golong gilig': [22, -43.5], 'gedung Tugu': [-22, 34], 'pos jaga': [-117.5, -741], 'Malioboro No. 1': [-124, -787], 'Plaza Malioboro': [-110, -1144], halte: [-20, -203] };
  for (const [name, [x, y]] of Object.entries(solid)) assert.ok(blocked(grid, x, y), name);
  for (let y = -16; y >= -1400; y -= 0.5) assert.equal(blocked(grid, ...at(0, y), 0.9), false, `sumbu terhalang di y ${y}`);
});

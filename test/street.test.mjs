import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BECAK_RADIUS, stepOff } from '../src/becak.js';
import { blocked, buildGrid } from '../src/collision.js';
import { cityRings, dropPoint } from '../src/world.js';
import { RANGE, at, axisX } from '../tools/corridor.mjs';
import { layout } from '../tools/street.mjs';
import { findRoute, ride } from './driver.mjs';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const [massing, landmarks, icons, street] = ['public/data/massing.json', 'src/landmarks.json', 'src/icons.json', 'public/data/street.json'].map(read);
const bare = buildGrid(cityRings(massing, landmarks, icons));
const grid = buildGrid(cityRings(massing, landmarks, icons, street));
const all = Object.entries(street.props).flatMap(([kind, list]) => list.map(([x, y, heading]) => ({ kind, x, y, heading })));

// Acak berbenih, supaya kegagalan bisa diulang.
let seed = 7;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

test('street.json sama dengan hasil skrip', () => assert.deepEqual(JSON.parse(JSON.stringify(layout(massing, landmarks, icons))), street));

test('jumlah perabot masuk akal', () => {
  const count = (kind) => street.props[kind].length;
  assert.ok(count('pohon') >= 60 && count('pohon') <= 110, `${count('pohon')} pohon`);
  assert.ok(count('lampu') >= 25 && count('lampu') <= 44, `${count('lampu')} lampu`);
  assert.equal(count('becak'), 3);
  assert.equal(count('papan'), 2);
});

test('perabot tidak di dalam bangunan, tidak di jalan, dan tidak di titik turun', () => {
  const drops = landmarks.map(dropPoint);
  for (const { kind, x, y } of all) {
    assert.equal(blocked(bare, x, y, 0.3), false, `${kind} ${x},${y} menabrak bangunan`);
    assert.ok(Math.abs(x - axisX(y)) > 3.8, `${kind} ${x},${y} di jalan`);
    for (const [dx, dy] of drops) assert.ok(Math.hypot(x - dx, y - dy) >= 4, `${kind} di titik turun`);
  }
});

test('celah becak minimal 2,4 m, paling jauh tiap 20 m', () => {
  for (const side of [-1, 1]) {
    let since = RANGE.north;
    let run = 0;
    for (let y = RANGE.north; y >= RANGE.south; y -= 0.1) {
      let open = true;
      for (let d = 3; d <= 6.8 && open; d += 0.2) open = !blocked(grid, ...at(side * d, y), BECAK_RADIUS);
      run = open ? run + 0.1 : 0;
      if (run >= 2.4 - 2 * BECAK_RADIUS) since = y;
      assert.ok(since - y <= 20, `sisi ${side}: tanpa celah di y ${since.toFixed(0)}..${y.toFixed(0)}`);
    }
  }
});

test('dari titik acak di trotoar becak selalu bisa kembali ke jalan', () => {
  const onRoad = (x, y) => Math.abs(x - axisX(y)) < 2;
  let tried = 0;
  while (tried < 200) {
    const y = RANGE.south + random() * (RANGE.north - RANGE.south);
    const [x] = at((random() < 0.5 ? -1 : 1) * (3.5 + random() * 8), y);
    if (blocked(grid, x, y, BECAK_RADIUS)) continue;
    const route = findRoute(grid, [x, y], onRoad, 0.5, 1.05, 60);
    if (!route) continue; // sela sempit di antara dua bangunan, bukan trotoar
    tried += 1;
    const start = { x, y, heading: random() * 2 * Math.PI };
    const seconds = ride(grid, start, route, (s) => Math.abs(s.x - axisX(s.y)) < 3, 40, 1.5);
    assert.ok(seconds < 40, `tersangkut dari ${x.toFixed(1)},${y.toFixed(1)} arah ${start.heading.toFixed(1)}`);
  }
});

test('turun dari becak di samping perabot tidak pernah terjebak di dalamnya', () => {
  for (const { x, y } of all) {
    for (let k = 0; k < 16; k += 1) {
      const a = (k * Math.PI) / 8;
      const becak = { x: x + 1.6 * Math.cos(a), y: y + 1.6 * Math.sin(a), heading: a * 3 };
      if (blocked(grid, becak.x, becak.y, BECAK_RADIUS)) continue;
      assert.equal(blocked(grid, ...stepOff(grid, becak)), false, `${x},${y} sudut ${k}`);
    }
  }
});

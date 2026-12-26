import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { BECAK_RADIUS, stepOff } from '../src/becak.js';
import { blocked, buildGrid } from '../src/collision.js';
import { cityRings, dropPoint } from '../src/world.js';
import { RANGE, at, axisX } from '../tools/corridor.mjs';
import { shelves } from '../src/patterns.js';
import { plant } from '../src/street.js';
import { layout, lineDistance } from '../tools/street.mjs';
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
    const entrances = [at(14, -1751), at(12, -1607)];
    if (kind === 'pohon') for (const [ex, ey] of entrances) assert.ok(Math.abs(y - ey) > 9 || x < axisX(y), 'pohon menutupi ikon');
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

test('tiap toko punya satu papan nama di luar dinding dan menghadap jalan', () => {
  const shops = massing.buildings.filter((b) => b.shop?.sign);
  const signs = street.signs.filter((s) => s.shop !== undefined);
  assert.deepEqual(signs.map((s) => s.shop).sort((a, b) => a - b), shops.map((b) => b.id));
  for (const sign of signs) {
    const wall = buildGrid([shops.find((b) => b.id === sign.shop).ring]);
    const ahead = (metres) => [sign.x + metres * Math.sin(sign.heading), sign.y + metres * Math.cos(sign.heading)];
    assert.equal(blocked(wall, ...ahead(0), 0.03), false, `${sign.text} di dalam dinding`);
    assert.ok(blocked(wall, ...ahead(-0.3), 0.01), `${sign.text} melayang jauh dari dinding`);
    const [x, y] = ahead(1);
    assert.ok(Math.abs(x - axisX(y)) < Math.abs(sign.x - axisX(sign.y)), `${sign.text} membelakangi jalan`);
  }
});

test('tulisan pendek, dan nama toko bukan nama bangunan asli', () => {
  const real = new Set(massing.buildings.map((b) => b.name?.toLowerCase()));
  for (const { text, shop } of street.signs) {
    assert.ok(text.length > 0 && text.length <= 28, text);
    if (shop !== undefined) assert.ok(!real.has(text.toLowerCase()), text);
  }
});

test('tidak ada tanah kosong di antara aspal dan trotoar', () => {
  const roads = massing.roads.filter((r) => r.main).map((r) => r.path);
  assert.equal(street.walks.length, 2);
  for (const walk of street.walks) {
    const inner = walk.slice(0, walk.length / 2);
    for (let i = 1; i < inner.length; i += 1) {
      for (let t = 0; t <= 1; t += 0.1) {
        const [x, y] = [0, 1].map((k) => inner[i - 1][k] + t * (inner[i][k] - inner[i - 1][k]));
        const gap = Math.min(...roads.map((path) => lineDistance(path, x, y))) - 3.5; // aspal selebar 7 m
        assert.ok(gap < -0.1, `tanah terlihat ${gap.toFixed(2)} m di ${x.toFixed(0)},${y.toFixed(0)}`);
      }
    }
  }
  for (const [x, y] of street.guides.flat()) assert.ok(Math.abs(x - axisX(y)) > 4);
});

test('becak mangkal kosong: tanpa pengayuh dan tanpa penumpang', () => {
  const template = new Group();
  const part = (name) => Object.assign(new Mesh(new BoxGeometry(), new MeshStandardMaterial()), { name });
  const driver = Object.assign(new Group(), { name: 'pengayuh' });
  driver.add(part('pengayuh_1'));
  template.add(part('badan'), driver, part('penumpang'));
  assert.equal(plant(template, [[0, 0, 0], [3, 0, 0]], false).length, 1);
});

test('semua papan nama muat di satu gambar tanpa tumpang tindih', () => {
  const cells = shelves(street.signs, 2048, 72);
  assert.equal(cells.length, street.signs.length);
  cells.forEach((a, i) => {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 2048 && a.y + a.h <= 2048);
    for (const b of cells.slice(i + 1)) {
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
    }
  });
});

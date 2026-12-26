import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { at, axisX } from '../tools/corridor.mjs';
import { frontEdges, shopOf } from '../tools/shops.mjs';
import { assemble } from '../tools/prepare.mjs';

// Kotak 8 x 10 m di timur sumbu, muka di barat.
const box = (d, y) => {
  const [x] = at(d, y);
  return [[x, y - 4], [x + 10, y - 4], [x + 10, y + 4], [x, y + 4]];
};
const building = (d = 14, y = -1500) => ({ id: 0, way: 1, ring: box(d, y), hidden: false, height: 4 });

test('sisi menghadap jalan saja', () => assert.deepEqual(frontEdges(box(14, -1500)), [3]));

test('tanpa tinggi di OSM: dua lantai', () => {
  const shop = shopOf(building(), { building: 'yes' });
  assert.equal(shop.floors, 2);
  assert.equal(shop.height, 7.6);
});

test('tinggi dan lantai dari OSM dipakai', () => {
  assert.equal(shopOf(building(), { height: '7.8' }).height, 7.8);
  const tall = shopOf(building(), { 'building:levels': '5' });
  assert.equal(tall.style, 'besar');
  assert.equal(tall.height, 19);
});

test('di luar potongan, jauh, atau disembunyikan: bukan toko', () => {
  assert.equal(shopOf(building(14, -1300), {}), null);
  assert.equal(shopOf(building(40), {}), null);
  assert.equal(shopOf({ ...building(), hidden: true }, {}), null);
});

test('di selatan Ngejaman: gedung beratap limas tanpa papan nama karangan', () => {
  const plain = shopOf(building(14, -2150), { building: 'yes' });
  assert.deepEqual([plain.style, plain.floors, plain.sign], ['limasan', 1, null]);
  assert.equal(shopOf(building(14, -2150), { 'building:levels': '5' }).style, 'besar');
  assert.equal(shopOf(building(14, -2210), {}), null);
});

test('data asli: 70-95 toko, tetangga tidak bernama sama, hasil tetap', { skip: !existsSync('data/osm.json') }, () => {
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const run = () => assemble(read('data/osm.json').elements, [...read('src/landmarks.json'), ...read('src/icons.json')]);
  const first = run();
  const { buildings } = first;
  const shops = buildings.filter((b) => b.shop);
  assert.ok(shops.length >= 70 && shops.length <= 95, `${shops.length} toko`);
  for (const b of shops) {
    assert.equal(b.height, b.shop.height);
    assert.ok(b.shop.edges.length > 0);
  }
  const middle = (b) => b.ring.reduce((sum, p) => sum + p[1], 0) / b.ring.length;
  for (const side of [-1, 1]) {
    const row = shops.filter((b) => Math.sign(b.ring[0][0] - axisX(b.ring[0][1])) === side).sort((a, b) => middle(b) - middle(a));
    row.slice(1).forEach((b, i) => assert.ok(b.shop.sign === null || b.shop.sign !== row[i].shop.sign));
  }
  assert.equal(shops.find((b) => b.way === 121643245).shop.style, 'indis');
  assert.equal(shops.find((b) => b.way === 287421357).height, 8); // museum: 15 m di OSM tidak cocok dengan foto
  assert.deepEqual(run(), first);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble } from '../tools/prepare.mjs';

const closed = [
  { lat: -7.79, lon: 110.36 }, { lat: -7.79, lon: 110.361 },
  { lat: -7.789, lon: 110.361 }, { lat: -7.79, lon: 110.36 },
];

test('assemble: id = indeks, tapak rusak dilewati, landmark disembunyikan, lebar jalan', () => {
  const { buildings, roads } = assemble([
    { type: 'way', id: 1, tags: { building: 'yes' }, geometry: closed.slice(0, 2) },
    { type: 'way', id: 2, tags: { building: 'house' }, geometry: closed },
    { type: 'way', id: 3, tags: { building: 'yes', name: 'Bangsal' }, geometry: closed },
    { type: 'way', id: 4, tags: { highway: 'primary' }, geometry: closed.slice(0, 2) },
    { type: 'way', id: 5, tags: { highway: 'service' }, geometry: closed.slice(0, 2) },
    { type: 'way', id: 6, tags: { highway: 'footway' }, geometry: closed.slice(0, 1) },
  ], [{ excludeWays: [3] }]);
  assert.deepEqual(buildings.map((b) => [b.id, b.way, b.name, b.hidden]), [[0, 2, null, false], [1, 3, 'Bangsal', true]]);
  assert.deepEqual(roads.map((r) => [r.width, r.path.length]), [[12, 2], [4, 2]]);
});

test('assemble: bangunan yang disembunyikan ikon tidak menjadi toko', () => {
  const at = (x, y) => ({ lat: -7.7829099 + y / 110574, lon: 110.3670713 + x / 110292 });
  const ring = [at(-174, -1504), at(-164, -1504), at(-164, -1496), at(-174, -1496), at(-174, -1504)];
  const element = { type: 'way', id: 9, tags: { building: 'yes' }, geometry: ring };
  assert.ok(assemble([element], []).buildings[0].shop);
  assert.equal('shop' in assemble([element], [{ excludeWays: [9] }]).buildings[0], false);
});

test('assemble: garis trotoar OSM di dalam potongan tidak digambar sebagai aspal', () => {
  const at = (x, y) => ({ lat: -7.7829099 + y / 110574, lon: 110.3670713 + x / 110292 });
  const way = (id, highway, ...geometry) => ({ type: 'way', id, tags: { highway }, geometry });
  const { roads } = assemble([
    way(1, 'footway', at(-184, -1500), at(-190, -1600)),
    way(2, 'footway', at(-500, -1500), at(-500, -1600)),
    way(357658484, 'secondary', at(-179, -1431), at(-186, -1487)),
  ], []);
  assert.deepEqual(roads.map((r) => [r.width, r.main ?? false]), [[2, false], [7, true]]);
});

test('assemble: garis trotoar dipotong di batas potongan, tidak disambung lurus', () => {
  const at = (x, y) => ({ lat: -7.7829099 + y / 110574, lon: 110.3670713 + x / 110292 });
  const geometry = [at(-150, -1300), at(-170, -1390), at(-170, -1410), at(-165, -1410), at(-165, -1390), at(-145, -1300)];
  const { roads } = assemble([{ type: 'way', id: 1, tags: { highway: 'pedestrian' }, geometry }], []);
  assert.equal(roads.length, 2);
  for (const { path } of roads) assert.ok(Math.abs(Math.min(...path.map((p) => p[1])) + 1400) < 0.1, JSON.stringify(path));
});

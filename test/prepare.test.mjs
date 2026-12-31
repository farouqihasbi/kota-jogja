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
  const geometry = [at(5, -4), at(5, -20), at(5, -40), at(10, -40), at(10, -20), at(10, -4)];
  const { roads } = assemble([{ type: 'way', id: 1, tags: { highway: 'pedestrian' }, geometry }], []);
  assert.equal(roads.length, 2);
  for (const { path } of roads) assert.ok(Math.abs(Math.min(...path.map((p) => p[1])) + 24) < 0.1, JSON.stringify(path));
});

const geo = (x, y) => ({ lat: -7.7829099 + y / 110574, lon: 110.3670713 + x / 110292 });

test('assemble: gedung dari relasi, pohon, dan pagar alun-alun', () => {
  const outer = [geo(-300, -2050), geo(-280, -2050), geo(-280, -2080), geo(-300, -2050)];
  const { buildings, roads, trees, square } = assemble([
    { type: 'node', id: 1, tags: { natural: 'tree' }, lat: geo(-240, -1950).lat, lon: geo(-240, -1950).lon },
    { type: 'way', id: 120382997, tags: { barrier: 'fence' }, geometry: [geo(-390, -2210), geo(-170, -2230), geo(-200, -2460), geo(-390, -2210)] },
    { type: 'relation', id: 6264058, tags: { building: 'yes', name: 'BNI' }, members: [{ role: 'inner', geometry: [] }, { role: 'outer', geometry: outer }] },
  ], []);
  assert.deepEqual(buildings.map((b) => [b.way, b.name, b.ring.length]), [[6264058, 'BNI', 3]]);
  assert.equal(roads.length, 0);
  assert.equal(trees.length, 1);
  assert.ok(Math.hypot(trees[0][0] + 240, trees[0][1] + 1950) < 0.1);
  assert.equal(square.length, 3);
});

test('assemble: garis pejalan kaki di plaza selatan tidak digambar sebagai aspal', () => {
  const way = (highway) => ({ type: 'way', id: 1, tags: { highway }, geometry: [geo(-200, -1915), geo(-160, -1916)] });
  assert.equal(assemble([way('footway')], []).roads.length, 0);
  assert.equal(assemble([way('service')], []).roads.length, 0); // plazanya berlantai batu
  assert.equal(assemble([way('tertiary')], []).roads.length, 1);
});

test('assemble: bangunan bawah tanah tidak berdiri di atas jalan', () => {
  const { buildings } = assemble([{ type: 'way', id: 1, tags: { building: 'underground' }, geometry: closed }], []);
  assert.deepEqual(buildings.map((b) => [b.id, b.hidden]), [[0, true]]); // tetap di daftar supaya nomor lain tidak bergeser
});

test('assemble: jalan utama dan jalur lambat Margo Utomo', () => {
  const way = (id, highway) => ({ type: 'way', id, tags: { highway }, geometry: [geo(-40, -330), geo(-50, -400)] });
  const { roads } = assemble([way(199392395, 'secondary'), way(1038206486, 'service'), way(590301378, 'service'), way(1463961970, 'service')], []);
  assert.deepEqual(roads.map((r) => [r.width, r.main]), [[7, true], [7, true], [5, true], [5, true]]);
});

test('assemble: rel dipotong di sekitar perlintasan dan tidak menjadi jalan', () => {
  const rail = (id, ...geometry) => ({ type: 'way', id, tags: { railway: 'rail' }, geometry });
  const { roads, rails } = assemble([
    rail(1, geo(-900, -750), geo(-100, -750), geo(300, -750)),
    rail(2, geo(-900, -760), geo(-500, -760)),
  ], []);
  assert.equal(roads.length, 0);
  assert.equal(rails.length, 1);
  const xs = rails[0].map((p) => p[0]);
  assert.ok(Math.abs(Math.min(...xs) + 330) < 0.1 && Math.abs(Math.max(...xs) - 130) < 0.1, xs.join());
});

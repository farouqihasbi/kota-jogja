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

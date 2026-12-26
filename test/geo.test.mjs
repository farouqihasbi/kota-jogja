import test from 'node:test';
import assert from 'node:assert/strict';
import { project, buildingHeight, toRing } from '../tools/geo.mjs';

test('project: Tugu adalah titik nol, Pagelaran 310 m barat dan 2,5 km selatan', () => {
  assert.deepEqual(project(-7.7829099, 110.3670713), [0, 0]);
  const [x, y] = project(-7.8054039, 110.364258);
  assert.ok(Math.abs(x + 310) < 5 && Math.abs(y + 2487) < 10, `${x}, ${y}`);
});

test('buildingHeight: tag kotor jatuh ke aturan berikutnya', () => {
  assert.equal(buildingHeight({ height: '12 m' }), 12);
  assert.equal(buildingHeight({ 'building:levels': '3' }), 10.5);
  assert.equal(buildingHeight({ height: '-1', 'building:levels': '2' }), 7);
  assert.equal(buildingHeight({ height: 'abc', 'building:levels': '0', building: 'house' }), 4);
  assert.equal(buildingHeight({ 'building:levels': '3;4' }), 10.5);
  assert.equal(buildingHeight({ building: 'hotel' }), 14);
  assert.equal(buildingHeight({ building: 'office' }), 5);
});

const square = [
  { lat: -7.79, lon: 110.36 }, { lat: -7.789, lon: 110.36 },
  { lat: -7.789, lon: 110.361 }, { lat: -7.79, lon: 110.361 }, { lat: -7.79, lon: 110.36 },
];
const area = (r) => r.reduce((s, [x, y], i) => {
  const [u, v] = r[(i + 1) % r.length];
  return s + x * v - u * y;
}, 0) / 2;

test('toRing: cincin tertutup searah jarum jam menjadi 4 titik berlawanan jarum jam', () => {
  const ring = toRing(square);
  assert.equal(ring.length, 4);
  assert.ok(area(ring) > 0);
});

test('toRing: tapak rusak dilewati', () => {
  assert.equal(toRing([{ lat: -7.79, lon: 110.36 }, { lat: -7.79, lon: 110.361 }]), null);
  assert.equal(toRing(square.slice(0, 4)), null, 'tidak tertutup');
  assert.equal(toRing(undefined), null);
});

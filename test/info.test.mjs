import test from 'node:test';
import assert from 'node:assert/strict';
import { label, nearest } from '../src/info.js';

test('nama OSM dipakai, selain itu jenisnya', () => {
  assert.equal(label({ name: 'Hotel X', kind: 'hotel' }), 'Hotel X');
  assert.equal(label({ name: null, kind: 'house' }), 'Rumah (tanpa nama)');
  assert.equal(label({ name: null, kind: 'yes' }), 'Bangunan (tanpa nama)');
});

test('titik terdekat hanya dalam radius', () => {
  assert.equal(nearest([0, 0], [{ x: 30, y: 0 }, { x: 10, y: 0 }]).x, 10);
  assert.equal(nearest([0, 0], [{ x: 41, y: 0 }]), null);
});

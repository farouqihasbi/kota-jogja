import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { at, axisX, heading } from '../tools/corridor.mjs';
import { lineDistance } from '../tools/geo.mjs';

test('sumbu mengikuti Jalan Malioboro', () => {
  assert.equal(axisX(-1606), -200);
  assert.ok(Math.abs(axisX(-1546.5) + 193) < 0.01);
  assert.deepEqual(at(10, -1606), [-190, -1606]);
  assert.ok(Math.abs(heading(-1546.5) - (Math.PI + Math.atan2(14, 119))) < 0.01); // selatan, condong ke barat
  assert.equal(axisX(-2041.7), -255.7); // Titik Nol
  assert.equal(axisX(-2206), -276.8); // ujung Pangurakan di alun-alun
});

test('sumbu utara mengikuti Margo Utomo dan perlintasan', () => {
  assert.equal(axisX(-332.9), -41.3);
  assert.equal(axisX(-728.4), -90.4);
  assert.equal(axisX(-779.9), -97.3);
  assert.equal(axisX(-799), -100);
  assert.equal(axisX(0), 0); // Tugu
  const { roads } = JSON.parse(readFileSync('public/data/massing.json', 'utf8'));
  for (let y = -17; y > -1400; y -= 1) {
    const off = Math.min(...roads.map((r) => lineDistance(r.path, axisX(y), y)));
    assert.ok(off < 0.4, `sumbu menyimpang ${off.toFixed(2)} m di y ${y}`);
  }
});

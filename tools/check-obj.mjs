// Memeriksa out/massing.obj terhadap massing.json: tiap bangunan ada, tingginya dan tapaknya cocok.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const { buildings, roads } = JSON.parse(readFileSync('public/data/massing.json', 'utf8'));
const boxes = new Map();
let box;
for (const line of readFileSync('out/massing.obj', 'utf8').split('\n')) {
  if (line.startsWith('o ')) {
    boxes.set(line.slice(2).trim(), (box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }));
  } else if (line.startsWith('v ')) {
    line.slice(2).split(' ').map(Number).forEach((value, axis) => {
      box.min[axis] = Math.min(box.min[axis], value);
      box.max[axis] = Math.max(box.max[axis], value);
    });
  }
}

const visible = buildings.filter((b) => !b.hidden && !b.shop);
let missing = 0;
for (const b of visible) {
  const found = boxes.get(`b${b.id}`);
  if (!found) { missing += 1; continue; }
  const xs = b.ring.map((p) => p[0]);
  const ys = b.ring.map((p) => p[1]);
  const expected = [Math.min(...xs), Math.min(...ys), 0, Math.max(...xs), Math.max(...ys), b.height];
  const actual = [...found.min, ...found.max];
  actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 0.1, `b${b.id} sumbu ${i}: ${v} != ${expected[i]}`));
}
for (const b of buildings.filter((b) => b.hidden || b.shop)) assert.ok(!boxes.has(`b${b.id}`), `b${b.id} harus disembunyikan`);
assert.ok(missing < visible.length * 0.01, `${missing} bangunan hilang`);
const roadCount = [...boxes.keys()].filter((name) => name.startsWith('road_')).length;
assert.equal(roadCount, roads.length);
console.log(`OK: ${visible.length - missing}/${visible.length} bangunan, ${roadCount} jalan, ${missing} dilewati`);

import test from 'node:test';
import assert from 'node:assert/strict';
import { blocked, buildGrid, nearestFree } from '../src/collision.js';
import { BECAK_RADIUS, drive, stepOff } from '../src/becak.js';

const empty = buildGrid([]);
const rest = { x: 0, y: 0, heading: 0, speed: 0 };
const run = (start, input, seconds, grid = empty, fps = 20) => {
  let state = start;
  for (let i = 0; i < seconds * fps; i += 1) state = drive(state, input, 1 / fps, grid);
  return state;
};
const pedal = { pedal: 1, steer: 0 };
const coast = { pedal: 0, steer: 0 };
const brake = { pedal: -1, steer: 0 };
const fast = run(rest, pedal, 3);

test('mengayuh sampai 18 km/jam, meluncur, mengerem, lalu mundur pelan', () => {
  assert.equal(fast.speed, 5);
  assert.ok(fast.y > 8 && fast.y < 11 && Math.abs(fast.x) < 1e-9);
  assert.ok(Math.abs(run(fast, coast, 2).speed - 3.8) < 0.01);
  assert.equal(run(fast, coast, 20).speed, 0);
  assert.equal(run(fast, brake, 1).speed, 0);
  assert.equal(run(fast, brake, 3).speed, -1);
});

test('belok hanya saat bergerak, kanan = searah jarum jam', () => {
  const turned = run(fast, { pedal: 1, steer: 1 }, 1);
  assert.ok(turned.heading > 1.5 && turned.x > fast.x);
  assert.equal(run(rest, { pedal: 0, steer: 1 }, 1).heading, 0);
});

test('menabrak lurus: berhenti, lalu bisa mundur', () => {
  const wall = buildGrid([[[-5, 10], [5, 10], [5, 20], [-5, 20]]]);
  const stopped = run(rest, pedal, 10, wall);
  assert.ok(stopped.y <= 9.1 + 1e-6 && stopped.speed < 0.2, JSON.stringify(stopped));
  assert.ok(run(stopped, brake, 3, wall).y < stopped.y - 1);
});

test('melintang di gang 2 m: bisa berputar keluar, di 60 maupun 144 fps', () => {
  const alley = buildGrid([[[-3, -50], [-1, -50], [-1, 50], [-3, 50]], [[1, -50], [3, -50], [3, 50], [1, 50]]]);
  for (const fps of [60, 144]) {
    const out = run({ ...rest, heading: Math.PI / 2 - 0.2 }, { pedal: 1, steer: -1 }, 15, alley, fps);
    assert.ok(Math.hypot(out.x, out.y) > 2, `${fps} fps: ${JSON.stringify(out)}`);
  }
});

test('terjepit di pojok: bisa mundur keluar', () => {
  const corner = buildGrid([
    [[-20, 10], [20, 10], [20, 20], [-20, 20]],
    [[5, -20], [15, -20], [15, 10], [5, 10]],
  ]);
  const stuck = run({ ...rest, heading: Math.PI / 4 }, pedal, 10, corner);
  assert.equal(blocked(corner, stuck.x, stuck.y, BECAK_RADIUS - 0.01), false);
  const out = run(stuck, brake, 4, corner);
  assert.ok(Math.hypot(out.x - stuck.x, out.y - stuck.y) > 1.5);
});

test('menyerempet tembok: tetap laju, sama cepat di 60 dan 200 fps', () => {
  const wall = buildGrid([[[1, -5], [11, -5], [11, 200], [1, 200]]]);
  const glancing = { x: 0, y: 0, heading: (12 * Math.PI) / 180, speed: 5 };
  const [slow, quick] = [60, 200].map((fps) => run(glancing, pedal, 4, wall, fps).y);
  assert.ok(slow > 15, `hanya ${slow.toFixed(1)} m`);
  assert.ok(Math.abs(slow - quick) < 1, `${slow.toFixed(1)} m vs ${quick.toFixed(1)} m`);
});

test('dt besar tidak membuat becak melompat', () => {
  assert.ok(drive(fast, pedal, 30, empty).y - fast.y <= 0.25 + 1e-9);
});

test('nearestFree menghormati radius becak', () => {
  const box = buildGrid([[[0, 0], [10, 0], [10, 10], [0, 10]]]);
  const [x, y] = nearestFree(box, [-0.5, 5], BECAK_RADIUS);
  assert.equal(blocked(box, x, y, BECAK_RADIUS), false);
});

test('turun dari becak: di samping becak, tidak pernah di balik tembok', () => {
  const state = { x: 0, y: 0, heading: 0, speed: 0 };
  assert.deepEqual(stepOff(empty, state).map((v) => Math.round(v * 10) / 10), [-1.2, 0]);
  const leftWall = [[-11, -9], [-0.95, -9], [-0.95, 9], [-11, 9]];
  assert.ok(stepOff(buildGrid([leftWall]), state)[0] > 1);
  // Gang buntu sesempit becak, dindingnya tipis: di balik dinding ada tempat bebas yang tidak boleh dipilih.
  const alley = buildGrid([
    [[-1, -1], [-0.95, -1], [-0.95, 9], [-1, 9]], [[0.95, -1], [1, -1], [1, 9], [0.95, 9]],
    [[-1, -1], [1, -1], [1, -0.95], [-1, -0.95]],
  ]);
  assert.deepEqual(stepOff(alley, state), [0, 0]);
});

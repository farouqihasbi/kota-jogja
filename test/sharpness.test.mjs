import test from 'node:test';
import assert from 'node:assert/strict';
import { createSharpness } from '../src/sharpness.js';

const play = (tick, fps, seconds) => {
  let ratio;
  for (let i = 0; i < fps * seconds; i += 1) ratio = tick(1 / fps);
  return ratio;
};

test('patah-patah sesaat dan layar 30 Hz tidak mengaburkan gambar', () => {
  const tick = createSharpness(1.5);
  assert.equal(play(tick, 12, 2), 1.5);
  assert.equal(play(tick, 30, 60), 1.5);
});

test('laptop kewalahan: ketajaman turun bertahap, paling rendah 0,75', () => {
  assert.equal(play(createSharpness(1.5), 20, 4), 1.25);
  assert.equal(play(createSharpness(1.5), 20, 60), 0.75);
  assert.equal(play(createSharpness(1.5), 4, 60), 0.75);
});

test('pulih setelah lancar, tapi tidak bolak-balik', () => {
  const tick = createSharpness(1.5);
  assert.equal(play(tick, 20, 4), 1.25);
  assert.equal(play(tick, 60, 15), 1.5);
  assert.equal(play(tick, 20, 4), 1.25);
  assert.equal(play(tick, 60, 60), 1.25);
});

test('tab yang ditinggal lama tidak dihitung', () => {
  const tick = createSharpness(1);
  for (let i = 0; i < 10; i += 1) assert.equal(tick(5), 1);
});

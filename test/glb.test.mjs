import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function readGlb(path) {
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8'));
  return { file, json, bin: file.subarray(28 + jsonLength) };
}

test('city.glb: ringan, ber-ID bangunan, dan seukuran koridor', () => {
  const { file, json, bin } = readGlb('public/models/city.glb');
  assert.ok(file.length < 30e6, `${file.length} byte`);
  const primitives = json.meshes.flatMap((mesh) => mesh.primitives);
  assert.ok(primitives.length < 20, `${primitives.length} primitive`);
  for (const name of ['buildings', 'roads', 'ground']) {
    assert.ok(json.nodes.some((node) => node.name === name), `node ${name}`);
  }

  const node = json.nodes.find((n) => n.name === 'buildings');
  const ids = new Set();
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const { attributes } of json.meshes[node.mesh].primitives) {
    const position = json.accessors[attributes.POSITION];
    position.min.forEach((v, i) => { min[i] = Math.min(min[i], v); });
    position.max.forEach((v, i) => { max[i] = Math.max(max[i], v); });
    const bid = json.accessors[attributes._BID];
    assert.equal(bid.componentType, 5126, '_BID harus FLOAT');
    const view = json.bufferViews[bid.bufferView];
    const start = (view.byteOffset ?? 0) + (bid.byteOffset ?? 0);
    for (let i = 0; i < bid.count; i += 1) ids.add(bin.readFloatLE(start + i * (view.byteStride ?? 4)));
  }

  const { buildings } = JSON.parse(readFileSync('public/data/massing.json', 'utf8'));
  assert.deepEqual([...ids].sort((a, b) => a - b), buildings.filter((b) => !b.hidden).map((b) => b.id));
  // Bentang harus sama dengan data: menangkap salah satuan, sumbu tertukar, dan cermin (selatan = +Z).
  const points = buildings.filter((b) => !b.hidden).flatMap((b) => b.ring);
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => -p[1]);
  const limit = (list, pick) => list.reduce((a, b) => pick(a, b));
  const expected = [limit(xs, Math.min), limit(xs, Math.max), limit(zs, Math.min), limit(zs, Math.max)];
  [min[0], max[0], min[2], max[2]].forEach((v, i) => {
    assert.ok(Math.abs(v - expected[i]) < 0.5, `bentang ${i}: ${v} != ${expected[i]}`);
  });
  assert.ok(max[1] < 100 && min[1] > -0.01, `tinggi ${min[1]}..${max[1]}`);
});

test('landmarks.glb: Tugu, stasiun, dan Pagelaran ada di tempatnya', () => {
  const { json } = readGlb('public/models/landmarks.glb');
  const boundsOf = (name) => {
    const node = json.nodes.find((n) => n.name === name);
    assert.ok(node, `node ${name}`);
    const accessors = json.meshes[node.mesh].primitives.map((p) => json.accessors[p.attributes.POSITION]);
    return {
      min: [0, 1, 2].map((i) => Math.min(...accessors.map((a) => a.min[i]))),
      max: [0, 1, 2].map((i) => Math.max(...accessors.map((a) => a.max[i]))),
    };
  };
  const middle = (b, i) => (b.min[i] + b.max[i]) / 2;

  const tugu = boundsOf('tugu');
  assert.ok(tugu.max[1] > 14 && tugu.max[1] < 16, `tinggi Tugu ${tugu.max[1]}`);
  assert.ok(Math.abs(middle(tugu, 0)) < 0.2 && Math.abs(middle(tugu, 2)) < 0.2);

  const { buildings } = JSON.parse(readFileSync('public/data/massing.json', 'utf8'));
  for (const [name, way] of [['stasiun', 292847500], ['pagelaran', 337341514]]) {
    const building = buildings.find((b) => b.way === way);
    assert.ok(building.hidden, `balok generik ${name} harus disembunyikan`);
    const xs = building.ring.map((p) => p[0]);
    const zs = building.ring.map((p) => -p[1]);
    const bounds = boundsOf(name);
    assert.ok(Math.abs(middle(bounds, 0) - (Math.min(...xs) + Math.max(...xs)) / 2) < 5, `${name} x`);
    assert.ok(Math.abs(middle(bounds, 2) - (Math.min(...zs) + Math.max(...zs)) / 2) < 5, `${name} z`);
  }
});

test('becak.glb: ukuran Perda DIY 5/2016, menghadap -Z, roda berputar di porosnya', () => {
  const { file, json } = readGlb('public/models/becak.glb');
  assert.ok(file.length < 2e6, `${file.length} byte`);
  const total = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  const parts = {};
  for (const name of ['badan', 'roda-kiri', 'roda-kanan', 'roda-belakang']) {
    const node = json.nodes.find((n) => n.name === name);
    assert.ok(node, `node ${name}`);
    const at = node.translation ?? [0, 0, 0];
    const boxes = json.meshes[node.mesh].primitives.map((p) => json.accessors[p.attributes.POSITION]);
    const min = [0, 1, 2].map((i) => Math.min(...boxes.map((b) => b.min[i])));
    const max = [0, 1, 2].map((i) => Math.max(...boxes.map((b) => b.max[i])));
    parts[name] = at;
    if (name !== 'badan') {
      min.forEach((v, i) => assert.ok(Math.abs(v + max[i]) < 0.02, `${name}: poros tidak di tengah`));
      assert.ok(Math.abs(at[1] + min[1]) < 0.02, `${name}: tidak menapak tanah`);
      assert.ok(at[1] > 0.25 && at[1] < 0.4, `${name}: tinggi poros ${at[1]}`);
    }
    for (const i of [0, 1, 2]) {
      total.min[i] = Math.min(total.min[i], at[i] + min[i]);
      total.max[i] = Math.max(total.max[i], at[i] + max[i]);
    }
  }
  assert.ok(json.nodes.some((n) => n.name === 'pengayuh'), 'gim menyembunyikan node ini');
  assert.ok(parts['roda-kiri'][0] < 0 && parts['roda-kanan'][0] > 0);
  assert.ok(parts['roda-kiri'][2] < 0 && parts['roda-kanan'][2] < 0 && parts['roda-belakang'][2] > 0);
  const [width, height, length] = [0, 1, 2].map((i) => total.max[i] - total.min[i]);
  assert.ok(width > 0.9 && width < 1.1, `lebar ${width}`);
  assert.ok(length > 2.2 && length < 2.4, `panjang ${length}`);
  assert.ok(height > 1.4 && height < 1.6, `tinggi ${height}`);
  assert.ok(Math.abs(total.min[2] + total.max[2]) < 0.1, 'titik nol harus di tengah becak');
});

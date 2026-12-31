import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { PLAZA, REACH, gap, split } from '../src/street.js';
import { RANGE, axisX } from '../tools/corridor.mjs';

function readGlb(path) {
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8'));
  return { file, json, bin: file.subarray(28 + jsonLength) };
}

// ID bangunan dan bentang satu node ber-_BID.
function buildingsIn({ json, bin }, name) {
  const node = json.nodes.find((n) => n.name === name);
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
  return { ids: [...ids].sort((x, y) => x - y), min, max };
}

// Bentang harus sama dengan data: menangkap salah satuan, sumbu tertukar, dan cermin (selatan = +Z).
function assertSpan({ min, max }, buildings, slack) {
  const points = buildings.flatMap((b) => b.ring);
  const limit = (values, pick) => values.reduce((x, y) => pick(x, y));
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => -p[1]);
  const expected = [limit(xs, Math.min), limit(xs, Math.max), limit(zs, Math.min), limit(zs, Math.max)];
  [min[0], max[0], min[2], max[2]].forEach((v, i) => {
    assert.ok(Math.abs(v - expected[i]) < slack, `bentang ${i}: ${v} != ${expected[i]}`);
  });
}

const massing = JSON.parse(readFileSync('public/data/massing.json', 'utf8')).buildings;
const materials = (json) => json.materials.map((m) => m.name);
const triangles = (json, name) => json.meshes[json.nodes.find((n) => n.name === name).mesh].primitives
  .reduce((sum, p) => sum + json.accessors[p.indices].count / 3, 0);

test('city.glb: ringan, ber-ID bangunan, dan seukuran koridor', () => {
  const { file, json, bin } = readGlb('public/models/city.glb');
  assert.ok(file.length < 30e6, `${file.length} byte`);
  const primitives = json.meshes.flatMap((mesh) => mesh.primitives);
  assert.ok(primitives.length < 20, `${primitives.length} primitive`);
  for (const name of ['buildings', 'roads', 'ground']) {
    assert.ok(json.nodes.some((node) => node.name === name), `node ${name}`);
  }

  const found = buildingsIn({ json, bin }, 'buildings');
  const plain = massing.filter((b) => !b.hidden && !b.shop);
  assert.deepEqual(found.ids, plain.map((b) => b.id));
  assertSpan(found, plain, 0.5);
  assert.ok(found.max[1] < 100 && found.min[1] > -0.01, `tinggi ${found.min[1]}..${found.max[1]}`);
  for (const name of ['atap', 'dinding']) assert.ok(materials(json).includes(name), name);
});

test('shops.glb: semua toko, ringan, dan di tapaknya', () => {
  const { file, json, bin } = readGlb('public/models/shops.glb');
  const shops = massing.filter((b) => b.shop);
  const found = buildingsIn({ json, bin }, 'shops');
  assert.deepEqual(found.ids, shops.map((b) => b.id));
  assertSpan(found, shops, 1.6);
  assert.ok(found.max[1] < 30 && found.min[1] > -0.01, `tinggi ${found.min[1]}..${found.max[1]}`);
  assert.ok(file.length < 4e6, `${file.length} byte`);
  assert.ok(materials(json).length <= 14, materials(json).join());
  assert.ok(triangles(json, 'shops') / shops.length <= 900, `${triangles(json, 'shops') / shops.length} segitiga per toko`);
});

const boundsOf = (json, name) => {
  const node = json.nodes.find((n) => n.name === name);
  assert.ok(node, `node ${name}`);
  const accessors = json.meshes[node.mesh].primitives.map((p) => json.accessors[p.attributes.POSITION]);
  return {
    min: [0, 1, 2].map((i) => Math.min(...accessors.map((a) => a.min[i]))),
    max: [0, 1, 2].map((i) => Math.max(...accessors.map((a) => a.max[i]))),
  };
};
const middle = (b, i) => (b.min[i] + b.max[i]) / 2;

test('landmarks.glb: Tugu, stasiun, dan Pagelaran ada di tempatnya', () => {
  const { json } = readGlb('public/models/landmarks.glb');
  const tugu = boundsOf(json, 'tugu');
  assert.ok(tugu.max[1] > 14 && tugu.max[1] < 16, `tinggi Tugu ${tugu.max[1]}`);
  assert.ok(Math.abs(middle(tugu, 0)) < 0.2 && Math.abs(middle(tugu, 2)) < 0.2);

  const { buildings } = JSON.parse(readFileSync('public/data/massing.json', 'utf8'));
  for (const [name, way] of [['stasiun', 292847500], ['pagelaran', 337341514]]) {
    const building = buildings.find((b) => b.way === way);
    assert.ok(building.hidden, `balok generik ${name} harus disembunyikan`);
    const xs = building.ring.map((p) => p[0]);
    const zs = building.ring.map((p) => -p[1]);
    const bounds = boundsOf(json, name);
    assert.ok(Math.abs(middle(bounds, 0) - (Math.min(...xs) + Math.max(...xs)) / 2) < 5, `${name} x`);
    // Pagelaran memanjang ke selatan sampai bangsal terbuka di depan Siti Hinggil.
    if (name === 'pagelaran') assert.ok(Math.abs(bounds.min[2] - Math.min(...zs)) < 6, `muka ${name} ${bounds.min[2]}`);
    else assert.ok(Math.abs(middle(bounds, 2) - (Math.min(...zs) + Math.max(...zs)) / 2) < 5, `${name} z`);
  }
});

test('landmarks.glb: semua ikon ada, setinggi foto, dan di tempatnya', () => {
  const { file, json } = readGlb('public/models/landmarks.glb');
  assert.ok(file.length < 7e6, `${file.length} byte`);
  const total = json.nodes.filter((n) => n.mesh !== undefined).reduce((sum, n) => sum + triangles(json, n.name), 0);
  assert.ok(total < 160e3, `${total} segitiga`);
  const heights = {
    tugu: [14.5, 15.5],
    'gapura-ketandan': [8, 9], beringharjo: [10, 12], 'teras-malioboro': [15, 18], ngejaman: [3.3, 3.9],
    vredeburg: [7, 21], 'gedung-agung': [12, 15], bni: [18, 21], 'bank-indonesia': [17, 21], 'kantor-pos': [12, 15],
    monumen: [11, 12], pangurakan: [5, 7], 'masjid-gedhe': [21, 24], 'siti-hinggil': [10, 14],
  };
  const icons = JSON.parse(readFileSync('src/icons.json', 'utf8'));
  assert.deepEqual(icons.map((i) => i.key), Object.keys(heights));
  for (const { key, solidRings } of icons) {
    const bounds = boundsOf(json, key);
    const [low, high] = heights[key];
    assert.ok(bounds.max[1] >= low && bounds.max[1] <= high, `tinggi ${key} ${bounds.max[1]}`);
    const points = solidRings.flat();
    for (const [axis, values] of [[0, points.map((p) => p[0])], [2, points.map((p) => -p[1])]]) {
      const [least, most] = [Math.min(...values), Math.max(...values)];
      if (key === 'vredeburg') assert.ok(bounds.min[axis] > least - 3, `${key} keluar dari tembok`); // atap di dalam benteng ikut
      else assert.ok(Math.abs(middle(bounds, axis) - (least + most) / 2) < 3, `${key}: ${middle(bounds, axis)} != ${(least + most) / 2}`);
    }
  }
  assert.ok(boundsOf(json, 'pagelaran').max[1] > 12 && boundsOf(json, 'pagelaran').max[1] < 15);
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
  for (const name of ['pengayuh', 'penumpang']) assert.ok(json.nodes.some((n) => n.name === name), `node ${name}`);
  assert.ok(parts['roda-kiri'][0] < 0 && parts['roda-kanan'][0] > 0);
  assert.ok(parts['roda-kiri'][2] < 0 && parts['roda-kanan'][2] < 0 && parts['roda-belakang'][2] > 0);
  const [width, height, length] = [0, 1, 2].map((i) => total.max[i] - total.min[i]);
  assert.ok(width > 0.9 && width < 1.1, `lebar ${width}`);
  assert.ok(length > 2.2 && length < 2.4, `panjang ${length}`);
  assert.ok(height > 1.4 && height < 1.6, `tinggi ${height}`);
  assert.ok(Math.abs(total.min[2] + total.max[2]) < 0.1, 'titik nol harus di tengah becak');
});

test('props.glb: delapan perabot ringan yang berdiri di titik nol', () => {
  const { file, json } = readGlb('public/models/props.glb');
  assert.ok(file.length < 1.5e6, `${file.length} byte`);
  for (const [name, most] of [['lampu', 900], ['bangku', 450], ['bola', 100], ['bak', 900], ['pohon', 1100], ['papan', 200], ['beringin', 2500], ['pagar', 200]]) {
    const bounds = boundsOf(json, name);
    assert.ok(triangles(json, name) <= most, `${name}: ${triangles(json, name)} segitiga`);
    assert.ok(Math.abs(bounds.min[1]) < 0.1, `${name} tidak menapak: ${bounds.min[1]}`);
    assert.ok(bounds.min[1] - PLAZA < 0.04, `${name} mengambang ${bounds.min[1] - PLAZA} m di atas plaza`);
    if (!['pohon', 'beringin', 'pagar'].includes(name)) assert.ok(Math.abs(middle(bounds, 0)) < 0.1, `${name} tidak di tengah`);
  }
  for (const { material, attributes } of json.meshes.flatMap((mesh) => mesh.primitives)) {
    if (json.materials[material].name === 'daun') assert.ok('TEXCOORD_0' in attributes, 'daun tanpa koordinat tekstur');
  }
});

test('anggaran seluruh gim: unduhan di bawah 30 MB, adegan di bawah 900 ribu segitiga', () => {
  const files = ['public/models', 'public/data'].flatMap((folder) => readdirSync(folder).map((name) => `${folder}/${name}`));
  const bytes = files.reduce((sum, path) => sum + statSync(path).size, 0);
  assert.ok(bytes < 30e6, `${bytes} byte`);

  const all = (json) => json.nodes.filter((n) => n.mesh !== undefined && n.name !== 'pengayuh').reduce((sum, n) => sum + triangles(json, n.name), 0);
  const { props } = JSON.parse(readFileSync('public/data/street.json', 'utf8'));
  const [city, shops, landmarks, becak, items] = ['city', 'shops', 'landmarks', 'becak', 'props'].map((name) => readGlb(`public/models/${name}.glb`).json);
  const models = all(city) + all(shops) + all(landmarks) + all(becak);
  for (let y = RANGE.north; y >= RANGE.south; y -= 100) {
    const here = { x: axisX(y), z: -y };
    const furniture = Object.entries(props).reduce((sum, [kind, list]) => {
      const drawn = split(list).filter((group) => gap(group, here) < (REACH[kind] ?? Infinity)).flat().length;
      return sum + drawn * (kind === 'becak' ? all(becak) : triangles(items, kind));
    }, 0);
    assert.ok(models + furniture < 900e3, `${models + furniture} segitiga di y ${y}`);
  }
});

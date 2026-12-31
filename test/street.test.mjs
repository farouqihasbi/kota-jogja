import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { BECAK_RADIUS, stepOff } from '../src/becak.js';
import { blocked, buildGrid } from '../src/collision.js';
import { cityRings, dropPoint } from '../src/world.js';
import { RANGE, at, axisX } from '../tools/corridor.mjs';
import { SIGNS, shelves } from '../src/patterns.js';
import { REACH, STRETCH, gap, plant, reveal, split } from '../src/street.js';
import { lineDistance } from '../tools/geo.mjs';
import { layout } from '../tools/street.mjs';
import { findRoute, ride } from './driver.mjs';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const [massing, landmarks, icons, street] = ['public/data/massing.json', 'src/landmarks.json', 'src/icons.json', 'public/data/street.json'].map(read);
const bare = buildGrid(cityRings(massing, landmarks, icons));
const grid = buildGrid(cityRings(massing, landmarks, icons, street));
const all = Object.entries(street.props).flatMap(([kind, list]) => list.map(([x, y, heading]) => ({ kind, x, y, heading })));

// Acak berbenih, supaya kegagalan bisa diulang.
let seed = 7;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Dibandingkan sebagai teks: selisih deepEqual untuk berkas sebesar ini menghabiskan memori.
test('street.json sama dengan hasil skrip', () => {
  assert.ok(JSON.stringify(layout(massing, landmarks, icons)) === JSON.stringify(street), 'street.json usang; jalankan node tools/street.mjs');
});

test('pola perabot ruas selatan tidak bergeser saat RANGE diperpanjang', () => {
  for (const kind of ['bak', 'bola']) {
    const offsets = { bak: [3], bola: [8, 9.5, 11, 12.5] }[kind];
    const row = street.props[kind].filter(([x, y]) => y < -1400 && y > -1720 && Math.abs(x - axisX(y)) < 5);
    assert.ok(row.length > 20);
    for (const [, y] of row) assert.ok(offsets.some((o) => Math.abs(((-1400 - y) % 20) - o) < 0.02), `${kind} di y ${y}`);
  }
});

test('jumlah perabot masuk akal', () => {
  const count = (kind) => street.props[kind].length;
  assert.ok(count('pohon') >= 110 && count('pohon') <= 170, `${count('pohon')} pohon`);
  assert.ok(count('lampu') >= 60 && count('lampu') <= 120, `${count('lampu')} lampu`);
  assert.equal(count('becak'), 3);
  assert.equal(count('papan'), 3);
  assert.ok(count('beringin') >= 8 && count('beringin') <= 20, `${count('beringin')} beringin`);
  assert.ok(count('pagar') >= 300 && count('pagar') <= 700, `${count('pagar')} pagar`);
});

test('perabot tidak di dalam bangunan, tidak di jalan, dan tidak di titik turun', () => {
  const drops = landmarks.map(dropPoint);
  for (const { kind, x, y } of all) {
    assert.equal(blocked(bare, x, y, 0.3), false, `${kind} ${x},${y} menabrak bangunan`);
    for (const { path, width } of massing.roads) assert.ok(lineDistance(path, x, y) > width / 2, `${kind} ${x},${y} di jalan`);
    for (const [dx, dy] of drops) assert.ok(Math.hypot(x - dx, y - dy) >= 4, `${kind} di titik turun`);
    const entrances = [at(14, -1751), at(12, -1607)];
    if (kind === 'pohon') for (const [ex, ey] of entrances) assert.ok(Math.abs(y - ey) > 9 || x < axisX(y), 'pohon menutupi ikon');
  }
});

test('celah becak minimal 2,4 m, paling jauh tiap 20 m trotoar', () => {
  const free = (where, side, y) => {
    for (let d = 3; d <= 6.8; d += 0.2) if (blocked(where, ...at(side * d, y), BECAK_RADIUS)) return false;
    return true;
  };
  for (const side of [-1, 1]) {
    let shut = 0; // m trotoar sejak celah terakhir; yang disempitkan bangunan (barat y -1148..-1210) tidak dihitung
    let run = 0;
    for (let y = RANGE.north; y >= RANGE.south; y -= 0.1) {
      const open = free(grid, side, y);
      run = open ? run + 0.1 : 0;
      if (run >= 2.4 - 2 * BECAK_RADIUS) shut = 0;
      else if (open || free(bare, side, y)) shut += 0.1;
      assert.ok(shut <= 20, `sisi ${side}: ${shut.toFixed(0)} m tanpa celah di utara y ${y.toFixed(0)}`);
    }
  }
});

test('dari titik acak di trotoar becak selalu bisa kembali ke jalan', () => {
  const onRoad = (x, y) => Math.abs(x - axisX(y)) < 2;
  let [tried, closed] = [0, 0];
  while (tried < 200) {
    const y = RANGE.south + random() * (RANGE.north - RANGE.south);
    const [x] = at((random() < 0.5 ? -1 : 1) * (3.5 + random() * 8), y);
    if (blocked(grid, x, y, BECAK_RADIUS)) continue;
    const route = findRoute(grid, [x, y], onRoad, 0.5, 1.05, 60);
    if (!route) { // sela sempit di antara dua bangunan, bukan trotoar
      closed += 1;
      assert.ok(closed <= 20, `${closed} titik tanpa jalur, terakhir ${x.toFixed(1)},${y.toFixed(1)}`);
      continue;
    }
    tried += 1;
    const start = { x, y, heading: random() * 2 * Math.PI };
    const seconds = ride(grid, start, route, (s) => Math.abs(s.x - axisX(s.y)) < 3, 40, 1.5);
    assert.ok(seconds < 40, `tersangkut dari ${x.toFixed(1)},${y.toFixed(1)} arah ${start.heading.toFixed(1)}`);
  }
});

test('turun dari becak di samping perabot tidak pernah terjebak di dalamnya', () => {
  for (const { x, y } of all) {
    for (let k = 0; k < 16; k += 1) {
      const a = (k * Math.PI) / 8;
      const becak = { x: x + 1.6 * Math.cos(a), y: y + 1.6 * Math.sin(a), heading: a * 3 };
      if (blocked(grid, becak.x, becak.y, BECAK_RADIUS)) continue;
      assert.equal(blocked(grid, ...stepOff(grid, becak)), false, `${x},${y} sudut ${k}`);
    }
  }
});

test('tiap toko punya satu papan nama di luar dinding dan menghadap jalan', () => {
  const shops = massing.buildings.filter((b) => b.shop?.sign);
  const signs = street.signs.filter((s) => s.shop !== undefined);
  assert.deepEqual(signs.map((s) => s.shop).sort((a, b) => a - b), shops.map((b) => b.id));
  for (const sign of signs) {
    const wall = buildGrid([shops.find((b) => b.id === sign.shop).ring]);
    const ahead = (metres) => [sign.x + metres * Math.sin(sign.heading), sign.y + metres * Math.cos(sign.heading)];
    assert.equal(blocked(wall, ...ahead(0), 0.03), false, `${sign.text} di dalam dinding`);
    assert.ok(blocked(wall, ...ahead(-0.3), 0.01), `${sign.text} melayang jauh dari dinding`);
    const [x, y] = ahead(1);
    assert.ok(Math.abs(x - axisX(y)) < Math.abs(sign.x - axisX(sign.y)), `${sign.text} membelakangi jalan`);
  }
});

test('tulisan pendek, dan nama toko bukan nama bangunan asli', () => {
  const real = new Set(massing.buildings.map((b) => b.name?.toLowerCase()));
  for (const { text, shop } of street.signs) {
    assert.ok(text.length > 0 && text.length <= 28, text);
    if (shop !== undefined) assert.ok(!real.has(text.toLowerCase()), text);
  }
});

test('tidak ada tanah kosong di antara aspal dan trotoar', () => {
  const roads = massing.roads.filter((r) => r.main).map((r) => r.path);
  assert.equal(street.walks.length, 2);
  for (const walk of street.walks) {
    const inner = walk.slice(0, walk.length / 2);
    for (let i = 1; i < inner.length; i += 1) {
      for (let t = 0; t <= 1; t += 0.1) {
        const [x, y] = [0, 1].map((k) => inner[i - 1][k] + t * (inner[i][k] - inner[i - 1][k]));
        const gap = Math.min(...roads.map((path) => lineDistance(path, x, y))) - 3.5; // aspal selebar 7 m
        assert.ok(gap < -0.1, `tanah terlihat ${gap.toFixed(2)} m di ${x.toFixed(0)},${y.toFixed(0)}`);
      }
    }
  }
  for (const [x, y] of street.guides.flat()) assert.ok(Math.abs(x - axisX(y)) > 4);
});

test('becak mangkal kosong: tanpa pengayuh dan tanpa penumpang', () => {
  const template = new Group();
  const part = (name) => Object.assign(new Mesh(new BoxGeometry(), new MeshStandardMaterial()), { name });
  const driver = Object.assign(new Group(), { name: 'pengayuh' });
  driver.add(part('pengayuh_1'));
  template.add(part('badan'), driver, part('penumpang'));
  assert.equal(plant(template, [[0, 0, 0], [3, 0, 0]], false).length, 1);
});

test('perabot dipecah per ruas tanpa ada yang hilang atau ganda', () => {
  for (const [kind, places] of Object.entries(street.props)) {
    const groups = split(places);
    assert.deepEqual(groups.flat().map(String).sort(), places.map(String).sort(), kind);
    for (const group of groups) {
      const ys = group.map(([, y]) => y);
      assert.ok(Math.max(...ys) - Math.min(...ys) <= STRETCH, `${kind} sepanjang ${Math.max(...ys) - Math.min(...ys)} m`);
    }
  }
});

test('perabot jauh disembunyikan dan muncul saat didekati', () => {
  const template = new Group();
  template.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
  const meshes = plant(template, [[0, -10, 0], [0, -20, 0], [0, -500, 0]], false, REACH.bola);
  const seen = () => meshes.map((mesh) => mesh.visible);
  assert.equal(meshes.length, 2);
  reveal(meshes, { x: 0, z: 10 });
  assert.deepEqual(seen(), [true, false]);
  reveal(meshes, { x: 0, z: 500 - REACH.bola + 1 }); // jarak ke tepi ruas, bukan ke tengahnya
  assert.deepEqual(seen(), [false, true]);
  const always = plant(template, [[0, -10, 0]], false);
  reveal(always, { x: 0, z: 9000 });
  assert.equal(always[0].visible, true);
  assert.equal(gap([[0, -10], [30, -20]], { x: 34, z: 23 }), 5);
});

test('semua papan nama muat di satu gambar; yang sama berbagi tempat, yang lain tidak tumpang tindih', () => {
  // Seluruh koridor punya sekitar tiga kali toko ruas selatan, dengan 16 nama yang sama dan lebar yang beragam.
  const more = [0.3, 0.9].flatMap((shift) => street.signs.map((s) => (s.shop === undefined ? s : { ...s, width: Math.min(7, s.width + shift) })));
  const signs = [...street.signs, ...more];
  const cells = shelves(signs, SIGNS, 72);
  assert.equal(cells.length, signs.length);
  signs.forEach((sign, i) => {
    const { w, h } = cells[i];
    assert.ok(Math.abs(w / h / (sign.width / sign.height) - 1) < 0.2, `${sign.text} melar`);
    signs.forEach((other, j) => {
      if (cells[i] === cells[j]) assert.deepEqual([sign.text, sign.colour, sign.ink], [other.text, other.colour, other.ink]);
    });
  });
  const unique = [...new Set(cells)];
  unique.forEach((a, i) => {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= SIGNS && a.y + a.h <= SIGNS);
    for (const b of unique.slice(i + 1)) {
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
    }
  });
});

test('pagar alun-alun menahan becak, kecuali di empat gerbangnya', () => {
  const ring = massing.square;
  const gates = [];
  ring.forEach(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length];
    const length = Math.hypot(bx - ax, by - ay);
    for (let s = 0; s < length; s += 0.5) {
      const [x, y] = [ax + ((bx - ax) * s) / length, ay + ((by - ay) * s) / length];
      if (!blocked(grid, x, y, BECAK_RADIUS) && !gates.some(([gx, gy]) => Math.hypot(gx - x, gy - y) < 10)) gates.push([x, y]);
    }
  });
  assert.equal(gates.length, 4, `${gates.length} celah`);
  // Lurus dari ujung Pangurakan ke depan Pagelaran, lewat di antara dua beringin.
  const route = findRoute(grid, [-278, -2211], (x, y) => Math.hypot(x + 310, y + 2450) < 2, 1, 1.4, 60);
  assert.ok(route, 'lapangan tidak bisa diseberangi');
});

test('becak yang masuk lapangan atau pagar beringin selalu bisa keluar', () => {
  const leaves = (start, done, size, room) => {
    const route = findRoute(grid, start, done, size, room, 250);
    assert.ok(route, `terkurung di ${start}`);
    assert.ok(ride(grid, { x: start[0], y: start[1], heading: random() * 6.28 }, route, (s) => done(s.x, s.y), 300, 3) < 300, `macet dari ${start}`);
  };
  for (const [x, y] of street.props.beringin.slice(0, 2)) leaves([x + 3.5, y + 3.5], (px, py) => Math.hypot(px - x, py - y) > 13, 0.25, 0.95);
  for (let k = 0; k < 10; k += 1) {
    const start = [-385 + random() * 185, -2435 + random() * 200];
    const fenced = street.props.beringin.slice(0, 2).some(([x, y]) => Math.hypot(start[0] - x, start[1] - y) < 12); // sudah diuji di atas
    if (!fenced && !blocked(grid, ...start, 1.4)) leaves(start, (px, py) => Math.hypot(px + 278, py + 2205) < 3, 1, 1.4);
  }
});

test('cincin tanah tidak menyilang dirinya sendiri', () => {
  const side = ([ax, ay], [bx, by], [cx, cy]) => Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  for (const [name, rings] of Object.entries(street.grounds)) {
    assert.ok(rings.length > 0, name);
    for (const ring of rings) {
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        for (let j = i + 2; j < ring.length; j += 1) {
          if (i === 0 && j === ring.length - 1) continue;
          const [c, d] = [ring[j], ring[(j + 1) % ring.length]];
          assert.ok(side(a, b, c) === side(a, b, d) || side(c, d, a) === side(c, d, b), `${name}: sisi ${i} dan ${j}`);
        }
      });
    }
  }
});

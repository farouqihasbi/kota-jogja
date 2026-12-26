// Menempatkan perabot di trotoar potongan yang dirinci. Letak mengikuti pola di foto, bukan titik OSM (tidak ada).
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { blocked, buildGrid } from '../src/collision.js';
import { cityRings, dropPoint } from '../src/world.js';
import { RANGE, at, axisX, heading } from './corridor.mjs';

const PERIOD = 20;
// Dalam tiap 20 m: [jenis, jarak dari sumbu, letak]. 14-20 m dibiarkan kosong untuk becak naik turun trotoar.
const PATTERN = [
  ['bak', 4.6, 3], ['bola', 4.4, 8], ['bola', 4.4, 9.5], ['bola', 4.4, 11], ['bola', 4.4, 12.5],
  ['lampu', 5.2, 7], ['pohon', 6, 3], ['pohon', 6, 11], ['bangku', 7.4, 5], ['bangku', 7.4, 9],
];
// Setengah ukuran [ke jalan, sepanjang jalan]; satu angka = jari-jari.
const SIZE = { bak: [0.45, 3], bangku: [0.3, 0.8], papan: [0.1, 0.1], becak: [1.15, 0.5], bola: 0.28, lampu: 0.2, pohon: 0.3 };

const round = (v) => Math.round(v * 100) / 100;

function outline(kind, [x, y, turn]) {
  const size = SIZE[kind];
  const corners = Array.isArray(size)
    ? [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [a * size[0], b * size[1]])
    : Array.from({ length: 8 }, (_, k) => [size * Math.cos((k * Math.PI) / 4), size * Math.sin((k * Math.PI) / 4)]);
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)]; // maju = (sin, cos), kanan = (cos, -sin)
  return corners.map(([f, r]) => [round(x + f * sin + r * cos), round(y + f * cos - r * sin)]);
}

function lineDistance(path, x, y) {
  let best = Infinity;
  for (let i = 1; i < path.length; i += 1) {
    const [ax, ay] = path[i - 1];
    const [dx, dy] = [path[i][0] - ax, path[i][1] - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

export function layout(massing, landmarks, icons) {
  const grid = buildGrid(cityRings(massing, landmarks, icons));
  const drops = landmarks.map(dropPoint);
  const lanes = massing.roads.filter((r) => !r.main && r.path.some(([x, y]) => (
    y < RANGE.north + 10 && y > RANGE.south - 10 && Math.abs(x - axisX(y)) < 25)));
  const clock = at(-8, RANGE.south);
  const props = { bak: [], bangku: [], becak: [], bola: [], lampu: [], papan: [], pohon: [] };
  const facing = (side, y) => round((heading(y) + side * (Math.PI / 2)) % (2 * Math.PI)); // menghadap jalan

  const rank = [];
  for (const k of [0, 1.6, 3.2]) rank.push(at(5.5, -1722 - k)); // becak mangkal di depan pasar
  props.becak = rank.map(([x, y]) => [round(x), y, facing(1, y)]);

  function put(kind, side, d, y) {
    const [x] = at(side * d, y);
    const place = [round(x), round(y), kind === 'pohon' ? round((Math.abs(y) * 2.4) % 6.28) : facing(side, y)];
    const ring = outline(kind, place);
    const clear = ring.every((p) => !blocked(grid, ...p, 1.2))
      && lanes.every((lane) => ring.every((p) => lineDistance(lane.path, ...p) >= 5))
      && [...drops, ...rank, clock].every(([px, py]) => Math.hypot(px - x, py - y) >= 6);
    if (clear) props[kind].push(place);
  }

  for (const side of [-1, 1]) {
    for (let start = RANGE.north; start - PERIOD >= RANGE.south; start -= PERIOD) {
      for (const [kind, d, offset] of PATTERN) put(kind, side, d, start - offset);
    }
  }
  put('papan', 1, 5.2, RANGE.north - 16);
  put('papan', -1, 5.2, RANGE.south + 14);
  for (let k = 0; k < 14; k += 1) { // lingkaran bola batu di Ngejaman, kecuali yang jatuh di jalan
    const a = (k * Math.PI) / 7;
    const [x, y] = [clock[0] + 4.4 * Math.cos(a), clock[1] + 4.4 * Math.sin(a)];
    if (Math.abs(x - axisX(y)) > 4.2 && !blocked(grid, x, y, 1)) props.bola.push([round(x), round(y), 0]);
  }

  const solid = Object.entries(props).flatMap(([kind, list]) => list.map((place) => outline(kind, place)));
  return { props, solid, walks: [], guides: [], signs: [] };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const street = layout(read('public/data/massing.json'), read('src/landmarks.json'), read('src/icons.json'));
  writeFileSync('public/data/street.json', JSON.stringify(street));
  console.log(Object.entries(street.props).map(([kind, list]) => `${kind} ${list.length}`).join(', '));
}

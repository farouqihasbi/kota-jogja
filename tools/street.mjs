// Menempatkan perabot di trotoar potongan yang dirinci. Letak mengikuti pola di foto, bukan titik OSM (tidak ada).
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { blocked, buildGrid } from '../src/collision.js';
import { cityRings, dropPoint } from '../src/world.js';
import { RANGE, at, axisX, heading } from './corridor.mjs';

const PERIOD = 20;
const CLOCK = -1840; // Ngejaman
// Dalam tiap 20 m: [jenis, jarak dari sumbu, letak]. 14-20 m dibiarkan kosong untuk becak naik turun trotoar.
const PATTERN = [
  ['bak', 4.6, 3], ['bola', 4.4, 8], ['bola', 4.4, 9.5], ['bola', 4.4, 11], ['bola', 4.4, 12.5],
  ['lampu', 5.2, 7], ['pohon', 6, 3], ['pohon', 6, 11], ['bangku', 7.4, 5], ['bangku', 7.4, 9],
  ['bangku', 10.6, 4], ['bangku', 10.6, 10], // hanya muat di trotoar timur yang lebar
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

export function lineDistance(path, x, y) {
  let best = Infinity;
  for (let i = 1; i < path.length; i += 1) {
    const [ax, ay] = path[i - 1];
    const [dx, dy] = [path[i][0] - ax, path[i][1] - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

// Pita sejajar sumbu antara jarak a dan b (bertanda) dari sumbu.
function strip(a, b) {
  const ys = [];
  for (let y = RANGE.north + 6; y >= RANGE.south - 6; y -= 10) ys.push(y);
  const edge = (d) => ys.map((y) => at(d, y).map(round));
  return [...edge(a), ...edge(b).reverse()];
}

const BOARD = { merah: '#8f1d16', hijau: '#0f4a34', cokelat: '#4a2714', biru: '#1c3f66' };

// Papan nama di sisi muka terlebar, tepat di atas kanopi.
function shopSign({ id, ring, shop }) {
  const sides = shop.edges.map((i) => [ring[i], ring[(i + 1) % ring.length]]);
  const length = ([[ax, ay], [bx, by]]) => Math.hypot(bx - ax, by - ay);
  const main = sides.reduce((best, side) => (length(side) > length(best) ? side : best));
  const [[ax, ay], [bx, by]] = main;
  const [ox, oy] = [(by - ay) / length(main), (ax - bx) / length(main)]; // normal luar
  const height = shop.floors === 1 ? 0.65 : 0.9;
  return {
    shop: id, text: shop.sign, colour: BOARD[shop.accent],
    x: round((ax + bx) / 2 + ox * 0.08), y: round((ay + by) / 2 + oy * 0.08), z: round(shop.ground + 0.08 + height / 2),
    width: round(Math.min(7, length(main) * 0.7)), height, heading: round((Math.atan2(ox, oy) + 2 * Math.PI) % (2 * Math.PI)),
  };
}

// Tulisan di ikon dan papan arah; letaknya mengikuti gh/icons.py dan gh/props.py.
function placeSigns(icons, posts) {
  const ring = (key, i = 0) => icons.find((icon) => icon.key === key).solidRings[i];
  const centre = (points) => [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
  const board = ([x, y], turn, ahead, z, width, height, text, colour) => ({
    text, colour, x: round(x + ahead * Math.sin(turn)), y: round(y + ahead * Math.cos(turn)), z, width, height, heading: round(turn),
  });
  const [south, , , north] = ring('beringharjo');
  const market = Math.atan2(south[1] - north[1], north[0] - south[0]); // tegak lurus muka, ke barat
  const gate = centre([centre(ring('gapura-ketandan', 0)), centre(ring('gapura-ketandan', 1))]);
  const terrace = ring('teras-malioboro');
  const [ex, ey] = centre([...terrace].sort((a, b) => b[0] - a[0]).slice(0, 2));
  const west = (market + 2 * Math.PI) % (2 * Math.PI);
  return [
    board(centre([south, north]), west, 0.23, 8.2, 4.6, 1.5, 'Pasar Beringharjo', '#101214'),
    board(gate, west, 0.14, 6.45, 2.5, 0.9, 'Kampoeng Ketandan', '#8a6420'),
    board(gate, west - Math.PI, 0.14, 6.45, 2.5, 0.9, 'Kampoeng Ketandan', '#8a6420'),
    board([ex, ey], west - Math.PI, 0.1, 10.8, 9, 1.2, 'Teras Malioboro', '#15181b'),
    ...posts.flatMap(([x, y, turn]) => {
      const east = Math.sin(turn) < 0; // di sisi timur, selatan ada di kanan pembaca
      return [board([x, y], turn, 0.09, 2.49, 1.42, 0.28, east ? '← Tugu' : 'Tugu →', '#0f4a34'),
        board([x, y], turn, 0.09, 2.11, 1.42, 0.28, east ? 'Keraton →' : '← Keraton', '#0f4a34')];
    }),
  ];
}

export function layout(massing, landmarks, icons) {
  const grid = buildGrid(cityRings(massing, landmarks, icons));
  const drops = landmarks.map(dropPoint);
  const lanes = massing.roads.filter((r) => !r.main && r.path.some(([x, y]) => (
    y < RANGE.north + 10 && y > RANGE.south - 10 && Math.abs(x - axisX(y)) < 25)));
  const clock = at(-8, CLOCK);
  const views = [-1751, -1607]; // muka Beringharjo dan gapura Ketandan tetap terlihat dari jalan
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
    const hides = ['pohon', 'lampu'].includes(kind) && side > 0 && views.some((v) => Math.abs(v - y) < 10);
    if (clear && !hides) props[kind].push(place);
  }

  for (const side of [-1, 1]) {
    for (let start = RANGE.north; start - PERIOD >= RANGE.south; start -= PERIOD) {
      for (const [kind, d, offset] of PATTERN) put(kind, side, d, start - offset);
    }
  }
  put('papan', 1, 5.2, RANGE.north - 16);
  put('papan', -1, 5.2, CLOCK + 14);
  for (let k = 0; k < 14; k += 1) { // lingkaran bola batu di Ngejaman, kecuali yang jatuh di jalan
    const a = (k * Math.PI) / 7;
    const [x, y] = [clock[0] + 4.4 * Math.cos(a), clock[1] + 4.4 * Math.sin(a)];
    if (Math.abs(x - axisX(y)) > 4.2 && !blocked(grid, x, y, 1)) props.bola.push([round(x), round(y), 0]);
  }

  const solid = Object.entries(props).flatMap(([kind, list]) => list.map((place) => outline(kind, place)));
  return {
    props,
    solid,
    walks: [strip(2.9, 24), strip(-2.9, -24)], // masuk ke bawah aspal: garis jalan OSM menyimpang sampai 0,3 m dari sumbu,
    guides: [strip(8.85, 9.15), strip(-9.65, -9.35)],
    signs: [...massing.buildings.filter((b) => b.shop?.sign).map(shopSign), ...placeSigns(icons, props.papan)],
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const street = layout(read('public/data/massing.json'), read('src/landmarks.json'), read('src/icons.json'));
  writeFileSync('public/data/street.json', JSON.stringify(street));
  console.log(Object.entries(street.props).map(([kind, list]) => `${kind} ${list.length}`).join(', '));
}

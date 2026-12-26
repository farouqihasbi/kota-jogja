// Tanah, pagar, dan perabot dari Ngejaman sampai Pagelaran. Garis pagar dari OSM (way 1464267308, 316, 317, 318,
// 1378063878, 1378063879); bidang plaza dan letak lampu diperkirakan dari foto di docs/riset.
import { lineDistance } from './geo.mjs';

const round = (v) => Math.round(v * 100) / 100;
const PANEL = 3; // m, lebar satu panel pagar di gh/props.py

// Panel di sepanjang garis; yang tengahnya dekat gerbang dilewati.
export function fence(path, gates = []) {
  return path.slice(1).flatMap(([bx, by], i) => {
    const [ax, ay] = path[i];
    const length = Math.hypot(bx - ax, by - ay);
    const count = Math.ceil(length / PANEL);
    const heading = (Math.atan2(ay - by, bx - ax) + 2 * Math.PI) % (2 * Math.PI);
    return Array.from({ length: count }, (_, k) => {
      const t = (k + 0.5) / count;
      return [round(ax + (bx - ax) * t), round(ay + (by - ay) * t), round(heading)];
    }).filter(([x, y]) => gates.every(([gx, gy]) => Math.hypot(gx - x, gy - y) > 0.5));
  });
}

const closed = (ring) => [...ring, ring[0]];
const BANYANS = [
  [[-289, -2324.1], [-274, -2325.6], [-275.4, -2339.3], [-290.4, -2337.7]],
  [[-313.5, -2321.5], [-298.5, -2323], [-299.9, -2336.7], [-314.9, -2335.2]],
];
const middle = (ring) => [0, 1].map((k) => round(ring.reduce((sum, p) => sum + p[k], 0) / ring.length));

export function fences(square) {
  return [
    // Gerbang 6 sampai 12 m; yang utara terlebar karena becak datang menyerong. Ujung Pangurakan, depan Pagelaran, depan Masjid Gedhe, dan sisi timur.
    ...fence(closed(square), nearest(square, [[-275, -2218.5], [-281, -2218], [-306, -2445], [-310, -2445], [-405, -2333], [-182, -2354]], 2)),
    ...BANYANS.flatMap((ring) => fence(closed(ring), nearest(ring, [middle(ring.slice(0, 2))], 1))),
    ...fence([[-301.9, -1828.7], [-265.7, -1841.7], [-247.8, -1851.1], [-254.9, -1906]]), // Gedung Agung
    ...fence([[-257.1, -1922.5], [-265, -1983.4]]),
    ...fence([[-265.4, -1987], [-266.5, -1995.3], [-293.7, -2031.6], [-374.6, -2028.3]]),
    ...fence([[-223.6, -1920.5], [-224.9, -1928.6], [-232.1, -1985.5], [-233.7, -1998.2], [-226.5, -2013.9]]), // plaza monumen
    ...fence([[-223.3, -2021], [-217.5, -2032.7], [-196, -2033.5]]),
    ...fence([[-190, -2033.7], [-120, -2036.2]]),
  ];
}

// Tengah `count` panel terdekat dari tiap titik: panel yang dibuka menjadi gerbang.
function nearest(ring, points, count) {
  const panels = fence(closed(ring));
  const far = ([x, y]) => (panel) => Math.hypot(panel[0] - x, panel[1] - y);
  return points.flatMap((p) => [...panels].sort((a, b) => far(p)(a) - far(p)(b)).slice(0, count));
}

// Tepi luar jalan yang mengitari alun-alun: dari pagar ke luar sampai melewati aspal.
function kerb(square, roads, step) {
  return square.flatMap(([ax, ay], i) => {
    const [bx, by] = square[(i + 1) % square.length];
    const length = Math.hypot(bx - ax, by - ay);
    const [ox, oy] = [(by - ay) / length, (ax - bx) / length];
    return Array.from({ length: Math.floor(length / step) }, (_, k) => {
      const [x, y] = [ax + ((bx - ax) * (k + 0.5) * step) / length, ay + ((by - ay) * (k + 0.5) * step) / length];
      let crossed = false;
      for (let d = 1; d < 36; d += 0.25) {
        const p = [x + ox * d, y + oy * d];
        const paved = roads.some((r) => lineDistance(r.path, ...p) < r.width / 2 + 0.8);
        if (crossed && !paved) return [round(p[0]), round(p[1]), round((Math.atan2(-ox, -oy) + 2 * Math.PI) % (2 * Math.PI))];
        crossed ||= paved;
      }
      return null;
    }).filter(Boolean);
  });
}

// Calon perabot selain pola trotoar: [jenis, [x, y, arah]].
export function extras(square, roads) {
  const edge = kerb(square, roads, 2).map((place) => (Math.hypot(place[0] + 420, place[1] + 2331.5) < 11 ? null : place)); // depan gapura masjid tetap terbuka
  const row = (kind, [ax, ay], [bx, by], step, heading, gap = Infinity) => Array.from(
    { length: Math.floor(Math.hypot(bx - ax, by - ay) / step) + 1 },
    (_, k) => (k % gap === gap - 1 ? null : [kind, [
      round(ax + ((bx - ax) * k * step) / Math.hypot(bx - ax, by - ay)), round(ay + ((by - ay) * k * step) / Math.hypot(bx - ax, by - ay)), heading]]),
  ).filter(Boolean);
  return [
    ...BANYANS.map((ring) => ['beringin', [...middle(ring), 1]]),
    ...edge.filter((place, k) => place && k % 14 === 0).map((place) => ['lampu', place]),
    ...edge.filter((place, k) => place && k % 14 > 2 && k % 14 < 7).map((place) => ['bola', place]),
    ...edge.filter((place, k) => place && k % 14 === 10).map((place) => ['bangku', place]),
    ...row('bola', [-246, -2056.2], [-112, -2060], 1.7, 0, 5), // depan Kantor Pos dan Bank Indonesia
    ...row('lampu', [-240, -2057.6], [-120, -2061], 24, 0),
    ...row('bangku', [-212, -1897], [-212, -1870], 9, 4.7), // plaza Vredeburg
    ...row('lampu', [-206, -1903.5], [-160, -1905], 15, 0),
    ...row('lampu', [-206, -1928.5], [-160, -1930], 15, 0),
  ];
}

export const grounds = (square) => ({
  batu: [
    [[-225, -1846], [-162, -1840], [-144, -1874], [-144, -1928], [-120, -1992], [-120, -2046], [-245, -2044]], // benteng dan monumen
    [[-250, -2050], [-60, -2054], [-60, -2092], [-165, -2098], [-250, -2098]], // Kantor Pos dan Bank Indonesia
    [[-326, -2044], [-262, -2046], [-266, -2086], [-326, -2080]], // BNI
    [[-300, -1850], [-244, -1852], [-262, -1990], [-262, -2044], [-375, -2040], [-334, -1960], [-334, -1850]], // halaman Gedung Agung
    [[-416, -2180], [-150, -2192], [-138, -2250], [-166, -2478], [-440, -2458], [-428, -2362], [-455, -2362], [-455, -2298], [-424, -2298]], // keliling alun-alun
  ],
  rumput: [[[-323.3, -1903.3], [-324, -1921.8], [-317.2, -1931.5], [-303.5, -1934.1], [-279.1, -1932.4], [-271.8, -1923.9],
    [-267.3, -1916.1], [-267.1, -1907], [-270.2, -1901.8], [-279.8, -1897], [-297.8, -1893.9], [-312.7, -1895.5]]],
  pasir: [square],
  simpang: [[[-274, -2033], [-236, -2032], [-240, -2056], [-276, -2057]]], // batu di atas aspal Titik Nol
});

// Tulisan di muka gedung, dari sisi a ke b dengan muka di kanan arahnya.
function mural([ax, ay], [bx, by], ahead, z, width, height, text, colour, ink) {
  const length = Math.hypot(bx - ax, by - ay);
  const [ox, oy] = [(by - ay) / length, (ax - bx) / length];
  return {
    text, colour, ink, x: round((ax + bx) / 2 + ox * ahead), y: round((ay + by) / 2 + oy * ahead), z, width, height,
    heading: round((Math.atan2(ox, oy) + 2 * Math.PI) % (2 * Math.PI)),
  };
}

export const murals = () => [
  mural([-166.47, -2075.33], [-180.72, -2073.45], 0.06, 10.9, 6, 0.5, 'BANK INDONESIA', '#e2ddd0', '#2a2622'),
  mural([-207.53, -2068.2], [-218.88, -2066.96], 3.05, 4.7, 5.2, 0.75, 'Kantor Pos Besar', '#4a2714'),
  mural([-152.75, -1911.07], [-153.09, -1923.74], 1.03, 4.85, 4.6, 0.5, 'BENTENG VREDEBURG', '#e2ddd0', '#2a2622'),
];

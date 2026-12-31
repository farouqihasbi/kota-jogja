import { readFileSync } from 'node:fs';
import { CIVIC, CROSSING, RANGE, axisX, heading } from './corridor.mjs';

const { signs, fromPhotos } = JSON.parse(readFileSync(new URL('./shops.json', import.meta.url), 'utf8'));
// Di foto, dinding putih dan krem mendominasi.
const WALLS = ['putih', 'krem', 'gading', 'pupus', 'putih', 'krem', 'abu', 'gading', 'langit', 'putih', 'krem'];
const ACCENTS = ['merah', 'hijau', 'cokelat', 'biru'];
const FLOOR = 3.8;
const REACH = 25; // m dari sumbu

const middleY = (ring) => ring.reduce((sum, p) => sum + p[1], 0) / ring.length;

// Indeks sisi i -> i+1 yang menghadap sumbu. ring berlawanan jarum jam.
export function frontEdges(ring) {
  return ring.flatMap(([x1, y1], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length];
    const y = (y1 + y2) / 2;
    const side = Math.sign((x1 + x2) / 2 - axisX(y));
    const h = heading(y);
    const towards = [side * Math.cos(h), -side * Math.sin(h)]; // tegak lurus sumbu, ke arah jalan
    const cos = ((y2 - y1) * towards[0] - (x2 - x1) * towards[1]) / Math.hypot(x2 - x1, y2 - y1);
    return cos > 0.7 ? [i] : [];
  });
}

export function shopOf({ id, way, ring, hidden }, tags) {
  const y = middleY(ring);
  if (hidden || y > RANGE.north || y < RANGE.south || (y < CROSSING.north && y > CROSSING.south)) return null;
  if (Math.min(...ring.map((p) => Math.abs(p[0] - axisX(p[1])))) >= REACH) return null;
  const edges = frontEdges(ring);
  if (!edges.length) return null;

  const civic = y < CIVIC;
  const photo = fromPhotos[way] ?? {};
  const measured = parseFloat(tags.height);
  const levels = parseFloat(tags['building:levels']);
  const floors = photo.floors
    ?? (levels > 0 ? Math.round(levels) : measured > 0 ? Math.max(1, Math.round(measured / FLOOR)) : civic ? 1 : 2);
  const height = photo.height ?? (measured > 0 ? measured : Math.round(floors * FLOOR * 100) / 100);
  const pick = id % 20;
  return {
    style: floors >= 4 ? 'besar' : civic ? 'limasan' : pick < 9 ? 'pecinan' : pick < 13 ? 'indis' : 'modern',
    wall: WALLS[id % WALLS.length],
    accent: ACCENTS[id % ACCENTS.length],
    ...photo,
    floors,
    height,
    ground: floors === 1 ? height - 0.8 : 3.4, // batas atas etalase; papan nama di atasnya
    sign: civic ? null : signs[id % signs.length],
    edges,
  };
}

// Toko bersebelahan tidak boleh memakai papan nama yang sama.
export function separateSigns(shops) {
  for (const side of [-1, 1]) {
    const row = shops.filter(({ shop, ring: [[x, y]] }) => shop.sign && Math.sign(x - axisX(y)) === side)
      .sort((a, b) => middleY(b.ring) - middleY(a.ring));
    row.slice(1).forEach(({ shop }, i) => {
      if (shop.sign === row[i].shop.sign) shop.sign = signs[(signs.indexOf(shop.sign) + 1) % signs.length];
    });
  }
}

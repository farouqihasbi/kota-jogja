import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const URL_ = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';
// shortcut: relasi multipolygon lain diabaikan; tambahkan bila ada gedung besar yang hilang.
// Selain bangunan dan jalan: gedung BNI, pagar alun-alun, pohon dari Ngejaman sampai Keraton, dan rel di perlintasan.
const query = `[out:json][timeout:90][bbox:-7.8130,110.3600,-7.7800,110.3700];
(way[building]; way[highway]; rel(6264058); way(120382997); node[natural=tree](-7.8052,110.3625,-7.7993,110.3662);
way[railway=rail](-7.7915,110.3640,-7.7880,110.3684););
out geom;`;

export function checkReply(text) {
  const { elements, remark } = JSON.parse(text);
  // Kehabisan waktu di tengah jalan: 200, sebagian elemen, plus 'remark'.
  if (remark) throw new Error(`Overpass: ${remark}; data lama dipertahankan`);
  // Overpass bisa membalas 200 dengan hasil kosong saat kehabisan waktu.
  if (!(elements?.length > 1000)) throw new Error(`hanya ${elements?.length} elemen; data lama dipertahankan`);
  return elements;
}

async function main() {
  const response = await fetch(URL_, {
    method: 'POST',
    headers: { 'User-Agent': 'osm-recon/1.0' },
    body: new URLSearchParams({ data: query }),
  });
  if (response.status !== 200) throw new Error(`Overpass ${response.status}; data lama dipertahankan`);
  const text = await response.text();
  const elements = checkReply(text);
  mkdirSync('data', { recursive: true });
  writeFileSync('data/osm.json', text);
  console.log(`data/osm.json: ${elements.length} elemen, ${(text.length / 1e6).toFixed(1)} MB`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();

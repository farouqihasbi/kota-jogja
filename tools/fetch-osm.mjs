import { mkdirSync, writeFileSync } from 'node:fs';

const URL_ = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';
// shortcut: relasi multipolygon diabaikan; tambahkan bila ada gedung besar yang hilang.
const query = `[out:json][timeout:90][bbox:-7.8130,110.3600,-7.7800,110.3700];
(way[building]; way[highway];);
out geom;`;

const response = await fetch(URL_, {
  method: 'POST',
  headers: { 'User-Agent': 'osm-recon/1.0' },
  body: new URLSearchParams({ data: query }),
});
if (response.status !== 200) throw new Error(`Overpass ${response.status}; data lama dipertahankan`);
const text = await response.text();
const { elements } = JSON.parse(text);
// Overpass bisa membalas 200 dengan hasil kosong saat kehabisan waktu.
if (!(elements?.length > 1000)) throw new Error(`hanya ${elements?.length} elemen; data lama dipertahankan`);
mkdirSync('data', { recursive: true });
writeFileSync('data/osm.json', text);
console.log(`data/osm.json: ${elements.length} elemen, ${(text.length / 1e6).toFixed(1)} MB`);

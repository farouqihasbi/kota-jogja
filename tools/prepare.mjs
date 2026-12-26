import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildingHeight, project, toRing } from './geo.mjs';

const ROAD_WIDTH = { primary: 12, secondary: 10, tertiary: 8, residential: 5, footway: 2, path: 2 };

export function assemble(elements, landmarks) {
  const hidden = new Set(landmarks.flatMap((l) => l.excludeWays));
  const buildings = [];
  const roads = [];
  for (const { id: way, tags, geometry } of elements) {
    if (tags?.building) {
      const ring = toRing(geometry);
      if (!ring) continue;
      buildings.push({
        id: buildings.length, way, name: tags.name ?? null, kind: tags.building,
        height: buildingHeight(tags), ring, hidden: hidden.has(way),
      });
    } else if (tags?.highway && geometry?.length > 1) {
      const path = geometry.map(({ lat, lon }) => project(lat, lon).map((v) => Math.round(v * 100) / 100));
      roads.push({ width: ROAD_WIDTH[tags.highway] ?? 4, path });
    }
  }
  return { buildings, roads };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const massing = assemble(read('data/osm.json').elements, read('src/landmarks.json'));
  mkdirSync('public/data', { recursive: true });
  writeFileSync('public/data/massing.json', JSON.stringify(massing));
  console.log(`bangunan ${massing.buildings.length}, jalan ${massing.roads.length}`);
}

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildingHeight, project, toRing } from './geo.mjs';
import { MAIN, RANGE, axisX } from './corridor.mjs';
import { separateSigns, shopOf } from './shops.mjs';

const ROAD_WIDTH = { primary: 12, secondary: 10, tertiary: 8, residential: 5, footway: 2, path: 2 };
const ON_FOOT = ['footway', 'path', 'pedestrian', 'steps'];
// Di potongan yang dirinci, trotoar dibentuk street.json.
const detailed = ([x, y]) => y < RANGE.north && y > RANGE.south - 10 && Math.abs(x - axisX(y)) < 24;

// places: landmark dan ikon; excludeWays-nya diganti model sendiri.
export function assemble(elements, places) {
  const hidden = new Set(places.flatMap((l) => l.excludeWays));
  const buildings = [];
  const roads = [];
  for (const { id: way, tags, geometry } of elements) {
    if (tags?.building) {
      const ring = toRing(geometry);
      if (!ring) continue;
      const building = {
        id: buildings.length, way, name: tags.name ?? null, kind: tags.building,
        height: buildingHeight(tags), ring, hidden: hidden.has(way),
      };
      const shop = shopOf(building, tags);
      if (shop) Object.assign(building, { height: shop.height, shop });
      buildings.push(building);
    } else if (tags?.highway && geometry?.length > 1) {
      const path = geometry.map(({ lat, lon }) => project(lat, lon).map((v) => Math.round(v * 100) / 100));
      if (MAIN.includes(way)) roads.push({ width: 7, path, main: true });
      else {
        const kept = ON_FOOT.includes(tags.highway) ? path.filter((p) => !detailed(p)) : path;
        if (kept.length > 1) roads.push({ width: ROAD_WIDTH[tags.highway] ?? 4, path: kept });
      }
    }
  }
  separateSigns(buildings.filter((b) => b.shop));
  return { buildings, roads };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const massing = assemble(read('data/osm.json').elements, [...read('src/landmarks.json'), ...read('src/icons.json')]);
  mkdirSync('public/data', { recursive: true });
  writeFileSync('public/data/massing.json', JSON.stringify(massing));
  console.log(`bangunan ${massing.buildings.length}, jalan ${massing.roads.length}`);
}

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildingHeight, project, toRing } from './geo.mjs';
import { CIVIC, MAIN, RANGE, SLOW, axisX } from './corridor.mjs';
import { separateSigns, shopOf } from './shops.mjs';

const ROAD_WIDTH = { primary: 12, secondary: 10, tertiary: 8, residential: 5, footway: 2, path: 2 };
const ON_FOOT = ['footway', 'path', 'pedestrian', 'steps'];
// Di potongan yang dirinci, trotoar dibentuk street.json.
const detailed = ([x, y]) => y < RANGE.north && y > -2470 && Math.abs(x - axisX(y)) < (y > CIVIC ? 24 : 160);
const nearCrossing = ([x]) => x > -330 && x < 130; // rel yang terlihat dari perlintasan
const SQUARE = 120382997; // pagar Alun-alun Utara

// Bagian garis yang memenuhi `keep`, dipotong tepat di batasnya.
function clip(path, keep) {
  const runs = [[]];
  path.forEach((p, i) => {
    const before = path[i - 1];
    if (i && keep(p) !== keep(before)) {
      let [a, b] = [before, p];
      for (let k = 0; k < 20; k += 1) {
        const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (keep(middle) === keep(before)) a = middle;
        else b = middle;
      }
      const edge = a.map((v) => Math.round(v * 100) / 100);
      if (keep(p)) runs.push([edge]);
      else runs.at(-1).push(edge);
    }
    if (keep(p)) runs.at(-1).push(p);
  });
  return runs.filter((run) => run.length > 1);
}

// places: landmark dan ikon; excludeWays-nya diganti model sendiri.
export function assemble(elements, places) {
  const hidden = new Set(places.flatMap((l) => l.excludeWays));
  const buildings = [];
  const roads = [];
  const trees = [];
  const rails = [];
  let square = [];
  for (const { id: way, tags, geometry: line, members, lat, lon } of elements) {
    const geometry = line ?? members?.find((m) => m.role === 'outer').geometry; // relasi: hanya tepi luarnya
    if (tags?.building) {
      const ring = toRing(geometry);
      if (!ring) continue;
      const building = {
        id: buildings.length, way, name: tags.name ?? null, kind: tags.building,
        height: buildingHeight(tags), ring, hidden: hidden.has(way) || tags.building === 'underground',
      };
      const shop = shopOf(building, tags);
      if (shop) Object.assign(building, { height: shop.height, shop });
      buildings.push(building);
    } else if (tags?.natural === 'tree') trees.push(project(lat, lon).map((v) => Math.round(v * 100) / 100));
    else if (way === SQUARE) square = toRing(geometry);
    else if ((tags?.highway || tags?.railway === 'rail') && geometry?.length > 1) {
      const path = geometry.map(({ lat, lon }) => project(lat, lon).map((v) => Math.round(v * 100) / 100));
      if (!tags.highway) rails.push(...clip(path, nearCrossing));
      else if (MAIN.includes(way)) roads.push({ width: 7, path, main: true });
      else if (SLOW.includes(way)) roads.push({ width: 5, path, main: true });
      else {
        const width = ROAD_WIDTH[tags.highway] ?? 4;
        // Di selatan, jalan servis melintasi plaza batu dan halaman, jadi ikut dibuang.
        const paved = ON_FOOT.includes(tags.highway) || (tags.highway === 'service' && path[0][1] < CIVIC);
        for (const run of paved ? clip(path, (p) => !detailed(p)) : [path]) roads.push({ width, path: run });
      }
    }
  }
  separateSigns(buildings.filter((b) => b.shop));
  return { buildings, roads, rails, trees, square };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const massing = assemble(read('data/osm.json').elements, [...read('src/landmarks.json'), ...read('src/icons.json')]);
  mkdirSync('public/data', { recursive: true });
  writeFileSync('public/data/massing.json', JSON.stringify(massing));
  console.log(`bangunan ${massing.buildings.length}, jalan ${massing.roads.length}, pohon ${massing.trees.length}`);
}

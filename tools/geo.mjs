export const ORIGIN = { lat: -7.7829099, lon: 110.3670713 }; // Tugu
const M_PER_LAT = 110574;
const M_PER_LON = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

// Peta: x = timur, y = utara, meter. Galat equirectangular bisa diabaikan pada jarak 4 km.
export const project = (lat, lon) => [(lon - ORIGIN.lon) * M_PER_LON, (lat - ORIGIN.lat) * M_PER_LAT];

const DEFAULT_HEIGHT = {
  house: 4, residential: 4, yes: 4,
  retail: 7, commercial: 7,
  hotel: 14,
  mosque: 8, church: 8, temple: 8,
};

export function buildingHeight(tags) {
  const height = parseFloat(tags.height);
  if (height > 0) return height;
  const levels = parseFloat(tags['building:levels']);
  if (levels > 0) return levels * 3.5;
  return DEFAULT_HEIGHT[tags.building] ?? 5;
}

// Way tertutup -> cincin terbuka, berlawanan jarum jam. null bila rusak.
export function toRing(geometry) {
  if (!geometry || geometry.length < 4) return null;
  const first = geometry[0];
  const last = geometry.at(-1);
  if (first.lat !== last.lat || first.lon !== last.lon) return null;
  const ring = geometry
    .slice(0, -1)
    .map(({ lat, lon }) => project(lat, lon).map((v) => Math.round(v * 100) / 100))
    .filter((p, i, all) => {
      const prev = all[(i || all.length) - 1];
      return p[0] !== prev[0] || p[1] !== prev[1];
    });
  if (ring.length < 3) return null;
  const doubleArea = ring.reduce((sum, [x, y], i) => {
    const [u, v] = ring[(i + 1) % ring.length];
    return sum + x * v - u * y;
  }, 0);
  if (doubleArea === 0) return null;
  return doubleArea > 0 ? ring : ring.reverse();
}

// Jarak titik ke garis patah.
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

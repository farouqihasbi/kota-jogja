// Tabrakan 2D terhadap tapak bangunan (koordinat peta, meter).
const RADIUS = 0.4;
const STEP = 0.25; // lebih kecil dari diameter pemain, jadi tembok tipis pun tidak terlompati

export function buildGrid(rings, cell = 20) {
  const cells = new Map();
  for (const ring of rings) {
    const xs = ring.map((p) => p[0]);
    const ys = ring.map((p) => p[1]);
    for (let i = Math.floor((Math.min(...xs) - 1) / cell); i <= Math.floor((Math.max(...xs) + 1) / cell); i += 1) {
      for (let j = Math.floor((Math.min(...ys) - 1) / cell); j <= Math.floor((Math.max(...ys) + 1) / cell); j += 1) {
        const key = `${i},${j}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(ring);
      }
    }
  }
  return { cells, cell };
}

function inside(ring, x, y) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function edgeDistance(ring, x, y) {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [ax, ay] = ring[j];
    const dx = ring[i][0] - ax;
    const dy = ring[i][1] - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

// Jarak ke tembok terdekat; -1 bila di dalam bangunan.
function clearance(grid, x, y) {
  const rings = grid.cells.get(`${Math.floor(x / grid.cell)},${Math.floor(y / grid.cell)}`) ?? [];
  let best = Infinity;
  for (const ring of rings) {
    if (inside(ring, x, y)) return -1;
    best = Math.min(best, edgeDistance(ring, x, y));
  }
  return best;
}

export const blocked = (grid, x, y, r = RADIUS) => clearance(grid, x, y) < r;

export function move(grid, from, delta) {
  const steps = Math.ceil(Math.hypot(...delta) / STEP);
  let [x, y] = from;
  for (let i = 0; i < steps; i += 1) {
    const dx = delta[0] / steps;
    const dy = delta[1] / steps;
    const now = clearance(grid, x, y);
    // Di dalam bangunan: bebas keluar. Menempel tembok: hanya boleh tidak makin dekat.
    const free = (nx, ny) => now < 0 || clearance(grid, nx, ny) >= Math.min(RADIUS, now);
    if (free(x + dx, y + dy)) { x += dx; y += dy; }
    else if (dx && free(x + dx, y)) x += dx;
    else if (dy && free(x, y + dy)) y += dy;
    else break;
  }
  return [x, y];
}

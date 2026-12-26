// Pengemudi otomatis untuk tes: mencari jalur, lalu mengayuh dengan W/A/D/S seperti pemain.
import { drive } from '../src/becak.js';
import { blocked } from '../src/collision.js';
import { arrowAngle } from '../src/orders.js';

const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Jalur dari `from` sampai titik yang memenuhi done(x, y); size = jarak petak, room = ruang bebas.
export function findRoute(grid, from, done, size, room, limit = 700) {
  const cell = from.map((v) => Math.round(v / size));
  const free = ([i, j]) => !blocked(grid, i * size, j * size, room);
  const previous = new Map([[cell.join(), null]]);
  let edge = [cell];
  while (edge.length) {
    const next = [];
    for (const [i, j] of edge) {
      if (done(i * size, j * size)) {
        const route = [];
        for (let key = `${i},${j}`; key; key = previous.get(key)) route.unshift(key.split(',').map((v) => v * size));
        return route;
      }
      for (const [di, dj] of AROUND) {
        const to = [i + di, j + dj];
        if (previous.has(to.join()) || Math.abs(to[0] * size - from[0]) > limit || !free(to)) continue;
        previous.set(to.join(), `${i},${j}`);
        next.push(to);
      }
    }
    edge = next;
  }
  return null;
}

// Mengayuh sepanjang route; mengembalikan detik yang dipakai, atau Infinity bila tidak sampai.
export function ride(grid, start, route, done, seconds, reach = 6) {
  let state = { speed: 0, ...start };
  let next = 0;
  let still = 0;
  let back = 0;
  const dt = 1 / 30;
  const [ex, ey] = route.at(-1);
  for (let t = 0; t < seconds; t += dt) {
    if (done(state)) return t;
    while (next < route.length - 1 && Math.hypot(route[next][0] - state.x, route[next][1] - state.y) < reach) next += 1;
    const angle = arrowAngle([state.x, state.y], state.heading, route[next]);
    let input = { pedal: Math.abs(angle) > 0.9 && state.speed > 2 ? 0 : 1, steer: Math.abs(angle) < 0.05 ? 0 : Math.sign(angle) };
    const near = Math.hypot(ex - state.x, ey - state.y) < 10 && next === route.length - 1 && reach > 3;
    if (near) input = { pedal: state.speed > 0.1 ? -1 : 0, steer: 0 };
    if (back > 0) {
      back -= dt;
      input = { pedal: -1, steer: -Math.sign(angle) };
    } else if (Math.abs(angle) > 1.2 && Math.hypot(route[next][0] - state.x, route[next][1] - state.y) < 5) {
      back = 2; // sasaran ada di dalam lingkar belok: mundur dulu, jangan mengitarinya
    } else if (!near && state.speed < 0.3) {
      still += dt;
      if (still > 1) [back, still] = [2.5, 0];
    } else still = 0;
    state = drive(state, input, dt, grid);
  }
  return Infinity;
}

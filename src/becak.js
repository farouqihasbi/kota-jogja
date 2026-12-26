import { blocked, move } from './collision.js';

// shortcut: becak dianggap lingkaran, ujung depannya bisa masuk tembok ±0,3 m; pakai kotak bila mengganggu.
export const BECAK_RADIUS = 0.9;
const TOP = 5; // m/s = 18 km/jam
const PEDAL = 2.5;
const FRICTION = 0.6;
const BRAKE = 5;
const REVERSE = 1; // m/s² sampai 1 m/s
const TURN_RADIUS = 3;
const NUDGE = 0.5; // m/s; tembok menolkan laju, jadi tanpa ini becak tak bisa berputar keluar dari gang

// Satu langkah becak di peta. heading: 0 = utara, positif searah jarum jam.
export function drive({ x, y, heading, speed }, { pedal, steer }, dt, grid) {
  const step = Math.min(dt, 0.05); // tab yang ditinggal tidak boleh membuat lompatan jauh
  let v = speed;
  if (pedal > 0) v = Math.min(TOP, v + (v < 0 ? BRAKE : PEDAL) * step);
  else if (pedal < 0) v = v > 0 ? Math.max(0, v - BRAKE * step) : Math.max(-REVERSE, v - REVERSE * step);
  else v = Math.sign(v) * Math.max(0, Math.abs(v) - FRICTION * step);

  const roll = pedal ? Math.sign(v) * Math.max(Math.abs(v), NUDGE) : v;
  const angle = heading + (steer * roll * step) / TURN_RADIUS;
  const [nx, ny] = move(grid, [x, y], [Math.sin(angle) * v * step, Math.cos(angle) * v * step], BECAK_RADIUS);
  // Hanya tabrakan yang cukup frontal memotong laju; memotong tiap serempetan membuat laju bergantung pada fps.
  const travelled = Math.hypot(nx - x, ny - y) / (Math.abs(v) * step || 1);
  if (travelled < 0.6) v *= travelled;
  return { x: nx, y: ny, heading: angle, speed: v };
}

// Tempat berdiri setelah turun: kiri, kanan, atau belakang becak. Titik becak sendiri selalu bebas.
// 1,2 m < BECAK_RADIUS + RADIUS, jadi tembok setipis apa pun tidak terlompati.
export function stepOff(grid, { x, y, heading }) {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const spots = [[x - 1.2 * cos, y + 1.2 * sin], [x + 1.2 * cos, y - 1.2 * sin], [x - 1.2 * sin, y - 1.2 * cos]];
  return spots.find((spot) => !blocked(grid, ...spot)) ?? [x, y];
}

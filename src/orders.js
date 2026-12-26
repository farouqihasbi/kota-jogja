// Aturan mengantar penumpang. Posisi di peta, meter.
export const fare = (metres) => Math.round((5000 + 5 * metres) / 1000) * 1000;

export function nextDestination(list, currentKey, random = Math.random) {
  const others = list.filter((item) => item.key !== currentKey);
  return others[Math.floor(random() * others.length)];
}

export const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export const arrived = (position, speed, drop) => distance(position, drop) <= 12 && Math.abs(speed) < 0.5;

// 0 = lurus ke depan, positif ke kanan, dalam (-π, π].
export function arrowAngle([x, y], heading, [tx, ty]) {
  const angle = Math.atan2(tx - x, ty - y) - heading;
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

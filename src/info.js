const KINDS = {
  house: 'Rumah', residential: 'Rumah', retail: 'Toko', commercial: 'Bangunan komersial',
  hotel: 'Hotel', mosque: 'Masjid', church: 'Gereja', temple: 'Tempat ibadah', school: 'Sekolah',
};

export const label = (building) => building.name ?? `${KINDS[building.kind] ?? 'Bangunan'} (tanpa nama)`;

export function nearest([x, y], points, radius = 40) {
  let best = null;
  let bestDistance = radius;
  for (const point of points) {
    const distance = Math.hypot(point.x - x, point.y - y);
    if (distance <= bestDistance) {
      best = point;
      bestDistance = distance;
    }
  }
  return best;
}

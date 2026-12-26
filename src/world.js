import { project } from '../tools/geo.mjs';

// Tapak padat. Yang diganti model landmark tidak menghalangi, kecuali yang memang padat.
export function cityRings(massing, landmarks, icons = [], street = null) {
  const solid = new Set(landmarks.flatMap((l) => l.solidWays ?? []));
  return [
    ...massing.buildings.filter((b) => !b.hidden || solid.has(b.way)).map((b) => b.ring),
    ...landmarks.filter((l) => l.solidHalfSize > 0).map(({ lat, lon, solidHalfSize: s }) => {
      const [x, y] = project(lat, lon);
      return [[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s]];
    }),
    ...icons.flatMap((icon) => icon.solidRings),
    ...(street?.solid ?? []),
  ];
}

// Tempat becak menurunkan penumpang.
export const dropPoint = ({ lat, lon, drop }) => (drop ? project(drop.lat, drop.lon) : project(lat, lon));

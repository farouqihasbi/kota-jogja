// Sumbu Malioboro-Margo Mulyo, dari way OSM 357658484 dan 141322063 (meter peta).
export const MAIN = [357658484, 141322063];
const AXIS = [
  [-100, -799], [-121, -966], [-135, -1076], [-157, -1255], [-179, -1431], [-186, -1487],
  [-200, -1606], [-213, -1707], [-220, -1760], [-230, -1833], [-235, -1872], [-247, -1974],
];

// Potongan yang sudah dirinci; diperluas di tahap berikutnya.
export const RANGE = { north: -1400, south: -1840 };

function segment(y) {
  const i = AXIS.findIndex(([, south]) => y >= south);
  return Math.max(1, i === -1 ? AXIS.length - 1 : i);
}

export function axisX(y) {
  const i = segment(y);
  const [[x1, y1], [x2, y2]] = [AXIS[i - 1], AXIS[i]];
  return x1 + ((y - y1) / (y2 - y1)) * (x2 - x1);
}

// Titik sejauh d meter dari sumbu; timur positif.
export const at = (d, y) => [axisX(y) + d, y];

// Arah sumbu ke selatan: rad dalam [0, 2 pi), 0 = utara, searah jarum jam.
export function heading(y) {
  const i = segment(y);
  const angle = Math.atan2(AXIS[i][0] - AXIS[i - 1][0], AXIS[i][1] - AXIS[i - 1][1]);
  return (angle + 2 * Math.PI) % (2 * Math.PI);
}

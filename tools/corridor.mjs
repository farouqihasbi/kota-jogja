// Sumbu Margo Utomo-Malioboro-Margo Mulyo-Pangurakan dari garis tengah jalan OSM (meter peta).
export const MAIN = [199392395, 1038206486, 357658484, 141322063, 1344741176, 1464267310, 141322062, 895690598];
export const SLOW = [590301378, 1463961970]; // jalur lambat di barat Margo Utomo
export const CROSSING = { north: -728, south: -799 }; // perlintasan kereta
const AXIS = [
  [0, 0], [-1.99, -16.73], [-7.36, -59.96], [-15, -121.48], [-20.27, -163.89], [-27.73, -223.86],
  [-35.34, -285.04], [-41.3, -332.9], [-49.15, -396.14], [-57.13, -460.39], [-65.23, -525.58], [-71.49, -575.94],
  [-79.27, -638.5], [-84.75, -682.63], [-89.26, -718.86], [-90.4, -728.4], [-93.23, -748.75], [-97.3, -779.9],
  [-100, -799], [-120.77, -966.01], [-134.58, -1076.23], [-157, -1255], [-179, -1431], [-186, -1487],
  [-200, -1606], [-213, -1707], [-220, -1760], [-230, -1833], [-235, -1872], [-247.3, -1974.1],
  [-251.4, -2006.9], [-252.9, -2018.8], [-255.7, -2041.7], [-258, -2059.2], [-259.3, -2069.7], [-262.9, -2098],
  [-265.9, -2121.3], [-270.4, -2156.5], [-276.8, -2206],
];

// Potongan yang dirinci: dari simpang Tugu sampai ujung Pangurakan.
export const RANGE = { north: -24, south: -2200 };
export const CIVIC = -1840; // di selatan Ngejaman gedung lembaga, bukan toko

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

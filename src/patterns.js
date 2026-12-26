import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

// Pola buatan sendiri di kanvas; tidak ada foto yang dipakai sebagai tekstur.
function draw(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  // Acak berbenih: pola sama di setiap kunjungan.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  paint(canvas.getContext('2d'), random);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// Ranting berdaun majemuk halus seperti pohon peneduh Malioboro.
export const leaves = () => draw(256, (ctx, random) => {
  for (let twig = 0; twig < 26; twig += 1) {
    const angle = random() * Math.PI * 2;
    const [x0, y0] = [128 + (random() - 0.5) * 90, 128 + (random() - 0.5) * 90];
    const length = 55 + random() * 50;
    const bend = (random() - 0.5) * 0.9;
    const shade = 24 + random() * 22;
    for (let k = 0; k < 13; k += 1) {
      const t = k / 12;
      const a = angle + bend * t;
      const [x, y] = [x0 + Math.cos(a) * length * t, y0 + Math.sin(a) * length * t];
      if (Math.hypot(x - 128, y - 128) > 112) break;
      ctx.fillStyle = `hsl(${78 + random() * 24} ${42 + random() * 16}% ${shade + random() * 8}%)`;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a + side * 1.2) * 8, y + Math.sin(a + side * 1.2) * 8, 9.5, 3.6, a + side * 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
});

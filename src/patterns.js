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

export const STONE = 4.8; // m per ulangan: 8 keping batu 60 cm
export const stone = (hue = 205, light0 = 33) => draw(1024, (ctx, random) => {
  for (let i = 0; i < 8; i += 1) {
    for (let j = 0; j < 8; j += 1) {
      const light = light0 + random() * 7;
      ctx.fillStyle = `hsl(${hue + random() * 20} 4% ${light}%)`;
      ctx.fillRect(i * 128, j * 128, 128, 128);
      for (let k = 0; k < 260; k += 1) {
        ctx.fillStyle = `hsl(${hue} 4% ${light - 6 + random() * 12}% / 0.5)`;
        ctx.fillRect(i * 128 + random() * 126, j * 128 + random() * 126, 2, 2);
      }
      ctx.strokeStyle = `hsl(${hue} 5% ${light0 - 11}%)`;
      ctx.lineWidth = 3;
      ctx.strokeRect(i * 128, j * 128, 128, 128);
    }
  }
});

const speckle = (tone, low, high, tall = 1.6) => draw(512, (ctx, random) => {
  ctx.fillStyle = `hsl(${tone} ${(low + high) / 2 - 1}%)`;
  ctx.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 26000; k += 1) {
    ctx.fillStyle = `hsl(${tone} ${low + random() * (high - low)}% / 0.6)`;
    ctx.fillRect(random() * 512, random() * 512, 1.6, tall);
  }
});

export const ASPHALT = 6; // m per ulangan
export const asphalt = () => speckle('220 3%', 45, 77);
export const sand = () => speckle('38 26%', 52, 74);
export const grass = () => speckle('88 38%', 16, 38, 6);

// Cahaya lampu yang jatuh di tanah.
export const pool = () => draw(128, (ctx) => {
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, 'rgb(255 255 255 / 1)');
  glow.addColorStop(0.35, 'rgb(255 255 255 / 0.45)');
  glow.addColorStop(1, 'rgb(255 255 255 / 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
});

// Menyusun papan nama berbaris di satu gambar, setinggi sama. Papan bertulisan dan berwarna sama berbagi tempat;
// lebarnya dibulatkan ke kelipatan 1,25, jadi hurufnya melar paling banyak 12%.
export function shelves(signs, size, height) {
  const gap = 4; // supaya warna tetangga tidak merembes saat gambar diperkecil
  const drawn = new Map();
  let [x, y] = [0, 0];
  return signs.map((sign) => {
    const step = Math.round(Math.log(sign.width / sign.height) / Math.log(1.25));
    const key = JSON.stringify([sign.text, sign.colour, sign.ink, step]);
    if (drawn.has(key)) return drawn.get(key);
    const w = Math.round(1.25 ** step * height);
    if (x + w > size) [x, y] = [0, y + height + gap];
    const cell = { x, y, w, h: height };
    x += w + gap;
    drawn.set(key, cell);
    return cell;
  });
}

export const SIGNS = 2048;
export function signAtlas(signs) {
  const cells = shelves(signs, SIGNS, 72);
  const texture = draw(SIGNS, (ctx) => {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    signs.forEach(({ text, colour, ink = '#f3e7c8' }, i) => {
      if (cells.indexOf(cells[i]) < i) return; // sudah digambar
      const { x, y, w, h } = cells[i];
      ctx.fillStyle = colour;
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      ctx.fillStyle = ink;
      const words = text.split(' ');
      const half = Math.ceil(words.length / 2);
      const lines = w < h * 4 && words.length > 1 && !/[←→]/.test(text) ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [text];
      lines.forEach((line, k) => {
        ctx.font = `bold ${(h * 0.62) / lines.length}px Georgia, "Times New Roman", serif`;
        ctx.fillText(line, x + w / 2, y + (h * (k + 0.55)) / lines.length, w * 0.92);
      });
    });
  });
  return { texture, cells };
}

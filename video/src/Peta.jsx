import { useEffect, useRef, useState } from 'react';
import { AbsoluteFill, Easing, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import landmarks from '../../src/landmarks.json';
import { dropPoint } from '../../src/world.js';

const byKey = Object.fromEntries(landmarks.map((l) => [l.key, l]));
const ROUTE = ['tugu', 'mall', 'beringharjo', 'vredeburg', 'nolkm', 'pagelaran'].map((key) => [byKey[key].name, dropPoint(byKey[key])]);

// Peta diputar: utara di kiri, supaya koridor yang memanjang muat di layar lebar.
export function Peta({ duration }) {
  const frame = useCurrentFrame();
  const canvas = useRef(null);
  const [data, setData] = useState(null);
  const [handle] = useState(() => delayRender('memuat peta'));

  useEffect(() => {
    fetch(staticFile('data/massing.json')).then((r) => r.json()).then(setData);
  }, []);

  useEffect(() => {
    if (!data) return;
    const c = canvas.current.getContext('2d');
    const zoom = interpolate(frame, [0, duration], [0.62, 0.68], { easing: Easing.inOut(Easing.ease) });
    const place = ([x, y]) => [960 + (-1230 - y) * zoom, 500 - (x + 150) * zoom];
    c.fillStyle = '#efe9dc';
    c.fillRect(0, 0, 1920, 1080);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const line = (points) => {
      c.beginPath();
      points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...place(p)));
    };
    c.strokeStyle = '#ffffff';
    for (const road of data.roads) {
      line(road.path);
      c.lineWidth = Math.max(1, road.width * zoom);
      c.stroke();
    }
    c.fillStyle = '#c9a98f';
    for (const building of data.buildings) {
      line(building.ring);
      c.fill();
    }

    const points = ROUTE.map(([, p]) => p);
    const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
    let left = interpolate(frame, [12, duration - 25], [0, lengths.reduce((a, b) => a + b)], {
      extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic),
    });
    const drawn = [points[0]];
    lengths.forEach((length, i) => {
      if (left <= 0) return;
      const t = Math.min(1, left / length);
      drawn.push([0, 1].map((k) => points[i][k] + t * (points[i + 1][k] - points[i][k])));
      left -= length;
    });
    line(drawn);
    c.strokeStyle = '#c0261c';
    c.lineWidth = 9;
    c.stroke();

    c.font = '600 28px "Segoe UI", sans-serif';
    c.textAlign = 'center';
    ROUTE.slice(0, drawn.length - 1 || 1).concat(drawn.length === ROUTE.length ? [ROUTE.at(-1)] : []).forEach(([name, p], i) => {
      const [x, y] = place(p);
      c.beginPath();
      c.arc(x, y, 10, 0, 7);
      c.fillStyle = '#c0261c';
      c.fill();
      const ty = y + [-40, 62, -40, 62, -84, 62][i]; // Beringharjo dan Titik Nol berdekatan
      c.lineWidth = 8;
      c.strokeStyle = '#efe9dc';
      c.strokeText(name, x, ty);
      c.fillStyle = '#2b1a12';
      c.fillText(name, x, ty);
    });
    continueRender(handle);
  }, [data, frame, duration, handle]);

  return <AbsoluteFill><canvas ref={canvas} width={1920} height={1080} /></AbsoluteFill>;
}

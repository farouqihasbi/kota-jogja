import { useEffect, useRef, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createLight } from '../../src/light.js';

const WHEEL = 0.33;
// Titik di peta (x timur, y utara). camera menerima becak, arah maju, kanan, dan kemajuan 0..1.
const SHOTS = [
  { until: 5, hour: 16.5, from: [5, 12], to: [6, -8], camera: (t) => ({ ahead: 5.4 - 1.8 * t, right: 3.4 - 1 * t, up: 1.1 + 0.6 * t }) },
  { until: 10, hour: 9, from: [-151, -1220], to: [-154, -1245], camera: (t) => ({ ahead: 1.5 - 4.5 * t, right: -4.4, up: 1.4 + 0.5 * t }) },
  { until: Infinity, hour: 17.4, from: [-308, -2385], to: [-309.6, -2407], camera: (t) => ({ ahead: -5 - 1.2 * t, right: 1.4 - 1.4 * t, up: 2.3 + 0.7 * t }) },
];
const LAST = 7; // detik untuk adegan terakhir, termasuk judul

async function build(canvas, width, height) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 6000);
  const light = createLight(renderer, scene);
  const loader = new GLTFLoader();
  const [city, shops, landmarks, becak] = (await Promise.all(['city', 'shops', 'landmarks', 'becak']
    .map((name) => loader.loadAsync(staticFile(`models/${name}.glb`))))).map((gltf) => gltf.scene);
  for (const model of [city, shops, landmarks, becak]) {
    model.traverse((part) => {
      part.receiveShadow = true;
      part.castShadow = !['roads', 'ground'].includes(part.name);
    });
  }
  scene.add(city, shops, landmarks, becak);
  const wheels = ['roda-kiri', 'roda-kanan', 'roda-belakang'].map((name) => becak.getObjectByName(name));
  let hour = null;

  // Semua dihitung dari detik saja: Remotion merender frame secara acak dan paralel.
  return (seconds) => {
    const index = SHOTS.findIndex((shot) => seconds < shot.until);
    const shot = SHOTS[index];
    const start = index ? SHOTS[index - 1].until : 0;
    const t = Math.min(1, (seconds - start) / (Number.isFinite(shot.until) ? shot.until - start : LAST));
    const [dx, dy] = [shot.to[0] - shot.from[0], shot.to[1] - shot.from[1]];
    const length = Math.hypot(dx, dy);
    const [fx, fy] = [dx / length, dy / length];
    const [x, y] = [shot.from[0] + dx * t, shot.from[1] + dy * t];
    becak.position.set(x, 0, -y);
    becak.rotation.y = -Math.atan2(fx, fy);
    for (const wheel of wheels) wheel.rotation.x = -(length * t) / WHEEL;

    const { ahead, right, up } = shot.camera(t);
    camera.position.set(x + fx * ahead + fy * right, up, -(y + fy * ahead - fx * right));
    camera.lookAt(x, 1.05, -y);
    if (hour !== shot.hour) {
      hour = shot.hour;
      light.setHour(hour, becak.position);
    }
    light.follow(becak.position);
    renderer.render(scene, camera);
  };
}

export function City() {
  const { fps, width, height } = useVideoConfig();
  const seconds = useCurrentFrame() / fps;
  const canvas = useRef(null);
  const [draw, setDraw] = useState(null);
  const [handle] = useState(() => delayRender('memuat kota', { timeoutInMilliseconds: 120000 }));

  useEffect(() => {
    build(canvas.current, width, height).then((ready) => setDraw(() => ready));
  }, [width, height]);

  useEffect(() => {
    if (!draw) return;
    draw(seconds);
    continueRender(handle);
  }, [draw, seconds, handle]);

  return <AbsoluteFill><canvas ref={canvas} style={{ width, height }} /></AbsoluteFill>;
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { project } from '../tools/geo.mjs';
import { NEAR, buildGrid } from './collision.js';
import { label, nearest } from './info.js';
import { createPlayer } from './player.js';
import { sunFor } from './sky.js';
import landmarkData from './landmarks.json';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xaecbe8);
scene.fog = new THREE.Fog(0xaecbe8, 300, 3500);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, NEAR, 6000);
const hemisphere = new THREE.HemisphereLight(0xdfeaff, 0x6b5a45, 1.4);
const sun = new THREE.DirectionalLight(0xfff1d8, 2);
sun.position.set(300, 800, 200);
scene.add(hemisphere, sun);

const NIGHT = new THREE.Color(0x0b1226);
const DUSK = new THREE.Color(0xe89a62);
const DAY = new THREE.Color(0xaecbe8);

function setHour(hour) {
  const { elevation, intensity } = sunFor(hour);
  const east = Math.cos((Math.PI * (hour - 6)) / 12); // pagi dari timur, sore dari barat
  sun.position.set(east * 600, Math.sin(THREE.MathUtils.degToRad(elevation)) * 800, 200);
  sun.intensity = 2 * intensity;
  hemisphere.intensity = 0.8 + 0.6 * intensity; // malam tetap cukup terang untuk berjalan
  if (intensity < 0.5) scene.background.lerpColors(NIGHT, DUSK, intensity * 2);
  else scene.background.lerpColors(DUSK, DAY, intensity * 2 - 1);
  scene.fog.color.copy(scene.background);
  $('hour-label').textContent = `${String(Math.floor(hour)).padStart(2, '0')}.${hour % 1 ? '30' : '00'}`;
}

$('hour').addEventListener('input', (event) => setHour(Number(event.target.value)));
setHour(Number($('hour').value)); // browser bisa mengingat posisi slider saat muat ulang

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const landmarks = landmarkData.map((landmark) => {
  const [x, y] = project(landmark.lat, landmark.lon);
  return { ...landmark, x, y };
});

const square = ({ x, y, solidHalfSize: s }) => [[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s]];

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

async function start() {
  const loader = new GLTFLoader();
  const [gltf, monuments, massing] = await Promise.all([
    loader.loadAsync('models/city.glb'),
    loader.loadAsync('models/landmarks.glb'),
    fetchJson('data/massing.json'),
  ]);
  scene.add(gltf.scene, monuments.scene);
  // Tapak yang diganti model landmark tidak menghalangi, kecuali yang memang padat.
  const solid = new Set(landmarks.flatMap((l) => l.solidWays ?? []));
  const grid = buildGrid([
    ...massing.buildings.filter((b) => !b.hidden || solid.has(b.way)).map((b) => b.ring),
    ...landmarks.filter((l) => l.solidHalfSize > 0).map(square),
  ]);
  const button = $('play');
  let story = null;
  const player = createPlayer(camera, renderer.domElement, grid, (playing) => {
    $('menu').hidden = playing;
    $('aim').hidden = !playing || player.dragMode;
    if (playing) {
      button.blur();
    } else {
      button.textContent = 'Lanjut';
      button.focus();
    }
  });

  // Klik tanpa menyeret = tanya nama bangunan: di titik bidik, atau di kursor bila tidak terkunci.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pressed = null;
  renderer.domElement.addEventListener('pointerdown', (event) => { pressed = [event.clientX, event.clientY]; });
  renderer.domElement.addEventListener('pointerup', (event) => {
    if (!player.playing || !pressed) return;
    if (Math.hypot(event.clientX - pressed[0], event.clientY - pressed[1]) > 5) return;
    if (player.dragMode) pointer.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2);
    else pointer.set(0, 0);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects([gltf.scene, monuments.scene], true)[0];
    const ids = hit?.object.geometry.attributes._bid; // GLTFLoader mengecilkan nama atribut
    const building = ids && massing.buildings[Math.round(ids.getX(hit.face.a))];
    const landmark = hit && landmarks.find((l) => [hit.object.name, hit.object.parent.name].includes(l.key));
    $('info').textContent = building ? label(building) : landmark?.name ?? '';
  });

  button.disabled = false;
  button.textContent = 'Mulai';
  button.focus();
  // Browser menolak mengunci ulang sesaat setelah Esc; klik kedua akan berhasil.
  button.addEventListener('click', () => player.start());

  const timer = new THREE.Timer();
  renderer.setAnimationLoop((time) => {
    timer.update(time);
    const dt = timer.getDelta();
    if (player.playing) player.update(dt);
    const near = nearest([player.position.x, -player.position.z], landmarks);
    if (near !== story) {
      story = near;
      $('story-title').textContent = near?.name ?? '';
      $('story-text').textContent = near?.story ?? '';
    }
    const clip = player.position.y > 60 ? 2 : NEAR; // dari udara, near lebih jauh mencegah jalan berkedip
    if (camera.near !== clip) {
      camera.near = clip;
      camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
  });

  if (import.meta.env.DEV) window.__game = { THREE, scene, camera, renderer, player, massing, gltf, monuments };
}

start().catch((error) => {
  console.error(error);
  $('error').textContent = 'Kota gagal dimuat. Muat ulang halaman.';
  $('play').textContent = 'Gagal memuat';
});

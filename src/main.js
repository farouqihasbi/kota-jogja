import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { project } from '../tools/geo.mjs';
import { buildGrid } from './collision.js';
import { label, nearest } from './info.js';
import { createPlayer } from './player.js';
import landmarkData from './landmarks.json';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xaecbe8);
scene.fog = new THREE.Fog(0xaecbe8, 300, 3500);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 6000);
const hemisphere = new THREE.HemisphereLight(0xdfeaff, 0x6b5a45, 1.4);
const sun = new THREE.DirectionalLight(0xfff1d8, 2);
sun.position.set(300, 800, 200);
scene.add(hemisphere, sun);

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
  const [gltf, massing] = await Promise.all([
    new GLTFLoader().loadAsync('models/city.glb'),
    fetchJson('data/massing.json'),
  ]);
  scene.add(gltf.scene);
  const grid = buildGrid([
    ...massing.buildings.map((b) => b.ring),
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
    const hit = raycaster.intersectObject(gltf.scene, true)[0];
    const ids = hit?.object.geometry.attributes._bid; // GLTFLoader mengecilkan nama atribut
    const building = ids && massing.buildings[Math.round(ids.getX(hit.face.a))];
    $('info').textContent = building ? label(building) : '';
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
    renderer.render(scene, camera);
  });

  if (import.meta.env.DEV) window.__game = { THREE, scene, camera, renderer, player, massing, gltf };
}

start().catch((error) => {
  console.error(error);
  $('error').textContent = 'Kota gagal dimuat. Muat ulang halaman.';
  $('play').textContent = 'Gagal memuat';
});

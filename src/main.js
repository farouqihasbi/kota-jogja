import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { project } from '../tools/geo.mjs';
import { NEAR, buildGrid } from './collision.js';
import { label, nearest } from './info.js';
import { createSharpness } from './sharpness.js';
import { createStreet } from './street.js';
import { createLight } from './light.js';
import { arrived, arrowAngle, distance, fare, nextDestination } from './orders.js';
import { createPlayer } from './player.js';
import { cityRings, dropPoint } from './world.js';
import icons from './icons.json';
import landmarkData from './landmarks.json';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, NEAR, 6000);
const light = createLight(renderer, scene);

let decor = null; // terisi setelah model dimuat
let night = 0;

function setHour(hour) {
  night = light.setHour(hour, camera.position);
  decor?.setNight(night);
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
// Dari becak, cerita muncul di titik turun, bukan di tengah bangunan.
const stops = landmarks.map((landmark) => {
  const [x, y] = dropPoint(landmark);
  return { ...landmark, x, y };
});
const rupiah = (amount) => `Rp${amount.toLocaleString('id-ID')}`;

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

async function start() {
  const loader = new GLTFLoader();
  const [gltf, shops, monuments, becakModel, props, massing, street] = await Promise.all([
    loader.loadAsync('models/city.glb'),
    loader.loadAsync('models/shops.glb'),
    loader.loadAsync('models/landmarks.glb'),
    loader.loadAsync('models/becak.glb'),
    loader.loadAsync('models/props.glb'),
    fetchJson('data/massing.json'),
    fetchJson('data/street.json'),
  ]);
  decor = createStreet({ props: props.scene, becak: becakModel.scene, shops: shops.scene, city: gltf.scene, monuments: monuments.scene }, street);
  decor.setNight(night);
  scene.add(gltf.scene, shops.scene, monuments.scene, becakModel.scene, decor.group);
  for (const model of [gltf.scene, shops.scene, monuments.scene, becakModel.scene]) {
    model.traverse((part) => {
      part.receiveShadow = true;
      part.castShadow = !['roads', 'ground'].includes(part.name);
    });
  }
  becakModel.scene.getObjectByName('pengayuh').visible = false; // pemainlah pengayuhnya
  const wheels = ['roda-kiri', 'roda-kanan', 'roda-belakang'].map((name) => becakModel.scene.getObjectByName(name));
  const grid = buildGrid(cityRings(massing, landmarks, icons, street));
  const buttons = { becak: $('ride'), jalan: $('walk') };
  let story = null;
  let order = null; // { to, from: [x, y] }
  let earned = 0;
  let paid = false; // kabar "Sampai" masih tampil
  const player = createPlayer(camera, renderer.domElement, grid, (playing) => {
    $('menu').hidden = playing;
    $('aim').hidden = !playing || player.dragMode;
    $('order').hidden = !playing || player.mode !== 'becak';
    if (playing) {
      document.activeElement.blur();
      if (player.mode === 'becak' && !order) takeOrder('tugu'); // mulai di Tugu
    } else {
      buttons.becak.textContent = player.mode === 'becak' ? 'Lanjut narik becak' : 'Narik becak';
      buttons.jalan.textContent = player.mode === 'jalan' ? 'Lanjut jalan kaki' : 'Jalan kaki';
      buttons[player.mode].focus();
    }
  });

  function takeOrder(here) {
    order = { to: nextDestination(stops, here), from: [player.becak.x, player.becak.y] };
    $('order-text').textContent = `Ke ${order.to.name} nggih.`;
  }

  function updateOrder(dt) {
    const { x, y, heading, speed } = player.becak;
    const drop = [order.to.x, order.to.y];
    if (arrived([x, y], speed, drop)) {
      const amount = fare(distance(order.from, drop));
      earned += amount;
      paid = true;
      $('info').textContent = `Sampai di ${order.to.name}! Ongkos ${rupiah(amount)}.`;
      $('earned').textContent = rupiah(earned);
      takeOrder(order.to.key);
      return;
    }
    const metres = distance([x, y], drop);
    $('arrow').style.rotate = `${arrowAngle([x, y], heading, drop)}rad`;
    $('metres').textContent = metres <= 12 ? 'berhenti di sini' : `${(Math.round(metres / 10) * 10).toLocaleString('id-ID')} m`;
    for (const wheel of wheels) wheel.rotation.x -= (speed * Math.min(dt, 0.05)) / 0.33;
  }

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
    const hit = raycaster.intersectObjects([gltf.scene, shops.scene, monuments.scene], true)[0];
    const ids = hit?.object.geometry.attributes._bid; // GLTFLoader mengecilkan nama atribut
    const building = ids && massing.buildings[Math.round(ids.getX(hit.face.a))];
    const landmark = hit && [...landmarks, ...icons].find((l) => [hit.object.name, hit.object.parent.name].includes(l.key));
    $('info').textContent = building ? label(building) : landmark?.name ?? '';
  });

  buttons.becak.disabled = false;
  buttons.becak.textContent = 'Narik becak';
  buttons.jalan.hidden = false;
  buttons.becak.focus();
  // Browser menolak mengunci ulang sesaat setelah Esc; klik kedua akan berhasil.
  for (const [mode, button] of Object.entries(buttons)) button.addEventListener('click', () => player.start(mode));

  const sharpness = createSharpness(renderer.getPixelRatio());
  const timer = new THREE.Timer();
  renderer.setAnimationLoop((time) => {
    timer.update(time);
    const dt = timer.getDelta();
    if (player.playing) {
      const ratio = sharpness(dt);
      if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
      player.update(dt);
      if (player.mode === 'becak') updateOrder(dt);
    }
    becakModel.scene.position.set(player.becak.x, 0, -player.becak.y);
    becakModel.scene.rotation.y = -player.becak.heading;
    const near = nearest([player.position.x, -player.position.z], player.mode === 'becak' ? stops : landmarks);
    if (near?.key !== story?.key) {
      story = near;
      if (paid && !near) {
        paid = false;
        $('info').textContent = '';
      }
      $('story-title').textContent = near?.name ?? '';
      $('story-text').textContent = near?.story ?? '';
    }
    const clip = player.position.y > 60 ? 2 : NEAR; // dari udara, near lebih jauh mencegah jalan berkedip
    if (camera.near !== clip) {
      camera.near = clip;
      camera.updateProjectionMatrix();
    }
    light.follow(player.position);
    decor.follow(camera.position);
    renderer.render(scene, camera);
  });

  if (import.meta.env.DEV) window.__game = { THREE, light, decor, setHour, stops, get order() { return order; }, get earned() { return earned; }, scene, camera, renderer, player, massing, gltf, monuments };
}

start().catch((error) => {
  console.error(error);
  $('error').textContent = 'Kota gagal dimuat. Muat ulang halaman.';
  $('ride').textContent = 'Gagal memuat';
});

import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { sunFor } from './sky.js';

const NIGHT = new THREE.Color(0x060a16);
const DUSK = new THREE.Color(0xd98a55);
const DAY = new THREE.Color(0xa9c4dc);
const SUN_LOW = new THREE.Color(0xff8a42);
const SUN_HIGH = new THREE.Color(0xfff1dc);
const SHADOW = 60; // bayangan tajam hanya ±60 m di sekitar pemain

// Satu arah matahari menggerakkan langit, pantulan, cahaya, dan bayangan.
export function createLight(renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.45;
  renderer.shadowMap.enabled = true;

  const sky = new Sky();
  sky.scale.setScalar(5000);
  sky.material.uniforms.rayleigh.value = 1.5;
  scene.fog = new THREE.Fog(DAY.clone(), 300, 3500);
  // Langit dan awan mahal dihitung per piksel; dipotret sekali tiap jam berubah, lalu jadi latar biasa.
  const studio = new THREE.Scene();
  studio.add(sky);
  const dome = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType });
  const dish = new THREE.CubeCamera(0.1, 10, dome);

  const fill = new THREE.HemisphereLight(0xdfeaff, 0x6b5a45, 1);
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -SHADOW, right: SHADOW, top: SHADOW, bottom: -SHADOW, near: 1, far: 600 });
  sun.shadow.normalBias = 0.1;
  scene.add(fill, sun, sun.target);

  const direction = new THREE.Vector3();
  const pmrem = new THREE.PMREMGenerator(renderer);
  let environment = null;

  function follow({ x, z }) {
    // Digeser per 8 m saja, supaya tepi bayangan tidak bergetar saat bergerak.
    sun.target.position.set(Math.round(x / 8) * 8, 0, Math.round(z / 8) * 8);
    sun.position.copy(direction).multiplyScalar(300).add(sun.target.position);
  }

  function setHour(hour, position) {
    const { elevation, intensity, night } = sunFor(hour);
    const height = Math.sin(THREE.MathUtils.degToRad(elevation));
    direction.set(Math.cos((Math.PI * (hour - 6)) / 12), height, 0.3).normalize(); // timur ke barat, condong ke selatan
    sun.color.lerpColors(SUN_LOW, SUN_HIGH, intensity);
    sun.intensity = 7 * intensity;
    sun.castShadow = intensity > 0;
    fill.intensity = 2.6 - 1.7 * intensity; // malam tetap cukup terang untuk jalan
    const dark = height < -0.05;
    if (intensity < 0.3) scene.fog.color.lerpColors(NIGHT, DUSK, intensity / 0.3);
    else scene.fog.color.lerpColors(DUSK, DAY, (intensity - 0.3) / 0.7);

    const { uniforms } = sky.material;
    uniforms.sunPosition.value.copy(direction);
    uniforms.showSunDisc.value = false; // cakram matahari membuat bintik di pantulan
    environment?.dispose();
    environment = pmrem.fromScene(studio);
    scene.environment = environment.texture;
    scene.environmentIntensity = dark ? 0 : 0.4 - 0.25 * intensity;
    uniforms.showSunDisc.value = true;
    dish.update(renderer, studio);
    scene.background = dark ? NIGHT : dome.texture;
    follow(position);
    return night;
  }

  return { setHour, follow, sun, fill };
}

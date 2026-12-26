import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, Group, InstancedMesh, DoubleSide, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, Quaternion, Shape, ShapeGeometry, Vector2, Vector3,
} from 'three';
import { ASPHALT, SIGNS, STONE, asphalt, grass, leaves, pool, sand, signAtlas, stone } from './patterns.js';

const CHUNK = 110; // m; potongan di luar pandangan tidak ikut digambar
const PEOPLE = ['pengayuh', 'penumpang']; // becak mangkal kosong
const UP = new Vector3(0, 1, 0);
const LAMP = new Color(1, 0.58, 0.22);

// Satu InstancedMesh per benda, per material, per ruas.
export function plant(template, places, vary) {
  template.updateWorldMatrix(false, true);
  const home = template.matrixWorld.clone().invert();
  const chunks = Map.groupBy(places, ([, y]) => Math.floor(y / CHUNK));
  const meshes = [];
  template.traverse((part) => {
    if (!part.isMesh || [part.name, part.parent.name].some((name) => PEOPLE.includes(name))) return;
    const local = home.clone().multiply(part.matrixWorld);
    for (const group of chunks.values()) {
      const mesh = new InstancedMesh(part.geometry, part.material, group.length);
      group.forEach(([x, y, heading], i) => {
        const size = vary ? 0.85 + 0.35 * ((Math.abs(x * 7 + y) * 0.618) % 1) : 1;
        const place = new Matrix4().compose(
          new Vector3(x, 0, -y), new Quaternion().setFromAxisAngle(UP, -heading), new Vector3(size, size, size),
        );
        mesh.setMatrixAt(i, place.multiply(local));
      });
      mesh.castShadow = true;
      mesh.receiveShadow = !part.material.isMeshLambertMaterial;
      meshes.push(mesh);
    }
  });
  return meshes;
}

// Bidang datar dari cincin peta; koordinat teksturnya meter peta.
function flat(rings, height, material) {
  const geometry = new ShapeGeometry(rings.map((ring) => new Shape(ring.map(([x, y]) => new Vector2(x, y)))));
  geometry.rotateX(-Math.PI / 2).translate(0, height, 0);
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

export const PLAZA = -0.05; // m; lebih rendah membuat perabot mengambang, lebih tinggi berkedip dengan trotoar

function pave({ walks, guides, grounds }) {
  const [paving, plaza, setts] = [stone(), stone(35, 58), stone(210, 47)];
  const [[x1, y1], [x2, y2]] = [walks[0][0], walks[0][walks[0].length / 2 - 1]];
  for (const texture of [paving, plaza, setts]) {
    texture.repeat.setScalar(1 / STONE);
    texture.rotation = Math.atan2(y1 - y2, x1 - x2) - Math.PI / 2; // nat batu sejajar jalan
  }
  const [dunes, lawn] = [sand(), grass()];
  for (const texture of [dunes, lawn]) texture.repeat.setScalar(1 / ASPHALT);
  return [
    flat(walks, -0.02, new MeshStandardMaterial({ map: paving, roughness: 0.85 })),
    flat(grounds.batu, PLAZA, new MeshStandardMaterial({ map: plaza, roughness: 0.85 })),
    flat(grounds.pasir, -0.02, new MeshStandardMaterial({ map: dunes, roughness: 1 })),
    flat(grounds.rumput, -0.02, new MeshStandardMaterial({ map: lawn, roughness: 1 })),
    // Menempel di aspal; polygonOffset menjaganya tetap di atas tanpa berkedip.
    flat(grounds.simpang, 0.056, new MeshStandardMaterial({
      map: setts, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    })),
    flat(guides, 0.005, new MeshStandardMaterial({ color: 0xb9b19c, roughness: 0.9 })),
  ];
}

function hangSigns(signs) {
  const { texture, cells } = signAtlas(signs);
  const [position, normal, uv, index] = [[], [], [], []];
  signs.forEach(({ x, y, z, width, height, heading }, i) => {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const cell = cells[i];
    // Dilihat dari depan, kiri papan ada di kanan arah hadapnya.
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const right = (0.5 - u) * width;
      position.push(x + right * cos, z + (v - 0.5) * height, -(y - right * sin));
      normal.push(sin, 0, -cos);
      uv.push((cell.x + u * cell.w) / SIGNS, 1 - (cell.y + (1 - v) * cell.h) / SIGNS);
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  const mesh = new Mesh(geometry, new MeshStandardMaterial({
    map: texture, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0, roughness: 0.6,
  }));
  mesh.receiveShadow = true;
  return mesh;
}

// Tiap toko menyalakan atau memadamkan jendelanya sendiri, dipilih dari nomor bangunan.
function lightByShop(material, share) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _bid;\nvarying float vLit;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLit = step(fract(sin(_bid * 12.9898) * 43758.5453), ${share.toFixed(2)});`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLit;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vLit;');
  };
  material.customProgramCacheKey = () => `toko-${share}`;
}

// Noda tembok dan alur genteng dihitung dari letak titik di kota, jadi tidak perlu gambar atau koordinat tekstur.
function weather(material) {
  const tiles = material.name === 'genteng';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float stain = 0.5 + 0.25 * sin(vPlace.x * 1.3 + 1.7 * sin(vPlace.y * 2.1)) + 0.25 * sin(vPlace.z * 1.1 + vPlace.y * 0.6 + 2.0 * sin(vPlace.x * 0.7));
        stain = mix(stain, 0.5, clamp(length(fwidth(vPlace)) * 8.0, 0.0, 1.0)); // dari jauh polanya terlihat berulang
        diffuseColor.rgb *= 1.0 - 0.16 * stain - 0.25 * (1.0 - smoothstep(0.0, 1.3, vPlace.y));
        ${tiles ? `float row = vPlace.y / 0.1;
        diffuseColor.rgb *= 1.0 - 0.45 * (1.0 - clamp(1.5 * fwidth(row), 0.0, 1.0)) * smoothstep(0.55, 1.0, fract(row));` : ''}`);
  };
  material.customProgramCacheKey = () => (tiles ? 'genteng' : 'tembok');
}

const WALLS = ['putih', 'krem', 'gading', 'pupus', 'langit', 'abu', 'ungu', 'genteng'];

function texturedRoads(city) {
  const surface = asphalt();
  city.traverse((part) => {
    if (part.name !== 'roads') return;
    const { position } = part.geometry.attributes;
    const uv = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i += 1) uv.set([position.getX(i) / ASPHALT, position.getZ(i) / ASPHALT], i * 2);
    part.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    part.material.map = surface;
    part.material.color.multiplyScalar(2.4); // teksturnya abu-abu terang
  });
}

export function createStreet({ props, becak, shops, city, monuments }, street) {
  const group = new Group();
  const glow = []; // [material, terang malam]
  const named = (root, name) => {
    let found = null;
    root.traverse(({ material }) => { if (material?.name === name) found = material; });
    return found;
  };
  // Lembar daun saling menutupi berlapis-lapis, jadi tiap pikselnya harus murah.
  const leaf = new MeshLambertMaterial({ color: 0xc4c6a2, map: leaves(), alphaTest: 0.4, side: DoubleSide });
  props.traverse((part) => { if (part.material?.name === 'daun') part.material = leaf; });
  glow.push([named(props, 'cahaya'), 4], [named(shops, 'etalase'), 1.3], [named(shops, 'kaca'), 0.8],
    [named(monuments, 'cahaya'), 4], [named(monuments, 'kaca'), 0.35], [named(monuments, 'putih'), 0.1]); // gedung lembaga disorot lampu
  for (const [material] of glow) material.emissive.copy(LAMP);
  lightByShop(named(shops, 'etalase'), 0.8);
  lightByShop(named(shops, 'kaca'), 0.4);
  texturedRoads(city);
  for (const name of WALLS) weather(named(shops, name));
  for (const name of ['putih', 'krem', 'genteng']) weather(named(monuments, name));

  for (const [kind, places] of Object.entries(street.props)) {
    const template = kind === 'becak' ? becak : props.getObjectByName(kind);
    group.add(...plant(template, places, ['pohon', 'beringin'].includes(kind)));
  }
  group.add(...pave(street));
  const signs = hangSigns(street.signs);
  glow.push([signs.material, 1.3]);
  group.add(signs);

  const spill = new MeshBasicMaterial({
    map: pool(), color: LAMP, transparent: true, blending: AdditiveBlending, depthWrite: false,
  });
  const lamps = street.props.lampu;
  const pools = new InstancedMesh(new CircleGeometry(7, 24).rotateX(-Math.PI / 2), spill, lamps.length);
  lamps.forEach(([x, y], i) => pools.setMatrixAt(i, new Matrix4().makeTranslation(x, 0.08, -y)));
  group.add(pools);

  function setNight(amount) {
    for (const [material, bright] of glow) material.emissiveIntensity = bright * amount;
    spill.opacity = 0.7 * amount;
    pools.visible = amount > 0;
  }
  setNight(0);
  return { group, setNight };
}

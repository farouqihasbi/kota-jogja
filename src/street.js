import { Color, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { leaves } from './patterns.js';

const CHUNK = 110; // m; potongan di luar pandangan tidak ikut digambar
const UP = new Vector3(0, 1, 0);
const LAMP = new Color(1, 0.72, 0.38);

// Satu InstancedMesh per benda, per material, per ruas.
function plant(template, places, vary) {
  template.updateWorldMatrix(false, true);
  const home = template.matrixWorld.clone().invert();
  const chunks = Map.groupBy(places, ([, y]) => Math.floor(y / CHUNK));
  const meshes = [];
  template.traverse((part) => {
    if (!part.isMesh || !part.visible || part.parent.name === 'pengayuh') return;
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
      mesh.castShadow = mesh.receiveShadow = true;
      meshes.push(mesh);
    }
  });
  return meshes;
}

export function createStreet(props, becak, street) {
  const group = new Group();
  const glow = [];
  props.traverse(({ material }) => {
    if (material?.name === 'daun') Object.assign(material, { map: leaves(), alphaTest: 0.4 });
    if (material?.name === 'cahaya') glow.push(material);
  });
  for (const material of glow) material.emissive.copy(LAMP);

  for (const [kind, places] of Object.entries(street.props)) {
    const template = kind === 'becak' ? becak : props.getObjectByName(kind);
    group.add(...plant(template, places, kind === 'pohon'));
  }

  function setNight(amount) {
    for (const material of glow) material.emissiveIntensity = 6 * amount;
  }
  setNight(0);
  return { group, setNight };
}

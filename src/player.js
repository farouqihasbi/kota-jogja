import { Vector3 } from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { drive, stepOff } from './becak.js';
import { move, nearestFree } from './collision.js';

const EYE = 1.7;
const SADDLE = 1.85; // tinggi mata di sadel
const SADDLE_BACK = 0.5; // sisa 0,4 m ke tembok, cukup untuk bidang dekat kamera
const WALK = 4;
const RUN = 10;
const FLY = 25;
const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
  'ShiftLeft', 'ShiftRight', 'Space', 'KeyC', 'KeyF'];

export function createPlayer(camera, domElement, grid, onPlaying) {
  const controls = new PointerLockControls(camera, domElement);
  const down = new Set();
  const look = new Vector3();
  let mode = 'becak'; // atau 'jalan'
  let becak = { x: 0, y: -15, heading: Math.PI, speed: 0 }; // 15 m selatan Tugu, menghadap Malioboro
  let flying = false;
  let playing = false;
  let dragMode = false; // dipakai bila browser menolak Pointer Lock
  let everLocked = false;

  function setPlaying(value) {
    playing = value;
    if (!value) down.clear();
    onPlaying(value);
  }

  // peta: x = x, y = -z
  function sit() {
    camera.position.set(
      becak.x - SADDLE_BACK * Math.sin(becak.heading),
      SADDLE,
      -(becak.y - SADDLE_BACK * Math.cos(becak.heading)),
    );
  }

  function setMode(next) {
    if (next === mode) return;
    mode = next;
    flying = false;
    becak.speed = 0;
    if (mode === 'becak') {
      sit();
      camera.rotation.set(0, -becak.heading, 0);
    } else {
      const [x, y] = stepOff(grid, becak);
      camera.position.set(x, EYE, -y);
    }
  }

  camera.rotation.order = 'YXZ';
  camera.rotation.set(0, -becak.heading, 0);
  sit();

  addEventListener('keydown', (event) => {
    if (!playing || !KEYS.includes(event.code)) return;
    event.preventDefault();
    if (event.code === 'KeyF' && !event.repeat && mode === 'jalan') {
      flying = !flying;
      if (!flying) { // mendarat di dalam atau mepet bangunan: geser ke tempat terbuka terdekat
        const [x, y] = nearestFree(grid, [camera.position.x, -camera.position.z]);
        camera.position.set(x, EYE, -y);
      }
    }
    down.add(event.code);
  });
  addEventListener('keyup', (event) => down.delete(event.code));
  addEventListener('blur', () => down.clear());
  controls.addEventListener('lock', () => { everLocked = true; dragMode = false; setPlaying(true); });
  controls.addEventListener('unlock', () => setPlaying(false));
  // Mengunci ulang sesaat setelah Esc juga memicu galat; itu tidak boleh mengganti mode.
  document.addEventListener('pointerlockerror', () => {
    if (everLocked) return;
    dragMode = true;
    setPlaying(true);
  });
  addEventListener('keydown', (event) => { if (dragMode && playing && event.code === 'Escape') setPlaying(false); });
  domElement.addEventListener('pointermove', (event) => {
    if (!dragMode || !playing || !(event.buttons & 1)) return;
    camera.rotation.y -= event.movementX * 0.003;
    camera.rotation.x = Math.max(-1.5, Math.min(1.5, camera.rotation.x - event.movementY * 0.003));
  });

  const axis = (plus, minus) => (plus.some((k) => down.has(k)) ? 1 : 0) - (minus.some((k) => down.has(k)) ? 1 : 0);

  function update(dt) {
    const step = Math.min(dt, 0.05); // tab yang ditinggal tidak boleh membuat lompatan jauh
    const forward = axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']);
    const side = axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']);

    if (mode === 'becak') {
      const before = becak.heading;
      becak = drive(becak, { pedal: forward, steer: side }, step, grid);
      camera.rotation.y -= becak.heading - before; // pandangan ikut berbelok, mouse tetap bebas
      sit();
      return;
    }

    const speed = flying ? FLY : axis(['ShiftLeft', 'ShiftRight'], []) ? RUN : WALK;

    camera.getWorldDirection(look);
    const length = Math.hypot(look.x, look.z) || 1;
    const fx = look.x / length;
    const fz = look.z / length;
    let dx = fx * forward - fz * side;
    let dz = fz * forward + fx * side;
    const size = Math.hypot(dx, dz);
    if (size) { dx *= (speed * step) / size; dz *= (speed * step) / size; }

    if (flying) {
      camera.position.x += dx;
      camera.position.z += dz;
      camera.position.y = Math.max(EYE, camera.position.y + axis(['Space'], ['KeyC']) * FLY * step);
    } else {
      const [x, y] = move(grid, [camera.position.x, -camera.position.z], [dx, -dz]);
      camera.position.set(x, EYE, -y);
    }
  }

  return {
    update,
    position: camera.position,
    start(next) {
      setMode(next);
      controls.lock();
    },
    get mode() { return mode; },
    get becak() { return becak; },
    get playing() { return playing; },
    get dragMode() { return dragMode; },
    get flying() { return flying; },
  };
}

// Mengukur fps di Edge atau Chrome headless dengan GPU asli. Jalankan `npm run dev` dulu, lalu: node tools/fps.mjs
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { at } from './corridor.mjs';

const URL = 'http://localhost:5173/';
const PORT = 9333;
// Mata [x, y, tinggi] dan sasaran [x, y, tinggi].
const VIEWS = {
  'simpang tugu': [[...at(0, -45), 1.85], [0, 0, 6]],
  'margo utomo': [[...at(0, -300), 1.85], [...at(0, -400), 2.5]],
  'perlintasan': [[...at(0, -700), 1.85], [...at(0, -800), 2.5]],
  'malioboro tengah': [[...at(0, -1080), 1.85], [...at(0, -1200), 2.5]],
  'sadel utara': [[...at(0, -1410), 1.85], [...at(0, -1500), 2.5]],
  'sadel tengah': [[...at(0, -1640), 1.85], [...at(0, -1760), 2.5]],
  'trotoar': [[...at(9, -1545), 1.7], [...at(8, -1640), 2]],
  'titik nol': [[-250, -2005, 1.85], [-262, -2090, 4]],
  'pangurakan': [[...at(0, -2070), 1.85], [...at(0, -2180), 2.5]],
  'alun-alun': [[-279, -2235, 1.85], [-309, -2450, 5]],
  'udara selatan': [[-250, -1900, 120], [-290, -2250, 0]],
  'udara': [[...at(0, -1300), 120], [...at(0, -1640), 0]],
};

const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const profile = mkdtempSync(join(tmpdir(), 'fps-'));
const browser = spawn(exe, ['--headless=new', '--use-angle=d3d11', '--enable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', URL], { stdio: 'ignore' });
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

let page;
for (let i = 0; i < 60 && !page; i += 1) {
  await sleep(500);
  page = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json())
    .then((tabs) => tabs.find((tab) => tab.type === 'page' && tab.url.startsWith(URL))).catch(() => null);
}
if (!page) throw new Error('browser tidak menjawab');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve) => { socket.addEventListener('open', resolve); });
let last = 0;
const send = (method, params = {}) => new Promise((resolve) => {
  last += 1;
  const id = last;
  const listen = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id !== id) return;
    socket.removeEventListener('message', listen);
    resolve(message.result);
  };
  socket.addEventListener('message', listen);
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
};

for (const scale of [1, 1.5]) {
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: scale, mobile: false });
  await send('Page.reload');
  await sleep(1000);
  for (let i = 0; i < 120 && !(await evaluate('!!window.__game')); i += 1) await sleep(500);
  await send('Page.bringToFront');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  for (const hour of [10, 20]) {
    for (const [name, [eye, target]] of Object.entries(VIEWS)) {
      const fps = await evaluate(`(async () => {
        const g = window.__game;
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        g.setHour(${hour});
        g.camera.position.set(${eye[0]}, ${eye[2]}, ${-eye[1]});
        g.camera.lookAt(${target[0]}, ${target[2]}, ${-target[1]});
        await wait(1500);
        const [frame, start] = [g.renderer.info.render.frame, performance.now()];
        await wait(6000);
        return (g.renderer.info.render.frame - frame) / ((performance.now() - start) / 1000);
      })()`);
      console.log(`${1920 * scale}x${1080 * scale} pukul ${hour} ${name}: ${fps.toFixed(0)} fps`);
    }
  }
}
await send('Browser.close');
socket.close();
browser.kill();
await sleep(1000);
rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });

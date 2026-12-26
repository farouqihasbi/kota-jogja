# Simulator Jogja v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Game jelajah santai 3D di browser pada koridor Tugu, Malioboro, Keraton.

**Architecture:** Skrip Node mengubah OSM menjadi `massing.json` (meter, tinggi). Grasshopper mengekstrusinya menjadi OBJ, Blender menggabungnya menjadi GLB, three.js memainkannya. `massing.json` juga dipakai browser untuk tabrakan dan info klik.

**Tech Stack:** Node 24 (`node --test`), three 0.188.0, vite 8.4.6, Rhino + Grasshopper (RhinoMCP), Blender (MCP for Blender), JavaScript ESM.

**Spec:** `docs/superpowers/specs/2026-12-26-simulator-jogja-design.md`

## Global Constraints

- Satuan meter. Titik nol: Tugu, `lat -7.7829099, lon 110.3670713`. Peta `(x=timur, y=utara)`; three.js `(x, tinggi, -y)`.
- Bbox data: `-7.8130,110.3600,-7.7800,110.3700`.
- Tinggi: `height`, lalu `building:levels` x 3,5 m, lalu nilai bawaan menurut jenis.
- Mata pemain 1,7 m. Minimal 30 fps di laptop pengguna. `city.glb` di bawah 30 MB.
- "© OpenStreetMap contributors" selalu tampil.
- Dependensi hanya `three` dan `vite`.
- Skrip di `gh/` harus jalan di Python 2.7 dan 3 (tanpa f-string).

## Review Focus

1. Tag tinggi kotor (`"12 m"`, `"3;4"`, `"-1"`, `"abc"`, levels `0`): jatuh ke aturan berikutnya (Task 1).
2. Tapak rusak (kurang dari 3 titik, tidak tertutup): dilewati, tidak crash (Task 1).
3. Overpass gagal atau membalas kosong: data lama tidak tertimpa (Task 1).
4. Pindah dari terbang ke jalan di atas bangunan: pemain tidak terjebak (Task 4).
5. Tab ditinggal lalu dibuka lagi (dt besar): pemain tidak menembus tembok (Task 4).

---

### Task 1: Data OSM menjadi massing.json

**Files:** Create `package.json`, `.gitignore` (`node_modules/`, `data/`, `out/`), `tools/fetch-osm.mjs`, `tools/geo.mjs`, `tools/prepare.mjs`, `src/landmarks.json`. Test: `test/geo.test.mjs`.

**Interfaces (Produces):**
- `project(lat, lon) -> [x, y]` meter dari Tugu (equirectangular; 110574 m per derajat lintang, `111320*cos(lat0)` per derajat bujur).
- `buildingHeight(tags) -> number`
- `toRing(geometry: {lat,lon}[]) -> [number,number][] | null` (terbuka, berlawanan jarum jam)
- `public/data/massing.json`: `{buildings:[{id, way, name|null, kind, height, ring, hidden}], roads:[{width, path}]}`, `id` = indeks array.
- `src/landmarks.json`: `[{key, name, lat, lon, story, excludeWays:number[], solidHalfSize:number}]`

- [ ] **Step 1:** `git init`, `npm init -y`, set `"type":"module"`, scripts `test: node --test`, `data: node tools/fetch-osm.mjs && node tools/prepare.mjs`, `dev: vite`. `npm i three@0.188.0` dan `npm i -D vite@8.4.6`.
- [ ] **Step 2: Tulis tes gagal**

```js
assert.deepEqual(project(-7.7829099, 110.3670713), [0, 0]);
const [x, y] = project(-7.8054039, 110.364258);      // Pagelaran
assert.ok(Math.abs(x + 310) < 5 && Math.abs(y + 2487) < 10);
assert.equal(buildingHeight({ height: '12 m' }), 12);
assert.equal(buildingHeight({ 'building:levels': '3' }), 10.5);
assert.equal(buildingHeight({ height: '-1', 'building:levels': '2' }), 7);
assert.equal(buildingHeight({ height: 'abc', 'building:levels': '0', building: 'house' }), 4);
assert.equal(buildingHeight({ 'building:levels': '3;4' }), 10.5);
assert.equal(toRing([{ lat: -7.79, lon: 110.36 }, { lat: -7.79, lon: 110.361 }]), null);
// ditambah: cincin persegi tertutup searah jarum jam -> 4 titik, luas bertanda positif
```

- [ ] **Step 3:** `npm test`, harapkan FAIL (modul belum ada).
- [ ] **Step 4:** Tulis `tools/geo.mjs`. Bawaan tinggi: `house/residential/yes` 4, `retail/commercial` 7, `hotel` 14, `mosque/church/temple` 8, lainnya 5.
- [ ] **Step 5:** `npm test`, harapkan PASS.
- [ ] **Step 6:** `tools/fetch-osm.mjs`: Overpass `way[building]` dan `way[highway]` dengan `out geom`, simpan `data/osm.json` (perkiraan 5-10 MB). Tulis hanya jika status 200 dan elemen > 1000, selain itu exit 1. User-Agent generik.
  Beri komentar `shortcut: relasi multipolygon diabaikan; tambahkan bila ada gedung besar yang hilang`.
- [ ] **Step 7:** `src/landmarks.json`:
  - `tugu` -7.7829099, 110.3670713, `solidHalfSize` 2. Cerita: "Dibangun sekitar 1755 pada masa Sultan Hamengku Buwono I. Bentuk aslinya runtuh oleh gempa 1867; bentuk sekarang diresmikan 1889."
  - `stasiun` -7.7892387, 110.3634648. Cerita: "Stasiun Yogyakarta, dibuka 1887. Warga menyebutnya Stasiun Tugu."
  - `pagelaran` -7.8054039, 110.3642580, `excludeWays` [337341514]. Cerita: "Bangsal besar di sisi utara Keraton, menghadap Alun-alun Utara."
- [ ] **Step 8:** `tools/prepare.mjs`: bangunan di `excludeWays` tetap masuk dengan `hidden: true`. Lebar jalan: `primary` 12, `secondary` 10, `tertiary` 8, `residential` 5, `footway/path` 2, lainnya 4.
- [ ] **Step 9:** `npm run data`, harapkan sekitar 14.450 bangunan dan 1.426 jalan. Cek gagal: arahkan URL ke alamat salah, pastikan exit 1 dan `data/osm.json` tidak berubah.
- [ ] **Step 10:** Commit `feat: data OSM koridor`.

### Task 2: Ekstrusi di Grasshopper

Prasyarat: Rhino terbuka, `mcpstart` dijalankan.

**Files:** Create `gh/objio.py`, `gh/massing.py`, `gh/massing.gh`.

**Interfaces:**
- Consumes: `massing.json`.
- Produces: `write_obj(path, items)` dengan `items = [(name, Rhino.Geometry.Mesh)]`, Z-up, meter; `out/massing.obj` berisi objek `b<id>` dan `road_<i>`.

- [ ] **Step 1:** `gh/objio.py`: tulis OBJ sendiri (baris `o`, `v`, `f`), tidak lewat dialog ekspor Rhino.
- [ ] **Step 2:** `gh/massing.py`: komponen Python dengan input `json_path`, `out_path`, `run`. Lewati `hidden`. Tiap tapak: kurva tertutup, ekstrusi tertutup setinggi `height`, mesh. Jalan: satu quad per segmen di `z=0.05`. Output teks `count: <bangunan> <jalan> skipped: <n>`.
- [ ] **Step 3:** Susun definisi di kanvas (`gh_add_component`, `gh_build_graph`), simpan `gh/massing.gh`, jalankan.
- [ ] **Step 4:** Verifikasi: output `count` cocok dengan jumlah non-`hidden`, `skipped` di bawah 1%, `out/massing.obj` ada. Ambil gambar viewport.
- [ ] **Step 5:** Commit `feat: ekstrusi massa Grasshopper`.

### Task 3: Blender menjadi GLB

Prasyarat: Blender terbuka dengan addon MCP tersambung.

**Files:** Create `blender/export.py`, `public/models/city.glb`. Test: `test/glb.test.mjs`.

**Interfaces:** Produces `city.glb` dengan mesh `buildings` (atribut `_BID` FLOAT per titik), `roads`, `ground`.

- [ ] **Step 1: Tulis tes gagal.** Baca chunk JSON GLB dan assert: ukuran < 30e6; jumlah primitive < 20; primitive `buildings` punya `_BID`; bentang POSITION mesh `buildings` x 900-1500, z 3300-4200, y maks < 100.
- [ ] **Step 2:** `npm test`, harapkan FAIL (berkas belum ada).
- [ ] **Step 3:** `blender/export.py`: scene kosong; `wm.obj_import(forward_axis='Y', up_axis='Z', use_split_objects=True)`; tulis `_BID` dari nama `b<id>` sebelum `object.join`; material datar terakota, aspal, tanah; `export_scene.gltf(export_format='GLB', export_attributes=True)`.
- [ ] **Step 4:** Jalankan lewat MCP, lalu `npm test`, harapkan PASS.
- [ ] **Step 5:** Commit `feat: GLB kota`.

### Task 4: Bermain: kamera, jalan, terbang, tabrakan

**Files:** Create `index.html`, `src/main.js`, `src/player.js`, `src/collision.js`. Test: `test/collision.test.mjs`.

**Interfaces:**
- Consumes: `city.glb`, `massing.json`, `landmarks.json`.
- Produces: `buildGrid(rings, cell = 20) -> Grid`, `blocked(grid, x, y, r = 0.4) -> boolean`, `move(grid, [x,y], [dx,dy]) -> [x,y]`; `createPlayer(camera, domElement, grid) -> {update(dt), position}`.

- [ ] **Step 1: Tulis tes gagal** (kotak 10x10 di 0..10)

```js
const g = buildGrid([[[0,0],[10,0],[10,10],[0,10]]]);
assert.deepEqual(move(g, [-5, 5], [2, 0]), [-3, 5]);              // bebas
assert.ok(move(g, [-1, 5], [5, 0])[0] <= -0.4);                   // berhenti di tembok
assert.ok(move(g, [-1, 5], [100, 0])[0] <= -0.4);                 // langkah besar tidak tembus
assert.ok(move(g, [-1, 5], [1, 1])[1] > 5.9);                     // meluncur di tembok
assert.deepEqual(move(g, [5, 5], [1, 0]), [6, 5]);                // sudah di dalam: boleh keluar
```

- [ ] **Step 2:** `npm test`, harapkan FAIL.
- [ ] **Step 3:** Tulis `collision.js`. `move` memecah gerak menjadi sublangkah maks 0,25 m; coba xy, lalu x, lalu y. Tapak `solidHalfSize` landmark ikut dimasukkan ke grid.
- [ ] **Step 4:** `npm test`, harapkan PASS.
- [ ] **Step 5:** `player.js`: `PointerLockControls`; WASD; jalan 4 m/s, Shift 10; `F` terbang (25 m/s, Spasi naik, C turun); `dt` dibatasi 0,05.
- [ ] **Step 6:** `main.js` dan `index.html`: layar awal "Jalan-jalan Jogja" dengan tombol "Mulai" yang bisa difokus keyboard, petunjuk kontrol, Esc kembali ke jeda, atribusi OSM, pesan galat bila aset gagal dimuat. Mulai di `(x 0, y -15)`, menghadap selatan.
- [ ] **Step 7:** `npm run dev`, cek di browser: kota tampil, tidak ada galat konsol, W maju, tembok menahan, terbang lalu turun di atas gedung tidak terjebak.
- [ ] **Step 8:** Commit `feat: jelajah orang pertama`.

### Task 5: Klik bangunan dan kartu cerita

**Files:** Create `src/info.js`. Modify `src/main.js`, `index.html`. Test: `test/info.test.mjs`.

**Interfaces:** `label(building) -> string`, `nearest([x,y], points: {x,y}[], radius = 40) -> item | null`.

- [ ] **Step 1: Tes gagal**

```js
assert.equal(label({ name: 'Hotel X', kind: 'hotel' }), 'Hotel X');
assert.equal(label({ name: null, kind: 'house' }), 'Rumah (tanpa nama)');
assert.equal(label({ name: null, kind: 'yes' }), 'Bangunan (tanpa nama)');
assert.equal(nearest([0, 0], [{ x: 30, y: 0 }, { x: 10, y: 0 }]).x, 10);
assert.equal(nearest([0, 0], [{ x: 41, y: 0 }]), null);
```

- [ ] **Step 2:** `npm test` FAIL, tulis `info.js`, `npm test` PASS.
- [ ] **Step 3:** Saat pointer terkunci, klik = raycast dari tengah layar (ada titik bidik); `bid = geometry.attributes._bid.getX(face.a)` (GLTFLoader mengecilkan nama atribut). Nama OSM dipasang dengan `textContent`, bukan `innerHTML`.
- [ ] **Step 4:** Kartu cerita muncul dalam radius 40 m, `aria-live="polite"`.
- [ ] **Step 5:** Cek di browser, lalu commit `feat: info bangunan dan cerita`.

### Task 6: Landmark NURBS

**Files:** Create `gh/landmarks.py`, `public/models/landmarks.glb`. Modify `blender/export.py`, `src/landmarks.json`, `src/main.js`.

**Interfaces:** Consumes `write_obj`; produces objek `tugu`, `stasiun`, `pagelaran` di `out/landmarks.obj`.

- [ ] **Step 1:** Cari way bangunan utama stasiun (Overpass, `way[building](around:60,-7.7892387,110.3634648)`), isi `excludeWays`, ulangi `npm run data` serta Task 2 dan 3.
- [ ] **Step 2:** `gh/landmarks.py` (permukaan NURBS RhinoCommon, posisi dan tapak dari `massing.json`):
  - Tugu, tinggi sekitar 15 m: alas persegi, tiang meruncing, puncak kerucut emas.
  - Stasiun: fasad memanjang setinggi sekitar 9 m, deretan bukaan lengkung, atap miring.
  - Pagelaran: lantai, deretan tiang, atap limasan, sisi terbuka.
  Bandingkan dengan foto referensi; ukuran adalah perkiraan.
- [ ] **Step 3:** Ekspor lewat Blender ke `landmarks.glb`, muat di `main.js`.
- [ ] **Step 4:** Cek di browser tiap landmark ada di tempatnya dan tidak bertumpuk dengan balok generik. Kirim tangkapan layar ke pengguna.
- [ ] **Step 5:** Commit `feat: landmark`.

### Task 7: Siang-malam dan performa

**Files:** Create `src/sky.js`. Modify `src/main.js`, `index.html`. Test: `test/sky.test.mjs`.

**Interfaces:** `sunFor(hour) -> {elevation: number /* derajat */, intensity: number /* 0..1 */}`

- [ ] **Step 1:** Tes gagal: `sunFor(12).elevation` > 70; `sunFor(12).intensity === 1`; `sunFor(21).intensity === 0`; `sunFor(7).intensity` di antara 0 dan 1.
- [ ] **Step 2:** `npm test` FAIL, tulis `sky.js`, `npm test` PASS.
- [ ] **Step 3:** Slider jam 6-22 berlabel, warna langit, kabut, dan cahaya mengikuti `sunFor`.
- [ ] **Step 4:** Ukur fps 10 detik di Tugu dan saat terbang tinggi, tab terlihat di depan. Harus >= 30; bila kurang, pecah mesh `buildings` per blok agar frustum culling bekerja.
- [ ] **Step 5:** `npm test` dan `npx vite build` lulus, commit `feat: siang malam`. Minta pengguna mencoba: apakah terasa Jogja?

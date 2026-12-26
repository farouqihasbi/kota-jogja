# Potongan Contoh Ketandan–Ngejaman: rencana kerja

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 440 m Malioboro selatan sampai Margo Mulyo (y -1400 s.d. -1840) dikenali sebagai tempat aslinya, dan tetap lancar dilalui becak.

**Architecture:** Skrip Node menentukan toko mana yang dirinci dan di mana perabot berdiri. Grasshopper membentuk toko, Rhino membentuk ikon dan perabot, Blender menggabungkannya menjadi GLB. three.js menggambar perabot berulang, tanah berpola, papan nama, dan cahaya malam.

**Tech Stack:** Node 24, three.js r188, Vite 8, Rhino 9 dan Grasshopper (Python 3), Blender 5.3.

**Spec:** [rancangan kota](../specs/2026-12-26-kota-jogja-design.md). Bahan bentuk: [riset koridor](../../riset/2026-12-26-koridor-tugu-keraton.md).

## Global Constraints

- Dependensi gim tetap hanya `three` dan `vite`.
- Peta: x timur, y utara, meter, nol di Tugu. three.js: `(x, tinggi, -y)`.
- Minimal 30 fps di laptop ini pada 2880×1620, siang dan malam, tanpa penurunan ketajaman otomatis.
- Unduhan seluruh gim paling besar 30 MB. Seluruh adegan paling banyak 900 ribu segitiga.
- Papan nama memakai nama karangan. Foto tidak disalin sebagai tekstur.
- Kredit "© OpenStreetMap contributors" tetap tampil.
- Trotoar setinggi jalan.
- Rhino: jalankan instans sendiri dengan `_mcpstart` (port 10500), tutup hanya PID itu. Rhino milik pengguna tidak disentuh.
- Blender: `blender -b --factory-startup --python-exit-code 1 -P blender/export.py -- <model>`.
- Bekerja di branch `feat/kota` yang dibuat dari `feat/becak`.

## Fakta yang sudah diperiksa

- 75 bangunan berjarak kurang dari 25 m dari sumbu di potongan ini. Yang tidak punya tinggi di OSM mendapat 4 m, padahal di foto umumnya dua lantai.
- **Muka Pasar Beringharjo tidak ada di OSM**, sebagai way maupun relasi. Tapaknya ditetapkan di rencana ini.
- Teras Malioboro 1 = way 283886493, 55 m di barat sumbu, tinggi 17 m.
- Ngejaman = titik OSM 8 m di barat sumbu, y -1840.
- `hidden` di `massing.json` menghapus balok **dan** tabrakannya. Toko rinci harus tetap padat, jadi perlu tanda sendiri.
- Untuk tahap 2: gedung BNI adalah relasi 6264058, sehingga sekarang tidak ada di gim.

## Review Focus

1. Becak masuk trotoar lalu ingin kembali ke jalan: selalu ada celah selebar 2,4 m atau lebih, tidak lebih dari 20 m jauhnya.
2. Pejalan turun dari becak di samping bangku atau pohon: tidak terjebak di dalam perabot.
3. Klik toko, ikon, atau perabot: toko tetap menampilkan nama dari OSM, perabot tidak menimbulkan galat.
4. Slider jam digeser cepat bolak-balik siang dan malam: lampu ikut, memori tidak bertambah.
5. Terbang tinggi di atas potongan ini: trotoar dan jalan tidak berkedip.

---

### Task 1: Sumbu, toko, dan ikon di data

**Files:**
- Create: `tools/corridor.mjs`, `tools/shops.mjs`, `tools/shops.json`, `src/icons.json`
- Modify: `tools/prepare.mjs`, `src/world.js`, `src/main.js` (pemanggil `cityRings`)
- Test: `test/corridor.test.mjs`, `test/shops.test.mjs`, `test/prepare.test.mjs`, `test/becak.test.mjs` atau tes lain yang memanggil `cityRings`

**Interfaces:**
- Produces, `tools/corridor.mjs`:
  - `RANGE = { north: -1400, south: -1840 }`
  - `axisX(y): number`, interpolasi lurus antar titik `AXIS`
  - `at(d, y): [x, y]`, titik sejauh `d` meter dari sumbu, timur positif
  - `heading(y): number`, arah sumbu ke selatan, rad dalam [0, 2π), 0 = utara, searah jarum jam
- Produces, `tools/shops.mjs`:
  - `frontEdges(ring): number[]`, indeks sisi `i → i+1` yang menghadap sumbu
  - `shopOf(building, tags): Shop | null`
  - `Shop = { style: 'pecinan'|'indis'|'modern'|'besar', floors, height, wall, accent, sign, edges }`
- `massing.json`: bangunan rinci mendapat `shop`; yang lain tidak punya kunci itu. `height`-nya diganti `shop.height`.
- `src/icons.json`: `[{ key, name, excludeWays: number[], solidRings: [x, y][][] }]`
- `cityRings(massing, landmarks, icons = [], street = null)`: tambah semua `solidRings`, dan nanti `street.solid` (Task 4).

`AXIS`, dari way OSM 357658484 dan 141322063:
`[-100,-799] [-121,-966] [-135,-1076] [-157,-1255] [-179,-1431] [-186,-1487] [-200,-1606] [-213,-1707] [-220,-1760] [-230,-1833] [-235,-1872] [-247,-1974]`

Aturan toko:
- Dirinci bila titik tengahnya di dalam `RANGE`, titik terdekatnya kurang dari 25 m dari sumbu, tidak `hidden`, dan punya sisi menghadap sumbu (kosinus normal luar terhadap arah ke sumbu > 0,7).
- `floors`: dari `building:levels`; bila hanya ada `height`, `round(height / 3.8)`, minimal 1; bila tidak ada keduanya, 2.
- `height`: `height` OSM bila ada, selain itu `floors * 3.8`.
- `style`: `besar` bila `floors >= 4`; selain itu dari `id % 20`: 0–8 pecinan, 9–12 indis, sisanya modern.
- `wall` dari `['putih', 'krem', 'gading', 'abu', 'biru', 'hijau']`, `accent` dari `['merah', 'hijau', 'cokelat', 'biru']`, keduanya dari `id`.
- `sign`: nama ke-`id % 16` dari daftar di `tools/shops.json`; toko bersebelahan di sisi yang sama tidak boleh sama.
- `tools/shops.json` juga memuat pengganti per `way` dari foto: 121643245 (indis, krem, merah, 2 lantai), 283720180 (pecinan, putih, merah, 2 lantai), 121643262 (indis, putih, hijau, 2 lantai), 610114019 (pecinan, ungu, hijau, 3 lantai).

Enam belas nama karangan: Batik Kembang Senja, Toko Rejeki Lestari, Bakpia Mbok Semi, Busana Lintang, Oleh-oleh Sekar Kidul, Sepatu Langkah Jaya, Jamu Godhong Ijo, Kopi Pojok Sore, Kaos Lurik Muda, Perak Sinar Kota, Arloji Tepat Waktu, Tas Anyam Pandan, Wedang Ronde Wetan, Kain Truntum Asri, Toko Buku Aksara, Warung Gudeg Pawon Lor. Cari tiap nama sekali di web; ganti yang ternyata nama usaha di Yogyakarta.

Ikon:

| key | excludeWays | solidRings |
|---|---|---|
| `gapura-ketandan` | – | dua tiang 0,8 × 0,8 m di `at(12, -1607)`, tengah tiang ±2,1 m sepanjang sumbu |
| `beringharjo` | – | segi empat `at(14, -1712) at(76, -1712) at(76, -1790) at(14, -1790)` |
| `teras-malioboro` | 283886493 | ring aslinya |
| `ngejaman` | – | kotak 1,2 × 1,2 m di `at(-8, -1840)` |

- [ ] **Step 1: Buat branch.** `git switch -c feat/kota`
- [ ] **Step 2: Tulis tes yang gagal**

```js
// test/corridor.test.mjs
test('sumbu mengikuti Jalan Malioboro', () => {
  assert.equal(axisX(-1606), -200);
  assert.ok(Math.abs(axisX(-1546.5) + 193) < 0.01);
  assert.deepEqual(at(10, -1606), [-190, -1606]);
  assert.ok(Math.abs(heading(-1546.5) - (Math.PI + Math.atan2(14, 119))) < 0.01); // selatan, condong ke barat
});

// test/shops.test.mjs — kotak 8 × 10 m di timur sumbu, muka di barat
const [x, y] = at(14, -1500);
const ring = [[x, y - 4], [x + 10, y - 4], [x + 10, y + 4], [x, y + 4]];
const building = { id: 0, way: 1, ring, hidden: false, height: 4 };
test('sisi menghadap jalan saja', () => assert.deepEqual(frontEdges(ring), [3]));
test('tanpa tinggi di OSM: dua lantai', () => {
  const shop = shopOf(building, { building: 'yes' });
  assert.equal(shop.floors, 2);
  assert.equal(shop.height, 7.6);
});
test('tinggi dan lantai dari OSM dipakai', () => {
  assert.equal(shopOf(building, { height: '7.8' }).height, 7.8);
  assert.equal(shopOf(building, { 'building:levels': '5' }).style, 'besar');
});
test('di luar potongan, jauh, atau disembunyikan: bukan toko', () => { /* y -1300; d 40; hidden: true → null */ });
test('data asli: 60–75 toko, tetangga tidak bernama sama, hasil tetap', () => { /* dari public/data bila data/osm.json tidak ada, dilewati */ });
```

  Di `prepare.test.mjs`: bangunan `hidden` tidak pernah punya `shop`. Di tes `cityRings`: tapak Beringharjo padat di `at(30, -1750)`, dan celah gapura bebas untuk radius 0,9 di `at(12, -1607)`.

- [ ] **Step 3: Jalankan.** `npm test` → Expected: tes baru gagal karena modul belum ada; yang lama lulus.
- [ ] **Step 4: Tulis modul dan data di atas.** `assemble` menerima `hidden` dari `landmarks` dan `icons`. `massing.json` **belum** dibuat ulang, supaya tes GLB tetap cocok.
- [ ] **Step 5: Jalankan.** `npm test` → Expected: semua lulus.
- [ ] **Step 6: Commit.** `git commit -m "feat: sumbu, toko, dan ikon potongan contoh"`

---

### Task 2: Toko dari Grasshopper

**Files:**
- Create: `gh/shops.py`, `gh/build_shops_gh.py`, `gh/shops.gh`, `public/models/shops.glb`
- Modify: `gh/massing.py`, `blender/export.py`, `src/main.js`, `public/data/massing.json`, `public/models/city.glb`, `tools/check-obj.mjs`
- Test: `test/glb.test.mjs`

**Interfaces:**
- Consumes: `massing.json` dengan `shop` (Task 1).
- Produces: `gh/shops.py`: `build(building, awning=1.2, bay=3.0) -> {warna: rg.Mesh}` dan `write(json_path, out_path, awning, bay) -> int`. Objek OBJ bernama `s<id>-<warna>`.
- Produces: `shops.glb`, satu node `shops`, atribut `_BID` seperti `buildings`, material: `putih krem gading abu biru hijau ungu merah cokelat genteng kaca etalase`.

Bentuk tiap toko, dibangun langsung sebagai mesh seperti `massing.extrude`:
- Badan memakai tapak asli setinggi `height`, dinding belakang dan samping polos.
- **Lantai dasar**, tiap sisi muka: tiang setiap `bay` meter, etalase kaca mundur 0,6 m, kanopi selebar muka sedalam `awning` di ketinggian 3,2 m.
- **Lantai atas**, tiap `bay`: jendela mundur 0,12 m dengan kusen. Pecinan: daun kayu berwarna `accent`. Indis: jendela tinggi berkisi. Modern: jendela pita. Besar: kisi jendela seragam.
- **Puncak.** Pecinan: atap pelana genteng sejajar jalan dengan tembok ujung lebih tinggi 0,6 m. Indis: tembok muka bertangga tiga setinggi 1,5 m, atap limasan di belakangnya. Modern dan besar: tembok tepi 0,9 m, atap datar.
- Tapak yang bukan segi empat memakai atap datar.
- Rata-rata paling banyak 900 segitiga per toko.

- [ ] **Step 1: Tes yang gagal** di `glb.test.mjs`:
  - `city.glb`: ID = bangunan tanpa `hidden` dan tanpa `shop`; ada material `atap` dan `dinding`.
  - `shops.glb`: ID persis sama dengan bangunan ber-`shop`; node `shops`; paling banyak 14 primitive; kurang dari 4 MB; rata-rata ≤ 900 segitiga; tinggi maksimum < 30 m; bentang x dan z cocok dengan tapak dengan kelonggaran 1,6 m.
- [ ] **Step 2: Jalankan.** `npm test` → Expected: gagal, `shops.glb` tidak ada.
- [ ] **Step 3: Buat ulang data.** `node tools/prepare.mjs` → Expected: `bangunan 14450, jalan 1426`.
- [ ] **Step 4: Tulis `gh/shops.py`, dan lewati bangunan ber-`shop` di `massing.py`.** `build_shops_gh.py` mengikuti pola `build_becak_gh.py`: slider kanopi (0,6–2,0) dan jarak tiang (2,0–4,5), sakelar "tulis OBJ", tanpa jalur pribadi di berkas.
- [ ] **Step 5: Bangun di Rhino, lalu `node tools/check-obj.mjs`** → Expected: `OK: …`, dengan bangunan ber-`shop` tidak ikut dihitung.
- [ ] **Step 6: Tambah model `shops` di `blender/export.py`.** Di `city()`, sisi datar menghadap atas memakai material `atap` (genteng kusam) dan dinding memakai `dinding` (krem kusam), menggantikan `terakota`. Ekspor `city shops`.
- [ ] **Step 7: Muat `shops.glb` di `main.js`:** ikut bayangan, ikut raycast nama bangunan.
- [ ] **Step 8: Jalankan.** `npm test` → Expected: semua lulus. Lihat dari sadel di `at(0, -1450)` ke selatan: tidak ada muka toko terbalik, dan klik toko memunculkan namanya.
- [ ] **Step 9: Commit.** `git commit -m "feat: toko parametrik dari Grasshopper"`

---

### Task 3: Empat ikon

**Files:**
- Modify: `gh/landmarks.py`, `blender/export.py` (warna), `public/models/landmarks.glb`, `src/main.js` (nama ikon saat diklik)
- Test: `test/glb.test.mjs`

**Interfaces:**
- Consumes: `src/icons.json` (Task 1).
- Produces: node `gapura-ketandan`, `beringharjo`, `teras-malioboro`, `ngejaman` di `landmarks.glb`. Fungsi `gapura()`, `beringharjo()`, `teras(x0, x1, y0, y1)`, `ngejaman()`, masing-masing mengembalikan `{warna: [Brep]}`. Pemisah node dan warna tetap `rsplit('-', 1)`.

Bentuk, dari foto di dokumen riset. Ukuran perkiraan:
- **Gapura Ketandan:** dua tiang merah tinggi 6 m, jarak bersih 3,4 m, lilitan naga sebagai pipa NURBS, tiga atap hijau berujung naik (tengah lebih tinggi, puncak 8,5 m), papan nama hijau tua berbingkai emas.
- **Pasar Beringharjo:** muka putih 78 m menghadap barat. Bagian tengah 20 m berisi dua menara 11 m dengan tujuh celah tegak masing-masing, pintu 5 m, kanopi beton melengkung selebar 9 m, jendela berdaun krem, papan nama hitam. Sayap satu lantai 4,5 m dengan kanopi kain. Di belakangnya tiga atap los memanjang.
- **Teras Malioboro 1:** rangka baja hitam tiga lantai, lantai pelat, tanaman gantung hijau di tepinya, tangga lebar krem di muka timur.
- **Ngejaman:** alas batu dua tingkat, tiang putih kotak 2,2 m, bingkai atas, jam bundar putih bergaris hitam berdiameter 0,9 m. Puncak 3,6 m.

- [ ] **Step 1: Tes yang gagal:** keempat node ada; pusatnya kurang dari 3 m dari pusat `solidRings`; tinggi gapura 8–9 m, menara Beringharjo 10–12 m, Teras 15–18 m, Ngejaman 3,3–3,9 m; `landmarks.glb` kurang dari 4 MB.
- [ ] **Step 2: Jalankan.** `npm test` → Expected: gagal, node tidak ada.
- [ ] **Step 3: Tulis keempat fungsi dan warnanya, bangun, ekspor `landmarks`.** Teks papan nama dibuat di Task 5.
- [ ] **Step 4: Jalankan.** `npm test` → Expected: semua lulus, termasuk Tugu, Stasiun, dan Pagelaran.
- [ ] **Step 5: Bandingkan di Blender** dengan foto tiap ikon. Perbaiki proporsi yang jelas berbeda.
- [ ] **Step 6: Commit.** `git commit -m "feat: gapura Ketandan, Beringharjo, Teras Malioboro, Ngejaman"`

---

### Task 4: Perabot, pohon, dan tabrakannya

**Files:**
- Create: `tools/street.mjs`, `public/data/street.json`, `gh/props.py`, `public/models/props.glb`, `src/street.js`
- Modify: `blender/export.py`, `src/world.js`, `src/main.js`, `package.json` (skrip `data`)
- Test: `test/street.test.mjs`, `test/trips.test.mjs`, `test/glb.test.mjs`

**Interfaces:**
- Consumes: `at`, `heading`, `RANGE`, `massing.json`, `icons.json`.
- Produces: `street.json = { props: { [jenis]: [x, y, heading][] }, solid: [x, y][][], walks: [x, y][][], guides: [x, y][][], signs: Sign[] }`
  dengan `Sign = { x, y, z, width, height, heading, text, colour }`. `walks`, `guides`, `signs` diisi di Task 5.
- Produces: `src/street.js`: `createStreet(props, becak, street): { group, setNight(amount) }`. `amount` 0 siang, 1 malam.
- Node di `props.glb`: `lampu bangku bola bak pohon papan`. Beringin, kanopi lengkung, pasir, dan rumput dibuat bersama ruasnya di tahap 2 dan 3.

Pola tiap sisi, berulang 20 m, dari jalan ke toko:

| Benda | Jarak dari sumbu | Dalam 20 m |
|---|---|---|
| bak semak, 6 m | 4,4 m | 0–6 m |
| bola batu | 4,4 m | 8; 9,5; 11; 12,5 m |
| **celah becak** | 4,4 m | 14–20 m |
| lampu | 5,2 m | 7 m |
| pohon | 6,0 m | 3 dan 11 m |
| bangku, menghadap jalan | 7,4 m | 5 dan 9 m |

- Benda dibuang bila kurang dari 1,2 m dari bangunan atau ikon, kurang dari 5 m dari jalan samping, atau kurang dari 6 m dari titik turun penumpang.
- Papan arah: satu di tiap ujung potongan. Becak parkir: tiga di `d = 5,5` dekat Beringharjo, memakai model becak tanpa pengayuh.
- `solid`: segi delapan untuk lampu 0,2 m, pohon 0,3 m, bola 0,28 m; kotak untuk bangku, bak, papan, becak parkir.
- Daun pohon: 700 segitiga tersebar di lima elips, dibuat di Blender dengan benih tetap 7, normalnya keluar dari pusat tajuk. Batang dan dahan dari pipa Rhino.
- `createStreet`: satu `InstancedMesh` per jenis, per material, per 110 m, supaya yang di luar pandangan tidak digambar.

- [ ] **Step 1: Tes yang gagal**
  - `street.test.mjs`: di tiap sisi, celah becak ≥ 2,4 m muncul paling jarang tiap 20 m; tidak ada benda di dalam tapak padat; tidak ada benda dalam 6 m dari titik turun; ada 60–110 pohon dan 25–44 lampu; hasil dua kali jalan identik.
  - Dari 200 titik acak berbenih di trotoar, becak dengan arah acak dapat kembali ke `|d| < 3` dalam 40 detik memakai `drive`.
  - `stepOff` di samping tiap bangku dan pohon menghasilkan titik yang tidak `blocked`.
  - `trips.test.mjs`: 42 perjalanan antar tujuh tempat tanpa macet, dengan `cityRings(massing, landmarks, icons, street)`. Pindahkan pengemudi otomatis dari `scratchpad/autopilot.mjs`.
  - `glb.test.mjs`: enam node, kurang dari 1,5 MB, pohon ≤ 1.100 segitiga, lampu ≤ 900, bangku ≤ 450, bola ≤ 100.
- [ ] **Step 2: Jalankan.** `npm test` → Expected: gagal, modul dan berkas belum ada.
- [ ] **Step 3: Tulis `tools/street.mjs` dan `gh/props.py`, bangun, ekspor `props`.**
- [ ] **Step 4: Tulis `src/street.js`, sambungkan ke `main.js`.** Perabot tidak ikut raycast nama bangunan.
- [ ] **Step 5: Jalankan.** `npm test` → Expected: semua lulus. Bila perjalanan macet, lebarkan celah, bukan melonggarkan tes.
- [ ] **Step 6: Commit.** `git commit -m "feat: perabot jalan dan pohon"`

---

### Task 5: Tanah, papan nama, dan malam

**Files:**
- Create: `src/patterns.js`
- Modify: `tools/street.mjs`, `tools/prepare.mjs`, `src/street.js`, `src/light.js`, `src/main.js`, `src/landmarks.json`, `public/data/*.json`, `public/models/city.glb`
- Test: `test/street.test.mjs`, `test/prepare.test.mjs`

**Interfaces:**
- Consumes: `createStreet` (Task 4), `Shop.sign` (Task 1).
- Produces: `src/patterns.js`: `stone(): CanvasTexture`, `asphalt(): CanvasTexture`, `signAtlas(signs): { texture, uv(i) }`.
- `light.setHour` mengembalikan `night` 0..1: 0 saat `intensity >= 0.3`, 1 saat `intensity === 0`, lurus di antaranya. `main.js` meneruskannya ke `street.setNight`.

Aturan:
- Jalan 357658484 dan 141322063 selebar 7 m di `massing.json`. Trotoar mengisi `|d|` 3,5 s.d. 24 m sebagai `ShapeGeometry` (UV = meter), di bawah bangunan.
- Trotoar batu abu-abu gelap 0,6 × 0,6 m dengan variasi tiap keping. Jalur pemandu terang selebar 0,3 m di `d = 9` dan `d = -9,5`.
- Urutan tinggi: tanah -0,2; trotoar -0,02 dengan `polygonOffset`; jalan 0,05.
- Semua papan nama satu mesh dengan satu atlas 2048 px, termasuk tiga nama ikon: "Kampoeng Ketandan", "Pasar Beringharjo", "Teras Malioboro". Lebar papan 70% muka toko, tinggi 0,9 m, 5 cm di depan dinding di atas kanopi. Aksara Jawa tidak ditulis bila font sistem tidak memilikinya.
- Malam: material `cahaya` di lampu, `etalase`, sebagian `kaca`, dan papan nama menyala. Lingkaran cahaya di tanah di bawah tiap lampu berupa satu `InstancedMesh`. Tidak ada lampu three.js tambahan.
- Nama "Malioboro Mall" menjadi "Plaza Malioboro". Ceritanya tetap, ditambah "Dulu bernama Malioboro Mall."

- [ ] **Step 1: Tes yang gagal:** lebar kedua jalan 7; tiap toko punya tepat satu papan nama di luar tapaknya dan menghadap sumbu; `walks` tidak menyentuh `|d| < 3,5`; semua teks ≤ 28 huruf; tidak ada teks yang sama dengan nama bangunan OSM di potongan ini.
- [ ] **Step 2: Jalankan.** `npm test` → Expected: tes baru gagal.
- [ ] **Step 3: Tulis kode dan buat ulang data serta `city.glb`.**
- [ ] **Step 4: Jalankan.** `npm test` dan `npx vite build` → Expected: semua lulus.
- [ ] **Step 5: Lihat di browser** pukul 09.00, 16.30, 18.00, 20.00, dan dari ketinggian 200 m. Expected: tidak ada tanah berkedip, papan nama terbaca dan tidak terbalik, malam menyala.
- [ ] **Step 6: Geser slider jam 50 kali** lalu baca `renderer.info.memory`. Expected: jumlah tekstur dan geometri tidak bertambah.
- [ ] **Step 7: Commit.** `git commit -m "feat: trotoar batu, papan nama, dan lampu malam"`

---

### Task 6: Kemiripan dan kelancaran

**Files:**
- Create: `tools/fps.mjs` (dari `scratchpad/fps.mjs`)
- Modify: apa pun yang perlu disetel dari Task 2–5; `docs/riset/2026-12-26-koridor-tugu-keraton.md` (perbaiki catatan Beringharjo dan BNI yang tidak ada di OSM)
- Test: `test/glb.test.mjs`

- [ ] **Step 1: Tes anggaran:** jumlah semua `public/models` dan `public/data` < 30 MB; segitiga GLB ditambah perabot berulang < 900 ribu.
- [ ] **Step 2: Ukur fps** di `at(0, -1450)`, `at(0, -1700)`, dan dari udara, pukul 10.00 dan 20.00, pada 1920×1080 dan 2880×1620, dengan panel browser aplikasi tidak menampilkan gim. Expected: semua ≥ 30, dan pixel ratio tidak turun.
- [ ] **Step 3: Bila di bawah 30,** kurangi berurutan: daun per pohon, bayangan bola dan bangku, jumlah bangku. Ukur lagi setiap kali.
- [ ] **Step 4: Tangkap gim dari titik dan arah foto:** gapura (foto riset 25), trotoar timur (23), toko barat (24), Beringharjo (26), Ngejaman (32). Susun berdampingan di `out/banding.png`.
- [ ] **Step 5: Perbaiki tiga perbedaan paling mencolok,** lalu tangkap ulang.
- [ ] **Step 6: Commit,** `git commit -m "feat: potongan Ketandan-Ngejaman siap dinilai"`, dan tunjukkan `out/banding.png` kepada pengguna. Tahap 2 menunggu penilaiannya.

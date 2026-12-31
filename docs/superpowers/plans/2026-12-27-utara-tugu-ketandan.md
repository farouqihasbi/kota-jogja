# Tahap 3 Utara: Tugu sampai Ketandan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ruas Tugu sampai Ketandan (y -24 sampai -1400) serinci ruas selatan, sehingga seluruh koridor Tugu–Keraton selesai.

**Architecture:** Sumbu dan `RANGE` diperpanjang ke utara, jadi toko, trotoar, dan pola perabot yang ada ikut berlaku. Yang khas utara (jalur lambat Margo Utomo, perlintasan, simpang Tugu, kanopi) masuk `tools/north.mjs` dan `gh/north.py`. Perabot dipecah per ruas supaya yang jauh tidak digambar.

**Tech Stack:** three.js, Vite, node:test, Rhino 9 + Grasshopper Python, Blender 5.

**Spec:** `docs/superpowers/specs/2026-12-26-kota-jogja-design.md` (tahap 3); bahan: `docs/riset/2026-12-26-koridor-tugu-keraton.md` bagian 1–6.

## Global Constraints

- Hanya `three` dan `vite`. Unduhan seluruh gim di bawah 30 MB.
- Minimal 30 fps di 2880×1620, siang dan malam. Titik terendah sekarang 31–39 fps, jadi fps dibereskan **sebelum** perabot ditambah.
- Semua 42 perjalanan selesai tanpa macet. Trotoar setinggi jalan.
- Nama toko karangan; nama bangunan ikonik asli. Foto hanya acuan, dengan kredit di lembar banding.
- Bangunan di `massing.json` tidak boleh bergeser nomornya. Ruas y -1400 ke selatan tidak berubah, kecuali papan nama yang kebetulan kembar dengan tetangga barunya di utara.
- Rhino milik pengguna (PID 27008) tidak disentuh.

## Review Focus

1. Becak menyeberang rel dari Margo Utomo ke Malioboro dan sebaliknya: lebar, tidak tersangkut palang, tiang, atau pos jaga.
2. Becak memutari Tugu dari keempat arah: pagar taman menahan, tetapi becak yang menempel pagar bisa lepas.
3. Perabot yang jauh muncul tanpa kedip mencolok saat becak melaju atau pemain terbang.
4. Berhenti di jalur lambat, di taman pemisah, atau di belakang halte: becak bisa kembali ke jalan utama.
5. Rel, batu simpang, aspal, dan plaza yang bertumpuk tidak berkedip dari sadel dan dari udara.

---

### Task 1: Perabot per ruas

**Files:** Modify `src/street.js`, `src/main.js`. Test: `test/street.test.mjs`, `test/glb.test.mjs`.

**Interfaces — Produces:**
- `STRETCH = 120` (m) dan `REACH = { bola: 220, bangku: 220, bak: 300, papan: 220, pagar: 400, kanopi: 500, lampu: 500, pohon: 700, beringin: 900 }` (m), diekspor dari `src/street.js`; jenis lain tidak dibatasi.
- `split(places): place[][]` mengelompokkan menurut `Math.floor(y / STRETCH)`.
- `createStreet(...).follow({ x, z })` menampilkan kelompok yang jaraknya ke pemain kurang dari jangkauannya.

- [ ] **Step 1: Tes dulu**
  - `split` tidak kehilangan dan tidak menggandakan titik, dan tiap kelompok panjangnya paling besar 120 m
  - kelompok bola 500 m dari pemain tidak terlihat; setelah `follow` mendekat ia terlihat
  - anggaran adegan diganti: dari titik mana pun tiap 100 m di sumbu, kota + toko + ikon + perabot **dalam jangkauan** di bawah 900 ribu segitiga
- [ ] **Step 2:** jalankan, harapkan gagal
- [ ] **Step 3: Kerjakan**, lalu `node tools/fps.mjs`: titik terendah harus naik dari pengukuran di awal sesi ini
- [ ] **Step 4: Commit** `perf: perabot digambar per ruas`

### Task 2: Data ruas utara

**Files:** Modify `tools/corridor.mjs`, `tools/fetch-osm.mjs`, `tools/prepare.mjs`, `tools/shops.json`, `src/icons.json`, `src/landmarks.json`. Test: `test/corridor.test.mjs`, `test/prepare.test.mjs`, `test/shops.test.mjs`, `test/world.test.mjs`.

**Interfaces — Produces:**
- `RANGE.north = -24`; `AXIS` diperpanjang dengan titik OSM way 199392395 dan 1038206486; `CROSSING = { north: -728, south: -799 }`.
- `MAIN` tetap daftar way 7 m, ditambah 199392395; `SLOW = [590301378, 1463961970]` lebar 5 m, juga `main: true`.
- `massing.rails: [x, y][][]` dari `way[railway=rail]` di x -330..130.
- Ikon baru: `gudang-tugu` (121520353), `golong-gilig`, `gedung-tugu` (121520350), `malioboro-1` (1137797388), `mall` (404716906), `perlintasan` (1457173477), `halte` (1459763867, 1459763868, 1463846780, 1463967738).
- Tugu: `solidHalfSize` diganti cincin taman 7 m di ikon `tugu`; titik turun dipindah ke y -14.

- [ ] **Step 1: Tes dulu**
  - `axisX(-332.9) === -41.3`, `axisX(-728.4) === -90.4`, `axisX(-779.9) === -97.3`, `axisX(-1606) === -200`
  - way 590301378 menjadi jalan 5 m ber-`main`; `rails` terisi dan tidak menjadi jalan
  - toko di y -300 terbentuk; di `CROSSING` tidak ada toko
  - `blocked` di tengah ketujuh ikon padat dan di pagar Tugu; `!blocked` berjari-jari 0,9 sepanjang sumbu dari y -16 sampai -1400
- [ ] **Step 2:** jalankan, harapkan gagal
- [ ] **Step 3:** kerjakan; `npm run data`; bandingkan nomor dan toko selatan dengan data lama lewat skrip
- [ ] **Step 4: Commit** `feat: data ruas utara`

**Keadaan 31 Desember 2026.** Kode dan tes Task 2 selesai, tetapi `massing.json` belum dibuat ulang: Overpass tidak terjangkau dari cloud. Yang tersisa, di komputer dengan GPU dan Rhino:

1. Ukur fps **sebelum** `street.json` dibuat ulang; `RANGE` baru langsung menambah perabot utara.
2. Unduh data (rel belum ada di data lama), jalankan `prepare.mjs`, bandingkan ruas selatan dengan `massing.json` lama.
3. Jalankan `street.mjs`, ekspor ulang `city.glb` dan `shops.glb`, lalu Task 3.

Sampai saat itu tes berikut merah: `landmarks.glb` (ikon baru) dan `street.json` usang, dan setelah data baru juga `city.glb`, `shops.glb`, dan tanah kosong di perlintasan.

Untuk diputuskan atau dibereskan:

- **Di timur Margo Utomo juga ada jalur lambat** (OSM: servis 4 m dari 3,-32 sampai -78,-680, sumbunya 6,9 m di timur jalan utama), padahal Task 4 memakai pola biasa di sana. Akibatnya tidak ada perabot sama sekali di sisi itu. Pola timur juga harus digeser ke luar jalurnya. Muka bangunan (persentil 10/50/90): timur 9,4/14,8/30 m, barat 14,8/18,2/29,4 m dari sumbu; sumbu jalur barat di 8,2 m.
- Papan arah di ujung utara belum ada; letakkan bersama pola yang digeser itu, lalu naikkan jumlah papan di tes.
- Way 1038206486 kini 7 m, tetapi potongan y -780..-799 (way lain, nomornya belum diketahui) masih 4 m. Tambahkan ke `MAIN` setelah datanya ada.
- Sisi barat y -1148..-1210 tidak punya trotoar selebar becak: bangunan OSM hampir menempel di aspal. Tes celah sudah tidak menghitung bagian itu.
- Letak dinding `golong-gilig` (18..26, -44..-43) perkiraan; cocokkan dengan foto 5 saat dimodelkan.
- `perlintasan` baru memuat pos jaga. Tiang palang ditambahkan ke `solidRings` bersama modelnya.
- Pagar taman Tugu sudah padat sejak sekarang, tetapi baru terlihat setelah Task 3.

### Task 3: Ikon utara di Rhino

**Files:** Create `gh/north.py`. Modify `gh/landmarks.py` (tugu dan stasiun pindah ke `north.py`), `gh/icons.py` bila perlu, `blender/export.py` (warna `kuning`). Test: `test/glb.test.mjs`.

**Interfaces — Produces:** `north.models(rings, by_way, rails)` → daftar `(nama, warna → Brep, transformasi)`.

| Ikon | Ciri dari foto | Tinggi (m) |
|---|---|---|
| tugu | kaki putih berundak, badan berpanel emas, leher bermahkota, badan atas mengecil, puncak ulir emas; taman bundar 14 m berpagar hijau berujung emas | 14,5–15,5 |
| gudang-tugu | tembok putih kusam, atap genteng patah, cerobong kecil di bubungan | 10–14 |
| golong-gilig | tembok lengkung abu, tiga panel batu hitam, tugu mini putih | 4–6 |
| gedung-tugu | tiga lantai, dua balkon keliling, atap pelana gelap curam | 14–18 |
| perlintasan | rel, palang merah putih terangkat, tiang silang kuning, pos jaga beratap limas, portal kabel | 6–9 |
| malioboro-1 | dua lantai putih, tembok muka bertangga di dua sisi, lengkung bawah | 8–11 |
| mall | lima lantai putih krem, deret atap segitiga di muka, serambi bertiang | 22–27 |
| halte | peron rendah, kaca, atap tipis | 3–5 |
| stasiun | muka krem art deco simetris, tengah lebih tinggi, jendela tegak, kanopi, tulisan merah | 11–15 |

- [ ] **Step 1: Tes dulu:** node ada, tinggi dalam rentang, letak kurang dari 3 m dari tapaknya; `landmarks.glb` di bawah 8 MB dan 200 ribu segitiga
- [ ] **Step 2:** jalankan, harapkan gagal
- [ ] **Step 3:** bentuk, ekspor, potret dari titik foto, perbaiki sampai cirinya terlihat
- [ ] **Step 4:** `node tools/check-obj.mjs`, `npm test`, commit `feat: ikon Tugu sampai Plaza Malioboro`

### Task 4: Perabot, tanah, dan malam

**Files:** Create `tools/north.mjs`. Modify `tools/street.mjs`, `src/street.js`, `gh/props.py` (`kanopi`), `blender/export.py`. Test: `test/street.test.mjs`, `test/glb.test.mjs`.

- Margo Utomo (y -24..-700): timur memakai pola yang ada; barat memakai pola yang digeser 9 m ke luar jalur lambat; taman pemisah berisi `bak` dan `pohon` di d -4,6.
- `CROSSING`: tanpa pola; lantai `bata` merah di kedua sisi rel, beberapa lampu dan bola di tepi.
- Malioboro (y -799..-1400): pola yang ada; `kanopi` di trotoar timur y -930..-1060; `pagar` di sisi timur kompleks DPRD dan Kepatihan yang tidak berbangunan.
- Simpang Tugu: `grounds.simpang` ditambah cincin batu; bola batu di tepi sudut.
- Tulisan: Plaza Malioboro, STASIUN YOGYAKARTA, Yogyakarta, TUGU GOLONG GILIG. Tanpa logo merek.

- [ ] **Step 1: Tes dulu:** tes perabot, titik acak trotoar, dan 42 perjalanan mencakup utara; batas jumlah perabot diperbarui; `kanopi` paling banyak 400 segitiga
- [ ] **Step 2:** jalankan, harapkan gagal
- [ ] **Step 3:** kerjakan, potret siang dan malam, perbaiki
- [ ] **Step 4: Commit** `feat: perabot dan tanah ruas utara`

### Task 5: Siap dinilai

- [ ] `tools/fps.mjs` ditambah simpang Tugu, Margo Utomo, perlintasan, Malioboro tengah; semua minimal 30 fps di 2880×1620
- [ ] `out/banding-utara.png` (sedikitnya enam foto berkredit) dan `out/malam-utara.png`; perbaiki perbedaan paling mencolok
- [ ] alur main sungguhan: antar penumpang melewati rel, klik ikon baru, tanpa galat konsol
- [ ] `npm test`, `npx vite build`, catat ukuran perkiraan di riset, commit `feat: ruas utara siap dinilai`

Setelah itu: satu reviewer baru untuk seluruh branch, satu putaran perbaikan, lalu lapor.

## Tidak dikerjakan di sini

Kereta dan palang yang bergerak, orang, kendaraan, bagian dalam bangunan, Masjid DPRD serinci foto, bangunan Kepatihan (belum ada foto yang jelas), dan video.

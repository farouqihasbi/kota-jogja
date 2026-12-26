# Tahap 2, Selatan (Ngejaman–Keraton): rencana kerja

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Margo Mulyo selatan, Titik Nol, Pangurakan, Alun-alun Utara, dan Pagelaran dikenali sebagai tempat aslinya, dan tetap lancar dilalui becak.

**Architecture:** Alur kerja tahap 1 diperpanjang, bukan dibuat baru. Skrip Node menentukan toko, perabot, pagar, pohon, dan bidang tanah; Grasshopper membentuk bangunan pinggir jalan; Rhino membentuk ikon; Blender menggabungkannya. Ikon selatan ada di berkas sendiri supaya `icons.py` tidak membengkak.

**Tech Stack:** Node 24, three.js r188, Vite 8, Rhino 9 dan Grasshopper (Python 3), Blender 5.3.

**Spec:** [rancangan kota](../specs/2026-12-26-kota-jogja-design.md), tahap 2. Bahan bentuk: [riset koridor](../../riset/2026-12-26-koridor-tugu-keraton.md) bagian 9–13.

## Global Constraints

- Dependensi gim tetap hanya `three` dan `vite`.
- Peta: x timur, y utara, meter, nol di Tugu. three.js: `(x, tinggi, -y)`.
- Minimal 30 fps di laptop ini pada 2880×1620, siang dan malam, tanpa penurunan ketajaman otomatis.
- Unduhan seluruh gim paling besar 30 MB. Seluruh adegan paling banyak 900 ribu segitiga.
- Tidak ada logo atau merek asli. Nama lembaga di muka gedungnya boleh bila memang nama tempat.
- Foto hanya acuan bentuk. Kredit "© OpenStreetMap contributors" tetap tampil.
- Rhino milik pengguna tidak disentuh; instans sendiri ditutup dengan PID-nya.
- Branch `feat/kota-selatan` dari `feat/kota`. Tidak ada push atau merge.

## Fakta yang sudah diperiksa

- BNI hanya ada sebagai relasi 6264058. Pagar alun-alun = way 120382997. Pagar dua beringin tengah = 1378063878 dan 1378063879.
- 70-an pohon di ruas ini ada titiknya di OSM. Di utara Ngejaman tidak ada.
- Empat gapura Pangurakan ada ujung-ujungnya di OSM (way 1464421281, 282, 286, 287).
- Titik turun Pagelaran (-310, -2450) berada di luar pagar, di lekukan sisi selatannya.
- Tinggi 25 m di OSM untuk Kantor Pos dan De Javasche Bank tidak cocok dengan foto (dua lantai dan menara).
- Adegan sekarang sekitar 440 ribu segitiga.

## Review Focus

1. Becak dari Titik Nol ke Pagelaran: jalurnya jelas, dan pagar alun-alun tidak menjebak becak yang masuk lapangan.
2. Pejalan mendarat dari terbang di halaman Gedung Agung, benteng, atau di dalam pagar beringin: bisa keluar, atau terbang lagi.
3. Klik BNI, Kantor Pos, Bank Indonesia, monumen, gapura, masjid: namanya benar.
4. Simpang Titik Nol dari udara dan dari sadel: batu dan aspal yang bertumpuk tidak berkedip.
5. Potongan utara (y -1400 sampai -1840) tidak berubah: toko, nama, dan perabotnya sama seperti tahap 1.

---

### Task 1: Data ruas selatan

**Files:** Modify `tools/corridor.mjs`, `tools/fetch-osm.mjs`, `tools/prepare.mjs`, `tools/shops.mjs`, `src/icons.json`. Test: `test/corridor.test.mjs`, `test/prepare.test.mjs`, `test/shops.test.mjs`, `test/world.test.mjs`.

**Interfaces — Produces:**
- `RANGE = { north: -1400, south: -2200 }`; `CIVIC = -1840` (di selatannya gedung bukan toko); `MAIN` ditambah 1344741176, 1464267310, 141322062, 895690598.
- `massing.trees: [x, y][]`, `massing.square: [x, y][]` (pagar alun-alun, tanpa titik penutup).
- `shop.sign: string | null`; gaya baru `'limasan'`.
- `src/icons.json` ditambah kunci `vredeburg`, `gedung-agung`, `bni`, `bank-indonesia`, `kantor-pos`, `monumen`, `pangurakan`, `masjid-gedhe`, `siti-hinggil`, dengan `excludeWays` dan `solidRings` dari tapak OSM.

- [ ] **Step 1: Tes dulu**
  - sumbu: `axisX(-2041.7) === -255.7`, `axisX(-2206) === -276.8`
  - `assemble` dengan relasi beranggota `outer` menghasilkan satu bangunan ber-`way` = id relasi
  - `assemble` dengan node `natural=tree` mengisi `trees`; way 120382997 mengisi `square` dan tidak menjadi jalan
  - gedung di y -2150, d 18: gaya `limasan`, satu lantai, `sign === null`
  - garis `footway` di plaza Vredeburg (d 60, y -1915) tidak digambar
  - potongan utara tetap: daftar `[way, shop]` untuk y > -1840 sama dengan `massing.json` di commit induk
  - `blocked` di tengah BNI, Kantor Pos, Bank Indonesia, monumen, masjid; `!blocked` di tengah keempat gapura dengan jari-jari 0,9
- [ ] **Step 2:** jalankan, harapkan gagal karena fitur belum ada
- [ ] **Step 3: Kerjakan.** Kueri OSM ditambah `rel(6264058)`, tiga way pagar, dan `node[natural=tree]` di kotak (-7.8052, 110.3625, -7.7993, 110.3662). Garis pejalan kaki dibuang sampai 24 m dari sumbu di utara dan 110 m di selatan `CIVIC`.
- [ ] **Step 4:** `npm run data` lalu `npm test`; tes GLB boleh gagal sampai Task 3
- [ ] **Step 5: Commit** `feat: data ruas selatan`

### Task 2: Ikon selatan di Rhino

**Files:** Create `gh/south.py`, `gh/keraton.py`. Modify `gh/landmarks.py` (Pagelaran pindah ke `keraton.py`), `gh/icons.py`, `gh/shops.py` (gaya `limasan`), `blender/export.py` (warna `tembaga`, `andesit`, `genteng`, `rumput`). Test: `test/glb.test.mjs`.

**Interfaces — Consumes:** kunci ikon dari Task 1. **Produces:** `south.models(rings, ways)` dan `keraton.models(ways)` → daftar `(nama, warna → Brep, transformasi)`; node GLB bernama sama dengan kuncinya.

Ciri yang harus terlihat, dari foto:

| Ikon | Ciri | Tinggi (m) |
|---|---|---|
| vredeburg | tembok putih panjang, gerbang berpedimen, atap genteng di atas tembok | 7–10 |
| gedung-agung | tiga atap piramida, serambi bertiang, gerbang besi lengkung, dua pilar berlampu, tiang bendera | 12–15 |
| bni | tiga lantai, sudut terpotong, pilaster rapat, menara persegi, atap genteng merah | 18–21 |
| bank-indonesia | dua menara berkubah tembaga, pedimen tengah, balkon | 17–20 |
| kantor-pos | dua lantai, jendela lengkung di atas, atap limas di kedua ujung | 12–15 |
| monumen | batu gelap berundak, sayap relief, gunungan di puncak | 8–11 |
| pangurakan | empat gapura: pilar berundak, sayap melengkung turun menjauhi jalan | 5–7 |
| masjid-gedhe | gapura krem melengkung, tembok berlubang, atap tumpang tiga | 16–20 |
| pagelaran | dua pasang tiang ganda, pedimen putih berlambang emas, atap merah bertingkat | 12–15 |
| siti-hinggil | tangga di antara tembok putih, atap bertingkat dengan tutup hijau | 10–14 |

- [ ] **Step 1: Tes dulu.** Tiap node ada, tingginya dalam rentang tabel, pusatnya kurang dari 3 m dari pusat `solidRings` (untuk ikon berpagar jauh: node tetap berada di dalam bentang cincinnya). `landmarks.glb` di bawah 7 MB dan di bawah 160 ribu segitiga.
- [ ] **Step 2:** jalankan, harapkan gagal: node belum ada
- [ ] **Step 3:** bentuk ikon, ekspor, potret dari titik foto, perbaiki sampai cirinya terlihat
- [ ] **Step 4:** `node tools/check-obj.mjs` dan `npm test`
- [ ] **Step 5: Commit** `feat: ikon Titik Nol sampai Keraton`

### Task 3: Perabot, pagar, pohon, dan tanah

**Files:** Create `tools/south.mjs`. Modify `tools/street.mjs`, `src/street.js`, `gh/props.py` (`beringin`, `pagar`), `blender/export.py`. Test: `test/street.test.mjs`, `test/glb.test.mjs`, `test/trips.test.mjs`.

**Interfaces — Produces:**
- `street.props` ditambah `beringin` dan `pagar`; `street.grounds = { batu, pasir, rumput, simpang }`, masing-masing daftar cincin.
- `fence(path, gates): [x, y, heading][]`, panel 3 m; panel yang tengahnya kurang dari 1,6 m dari sebuah gerbang dilewati.

- [ ] **Step 1: Tes dulu**
  - perabot tidak di badan jalan mana pun: jarak ke garis jalan minimal setengah lebarnya
  - pagar alun-alun rapat untuk becak kecuali di empat gerbang; lewat gerbang utara dan selatan becak bisa menyeberang lapangan
  - dari 200 titik acak di trotoar, termasuk ruas selatan, becak kembali ke jalan; jumlah titik tanpa jalur paling banyak 10%
  - 42 perjalanan tetap selesai
  - tiap cincin tanah tidak menyilang dirinya sendiri; pasir seluruhnya di dalam pagar
  - `beringin` paling banyak 2.500 segitiga, `pagar` paling banyak 200
- [ ] **Step 2:** jalankan, harapkan gagal
- [ ] **Step 3: Kerjakan.** Pohon memakai titik OSM; pola pohon tahap 1 hanya mengisi yang berjarak lebih dari 9 m. Batu simpang digambar di atas aspal dengan `polygonOffset`.
- [ ] **Step 4: Malam.** Kaca ikon menyala redup, dinding putih ikon sedikit diterangi, seperti foto Kantor Pos.
- [ ] **Step 5:** `npm test`, lalu commit `feat: perabot, pagar, dan tanah ruas selatan`

### Task 4: Siap dinilai

- [ ] **Step 1:** `tools/fps.mjs` ditambah titik Titik Nol, Pangurakan, dan alun-alun; semua minimal 30 fps
- [ ] **Step 2:** `out/banding-selatan.png`: enam foto berkredit berdampingan dengan gim dari titik yang sama; perbaiki perbedaan paling mencolok
- [ ] **Step 3:** `out/malam-selatan.png`
- [ ] **Step 4:** jalankan alur main sungguhan: mulai becak, antar, klik ikon baru, tanpa galat konsol
- [ ] **Step 5:** `npm test`, `npx vite build`, catat perkiraan ukuran di riset, commit `feat: ruas selatan siap dinilai`

Setelah itu: satu reviewer baru untuk seluruh branch, satu putaran perbaikan, lalu **berhenti**. Tahap 3 (utara) menunggu keputusan pengguna.

## Tidak dikerjakan di sini

Orang, kendaraan, spanduk, bagian dalam bangunan, Regol Brajanala dan Donopratono di selatan Siti Hinggil, dan video.

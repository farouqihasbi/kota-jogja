# Kota Jogja yang dikenali: rancangan

Status: **menunggu persetujuan**. Arah besarnya disetujui 26 Desember 2026.
Bahan: [riset koridor](../../riset/2026-12-26-koridor-tugu-keraton.md).

## Maksud

Orang Jogja yang mengayuh becak di gim ini langsung tahu sedang berada di mana, tanpa membaca kartu nama tempat.
Permintaan Anda "semirip mungkin". Tanpa pengukuran di lapangan, targetnya **dikenali**, bukan sama persis per sentimeter.

## Yang akan terlihat

Potongan Malioboro selatan, melihat ke selatan. Lebar total 29 m terukur; pembagiannya perkiraan.

      TIMUR                                                          BARAT
     toko |  trotoar batu          |   aspal    |  trotoar batu  | toko
     2 lt |  bangku  pohon  lampu  o            o  pohon  bangku | 2 lt
          |========================|            |================|
          <-------- ~12 m -------->  <-- ~7 m -->  <--- ~10 m --->      o = bola batu

- Deretan toko sempit dengan etalase, papan nama, jendela, dan garis atap yang berbeda-beda.
- Trotoar batu abu-abu dengan jalur pemandu, bangku besi hitam, bola batu, lampu hijau, bak semak, dan pohon rindang.
- Simpang Tugu dan Titik Nol berlantai batu. Alun-alun Utara berpasir dan berpagar.
- Malam hari: lampu jalan, etalase, dan papan nama menyala.
- Beberapa becak parkir, memakai model becak yang sudah ada.

## Bagian-bagiannya

### 1. Bangunan ikonik (Rhino NURBS)

- **Diperbaiki (3):** Tugu menjadi putih berhias emas dan berpagar hijau; Stasiun; Pagelaran beserta Siti Hinggil.
- **Baru (15):** Malioboro No. 1, Plaza Malioboro, gapura Ketandan, Pasar Beringharjo, Teras Malioboro 1, Ngejaman, gerbang Vredeburg, Gedung Agung, BNI, Bank Indonesia, Kantor Pos Besar, Monumen Serangan Umum 1 Maret, gapura Pangurakan, Masjid Gedhe, perlintasan kereta.
- Yang dibuat teliti adalah sisi yang terlihat dari jalan. Sisi belakang cukup bentuk kasarnya.

### 2. Toko sepanjang koridor (Grasshopper)

- Berlaku untuk sekitar 293 bangunan yang berjarak kurang dari 25 m dari sumbu, kecuali bangunan ikonik. Sisanya tetap balok, dengan warna atap dan dinding yang lebih wajar.
- Satu definisi Grasshopper membentuk muka toko dari denah aslinya: lantai dasar beretalase, papan nama, jendela atas, lalu atap.
- Empat gaya: pecinan, Indis, toko modern polos, dan hotel atau kantor. Gaya, warna, dan jumlah lantai ditulis per bangunan di satu berkas data. Yang terlihat di foto diisi dari foto; sisanya dipilih tetap berdasarkan nomor bangunan, jadi hasilnya selalu sama.
- Papan nama memakai **nama karangan**, bukan merek asli.

### 3. Perabot dan pohon (Rhino, lalu Blender)

- Delapan benda: lampu, bangku, bola batu, bak semak, pohon, pohon beringin, kanopi, papan arah.
- Satu model tiap benda, digambar berulang di banyak titik supaya ringan.
- Titiknya dihitung skrip di sepanjang trotoar, dengan jarak menurut foto. Mulut gang dan tempat turun penumpang dikosongkan.
- Perabot padat, tidak bisa ditembus becak.

### 4. Permukaan tanah

Aspal, batu trotoar, batu simpang, pasir, dan rumput, masing-masing dengan pola buatan sendiri. Trotoar setinggi jalan supaya becak tidak tersangkut.

### 5. Data dan aturan

- Denah tetap dari OpenStreetMap, dengan kreditnya.
- Foto hanya menjadi acuan bentuk, tidak disalin sebagai tekstur.
- Nama "Malioboro Mall" di gim diganti "Plaza Malioboro".

## Pendekatan yang dipertimbangkan

| Pendekatan | Untung | Rugi |
|---|---|---|
| **A. Ikon dibuat teliti, toko parametrik (dipilih)** | dikenali, ringan, memakai Rhino, Grasshopper, dan Blender | toko biasa mirip suasananya, tidak persis satu per satu |
| B. Foto ditempel ke dinding | paling mirip bila fotonya ada | sebagian besar toko tidak punya foto; ada lisensi, wajah orang, dan merek |
| C. Pindai 3D dengan drone atau ribuan foto | paling akurat | harus ke lapangan dan berizin; berat di browser |

## Urutan pengerjaan

Setiap tahap punya rencana sendiri dan bisa dimainkan saat selesai.

1. **Potongan contoh, sekitar 440 m:** Ketandan sampai Ngejaman (y -1400 sampai -1840). Semua jenis bagian dicoba di sini: toko, perabot, pohon, tanah, dan empat ikon (gapura Ketandan, Teras Malioboro 1, Beringharjo, Ngejaman). **Anda menilai kemiripannya sebelum tahap berikutnya.**
2. **Selatan:** Vredeburg sampai Keraton. Delapan ikon baru dan perbaikan Pagelaran.
3. **Utara:** Tugu sampai Malioboro tengah. Tiga ikon baru dan perbaikan Tugu serta Stasiun. Fotonya paling sedikit, jadi video jalan kaki paling berguna di sini.

## Berhasil bila

- Tangkapan layar gim berdampingan dengan foto dari titik dan arah yang sama terlihat sebagai tempat yang sama. Dicek di sedikitnya empat titik per tahap.
- Minimal 30 fps di laptop ini pada resolusi tertinggi, siang dan malam, tanpa penurunan ketajaman otomatis. Sekarang 51 fps.
- Semua tujuan tetap tercapai dalam simulasi 42 perjalanan, tanpa macet.
- Unduhan seluruh gim paling besar 30 MB. Sekarang sekitar 17 MB.

## Gagal bila

- Malioboro masih terlihat seperti lorong kotak, atau setiap toko tampak kembar.
- Becak sering tersangkut perabot.
- Gim patah-patah di laptop ini.

## Bukan bagian rancangan ini

Orang berjalan, kendaraan bergerak, andong, suara, bagian dalam bangunan, merek asli, wilayah di luar koridor, dan kontur tanah. Video dengan narasi dikerjakan setelah kota jadi.

## Keputusan saya, boleh dikoreksi

- Suasananya Malioboro sebagai kawasan pejalan kaki, jadi jalan tanpa mobil bukan kekurangan.
- Potongan contoh memilih Beringharjo dan Ketandan, karena fotonya cukup dan memuat semua jenis bagian.
- Kepatihan memakai pagar dan bentuk sederhana sampai ada foto yang jelas.

## Diserahkan ke pelaksana

Ukuran rinci tiap ikon (perkiraan dari foto dan denah), jarak antar perabot, pembagian segitiga antar bagian, dan cara membuat pola tanah.

# Simulator Jogja: rancangan versi 1

Status: disetujui 2026-12-26.

## Tujuan
Dimainkan seperti game untuk menikmati suasana kota Jogja. Jelajah santai di koridor
Sumbu Filosofi (Tugu, Malioboro, Keraton), dalam 3D di browser.

## Fitur versi 1
- Layar awal, lalu main dengan WASD dan mouse (sudut pandang orang pertama).
- Jalan kaki (mata 1,7 m) atau terbang bebas.
- Saat jalan kaki, bangunan tidak bisa ditembus (usulan saya, demi rasa game).
- Mendekati landmark memunculkan kartu cerita singkat (usulan saya).
- Geser waktu siang ke malam.
- Klik bangunan untuk melihat nama atau jenisnya.
- Bangunan biasa: balok ekstrusi dari tapak OSM. Jalan: pita datar, lebar menurut jenis.
- Landmark khusus: Tugu, Stasiun Tugu, Pagelaran Keraton.
- Atribusi "© OpenStreetMap contributors" selalu tampil.

## Bukan bagian versi 1
Lalu lintas, orang berjalan, becak atau andong, suara, misi dan skor, cuaca, banjir,
kontur tanah, interior, tekstur fasad per bangunan, seluruh kota, layar sentuh.

## Gagal kalau
Berat dibuka (di bawah 30 fps di laptop Anda), atau koridornya tidak dikenali sebagai Jogja.

## Data (dicek 2026-12-26, bbox -7.8130,110.3600,-7.7800,110.3700)
| Isi | Jumlah |
|---|---|
| Bangunan | 14.450 |
| dengan `height` | 1.739 |
| dengan `building:levels` | 523 |
| Jalan | 1.426 |

Urutan tinggi: `height`, lalu `building:levels` x 3,5 m, lalu nilai bawaan menurut jenis.

## Alur
    OSM --> skrip Node (meter, tinggi) --> Grasshopper (ekstrusi)
    Rhino NURBS (landmark) ----------------------+
                                                 v
                              Blender (gabung mesh, material, ekspor GLB)
                                                 v
                                   three.js (kamera, cahaya, klik)

## Pendekatan yang dipertimbangkan
| Pendekatan | Untung | Rugi |
|---|---|---|
| A. Aset GLB dibuat lebih dulu (**dipilih**) | memakai alat yang Anda minta, hasil bisa diedit | perlu Rhino dan Blender terbuka saat membangun aset |
| B. Browser mengekstrusi langsung dari data OSM | paling sederhana | Grasshopper tidak terpakai |
| C. Google Photorealistic 3D Tiles | paling realistis | perlu API key, tidak bisa diedit di Rhino, cakupan Jogja belum dicek |

## Aturan teknis
- Satuan meter. Titik nol di Tugu. Sumbu: timur = +X, utara = +Y (Rhino/Blender), -Z (three.js).
- Bangunan digabung menjadi sedikit mesh (14.450 objek terpisah terlalu berat), dengan ID
  bangunan per vertex supaya klik tetap bekerja. Nama disimpan di berkas JSON terpisah.
- Logika data (proyeksi, tinggi) berada di skrip Node agar bisa diuji tanpa Rhino.

## Diserahkan ke pelaksana
Nilai bawaan tinggi per jenis, lebar jalan, palet material, tata letak UI.
Bentuk landmark diperkirakan dari referensi, bukan hasil ukur.

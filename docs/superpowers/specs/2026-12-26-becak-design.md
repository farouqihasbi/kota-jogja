# Becak Keliling Jogja: rancangan

Lanjutan dari simulator Jogja v1. Disetujui 26 Desember 2026: "antar penumpang".

## Maksud

Menikmati koridor Tugu–Malioboro–Keraton sebagai tukang becak: ada tujuan, tanpa tekanan.

## Permainan

- Pemain mengayuh becak; penumpang duduk di depan, seperti becak Jogja.
- Penumpang menyebut tujuan ("Ke Pasar Beringharjo nggih"). Panah dan jarak menunjukkan arah lurusnya.
- Sampai bila becak **berhenti** di dekat tujuan: muncul cerita tempat itu, ongkos (rupiah mainan) bertambah, penumpang berikutnya langsung naik dengan tujuan lain.
- Tujuan: Tugu, Stasiun Tugu, Malioboro Mall, Pasar Beringharjo, Benteng Vredeburg, Titik Nol, Pagelaran.
- Tanpa batas waktu, tanpa hukuman.

## Kendali dan rasa

- W kayuh, S rem (lalu mundur pelan), A/D belok, mouse melihat, Esc jeda.
- Kecepatan puncak 18 km/jam: Tugu ke Keraton sekitar 8 menit. Becak meluncur saat kayuhan dilepas.
- Belok hanya saat bergerak. Menabrak bangunan: menyerempet meluncur, menabrak lurus berhenti.
- Pandangan dari sadel, ikut berbelok bersama becak.

## Layar

Menu berisi dua tombol: **Narik becak** dan **Jalan kaki** (termasuk terbang). Keduanya juga ada saat jeda.
Saat narik: di atas tertulis tujuan, panah, jarak, dan total ongkos.

## Bukan tujuan

Lalu lintas, orang di jalan, suara, batas waktu, keharusan di jalan raya, menyimpan skor, jungkir balik.

## Berhasil bila

Semua tujuan bisa dicapai dengan becak, minimal 30 fps, dan pengguna merasa ini keliling Jogja.
Gagal bila becak sering tersangkut.

## Pendekatan

1. **Dipilih:** pengendali becak gaya arcade di JavaScript, memakai grid tabrakan yang sudah ada. Paling kecil, tanpa dependensi baru.
2. Mesin fisika (mis. Rapier): becak bisa miring dan memantul, tetapi menambah dependensi dan seluruh kota butuh collider.
3. Becak mengikuti jalan OSM seperti di rel: tak pernah tersangkut, tetapi tidak terasa mengemudi.

## Keputusan saya (boleh dikoreksi)

- Model becak dibuat di Rhino (NURBS) lalu Blender, seperti landmark.
- Sapaan penumpang tanpa "Mas/Mbak" agar tidak menebak pemain.
- Cerita tempat baru diperiksa dulu ke Wikipedia sebelum dipasang.
- Jarak di ongkos memakai garis lurus: Rp5.000 + Rp5 per meter, dibulatkan ke ribuan.

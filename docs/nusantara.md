# Film Nusantara

Halaman depan baru: satu halaman panjang, dari halaman Rumah Bubungan Lima sampai kembali ke tangganya. Nusantara di sini cuma rupa. Tidak ada teks yang menjelaskannya.

## Urutan

| Bab | Adegan | Bendanya | Peralihan masuknya |
| --- | --- | --- | --- |
| (pembuka) | `awal` | Gunungan kulit di depan dua tirai batik, lalu Rumah Bubungan Lima dan Rafflesia | tirai dibuka, kamu jatuh ke lantai |
| Sandi | `sandi` | Gapura, dua Dwarapala, 11 lentera, 4 menyala = 4 dari 11 laporan diterima | tegel berputar satu per satu |
| Karya | `kota` | UrbanPulse: kota di atas tampah, 235 persimpangan = 235 paku kuningan | kamera ikut masuk lewat pintu gapura |
| | `rak` | Lemari ukir, lima proyek kecil, satu kotak buat kamu | jatuh menembus lantai dan tanah |
| Riset | `mos2` | Skripsi: anyaman dengan atom MoS₂ | anyaman bambu menutup |
| | `brin` | BRIN: siter, senarnya bisa dipetik dan bergetar sebagai gelombang berdiri | bola atom menggelinding lewat |
| | `pimnas` | Kotak ukir, medali perak, bulu bebek, foto tim | kain batik lewat |
| Guyub | `rektorat` | Rektorat ITS dan kolamnya | tutup kotak menutup |
| | `dinding` | 17 foto berbingkai kayu di dinding panjang | air kolam naik |
| | `riwayat` | Semuanya dalam tulisan: pengalaman, riset, penghargaan, komunitas, pendidikan, 13 sertifikat | naik biasa |
| Temu | `temu` | Rumah yang sama dari sisi lain, kamu duduk di tangga dengan laptop | |

## Yang kuputuskan sendiri

Aturannya waktu itu: kalau ragu, pilih yang lebih tenang, lalu catat.

1. **Film lama tidak dihapus.** Ada di `/film/` (tidak diindeks Google) supaya bisa dibandingkan. Kalau yang baru disetujui, hapus `src/pages/film.astro`, `src/scripts/film/scenes`, `Menu.astro`, dan `menu*.ts`.
2. **Menu hilang di semua halaman kecuali `/film/`.** `/work/` dan `/lab/` sekarang punya tautan Work dan Lab di kepala halaman. Tampilan dua halaman itu masih gaya lama yang putih.
3. **Garis bab ditaruh di pita gelap paling bawah**, bukan di atas, supaya tidak menimpa judul.
4. **Judul dinding foto dicat di temboknya**, jadi ikut lewat saat kamu berjalan.
5. **Musiknya disintesis langsung di browser** (kulintang pelan, dhol saat tirai dibuka). Tidak ada rekaman yang diunduh. Mati sampai dinyalakan.
6. **Rafflesia, gapura, dan bangunan lain dibuat sendiri di Blender.** Foto rektorat resmi ITS cuma dipakai sebagai acuan bentuk.
7. **Jahim tidak disentuh.** Modelnya persis sama dengan film lama.
8. **Alamat lama tetap hidup**: `/work/...`, `/lab/`, `/#contact`, `/#case-...`, `/#archive`, `/#honors`.

## Cara kerjanya

- `scripts/nusantara/` memodelkan dan memotret set. Tiap benda dipotret sendiri dengan latar tembus pandang, plus peta jaraknya. Di browser, foto itu dipasang lagi pada bentuk aslinya, jadi gerakan kamera punya kedalaman sungguhan. Gapura dipotret dari tiga titik karena kamera berjalan melewatinya.
- `src/scripts/journey/`: `Show` (panggung dan kamera), `Sets` (foto jadi ruang), `Wall` (dinding foto), `wipes` (peralihan), `Opening` (tirai dan gunungan), `story` (apa yang kamu lakukan), `pace` (panjang adegan dan waktu teks), `gamelan` (musik).
- Kata-katanya tetap dari `src/data/film.ts`, `cases.ts`, `more.ts`, dan `profile.ts`.

## Memotret ulang

```sh
T=.tmp/nus                                                     # folder kerja, tidak masuk git
python scripts/nusantara/tegel.py $T/tex                       # pola tegel
blender --background --python scripts/nusantara/sets.py -- $T/film $T/tex awal sandi   # set mana saja, --shot wide|tall
python scripts/nusantara/develop.py $T/film awal-wide sandi-wide                       # jadi webp + kedalaman
python scripts/nusantara/develop.py --rest $T                  # bingkai, tirai, peralihan
npm run build && npm run og                                    # gambar cadangan tanpa WebGL + gambar pratinjau tautan
npm run audit                                                  # words pages hands reel flat sound
npm run audit:firefox                                          # tiap adegan di Firefox dibandingkan dengan Chromium
```

`develop.py`, `cloth.py`, dan `gunungan.py` perlu numpy, scipy, Pillow, dan pycairo.

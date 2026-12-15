# Benang Merah

Dashboard yang menghubungkan data statistik Indonesia: pendidikan, pekerjaan, upah, harga, dan ekonomi daerah. Benang Merah menyajikan 13 relasi data Badan Pusat Statistik (BPS) dalam 4 tema, untuk 38 provinsi.

> **Bukan layanan resmi BPS.** Benang Merah mengolah data publik BPS. Hubungan antar data yang ditampilkan bukan sebab-akibat.

Proyek ini tidak punya website demo. Jalankan proyek di komputer sendiri, lihat [Menjalankan secara lokal](#menjalankan-secara-lokal).

---

## Masalah

BPS menerbitkan angka kemiskinan, upah, harga, dan produksi di tabel yang berbeda. Setiap tabel punya periode, satuan, dan kode wilayah sendiri. Kemiskinan diukur pada Maret dan September, pengangguran pada Februari dan Agustus, inflasi setiap bulan.

Untuk menjawab pertanyaan sederhana seperti "apakah upah naik lebih cepat dari harga?", seseorang harus mencari dua tabel, menyamakan periode dan wilayahnya, lalu menghitung sendiri.

## Solusi

Benang Merah melakukan langkah itu lebih dulu. Setiap relasi menjawab satu pertanyaan, dengan grafik, tabel kembar, dan kalimat jawaban yang dibuat otomatis dari data.

| Tema | Relasi | Pertanyaan |
|---|---|---|
| Pasar kerja | R2 Pendidikan dan Pengangguran | Lulusan jenjang apa yang tingkat penganggurannya paling tinggi? |
| | R12 Pendidikan dan Upah | Seberapa besar beda upah antar jenjang pendidikan? |
| | R13 Struktur Umur Penduduk | Berapa banyak penduduk usia produktif dibanding penduduk yang ditanggung? |
| Kesejahteraan | R1 Pendidikan dan Kemiskinan | Apakah provinsi dengan rata-rata lama sekolah lebih tinggi cenderung punya persentase penduduk miskin lebih rendah? |
| | R3 Kemiskinan dan Pengangguran | Apakah kemiskinan dan pengangguran bergerak searah? |
| | R6 Nilai Tukar Petani dan Kemiskinan Desa | Apakah provinsi dengan NTP lebih tinggi cenderung punya kemiskinan desa lebih rendah? |
| | R11 Pertumbuhan Ekonomi dan Kemiskinan | Apakah provinsi yang ekonominya tumbuh lebih cepat cenderung lebih cepat menurunkan kemiskinan? |
| Daya beli | R4 Upah dan Harga | Apakah upah naik lebih cepat dari harga? |
| | R5 Daya Beli Rumah Tangga | Seberapa besar beban harga pangan bagi rumah tangga? |
| | R7 Dampak Harga Pangan | Apakah harga beras di penggilingan bergerak seiring harga pangan di pasar? |
| Ekonomi daerah | R8 Produksi Padi dan Penduduk | Provinsi mana yang menghasilkan padi terbanyak per penduduk? |
| | R9 Pariwisata dan Ekonomi Daerah | Apakah provinsi yang lebih banyak dikunjungi wisatawan cenderung punya ekonomi lebih besar? |
| | R10 Kemakmuran antar Provinsi | Seberapa jauh beda PDRB per kapita antar provinsi? |

### Halaman

| Alamat | Isi |
|---|---|
| `/` | Penjelasan proyek |
| `/dashboard` | Cerita "Dari sekolah sampai dapur": 5 langkah angka utama, mengikuti filter provinsi dan periode |
| `/tema/[slug]` | Kartu relasi per tema: pertanyaan, jawaban, grafik dan tabel kembar, sumber, unduh PNG dan CSV |
| `/provinsi`, `/provinsi/[kode]` | Profil 38 provinsi: angka utama, peringkat, dan angka nasional |
| `/bandingkan` | Dua provinsi berdampingan |
| `/metodologi` | Alur pengolahan, aturan data, cara membaca korelasi, catatan data |
| `/kalender` | Daftar data BPS, frekuensi terbit, dan tanggal pembaruan BPS |
| `/design-system` | Token warna, tipografi, komponen, aturan grafik, dan contoh langsung |

---

## Arsitektur

```
API BPS ──► ETL (Node, di luar website) ──► data/processed/*.json ──► Next.js ──► browser
            ambil · periksa · urai ·         1 file per relasi,        halaman statis
            seragamkan · gabung · simpan     dengan sumber dan tanggal  + bagian dinamis
```

- **ETL** (`etl/`) mengambil data dari API BPS, memeriksa kualitasnya, lalu menghitung 13 relasi. Jika pemeriksaan gagal, file lama tidak ditimpa.
- **Website** (`app/`) hanya membaca file JSON hasil ETL. Browser tidak pernah memanggil API BPS.
- **Pembaruan otomatis** (`.github/workflows/etl.yml`) menjalankan ETL setiap hari pukul 03.00 WIB. Jika data berubah dan lolos test serta build, workflow membuat commit ke `main`.
- **Peta** (`scripts/build-province-map.ts`) dibuat sekali dari batas provinsi OpenStreetMap dan daratan Natural Earth, lalu disimpan di `public/geo/`.

## Keputusan teknis

| Keputusan | Alasan |
|---|---|
| ETL terpisah dari website | API key tidak pernah sampai ke browser. Website tetap jalan jika API BPS lambat atau mati. |
| ETL hanya menulis file jika datanya berubah | Waktu pengambilan berubah di setiap run. Jika hanya waktu yang berubah, file lama dipakai, jadi run tanpa data baru tidak membuat commit. |
| Data dibaca saat build | Website membaca JSON saat build. Data baru tampil setelah build ulang, jadi endpoint revalidasi tidak dibutuhkan. |
| Data kosong = `null`, tidak pernah `0` | `0` adalah angka. Data kosong tampil "—" dengan keterangan "Data tidak tersedia". |
| Kalimat jawaban dibuat dari data | Teks selalu sesuai angka terbaru. Kata "cenderung" dan "berhubungan", tidak pernah "menyebabkan". |
| Tidak ada grafik dua sumbu Y | Dua sumbu mudah menyesatkan. Dua satuan berbeda = dua grafik kecil atau indeks (= 100). |
| Setiap grafik punya tabel kembar | Angka bisa dibaca tanpa grafik, juga oleh pembaca layar. |
| Satu warna untuk provinsi pilihan, abu-abu untuk lainnya | 38 provinsi tidak bisa dibedakan dengan 38 warna. Palet sudah divalidasi untuk buta warna, di mode terang dan gelap. |
| Peta custom (OSM + Natural Earth) | Batas provinsi saja, tanpa kabupaten. Daratan dipakai sebagai mask, karena batas OSM mencakup laut. Setiap peta didampingi daftar peringkat. |
| Next.js App Router dengan Cache Components | Halaman statis untuk filter bawaan. Filter dari URL dibaca di dalam `<Suspense>`, jadi halaman tetap cepat. |
| visx untuk grafik | Komponen grafik tingkat rendah, sehingga aturan grafik (garis 2 px, tooltip saat fokus keyboard, deteksi titik terdekat) bisa diterapkan penuh. |
| Penduduk provinsi dihitung dari PDRB ÷ PDRB per kapita | Seri proyeksi penduduk per provinsi berhenti di 2020. Sumber grafik menandainya sebagai angka turunan. |

## Trade-off

- **Konten dikirim dua kali di halaman dengan filter.** Bagian statis memakai filter bawaan, lalu bagian dinamis membaca filter dari URL. Halaman tampil cepat, tetapi payload RSC lebih besar. Halaman profil provinsi paling terdampak (sekitar 88 KB gzip).
- **Panel filter dimuat saat dipakai.** Unduhan awal lebih kecil. Unduhan panel dimulai saat pointer mendekat atau tombol mendapat fokus, jadi klik pertama biasanya tetap instan.
- **Tabel kembar dipasang saat dipilih.** DOM halaman tema turun 40–60%. Isi tabel tetap ada di payload sebagai data.
- **Data nasional saja untuk beberapa relasi.** BPS hanya menerbitkan rincian pendidikan (R2, R12), umur (R13), dan harga beras (R7) untuk tingkat nasional. Halaman provinsi memberi tanda "Data nasional".
- **Kalender tidak menebak tanggal rilis.** Halaman ini hanya menampilkan fakta (periode terbaru, tanggal pembaruan BPS) dan menautkan ke kalender rilis resmi BPS.

## Metrik

Diukur lokal pada 11 Desember 2026, build produksi (`next build` + `next start`).

| Ukuran | Hasil |
|---|---|
| Unit test (Vitest) | 291 lulus |
| E2E (Playwright, desktop dan 375 px) | 232 lulus, 6 dilewati |
| Aksesibilitas (axe, WCAG 2.2 AA) | 0 pelanggaran di 17 alamat, mode terang dan gelap, termasuk tampilan tabel |
| Lighthouse mobile: Accessibility, Best Practices, SEO | 100 di semua halaman |
| Lighthouse mobile: Performance | 88–97 (halaman tema dan provinsi sekitar 90) |
| Lighthouse desktop: Performance | 99–100 |
| CLS | 0 di semua halaman |
| Payload `/provinsi/3200` setelah optimasi | 2,0 MB → 0,79 MB (125 KB → 88 KB gzip) |

Skor Lighthouse lokal bergeser sekitar ±3 poin antar run, karena server dan Lighthouse memakai CPU yang sama. Proyek ini tidak punya website demo, jadi semua angka berasal dari pengukuran lokal.

---

## Menjalankan secara lokal

Kebutuhan: Node.js 22.12 atau lebih baru.

```bash
npm install
npm run dev          # http://localhost:3000
```

Data hasil olahan sudah ada di `data/processed/`, jadi website bisa langsung jalan tanpa API key.

### Memperbarui data dari BPS

1. Salin `.env.example` menjadi `.env.local`.
2. Isi `BPS_API_KEY` dengan key dari halaman developer BPS. Jangan pernah commit `.env.local`.
3. Jalankan ETL:

```bash
npm run etl                          # semua data
npm run etl -- --only=poverty_rate   # sebagian data
npm run etl -- --relations-only      # hitung ulang relasi dari file yang ada, tanpa memanggil BPS
```

Di akhir run, ETL mencetak status setiap file: `new` (berubah), `same` (data sama, file tidak ditulis), atau `FAIL` (file lama tetap dipakai).

### Pembaruan otomatis (GitHub Actions)

Workflow `.github/workflows/etl.yml` berjalan setiap hari pukul 20.00 UTC (03.00 WIB):

1. Jalankan ETL dengan key dari GitHub Secret.
2. Jika tidak ada file yang berubah, berhenti tanpa commit.
3. Jika ada file yang berubah, jalankan `npm test` dan `npm run build`.
4. Jika keduanya lulus, buat commit `chore(data): update BPS data` ke `main`.
5. Jika satu indikator gagal, indikator lain tetap disimpan. Run ditandai gagal, dan GitHub mengirim email.

Persiapan satu kali:

1. Buka Settings → Secrets and variables → Actions di repo GitHub.
2. Tambahkan secret `BPS_API_KEY`.
3. Pastikan file workflow ada di `main`. Jadwal hanya berjalan dari branch default.
4. Jalankan sekali dari tab Actions → ETL harian → Run workflow.

### Perintah lain

| Perintah | Fungsi |
|---|---|
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript tanpa output |
| `npm run format:check` | Cek format Prettier |
| `npm test` | Unit test (Vitest) |
| `npm run test:e2e` | E2E dan axe (Playwright). Menjalankan `npm run dev` sendiri, atau pakai `E2E_PORT` untuk server yang sudah jalan |
| `npm run geo` | Membuat ulang file peta `public/geo/` |

## Struktur folder

```
app/          halaman (Next.js App Router)
components/   komponen UI, grafik, kartu relasi, shell
lib/          logika halaman: format angka, filter, kalimat jawaban, profil provinsi
etl/          pengambilan dan pengolahan data BPS, 13 definisi relasi
data/         hasil olahan ETL (processed/); respons mentah (raw/) tidak di-commit
scripts/      pembuat file peta
public/geo/   peta provinsi hasil scripts/
tests/        unit (Vitest) dan e2e (Playwright)
```

## Status

Sudah selesai: ETL, 13 relasi, 4 halaman tema, profil dan perbandingan provinsi, halaman pendukung, serta audit aksesibilitas dan performa.

Belum dibuat: aktivasi workflow ETL terjadwal. File workflow sudah ada. Workflow mulai berjalan setelah secret `BPS_API_KEY` diisi.

Tidak dibuat:
- Website demo. Proyek ini tidak di-deploy. Jalankan proyek secara lokal.
- Endpoint `/api/revalidate`. Website membaca data saat build, jadi data baru tampil setelah build ulang. Variabel `REVALIDATE_SECRET` di `.env.example` belum dipakai.

## Sumber data dan lisensi

- Data statistik: Badan Pusat Statistik (BPS), melalui API BPS. Setiap angka di website menampilkan nama data dan nomor variabel BPS.
- Batas provinsi: © kontributor OpenStreetMap, lisensi [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
- Daratan dan negara tetangga: [Natural Earth](https://www.naturalearthdata.com/) (domain publik).
- Lisensi kode: belum ditentukan.

## Pembuat

**Fahnur Qoirul Anwar** · Frontend Developer · Visualisasi Data

- Email: [fahnurqoirul15@gmail.com](mailto:fahnurqoirul15@gmail.com)
- Portofolio: [portofolio-frontend-six.vercel.app](https://portofolio-frontend-six.vercel.app)
- Kode sumber: [github.com/Mollywell00/pita-merah](https://github.com/Mollywell00/pita-merah)

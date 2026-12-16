# EventArt: penjelasan database

Skema lengkap ada di [`database/skema.sql`](../database/skema.sql), data awal di [`database/seed.sql`](../database/seed.sql). DBMS: MariaDB (mesin InnoDB, `utf8mb4`).

**Patokan:** database hanya berisi data untuk fitur yang sudah ada di tampilan dummy EventArt, ditambah login (tabel `sesi` dan kata sandi), karena website sungguhan butuh login. Tidak ada tabel atau kolom "untuk nanti".

## 1. Ringkasan: tabel dan fitur yang memakainya

Ada **22 tabel** dalam 5 kelompok.

| Tabel | Untuk apa | Dipakai di fitur (dummy) |
|---|---|---|
| **Akun** | | |
| `pengguna` | data akun dan perannya | Profil, Edit profil (termasuk foto profil), cari akun (kolom cari), pilihan peran di dummy, area admin → Akun |
| `sesi` | login yang sedang aktif | Masuk / keluar (pengganti tombol "Khusus dummy") |
| `pengajuan_verifikasi` | permintaan jadi Penyelenggara | Profil → Ajukan verifikasi; admin → Verifikasi |
| **Acara** | | |
| `kategori` | Musik, Seni, Pop culture, Komunitas, Pasar kreatif | Saringan kategori di halaman Acara, formulir Buat acara, label topik postingan |
| `provinsi`, `kota` | lokasi acara | Isian Provinsi dan Kota di formulir Buat acara |
| `acara` | acara yang diterbitkan | Halaman Acara, detail acara, Penyelenggara → Buat acara, Batalkan, Hapus |
| `jenis_pendaftaran` | tiket masuk dan lomba/stan dalam satu acara | Buat acara → Cara masuk pengunjung "Pakai tiket" (disimpan sebagai jenis bernama "Tiket masuk", jam ikut jam acara) dan Lomba atau stan (biaya, kuota, jam kegiatan, QRIS, batas tutup), tombol Tutup pendaftaran dan Ubah jam |
| `pertanyaan` | isian tambahan formulir daftar | Buat acara → Tambah pertanyaan (teks, angka, pilihan, checkbox, file) |
| `opsi_pertanyaan` | pilihan untuk pertanyaan bertipe "pilihan" | Isian "Pilihan" di Buat acara |
| **Pendaftaran** | | |
| `pendaftaran` | satu kali mendaftar | Daftar acara, unggah bukti QRIS, Penyelenggara → Setujui / Tolak |
| `jawaban_pendaftaran` | jawaban formulir | Formulir daftar; daftar pendaftar di halaman Penyelenggara |
| `tiket` | tiket yang terbit setelah disetujui | Tiket saya (kode + QR), Penyelenggara → Cek-in |
| **Media sosial** | | |
| `postingan` | postingan Obrolan (boleh menautkan acara yang dibahas) dan postingan resmi acara | Obrolan, Buat postingan, Obrolan di detail acara, tab Postingan/Media di Profil, menu postingan → Hapus |
| `komentar` | komentar dan balasan | Detail postingan → komentar, Balas |
| `suka_postingan` | tombol suka postingan dan acara | Obrolan, detail postingan, halaman acara, urutan rekomendasi di Acara |
| `suka_komentar` | tombol suka komentar | Detail postingan |
| `simpanan` | postingan yang disimpan | Tombol Simpan, Profil → Disimpan |
| `mengikuti` | ikuti akun lain | Tombol Ikuti, tab Mengikuti di Obrolan, jumlah pengikut di Profil, daftar "Mengikuti" (klik angka Mengikuti di Profil) |
| `blokir` | blokir akun lain | Menu postingan → Blokir, Profil → Akun yang diblokir |
| **Moderasi** | | |
| `laporan` | laporan postingan | Menu postingan → Laporkan; admin → Laporan |
| `log_moderasi` | catatan setiap tindakan admin beserta alasannya | Admin → Log moderasi |

Kesepakatan penamaan:

- Nama tabel dan kolom dalam bahasa Indonesia, huruf kecil, dipisah garis bawah.
- Setiap tabel punya kunci primer (`id`, atau gabungan dua kolom untuk tabel penghubung).
- Kunci asing berakhiran `_id` dan diberi nama `fk_<tabel>_<arti>`.
- Kolom waktu berakhiran `_pada` dan disimpan dalam **UTC**. Zona WIB/WITA/WIT acara hanya dipakai saat menampilkan.
- Kolom seperti `dibatalkan_pada`, `dihapus_pada`, `disembunyikan_pada`, dan `cekin_pada` bernilai NULL kalau belum terjadi. Isinya sekaligus mencatat kapan kejadiannya.

## 2. Diagram relasi (ERD)

```mermaid
erDiagram
  pengguna ||--o{ sesi : "punya"
  pengguna ||--o{ pengajuan_verifikasi : "mengajukan"

  provinsi ||--o{ kota : "berisi"
  kota ||--o{ acara : "lokasi"
  kategori ||--o{ acara : "mengelompokkan"
  pengguna ||--o{ acara : "menyelenggarakan"
  acara ||--o{ jenis_pendaftaran : "menyediakan"
  jenis_pendaftaran ||--o{ pertanyaan : "berisi"
  pertanyaan ||--o{ opsi_pertanyaan : "punya pilihan"

  jenis_pendaftaran ||--o{ pendaftaran : "menerima"
  pengguna ||--o{ pendaftaran : "mendaftar"
  pendaftaran ||--o{ jawaban_pendaftaran : "menjawab"
  pertanyaan ||--o{ jawaban_pendaftaran : "dijawab"
  opsi_pertanyaan |o--o{ jawaban_pendaftaran : "dipilih"
  pendaftaran ||--o| tiket : "menghasilkan"

  pengguna ||--o{ postingan : "menulis"
  acara |o--o| postingan : "dipromosikan"
  acara |o--o{ postingan : "dibahas di Obrolan"
  kategori |o--o{ postingan : "topik"
  postingan ||--o{ komentar : "dikomentari"
  pengguna ||--o{ komentar : "menulis"
  komentar |o--o{ komentar : "dibalas"
  pengguna ||--o{ suka_postingan : ""
  postingan ||--o{ suka_postingan : ""
  pengguna ||--o{ suka_komentar : ""
  komentar ||--o{ suka_komentar : ""
  pengguna ||--o{ simpanan : ""
  postingan ||--o{ simpanan : ""
  pengguna ||--o{ mengikuti : "pengikut / diikuti"
  pengguna ||--o{ blokir : "pemblokir / diblokir"

  pengguna ||--o{ laporan : "melapor"
  postingan ||--o{ laporan : "dilaporkan"
  pengguna ||--o{ log_moderasi : "admin bertindak"
  pengguna |o--o{ log_moderasi : "sasaran akun"
  pengajuan_verifikasi |o--o{ log_moderasi : "sasaran pengajuan"
  laporan |o--o{ log_moderasi : "sasaran laporan"
```

Cara membaca: `||--o{` berarti satu ke banyak (satu pengguna punya nol atau lebih sesi). `|o--o|` berarti nol/satu ke nol/satu (satu acara punya tepat satu postingan, postingan biasa tidak punya `acara_id`).

## 3. Penjelasan tiap tabel

PK = kunci primer, FK = kunci asing, UQ = unik.

### Kelompok akun

**`pengguna`**: satu baris untuk satu akun.

| Kolom | Keterangan |
|---|---|
| `id` PK | |
| `nama`, `username` UQ, `email` UQ, `bio` | Data profil. Username dicek dengan pola `^[a-z0-9._]{3,24}$`. |
| `foto_path` | Path foto profil di folder unggahan (`publik/avatar/...`), diisi lewat Edit profil. NULL berarti avatar memakai inisial nama. Warna sampul profil diambil dari warna dominan foto ini di browser, jadi tidak perlu kolom warna. |
| `kata_sandi_hash` | Hasil hash scrypt, bukan kata sandi asli. NULL = akun dibuat lewat Google dan belum membuat kata sandi. |
| `google_id` UQ | Id akun dari Google (`sub`), untuk Masuk dengan Google. Dipakai sebagai pengenal karena email Google bisa berubah. NULL = belum disambungkan. Salah satu dari `kata_sandi_hash` dan `google_id` wajib terisi (CHECK). |
| `peran` | `pengguna`, `penyelenggara`, `admin`, `super_admin` (empat peran yang sama dengan tombol peran di dummy). Satu akun hanya punya satu peran, jadi cukup satu kolom dan tidak perlu tabel peran. |
| `aktif` | FALSE = dinonaktifkan admin. |
| `wajib_ganti_sandi` | TRUE selama akun memakai kata sandi sementara: Super Admin pertama (skrip `super-admin`) atau pengguna yang sandinya direset (skrip `reset-sandi`). Kembali FALSE setelah pengguna mengganti sandi. |

**`sesi`**: login yang sedang aktif. PK `token_hash`, FK `pengguna_id → pengguna`. Browser menyimpan token acak di cookie, sedangkan database hanya menyimpan hash SHA-256-nya. `kedaluwarsa_pada` adalah batas berlakunya login: setelah lewat, sesi ditolak dan barisnya dibersihkan server.

**`pengajuan_verifikasi`**: permintaan menjadi Penyelenggara (deskripsi + gambar bukti, sama dengan formulir di dummy). FK `pengguna_id → pengguna`. Status `menunggu`, `disetujui`, `ditolak` (boleh mengajukan lagi), atau `ditolak_permanen`. `bukti_path` menyimpan path gambar buktinya; gambarnya ada di folder privat dan hanya bisa dibuka pengaju dan admin.
Siapa admin yang meninjau, kapan, dan alasannya **tidak** disimpan di sini, karena sudah tercatat di `log_moderasi` (lewat `sasaran_pengajuan_id`). Kalau disimpan di dua tempat, datanya ganda.

### Kelompok acara

**`kategori`**: lima kategori tetap. Kolom `kode` (mis. `musik`) dipakai untuk filter di halaman Acara.

**`provinsi`** dan **`kota`**: `kota.provinsi_id → provinsi`. Provinsi diisi lengkap (38 baris), sedangkan kota dibuat otomatis saat penyelenggara mengetik nama kota baru. UQ `(provinsi_id, nama)` mencegah kota ganda.

**`acara`**: FK `penyelenggara_id → pengguna`, `kategori_id → kategori`, `kota_id → kota`. Provinsi tidak disimpan di sini karena sudah bisa diketahui dari kota (lihat bagian 3NF).

- `poster_path`: path gambar poster di folder unggahan. NULL berarti acara tanpa poster, dan kartunya memakai warna kategori.
- `zona_waktu`: `WIB`, `WITA`, atau `WIT`. `mulai_pada` disimpan dalam UTC, jadi kolom ini dibutuhkan untuk menampilkan jam setempat. Tidak diturunkan dari provinsi karena dipilih sendiri oleh penyelenggara di formulir.
- `aturan_refund`: aturan pengembalian uang dari penyelenggara, tampil di halaman acara. Wajib diisi kalau ada pendaftaran berbayar (dijaga server), dan NULL kalau semuanya gratis.
- `dibatalkan_pada`: tombol Batalkan acara.
- `dihapus_pada`: tombol Hapus. Kalau sudah ada pendaftar, acara hanya disembunyikan supaya data pendaftaran dan bukti bayar tetap ada; kalau belum, barisnya benar-benar dihapus.
- CHECK `ck_acara_hapus_setelah_batal`: acara hanya bisa dihapus setelah dibatalkan (aturan yang sama dengan dummy).

**`jenis_pendaftaran`**: pilihan daftar dalam satu acara (Lomba Cosplay, Daftar Stan). FK `acara_id → acara` (ON DELETE CASCADE).

- `harga` NULL berarti gratis. Tidak ada kolom `berbayar` karena nilainya bisa disimpulkan dari `harga`.
- `kuota` NULL berarti tanpa batas.
- `tutup_jam_sebelum` hanya untuk pendaftaran berbayar; CHECK memastikan kolom ini terisi jika dan hanya jika ada harga.
- `jam_mulai`, `jam_selesai`: jam kegiatan (mis. lomba 13.00–15.00), opsional. Tipe `TIME` saja karena tanggal dan zona waktunya sudah ada di `acara`; menyimpan tanggal lagi akan menduplikasi `acara.mulai_pada`. CHECK `ck_jenis_jam`: jam selesai hanya boleh diisi bersama jam mulai, dan harus setelahnya.
- `qris_path`: gambar QRIS dari penyelenggara. `ditutup`: tombol Tutup/Buka pendaftaran.
- Acara yang tidak punya baris di tabel ini adalah acara **bebas datang**.

**`pertanyaan`**: pertanyaan tambahan di formulir (tipe teks, angka, pilihan, checkbox, file). FK `jenis_pendaftaran_id`.

**`opsi_pertanyaan`**: pilihan jawaban untuk pertanyaan bertipe `pilihan`. FK `pertanyaan_id`. Di dummy, pilihan ditulis "S, M, L" dalam satu isian; di database, setiap pilihan jadi satu baris (1NF).

### Kelompok pendaftaran

**`pendaftaran`**: satu kali mendaftar. FK `jenis_pendaftaran_id → jenis_pendaftaran` dan `pengguna_id → pengguna`.

- `status`: hanya tiga nilai, sama dengan dummy: `menunggu_approval` → `disetujui` atau `ditolak`.
- `bukti_bayar_path`: bukti transfer QRIS. Untuk jenis berbayar, bukti wajib dikirim bersama formulir daftar (alurnya sama dengan dummy: isi formulir → QRIS → unggah bukti).
- `alasan_penolakan`: wajib diisi kalau ditolak (CHECK `ck_pendaftaran_alasan`).
- `penanda_aktif`: kolom hitungan (*generated column*). Nilainya 1 untuk `menunggu_approval`/`disetujui` dan NULL untuk `ditolak`. UQ `(jenis_pendaftaran_id, pengguna_id, penanda_aktif)` membuat satu akun hanya bisa punya **satu pendaftaran aktif** per jenis, tetapi tetap boleh mendaftar ulang setelah ditolak (karena NULL tidak dianggap sama oleh UNIQUE).

**`jawaban_pendaftaran`**: PK gabungan `(pendaftaran_id, pertanyaan_id)`, jadi satu pertanyaan dijawab sekali. FK ke `pendaftaran`, `pertanyaan`, dan `opsi_pertanyaan` (untuk tipe pilihan). Jawaban berkas disimpan di `berkas_path`.

**`tiket`**: dibuat saat pendaftaran disetujui. FK `pendaftaran_id` (UQ, jadi 1 pendaftaran : 1 tiket). `kode` 6 karakter unik tanpa huruf/angka yang mirip (O/0, I/1/L). `cekin_pada` diisi saat cek-in. **Status tiket tidak disimpan**, tetapi dihitung:

| Status | Syarat |
|---|---|
| hangus | acara dibatalkan |
| terpakai | `cekin_pada` terisi |
| valid | selain itu |

### Kelompok media sosial

**`postingan`**: FK `pengguna_id`, `acara_id` (UQ, NULL untuk postingan biasa), `bahas_acara_id` (NULL kalau tidak membahas acara), dan `kategori_id` (label topik di bawah postingan). `gambar_path` menyimpan path fotonya, NULL kalau hanya teks. Saat acara diterbitkan, satu postingan acara dibuat otomatis supaya acara bisa disukai, dikomentari, dan disimpan. `disembunyikan_pada` diisi kalau admin menyembunyikan postingan; fotonya (dan poster, untuk postingan acara) dipindah ke `uploads/privat/`, dan acaranya tidak tampil serta tidak bisa didaftari lagi. Tombol **Hapus postingan** (penulis, admin, atau super admin) menghapus baris secara permanen; komentar, suka, dan simpanannya ikut terhapus lewat CASCADE. `bahas_acara_id` menunjuk acara yang dibahas postingan Obrolan. Kolomnya terpisah dari `acara_id` karena artinya berbeda: satu acara hanya punya satu postingan resmi (UQ, ikut terhapus bersama acaranya), tapi boleh dibahas di banyak postingan (tanpa UQ, dan postingannya tetap ada kalau acaranya dihapus). Judul dan tanggal acara tidak disalin ke postingan, jadi tetap 3NF. Server menjaga supaya keduanya tidak terisi bersamaan.

**`komentar`**: FK `postingan_id`, `pengguna_id`, dan `induk_id → komentar` (relasi ke tabel sendiri, untuk tombol Balas).

**`suka_postingan`, `suka_komentar`, `simpanan`, `mengikuti`, `blokir`**: tabel penghubung banyak-ke-banyak. Kunci primernya gabungan dua FK, sehingga satu akun tidak bisa menyukai postingan yang sama dua kali. `mengikuti` dan `blokir` punya dua FK ke tabel yang sama (`pengguna`), ditambah CHECK supaya tidak bisa mengikuti atau memblokir diri sendiri.

### Kelompok moderasi

**`laporan`**: FK `pelapor_id → pengguna`, `postingan_id → postingan` (ON DELETE SET NULL: kalau postingan dihapus, laporannya tetap tersimpan sebagai riwayat dan tetap dirujuk `log_moderasi`). Status `baru` atau `ditutup`. Apakah postingannya sudah disembunyikan dilihat dari `postingan.disembunyikan_pada`, jadi tidak perlu status ketiga.

**`log_moderasi`**: catatan setiap tindakan admin, dengan alasan wajib. FK `admin_id → pengguna`. `tindakan` berisi 11 nilai, sesuai tombol di area admin: setujui / tolak / tolak permanen verifikasi, sembunyikan / tampilkan lagi postingan, hapus postingan (sasarannya penulis postingan, karena postingannya sudah tidak ada), tutup laporan, nonaktifkan / aktifkan akun, serta jadikan / cabut admin. Jadikan admin mengubah `pengguna.peran` akun yang sudah ada menjadi `admin`, dan cabut admin mengembalikannya ke `pengguna`.
Sasaran tindakan ditunjuk oleh **tepat satu** dari tiga kolom `sasaran_pengguna_id`, `sasaran_pengajuan_id`, atau `sasaran_laporan_id` (dijaga CHECK `ck_log_satu_sasaran`). Cara ini dipilih supaya setiap sasaran tetap punya kunci asing sungguhan, bukan kolom "tipe + id" yang tidak bisa dicek database.

## 4. Daftar kunci asing (38)

| Tabel.kolom | Merujuk ke | Jika induk dihapus |
|---|---|---|
| sesi.pengguna_id | pengguna.id | CASCADE |
| pengajuan_verifikasi.pengguna_id | pengguna.id | RESTRICT |
| kota.provinsi_id | provinsi.id | RESTRICT |
| acara.penyelenggara_id | pengguna.id | RESTRICT |
| acara.kategori_id | kategori.id | RESTRICT |
| acara.kota_id | kota.id | RESTRICT |
| jenis_pendaftaran.acara_id | acara.id | CASCADE |
| pertanyaan.jenis_pendaftaran_id | jenis_pendaftaran.id | CASCADE |
| opsi_pertanyaan.pertanyaan_id | pertanyaan.id | CASCADE |
| pendaftaran.jenis_pendaftaran_id | jenis_pendaftaran.id | RESTRICT |
| pendaftaran.pengguna_id | pengguna.id | RESTRICT |
| jawaban_pendaftaran.pendaftaran_id | pendaftaran.id | CASCADE |
| jawaban_pendaftaran.pertanyaan_id | pertanyaan.id | RESTRICT |
| jawaban_pendaftaran.opsi_id | opsi_pertanyaan.id | RESTRICT |
| tiket.pendaftaran_id | pendaftaran.id | RESTRICT |
| postingan.pengguna_id | pengguna.id | RESTRICT |
| postingan.acara_id | acara.id | CASCADE |
| postingan.bahas_acara_id | acara.id | SET NULL |
| postingan.kategori_id | kategori.id | RESTRICT |
| komentar.postingan_id | postingan.id | CASCADE |
| komentar.pengguna_id | pengguna.id | RESTRICT |
| komentar.induk_id | komentar.id | CASCADE |
| suka_postingan.pengguna_id / postingan_id | pengguna.id / postingan.id | RESTRICT / CASCADE |
| suka_komentar.pengguna_id / komentar_id | pengguna.id / komentar.id | RESTRICT / CASCADE |
| simpanan.pengguna_id / postingan_id | pengguna.id / postingan.id | RESTRICT / CASCADE |
| mengikuti.pengikut_id, diikuti_id | pengguna.id | RESTRICT |
| blokir.pemblokir_id, diblokir_id | pengguna.id | RESTRICT |
| laporan.pelapor_id | pengguna.id | RESTRICT |
| laporan.postingan_id | postingan.id | SET NULL |
| log_moderasi.admin_id | pengguna.id | RESTRICT |
| log_moderasi.sasaran_pengguna_id | pengguna.id | RESTRICT |
| log_moderasi.sasaran_pengajuan_id | pengajuan_verifikasi.id | RESTRICT |
| log_moderasi.sasaran_laporan_id | laporan.id | RESTRICT |

Alasannya:

- **CASCADE** hanya dipakai untuk data "anak" yang tidak berarti tanpa induknya, misalnya pertanyaan milik jenis pendaftaran atau suka milik postingan. Ini terjadi saat acara tanpa pendaftar dihapus permanen.
- **RESTRICT** (bawaan) dipakai untuk akun, pendaftaran, dan catatan admin. Akun tidak pernah dihapus, hanya dinonaktifkan. Acara yang sudah punya pendaftar tidak dihapus, hanya diisi `dihapus_pada`, sehingga RESTRICT di `pendaftaran.jenis_pendaftaran_id` dan `tiket.pendaftaran_id` menjaga bukti bayar dan riwayat tetap ada.

## 5. Normalisasi (1NF, 2NF, 3NF)

**1NF: nilai atomik, tidak ada grup berulang.**
Pilihan jawaban tidak ditulis "S, M, L" dalam satu kolom, tetapi satu baris per pilihan di `opsi_pertanyaan`. Jenis pendaftaran, pertanyaan, suka, dan pengikut juga masing-masing punya tabel sendiri, bukan kolom berulang seperti `jenis1`, `jenis2`.

**2NF: kolom bukan kunci bergantung pada seluruh kunci primer.**
Tabel dengan kunci gabungan (`jawaban_pendaftaran`, `suka_postingan`, `mengikuti`, ...) hanya berisi kolom yang bergantung pada pasangan kunci itu (misalnya `nilai` jawaban, `dibuat_pada`). Data seperti label pertanyaan tetap di `pertanyaan`, tidak disalin ke `jawaban_pendaftaran`.

**3NF: tidak ada ketergantungan transitif (kolom bukan kunci bergantung pada kolom bukan kunci lain).**
Contoh keputusan di skema ini:

| Tidak disimpan | Alasan | Cara mendapatkannya |
|---|---|---|
| `acara.provinsi` | provinsi bergantung pada kota, bukan pada acara | `acara → kota → provinsi` |
| `jenis_pendaftaran.berbayar` | bergantung pada `harga` | `harga IS NOT NULL` |
| harga di `pendaftaran` | sudah ada di jenis pendaftaran (dan harga tidak bisa diubah setelah acara terbit) | join ke `jenis_pendaftaran` |
| sisa kuota | bergantung pada jumlah pendaftaran | `kuota - COUNT(pendaftaran aktif)` |
| status tiket | bergantung pada `cekin_pada` dan pembatalan acara | dihitung saat dibaca (lihat tabel `tiket`) |
| peninjau verifikasi | sudah tercatat di log moderasi | join ke `log_moderasi` |
| jumlah suka, komentar, pengikut | bergantung pada isi tabel lain | `COUNT(*)` |
| peran sebagai tabel terpisah | satu akun satu peran, nilainya tetap | ENUM di `pengguna.peran` |

## 6. Aturan yang dijaga server (bukan oleh SQL)

Beberapa aturan tidak bisa dijamin oleh constraint, jadi dijaga oleh kode di `server/`:

- Kuota: baris `jenis_pendaftaran` dikunci (`SELECT ... FOR UPDATE`) di dalam transaksi sebelum menghitung tempat terisi, supaya dua orang tidak bisa mengambil tempat terakhir bersamaan.
- Batas daftar: gratis ditutup 24 jam sebelum acara, berbayar sesuai `tutup_jam_sebelum`. Dihitung dari `acara.mulai_pada`, jadi tidak disimpan.
- Cek-in: satu `UPDATE tiket SET cekin_pada = ... WHERE kode = ? AND cekin_pada IS NULL AND ...`. Kalau tepat satu baris berubah, tiket sah. Kalau tidak, server membaca tiketnya untuk menentukan "sudah dipakai", "hangus", atau "tidak dikenal".
- Hak akses: hanya Penyelenggara yang membuat acara; hanya pemilik acara yang menyetujui dan cek-in; akun `admin` tidak mendaftar acara (Super Admin boleh); admin tidak meninjau pengajuannya sendiri dan tidak mengubah akunnya sendiri.
- Setiap tindakan admin dan baris `log_moderasi`-nya disimpan dalam satu transaksi.

## 7. Contoh query untuk demo

```sql
-- Sisa kuota setiap jenis pendaftaran
SELECT a.judul, j.nama, j.kuota,
       j.kuota - COUNT(p.id) AS sisa
FROM jenis_pendaftaran j
JOIN acara a ON a.id = j.acara_id
LEFT JOIN pendaftaran p ON p.jenis_pendaftaran_id = j.id
     AND p.status IN ('menunggu_approval','disetujui')
GROUP BY j.id;

-- Acara lengkap dengan kota dan provinsinya (contoh join 3NF)
SELECT a.judul, k.nama AS kota, pr.nama AS provinsi
FROM acara a JOIN kota k ON k.id = a.kota_id JOIN provinsi pr ON pr.id = k.provinsi_id;

-- Status tiket yang dihitung
SELECT t.kode, pd.nama_tampil,
  CASE WHEN a.dibatalkan_pada IS NOT NULL THEN 'hangus'
       WHEN t.cekin_pada IS NOT NULL THEN 'terpakai' ELSE 'valid' END AS status_tiket
FROM tiket t
JOIN pendaftaran pd ON pd.id = t.pendaftaran_id
JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id
JOIN acara a ON a.id = j.acara_id;

-- Pengajuan verifikasi beserta admin yang meninjaunya (dari log)
SELECT u.username, v.status, ad.username AS peninjau, g.alasan
FROM pengajuan_verifikasi v
JOIN pengguna u ON u.id = v.pengguna_id
LEFT JOIN log_moderasi g ON g.sasaran_pengajuan_id = v.id
LEFT JOIN pengguna ad ON ad.id = g.admin_id;
```

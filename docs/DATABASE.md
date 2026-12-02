# EventArt: penjelasan database

Skema lengkap ada di [`database/skema.sql`](../database/skema.sql), data awal di [`database/seed.sql`](../database/seed.sql). DBMS: MariaDB (mesin InnoDB, `utf8mb4`).

## 1. Ringkasan

Ada **22 tabel** yang dibagi menjadi 5 kelompok sesuai fitur di website:

| Kelompok | Tabel | Dipakai di halaman |
|---|---|---|
| Akun | `pengguna`, `sesi`, `pengajuan_verifikasi` | Masuk/daftar, Profil, Ajukan verifikasi |
| Acara | `kategori`, `provinsi`, `kota`, `acara`, `jenis_pendaftaran`, `pertanyaan`, `opsi_pertanyaan` | Jelajahi, detail acara, Penyelenggara → Buat acara |
| Pendaftaran | `pendaftaran`, `jawaban_pendaftaran`, `tiket` | Daftar acara, Tiket saya, Penyelenggara → Pendaftar / Cek-in |
| Media sosial | `postingan`, `komentar`, `suka_postingan`, `suka_komentar`, `simpanan`, `mengikuti`, `blokir` | Beranda, detail postingan, Profil |
| Moderasi | `laporan`, `log_moderasi` | Laporkan postingan, Area admin |

Kesepakatan penamaan:

- Nama tabel dan kolom dalam bahasa Indonesia, huruf kecil, dipisah garis bawah.
- Setiap tabel punya kunci primer (`id`, atau gabungan dua kolom untuk tabel penghubung).
- Kunci asing selalu berakhiran `_id` (kecuali `cekin_oleh`) dan diberi nama `fk_<tabel>_<arti>`.
- Kolom waktu berakhiran `_pada` dan disimpan dalam **UTC**. Zona WIB/WITA/WIT acara hanya dipakai saat menampilkan.
- Kolom "status lunak" seperti `dibatalkan_pada`, `dihapus_pada`, dan `disembunyikan_pada` bernilai NULL kalau belum terjadi. Isinya sekaligus mencatat kapan kejadiannya.

## 2. Diagram relasi (ERD)

```mermaid
erDiagram
  pengguna ||--o{ sesi : "punya"
  pengguna ||--o{ pengajuan_verifikasi : "mengajukan"
  pengguna |o--o{ pengajuan_verifikasi : "meninjau (admin)"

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
  pengguna |o--o{ tiket : "cek-in oleh"

  pengguna ||--o{ postingan : "menulis"
  acara |o--o| postingan : "dipromosikan"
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

Cara membaca: `||--o{` berarti satu ke banyak (satu pengguna punya nol atau lebih sesi). `|o--o|` berarti nol/satu ke nol/satu (satu acara punya tepat satu postingan, postingan biasa tidak punya acara).

## 3. Penjelasan tiap tabel

PK = kunci primer, FK = kunci asing, UQ = unik.

### Kelompok akun

**`pengguna`**: satu baris untuk satu akun.

| Kolom | Keterangan |
|---|---|
| `id` PK | |
| `nama`, `username` UQ, `email` UQ, `bio` | Data profil. Username dicek dengan pola `^[a-z0-9._]{3,24}$`. |
| `kata_sandi_hash` | Hasil hash scrypt, bukan kata sandi asli. |
| `peran` | `pengguna`, `penyelenggara`, `admin`, `super_admin`. Satu akun hanya punya satu peran (spesifikasi 4.4: admin memakai akun terpisah), jadi cukup satu kolom ENUM dan tidak perlu tabel peran. |
| `aktif` | FALSE = dinonaktifkan admin. |
| `wajib_ganti_sandi` | TRUE untuk Super Admin dan admin baru yang masih memakai kata sandi sementara. |

**`sesi`**: login yang sedang aktif. PK `token_hash`, FK `pengguna_id → pengguna`. Browser menyimpan token acak di cookie, sedangkan database hanya menyimpan hash SHA-256-nya. Jadi kalau isi tabel ini bocor, sesi tetap tidak bisa dipakai.

**`pengajuan_verifikasi`**: permintaan menjadi Penyelenggara. FK `pengguna_id` (yang mengajukan) dan `peninjau_id` (admin yang meninjau); keduanya merujuk ke `pengguna`. CHECK `peninjau_id <> pengguna_id` menjamin admin tidak meninjau pengajuannya sendiri.

### Kelompok acara

**`kategori`**: Musik, Seni, Pop culture, Komunitas, Pasar kreatif. Kolom `kode` (mis. `musik`) dipakai untuk filter di halaman Jelajahi.

**`provinsi`** dan **`kota`**: `kota.provinsi_id → provinsi`. Provinsi diisi lengkap (38 baris), sedangkan kota dibuat otomatis saat penyelenggara mengetik nama kota baru. UQ `(provinsi_id, nama)` mencegah kota ganda.

**`acara`**: FK `penyelenggara_id → pengguna`, `kategori_id → kategori`, `kota_id → kota`. Provinsi tidak disimpan di sini karena sudah bisa diketahui dari kota (lihat bagian 3NF). CHECK `ck_acara_hapus_setelah_batal`: acara hanya bisa disembunyikan setelah dibatalkan.

**`jenis_pendaftaran`**: pilihan daftar dalam satu acara (Lomba Cosplay, Daftar Stan). FK `acara_id → acara` (ON DELETE CASCADE).

- `harga` NULL berarti gratis. Tidak ada kolom `berbayar` karena nilainya bisa disimpulkan dari `harga`.
- `kuota` NULL berarti tanpa batas.
- `tutup_jam_sebelum` hanya untuk pendaftaran berbayar; CHECK memastikan kolom ini terisi jika dan hanya jika ada harga.
- Acara yang tidak punya baris di tabel ini adalah acara **bebas datang**.

**`pertanyaan`**: pertanyaan tambahan di formulir (tipe teks, angka, pilihan, checkbox, file). FK `jenis_pendaftaran_id`.

**`opsi_pertanyaan`**: pilihan jawaban untuk pertanyaan bertipe `pilihan`. FK `pertanyaan_id`.

### Kelompok pendaftaran

**`pendaftaran`**: satu kali mendaftar. FK `jenis_pendaftaran_id → jenis_pendaftaran` dan `pengguna_id → pengguna`.

- `status`: `menunggu_bayar` → `menunggu_approval` → `disetujui`, atau `ditolak`, `kedaluwarsa`, `dibatalkan`, `diblokir`.
- `harga_saat_daftar`: salinan harga ketika mendaftar. Ini **bukan** data ganda, melainkan fakta tentang transaksi itu sendiri: kalau harga jenis diubah, peserta lama tetap membayar harga lama (spesifikasi 9.5).
- `batas_bayar`: waktu daftar ditambah 1 jam (khusus berbayar).
- `bukti_bayar_path`, `bukti_diunggah_pada`: bukti transfer (relasi 1:1, jadi cukup dua kolom di tabel ini).
- `penanda_aktif`: kolom hitungan (*generated column*). Nilainya 1 kalau status menahan kuota dan NULL kalau tidak. UQ `(jenis_pendaftaran_id, pengguna_id, penanda_aktif)` membuat satu akun hanya bisa punya **satu pendaftaran aktif** per jenis, tetapi tetap boleh mendaftar ulang setelah ditolak atau kedaluwarsa (karena NULL tidak dianggap sama oleh UNIQUE).

**`jawaban_pendaftaran`**: PK gabungan `(pendaftaran_id, pertanyaan_id)`, jadi satu pertanyaan dijawab sekali. FK ke `pendaftaran`, `pertanyaan`, dan `opsi_pertanyaan` (untuk tipe pilihan). Jawaban berkas disimpan di `berkas_path`.

**`tiket`**: dibuat saat pendaftaran disetujui. FK `pendaftaran_id` (UQ, jadi 1 pendaftaran : 1 tiket) dan `cekin_oleh → pengguna`. `kode` 6 karakter unik tanpa huruf/angka yang mirip (O/0, I/1/L). **Status tiket tidak disimpan**, tetapi dihitung:

| Status | Syarat |
|---|---|
| hangus | acara dibatalkan atau pendaftaran diblokir |
| terpakai | `cekin_pada` terisi |
| valid | selain itu |

### Kelompok media sosial

**`postingan`**: FK `pengguna_id`, `acara_id` (UQ, NULL untuk postingan biasa), dan `kategori_id` (topik, opsional). Saat acara diterbitkan, satu postingan acara dibuat otomatis supaya acara muncul di beranda dan bisa disukai, dikomentari, dan disimpan (spesifikasi 5.3).

**`komentar`**: FK `postingan_id`, `pengguna_id`, dan `induk_id → komentar` (relasi ke tabel sendiri, untuk balasan).

**`suka_postingan`, `suka_komentar`, `simpanan`, `mengikuti`, `blokir`**: tabel penghubung banyak-ke-banyak. Kunci primernya gabungan dua FK, sehingga satu akun tidak bisa menyukai postingan yang sama dua kali. `mengikuti` dan `blokir` punya dua FK ke tabel yang sama (`pengguna`), ditambah CHECK supaya tidak bisa mengikuti atau memblokir diri sendiri.

### Kelompok moderasi

**`laporan`**: FK `pelapor_id → pengguna`, `postingan_id → postingan`. Status `baru`, `ditindak` (postingan disembunyikan), atau `ditutup`.

**`log_moderasi`**: catatan setiap tindakan admin, dengan alasan wajib. FK `admin_id → pengguna`. Sasaran tindakan ditunjuk oleh **tepat satu** dari tiga kolom `sasaran_pengguna_id`, `sasaran_pengajuan_id`, atau `sasaran_laporan_id` (dijaga CHECK `ck_log_satu_sasaran`). Cara ini dipilih supaya setiap sasaran tetap punya kunci asing sungguhan, bukan kolom "tipe + id" yang tidak bisa dicek database.

## 4. Daftar kunci asing

| Tabel.kolom | Merujuk ke | Jika induk dihapus |
|---|---|---|
| sesi.pengguna_id | pengguna.id | CASCADE |
| pengajuan_verifikasi.pengguna_id | pengguna.id | RESTRICT |
| pengajuan_verifikasi.peninjau_id | pengguna.id | RESTRICT |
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
| tiket.cekin_oleh | pengguna.id | RESTRICT |
| postingan.pengguna_id | pengguna.id | RESTRICT |
| postingan.acara_id | acara.id | CASCADE |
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
| laporan.postingan_id | postingan.id | RESTRICT |
| log_moderasi.admin_id | pengguna.id | RESTRICT |
| log_moderasi.sasaran_pengguna_id | pengguna.id | RESTRICT |
| log_moderasi.sasaran_pengajuan_id | pengajuan_verifikasi.id | RESTRICT |
| log_moderasi.sasaran_laporan_id | laporan.id | RESTRICT |

Alasannya:

- **CASCADE** hanya dipakai untuk data "anak" yang tidak berarti tanpa induknya, misalnya pertanyaan milik jenis pendaftaran atau suka milik postingan.
- **RESTRICT** (bawaan) dipakai untuk akun, pendaftaran, dan catatan admin. Akun tidak pernah dihapus, hanya dinonaktifkan. Acara yang sudah punya pendaftar atau laporan tidak dihapus, hanya diisi `dihapus_pada` (disembunyikan), supaya bukti bayar dan riwayat tetap ada (spesifikasi 9.1–9.3).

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
| sisa kuota | bergantung pada jumlah pendaftaran | `kuota - COUNT(pendaftaran aktif)` |
| status tiket | bergantung pada `cekin_pada`, status pendaftaran, dan pembatalan acara | dihitung saat dibaca (lihat tabel `tiket` di atas) |
| jumlah suka, komentar, pengikut | bergantung pada isi tabel lain | `COUNT(*)` |
| nama kategori di postingan acara | sudah ada di `acara.kategori_id` | join ke `kategori` |
| peran sebagai tabel terpisah | satu akun satu peran, nilainya tetap | ENUM di `pengguna.peran` |

`pendaftaran.harga_saat_daftar` sengaja disimpan karena itu harga **pada waktu transaksi**, fakta yang tidak bisa dihitung ulang dari harga sekarang.

## 6. Aturan yang dijaga server (bukan oleh SQL)

Beberapa aturan tidak bisa dijamin oleh constraint, jadi dijaga oleh kode di `server/`:

- Kuota: baris `jenis_pendaftaran` dikunci (`SELECT ... FOR UPDATE`) di dalam transaksi sebelum menghitung tempat terisi, supaya dua orang tidak bisa mengambil tempat terakhir bersamaan.
- Kedaluwarsa: setiap kali data pendaftaran dibaca, server menjalankan satu `UPDATE` yang mengubah `menunggu_bayar` yang lewat batas (atau pendaftarannya sudah ditutup) dan `menunggu_approval` gratis yang acaranya sudah mulai menjadi `kedaluwarsa`. Tidak perlu penjadwal.
- Cek-in: satu `UPDATE tiket ... WHERE kode = ? AND cekin_pada IS NULL AND ...`. Kalau tepat satu baris berubah, tiket sah. Kalau tidak, server membaca tiketnya untuk menentukan "sudah dipakai", "hangus", atau "tidak dikenal".
- Hak akses: hanya Penyelenggara yang membuat acara; hanya pemilik acara yang menyetujui dan cek-in; admin tidak mendaftar acara; admin tidak mengurus dirinya sendiri; edit acara dikunci 48 jam sebelum mulai.
- Setiap tindakan admin dan baris `log_moderasi`-nya disimpan dalam satu transaksi.

## 7. Contoh query untuk demo

```sql
-- Sisa kuota setiap jenis pendaftaran
SELECT a.judul, j.nama, j.kuota,
       j.kuota - COUNT(p.id) AS sisa
FROM jenis_pendaftaran j
JOIN acara a ON a.id = j.acara_id
LEFT JOIN pendaftaran p ON p.jenis_pendaftaran_id = j.id
     AND p.status IN ('menunggu_bayar','menunggu_approval','disetujui')
GROUP BY j.id;

-- Acara lengkap dengan kota dan provinsinya (contoh join 3NF)
SELECT a.judul, k.nama AS kota, pr.nama AS provinsi
FROM acara a JOIN kota k ON k.id = a.kota_id JOIN provinsi pr ON pr.id = k.provinsi_id;

-- Status tiket yang dihitung
SELECT t.kode, pd.nama_tampil,
  CASE WHEN a.dibatalkan_pada IS NOT NULL OR pd.status = 'diblokir' THEN 'hangus'
       WHEN t.cekin_pada IS NOT NULL THEN 'terpakai' ELSE 'valid' END AS status_tiket
FROM tiket t
JOIN pendaftaran pd ON pd.id = t.pendaftaran_id
JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id
JOIN acara a ON a.id = j.acara_id;

-- Riwayat tindakan admin
SELECT g.dibuat_pada, ad.username AS admin, g.tindakan, g.alasan
FROM log_moderasi g JOIN pengguna ad ON ad.id = g.admin_id
ORDER BY g.dibuat_pada DESC;
```

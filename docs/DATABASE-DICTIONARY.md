# Kamus Database EventArt

## Nama database dan koneksi

- **Database MariaDB:** `eventart`.
- **Akun koneksi Node.js:** `eventart_app`.
- **phpMyAdmin:** panel pengelola MariaDB, bukan database.
- **File schema:** `database/schema.sql`.
- **Tabel session:** dibuat otomatis oleh package `express-mysql-session` saat aplikasi berjalan; bukan tabel bisnis EventArt.

Schema memiliki 21 tabel bisnis. Banyaknya tabel bukan ukuran kualitas database. Yang penting adalah apakah setiap entitas dan relasi disimpan pada tempat yang tepat.

## Daftar tabel

| No. | Tabel | Fungsi | Hubungan utama |
|---:|---|---|---|
| 1 | `pengguna` | Akun, nama, username, email, hash password, bio, status aktif | Induk data akun |
| 2 | `peran` | Daftar peran: pengguna, penyelenggara, admin, super admin | Dipakai tabel penghubung peran |
| 3 | `pengguna_peran` | Menghubungkan akun dengan peran yang dimilikinya | Penghubung `pengguna` dan `peran` |
| 4 | `verifikasi_penyelenggara` | Pengajuan bukti dan keputusan verifikasi | Dibuat pengguna, ditinjau admin |
| 5 | `kategori_acara` | Daftar kategori acara | Dipakai oleh `acara` |
| 6 | `acara` | Judul, deskripsi, waktu, lokasi, pemilik, status pembatalan | Milik pengguna dan kategori |
| 7 | `jenis_pendaftaran` | Pilihan pendaftaran pada sebuah acara, harga, kuota, QRIS | Milik satu acara |
| 8 | `pertanyaan_pendaftaran` | Pertanyaan tambahan di formulir jenis pendaftaran | Milik jenis pendaftaran |
| 9 | `opsi_pertanyaan` | Pilihan jawaban untuk pertanyaan pilihan | Milik pertanyaan |
| 10 | `pendaftaran` | Catatan peserta yang mendaftar dan statusnya | Menghubungkan pengguna dengan jenis pendaftaran |
| 11 | `jawaban_pendaftaran` | Jawaban teks/angka atau induk jawaban pilihan | Milik pendaftaran dan pertanyaan |
| 12 | `jawaban_opsi` | Opsi yang dipilih peserta pada pertanyaan pilihan | Penghubung jawaban dan opsi |
| 13 | `bukti_pembayaran` | Path file bukti pembayaran dan waktu unggah | Maksimal satu bukti untuk satu pendaftaran |
| 14 | `tiket` | Kode tiket, waktu check-in, dan akun petugas check-in | Satu tiket untuk satu pendaftaran disetujui |
| 15 | `postingan` | Isi postingan komunitas dan tautan opsional ke acara | Milik pengguna |
| 16 | `media_postingan` | Path file foto/video yang terkait postingan | Milik postingan |
| 17 | `komentar` | Komentar pengguna pada postingan | Milik pengguna dan postingan |
| 18 | `suka_postingan` | Catatan akun yang menyukai postingan | Penghubung pengguna dan postingan |
| 19 | `simpan_postingan` | Catatan akun yang menyimpan postingan | Penghubung pengguna dan postingan |
| 20 | `laporan` | Laporan terhadap satu postingan, akun, atau acara | Dibuat pengguna; tepat satu target |
| 21 | `log_moderasi` | Riwayat tindakan admin, target, alasan, dan waktu | Dibuat admin |

## Kenapa tabel penghubung dibutuhkan?

Contoh: satu pengguna bisa memiliki role Pengguna dan Penyelenggara sekaligus. Jika daftar role ditulis sebagai teks `"pengguna,penyelenggara"` di satu kolom, database sulit memvalidasi tiap role dan mencari akun berdasarkan role. Maka daftar peran disimpan di `peran`, sedangkan hubungan setiap akun dengan role disimpan per baris di `pengguna_peran`.

Prinsip serupa berlaku untuk:
- banyak opsi untuk satu pertanyaan;
- banyak opsi yang dipilih satu peserta;
- banyak akun yang menyukai postingan;
- banyak akun yang menyimpan postingan;
- banyak media atau komentar pada satu postingan.

Menggabungkan semua itu ke satu kolom atau satu tabel besar akan membuat nilai berulang, kolom berisi daftar, atau data sulit diperbarui dengan konsisten.

## Penerapan normalisasi

### 1NF — First Normal Form

Setiap sel menyimpan satu nilai untuk satu atribut. Daftar opsi, pilihan peserta, media postingan, suka, dan simpan disimpan sebagai baris terpisah. Tidak ada kolom yang menyimpan daftar ID dipisahkan koma.

### 2NF — Second Normal Form

Pada tabel dengan primary key gabungan, setiap atribut non-key harus bergantung pada seluruh kombinasi kunci:
- `pengguna_peran` memiliki pasangan `user_id` + `role_id`.
- `suka_postingan` memiliki pasangan `postingan_id` + `user_id`.
- `simpan_postingan` memiliki pasangan `postingan_id` + `user_id`.
- `jawaban_opsi` memiliki pasangan `jawaban_id` + `opsi_id`.

Tabel-tabel tersebut tidak menyimpan atribut yang hanya bergantung pada sebagian kunci gabungan.

### 3NF — Third Normal Form

Atribut non-key disimpan pada entitas yang menjelaskannya:
- Nama role berada di `peran`, bukan disalin ke setiap pengguna.
- Nama kategori berada di `kategori_acara`, bukan disalin ke setiap acara.
- Data acara berada di `acara`, bukan diulang pada setiap pendaftaran.
- Data pertanyaan berada di `pertanyaan_pendaftaran`, sedangkan teks opsinya di `opsi_pertanyaan`.

Dengan begitu perubahan nama kategori atau role dilakukan pada satu tempat, bukan memperbarui banyak baris transaksi.

## Dua nilai yang sengaja disimpan sebagai snapshot/hasil hitung

- `pendaftaran.harga_saat_daftar` adalah snapshot harga saat peserta mendaftar. Ini disengaja agar riwayat harga tidak berubah ketika penyelenggara mengubah harga jenis pendaftaran di kemudian hari.
- `pendaftaran.penanda_aktif` adalah generated column dari status. MariaDB menghitungnya untuk mencegah satu akun membuat dua pendaftaran aktif pada jenis yang sama.

Status tiket tidak disimpan sebagai kolom kedua. Statusnya ditentukan dari tiga hal: acara dibatalkan, status pendaftaran, dan apakah `tiket.cekin_pada` sudah terisi. Status bukti pembayaran mengikuti status pendaftaran sehingga tidak ada dua status yang bisa saling bertentangan.

## Relasi inti

```mermaid
erDiagram
  pengguna ||--o{ pengguna_peran : memiliki
  peran ||--o{ pengguna_peran : diberikan
  pengguna ||--o{ acara : membuat
  kategori_acara ||--o{ acara : mengelompokkan
  acara ||--o{ jenis_pendaftaran : memiliki
  jenis_pendaftaran ||--o{ pertanyaan_pendaftaran : menanyakan
  pertanyaan_pendaftaran ||--o{ opsi_pertanyaan : menyediakan
  jenis_pendaftaran ||--o{ pendaftaran : menerima
  pengguna ||--o{ pendaftaran : mendaftar
  pendaftaran ||--o{ jawaban_pendaftaran : dijawab
  jawaban_pendaftaran ||--o{ jawaban_opsi : memilih
  opsi_pertanyaan ||--o{ jawaban_opsi : dipilih
  pendaftaran ||--o| bukti_pembayaran : memiliki
  pendaftaran ||--o| tiket : menghasilkan
  pengguna ||--o{ postingan : menulis
  acara o|--o{ postingan : ditautkan
  postingan ||--o{ media_postingan : memiliki
  postingan ||--o{ komentar : menerima
  pengguna ||--o{ komentar : menulis
  pengguna ||--o{ suka_postingan : memberi
  postingan ||--o{ suka_postingan : disukai
  pengguna ||--o{ simpan_postingan : menyimpan
  postingan ||--o{ simpan_postingan : disimpan
```

Tabel `laporan` memiliki tiga kolom target yang boleh kosong, tetapi constraint memastikan hanya satu target yang diisi. Tabel `log_moderasi` menyimpan jenis target dan ID target karena catatan moderasi bisa merujuk pada beberapa jenis entitas.

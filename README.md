<p align="center"><img src="docs/brand/logo-256.png" alt="Logo EventArt" width="96"></p>

<h1 align="center">EventArt</h1>

<p align="center">Temukan acara kreatif, daftar, lalu datang membawa tiket QR.<br><a href="https://eventart.my.id"><strong>eventart.my.id</strong></a></p>

![Halaman Acara: spanduk acara terdekat, saringan kategori, dan kartu acara](docs/tangkapan-layar/acara.png)

EventArt adalah aplikasi web untuk acara kreatif di Indonesia: musik, seni, pop culture, komunitas, dan pasar kreatif. Dibuat untuk tugas mata kuliah Sistem Basis Data, Universitas Lampung.

**Masalah yang diselesaikan:** promosi acara, formulir lomba, bukti bayar, dan daftar hadir biasanya tersebar di media sosial, Google Form, dan catatan manual. Keaslian penyelenggaranya pun sulit dipastikan. EventArt menyatukan semuanya, dan penyelenggara harus diverifikasi admin dulu.

## Alur utama

```mermaid
flowchart LR
  A[Temukan acara] --> B[Isi formulir]
  B --> C[Bayar QRIS dan<br>unggah bukti]
  C --> D[Penyelenggara<br>memeriksa]
  D -->|disetujui| E[Tiket QR terbit]
  D -->|ditolak| F[Alasan tampil<br>di Tiket saya]
  E --> G[Cek-in di lokasi]
```

Pendaftaran gratis melewati langkah bayar. Uangnya langsung ke penyelenggara, tidak lewat EventArt.

| Halaman acara | Tiket saya |
|---|---|
| ![Halaman satu acara dengan pilihan tiket, lomba, dan stan](docs/tangkapan-layar/detail.png) | ![Daftar tiket dengan QR dan statusnya](docs/tangkapan-layar/tiket.png) |

Acara dan akun di gambar adalah data contoh.

## Fitur menurut peran

| Peran | Yang bisa dilakukan |
|---|---|
| **Tamu** | Melihat acara, obrolan, dan profil, serta mencari |
| **Pengguna** | Mendaftar acara, mengunggah bukti bayar, menerima tiket QR, menulis di Obrolan, berkomentar, menyukai, menyimpan, mengikuti, memblokir, dan melapor |
| **Penyelenggara** | Semua fitur pengguna, ditambah membuat acara, menyusun formulir, mengatur kuota dan harga, menyetujui pendaftar, dan memindai tiket saat cek-in |
| **Admin** | Meninjau pengajuan penyelenggara, menangani laporan, dan menonaktifkan akun. Setiap tindakan dicatat beserta alasannya |
| **Super Admin** | Semua tugas admin, ditambah mengangkat dan mencabut admin |

Pengguna baru disambut tutorial interaktif yang dipandu maskot, dengan data latihan yang tidak masuk database.

## Teknologi

| Bagian | Yang dipakai |
|---|---|
| Server | Node.js, Express 5 |
| Database | MariaDB: 22 tabel, 3NF, SQL murni tanpa ORM |
| Tampilan | HTML, CSS, dan JavaScript (ES Modules), tanpa framework dan tanpa build |
| Online | Cloudflare Tunnel |

## Dokumen

| Dokumen | Isi |
|---|---|
| [Manual Book (PDF)](docs/Manual_Book_EventArt.pdf) | Panduan memakai EventArt untuk pengguna, penyelenggara, dan admin, lengkap dengan gambar |
| [Spesifikasi produk](docs/EventArt_Spesifikasi.md) | Kebutuhan, hak akses, dan pembagian versi |
| [Desain logika](docs/DESAIN-LOGIKA.md) | Alur dan aturan pendaftaran, tiket, dan moderasi |
| [Penjelasan database](docs/DATABASE.md) | ERD, fungsi tiap tabel, kunci asing, normalisasi, dan contoh query |
| [Skema SQL](database/skema.sql), [data awal](database/seed.sql) | Berkas database |
| [Catatan progres](docs/PROGRES.md) | Yang sudah dan belum dikerjakan |
| [Catatan operasional](docs/OPERASIONAL.md) | Situs online, masuk dengan Google, SEO, dan backup |

## Menjalankan di laptop

Butuh Node.js 22 ke atas dan MariaDB. Perintah di bawah untuk Arch Linux; di sistem lain, pasang keduanya dengan cara sistem itu, lalu mulai dari langkah 2.

### 1. Pasang dan nyalakan MariaDB (sekali saja)

```bash
sudo pacman -S mariadb nodejs npm
sudo mariadb-install-db --user=mysql --basedir=/usr --datadir=/var/lib/mysql   # hanya kalau belum pernah
sudo systemctl enable --now mariadb
```

### 2. Buat database dan akun database

Ganti `SANDI_KUAT` dengan kata sandi milikmu:

```bash
sudo mariadb -e "
CREATE DATABASE eventart CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'eventart'@'localhost' IDENTIFIED BY 'SANDI_KUAT';
GRANT ALL PRIVILEGES ON eventart.* TO 'eventart'@'localhost';"
```

### 3. Atur konfigurasi

```bash
cp .env.example .env
# lalu isi DB_PASSWORD di .env dengan SANDI_KUAT tadi
```

### 4. Pasang paket, buat tabel, buat Super Admin

```bash
npm install
npm run db:siapkan
npm run super-admin -- --nama "Zeon" --username zeon --email email@kamu.com
```

Kata sandi sementara Super Admin hanya dicetak sekali dan wajib diganti saat login pertama.

Kalau ada pengguna lupa sandi: `npm run reset-sandi -- <username atau email>` mencetak kata sandi sementara baru, mencabut semua sesinya, dan memaksa pengguna menggantinya saat login.

Opsional, untuk uji coba: `npm run db:contoh` mengisi 8 akun contoh (kata sandi `contoh123`), 4 acara, dan beberapa postingan. Jangan dipakai di database sungguhan.

### 5. Jalankan

```bash
npm start        # atau: npm run dev (otomatis restart saat file berubah)
```

Buka `http://localhost:3000`. Area admin ada di `http://localhost:3000/admin/`.

Untuk mencoba tutorial maskot kapan saja: `npm run tutorial` (tutorial penyelenggara: `npm run tutorial -- penyelenggara`, tutorial admin: `npm run tutorial -- admin`, setelah masuk dengan akunnya). Server dinyalakan dulu kalau belum jalan.

Setelah mengambil versi baru, jalankan `npm run db:perbarui` untuk menyesuaikan database tanpa menghapus data, lalu nyalakan ulang server.

`npm run db:siapkan` **menghapus semua data**. Kalau database sudah berisi akun, perintah ini menolak berjalan kecuali ditambah `-- --ya`.

## Struktur folder

```text
server/
  index.js          titik masuk Express, file statis, penanganan error
  db.js             pool koneksi MariaDB dan helper transaksi
  auth.js           sesi (cookie + tabel sesi), cek login dan peran
  sandi.js          hash kata sandi (scrypt)
  aturan.js         aturan bisnis: kuota, batas tutup, status tiket, kode tiket
  berkas.js         simpan unggahan (cek isi berkas), publik vs privat
  galat.html        templat halaman error dan halaman situs mati (diisi halaman-galat.js)
  kueri.js          potongan SQL bersama (postingan, acara)
  rute/             akun, postingan, acara, pendaftaran, admin, berkas
database/           skema.sql, seed.sql
scripts/            siapkan-db, perbarui-db, super-admin, reset-sandi, data-contoh, backup, online, tutorial, buat-worker
cloudflare/         worker halaman situs mati (worker.js dibuat otomatis)
public/             frontend (index.html, admin/, src/, styles/, assets/ = ikon.svg + logo.svg)
uploads/            berkas unggahan (dibuat otomatis, tidak masuk git)
```

## Keamanan

- Kata sandi di-hash dengan scrypt; token sesi hanya disimpan sebagai hash.
- Cookie `HttpOnly` dan `SameSite=Lax`; permintaan yang mengubah data wajib JSON dari situs yang sama (perlindungan CSRF).
- Batas login gagal per 15 menit: 10 kali untuk satu akun dari satu IP, dan 100 kali dari satu IP untuk semua akun. Jadi satu orang yang salah ketik tidak mengunci semua orang di Wi-Fi yang sama.
- Batas daftar per IP per jam: 20 akun baru, dan 100 percobaan.
- Jenis unggahan dicek dari isi berkas, bukan dari nama berkas. Bukti bayar, bukti verifikasi, dan berkas jawaban hanya bisa dibuka pemiliknya, penyelenggara acaranya, atau admin (khusus bukti verifikasi). Foto postingan yang disembunyikan admin dipindah ke folder privat, jadi tautan lamanya tidak bisa dibuka lagi.
- Semua query memakai parameter (`?`), bukan penggabungan string.

## Batasan saat ini

- Bukti bayar diperiksa manual oleh penyelenggara; pembayaran otomatis belum ada.
- Verifikasi email dan lupa kata sandi lewat email belum ada.
- Situs dijalankan dari laptop, jadi hanya bisa dibuka selama laptopnya menyala.

## Pembuat

Program Studi Sistem Informasi, Universitas Lampung:

- Muhammad Ibnu Pratama Putra
- Muhammad Naufal Rofiqurrohim

Kode dan dokumentasinya dikerjakan dengan bantuan asisten AI (Claude).

# EventArt

EventArt adalah media sosial untuk menemukan acara kreatif, menerbitkan acara, mendaftar, mendapatkan tiket, dan melakukan check-in.

Repository ini sekarang menggunakan **Node.js + Express + MariaDB**. phpMyAdmin hanya menjadi antarmuka untuk mengelola MariaDB; ia bukan database atau backend aplikasi.

## Stack

- Node.js 22+
- Express 5
- MariaDB + mysql2
- Session login tersimpan di tabel MariaDB
- bcrypt untuk hash kata sandi
- Multer + pemeriksaan signature file untuk unggahan gambar
- QR Code untuk tiket
- HTML, CSS, dan JavaScript tanpa framework frontend/build step

## Jalankan di Arch Linux

Panduan lengkap ada di [docs/DEPLOYMENT-ARCHLINUX.md](docs/DEPLOYMENT-ARCHLINUX.md).

Ringkasnya:

1. Siapkan MariaDB dan buat database/user aplikasi.
2. Import database/schema.sql.
3. Salin .env.example menjadi .env dan isi kredensial database serta SESSION_SECRET.
4. Jalankan npm install.
5. Isi SUPER_ADMIN_PASSWORD pada .env, lalu jalankan npm run bootstrap:admin.
6. Jalankan npm start, lalu buka http://localhost:3000.

~~~bash
cp .env.example .env
openssl rand -base64 48
npm install
npm run bootstrap:admin
npm start
~~~

Super Admin pertama diwajibkan mengganti kata sandi pada login pertama. Tidak ada password default atau akun demo di repository.

## Fitur yang disediakan

- Tamu dapat melihat beranda dan acara.
- Registrasi, login, logout, session cookie HttpOnly, dan pergantian kata sandi.
- Profil sederhana, postingan teks/foto, suka, komentar, dan simpan.
- Pencarian acara dan kategori.
- Pengajuan serta pemeriksaan verifikasi Penyelenggara.
- Pembuatan acara dengan satu jenis pendaftaran melalui antarmuka saat ini; API dan skema mendukung beberapa jenis.
- Pendaftaran gratis atau berbayar; kuota ditahan saat mendaftar.
- QRIS penyelenggara, unggah bukti pembayaran, dan persetujuan manual.
- Tiket QR dan kode teks unik serta check-in satu kali dengan kode.
- Area administrasi terpisah, laporan, penyembunyian postingan, penonaktifan akun, dan log moderasi.
- Penambahan Admin oleh Super Admin.

## Batasan yang masih ada

- QRIS adalah pembayaran manual di luar EventArt. Aplikasi tidak memverifikasi transaksi bank/QRIS atau memproses refund.
- Antarmuka pembuat acara saat ini baru membuat satu jenis pendaftaran sekaligus. API/database bisa menyimpan beberapa jenis.
- Tipe pertanyaan tambahan disimpan oleh skema dan API pembuatan acara, tetapi UI pertanyaan dan jawaban pendaftaran belum tersambung.
- Edit acara, penghapusan/sembunyikan acara oleh pemilik, dan aturan kunci edit 48 jam belum tersedia di antarmuka/API.
- Check-in saat ini memakai kode teks. Pemindaian kamera QR belum diimplementasikan.
- Belum ada verifikasi email, email notifikasi, dan lupa password; ketiganya tercatat sebagai ruang lingkup V1.5 pada spesifikasi produk.
- Follow, blokir antarpengguna, chat, Story, panitia acara, dan versi mobile tidak termasuk implementasi ini.
- Aplikasi dapat dijalankan dari laptop, tetapi laptop harus tetap hidup, terhubung internet, dan tidak sleep agar situs tetap tersedia. Untuk layanan publik yang stabil, gunakan VPS/hosting.

Jangan menyebut aplikasi siap menerima pembayaran asli sebelum menambahkan verifikasi transaksi, kebijakan refund, proses dukungan, HTTPS, backup terjadwal, dan peninjauan keamanan operasional.

## Struktur

~~~text
.
├── database/
│   └── schema.sql
├── docs/
│   ├── DEPLOYMENT-ARCHLINUX.md
│   ├── DESAIN-LOGIKA.md
│   ├── EventArt_Spesifikasi.md
│   └── REFACTOR-AUDIT.md
├── public/
│   ├── admin/
│   │   └── index.html
│   ├── admin.css
│   ├── admin.js
│   ├── app.css
│   └── app.js
├── scripts/
│   └── create-super-admin.js
├── storage/
│   ├── private/        # bukti pembayaran/verifikasi; akses via API
│   └── uploads/        # foto post dan QRIS; dibuat otomatis
├── .env.example
├── .gitignore
├── package.json
└── server.js
~~~

## Pemeriksaan

~~~bash
npm run check
curl http://localhost:3000/api/health
~~~

/api/health harus mengembalikan {"ok":true,"database":"connected"}.

Jangan commit .env, folder storage/, data pengguna, bukti pembayaran, atau backup database.

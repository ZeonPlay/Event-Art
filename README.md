# EventArt

EventArt adalah aplikasi web komunitas untuk menemukan acara kreatif, menerbitkan acara, mendaftar, mendapatkan tiket, dan melakukan check-in.

## Kenali istilahnya dulu

| Nama | Artinya |
|---|---|
| `eventart` | Nama database di MariaDB. Isinya tabel dan data EventArt. |
| `eventart_app` | Nama akun MariaDB khusus yang dipakai Node.js untuk membaca/menulis data. |
| phpMyAdmin | Panel untuk melihat dan mengelola MariaDB. Bukan database dan bukan server website. |
| `database/schema.sql` | File SQL yang membuat database dan 21 tabel bisnis EventArt. |
| `.env` | Konfigurasi yang memberi tahu Node.js cara terhubung ke database. |

Node.js tidak login ke phpMyAdmin. Node.js terhubung langsung ke MariaDB menggunakan `eventart_app`.

## Teknologi

- Node.js 22 atau lebih baru
- Express 5
- MariaDB
- phpMyAdmin (opsional)
- HTML, CSS, dan JavaScript native

## Instalasi di Arch Linux

Ikuti [Panduan instalasi Arch Linux](docs/DEPLOYMENT-ARCHLINUX.md) dari atas ke bawah.

Setelah MariaDB aktif dan akun database siap, perintah utamanya:

```bash
sudo mariadb < database/schema.sql
cp .env.example .env
npm install
npm run check
npm run bootstrap:admin
npm start
```

Perintah import di atas ditujukan untuk database EventArt yang masih kosong. Jangan jalankan jika database sudah berisi tabel dari versi sebelumnya tanpa backup dan rencana migrasi.

Buka website di http://localhost:3000. Cek koneksi backend dan database di http://localhost:3000/api/health.

## Fitur yang terhubung di source code

- Registrasi, login, logout, session MariaDB, hash password, dan ganti password.
- Peran Pengguna, Penyelenggara, Admin, dan Super Admin.
- Pengajuan dan pemeriksaan verifikasi Penyelenggara.
- Pembuatan acara dan satu jenis pendaftaran dari UI saat ini.
- Pertanyaan pendaftaran berupa teks, angka, pilihan satu, dan pilihan beberapa.
- Pendaftaran gratis/berbayar, kuota, QRIS manual, bukti pembayaran, dan persetujuan Penyelenggara.
- Tiket QR/kode teks dan check-in menggunakan kode teks.
- Postingan foto/teks, suka, komentar, simpan, laporan, dan moderasi dasar.

## Batasan yang belum selesai

- UI pembuatan acara baru membuat satu jenis pendaftaran per acara, walaupun database mampu menampung beberapa.
- Jawaban unggah file, unggah poster acara, dan edit acara belum tersedia.
- Check-in masih dengan kode teks; kamera pemindai QR belum dibuat.
- QRIS dibayar di luar EventArt dan bukti diperiksa secara manual. Tidak ada payment gateway atau refund otomatis.
- Admin belum memiliki tindakan khusus untuk setiap laporan acara.
- Verifikasi email, lupa password, email notifikasi, follow, chat, Story, panitia acara, dan aplikasi mobile belum tersedia.
- Source code belum menjalani pengujian end-to-end pada MariaDB dan browser di laptop pemilik. Pemeriksaan sintaks bukan bukti semua alur bekerja.

Jangan menyebut aplikasi siap menerima pembayaran nyata sebelum ada verifikasi transaksi, prosedur refund, HTTPS, backup terjadwal, dan pengujian keamanan.

## Database dan normalisasi

Baca [Kamus Database EventArt](docs/DATABASE-DICTIONARY.md) untuk tujuan setiap tabel, hubungan tabel, dan penjelasan 1NF, 2NF, serta 3NF.

Jumlah 21 tabel bisnis bukan berarti ada 21 fitur yang terlihat sebagai tombol. Sebagian tabel adalah struktur relasi yang diperlukan agar data tidak disimpan berulang atau sebagai daftar teks di satu kolom. Ada juga satu tabel teknis `sessions` yang dibuat otomatis oleh library session.

## Pemeriksaan lokal

```bash
npm run check
curl http://localhost:3000/api/health
```

Jangan commit `.env`, `storage/`, bukti pembayaran, data pribadi, atau backup database.

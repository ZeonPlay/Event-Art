# Catatan migrasi frontend dummy ke Node.js

## Tujuan

Mengganti prototipe yang sebelumnya menyimpan seluruh state di localStorage menjadi aplikasi server-rendered-static frontend + Express API + MariaDB. Browser menjadi client; otorisasi, status, dan data persisten diputuskan oleh server.

## Struktur saat migrasi

- server.js: Express API, session, autentikasi, otorisasi role, upload, aturan acara, pendaftaran, tiket, check-in, dan moderasi.
- database/schema.sql: schema MariaDB dan seed role/kategori.
- public/index.html, public/app.js, public/app.css: UI yang berkomunikasi dengan API.
- scripts/create-super-admin.js: bootstrap akun Super Admin tanpa password default.
- docs/DEPLOYMENT-ARCHLINUX.md: setup MariaDB dan Node.js di Arch Linux.

## Perubahan keamanan

- Password di-hash dengan bcrypt.
- Session disimpan di MariaDB; cookie HttpOnly, SameSite=Lax, dan Secure pada mode production.
- Permintaan mutasi memakai token CSRF.
- Login/register diberi rate limit.
- Upload hanya menerima JPG/PNG/WebP dan memeriksa file signature, bukan hanya ekstensi.
- Role ditetapkan server; tidak ada pilihan role dari browser.
- Query memakai parameter mysql2.
- Aksi moderasi menyertakan alasan dan dicatat.

## Perubahan aturan kuota

Status menunggu_bayar ikut menahan kuota, bersama menunggu_approval dan disetujui. Pendaftaran mengunci baris jenis pendaftaran dalam transaksi dan database memiliki unique key untuk satu pendaftaran aktif per user dan jenis. Ini memperbaiki rancangan demo yang tidak bisa menjamin kuota lintas browser/perangkat.

## Fitur V1 yang belum lengkap

- UI seluruh tipe pertanyaan tambahan pada formulir pendaftaran belum disambungkan.
- QRIS tetap pembayaran manual; aplikasi tidak memverifikasi transaksi.
- UI check-in memakai kode tiket; pemindaian kamera QR belum ditambahkan.
- Verifikasi email, lupa password, email SMTP, follow, blokir, panitia, dan fitur versi berikutnya tidak diaktifkan.
- Pengujian browser end-to-end dan uji beban database belum dijalankan di laptop pemilik.

## Validasi yang masih harus dilakukan lokal

1. npm run check.
2. Import schema MariaDB, jalankan bootstrap Super Admin.
3. npm start dan cek /api/health.
4. Uji daftar, login, verifikasi penyelenggara, terbitkan acara, pendaftaran, bukti bayar, persetujuan, QR, check-in, dan moderasi dengan dua browser/akun berbeda.
5. Uji backup dan restore database serta storage/uploads.

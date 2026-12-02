# Audit Implementasi EventArt

Dokumen ini menggambarkan status source code setelah refactor dasar. Status "terhubung di kode" tidak sama dengan "lulus pengujian". Pengujian end-to-end dengan MariaDB dan browser pada laptop pemilik masih harus dilakukan.

## Terhubung di source code

- Registrasi, login, logout, session, hash password, dan ganti password.
- Role Pengguna, Penyelenggara, Admin, dan Super Admin.
- Pengajuan dan peninjauan verifikasi Penyelenggara.
- Pembuatan acara, kategori, satu jenis pendaftaran dari UI, harga, kuota, QRIS.
- Pertanyaan pendaftaran teks, angka, pilihan satu, dan pilihan beberapa; jawaban peserta disimpan dan dapat dilihat oleh Penyelenggara.
- Pendaftaran, unggah bukti pembayaran manual, persetujuan/penolakan, tiket, dan check-in dengan kode teks.
- Postingan foto/teks, suka, komentar, simpan, laporan, dan moderasi dasar.

## Parsial atau memiliki batasan

- UI hanya membuat satu jenis pendaftaran per acara, meskipun struktur database mendukung lebih dari satu.
- UI unggah satu foto per postingan, meskipun tabel media dapat menyimpan beberapa media.
- QRIS dibayar di luar aplikasi. Penyelenggara memeriksa bukti secara manual.
- Check-in memakai kode; scanner kamera QR belum tersedia.
- Tindakan admin untuk laporan postingan dan akun tersedia; penanganan khusus laporan acara masih terbatas.
- Poster acara belum memiliki alur unggah, walaupun kolom path masih disiapkan.

## Belum tersedia

- Jawaban berupa unggah file.
- Edit acara.
- Verifikasi email, lupa password, dan notifikasi email.
- Payment gateway, verifikasi transaksi otomatis, dan refund otomatis.
- Follow, chat, Story, panitia acara, dan aplikasi mobile.

## Catatan normalisasi database

- Nama tabel diseragamkan menggunakan Bahasa Indonesia.
- `bukti_pembayaran` tidak lagi menyimpan status kedua; status proses pembayaran mengikuti `pendaftaran.status`.
- `tiket` tidak lagi menyimpan status kedua; status tiket dihitung dari status pendaftaran, pembatalan acara, dan waktu check-in.
- Relasi banyak-ke-banyak dan daftar opsi dipisahkan ke tabel penghubung.
- Kamus lengkap dan pembahasan 1NF/2NF/3NF: `DATABASE-DICTIONARY.md`.

## Uji penerimaan yang masih harus dilakukan

1. Import schema baru ke database kosong.
2. Buat Super Admin, login, lalu ganti password awal.
3. Daftarkan akun Pengguna dan verifikasi satu akun menjadi Penyelenggara.
4. Buat acara dengan pertanyaan tambahan.
5. Daftar sebagai peserta dan isi semua jenis pertanyaan.
6. Periksa jawaban dari akun Penyelenggara.
7. Uji pendaftaran berbayar, unggah bukti, approve/reject, tiket, dan check-in.
8. Uji laporan, moderasi, session setelah restart, dan hak akses file privat.

Perintah `npm run check` hanya memeriksa sintaks JavaScript. Perintah tersebut tidak menguji SQL, koneksi database, tampilan browser, atau keseluruhan alur aplikasi.

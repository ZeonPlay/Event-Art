# EventArt V1 — alur logika aplikasi

Dokumen ini menjelaskan alur yang memang terhubung pada source code saat ini. Kode yang tersedia tetap perlu diuji langsung dengan MariaDB dan browser.

## Sumber data

- Akun dan role: `pengguna`, `peran`, `pengguna_peran`.
- Verifikasi penyelenggara: `verifikasi_penyelenggara`.
- Kategori dan acara: `kategori_acara`, `acara`.
- Jenis pendaftaran dan formulir: `jenis_pendaftaran`, `pertanyaan_pendaftaran`, `opsi_pertanyaan`.
- Pendaftaran dan jawaban peserta: `pendaftaran`, `jawaban_pendaftaran`, `jawaban_opsi`.
- Bukti pembayaran dan tiket: `bukti_pembayaran`, `tiket`.
- Media sosial: `postingan`, `media_postingan`, `komentar`, `suka_postingan`, `simpan_postingan`.
- Moderasi: `laporan`, `log_moderasi`.

Library session membuat tabel teknis `sessions` secara otomatis. Tabel tersebut tidak dibuat oleh `database/schema.sql`.

## Akun dan otorisasi

Semua akun baru mendapatkan role Pengguna. Role Penyelenggara diberikan setelah pengajuan diverifikasi Admin. Role Admin hanya dapat ditambahkan Super Admin. Browser tidak dapat memilih role sendiri.

Password disimpan sebagai hash bcrypt. Session disimpan di MariaDB melalui express-mysql-session. Cookie menggunakan HttpOnly dan SameSite=Lax; atribut Secure aktif pada mode production. Semua permintaan mutasi memakai token CSRF.

## Terbitkan acara

1. Akun harus memiliki role Penyelenggara.
2. Server memvalidasi kategori, waktu, lokasi, jenis pendaftaran, harga, kuota, dan pertanyaan.
3. Acara, jenis pendaftaran, pertanyaan, dan opsi jawaban disimpan dalam satu transaksi.
4. Server membuat satu postingan acara pada feed.
5. UI saat ini membuat satu jenis pendaftaran per acara, meskipun database/API mendukung beberapa.

Acara tanpa baris pada `jenis_pendaftaran` berarti bebas datang.

## Pertanyaan formulir

Jenis pertanyaan yang saat ini didukung adalah teks, angka, pilihan satu, dan pilihan beberapa.

1. Penyelenggara membuat pertanyaan dan opsi saat membuat acara.
2. Peserta membuka formulir pendaftaran dan menjawab pertanyaan yang tersedia.
3. Server memvalidasi bahwa setiap pertanyaan benar-benar milik jenis pendaftaran yang dipilih.
4. Jawaban teks/angka disimpan di `jawaban_pendaftaran`.
5. Jawaban pilihan disimpan di `jawaban_pendaftaran` dan opsi yang dipilih dicatat per baris di `jawaban_opsi`.
6. Penyelenggara dapat membaca jawaban pada daftar pendaftar.

Jawaban berupa unggah file belum diimplementasikan. Tipe itu sengaja tidak ditawarkan di UI agar pengguna tidak mengisi formulir yang belum dapat diproses.

## Daftar dan kuota

1. Server memulai transaksi dan mengunci baris jenis pendaftaran.
2. Pendaftaran berbayar yang melewati batas bayar diubah menjadi kedaluwarsa.
3. Server memeriksa pembatalan acara, penutupan, batas waktu, status blokir, pendaftaran aktif yang sudah ada, dan kuota.
4. Server menyimpan pendaftaran dan jawaban dalam transaksi yang sama.
5. Status berbayar adalah `menunggu_bayar`; status gratis adalah `menunggu_approval`.
6. Generated column `penanda_aktif` dan unique key menjaga agar satu akun tidak punya dua pendaftaran aktif pada jenis yang sama.

Kuota dihitung dari pendaftaran berstatus menunggu bayar, menunggu persetujuan, atau disetujui. Pendaftaran yang ditolak, kedaluwarsa, dibatalkan, atau diblokir tidak lagi menahan kuota.

## Pembayaran dan persetujuan

Peserta membayar langsung kepada Penyelenggara menggunakan QRIS yang ditampilkan. EventArt tidak mengirim atau memverifikasi transaksi secara otomatis.

Peserta mengunggah satu bukti pembayaran. File disimpan pada folder private; database menyimpan path-nya. Status proses pembayaran mengikuti `pendaftaran.status`, sehingga tabel bukti tidak mempunyai status terpisah.

Penyelenggara memeriksa bukti di luar EventArt. Jika disetujui, status pendaftaran menjadi `disetujui` dan server membuat tiket. Jika ditolak, alasan penolakan disimpan pada pendaftaran.

## Tiket dan check-in

Satu pendaftaran yang disetujui menghasilkan satu tiket dengan kode unik.

Status tiket tidak disimpan sebagai kolom kedua:
- `hangus` jika acara dibatalkan atau status pendaftaran bukan disetujui;
- `terpakai` jika `cekin_pada` sudah terisi;
- `valid` jika pendaftaran disetujui, acara tidak dibatalkan, dan belum check-in.

Check-in saat ini dilakukan dengan memasukkan kode teks. Server mengubah `cekin_pada` dan `cekin_oleh` hanya jika tiket masih memenuhi syarat, sehingga dua permintaan check-in bersamaan tidak dapat menggunakan tiket yang sama dua kali.

## Moderasi

Laporan dapat diarahkan ke satu postingan, akun, atau acara. Constraint database memastikan satu laporan hanya memiliki satu target.

Tindakan moderasi yang tersedia meliputi menyembunyikan postingan, menonaktifkan akun, menutup laporan, meninjau verifikasi, dan memblokir pendaftaran. Tindakan yang dicatat admin menyimpan aktor, tindakan, target, alasan, dan waktu.

## Batas implementasi

- UI membuat satu jenis pendaftaran per acara.
- Jawaban unggah file belum tersedia.
- QRIS tetap manual, tanpa payment gateway dan refund otomatis.
- Check-in menggunakan kode teks, belum menggunakan kamera.
- Edit acara, poster upload, verifikasi email, lupa password, email notifikasi, follow, chat, Story, dan panitia belum tersedia.
- Pengujian end-to-end, pengujian beban, serta pengujian pemulihan backup belum dilakukan.

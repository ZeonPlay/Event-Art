# EventArt: Spesifikasi Produk

Versi dokumen: 17 Desember 2026. Proyek tugas mata kuliah Sistem Basis Data.

## 0. Cara membaca

Versi 1 sudah berjalan dengan Node.js dan MariaDB (lihat [README](../README.md)). Databasenya dijelaskan di [DATABASE.md](DATABASE.md).

Tanda di belakang aturan menunjukkan asalnya:

- **[S]** Sepakat: disetujui dalam diskusi.
- **[D]** Dari dokumen rancangan awal.
- **[U]** Usulan asisten AI (Claude) saat menyusun spesifikasi, ditambah statusnya sekarang: sudah atau belum dibuat.

## 1. Apa itu EventArt

EventArt adalah media sosial untuk acara: orang menemukan, membuat, dan mendaftar acara di satu aplikasi. [S]

- Masalah: promosi di media sosial, daftar lomba lewat Google Form terpisah, cek peserta manual, keaslian penyelenggara tidak jelas. [D]
- Inspirasi: acara seperti Comifuro. Di daerah pemilik ide, acara umumnya di mall dan pengunjung bebas masuk. [S]
- Jenis acara: seni, budaya, wibu, konser, pameran, dan lainnya. Lomba tidak hanya cosplay. [S]
- Cakupan: kampus dan umum [D], cita-citanya seluruh Indonesia [S].
- Harus nyaman dipakai: isian dan tombol sesedikit mungkin. [S]

## 2. Istilah

| Istilah | Arti |
|---|---|
| Tamu | Orang yang membuka aplikasi tanpa login |
| Pengguna | Akun biasa |
| Penyelenggara | Pengguna yang sudah diverifikasi (bertanda centang). Akunnya sama |
| Admin | Pengelola EventArt yang ditambahkan Super Admin |
| Super Admin | Zeon, developer |
| Pengunjung | Orang yang datang melihat-lihat ke acara |
| Peserta | Orang yang mendaftar pada acara |
| Tenant | Penjual yang mendaftar stan, termasuk circle/kreator |
| Stan | Tempat atau meja untuk berjualan |
| Panitia | Akun yang diundang membantu satu acara (Versi 1.5) |
| Jenis pendaftaran | Pilihan daftar dalam satu acara, misalnya Lomba Menggambar |
| Tiket | Bukti pendaftaran disetujui, berupa QR dan kode teks |

## 3. Pembagian versi [S]

Versi 1 harus membuktikan satu alur: lihat acara, daftar lomba, bayar, disetujui, dapat tiket, cek-in.

**Versi 1**

1. Akun dan profil sederhana.
2. Mode tamu: boleh melihat beranda, pencarian, dan halaman acara; aksi lain wajib login.
3. Verifikasi Penyelenggara oleh admin.
4. Buat acara dengan formulir yang bisa diatur.
5. Pengunjung bebas datang atau lewat pendaftaran.
6. Daftar lomba perorangan dan stan.
7. Kuota opsional.
8. Bayar lewat QRIS penyelenggara, unggah bukti, setujui atau tolak.
9. Tiket dan cek-in scan QR, ketik kode sebagai cadangan.
10. Posting foto dan teks, beranda, cari acara.
11. Suka, komentar, dan simpan.
12. Lapor; admin bisa menyembunyikan postingan dan menonaktifkan akun.
13. Area admin terpisah dari aplikasi pengguna.

**Versi 1.5**

1. Follow, bagikan, blokir antarpengguna, dan tandai acara di postingan. Sudah dibuat lebih awal, bersama Versi 1.
2. Panitia (cek-in).
3. Batas waktu persetujuan, peringatan otomatis, pembekuan akun.
4. Batas unggah bukti 1 jam, peserta membatalkan pendaftaran, admin hard tolak pendaftaran (lihat bagian 7).
5. Email SMTP.
6. Dua bahasa (Indonesia, Inggris), unduh daftar peserta, verifikasi email, lupa password.

Sebelum dipakai orang luar sebaiknya sudah ada verifikasi email dan lupa password.

**Versi 2 dan setelahnya**

Story 24 jam, chat, lomba tim (satu orang mendaftarkan satu tim), tugas Panitia selain cek-in, tuan rumah bersama, denah stan, tiket masuk berulang, video.

**Tidak dibuat di Versi 1:** aplikasi mobile [D], satu akun dikelola banyak orang [D], penilaian juri [U, belum dibuat].

## 4. Akun dan hak akses

| Aksi | Pengguna | Penyelenggara | Admin | Super Admin |
|---|---|---|---|---|
| Posting foto/teks | Ya | Ya | Ya [S] | Ya [S] |
| Daftar acara | Ya | Ya | Tidak [D] | Ya [S] |
| Buat acara dan postingan acara | Tidak | Ya | Tidak [S] | Tidak [S] |
| Setujui pendaftar | Tidak | Acara sendiri | Lihat 7 | Lihat 7 |
| Cek-in | Tidak | Acara sendiri | Tidak | Tidak |
| Verifikasi Penyelenggara | Tidak | Tidak | Ya | Ya |
| Hapus postingan permanen (bukan postingan acara) | Milik sendiri | Milik sendiri | Semua, dengan alasan | Semua, dengan alasan |
| Sembunyikan postingan, nonaktifkan akun | Tidak | Tidak | Ya | Ya |
| Tambah admin | Tidak | Tidak | Tidak | Ya |

1. Semua akun baru adalah Pengguna. [D]
2. Verifikasi: kirim gambar bukti dan deskripsi atau link media sosial; minimal terlihat sedang berkegiatan terkait. [D]
3. Admin menyetujui, menolak (boleh ajukan lagi), atau hard tolak (tidak boleh lagi). [D]
4. Super Admin menjadikan akun pengguna biasa yang sudah ada sebagai admin, dan bisa mencabutnya kembali. Penyelenggara tidak bisa dijadikan admin. Akun admin tidak bisa mendaftar acara, jadi admin memakai akun lain untuk ikut acara. [D]
5. Super Admin bisa posting dan ikut acara, tidak bisa membuat acara. [S]
6. Hak admin tidak boleh dipakai untuk urusan diri sendiri; semua tindakan admin wajib disertai alasan dan dicatat dalam log moderasi. [S]
7. Password disimpan sebagai hash; password awal Super Admin wajib diganti saat login pertama. [D]
8. Akun nonaktif tidak bisa melakukan apa pun. [S]

## 5. Media sosial

1. Semua akun boleh posting bebas: hasil cosplay, karya, momen, atau iseng. [S]
2. Hanya Penyelenggara yang boleh membuat acara dan postingan bertombol daftar. [S]
3. Acara yang diterbitkan otomatis punya satu postingan resmi, jadi bisa disukai, dikomentari, dan disimpan. Acara tampil di halaman Acara, sedangkan halaman Obrolan berisi postingan biasa. [S]
4. Versi 1 hanya foto dan teks. [S]
5. Story hilang setelah 24 jam (Versi 2). [S]

## 6. Acara dan pendaftaran

1. Daftar hanya jika acara memintanya, bukan karena gratis atau berbayar. [S]
2. Default acara adalah **bebas datang** (pengunjung tidak mendaftar, tidak mendapat tiket, dan tidak dicatat). Tidak ada pilihan terpisah bernama "wajib daftar". [S]
3. Satu acara punya nol atau lebih jenis pendaftaran, masing-masing dengan formulir, harga, dan kuota sendiri. [U, sudah dibuat]
4. Form jenis pendaftaran hanya mewajibkan nama. Biaya, kuota, dan pertanyaan tambahan muncul lewat tombol "Tambah Biaya Pendaftaran", "Batasi Kuota", dan "Tambah Pertanyaan". [S]
5. Tanpa biaya berarti gratis. Biaya bisa dihapus lagi sebelum acara diterbitkan. [S]
6. Kuota opsional; kosong berarti tanpa batas. [S]
7. Lomba mencatat nama tampil dan jawaban pertanyaan. [S]
8. Tipe jawaban: teks, angka, pilihan, checkbox, unggah file; wajib atau opsional. [D]
9. Tipe "pilihan" hanya boleh memilih satu. [U, sudah dibuat]
10. Satu akun tidak boleh mendaftarkan lebih dari satu nama pada lomba yang sama. [S]
11. Lomba tim belum didukung. [S]

## 7. Alur pendaftaran

**Berbayar** (lomba dan stan) [S]

1. Tekan Daftar, isi formulir. Tempat langsung ditahan.
2. Tampilkan QRIS untuk pembayaran di luar sistem EventArt.
3. Peserta mengunggah bukti pembayaran.
4. Penyelenggara memastikan pembayaran benar-benar diterima.
5. Valid: setuju. Tidak valid: ditolak dengan alasan.
6. Jika disetujui, peserta mendapat tiket.

EventArt tidak memverifikasi transaksi QRIS secara otomatis.

**Gratis:** daftar, menunggu persetujuan Penyelenggara, dapat tiket. [D]

Admin menyetujui pendaftar hanya jika Penyelenggara melewati batas waktu (aktif di Versi 1.5). [D]

### Status pendaftaran (Versi 1, sama dengan dummy)

Versi 1 hanya memakai tiga status, sesuai alur yang sudah ada di tampilan dummy. [S]

| Dari | Kejadian | Menjadi |
|---|---|---|
| (baru) | Daftar gratis, atau daftar berbayar bersama bukti bayar | menunggu_approval |
| menunggu_approval | Disetujui Penyelenggara | disetujui (tiket terbit) |
| menunggu_approval | Ditolak Penyelenggara (dengan alasan) | ditolak |

### Aturan

1. Pendaftaran berbayar: isi formulir, bayar lewat QRIS, unggah bukti. Pendaftaran baru tersimpan bersama buktinya, jadi tempat ditahan sejak bukti dikirim. [S]
2. Tempat ditahan oleh status menunggu_approval dan disetujui; dilepas jika ditolak. Jika penuh, pendaftaran ditutup. [S]
3. Pendaftaran berbayar ditutup sebelum hari-H; bawaan 12 jam, bisa diatur Penyelenggara. [S]
4. Pendaftaran gratis ditutup 24 jam sebelum acara mulai. [S]
5. Ditolak boleh daftar ulang selama masih dibuka. [S]
6. Penolakan disertai alasan. [S]

### Dipindah ke Versi 1.5 (belum ada di dummy)

Supaya database Versi 1 hanya berisi yang benar-benar dipakai, aturan berikut ditunda bersama status dan kolomnya:

1. Tempat ditahan sejak menekan Daftar, status `menunggu_bayar`, dan batas unggah bukti 1 jam (lewat itu `kedaluwarsa`).
2. Peserta membatalkan pendaftaran sendiri (status `dibatalkan`).
3. Pendaftaran gratis yang belum disetujui menjadi kedaluwarsa saat acara mulai.
4. Admin "hard tolak" pendaftaran (status `diblokir`, tidak boleh daftar lagi, tiket hangus).

## 8. Tiket dan cek-in

1. Semua pendaftaran disetujui mendapat tiket (QR dan kode), gratis maupun berbayar. [D]
2. Satu pendaftaran satu tiket, sekali cek-in. [S]
3. Cek-in scan QR; ketik kode sebagai cadangan. [S] Versi 1 dilakukan Penyelenggara.
4. Tiket **hangus** jika acara dibatalkan. [S]
5. Hasil scan: sah, sudah dipakai (tampilkan jam), hangus, atau tidak dikenal. [U, sudah dibuat]
6. Kode pendek tanpa karakter mirip (O dan 0). [U, sudah dibuat]
7. Butuh internet; kamera di browser butuh HTTPS. [U, sudah dibuat]

## 9. Perubahan acara, pembatalan, dan refund

1. Acara yang sudah memiliki pendaftar boleh dibatalkan, tetapi tidak boleh dihapus permanen. [S]
2. Acara yang dibatalkan tetap tampil berlabel "Dibatalkan". [S]
3. Penyelenggara boleh menghapus acara yang sudah dibatalkan. [S] Jika sudah ada pendaftar, acara hanya disembunyikan dan datanya disimpan. [U, sudah dibuat]
4. Edit acara dikunci 48 jam sebelum acara mulai. [S]
5. Pendaftar yang sudah ada tidak perlu melakukan apa pun akibat edit; data dan harga mereka tetap. [S]
6. Uang pembayaran langsung masuk ke Penyelenggara. EventArt tidak bisa menahan atau mengembalikannya. [D]
7. Jika acara dibatalkan, Penyelenggara bertanggung jawab mengembalikan uang. Peserta yang tidak menerima refund dapat melaporkan; admin dapat menonaktifkan akun. [S]
8. Bukti pembayaran tetap disimpan. Aturan refund ditampilkan di halaman acara. [U, sudah dibuat]
9. Hasil lomba diumumkan lewat postingan biasa; tidak ada fitur khusus. [U, belum dibuat]

## 10. Aturan Versi 1.5 (belum dibuat)

1. Batas persetujuan berbayar: 24 jam sejak bukti diunggah, atau 6 jam sebelum acara jika mepet. [D] Pakai yang lebih awal. [U, belum dibuat]
2. Lewat batas: admin boleh menyetujui, Penyelenggara mendapat 1 peringatan otomatis. [D]
3. 3 peringatan membekukan akun setelah semua acaranya selesai; admin bisa membuka. [D]
4. Akun menunggu pembekuan atau beku tidak bisa membuat acara; yang beku masih bisa ikut dan posting. [U, belum dibuat]
5. Peringatan dihitung dari nol setelah dibuka; riwayat disimpan. [U, belum dibuat]
6. Panitia diundang per acara, hanya cek-in, tidak bisa cek-in diri sendiri, akses bisa dicabut. [U, belum dibuat]
7. Email dikirim sungguhan lewat SMTP dan dicatat. [D]

## 11. Acuan developer

- Database MariaDB. Gambar disimpan sebagai file; database menyimpan path. [D]
- Palet warna: Mengikuti desain warna palet desain dummy
- Rancangan tabel: ../database/skema.sql (bahasa Indonesia, 3NF), dijelaskan di DATABASE.md. Hanya tabel untuk fitur yang memang ada di website. [S]
- Aturan data: satu pengguna maksimal satu pendaftaran aktif per jenis; sisa kuota dihitung, bukan disimpan; pengecekan kuota memakai transaksi. [U, sudah dibuat]

## 12. Belum diputuskan

1. ~~Teknologi website~~: Node.js (Express) + MariaDB. [S]
2. ~~Postingan lama milik akun nonaktif~~: disembunyikan. [S]
3. ~~Tipe "pilihan" satu atau banyak~~: satu. [S]
4. Admin boleh menolak biasa pada kasus terlambat atau tidak (Versi 1.5).
5. Nilai pasti "6 jam", dihitung dari mulai acara atau jadwal lomba (Versi 1.5).
6. Angka batas posting harian (Versi 1.5).
7. Akun resmi EventArt: belum dibuat. Kontak resmi di Kebijakan privasi menunggu akun ini.
8. Sebelum dibuka untuk umum: pembayaran asli dan refund, kepatuhan UU PDP (UU 27/2022), syarat layanan, hosting, backup, keamanan unggahan, moderator.

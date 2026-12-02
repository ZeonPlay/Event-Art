# EventArt V1 — logika backend

Implementasi backend menggunakan Express dan MariaDB. Database menjadi sumber kebenaran; browser tidak menyimpan status akun, role, postingan, acara, pendaftaran, atau tiket di localStorage.

## Sumber data

- Akun dan role: users, roles, user_roles.
- Verifikasi: verifikasi_penyelenggara.
- Acara dan formulir: events, jenis_pendaftaran, event_fields, event_field_opsi.
- Pendaftaran dan jawaban: pendaftaran, pendaftaran_jawaban, pendaftaran_jawaban_opsi.
- Pembayaran dan tiket: bukti_bayar, tiket.
- Media sosial: postingan, postingan_media, komentar, suka, simpan.
- Moderasi: laporan, log_moderasi.

## Akun dan otorisasi

Semua registrasi baru memperoleh role pengguna. Role tambahan hanya diberikan oleh proses verifikasi admin atau bootstrap Super Admin. Browser tidak dapat memilih role.

Session memakai cookie HttpOnly dan disimpan di MariaDB. Password di-hash memakai bcrypt. Admin wajib menyertakan alasan pada tindakan moderasi; admin tidak boleh meninjau pengajuannya sendiri atau memoderasi kontennya sendiri. Akun nonaktif ditolak pada pemuatan session berikutnya.

## Terbitkan acara

1. User harus memiliki role Penyelenggara.
2. Server memvalidasi kategori, waktu, lokasi, biaya, kuota, dan data jenis pendaftaran.
3. Server menyimpan acara, jenis pendaftaran, serta field pertanyaan dalam satu transaksi.
4. Server membuat satu postingan terkait acara sehingga acara masuk ke feed.

Acara tanpa baris pada jenis_pendaftaran adalah acara bebas datang.

## Daftar acara dan kuota

1. Server memulai transaksi dan mengunci baris jenis pendaftaran.
2. Server mengubah pendaftaran berbayar yang melewati batas pembayaran menjadi kedaluwarsa.
3. Server memeriksa status acara, batas waktu penutupan, status blokir, pendaftaran aktif yang sudah ada, dan kuota.
4. Server menyimpan pendaftaran. Status berbayar adalah menunggu_bayar; status gratis adalah menunggu_approval.
5. Unique key (jenis_id,user_id,penanda_aktif) mencegah akun memiliki dua pendaftaran aktif pada jenis yang sama. Generated column menghitung menunggu_bayar, menunggu_approval, dan disetujui sebagai aktif.
6. Penahanan kuota dilakukan dalam transaksi. Status yang tidak lagi aktif melepaskan tempat.

## Pembayaran dan persetujuan

EventArt tidak mengirim atau memverifikasi transaksi QRIS secara otomatis. Peserta membayar langsung kepada penyelenggara dan mengunggah bukti. Penyelenggara memeriksa bukti di luar sistem, lalu menyetujui atau menolak. Bukti disimpan sebagai file di storage, sedangkan database menyimpan path. Ketika pendaftaran disetujui, server membuat tiket dengan kode unik.

## Check-in

Check-in hanya boleh dilakukan pemilik acara. Server melakukan satu UPDATE bersyarat pada tiket berstatus valid dan pendaftaran berstatus disetujui. Satu baris berubah berarti check-in berhasil. Kode yang sudah digunakan, hangus, atau tidak dikenal menghasilkan status berbeda.

## Moderasi

Setiap tindakan moderasi disimpan bersama actor, tindakan, sasaran, alasan, dan waktu. Tindakan serta log dicatat dalam transaksi yang sama.

## Batas implementasi

Dokumen spesifikasi memisahkan sebagian fitur menjadi V1.5 atau versi selanjutnya. Fitur yang belum aktif di V1 antara lain verifikasi email, lupa password, email SMTP, panitia acara, follow/blokir, chat, Story, kamera QR, dan pembayaran otomatis. Skema menyiapkan tabel jawaban pertanyaan, tetapi seluruh tipe pertanyaan belum disambungkan ke alur UI pendaftaran.

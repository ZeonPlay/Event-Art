# EventArt V1: desain logika

Tanda: [S] sepakat di spesifikasi, [D] dari dokumen lama, [U] usulan yang BELUM disetujui.

## 1. Relasi

Diagram relasi lengkap, daftar kunci asing, dan penjelasan normalisasi ada di [DATABASE.md](DATABASE.md). Skema: [database/skema.sql](../database/skema.sql).

## 2. Alur dan aturan

### Terbitkan acara (satu transaksi)
1. Hanya penyelenggara aktif. [S]
2. Simpan acara, jenis_pendaftaran, pertanyaan, dan opsi_pertanyaan.
3. Buat satu postingan dengan acara_id, supaya acara muncul di beranda dan bisa disukai/disimpan. [S]

### Daftar (satu transaksi)
1. Kunci baris jenis_pendaftaran (`SELECT ... FOR UPDATE`).
2. Tolak jika: acara batal, jenis ditutup, lewat batas tutup, atau pengguna masih punya pendaftaran aktif di jenis itu.
3. Hitung pendaftaran menunggu_approval dan disetujui. Jika sudah sama dengan kuota, tolak. [S]
4. Berbayar: bukti bayar wajib ikut dikirim. Simpan pendaftaran dengan status menunggu_approval. [S]

### Status
| Dari | Kejadian | Menjadi |
|---|---|---|
| (baru) | daftar (berbayar: bersama bukti) | menunggu_approval |
| menunggu_approval | disetujui pemilik acara | disetujui, tiket dibuat |
| menunggu_approval | ditolak (dengan alasan) | ditolak |

Pendaftaran gratis ditutup 24 jam sebelum acara mulai; berbayar sesuai pengaturan (bawaan 12 jam). [S]

### Cek-in
1. Hanya pemilik acara. [S]
2. `UPDATE tiket SET cekin_pada=... WHERE kode=? AND cekin_pada IS NULL` (status tiket dihitung, tidak disimpan), dibatasi ke acara tersebut. Satu baris berubah = sah.
3. Nol baris: baca tiketnya untuk menentukan "sudah dipakai", "hangus", atau "tidak dikenal". [U]

### Batalkan acara
Isi dibatalkan_pada dan jadikan tiket acara itu hangus. Postingannya tetap tampil berlabel Dibatalkan. [S]

Setelah dibatalkan, penyelenggara boleh menghapus acara [S]. Jika sudah ada pendaftar, cukup isi dihapus_pada (disembunyikan) [U], karena spesifikasi melarang hapus permanen. [S]

### Aturan lain
1. Edit acara dikunci 48 jam sebelum mulai. [S]
2. Akun nonaktif tidak bisa melakukan apa pun. [S]
3. Admin biasa boleh posting foto atau tulisan, tidak boleh membuat acara. [S]
4. Suka, simpan, dan komentar masuk Versi 1. [S]

### Moderasi
Setiap tindakan admin dan baris log_moderasi disimpan dalam satu transaksi; alasan wajib. [S] Admin tidak boleh meninjau urusannya sendiri. [S]

## 3. Aturan yang harus dijaga server (tidak dijamin SQL)
Kuota, hak peran, kepemilikan acara, perpindahan status, batas waktu, blokir daftar ulang, dan larangan admin mengurus diri sendiri.

## 4. Keputusan (2 Desember 2026)

Semua usulan [U] di dokumen ini dan di spesifikasi dipakai apa adanya. Keputusan yang sebelumnya terbuka:

| No | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Isian "pilihan" boleh lebih dari satu? | Tidak, satu pilihan (untuk ya/tidak pakai checkbox) |
| 2 | Follow, bagikan, blokir, dan suka komentar masuk Versi 1? | Ya |
| 3 | Postingan dari akun nonaktif tetap tampil? | Disembunyikan (termasuk komentarnya) |
| 4 | Akun "EventArt Official"? | Belum dibuat |

Tambahan teknis: satu akun satu peran (kolom `pengguna.peran`); pendaftaran berbayar wajib punya gambar QRIS dari penyelenggara; status tiket hangus/terpakai dihitung dari data lain.

Patokan database (keputusan 2 Desember 2026): hanya fitur yang ada di tampilan dummy, ditambah login. Karena itu batas bayar 1 jam, kedaluwarsa, peserta membatalkan, dan admin hard tolak pendaftaran dipindah ke Versi 1.5 (lihat spesifikasi bagian 7), beserta status dan kolomnya.

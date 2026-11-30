# EventArt V1: desain logika

Tanda: [S] sepakat di spesifikasi, [D] dari dokumen lama, [U] usulan yang BELUM disetujui.

## 1. Relasi

```mermaid
erDiagram
  users ||--o{ user_roles : punya
  roles ||--o{ user_roles : dipakai
  users ||--o{ verifikasi_penyelenggara : mengajukan
  users ||--o{ events : membuat
  kategori ||--o{ events : mengelompokkan
  events ||--o{ jenis_pendaftaran : menyediakan
  jenis_pendaftaran ||--o{ event_fields : berisi
  event_fields ||--o{ event_field_opsi : pilihan
  jenis_pendaftaran ||--o{ pendaftaran : menerima
  users ||--o{ pendaftaran : mendaftar
  pendaftaran ||--o{ pendaftaran_jawaban : menjawab
  pendaftaran_jawaban ||--o{ pendaftaran_jawaban_opsi : memilih
  pendaftaran ||--o{ bukti_bayar : mengunggah
  pendaftaran ||--o| tiket : menghasilkan
  users ||--o{ postingan : menulis
  events |o--o{ postingan : dipromosikan
  postingan ||--o{ postingan_media : berfoto
  users ||--o{ laporan : melapor
  users ||--o{ log_moderasi : bertindak
  postingan ||--o{ suka : disukai
  postingan ||--o{ simpan : disimpan
  postingan ||--o{ komentar : dikomentari
  users ||--o{ komentar : menulis_komentar
  komentar |o--o{ komentar : dibalas
```

## 2. Alur dan aturan

### Terbitkan acara (satu transaksi)
1. Hanya penyelenggara aktif. [S]
2. Simpan events, jenis_pendaftaran, dan isian formulir.
3. Buat satu postingan dengan event_id, supaya acara muncul di beranda dan bisa disukai/disimpan. [S]

### Daftar (satu transaksi)
1. Kunci baris jenis_pendaftaran (`SELECT ... FOR UPDATE`).
2. Tolak jika: acara batal, jenis ditutup, lewat batas tutup (berbayar), atau pengguna pernah diblokir di jenis itu.
3. Hitung status menunggu_bayar, menunggu_approval, disetujui. Jika sudah sama dengan kuota, tolak. [S]
4. Simpan pendaftaran. Berbayar: menunggu_bayar, batas_bayar = sekarang + 1 jam, harga_saat_daftar disalin. Gratis: menunggu_approval. [S]

### Status
| Dari | Kejadian | Menjadi |
|---|---|---|
| menunggu_bayar | unggah bukti sebelum batas | menunggu_approval |
| menunggu_bayar | lewat batas / ditutup | kedaluwarsa |
| menunggu_bayar | peserta batal | dibatalkan [U] |
| menunggu_approval | disetujui pemilik acara | disetujui, tiket dibuat |
| menunggu_approval | ditolak (dengan alasan [U]) | ditolak |
| menunggu_approval (gratis) | acara mulai | kedaluwarsa [U] |
| mana pun | hard tolak admin | diblokir, tiket hangus |

Pendaftaran gratis ditutup 24 jam sebelum acara mulai. [S]

Kedaluwarsa bisa diperiksa server setiap kali data pendaftaran dibaca atau kuota dihitung, tanpa penjadwal. [U]

### Cek-in
1. Hanya pemilik acara. [S]
2. `UPDATE tiket SET status='terpakai', ... WHERE kode=? AND status='valid'`, dibatasi ke acara tersebut. Satu baris berubah = sah.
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

## 4. Yang perlu kamu putuskan
| No | Pertanyaan | Usulan [U] |
|---|---|---|
| 1 | Isian "pilihan" boleh lebih dari satu? | Tidak, satu pilihan |
| 2 | Follow, bagikan, blokir, dan suka komentar masuk Versi 1? | Ya, karena sudah ada di tampilan |
| 3 | Postingan dari akun nonaktif tetap tampil? | Disembunyikan |

Catatan: rancangan ini tidak memakai kolom "cara masuk pengunjung" dari spesifikasi bagian 11, karena bisa dihitung dari ada tidaknya jenis_pendaftaran (bagian 6 aturan 2).

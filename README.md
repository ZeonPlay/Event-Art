# EventArt (versi dummy)

Media sosial untuk acara. Ini baru tampilan: HTML, CSS, dan JavaScript ES Modules tanpa framework atau build. Belum ada backend, login, atau database yang tersambung.

## Dokumen

1. [Spesifikasi produk](docs/EventArt_Spesifikasi.md)
2. [Desain logika](docs/DESAIN-LOGIKA.md)
3. [Rancangan database MariaDB](docs/eventart_v1.sql) (belum diuji)
4. [Catatan audit refactor](docs/REFACTOR-AUDIT.md) (catatan lama, sebelum fitur peran)

## Menjalankan

```bash
python -m http.server 8000
```

Buka `http://localhost:8000`. Area admin ada di `http://localhost:8000/admin/`. Jangan membuka `index.html` lewat `file://`.

## Mode dummy

Peran dipilih lewat tombol "Khusus dummy": Pengguna, Penyelenggara, Admin, Super Admin. Siapa pun bisa memilih peran apa saja, jadi **jangan dipublikasikan sebagai aplikasi sungguhan**.

Alur uji:

1. Pengguna: Profil, ajukan verifikasi penyelenggara.
2. Super Admin: area admin, setujui pengajuan.
3. Penyelenggara: buat acara.
4. Pengguna: daftar ke acara.
5. Penyelenggara: setujui pendaftar, lalu cek-in dengan kode tiket.
6. Laporkan postingan, tangani di area admin.

## Struktur

```text
index.html          aplikasi pengguna dan penyelenggara
admin/index.html    area admin
src/app.js          titik masuk aplikasi
src/admin.js        area admin
src/core/           dom.js, store.js (localStorage), rules.js (kuota dan batas daftar)
src/data/           acara dan postingan contoh
src/features/       events, feed, navigation, organizer, profile, search, tickets
styles/             main.css mengimpor file lain; roles.css untuk penyelenggara dan admin
docs/               spesifikasi dan rancangan
```

## Data

Semua data tersimpan di `localStorage` browser (key `eventart-demo-v7`). Acara dan postingan contoh masih ada, gambarnya memakai URL Unsplash.

## Belum ada atau belum sesuai spesifikasi

1. Login dan mode tamu.
2. Halaman pengaturan.
3. Edit acara (termasuk kunci 48 jam).
4. Scan QR; QR di tiket hanya gambar contoh.
5. Batas unggah bukti 1 jam. Tempat baru ditahan setelah bukti dikirim, padahal seharusnya sejak menekan Daftar.
6. Status menunggu_bayar, kedaluwarsa, dibatalkan, dan diblokir; peserta belum bisa membatalkan.
7. Aplikasi masih memuat data contoh, belum kosong.
8. "Tambah admin" hanya mencatat nama dan email.

## Catatan kode

`window.EventArt` (di `src/app.js`) menjembatani atribut `onclick` pada HTML dan template. Jangan menaruh logika bisnis di sana.

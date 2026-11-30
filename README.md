# EventArt — struktur modular (versi dummy)

Versi ini memecah implementasi satu `script.js` dan satu `styles.css` menjadi modul berdasarkan tanggung jawab. Tidak ada framework atau proses build: browser menjalankan JavaScript ES Modules secara native.

Catatan keputusan pembersihan, kompatibilitas data lama, dan status pemeriksaan tersedia di [`docs/REFACTOR-AUDIT.md`](docs/REFACTOR-AUDIT.md).

## Menjalankan secara lokal

Jalankan perintah dari folder proyek:

```bash
python -m http.server 8000
```

Buka `http://localhost:8000` di browser. Jangan membuka `index.html` langsung melalui `file://`, karena browser membatasi pemuatan ES Modules dari file lokal.

## Struktur folder

```text
EventArt/
├── index.html
├── README.md
├── docs/
│   └── REFACTOR-AUDIT.md
├── styles/
│   ├── main.css
│   ├── tokens.css
│   ├── base.css
│   ├── layout.css
│   ├── feed.css
│   ├── discovery.css
│   ├── empty-states.css
│   ├── overlays.css
│   ├── responsive.css
│   ├── event-media.css
│   ├── feed-interactions.css
│   ├── layout-refinements.css
│   ├── tickets.css
│   └── profile.css
└── src/
    ├── app.js
    ├── core/
    │   ├── dom.js
    │   └── store.js
    ├── data/
    │   ├── events.js
    │   └── posts.js
    └── features/
        ├── events.js
        ├── feed.js
        ├── navigation.js
        ├── profile.js
        ├── search.js
        └── tickets.js
```

### JavaScript

| File | Tanggung jawab |
|---|---|
| `src/app.js` | Titik masuk aplikasi, memasang event handler, menghubungkan modul, dan melakukan render awal. |
| `src/data/events.js` | Data dummy acara dan pencarian acara berdasarkan judul. |
| `src/data/posts.js` | Data dummy postingan, komentar awal, handle, dan jumlah like awal. |
| `src/core/store.js` | Bentuk data pengguna, membaca/menulis `localStorage`, serta migrasi data lama. |
| `src/core/dom.js` | Utility DOM, escaping HTML, ikon, modal, toast, dan kompresi gambar. |
| `src/features/events.js` | Kartu acara, detail acara, carousel, alur pendaftaran, dan bukti pembayaran demo. |
| `src/features/feed.js` | Feed, kartu postingan, like/simpan/follow/blokir, detail postingan, dan komentar. |
| `src/features/profile.js` | Header profil, tab konten, edit/bagikan profil, dan daftar akun yang diblokir. |
| `src/features/tickets.js` | Daftar tiket, modal tiket, QR simulasi, dan persetujuan demo. |
| `src/features/search.js` | Pencarian feed/acara, filter kategori, dan filter tab Mengikuti. |
| `src/features/navigation.js` | Navigasi halaman, routing hash, riwayat browser, dan tema. |

### CSS

`styles/main.css` adalah satu-satunya stylesheet yang perlu ditautkan dari HTML. File tersebut mengimpor file CSS lainnya dalam urutan yang disengaja. Urutan import penting karena beberapa aturan responsif/refinement menimpa aturan dasar komponen.

| File | Tanggung jawab |
|---|---|
| `tokens.css` | Sumber tunggal warna, tipografi, dan ukuran layout untuk tema gelap/terang. |
| `base.css` | Reset, elemen dasar, dan fokus aksesibilitas. |
| `layout.css` | Kolom utama, sidebar, header, dan rail kanan. |
| `feed.css` | Feed, composer, kartu postingan, dan tab feed. |
| `discovery.css` | Kartu penemuan acara, kategori, dan area pencarian kanan. |
| `empty-states.css` | Tampilan kosong tiket. |
| `overlays.css` | Tombol, field formulir, modal, toast, dan QRIS dummy. |
| `responsive.css` | Aturan breakpoint dan perangkat sentuh. |
| `event-media.css` | Poster dan carousel acara. |
| `feed-interactions.css` | Ikon aksi feed dan interaksi komentar. |
| `layout-refinements.css` | Penyesuaian ukuran layar, rail kanan, dan tinggi media. |
| `tickets.css` | Tampilan kartu dan detail tiket. |
| `profile.css` | Semua bagian halaman profil. |

## Data dan perilaku yang masih dummy

- Katalog acara dan postingan awal berasal dari `src/data/`.
- Profil, postingan buatan pengguna, like, simpan, mengikuti, blokir, komentar, dan pendaftaran disimpan di `localStorage` browser.
- Pendaftaran, upload bukti, QRIS, QR tiket, dan persetujuan tiket hanya simulasi. Tidak ada pembayaran, validasi admin, atau QR yang bisa dipindai.
- Pengajuan verifikasi penyelenggara hanya menampilkan konfirmasi demo; belum dikirim ke server.
- URL gambar contoh masih menggunakan Unsplash.

`src/core/store.js` menjaga bentuk data lokal. Untuk backend kelak, ganti lapisan ini dengan pemanggilan API dan pertahankan fungsi fitur/UI sebagai konsumen data. Jangan memindahkan kode DOM (`document`, `window`, `localStorage`) ke backend Node.js. Buat modul server tersendiri untuk validasi, autentikasi, dan akses database.

## Kompatibilitas data lama

Key penyimpanan lama `eventart-demo-v7` dipertahankan agar data demo di browser tidak langsung terbuang. Properti komentar yang sebelumnya salah eja sebagai `cliked` dibaca saat migrasi dan dinormalisasi menjadi `commentLiked` pada penyimpanan berikutnya.

## Menambah data dummy

- Tambah acara di `src/data/events.js` dengan properti `title`, `category`, `filters`, `date`, `place`, `image`, `description`, `tags`, dan `types`.
- Tambah postingan awal di `src/data/posts.js`.
- Tambah komentar awal di `seededComments` pada `src/data/posts.js` menggunakan key ID postingan.
- Jika menambah kategori, pastikan tombol filter pada `index.html` memakai nilai yang sama dengan `events[id].filters`.

## Catatan arsitektur

`window.EventArt` diinisialisasi pada `src/app.js` sebagai jembatan kecil untuk atribut aksi `onclick` yang masih ada pada HTML dan template. Implementasi fungsi sebenarnya tetap berada di modul masing-masing. Hindari menambah logika bisnis ke objek ini; saat refactor lanjutan, atribut inline bisa diganti dengan event delegation tanpa mengubah fungsi fiturnya.

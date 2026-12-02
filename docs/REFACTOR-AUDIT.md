# Catatan audit refactor EventArt

> Catatan lama dari masa tampilan dummy (sebelum backend Node.js + MariaDB). Bagian tentang localStorage sudah tidak berlaku.

Dokumen ini mencatat keputusan pemisahan dan pembersihan saat memecah implementasi satu HTML/CSS/JS menjadi modul.

## Ruang lingkup

Audit dilakukan pada file HTML, CSS, dan JavaScript yang menjadi dasar paket modular ini. Tujuannya menjaga perilaku demo yang sudah ada sambil memisahkan tanggung jawab. Ini bukan audit keamanan atau uji penerimaan browser penuh.

## Keputusan struktur

- `src/app.js` hanya menjadi composition root: menyambungkan feature modules, memasang form/event listener global, dan menjalankan render awal.
- `src/data/` menyimpan katalog acara dan konten postingan awal. Data ini bukan database.
- `src/core/store.js` menjadi satu lapisan state/persistensi browser. Key lama `eventart-demo-v7` dipertahankan.
- `src/core/dom.js` menampung utilitas DOM umum, bukan logika domain acara atau profil.
- Setiap area produk punya satu modul di `src/features/`.
- CSS ditautkan hanya melalui `styles/main.css`. Urutan `@import` dipertahankan karena sejumlah file setelah CSS dasar memang berisi refinement dan breakpoint yang menimpa aturan sebelumnya.

## Duplikasi dan kode lama yang dibersihkan

- Implementasi render tiket lama yang menghasilkan `.ticket-card` dihilangkan. `src/features/tickets.js` adalah satu-satunya pemilik render tiket aktif.
- Lapisan wrapper/override untuk fungsi render dan navigasi disatukan menjadi satu implementasi per fitur. `renderPosts`, `renderTickets`, `navigate`, `applySearch`, dan `startRegistration` masing-masing punya satu definisi aktif.
- Selektor untuk komponen yang tidak lagi dihasilkan oleh HTML/template di versi ini dibuang, termasuk `.ticket-card`, `.inline-event`, `.profile-panel`, `.composer-photo`, `.brand-mark`, dan `.button-quiet`.
- Token CSS tema dipusatkan di `styles/tokens.css`, bukan didefinisikan ulang di beberapa blok root.
- Penanganan klik backdrop modal dipindahkan ke satu listener dokumen di `src/app.js`; tidak ada lagi handler `backdropClose` yang terpisah.

Pembersihan selektor dilakukan dengan mencocokkan markup statis dan template yang dipakai. Karena sebagian markup dibuat dinamis, penghapusan selector bukan hasil dari automated browser CSS-coverage penuh.

## Kompatibilitas data lokal

- Nama key `eventart-demo-v7` tidak diganti agar data demo browser yang sudah ada tetap terbaca.
- Versi lama menyimpan like komentar pada objek top-level `cliked`. Store memigrasikannya ke `commentLiked`, nama yang dipakai kode modular. Data lama tidak dibuang saat migrasi.
- Postingan buatan pengguna yang tersimpan ditambahkan kembali ke daftar postingan saat aplikasi dimulai.

## Aksi HTML dan batas global

Beberapa tombol dan template masih memakai atribut `onclick` yang mengarah ke `window.EventArt`. Objek ini sengaja hanya menjadi jembatan ke fungsi modul, bukan tempat logika bisnis. Ini menjaga kompatibilitas markup yang sudah ada saat refactor dilakukan. Tahap berikutnya dapat menggantinya dengan `data-action` dan event delegation agar coupling ke global browser makin kecil.

## Status perilaku

Masih berupa demo frontend:

- katalog acara, postingan awal, dan komentar awal berasal dari data statis;
- profil, postingan pengguna, like, simpan, ikuti, blokir, komentar, serta pendaftaran disimpan di `localStorage`;
- QRIS, bukti pembayaran, QR tiket, persetujuan, dan pengajuan verifikasi adalah simulasi;
- belum ada autentikasi, pembayaran nyata, validasi admin, API, atau database server.

## Pemeriksaan yang dilakukan

- `node --check` untuk seluruh file JavaScript;
- pemeriksaan resolusi semua relative import JavaScript;
- pemeriksaan referensi file lokal HTML dan seluruh import CSS;
- parsing semua file CSS dan pengecekan referensi custom property (variabel dengan fallback seperti `--cv-ratio` memang boleh disediakan saat runtime);
- pemeriksaan referensi `window.EventArt` dari HTML/template terhadap API yang dipasang oleh `src/app.js`;
- pemeriksaan bahwa implementasi fitur utama tidak dideklarasikan ganda;
- uji migrasi data lama `cliked` ke `commentLiked` menggunakan mock `localStorage`;
- HTTP 200 untuk halaman dan beberapa file CSS/JS utama melalui server statis lokal.

Uji visual dan end-to-end melalui browser headless tidak berhasil diselesaikan di lingkungan pembuatan paket karena proses browser macet sebelum halaman dimuat. Karena itu, tampilan dan seluruh alur klik tetap perlu diuji di browser lokal.

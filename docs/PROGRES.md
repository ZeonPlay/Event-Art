# Progres EventArt

Catatan apa saja yang sudah dikerjakan, dari yang terbaru. Tambahkan bagian baru di atas setiap kali ada perubahan besar. Rincian tiap perubahan ada di `git log`.

## Keadaan sekarang (18 Desember 2026)

- Situs: https://eventart.my.id, jalan 24 jam di VPS (Ubuntu 24.04) di belakang Cloudflare.
- Laptop bukan server lagi. Jangan jalankan `npm run pasang` atau `npm run online` di sana: data di laptop salinan lama.
- Database: MariaDB di VPS yang sama, hanya bisa diakses dari dalam. Di-backup otomatis setiap malam dan disalin ke laptop.

## Belum dikerjakan

- [ ] Buat akun resmi EventArt, lalu isi kontaknya di halaman Kebijakan privasi (`KONTAK` di `public/src/features/info.js`).
- [ ] Nyalakan "Add visitor location headers" di Cloudflare (Rules, Settings, Managed Transforms), supaya lokasi pengunjung terbaca.
- [ ] Pasang Cloudflare Worker, supaya pengunjung baru juga melihat halaman "sedang istirahat" (langkahnya di OPERASIONAL.md).
- [ ] Coba di HP sungguhan: scan QR dengan kamera, unggah foto dari Safari/iPhone.
- [ ] Versi berikutnya: verifikasi email, lupa kata sandi lewat email, pembayaran otomatis.

## 18 Desember 2026

### Profil dan Edit profil

- Di layar lebar, halaman Profil memenuhi kiri dan kanan: sampul sampai tepi layar, identitas di kolom kiri, postingan di kanan. Tampilan HP tetap.
- Edit profil lebih ringkas. Baris "Foto profil" dan pratinjau yang mengulang isi formulir dihapus. Foto diganti dengan mengeklik fotonya, dan tidak ada lagi tombol Hapus.
- Username sekarang 3 sampai 16 karakter, sebelumnya sampai 24. Database yang sudah berisi data disesuaikan dengan `npm run db:perbarui`.

### Obrolan

- Mengeklik tulisan postingan tidak lagi membuka postingannya, jadi tulisannya bisa diblok dan disalin. Postingan dibuka lewat gambarnya atau tombol komentar.

### Perkenalan EventArt

- Judul, deskripsi di Google, dan `llms.txt` ditulis ulang supaya lebih santai: mulai dari kebutuhan orang, bukan daftar fitur, dan tanpa menyebut QRIS.

## 17 Desember 2026

### Pindah ke VPS

- Situs, database, dan unggahan dipindahkan dari laptop ke VPS, jadi tetap hidup walaupun laptop mati. Isi tabel dan unggahannya sudah dicocokkan dengan yang di laptop.
- DNS mengarah langsung ke VPS lewat Cloudflare, tanpa Cloudflare Tunnel. Port web hanya dibuka untuk Cloudflare, dan SSH hanya bisa dengan kunci.
- Kode di laptop tidak lagi langsung tayang. Perubahan harus disalin ke VPS, lalu server di sana dinyalakan ulang.
- VPS disewa sebulan dulu. Sekitar 10 Januari 2027: putuskan diperpanjang atau kembali ke laptop.

### Backup otomatis

- VPS mem-backup database, unggahan, dan `.env` setiap pukul 03.00, dan menyimpan 7 yang terakhir.
- Laptop menyalin backup terbaru setiap pukul 08.00, atau saat menyala kalau jam itu terlewat, dan menyimpan 14 yang terakhir. Pemulihannya sudah dicoba.

### Syarat penggunaan

- `/syarat` menjelaskan peran EventArt, pembayaran dan refund, tiket, tanggung jawab penyelenggara, dan batas tanggung jawab. Tautannya ada di Pengaturan dan formulir daftar akun. Kontaknya masih menunggu `KONTAK`.

### Halaman acara per kota

- `/acara/palembang` berisi acara mendatang di kota itu, supaya pencarian seperti "acara di Palembang" punya halaman yang cocok. Dibuka dari nama kota di halaman acara, dan ikut masuk sitemap.
- Tutorial maskot tidak mulai sendiri di halaman kota, karena pengunjungnya biasanya datang dari Google.
- Deskripsi situs di Google tidak lagi menonjolkan QRIS, tapi semua urusan acara di satu tempat dari penyelenggara terverifikasi.

### Pintu Area admin dijaga maskot

- Tamu dan akun yang bukan admin disambut maskot yang marah di depan pita "Khusus admin", dengan dialog seperti di tutorial. Maskotnya bisa dicolek. Isinya di `public/src/features/penjaga.js`.

### Bisa ditemukan di Google

- `robots.txt` tidak lagi melarang `/api/`. Sebelumnya Google tidak bisa memuat isi halaman.
- Tutorial maskot dilewati untuk mesin pencari, yang tadinya melihat acara latihan di halaman utama.
- Sitemap berisi semua acara yang boleh dilihat umum, dan halaman acara punya data terstruktur `Event`.
- Obrolan, Tentang, Panduan, dan Privasi punya judul, deskripsi, dan alamat kanonis sendiri. Halaman akun ditandai `noindex`.
- Domain diverifikasi di Google Search Console dan sitemap dikirim. Catatan TXT `google-site-verification` di DNS Cloudflare jangan dihapus.

## 16 Desember 2026

### Acara jadi halaman utama

Dari catatan dosen: sidebar kanan terlalu ramai, dan tujuan utama EventArt adalah acaranya, bukan media sosialnya.

- Sidebar kanan dihapus. Kolom cari pindah ke atas halaman Acara dan Obrolan; Tentang, Panduan, dan Privasi ada di Pengaturan.
- Halaman utama (`/`) sekarang **Acara**, bekas Jelajahi: acara terdekat di atas, lalu kategori dan kartu acara. Tautan lama `/explore` tetap jalan.
- Beranda menjadi **Obrolan** (`/obrolan`), tempat bertanya dan berbagi pengalaman soal acara. Kartu acara dari penyelenggara tidak tampil lagi di sana.
- Postingan Obrolan bisa menautkan acara yang dibahas, termasuk yang sudah lewat sampai 90 hari. Obrolannya juga tampil di halaman acaranya.
- Halaman Acara dibuka dengan spanduk rekomendasi (paling banyak 4, warnanya diambil dari poster): yang paling banyak disukai dulu, lalu yang paling dekat. Spanduk bergeser sendiri tiap 6 detik, dan berhenti begitu digeser pengguna. Memilih kategori hanya menyaring daftar di bawahnya. Tiap kartu berisi poster berbingkai sama, jumlah suka, judul, waktu, tempat, biaya, dan tombol.
- Acara bisa disukai. Tiga suka atau lebih diberi label "Lagi ramai" di spanduk. Datanya memakai tabel `suka_postingan` yang sudah ada.
- Kolom cari di Acara dan Obrolan sama: satu kata kunci mencari acara, orang, dan obrolan sekaligus, dikelompokkan di bawah kolom (`public/src/features/pencarian.js`). Enter menampilkan semua hasil di halaman itu.
- Acara di provinsi pengunjung tampil lebih dulu, di rekomendasi dan di Semua acara (`server/lokasi.js`). Provinsinya diperkirakan dari header lokasi Cloudflare, lalu dari acara yang pernah didaftari; tidak disimpan dan tanpa tampilan khusus. Pencarian tetap mencakup semua kota.
- Pilihan Untukmu, Terbaru, dan Mengikuti berupa satu sakelar yang penandanya bergeser.
- Kolom menulis komentar menempel di bawah layar selama komentarnya digulir, di Obrolan maupun halaman acara.
- Masuk, daftar, dan ganti kata sandi: kesalahannya tertulis merah di bawah kolomnya, termasuk username atau email yang sudah dipakai. Server mengirimnya lewat `isian` (`galatIsian` di `server/galat.js`).
- Halaman yang dibuka langsung dari tautan memakai kerangkanya sendiri, bukan kerangka halaman Acara (`kerangkaHalaman` di `navigation.js`).
- Titik di bawah rekomendasi terisi sampai waktunya bergeser.
- Sorotan maskot memuat seluruh sasarannya dan halamannya digulir sampai terlihat; kalau tidak muat, dialognya pindah ke samping (`pemandu.js`).
- Di laptop, Tiket saya, Kelola acara, dan Pengaturan memenuhi lebar layar. Obrolan, detail postingan, dan profil berupa satu kolom di tengah dengan foto selebar kartu; postingan pendek tanpa foto tulisannya dibesarkan (`public/styles/lebar.css`).
- Acara dibuka sebagai halaman biasa, bukan popup. Alamatnya sama dengan postingan resminya (`/@penyelenggara/judul-acara-<id>`). Pilihan pendaftaran berbentuk karcis; suka, simpan, bagikan, dan laporkan ada di bawah judul. Poster dan tombol Kembali diam selama keterangannya digulir, dan komentar ditulis langsung di halaman itu.
- Menu Acaraku menjadi **Kelola acara**.
- Tutorial maskot disusun ulang: acara, pendaftaran, dan tiket dulu, baru Obrolan.
- Tabel `postingan` bertambah kolom `bahas_acara_id`. Database yang sudah berisi data cukup menjalankan `npm run db:perbarui`, lalu server dinyalakan ulang.

### Formulir acara

- Perbaikan: gambar QRIS tidak lagi terlihat hilang saat menambah pertanyaan, kuota, atau jam. Gambar yang dipilih sekarang punya pratinjau.

### Tutorial dan Area admin

- Setiap tekanan di tutorial diberi jeda: layar diterangkan dan garis sorotannya tetap di tombol itu sampai animasinya selesai (mis. hati yang memercik), baru pindah ke langkah berikutnya. Garisnya tidak lagi menciut atau meloncat saat tombolnya digambar ulang.
- Tombol Auto di dialog maskot: tutorialnya jalan sendiri, maskot yang melanjutkan dan menekan tombolnya setelah kalimatnya sempat dibaca. Berhenti di langkah terakhir dan selama tabnya tidak dilihat.
- Laporan di Area admin: postingan atau acara yang keliru disembunyikan bisa dikembalikan lewat tombol **Tampilkan lagi** di laporannya. Wajib beralasan dan tercatat di Log moderasi; foto dan posternya ikut bisa dibuka lagi.
- Kolom `log_moderasi.tindakan` bertambah nilai `postingan_ditampilkan`. Database yang sudah berisi data cukup menjalankan `npm run db:perbarui` (tidak menghapus apa pun), lalu server dinyalakan ulang.
- Musik latar tutorial (`public/src/features/musik.js`), disusun dan direkam oleh browser sendiri. Ikut mati lewat ikon speaker, dan berhenti saat pindah tab.
- Tutorial umum sekarang mencoba isi postingan satu per satu: komentar, suka komentar, balas, simpan, bagikan, ikuti, membuat postingan berfoto, dan tab Tersimpan.
- Tutorial penyelenggara mengisi formulir acara sampai lengkap: poster, tiket dan kuota, lomba dengan jam, biaya, QRIS, pertanyaan, sampai aturan refund.
- Tutorial penyelenggara juga mencoba semua isi halaman Kelola: menolak pendaftar, menyaring status, jumlah kehadiran, pindai dari foto, tiket yang dipakai dua kali, ubah jam, tutup pendaftaran, edit, batalkan, dan hapus acara.
- Tutorial umum dan admin sekarang punya skenario "bagaimana kalau". Umum: menghapus komentar, melaporkan dan memblokir penipu, kuota penuh, pendaftaran ditolak lalu daftar lagi, acara dibatalkan. Admin: menolak dan menolak permanen, laporan iseng, postingan yang keliru disembunyikan, mengaktifkan lagi akun, batas wewenang, serta mengangkat dan mencabut admin.
- Maskot mengisi contoh lebih pelan dan baru mulai setelah kalimatnya selesai. Selama mengisi, tombolnya Percepat; setelah selesai menjadi Lanjut.
- Musik dan efek suara tutorial dikeraskan, dengan pembatas supaya tidak pecah.
- Perbaikan: tamu yang menekan Ulangi tutorial di Pengaturan tidak lagi tertutup form masuk.

## 15 Desember 2026

### Tutorial yang dipandu maskot
- Saat pertama kali membuka Beranda, maskot EventArt (ikon situs dengan dua tangan bulat, tanpa wajah) mengajak mencoba langsung: menyukai postingan, mendaftar lomba, membayar dengan QRIS contoh, menerima tiket, sampai cek-in. Layar digelapkan kecuali bagian yang dibahas, dan di langkah "tekan" hanya tombol yang ditunjuk yang bisa ditekan.
- Penyelenggara mendapat tutorial kedua saat pertama kali membuka Acaraku: menyetujui pendaftar, cek-in dengan kode tiket, dan menerbitkan acara.
- Admin mendapat tutorial saat pertama kali membuka Area admin: menyetujui pengajuan, menyembunyikan postingan penipu, menonaktifkan akunnya, lalu melihat semuanya tercatat di Log moderasi. Super Admin juga dikenalkan ke menu Admin.
- Selama tutorial, halaman berisi data latihan (`public/src/features/latihan.js`) yang hanya hidup di memori browser. Permintaan yang mengubah data tidak pernah dikirim ke server, jadi database dan pengunjung lain tidak terpengaruh. Setelah selesai atau dilewati, data asli dimuat lagi.
- Bisa dilewati kapan saja dan diulang dari Pengaturan. Orang yang datang dari tautan postingan atau profil tidak diganggu sampai mereka membuka Beranda.
- Isi langkahnya di `public/src/features/tutorial.js` dan `tutorial-admin.js`, mesinnya di `pemandu.js`, emosi maskotnya di `public/src/features/maskot.js`. Mencobanya: `npm run tutorial`.
- Efek suara (`public/src/features/suara.js`) dibuat langsung oleh browser tanpa berkas audio: suara bicara maskot, bunyi tiap emosi, tekan tombol, dan perayaan. Bisa dimatikan dari ikon speaker di dialog, dan pilihannya diingat. Resep dasarnya dari [ui-sound-design-skill](https://github.com/dannyjpwilliams/ui-sound-design-skill) (MIT).
- "Sudah pernah dilihat" disimpan di browser, bukan di database.

### Tautan yang mudah dibaca dan pratinjau per tautan
- Profil sekarang `/@zeon`, postingan `/@username/62`, acara `/@username/judul-acara-62` (judul maksimal 30 huruf), halaman lain `/explore`, `/settings`, dan seterusnya, tanpa `#`. Bentuknya diatur di `public/src/core/alamat.js`.
- Saat dibagikan, pratinjau profil memakai nama, bio, dan fotonya; pratinjau postingan dan acara memakai isi, tanggal, dan gambarnya (`server/pratinjau.js`).
- Tautan lama (`/#/post/62`, `/#/u/zeon`) tetap bisa dibuka dan beralih sendiri ke bentuk baru.

### Ghost loading di semua halaman
- Kerangka memuat sekarang juga ada di Jelajahi, Acara mendatang, detail acara, detail postingan dan komentar, profil akun lain, Tiket saya, Acaraku, Kelola acara, daftar Mengikuti, Akun yang diblokir, pencarian @akun, dan area admin. Semua bentuknya di `public/src/core/kerangka.js`.
- Kalau data gagal dimuat, halaman menampilkan "Coba lagi", bukan kosong.
- Detail acara langsung terbuka saat ditekan, isinya menyusul.
- Tombol Keluar di area admin dihapus; keluar akun cukup lewat Pengaturan.

### Gulir otomatis, kerangka memuat, dan Pengaturan di HP
- Tombol "Muat lebih banyak" dihapus. Beranda dan profil memuat lanjutannya sendiri saat digulir, dengan kerangka (ghost loading) selama menunggu.
- Pengaturan di HP memakai daftar selebar layar dengan ikon, supaya hampir muat satu layar.
- JS, CSS, dan ikon dipanggil lewat `/v/<versi>/`, jadi browser tidak lagi memakai campuran berkas lama dan baru setelah update. Ini penyebab ikon gerigi di HP tidak membuka Pengaturan.

### Halaman Pengaturan, Tentang, Panduan komunitas, dan Privasi
- Halaman Pengaturan: akun, tema, akun yang diblokir, tentang, dan keluar. Dibuka dari ikon gerigi di Profil (HP) atau menu kiri (laptop).
- Tentang EventArt, Panduan komunitas, dan Kebijakan privasi sekarang bisa dibuka, juga tanpa akun. Isinya di `public/src/features/info.js`.
- Formulir daftar akun menyebut Panduan komunitas dan Kebijakan privasi.

### Halaman error dan halaman situs mati
- Halaman error sendiri untuk 400, 401, 403, 404, 500, 503, dan kode lainnya. Logo EventArt menggantikan angka nol: melompat di 404, jatuh di 500, menggeleng di 403. Logonya bisa diketuk.
- Database mati sekarang dijawab 503 dengan pesan yang jelas, bukan 500.
- Halaman "EventArt sedang istirahat" saat server mati atau internet terputus, dengan mini game melompati tiket dan skor terbaik. Halaman mencoba menyambung lagi sendiri tiap 15 detik.
- Pengunjung yang pernah membuka situs mendapat halaman itu dari browsernya (`public/sw.js`). Untuk pengunjung baru disiapkan Cloudflare Worker (`cloudflare/`), belum dipasang.

### Perbaikan 52 bug dan batas login (`9a3c156`)
- Batas login gagal per akun dan per jaringan, supaya satu orang tidak mengunci semua orang di Wi-Fi yang sama.
- Blokir berlaku juga untuk acara. Foto postingan yang disembunyikan admin ikut tertutup.
- Super Admin boleh mendaftar acara, admin tidak (sesuai spesifikasi).
- Pendaftaran, cek-in, hapus postingan, unggah berkas, dan tombol Kembali di HP diperbaiki.
- Berkas JS dan CSS selalu diperiksa ulang browser, jadi perubahan tampilan langsung terlihat.

### Domain dan backup (`f37a975`)
- Domain eventart.my.id dengan HTTPS, dan `npm run backup`.

### Lainnya
- `npm run reset-sandi` untuk pengguna yang lupa kata sandi (`92f2106`).
- Pesan email kembar saat daftar akun diperbaiki (`9fcc625`).
- Poster promosi.

## 4 Desember 2026
- Logo stiker, SEO, Google Analytics, tombol Ikuti, dan tinjauan verifikasi.
- Situs bisa dibuka dari internet lewat Cloudflare Tunnel.
- Kunci jadwal 48 jam, sesi dicabut saat ganti sandi, dan Area admin di HP.

## 3 Desember 2026
- Foto profil, kartu acara, tema terang, dan desain ulang Acara mendatang.

## 2 Desember 2026
- Skema database MariaDB (3NF), backend Express 5, dan tampilan disambungkan ke API.
- Jam lomba, QR tiket, dan hapus postingan.

## 30 November – 1 Desember 2026
- Tampilan awal (dummy), versi desktop, dan kode dipisah per berkas.

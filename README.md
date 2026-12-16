<p align="center"><img src="docs/brand/logo-256.png" alt="Logo EventArt" width="96"></p>

# EventArt

Tempat menemukan acara: cari acara, daftar lomba atau stan, bayar lewat QRIS (diperiksa manual oleh penyelenggara), dapat tiket QR, lalu cek-in.

- Backend: Node.js (Express 5) + MariaDB, tanpa ORM (SQL murni).
- Frontend: HTML, CSS, dan JavaScript ES Modules tanpa build, sama dengan desain dummy sebelumnya.

## Dokumen

1. [Spesifikasi produk](docs/EventArt_Spesifikasi.md)
2. [Desain logika](docs/DESAIN-LOGIKA.md)
3. [Penjelasan database](docs/DATABASE.md): tabel, relasi, kunci asing, dan normalisasi
4. [Catatan progres](docs/PROGRES.md): apa saja yang sudah dan belum dikerjakan
5. [Skema SQL](database/skema.sql) dan [data awal](database/seed.sql)

## Menjalankan di Arch Linux

### 1. Pasang dan nyalakan MariaDB (sekali saja)

```bash
sudo pacman -S mariadb nodejs npm
sudo mariadb-install-db --user=mysql --basedir=/usr --datadir=/var/lib/mysql   # hanya kalau belum pernah
sudo systemctl enable --now mariadb
```

### 2. Buat database dan akun database

Ganti `SANDI_KUAT` dengan kata sandi milikmu:

```bash
sudo mariadb -e "
CREATE DATABASE eventart CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'eventart'@'localhost' IDENTIFIED BY 'SANDI_KUAT';
GRANT ALL PRIVILEGES ON eventart.* TO 'eventart'@'localhost';"
```

### 3. Atur konfigurasi

```bash
cp .env.example .env
# lalu isi DB_PASSWORD di .env dengan SANDI_KUAT tadi
```

### 4. Pasang paket, buat tabel, buat Super Admin

```bash
npm install
npm run db:siapkan
npm run super-admin -- --nama "Zeon" --username zeon --email email@kamu.com
```

Kata sandi sementara Super Admin hanya dicetak sekali dan wajib diganti saat login pertama.

Kalau ada pengguna lupa sandi: `npm run reset-sandi -- <username atau email>` mencetak kata sandi sementara baru, mencabut semua sesinya, dan memaksa pengguna menggantinya saat login.

Opsional, untuk uji coba: `npm run db:contoh` mengisi 8 akun contoh (kata sandi `contoh123`), 4 acara, dan beberapa postingan. Jangan dipakai di database sungguhan.

### 5. Jalankan

```bash
npm start        # atau: npm run dev (otomatis restart saat file berubah)
```

Buka `http://localhost:3000`. Area admin ada di `http://localhost:3000/admin/`.

Untuk mencoba tutorial maskot kapan saja: `npm run tutorial` (tutorial penyelenggara: `npm run tutorial -- penyelenggara`, tutorial admin: `npm run tutorial -- admin`, setelah masuk dengan akunnya). Server dinyalakan dulu kalau belum jalan.

Setelah mengambil versi baru, jalankan `npm run db:perbarui` untuk menyesuaikan database tanpa menghapus data, lalu nyalakan ulang server.

`npm run db:siapkan` **menghapus semua data**. Kalau database sudah berisi akun, perintah ini menolak berjalan kecuali ditambah `-- --ya`.

## Struktur

```text
server/
  index.js          titik masuk Express, file statis, penanganan error
  db.js             pool koneksi MariaDB dan helper transaksi
  auth.js           sesi (cookie + tabel sesi), cek login dan peran
  sandi.js          hash kata sandi (scrypt)
  aturan.js         aturan bisnis: kuota, batas tutup, status tiket, kode tiket
  berkas.js         simpan unggahan (cek isi berkas), publik vs privat
  galat.html        templat halaman error dan halaman situs mati (diisi halaman-galat.js)
  kueri.js          potongan SQL bersama (postingan, acara)
  rute/             akun, postingan, acara, pendaftaran, admin, berkas
database/           skema.sql, seed.sql
scripts/            siapkan-db, perbarui-db, super-admin, reset-sandi, data-contoh, backup, online, tutorial, buat-worker
cloudflare/         worker halaman situs mati (worker.js dibuat otomatis)
public/             frontend (index.html, admin/, src/, styles/, assets/ = ikon.svg + logo.svg)
uploads/            berkas unggahan (dibuat otomatis, tidak masuk git)
```

## Keamanan yang sudah ada

- Kata sandi di-hash dengan scrypt; token sesi hanya disimpan sebagai hash.
- Cookie `HttpOnly` dan `SameSite=Lax`; permintaan yang mengubah data wajib JSON dari situs yang sama (perlindungan CSRF).
- Batas login gagal per 15 menit: 10 kali untuk satu akun dari satu IP, dan 100 kali dari satu IP untuk semua akun. Jadi satu orang yang salah ketik tidak mengunci semua orang di Wi-Fi yang sama.
- Batas daftar per IP per jam: 20 akun baru, dan 100 percobaan.
- Jenis unggahan dicek dari isi berkas, bukan dari nama berkas. Bukti bayar, bukti verifikasi, dan berkas jawaban hanya bisa dibuka pemiliknya, penyelenggara acaranya, atau admin (khusus bukti verifikasi). Foto postingan yang disembunyikan admin dipindah ke folder privat, jadi tautan lamanya tidak bisa dibuka lagi.
- Semua query memakai parameter (`?`), bukan penggabungan string.

## Sebelum dibuka untuk umum

Sesuai spesifikasi, ini masih Versi 1. Yang belum ada: verifikasi email, lupa kata sandi, email SMTP, dan pembayaran otomatis. Untuk dipasang di server sungguhan, pakai HTTPS lewat reverse proxy (nginx atau Caddy), lalu set `COOKIE_SECURE=1` dan `TRUST_PROXY=1` di `.env`. Kamera untuk scan QR juga hanya jalan di HTTPS atau `localhost`.

## SEO, Google Analytics, dan Google Search

Sudah disiapkan:

- Judul, deskripsi, dan pratinjau saat tautan dibagikan (`public/assets/og.png`). Acara, profil, postingan, dan halaman tetap punya sendiri-sendiri (`server/pratinjau.js`).
- Data terstruktur schema.org. Halaman acara memakai jenis `Event` (tanggal, tempat, harga), supaya bisa tampil sebagai acara di Google.
- `/sitemap.xml` berisi halaman tetap dan semua acara yang boleh dilihat umum, diperbarui sendiri. Halaman akun dan jawaban API ditandai `noindex`.
- `/robots.txt` sengaja tidak melarang `/api/`: Google menjalankan JavaScript halaman, dan isinya dimuat dari sana.
- Tutorial maskot tidak jalan untuk mesin pencari, supaya yang tercatat acara asli, bukan acara latihan.
- `/llms.txt`, ringkasan situs untuk mesin AI seperti ChatGPT dan Perplexity.

Setelah situs online di domain sendiri, isi `SITE_URL` di `.env`, lalu:

1. **Google Search Console** (supaya muncul di Google): buka search.google.com/search-console, pilih **Domain**, isi `eventart.my.id`. Salin kode TXT yang diberikan, lalu tambahkan di Cloudflare: DNS, Add record, Type `TXT`, Name `@`, Content kode tadi. Kembali ke Search Console dan tekan Verify.
2. Di menu **Sitemaps**, kirim `https://eventart.my.id/sitemap.xml`.
3. Di kolom **URL inspection**, tempel alamat halaman utama dan beberapa acara, lalu tekan **Request indexing**.
4. **Bing** (dipakai juga oleh mesin pencari lain): buka bing.com/webmasters, lalu pilih impor dari Google Search Console.
5. **Google Analytics** (opsional, hanya untuk menghitung pengunjung): buat properti GA4 di analytics.google.com, salin Measurement ID (`G-…`) ke `GA_ID` di `.env`, lalu nyalakan ulang server. Halaman admin tidak ikut dilacak, dan Kebijakan privasi menyebutkannya sendiri.

Untuk memeriksa data acara: search.google.com/test/rich-results. Selama laptop mati, Google tidak bisa membuka situsnya; kalau terlalu sering, halamannya bisa turun atau hilang dari hasil pencarian.

## Masuk dengan Google

1. Buka console.cloud.google.com, buat proyek, lalu isi **Google Auth Platform** (nama aplikasi EventArt, jenis pengguna External).
2. Di **Clients**, buat client berjenis **Web application**. Di **Authorized redirect URIs**, isi:
   - `https://eventart.my.id/api/auth/google/kembali`
   - `http://localhost:3000/api/auth/google/kembali` (untuk mencoba di laptop, dengan `SITE_URL` kosong)
3. Salin Client ID dan Client secret ke `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` di `.env`. Jangan dimasukkan ke git.
4. Di **Audience**, tekan **Publish app**, supaya semua orang bisa masuk dan bukan hanya akun penguji.
5. Jalankan `npm install`, `npm run db:perbarui`, lalu nyalakan ulang server.

## Online-kan dari laptop (gratis)

Alamat situs: **https://eventart.my.id**, disambungkan ke laptop lewat Cloudflare Tunnel bernama `eventart`. Persiapan sekali per laptop ada di awal `scripts/online.sh`.

```bash
npm start          # terminal 1: server EventArt
npm run online     # terminal 2: sambungkan ke eventart.my.id
```

Tekan Ctrl+C di terminal 2 untuk mematikan.

### Menyala sendiri, lewat aplikasi EventArt

```bash
npm run pasang             # sekali saja per laptop
npm run pasang -- copot    # lepas lagi, kembali ke cara manual
```

Setelah dipasang, server dan sambungannya menyala sendiri saat laptop dihidupkan dan bangkit lagi kalau error. Dua perintah di atas tidak perlu dijalankan lagi. Status, tombol nyala/mati, cadangan, dan catatan error ada di aplikasi **EventArt** di menu. Setelah kode server berubah, tekan **Mulai ulang** di sana, atau jalankan `systemctl --user restart eventart`.

Di `.env`, isi `COOKIE_SECURE=1`, `TRUST_PROXY=1`, dan `SITE_URL=https://eventart.my.id`. Website hanya bisa dibuka selama laptop menyala dan tersambung internet.

## Halaman error dan halaman situs mati

Semua halamannya berasal dari `server/galat.html`; teks tiap kode ada di `server/halaman-galat.js`. Untuk melihat halaman situs mati tanpa mematikan server, buka `/offline.html`.

Saat laptop mati, pengunjung yang pernah membuka EventArt melihat halaman "sedang istirahat" dari browsernya. Pengunjung baru melihat error bawaan Cloudflare, kecuali Worker ini dipasang (sekali saja, gratis):

```bash
npx wrangler login                                   # buka browser, setujui akses akun Cloudflare
npx wrangler deploy -c cloudflare/wrangler.toml
```

Kalau `server/galat.html` diubah, jalankan `npm run worker` lalu `deploy` lagi. Paket gratis dibatasi 100.000 permintaan per hari, dan setiap berkas halaman dihitung. Untuk melepasnya: `npx wrangler delete -c cloudflare/wrangler.toml`.

## Backup

```bash
npm run backup
```

Menyimpan database dan folder `uploads/` ke satu berkas di `~/Backup-EventArt/` (ubah lewat `BACKUP_DIR` di `.env`). Isinya data pribadi pengguna, jadi jangan dibagikan atau dimasukkan ke git. `.env` tidak ikut tersimpan.

Memulihkan (**menimpa** isi database sekarang, jadi matikan server dan buat backup baru dulu):

```bash
mkdir pulih && tar -xzf ~/Backup-EventArt/eventart-TANGGAL.tar.gz -C pulih
mariadb -u eventart -p eventart < pulih/eventart.sql
cp -r pulih/uploads/. uploads/
```

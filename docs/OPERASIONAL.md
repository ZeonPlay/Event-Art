# EventArt: catatan operasional

Cara menyalakan situs untuk umum, menyambungkannya ke layanan lain, dan merawatnya. Cara memasang di laptop ada di [README](../README.md).

## Memasang di server sungguhan

Pakai HTTPS lewat reverse proxy (nginx atau Caddy), lalu set `COOKIE_SECURE=1` dan `TRUST_PROXY=1` di `.env`. Kamera untuk scan QR juga hanya jalan di HTTPS atau `localhost`.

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

## SEO, Google Analytics, dan Google Search

Sudah disiapkan:

- Judul, deskripsi, dan pratinjau saat tautan dibagikan (`public/assets/og.png`). Acara, profil, postingan, dan halaman tetap punya sendiri-sendiri (`server/pratinjau.js`).
- Data terstruktur schema.org. Halaman acara memakai jenis `Event` (tanggal, tempat, harga), supaya bisa tampil sebagai acara di Google.
- Halaman acara per kota, misalnya `/acara/bandar-lampung`, dibuat sendiri dari kota yang diisi penyelenggara. Kota yang belum pernah punya acara dijawab 404, dan kota yang acaranya sudah lewat semua ditandai `noindex`.
- `/sitemap.xml` berisi halaman tetap, kota yang punya acara mendatang, dan semua acara yang boleh dilihat umum, diperbarui sendiri. Halaman akun dan jawaban API ditandai `noindex`.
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

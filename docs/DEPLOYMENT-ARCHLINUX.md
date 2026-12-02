# Instalasi EventArt di Arch Linux

Ikuti urutan ini. Semua perintah dijalankan dari folder utama repository `Event-Art`, yaitu folder yang memiliki `server.js` dan folder `database/`.

## 1. Pastikan perangkat lunak tersedia

```bash
node --version
npm --version
mariadb --version
```

EventArt membutuhkan Node.js 22 atau lebih baru. Pasang paket jika belum tersedia:

```bash
sudo pacman -S --needed nodejs npm mariadb
```

Jika ini pertama kali memasang MariaDB dan datadir belum diinisialisasi, jalankan satu kali:

```bash
sudo mariadb-install-db --user=mysql --basedir=/usr --datadir=/var/lib/mysql
```

Setelah itu aktifkan servicenya:

```bash
sudo systemctl enable --now mariadb
```

**Jangan jalankan `mariadb-install-db` jika MariaDB sudah pernah digunakan atau datadir sudah berisi database.** Jika service sudah berjalan di laptopmu, lewati inisialisasi dan cukup pastikan service aktif.

## 2. Pahami nama database dan akun

EventArt menggunakan dua nama yang berbeda:

- `eventart` adalah nama database.
- `eventart_app` adalah akun MariaDB yang dipakai Node.js.

phpMyAdmin hanya menjadi panel untuk melihat database tersebut. Node.js terhubung langsung ke MariaDB, bukan ke phpMyAdmin.

Kamu sebelumnya sudah membuat database `eventart` dan akun `eventart_app`. Jangan buat nama database atau user baru lagi.

Karena password akun database pernah ditulis di percakapan, sebaiknya ganti dengan password acak baru. Buat password:

```bash
openssl rand -hex 24
```

Salin hasilnya ke tempat aman. Masuk sebagai administrator MariaDB:

```bash
sudo mariadb
```

Jalankan SQL berikut, ganti teks password dengan password acak yang baru saja dibuat:

```sql
ALTER USER 'eventart_app'@'127.0.0.1'
IDENTIFIED BY 'PASSWORD_ACAK_BARU';

GRANT ALL PRIVILEGES ON eventart.* TO 'eventart_app'@'127.0.0.1';

FLUSH PRIVILEGES;
EXIT;
```

Jika MariaDB memberi pesan bahwa akun tidak ditemukan, jangan lanjut menebak-nebak. Periksa akun yang ada dengan `SELECT User, Host FROM mysql.user;` lalu cocokkan nama dan host-nya.

## 3. Pastikan database masih kosong

Dari terminal, jalankan:

```bash
sudo mariadb -e "SHOW TABLES FROM eventart;"
```

- Jika hasilnya `Empty set`, lanjut ke langkah 4.
- Jika ada tabel, **berhenti dulu**. Jangan import schema baru di atas tabel lama. Backup dan periksa struktur yang sudah ada lebih dahulu.

Membuat database sebelumnya tidak sama dengan mengimpor tabel. Database `eventart` yang kosong adalah kondisi yang benar untuk instalasi pertama.

## 4. Buat tabel EventArt

Pastikan terminal berada di folder utama repository, lalu jalankan:

```bash
sudo mariadb < database/schema.sql
```

File ini akan:
1. memilih database `eventart` (dan membuatnya bila belum ada);
2. membuat 21 tabel bisnis EventArt;
3. mengisi daftar awal kategori dan peran.

File ini menggunakan nama tabel baru dalam Bahasa Indonesia. File ini **bukan alat migrasi** dari schema lama dan tidak mengubah tabel lama secara otomatis.

Cek hasilnya:

```bash
sudo mariadb -e "SHOW TABLES FROM eventart;"
```

Kamu juga dapat membuka phpMyAdmin, lalu memilih database `eventart`. Jangan membuat tabel secara manual.

## 5. Hubungkan Node.js ke database

Di folder utama repository:

```bash
cp .env.example .env
```

Buat secret untuk sesi login:

```bash
openssl rand -base64 48
```

Buka file `.env` dan isi bagian ini:

```dotenv
NODE_ENV=development
PORT=3000
SESSION_SECRET=HASIL_OPENSSL_DI_SINI

DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=eventart
DB_USER=eventart_app
DB_PASSWORD=PASSWORD_ACAK_BARU_DARI_LANGKAH_2

SUPER_ADMIN_NAME=Zeon
SUPER_ADMIN_USERNAME=zeon
SUPER_ADMIN_EMAIL=zeonplaychannel@gmail.com
SUPER_ADMIN_PASSWORD=PASSWORD_AWAL_SUPER_ADMIN_MINIMAL_12_KARAKTER
```

Password `DB_PASSWORD` harus sama dengan password yang disetel untuk akun MariaDB `eventart_app`. Password Super Admin adalah password berbeda.

Jangan menaruh password root MariaDB di `.env`. Jangan commit file `.env`.

## 6. Install aplikasi dan buat Super Admin

```bash
npm install
npm run check
npm run bootstrap:admin
```

Jika perintah bootstrap berhasil, akun Super Admin sudah dibuat. Password awal wajib diganti saat login pertama.

Setelah itu kosongkan nilai `SUPER_ADMIN_PASSWORD` dari `.env`. Script bootstrap tidak mereset password akun yang sudah ada.

## 7. Jalankan website

```bash
npm start
```

Buka:
- Website: http://localhost:3000
- Pemeriksaan server/database: http://localhost:3000/api/health
- Panel administrasi: http://localhost:3000/admin

Jika berhasil, endpoint health mengembalikan:

```json
{"ok":true,"database":"connected"}
```

Untuk mode pengembangan dengan restart otomatis:

```bash
npm run dev
```

## 8. Kalau muncul error

Jangan langsung menghapus database. Jalankan:

```bash
npm run check
npm start
```

Jika error koneksi database, uji akun aplikasi secara langsung:

```bash
mariadb -h 127.0.0.1 -u eventart_app -p eventart
```

Masukkan password akun `eventart_app`. Jika berhasil masuk, koneksi MariaDB dan hak akses akun sudah bekerja. Keluar dengan:

```sql
EXIT;
```

Kirim pesan error lengkap jika langkah ini gagal.

## 9. Akses dari internet

Untuk demonstrasi sementara, Cloudflare Tunnel dapat meneruskan trafik HTTPS ke server lokal tanpa membuka port MariaDB:

```bash
cloudflared tunnel --url http://localhost:3000
```

Quick Tunnel memakai alamat sementara. Laptop harus tetap menyala dan terhubung internet. Jangan membuka port MariaDB 3306 atau phpMyAdmin ke internet publik. Untuk website yang harus selalu online, gunakan VPS/hosting.

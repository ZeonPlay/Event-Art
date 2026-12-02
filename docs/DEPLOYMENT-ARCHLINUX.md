# Deployment EventArt di Arch Linux

Panduan ini menjalankan aplikasi di laptop sendiri. Aplikasi menggunakan MariaDB secara langsung. phpMyAdmin hanya dipakai untuk melihat dan mengelola database.

## 1. Persiapan

Pastikan jam sistem dan zona waktu laptop benar. EventArt menyimpan batas pembayaran dan waktu database dengan waktu lokal sistem:

~~~bash
timedatectl status
sudo timedatectl set-timezone Asia/Jakarta
~~~

Pastikan Node.js 22 atau lebih baru tersedia:

~~~bash
node --version
npm --version
~~~

Pasang paket server dasar bila belum tersedia:

~~~bash
sudo pacman -S --needed nodejs npm mariadb
~~~

Jika MariaDB baru pertama kali dipasang, inisialisasi datadir lalu aktifkan servicenya:

~~~bash
sudo mariadb-install-db --user=mysql --basedir=/usr --datadir=/var/lib/mysql
sudo systemctl enable --now mariadb
~~~

Bila database sudah pernah diinisialisasi, jangan jalankan perintah inisialisasi ulang.

## 2. Buat database dan user aplikasi

Masuk ke MariaDB sebagai root:

~~~bash
sudo mariadb
~~~

Jalankan SQL berikut. Ganti password contoh dengan password acak milikmu:

~~~sql
CREATE DATABASE eventart CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'eventart_app'@'127.0.0.1' IDENTIFIED BY 'GANTI_DENGAN_PASSWORD_DATABASE_YANG_KUAT';
GRANT ALL PRIVILEGES ON eventart.* TO 'eventart_app'@'127.0.0.1';
FLUSH PRIVILEGES;
EXIT;
~~~

Import skema dari folder repository:

~~~bash
sudo mariadb < database/schema.sql
~~~

Alternatifnya, buka phpMyAdmin lokal, pilih database eventart, lalu import file database/schema.sql. Jangan membuka phpMyAdmin ke internet publik.

## 3. Konfigurasi aplikasi

Dari direktori repository:

~~~bash
cp .env.example .env
openssl rand -base64 48
~~~

Masukkan hasil openssl ke SESSION_SECRET. Isi nilai database berikut sesuai langkah sebelumnya:

~~~dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=eventart
DB_USER=eventart_app
DB_PASSWORD=password_database_kamu
~~~

Isi detail akun Super Admin. Email default mengikuti dokumen spesifikasi, tetapi password harus dibuat sendiri:

~~~dotenv
SUPER_ADMIN_NAME=Zeon
SUPER_ADMIN_USERNAME=zeon
SUPER_ADMIN_EMAIL=zeonplaychannel@gmail.com
SUPER_ADMIN_PASSWORD=password_awal_minimal_12_karakter
~~~

Pastikan file .env tidak pernah di-commit atau dibagikan.

## 4. Install dan buat Super Admin

~~~bash
npm install
npm run check
npm run bootstrap:admin
~~~

Script bootstrap membuat Super Admin pertama dan memberi role Pengguna agar akun itu juga bisa posting serta mendaftar acara. Kata sandi awal wajib diganti ketika login pertama. Jika akun sudah ada, script hanya memastikan role; script tidak mereset password akun tersebut.

Setelah bootstrap, kosongkan SUPER_ADMIN_PASSWORD dari file .env bila tidak diperlukan lagi.

## 5. Jalankan

~~~bash
npm start
~~~

Buka:

- Aplikasi: http://localhost:3000
- Status server/database: http://localhost:3000/api/health
- Panel admin: masuk dengan akun Admin atau Super Admin, lalu pilih Administrasi di navigasi.

Untuk mode pengembangan:

~~~bash
npm run dev
~~~

Server menyimpan session di MariaDB dan file unggahan di storage/uploads/. Backup keduanya (database + folder storage) secara berkala.

## 6. phpMyAdmin

phpMyAdmin bukan server aplikasi dan bukan pengganti MariaDB. Pastikan phpMyAdmin terhubung ke MariaDB lokal. Gunakan akun database terpisah untuk aplikasi seperti eventart_app; jangan mengisi kredensial root MariaDB ke dalam .env.

Jangan mem-publish phpMyAdmin ke internet. Panel ini memiliki akses langsung ke database dan tidak dibutuhkan oleh pengunjung situs.

## 7. Akses dari internet melalui laptop

Pilihan yang lebih aman untuk laptop rumahan adalah Cloudflare Tunnel. Cara ini tidak mengharuskan port 3000 atau port MariaDB dibuka langsung pada router.

Untuk percobaan singkat, pasang cloudflared sesuai paket yang tersedia di sistemmu lalu jalankan quick tunnel:

~~~bash
cloudflared tunnel --url http://localhost:3000
~~~

Quick tunnel menghasilkan alamat sementara dan tidak ditujukan sebagai URL produksi permanen.

Untuk domain sendiri, buat named tunnel dari dashboard/CLI Cloudflare, lalu arahkan hostname ke http://localhost:3000. Contoh konfigurasi ingress:

~~~yaml
tunnel: UUID_TUNNEL_KAMU
credentials-file: /home/USER/.cloudflared/UUID_TUNNEL_KAMU.json

ingress:
  - hostname: eventart.domain-kamu.id
    service: http://localhost:3000
  - service: http_status:404
~~~

Jalankan aplikasi dengan NODE_ENV=production saat tunnel melayani HTTPS publik, agar cookie session memakai atribut Secure. Jangan set NODE_ENV=production untuk akses HTTP localhost biasa karena browser tidak akan mengirim cookie Secure ke HTTP.

Laptop perlu tetap hidup, tidak sleep, dan koneksi internet harus aktif. Jika laptop mati atau jaringan terputus, situs ikut tidak tersedia. Untuk penggunaan publik jangka panjang, VPS lebih tepat.

## 8. Backup

Contoh backup manual database:

~~~bash
mariadb-dump -u root -p --single-transaction eventart > eventart-backup.sql
~~~

Arsipkan juga folder storage/uploads/ karena database hanya menyimpan path file. Simpan backup di lokasi lain yang terenkripsi; jangan letakkan backup publik di folder website.

## 9. Keamanan dan keterbatasan operasional

- Gunakan HTTPS untuk akses publik.
- Jangan expose port MariaDB 3306 ke internet.
- Batasi akses phpMyAdmin ke localhost/VPN.
- Gunakan password database dan session secret yang kuat.
- Batasi siapa yang dapat mengakses laptop dan backup.
- Payment QRIS belum terhubung ke payment gateway; penyelenggara memeriksa bukti secara manual.
- Belum ada email verification, reset password, email notifikasi, dan scanner kamera QR.
- Sebelum menerima pengguna publik, lakukan uji browser lintas perangkat, uji restore backup, peninjauan UU PDP, syarat layanan, serta prosedur pelaporan dan moderasi.

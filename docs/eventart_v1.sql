-- EventArt Versi 1 (MariaDB). Rancangan, BELUM diuji dijalankan.
-- Penjelasan aturan: DESAIN-LOGIKA.md

CREATE DATABASE IF NOT EXISTS eventart CHARACTER SET utf8mb4;
USE eventart;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(60) NOT NULL,
  username VARCHAR(24) NOT NULL UNIQUE,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  bio VARCHAR(160),
  aktif BOOLEAN NOT NULL DEFAULT TRUE,
  wajib_ganti_sandi BOOLEAN NOT NULL DEFAULT FALSE,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(20) NOT NULL UNIQUE
);
INSERT INTO roles (nama) VALUES ('pengguna'), ('penyelenggara'), ('admin'), ('super_admin');

CREATE TABLE user_roles (
  user_id INT NOT NULL,
  role_id INT NOT NULL,
  PRIMARY KEY (user_id, role_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (role_id) REFERENCES roles(id)
);

CREATE TABLE verifikasi_penyelenggara (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  deskripsi TEXT NOT NULL,
  bukti_path VARCHAR(255) NOT NULL,
  status ENUM('menunggu','disetujui','ditolak','ditolak_permanen') NOT NULL DEFAULT 'menunggu',
  peninjau_id INT,
  alasan VARCHAR(300),
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ditinjau_pada DATETIME,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (peninjau_id) REFERENCES users(id)
);

CREATE TABLE kategori (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(40) NOT NULL UNIQUE
);
INSERT INTO kategori (nama) VALUES ('Musik'), ('Seni'), ('Pop culture'), ('Komunitas'), ('Pasar kreatif');

CREATE TABLE events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pemilik_id INT NOT NULL,
  kategori_id INT NOT NULL,
  judul VARCHAR(80) NOT NULL,
  deskripsi TEXT,
  poster_path VARCHAR(255),
  mulai_pada DATETIME NOT NULL,
  zona_waktu ENUM('WIB','WITA','WIT') NOT NULL,
  provinsi VARCHAR(60) NOT NULL,
  kota VARCHAR(60) NOT NULL,
  tempat VARCHAR(100) NOT NULL,
  aturan_refund VARCHAR(500),
  dibatalkan_pada DATETIME,
  dihapus_pada DATETIME, -- disembunyikan; data pendaftaran tetap ada
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (pemilik_id) REFERENCES users(id),
  FOREIGN KEY (kategori_id) REFERENCES kategori(id)
);

-- Acara tanpa baris di sini = bebas datang.
CREATE TABLE jenis_pendaftaran (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  nama VARCHAR(60) NOT NULL,
  berbayar BOOLEAN NOT NULL DEFAULT FALSE,
  harga INT,
  kuota INT,
  qris_path VARCHAR(255),
  tutup_jam_sebelum INT NOT NULL DEFAULT 12,
  ditutup BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (event_id, nama),
  CHECK ((berbayar AND harga IS NOT NULL AND harga > 0) OR (NOT berbayar AND harga IS NULL)),
  CHECK (kuota IS NULL OR kuota > 0),
  FOREIGN KEY (event_id) REFERENCES events(id)
);

CREATE TABLE event_fields (
  id INT AUTO_INCREMENT PRIMARY KEY,
  jenis_id INT NOT NULL,
  label VARCHAR(60) NOT NULL,
  tipe ENUM('teks','angka','pilihan','checkbox','file') NOT NULL,
  wajib BOOLEAN NOT NULL DEFAULT TRUE,
  urutan INT NOT NULL,
  FOREIGN KEY (jenis_id) REFERENCES jenis_pendaftaran(id)
);

CREATE TABLE event_field_opsi (
  id INT AUTO_INCREMENT PRIMARY KEY,
  field_id INT NOT NULL,
  teks VARCHAR(80) NOT NULL,
  FOREIGN KEY (field_id) REFERENCES event_fields(id)
);

CREATE TABLE pendaftaran (
  id INT AUTO_INCREMENT PRIMARY KEY,
  jenis_id INT NOT NULL,
  user_id INT NOT NULL,
  nama_tampil VARCHAR(60) NOT NULL,
  status ENUM('menunggu_bayar','menunggu_approval','disetujui','ditolak','kedaluwarsa','dibatalkan','diblokir') NOT NULL,
  harga_saat_daftar INT,
  batas_bayar DATETIME,
  alasan VARCHAR(300),
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- 1 kalau pendaftaran masih aktif, NULL kalau tidak. Membatasi satu pendaftaran aktif per jenis.
  penanda_aktif INT AS (IF(status IN ('menunggu_bayar','menunggu_approval','disetujui'), 1, NULL)) PERSISTENT,
  UNIQUE (jenis_id, user_id, penanda_aktif),
  FOREIGN KEY (jenis_id) REFERENCES jenis_pendaftaran(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE pendaftaran_jawaban (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pendaftaran_id INT NOT NULL,
  field_id INT NOT NULL,
  nilai TEXT,
  UNIQUE (pendaftaran_id, field_id),
  FOREIGN KEY (pendaftaran_id) REFERENCES pendaftaran(id),
  FOREIGN KEY (field_id) REFERENCES event_fields(id)
);

CREATE TABLE pendaftaran_jawaban_opsi (
  jawaban_id INT NOT NULL,
  opsi_id INT NOT NULL,
  PRIMARY KEY (jawaban_id, opsi_id),
  FOREIGN KEY (jawaban_id) REFERENCES pendaftaran_jawaban(id),
  FOREIGN KEY (opsi_id) REFERENCES event_field_opsi(id)
);

CREATE TABLE bukti_bayar (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pendaftaran_id INT NOT NULL,
  gambar_path VARCHAR(255) NOT NULL,
  status ENUM('menunggu','diterima','ditolak') NOT NULL DEFAULT 'menunggu',
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (pendaftaran_id) REFERENCES pendaftaran(id)
);

CREATE TABLE tiket (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pendaftaran_id INT NOT NULL UNIQUE,
  kode CHAR(6) NOT NULL UNIQUE,
  status ENUM('valid','terpakai','hangus') NOT NULL DEFAULT 'valid',
  cekin_pada DATETIME,
  cekin_oleh INT,
  FOREIGN KEY (pendaftaran_id) REFERENCES pendaftaran(id),
  FOREIGN KEY (cekin_oleh) REFERENCES users(id)
);

-- event_id terisi = postingan acara (bertombol daftar / lihat acara).
CREATE TABLE postingan (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  event_id INT,
  isi TEXT NOT NULL,
  tersembunyi BOOLEAN NOT NULL DEFAULT FALSE,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (event_id) REFERENCES events(id)
);

CREATE TABLE postingan_media (
  id INT AUTO_INCREMENT PRIMARY KEY,
  postingan_id INT NOT NULL,
  path VARCHAR(255) NOT NULL,
  urutan INT NOT NULL DEFAULT 1,
  FOREIGN KEY (postingan_id) REFERENCES postingan(id)
);

CREATE TABLE laporan (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pelapor_id INT NOT NULL,
  postingan_id INT,
  user_id INT,
  event_id INT,
  alasan VARCHAR(300) NOT NULL,
  status ENUM('baru','ditutup') NOT NULL DEFAULT 'baru',
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Tepat satu sasaran.
  CHECK ((postingan_id IS NOT NULL) + (user_id IS NOT NULL) + (event_id IS NOT NULL) = 1),
  FOREIGN KEY (pelapor_id) REFERENCES users(id),
  FOREIGN KEY (postingan_id) REFERENCES postingan(id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (event_id) REFERENCES events(id)
);

CREATE TABLE log_moderasi (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NOT NULL,
  tindakan VARCHAR(60) NOT NULL,
  sasaran_tipe VARCHAR(20) NOT NULL,
  sasaran_id INT NOT NULL,
  alasan VARCHAR(300) NOT NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES users(id)
);

-- Komentar, suka, dan simpan (Versi 1).
CREATE TABLE komentar (
  id INT AUTO_INCREMENT PRIMARY KEY,
  postingan_id INT NOT NULL,
  user_id INT NOT NULL,
  induk_id INT, -- terisi kalau balasan
  isi VARCHAR(300) NOT NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (postingan_id) REFERENCES postingan(id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (induk_id) REFERENCES komentar(id)
);

CREATE TABLE suka (
  postingan_id INT NOT NULL,
  user_id INT NOT NULL,
  PRIMARY KEY (postingan_id, user_id),
  FOREIGN KEY (postingan_id) REFERENCES postingan(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE simpan (
  postingan_id INT NOT NULL,
  user_id INT NOT NULL,
  PRIMARY KEY (postingan_id, user_id),
  FOREIGN KEY (postingan_id) REFERENCES postingan(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

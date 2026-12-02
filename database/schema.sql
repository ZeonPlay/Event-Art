-- EventArt V1 production schema for MariaDB.
-- Import from the repository root: sudo mariadb < database/schema.sql
-- Intended for a fresh/empty EventArt database. It does not migrate old schemas.

CREATE DATABASE IF NOT EXISTS eventart
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE eventart;

CREATE TABLE IF NOT EXISTS pengguna (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(60) NOT NULL,
  username VARCHAR(24) NOT NULL UNIQUE,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  bio VARCHAR(160) NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  wajib_ganti_sandi TINYINT(1) NOT NULL DEFAULT 0,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  diubah_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS peran (
  id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(20) NOT NULL UNIQUE
) ENGINE=InnoDB;

INSERT IGNORE INTO peran (nama) VALUES
  ('pengguna'), ('penyelenggara'), ('admin'), ('super_admin');

CREATE TABLE IF NOT EXISTS pengguna_peran (
  user_id INT UNSIGNED NOT NULL,
  role_id TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES pengguna(id),
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES peran(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS verifikasi_penyelenggara (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  deskripsi TEXT NOT NULL,
  bukti_path VARCHAR(255) NOT NULL,
  status ENUM('menunggu','disetujui','ditolak','ditolak_permanen') NOT NULL DEFAULT 'menunggu',
  peninjau_id INT UNSIGNED NULL,
  alasan VARCHAR(300) NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ditinjau_pada DATETIME NULL,
  INDEX idx_verifikasi_status (status, dibuat_pada),
  CONSTRAINT fk_verifikasi_user FOREIGN KEY (user_id) REFERENCES pengguna(id),
  CONSTRAINT fk_verifikasi_reviewer FOREIGN KEY (peninjau_id) REFERENCES pengguna(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS kategori_acara (
  id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(40) NOT NULL UNIQUE
) ENGINE=InnoDB;

INSERT IGNORE INTO kategori_acara (nama) VALUES
  ('Musik'), ('Seni'), ('Pop culture'), ('Komunitas'), ('Pasar kreatif');

CREATE TABLE IF NOT EXISTS acara (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pemilik_id INT UNSIGNED NOT NULL,
  kategori_id SMALLINT UNSIGNED NOT NULL,
  judul VARCHAR(80) NOT NULL,
  deskripsi TEXT NULL,
  poster_path VARCHAR(255) NULL,
  mulai_pada DATETIME NOT NULL,
  zona_waktu ENUM('WIB','WITA','WIT') NOT NULL DEFAULT 'WIB',
  provinsi VARCHAR(60) NOT NULL,
  kota VARCHAR(60) NOT NULL,
  tempat VARCHAR(100) NOT NULL,
  aturan_refund VARCHAR(500) NULL,
  dibatalkan_pada DATETIME NULL,
  alasan_pembatalan VARCHAR(300) NULL,
  dihapus_pada DATETIME NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  diubah_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_events_date (mulai_pada),
  INDEX idx_events_owner (pemilik_id, dibuat_pada),
  CONSTRAINT fk_events_owner FOREIGN KEY (pemilik_id) REFERENCES pengguna(id),
  CONSTRAINT fk_events_category FOREIGN KEY (kategori_id) REFERENCES kategori_acara(id)
) ENGINE=InnoDB;

-- Acara tanpa jenis_pendaftaran berarti bebas datang / tanpa tiket.
CREATE TABLE IF NOT EXISTS jenis_pendaftaran (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_id INT UNSIGNED NOT NULL,
  nama VARCHAR(60) NOT NULL,
  berbayar TINYINT(1) NOT NULL DEFAULT 0,
  harga INT UNSIGNED NULL,
  kuota INT UNSIGNED NULL,
  qris_path VARCHAR(255) NULL,
  tutup_jam_sebelum SMALLINT UNSIGNED NOT NULL DEFAULT 12,
  ditutup TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_jenis_event_nama (event_id, nama),
  INDEX idx_jenis_event (event_id),
  CONSTRAINT chk_jenis_harga CHECK (
    (berbayar = 1 AND harga IS NOT NULL AND harga > 0) OR
    (berbayar = 0 AND harga IS NULL)
  ),
  CONSTRAINT chk_jenis_kuota CHECK (kuota IS NULL OR kuota > 0),
  CONSTRAINT fk_jenis_event FOREIGN KEY (event_id) REFERENCES acara(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pertanyaan_pendaftaran (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  jenis_id INT UNSIGNED NOT NULL,
  label VARCHAR(60) NOT NULL,
  tipe ENUM('teks','angka','pilihan','checkbox') NOT NULL,
  wajib TINYINT(1) NOT NULL DEFAULT 1,
  urutan SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  INDEX idx_event_fields_order (jenis_id, urutan),
  CONSTRAINT fk_event_fields_type FOREIGN KEY (jenis_id) REFERENCES jenis_pendaftaran(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS opsi_pertanyaan (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  field_id INT UNSIGNED NOT NULL,
  teks VARCHAR(80) NOT NULL,
  UNIQUE KEY uq_option_text (field_id, teks),
  CONSTRAINT fk_event_field_options FOREIGN KEY (field_id) REFERENCES pertanyaan_pendaftaran(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pendaftaran (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  jenis_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  nama_tampil VARCHAR(60) NOT NULL,
  status ENUM('menunggu_bayar','menunggu_approval','disetujui','ditolak','kedaluwarsa','dibatalkan','diblokir') NOT NULL,
  harga_saat_daftar INT UNSIGNED NULL,
  batas_bayar DATETIME NULL,
  alasan VARCHAR(300) NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  diubah_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  -- Hold kuota selama belum dibayar, menunggu approval, atau sudah disetujui.
  penanda_aktif TINYINT AS (
    CASE WHEN status IN ('menunggu_bayar','menunggu_approval','disetujui') THEN 1 ELSE NULL END
  ) PERSISTENT,
  UNIQUE KEY uq_registration_active (jenis_id, user_id, penanda_aktif),
  INDEX idx_registration_type_status (jenis_id, status),
  INDEX idx_registration_user (user_id, dibuat_pada),
  CONSTRAINT fk_registration_type FOREIGN KEY (jenis_id) REFERENCES jenis_pendaftaran(id),
  CONSTRAINT fk_registration_user FOREIGN KEY (user_id) REFERENCES pengguna(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS jawaban_pendaftaran (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pendaftaran_id BIGINT UNSIGNED NOT NULL,
  field_id INT UNSIGNED NOT NULL,
  nilai TEXT NULL,
  UNIQUE KEY uq_registration_answer (pendaftaran_id, field_id),
  CONSTRAINT fk_answer_registration FOREIGN KEY (pendaftaran_id) REFERENCES pendaftaran(id),
  CONSTRAINT fk_answer_field FOREIGN KEY (field_id) REFERENCES pertanyaan_pendaftaran(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS jawaban_opsi (
  jawaban_id BIGINT UNSIGNED NOT NULL,
  opsi_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (jawaban_id, opsi_id),
  CONSTRAINT fk_answer_option_answer FOREIGN KEY (jawaban_id) REFERENCES jawaban_pendaftaran(id),
  CONSTRAINT fk_answer_option_option FOREIGN KEY (opsi_id) REFERENCES opsi_pertanyaan(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bukti_pembayaran (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pendaftaran_id BIGINT UNSIGNED NOT NULL,
  gambar_path VARCHAR(255) NOT NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bukti_per_pendaftaran (pendaftaran_id),
  CONSTRAINT fk_payment_registration FOREIGN KEY (pendaftaran_id) REFERENCES pendaftaran(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tiket (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pendaftaran_id BIGINT UNSIGNED NOT NULL UNIQUE,
  kode CHAR(6) NOT NULL UNIQUE,
  cekin_pada DATETIME NULL,
  cekin_oleh INT UNSIGNED NULL,
  CONSTRAINT fk_ticket_registration FOREIGN KEY (pendaftaran_id) REFERENCES pendaftaran(id),
  CONSTRAINT fk_ticket_checker FOREIGN KEY (cekin_oleh) REFERENCES pengguna(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS postingan (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  event_id INT UNSIGNED NULL,
  isi TEXT NOT NULL,
  tersembunyi TINYINT(1) NOT NULL DEFAULT 0,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_posts_feed (tersembunyi, dibuat_pada),
  INDEX idx_posts_user (user_id, dibuat_pada),
  CONSTRAINT fk_post_user FOREIGN KEY (user_id) REFERENCES pengguna(id),
  CONSTRAINT fk_post_event FOREIGN KEY (event_id) REFERENCES acara(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS media_postingan (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  postingan_id BIGINT UNSIGNED NOT NULL,
  path VARCHAR(255) NOT NULL,
  urutan SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  CONSTRAINT fk_post_media FOREIGN KEY (postingan_id) REFERENCES postingan(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS komentar (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  postingan_id BIGINT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  isi VARCHAR(300) NOT NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_comments_post (postingan_id, dibuat_pada),
  CONSTRAINT fk_comment_post FOREIGN KEY (postingan_id) REFERENCES postingan(id),
  CONSTRAINT fk_comment_user FOREIGN KEY (user_id) REFERENCES pengguna(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS suka_postingan (
  postingan_id BIGINT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (postingan_id, user_id),
  CONSTRAINT fk_like_post FOREIGN KEY (postingan_id) REFERENCES postingan(id),
  CONSTRAINT fk_like_user FOREIGN KEY (user_id) REFERENCES pengguna(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS simpan_postingan (
  postingan_id BIGINT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (postingan_id, user_id),
  CONSTRAINT fk_save_post FOREIGN KEY (postingan_id) REFERENCES postingan(id),
  CONSTRAINT fk_save_user FOREIGN KEY (user_id) REFERENCES pengguna(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS laporan (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pelapor_id INT UNSIGNED NOT NULL,
  postingan_id BIGINT UNSIGNED NULL,
  user_id INT UNSIGNED NULL,
  event_id INT UNSIGNED NULL,
  alasan VARCHAR(300) NOT NULL,
  status ENUM('baru','ditutup') NOT NULL DEFAULT 'baru',
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_reports_status (status, dibuat_pada),
  CONSTRAINT chk_report_one_target CHECK (
    (postingan_id IS NOT NULL) + (user_id IS NOT NULL) + (event_id IS NOT NULL) = 1
  ),
  CONSTRAINT fk_reporter FOREIGN KEY (pelapor_id) REFERENCES pengguna(id),
  CONSTRAINT fk_report_post FOREIGN KEY (postingan_id) REFERENCES postingan(id),
  CONSTRAINT fk_report_user FOREIGN KEY (user_id) REFERENCES pengguna(id),
  CONSTRAINT fk_report_event FOREIGN KEY (event_id) REFERENCES acara(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS log_moderasi (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  admin_id INT UNSIGNED NOT NULL,
  tindakan VARCHAR(60) NOT NULL,
  sasaran_tipe VARCHAR(20) NOT NULL,
  sasaran_id BIGINT UNSIGNED NOT NULL,
  alasan VARCHAR(300) NOT NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_moderation_time (dibuat_pada),
  CONSTRAINT fk_moderation_actor FOREIGN KEY (admin_id) REFERENCES pengguna(id)
) ENGINE=InnoDB;

-- =====================================================================
-- EventArt Versi 1: skema database MariaDB
-- =====================================================================
-- Penjelasan tiap tabel dan relasinya ada di docs/DATABASE.md.
--
-- Kesepakatan:
--   * Nama tabel dan kolom memakai bahasa Indonesia, huruf kecil, garis bawah.
--   * Setiap tabel punya kunci primer. Kunci asing selalu berakhiran _id.
--   * Semua waktu (DATETIME) disimpan dalam UTC. Zona waktu acara (WIB/WITA/WIT)
--     hanya dipakai untuk tampilan.
--   * Nilai yang bisa dihitung TIDAK disimpan (sisa kuota, jumlah suka,
--     status tiket), supaya tidak ada data ganda (3NF).
--
-- Jalankan lewat: npm run db:siapkan   (menghapus dan membuat ulang semua tabel)
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS log_moderasi, laporan, blokir, mengikuti, simpanan, suka_komentar,
  suka_postingan, komentar, postingan, tiket, jawaban_pendaftaran, pendaftaran,
  opsi_pertanyaan, pertanyaan, jenis_pendaftaran, acara, kota, provinsi, kategori,
  pengajuan_verifikasi, sesi, pengguna;

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- 1. AKUN
-- ---------------------------------------------------------------------

-- Satu baris = satu akun. Peran disimpan langsung karena satu akun hanya
-- punya satu peran (admin memakai akun terpisah untuk ikut acara).
CREATE TABLE pengguna (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nama              VARCHAR(60)  NOT NULL,
  username          VARCHAR(16)  NOT NULL,
  email             VARCHAR(120) NOT NULL,
  kata_sandi_hash   VARCHAR(255) NULL,      -- NULL = akun dibuat lewat Google dan belum punya kata sandi
  google_id         VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NULL,   -- id tetap dari Google (sub); NULL = belum disambungkan
  bio               VARCHAR(160) NULL,
  foto_path         VARCHAR(255) NULL,      -- foto profil; NULL = avatar inisial
  peran             ENUM('pengguna','penyelenggara','admin','super_admin') NOT NULL DEFAULT 'pengguna',
  aktif             BOOLEAN      NOT NULL DEFAULT TRUE,
  wajib_ganti_sandi BOOLEAN      NOT NULL DEFAULT FALSE,
  dibuat_pada       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_pengguna_username UNIQUE (username),
  CONSTRAINT uq_pengguna_email    UNIQUE (email),
  CONSTRAINT uq_pengguna_google   UNIQUE (google_id),
  CONSTRAINT ck_pengguna_masuk    CHECK (kata_sandi_hash IS NOT NULL OR google_id IS NOT NULL),
  CONSTRAINT ck_pengguna_username CHECK (username REGEXP '^[a-z0-9._]{3,16}$')
) ENGINE=InnoDB;

-- Sesi login. Browser hanya memegang token acak; yang disimpan di sini
-- hanya hash SHA-256-nya, jadi bocornya tabel ini tidak membocorkan sesi.
CREATE TABLE sesi (
  token_hash       CHAR(64)     NOT NULL PRIMARY KEY,
  pengguna_id      INT UNSIGNED NOT NULL,
  kedaluwarsa_pada DATETIME     NOT NULL,
  dibuat_pada      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sesi_pengguna FOREIGN KEY (pengguna_id) REFERENCES pengguna(id) ON DELETE CASCADE,
  INDEX ix_sesi_pengguna (pengguna_id)
) ENGINE=InnoDB;

-- Pengajuan menjadi Penyelenggara. Siapa admin yang meninjau, kapan, dan
-- alasannya tidak disimpan di sini, tetapi di log_moderasi (sasaran_pengajuan_id),
-- supaya tidak tercatat dua kali.
CREATE TABLE pengajuan_verifikasi (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pengguna_id INT UNSIGNED NOT NULL,
  deskripsi   TEXT         NOT NULL,
  bukti_path  VARCHAR(255) NOT NULL,
  status      ENUM('menunggu','disetujui','ditolak','ditolak_permanen') NOT NULL DEFAULT 'menunggu',
  dibuat_pada DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_verifikasi_pengguna FOREIGN KEY (pengguna_id) REFERENCES pengguna(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. ACARA
-- ---------------------------------------------------------------------

CREATE TABLE kategori (
  id   TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kode VARCHAR(20) NOT NULL,   -- dipakai untuk filter di halaman Acara, mis. 'musik'
  nama VARCHAR(40) NOT NULL,
  CONSTRAINT uq_kategori_kode UNIQUE (kode)
) ENGINE=InnoDB;

-- Provinsi dan kota dipisah: kota menentukan provinsinya. Kalau keduanya
-- disimpan di tabel acara, provinsi bergantung pada kota, bukan pada acara
-- (ketergantungan transitif, melanggar 3NF).
CREATE TABLE provinsi (
  id   TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(60) NOT NULL,
  CONSTRAINT uq_provinsi_nama UNIQUE (nama)
) ENGINE=InnoDB;

-- Kota diisi bertahap: dibuat otomatis saat penyelenggara mengetik kota baru.
CREATE TABLE kota (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provinsi_id TINYINT UNSIGNED NOT NULL,
  nama        VARCHAR(60) NOT NULL,
  CONSTRAINT uq_kota UNIQUE (provinsi_id, nama),
  CONSTRAINT fk_kota_provinsi FOREIGN KEY (provinsi_id) REFERENCES provinsi(id)
) ENGINE=InnoDB;

CREATE TABLE acara (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  penyelenggara_id INT UNSIGNED NOT NULL,
  kategori_id      TINYINT UNSIGNED NOT NULL,
  kota_id          INT UNSIGNED NOT NULL,
  judul            VARCHAR(80)  NOT NULL,
  deskripsi        TEXT         NULL,
  poster_path      VARCHAR(255) NULL,
  tempat           VARCHAR(100) NOT NULL,       -- nama gedung / lokasi
  mulai_pada       DATETIME     NOT NULL,       -- UTC
  zona_waktu       ENUM('WIB','WITA','WIT') NOT NULL,
  aturan_refund    VARCHAR(500) NULL,
  dibatalkan_pada  DATETIME     NULL,           -- terisi = acara dibatalkan
  dihapus_pada     DATETIME     NULL,           -- terisi = disembunyikan (sudah ada pendaftar)
  dibuat_pada      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_acara_penyelenggara FOREIGN KEY (penyelenggara_id) REFERENCES pengguna(id),
  CONSTRAINT fk_acara_kategori      FOREIGN KEY (kategori_id)      REFERENCES kategori(id),
  CONSTRAINT fk_acara_kota          FOREIGN KEY (kota_id)          REFERENCES kota(id),
  CONSTRAINT ck_acara_hapus_setelah_batal CHECK (dihapus_pada IS NULL OR dibatalkan_pada IS NOT NULL),
  INDEX ix_acara_mulai (mulai_pada)
) ENGINE=InnoDB;

-- Pilihan daftar dalam satu acara (Lomba Cosplay, Daftar Stan, ...).
-- Acara tanpa baris di sini = bebas datang (tanpa tiket).
--   harga NULL             -> gratis (ditutup 24 jam sebelum acara)
--   kuota NULL             -> tanpa batas
--   tutup_jam_sebelum      -> hanya untuk berbayar (bawaan 12 jam)
CREATE TABLE jenis_pendaftaran (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  acara_id          INT UNSIGNED NOT NULL,
  nama              VARCHAR(60)  NOT NULL,
  harga             INT UNSIGNED NULL,
  kuota             INT UNSIGNED NULL,
  tutup_jam_sebelum SMALLINT UNSIGNED NULL,
  jam_mulai         TIME         NULL,
  jam_selesai       TIME         NULL,
  qris_path         VARCHAR(255) NULL,
  ditutup           BOOLEAN      NOT NULL DEFAULT FALSE,
  CONSTRAINT uq_jenis_nama UNIQUE (acara_id, nama),
  CONSTRAINT fk_jenis_acara FOREIGN KEY (acara_id) REFERENCES acara(id) ON DELETE CASCADE,
  CONSTRAINT ck_jenis_harga CHECK (harga IS NULL OR harga > 0),
  CONSTRAINT ck_jenis_kuota CHECK (kuota IS NULL OR kuota > 0),
  CONSTRAINT ck_jenis_tutup CHECK ((harga IS NULL AND tutup_jam_sebelum IS NULL)
                                OR (harga IS NOT NULL AND tutup_jam_sebelum >= 1)),
  CONSTRAINT ck_jenis_jam CHECK (jam_selesai IS NULL OR (jam_mulai IS NOT NULL AND jam_selesai > jam_mulai))
) ENGINE=InnoDB;

-- Pertanyaan tambahan di formulir satu jenis pendaftaran.
-- Nama tampil selalu ditanyakan, jadi tidak perlu dibuat di sini.
CREATE TABLE pertanyaan (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  jenis_pendaftaran_id INT UNSIGNED NOT NULL,
  label                VARCHAR(60)  NOT NULL,
  tipe                 ENUM('teks','angka','pilihan','checkbox','file') NOT NULL,
  wajib                BOOLEAN      NOT NULL DEFAULT TRUE,
  urutan               TINYINT UNSIGNED NOT NULL,
  CONSTRAINT uq_pertanyaan_urutan UNIQUE (jenis_pendaftaran_id, urutan),
  CONSTRAINT fk_pertanyaan_jenis FOREIGN KEY (jenis_pendaftaran_id) REFERENCES jenis_pendaftaran(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Pilihan jawaban untuk pertanyaan bertipe 'pilihan' (hanya boleh pilih satu).
CREATE TABLE opsi_pertanyaan (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pertanyaan_id INT UNSIGNED NOT NULL,
  teks          VARCHAR(80)  NOT NULL,
  urutan        TINYINT UNSIGNED NOT NULL,
  CONSTRAINT uq_opsi_urutan UNIQUE (pertanyaan_id, urutan),
  CONSTRAINT fk_opsi_pertanyaan FOREIGN KEY (pertanyaan_id) REFERENCES pertanyaan(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. PENDAFTARAN DAN TIKET
-- ---------------------------------------------------------------------

-- Satu baris = satu kali mendaftar.
--   status            : menunggu_approval -> disetujui / ditolak.
--   bukti_bayar_path  : bukti transfer QRIS, wajib untuk jenis berbayar
--                       (dikirim bersamaan dengan formulir daftar).
--   penanda_aktif     : kolom hitungan, 1 untuk status yang menahan kuota,
--                       NULL untuk 'ditolak'. Dengan UNIQUE di bawah, satu akun
--                       hanya bisa punya satu pendaftaran aktif per jenis,
--                       tetapi boleh daftar ulang setelah ditolak.
-- Harga tidak disalin ke sini: harga jenis tidak bisa diubah setelah acara terbit.
CREATE TABLE pendaftaran (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  jenis_pendaftaran_id INT UNSIGNED NOT NULL,
  pengguna_id          INT UNSIGNED NOT NULL,
  nama_tampil          VARCHAR(60)  NOT NULL,
  status               ENUM('menunggu_approval','disetujui','ditolak') NOT NULL DEFAULT 'menunggu_approval',
  bukti_bayar_path     VARCHAR(255) NULL,
  alasan_penolakan     VARCHAR(300) NULL,
  dibuat_pada          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  penanda_aktif        TINYINT AS (IF(status IN ('menunggu_approval','disetujui'), 1, NULL)) PERSISTENT,
  CONSTRAINT uq_pendaftaran_aktif UNIQUE (jenis_pendaftaran_id, pengguna_id, penanda_aktif),
  CONSTRAINT fk_pendaftaran_jenis    FOREIGN KEY (jenis_pendaftaran_id) REFERENCES jenis_pendaftaran(id),
  CONSTRAINT fk_pendaftaran_pengguna FOREIGN KEY (pengguna_id)          REFERENCES pengguna(id),
  CONSTRAINT ck_pendaftaran_alasan CHECK (status <> 'ditolak' OR alasan_penolakan IS NOT NULL),
  INDEX ix_pendaftaran_status (status)
) ENGINE=InnoDB;

-- Jawaban pertanyaan formulir. Satu jawaban per pertanyaan per pendaftaran.
--   teks/angka/checkbox -> nilai
--   pilihan             -> opsi_id
--   file                -> berkas_path
CREATE TABLE jawaban_pendaftaran (
  pendaftaran_id INT UNSIGNED NOT NULL,
  pertanyaan_id  INT UNSIGNED NOT NULL,
  nilai          VARCHAR(500) NULL,
  opsi_id        INT UNSIGNED NULL,
  berkas_path    VARCHAR(255) NULL,
  PRIMARY KEY (pendaftaran_id, pertanyaan_id),
  CONSTRAINT fk_jawaban_pendaftaran FOREIGN KEY (pendaftaran_id) REFERENCES pendaftaran(id) ON DELETE CASCADE,
  CONSTRAINT fk_jawaban_pertanyaan  FOREIGN KEY (pertanyaan_id)  REFERENCES pertanyaan(id),
  CONSTRAINT fk_jawaban_opsi        FOREIGN KEY (opsi_id)        REFERENCES opsi_pertanyaan(id)
) ENGINE=InnoDB;

-- Tiket terbit saat pendaftaran disetujui (1 pendaftaran : 1 tiket).
-- Cek-in hanya bisa dilakukan penyelenggara acaranya, jadi cukup dicatat waktunya.
-- Status tiket TIDAK disimpan, tetapi dihitung:
--   hangus   = acara dibatalkan
--   terpakai = cekin_pada terisi
--   valid    = selain itu
CREATE TABLE tiket (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pendaftaran_id INT UNSIGNED NOT NULL,
  kode           CHAR(6)      NOT NULL,   -- tanpa huruf/angka mirip (O/0, I/1/L)
  dibuat_pada    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  cekin_pada     DATETIME     NULL,
  CONSTRAINT uq_tiket_pendaftaran UNIQUE (pendaftaran_id),
  CONSTRAINT uq_tiket_kode        UNIQUE (kode),
  CONSTRAINT fk_tiket_pendaftaran FOREIGN KEY (pendaftaran_id) REFERENCES pendaftaran(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. MEDIA SOSIAL
-- ---------------------------------------------------------------------

-- Postingan biasa (isi dan/atau gambar) atau postingan acara (acara_id terisi,
-- dibuat otomatis saat acara diterbitkan, satu per acara).
CREATE TABLE postingan (
  id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pengguna_id        INT UNSIGNED NOT NULL,
  acara_id           INT UNSIGNED NULL,       -- terisi = postingan resmi acara itu (tepat satu per acara)
  bahas_acara_id     INT UNSIGNED NULL,       -- terisi = postingan Obrolan yang membahas acara itu (boleh banyak)
  kategori_id        TINYINT UNSIGNED NULL,   -- label topik di bawah postingan biasa
  isi                TEXT         NULL,
  gambar_path        VARCHAR(255) NULL,
  disembunyikan_pada DATETIME     NULL,       -- terisi = disembunyikan admin
  dibuat_pada        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_postingan_acara UNIQUE (acara_id),
  CONSTRAINT fk_postingan_pengguna FOREIGN KEY (pengguna_id) REFERENCES pengguna(id),
  CONSTRAINT fk_postingan_acara    FOREIGN KEY (acara_id)    REFERENCES acara(id) ON DELETE CASCADE,
  CONSTRAINT fk_postingan_bahas    FOREIGN KEY (bahas_acara_id) REFERENCES acara(id) ON DELETE SET NULL,
  CONSTRAINT fk_postingan_kategori FOREIGN KEY (kategori_id) REFERENCES kategori(id),
  CONSTRAINT ck_postingan_isi CHECK (acara_id IS NOT NULL OR isi IS NOT NULL),
  INDEX ix_postingan_waktu (dibuat_pada)
) ENGINE=InnoDB;

-- Komentar; induk_id terisi kalau komentar ini balasan komentar lain.
CREATE TABLE komentar (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  postingan_id INT UNSIGNED NOT NULL,
  pengguna_id  INT UNSIGNED NOT NULL,
  induk_id     INT UNSIGNED NULL,
  isi          VARCHAR(300) NOT NULL,
  dibuat_pada  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_komentar_postingan FOREIGN KEY (postingan_id) REFERENCES postingan(id) ON DELETE CASCADE,
  CONSTRAINT fk_komentar_pengguna  FOREIGN KEY (pengguna_id)  REFERENCES pengguna(id),
  CONSTRAINT fk_komentar_induk     FOREIGN KEY (induk_id)     REFERENCES komentar(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Tabel penghubung (banyak-ke-banyak). Kunci primernya gabungan dua kolom,
-- jadi satu akun hanya bisa menyukai/menyimpan satu postingan sekali.
CREATE TABLE suka_postingan (
  pengguna_id  INT UNSIGNED NOT NULL,
  postingan_id INT UNSIGNED NOT NULL,
  dibuat_pada  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (pengguna_id, postingan_id),
  CONSTRAINT fk_suka_postingan_pengguna FOREIGN KEY (pengguna_id)  REFERENCES pengguna(id),
  CONSTRAINT fk_suka_postingan_postingan FOREIGN KEY (postingan_id) REFERENCES postingan(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE suka_komentar (
  pengguna_id INT UNSIGNED NOT NULL,
  komentar_id INT UNSIGNED NOT NULL,
  dibuat_pada DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (pengguna_id, komentar_id),
  CONSTRAINT fk_suka_komentar_pengguna FOREIGN KEY (pengguna_id) REFERENCES pengguna(id),
  CONSTRAINT fk_suka_komentar_komentar FOREIGN KEY (komentar_id) REFERENCES komentar(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE simpanan (
  pengguna_id  INT UNSIGNED NOT NULL,
  postingan_id INT UNSIGNED NOT NULL,
  dibuat_pada  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (pengguna_id, postingan_id),
  CONSTRAINT fk_simpanan_pengguna  FOREIGN KEY (pengguna_id)  REFERENCES pengguna(id),
  CONSTRAINT fk_simpanan_postingan FOREIGN KEY (postingan_id) REFERENCES postingan(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Pengguna mengikuti pengguna lain (dua kunci asing ke tabel yang sama).
CREATE TABLE mengikuti (
  pengikut_id INT UNSIGNED NOT NULL,
  diikuti_id  INT UNSIGNED NOT NULL,
  dibuat_pada DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (pengikut_id, diikuti_id),
  CONSTRAINT fk_mengikuti_pengikut FOREIGN KEY (pengikut_id) REFERENCES pengguna(id),
  CONSTRAINT fk_mengikuti_diikuti  FOREIGN KEY (diikuti_id)  REFERENCES pengguna(id),
  CONSTRAINT ck_mengikuti_diri CHECK (pengikut_id <> diikuti_id)
) ENGINE=InnoDB;

CREATE TABLE blokir (
  pemblokir_id INT UNSIGNED NOT NULL,
  diblokir_id  INT UNSIGNED NOT NULL,
  dibuat_pada  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (pemblokir_id, diblokir_id),
  CONSTRAINT fk_blokir_pemblokir FOREIGN KEY (pemblokir_id) REFERENCES pengguna(id),
  CONSTRAINT fk_blokir_diblokir  FOREIGN KEY (diblokir_id)  REFERENCES pengguna(id),
  CONSTRAINT ck_blokir_diri CHECK (pemblokir_id <> diblokir_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. MODERASI
-- ---------------------------------------------------------------------

CREATE TABLE laporan (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pelapor_id   INT UNSIGNED NOT NULL,
  postingan_id INT UNSIGNED NULL,          -- NULL = postingannya sudah dihapus (laporan tetap jadi riwayat)
  alasan       VARCHAR(300) NOT NULL,
  status       ENUM('baru','ditutup') NOT NULL DEFAULT 'baru',   -- "disembunyikan" dilihat dari postingan
  dibuat_pada  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_laporan_pelapor   FOREIGN KEY (pelapor_id)   REFERENCES pengguna(id),
  CONSTRAINT fk_laporan_postingan FOREIGN KEY (postingan_id) REFERENCES postingan(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Setiap tindakan admin wajib beralasan dan tercatat di sini.
-- Sasaran tindakan ditunjuk oleh TEPAT SATU kolom sasaran_*_id, supaya
-- setiap sasaran tetap punya kunci asing sungguhan.
CREATE TABLE log_moderasi (
  id                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  admin_id              INT UNSIGNED NOT NULL,
  tindakan              ENUM('verifikasi_disetujui','verifikasi_ditolak','verifikasi_ditolak_permanen',
                             'postingan_disembunyikan','postingan_ditampilkan','postingan_dihapus','laporan_ditutup',
                             'akun_dinonaktifkan','akun_diaktifkan','admin_ditambahkan','admin_dicabut') NOT NULL,
  sasaran_pengguna_id   INT UNSIGNED NULL,
  sasaran_pengajuan_id  INT UNSIGNED NULL,
  sasaran_laporan_id    INT UNSIGNED NULL,
  alasan                VARCHAR(300) NOT NULL,
  dibuat_pada           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_log_admin    FOREIGN KEY (admin_id)             REFERENCES pengguna(id),
  CONSTRAINT fk_log_pengguna FOREIGN KEY (sasaran_pengguna_id)  REFERENCES pengguna(id),
  CONSTRAINT fk_log_pengajuan FOREIGN KEY (sasaran_pengajuan_id) REFERENCES pengajuan_verifikasi(id),
  CONSTRAINT fk_log_laporan  FOREIGN KEY (sasaran_laporan_id)   REFERENCES laporan(id),
  CONSTRAINT ck_log_satu_sasaran CHECK (
    (sasaran_pengguna_id IS NOT NULL) + (sasaran_pengajuan_id IS NOT NULL) + (sasaran_laporan_id IS NOT NULL) = 1)
) ENGINE=InnoDB;

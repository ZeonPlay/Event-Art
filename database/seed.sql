-- Data awal yang WAJIB ada: kategori acara dan daftar provinsi.
-- Akun Super Admin dibuat terpisah lewat: npm run super-admin
-- (kata sandi harus di-hash oleh aplikasi, jadi tidak bisa ditulis di SQL).

SET NAMES utf8mb4;

INSERT INTO kategori (kode, nama, keterangan) VALUES
  ('musik',     'Musik',         'Temukan gigs dan konser'),
  ('seni',      'Seni',          'Karya dan pameran'),
  ('pop',       'Pop culture',   'Cosplay, komik, dan anime'),
  ('komunitas', 'Komunitas',     'Kumpul, belajar, dan berbagi'),
  ('pasar',     'Pasar kreatif', 'Zine, print, dan tenant');

-- 38 provinsi di Indonesia.
INSERT INTO provinsi (nama) VALUES
  ('Aceh'), ('Sumatera Utara'), ('Sumatera Barat'), ('Riau'), ('Kepulauan Riau'),
  ('Jambi'), ('Sumatera Selatan'), ('Kepulauan Bangka Belitung'), ('Bengkulu'), ('Lampung'),
  ('DKI Jakarta'), ('Banten'), ('Jawa Barat'), ('Jawa Tengah'), ('DI Yogyakarta'),
  ('Jawa Timur'), ('Bali'), ('Nusa Tenggara Barat'), ('Nusa Tenggara Timur'),
  ('Kalimantan Barat'), ('Kalimantan Tengah'), ('Kalimantan Selatan'), ('Kalimantan Timur'),
  ('Kalimantan Utara'), ('Sulawesi Utara'), ('Gorontalo'), ('Sulawesi Tengah'),
  ('Sulawesi Barat'), ('Sulawesi Selatan'), ('Sulawesi Tenggara'), ('Maluku'),
  ('Maluku Utara'), ('Papua'), ('Papua Barat'), ('Papua Barat Daya'), ('Papua Tengah'),
  ('Papua Pegunungan'), ('Papua Selatan');

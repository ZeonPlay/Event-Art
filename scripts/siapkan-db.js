/**
 * Membuat ulang semua tabel (database/skema.sql) dan mengisi data awal (database/seed.sql).
 * PERINGATAN: semua data lama di database terhapus. Pakai --ya kalau sudah ada akun.
 */
import { readFile } from 'node:fs/promises';
import { sambung } from './koneksi.js';

const conn = await sambung({ multipleStatements: true });
try {
  const [{ ada }] = await conn.query(
    "SELECT COUNT(*) AS ada FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'pengguna'");
  if (ada) {
    const [{ jumlah }] = await conn.query('SELECT COUNT(*) AS jumlah FROM pengguna');
    if (jumlah && !process.argv.includes('--ya')) {
      console.error(`Database sudah berisi ${jumlah} akun. Semua data akan TERHAPUS.`);
      console.error('Kalau memang ingin mengulang dari nol, jalankan: npm run db:siapkan -- --ya');
      process.exit(1);
    }
  }
  // Path ditulis tetap (bukan dirakit dari variabel): hanya dua berkas ini yang dijalankan.
  const BERKAS_SQL = [
    ['skema.sql', new URL('../database/skema.sql', import.meta.url)],
    ['seed.sql', new URL('../database/seed.sql', import.meta.url)]
  ];
  for (const [nama, lokasi] of BERKAS_SQL) {
    await conn.query(await readFile(lokasi, 'utf8'));
    console.log(`✓ database/${nama}`);
  }
  console.log('Database siap. Lanjut: npm run super-admin');
} finally {
  await conn.end();
}

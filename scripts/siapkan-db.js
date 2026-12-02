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
  for (const berkas of ['skema.sql', 'seed.sql']) {
    await conn.query(await readFile(new URL(`../database/${berkas}`, import.meta.url), 'utf8'));
    console.log(`✓ database/${berkas}`);
  }
  console.log('Database siap. Lanjut: npm run super-admin');
} finally {
  await conn.end();
}

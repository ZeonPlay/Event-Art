/**
 * Reset kata sandi pengguna yang lupa sandi.
 *   npm run reset-sandi -- budi            (username atau email)
 * Kata sandi sementara dicetak sekali di layar, wajib diganti saat login berikutnya,
 * dan semua sesi lama pengguna itu dicabut.
 */
import { sambung } from './koneksi.js';
import { hashSandi, sandiAcak } from '../server/sandi.js';

const login = process.argv[2]?.trim().toLowerCase();
if (!login) {
  console.error('Pemakaian: npm run reset-sandi -- <username atau email>');
  process.exit(1);
}

const conn = await sambung();
try {
  const [p] = await conn.query('SELECT id, username, aktif FROM pengguna WHERE username = ? OR email = ?', [login, login]);
  if (!p) {
    console.error(`Pengguna "${login}" tidak ditemukan.`);
    process.exit(1);
  }
  const sandi = sandiAcak();
  await conn.beginTransaction();
  await conn.query('UPDATE pengguna SET kata_sandi_hash = ?, wajib_ganti_sandi = TRUE WHERE id = ?',
    [await hashSandi(sandi), p.id]);
  await conn.query('DELETE FROM sesi WHERE pengguna_id = ?', [p.id]);
  await conn.commit();
  console.log(`✓ Kata sandi @${p.username} direset.`);
  console.log(`  Kata sandi sementara: ${sandi}`);
  console.log('  Berikan ke pengguna lewat jalur pribadi; wajib diganti saat login.');
  if (!p.aktif) console.log('  Catatan: akun ini sedang nonaktif, aktifkan dulu di Area admin.');
} finally {
  await conn.end();
}

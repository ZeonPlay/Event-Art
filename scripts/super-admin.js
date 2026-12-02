/**
 * Membuat akun Super Admin (hanya boleh satu).
 *   npm run super-admin -- --nama "Zeon" --username zeon --email kamu@contoh.com
 * Kata sandi sementara dicetak sekali di layar dan wajib diganti saat login pertama.
 */
import { parseArgs } from 'node:util';
import { sambung } from './koneksi.js';
import { hashSandi, sandiAcak } from '../server/sandi.js';

const { values } = parseArgs({
  options: { nama: { type: 'string' }, username: { type: 'string' }, email: { type: 'string' } }
});
const nama = values.nama?.trim();
const username = values.username?.trim().toLowerCase();
const email = values.email?.trim().toLowerCase();
if (!nama || !username || !email) {
  console.error('Pemakaian: npm run super-admin -- --nama "Nama" --username nama_user --email email@contoh.com');
  process.exit(1);
}
if (!/^[a-z0-9._]{3,24}$/.test(username)) {
  console.error('Username harus 3–24 karakter: huruf kecil, angka, titik, atau garis bawah');
  process.exit(1);
}

const conn = await sambung();
try {
  const [ada] = await conn.query("SELECT username FROM pengguna WHERE peran = 'super_admin'");
  if (ada) {
    console.error(`Super Admin sudah ada (@${ada.username}).`);
    process.exit(1);
  }
  const sandi = sandiAcak();
  await conn.query(
    "INSERT INTO pengguna (nama, username, email, kata_sandi_hash, peran, wajib_ganti_sandi) VALUES (?, ?, ?, ?, 'super_admin', TRUE)",
    [nama, username, email, await hashSandi(sandi)]);
  console.log(`✓ Super Admin @${username} dibuat.`);
  console.log(`  Kata sandi sementara: ${sandi}`);
  console.log('  Simpan sekarang; kata sandi ini wajib diganti saat login pertama.');
} finally {
  await conn.end();
}

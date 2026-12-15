/** Hash kata sandi memakai scrypt bawaan Node (tanpa modul native). Tidak menyentuh database. */
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { galat } from './galat.js';

const scrypt = promisify(scryptCb);
const PARAM = { N: 16384, r: 8, p: 1 };

export async function hashSandi(sandi) {
  const garam = randomBytes(16);
  const hasil = await scrypt(sandi, garam, 64, PARAM);
  return `scrypt$${PARAM.N}$${PARAM.r}$${PARAM.p}$${garam.toString('base64')}$${hasil.toString('base64')}`;
}

export async function cocokSandi(sandi, tersimpan) {
  const [algo, N, r, p, garam, hash] = String(tersimpan).split('$');
  if (algo !== 'scrypt' || !hash) return false;
  const harapan = Buffer.from(hash, 'base64');
  const hasil = await scrypt(sandi, Buffer.from(garam, 'base64'), harapan.length, { N: +N, r: +r, p: +p });
  return timingSafeEqual(hasil, harapan);
}

// Dipakai saat akunnya tidak ada, supaya lama prosesnya sama dan tidak membocorkan akun mana yang terdaftar.
const hashPalsu = hashSandi(randomBytes(16).toString('hex'));

/** Seperti cocokSandi, tapi `tersimpan` boleh kosong (akun tidak ditemukan): tetap dihitung, hasilnya false. */
export async function cocokSandiAkun(sandi, tersimpan) {
  const cocok = await cocokSandi(sandi, tersimpan || await hashPalsu);
  return !!tersimpan && cocok;
}

export function cekSandiBaru(sandi) {
  if (typeof sandi !== 'string' || sandi.length < 8) throw galat(400, 'Kata sandi minimal 8 karakter');
  if (sandi.length > 200) throw galat(400, 'Kata sandi terlalu panjang');
}

export const sandiAcak = () => randomBytes(9).toString('base64url');


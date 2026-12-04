import { randomBytes, createHash } from 'node:crypto';
import { query, satu } from './db.js';
import { galat } from './galat.js';

const NAMA_COOKIE = 'ea_sesi';
const UMUR_SESI_HARI = 30;

export { hashSandi, cocokSandi, cekSandiBaru } from './sandi.js';

/* ---------- Sesi ---------- */

const hashToken = token => createHash('sha256').update(token).digest('hex');

function bacaCookie(header = '') {
  const hasil = {};
  for (const bagian of header.split(';')) {
    const i = bagian.indexOf('=');
    if (i <= 0) continue;
    try { hasil[bagian.slice(0, i).trim()] = decodeURIComponent(bagian.slice(i + 1).trim()); }
    catch { /* cookie rusak: abaikan, jangan sampai jadi error 500 */ }
  }
  return hasil;
}

function aturCookie(res, nilai, umurDetik) {
  const aman = process.env.COOKIE_SECURE === '1' ? '; Secure' : '';
  res.append('Set-Cookie', `${NAMA_COOKIE}=${nilai}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${umurDetik}${aman}`);
}

export async function buatSesi(res, penggunaId) {
  const token = randomBytes(32).toString('base64url');
  await query(
    'INSERT INTO sesi (token_hash, pengguna_id, kedaluwarsa_pada) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL ? DAY)',
    [hashToken(token), penggunaId, UMUR_SESI_HARI]
  );
  aturCookie(res, token, UMUR_SESI_HARI * 86400);
}

export async function hapusSesi(req, res) {
  const token = bacaCookie(req.headers.cookie)[NAMA_COOKIE];
  if (token) await query('DELETE FROM sesi WHERE token_hash = ?', [hashToken(token)]);
  aturCookie(res, '', 0);
}

/** Middleware: isi req.pengguna dari cookie sesi (atau null untuk tamu). */
export async function muatPengguna(req, res, next) {
  req.pengguna = null;
  const token = bacaCookie(req.headers.cookie)[NAMA_COOKIE];
  if (token) {
    req.pengguna = await satu(
      `SELECT p.id, p.nama, p.username, p.email, p.bio, p.foto_path, p.peran, p.aktif, p.wajib_ganti_sandi
         FROM sesi s JOIN pengguna p ON p.id = s.pengguna_id
        WHERE s.token_hash = ? AND s.kedaluwarsa_pada > UTC_TIMESTAMP()`,
      [hashToken(token)]
    );
    if (req.pengguna) {
      req.pengguna.aktif = !!req.pengguna.aktif;
      req.pengguna.wajib_ganti_sandi = !!req.pengguna.wajib_ganti_sandi;
    }
  }
  next();
}

/** Middleware: wajib login, akun aktif, dan sudah mengganti sandi awal. */
export function wajibLogin(req, res, next) {
  const p = req.pengguna;
  if (!p) throw galat(401, 'Silakan masuk terlebih dahulu', 'BELUM_MASUK');
  if (!p.aktif) throw galat(403, 'Akunmu dinonaktifkan', 'NONAKTIF');
  if (p.wajib_ganti_sandi && req.path !== '/auth/ganti-sandi' && req.path !== '/auth/keluar') {
    throw galat(403, 'Ganti kata sandi awal terlebih dahulu', 'GANTI_SANDI');
  }
  next();
}

export const wajibPeran = (...peran) => (req, res, next) => {
  if (!peran.includes(req.pengguna?.peran)) throw galat(403, 'Kamu tidak punya akses untuk tindakan ini');
  next();
};

export const adalahAdmin = pengguna => pengguna?.peran === 'admin' || pengguna?.peran === 'super_admin';

/* ---------- Pembatas percobaan gagal (di memori, per IP) ---------- */

const percobaan = new Map();

/** Tolak kalau sudah terlalu banyak percobaan gagal dalam jendela waktu. */
export function cekBatas(kunci, maks = 10) {
  const data = percobaan.get(kunci);
  if (data && data.reset > Date.now() && data.jumlah >= maks) {
    throw galat(429, 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
  }
}

export function catatGagal(kunci, jendelaMenit = 15) {
  const sekarang = Date.now();
  const data = percobaan.get(kunci);
  if (!data || data.reset < sekarang) percobaan.set(kunci, { jumlah: 1, reset: sekarang + jendelaMenit * 60000 });
  else data.jumlah += 1;
  if (percobaan.size > 10000) percobaan.clear();
}

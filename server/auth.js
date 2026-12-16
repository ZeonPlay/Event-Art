import { randomBytes, createHash } from 'node:crypto';
import { query, satu } from './db.js';
import { galat } from './galat.js';

const NAMA_COOKIE = 'ea_sesi';
const UMUR_SESI_HARI = 30;

export { hashSandi, cocokSandi, cocokSandiAkun, cekSandiBaru } from './sandi.js';

/* ---------- Sesi ---------- */

const hashToken = token => createHash('sha256').update(token).digest('hex');

export function bacaCookie(header = '') {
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

/** Hapus sesi yang sudah kedaluwarsa (dipanggil saat server mulai, lalu sekali sehari). */
export const bersihkanSesi = () => query('DELETE FROM sesi WHERE kedaluwarsa_pada <= UTC_TIMESTAMP()');

/** Middleware: isi req.pengguna dari cookie sesi (atau null untuk tamu). */
export async function muatPengguna(req, res, next) {
  req.pengguna = null;
  const token = bacaCookie(req.headers.cookie)[NAMA_COOKIE];
  if (token) {
    req.pengguna = await satu(
      `SELECT p.id, p.nama, p.username, p.email, p.bio, p.foto_path, p.peran, p.aktif, p.wajib_ganti_sandi,
              p.google_id IS NOT NULL AS google, p.kata_sandi_hash IS NOT NULL AS punya_sandi
         FROM sesi s JOIN pengguna p ON p.id = s.pengguna_id
        WHERE s.token_hash = ? AND s.kedaluwarsa_pada > UTC_TIMESTAMP()`,
      [hashToken(token)]
    );
    if (req.pengguna) {
      for (const kolom of ['aktif', 'wajib_ganti_sandi', 'google', 'punya_sandi']) req.pengguna[kolom] = !!req.pengguna[kolom];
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

/* ---------- Pembatas percobaan (di memori) ---------- */

const MAKS_KUNCI = 10000;
const percobaan = new Map();   // kunci -> { jumlah, reset }

/** Buang catatan yang sudah lewat waktunya. Kalau masih terlalu banyak, buang yang paling lama dibuat. */
function rapikanPercobaan() {
  const sekarang = Date.now();
  for (const [kunci, data] of percobaan) if (data.reset <= sekarang) percobaan.delete(kunci);
  for (const kunci of percobaan.keys()) {
    if (percobaan.size <= MAKS_KUNCI * 0.9) break;
    percobaan.delete(kunci);
  }
}

/**
 * Ambil satu jatah percobaan, atau tolak (429) kalau jatahnya habis. Panggil SEBELUM pekerjaan
 * yang ditunggu (query, hash), supaya permintaan yang datang bersamaan ikut terhitung.
 * Kembalikan jatahnya dengan kembalikanJatah() kalau percobaannya berhasil.
 */
export function ambilJatah(kunci, maks, jendelaMenit) {
  const sekarang = Date.now();
  let data = percobaan.get(kunci);
  if (!data || data.reset <= sekarang) {
    percobaan.delete(kunci);   // supaya urutan Map mengikuti waktu dibuat
    data = { jumlah: 0, reset: sekarang + jendelaMenit * 60000 };
    percobaan.set(kunci, data);
    if (percobaan.size > MAKS_KUNCI) rapikanPercobaan();
  }
  if (data.jumlah >= maks) {
    const menit = Math.ceil((data.reset - sekarang) / 60000);
    throw galat(429, `Terlalu banyak percobaan. Coba lagi ${menit} menit lagi.`);
  }
  data.jumlah += 1;
}

export function kembalikanJatah(kunci) {
  const data = percobaan.get(kunci);
  if (data?.jumlah) data.jumlah -= 1;
}

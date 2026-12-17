/**
 * Masuk dengan Google (OAuth, alur kode di server). Aktif kalau GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET diisi di .env.
 *   /api/auth/google          menuju halaman pilih akun Google
 *   /api/auth/google/kembali  Google mengembalikan pengguna ke sini
 * Yang disimpan hanya id akun Google (pengguna.google_id); token Google tidak disimpan.
 */
import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library';
import { query, satu } from '../db.js';
import { galat } from '../galat.js';
import { ambilJatah, bacaCookie, buatSesi, kembalikanJatah, wajibLogin } from '../auth.js';

const { GOOGLE_CLIENT_ID: ID, GOOGLE_CLIENT_SECRET: RAHASIA } = process.env;
export const googleAktif = !!(ID && RAHASIA);

const COOKIE = 'eventart_google';
const JALUR = '/api/auth/google';
const situs = req => new URL(process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).origin;
const klien = req => new OAuth2Client({ clientId: ID, clientSecret: RAHASIA, redirectUri: `${situs(req)}${JALUR}/kembali` });

function aturCookie(res, nilai, umurDetik) {
  const aman = process.env.COOKIE_SECURE === '1' ? '; Secure' : '';
  res.append('Set-Cookie', `${COOKIE}=${nilai}; Path=${JALUR}; HttpOnly; SameSite=Lax; Max-Age=${umurDetik}${aman}`);
}

/** Alamat tujuan setelah masuk: hanya halaman di situs ini. */
function tujuanAman(nilai, req) {
  try {
    const url = new URL(String(nilai || '/'), situs(req));
    return url.origin === situs(req) && !url.pathname.startsWith('/api/') ? url.pathname + url.search : '/';
  } catch { return '/'; }
}

/** Kembali ke halaman semula. `hasil` dibaca browser (public/src/features/google.js) untuk menampilkan pesannya. */
function pulang(req, res, ke, hasil) {
  const url = new URL(ke, situs(req));
  if (hasil) url.searchParams.set('google', hasil);
  res.set('Cache-Control', 'no-store').redirect(302, url.pathname + url.search);
}

/** Username dari nama, bukan dari email, supaya alamat emailnya tidak ikut terlihat. Bisa diganti di Edit profil. */
async function usernameBaru(nama) {
  const dasar = nama.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 12).replace(/\.$/, '');   // sisa 4 karakter untuk angka, maksimalnya 16
  const awal = dasar.length >= 3 ? dasar : 'pengguna';
  for (let i = 0; i < 20; i++) {
    const username = i || awal === 'pengguna' ? `${awal}${1000 + randomBytes(4).readUInt32BE() % 9000}` : awal;
    if (!await satu('SELECT id FROM pengguna WHERE username = ?', [username])) return username;
  }
  throw new Error('Username kosong tidak ditemukan');
}

async function buatAkun(req, { sub, email, name }) {
  const kunci = 'daftar:' + req.ip;   // jatahnya sama dengan pendaftaran biasa
  ambilJatah(kunci, 20, 60);
  try {
    const nama = String(name || email.split('@')[0]).trim().slice(0, 60);
    const { insertId } = await query('INSERT INTO pengguna (nama, username, email, google_id) VALUES (?, ?, ?, ?)',
      [nama, await usernameBaru(nama), email, sub]);
    return insertId;
  } catch (error) {
    kembalikanJatah(kunci);
    throw error;
  }
}

const r = Router();

r.get('/auth/google', async (req, res) => {
  if (!googleAktif) throw galat(404, 'Masuk dengan Google belum tersedia');
  // Dibuka lewat www: pindah dulu ke alamat utama, karena cookie-nya harus ada di alamat tempat Google mengembalikan pengguna.
  if (process.env.SITE_URL && req.get('host') !== new URL(situs(req)).host) return res.redirect(302, situs(req) + req.originalUrl);
  const google = klien(req);
  const { codeVerifier, codeChallenge } = await google.generateCodeVerifierAsync();
  const state = randomBytes(24).toString('base64url'), nonce = randomBytes(24).toString('base64url');
  const data = { state, nonce, codeVerifier, sambung: req.query.sambung === '1', ke: tujuanAman(req.query.ke, req) };
  aturCookie(res, Buffer.from(JSON.stringify(data)).toString('base64url'), 600);
  res.set('Cache-Control', 'no-store').redirect(302, google.generateAuthUrl({
    scope: ['openid', 'email', 'profile'], state, nonce, prompt: 'select_account',
    code_challenge: codeChallenge, code_challenge_method: CodeChallengeMethod.S256
  }));
});

r.get('/auth/google/kembali', async (req, res) => {
  if (!googleAktif) throw galat(404, 'Masuk dengan Google belum tersedia');
  let data;
  try { data = JSON.parse(Buffer.from(bacaCookie(req.headers.cookie)[COOKIE] || '', 'base64url')); } catch { data = null; }
  aturCookie(res, '', 0);
  const ke = tujuanAman(data?.ke, req);
  if (req.query.error) return pulang(req, res, ke);   // pengguna menekan Batal di halaman Google
  if (!data?.state || req.query.state !== data.state || typeof req.query.code !== 'string') return pulang(req, res, ke, 'gagal');

  let akun;
  try {
    const google = klien(req);
    const { tokens } = await google.getToken({ code: req.query.code, codeVerifier: data.codeVerifier });
    akun = (await google.verifyIdToken({ idToken: tokens.id_token, audience: ID })).getPayload();
    if (akun.nonce !== data.nonce) throw new Error('nonce tidak cocok');
  } catch (error) {
    console.error('[EventArt] Masuk dengan Google gagal:', error.message);
    return pulang(req, res, ke, 'gagal');
  }
  const pemilik = await satu('SELECT id, aktif FROM pengguna WHERE google_id = ?', [akun.sub]);

  if (data.sambung) {
    if (!req.pengguna) return pulang(req, res, ke, 'masuk-dulu');
    if (pemilik) return pulang(req, res, ke, pemilik.id === req.pengguna.id ? 'tersambung' : 'dipakai');
    const { affectedRows } = await query('UPDATE pengguna SET google_id = ? WHERE id = ? AND google_id IS NULL', [akun.sub, req.pengguna.id]);
    return pulang(req, res, ke, affectedRows ? 'tersambung' : 'gagal');
  }

  let id = pemilik?.id;
  if (pemilik && !pemilik.aktif) return pulang(req, res, ke, 'nonaktif');
  if (!id) {
    const email = String(akun.email || '').toLowerCase();
    if (!akun.email_verified || !email || email.length > 120) return pulang(req, res, ke, 'gagal');
    // Email di EventArt belum pernah diverifikasi, jadi akun lama tidak boleh otomatis disambungkan:
    // bisa saja dibuat orang lain memakai email ini. Pemiliknya menyambungkan sendiri dari Pengaturan.
    if (await satu('SELECT id FROM pengguna WHERE email = ?', [email])) return pulang(req, res, ke, 'sudah-ada');
    try {
      id = await buatAkun(req, { ...akun, email });
    } catch (error) {
      if (error.status === 429) return pulang(req, res, ke, 'penuh');
      throw error;
    }
  }
  await buatSesi(res, id);
  pulang(req, res, ke);
});

/** Putuskan Google dari akun. Harus punya kata sandi dulu, supaya tetap bisa masuk. */
r.delete('/auth/google', wajibLogin, async (req, res) => {
  const { affectedRows } = await query('UPDATE pengguna SET google_id = NULL WHERE id = ? AND kata_sandi_hash IS NOT NULL', [req.pengguna.id]);
  if (!affectedRows) throw galat(400, 'Buat kata sandi dulu, supaya kamu tetap bisa masuk');
  res.json({ ok: true });
});

export default r;

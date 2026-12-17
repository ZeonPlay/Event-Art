/** Akun: daftar, masuk, keluar, profil, ikuti, blokir, pengajuan verifikasi. */
import { Router } from 'express';
import { query, satu, transaksi } from '../db.js';
import { galat, galatIsian, teks, idDari } from '../galat.js';
import { hashSandi, cocokSandi, cocokSandiAkun, cekSandiBaru, buatSesi, hapusSesi, wajibLogin, ambilJatah, kembalikanJatah } from '../auth.js';
import { denganBerkas, hapusBerkas, urlBerkas } from '../berkas.js';
import { polaCari } from '../kueri.js';
import { googleAktif } from './google.js';

const r = Router();

const POLA_USERNAME = /^[a-z0-9._]{3,16}$/;
const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function dataSaya(p) {
  return p && {
    id: p.id, nama: p.nama, username: p.username, email: p.email, bio: p.bio, foto: urlBerkas(p.foto_path),
    peran: p.peran, aktif: p.aktif, wajib_ganti_sandi: p.wajib_ganti_sandi,
    google: p.google, punya_sandi: p.punya_sandi
  };
}

function cekUsername(nilai) {
  const username = String(nilai || '').trim().replace(/^@/, '').toLowerCase();
  if (!POLA_USERNAME.test(username)) throw galat(400, 'Username harus 3–16 karakter: huruf kecil, angka, titik, atau garis bawah');
  return username;
}

const SUDAH_DIPAKAI = { username: 'Username ini sudah dipakai akun lain', email: 'Email ini sudah punya akun' };

function galatDuplikat(error) {
  if (error.errno === 1062) {
    // Pakai sqlMessage: error.message ikut memuat teks SQL, yang selalu menyebut kolom username.
    if (/uq_pengguna_username'?$/.test(error.sqlMessage)) return galatIsian(409, { username: SUDAH_DIPAKAI.username });
    if (/uq_pengguna_email'?$/.test(error.sqlMessage)) return galatIsian(409, { email: SUDAH_DIPAKAI.email });
  }
  return error;
}

/* ---------- Autentikasi ---------- */

r.get('/auth/saya', (req, res) => {
  res.json({ pengguna: dataSaya(req.pengguna), google: googleAktif });
});

r.post('/auth/daftar', async (req, res) => {
  const nama = teks(req.body.nama, { label: 'Nama', maks: 60 });
  const username = cekUsername(req.body.username);
  const email = teks(req.body.email, { label: 'Email', maks: 120 }).toLowerCase();
  if (!POLA_EMAIL.test(email)) throw galat(400, 'Format email tidak valid');
  cekSandiBaru(req.body.kata_sandi);
  // Maksimal 20 akun baru per IP per jam. Pendaftaran yang gagal (mis. username sudah dipakai)
  // tidak menghabiskan jatah itu, tapi tetap dibatasi 100 percobaan per jam.
  const kunci = 'daftar:' + req.ip;
  ambilJatah('coba-daftar:' + req.ip, 100, 60);
  ambilJatah(kunci, 20, 60);
  let hasil;
  try {
    // Dicek dulu supaya username dan email yang bentrok diberitahukan sekaligus; batas unik di database tetap penjaga akhirnya.
    const kembar = await query('SELECT username, email FROM pengguna WHERE username = ? OR email = ?', [username, email]);
    const isian = {};
    if (kembar.some(p => p.username.toLowerCase() === username)) isian.username = SUDAH_DIPAKAI.username;
    if (kembar.some(p => p.email.toLowerCase() === email)) isian.email = SUDAH_DIPAKAI.email;
    if (Object.keys(isian).length) throw galatIsian(409, isian);
    const hash = await hashSandi(req.body.kata_sandi);
    hasil = await query(
      'INSERT INTO pengguna (nama, username, email, kata_sandi_hash) VALUES (?, ?, ?, ?)',
      [nama, username, email, hash]
    );
  } catch (error) {
    kembalikanJatah(kunci);
    throw galatDuplikat(error);
  }
  await buatSesi(res, hasil.insertId);
  res.status(201).json({ ok: true });
});

/**
 * Batas percobaan masuk yang gagal, per 15 menit:
 * - 10 kali untuk satu akun dari satu IP, supaya kata sandinya tidak bisa ditebak-tebak;
 * - 100 kali dari satu IP untuk semua akun. Sengaja longgar, karena satu Wi-Fi (kampus, acara)
 *   memakai satu IP: salah ketik beberapa orang tidak boleh mengunci semua orang di Wi-Fi itu.
 */
const JENDELA_MASUK = 15;

r.post('/auth/masuk', async (req, res) => {
  const login = teks(req.body.login, { label: 'Email atau username', maks: 120 }).toLowerCase().replace(/^@/, '');
  const sandi = String(req.body.kata_sandi || '');
  const kunciIp = 'masuk-ip:' + req.ip;
  ambilJatah(kunciIp, 100, JENDELA_MASUK);
  const p = await satu('SELECT id, kata_sandi_hash, aktif FROM pengguna WHERE email = ? OR username = ?', [login, login]);
  // Memakai id akun, jadi email dan username akun yang sama berbagi satu jatah.
  const kunciAkun = `masuk:${p ? p.id : login}|${req.ip}`;
  try {
    ambilJatah(kunciAkun, 10, JENDELA_MASUK);
  } catch (error) {
    kembalikanJatah(kunciIp);   // akun yang sudah terkunci tidak ikut menghabiskan jatah satu Wi-Fi
    throw error;
  }
  if (!(await cocokSandiAkun(sandi, p?.kata_sandi_hash))) throw galatIsian(401, { kata_sandi: 'Email, username, atau kata sandinya salah' });
  kembalikanJatah(kunciIp);
  kembalikanJatah(kunciAkun);
  if (!p.aktif) throw galat(403, 'Akunmu dinonaktifkan');
  await buatSesi(res, p.id);
  res.json({ ok: true });
});

r.post('/auth/keluar', async (req, res) => {
  await hapusSesi(req, res);
  res.json({ ok: true });
});

r.post('/auth/ganti-sandi', wajibLogin, async (req, res) => {
  const kunci = 'sandi:' + req.pengguna.id;
  ambilJatah(kunci, 10, 15);
  const p = await satu('SELECT kata_sandi_hash FROM pengguna WHERE id = ?', [req.pengguna.id]);
  // Akun yang dibuat lewat Google belum punya kata sandi: langsung membuat yang pertama.
  if (p.kata_sandi_hash && !(await cocokSandi(String(req.body.sandi_lama || ''), p.kata_sandi_hash))) {
    throw galatIsian(400, { sandi_lama: 'Kata sandi saat ini salah' });
  }
  kembalikanJatah(kunci);
  cekSandiBaru(req.body.sandi_baru);
  if (req.body.sandi_baru === req.body.sandi_lama) throw galatIsian(400, { sandi_baru: 'Harus berbeda dari kata sandi lama' });
  await query('UPDATE pengguna SET kata_sandi_hash = ?, wajib_ganti_sandi = FALSE WHERE id = ?',
    [await hashSandi(req.body.sandi_baru), req.pengguna.id]);
  // Cabut semua sesi lama (termasuk yang mungkin dicuri), lalu beri sesi baru untuk perangkat ini.
  await query('DELETE FROM sesi WHERE pengguna_id = ?', [req.pengguna.id]);
  await buatSesi(res, req.pengguna.id);
  res.json({ ok: true });
});

/* ---------- Profil ---------- */

r.patch('/profil', wajibLogin, async (req, res) => {
  const nama = teks(req.body.nama, { label: 'Nama', maks: 60 });
  const username = cekUsername(req.body.username);
  const bio = teks(req.body.bio, { label: 'Bio', maks: 160, wajib: false });
  // Foto profil: kirim `foto` (data URL) untuk mengganti, `hapus_foto: true` untuk kembali ke inisial.
  const lama = req.pengguna.foto_path;
  const foto = await denganBerkas(async simpan => {
    const baru = req.body.foto ? await simpan(req.body.foto, { folder: 'avatar', label: 'Foto profil', maksMb: 2 })
      : req.body.hapus_foto ? null : lama;
    await query('UPDATE pengguna SET nama = ?, username = ?, bio = ?, foto_path = ? WHERE id = ?', [nama, username, bio, baru, req.pengguna.id])
      .catch(error => { throw galatDuplikat(error); });
    return baru;
  });
  if (foto !== lama) await hapusBerkas(lama);      // foto lama tidak dirujuk lagi
  res.json({ ok: true, foto: urlBerkas(foto) });
});

/**
 * Cari akun berdasarkan username (atau nama), untuk kolom cari. Akun nonaktif dan
 * akun yang saling blokir dengan penonton tidak muncul. Username yang cocok di
 * awal diurutkan lebih dulu.
 */
r.get('/pengguna', async (req, res) => {
  const saya = req.pengguna?.id || 0;
  const kata = String(req.query.q || '').trim().replace(/^@/, '').toLowerCase().slice(0, 40);
  if (!kata) return res.json({ akun: [] });
  const awalan = polaCari(kata).slice(1);   // "kata%": cocok di awal username
  const rows = await query(
    `SELECT u.id, u.nama, u.username, u.bio, u.foto_path, u.peran,
       (SELECT COUNT(*) FROM mengikuti m WHERE m.diikuti_id = u.id) AS jumlah_pengikut,
       EXISTS (SELECT 1 FROM mengikuti m WHERE m.pengikut_id = ? AND m.diikuti_id = u.id) AS diikuti
     FROM pengguna u
     WHERE u.aktif AND (u.username LIKE ? OR u.nama LIKE ?)
       AND NOT EXISTS (SELECT 1 FROM blokir b
         WHERE (b.pemblokir_id = ? AND b.diblokir_id = u.id) OR (b.pemblokir_id = u.id AND b.diblokir_id = ?))
     ORDER BY u.username = ? DESC, u.username LIKE ? DESC, jumlah_pengikut DESC, u.username
     LIMIT 8`,
    [saya, polaCari(kata), polaCari(kata), saya, saya, kata, awalan]
  );
  res.json({
    akun: rows.map(u => ({
      id: u.id, nama: u.nama, username: u.username, bio: u.bio, foto: urlBerkas(u.foto_path), peran: u.peran,
      jumlah_pengikut: u.jumlah_pengikut, diikuti: !!u.diikuti
    }))
  });
});

/** Profil publik satu akun, plus statistik. */
r.get('/pengguna/:username', async (req, res) => {
  const saya = req.pengguna?.id || 0;
  const p = await satu(
    `SELECT u.id, u.nama, u.username, u.bio, u.foto_path, u.peran, u.aktif,
       (SELECT COUNT(*) FROM postingan p WHERE p.pengguna_id = u.id AND p.disembunyikan_pada IS NULL AND p.acara_id IS NULL) AS jumlah_postingan,
       (SELECT COUNT(*) FROM mengikuti m JOIN pengguna d ON d.id = m.diikuti_id
         WHERE m.pengikut_id = u.id AND d.aktif
           AND NOT EXISTS (SELECT 1 FROM blokir b WHERE (b.pemblokir_id = ? AND b.diblokir_id = d.id) OR (b.pemblokir_id = d.id AND b.diblokir_id = ?))
       ) AS jumlah_mengikuti,   -- sama dengan isi daftar GET /pengguna/:username/mengikuti
       (SELECT COUNT(*) FROM mengikuti m WHERE m.diikuti_id = u.id) AS jumlah_pengikut,
       (SELECT COUNT(*) FROM pendaftaran d WHERE d.pengguna_id = u.id) AS jumlah_pendaftaran,
       EXISTS (SELECT 1 FROM mengikuti m WHERE m.pengikut_id = ? AND m.diikuti_id = u.id) AS diikuti,
       EXISTS (SELECT 1 FROM blokir b WHERE b.pemblokir_id = ? AND b.diblokir_id = u.id) AS diblokir,
       EXISTS (SELECT 1 FROM blokir b WHERE b.pemblokir_id = u.id AND b.diblokir_id = ?) AS memblokir_saya
     FROM pengguna u WHERE u.username = ?`,
    [saya, saya, saya, saya, saya, String(req.params.username).toLowerCase()]
  );
  if (!p || (!p.aktif && p.id !== saya) || p.memblokir_saya) throw galat(404, 'Akun tidak ditemukan');
  res.json({
    pengguna: {
      id: p.id, nama: p.nama, username: p.username, bio: p.bio, foto: urlBerkas(p.foto_path), peran: p.peran,
      terverifikasi: p.peran === 'penyelenggara', diikuti: !!p.diikuti, diblokir: !!p.diblokir,
      jumlah_postingan: p.jumlah_postingan, jumlah_mengikuti: p.jumlah_mengikuti,
      jumlah_pengikut: p.jumlah_pengikut,
      // Jumlah pendaftaran hanya untuk pemilik akun.
      jumlah_pendaftaran: p.id === saya ? p.jumlah_pendaftaran : null
    }
  });
});

/**
 * Daftar akun yang diikuti satu akun. Akun nonaktif dan akun yang saling blokir
 * dengan penonton tidak ditampilkan. `diikuti` = penonton mengikuti akun itu.
 */
r.get('/pengguna/:username/mengikuti', async (req, res) => {
  const saya = req.pengguna?.id || 0;
  const pemilik = await satu(
    `SELECT u.id FROM pengguna u
     WHERE u.username = ? AND (u.aktif OR u.id = ?)
       AND NOT EXISTS (SELECT 1 FROM blokir b WHERE b.pemblokir_id = u.id AND b.diblokir_id = ?)`,
    [String(req.params.username).toLowerCase(), saya, saya]
  );
  if (!pemilik) throw galat(404, 'Akun tidak ditemukan');
  const rows = await query(
    `SELECT u.id, u.nama, u.username, u.foto_path, u.peran,
       EXISTS (SELECT 1 FROM mengikuti s WHERE s.pengikut_id = ? AND s.diikuti_id = u.id) AS diikuti
     FROM mengikuti m JOIN pengguna u ON u.id = m.diikuti_id
     WHERE m.pengikut_id = ? AND u.aktif
       AND NOT EXISTS (SELECT 1 FROM blokir b
         WHERE (b.pemblokir_id = ? AND b.diblokir_id = u.id) OR (b.pemblokir_id = u.id AND b.diblokir_id = ?))
     ORDER BY m.dibuat_pada DESC
     LIMIT 500`,
    [saya, pemilik.id, saya, saya]
  );
  res.json({
    akun: rows.map(u => ({
      id: u.id, nama: u.nama, username: u.username, foto: urlBerkas(u.foto_path), peran: u.peran, diikuti: !!u.diikuti
    }))
  });
});

/* ---------- Ikuti dan blokir ---------- */

async function sasaranLain(req) {
  const id = idDari(req.params.id);
  if (id === req.pengguna.id) throw galat(400, 'Tidak bisa untuk akun sendiri');
  const ada = await satu('SELECT id FROM pengguna WHERE id = ?', [id]);
  if (!ada) throw galat(404, 'Akun tidak ditemukan');
  return id;
}

r.post('/pengguna/:id/ikuti', wajibLogin, async (req, res) => {
  const id = await sasaranLain(req);
  const terblokir = await satu('SELECT 1 FROM blokir WHERE (pemblokir_id = ? AND diblokir_id = ?) OR (pemblokir_id = ? AND diblokir_id = ?)',
    [req.pengguna.id, id, id, req.pengguna.id]);
  if (terblokir) throw galat(403, 'Tidak bisa mengikuti akun ini');
  await query('INSERT IGNORE INTO mengikuti (pengikut_id, diikuti_id) VALUES (?, ?)', [req.pengguna.id, id]);
  res.json({ ok: true });
});

r.delete('/pengguna/:id/ikuti', wajibLogin, async (req, res) => {
  const id = await sasaranLain(req);
  await query('DELETE FROM mengikuti WHERE pengikut_id = ? AND diikuti_id = ?', [req.pengguna.id, id]);
  res.json({ ok: true });
});

r.post('/pengguna/:id/blokir', wajibLogin, async (req, res) => {
  const id = await sasaranLain(req);
  await transaksi(async conn => {
    await conn.query('INSERT IGNORE INTO blokir (pemblokir_id, diblokir_id) VALUES (?, ?)', [req.pengguna.id, id]);
    // Blokir memutus hubungan mengikuti di kedua arah.
    await conn.query('DELETE FROM mengikuti WHERE (pengikut_id = ? AND diikuti_id = ?) OR (pengikut_id = ? AND diikuti_id = ?)',
      [req.pengguna.id, id, id, req.pengguna.id]);
  });
  res.json({ ok: true });
});

r.delete('/pengguna/:id/blokir', wajibLogin, async (req, res) => {
  const id = await sasaranLain(req);
  await query('DELETE FROM blokir WHERE pemblokir_id = ? AND diblokir_id = ?', [req.pengguna.id, id]);
  res.json({ ok: true });
});

r.get('/saya/blokir', wajibLogin, async (req, res) => {
  const rows = await query(
    `SELECT u.id, u.nama, u.username FROM blokir b JOIN pengguna u ON u.id = b.diblokir_id
      WHERE b.pemblokir_id = ? ORDER BY b.dibuat_pada DESC`, [req.pengguna.id]);
  res.json({ akun: rows });
});

/* ---------- Pengajuan verifikasi Penyelenggara ---------- */

r.get('/saya/verifikasi', wajibLogin, async (req, res) => {
  const terakhir = await satu(
    `SELECT v.status, g.alasan AS alasan_tinjauan, v.dibuat_pada FROM pengajuan_verifikasi v
       LEFT JOIN log_moderasi g ON g.sasaran_pengajuan_id = v.id
      WHERE v.pengguna_id = ? ORDER BY v.id DESC LIMIT 1`,
    [req.pengguna.id]);
  const permanen = await satu("SELECT 1 FROM pengajuan_verifikasi WHERE pengguna_id = ? AND status = 'ditolak_permanen'", [req.pengguna.id]);
  res.json({ terakhir, ditolak_permanen: !!permanen });
});

r.post('/verifikasi', wajibLogin, async (req, res) => {
  if (req.pengguna.peran !== 'pengguna') throw galat(400, 'Hanya akun Pengguna yang bisa mengajukan verifikasi');
  const deskripsi = teks(req.body.deskripsi, { label: 'Deskripsi', maks: 2000 });
  await denganBerkas(async simpan => {
    const bukti = await simpan(req.body.bukti, { folder: 'verifikasi', privat: true, awalan: `${req.pengguna.id}-`, label: 'Gambar bukti' });
    await transaksi(async conn => {
      // Kunci baris akun dulu, supaya dua pengajuan yang dikirim bersamaan tidak sama-sama lolos.
      await conn.query('SELECT id FROM pengguna WHERE id = ? FOR UPDATE', [req.pengguna.id]);
      const riwayat = await conn.query('SELECT status FROM pengajuan_verifikasi WHERE pengguna_id = ?', [req.pengguna.id]);
      if (riwayat.some(x => x.status === 'ditolak_permanen')) throw galat(403, 'Pengajuanmu ditolak permanen');
      if (riwayat.some(x => x.status === 'menunggu')) throw galat(409, 'Pengajuanmu masih menunggu ditinjau admin');
      await conn.query('INSERT INTO pengajuan_verifikasi (pengguna_id, deskripsi, bukti_path) VALUES (?, ?, ?)',
        [req.pengguna.id, deskripsi, bukti]);
    });
  });
  res.status(201).json({ ok: true });
});

export default r;

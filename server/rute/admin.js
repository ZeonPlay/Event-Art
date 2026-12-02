/**
 * Area admin. Setiap tindakan wajib beralasan, disimpan bersama baris
 * log_moderasi dalam satu transaksi, dan admin tidak boleh mengurus dirinya sendiri.
 */
import { Router } from 'express';
import { query, transaksi } from '../db.js';
import { galat, teks, idDari } from '../galat.js';
import { wajibLogin, wajibPeran, hashSandi, sandiAcak } from '../auth.js';
import { urlBerkas } from '../berkas.js';

const r = Router();
r.use('/admin', wajibLogin, wajibPeran('admin', 'super_admin'));

const alasanDari = body => teks(body.alasan, { label: 'Alasan', maks: 300 });

async function catat(conn, adminId, tindakan, sasaran, alasan) {
  await conn.query(
    `INSERT INTO log_moderasi (admin_id, tindakan, sasaran_pengguna_id, sasaran_pengajuan_id, sasaran_laporan_id, alasan)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [adminId, tindakan, sasaran.pengguna ?? null, sasaran.pengajuan ?? null, sasaran.laporan ?? null, alasan]);
}

/* ---------- Verifikasi Penyelenggara ---------- */

r.get('/admin/verifikasi', async (req, res) => {
  const rows = await query(
    // Peninjau dan alasannya diambil dari log_moderasi (satu pengajuan ditinjau sekali).
    `SELECT v.id, v.deskripsi, v.bukti_path, v.status, v.dibuat_pada,
            u.id AS pengguna_id, u.nama, u.username,
            pn.nama AS peninjau, g.alasan AS alasan_tinjauan, g.dibuat_pada AS ditinjau_pada
       FROM pengajuan_verifikasi v JOIN pengguna u ON u.id = v.pengguna_id
       LEFT JOIN log_moderasi g ON g.sasaran_pengajuan_id = v.id
       LEFT JOIN pengguna pn ON pn.id = g.admin_id
      ORDER BY v.status = 'menunggu' DESC, v.dibuat_pada DESC LIMIT 200`);
  res.json({ pengajuan: rows.map(v => ({ ...v, bukti: urlBerkas(v.bukti_path), bukti_path: undefined })) });
});

const KEPUTUSAN = {
  disetujui: 'verifikasi_disetujui', ditolak: 'verifikasi_ditolak', ditolak_permanen: 'verifikasi_ditolak_permanen'
};

r.post('/admin/verifikasi/:id', async (req, res) => {
  const keputusan = String(req.body.keputusan || '');
  if (!KEPUTUSAN[keputusan]) throw galat(400, 'Keputusan tidak valid');
  const alasan = alasanDari(req.body);
  await transaksi(async conn => {
    const [v] = await conn.query('SELECT * FROM pengajuan_verifikasi WHERE id = ? FOR UPDATE', [idDari(req.params.id)]);
    if (!v) throw galat(404, 'Pengajuan tidak ditemukan');
    if (v.pengguna_id === req.pengguna.id) throw galat(403, 'Tidak boleh meninjau pengajuan sendiri');
    if (v.status !== 'menunggu') throw galat(409, 'Pengajuan ini sudah ditinjau');
    await conn.query('UPDATE pengajuan_verifikasi SET status = ? WHERE id = ?', [keputusan, v.id]);
    if (keputusan === 'disetujui') {
      await conn.query("UPDATE pengguna SET peran = 'penyelenggara' WHERE id = ? AND peran = 'pengguna'", [v.pengguna_id]);
    }
    await catat(conn, req.pengguna.id, KEPUTUSAN[keputusan], { pengajuan: v.id }, alasan);
  });
  res.json({ ok: true });
});

/* ---------- Laporan postingan ---------- */

r.get('/admin/laporan', async (req, res) => {
  const rows = await query(
    `SELECT l.id, l.alasan, l.status, l.dibuat_pada, l.postingan_id,
            pl.username AS pelapor, u.id AS penulis_id, u.nama AS penulis_nama, u.username AS penulis_username,
            COALESCE(p.isi, a.judul) AS cuplikan, p.disembunyikan_pada
       FROM laporan l
       JOIN pengguna pl ON pl.id = l.pelapor_id
       JOIN postingan p ON p.id = l.postingan_id
       JOIN pengguna u ON u.id = p.pengguna_id
       LEFT JOIN acara a ON a.id = p.acara_id
      ORDER BY l.status = 'baru' DESC, l.dibuat_pada DESC LIMIT 200`);
  res.json({ laporan: rows.map(l => ({ ...l, cuplikan: String(l.cuplikan || '').slice(0, 200), disembunyikan: !!l.disembunyikan_pada })) });
});

r.post('/admin/laporan/:id', async (req, res) => {
  const tindakan = String(req.body.tindakan || '');
  if (!['sembunyikan', 'tutup'].includes(tindakan)) throw galat(400, 'Tindakan tidak valid');
  const alasan = alasanDari(req.body);
  await transaksi(async conn => {
    const [l] = await conn.query(
      `SELECT l.*, p.pengguna_id AS penulis_id FROM laporan l JOIN postingan p ON p.id = l.postingan_id
        WHERE l.id = ? FOR UPDATE`, [idDari(req.params.id)]);
    if (!l) throw galat(404, 'Laporan tidak ditemukan');
    if (l.penulis_id === req.pengguna.id || l.pelapor_id === req.pengguna.id) {
      throw galat(403, 'Tidak boleh menangani laporan yang menyangkut dirimu sendiri');
    }
    if (l.status !== 'baru') throw galat(409, 'Laporan ini sudah ditangani');
    if (tindakan === 'sembunyikan') {
      await conn.query('UPDATE postingan SET disembunyikan_pada = UTC_TIMESTAMP() WHERE id = ?', [l.postingan_id]);
      // Semua laporan baru untuk postingan yang sama ikut selesai.
      await conn.query("UPDATE laporan SET status = 'ditutup' WHERE postingan_id = ? AND status = 'baru'", [l.postingan_id]);
      await catat(conn, req.pengguna.id, 'postingan_disembunyikan', { laporan: l.id }, alasan);
    } else {
      await conn.query("UPDATE laporan SET status = 'ditutup' WHERE id = ?", [l.id]);
      await catat(conn, req.pengguna.id, 'laporan_ditutup', { laporan: l.id }, alasan);
    }
  });
  res.json({ ok: true });
});

/* ---------- Akun ---------- */

r.get('/admin/pengguna', async (req, res) => {
  const kata = String(req.query.q || '').trim().slice(0, 60);
  const pola = '%' + kata.replace(/[\\%_]/g, c => '\\' + c) + '%';
  const rows = await query(
    `SELECT id, nama, username, email, peran, aktif, dibuat_pada FROM pengguna
      WHERE (? = '' OR nama LIKE ? OR username LIKE ? OR email LIKE ?)
      ORDER BY dibuat_pada DESC LIMIT 100`, [kata, pola, pola, pola]);
  res.json({ pengguna: rows.map(p => ({ ...p, aktif: !!p.aktif })) });
});

r.post('/admin/pengguna/:id/status', async (req, res) => {
  const aktif = !!req.body.aktif;
  const alasan = alasanDari(req.body);
  await transaksi(async conn => {
    const [p] = await conn.query('SELECT id, peran, aktif FROM pengguna WHERE id = ? FOR UPDATE', [idDari(req.params.id)]);
    if (!p) throw galat(404, 'Akun tidak ditemukan');
    if (p.id === req.pengguna.id) throw galat(403, 'Tidak boleh mengubah status akun sendiri');
    if (p.peran === 'super_admin') throw galat(403, 'Akun Super Admin tidak bisa dinonaktifkan');
    if (p.peran === 'admin' && req.pengguna.peran !== 'super_admin') throw galat(403, 'Hanya Super Admin yang bisa mengubah akun admin');
    if (!!p.aktif === aktif) throw galat(409, aktif ? 'Akun sudah aktif' : 'Akun sudah nonaktif');
    await conn.query('UPDATE pengguna SET aktif = ? WHERE id = ?', [aktif, p.id]);
    if (!aktif) await conn.query('DELETE FROM sesi WHERE pengguna_id = ?', [p.id]);
    await catat(conn, req.pengguna.id, aktif ? 'akun_diaktifkan' : 'akun_dinonaktifkan', { pengguna: p.id }, alasan);
  });
  res.json({ ok: true });
});

/* ---------- Log moderasi ---------- */

r.get('/admin/log', async (req, res) => {
  const rows = await query(
    `SELECT g.id, g.tindakan, g.alasan, g.dibuat_pada, ad.nama AS admin_nama, ad.peran AS admin_peran,
            COALESCE(su.username, vu.username, lu.username) AS sasaran_username,
            g.sasaran_pengajuan_id, g.sasaran_laporan_id
       FROM log_moderasi g
       JOIN pengguna ad ON ad.id = g.admin_id
       LEFT JOIN pengguna su ON su.id = g.sasaran_pengguna_id
       LEFT JOIN pengajuan_verifikasi v ON v.id = g.sasaran_pengajuan_id
       LEFT JOIN pengguna vu ON vu.id = v.pengguna_id
       LEFT JOIN laporan l ON l.id = g.sasaran_laporan_id
       LEFT JOIN postingan lp ON lp.id = l.postingan_id
       LEFT JOIN pengguna lu ON lu.id = lp.pengguna_id
      ORDER BY g.dibuat_pada DESC, g.id DESC LIMIT 300`);
  res.json({ log: rows });
});

/* ---------- Tambah admin (Super Admin saja) ---------- */

r.get('/admin/admin', wajibPeran('super_admin'), async (req, res) => {
  const rows = await query("SELECT id, nama, username, email, peran, aktif FROM pengguna WHERE peran IN ('admin','super_admin') ORDER BY peran DESC, nama");
  res.json({ admin: rows.map(p => ({ ...p, aktif: !!p.aktif })) });
});

r.post('/admin/admin', wajibPeran('super_admin'), async (req, res) => {
  const nama = teks(req.body.nama, { label: 'Nama', maks: 60 });
  const email = teks(req.body.email, { label: 'Email', maks: 120 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw galat(400, 'Format email tidak valid');
  const username = String(req.body.username || '').trim().toLowerCase();
  if (!/^[a-z0-9._]{3,24}$/.test(username)) throw galat(400, 'Username harus 3–24 karakter: huruf kecil, angka, titik, atau garis bawah');
  const alasan = alasanDari(req.body);
  // Admin baru mendapat kata sandi sementara yang wajib diganti saat login pertama.
  const sandi = sandiAcak();
  const hash = await hashSandi(sandi);
  await transaksi(async conn => {
    let baru;
    try {
      baru = await conn.query(
        "INSERT INTO pengguna (nama, username, email, kata_sandi_hash, peran, wajib_ganti_sandi) VALUES (?, ?, ?, ?, 'admin', TRUE)",
        [nama, username, email, hash]);
    } catch (error) {
      if (error.errno === 1062) throw galat(409, 'Username atau email sudah dipakai akun lain');
      throw error;
    }
    await catat(conn, req.pengguna.id, 'admin_ditambahkan', { pengguna: baru.insertId }, alasan);
  });
  res.status(201).json({ ok: true, kata_sandi_sementara: sandi });
});

export default r;

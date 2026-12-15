/**
 * Area admin. Setiap tindakan wajib beralasan, disimpan bersama baris
 * log_moderasi dalam satu transaksi, dan admin tidak boleh mengurus dirinya sendiri.
 */
import { Router } from 'express';
import { query, transaksi } from '../db.js';
import { galat, teks, idDari } from '../galat.js';
import { wajibLogin, wajibPeran } from '../auth.js';
import { urlBerkas, hapusBerkas, salinKe } from '../berkas.js';
import { catat } from '../kueri.js';

const r = Router();
r.use('/admin', wajibLogin, wajibPeran('admin', 'super_admin'));

const alasanDari = body => teks(body.alasan, { label: 'Alasan', maks: 300 });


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
  if (!Object.hasOwn(KEPUTUSAN, keputusan)) throw galat(400, 'Keputusan tidak valid');
  const alasan = alasanDari(req.body);
  await transaksi(async conn => {
    const [v] = await conn.query('SELECT * FROM pengajuan_verifikasi WHERE id = ? FOR UPDATE', [idDari(req.params.id)]);
    if (!v) throw galat(404, 'Pengajuan tidak ditemukan');
    if (v.pengguna_id === req.pengguna.id) throw galat(403, 'Tidak boleh meninjau pengajuan sendiri');
    if (v.status !== 'menunggu') throw galat(409, 'Pengajuan ini sudah ditinjau');
    await conn.query('UPDATE pengajuan_verifikasi SET status = ? WHERE id = ?', [keputusan, v.id]);
    if (keputusan === 'disetujui') {
      const naik = await conn.query("UPDATE pengguna SET peran = 'penyelenggara' WHERE id = ? AND peran = 'pengguna'", [v.pengguna_id]);
      if (!naik.affectedRows) throw galat(409, 'Akun ini sekarang admin, jadi tidak bisa dijadikan penyelenggara');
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
            COALESCE(p.isi, a.judul) AS cuplikan, p.disembunyikan_pada,
            COALESCE(p.gambar_path, a.poster_path) AS gambar_path
       FROM laporan l
       JOIN pengguna pl ON pl.id = l.pelapor_id
       LEFT JOIN postingan p ON p.id = l.postingan_id
       LEFT JOIN pengguna u ON u.id = p.pengguna_id
       LEFT JOIN acara a ON a.id = p.acara_id
      ORDER BY l.status = 'baru' DESC, l.dibuat_pada DESC LIMIT 200`);
  res.json({ laporan: rows.map(l => ({
    ...l, cuplikan: String(l.cuplikan || '').slice(0, 200), disembunyikan: !!l.disembunyikan_pada, bisa_ditampilkan: !!l.disembunyikan_pada,
    postingan_dihapus: l.postingan_id === null, gambar: urlBerkas(l.gambar_path), gambar_path: undefined
  })) });
});

r.post('/admin/laporan/:id', async (req, res) => {
  const tindakan = String(req.body.tindakan || '');
  if (!['sembunyikan', 'tutup', 'tampilkan'].includes(tindakan)) throw galat(400, 'Tindakan tidak valid');
  const alasan = alasanDari(req.body);
  const berkasLama = await transaksi(async conn => {
    const [l] = await conn.query(
      `SELECT l.*, p.pengguna_id AS penulis_id, p.gambar_path, p.disembunyikan_pada, a.id AS acara_id, a.poster_path
         FROM laporan l LEFT JOIN postingan p ON p.id = l.postingan_id LEFT JOIN acara a ON a.id = p.acara_id
        WHERE l.id = ? FOR UPDATE`, [idDari(req.params.id)]);
    if (!l) throw galat(404, 'Laporan tidak ditemukan');
    if (l.penulis_id === req.pengguna.id || l.pelapor_id === req.pengguna.id) {
      throw galat(403, 'Tidak boleh menangani laporan yang menyangkut dirimu sendiri');
    }
    if (tindakan !== 'tutup' && l.postingan_id === null) throw galat(409, 'Postingan ini sudah dihapus');
    if (tindakan === 'tampilkan') {
      if (!l.disembunyikan_pada) throw galat(409, 'Postingan ini sudah tampil');
    } else if (l.status !== 'baru') throw galat(409, 'Laporan ini sudah ditangani');

    if (tindakan === 'tutup') {
      await conn.query("UPDATE laporan SET status = 'ditutup' WHERE id = ?", [l.id]);
      await catat(conn, req.pengguna.id, 'laporan_ditutup', { laporan: l.id }, alasan);
      return [];
    }
    // Foto dan posternya ikut pindah folder: di folder privat tidak bisa dibuka lewat tautan langsung.
    const sembunyi = tindakan === 'sembunyikan', folder = sembunyi ? 'privat' : 'publik';
    const gambar = await salinKe(folder, l.gambar_path), poster = await salinKe(folder, l.poster_path);
    await conn.query(`UPDATE postingan SET disembunyikan_pada = ${sembunyi ? 'UTC_TIMESTAMP()' : 'NULL'}, gambar_path = ? WHERE id = ?`, [gambar, l.postingan_id]);
    if (l.acara_id) await conn.query('UPDATE acara SET poster_path = ? WHERE id = ?', [poster, l.acara_id]);
    // Semua laporan baru untuk postingan yang sama ikut selesai.
    if (sembunyi) await conn.query("UPDATE laporan SET status = 'ditutup' WHERE postingan_id = ? AND status = 'baru'", [l.postingan_id]);
    await catat(conn, req.pengguna.id, sembunyi ? 'postingan_disembunyikan' : 'postingan_ditampilkan', { laporan: l.id }, alasan);
    return [[l.gambar_path, gambar], [l.poster_path, poster]].filter(([lama, baru]) => lama !== baru).map(([lama]) => lama);
  });
  await Promise.all(berkasLama.map(hapusBerkas));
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

/* ---------- Admin (Super Admin saja) ---------- */

r.get('/admin/admin', wajibPeran('super_admin'), async (req, res) => {
  const rows = await query("SELECT id, nama, username, email, peran, aktif FROM pengguna WHERE peran IN ('admin','super_admin') ORDER BY peran DESC, nama");
  res.json({ admin: rows.map(p => ({ ...p, aktif: !!p.aktif })) });
});

/**
 * Jadikan admin: Super Admin menaikkan akun pengguna biasa yang sudah ada.
 * Penyelenggara tidak bisa, karena satu akun hanya punya satu peran dan
 * acara yang sedang dikelolanya akan terbengkalai.
 */
r.post('/admin/admin/:id', wajibPeran('super_admin'), async (req, res) => {
  const alasan = alasanDari(req.body);
  await transaksi(async conn => {
    const [p] = await conn.query('SELECT id, peran, aktif FROM pengguna WHERE id = ? FOR UPDATE', [idDari(req.params.id)]);
    if (!p) throw galat(404, 'Akun tidak ditemukan');
    if (p.id === req.pengguna.id) throw galat(403, 'Tidak boleh mengubah peran akun sendiri');
    if (!p.aktif) throw galat(409, 'Aktifkan akun ini dulu sebelum dijadikan admin');
    if (p.peran === 'admin' || p.peran === 'super_admin') throw galat(409, 'Akun ini sudah admin');
    if (p.peran === 'penyelenggara') throw galat(409, 'Penyelenggara tidak bisa dijadikan admin karena acaranya perlu tetap dikelola');
    await conn.query("UPDATE pengguna SET peran = 'admin' WHERE id = ?", [p.id]);
    await catat(conn, req.pengguna.id, 'admin_ditambahkan', { pengguna: p.id }, alasan);
  });
  res.json({ ok: true });
});

/** Cabut admin: akun kembali menjadi pengguna biasa. */
r.post('/admin/admin/:id/cabut', wajibPeran('super_admin'), async (req, res) => {
  const alasan = alasanDari(req.body);
  await transaksi(async conn => {
    const [p] = await conn.query('SELECT id, peran FROM pengguna WHERE id = ? FOR UPDATE', [idDari(req.params.id)]);
    if (!p) throw galat(404, 'Akun tidak ditemukan');
    if (p.id === req.pengguna.id) throw galat(403, 'Tidak boleh mengubah peran akun sendiri');
    if (p.peran !== 'admin') throw galat(409, p.peran === 'super_admin' ? 'Peran Super Admin tidak bisa dicabut' : 'Akun ini bukan admin');
    await conn.query("UPDATE pengguna SET peran = 'pengguna' WHERE id = ?", [p.id]);
    await catat(conn, req.pengguna.id, 'admin_dicabut', { pengguna: p.id }, alasan);
  });
  res.json({ ok: true });
});

export default r;

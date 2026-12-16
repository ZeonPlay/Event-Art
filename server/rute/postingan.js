/** Postingan, Obrolan, komentar, suka, simpan, dan laporan. */
import { Router } from 'express';
import { query, satu, transaksi } from '../db.js';
import { galat, teks, idDari } from '../galat.js';
import { wajibLogin, adalahAdmin } from '../auth.js';
import { denganBerkas, hapusBerkas } from '../berkas.js';
import { KOLOM_POSTINGAN, GABUNG_POSTINGAN, petaPostingan, syaratTampil, syaratAcara, paramPostingan, polaCari, penulis, catat } from '../kueri.js';

const r = Router();
const PER_HALAMAN = 20;

/** Ambil daftar postingan dengan syarat tambahan. `semua`: abaikan syarat tampil (untuk admin). */
async function daftarPostingan(penontonId, { where = '', params = [], urut = 'p.dibuat_pada DESC, p.id DESC', batas = PER_HALAMAN, lewati = 0, semua = false }) {
  const tampil = semua ? { sql: 'TRUE', params: [] } : syaratTampil(penontonId);
  const rows = await query(
    `SELECT ${KOLOM_POSTINGAN} ${GABUNG_POSTINGAN}
      WHERE ${tampil.sql} ${where ? 'AND ' + where : ''}
      ORDER BY ${urut} LIMIT ? OFFSET ?`,
    [...paramPostingan(penontonId), ...tampil.params, ...params, batas, lewati]
  );
  return rows.map(petaPostingan);
}

/**
 * Satu halaman postingan, dari `?halaman=` dan `?sudah=1,2,3` (id yang sudah tampil di layar).
 * Id itu dilewati, jadi postingan tidak berulang atau terlewat walau urutannya bergeser
 * (ada postingan baru, dihapus, atau skor "Untukmu" berubah) di antara dua halaman.
 */
async function halamanPostingan(req, { where = '', params = [], urut }) {
  const halaman = Math.min(5000, Math.max(0, Number.parseInt(req.query.halaman, 10) || 0));
  const sudah = String(req.query.sudah || '').split(',').map(Number).filter(id => Number.isSafeInteger(id) && id > 0).slice(0, 500);
  const syarat = [where, sudah.length ? 'p.id NOT IN (?)' : ''].filter(Boolean).join(' AND ');
  const postingan = await daftarPostingan(req.pengguna?.id || 0, {
    where: syarat, params: sudah.length ? [...params, sudah] : params, ...(urut && { urut }),
    batas: PER_HALAMAN + 1, lewati: halaman * PER_HALAMAN
  });
  return { postingan: postingan.slice(0, PER_HALAMAN), ada_lagi: postingan.length > PER_HALAMAN };
}

async function postinganTerlihat(id, penontonId, semua = false) {
  const [hasil] = await daftarPostingan(penontonId, { where: 'p.id = ?', params: [id], batas: 1, semua });
  if (!hasil) throw galat(404, 'Postingan tidak ditemukan');
  return hasil;
}

/**
 * Obrolan: tab untukmu | terbaru | mengikuti, dengan pencarian opsional. `?acara=` hanya yang membahas acara itu.
 * Postingan resmi acara tidak ikut: acara punya halamannya sendiri.
 */
r.get('/postingan', async (req, res) => {
  const saya = req.pengguna?.id || 0;
  const tab = ['untukmu', 'terbaru', 'mengikuti'].includes(req.query.tab) ? req.query.tab : 'untukmu';
  const syarat = ['p.acara_id IS NULL'];
  const params = [];

  if (req.query.acara !== undefined) {
    syarat.push('p.bahas_acara_id = ?');
    params.push(idDari(req.query.acara));
  }

  if (tab === 'mengikuti') {
    if (!saya) return res.json({ postingan: [], ada_lagi: false });
    // Hanya akun yang diikuti; postingan sendiri tidak ikut tampil di tab ini.
    syarat.push('p.pengguna_id IN (SELECT diikuti_id FROM mengikuti WHERE pengikut_id = ?)');
    params.push(saya);
  }
  const kata = String(req.query.q || '').trim().slice(0, 80);
  if (kata) {
    syarat.push('(p.isi LIKE ? OR u.nama LIKE ? OR u.username LIKE ? OR ba.judul LIKE ?)');
    params.push(...Array(4).fill(polaCari(kata)));
  }
  // "Untukmu": postingan populer dan masih segar naik ke atas.
  const urut = tab === 'untukmu'
    ? '(jumlah_suka + 2 * jumlah_komentar + 3) / POW(GREATEST(TIMESTAMPDIFF(HOUR, p.dibuat_pada, UTC_TIMESTAMP()), 0) + 2, 1.5) DESC, p.id DESC'
    : 'p.dibuat_pada DESC, p.id DESC';
  res.json(await halamanPostingan(req, { where: syarat.join(' AND '), params, urut }));
});

/** Postingan milik satu akun (tab profil). */
r.get('/pengguna/:username/postingan', async (req, res) => {
  const hanyaMedia = req.query.tab === 'media';
  res.json(await halamanPostingan(req, {
    where: `u.username = ? AND p.acara_id IS NULL ${hanyaMedia ? 'AND p.gambar_path IS NOT NULL' : ''}`,
    params: [String(req.params.username).toLowerCase()]
  }));
});

r.get('/saya/simpanan', wajibLogin, async (req, res) => {
  res.json(await halamanPostingan(req, {
    where: 'EXISTS (SELECT 1 FROM simpanan s2 WHERE s2.postingan_id = p.id AND s2.pengguna_id = ?)',
    params: [req.pengguna.id]
  }));
});

/** Detail postingan + semua komentarnya. Admin tetap bisa membuka postingan yang disembunyikan atau memblokirnya. */
r.get('/postingan/:id', async (req, res) => {
  const saya = req.pengguna?.id || 0;
  const postingan = await postinganTerlihat(idDari(req.params.id), saya, !!req.pengguna?.aktif && adalahAdmin(req.pengguna));
  const komentar = await query(
    `SELECT c.id, c.induk_id, c.isi, c.dibuat_pada,
            u.id AS penulis_id, u.nama AS penulis_nama, u.username AS penulis_username, u.peran AS penulis_peran,
            u.foto_path AS penulis_foto_path,
            (SELECT COUNT(*) FROM suka_komentar s WHERE s.komentar_id = c.id) AS jumlah_suka,
            EXISTS (SELECT 1 FROM suka_komentar s WHERE s.komentar_id = c.id AND s.pengguna_id = ?) AS disukai
       FROM komentar c JOIN pengguna u ON u.id = c.pengguna_id
      WHERE c.postingan_id = ? AND u.aktif
        AND NOT EXISTS (SELECT 1 FROM blokir b WHERE (b.pemblokir_id = ? AND b.diblokir_id = u.id)
                                                 OR (b.pemblokir_id = u.id AND b.diblokir_id = ?))
      ORDER BY c.dibuat_pada DESC, c.id DESC`,
    [saya, postingan.id, saya, saya]
  );
  res.json({
    postingan,
    komentar: komentar.map(c => ({
      id: c.id, induk_id: c.induk_id, isi: c.isi, dibuat_pada: c.dibuat_pada,
      penulis: penulis(c), jumlah_suka: c.jumlah_suka, disukai: !!c.disukai
    }))
  });
});

r.post('/postingan', wajibLogin, async (req, res) => {
  const isi = teks(req.body.isi, { label: 'Isi postingan', maks: 2000 });
  let kategoriId = null;
  if (req.body.topik) {
    const kategori = await satu('SELECT id FROM kategori WHERE kode = ?', [String(req.body.topik)]);
    if (!kategori) throw galat(400, 'Topik tidak dikenal');
    kategoriId = kategori.id;
  }
  let bahasId = null;
  if (req.body.acara_id != null) {
    const tampil = syaratAcara(req.pengguna.id);
    const acara = await satu(
      `SELECT a.id FROM acara a JOIN pengguna pa ON pa.id = a.penyelenggara_id LEFT JOIN postingan p ON p.acara_id = a.id
        WHERE a.id = ? AND ${tampil.sql}`, [idDari(req.body.acara_id), ...tampil.params]);
    if (!acara) throw galat(400, 'Acara yang dibahas tidak ditemukan');
    bahasId = acara.id;
  }
  const hasil = await denganBerkas(async simpan => {
    const gambar = req.body.gambar ? await simpan(req.body.gambar, { folder: 'postingan', label: 'Foto' }) : null;
    return query('INSERT INTO postingan (pengguna_id, bahas_acara_id, kategori_id, isi, gambar_path) VALUES (?, ?, ?, ?, ?)',
      [req.pengguna.id, bahasId, kategoriId, isi, gambar]);
  });
  res.status(201).json({ id: hasil.insertId });
});

/* ---------- Suka, simpan, komentar ---------- */

const tombolDuaArah = (tabel, kolom) => {
  r.post(`/postingan/:id/${tabel === 'suka_postingan' ? 'suka' : 'simpan'}`, wajibLogin, async (req, res) => {
    const postingan = await postinganTerlihat(idDari(req.params.id), req.pengguna.id);
    await query(`INSERT IGNORE INTO ${tabel} (pengguna_id, ${kolom}) VALUES (?, ?)`, [req.pengguna.id, postingan.id]);
    res.json({ ok: true });
  });
  r.delete(`/postingan/:id/${tabel === 'suka_postingan' ? 'suka' : 'simpan'}`, wajibLogin, async (req, res) => {
    await query(`DELETE FROM ${tabel} WHERE pengguna_id = ? AND ${kolom} = ?`, [req.pengguna.id, idDari(req.params.id)]);
    res.json({ ok: true });
  });
};
tombolDuaArah('suka_postingan', 'postingan_id');
tombolDuaArah('simpanan', 'postingan_id');

r.post('/postingan/:id/komentar', wajibLogin, async (req, res) => {
  const postingan = await postinganTerlihat(idDari(req.params.id), req.pengguna.id);
  const isi = teks(req.body.isi, { label: 'Komentar', maks: 300 });
  let indukId = null;
  if (req.body.induk_id != null) {
    const induk = await satu('SELECT id FROM komentar WHERE id = ? AND postingan_id = ?', [idDari(req.body.induk_id), postingan.id]);
    if (!induk) throw galat(400, 'Komentar yang dibalas tidak ditemukan');
    indukId = induk.id;
  }
  const hasil = await query('INSERT INTO komentar (postingan_id, pengguna_id, induk_id, isi) VALUES (?, ?, ?, ?)',
    [postingan.id, req.pengguna.id, indukId, isi]);
  res.status(201).json({ id: hasil.insertId });
});

r.post('/komentar/:id/suka', wajibLogin, async (req, res) => {
  const komentar = await satu('SELECT postingan_id FROM komentar WHERE id = ?', [idDari(req.params.id)]);
  if (!komentar) throw galat(404, 'Komentar tidak ditemukan');
  await postinganTerlihat(komentar.postingan_id, req.pengguna.id);
  await query('INSERT IGNORE INTO suka_komentar (pengguna_id, komentar_id) VALUES (?, ?)', [req.pengguna.id, idDari(req.params.id)]);
  res.json({ ok: true });
});

r.delete('/komentar/:id/suka', wajibLogin, async (req, res) => {
  await query('DELETE FROM suka_komentar WHERE pengguna_id = ? AND komentar_id = ?', [req.pengguna.id, idDari(req.params.id)]);
  res.json({ ok: true });
});

/**
 * Hapus komentar: oleh penulisnya, atau oleh pemilik postingan.
 * - Komentar utama: semua balasan di utasnya ikut terhapus (seperti Instagram).
 * - Balasan: balasan yang membalasnya tetap ada, dipindah ke induk komentar ini.
 */
r.delete('/komentar/:id', wajibLogin, async (req, res) => {
  const id = idDari(req.params.id);
  await transaksi(async conn => {
    const [c] = await conn.query(
      `SELECT c.id, c.induk_id, c.pengguna_id, p.pengguna_id AS pemilik_postingan
         FROM komentar c JOIN postingan p ON p.id = c.postingan_id WHERE c.id = ? FOR UPDATE`, [id]);
    if (!c) throw galat(404, 'Komentar tidak ditemukan');
    if (c.pengguna_id !== req.pengguna.id && c.pemilik_postingan !== req.pengguna.id) {
      throw galat(403, 'Hanya penulis komentar atau pemilik postingan yang bisa menghapusnya');
    }
    if (c.induk_id) {
      await conn.query('UPDATE komentar SET induk_id = ? WHERE induk_id = ?', [c.induk_id, c.id]);
    } else {
      // Ratakan dulu seluruh utas ke komentar utama, supaya ON DELETE CASCADE
      // hanya satu tingkat (InnoDB membatasi cascade berantai sampai 15 tingkat).
      await conn.query(
        `UPDATE komentar SET induk_id = ? WHERE id IN (
           SELECT id FROM (
             WITH RECURSIVE utas AS (
               SELECT id FROM komentar WHERE induk_id = ?
               UNION ALL SELECT k.id FROM komentar k JOIN utas u ON k.induk_id = u.id
             ) SELECT id FROM utas) AS turunan)`, [c.id, c.id]);
    }
    await conn.query('DELETE FROM komentar WHERE id = ?', [c.id]);
  });
  res.json({ ok: true });
});

/**
 * Hapus postingan secara permanen. Penulis boleh menghapus postingannya sendiri;
 * admin dan super admin boleh menghapus postingan siapa pun dengan alasan (masuk log_moderasi).
 * Komentar, suka, dan simpanan ikut terhapus (ON DELETE CASCADE). Laporan tetap ada
 * sebagai riwayat dengan postingan_id = NULL (ON DELETE SET NULL). Foto ikut dihapus dari disk.
 */
r.delete('/postingan/:id', wajibLogin, async (req, res) => {
  const id = idDari(req.params.id);
  const gambar = await transaksi(async conn => {
    const [p] = await conn.query('SELECT id, pengguna_id, acara_id, gambar_path FROM postingan WHERE id = ? FOR UPDATE', [id]);
    if (!p) throw galat(404, 'Postingan tidak ditemukan');
    const milikSendiri = p.pengguna_id === req.pengguna.id;
    if (!milikSendiri && !adalahAdmin(req.pengguna)) throw galat(403, 'Kamu tidak bisa menghapus postingan ini');
    if (p.acara_id) throw galat(400, 'Postingan acara ikut hilang kalau acaranya dihapus. Hapus lewat Kelola acara → pilih acaranya → Pengaturan.');
    if (!milikSendiri) {
      const alasan = teks(req.body?.alasan, { label: 'Alasan', maks: 300 });
      await catat(conn, req.pengguna.id, 'postingan_dihapus', { pengguna: p.pengguna_id }, alasan);
    }
    // Laporan yang belum ditangani selesai dengan sendirinya: postingannya sudah tidak ada.
    await conn.query("UPDATE laporan SET status = 'ditutup' WHERE postingan_id = ? AND status = 'baru'", [p.id]);
    // Lepas dulu rantai balasannya: InnoDB membatasi ON DELETE CASCADE berantai sampai 15 tingkat.
    await conn.query('UPDATE komentar SET induk_id = NULL WHERE postingan_id = ?', [p.id]);
    await conn.query('DELETE FROM postingan WHERE id = ?', [p.id]);
    return p.gambar_path;
  });
  await hapusBerkas(gambar);
  res.json({ ok: true });
});

/* ---------- Laporan ---------- */

r.post('/postingan/:id/laporan', wajibLogin, async (req, res) => {
  const postingan = await postinganTerlihat(idDari(req.params.id), req.pengguna.id);
  if (postingan.penulis.id === req.pengguna.id) throw galat(400, 'Tidak bisa melaporkan postingan sendiri');
  const alasan = teks(req.body.alasan, { label: 'Alasan', maks: 300 });
  await transaksi(async conn => {
    // Kunci baris pelapor dulu, supaya dua laporan yang dikirim bersamaan tidak sama-sama masuk.
    await conn.query('SELECT id FROM pengguna WHERE id = ? FOR UPDATE', [req.pengguna.id]);
    const [sudah] = await conn.query("SELECT 1 FROM laporan WHERE pelapor_id = ? AND postingan_id = ? AND status = 'baru'", [req.pengguna.id, postingan.id]);
    if (sudah) throw galat(409, 'Kamu sudah melaporkan postingan ini');
    await conn.query('INSERT INTO laporan (pelapor_id, postingan_id, alasan) VALUES (?, ?, ?)', [req.pengguna.id, postingan.id, alasan]);
  });
  res.status(201).json({ ok: true });
});

export default r;

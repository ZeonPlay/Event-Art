/** Acara: daftar, detail, buat, edit, batalkan, hapus, dan halaman Penyelenggara. */
import { provinsiDekat } from '../lokasi.js';
import { Router } from 'express';
import { query, satu, transaksi } from '../db.js';
import { galat, teks, idDari } from '../galat.js';
import { wajibLogin, wajibPeran, adalahAdmin } from '../auth.js';
import { denganBerkas, hapusBerkas, urlBerkas } from '../berkas.js';
import { KOLOM_ACARA, GABUNG_ACARA, petaAcara, syaratAcara } from '../kueri.js';
import {
  lokalKeUtc, SQL_TERISI, SQL_STATUS_TIKET, alasanTutup, waktuTutup,
  terbitkanTiket, JAM_KUNCI_EDIT, NAMA_TIKET, bacaJadwal, jamPendek
} from '../aturan.js';

const r = Router();
const MAKS_HARGA = 1_000_000_000;
const MAKS_KUOTA = 1_000_000;
const MAKS_OPSI = 255;   // urutan opsi disimpan sebagai TINYINT
const TIPE_PERTANYAAN = ['teks', 'angka', 'pilihan', 'checkbox', 'file'];

/* ---------- Data pendukung form ---------- */

r.get('/kategori', async (req, res) => {
  res.json({ kategori: await query('SELECT kode, nama FROM kategori ORDER BY id') });
});

r.get('/provinsi', async (req, res) => {
  res.json({ provinsi: await query('SELECT id, nama FROM provinsi ORDER BY nama') });
});

r.get('/provinsi/:id/kota', async (req, res) => {
  res.json({ kota: await query('SELECT nama FROM kota WHERE provinsi_id = ? ORDER BY nama', [idDari(req.params.id)]) });
});

/* ---------- Daftar dan detail acara ---------- */

/**
 * Semua acara yang belum lewat (atau baru lewat 1 hari), terdekat dulu. Acara yang postingannya
 * disembunyikan admin, atau yang penyelenggaranya saling blokir dengan penonton, tidak ikut.
 */
r.get('/acara', async (req, res) => {
  const tampil = syaratAcara(req.pengguna?.id || 0);
  const [dekat, rows] = await Promise.all([provinsiDekat(req), query(
    `SELECT ${KOLOM_ACARA}, p.id AS postingan_id,
            (SELECT COUNT(*) FROM suka_postingan s WHERE s.postingan_id = p.id) AS jumlah_suka
       FROM acara a ${GABUNG_ACARA}
       LEFT JOIN postingan p ON p.acara_id = a.id
      WHERE ${tampil.sql} AND a.mulai_pada >= UTC_TIMESTAMP() - INTERVAL 1 DAY
      ORDER BY a.mulai_pada ASC LIMIT 200`, tampil.params
  )]);
  res.json({ acara: rows.map(petaAcara), dekat });
});

/** Pilihan "acara yang dibahas" saat menulis di Obrolan: juga yang sudah lewat, supaya pengalamannya bisa diceritakan. */
r.get('/acara/pilihan', async (req, res) => {
  const tampil = syaratAcara(req.pengguna?.id || 0);
  res.json({
    acara: await query(
      `SELECT a.id, a.judul, a.mulai_pada, a.zona_waktu
         FROM acara a JOIN pengguna pa ON pa.id = a.penyelenggara_id LEFT JOIN postingan p ON p.acara_id = a.id
        WHERE ${tampil.sql} AND a.mulai_pada >= UTC_TIMESTAMP() - INTERVAL 90 DAY
        ORDER BY ABS(TIMESTAMPDIFF(MINUTE, UTC_TIMESTAMP(), a.mulai_pada)), a.id LIMIT 100`, tampil.params)
  });
});

/**
 * Detail acara. Selain yang boleh melihat seperti biasa, tetap bisa dibuka oleh admin, penyelenggaranya,
 * dan orang yang sudah mendaftar (mis. untuk membaca aturan refund) selama acaranya belum dihapus.
 */
async function ambilAcara(id, pengguna) {
  const saya = pengguna?.id || 0;
  const tampil = syaratAcara(saya);
  const row = await satu(
    `SELECT ${KOLOM_ACARA}, p.id AS postingan_id,
       (${tampil.sql}) AS boleh_lihat,
       (a.dihapus_pada IS NULL AND pa.aktif AND (a.penyelenggara_id = ? OR EXISTS (
          SELECT 1 FROM pendaftaran pd JOIN jenis_pendaftaran jd ON jd.id = pd.jenis_pendaftaran_id
           WHERE jd.acara_id = a.id AND pd.pengguna_id = ?))) AS terlibat
       FROM acara a ${GABUNG_ACARA} LEFT JOIN postingan p ON p.acara_id = a.id WHERE a.id = ?`, [...tampil.params, saya, saya, id]);
  const admin = !!pengguna?.aktif && adalahAdmin(pengguna);
  if (!row || !(row.boleh_lihat || row.terlibat || admin)) throw galat(404, 'Acara tidak ditemukan');
  return { ...row, boleh_lihat: !!row.boleh_lihat };
}

async function jenisAcara(conn, acaraId) {
  const jenis = await conn.query(
    `SELECT j.id, j.nama, j.harga, j.kuota, j.tutup_jam_sebelum, j.jam_mulai, j.jam_selesai, j.qris_path, j.ditutup, ${SQL_TERISI} AS terisi
       FROM jenis_pendaftaran j WHERE j.acara_id = ? ORDER BY j.id`, [acaraId]);
  if (!jenis.length) return [];
  const pertanyaan = await conn.query(
    `SELECT q.id, q.jenis_pendaftaran_id, q.label, q.tipe, q.wajib FROM pertanyaan q
       JOIN jenis_pendaftaran j ON j.id = q.jenis_pendaftaran_id WHERE j.acara_id = ? ORDER BY q.urutan`, [acaraId]);
  const opsi = await conn.query(
    `SELECT o.id, o.pertanyaan_id, o.teks FROM opsi_pertanyaan o
       JOIN pertanyaan q ON q.id = o.pertanyaan_id JOIN jenis_pendaftaran j ON j.id = q.jenis_pendaftaran_id
      WHERE j.acara_id = ? ORDER BY o.urutan`, [acaraId]);
  return jenis.map(j => ({
    ...j,
    ditutup: !!j.ditutup,
    jam_mulai: jamPendek(j.jam_mulai),
    jam_selesai: jamPendek(j.jam_selesai),
    qris: urlBerkas(j.qris_path),
    qris_path: undefined,
    pertanyaan: pertanyaan.filter(q => q.jenis_pendaftaran_id === j.id).map(q => ({
      id: q.id, label: q.label, tipe: q.tipe, wajib: !!q.wajib,
      opsi: opsi.filter(o => o.pertanyaan_id === q.id).map(o => ({ id: o.id, teks: o.teks }))
    }))
  }));
}

r.get('/acara/:id', async (req, res) => {
  const row = await ambilAcara(idDari(req.params.id), req.pengguna);
  const jenis = await transaksi(conn => jenisAcara(conn, row.acara_id));
  let milikSaya = [];
  if (req.pengguna) {
    milikSaya = await query(
      `SELECT pd.jenis_pendaftaran_id, pd.status FROM pendaftaran pd
         JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id
        WHERE j.acara_id = ? AND pd.pengguna_id = ? AND pd.penanda_aktif = 1`,
      [row.acara_id, req.pengguna.id]);
  }
  const sekarang = new Date();
  res.json({
    acara: {
      ...petaAcara(row),
      milik_saya: req.pengguna?.id === row.penyelenggara_id,
      jenis: jenis.map(j => ({
        ...j,
        tutup_pada: waktuTutup(j, row.mulai_pada),
        alasan_tutup: alasanTutup(j, row, sekarang) || (row.boleh_lihat ? '' : 'Ditutup'),
        status_saya: milikSaya.find(m => m.jenis_pendaftaran_id === j.id)?.status || null
      }))
    }
  });
});

/* ---------- Buat dan edit acara ---------- */

async function idKota(conn, provinsiId, namaKota) {
  const provinsi = (await conn.query('SELECT id FROM provinsi WHERE id = ?', [provinsiId]))[0];
  if (!provinsi) throw galat(400, 'Provinsi tidak valid');
  // Satu perintah: kalau kotanya sudah ada (atau baru dibuat orang lain), id yang lama yang dikembalikan.
  const kota = await conn.query(
    'INSERT INTO kota (provinsi_id, nama) VALUES (?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)', [provinsi.id, namaKota]);
  return kota.insertId;
}

/** Validasi kolom dasar acara (dipakai buat dan edit). */
async function bacaDasarAcara(body) {
  const dasar = {
    judul: teks(body.judul, { label: 'Nama acara', maks: 80 }),
    deskripsi: teks(body.deskripsi, { label: 'Deskripsi', maks: 1000, wajib: false }),
    tempat: teks(body.tempat, { label: 'Tempat', maks: 100 }),
    kota: teks(body.kota, { label: 'Kota', maks: 60 }),
    provinsi_id: idDari(body.provinsi_id),
    zona: String(body.zona || ''),
    mulai: lokalKeUtc(body.tanggal, body.jam, String(body.zona || ''))
  };
  if (dasar.mulai <= new Date()) throw galat(400, 'Waktu acara harus di masa depan');
  const kategori = await satu('SELECT id FROM kategori WHERE kode = ?', [String(body.kategori || '')]);
  if (!kategori) throw galat(400, 'Kategori tidak valid');
  dasar.kategori_id = kategori.id;
  return dasar;
}

function bacaJenis(daftar) {
  if (!Array.isArray(daftar)) return [];
  if (daftar.length > 10) throw galat(400, 'Tiket, lomba, dan stan maksimal 10 dalam satu acara');
  const nama = new Set();
  const objek = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  if (!daftar.every(objek)) throw galat(400, 'Data jenis pendaftaran tidak valid');
  return daftar.map(j => {
    if (Array.isArray(j.pertanyaan) && !j.pertanyaan.every(objek)) throw galat(400, 'Data pertanyaan tidak valid');
    const hasil = { nama: teks(j.nama, { label: 'Nama lomba atau stan', maks: 60 }) };
    if (nama.has(hasil.nama.toLowerCase())) throw galat(400, 'Nama lomba atau stan tidak boleh sama dalam satu acara');
    nama.add(hasil.nama.toLowerCase());

    hasil.harga = j.harga == null || j.harga === '' ? null : Number(j.harga);
    if (hasil.harga !== null && (!Number.isInteger(hasil.harga) || hasil.harga < 1)) throw galat(400, 'Biaya harus bilangan bulat minimal 1');
    if (hasil.harga > MAKS_HARGA) throw galat(400, 'Biaya maksimal Rp1.000.000.000');
    hasil.kuota = j.kuota == null || j.kuota === '' ? null : Number(j.kuota);
    if (hasil.kuota !== null && (!Number.isInteger(hasil.kuota) || hasil.kuota < 1)) throw galat(400, 'Kuota harus bilangan bulat minimal 1, atau dikosongkan');
    if (hasil.kuota > MAKS_KUOTA) throw galat(400, 'Kuota maksimal 1.000.000, atau dikosongkan');
    hasil.tutup_jam_sebelum = null;
    if (hasil.harga !== null) {
      hasil.tutup_jam_sebelum = Number(j.tutup_jam_sebelum ?? 12);
      if (!Number.isInteger(hasil.tutup_jam_sebelum) || hasil.tutup_jam_sebelum < 1 || hasil.tutup_jam_sebelum > 720) {
        throw galat(400, 'Batas tutup pendaftaran berbayar 1–720 jam');
      }
    }
    Object.assign(hasil, bacaJadwal(j.jam_mulai, j.jam_selesai, hasil.nama));
    hasil.qris = hasil.harga !== null ? j.qris || null : null;
    if (hasil.harga !== null && !hasil.qris) throw galat(400, `Gambar QRIS wajib untuk "${hasil.nama}" (berbayar)`);

    const pertanyaan = Array.isArray(j.pertanyaan) ? j.pertanyaan : [];
    if (pertanyaan.length > 20) throw galat(400, 'Maksimal 20 pertanyaan per jenis');
    hasil.pertanyaan = pertanyaan.map(q => {
      const label = teks(q.label, { label: 'Pertanyaan', maks: 60 });
      if (!TIPE_PERTANYAAN.includes(q.tipe)) throw galat(400, 'Tipe pertanyaan tidak valid');
      let opsi = [];
      if (q.tipe === 'pilihan') {
        opsi = (Array.isArray(q.opsi) ? q.opsi : []).map(o => String(o).trim()).filter(Boolean);
        if (opsi.length < 2) throw galat(400, `Pertanyaan "${label}" butuh minimal 2 pilihan`);
        if (opsi.length > MAKS_OPSI) throw galat(400, `Pertanyaan "${label}" maksimal ${MAKS_OPSI} pilihan`);
        if (opsi.some(o => o.length > 80)) throw galat(400, 'Teks pilihan maksimal 80 karakter');
      }
      return { label, tipe: q.tipe, wajib: !!q.wajib, opsi };
    });
    return hasil;
  });
}

r.post('/acara', wajibLogin, wajibPeran('penyelenggara'), async (req, res) => {
  const dasar = await bacaDasarAcara(req.body);
  const jenis = bacaJenis(req.body.jenis);
  const adaBiaya = jenis.some(j => j.harga !== null);
  const refund = adaBiaya ? teks(req.body.aturan_refund, { label: 'Aturan refund', maks: 500 }) : null;

  // Simpan berkas dulu; path-nya masuk ke database di dalam transaksi. Kalau gagal, berkasnya dihapus lagi.
  const id = await denganBerkas(async simpan => {
    const poster = req.body.poster ? await simpan(req.body.poster, { folder: 'poster', label: 'Poster' }) : null;
    for (const j of jenis) {
      if (j.qris) j.qris = await simpan(j.qris, { folder: 'qris', label: 'Gambar QRIS' });
    }
    return simpanAcara(req.pengguna.id, dasar, jenis, { poster, refund });
  });
  res.status(201).json({ id });
});

const simpanAcara = (penyelenggaraId, dasar, jenis, { poster, refund }) =>
  transaksi(async conn => {
    const kotaId = await idKota(conn, dasar.provinsi_id, dasar.kota);
    const acara = await conn.query(
      `INSERT INTO acara (penyelenggara_id, kategori_id, kota_id, judul, deskripsi, poster_path, tempat, mulai_pada, zona_waktu, aturan_refund)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [penyelenggaraId, dasar.kategori_id, kotaId, dasar.judul, dasar.deskripsi, poster, dasar.tempat, dasar.mulai, dasar.zona, refund]);
    for (const j of jenis) {
      const baris = await conn.query(
        'INSERT INTO jenis_pendaftaran (acara_id, nama, harga, kuota, tutup_jam_sebelum, jam_mulai, jam_selesai, qris_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [acara.insertId, j.nama, j.harga, j.kuota, j.tutup_jam_sebelum, j.jam_mulai, j.jam_selesai, j.qris]
      ).catch(error => {
        // Database menganggap "Café" dan "Cafe" sama, jadi pemeriksaan di bacaJenis() belum tentu menangkapnya.
        if (error.errno === 1062 && /uq_jenis_nama/.test(error.sqlMessage)) throw galat(400, 'Nama lomba atau stan tidak boleh sama dalam satu acara');
        throw error;
      });
      for (const [i, q] of j.pertanyaan.entries()) {
        const tanya = await conn.query(
          'INSERT INTO pertanyaan (jenis_pendaftaran_id, label, tipe, wajib, urutan) VALUES (?, ?, ?, ?, ?)',
          [baris.insertId, q.label, q.tipe, q.wajib, i + 1]);
        for (const [k, o] of q.opsi.entries()) {
          await conn.query('INSERT INTO opsi_pertanyaan (pertanyaan_id, teks, urutan) VALUES (?, ?, ?)', [tanya.insertId, o, k + 1]);
        }
      }
    }
    // Postingan resmi acara: tempat komentar, suka, simpan, dan laporannya. Tidak ikut tampil di Obrolan.
    await conn.query('INSERT INTO postingan (pengguna_id, acara_id) VALUES (?, ?)', [penyelenggaraId, acara.insertId]);
    return acara.insertId;
  });

/** Acara milik penyelenggara yang sedang login (dipakai edit, batal, hapus, pendaftar). */
async function acaraMilikSaya(req, conn = null) {
  const sql = 'SELECT * FROM acara WHERE id = ? AND dihapus_pada IS NULL' + (conn ? ' FOR UPDATE' : '');
  const rows = await (conn || { query }).query(sql, [idDari(req.params.id)]);
  const acara = rows[0];
  if (!acara) throw galat(404, 'Acara tidak ditemukan');
  if (acara.penyelenggara_id !== req.pengguna.id) throw galat(403, 'Ini bukan acaramu');
  return acara;
}

function cekBolehEdit(acara, dasar) {
  if (acara.dibatalkan_pada) throw galat(400, 'Acara yang dibatalkan tidak bisa diedit');
  if (Date.now() >= new Date(acara.mulai_pada).getTime() - JAM_KUNCI_EDIT * 3600000) {
    throw galat(400, `Edit acara dikunci ${JAM_KUNCI_EDIT} jam sebelum acara mulai`);
  }
  // Jadwal baru juga tidak boleh masuk jendela kunci, supaya acara tidak bisa dimajukan mendadak.
  const jadwalBerubah = dasar.mulai.getTime() !== new Date(acara.mulai_pada).getTime();
  if (jadwalBerubah && dasar.mulai.getTime() - Date.now() < JAM_KUNCI_EDIT * 3600000) {
    throw galat(400, `Jadwal baru minimal ${JAM_KUNCI_EDIT} jam dari sekarang`);
  }
}

r.put('/acara/:id', wajibLogin, wajibPeran('penyelenggara'), async (req, res) => {
  const dasar = await bacaDasarAcara(req.body);
  // Periksa hak dan batas waktunya sebelum menyimpan poster, lalu sekali lagi di dalam transaksi.
  const sekarang = await acaraMilikSaya(req);
  cekBolehEdit(sekarang, dasar);
  const tersembunyi = !!(await satu('SELECT 1 FROM postingan WHERE acara_id = ? AND disembunyikan_pada IS NOT NULL', [sekarang.id]));
  const posterLama = await denganBerkas(async simpan => {
    const poster = req.body.poster ? await simpan(req.body.poster, { folder: 'poster', privat: tersembunyi, label: 'Poster' }) : null;
    return simpanEdit(req, dasar, poster);
  });
  await hapusBerkas(posterLama);
  res.json({ ok: true });
});

/** Simpan hasil edit. Mengembalikan path poster lama kalau diganti (untuk dihapus), selain itu null. */
const simpanEdit = (req, dasar, poster) =>
  transaksi(async conn => {
    const acara = await acaraMilikSaya(req, conn);
    cekBolehEdit(acara, dasar);
    const adaBiaya = (await conn.query('SELECT 1 FROM jenis_pendaftaran WHERE acara_id = ? AND harga IS NOT NULL LIMIT 1', [acara.id])).length > 0;
    const refund = adaBiaya ? teks(req.body.aturan_refund, { label: 'Aturan refund', maks: 500 }) : null;
    const kotaId = await idKota(conn, dasar.provinsi_id, dasar.kota);
    await conn.query(
      `UPDATE acara SET kategori_id = ?, kota_id = ?, judul = ?, deskripsi = ?, tempat = ?, mulai_pada = ?, zona_waktu = ?,
              aturan_refund = ?, poster_path = COALESCE(?, poster_path) WHERE id = ?`,
      [dasar.kategori_id, kotaId, dasar.judul, dasar.deskripsi, dasar.tempat, dasar.mulai, dasar.zona, refund, poster, acara.id]);
    return poster ? acara.poster_path : null;
  });

r.post('/acara/:id/batal', wajibLogin, wajibPeran('penyelenggara'), async (req, res) => {
  await transaksi(async conn => {
    const acara = await acaraMilikSaya(req, conn);
    if (acara.dibatalkan_pada) throw galat(400, 'Acara sudah dibatalkan');
    // Tiket otomatis berstatus "hangus" karena statusnya dihitung dari dibatalkan_pada.
    await conn.query('UPDATE acara SET dibatalkan_pada = UTC_TIMESTAMP() WHERE id = ?', [acara.id]);
  });
  res.json({ ok: true });
});

/** Salah pilih "Pakai tiket": hapus tiketnya selama belum ada yang mendaftar. Lomba dan stan tidak berubah. */
r.post('/acara/:id/bebas-datang', wajibLogin, wajibPeran('penyelenggara'), async (req, res) => {
  const qris = await transaksi(async conn => {
    const acara = await acaraMilikSaya(req, conn);
    if (acara.dibatalkan_pada) throw galat(400, 'Acara sudah dibatalkan');
    const [tiket] = await conn.query('SELECT id, qris_path FROM jenis_pendaftaran WHERE acara_id = ? AND nama = ? FOR UPDATE', [acara.id, NAMA_TIKET]);
    if (!tiket) throw galat(409, 'Acara ini sudah bebas datang');
    if ((await conn.query('SELECT 1 FROM pendaftaran WHERE jenis_pendaftaran_id = ? LIMIT 1', [tiket.id])).length) {
      throw galat(409, 'Sudah ada yang mendaftar tiket, jadi tidak bisa diubah');
    }
    await conn.query('DELETE FROM jenis_pendaftaran WHERE id = ?', [tiket.id]);
    // Tidak ada lagi yang berbayar: aturan refund-nya tidak berlaku.
    await conn.query(`UPDATE acara SET aturan_refund = NULL WHERE id = ?
      AND NOT EXISTS (SELECT 1 FROM jenis_pendaftaran WHERE acara_id = ? AND harga IS NOT NULL)`, [acara.id, acara.id]);
    return tiket.qris_path;
  });
  await hapusBerkas(qris);
  res.json({ ok: true });
});

r.delete('/acara/:id', wajibLogin, wajibPeran('penyelenggara'), async (req, res) => {
  const { hasil, berkas = [] } = await transaksi(async conn => {
    const acara = await acaraMilikSaya(req, conn);
    if (!acara.dibatalkan_pada) throw galat(400, 'Batalkan acara terlebih dahulu sebelum menghapus');
    const [{ pendaftar }] = await conn.query(
      'SELECT COUNT(*) AS pendaftar FROM pendaftaran pd JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id WHERE j.acara_id = ?', [acara.id]);
    const [{ laporan }] = await conn.query(
      'SELECT COUNT(*) AS laporan FROM laporan l JOIN postingan p ON p.id = l.postingan_id WHERE p.acara_id = ?', [acara.id]);
    if (pendaftar || laporan) {
      // Sudah ada data penting: acara hanya disembunyikan, datanya tetap tersimpan.
      await conn.query('UPDATE acara SET dihapus_pada = UTC_TIMESTAMP() WHERE id = ?', [acara.id]);
      return { hasil: 'disembunyikan' };
    }
    const qris = await conn.query('SELECT qris_path FROM jenis_pendaftaran WHERE acara_id = ? AND qris_path IS NOT NULL', [acara.id]);
    // Lepas dulu rantai balasannya: InnoDB membatasi ON DELETE CASCADE berantai sampai 15 tingkat.
    await conn.query('UPDATE komentar SET induk_id = NULL WHERE postingan_id IN (SELECT id FROM postingan WHERE acara_id = ?)', [acara.id]);
    await conn.query('DELETE FROM acara WHERE id = ?', [acara.id]);
    return { hasil: 'dihapus', berkas: [acara.poster_path, ...qris.map(q => q.qris_path)] };
  });
  await Promise.all(berkas.map(hapusBerkas));
  res.json({ ok: true, hasil });
});

/* ---------- Halaman Penyelenggara ---------- */

r.get('/penyelenggara/acara', wajibLogin, wajibPeran('penyelenggara'), async (req, res) => {
  const rows = await query(
    `SELECT ${KOLOM_ACARA}, p.id AS postingan_id,
       (SELECT COUNT(*) FROM pendaftaran pd JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id
         WHERE j.acara_id = a.id AND a.dibatalkan_pada IS NULL AND pd.status = 'menunggu_approval') AS jumlah_menunggu
       FROM acara a ${GABUNG_ACARA} LEFT JOIN postingan p ON p.acara_id = a.id
      WHERE a.penyelenggara_id = ? AND a.dihapus_pada IS NULL
      ORDER BY a.dibuat_pada DESC`, [req.pengguna.id]);
  res.json({ acara: rows.map(row => ({ ...petaAcara(row), jumlah_menunggu: row.jumlah_menunggu })) });
});

r.get('/acara/:id/pendaftar', wajibLogin, wajibPeran('penyelenggara'), async (req, res) => {
  const acara = await acaraMilikSaya(req);
  const { jenis, pendaftar, jawaban } = await transaksi(async conn => {
    const jenis = await jenisAcara(conn, acara.id);
    const pendaftar = await conn.query(
      `SELECT pd.id, pd.jenis_pendaftaran_id, pd.nama_tampil, pd.status, j.harga,
              pd.bukti_bayar_path, pd.alasan_penolakan, pd.dibuat_pada, j.nama AS jenis_nama,
              u.id AS pengguna_id, u.username, u.foto_path, t.kode, t.cekin_pada, ${SQL_STATUS_TIKET} AS status_tiket
         FROM pendaftaran pd
         JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id
         JOIN acara a ON a.id = j.acara_id
         JOIN pengguna u ON u.id = pd.pengguna_id
         LEFT JOIN tiket t ON t.pendaftaran_id = pd.id
        WHERE j.acara_id = ? ORDER BY pd.dibuat_pada DESC`, [acara.id]);
    const jawaban = await conn.query(
      `SELECT jw.pendaftaran_id, q.label, q.tipe, jw.nilai, o.teks AS opsi, jw.berkas_path
         FROM jawaban_pendaftaran jw
         JOIN pertanyaan q ON q.id = jw.pertanyaan_id
         JOIN pendaftaran pd ON pd.id = jw.pendaftaran_id
         JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id
         LEFT JOIN opsi_pertanyaan o ON o.id = jw.opsi_id
        WHERE j.acara_id = ? ORDER BY q.urutan`, [acara.id]);
    return { jenis, pendaftar, jawaban };
  });
  res.json({
    jenis,
    pendaftar: pendaftar.map(p => ({
      ...p,
      bukti_bayar: urlBerkas(p.bukti_bayar_path),
      bukti_bayar_path: undefined,
      foto: urlBerkas(p.foto_path),
      foto_path: undefined,
      jawaban: jawaban.filter(j => j.pendaftaran_id === p.id).map(j => ({
        label: j.label, tipe: j.tipe, nilai: j.opsi ?? j.nilai, berkas: urlBerkas(j.berkas_path)
      }))
    }))
  });
});

r.patch('/jenis/:id', wajibLogin, wajibPeran('penyelenggara'), async (req, res) => {
  const jenis = await satu(
    `SELECT j.id, j.nama, a.penyelenggara_id, a.dibatalkan_pada FROM jenis_pendaftaran j JOIN acara a ON a.id = j.acara_id
      WHERE j.id = ? AND a.dihapus_pada IS NULL`, [idDari(req.params.id)]);
  if (!jenis) throw galat(404, 'Jenis pendaftaran tidak ditemukan');
  if (jenis.penyelenggara_id !== req.pengguna.id) throw galat(403, 'Ini bukan acaramu');
  if (jenis.dibatalkan_pada) throw galat(400, 'Acara sudah dibatalkan');
  // Satu rute untuk dua tombol: Tutup/Buka pendaftaran dan Ubah jam kegiatan.
  if ('jam_mulai' in req.body) {
    const jadwal = bacaJadwal(req.body.jam_mulai, req.body.jam_selesai, jenis.nama);
    await query('UPDATE jenis_pendaftaran SET jam_mulai = ?, jam_selesai = ? WHERE id = ?', [jadwal.jam_mulai, jadwal.jam_selesai, jenis.id]);
  } else {
    await query('UPDATE jenis_pendaftaran SET ditutup = ? WHERE id = ?', [!!req.body.ditutup, jenis.id]);
  }
  res.json({ ok: true });
});

/* ---------- Setujui, tolak, cek-in ---------- */

async function pendaftaranUntukPemilik(conn, req) {
  const rows = await conn.query(
    `SELECT pd.*, a.penyelenggara_id, a.dibatalkan_pada FROM pendaftaran pd
       JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id JOIN acara a ON a.id = j.acara_id
      WHERE pd.id = ? FOR UPDATE`, [idDari(req.params.id)]);
  const pd = rows[0];
  if (!pd) throw galat(404, 'Pendaftaran tidak ditemukan');
  if (pd.penyelenggara_id !== req.pengguna.id) throw galat(403, 'Ini bukan acaramu');
  if (pd.dibatalkan_pada) throw galat(400, 'Acara sudah dibatalkan');
  if (pd.status !== 'menunggu_approval') throw galat(409, 'Pendaftaran ini tidak sedang menunggu persetujuan');
  return pd;
}

r.post('/pendaftaran/:id/setujui', wajibLogin, wajibPeran('penyelenggara'), async (req, res) => {
  const kode = await transaksi(async conn => {
    const pd = await pendaftaranUntukPemilik(conn, req);
    await conn.query("UPDATE pendaftaran SET status = 'disetujui' WHERE id = ?", [pd.id]);
    return terbitkanTiket(conn, pd.id);
  });
  res.json({ ok: true, kode });
});

r.post('/pendaftaran/:id/tolak', wajibLogin, wajibPeran('penyelenggara'), async (req, res) => {
  const alasan = teks(req.body.alasan, { label: 'Alasan', maks: 300 });
  await transaksi(async conn => {
    const pd = await pendaftaranUntukPemilik(conn, req);
    await conn.query("UPDATE pendaftaran SET status = 'ditolak', alasan_penolakan = ? WHERE id = ?", [alasan, pd.id]);
  });
  res.json({ ok: true });
});

r.post('/acara/:id/cekin', wajibLogin, wajibPeran('penyelenggara'), async (req, res) => {
  const acara = await acaraMilikSaya(req);
  const kode = String(req.body.kode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!kode) throw galat(400, 'Kode tiket wajib diisi');
  // Satu UPDATE bersyarat: hanya tiket valid yang berubah. Satu baris berubah = sah.
  const hasil = await query(
    `UPDATE tiket t
       JOIN pendaftaran pd ON pd.id = t.pendaftaran_id
       JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id
       JOIN acara a ON a.id = j.acara_id
        SET t.cekin_pada = UTC_TIMESTAMP()
      WHERE t.kode = ? AND a.id = ? AND t.cekin_pada IS NULL AND a.dibatalkan_pada IS NULL AND pd.status = 'disetujui'`,
    [kode, acara.id]);
  const tiket = await satu(
    `SELECT t.cekin_pada, pd.nama_tampil, j.nama AS jenis_nama, ${SQL_STATUS_TIKET} AS status_tiket
       FROM tiket t JOIN pendaftaran pd ON pd.id = t.pendaftaran_id
       JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id JOIN acara a ON a.id = j.acara_id
      WHERE t.kode = ? AND a.id = ?`, [kode, acara.id]);
  let hasilCekin = 'tidak_dikenal';
  if (hasil.affectedRows === 1) hasilCekin = 'sah';
  else if (tiket?.status_tiket === 'hangus') hasilCekin = 'hangus';
  else if (tiket?.status_tiket === 'terpakai') hasilCekin = 'sudah_dipakai';
  res.json({ hasil: hasilCekin, tiket: tiket && { nama_tampil: tiket.nama_tampil, jenis: tiket.jenis_nama, cekin_pada: tiket.cekin_pada } });
});

export default r;

/** Pendaftaran oleh peserta: daftar, unggah bukti bayar, batal, tiket saya, QR tiket. */
import { Router } from 'express';
import QRCode from 'qrcode';
import { query, satu, transaksi } from '../db.js';
import { galat, teks, idDari } from '../galat.js';
import { wajibLogin, adalahAdmin } from '../auth.js';
import { simpanDataUrl, urlBerkas } from '../berkas.js';
import { perbaruiKedaluwarsa, SQL_TERISI, SQL_STATUS_TIKET, alasanTutup, MENIT_BATAS_BAYAR } from '../aturan.js';

const r = Router();

const PESAN_TUTUP = {
  Dibatalkan: 'Acara ini dibatalkan',
  Ditutup: 'Pendaftaran ini sudah ditutup',
  Penuh: 'Kuota pendaftaran sudah penuh'
};

/** Validasi jawaban formulir terhadap pertanyaan jenis pendaftaran. */
async function bacaJawaban(conn, jenisId, masukan, penggunaId) {
  const pertanyaan = await conn.query('SELECT id, label, tipe, wajib FROM pertanyaan WHERE jenis_pendaftaran_id = ? ORDER BY urutan', [jenisId]);
  const opsi = await conn.query(
    'SELECT o.id, o.pertanyaan_id FROM opsi_pertanyaan o JOIN pertanyaan q ON q.id = o.pertanyaan_id WHERE q.jenis_pendaftaran_id = ?', [jenisId]);
  const peta = new Map((Array.isArray(masukan) ? masukan : []).map(j => [Number(j.pertanyaan_id), j]));
  const hasil = [];
  for (const q of pertanyaan) {
    const j = peta.get(q.id) || {};
    const baris = { pertanyaan_id: q.id, nilai: null, opsi_id: null, berkas_path: null };
    if (q.tipe === 'checkbox') {
      const dicentang = j.nilai === true || j.nilai === 'Ya';
      if (q.wajib && !dicentang) throw galat(400, `"${q.label}" wajib dicentang`);
      baris.nilai = dicentang ? 'Ya' : 'Tidak';
    } else if (q.tipe === 'pilihan') {
      if (j.opsi_id) {
        const cocok = opsi.find(o => o.id === Number(j.opsi_id) && o.pertanyaan_id === q.id);
        if (!cocok) throw galat(400, `Pilihan untuk "${q.label}" tidak valid`);
        baris.opsi_id = cocok.id;
      }
    } else if (q.tipe === 'file') {
      if (j.berkas) {
        baris.berkas_path = await simpanDataUrl(j.berkas, {
          folder: 'jawaban', privat: true, awalan: `${penggunaId}-`, bolehPdf: true, label: q.label
        });
      }
    } else {
      baris.nilai = teks(j.nilai, { label: q.label, maks: 500, wajib: false });
      if (q.tipe === 'angka' && baris.nilai !== null && !/^-?\d+([.,]\d+)?$/.test(baris.nilai)) {
        throw galat(400, `"${q.label}" harus berupa angka`);
      }
    }
    const kosong = baris.nilai === null && baris.opsi_id === null && baris.berkas_path === null;
    if (q.wajib && kosong) throw galat(400, `"${q.label}" wajib diisi`);
    if (!kosong) hasil.push(baris);
  }
  return hasil;
}

/** Daftar ke satu jenis pendaftaran (satu transaksi, kuota dikunci). */
r.post('/jenis/:id/daftar', wajibLogin, async (req, res) => {
  if (req.pengguna.peran === 'admin') throw galat(403, 'Akun admin tidak bisa mendaftar acara');
  const namaTampil = teks(req.body.nama_tampil, { label: 'Nama yang ditampilkan', maks: 60 });

  const hasil = await transaksi(async conn => {
    await perbaruiKedaluwarsa(conn);
    // Kunci baris jenis supaya dua orang tidak mengambil tempat terakhir bersamaan.
    const [jenis] = await conn.query(
      `SELECT j.id, j.harga, j.kuota, j.tutup_jam_sebelum, j.ditutup, j.qris_path,
              a.id AS acara_id, a.penyelenggara_id, a.mulai_pada, a.dibatalkan_pada, a.dihapus_pada
         FROM jenis_pendaftaran j JOIN acara a ON a.id = j.acara_id WHERE j.id = ? FOR UPDATE`, [idDari(req.params.id)]);
    if (!jenis || jenis.dihapus_pada) throw galat(404, 'Jenis pendaftaran tidak ditemukan');
    if (jenis.penyelenggara_id === req.pengguna.id) throw galat(400, 'Tidak bisa mendaftar ke acaramu sendiri');

    const riwayat = await conn.query(
      'SELECT status FROM pendaftaran WHERE jenis_pendaftaran_id = ? AND pengguna_id = ?', [jenis.id, req.pengguna.id]);
    if (riwayat.some(x => x.status === 'diblokir')) throw galat(403, 'Kamu tidak bisa mendaftar lagi di sini');
    if (riwayat.some(x => ['menunggu_bayar', 'menunggu_approval', 'disetujui'].includes(x.status))) {
      throw galat(409, 'Kamu sudah mendaftar ini', 'SUDAH_DAFTAR');
    }

    const [{ terisi }] = await conn.query(`SELECT ${SQL_TERISI} AS terisi FROM jenis_pendaftaran j WHERE j.id = ?`, [jenis.id]);
    const tutup = alasanTutup({ ...jenis, terisi }, jenis);
    if (tutup) throw galat(409, PESAN_TUTUP[tutup]);

    const jawaban = await bacaJawaban(conn, jenis.id, req.body.jawaban, req.pengguna.id);
    const berbayar = jenis.harga != null;
    const baru = await conn.query(
      `INSERT INTO pendaftaran (jenis_pendaftaran_id, pengguna_id, nama_tampil, status, harga_saat_daftar, batas_bayar)
       VALUES (?, ?, ?, ?, ?, ${berbayar ? 'UTC_TIMESTAMP() + INTERVAL ? MINUTE' : 'NULL'})`,
      berbayar
        ? [jenis.id, req.pengguna.id, namaTampil, 'menunggu_bayar', jenis.harga, MENIT_BATAS_BAYAR]
        : [jenis.id, req.pengguna.id, namaTampil, 'menunggu_approval', null]);
    for (const j of jawaban) {
      await conn.query('INSERT INTO jawaban_pendaftaran (pendaftaran_id, pertanyaan_id, nilai, opsi_id, berkas_path) VALUES (?, ?, ?, ?, ?)',
        [baru.insertId, j.pertanyaan_id, j.nilai, j.opsi_id, j.berkas_path]);
    }
    const [pd] = await conn.query('SELECT id, status, harga_saat_daftar, batas_bayar FROM pendaftaran WHERE id = ?', [baru.insertId]);
    return { ...pd, qris: urlBerkas(jenis.qris_path) };
  });
  res.status(201).json({ pendaftaran: hasil });
});

async function pendaftaranSaya(conn, req) {
  const [pd] = await conn.query('SELECT * FROM pendaftaran WHERE id = ? FOR UPDATE', [idDari(req.params.id)]);
  if (!pd || pd.pengguna_id !== req.pengguna.id) throw galat(404, 'Pendaftaran tidak ditemukan');
  return pd;
}

r.post('/pendaftaran/:id/bukti', wajibLogin, async (req, res) => {
  const bukti = await simpanDataUrl(req.body.bukti, {
    folder: 'bukti-bayar', privat: true, awalan: `${req.pengguna.id}-`, label: 'Bukti pembayaran'
  });
  await transaksi(async conn => {
    await perbaruiKedaluwarsa(conn);
    const pd = await pendaftaranSaya(conn, req);
    if (pd.status === 'kedaluwarsa') throw galat(409, 'Batas waktu pembayaran sudah habis. Silakan daftar ulang jika masih dibuka.');
    if (pd.status !== 'menunggu_bayar') throw galat(409, 'Pendaftaran ini tidak sedang menunggu pembayaran');
    await conn.query(
      "UPDATE pendaftaran SET bukti_bayar_path = ?, bukti_diunggah_pada = UTC_TIMESTAMP(), status = 'menunggu_approval' WHERE id = ?",
      [bukti, pd.id]);
  });
  res.json({ ok: true });
});

r.post('/pendaftaran/:id/batal', wajibLogin, async (req, res) => {
  await transaksi(async conn => {
    await perbaruiKedaluwarsa(conn);
    const pd = await pendaftaranSaya(conn, req);
    // Berbayar: selama belum unggah bukti. Gratis: sebelum disetujui.
    const boleh = pd.status === 'menunggu_bayar' || (pd.status === 'menunggu_approval' && pd.harga_saat_daftar == null);
    if (!boleh) throw galat(409, 'Pendaftaran ini tidak bisa dibatalkan lagi');
    await conn.query("UPDATE pendaftaran SET status = 'dibatalkan' WHERE id = ?", [pd.id]);
  });
  res.json({ ok: true });
});

/** Halaman "Tiket saya": semua pendaftaran milik akun ini. */
r.get('/saya/pendaftaran', wajibLogin, async (req, res) => {
  await transaksi(perbaruiKedaluwarsa);
  const rows = await query(
    `SELECT pd.id, pd.nama_tampil, pd.status, pd.harga_saat_daftar, pd.batas_bayar, pd.alasan_penolakan, pd.dibuat_pada,
            j.nama AS jenis_nama, j.qris_path,
            a.id AS acara_id, a.judul, a.mulai_pada, a.zona_waktu, a.tempat, a.dibatalkan_pada,
            ko.nama AS kota, t.kode, t.cekin_pada, ${SQL_STATUS_TIKET} AS status_tiket
       FROM pendaftaran pd
       JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id
       JOIN acara a ON a.id = j.acara_id
       JOIN kota ko ON ko.id = a.kota_id
       LEFT JOIN tiket t ON t.pendaftaran_id = pd.id
      WHERE pd.pengguna_id = ?
      ORDER BY pd.dibuat_pada DESC`, [req.pengguna.id]);
  res.json({
    pendaftaran: rows.map(row => ({
      id: row.id, nama_tampil: row.nama_tampil, status: row.status, harga: row.harga_saat_daftar,
      batas_bayar: row.batas_bayar, alasan_penolakan: row.alasan_penolakan, dibuat_pada: row.dibuat_pada,
      jenis: row.jenis_nama, qris: urlBerkas(row.qris_path),
      acara: { id: row.acara_id, judul: row.judul, mulai_pada: row.mulai_pada, zona_waktu: row.zona_waktu,
        tempat: row.tempat, kota: row.kota, dibatalkan: !!row.dibatalkan_pada },
      tiket: row.kode ? { kode: row.kode, status: row.status_tiket, cekin_pada: row.cekin_pada } : null
    }))
  });
});

/** Gambar QR tiket (SVG). Hanya pemilik tiket atau penyelenggara acaranya. */
r.get('/tiket/:kode/qr.svg', wajibLogin, async (req, res) => {
  const kode = String(req.params.kode).toUpperCase();
  const tiket = await satu(
    `SELECT pd.pengguna_id, a.penyelenggara_id FROM tiket t
       JOIN pendaftaran pd ON pd.id = t.pendaftaran_id
       JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id JOIN acara a ON a.id = j.acara_id
      WHERE t.kode = ?`, [kode]);
  if (!tiket || (tiket.pengguna_id !== req.pengguna.id && tiket.penyelenggara_id !== req.pengguna.id && !adalahAdmin(req.pengguna))) {
    throw galat(404, 'Tiket tidak ditemukan');
  }
  const svg = await QRCode.toString(kode, { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
  res.type('image/svg+xml').set('Cache-Control', 'private, max-age=3600').send(svg);
});

export default r;

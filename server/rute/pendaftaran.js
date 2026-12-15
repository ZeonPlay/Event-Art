/** Pendaftaran oleh peserta: daftar (berbayar sekalian bukti bayar), tiket saya, QR tiket. */
import { Router } from 'express';
import QRCode from 'qrcode';
import { query, satu, transaksi } from '../db.js';
import { galat, teks, idDari } from '../galat.js';
import { wajibLogin, adalahAdmin } from '../auth.js';
import { denganBerkas } from '../berkas.js';
import { syaratAcara } from '../kueri.js';
import { SQL_TERISI, SQL_STATUS_TIKET, alasanTutup, jamPendek } from '../aturan.js';

const r = Router();

const PESAN_TUTUP = {
  Dibatalkan: 'Acara ini dibatalkan',
  Ditutup: 'Pendaftaran ini sudah ditutup',
  Penuh: 'Kuota pendaftaran sudah penuh'
};

// Semua bentuk yang bisa diketik di <input type="number">: 12, -3, 1,5, .5, 1e5.
const POLA_ANGKA = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)(e[+-]?\d+)?$/i;

/**
 * Validasi jawaban formulir terhadap pertanyaan jenis pendaftaran. Berkas belum disimpan:
 * data URL-nya dititipkan di `berkas`, baru ditulis ke disk setelah semuanya lolos.
 */
async function bacaJawaban(jenisId, masukan) {
  const pertanyaan = await query('SELECT id, label, tipe, wajib FROM pertanyaan WHERE jenis_pendaftaran_id = ? ORDER BY urutan', [jenisId]);
  const opsi = await query(
    'SELECT o.id, o.pertanyaan_id FROM opsi_pertanyaan o JOIN pertanyaan q ON q.id = o.pertanyaan_id WHERE q.jenis_pendaftaran_id = ?', [jenisId]);
  const peta = new Map((Array.isArray(masukan) ? masukan : []).filter(j => j && typeof j === 'object').map(j => [Number(j.pertanyaan_id), j]));
  const hasil = [];
  for (const q of pertanyaan) {
    const j = peta.get(q.id) || {};
    const baris = { pertanyaan_id: q.id, nilai: null, opsi_id: null, berkas: null, label: q.label };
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
      baris.berkas = j.berkas || null;
    } else {
      baris.nilai = teks(j.nilai, { label: q.label, maks: 500, wajib: false });
      if (q.tipe === 'angka' && baris.nilai !== null && !POLA_ANGKA.test(baris.nilai)) {
        throw galat(400, `"${q.label}" harus berupa angka`);
      }
    }
    const kosong = baris.nilai === null && baris.opsi_id === null && baris.berkas === null;
    if (q.wajib && kosong) throw galat(400, `"${q.label}" wajib diisi`);
    if (!kosong) hasil.push(baris);
  }
  return hasil;
}

/** Boleh mendaftar ke jenis ini? Dipanggil dua kali: sebelum menyimpan berkas, lalu lagi setelah kuota dikunci. */
async function cekBolehDaftar(conn, jenisId, penggunaId) {
  const tampil = syaratAcara(penggunaId);
  const [jenis] = await conn.query(
    `SELECT j.id, j.harga, j.kuota, j.tutup_jam_sebelum, j.ditutup, ${SQL_TERISI} AS terisi,
            a.penyelenggara_id, a.mulai_pada, a.dibatalkan_pada
       FROM jenis_pendaftaran j JOIN acara a ON a.id = j.acara_id
       JOIN pengguna pa ON pa.id = a.penyelenggara_id LEFT JOIN postingan p ON p.acara_id = a.id
      WHERE j.id = ? AND ${tampil.sql}`, [jenisId, ...tampil.params]);
  if (!jenis) throw galat(404, 'Jenis pendaftaran tidak ditemukan');
  if (jenis.penyelenggara_id === penggunaId) throw galat(400, 'Tidak bisa mendaftar ke acaramu sendiri');

  const riwayat = await conn.query(
    'SELECT status FROM pendaftaran WHERE jenis_pendaftaran_id = ? AND pengguna_id = ?', [jenisId, penggunaId]);
  if (riwayat.some(x => x.status !== 'ditolak')) throw galat(409, 'Kamu sudah mendaftar ini', 'SUDAH_DAFTAR');

  const tutup = alasanTutup(jenis, jenis);
  if (tutup) throw galat(409, PESAN_TUTUP[tutup]);
  return jenis;
}

/**
 * Daftar ke satu jenis pendaftaran. Urutannya: periksa semuanya, simpan berkas, lalu satu
 * transaksi dengan kuota dikunci. Kalau transaksinya gagal, berkasnya dihapus lagi.
 * Jenis berbayar: bukti pembayaran QRIS wajib dikirim bersama formulir.
 */
r.post('/jenis/:id/daftar', wajibLogin, async (req, res) => {
  // Super Admin boleh ikut acara; akun admin biasa tidak (spesifikasi bagian 4).
  if (req.pengguna.peran === 'admin') throw galat(403, 'Akun admin tidak bisa mendaftar acara');
  const namaTampil = teks(req.body.nama_tampil, { label: 'Nama yang ditampilkan', maks: 60 });
  const jenisId = idDari(req.params.id);
  const saya = req.pengguna.id;

  const jenis = await cekBolehDaftar({ query }, jenisId, saya);
  const jawaban = await bacaJawaban(jenisId, req.body.jawaban);
  if (jenis.harga != null && !req.body.bukti) throw galat(400, 'Unggah bukti pembayaran terlebih dahulu');

  const id = await denganBerkas(async simpan => {
    for (const j of jawaban) {
      j.berkas_path = j.berkas
        ? await simpan(j.berkas, { folder: 'jawaban', privat: true, awalan: `${saya}-`, bolehPdf: true, label: j.label }) : null;
    }
    const bukti = jenis.harga != null
      ? await simpan(req.body.bukti, { folder: 'bukti-bayar', privat: true, awalan: `${saya}-`, label: 'Bukti pembayaran' }) : null;

    return transaksi(async conn => {
      // Kunci baris jenis supaya dua orang tidak mengambil tempat terakhir bersamaan, dan baris acara
      // (kunci baca) supaya acaranya tidak dibatalkan di tengah jalan. Harus query pertama di transaksi,
      // jadi pemeriksaan di bawahnya sudah melihat pendaftaran orang yang selesai lebih dulu.
      await conn.query('SELECT id FROM jenis_pendaftaran WHERE id = ? FOR UPDATE', [jenisId]);
      await conn.query('SELECT a.id FROM acara a WHERE a.id = (SELECT acara_id FROM jenis_pendaftaran WHERE id = ?) LOCK IN SHARE MODE', [jenisId]);
      await cekBolehDaftar(conn, jenisId, saya);
      const baru = await conn.query(
        'INSERT INTO pendaftaran (jenis_pendaftaran_id, pengguna_id, nama_tampil, bukti_bayar_path) VALUES (?, ?, ?, ?)',
        [jenisId, saya, namaTampil, bukti]);
      for (const j of jawaban) {
        await conn.query('INSERT INTO jawaban_pendaftaran (pendaftaran_id, pertanyaan_id, nilai, opsi_id, berkas_path) VALUES (?, ?, ?, ?, ?)',
          [baru.insertId, j.pertanyaan_id, j.nilai, j.opsi_id, j.berkas_path]);
      }
      return baru.insertId;
    });
  });
  res.status(201).json({ pendaftaran: { id, status: 'menunggu_approval' } });
});

/** Halaman "Tiket saya": semua pendaftaran milik akun ini. */
r.get('/saya/pendaftaran', wajibLogin, async (req, res) => {
  const rows = await query(
    `SELECT pd.id, pd.nama_tampil, pd.status, pd.alasan_penolakan, pd.dibuat_pada,
            j.nama AS jenis_nama, j.harga, j.jam_mulai, j.jam_selesai,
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
      id: row.id, nama_tampil: row.nama_tampil, status: row.status, harga: row.harga,
      alasan_penolakan: row.alasan_penolakan, dibuat_pada: row.dibuat_pada, jenis: row.jenis_nama,
      jam_mulai: jamPendek(row.jam_mulai), jam_selesai: jamPendek(row.jam_selesai),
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
  const svg = await QRCode.toString(kode, { type: 'svg', margin: 4, errorCorrectionLevel: 'Q', color: { dark: '#000000', light: '#ffffff' } });
  res.type('image/svg+xml').set('Cache-Control', 'private, max-age=3600').send(svg);
});

export default r;

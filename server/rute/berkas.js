/** Berkas privat: hanya bisa dibuka oleh pihak yang berhak. */
import { Router } from 'express';
import path from 'node:path';
import { query } from '../db.js';
import { galat } from '../galat.js';
import { wajibLogin, adalahAdmin } from '../auth.js';
import { FOLDER_UNGGAHAN, mimeDari } from '../berkas.js';

const r = Router();

/** Untuk setiap folder privat: siapa saja yang boleh melihat berkas ini? */
const PEMILIK = {
  verifikasi: relatif => query('SELECT pengguna_id AS pemilik, NULL AS penyelenggara FROM pengajuan_verifikasi WHERE bukti_path = ?', [relatif]),
  'bukti-bayar': relatif => query(
    `SELECT pd.pengguna_id AS pemilik, a.penyelenggara_id AS penyelenggara FROM pendaftaran pd
       JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id JOIN acara a ON a.id = j.acara_id
      WHERE pd.bukti_bayar_path = ?`, [relatif]),
  jawaban: relatif => query(
    `SELECT pd.pengguna_id AS pemilik, a.penyelenggara_id AS penyelenggara FROM jawaban_pendaftaran jw
       JOIN pendaftaran pd ON pd.id = jw.pendaftaran_id
       JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id JOIN acara a ON a.id = j.acara_id
      WHERE jw.berkas_path = ?`, [relatif]),
  // Foto dan poster dari postingan yang disembunyikan admin (dipindah ke sini saat disembunyikan).
  postingan: relatif => query('SELECT NULL AS pemilik, NULL AS penyelenggara FROM postingan WHERE gambar_path = ?', [relatif]),
  poster: relatif => query('SELECT NULL AS pemilik, penyelenggara_id AS penyelenggara FROM acara WHERE poster_path = ?', [relatif])
};

const BOLEH_ADMIN = new Set(['verifikasi', 'postingan', 'poster']);

r.get('/berkas/privat/:folder/:nama', wajibLogin, async (req, res) => {
  const { folder, nama } = req.params;
  if (!Object.hasOwn(PEMILIK, folder) || !/^[\w-]+\.(jpg|png|webp|gif|pdf)$/.test(nama)) throw galat(404, 'Berkas tidak ditemukan');
  const relatif = `privat/${folder}/${nama}`;
  const [baris] = await PEMILIK[folder](relatif);
  const saya = req.pengguna;
  // Admin hanya perlu bukti verifikasi dan isi postingan yang ia moderasi; bukti bayar dan jawaban
  // cukup untuk peserta dan penyelenggaranya.
  const boleh = baris && (baris.pemilik === saya.id || baris.penyelenggara === saya.id || (BOLEH_ADMIN.has(folder) && adalahAdmin(saya)));
  if (!boleh) throw galat(404, 'Berkas tidak ditemukan');
  res.set({ 'Content-Type': mimeDari(nama), 'Cache-Control': 'private, max-age=600', 'Content-Disposition': 'inline' });
  res.sendFile(path.join(FOLDER_UNGGAHAN, relatif));
});

export default r;

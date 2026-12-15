/** Potongan SQL dan pemetaan baris yang dipakai beberapa rute. */
import { urlBerkas } from './berkas.js';
import { JAM_TUTUP_GRATIS } from './aturan.js';

/**
 * Catat tindakan admin di log_moderasi. Sasaran: tepat satu dari
 * { pengguna }, { pengajuan }, { laporan } (CHECK ck_log_satu_sasaran).
 */
export async function catat(conn, adminId, tindakan, sasaran, alasan) {
  await conn.query(
    `INSERT INTO log_moderasi (admin_id, tindakan, sasaran_pengguna_id, sasaran_pengajuan_id, sasaran_laporan_id, alasan)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [adminId, tindakan, sasaran.pengguna ?? null, sasaran.pengajuan ?? null, sasaran.laporan ?? null, alasan]);
}

export const penulis = (row, awalan = 'penulis_') => ({
  id: row[awalan + 'id'],
  nama: row[awalan + 'nama'],
  username: row[awalan + 'username'],
  peran: row[awalan + 'peran'],
  foto: urlBerkas(row[awalan + 'foto_path']),
  terverifikasi: row[awalan + 'peran'] === 'penyelenggara'
});

/** Kolom acara + kategori + lokasi + penyelenggara. Alias: a, k, ko, pr, pa. */
export const KOLOM_ACARA = `
  a.id AS acara_id, a.judul, a.deskripsi, a.poster_path, a.tempat, a.mulai_pada, a.zona_waktu,
  a.aturan_refund, a.dibatalkan_pada, a.dihapus_pada, a.dibuat_pada AS acara_dibuat_pada,
  k.kode AS kategori_kode, k.nama AS kategori_nama,
  ko.nama AS kota, pr.id AS provinsi_id, pr.nama AS provinsi,
  pa.id AS penyelenggara_id, pa.nama AS penyelenggara_nama, pa.username AS penyelenggara_username,
  pa.peran AS penyelenggara_peran, pa.foto_path AS penyelenggara_foto_path,
  (SELECT COUNT(*) FROM jenis_pendaftaran jj WHERE jj.acara_id = a.id) AS jumlah_jenis,
  EXISTS (SELECT 1 FROM jenis_pendaftaran jj WHERE jj.acara_id = a.id AND NOT jj.ditutup
      AND UTC_TIMESTAMP() < a.mulai_pada - INTERVAL IFNULL(jj.tutup_jam_sebelum, ${JAM_TUTUP_GRATIS}) HOUR
      AND (jj.kuota IS NULL OR jj.kuota > (SELECT COUNT(*) FROM pendaftaran x
            WHERE x.jenis_pendaftaran_id = jj.id AND x.penanda_aktif = 1))) AS ada_yang_buka,
  (SELECT MIN(IFNULL(jj.harga, 0)) FROM jenis_pendaftaran jj WHERE jj.acara_id = a.id AND NOT jj.ditutup) AS harga_min,
  (SELECT MAX(IFNULL(jj.harga, 0)) FROM jenis_pendaftaran jj WHERE jj.acara_id = a.id AND NOT jj.ditutup) AS harga_maks`;

export const GABUNG_ACARA = `
  JOIN kategori k ON k.id = a.kategori_id
  JOIN kota ko ON ko.id = a.kota_id
  JOIN provinsi pr ON pr.id = ko.provinsi_id
  JOIN pengguna pa ON pa.id = a.penyelenggara_id`;

export function petaAcara(row) {
  return {
    id: row.acara_id,
    judul: row.judul,
    deskripsi: row.deskripsi,
    poster: urlBerkas(row.poster_path),
    tempat: row.tempat,
    kota: row.kota,
    provinsi_id: row.provinsi_id,
    provinsi: row.provinsi,
    mulai_pada: row.mulai_pada,
    zona_waktu: row.zona_waktu,
    aturan_refund: row.aturan_refund,
    dibatalkan: !!row.dibatalkan_pada,
    kategori: { kode: row.kategori_kode, nama: row.kategori_nama },
    penyelenggara: penulis(row, 'penyelenggara_'),
    jumlah_jenis: row.jumlah_jenis,
    // Rentang harga jenis yang masih dibuka (0 = gratis); null kalau tidak ada yang dibuka.
    harga: row.harga_min === null || row.harga_min === undefined ? null : { min: Number(row.harga_min), maks: Number(row.harga_maks) },
    // Masih bisa mendaftar: ada jenis yang belum ditutup, belum lewat batas waktu, dan belum penuh.
    pendaftaran_dibuka: !row.dibatalkan_pada && !!row.ada_yang_buka,
    postingan_id: row.postingan_id ?? null
  };
}

/** Tidak ada blokir (arah mana pun) antara penonton dan akun di `kolom`. Butuh parameter penontonId dua kali. */
const tanpaBlokir = kolom => `NOT EXISTS (SELECT 1 FROM blokir b
            WHERE (b.pemblokir_id = ? AND b.diblokir_id = ${kolom})
               OR (b.pemblokir_id = ${kolom} AND b.diblokir_id = ?))`;

/**
 * Syarat acara boleh tampil (dan didaftari) untuk penonton tertentu, aturannya sama dengan
 * postingannya. Alias: a (acara), pa (penyelenggara), p (postingan acara, LEFT JOIN).
 */
export const syaratAcara = penontonId => ({
  sql: `a.dihapus_pada IS NULL AND pa.aktif AND p.disembunyikan_pada IS NULL AND ${tanpaBlokir('a.penyelenggara_id')}`,
  params: [penontonId, penontonId]
});

/**
 * Syarat postingan boleh tampil untuk penonton tertentu:
 * tidak disembunyikan admin, penulis aktif, acaranya tidak dihapus,
 * dan tidak ada blokir di antara penonton dan penulis.
 * Alias: p (postingan), u (penulis), a (acara, LEFT JOIN).
 */
export function syaratTampil(penontonId) {
  const dasar = 'p.disembunyikan_pada IS NULL AND u.aktif AND (a.id IS NULL OR a.dihapus_pada IS NULL)';
  if (!penontonId) return { sql: dasar, params: [] };
  return { sql: `${dasar} AND ${tanpaBlokir('p.pengguna_id')}`, params: [penontonId, penontonId] };
}

/** Kolom postingan lengkap. Butuh parameter penontonId lima kali (blokir dua kali, disukai, disimpan, diikuti). */
export const KOLOM_POSTINGAN = `
  p.id, p.isi, p.gambar_path, p.dibuat_pada, p.acara_id AS p_acara_id,
  u.id AS penulis_id, u.nama AS penulis_nama, u.username AS penulis_username, u.peran AS penulis_peran,
  u.foto_path AS penulis_foto_path,
  kp.nama AS topik,
  (SELECT COUNT(*) FROM suka_postingan s WHERE s.postingan_id = p.id) AS jumlah_suka,
  (SELECT COUNT(*) FROM komentar c JOIN pengguna cu ON cu.id = c.pengguna_id
    WHERE c.postingan_id = p.id AND cu.aktif AND ${tanpaBlokir('c.pengguna_id')}) AS jumlah_komentar,
  EXISTS (SELECT 1 FROM suka_postingan s WHERE s.postingan_id = p.id AND s.pengguna_id = ?) AS disukai,
  EXISTS (SELECT 1 FROM simpanan s WHERE s.postingan_id = p.id AND s.pengguna_id = ?) AS disimpan,
  EXISTS (SELECT 1 FROM mengikuti m WHERE m.diikuti_id = p.pengguna_id AND m.pengikut_id = ?) AS mengikuti_penulis,
  ${KOLOM_ACARA}`;

export const GABUNG_POSTINGAN = `
  FROM postingan p
  JOIN pengguna u ON u.id = p.pengguna_id
  LEFT JOIN kategori kp ON kp.id = p.kategori_id
  LEFT JOIN acara a ON a.id = p.acara_id
  LEFT JOIN kategori k ON k.id = a.kategori_id
  LEFT JOIN kota ko ON ko.id = a.kota_id
  LEFT JOIN provinsi pr ON pr.id = ko.provinsi_id
  LEFT JOIN pengguna pa ON pa.id = a.penyelenggara_id`;

export function petaPostingan(row) {
  return {
    id: row.id,
    isi: row.isi,
    gambar: urlBerkas(row.gambar_path),
    dibuat_pada: row.dibuat_pada,
    penulis: penulis(row),
    topik: row.p_acara_id ? row.kategori_nama : row.topik,
    jumlah_suka: row.jumlah_suka,
    jumlah_komentar: row.jumlah_komentar,
    disukai: !!row.disukai,
    disimpan: !!row.disimpan,
    mengikuti_penulis: !!row.mengikuti_penulis,
    acara: row.p_acara_id ? petaAcara({ ...row, postingan_id: row.id }) : null
  };
}

/** Escape karakter khusus LIKE. */
export const polaCari = kata => '%' + String(kata).replace(/[\\%_]/g, c => '\\' + c) + '%';

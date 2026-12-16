/**
 * Aturan bisnis yang dijaga server (DESAIN-LOGIKA.md bagian 3).
 * SQL tidak bisa menjamin aturan ini sendirian.
 */
import { randomInt } from 'node:crypto';
import { galat } from './galat.js';

export const SELISIH_ZONA = { WIB: 7, WITA: 8, WIT: 9 };
export const JAM_TUTUP_GRATIS = 24;
export const JAM_KUNCI_EDIT = 48;
/** Nama jenis untuk tiket pengunjung. Tanpa jenis ini, pengunjung bebas datang; jenis lain adalah lomba atau stan. */
export const NAMA_TIKET = 'Tiket masuk';

/** Tanggal + jam lokal acara (WIB/WITA/WIT) -> Date UTC. */
export function lokalKeUtc(tanggal, jam, zona) {
  const cocokTanggal = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tanggal || ''));
  const cocokJam = /^(\d{2}):(\d{2})$/.exec(String(jam || ''));
  if (!cocokTanggal || !cocokJam) throw galat(400, 'Tanggal dan jam acara tidak valid');
  if (!(zona in SELISIH_ZONA)) throw galat(400, 'Zona waktu tidak valid');
  const [, y, m, d] = cocokTanggal.map(Number);
  const [, h, mi] = cocokJam.map(Number);
  // Tolak tanggal/jam mustahil (31 Februari, 25:99) yang kalau dibiarkan bergeser diam-diam.
  const cek = new Date(Date.UTC(y, m - 1, d));
  if (cek.getUTCFullYear() !== y || cek.getUTCMonth() !== m - 1 || cek.getUTCDate() !== d) throw galat(400, 'Tanggal acara tidak valid');
  if (h > 23 || mi > 59) throw galat(400, 'Jam acara tidak valid');
  const hasil = new Date(Date.UTC(y, m - 1, d, h - SELISIH_ZONA[zona], mi));
  return hasil;
}

/**
 * Jam kegiatan satu jenis pendaftaran (mis. lomba mulai 13.00), dalam tanggal dan zona waktu acara.
 * Format "HH:MM"; kosong berarti tidak diatur. Jam selesai opsional, tapi harus setelah jam mulai.
 */
export function bacaJadwal(mulai, selesai, nama) {
  const baca = (nilai, label) => {
    if (nilai == null || nilai === '') return null;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(nilai))) throw galat(400, `${label} "${nama}" tidak valid`);
    return String(nilai);
  };
  const jamMulai = baca(mulai, 'Jam mulai');
  const jamSelesai = baca(selesai, 'Jam selesai');
  if (jamSelesai && !jamMulai) throw galat(400, `Isi jam mulai "${nama}" dulu`);
  if (jamSelesai && jamSelesai <= jamMulai) throw galat(400, `Jam selesai "${nama}" harus setelah jam mulai`);
  return { jam_mulai: jamMulai, jam_selesai: jamSelesai };
}

/** Kolom TIME dari MariaDB ("13:00:00") -> "13:00". */
export const jamPendek = nilai => (nilai ? String(nilai).slice(0, 5) : null);

/** Jumlah tempat yang sedang ditahan pada satu jenis pendaftaran (SQL). */
export const SQL_TERISI = `(SELECT COUNT(*) FROM pendaftaran x
  WHERE x.jenis_pendaftaran_id = j.id AND x.penanda_aktif = 1)`;

/** Status tiket dihitung, tidak disimpan. Butuh alias a (acara), pd (pendaftaran), t (tiket). */
export const SQL_STATUS_TIKET = `CASE
  WHEN t.id IS NULL THEN NULL
  WHEN a.dibatalkan_pada IS NOT NULL THEN 'hangus'
  WHEN t.cekin_pada IS NOT NULL THEN 'terpakai'
  ELSE 'valid' END`;

/** Batas waktu pendaftaran ditutup untuk satu jenis. */
export function waktuTutup(jenis, mulaiPada) {
  const jam = jenis.harga == null ? JAM_TUTUP_GRATIS : jenis.tutup_jam_sebelum;
  return new Date(new Date(mulaiPada).getTime() - jam * 3600000);
}

/**
 * Alasan pendaftaran tidak bisa dilakukan, atau '' kalau bisa.
 * jenis harus berisi: harga, kuota, tutup_jam_sebelum, ditutup, terisi.
 */
export function alasanTutup(jenis, acara, sekarang = new Date()) {
  if (acara.dibatalkan_pada) return 'Dibatalkan';
  if (jenis.ditutup) return 'Ditutup';
  if (sekarang >= waktuTutup(jenis, acara.mulai_pada)) return 'Ditutup';
  if (jenis.kuota != null && jenis.terisi >= jenis.kuota) return 'Penuh';
  return '';
}

/** Kode tiket 6 karakter tanpa karakter mirip (tanpa O/0, I/1/L). */
const HURUF_KODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const buatKodeTiket = () => Array.from({ length: 6 }, () => HURUF_KODE[randomInt(HURUF_KODE.length)]).join('');

/** Terbitkan tiket dengan kode unik (ulang kalau kebetulan bentrok). */
export async function terbitkanTiket(conn, pendaftaranId) {
  for (let percobaan = 0; percobaan < 8; percobaan++) {
    try {
      const kode = buatKodeTiket();
      await conn.query('INSERT INTO tiket (pendaftaran_id, kode) VALUES (?, ?)', [pendaftaranId, kode]);
      return kode;
    } catch (error) {
      if (error.errno !== 1062 || !/uq_tiket_kode/.test(error.message)) throw error;
    }
  }
  throw galat(500, 'Gagal membuat kode tiket, coba lagi');
}

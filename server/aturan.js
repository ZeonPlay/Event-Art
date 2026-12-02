/**
 * Aturan bisnis yang dijaga server (DESAIN-LOGIKA.md bagian 3).
 * SQL tidak bisa menjamin aturan ini sendirian.
 */
import { randomInt } from 'node:crypto';
import { galat } from './galat.js';

export const SELISIH_ZONA = { WIB: 7, WITA: 8, WIT: 9 };
export const STATUS_AKTIF = ['menunggu_bayar', 'menunggu_approval', 'disetujui'];
export const JAM_TUTUP_GRATIS = 24;
export const MENIT_BATAS_BAYAR = 60;
export const JAM_KUNCI_EDIT = 48;

/** Tanggal + jam lokal acara (WIB/WITA/WIT) -> Date UTC. */
export function lokalKeUtc(tanggal, jam, zona) {
  const cocokTanggal = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tanggal || ''));
  const cocokJam = /^(\d{2}):(\d{2})$/.exec(String(jam || ''));
  if (!cocokTanggal || !cocokJam) throw galat(400, 'Tanggal dan jam acara tidak valid');
  if (!(zona in SELISIH_ZONA)) throw galat(400, 'Zona waktu tidak valid');
  const [, y, m, d] = cocokTanggal.map(Number);
  const [, h, mi] = cocokJam.map(Number);
  const hasil = new Date(Date.UTC(y, m - 1, d, h - SELISIH_ZONA[zona], mi));
  if (Number.isNaN(hasil.getTime())) throw galat(400, 'Tanggal acara tidak valid');
  return hasil;
}

/**
 * Ubah pendaftaran yang sudah lewat batas menjadi 'kedaluwarsa' (tanpa penjadwal;
 * dipanggil setiap kali data pendaftaran dibaca atau kuota dihitung).
 *   - menunggu_bayar: batas bayar habis, atau pendaftaran sudah ditutup
 *   - menunggu_approval gratis: acara sudah mulai
 */
export async function perbaruiKedaluwarsa(conn) {
  await conn.query(
    `UPDATE pendaftaran pd
       JOIN jenis_pendaftaran j ON j.id = pd.jenis_pendaftaran_id
       JOIN acara a ON a.id = j.acara_id
        SET pd.status = 'kedaluwarsa'
      WHERE (pd.status = 'menunggu_bayar'
             AND (pd.batas_bayar <= UTC_TIMESTAMP()
                  OR j.ditutup
                  OR UTC_TIMESTAMP() >= a.mulai_pada - INTERVAL COALESCE(j.tutup_jam_sebelum, 12) HOUR))
         OR (pd.status = 'menunggu_approval' AND pd.harga_saat_daftar IS NULL AND a.mulai_pada <= UTC_TIMESTAMP())`
  );
}

/** Jumlah tempat yang sedang ditahan pada satu jenis pendaftaran (SQL). */
export const SQL_TERISI = `(SELECT COUNT(*) FROM pendaftaran x
  WHERE x.jenis_pendaftaran_id = j.id AND x.status IN ('menunggu_bayar','menunggu_approval','disetujui'))`;

/** Status tiket dihitung, tidak disimpan. Butuh alias a (acara), pd (pendaftaran), t (tiket). */
export const SQL_STATUS_TIKET = `CASE
  WHEN t.id IS NULL THEN NULL
  WHEN a.dibatalkan_pada IS NOT NULL OR pd.status = 'diblokir' THEN 'hangus'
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

/**
 * Perkiraan provinsi pengunjung, untuk mendahulukan acara terdekat. Tidak disimpan dan tidak ditampilkan.
 * Sumbernya header lokasi dari Cloudflare (nyalakan "Add visitor location headers" di Managed Transforms),
 * lalu provinsi acara yang paling sering didaftari pengguna.
 */
import { query } from './db.js';

/** Kode wilayah ISO 3166-2:ID ke nama di tabel provinsi. */
const PROVINSI = {
  AC: 'Aceh', SU: 'Sumatera Utara', SB: 'Sumatera Barat', RI: 'Riau', KR: 'Kepulauan Riau', JA: 'Jambi', SS: 'Sumatera Selatan',
  BB: 'Kepulauan Bangka Belitung', BE: 'Bengkulu', LA: 'Lampung', JK: 'DKI Jakarta', BT: 'Banten', JB: 'Jawa Barat', JT: 'Jawa Tengah',
  YO: 'DI Yogyakarta', JI: 'Jawa Timur', BA: 'Bali', NB: 'Nusa Tenggara Barat', NT: 'Nusa Tenggara Timur', KB: 'Kalimantan Barat',
  KT: 'Kalimantan Tengah', KS: 'Kalimantan Selatan', KI: 'Kalimantan Timur', KU: 'Kalimantan Utara', SA: 'Sulawesi Utara', GO: 'Gorontalo',
  ST: 'Sulawesi Tengah', SR: 'Sulawesi Barat', SN: 'Sulawesi Selatan', SG: 'Sulawesi Tenggara', MA: 'Maluku', MU: 'Maluku Utara',
  PA: 'Papua', PB: 'Papua Barat', PD: 'Papua Barat Daya', PT: 'Papua Tengah', PE: 'Papua Pegunungan', PS: 'Papua Selatan'
};

/** Id provinsi yang didahulukan: tempatnya sekarang, lalu tempat ia biasa ikut acara. Kosong kalau tidak diketahui. */
export async function provinsiDekat(req) {
  const nama = req.get('cf-ipcountry') === 'ID' ? PROVINSI[String(req.get('cf-region-code') || '').toUpperCase()] : null;
  const [sekarang, biasa] = await Promise.all([
    nama ? query('SELECT id FROM provinsi WHERE nama = ?', [nama]) : [],
    req.pengguna ? query(
      `SELECT ko.provinsi_id AS id FROM pendaftaran d
         JOIN jenis_pendaftaran j ON j.id = d.jenis_pendaftaran_id
         JOIN acara a ON a.id = j.acara_id
         JOIN kota ko ON ko.id = a.kota_id
        WHERE d.pengguna_id = ?
        GROUP BY ko.provinsi_id ORDER BY COUNT(*) DESC, MAX(d.id) DESC LIMIT 1`, [req.pengguna.id]) : []
  ]);
  return [...new Set([...sekarang, ...biasa].map(p => p.id))];
}

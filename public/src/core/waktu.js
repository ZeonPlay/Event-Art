/** Format tanggal dan waktu untuk tampilan (bahasa Indonesia). */
const SELISIH_ZONA = { WIB: 7, WITA: 8, WIT: 9 };
const BULAN_PENDEK = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** Waktu UTC (ISO) -> komponen tanggal lokal di zona acara. */
function lokal(iso, zona) {
  const d = new Date(new Date(iso).getTime() + (SELISIH_ZONA[zona] ?? 7) * 3600000);
  return {
    tahun: d.getUTCFullYear(), bulan: d.getUTCMonth(), tanggal: d.getUTCDate(), hari: d.getUTCDay(),
    jam: String(d.getUTCHours()).padStart(2, '0'), menit: String(d.getUTCMinutes()).padStart(2, '0')
  };
}

/** { day: '12', month: 'DES', full: 'Sabtu, 12 Desember 2026 · 16.00 WIB' } */
export function formatAcara(iso, zona) {
  const w = lokal(iso, zona);
  return {
    day: String(w.tanggal).padStart(2, '0'),
    month: BULAN_PENDEK[w.bulan],
    full: `${HARI[w.hari]}, ${w.tanggal} ${BULAN[w.bulan]} ${w.tahun} · ${w.jam}.${w.menit} ${zona}`
  };
}

/** Versi ringkas untuk kartu acara: { hari: 'Sab', tanggal: '12', bulan: 'Des', jam: '16.00', teks: 'Sab, 12 Des 2026 · 16.00 WIB' } */
export function formatAcaraPendek(iso, zona) {
  const w = lokal(iso, zona);
  const hari = HARI[w.hari].slice(0, 3);
  const bulan = BULAN[w.bulan].slice(0, 3);
  return { hari, tanggal: String(w.tanggal), bulan, jam: `${w.jam}.${w.menit}`, teks: `${hari}, ${w.tanggal} ${bulan} ${w.tahun} · ${w.jam}.${w.menit} ${zona}` };
}

/** Nilai untuk input <input type=date> dan <input type=time> di zona acara. */
export function nilaiInput(iso, zona) {
  const w = lokal(iso, zona);
  return {
    tanggal: `${w.tahun}-${String(w.bulan + 1).padStart(2, '0')}-${String(w.tanggal).padStart(2, '0')}`,
    jam: `${w.jam}:${w.menit}`
  };
}

/** "baru saja", "5 mnt", "3 jam", "2 hari" */
export function relatif(iso, panjang = false) {
  const menit = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (menit < 1) return 'baru saja';
  if (menit < 60) return menit + (panjang ? ' menit lalu' : ' mnt');
  if (menit < 1440) return Math.floor(menit / 60) + (panjang ? ' jam lalu' : ' jam');
  if (menit < 10080) return Math.floor(menit / 1440) + (panjang ? ' hari lalu' : ' hari');
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Jam:menit di zona browser, mis. untuk waktu cek-in. */
export const jam = iso => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
export const tanggalJam = iso => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

/** Jam kegiatan dari "13:00" (+ "15:30") -> "13.00–15.30 WIB" atau "Mulai 13.00 WIB". Kosong -> ''. */
export function rentangJam(mulai, selesai, zona) {
  if (!mulai) return '';
  const titik = nilai => nilai.slice(0, 5).replace(':', '.');
  return selesai ? `${titik(mulai)}–${titik(selesai)} ${zona}` : `Mulai ${titik(mulai)} ${zona}`;
}

export const rupiah = nilai => 'Rp' + Number(nilai).toLocaleString('id-ID');

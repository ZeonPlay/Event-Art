/** Error yang aman ditampilkan ke pengguna, dengan kode status HTTP. */
export class GalatHttp extends Error {
  constructor(status, pesan, kode, isian) {
    super(pesan);
    this.status = status;
    this.kode = kode;
    this.isian = isian;   // { nama_kolom: pesan }, ditampilkan di bawah kolom formulirnya
  }
}

export const galat = (status, pesan, kode) => new GalatHttp(status, pesan, kode);

/** Error pada kolom formulir tertentu, mis. { username: 'Username sudah dipakai' }. */
export const galatIsian = (status, isian) => new GalatHttp(status, Object.values(isian).join('. '), undefined, isian);

/** Ambil teks dari body, dipangkas; error 400 kalau wajib tapi kosong atau terlalu panjang. */
export function teks(nilai, { label, wajib = true, maks = 255, min = 0 } = {}) {
  const hasil = typeof nilai === 'string' ? nilai.trim() : nilai == null ? '' : String(nilai).trim();
  if (!hasil) {
    if (wajib) throw galat(400, `${label} wajib diisi`);
    return null;
  }
  if (hasil.length > maks) throw galat(400, `${label} maksimal ${maks} karakter`);
  if (hasil.length < min) throw galat(400, `${label} minimal ${min} karakter`);
  return hasil;
}

/** Bilangan bulat positif dari parameter URL; error 404 kalau bukan. */
export function idDari(nilai) {
  const angka = Number(nilai);
  if (!Number.isInteger(angka) || angka < 1) throw galat(404, 'Data tidak ditemukan');
  return angka;
}

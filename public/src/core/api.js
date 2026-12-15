/**
 * Pembungkus fetch untuk API EventArt.
 * Semua permintaan yang mengubah data dikirim sebagai JSON (dicek server sebagai
 * perlindungan CSRF). Error dilempar sebagai ApiError berisi pesan dari server.
 */
export class ApiError extends Error {
  constructor(status, pesan, kode) {
    super(pesan);
    this.status = status;
    this.kode = kode;
  }
}

let penanganSesi = null;
/** Dipanggil saat server menjawab "belum masuk", "wajib ganti sandi", atau "nonaktif". */
export function aturPenanganSesi(fungsi) { penanganSesi = fungsi; }

export async function api(path, { method = 'GET', body } = {}) {
  const opsi = { method, headers: {}, credentials: 'same-origin' };
  if (method !== 'GET') {
    opsi.headers['Content-Type'] = 'application/json';
    opsi.body = JSON.stringify(body ?? {});
  }
  let res;
  try {
    res = await fetch('/api' + path, opsi);
  } catch {
    throw new ApiError(0, 'Tidak bisa terhubung ke server');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Tanpa pesan dari server kita = jawaban Cloudflare saat server atau tunnel mati.
    const error = new ApiError(res.status, data.pesan || (res.status >= 502 ? 'EventArt sedang tidak aktif. Coba lagi nanti.' : 'Terjadi kesalahan'), data.kode);
    if (['BELUM_MASUK', 'GANTI_SANDI', 'NONAKTIF'].includes(error.kode)) penanganSesi?.(error);
    throw error;
  }
  return data;
}

export const kirim = (path, body = {}) => api(path, { method: 'POST', body });
export const ubah = (path, body = {}) => api(path, { method: 'PATCH', body });
export const ganti = (path, body = {}) => api(path, { method: 'PUT', body });
export const hapus = (path, body = {}) => api(path, { method: 'DELETE', body });

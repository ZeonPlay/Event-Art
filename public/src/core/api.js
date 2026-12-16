/**
 * Pembungkus fetch untuk API EventArt.
 * Semua permintaan yang mengubah data dikirim sebagai JSON (dicek server sebagai
 * perlindungan CSRF). Error dilempar sebagai ApiError berisi pesan dari server.
 */
export class ApiError extends Error {
  constructor(status, pesan, kode, isian) {
    super(pesan);
    this.status = status;
    this.kode = kode;
    this.isian = isian;   // { kolom: pesan }, lihat galatIsian di server
  }
}

let penanganSesi = null;
/** Dipanggil saat server menjawab "belum masuk", "wajib ganti sandi", atau "nonaktif". */
export function aturPenanganSesi(fungsi) { penanganSesi = fungsi; }

/*
 * Selama tutorial, permintaan dijawab data latihan (features/latihan.js), bukan server.
 * `fungsi` mengembalikan jawabannya, atau undefined untuk data yang boleh dibaca dari server.
 */
let latihan = null;
export function aturLatihan(fungsi) { latihan = fungsi; }
export const sedangLatihan = () => !!latihan;

export async function api(path, { method = 'GET', body } = {}) {
  const saatLatihan = !!latihan;
  if (saatLatihan) {
    const jawaban = await latihan(method, path, body);
    if (jawaban !== undefined) return jawaban;
    // Pengaman: apa pun yang mengubah data tidak pernah sampai ke server selama tutorial.
    if (method !== 'GET') throw new ApiError(0, 'Ini cuma latihan, jadi tidak disimpan');
  }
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
    const error = new ApiError(res.status, data.pesan || (res.status >= 502 ? 'EventArt sedang tidak aktif. Coba lagi nanti.' : 'Terjadi kesalahan'), data.kode, data.isian);
    // Saat tutorial, tamu memakai akun latihan yang tidak dikenal server. Jangan sampai form masuk menutupi tutorialnya.
    if (!saatLatihan && ['BELUM_MASUK', 'GANTI_SANDI', 'NONAKTIF'].includes(error.kode)) penanganSesi?.(error);
    throw error;
  }
  return data;
}

export const kirim = (path, body = {}) => api(path, { method: 'POST', body });
export const ubah = (path, body = {}) => api(path, { method: 'PATCH', body });
export const ganti = (path, body = {}) => api(path, { method: 'PUT', body });
export const hapus = (path, body = {}) => api(path, { method: 'DELETE', body });

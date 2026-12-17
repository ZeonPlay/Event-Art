/**
 * Bentuk alamat profil dan postingan. Dipakai browser dan server (server/pratinjau.js), jadi tidak boleh memakai DOM.
 *   /@zeon                        profil
 *   /@zeon/62                     postingan
 *   /acara/bandar-lampung         acara di satu kota
 *   /@zeon/pasar-kreatif-62       postingan acara; yang menentukan hanya nomor di belakang, judulnya supaya mudah dibaca
 */
const PANJANG_SLUG = 30;

/** "Pasar Kreatif: Édisi 2!" -> "pasar-kreatif-edisi-2", dipotong di batas kata. */
export function slug(teks) {
  const utuh = String(teks || '').normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (utuh.length <= PANJANG_SLUG) return utuh;
  const potong = utuh.slice(0, PANJANG_SLUG + 1);
  return potong.slice(0, potong.lastIndexOf('-') > 0 ? potong.lastIndexOf('-') : PANJANG_SLUG);
}

export const alamatProfil = username => `/@${username}`;

/** `post`: bentuk dari petaPostingan (server/kueri.js). */
export function alamatPostingan(post) {
  const judul = slug(post.acara?.judul);   // caption postingan biasa tidak dipakai: bukan judul, dan bisa panjang
  return `${alamatProfil(post.penulis.username)}/${judul ? judul + '-' : ''}${post.id}`;
}

/** Nomor postingan dari alamat, atau null. /post/62 adalah bentuk pendek, dialihkan ke alamat lengkapnya. */
export const idPostingan = alamat =>
  alamat.match(/^\/(?:post|@[a-z0-9._]{3,24})\/(?:[a-z0-9-]*-)?(\d{1,10})\/?$/i)?.[1] ?? null;

/** Username dari alamat profil, atau null. */
export const usernameProfil = alamat => alamat.match(/^\/@([a-z0-9._]{3,24})\/?$/i)?.[1].toLowerCase() ?? null;

export const alamatKota = kota => `/acara/${kota}`;

/** Kota (bentuk slug) dari alamat, atau null. */
export const kotaDariAlamat = alamat => alamat.match(/^\/acara\/([a-z0-9-]{1,40})\/?$/i)?.[1].toLowerCase() ?? null;

/** "bandar-lampung" -> "Bandar Lampung". Penyelenggara mengetik nama kotanya sendiri, jadi ejaannya diseragamkan dari slug. */
export const namaKota = kota => kota.split('-').map((k, i) => i === 0 && ['di', 'dki'].includes(k) ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1)).join(' ');

/** Tautan lama yang sudah tersebar (/#/post/62, /#/u/zeon, /#/explore) -> alamat sekarang, atau null. */
export function dariAlamatLama(hash) {
  if (!hash.startsWith('#/')) return null;
  const isi = hash.slice(2);
  if (isi === '' || isi === 'home') return '/';
  return isi.startsWith('u/') ? '/@' + isi.slice(2) : '/' + isi;
}

/**
 * Judul, deskripsi, dan gambar untuk tautan profil dan postingan, supaya pratinjaunya di WhatsApp,
 * Instagram, dan X sesuai isinya. Aplikasi pesan tidak menjalankan JavaScript, jadi ini harus dari server.
 * Yang ditampilkan hanya yang boleh dilihat tamu (syaratTampil(0)).
 */
import { satu } from './db.js';
import { urlBerkas } from './berkas.js';
import { KOLOM_POSTINGAN, GABUNG_POSTINGAN, petaPostingan, syaratTampil, paramPostingan } from './kueri.js';
import { alamatPostingan, alamatProfil } from '../public/src/core/alamat.js';

const aman = teks => String(teks ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function ringkas(teks, maks) {
  const rapi = String(teks || '').replace(/\s+/g, ' ').trim();
  const huruf = [...rapi];   // per karakter utuh, supaya emoji tidak terbelah
  return huruf.length <= maks ? rapi : huruf.slice(0, maks - 1).join('').trimEnd() + '…';
}

const ZONA = { WIB: 'Asia/Jakarta', WITA: 'Asia/Makassar', WIT: 'Asia/Jayapura' };
const tanggal = acara => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONA[acara.zona_waktu] })
  .format(new Date(acara.mulai_pada));

/** Pratinjau postingan, atau null kalau tidak ada atau tidak boleh dilihat umum. */
export async function pratinjauPostingan(id) {
  const tampil = syaratTampil(0);
  const row = await satu(`SELECT ${KOLOM_POSTINGAN} ${GABUNG_POSTINGAN} WHERE ${tampil.sql} AND p.id = ?`, [...paramPostingan(0), ...tampil.params, id]);
  if (!row) return null;
  const post = petaPostingan(row), { acara, penulis } = post;
  return {
    alamat: alamatPostingan(post),
    jenis: 'article',
    judul: acara ? `${acara.dibatalkan ? 'Dibatalkan: ' : ''}${acara.judul}` : `${penulis.nama} (@${penulis.username}) di EventArt`,
    deskripsi: acara
      ? ringkas(`${tanggal(acara)} di ${acara.tempat}, ${acara.kota}. ${acara.deskripsi || ''}`, 200)
      : ringkas(post.isi, 200),
    gambar: acara?.poster || post.gambar,
    besar: true
  };
}

/** Pratinjau profil, atau null kalau akunnya tidak ada atau dinonaktifkan. */
export async function pratinjauProfil(username) {
  const p = await satu('SELECT nama, username, bio, foto_path FROM pengguna WHERE username = ? AND aktif', [username]);
  return p && {
    alamat: alamatProfil(p.username),
    jenis: 'profile',
    judul: `${p.nama} (@${p.username}) di EventArt`,
    deskripsi: ringkas(p.bio, 200) || `Lihat postingan dan acara dari ${p.nama} di EventArt.`,
    gambar: urlBerkas(p.foto_path),
    besar: !p.foto_path   // foto profil persegi: kartu kecil. Tanpa foto: gambar EventArt yang lebar.
  };
}

/** Isi pengganti bagian <!--PRATINJAU--> di public/index.html. */
export function tagPratinjau(situs, { alamat, jenis, judul, deskripsi, gambar, besar }) {
  const url = aman(situs + alamat);
  return `<title>${aman(judul)}</title>
  <meta name="description" content="${aman(deskripsi)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="${jenis}">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${aman(judul)}">
  <meta property="og:description" content="${aman(deskripsi)}">
  <meta property="og:image" content="${aman(situs + (gambar || '/assets/og.png'))}">
  <meta name="twitter:card" content="${besar ? 'summary_large_image' : 'summary'}">`;
}

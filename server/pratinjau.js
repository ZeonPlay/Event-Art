/**
 * Judul, deskripsi, dan gambar untuk tautan profil dan postingan, supaya pratinjaunya di WhatsApp,
 * Instagram, dan X sesuai isinya. Aplikasi pesan tidak menjalankan JavaScript, jadi ini harus dari server.
 * Yang ditampilkan hanya yang boleh dilihat tamu (syaratTampil(0)).
 */
import { query, satu } from './db.js';
import { urlBerkas } from './berkas.js';
import { KOLOM_POSTINGAN, GABUNG_POSTINGAN, petaPostingan, syaratAcara, syaratTampil, paramPostingan } from './kueri.js';
import { alamatKota, alamatPostingan, alamatProfil, namaKota, slug } from '../public/src/core/alamat.js';

const aman = teks => String(teks ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function ringkas(teks, maks) {
  const rapi = String(teks || '').replace(/\s+/g, ' ').trim();
  const huruf = [...rapi];   // per karakter utuh, supaya emoji tidak terbelah
  return huruf.length <= maks ? rapi : huruf.slice(0, maks - 1).join('').trimEnd() + '…';
}

const ZONA = { WIB: 'Asia/Jakarta', WITA: 'Asia/Makassar', WIT: 'Asia/Jayapura' };
const tanggal = acara => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONA[acara.zona_waktu] })
  .format(new Date(acara.mulai_pada));

const GESER = { WIB: 7, WITA: 8, WIT: 9 };
/** Waktu acara dengan jam setempat, mis. 2026-12-18T09:00:00+07:00. */
const waktuSetempat = acara => new Date(new Date(acara.mulai_pada).getTime() + GESER[acara.zona_waktu] * 3600000)
  .toISOString().replace(/\.\d+Z$/, `+0${GESER[acara.zona_waktu]}:00`);

/** Data terstruktur acara (schema.org/Event), supaya Google bisa menampilkannya sebagai acara lengkap dengan tanggal dan tempat. */
const dataAcara = (situs, alamat, acara) => ({
  '@context': 'https://schema.org',
  '@type': 'Event',
  name: acara.judul,
  url: situs + alamat,
  startDate: waktuSetempat(acara),
  eventStatus: `https://schema.org/${acara.dibatalkan ? 'EventCancelled' : 'EventScheduled'}`,
  location: {
    '@type': 'Place', name: acara.tempat,
    address: { '@type': 'PostalAddress', addressLocality: acara.kota, addressRegion: acara.provinsi, addressCountry: 'ID' }
  },
  image: [situs + (acara.poster || '/assets/og.png')],
  description: acara.deskripsi || undefined,
  organizer: { '@type': 'Organization', name: acara.penyelenggara.nama, url: situs + alamatProfil(acara.penyelenggara.username) },
  isAccessibleForFree: !acara.pakai_tiket || acara.harga_tiket === 0 || undefined,
  offers: acara.pakai_tiket && acara.harga_tiket != null && acara.pendaftaran_dibuka
    ? { '@type': 'Offer', price: acara.harga_tiket, priceCurrency: 'IDR', availability: 'https://schema.org/InStock', url: situs + alamat }
    : undefined
});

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
    besar: true,
    acara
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

/** Halaman tetap yang punya isi sendiri untuk mesin pencari. Judulnya sama dengan pageTitles di navigation.js. */
const HALAMAN = {
  obrolan: ['Obrolan', 'Tanya jawab dan cerita pengalaman soal acara kreatif di Indonesia: sebelum datang, saat acaranya, dan sesudahnya.'],
  tentang: ['Tentang EventArt', 'Cara kerja EventArt: temukan acara dari penyelenggara terverifikasi, daftar, kirim bukti bayar, dan simpan tiketnya di satu tempat.'],
  panduan: ['Panduan komunitas', 'Aturan posting, komentar, dan membuka pendaftaran acara di EventArt.'],
  syarat: ['Syarat penggunaan', 'Kesepakatan memakai EventArt: peran EventArt, pembayaran dan refund, tiket, serta tanggung jawab penyelenggara.'],
  privasi: ['Kebijakan privasi', 'Data apa yang disimpan EventArt, dan siapa saja yang bisa melihatnya.']
};
export const pratinjauHalaman = nama => Object.hasOwn(HALAMAN, nama)
  ? { alamat: `/${nama}`, jenis: 'website', judul: `EventArt — ${HALAMAN[nama][0]}`, deskripsi: HALAMAN[nama][1], besar: true } : null;

/** Acara yang boleh dilihat umum, yang terbaru dulu: [{ judul, alamat, mendatang, kota }], kota berbentuk slug. Untuk sitemap dan tautan di halaman utama. */
export async function daftarAcara() {
  const tampil = syaratAcara(0);
  const rows = await query(
    `SELECT p.id, a.judul, pa.username, ko.nama AS kota, a.mulai_pada >= UTC_TIMESTAMP() AS mendatang
       FROM acara a JOIN pengguna pa ON pa.id = a.penyelenggara_id JOIN postingan p ON p.acara_id = a.id JOIN kota ko ON ko.id = a.kota_id
      WHERE ${tampil.sql} AND a.dibatalkan_pada IS NULL ORDER BY a.mulai_pada DESC LIMIT 5000`, tampil.params);
  return rows.map(row => ({
    judul: row.judul, mendatang: !!row.mendatang, kota: slug(row.kota),
    alamat: alamatPostingan({ id: row.id, acara: row, penulis: row })
  }));
}

/** Halaman acara satu kota. Null kalau belum pernah ada acara di sana; `sepi` kalau semuanya sudah lewat. */
export function pratinjauKota(kota, semua) {
  const diKota = semua.filter(a => a.kota === kota);
  if (!kota || !diKota.length) return null;
  const acara = diKota.filter(a => a.mendatang).reverse(), nama = namaKota(kota);
  return {
    alamat: alamatKota(kota), jenis: 'website', besar: true, sepi: !acara.length, mendatang: acara,
    judul: `Acara di ${nama} — EventArt`,
    deskripsi: ringkas(acara.length
      ? `${acara.length} acara mendatang di ${nama}: ${acara.slice(0, 3).map(a => a.judul).join(', ')}. Lihat jadwal dan daftar di EventArt.`
      : `Belum ada acara mendatang di ${nama}.`, 200)
  };
}

/** Kota yang punya acara mendatang, untuk sitemap dan tautan. */
export const kotaRamai = semua => [...new Set(semua.filter(a => a.mendatang && a.kota).map(a => a.kota))].sort();

/** Tautan acara mendatang di dalam <noscript>, untuk perayap yang tidak menjalankan JavaScript. Kartu acaranya sendiri berupa tombol. */
export const tautanAcara = (acara, kota = []) => (acara.length
  ? `<h2>Acara mendatang</h2><ul>${acara.map(a => `<li><a href="${aman(a.alamat)}">${aman(a.judul)}</a></li>`).join('')}</ul>` : '')
  + (kota.length ? `<h2>Acara menurut kota</h2><ul>${kota.map(k => `<li><a href="${alamatKota(k)}">Acara di ${aman(namaKota(k))}</a></li>`).join('')}</ul>` : '');

/** Isi pengganti bagian <!--PRATINJAU--> di public/index.html. */
export function tagPratinjau(situs, { alamat, jenis, judul, deskripsi, gambar, besar, acara }) {
  const url = aman(situs + alamat);
  return `<title>${aman(acara ? `${judul} — EventArt` : judul)}</title>
  <meta name="description" content="${aman(deskripsi)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="${jenis}">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${aman(judul)}">
  <meta property="og:description" content="${aman(deskripsi)}">
  <meta property="og:image" content="${aman(situs + (gambar || '/assets/og.png'))}">
  <meta name="twitter:card" content="${besar ? 'summary_large_image' : 'summary'}">${acara ? `
  <script type="application/ld+json">${JSON.stringify(dataAcara(situs, alamat, acara)).replace(/</g, '\\u003c')}</script>` : ''}`;
}

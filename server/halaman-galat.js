/**
 * Halaman error (404, 500, dan lainnya) dan halaman "situs sedang mati", dari satu templat galat.html.
 * Templatnya tidak memakai berkas lain, jadi bisa disimpan service worker dan Cloudflare Worker.
 */
import { readFileSync } from 'node:fs';

const TEMPLAT = readFileSync(new URL('./galat.html', import.meta.url), 'utf8');
const LOGO = '<svg aria-hidden="true"><use href="#logo"/></svg>';
const BERANDA = '<a href="/">Ke Beranda</a>';
const ULANG = '<button type="button" data-ulang>Muat ulang</button>';

const ISI = {
  400: ['Alamat ini tidak bisa dibaca', 'Ada bagian tautan yang rusak atau terpotong. Coba salin ulang tautannya.', BERANDA, 'tolak'],
  401: ['Masuk dulu, ya', 'Halaman ini hanya bisa dibuka setelah kamu masuk ke akunmu.', BERANDA, 'tolak'],
  403: ['Kamu tidak punya akses ke sini', 'Halaman ini hanya untuk akun tertentu. Kalau menurutmu ini keliru, coba masuk dengan akun lain.', BERANDA, 'tolak'],
  404: ['Halaman ini tidak ketemu', 'Alamatnya mungkin salah ketik, atau halamannya sudah dihapus.', `${BERANDA}<a href="/#/explore">Jelajahi acara</a>`, ''],
  500: ['Ada yang jatuh di server kami', 'Ini bukan salahmu. Tunggu sebentar, lalu coba muat ulang.', ULANG + BERANDA, 'jatuh'],
  503: ['EventArt sedang kewalahan', 'Sebagian sistem belum bisa dihubungi. Coba muat ulang beberapa saat lagi.', ULANG + BERANDA, 'jatuh']
};
const LAIN = {
  4: ['Permintaan ini tidak bisa diproses', 'Coba kembali ke Beranda lalu ulangi dari sana.', BERANDA, 'tolak'],
  5: ISI[500]
};

const isi = nilai => TEMPLAT.replace(/%([A-Z]+)%/g, (cocok, kunci) => nilai[kunci] ?? cocok);

/** Logo menggantikan angka nol pertama; kode tanpa nol (mis. 413) tetap utuh dan logonya di belakang. */
function panggung(kode) {
  const teks = String(kode), angka = [...(teks.includes('0') ? teks : teks + '0')], nol = angka.indexOf('0');
  return `<div class="kode" role="img" aria-label="Error ${kode}">${angka.map((a, i) => i === nol
    ? `<button class="logo" type="button" tabindex="-1" aria-hidden="true">${LOGO}</button>` : `<b aria-hidden="true">${a}</b>`).join('')}</div>`;
}

export function halamanGalat(kode) {
  const [JUDUL, TEKS, AKSI, GAYA] = ISI[kode] || LAIN[String(kode)[0]] || LAIN[5];
  return isi({ JUDUL, TEKS, AKSI, GAYA, PANGGUNG: panggung(kode), BAWAH: '' });
}

export const halamanMati = () => isi({
  JUDUL: 'EventArt sedang istirahat',
  TEKS: 'Servernya lagi mati sebentar. Halaman ini mencoba lagi sendiri dan langsung terbuka begitu EventArt kembali.',
  GAYA: 'mati',
  PANGGUNG: `<button class="arena siap" type="button" aria-label="Mini game: ketuk atau tekan spasi untuk melompati tiket"><span class="ajakan" id="ajakan">Ketuk atau tekan spasi untuk main</span><span class="skor" id="skor">0</span><span class="pelompat">${LOGO}</span></button>`,
  AKSI: '<button type="button" id="coba">Coba sekarang</button>',
  BAWAH: '<p class="status" id="status" role="status"></p>'
});

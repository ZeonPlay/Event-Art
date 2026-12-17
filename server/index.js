import express from 'express';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { GalatHttp, galat } from './galat.js';
import { muatPengguna, bersihkanSesi } from './auth.js';
import { halamanGalat, halamanMati } from './halaman-galat.js';
import { FOLDER_UNGGAHAN } from './berkas.js';
import { pratinjauPostingan, pratinjauProfil, pratinjauHalaman, tagPratinjau, daftarAcara, tautanAcara, pratinjauKota, kotaRamai } from './pratinjau.js';
import { alamatKota, idPostingan, kotaDariAlamat, usernameProfil } from '../public/src/core/alamat.js';
import ruteAkun from './rute/akun.js';
import ruteGoogle from './rute/google.js';
import rutePostingan from './rute/postingan.js';
import ruteAcara from './rute/acara.js';
import rutePendaftaran from './rute/pendaftaran.js';
import ruteAdmin from './rute/admin.js';
import ruteBerkas from './rute/berkas.js';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin'
  });
  next();
});

/* ---------- SEO: alamat situs, Google Analytics, robots, sitemap ---------- */
// SITE_URL (mis. https://eventart.id) dipakai di tautan kanonis, pratinjau, dan sitemap.
// Kalau kosong (saat dicoba di laptop), alamat diambil dari permintaan.
const SITE_URL = (process.env.SITE_URL || '').replace(/\/+$/, '');
const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(process.env.GA_ID || '') ? process.env.GA_ID : '';
const situs = req => {
  try { return new URL(SITE_URL || `${req.protocol}://${req.get('host')}`).origin; }
  catch { return ''; }
};
const SKRIP_GA = GA_ID && `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
  <script>window.dataLayer = window.dataLayer || []; function gtag() { dataLayer.push(arguments); } gtag('js', new Date()); gtag('config', '${GA_ID}');</script>`;

/**
 * Versi tampilan, berubah setiap kali isi public/ berubah. JS, CSS, dan ikon dipanggil lewat /v/<versi>/...,
 * jadi browser tidak mungkin memakai campuran berkas lama dan baru setelah update.
 */
const FOLDER_PUBLIK = path.join(akar, 'public');
async function versiTampilan() {
  const hash = createHash('sha1');
  for (const folder of ['src', 'styles', 'assets']) {
    const isi = await readdir(path.join(FOLDER_PUBLIK, folder), { recursive: true });
    for (const nama of isi.sort()) {
      const info = await stat(path.join(FOLDER_PUBLIK, folder, nama));
      hash.update(`${folder}/${nama}:${info.size}:${info.mtimeMs}\n`);
    }
  }
  return hash.digest('hex').slice(0, 10);
}
async function bacaHalaman(berkas) {
  const [html, versi] = await Promise.all([readFile(path.join(FOLDER_PUBLIK, berkas), 'utf8'), versiTampilan()]);
  return html.replace(/(src|href)="(?:\.\.\/)?(src|styles|assets)\//g, `$1="/v/${versi}/$2/`);
}

/** Kirim aplikasinya. `pratinjau` (server/pratinjau.js) mengganti judul dan gambar saat tautan dibagikan. */
async function kirimAplikasi(req, res, pratinjau, tautan = '') {
  let html = (await bacaHalaman('index.html')).replaceAll('%SITUS%', situs(req)).replace('<!--GA-->', () => SKRIP_GA).replace('<!--TAUTAN-->', () => tautan);
  // Pengganti ditulis sebagai fungsi: tanda $ di teks pengguna tidak boleh dibaca sebagai pola.
  if (pratinjau) html = html.replace(/<!--PRATINJAU-->[^]*<!--\/PRATINJAU-->/, () => tagPratinjau(situs(req), pratinjau));
  res.type('html').set('Cache-Control', 'no-cache').send(html);
}
// Halaman yang alamatnya diatur browser (public/src/features/navigation.js).
app.get(['/', '/index.html', /^\/(home|explore)\/?$/], async (req, res) => {
  const acara = await daftarAcara().catch(error => { console.error('[EventArt] Tautan acara gagal dimuat:', error.message); return []; });
  await kirimAplikasi(req, res, null, tautanAcara(acara.filter(a => a.mendatang).reverse(), kotaRamai(acara)));
});
// Acara di satu kota. Kota yang belum pernah punya acara tidak punya halaman; yang acaranya sudah lewat semua tidak diindeks.
app.get(/^\/acara\/[^/]+\/?$/, async (req, res) => {
  const pratinjau = pratinjauKota(kotaDariAlamat(req.path), await daftarAcara());
  if (!pratinjau) { res.status(404).set('X-Robots-Tag', 'noindex'); return kirimAplikasi(req, res); }
  if (req.path !== pratinjau.alamat) return res.redirect(301, pratinjau.alamat);
  if (pratinjau.sepi) res.set('X-Robots-Tag', 'noindex');
  await kirimAplikasi(req, res, pratinjau, tautanAcara(pratinjau.mendatang));
});
app.get(/^\/(obrolan|tentang|panduan|syarat|privasi)\/?$/, (req, res) => kirimAplikasi(req, res, pratinjauHalaman(req.params[0])));
// Halaman akun: isinya berbeda untuk tiap orang, jadi tidak untuk mesin pencari.
app.get([/^\/(tickets|profile|settings|blokir)\/?$/, /^\/organizer(\/\d+(\/(pendaftar|cekin|pengaturan))?)?\/?$/], (req, res) => {
  res.set('X-Robots-Tag', 'noindex');
  return kirimAplikasi(req, res);
});

// Profil (/@zeon) dan postingan (/@zeon/62, /@zeon/judul-acara-62, /post/62).
app.get(/^\/(@|%40|post\/)/i, async (req, res, next) => {
  const alamat = req.path.replace(/^\/%40/, '/@');   // sebagian aplikasi menulis @ sebagai %40
  const id = idPostingan(alamat), username = usernameProfil(alamat);
  if (!id && !username) return next();
  let pratinjau;
  try {
    pratinjau = await (id ? pratinjauPostingan(Number(id)) : pratinjauProfil(username));
  } catch (error) {
    console.error('[EventArt] Pratinjau gagal dimuat:', error.message);
    return kirimAplikasi(req, res);   // tanpa pratinjau khusus, halamannya tetap bisa dibuka
  }
  // Tidak ada, atau tidak untuk umum. Aplikasinya tetap dikirim: admin masih boleh membuka postingan yang disembunyikan.
  if (!pratinjau) { res.status(404).set('X-Robots-Tag', 'noindex'); return kirimAplikasi(req, res); }
  // Satu halaman satu alamat: bentuk pendek, judul lama, dan username lama dialihkan.
  if (req.path !== pratinjau.alamat) return res.redirect(302, pratinjau.alamat);
  await kirimAplikasi(req, res, pratinjau);
});
app.get('/admin/', async (req, res, next) => {
  if (!req.path.endsWith('/')) return next();   // /admin dialihkan ke /admin/ oleh express.static
  res.type('html').set('Cache-Control', 'private, no-cache').send(await bacaHalaman('admin/index.html'));
});
// /api/ sengaja tidak dilarang: Google menjalankan JavaScript halaman, dan isinya dimuat dari sana.
// Supaya jawaban API tidak ikut muncul di pencarian, dipakai X-Robots-Tag di bawah.
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${situs(req)}/sitemap.xml\n`);
});
app.get('/sitemap.xml', async (req, res) => {
  const acara = await daftarAcara();
  const alamat = ['/', '/obrolan', '/tentang', '/panduan', '/syarat', '/privasi', ...kotaRamai(acara).map(alamatKota), ...acara.map(a => a.alamat)];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${alamat.map(a => `  <url><loc>${situs(req)}${a}</loc></url>`).join('\n')}
</urlset>
`);
});

/* ---------- Berkas statis ---------- */
app.use('/v/:versi', async (req, res, next) => {
  // Alamat versi sekarang boleh disimpan selamanya; alamat versi lama tidak, karena isinya sudah berubah.
  res.locals.simpan = req.params.versi === await versiTampilan();
  next();
}, express.static(FOLDER_PUBLIK, {
  index: false, redirect: false,
  setHeaders: res => res.set('Cache-Control', res.locals.simpan ? 'public, max-age=31536000, immutable' : 'private, no-cache')
}));
app.use(express.static(FOLDER_PUBLIK, {
  index: 'index.html',
  // no-cache = selalu tanya server dulu apakah berkasnya berubah; private = jangan disimpan Cloudflare,
  // karena Cloudflare mengabaikan no-cache biasa dan menyuruh browser
  // menyimpannya 4 jam. Akibatnya setelah update sebagian pengunjung memakai campuran kode lama dan baru.
  setHeaders: (res, berkas) => { if (/\.(js|css|html|svg)$/.test(berkas)) res.set('Cache-Control', 'private, no-cache'); }
}));
app.use('/uploads/publik', express.static(path.join(FOLDER_UNGGAHAN, 'publik'), {
  index: false,
  // Browser menyimpan 7 hari, tapi Cloudflare (s-maxage) hanya 1 jam, supaya foto yang dihapus
  // atau disembunyikan admin tidak terus dilayani dari sana.
  setHeaders: res => res.set('Cache-Control', 'public, max-age=604800, s-maxage=3600')
}));
app.get('/vendor/jsQR.js', (req, res) => res.sendFile(path.join(akar, 'node_modules/jsqr/dist/jsQR.js')));

// Halaman "situs sedang mati", disimpan service worker (public/sw.js) selagi situs hidup.
app.get('/offline.html', (req, res) => res.set('Cache-Control', 'private, no-cache').type('html').send(halamanMati()));

/* ---------- API ---------- */
const api = express.Router();
api.use((req, res, next) => { res.set('X-Robots-Tag', 'noindex'); next(); });

// Perlindungan CSRF: permintaan yang mengubah data wajib JSON dan berasal dari situs ini.
api.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (!req.is('application/json')) throw new GalatHttp(415, 'Permintaan harus berupa JSON');
  const asal = req.get('origin');
  let hostAsal = null;
  try { hostAsal = asal && new URL(asal).host; } catch { /* Origin tidak valid, mis. "null" */ }
  if (asal && hostAsal !== req.get('host')) throw new GalatHttp(403, 'Asal permintaan tidak diizinkan');
  next();
});
api.use(muatPengguna);

// Badan besar hanya untuk rute yang menerima berkas, dan hanya setelah masuk. Selain itu cukup 100 KB.
// Formulir pendaftaran bisa memuat beberapa berkas 5 MB (base64 menambah sepertiga), jadi batasnya lebih tinggi.
const jsonKecil = express.json({ limit: '100kb' });
const jsonBerkas = express.json({ limit: '12mb' });
const jsonPendaftaran = express.json({ limit: '30mb' });
const RUTE_BERKAS = /^(POST \/(postingan|acara|verifikasi)|PUT \/acara\/\d+|PATCH \/profil)\/?$/i;
const RUTE_PENDAFTARAN = /^POST \/jenis\/\d+\/daftar\/?$/i;
api.use((req, res, next) => {
  const rute = `${req.method} ${req.path}`;
  const baca = RUTE_PENDAFTARAN.test(rute) ? jsonPendaftaran : RUTE_BERKAS.test(rute) ? jsonBerkas : jsonKecil;
  if (baca !== jsonKecil && !req.pengguna) throw galat(401, 'Silakan masuk terlebih dahulu', 'BELUM_MASUK');
  baca(req, res, next);
});
api.use(ruteAkun, ruteGoogle, rutePostingan, ruteAcara, rutePendaftaran, ruteAdmin, ruteBerkas);
api.use(() => { throw galat(404, 'Alamat API tidak ditemukan'); });

app.use('/api', api);

/* ---------- Penanganan error ---------- */
app.use(() => { throw galat(404, 'Tidak ditemukan'); });

/** Browser yang membuka halaman mendapat halaman error; skrip (fetch) dan gambar mendapat JSON. */
function kirimGalat(req, res, status, pesan, kode, isian) {
  res.status(status).set('Cache-Control', 'no-store').vary('Accept');
  if (['GET', 'HEAD'].includes(req.method) && (req.get('accept') || '').includes('text/html')) return res.type('html').send(halamanGalat(status));
  res.json({ pesan, kode, isian });
}

// Database mati atau tidak menjawab: koneksi ditolak, atau antrean koneksi kehabisan waktu.
const databaseMati = error => ['ECONNREFUSED', 'ER_GET_CONNECTION_TIMEOUT', 'ER_SOCKET_UNEXPECTED_CLOSE', 'ER_CONNECTION_TIMEOUT'].includes(error.code)
  || error.cause?.code === 'ECONNREFUSED';

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);   // jawaban sudah terlanjur dikirim: biarkan Express memutusnya
  if (error instanceof GalatHttp) return kirimGalat(req, res, error.status, error.message, error.kode, error.isian);
  if (error.type === 'entity.too.large') return kirimGalat(req, res, 413, 'Berkas terlalu besar');
  if (error.type === 'entity.parse.failed') return kirimGalat(req, res, 400, 'Data tidak valid');
  if (error.status === 404 || error.code === 'ENOENT') return kirimGalat(req, res, 404, 'Tidak ditemukan');
  // Kesalahan permintaan lain (alamat rusak, koneksi terputus, dsb.) bukan kesalahan server.
  if (error.status >= 400 && error.status < 500) return kirimGalat(req, res, error.status, 'Permintaan tidak valid');
  console.error('[EventArt]', req.method, req.originalUrl, error);
  if (databaseMati(error)) return kirimGalat(req, res, 503, 'Database sedang tidak bisa dihubungi. Coba lagi sebentar.');
  kirimGalat(req, res, 500, 'Terjadi kesalahan di server');
});

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, process.env.HOST || '127.0.0.1', error => {
  if (error) {
    console.error(error.code === 'EADDRINUSE'
      ? `Port ${port} sudah dipakai. Mungkin EventArt sudah berjalan di terminal lain.`
      : `Server gagal dijalankan: ${error.message}`);
    process.exit(1);
  }
  console.log(`EventArt berjalan di http://${process.env.HOST || '127.0.0.1'}:${port}`);
});

const rapikanSesi = () => bersihkanSesi().catch(error => console.error('[EventArt] Gagal membersihkan sesi lama:', error.message));
rapikanSesi();
setInterval(rapikanSesi, 24 * 3600000).unref();

/** Tunggu permintaan yang sedang berjalan selesai (paling lama 10 detik), baru tutup database. */
let sedangBerhenti = false;
async function berhenti() {
  if (sedangBerhenti) return;
  sedangBerhenti = true;
  const paksa = setTimeout(() => server.closeAllConnections(), 10000);
  await new Promise(selesai => server.close(selesai));
  clearTimeout(paksa);
  await pool.end().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', berhenti);
process.on('SIGTERM', berhenti);

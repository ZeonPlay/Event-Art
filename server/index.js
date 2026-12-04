import express from 'express';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { GalatHttp } from './galat.js';
import { muatPengguna } from './auth.js';
import { FOLDER_UNGGAHAN } from './berkas.js';
import ruteAkun from './rute/akun.js';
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

app.get(['/', '/index.html'], async (req, res) => {
  const html = await readFile(path.join(akar, 'public/index.html'), 'utf8');
  res.type('html').set('Cache-Control', 'no-cache')
    .send(html.replaceAll('%SITUS%', situs(req)).replace('<!--GA-->', SKRIP_GA));
});
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${situs(req)}/sitemap.xml\n`);
});
app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${situs(req)}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>
</urlset>
`);
});

/* ---------- Berkas statis ---------- */
app.use(express.static(path.join(akar, 'public'), { index: 'index.html' }));
app.use('/uploads/publik', express.static(path.join(FOLDER_UNGGAHAN, 'publik'), { maxAge: '7d', index: false }));
app.get('/vendor/jsQR.js', (req, res) => res.sendFile(path.join(akar, 'node_modules/jsqr/dist/jsQR.js')));

/* ---------- API ---------- */
const api = express.Router();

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
api.use(express.json({ limit: '12mb' }));
api.use(muatPengguna);
api.use(ruteAkun, rutePostingan, ruteAcara, rutePendaftaran, ruteAdmin, ruteBerkas);
api.use((req, res) => res.status(404).json({ pesan: 'Alamat API tidak ditemukan' }));

app.use('/api', api);

/* ---------- Penanganan error ---------- */
app.use((error, req, res, next) => {
  if (error instanceof GalatHttp) return res.status(error.status).json({ pesan: error.message, kode: error.kode });
  if (error.type === 'entity.too.large') return res.status(413).json({ pesan: 'Berkas terlalu besar' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ pesan: 'Data tidak valid' });
  if (error.status === 404 || error.code === 'ENOENT') return res.status(404).json({ pesan: 'Tidak ditemukan' });
  console.error('[EventArt]', req.method, req.originalUrl, error);
  res.status(500).json({ pesan: 'Terjadi kesalahan di server' });
});

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, process.env.HOST || '127.0.0.1', () => {
  console.log(`EventArt berjalan di http://${process.env.HOST || '127.0.0.1'}:${port}`);
});

async function berhenti() {
  server.close();
  await pool.end().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', berhenti);
process.on('SIGTERM', berhenti);

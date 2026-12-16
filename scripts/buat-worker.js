/**
 * Buat cloudflare/worker.js dari halaman "situs sedang mati" (server/galat.html).
 *   npm run worker
 * Worker ini berjalan di Cloudflare, jadi pengunjung baru pun melihat halaman kita saat laptop mati.
 * Jalankan lagi (lalu pasang ulang, lihat docs/OPERASIONAL.md) setiap kali server/galat.html diubah.
 */
import { writeFile } from 'node:fs/promises';
import { halamanMati } from '../server/halaman-galat.js';

const isi = `// Dibuat otomatis oleh "npm run worker". Jangan diubah di sini; ubah server/galat.html.
const HALAMAN = ${JSON.stringify(halamanMati())};

// 530 = tunnel mati (laptop mati), 502/52x = tunnel hidup tapi server tidak jalan.
const MATI = kode => kode === 502 || kode === 504 || (kode >= 520 && kode <= 530);

export default {
  async fetch(permintaan, env, ctx) {
    ctx.passThroughOnException();   // kalau worker ini bermasalah, situs tetap jalan seperti biasa
    const jawaban = await fetch(permintaan).catch(() => null);
    if (jawaban && !MATI(jawaban.status)) return jawaban;

    const kepala = { 'Cache-Control': 'no-store', 'Retry-After': '120' };
    if (new URL(permintaan.url).pathname.startsWith('/api/')) {
      return Response.json({ pesan: 'EventArt sedang tidak aktif. Coba lagi nanti.', kode: 'MATI' }, { status: 503, headers: kepala });
    }
    if ((permintaan.headers.get('Accept') || '').includes('text/html')) {
      return new Response(HALAMAN, { status: 503, headers: { ...kepala, 'Content-Type': 'text/html; charset=utf-8' } });
    }
    return new Response('EventArt sedang tidak aktif', { status: 503, headers: kepala });
  }
};
`;
const tujuan = new URL('../cloudflare/worker.js', import.meta.url);
await writeFile(tujuan, isi);
console.log('✓ cloudflare/worker.js dibuat');

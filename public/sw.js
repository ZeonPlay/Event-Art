/*
 * Service worker: hanya menyimpan halaman "situs sedang mati", lalu menampilkannya saat EventArt
 * tidak bisa dihubungi. Isi situs lainnya tidak disimpan, jadi tidak pernah ada tampilan basi.
 */
const SIMPANAN = 'eventart-mati-v1';
const HALAMAN = '/offline.html';
// Kode dari Cloudflare saat server (502, 521) atau tunnel (530) tidak jalan. Server EventArt sendiri tidak memakainya.
const MATI = kode => kode === 502 || kode === 504 || (kode >= 520 && kode <= 530);

const simpan = () => caches.open(SIMPANAN).then(c => c.add(new Request(HALAMAN, { cache: 'reload' })));

self.addEventListener('install', event => { self.skipWaiting(); event.waitUntil(simpan()); });
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const nama of await caches.keys()) if (nama.startsWith('eventart-') && nama !== SIMPANAN) await caches.delete(nama);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || new URL(event.request.url).pathname === HALAMAN) return;
  event.respondWith((async () => {
    const jawaban = await fetch(event.request).catch(() => null);
    if (jawaban && !MATI(jawaban.status)) {
      event.waitUntil(simpan().catch(() => {}));   // perbarui simpanan selagi situs hidup
      return jawaban;
    }
    return (await caches.match(HALAMAN)) || jawaban || Response.error();
  })());
});

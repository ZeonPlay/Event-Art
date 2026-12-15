/** Kerangka (ghost loading): bayangan isi yang tampil selama data dimuat, sebentuk dengan isi aslinya. */
import { escapeHtml } from './dom.js';

const garis = (...lebar) => lebar.map(l => `<i class="hantu" style="width:${l}%"></i>`).join('');
const bulat = '<i class="hantu hantu-bulat"></i>';
const poster = '<i class="hantu hantu-poster"></i>';
const akun = `<div class="hantu-akun">${bulat}<div>${garis(44, 28)}</div></div>`;

/** jenis: [isi satu item, jumlah bawaan, kelas tambahan untuk wadahnya] */
const BENTUK = {
  post: [`<div class="hantu-post">${bulat}<div>${garis(38, 92, 64)}<i class="hantu hantu-foto"></i></div></div>`, 3],
  media: ['<i class="hantu hantu-media"></i>', 6, 'profile-media-grid'],
  komentar: [`<div class="hantu-akun">${bulat}<div>${garis(32, 78)}</div></div>`, 3],
  akun: [akun, 5],
  kartu: [`<div class="hantu-kartu">${poster}${garis(30, 85, 65, 50)}</div>`, 6, 'is-kisi'],
  strip: [`<div class="es-card">${poster}${garis(88, 55)}</div>`, 4, 'es-track'],
  mini: [`<div class="event-mini"><span class="event-mini-poster"><i class="hantu hantu-isi"></i></span><span class="hantu-baris">${garis(80, 60, 45)}</span></div>`, 3],
  tiket: [`<div class="tk"><span class="hantu-tanggal">${garis(60, 90)}</span><span class="hantu-baris">${garis(70, 45, 60, 35)}</span><span class="tk-stub"><i class="hantu hantu-qr"></i></span></div>`, 3, 'ticket-list'],
  acaraku: [`<div class="hantu-acara"><i class="hantu og-thumb"></i><span class="hantu-baris">${garis(65, 50, 40)}</span></div>`, 4, 'og-wrap'],
  kelola: [`<div class="og-hero"><i class="hantu og-hero-thumb"></i><span class="hantu-baris">${garis(70, 55, 45)}</span></div>${akun.repeat(4)}`, 1, 'og-manage'],
  acara: [`<i class="hantu hantu-sampul"></i><div class="hantu-detail">${garis(70, 50, 45, 100, 94, 60)}</div>`, 1],
  kasus: [`<div class="hantu-kasus">${garis(35, 90, 70, 25)}</div>`, 3, 'adm-stack']
};

export function kerangka(jenis = 'post', jumlah = BENTUK[jenis][1]) {
  const [isi, , kelas = ''] = BENTUK[jenis];
  return `<div class="kerangka ${kelas}" role="status" aria-label="Memuat">${isi.repeat(jumlah)}</div>`;
}

/** Ganti isi `wadah` dengan pesan gagal dan tombol untuk mencoba lagi. */
export function gagalMuat(wadah, teks, ulang) {
  wadah.innerHTML = `<p class="feed-gagal">${escapeHtml(teks)} <button type="button" class="profile-link">Coba lagi</button></p>`;
  wadah.querySelector('.feed-gagal button').addEventListener('click', ulang);
}

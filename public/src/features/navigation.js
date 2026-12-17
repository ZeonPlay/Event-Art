import { applySearch, kotaAktif, setKota } from './search.js';
import { renderProfile, setViewedProfile } from './profile.js';
import { loadEvents } from './events.js';
import { resetPostDetail, openPost, renderPosts, kerangkaPostingan } from './feed.js';
import { renderOrganizer, stopScan, setOrganizerRoute } from './organizer.js';
import { renderTickets } from './tickets.js';
import { renderPengaturan, renderBlokir } from './pengaturan.js';
import { renderInfo } from './info.js';
import { currentMode } from '../core/store.js';
import { kerangka } from '../core/kerangka.js';
import { icon, simpanGulir, tambahRiwayat, tutupModalHalaman } from '../core/dom.js';
import { alamatKota, alamatProfil, kotaDariAlamat, namaKota, dariAlamatLama, idPostingan, usernameProfil } from '../core/alamat.js';

const JUDUL_UTAMA = 'EventArt — Cari acara seru dan langsung daftar';

const HALAMAN_INFO = ['tentang', 'panduan', 'syarat', 'privasi'];   // semuanya memakai panel 'info'
const DI_PENGATURAN = ['settings', 'blokir', ...HALAMAN_INFO];
const allowedViews = ['home', 'obrolan', 'tickets', 'profile', 'organizer', ...DI_PENGATURAN];
const pageTitles = {
  home: 'Acara', obrolan: 'Obrolan', tickets: 'Tiket saya', profile: 'Profil', organizer: 'Kelola acara',
  settings: 'Pengaturan', blokir: 'Akun yang diblokir', tentang: 'Tentang EventArt', panduan: 'Panduan komunitas', syarat: 'Syarat penggunaan', privasi: 'Kebijakan privasi'
};

/** Pindah halaman. `username` diisi untuk membuka profil akun lain (/@username), `kota` untuk halaman Acara satu kota. */
export function navigate(view, updateHistory = true, username = null, keepOrganizer = false, kota = null) {
  if (!allowedViews.includes(view)) view = 'home';
  if (view === 'organizer' && currentMode() !== 'penyelenggara') view = 'home';
  tutupModalHalaman();
  // Sudah di Acara atau Obrolan lalu menekan menunya lagi: gulung ke atas dan muat yang terbaru.
  const muatUlang = { home: loadEvents, obrolan: renderPosts }[view];
  if (muatUlang && updateHistory && (view !== 'home' || kota === kotaAktif()) && !document.querySelector(`[data-view-panel="${view}"]`).hidden) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    muatUlang();
    return;
  }
  if (updateHistory) simpanGulir();   // sebelum halaman berganti, selagi posisi gulir masih utuh
  resetPostDetail();
  stopScan();
  const panelTujuan = HALAMAN_INFO.includes(view) ? 'info' : view;
  document.querySelectorAll('[data-view-panel]').forEach(panel => {
    panel.hidden = panel.dataset.viewPanel !== panelTujuan;
  });
  const diPengaturan = DI_PENGATURAN.includes(view);
  document.querySelectorAll('[data-nav]').forEach(item => {
    // Navigasi bawah HP tidak punya menu Pengaturan: yang menyala tab Profil, tempat ikon geriginya berada.
    const tujuan = !diPengaturan ? view : item.closest('.mobile-bottom') ? 'profile' : 'settings';
    item.classList.toggle('active', item.dataset.nav === tujuan && !username);
  });
  const alamat = username ? alamatProfil(username) : view !== 'home' ? `/${view}` : kota ? alamatKota(kota) : '/';
  if (updateHistory && location.pathname !== alamat) tambahRiwayat({ view }, alamat);
  // Halaman utama memakai judul lengkap yang sama dengan <title> di index.html (untuk mesin pencari).
  document.title = view === 'home' && !username ? (kota ? `Acara di ${namaKota(kota)} — EventArt` : JUDUL_UTAMA) : `EventArt — ${username ? '@' + username : pageTitles[view]}`;
  if (view === 'profile') { setViewedProfile(username); renderProfile(); }
  if (view === 'organizer') {
    // Menu Kelola acara selalu membuka daftar; alamat /organizer/12 membuka halaman Kelola.
    if (!keepOrganizer) setOrganizerRoute(null);
    renderOrganizer();
  }
  if (view === 'tickets') renderTickets();
  if (view === 'settings') renderPengaturan();
  if (view === 'blokir') renderBlokir();
  if (HALAMAN_INFO.includes(view)) renderInfo(view);
  if (diPengaturan) window.scrollTo({ top: 0, behavior: 'instant' });
  if (view === 'home') { setKota(kota); applySearch(); }
  if (muatUlang) window.scrollTo({ top: 0, behavior: 'instant' });
  document.dispatchEvent(new CustomEvent('eventart:halaman', { detail: view }));   // didengar tutorial.js
}

/** Halaman yang dibuka langsung dari tautan: tampilkan kerangkanya sendiri selagi sesi diperiksa, bukan halaman Acara. */
export function kerangkaHalaman() {
  if (dariAlamatLama(location.hash)) return;
  const alamat = location.pathname;
  const kota = kotaDariAlamat(alamat);
  if (kota) { setKota(kota); applySearch(); return; }
  const view = idPostingan(alamat) ? 'post' : usernameProfil(alamat) ? 'profile'
    : alamat.match(/^\/(obrolan|tickets|profile|organizer|settings|blokir)(?=$|\/)/)?.[1]
    || (HALAMAN_INFO.includes(alamat.replace(/\//g, '')) && 'info');
  if (!view) return;
  document.querySelectorAll('[data-view-panel]').forEach(panel => { panel.hidden = panel.dataset.viewPanel !== view; });
  document.querySelectorAll('[data-nav]').forEach(item => item.classList.toggle('active', item.dataset.nav === view && !usernameProfil(alamat)));
  if (['settings', 'blokir', 'info'].includes(view)) document.querySelector(`[data-view-panel="${view}"]`).innerHTML = `<div class="hantu-halaman">${kerangka('halaman')}</div>`;
  if (view === 'post') kerangkaPostingan();
  if (view === 'organizer') document.getElementById('organizerRoot').innerHTML = kerangka('acaraku');
  if (view === 'tickets') document.querySelector('.ticket-empty').insertAdjacentHTML('beforebegin', `<div data-kerangka-awal>${kerangka('tiket')}</div>`);
  if (view === 'profile') {
    document.querySelector('.profile-overview').classList.add('is-memuat');
    document.getElementById('profileContent').innerHTML = kerangka();
  }
}

export function handleRoute() {
  document.documentElement.classList.remove('is-mulai');
  document.querySelector('[data-kerangka-awal]')?.remove();
  const alamatBaru = dariAlamatLama(location.hash);
  if (alamatBaru) history.replaceState(history.state, '', alamatBaru);
  // Alamat lama halaman acara; sekarang acara ada di halaman utama.
  if (/^\/(home|explore)\/?$/.test(location.pathname)) history.replaceState(history.state, '', '/');
  const alamat = location.pathname;
  const postId = idPostingan(alamat);
  if (postId) return openPost(postId, false, history.state?.acara ? { id: history.state.acara } : null);
  const username = usernameProfil(alamat);
  if (username) return navigate('profile', false, username);
  const orgMatch = alamat.match(/^\/organizer\/(\d+)(?:\/(pendaftar|cekin|pengaturan))?/);
  if (orgMatch) {
    setOrganizerRoute(orgMatch[1], orgMatch[2]);
    return navigate('organizer', false, null, true);
  }
  const viewMatch = alamat.match(/^\/(obrolan|tickets|profile|organizer|settings|blokir|tentang|panduan|syarat|privasi)(?=$|\/)/);
  navigate(viewMatch?.[1] || 'home', false, null, false, kotaDariAlamat(alamat));
}

/** Kepala halaman dengan tombol Kembali. `induk` = halaman tujuan kalau halaman ini dibuka langsung dari tautan. */
export const kepalaHalaman = (judul, induk) => `<header class="hl-kepala"><button type="button" data-kembali="${induk}" aria-label="Kembali">${icon('arrow-back', 'material-icon')}</button><h1>${judul}</h1></header>`;

/** Tombol Kembali: mundur kalau halaman sebelumnya juga EventArt, selain itu ke halaman induknya. */
export const kembali = induk => { if (history.state?.view) history.back(); else navigate(induk); };

/** `tema`: 'dark' atau 'light'. */
export function aturTema(tema) {
  const root = document.documentElement;
  // Ganti tema seketika: matikan semua transisi selama satu frame supaya tidak ada warna yang tertinggal.
  root.classList.add('theme-switching');
  root.dataset.theme = tema;
  void root.offsetWidth;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  try { localStorage.setItem('eventart-tema', tema); } catch { /* abaikan */ }
  syncWarnaBrowser();
}

/** Warna bilah browser HP mengikuti tema. */
export function syncWarnaBrowser() {
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = document.documentElement.dataset.theme === 'dark' ? '#0c0e13' : '#ffffff';
}

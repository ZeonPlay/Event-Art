import { applySearch } from './search.js';
import { renderProfile, setViewedProfile } from './profile.js';
import { resetPostDetail, openPost, renderPosts } from './feed.js';
import { renderOrganizer, stopScan, setOrganizerRoute } from './organizer.js';
import { renderTickets } from './tickets.js';
import { renderPengaturan, renderBlokir } from './pengaturan.js';
import { renderInfo } from './info.js';
import { currentMode } from '../core/store.js';
import { icon, simpanGulir, tambahRiwayat, tutupModalHalaman } from '../core/dom.js';
import { alamatProfil, dariAlamatLama, idPostingan, usernameProfil } from '../core/alamat.js';

const JUDUL_BERANDA = 'EventArt — Acara kreatif, lomba, dan tiket QR';

const HALAMAN_INFO = ['tentang', 'panduan', 'privasi'];   // ketiganya memakai panel 'info'
const DI_PENGATURAN = ['settings', 'blokir', ...HALAMAN_INFO];
const allowedViews = ['home', 'explore', 'tickets', 'profile', 'organizer', ...DI_PENGATURAN];
const pageTitles = {
  home: 'Beranda', explore: 'Jelajahi acara', tickets: 'Tiket saya', profile: 'Profil', organizer: 'Acaraku',
  settings: 'Pengaturan', blokir: 'Akun yang diblokir', tentang: 'Tentang EventArt', panduan: 'Panduan komunitas', privasi: 'Kebijakan privasi'
};

/** Pindah halaman. `username` diisi untuk membuka profil akun lain (/@username). */
export function navigate(view, updateHistory = true, username = null, keepOrganizer = false) {
  if (!allowedViews.includes(view)) view = 'home';
  if (view === 'organizer' && currentMode() !== 'penyelenggara') view = 'home';
  tutupModalHalaman();
  // Sudah di Beranda lalu menekan logo/Beranda lagi: gulung ke atas dan muat postingan terbaru.
  const diBeranda = !document.querySelector('[data-view-panel="home"]')?.hidden;
  if (view === 'home' && diBeranda && updateHistory) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderPosts();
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
  const alamat = username ? alamatProfil(username) : view === 'home' ? '/' : `/${view}`;
  if (updateHistory && location.pathname !== alamat) tambahRiwayat({ view }, alamat);
  // Beranda memakai judul lengkap yang sama dengan <title> di index.html (untuk mesin pencari).
  document.title = view === 'home' && !username ? JUDUL_BERANDA : `EventArt — ${username ? '@' + username : pageTitles[view]}`;
  if (view === 'profile') { setViewedProfile(username); renderProfile(); }
  if (view === 'organizer') {
    // Menu Acaraku selalu membuka daftar; alamat /organizer/12 membuka halaman Kelola.
    if (!keepOrganizer) setOrganizerRoute(null);
    renderOrganizer();
  }
  if (view === 'tickets') renderTickets();
  if (view === 'settings') renderPengaturan();
  if (view === 'blokir') renderBlokir();
  if (HALAMAN_INFO.includes(view)) renderInfo(view);
  if (diPengaturan) window.scrollTo({ top: 0, behavior: 'instant' });
  if (view === 'explore') { applySearch(); window.scrollTo({ top: 0, behavior: 'instant' }); }
  document.dispatchEvent(new CustomEvent('eventart:halaman', { detail: view }));   // didengar tutorial.js
}

export function handleRoute() {
  const alamatBaru = dariAlamatLama(location.hash);
  if (alamatBaru) history.replaceState(history.state, '', alamatBaru);
  const alamat = location.pathname;
  const postId = idPostingan(alamat);
  if (postId) return openPost(postId, false);
  const username = usernameProfil(alamat);
  if (username) return navigate('profile', false, username);
  const orgMatch = alamat.match(/^\/organizer\/(\d+)(?:\/(pendaftar|cekin|pengaturan))?/);
  if (orgMatch) {
    setOrganizerRoute(orgMatch[1], orgMatch[2]);
    return navigate('organizer', false, null, true);
  }
  const viewMatch = alamat.match(/^\/(home|explore|tickets|profile|organizer|settings|blokir|tentang|panduan|privasi)(?=$|\/)/);
  navigate(viewMatch?.[1] || 'home', false);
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

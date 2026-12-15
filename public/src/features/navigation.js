import { applySearch } from './search.js';
import { renderProfile, setViewedProfile } from './profile.js';
import { resetPostDetail, openPost, renderPosts } from './feed.js';
import { renderOrganizer, stopScan, setOrganizerRoute } from './organizer.js';
import { renderTickets } from './tickets.js';
import { currentMode } from '../core/store.js';
import { IKON, simpanGulir, tambahRiwayat, tutupModalHalaman } from '../core/dom.js';

const JUDUL_BERANDA = 'EventArt — Acara kreatif, lomba, dan tiket QR';

const allowedViews = ['home', 'explore', 'tickets', 'profile', 'organizer'];
const pageTitles = {
  home: 'Beranda', explore: 'Jelajahi acara', tickets: 'Tiket saya', profile: 'Profil', organizer: 'Acaraku'
};

/** Pindah halaman. `username` diisi untuk membuka profil akun lain (#/u/username). */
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
  document.querySelectorAll('[data-view-panel]').forEach(panel => {
    panel.hidden = panel.dataset.viewPanel !== view;
  });
  document.querySelectorAll('[data-nav]').forEach(item => {
    item.classList.toggle('active', item.dataset.nav === view && !username);
  });
  const hash = username ? `#/u/${username}` : `#/${view}`;
  if (updateHistory && location.hash !== hash) tambahRiwayat({ view }, hash);
  // Beranda memakai judul lengkap yang sama dengan <title> di index.html (untuk mesin pencari).
  document.title = view === 'home' && !username ? JUDUL_BERANDA : `EventArt — ${username ? '@' + username : pageTitles[view]}`;
  if (view === 'profile') { setViewedProfile(username); renderProfile(); }
  if (view === 'organizer') {
    // Menu Acaraku selalu membuka daftar; alamat #/organizer/12 membuka halaman Kelola.
    if (!keepOrganizer) setOrganizerRoute(null);
    renderOrganizer();
  }
  if (view === 'tickets') renderTickets();
  if (view === 'explore') { applySearch(); window.scrollTo({ top: 0, behavior: 'instant' }); }
}

export function handleRoute() {
  const postMatch = location.hash.match(/^#\/post\/(\d+)/);
  if (postMatch) return openPost(postMatch[1], false);
  const userMatch = location.hash.match(/^#\/u\/([a-z0-9._]{3,24})/i);
  if (userMatch) return navigate('profile', false, userMatch[1].toLowerCase());
  const orgMatch = location.hash.match(/^#\/organizer\/(\d+)(?:\/(pendaftar|cekin|pengaturan))?/);
  if (orgMatch) {
    setOrganizerRoute(orgMatch[1], orgMatch[2]);
    return navigate('organizer', false, null, true);
  }
  const viewMatch = location.hash.match(/^#\/(home|explore|tickets|profile|organizer)/);
  navigate(viewMatch?.[1] || 'home', false);
}

export function toggleTheme() {
  const root = document.documentElement;
  const dark = root.dataset.theme !== 'dark';
  // Ganti tema seketika: matikan semua transisi selama satu frame supaya tidak ada warna yang tertinggal.
  root.classList.add('theme-switching');
  root.dataset.theme = dark ? 'dark' : 'light';
  void root.offsetWidth;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  try { localStorage.setItem('eventart-tema', dark ? 'dark' : 'light'); } catch { /* abaikan */ }
  syncThemeIcons();
}

/** Label tombol tema: menyebut mode yang akan dipilih. */
const labelTema = () => document.documentElement.dataset.theme === 'dark' ? 'Mode terang' : 'Mode gelap';

export function syncThemeIcons() {
  const dark = document.documentElement.dataset.theme === 'dark';
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = dark ? '#0c0e13' : '#ffffff';
  document.querySelector('#desktopThemeIcon use')?.setAttribute('href', `${IKON}#${dark ? 'mi-sun' : 'mi-moon'}`);
  // Tombol tema di halaman Profil (HP) ikut berganti label.
  document.querySelectorAll('[data-tema-label]').forEach(node => { node.textContent = labelTema(); });
}

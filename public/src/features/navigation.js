import { applySearch } from './search.js';
import { renderProfile, setViewedProfile } from './profile.js';
import { resetPostDetail, openPost } from './feed.js';
import { renderOrganizer, stopScan } from './organizer.js';
import { renderTickets } from './tickets.js';
import { currentMode } from '../core/store.js';

const allowedViews = ['home', 'explore', 'tickets', 'profile', 'organizer'];
const pageTitles = {
  home: 'Beranda', explore: 'Jelajahi acara', tickets: 'Tiket saya', profile: 'Profil', organizer: 'Penyelenggara'
};

/** Pindah halaman. `username` diisi untuk membuka profil akun lain (#/u/username). */
export function navigate(view, updateHistory = true, username = null) {
  if (!allowedViews.includes(view)) view = 'home';
  if (view === 'organizer' && currentMode() !== 'penyelenggara') view = 'home';
  resetPostDetail();
  stopScan();
  document.querySelectorAll('[data-view-panel]').forEach(panel => {
    panel.hidden = panel.dataset.viewPanel !== view;
  });
  document.querySelectorAll('[data-nav]').forEach(item => {
    item.classList.toggle('active', item.dataset.nav === view && !username);
  });
  const hash = username ? `#/u/${username}` : `#/${view}`;
  if (updateHistory && location.hash !== hash) history.pushState({ view }, '', hash);
  document.title = `EventArt — ${username ? '@' + username : pageTitles[view]}`;
  if (view === 'profile') { setViewedProfile(username); renderProfile(); }
  if (view === 'organizer') renderOrganizer();
  if (view === 'tickets') renderTickets();
  if (view === 'explore') { applySearch(); window.scrollTo({ top: 0, behavior: 'instant' }); }
}

export function handleRoute() {
  const postMatch = location.hash.match(/^#\/post\/(\d+)/);
  if (postMatch) return openPost(postMatch[1], false);
  const userMatch = location.hash.match(/^#\/u\/([a-z0-9._]{3,24})/i);
  if (userMatch) return navigate('profile', false, userMatch[1].toLowerCase());
  const viewMatch = location.hash.match(/^#\/(home|explore|tickets|profile|organizer)/);
  navigate(viewMatch?.[1] || 'home', false);
}

export function toggleTheme() {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  try { localStorage.setItem('eventart-tema', dark ? 'dark' : 'light'); } catch { /* abaikan */ }
  syncThemeIcons();
}

export function syncThemeIcons() {
  const dark = document.documentElement.dataset.theme === 'dark';
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = dark ? '#000000' : '#ffffff';
  ['desktopThemeIcon', 'mobileThemeIcon'].forEach(id => {
    document.querySelector(`#${id} use`)?.setAttribute('href', dark ? '#mi-sun' : '#mi-moon');
  });
}

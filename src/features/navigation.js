import { applySearch } from './search.js';
import { renderProfile } from './profile.js';
import { resetPostDetail, openPost } from './feed.js';
import { renderOrganizer } from './organizer.js';
import { currentMode } from '../core/store.js';

const allowedViews = ['home', 'explore', 'tickets', 'profile', 'organizer'];
const pageTitles = {
  home: 'Beranda', explore: 'Jelajahi acara', tickets: 'Tiket saya', profile: 'Profil', organizer: 'Penyelenggara'
};

export function navigate(view, updateHistory = true) {
  if (!allowedViews.includes(view)) view = 'home';
  if (view === 'organizer' && currentMode() !== 'penyelenggara') view = 'home';
  resetPostDetail();
  document.querySelectorAll('[data-view-panel]').forEach(panel => {
    panel.hidden = panel.dataset.viewPanel !== view;
  });
  document.querySelectorAll('[data-nav]').forEach(item => {
    item.classList.toggle('active', item.dataset.nav === view);
  });
  if (updateHistory && location.hash !== `#/${view}`) history.pushState({ view }, '', `#/${view}`);
  document.title = `EventArt — ${pageTitles[view]}`;
  if (view === 'profile') renderProfile();
  if (view === 'organizer') renderOrganizer();
  applySearch();
  if (view === 'explore') window.scrollTo({ top: 0, behavior: 'instant' });
}

export function handleRoute() {
  const postMatch = location.hash.match(/^#\/post\/([\w-]+)/);
  if (postMatch) {
    openPost(postMatch[1], false);
    return;
  }
  const viewMatch = location.hash.match(/^#\/(home|explore|tickets|profile|organizer)/);
  navigate(viewMatch?.[1] || 'home', false);
}

export function toggleTheme() {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = dark ? '#000000' : '#ffffff';
  ['desktopThemeIcon', 'mobileThemeIcon'].forEach(id => {
    document.querySelector(`#${id} use`)?.setAttribute('href', dark ? '#mi-sun' : '#mi-moon');
  });
}

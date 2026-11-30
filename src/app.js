import { samplePosts } from './data/posts.js';
import { events } from './data/events.js';
import { db, persist, newId, currentMode, ROLE_LABEL, getCurrentUser, getCurrentHandle, profileInitials, restoreUserPosts } from './core/store.js';
import { initOrganizer, renderOrganizer, syncOrganizerEvents } from './features/organizer.js';
import { compactImageData, closeAllModals, closeModal, openModal, toast, fitMedia } from './core/dom.js';
import { renderEvents, openEvent, cvLoaded, startRegistration, finishPaymentDemo } from './features/events.js';
import { renderPosts, setFeedTab, openPost, renderDetail, getDetailId, getActiveFeedTab, closeMenus, toggleReport, reportPost, addUserPost } from './features/feed.js';
import { renderProfile, setProfileTab, openProfileEdit, saveProfileFromForm, shareProfile } from './features/profile.js';
import { renderTickets, approveDemo } from './features/tickets.js';
import { applySearch, browseCategory, setActiveFilter } from './features/search.js';
import { navigate, handleRoute, toggleTheme } from './features/navigation.js';

// Explicit browser-facing API for actions referenced by HTML and generated templates.
// All implementation lives in feature modules; there are no duplicate global functions.
window.EventArt = {
  navigate, toggleTheme, openEvent, cvLoaded, startRegistration, finishPaymentDemo,
  openPost, setFeedTab, setProfileTab, openProfileEdit, saveProfileFromForm,
  shareProfile, openModal, closeModal, toast, fitMedia, browseCategory,
  applySearch, setActiveFilter, toggleReport, reportPost, approveDemo,
  openPostModal, openVerification,
  getActiveFeedTab, refresh: null
};

restoreUserPosts(samplePosts);

function applyRole() {
  const mode = currentMode();
  document.getElementById('dummyMode').value = mode;
  document.querySelectorAll('[data-role-organizer]').forEach(node => { node.hidden = mode !== 'penyelenggara'; });
  document.querySelectorAll('[data-role-admin]').forEach(node => { node.hidden = !db.adminRole; });
  const label = document.querySelector('.profile-member');
  if (label) label.textContent = ROLE_LABEL[mode];
  const verifyLink = document.querySelector('.profile-footer-action');
  if (verifyLink) verifyLink.hidden = mode !== 'pengguna';
}

function setDummyMode(mode) {
  db.adminRole = mode === 'admin' || mode === 'super_admin' ? mode : null;
  db.verified = mode === 'penyelenggara';
  persist();
  refresh();
  if (mode !== 'penyelenggara' && location.hash === '#/organizer') navigate('home');
}

export function refresh() {
  const scrollPosition = window.scrollY;
  syncOrganizerEvents();
  renderEvents();
  applyRole();
  renderOrganizer();
  renderPosts();
  applySearch();
  renderProfile();
  renderTickets();
  if (getDetailId()) renderDetail();
  window.scrollTo(0, scrollPosition);
}
window.EventArt.refresh = refresh;

function fitScreen() {
  const zoom = window.innerWidth < 1280
    ? 1
    : Math.max(1, Math.min(window.innerWidth / 1366, window.innerHeight / 700));
  document.documentElement.style.setProperty('--z', zoom.toFixed(3));
}

function openPostModal() { openModal('postModal'); }
function openVerification() {
  const mine = db.verifRequests.filter(request => request.mine);
  if (mine.some(request => request.status === 'ditolak_permanen')) return toast('Pengajuanmu ditolak permanen');
  if (mine.some(request => request.status === 'menunggu')) return toast('Pengajuanmu masih menunggu ditinjau admin');
  openModal('verificationModal');
}

function initialiseForms() {
  const photoInput = document.getElementById('postPhoto');
  const preview = document.getElementById('postPreview');
  photoInput?.addEventListener('change', event => {
    const file = event.target.files?.[0];
    if (!file) {
      preview.style.display = 'none';
      return;
    }
    if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src);
    preview.src = URL.createObjectURL(file);
    preview.style.display = 'block';
  });

  document.getElementById('postForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const text = document.getElementById('postText').value.trim();
    const file = photoInput?.files?.[0];
    const submitButton = form.querySelector('button[type="submit"]');
    if (!text) return;

    submitButton.disabled = true;
    submitButton.textContent = 'Menyiapkan postingan…';
    try {
      const image = file ? await compactImageData(file) : '';
      const post = {
        id: 'user-' + Date.now(), initials: profileInitials(getCurrentUser()), avatar: 'a4',
        name: getCurrentUser(), handle: getCurrentHandle(), time: 'baru saja',
        search: text.toLowerCase(), copy: text, image, alt: 'Foto postingan baru',
        topic: 'Komunitas', minutes: 0, verified: false
      };
      addUserPost(post);
      form.reset();
      if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src);
      preview.removeAttribute('src');
      preview.style.display = 'none';
      closeModal('postModal');
      navigate('home');
      toast('Postingan diterbitkan di tampilan demo');
    } catch (error) {
      console.error('[EventArt] Gagal membuat postingan:', error);
      toast('Postingan belum bisa dibuat');
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = 'Terbitkan postingan';
    }
  });

  document.getElementById('profileEditForm')?.addEventListener('submit', event => {
    event.preventDefault();
    saveProfileFromForm();
  });

  document.getElementById('verificationForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const file = document.getElementById('verificationProof').files[0];
    const description = document.getElementById('verificationDescription').value.trim();
    if (!file || !description) return toast('Isi deskripsi dan pilih gambar bukti');
    const proofImage = await compactImageData(file, 480, 0.6);
    if (!proofImage) return toast('Gambar bukti tidak bisa dibaca');
    db.verifRequests.push({ id: newId('v'), mine: true, name: getCurrentUser(), handle: getCurrentHandle(), description, proofImage, status: 'menunggu', ts: Date.now() });
    persist();
    closeModal('verificationModal');
    form.reset();
    toast('Pengajuan terkirim, menunggu ditinjau admin');
  });
}

function initialiseSearch() {
  const searchForm = document.getElementById('searchForm');
  const globalSearch = document.getElementById('globalSearch');
  const mobileSearch = document.getElementById('mobileExploreSearch');

  searchForm?.addEventListener('submit', event => {
    event.preventDefault();
    const query = globalSearch.value.toLowerCase().trim();
    const matchingEvent = Object.values(events).some(item =>
      (item.title + ' ' + item.category + ' ' + item.place + ' ' + item.tags.join(' ')).toLowerCase().includes(query)
    );
    navigate(query && matchingEvent ? 'explore' : 'home');
    applySearch();
  });

  globalSearch?.addEventListener('input', () => {
    if (mobileSearch) mobileSearch.value = globalSearch.value;
    applySearch();
  });

  mobileSearch?.addEventListener('input', () => {
    if (globalSearch) globalSearch.value = mobileSearch.value;
    applySearch();
  });

  document.querySelectorAll('[data-filter]').forEach(button => {
    button.addEventListener('click', () => setActiveFilter(button.dataset.filter));
  });
}

function initialiseStaticControls() {
  document.getElementById('desktopThemeToggle')?.addEventListener('click', toggleTheme);
  document.getElementById('mobileThemeToggle')?.addEventListener('click', toggleTheme);
  document.getElementById('mobileSearchToggle')?.addEventListener('click', () => {
    navigate('explore');
    document.getElementById('mobileExploreSearch')?.focus();
  });

  document.querySelectorAll('[data-feed-tab]').forEach(button => {
    button.addEventListener('click', () => setFeedTab(button.dataset.feedTab));
  });
  document.querySelectorAll('[data-profile-tab]').forEach(button => {
    button.addEventListener('click', () => setProfileTab(button.dataset.profileTab));
  });

  document.addEventListener('click', event => {
    if (event.target.closest('.modal-backdrop') && event.target.classList.contains('modal-backdrop')) {
      event.target.classList.remove('open');
    }
    if (!event.target.closest('.more-btn, .report-menu')) closeMenus();
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (document.querySelector('.report-menu.show')) {
      closeMenus();
      return;
    }
    closeAllModals();
    document.getElementById('ticketModal')?.remove();
  });

  window.addEventListener('popstate', handleRoute);
  window.addEventListener('resize', fitScreen);
}

/** Akun nonaktif tidak bisa melakukan apa pun; hanya berpindah halaman yang dibiarkan. */
function blockIfDeactivated(event) {
  if (db.adminRole || !db.deactivated[getCurrentUser()]) return;
  if (event.target.closest('.dummy-bar, [data-nav], [data-feed-tab], [data-profile-tab], .brand, .modal-close, #desktopThemeToggle, #mobileThemeToggle')) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  toast('Akunmu dinonaktifkan');
}

function initialise() {
  document.addEventListener('click', blockIfDeactivated, true);
  document.addEventListener('submit', blockIfDeactivated, true);
  syncOrganizerEvents();
  renderEvents();
  applyRole();
  initOrganizer();
  document.getElementById('dummyMode').addEventListener('change', event => setDummyMode(event.target.value));
  // Tab lain (misalnya area admin) mengubah data: muat ulang supaya tidak saling menimpa.
  window.addEventListener('storage', () => location.reload());
  renderPosts();
  renderProfile();
  renderTickets();
  initialiseForms();
  initialiseSearch();
  initialiseStaticControls();
  fitScreen();

  const initialRoute = location.hash;
  if (/^#\/post\//.test(initialRoute)) handleRoute();
  else {
    const initialView = initialRoute.match(/^#\/(home|explore|tickets|profile|organizer)/)?.[1] || 'home';
    navigate(initialView, false);
  }
}

initialise();

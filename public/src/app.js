import { api, kirim, aturPenanganSesi } from './core/api.js';
import { sesi, muatSesi, muatKategori, currentMode, adalahAdmin } from './core/store.js';
import { compactImageData, closeAllModals, closeModal, openModal, toast, fitMedia, escapeHtml, fitScreen, pulihkanGulir } from './core/dom.js';
import { initOrganizer, renderOrganizer } from './features/organizer.js';
import { kerangka } from './core/kerangka.js';
import { loadEvents, kerangkaAcara, openEvent, cvLoaded, startRegistration } from './features/events.js';
import { renderPosts, setFeedTab, syncFeedTabs, openPost, renderDetail, getDetailId, closeMenus, toggleReport, reportPost } from './features/feed.js';
import { renderProfile, setProfileTab, syncAccountChrome, initialiseProfileEditor } from './features/profile.js';
import { renderTickets } from './features/tickets.js';
import { applySearch, browseCategory, setActiveFilter } from './features/search.js';
import { cariAkun, initialiseCariAkun, lupakanHasilAkun, modeAkun } from './features/cari-akun.js';
import { renderPengaturan, renderBlokir } from './features/pengaturan.js';
import { navigate, handleRoute, kembali, syncWarnaBrowser } from './features/navigation.js';
import { usernameProfil } from './core/alamat.js';
import { openAuth, requireLogin, handleSessionError } from './features/auth.js';
import { pasangTutorial } from './features/tutorial.js';

// Jembatan untuk atribut onclick di HTML dan template: hanya fungsi yang benar-benar dipanggil dari sana.
window.EventArt = {
  navigate, openEvent, cvLoaded, startRegistration, openPost,
  closeModal, fitMedia, browseCategory, applySearch, toggleReport, reportPost,
  openPostModal, openVerification, refresh: null
};

aturPenanganSesi(handleSessionError);

function applyRole() {
  const mode = currentMode();
  document.querySelectorAll('[data-role-organizer]').forEach(node => { node.hidden = mode !== 'penyelenggara'; });
  document.querySelectorAll('[data-role-admin]').forEach(node => { node.hidden = !adalahAdmin(); });
  document.querySelectorAll('[data-role-guest]').forEach(node => { node.hidden = !!sesi.pengguna; });
  document.querySelectorAll('[data-role-member]').forEach(node => { node.hidden = !sesi.pengguna; });
  syncAccountChrome();
}

/** Muat ulang data dari server untuk tampilan yang sedang terbuka. */
export async function refresh() {
  const scrollPosition = window.scrollY;
  lupakanHasilAkun();
  applyRole();
  await loadEvents();
  const tasks = [renderPosts()];
  const view = document.querySelector('[data-view-panel]:not([hidden])')?.dataset.viewPanel;
  if (view === 'profile') tasks.push(renderProfile());
  if (view === 'tickets') tasks.push(renderTickets());
  if (view === 'organizer') tasks.push(renderOrganizer());
  if (view === 'settings') renderPengaturan();
  if (view === 'blokir') tasks.push(renderBlokir());
  if (getDetailId()) tasks.push(renderDetail());
  await Promise.all(tasks);
  window.scrollTo({ top: scrollPosition, behavior: 'instant' });
}
window.EventArt.refresh = refresh;

function openPostModal() {
  if (!requireLogin('Masuk dulu untuk membuat postingan.')) return;
  const select = document.getElementById('postTopic');
  if (select && select.options.length <= 1) {
    select.insertAdjacentHTML('beforeend', sesi.kategori.map(k => `<option value="${escapeHtml(k.kode)}">${escapeHtml(k.nama)}</option>`).join(''));
  }
  openModal('postModal');
  document.getElementById('postForm')?.dispatchEvent(new Event('composer:open'));
}

async function openVerification() {
  if (!requireLogin()) return;
  try {
    const status = await api('/saya/verifikasi');
    if (status.ditolak_permanen) return toast('Pengajuanmu ditolak permanen');
    if (status.terakhir?.status === 'menunggu') return toast('Pengajuanmu masih menunggu ditinjau admin');
    const note = document.getElementById('verificationLast');
    if (note) {
      note.hidden = status.terakhir?.status !== 'ditolak';
      note.textContent = status.terakhir?.status === 'ditolak'
        ? `Pengajuan sebelumnya ditolak: ${status.terakhir.alasan_tinjauan || '-'}. Kamu boleh mengajukan lagi.` : '';
    }
  } catch (error) {
    return toast(error.message);
  }
  openModal('verificationModal');
}

/* ---------- Postingan baru ---------- */
const BATAS_POSTINGAN = 2000;

function initialiseComposer() {
  const form = document.getElementById('postForm');
  if (!form) return;
  const text = document.getElementById('postText');
  const photo = document.getElementById('postPhoto');
  const media = document.getElementById('postMedia');
  const preview = document.getElementById('postPreview');
  const topic = document.getElementById('postTopic');
  const topicChip = document.getElementById('postTopicChip');
  const count = document.getElementById('postCount');
  const submit = form.querySelector('.pc-submit');

  const sync = () => {
    text.style.height = 'auto';
    text.style.height = text.scrollHeight + 'px';
    const panjang = text.value.length;
    const sisa = BATAS_POSTINGAN - panjang;
    count.style.setProperty('--p', Math.min(1, panjang / BATAS_POSTINGAN).toFixed(3));
    count.dataset.state = !panjang ? 'idle' : sisa <= 0 ? 'full' : sisa <= 100 ? 'warn' : 'ok';
    count.textContent = sisa <= 100 ? String(sisa) : '';
    count.setAttribute('aria-label', `${sisa} karakter tersisa`);
    submit.disabled = !text.value.trim();
  };
  const clearPhoto = () => {
    photo.value = '';
    if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src);
    preview.removeAttribute('src');
    media.hidden = true;
  };
  const syncTopic = () => topicChip.classList.toggle('is-set', !!topic.value);

  text.addEventListener('input', sync);
  text.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) form.requestSubmit();
  });
  photo.addEventListener('change', () => {
    const file = photo.files?.[0];
    if (!file) return clearPhoto();
    if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src);
    preview.src = URL.createObjectURL(file);
    media.hidden = false;
    text.focus();
  });
  document.getElementById('postPhotoRemove').addEventListener('click', clearPhoto);
  topic.addEventListener('change', syncTopic);
  // Dipanggil saat modal dibuka: ukur ulang teks (draf tetap tersimpan sampai diterbitkan).
  form.addEventListener('composer:open', () => { sync(); syncTopic(); setTimeout(() => text.focus(), 0); });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const isi = text.value.trim();
    if (!isi || submit.disabled) return;
    const file = photo.files?.[0];
    submit.disabled = true;
    submit.textContent = 'Mengirim…';
    try {
      const gambar = file ? await compactImageData(file) : null;
      await kirim('/postingan', { isi, gambar, topik: topic.value || null });
      form.reset();
      clearPhoto();
      syncTopic();
      closeModal('postModal');
      setFeedTab('latest');
      navigate('home');
      toast('Postingan diterbitkan');
    } catch (error) {
      toast(error.message || 'Postingan belum bisa dibuat');
    } finally {
      submit.textContent = 'Posting';
      sync();
    }
  });
  sync();
}

function initialiseForms() {
  initialiseComposer();

  initialiseProfileEditor();

  document.getElementById('verificationForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const file = document.getElementById('verificationProof').files[0];
    const deskripsi = document.getElementById('verificationDescription').value.trim();
    if (!file || !deskripsi) return toast('Isi deskripsi dan pilih gambar bukti');
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const bukti = await compactImageData(file, 1280, 0.8);
      await kirim('/verifikasi', { deskripsi, bukti });
      closeModal('verificationModal');
      form.reset();
      toast('Pengajuan terkirim, menunggu ditinjau admin');
    } catch (error) {
      toast(error.message);
    } finally {
      button.disabled = false;
    }
  });
}

function initialiseSearch() {
  const searchForm = document.getElementById('searchForm');
  const globalSearch = document.getElementById('globalSearch');
  const mobileSearch = document.getElementById('mobileExploreSearch');

  searchForm?.addEventListener('submit', event => {
    event.preventDefault();
    if (modeAkun(globalSearch.value)) return;   // Enter di mode akun ditangani cari-akun.js
    const query = globalSearch.value.toLowerCase().trim();
    applySearch();
    const anyEvent = query && document.querySelector('#exploreEventGrid .xp-card:not([hidden])');
    navigate(anyEvent ? 'explore' : 'home');
  });
  globalSearch?.addEventListener('input', () => {
    if (mobileSearch) mobileSearch.value = globalSearch.value;
    applySearch();
    cariAkun(globalSearch.value);
  });
  mobileSearch?.addEventListener('input', () => {
    if (globalSearch) globalSearch.value = mobileSearch.value;
    applySearch();
    cariAkun(mobileSearch.value);
  });
  document.querySelectorAll('[data-filter]').forEach(button => {
    button.addEventListener('click', () => setActiveFilter(button.dataset.filter));
  });
  initialiseCariAkun();
}

/** Stiker kategori di kolom kanan: miring 3D mengikuti posisi kursor (hanya untuk mouse). */
function aturStiker3d() {
  const daftar = document.querySelector('.topic-list');
  if (!daftar || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  daftar.addEventListener('pointermove', event => {
    const stiker = event.target.closest('.topic-item');
    if (!stiker || event.pointerType !== 'mouse') return;
    const kotak = stiker.getBoundingClientRect();
    const x = (event.clientX - kotak.left) / kotak.width;    // 0 (kiri) .. 1 (kanan)
    const y = (event.clientY - kotak.top) / kotak.height;    // 0 (atas) .. 1 (bawah)
    stiker.style.setProperty('--ry', `${(x - .5) * 36}deg`);
    stiker.style.setProperty('--rx', `${(.5 - y) * 50}deg`);
  });
  daftar.addEventListener('pointerout', event => {
    const stiker = event.target.closest('.topic-item');
    if (stiker && !stiker.contains(event.relatedTarget)) ['--rx', '--ry'].forEach(v => stiker.style.removeProperty(v));
  });
}

function initialiseStaticControls() {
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
    const authButton = event.target.closest('[data-auth-open]');
    if (authButton) openAuth(authButton.dataset.authOpen);
    const halaman = event.target.closest('a[data-buka]');
    if (halaman && !event.ctrlKey && !event.metaKey && !event.shiftKey) { event.preventDefault(); navigate(halaman.dataset.buka); }
    // Tautan profil (/@username) dibuka di tempat, tanpa memuat ulang halaman.
    const profil = event.target.closest('a[href^="/@"]');
    if (profil && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      navigate('profile', true, usernameProfil(profil.getAttribute('href')));
      pulihkanGulir(0);
    }
    const tombolKembali = event.target.closest('[data-kembali]');
    if (tombolKembali) kembali(tombolKembali.dataset.kembali);
    const backdrop = event.target;
    if (backdrop.classList?.contains('modal-backdrop') && !backdrop.dataset.persistent) {
      closeModal(backdrop.id);
      backdrop.classList.remove('open');   // dialog yang tidak dibuka lewat openModal (mis. form masuk)
    }
    if (!event.target.closest('.more-btn, .report-menu')) closeMenus();
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (document.querySelector('.report-menu.show')) return closeMenus();
    closeAllModals();
    document.getElementById('ticketModal')?.remove();
    document.getElementById('authModal')?.remove();
  });

  // Kembali/Maju: tampilkan halamannya dulu, baru kembalikan posisi gulir yang dicatat di entri itu.
  window.addEventListener('popstate', event => { handleRoute(); pulihkanGulir(event.state?.gulir ?? 0); });
  window.addEventListener('resize', fitScreen);
}

async function initialise() {
  try {
    const tema = localStorage.getItem('eventart-tema');
    if (tema) document.documentElement.dataset.theme = tema;
  } catch { /* abaikan */ }
  syncWarnaBrowser();
  fitScreen();
  initOrganizer();
  initialiseForms();
  initialiseSearch();
  initialiseStaticControls();
  aturStiker3d();
  // Kerangka tampil sejak awal, selagi sesi masih diperiksa.
  kerangkaAcara();
  document.getElementById('homePostPreview').innerHTML = kerangka();

  try {
    await Promise.all([muatSesi(), muatKategori()]);
  } catch (error) {
    toast(error.message);
  }
  applyRole();
  if (sesi.pengguna?.wajib_ganti_sandi) handleSessionError({ kode: 'GANTI_SANDI' });
  syncFeedTabs();
  handleRoute();
  await Promise.all([loadEvents(), renderPosts()]);
  pasangTutorial();
}

initialise();

// Simpan halaman "situs sedang mati" di browser, untuk ditampilkan kalau EventArt tidak bisa dihubungi.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { /* tidak wajib, mis. tanpa HTTPS */ });

import { api, kirim, aturPenanganSesi } from './core/api.js';
import { sesi, muatSesi, muatKategori, currentMode, adalahAdmin } from './core/store.js';
import { compactImageData, closeAllModals, closeModal, openModal, toast, fitMedia, escapeHtml, fitScreen, pulihkanGulir } from './core/dom.js';
import { initOrganizer, renderOrganizer } from './features/organizer.js';
import { kerangka } from './core/kerangka.js';
import { loadEvents, kerangkaAcara, openEvent, posterDimuat, startRegistration } from './features/events.js';
import { renderPosts, setFeedTab, setFeedAcara, setFeedQuery, syncFeedTabs, openPost, renderDetail, getDetailId, closeMenus, toggleReport, reportPost } from './features/feed.js';
import { renderProfile, setProfileTab, syncAccountChrome, initialiseProfileEditor } from './features/profile.js';
import { renderTickets } from './features/tickets.js';
import { applySearch, setActiveFilter, setKataCari, kotaAktif } from './features/search.js';
import { initialisePencarian, lupakanHasilAkun } from './features/pencarian.js';
import { renderPengaturan, renderBlokir } from './features/pengaturan.js';
import { navigate, handleRoute, kerangkaHalaman, kembali, syncWarnaBrowser } from './features/navigation.js';
import { usernameProfil, kotaDariAlamat } from './core/alamat.js';
import { formatAcaraPendek } from './core/waktu.js';
import { openAuth, requireLogin, handleSessionError } from './features/auth.js';
import { pesanGoogle } from './features/google.js';
import { pasangTutorial } from './features/tutorial.js';

// Jembatan untuk atribut onclick di HTML dan template: hanya fungsi yang benar-benar dipanggil dari sana.
window.EventArt = {
  navigate, openEvent, posterDimuat, startRegistration, openPost,
  closeModal, fitMedia, applySearch, bukaObrolan, toggleReport, reportPost,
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

/** Buka Obrolan yang disaring ke satu acara. */
function bukaObrolan(acara) {
  setFeedAcara(acara);
  setFeedTab('latest');
  navigate('obrolan');
}

/** Isi pilihan "acara yang dibahas". Pilihan yang sedang dipakai dipertahankan walau tidak ada di daftar. */
async function muatPilihanAcara(dipilih) {
  const select = document.getElementById('postAcara');
  const chip = document.getElementById('postAcaraChip');
  const opsi = acara => new Option(`${acara.judul} (${(w => `${w.tanggal} ${w.bulan}`)(formatAcaraPendek(acara.mulai_pada, acara.zona_waktu))})`, acara.id);
  const pilih = nilai => { select.value = nilai; chip.classList.toggle('is-set', !!select.value); };
  if (dipilih) {
    if (![...select.options].some(o => o.value === String(dipilih.id))) select.add(opsi(dipilih));
    pilih(dipilih.id);
  }
  let acara;
  try { ({ acara } = await api('/acara/pilihan')); } catch { return; }   // daftar lama tetap dipakai
  const kini = select.selectedOptions[0];
  const daftar = acara.map(opsi);
  if (kini?.value && !daftar.some(o => o.value === kini.value)) daftar.unshift(kini.cloneNode(true));
  select.replaceChildren(select.options[0], ...daftar);
  pilih(kini?.value || '');
}

/** `acara`: acara yang langsung dipilih sebagai bahasan, kalau dibuka dari detail acara. */
function openPostModal(acara = null) {
  if (!requireLogin('Masuk dulu untuk membuat postingan.')) return;
  const select = document.getElementById('postTopic');
  if (select && select.options.length <= 1) {
    select.insertAdjacentHTML('beforeend', sesi.kategori.map(k => `<option value="${escapeHtml(k.kode)}">${escapeHtml(k.nama)}</option>`).join(''));
  }
  muatPilihanAcara(acara);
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
  const acara = document.getElementById('postAcara');
  const acaraChip = document.getElementById('postAcaraChip');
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
  const syncTopic = () => { topicChip.classList.toggle('is-set', !!topic.value); acaraChip.classList.toggle('is-set', !!acara.value); };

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
  acara.addEventListener('change', syncTopic);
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
      await kirim('/postingan', { isi, gambar, topik: topic.value || null, acara_id: Number(acara.value) || null });
      form.reset();
      clearPhoto();
      syncTopic();
      closeModal('postModal');
      toast('Postingan diterbitkan');
      // Ditulis dari halaman acara: tetap di sana, obrolannya langsung bertambah.
      if (document.querySelector('#detail:not([hidden]) .ac')) return await refresh();
      setFeedAcara(null);
      setFeedTab('latest');
      navigate('obrolan');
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
  const keHalaman = view => {
    if (document.querySelector(`[data-view-panel="${view}"]`).hidden) navigate(view);
    else window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const terapkan = {
    acara(kata) { if (kata) keHalaman('home'); setKataCari(kata); },
    obrolan(kata) { if (kata) keHalaman('obrolan'); setFeedQuery(kata); }
  };
  initialisePencarian(terapkan);
  // Tombol hapus di kepala hasil: kosongkan kolom carinya, lalu tampilkan semuanya lagi.
  const hapus = halaman => () => {
    document.querySelector(`[data-cari="${halaman}"]`).dispatchEvent(new CustomEvent('terapkan', { detail: '' }));
    terapkan[halaman]('');
  };
  document.getElementById('hapusCari').addEventListener('click', () => {
    if (document.getElementById('cariAcara').value.trim() || !kotaAktif()) hapus('acara')();
    else navigate('home');
  });
  document.querySelector('#obrolanCari button').addEventListener('click', hapus('obrolan'));
  document.querySelectorAll('[data-filter]').forEach(button => {
    button.addEventListener('click', () => setActiveFilter(button.dataset.filter));
  });
}

function initialiseStaticControls() {
  document.querySelector('#obrolanSaring button').addEventListener('click', () => {
    setFeedAcara(null);
    document.getElementById('obrolanList').replaceChildren();
    renderPosts();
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
    const kota = event.target.closest('a[href^="/acara/"]');
    if (kota && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      navigate('home', true, null, false, kotaDariAlamat(kota.getAttribute('href')));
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
  // Kerangka tampil sejak awal, selagi sesi masih diperiksa.
  kerangkaAcara();
  document.getElementById('obrolanList').innerHTML = kerangka();
  document.documentElement.classList.add('is-mulai');
  kerangkaHalaman();

  try {
    await Promise.all([muatSesi(), muatKategori()]);
  } catch (error) {
    toast(error.message);
  }
  applyRole();
  if (sesi.pengguna?.wajib_ganti_sandi) handleSessionError({ kode: 'GANTI_SANDI' });
  syncFeedTabs();
  handleRoute();
  pesanGoogle(openAuth);
  await Promise.all([loadEvents(), renderPosts()]);
  pasangTutorial();
}

initialise();

// Simpan halaman "situs sedang mati" di browser, untuk ditampilkan kalau EventArt tidak bisa dihubungi.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { /* tidak wajib, mis. tanpa HTTPS */ });

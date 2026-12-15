/** Profil sendiri (#/profile) dan profil akun lain (#/u/username). */
import { api, ubah, kirim, hapus } from '../core/api.js';
import { sesi, ROLE_LABEL, avatarClass, adalahSaya } from '../core/store.js';
import { escapeHtml, icon, lencana, createElement, openModal, closeModal, toast, confirmDialog, isiAvatar, warnaiSampul } from '../core/dom.js';
import { postCard, decoratePost, rememberPosts, openPost, openLightbox, setelTombolIkuti, paramLanjut, tombolLagi } from './feed.js';
import { aturFoto } from './atur-foto.js';
import { bukaDaftarMengikuti } from './mengikuti.js';
import { requireLogin, logout, openGantiSandi } from './auth.js';
import { toggleTheme, syncThemeIcons } from './navigation.js';

let activeProfileTab = 'posts';
let viewedUsername = null;   // null = profil sendiri
let profileData = null;

export function setViewedProfile(username) {
  const own = !username || username === sesi.pengguna?.username;
  if ((own ? null : username) !== viewedUsername) activeProfileTab = 'posts';
  viewedUsername = own ? null : username;
}

/** Nama, username, dan inisial di rail kiri dan composer. */
export function syncAccountChrome() {
  const p = sesi.pengguna;
  // Nama + centang peran (penyelenggara, admin, super admin)
  document.querySelectorAll('[data-user-name]').forEach(node => {
    node.innerHTML = `<span class="chip-name">${escapeHtml(p ? p.nama : 'Tamu')}</span>${p ? lencana(p.peran) : ''}`;
  });
  document.querySelectorAll('[data-user-handle]').forEach(node => { node.textContent = p ? '@' + p.username : 'Masuk atau daftar'; });
  document.querySelectorAll('[data-user-initials]').forEach(node => isiAvatar(node, p));
}

function profileEmpty(iconName, title, description) {
  return createElement('div', 'profile-empty', `<span class="profile-empty-icon">${icon(iconName, 'material-icon')}</span><h3>${escapeHtml(title)}</h3><p>${escapeHtml(description)}</p>`);
}

function appendPosts(container, posts, className) {
  const list = createElement('div', className);
  tambahPosts(list, posts);
  container.append(list);
}

/** Tambahkan kartu postingan ke ujung `list`. */
function tambahPosts(list, posts) {
  rememberPosts(posts);
  list.insertAdjacentHTML('beforeend', posts.map(postCard).join(''));
  list.querySelectorAll('.post:not(:has(.s-bar))').forEach(decoratePost);
}

/** Tambahkan foto ke ujung kisi media. */
function tambahMedia(grid, posts) {
  posts.forEach(post => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'profile-media-item';
    button.dataset.postId = post.id;
    button.setAttribute('aria-label', 'Buka postingan: ' + String(post.isi || '').slice(0, 70));
    const image = document.createElement('img');
    image.src = post.gambar;
    image.alt = 'Media postingan';
    image.decoding = 'async';
    const label = document.createElement('span');
    label.textContent = 'Buka postingan';
    button.append(image, label);
    button.addEventListener('click', () => openPost(post.id));
    grid.append(button);
  });
}

/**
 * Isi tab profil yang sudah pernah dibuat, per akun dan tab. Pindah tab langsung menampilkan
 * isi tersimpan (gambar tidak dimuat ulang, jadi tidak berkedip); data terbaru tetap diambil
 * dan tab hanya dibangun ulang kalau datanya berubah.
 */
const isiTab = new Map();      // 'username|tab' -> { tanda, node }
let isiTabAkun = null;

async function renderProfileContent() {
  const content = document.getElementById('profileContent');
  if (!content || !profileData) return;
  const username = profileData.username;
  const own = !viewedUsername;
  const tab = activeProfileTab;
  if (isiTabAkun !== username) { isiTab.clear(); isiTabAkun = username; }
  const kunci = `${username}|${tab}`;
  const tersimpan = isiTab.get(kunci);
  if (tersimpan && content.firstChild !== tersimpan.node) content.replaceChildren(tersimpan.node);

  const ambil = lanjut => {
    const params = new URLSearchParams({ tab, ...lanjut });
    return api((tab === 'saved' ? '/saya/simpanan?' : `/pengguna/${encodeURIComponent(username)}/postingan?`) + params);
  };
  let data;
  try {
    data = await ambil();
  } catch (error) {
    return toast(error.message);
  }
  const posts = data.postingan;
  if (tab !== activeProfileTab || username !== profileData?.username) return;
  const tanda = JSON.stringify(data);
  if (tersimpan?.tanda === tanda) {
    if (tab !== 'media') rememberPosts(posts);
    return;
  }
  const node = isiTabBaru(tab, posts, own);
  const pasangLagi = adaLagi => {
    if (adaLagi) node.append(tombolLagi(async tombol => {
      try {
        const berikut = await ambil(paramLanjut(node));
        if (tab === 'media') tambahMedia(node.querySelector('.profile-media-grid'), berikut.postingan);
        else tambahPosts(node.firstElementChild, berikut.postingan);
        tombol.remove();
        pasangLagi(berikut.ada_lagi);
      } catch (error) { toast(error.message); }
    }));
  };
  pasangLagi(data.ada_lagi);
  isiTab.set(kunci, { tanda, node });
  content.replaceChildren(node);
}

/** Bangun isi satu tab (postingan, media, atau tersimpan) di dalam satu wadah. */
function isiTabBaru(tab, posts, own) {
  const wadah = createElement('div', 'profile-tab-panel');
  if (tab === 'posts') {
    if (!posts.length) wadah.append(profileEmpty('grid', 'Belum ada postingan', own ? 'Bagikan cerita, karya, atau pengalamanmu dari kegiatan komunitas.' : 'Akun ini belum membagikan apa pun.'));
    else appendPosts(wadah, posts, 'profile-post-list');
    return wadah;
  }

  if (tab === 'media') {
    if (!posts.length) {
      wadah.append(profileEmpty('photo', 'Belum ada media', 'Foto yang disertakan dalam postingan akan muncul di sini.'));
      return wadah;
    }
    const grid = createElement('div', 'profile-media-grid');
    tambahMedia(grid, posts);
    wadah.append(grid);
    return wadah;
  }

  if (!posts.length) wadah.append(profileEmpty('bookmark', 'Belum ada yang disimpan', 'Simpan postingan atau acara untuk menemukannya lagi dengan mudah.'));
  else appendPosts(wadah, posts, 'profile-saved-list');
  return wadah;
}

export function setProfileTab(tab) {
  if (!['posts', 'media', 'saved'].includes(tab)) return;
  if (tab === 'saved' && viewedUsername) return;
  activeProfileTab = tab;
  document.querySelectorAll('[data-profile-tab]').forEach(button => {
    const selected = button.dataset.profileTab === tab;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-selected', String(selected));
  });
  renderProfileContent();
}

function actionsHtml(p, own) {
  if (own) {
    return `<button class="profile-action profile-action-primary" type="button" data-pa="edit">${icon('edit')}Edit profil</button><button class="profile-action" type="button" data-pa="share" aria-label="Bagikan profil">${icon('share')}<span>Bagikan</span></button>`;
  }
  if (p.diblokir) return '<button class="profile-action" type="button" data-pa="unblock">Buka blokir</button>';
  return `<button class="profile-action ikuti" type="button" data-pa="follow"></button><button class="profile-action" type="button" data-pa="share" aria-label="Bagikan profil">${icon('share')}<span>Bagikan</span></button><button class="profile-action" type="button" data-pa="block" aria-label="Blokir akun">${icon('block')}</button>`;
}

async function onProfileAction(event) {
  const button = event.target.closest('[data-pa]');
  if (!button || !profileData) return;
  const p = profileData;
  const action = button.dataset.pa;
  if (action === 'edit') return openProfileEdit();
  if (action === 'share') return shareProfile();
  if (!requireLogin()) return;
  if (action === 'follow') return ikutiProfil(p, button);
  try {
    if (action === 'unblock') await hapus(`/pengguna/${p.id}/blokir`);
    if (action === 'block') {
      const ok = await confirmDialog({ title: 'Blokir akun', message: `Blokir @${p.username}? Postingan dan komentarnya tidak akan tampil untukmu.`, confirmLabel: 'Blokir', danger: true });
      if (!ok) return;
      await kirim(`/pengguna/${p.id}/blokir`);
    }
  } catch (error) {
    return toast(error.message);
  }
  window.EventArt.refresh();   // profil ini, Beranda, dan daftar acara ikut berubah
}

/** Sama seperti tombol Ikuti di postingan: langsung berubah, angka pengikut ikut naik/turun, dibatalkan kalau gagal. */
let sedangIkutiProfil = false;
async function ikutiProfil(p, tombol) {
  if (sedangIkutiProfil) return;
  const semula = p.diikuti;
  const setel = (ikut, animasi) => {
    p.jumlah_pengikut = Math.max(0, p.jumlah_pengikut + (ikut === p.diikuti ? 0 : ikut ? 1 : -1));
    p.diikuti = ikut;
    setelTombolIkuti(tombol, ikut, animasi);
    document.querySelector('#profileTicketStat strong').textContent = p.jumlah_pengikut.toLocaleString('id-ID');
  };
  setel(!semula, true);
  sedangIkutiProfil = true;
  try {
    await (semula ? hapus : kirim)(`/pengguna/${p.id}/ikuti`);
  } catch (error) {
    setel(semula, false);
    toast(error.message);
  } finally {
    sedangIkutiProfil = false;
  }
}

let permintaanProfil = 0;   // hanya jawaban permintaan terakhir yang dipakai

export async function renderProfile() {
  const permintaan = ++permintaanProfil;
  const own = !viewedUsername;
  const root = document.querySelector('[data-view-panel="profile"]');
  if (!root) return;
  if (own && !sesi.pengguna) {
    profileData = null;
    isiTab.clear(); isiTabAkun = null;
    root.querySelector('.profile-overview').hidden = true;
    root.querySelector('.profile-tabs').hidden = true;
    document.getElementById('profileContent').innerHTML = '';
    document.getElementById('profileContent').append(profileEmpty('person', 'Kamu belum masuk', 'Masuk atau buat akun untuk memposting, mendaftar acara, dan menyimpan postingan.'));
    const cta = createElement('div', 'form-actions profile-guest', '<button class="button-secondary" type="button" data-auth-open="daftar">Daftar</button><button class="button-primary" type="button" data-auth-open="masuk">Masuk</button>');
    document.getElementById('profileContent').append(cta);
    // Tamu di HP tetap bisa ganti tema (tombol tema hanya ada di menu kiri desktop).
    const tema = createElement('p', 'profile-guest-tema', '<button class="profile-link" type="button" data-tema-label></button>');
    tema.querySelector('button').onclick = toggleTheme;
    document.getElementById('profileContent').append(tema);
    syncThemeIcons();
    document.getElementById('profileExtras').innerHTML = '';
    root.querySelector('.profile-footer-action').hidden = true;
    return;
  }
  root.querySelector('.profile-overview').hidden = false;
  root.querySelector('.profile-tabs').hidden = false;

  const username = viewedUsername || sesi.pengguna.username;
  let p;
  try {
    p = (await api('/pengguna/' + encodeURIComponent(username))).pengguna;
  } catch (error) {
    if (permintaan !== permintaanProfil) return;
    toast(error.message);
    return window.EventArt.navigate('home');
  }
  if (permintaan !== permintaanProfil) return;   // sudah membuka profil lain
  profileData = p;

  document.getElementById('profileName').textContent = p.nama;
  document.getElementById('profileHandle').textContent = '@' + p.username;
  document.getElementById('profileBio').textContent = p.bio || '';
  const avatar = document.getElementById('profileAvatar');
  avatar.className = `avatar ${avatarClass(p.id)} profile-avatar`;
  isiAvatar(avatar, p);
  // Klik foto profil: tampilkan besar (bisa dizoom).
  avatar.onclick = p.foto ? () => openLightbox(p.foto, 'Foto profil ' + p.nama, 'is-avatar') : null;
  if (p.foto) { avatar.setAttribute('role', 'button'); avatar.tabIndex = 0; avatar.setAttribute('aria-label', 'Lihat foto profil'); }
  else ['role', 'tabindex', 'aria-label'].forEach(nama => avatar.removeAttribute(nama));
  avatar.onkeydown = p.foto ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); avatar.click(); } } : null;
  // Sampul mengikuti warna dominan foto profil.
  warnaiSampul(root.querySelector('.profile-cover'), p.foto);
  root.querySelector('.profile-member').innerHTML = escapeHtml(ROLE_LABEL[p.peran]) + lencana(p.peran);
  root.querySelector('.profile-page-head h1').textContent = own ? 'Profil' : p.nama;
  root.querySelector('.profile-page-head p').textContent = own ? 'Ruang personalmu di EventArt' : '@' + p.username;

  const actions = document.getElementById('profileActions');
  actions.innerHTML = actionsHtml(p, own);
  actions.onclick = onProfileAction;
  const tombolIkuti = actions.querySelector('[data-pa="follow"]');
  if (tombolIkuti) setelTombolIkuti(tombolIkuti, !!p.diikuti);

  document.getElementById('profilePostCount').textContent = p.jumlah_postingan.toLocaleString('id-ID');
  document.getElementById('profileFollowingCount').textContent = p.jumlah_mengikuti.toLocaleString('id-ID');
  // Klik "Mengikuti": daftar akun yang diikuti. Kalau ada yang di-ikuti/berhenti diikuti, angka profil dimuat ulang.
  document.getElementById('profileFollowingStat').onclick = () =>
    bukaDaftarMengikuti(p, berubah => { if (berubah && profileData?.id === p.id) renderProfile(); });
  const second = document.getElementById('profileTicketStat');
  second.querySelector('strong').textContent = (own ? p.jumlah_pendaftaran : p.jumlah_pengikut).toLocaleString('id-ID');
  second.querySelector('span').textContent = own ? 'Pendaftaran' : 'Pengikut';
  second.disabled = !own;

  root.querySelector('[data-profile-tab="saved"]').hidden = !own;
  if (!own && activeProfileTab === 'saved') activeProfileTab = 'posts';
  document.querySelectorAll('[data-profile-tab]').forEach(button => {
    const selected = button.dataset.profileTab === activeProfileTab;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-selected', String(selected));
  });

  const footer = root.querySelector('.profile-footer-action');
  footer.hidden = !own;
  if (own) await renderOwnExtras(footer, () => permintaan === permintaanProfil);
  else document.getElementById('profileExtras').innerHTML = '';
  if (permintaan === permintaanProfil) renderProfileContent();
}

async function renderOwnExtras(footer, masihBerlaku) {
  const box = document.getElementById('profileExtras');
  box.innerHTML = '';
  const links = [];
  if (sesi.pengguna.peran === 'pengguna') links.push('<button class="profile-link" type="button" data-own="verify">Ajukan verifikasi penyelenggara</button>');
  links.push('<button class="profile-link" type="button" data-own="password">Ganti kata sandi</button>');
  // Di HP tombol tema ada di sini (desktop memakai tombol di menu kiri).
  if (matchMedia('(max-width: 680px)').matches) links.push('<button class="profile-link" type="button" data-own="theme" data-tema-label></button>');
  links.push('<button class="profile-link" type="button" data-own="logout">Keluar</button>');
  footer.innerHTML = links.join(' · ');
  footer.onclick = event => {
    const action = event.target.closest('[data-own]')?.dataset.own;
    if (action === 'verify') window.EventArt.openVerification();
    if (action === 'password') openGantiSandi(false);
    if (action === 'theme') toggleTheme();
    if (action === 'logout') logout();
  };
  syncThemeIcons();

  let akun = [];
  try { akun = (await api('/saya/blokir')).akun; } catch { /* abaikan */ }
  if (!akun.length || !masihBerlaku()) return;
  const section = createElement('section', 'profile-account-section', '<h3>Akun yang diblokir</h3><p class="muted">Postingan dan komentar akun ini tidak ditampilkan untukmu.</p>');
  akun.forEach(item => {
    const button = createElement('button', 'row-btn', `Buka blokir ${escapeHtml(item.nama)} (@${escapeHtml(item.username)})`);
    button.type = 'button';
    button.addEventListener('click', async () => {
      try {
        await hapus(`/pengguna/${item.id}/blokir`);
        toast('Blokir akun dibatalkan');
        window.EventArt.refresh();
      } catch (error) { toast(error.message); }
    });
    section.append(button);
  });
  box.append(section);
}

/* ---------- Edit profil ---------- */
/** Foto yang dipilih tapi belum disimpan: { data } = foto baru, 'hapus' = kembali ke inisial, null = tidak berubah. */
let fotoDraft = null;
const fotoPratinjau = () => (fotoDraft === 'hapus' ? null : fotoDraft?.data || sesi.pengguna?.foto || null);

const POLA_USERNAME = /^[A-Za-z0-9._]{3,24}$/;
const HINT_USERNAME = '3–24 karakter: huruf, angka, titik, atau garis bawah';
const nilaiForm = () => ({
  nama: document.getElementById('editProfileName').value.trim(),
  username: document.getElementById('editProfileHandle').value.trim().replace(/^@/, '').toLowerCase(),
  bio: document.getElementById('editProfileBio').value.trim()
});

/** Pratinjau kartu profil, penghitung karakter, dan validasi langsung. */
function syncProfileEditor() {
  const p = sesi.pengguna;
  if (!p) return;
  const v = nilaiForm();
  const foto = fotoPratinjau();
  isiAvatar(document.getElementById('pePreviewAvatar'), { id: p.id, nama: v.nama || p.nama, foto });
  warnaiSampul(document.querySelector('#profileEditForm .pe-cover'), foto);
  document.getElementById('editProfilePhotoRemove').hidden = !foto;
  document.getElementById('editProfilePhotoLabel').textContent = foto ? 'Ganti foto' : 'Pilih foto';
  document.getElementById('pePreviewName').textContent = v.nama || 'Nama';
  document.getElementById('pePreviewHandle').textContent = '@' + (v.username || 'username');
  const bio = document.getElementById('pePreviewBio');
  bio.textContent = v.bio || 'Belum ada bio';
  bio.classList.toggle('is-empty', !v.bio);

  document.querySelectorAll('#profileEditForm [data-count-for]').forEach(node => {
    const input = document.getElementById(node.dataset.countFor);
    node.textContent = `${input.value.length}/${input.maxLength}`;
  });

  const handleOk = POLA_USERNAME.test(v.username);
  const handleField = document.getElementById('editProfileHandle').closest('.pe-field');
  const hint = document.getElementById('editProfileHandleHint');
  handleField.classList.toggle('is-invalid', !!v.username && !handleOk);
  hint.classList.toggle('is-invalid', !!v.username && !handleOk);
  hint.textContent = v.username && !handleOk
    ? HINT_USERNAME
    : v.username !== p.username && handleOk
      ? `Tautan profilmu akan berubah menjadi #/u/${v.username}`
      : HINT_USERNAME;
  document.getElementById('editProfileName').closest('.pe-field').classList.toggle('is-invalid', !v.nama);

  const berubah = v.nama !== p.nama || v.username !== p.username || v.bio !== (p.bio || '') || fotoDraft !== null;
  document.querySelector('#profileEditForm .sheet-save').disabled = !berubah || !v.nama || !handleOk;
}

export function initialiseProfileEditor() {
  const form = document.getElementById('profileEditForm');
  if (!form) return;
  form.addEventListener('input', event => { if (event.target.id !== 'editProfilePhoto') syncProfileEditor(); });
  document.getElementById('editProfilePhoto')?.addEventListener('change', async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('Pilih file gambar');
    try {
      const data = await aturFoto(file);
      if (!data) return;                     // dibatalkan
      fotoDraft = { data };
    } catch (error) { return toast(error.message); }
    syncProfileEditor();
  });
  document.getElementById('editProfilePhotoRemove')?.addEventListener('click', () => {
    fotoDraft = sesi.pengguna?.foto ? 'hapus' : null;
    syncProfileEditor();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    saveProfileFromForm();
  });
}

function openProfileEdit() {
  const p = sesi.pengguna;
  if (!p) return;
  document.getElementById('editProfileName').value = p.nama;
  document.getElementById('editProfileHandle').value = p.username;
  document.getElementById('editProfileBio').value = p.bio || '';
  fotoDraft = null;
  syncProfileEditor();
  openModal('profileEditModal');
  setTimeout(() => document.getElementById('editProfileName').focus(), 0);
}

async function saveProfileFromForm() {
  const { nama, username, bio } = nilaiForm();
  const tombol = document.querySelector('#profileEditForm .sheet-save');
  if (tombol.disabled) return;
  tombol.disabled = true;
  tombol.textContent = 'Menyimpan…';
  const body = { nama, username, bio };
  if (fotoDraft === 'hapus') body.hapus_foto = true;
  else if (fotoDraft) body.foto = fotoDraft.data;
  let hasil;
  try {
    hasil = await ubah('/profil', body);
  } catch (error) {
    tombol.textContent = 'Simpan';
    syncProfileEditor();
    return toast(error.message);
  }
  tombol.textContent = 'Simpan';
  Object.assign(sesi.pengguna, { nama, username, bio, foto: hasil.foto ?? null });
  fotoDraft = null;
  closeModal('profileEditModal');
  syncAccountChrome();
  toast('Profil diperbarui');
  window.EventArt.refresh();
}

async function shareProfile() {
  const username = profileData?.username || sesi.pengguna?.username;
  if (!username) return;
  const url = location.origin + location.pathname + '#/u/' + username;
  try {
    if (navigator.share) await navigator.share({ url });
    else { await navigator.clipboard.writeText(url); toast('Tautan profil disalin'); }
  } catch {
    /* dibatalkan */
  }
}

export { adalahSaya };

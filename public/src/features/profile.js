/** Profil sendiri (#/profile) dan profil akun lain (#/u/username). */
import { api, ubah, kirim, hapus } from '../core/api.js';
import { sesi, ROLE_LABEL, profileInitials, avatarClass, adalahSaya } from '../core/store.js';
import { escapeHtml, icon, lencana, createElement, openModal, closeModal, toast, confirmDialog } from '../core/dom.js';
import { postCard, decoratePost, rememberPosts, openPost } from './feed.js';
import { requireLogin, logout, openGantiSandi } from './auth.js';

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
  document.querySelectorAll('[data-user-initials]').forEach(node => {
    node.textContent = p ? profileInitials(p.nama) : '?';
    node.className = node.className.replace(/\ba[1-6]\b/, avatarClass(p?.id));
  });
}

function profileEmpty(iconName, title, description) {
  return createElement('div', 'profile-empty', `<span class="profile-empty-icon">${icon(iconName, 'material-icon')}</span><h3>${escapeHtml(title)}</h3><p>${escapeHtml(description)}</p>`);
}

function appendPosts(container, posts, className) {
  rememberPosts(posts);
  const list = createElement('div', className);
  list.innerHTML = posts.map(postCard).join('');
  list.querySelectorAll('.post').forEach(decoratePost);
  container.append(list);
}

async function renderProfileContent() {
  const content = document.getElementById('profileContent');
  if (!content || !profileData) return;
  const username = profileData.username;
  const own = !viewedUsername;
  const tab = activeProfileTab;
  let posts;
  try {
    posts = tab === 'saved'
      ? (await api('/saya/simpanan')).postingan
      : (await api(`/pengguna/${encodeURIComponent(username)}/postingan?tab=${tab}`)).postingan;
  } catch (error) {
    return toast(error.message);
  }
  if (tab !== activeProfileTab || username !== profileData?.username) return;
  content.innerHTML = '';

  if (tab === 'posts') {
    if (!posts.length) {
      content.append(profileEmpty('grid', 'Belum ada postingan', own ? 'Bagikan cerita, karya, atau pengalamanmu dari kegiatan komunitas.' : 'Akun ini belum membagikan apa pun.'));
      return;
    }
    appendPosts(content, posts, 'profile-post-list');
    return;
  }

  if (tab === 'media') {
    if (!posts.length) {
      content.append(profileEmpty('photo', 'Belum ada media', 'Foto yang disertakan dalam postingan akan muncul di sini.'));
      return;
    }
    const grid = createElement('div', 'profile-media-grid');
    posts.forEach(post => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'profile-media-item';
      button.setAttribute('aria-label', 'Buka postingan: ' + String(post.isi || '').slice(0, 70));
      const image = document.createElement('img');
      image.src = post.gambar;
      image.alt = 'Media postingan';
      image.loading = 'lazy';
      const label = document.createElement('span');
      label.textContent = 'Buka postingan';
      button.append(image, label);
      button.addEventListener('click', () => openPost(post.id));
      grid.append(button);
    });
    content.append(grid);
    return;
  }

  if (!posts.length) {
    content.append(profileEmpty('bookmark', 'Belum ada yang disimpan', 'Simpan postingan atau acara untuk menemukannya lagi dengan mudah.'));
    return;
  }
  appendPosts(content, posts, 'profile-saved-list');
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
  return `<button class="profile-action${p.diikuti ? '' : ' profile-action-primary'}" type="button" data-pa="follow">${p.diikuti ? 'Mengikuti' : 'Ikuti'}</button><button class="profile-action" type="button" data-pa="share" aria-label="Bagikan profil">${icon('share')}<span>Bagikan</span></button><button class="profile-action" type="button" data-pa="block" aria-label="Blokir akun">${icon('block')}</button>`;
}

async function onProfileAction(event) {
  const button = event.target.closest('[data-pa]');
  if (!button || !profileData) return;
  const p = profileData;
  const action = button.dataset.pa;
  if (action === 'edit') return openProfileEdit();
  if (action === 'share') return shareProfile();
  if (!requireLogin()) return;
  try {
    if (action === 'follow') await (p.diikuti ? hapus : kirim)(`/pengguna/${p.id}/ikuti`);
    if (action === 'unblock') await hapus(`/pengguna/${p.id}/blokir`);
    if (action === 'block') {
      const ok = await confirmDialog({ title: 'Blokir akun', message: `Blokir @${p.username}? Postingan dan komentarnya tidak akan tampil untukmu.`, confirmLabel: 'Blokir', danger: true });
      if (!ok) return;
      await kirim(`/pengguna/${p.id}/blokir`);
    }
  } catch (error) {
    return toast(error.message);
  }
  renderProfile();
}

export async function renderProfile() {
  const own = !viewedUsername;
  const root = document.querySelector('[data-view-panel="profile"]');
  if (!root) return;
  if (own && !sesi.pengguna) {
    profileData = null;
    root.querySelector('.profile-overview').hidden = true;
    root.querySelector('.profile-tabs').hidden = true;
    document.getElementById('profileContent').innerHTML = '';
    document.getElementById('profileContent').append(profileEmpty('person', 'Kamu belum masuk', 'Masuk atau buat akun untuk memposting, mendaftar acara, dan menyimpan postingan.'));
    const cta = createElement('div', 'form-actions profile-guest', '<button class="button-secondary" type="button" data-auth-open="daftar">Daftar</button><button class="button-primary" type="button" data-auth-open="masuk">Masuk</button>');
    document.getElementById('profileContent').append(cta);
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
    toast(error.message);
    return window.EventArt.navigate('home');
  }
  profileData = p;

  document.getElementById('profileName').textContent = p.nama;
  document.getElementById('profileHandle').textContent = '@' + p.username;
  document.getElementById('profileBio').textContent = p.bio || '';
  const avatar = document.getElementById('profileAvatar');
  avatar.textContent = profileInitials(p.nama);
  avatar.className = `avatar ${avatarClass(p.id)} profile-avatar`;
  root.querySelector('.profile-member').innerHTML = escapeHtml(ROLE_LABEL[p.peran]) + lencana(p.peran);
  root.querySelector('.profile-page-head h1').textContent = own ? 'Profil' : p.nama;
  root.querySelector('.profile-page-head p').textContent = own ? 'Ruang personalmu di EventArt' : '@' + p.username;

  const actions = document.getElementById('profileActions');
  actions.innerHTML = actionsHtml(p, own);
  actions.onclick = onProfileAction;

  document.getElementById('profilePostCount').textContent = p.jumlah_postingan.toLocaleString('id-ID');
  document.getElementById('profileFollowingCount').textContent = p.jumlah_mengikuti.toLocaleString('id-ID');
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
  if (own) await renderOwnExtras(footer);
  else document.getElementById('profileExtras').innerHTML = '';
  renderProfileContent();
}

async function renderOwnExtras(footer) {
  const box = document.getElementById('profileExtras');
  box.innerHTML = '';
  const links = [];
  if (sesi.pengguna.peran === 'pengguna') links.push('<button class="profile-link" type="button" data-own="verify">Ajukan verifikasi penyelenggara</button>');
  links.push('<button class="profile-link" type="button" data-own="password">Ganti kata sandi</button>');
  links.push('<button class="profile-link" type="button" data-own="logout">Keluar</button>');
  footer.innerHTML = links.join(' · ');
  footer.onclick = event => {
    const action = event.target.closest('[data-own]')?.dataset.own;
    if (action === 'verify') window.EventArt.openVerification();
    if (action === 'password') openGantiSandi(false);
    if (action === 'logout') logout();
  };

  let akun = [];
  try { akun = (await api('/saya/blokir')).akun; } catch { /* abaikan */ }
  if (!akun.length) return;
  const section = createElement('section', 'profile-account-section', '<h3>Akun yang diblokir</h3><p class="muted">Postingan dan komentar akun ini tidak ditampilkan untukmu.</p>');
  akun.forEach(item => {
    const button = createElement('button', 'row-btn', `Buka blokir ${escapeHtml(item.nama)} (@${escapeHtml(item.username)})`);
    button.type = 'button';
    button.addEventListener('click', async () => {
      try {
        await hapus(`/pengguna/${item.id}/blokir`);
        toast('Blokir akun dibatalkan');
        renderProfile();
      } catch (error) { toast(error.message); }
    });
    section.append(button);
  });
  box.append(section);
}

/* ---------- Edit profil ---------- */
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
  const avatar = document.getElementById('pePreviewAvatar');
  avatar.textContent = profileInitials(v.nama || p.nama);
  avatar.className = avatar.className.replace(/\ba[1-6]\b/, avatarClass(p.id));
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

  const berubah = v.nama !== p.nama || v.username !== p.username || v.bio !== (p.bio || '');
  document.querySelector('#profileEditForm .sheet-save').disabled = !berubah || !v.nama || !handleOk;
}

export function initialiseProfileEditor() {
  const form = document.getElementById('profileEditForm');
  if (!form) return;
  form.addEventListener('input', syncProfileEditor);
  form.addEventListener('submit', event => {
    event.preventDefault();
    saveProfileFromForm();
  });
}

export function openProfileEdit() {
  const p = sesi.pengguna;
  if (!p) return;
  document.getElementById('editProfileName').value = p.nama;
  document.getElementById('editProfileHandle').value = p.username;
  document.getElementById('editProfileBio').value = p.bio || '';
  syncProfileEditor();
  openModal('profileEditModal');
  setTimeout(() => document.getElementById('editProfileName').focus(), 0);
}

export async function saveProfileFromForm() {
  const { nama, username, bio } = nilaiForm();
  const tombol = document.querySelector('#profileEditForm .sheet-save');
  if (tombol.disabled) return;
  tombol.disabled = true;
  tombol.textContent = 'Menyimpan…';
  try {
    await ubah('/profil', { nama, username, bio });
  } catch (error) {
    tombol.textContent = 'Simpan';
    syncProfileEditor();
    return toast(error.message);
  }
  tombol.textContent = 'Simpan';
  Object.assign(sesi.pengguna, { nama, username, bio });
  closeModal('profileEditModal');
  syncAccountChrome();
  toast('Profil diperbarui');
  window.EventArt.refresh();
}

export async function shareProfile() {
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

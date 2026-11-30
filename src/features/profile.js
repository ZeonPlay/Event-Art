import { db, getCurrentUser, getCurrentHandle, persist, profileInitials } from '../core/store.js';
import { escapeHtml, icon, createElement, openModal, toast } from '../core/dom.js';
import { postCard, decoratePost, cardFor, openPost, updatePostsForProfileChange } from './feed.js';

let activeProfileTab = 'posts';

function syncProfileHeader() {
  const nameValue = getCurrentUser();
  const handleValue = getCurrentHandle();
  const initials = profileInitials(nameValue);
  document.querySelectorAll('[data-user-name]').forEach(node => { node.textContent = nameValue; });
  document.querySelectorAll('[data-user-handle]').forEach(node => { node.textContent = handleValue; });
  document.querySelectorAll('[data-user-initials]').forEach(node => { node.textContent = initials; });

  const name = document.getElementById('profileName');
  const handle = document.getElementById('profileHandle');
  const bio = document.getElementById('profileBio');
  const avatar = document.getElementById('profileAvatar');
  if (name) name.textContent = nameValue;
  if (handle) handle.textContent = handleValue;
  if (bio) bio.textContent = db.profile.bio || '';
  if (avatar) avatar.textContent = initials;
}

function profileEmpty(iconName, title, description) {
  return createElement('div', 'profile-empty', `<span class="profile-empty-icon"><svg class="material-icon"><use href="#mi-${iconName}"></use></svg></span><h3>${escapeHtml(title)}</h3><p>${escapeHtml(description)}</p>`);
}

function appendProfilePosts(container, posts, className) {
  const list = createElement('div', className);
  posts.forEach(post => {
    const holder = document.createElement('div');
    holder.innerHTML = postCard(post);
    const card = holder.firstElementChild;
    if (!card) return;
    list.append(card);
    decoratePost(card);
  });
  container.append(list);
}

export function renderProfileContent() {
  const content = document.getElementById('profileContent');
  if (!content) return;
  content.innerHTML = '';
  const ownPosts = db.posts.filter(post => !db.hiddenPosts[post.id]).sort((a, b) => (b.minutes || 0) - (a.minutes || 0));

  if (activeProfileTab === 'posts') {
    if (!ownPosts.length) {
      content.append(profileEmpty('grid', 'Belum ada postingan', 'Bagikan cerita, karya, atau pengalamanmu dari kegiatan komunitas.'));
      return;
    }
    appendProfilePosts(content, ownPosts, 'profile-post-list');
    return;
  }

  if (activeProfileTab === 'media') {
    const mediaPosts = ownPosts.filter(post => post.image);
    if (!mediaPosts.length) {
      content.append(profileEmpty('photo', 'Belum ada media', 'Foto atau gambar yang kamu sertakan dalam postingan akan muncul di sini.'));
      return;
    }
    const grid = createElement('div', 'profile-media-grid');
    mediaPosts.forEach(post => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'profile-media-item';
      button.setAttribute('aria-label', 'Buka postingan: ' + String(post.copy || '').slice(0, 70));
      const image = document.createElement('img');
      image.src = post.image;
      image.alt = post.alt || 'Media postingan';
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

  const savedIds = Object.keys(db.saved).filter(id => db.saved[id] && cardFor(id));
  if (!savedIds.length) {
    content.append(profileEmpty('bookmark', 'Belum ada yang disimpan', 'Simpan postingan atau acara untuk menemukannya lagi dengan mudah.'));
    return;
  }
  const saved = createElement('div', 'profile-saved-list');
  savedIds.forEach(id => {
    const holder = document.createElement('div');
    holder.innerHTML = cardFor(id);
    const card = holder.firstElementChild;
    if (!card) return;
    saved.append(card);
    if (card.classList.contains('post')) decoratePost(card);
  });
  content.append(saved);
}

export function setProfileTab(tab) {
  if (!['posts', 'media', 'saved'].includes(tab)) return;
  activeProfileTab = tab;
  document.querySelectorAll('[data-profile-tab]').forEach(button => {
    const selected = button.dataset.profileTab === tab;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-selected', String(selected));
  });
  renderProfileContent();
}

export function renderProfile() {
  syncProfileHeader();
  const postCount = document.getElementById('profilePostCount');
  const ticketCount = document.getElementById('profileTicketCount');
  const followingCount = document.getElementById('profileFollowingCount');
  if (postCount) postCount.textContent = db.posts.length.toLocaleString('id-ID');
  if (ticketCount) ticketCount.textContent = db.regs.length.toLocaleString('id-ID');
  if (followingCount) {
    followingCount.textContent = Object.keys(db.followed).filter(name => db.followed[name]).length.toLocaleString('id-ID');
  }

  renderProfileContent();
  const box = document.getElementById('profileExtras');
  if (!box) return;
  box.innerHTML = '';
  const blockedNames = Object.keys(db.blocked);
  if (!blockedNames.length) return;

  const section = createElement('section', 'profile-account-section', '<h3>Akun yang diblokir</h3><p class="muted">Akun ini tidak ditampilkan di berandamu.</p>');
  blockedNames.forEach(name => {
    const button = createElement('button', 'row-btn', `Buka blokir ${escapeHtml(name)}`);
    button.type = 'button';
    button.addEventListener('click', () => {
      delete db.blocked[name];
      persist();
      window.EventArt.refresh();
      toast('Blokir akun dibatalkan');
    });
    section.append(button);
  });
  box.append(section);
}

export function openProfileEdit() {
  document.getElementById('editProfileName').value = db.profile.name;
  document.getElementById('editProfileHandle').value = db.profile.handle;
  document.getElementById('editProfileBio').value = db.profile.bio || '';
  openModal('profileEditModal');
}

export function saveProfileFromForm() {
  const name = document.getElementById('editProfileName').value.trim();
  const handle = document.getElementById('editProfileHandle').value.trim().replace(/^@/, '').toLowerCase();
  const bio = document.getElementById('editProfileBio').value.trim();
  if (!name) return toast('Nama tidak boleh kosong');
  if (!/^[a-z0-9._]{3,24}$/.test(handle)) {
    return toast('Username harus 3–24 karakter: huruf, angka, titik, atau garis bawah');
  }

  const previousName = db.profile.name;
  const previousHandle = db.profile.handle;
  db.profile = { name, handle, bio };
  updatePostsForProfileChange(previousName, previousHandle, name, handle, profileInitials(name));
  persist();
  document.getElementById('profileEditForm').reset();
  document.getElementById('profileEditModal').classList.remove('open');
  window.EventArt.refresh();
  toast('Profil berhasil diperbarui');
}

export async function shareProfile() {
  const url = location.href.split('#')[0] + '#/profile';
  try {
    await navigator.clipboard.writeText(url);
    toast('Tautan profil disalin');
  } catch {
    toast('Browser tidak mengizinkan penyalinan tautan');
  }
}

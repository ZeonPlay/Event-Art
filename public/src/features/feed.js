/** Beranda, kartu postingan, detail postingan, komentar, suka, simpan, ikuti, blokir, laporan. */
import { api, kirim, hapus } from '../core/api.js';
import { sesi, adalahSaya, profileInitials, avatarClass } from '../core/store.js';
import { escapeHtml, icon, actionIcon, createElement, toast, askReason, confirmDialog } from '../core/dom.js';
import { relatif } from '../core/waktu.js';
import { inlineEventCard } from './events.js';
import { requireLogin } from './auth.js';

const TAB_API = { 'for-you': 'untukmu', latest: 'terbaru', following: 'mengikuti' };
let activeFeedTab = 'for-you';
let feedQuery = '';
let feedPage = 0;
let feedMore = false;
let feedRequest = 0;

let detailId = null;
let replyOpen = null;
let replyDraft = '';
let mainDraft = '';

/** Semua postingan yang sedang tampil, per id, supaya aksi bisa memperbarui kartunya. */
const postIndex = new Map();
export const rememberPosts = posts => posts.forEach(post => postIndex.set(post.id, post));

export function getActiveFeedTab() { return activeFeedTab; }

function moreMenu(post) {
  if (adalahSaya(post.penulis.id)) return '';
  const items = [
    `<button type="button" role="menuitem" onclick="window.EventArt.reportPost(this)">${icon('report')}Laporkan postingan</button>`,
    `<button type="button" role="menuitem" data-block>${icon('block')}Blokir akun</button>`
  ];
  return `<button class="more-btn" type="button" aria-label="Opsi postingan" aria-haspopup="menu" aria-expanded="false" onclick="window.EventArt.toggleReport(this)"><svg class="material-icon"><use href="#mi-more"></use></svg></button><div class="report-menu" role="menu">${items.join('')}</div>`;
}

export function postCard(post) {
  if (post.acara) return inlineEventCard(post, moreMenu(post));
  const author = post.penulis;
  const image = post.gambar
    ? `<div class="post-media" data-fallback="${escapeHtml(post.topik || 'Foto')}"><img src="${escapeHtml(post.gambar)}" alt="Foto dari ${escapeHtml(author.nama)}" loading="lazy" onload="window.EventArt.fitMedia(this)" onerror="this.parentElement.classList.add('is-empty');this.remove()"></div>`
    : '';
  const verification = author.terverifikasi ? `<span class="verified" title="Penyelenggara terverifikasi">${icon('check-circle')}</span>` : '';
  // Pecah per hashtag dulu, baru escape tiap bagian.
  const paragraph = String(post.isi ?? '')
    .split(/(#\w+)/g)
    .map((part, index) => index % 2 ? `<span class="tag">${escapeHtml(part)}</span>` : escapeHtml(part))
    .join('');
  const foot = post.topik ? `<div class="post-foot"><span class="topic-dot"></span><span>${escapeHtml(post.topik)}</span></div>` : '';
  return `<article class="post" data-post-id="${post.id}" data-author-id="${author.id}" data-search="${escapeHtml((post.isi + ' ' + author.nama + ' ' + author.username).toLowerCase())}">
    <div class="post-top"><a class="avatar ${avatarClass(author.id)}" href="#/u/${escapeHtml(author.username)}">${escapeHtml(profileInitials(author.nama))}</a><div class="post-user"><strong><a href="#/u/${escapeHtml(author.username)}">${escapeHtml(author.nama)}</a> ${verification}</strong><small>@${escapeHtml(author.username)} · ${relatif(post.dibuat_pada, true)}</small></div>${moreMenu(post)}</div>
    <div class="post-copy"><p>${paragraph}</p></div>${image}${foot}
  </article>`;
}

/* ---------- Aksi ---------- */

async function toggleFollow(post) {
  if (!requireLogin('Masuk dulu untuk mengikuti akun.')) return;
  const author = post.penulis.id;
  const following = post.mengikuti_penulis;
  try {
    await (following ? hapus : kirim)(`/pengguna/${author}/ikuti`);
  } catch (error) { return toast(error.message); }
  postIndex.forEach(item => { if (item.penulis.id === author) item.mengikuti_penulis = !following; });
  redecorateAll();
  toast(following ? 'Berhenti mengikuti' : 'Mengikuti ' + post.penulis.nama);
}

async function blockAccount(post) {
  closeMenus();
  if (!requireLogin()) return;
  const ok = await confirmDialog({
    title: 'Blokir akun', message: `Blokir @${post.penulis.username}? Postingan dan komentarnya tidak akan tampil untukmu.`, confirmLabel: 'Blokir', danger: true
  });
  if (!ok) return;
  try {
    await kirim(`/pengguna/${post.penulis.id}/blokir`);
  } catch (error) { return toast(error.message); }
  toast('Akun diblokir. Buka lagi lewat Profil.');
  if (detailId) window.EventArt.navigate('home');
  else window.EventArt.refresh();
}

async function toggleFlag(post, key) {
  if (!requireLogin()) return;
  const path = key === 'disukai' ? 'suka' : 'simpan';
  const on = post[key];
  try {
    await (on ? hapus : kirim)(`/postingan/${post.id}/${path}`);
  } catch (error) { return toast(error.message); }
  post[key] = !on;
  if (key === 'disukai') post.jumlah_suka += on ? -1 : 1;
  redecorateAll();
  if (key === 'disimpan') toast(on ? 'Dihapus dari simpanan' : 'Disimpan');
}

async function sharePost(id) {
  const url = location.origin + location.pathname + '#/post/' + id;
  try {
    if (navigator.share) await navigator.share({ url });
    else { await navigator.clipboard.writeText(url); toast('Tautan postingan disalin'); }
  } catch {
    /* dibatalkan pengguna */
  }
}

export function decoratePost(postElement) {
  if (!postElement) return;
  const post = postIndex.get(Number(postElement.dataset.postId));
  if (!post) return;
  postElement.querySelectorAll('.s-add').forEach(element => element.remove());
  const more = postElement.querySelector('.more-btn');

  if (!adalahSaya(post.penulis.id) && more) {
    const follow = createElement('button', 's-add s-follow', post.mengikuti_penulis ? 'Mengikuti' : 'Ikuti');
    follow.type = 'button';
    follow.addEventListener('click', () => toggleFollow(post));
    more.before(follow);
  }
  const block = postElement.querySelector('[data-block]');
  if (block) block.onclick = () => blockAccount(post);

  const bar = createElement('div', 's-add s-bar');
  const addAction = (name, label, accessibleName, active, callback) => {
    const button = createElement('button', active ? `on ${name}` : name, `${actionIcon(name)}<span>${label}</span>`);
    button.type = 'button';
    button.setAttribute('aria-label', accessibleName);
    button.dataset.act = name;
    button.addEventListener('click', callback);
    bar.append(button);
  };
  addAction('heart', post.jumlah_suka ? post.jumlah_suka.toLocaleString('id-ID') : '', 'Suka', post.disukai, () => toggleFlag(post, 'disukai'));
  addAction('chat', post.jumlah_komentar || '', 'Komentar', false, () => openPost(post.id));
  addAction('share', '', 'Bagikan', false, () => sharePost(post.id));
  addAction('mark', '', 'Simpan', post.disimpan, () => toggleFlag(post, 'disimpan'));
  postElement.append(bar);

  postElement.onclick = event => {
    if (!detailId && !event.target.closest('button,a,input,.report-menu,.post-media')) openPost(post.id);
  };
  const media = postElement.querySelector('.post-media');
  if (media && !post.acara) media.onclick = () => openPost(post.id);
}

function redecorateAll() {
  document.querySelectorAll('.post[data-post-id]').forEach(decoratePost);
}

/* ---------- Beranda ---------- */

export async function renderPosts({ append = false } = {}) {
  const feedRoot = document.getElementById('homePostPreview');
  if (!feedRoot) return;
  if (!append) feedPage = 0;
  const request = ++feedRequest;
  const empty = document.getElementById('feedEmpty');

  if (activeFeedTab === 'following' && !sesi.pengguna) {
    feedRoot.innerHTML = '';
    if (empty) { empty.hidden = false; empty.textContent = 'Masuk untuk melihat postingan dari akun yang kamu ikuti.'; }
    return;
  }
  let data;
  try {
    const params = new URLSearchParams({ tab: TAB_API[activeFeedTab], halaman: feedPage });
    if (feedQuery) params.set('q', feedQuery);
    data = await api('/postingan?' + params);
  } catch (error) {
    toast(error.message);
    return;
  }
  if (request !== feedRequest) return;   // ada permintaan yang lebih baru
  rememberPosts(data.postingan);
  feedMore = data.ada_lagi;

  const html = data.postingan.map(postCard).join('');
  if (append) feedRoot.querySelector('.feed-more')?.remove();
  if (append) feedRoot.insertAdjacentHTML('beforeend', html);
  else feedRoot.innerHTML = html;
  feedRoot.querySelectorAll('.post:not(:has(.s-bar))').forEach(decoratePost);
  if (feedMore) {
    const more = createElement('button', 'button-secondary feed-more', 'Muat lebih banyak');
    more.type = 'button';
    more.addEventListener('click', () => { feedPage += 1; renderPosts({ append: true }); });
    feedRoot.append(more);
  }
  if (empty) {
    empty.hidden = !!feedRoot.querySelector('.post');
    empty.textContent = feedQuery ? 'Tidak ada postingan yang cocok dengan pencarian ini.'
      : activeFeedTab === 'following' ? 'Belum ada postingan dari akun yang kamu ikuti.' : 'Belum ada postingan di sini.';
  }
}

export function setFeedTab(tab) {
  if (!TAB_API[tab]) return;
  activeFeedTab = tab;
  document.querySelectorAll('[data-feed-tab]').forEach(button => {
    const selected = button.dataset.feedTab === tab;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-selected', String(selected));
  });
  renderPosts();
}

let searchTimer;
export function setFeedQuery(query) {
  const value = String(query || '').trim();
  if (value === feedQuery) return;
  feedQuery = value;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => renderPosts(), 300);
}

/* ---------- Detail postingan ---------- */

function showPanel(name) {
  document.querySelectorAll('[data-view-panel]').forEach(panel => {
    panel.hidden = panel.dataset.viewPanel !== name;
  });
}

export function resetPostDetail() {
  detailId = null;
  replyOpen = null;
  replyDraft = '';
  mainDraft = '';
}

export function getDetailId() { return detailId; }

export function openPost(id, push = true) {
  id = Number(id);
  if (detailId !== id) {
    replyOpen = null;
    replyDraft = '';
    mainDraft = '';
  }
  detailId = id;
  showPanel('post');
  document.querySelectorAll('[data-nav]').forEach(item => item.classList.remove('active'));
  if (push && location.hash !== '#/post/' + id) history.pushState({}, '', '#/post/' + id);
  document.title = 'EventArt — Postingan';
  renderDetail();
  window.scrollTo(0, 0);
}

export async function renderDetail() {
  if (!detailId) return;
  const box = document.getElementById('detail');
  const id = detailId;
  let data;
  try {
    data = await api('/postingan/' + id);
  } catch (error) {
    toast(error.message);
    return window.EventArt.navigate('home');
  }
  if (id !== detailId) return;
  rememberPosts([data.postingan]);

  box.innerHTML = `<div class="d-head"><button type="button" id="dBack" aria-label="Kembali">←</button><b>Postingan</b></div>${postCard(data.postingan)}<form id="cForm"><input aria-label="Komentar" placeholder="${sesi.pengguna ? 'Tulis komentar' : 'Masuk untuk berkomentar'}" maxlength="300"><button class="button-primary" type="submit">Kirim</button></form><div id="cList"></div>`;
  decoratePost(box.querySelector('.post'));
  box.querySelector('#dBack').addEventListener('click', () => history.length > 1 ? history.back() : window.EventArt.navigate('home'));

  const form = box.querySelector('#cForm');
  const input = form.querySelector('input');
  input.value = mainDraft;
  input.addEventListener('input', () => { mainDraft = input.value; });

  const addComment = async (text, parentId) => {
    if (!requireLogin('Masuk dulu untuk berkomentar.')) return;
    try {
      await kirim(`/postingan/${id}/komentar`, { isi: text, induk_id: parentId });
    } catch (error) { return toast(error.message); }
    if (parentId) { replyOpen = null; replyDraft = ''; } else mainDraft = '';
    renderDetail();
  };
  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (text) addComment(text, null);
  });

  const allComments = data.komentar;
  const byId = new Map(allComments.map(comment => [comment.id, comment]));
  const children = {};
  allComments.forEach(comment => {
    (children[comment.induk_id && byId.has(comment.induk_id) ? comment.induk_id : ''] ||= []).push(comment);
  });
  const countReplies = cid => (children[cid] || []).reduce((sum, reply) => sum + 1 + countReplies(reply.id), 0);
  const closeReply = () => { replyOpen = null; replyDraft = ''; renderDetail(); };
  const maxDepth = 2;
  const list = box.querySelector('#cList');

  const commentRow = (comment, parent, stem, isOpen) => {
    const handle = comment.penulis.username;
    const replyCount = countReplies(comment.id);
    const row = createElement('div', 'c-row' + (isOpen ? ' is-target' : ''), `<div class="c-av"><a class="avatar small ${avatarClass(comment.penulis.id)}" href="#/u/${escapeHtml(handle)}">${escapeHtml(profileInitials(comment.penulis.nama))}</a>${stem ? '<i class="c-stem"></i>' : ''}</div><div class="c-body"><div class="c-head"><b>${escapeHtml(handle)}</b><span class="c-time">${relatif(comment.dibuat_pada)}</span></div><p>${parent ? `<span class="c-mention">@${escapeHtml(parent.penulis.username)}</span> ` : ''}${escapeHtml(comment.isi)}</p><div class="c-actions"><button type="button" class="c-like${comment.disukai ? ' on' : ''}" aria-label="Suka komentar">${actionIcon('heart')}<span>${comment.jumlah_suka ? comment.jumlah_suka.toLocaleString('id-ID') : ''}</span></button><button type="button" class="c-reply${isOpen ? ' on' : ''}" aria-label="Balas @${escapeHtml(handle)}">${actionIcon('chat')}<span>${replyCount || ''}</span></button></div></div>`);
    row.querySelector('.c-like').addEventListener('click', async () => {
      if (!requireLogin()) return;
      try {
        await (comment.disukai ? hapus : kirim)(`/komentar/${comment.id}/suka`);
        renderDetail();
      } catch (error) { toast(error.message); }
    });
    row.querySelector('.c-reply').addEventListener('click', () => {
      if (!requireLogin('Masuk dulu untuk membalas.')) return;
      replyOpen = replyOpen === comment.id ? null : comment.id;
      replyDraft = '';
      renderDetail().then(() => {
        const replyInput = document.querySelector('.c-field input');
        replyInput?.focus({ preventScroll: true });
        replyInput?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
    });
    return row;
  };

  const replyField = comment => {
    const handle = escapeHtml(comment.penulis.username);
    const node = createElement('div', 'c-node c-field-node', `<div class="c-field"><div class="c-field-row"><span class="c-mention">@${handle}</span><input aria-label="Balasan untuk @${handle}" placeholder="Tulis balasan" maxlength="300"><button type="button" class="button-primary">Kirim</button></div><button type="button" class="c-cancel">Batal</button></div>`);
    const replyInput = node.querySelector('input');
    const send = () => {
      const text = replyInput.value.trim();
      if (text) addComment(text, comment.id);
    };
    replyInput.value = replyDraft;
    replyInput.addEventListener('input', () => { replyDraft = replyInput.value; });
    replyInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); send(); }
      else if (event.key === 'Escape') closeReply();
    });
    node.querySelector('.button-primary').addEventListener('click', send);
    node.querySelector('.c-cancel').addEventListener('click', closeReply);
    return node;
  };

  const renderCommentNode = (comment, depth, host, parent) => {
    const isOpen = replyOpen === comment.id;
    const replies = children[comment.id] || [];
    const canNest = depth < maxDepth;
    const wrapper = createElement('div', 'c-node');
    host.append(wrapper);
    wrapper.append(commentRow(comment, parent, canNest && (isOpen || replies.length), isOpen));
    if (canNest) {
      if (!(isOpen || replies.length)) return;
      const nested = createElement('div', 'c-kids');
      wrapper.append(nested);
      if (isOpen) nested.append(replyField(comment));
      replies.forEach(reply => renderCommentNode(reply, depth + 1, nested, comment));
    } else {
      if (isOpen) host.append(replyField(comment));
      replies.forEach(reply => renderCommentNode(reply, depth, host, comment));
    }
  };

  const roots = children[''] || [];
  if (!roots.length) list.append(createElement('p', 'muted c-empty', 'Belum ada komentar.'));
  roots.forEach(comment => {
    const thread = createElement('div', 'c-thread');
    list.append(thread);
    renderCommentNode(comment, 0, thread, null);
  });
}

/* ---------- Menu dan laporan ---------- */

export function closeMenus() {
  document.querySelectorAll('.report-menu.show').forEach(menu => {
    menu.classList.remove('show');
    menu.previousElementSibling?.setAttribute('aria-expanded', 'false');
  });
}

export function toggleReport(button) {
  const menu = button.nextElementSibling;
  if (!menu) return;
  const wasOpen = menu.classList.contains('show');
  closeMenus();
  if (!wasOpen) {
    menu.classList.add('show');
    button.setAttribute('aria-expanded', 'true');
  }
}

export async function reportPost(button) {
  const post = button?.closest('.post');
  closeMenus();
  if (!post || !requireLogin('Masuk dulu untuk melaporkan.')) return;
  const reason = await askReason({ title: 'Laporkan postingan', confirmLabel: 'Laporkan' });
  if (!reason) return;
  try {
    await kirim(`/postingan/${post.dataset.postId}/laporan`, { alasan: reason });
    toast('Laporan terkirim untuk ditinjau admin');
  } catch (error) {
    toast(error.message);
  }
}

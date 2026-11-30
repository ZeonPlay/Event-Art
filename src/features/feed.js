import { samplePosts, seededComments, seededHandles, seededCommentMinutesAgo, baseLikes } from '../data/posts.js';
import { events } from '../data/events.js';
import { inlineEventCard, openEvent } from './events.js';
import { db, getCurrentUser, getCurrentHandle, persist, newId } from '../core/store.js';
import { escapeHtml, icon, actionIcon, createElement, toast, askReason } from '../core/dom.js';

let activeFeedTab = 'for-you';
let detailId = null;
let replyOpen = null;
let replyDraft = '';
let mainDraft = '';

export function getActiveFeedTab() { return activeFeedTab; }

function moreMenu() {
  return `<button class="more-btn" type="button" aria-label="Opsi postingan" aria-haspopup="menu" aria-expanded="false" onclick="window.EventArt.toggleReport(this)"><svg class="material-icon"><use href="#mi-more"></use></svg></button><div class="report-menu" role="menu"><button type="button" role="menuitem" onclick="window.EventArt.reportPost(this)">${icon('report')}Laporkan postingan</button></div>`;
}

export function postCard(post) {
  const fallbackTitle = ({
    nara: 'Pasar Minggu\nWarna langit', bima: 'Soundcheck\nSore ini', sasa: 'Kostum\nBuatan sendiri'
  })[post.id] || (post.topic || 'Foto komunitas');
  const image = post.image
    ? `<div class="post-media" data-fallback="${escapeHtml(fallbackTitle)}"><img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.alt || 'Foto postingan')}" loading="lazy" onload="window.EventArt.fitMedia(this)" onerror="this.parentElement.classList.add('is-empty');this.remove()"></div>`
    : '';
  const verification = post.verified ? `<span class="verified" title="Penyelenggara terverifikasi">${icon('check-circle')}</span>` : '';
  // Pecah per hashtag dulu, baru escape tiap bagian. Meng-escape lebih dulu lalu mencari #\w+
  // akan merusak entitas seperti &#39; ("#39" ikut terbaca sebagai hashtag).
  const paragraph = String(post.copy ?? '')
    .split(/(#\w+)/g)
    .map((part, index) => index % 2
      ? `<span class="tag">${escapeHtml(part)}</span>`
      : escapeHtml(part))
    .join('');
  return `<article class="post" data-post-id="${escapeHtml(post.id)}" data-search="${escapeHtml((post.search || post.copy).toLowerCase())}" data-time="${post.minutes || 0}">
    <div class="post-top"><span class="avatar ${escapeHtml(post.avatar || 'a4')}">${escapeHtml(post.initials || 'AS')}</span><div class="post-user"><strong>${escapeHtml(post.name || getCurrentUser())} ${verification}</strong><small>${escapeHtml(post.handle || getCurrentHandle())} · ${escapeHtml(post.time || 'baru saja')}</small></div>${moreMenu()}</div>
    <div class="post-copy"><p>${paragraph}</p></div>${image}<div class="post-foot"><span class="topic-dot"></span><span>${escapeHtml(post.topic || 'Komunitas')}</span></div>
  </article>`;
}

function postAuthor(postElement) {
  const name = postElement.querySelector('.post-user strong')?.childNodes[0]?.textContent || '';
  return name.trim();
}

function commentList(postId) {
  return [...(seededComments[postId] || []), ...(db.comments[postId] || [])];
}

function commentTime(comment) {
  const timestamp = comment.ts || (/^u\d+$/.test(comment.id) ? Number(comment.id.slice(1)) : 0);
  const minutes = timestamp
    ? Math.max(0, Math.floor((Date.now() - timestamp) / 60000))
    : (seededCommentMinutesAgo[comment.id] || 0);
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return minutes + ' mnt';
  if (minutes < 1440) return Math.floor(minutes / 60) + ' jam';
  return Math.floor(minutes / 1440) + ' hari';
}

function commentHandle(name) {
  if (name === getCurrentUser()) return db.profile.handle;
  return seededHandles[name] || name.toLowerCase().replace(/[^a-z0-9._]+/g, '');
}

function toggleFollow(name) {
  if (db.followed[name]) delete db.followed[name];
  else db.followed[name] = 1;
  persist();
  window.EventArt.refresh();
}

function blockAccount(name) {
  closeMenus();
  db.blocked[name] = 1;
  persist();
  if (detailId) window.EventArt.navigate('home');
  window.EventArt.refresh();
  toast('Akun diblokir. Buka lagi lewat Profil.');
}

function toggleSavedState(key, id) {
  if (db[key][id]) delete db[key][id];
  else db[key][id] = 1;
  persist();
  window.EventArt.refresh();
}

async function sharePost(id) {
  try {
    await navigator.clipboard.writeText(location.href.split('#')[0] + '#/post/' + id);
    toast('Tautan postingan disalin');
  } catch {
    toast('Browser menolak menyalin tautan');
  }
}

export function decoratePost(postElement) {
  if (!postElement) return;
  const id = postElement.dataset.postId;
  const name = postAuthor(postElement);
  const more = postElement.querySelector('.more-btn');
  postElement.querySelectorAll('.s-add').forEach(element => element.remove());

  if (name !== getCurrentUser() && more) {
    const follow = createElement('button', 's-add s-follow', db.followed[name] ? 'Mengikuti' : 'Ikuti');
    follow.type = 'button';
    follow.addEventListener('click', () => toggleFollow(name));
    more.before(follow);

    const block = createElement('button', 's-add', `${icon('block')}Blokir akun`);
    block.type = 'button';
    block.addEventListener('click', () => blockAccount(name));
    postElement.querySelector('.report-menu')?.append(block);
  }

  if (id === 'sasa') {
    const eventTag = createElement('button', 's-add s-tag', 'Di acara: Otaku Parade Fest');
    eventTag.type = 'button';
    eventTag.addEventListener('click', () => openEvent('otaku'));
    postElement.querySelector('.post-copy')?.append(eventTag);
  }

  const bar = createElement('div', 's-add s-bar');
  const addAction = (name, label, accessibleName, active, callback) => {
    const button = createElement('button', active ? `on ${name}` : name, `${actionIcon(name)}<span>${label}</span>`);
    button.type = 'button';
    button.setAttribute('aria-label', accessibleName);
    button.dataset.act = name;
    button.addEventListener('click', callback);
    bar.append(button);
  };

  addAction('heart', ((baseLikes[id] || 0) + (db.liked[id] ? 1 : 0)).toLocaleString('id-ID'), 'Suka', !!db.liked[id], () => toggleSavedState('liked', id));
  addAction('chat', commentList(id).length, 'Komentar', false, () => openPost(id));
  addAction('share', '', 'Bagikan', false, () => sharePost(id));
  addAction('mark', '', 'Simpan', !!db.saved[id], () => toggleSavedState('saved', id));
  postElement.append(bar);

  postElement.onclick = event => {
    if (!detailId && !event.target.closest('button,a,input,.report-menu,.post-media')) openPost(id);
  };
  const media = postElement.querySelector('.post-media');
  if (media && !id.startsWith('event-')) media.onclick = () => openPost(id);
}

export function renderPosts() {
  const feedRoot = document.getElementById('homePostPreview');
  if (!feedRoot) return;
  const age = ts => Math.max(0, (Date.now() - ts) / 60000);
  const items = samplePosts.map(post => ({
    id: post.id,
    // Postingan buatan pengguna: umur dihitung dari timestamp di id-nya.
    minutes: /^user-\d+$/.test(post.id) ? age(Number(post.id.slice(5))) : (post.minutes || 0),
    html: () => postCard(post)
  }));
  items.splice(1, 0, { id: 'event-otaku', minutes: items[0]?.minutes || 0, html: () => inlineEventCard('otaku') });
  // Acara buatan Penyelenggara masuk beranda, terbaru di atas.
  const own = db.myEvents.filter(mine => !mine.deleted).reverse().map(mine => ({
    id: 'event-' + mine.id, minutes: age(mine.createdAt), html: () => inlineEventCard(mine.id)
  }));
  const feed = [...own, ...items];
  if (activeFeedTab === 'latest') feed.sort((a, b) => a.minutes - b.minutes);
  feedRoot.innerHTML = feed.filter(item => !db.hiddenPosts[item.id]).map(item => item.html()).join('');
  feedRoot.querySelectorAll('.post').forEach(decoratePost);
}

export function setFeedTab(tab) {
  if (!['for-you', 'latest', 'following'].includes(tab)) return;
  activeFeedTab = tab;
  document.querySelectorAll('[data-feed-tab]').forEach(button => {
    const selected = button.dataset.feedTab === tab;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-selected', String(selected));
  });
  renderPosts();
  window.EventArt.applySearch();
}

export function cardFor(id) {
  if (db.hiddenPosts[id]) return null;
  if (id.startsWith('event-')) return events[id.slice(6)] && !events[id.slice(6)].deleted ? inlineEventCard(id.slice(6)) : null;
  const post = samplePosts.find(item => item.id === id);
  return post ? postCard(post) : null;
}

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
  if (!cardFor(id)) {
    window.EventArt.navigate('home');
    return;
  }
  if (detailId !== id) {
    replyOpen = null;
    replyDraft = '';
    mainDraft = '';
  }
  detailId = id;
  showPanel('post');
  if (push && location.hash !== '#/post/' + id) history.pushState({}, '', '#/post/' + id);
  renderDetail();
  window.scrollTo(0, 0);
}

export function renderDetail() {
  if (!detailId) return;
  const box = document.getElementById('detail');
  const html = cardFor(detailId);
  if (!box || !html) return window.EventArt.navigate('home');

  box.innerHTML = `<div class="d-head"><button type="button" id="dBack" aria-label="Kembali">←</button><b>Postingan</b></div>${html}<form id="cForm"><input aria-label="Komentar" placeholder="Tulis komentar" maxlength="300"><button class="button-primary" type="submit">Kirim</button></form><div id="cList"></div>`;
  decoratePost(box.querySelector('.post'));
  box.querySelector('#dBack').addEventListener('click', () => window.EventArt.navigate('home'));

  const form = box.querySelector('#cForm');
  const input = form.querySelector('input');
  input.value = mainDraft;
  input.addEventListener('input', () => { mainDraft = input.value; });

  const addComment = (text, parentId) => {
    const now = Date.now();
    (db.comments[detailId] ||= []).push({ id: 'u' + now, ts: now, who: getCurrentUser(), to: parentId, text, likes: 0 });
    if (parentId) { replyOpen = null; replyDraft = ''; }
    else mainDraft = '';
    persist();
    window.EventArt.refresh();
  };
  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (text) addComment(text, null);
  });

  const allComments = commentList(detailId);
  const list = box.querySelector('#cList');
  const ids = new Set(allComments.map(comment => comment.id));
  const children = {};
  const maxDepth = 2;
  allComments.forEach(comment => {
    if (db.blocked[comment.who]) return;
    (children[comment.to && ids.has(comment.to) ? comment.to : ''] ||= []).push(comment);
  });
  Object.keys(children).forEach(key => {
    children[key] = [...children[key].filter(item => item.ts).sort((a, b) => b.ts - a.ts), ...children[key].filter(item => !item.ts)];
  });
  const countReplies = id => (children[id] || []).reduce((sum, reply) => sum + 1 + countReplies(reply.id), 0);
  const closeReply = () => { replyOpen = null; replyDraft = ''; renderDetail(); };

  const commentRow = (comment, parent, stem, isOpen) => {
    const handle = commentHandle(comment.who);
    const likes = comment.likes + (db.commentLiked[comment.id] ? 1 : 0);
    const replyCount = countReplies(comment.id);
    const row = createElement('div', 'c-row' + (isOpen ? ' is-target' : ''), `<div class="c-av"><span class="avatar small">${escapeHtml(comment.who.split(' ').map(word => word[0]).slice(0, 2).join(''))}</span>${stem ? '<i class="c-stem"></i>' : ''}</div><div class="c-body"><div class="c-head"><b>${escapeHtml(handle)}</b><span class="c-time">${commentTime(comment)}</span></div><p>${parent ? `<span class="c-mention">@${escapeHtml(commentHandle(parent.who))}</span> ` : ''}${escapeHtml(comment.text)}</p><div class="c-actions"><button type="button" class="c-like${db.commentLiked[comment.id] ? ' on' : ''}" aria-label="Suka komentar">${actionIcon('heart')}<span>${likes ? likes.toLocaleString('id-ID') : ''}</span></button><button type="button" class="c-reply${isOpen ? ' on' : ''}" aria-label="Balas @${escapeHtml(handle)}">${actionIcon('chat')}<span>${replyCount || ''}</span></button></div></div>`);
    row.querySelector('.c-like').addEventListener('click', () => {
      if (db.commentLiked[comment.id]) delete db.commentLiked[comment.id];
      else db.commentLiked[comment.id] = 1;
      persist();
      window.EventArt.refresh();
    });
    row.querySelector('.c-reply').addEventListener('click', () => {
      replyOpen = replyOpen === comment.id ? null : comment.id;
      replyDraft = '';
      renderDetail();
      const replyInput = document.querySelector('.c-field input');
      if (replyInput) {
        replyInput.focus({ preventScroll: true });
        replyInput.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    });
    return row;
  };

  const replyField = comment => {
    const handle = escapeHtml(commentHandle(comment.who));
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

export function addUserPost(post) {
  samplePosts.unshift(post);
  db.posts.unshift({ ...post });
  persist();
  window.EventArt.refresh();
}

export function updatePostsForProfileChange(previousName, previousHandle, newName, newHandle, initials) {
  const previousHandleAt = '@' + previousHandle;
  for (const post of [...samplePosts, ...db.posts]) {
    if (post.name === previousName || post.handle === previousHandleAt) {
      post.name = newName;
      post.handle = '@' + newHandle;
      post.initials = initials;
    }
  }
  Object.values(db.comments).flat().forEach(comment => {
    if (comment.who === previousName) comment.who = newName;
  });
}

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
  if (!post) return;
  const postId = post.dataset.postId;
  const author = postAuthor(post);
  const excerpt = (post.querySelector('.post-copy')?.textContent || '').trim().slice(0, 140);
  const reason = await askReason({ title: 'Laporkan postingan', confirmLabel: 'Laporkan' });
  if (!reason) return;
  db.reports.push({ id: newId('rp'), postId, author, excerpt, reason, status: 'baru', ts: Date.now() });
  persist();
  toast('Laporan terkirim untuk ditinjau admin');
}

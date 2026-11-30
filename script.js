/* ============================================================
   EventArt V4 — script.js
   Bagian 1: data acara, feed, modal, pencarian, tema
   ============================================================ */

const events = {
  'ruang-tengah': { title: 'Ruang Tengah Festival', category: 'Musik dan budaya', filters: ['musik'], day: '12', month: 'DES', date: 'Sabtu, 12 Desember 2026', place: 'Taman Budaya Lampung, Bandar Lampung', image: 'https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=1100&q=85', description: 'Ruang temu untuk musik lokal, visual art, instalasi, dan komunitas kreatif. Pengunjung bebas datang dan menikmati area acara tanpa pendaftaran.', tags: ['Musik', 'Budaya'], types: [] },
  'otaku': { title: 'Otaku Parade Fest', category: 'Pop culture', filters: ['pop'], day: '20', month: 'DES', date: 'Minggu, 20 Desember 2026', place: 'PKOR Way Halim, Bandar Lampung', image: 'https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1100&q=85', images: ['https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1100&q=85', 'https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=1100&q=85'], description: 'Sehari penuh untuk cosplay, ilustrasi, pop culture, dan pertunjukan komunitas. Pengunjung bebas datang. Pendaftaran hanya dibutuhkan untuk mengikuti lomba atau menyewa stan.', tags: ['Cosplay', 'Stan', 'Pop culture'], types: [{ name: 'Lomba Cosplay Solo', price: 'Rp35.000', note: 'Perorangan · Kuota 40 peserta' }, { name: 'Daftar Stan Kreator', price: 'Rp100.000', note: 'Satu stan · Kuota 20 tenant' }] },
  'ruang-rupa': { title: 'Ruang Rupa: Zine Market', category: 'Seni dan pasar kreatif', filters: ['seni', 'pasar'], day: '27', month: 'DES', date: 'Minggu, 27 Desember 2026', place: 'Kedai Sore, Bandar Lampung', image: 'https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=1100&q=85', description: 'Pasar kecil untuk zine, print, ilustrasi, merchandise independen, dan obrolan santai. Pengunjung bebas datang; tidak perlu tiket masuk.', tags: ['Seni', 'Pasar kreatif'], types: [] },
  'sketch': { title: 'Sketch & Sip', category: 'Komunitas dan menggambar', filters: ['komunitas'], day: '03', month: 'JAN', date: 'Minggu, 3 Januari 2027', place: 'Taman Gajah, Bandar Lampung', image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1100&q=85', description: 'Sesi gambar santai di ruang terbuka. Bawa sketchbook sendiri, gambar apa pun yang menarik perhatian, lalu ngobrol dengan peserta lain. Bebas datang tanpa registrasi.', tags: ['Komunitas', 'Menggambar'], types: [] }
};
const samplePosts = [
  { id: 'nara', initials: 'NK', avatar: 'a2', name: 'Nara Kinasih', handle: '@naragaris', time: '24 menit lalu', search: 'nara sketchbook art drawing illustration gambar karya seni', copy: 'Nyoba gambar suasana pasar minggu pakai palet yang lebih berani. Ternyata yang bikin lama justru memilih warna langitnya.', image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1200&q=85', alt: 'Karya ilustrasi dan alat gambar di meja', topic: 'Ruang kreatif', minutes: 24, verified: true },
  { id: 'bima', initials: 'BK', avatar: 'a3', name: 'Bima Kolektif', handle: '@bimakolektif', time: '2 jam lalu', search: 'bima kolektif musik band latihan gig lokal musik', copy: 'Soundcheck sore ini. Lineup kecil, volume nggak kecil. Ketemu di venue nanti. #MusikLokal', image: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1200&q=85', alt: 'Musisi tampil di panggung', topic: 'Musik', minutes: 120, verified: true },
  { id: 'sasa', initials: 'SA', avatar: 'a5', name: 'Sasa Anindya', handle: '@sasa.png', time: 'Kemarin', search: 'sasa cosplay kostum pop culture komunitas', copy: 'Akhirnya berani bawa kostum buatan sendiri ke acara. Masih banyak yang perlu dibenahi, tapi senang bisa ketemu orang-orang yang satu frekuensi.', image: 'https://images.unsplash.com/photo-1535223289827-42f1e9919769?auto=format&fit=crop&w=1200&q=85', alt: 'Dekorasi warna-warni di sebuah event kreatif', topic: 'Pop culture', minutes: 1440, verified: false }
];

let activeView = 'home';
let activeFilter = 'all';
let activeFeedTab = 'for-you';
let toastTimer;
const icon = name => `<svg class="material-icon small-icon" aria-hidden="true"><use href="#mi-${name}"/></svg>`;
const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

function toast(message) {
  const element = document.getElementById('toast');
  element.textContent = message; element.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => element.classList.remove('show'), 2500);
}
function navigate(view, updateHistory = true) {
  const allowed = ['home', 'explore', 'tickets', 'profile'];
  if (!allowed.includes(view)) view = 'home';
  activeView = view;
  document.querySelectorAll('[data-view-panel]').forEach(panel => panel.hidden = panel.dataset.viewPanel !== view);
  document.querySelectorAll('[data-nav]').forEach(item => item.classList.toggle('active', item.dataset.nav === view));
  if (updateHistory && location.hash !== `#/${view}`) history.pushState({ view }, '', `#/${view}`);
  const titles = { home: 'Beranda', explore: 'Jelajahi acara', tickets: 'Tiket saya', profile: 'Profil' };
  document.title = `EventArt — ${titles[view]}`;
  applySearch();
  if (view === 'explore') window.scrollTo({ top: 0, behavior: 'instant' });
}
function setFeedTab(tab) {
  activeFeedTab = tab;
  document.querySelectorAll('[data-feed-tab]').forEach(button => {
    const isActive = button.dataset.feedTab === tab;
    button.classList.toggle('active', isActive); button.setAttribute('aria-selected', String(isActive));
  });
  renderPosts();
}
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
function openModal(id) { document.getElementById(id).classList.add('open'); }
function backdropClose(event, id) { if (event.target.id === id) closeModal(id); }

function posterClass(id) { return ({ 'ruang-tengah': 'poster-ruang-tengah', otaku: 'poster-otaku', 'ruang-rupa': 'poster-ruang-rupa', sketch: 'poster-sketch' })[id]; }
function posterTitle(id) { return ({ 'ruang-tengah': 'Ruang Tengah', otaku: 'Otaku Parade', 'ruang-rupa': 'Ruang Rupa', sketch: 'Sketch & Sip' })[id]; }
function eventCard(id) {
  const event = events[id];
  const search = (event.title + ' ' + event.category + ' ' + event.place + ' ' + event.tags.join(' ')).toLowerCase();
  return `<button class="event-card" type="button" data-event-card="${id}" data-category="${event.filters.join(' ')}" data-search="${escapeHtml(search)}" onclick="openEvent('${id}')" aria-label="Lihat ${escapeHtml(event.title)}">
    <div class="event-cover"><div class="event-poster-fallback ${posterClass(id)}"><small>${escapeHtml(event.category)}</small><strong>${escapeHtml(posterTitle(id))}</strong></div><img src="${event.image}" alt="${escapeHtml(event.title)}" loading="lazy" onerror="this.hidden=true"></div>
    <div class="event-info"><span class="date-ticket"><small>${event.month}</small><strong>${event.day}</strong></span><span><h3>${escapeHtml(event.title)}</h3><span class="event-location">${escapeHtml(event.date)} · ${escapeHtml(event.place)}</span><span class="event-status-text${event.types.length ? ' is-registration' : ''}">${event.types.length ? 'Pendaftaran tersedia' : 'Bebas datang'}</span></span></div>
  </button>`;
}
function moreMenu() {
  return `<button class="more-btn" aria-label="Opsi postingan" aria-haspopup="menu" aria-expanded="false" onclick="toggleReport(this)"><svg class="material-icon"><use href="#mi-more"/></svg></button><div class="report-menu" role="menu"><button role="menuitem" onclick="reportPost()"><svg class="material-icon small-icon"><use href="#mi-report"/></svg>Laporkan postingan</button></div>`;
}
function postCard(post) {
  const fallbackTitle = ({ nara: 'Pasar Minggu\nWarna langit', bima: 'Soundcheck\nSore ini', sasa: 'Kostum\nBuatan sendiri' })[post.id] || (post.topic || 'Foto komunitas');
  const image = post.image ? `<div class="post-media" data-fallback="${escapeHtml(fallbackTitle)}"><img src="${post.image}" alt="${escapeHtml(post.alt || 'Foto postingan')}" loading="lazy" onload="fitMedia(this)" onerror="this.parentElement.classList.add('is-empty');this.remove()"></div>` : '';
  const verification = post.verified ? `<span class="verified" title="Penyelenggara terverifikasi">${icon('check-circle')}</span>` : '';
  const menu = moreMenu();
  const paragraph = escapeHtml(post.copy).replace(/(#\w+)/g, '<span class="tag">$1</span>');
  return `<article class="post" data-post-id="${escapeHtml(post.id)}" data-search="${escapeHtml((post.search || post.copy).toLowerCase())}" data-time="${post.minutes || 0}">
    <div class="post-top"><span class="avatar ${post.avatar || 'a4'}">${escapeHtml(post.initials || 'AS')}</span><div class="post-user"><strong>${escapeHtml(post.name || 'Ara Saturn')} ${verification}</strong><small>${escapeHtml(post.handle || '@ara.saturn')} · ${escapeHtml(post.time || 'baru saja')}</small></div>${menu}</div>
    <div class="post-copy"><p>${paragraph}</p></div>${image}<div class="post-foot"><span class="topic-dot"></span><span>${escapeHtml(post.topic || 'Komunitas')}</span></div>
  </article>`;
}
function fitMedia(img) {
  const r = Math.min(16 / 9, Math.max(3 / 4, img.naturalWidth / img.naturalHeight));
  img.style.aspectRatio = r; img.style.width = Math.round(510 * r) + 'px';
}
function inlineEventCard(id) {
  const event = events[id], name = 'Panitia ' + posterTitle(id);
  const search = escapeHtml((name + ' ' + event.title + ' ' + event.place + ' ' + event.tags.join(' ')).toLowerCase());
  return `<article class="post" data-post-id="event-${id}" data-search="${search}">
    <div class="post-top"><span class="avatar a6">${escapeHtml(posterTitle(id).slice(0,2).toUpperCase())}</span><div class="post-user"><strong>${escapeHtml(name)} <span class="verified" title="Penyelenggara terverifikasi">${icon('check-circle')}</span></strong><small>Acara · ${escapeHtml(event.category)}</small></div>${moreMenu()}</div>
    <div class="post-copy"><p><b>${escapeHtml(event.title)}</b><br>${escapeHtml(event.date)} · ${escapeHtml(event.place)}</p></div>
    <div class="post-media" data-fallback="${escapeHtml(posterTitle(id))}" onclick="openEvent('${id}')"><img src="${event.image}" alt="Poster ${escapeHtml(event.title)}" onload="fitMedia(this)" onerror="this.parentElement.classList.add('is-empty');this.remove()"></div>
    <div class="event-line"><span>${event.types.length ? 'Pendaftaran tersedia' : 'Bebas datang'}</span><button class="button-primary" onclick="openEvent('${id}')">${event.types.length ? 'Lihat & Daftar' : 'Lihat acara'}</button></div>
  </article>`;
}
function renderEvents() {
  document.getElementById('exploreEventGrid').innerHTML = Object.keys(events).map(eventCard).join('');
  document.getElementById('upcomingEvents').innerHTML = ['otaku', 'ruang-tengah', 'ruang-rupa'].map(id => {
    const e = events[id];
    return `<button class="event-mini" type="button" onclick="openEvent('${id}')"><span class="date-ticket"><small>${e.month}</small><strong>${e.day}</strong></span><span><strong>${escapeHtml(e.title)}</strong><span>${escapeHtml(e.place)}</span><em>${e.types.length ? 'Pendaftaran tersedia' : 'Bebas datang'}</em></span></button>`;
  }).join('');
}
function renderPosts() {
  let posts = [...samplePosts];
  if (activeFeedTab === 'latest') posts.sort((a,b) => (a.minutes || 0) - (b.minutes || 0));
  const feed = posts.map((post, index) => postCard(post) + (index === 0 ? inlineEventCard('otaku') : '')).join('');
  document.getElementById('homePostPreview').innerHTML = feed;
}
function carouselHtml(id, event) {
  const imgs = (event.images && event.images.length ? event.images : [event.image]).filter(Boolean), multi = imgs.length > 1;
  const slides = imgs.map((src, i) => `<div class="cv-slide"><div class="event-poster-fallback ${posterClass(id)}"><small>${escapeHtml(event.category)}</small><strong>${escapeHtml(posterTitle(id))}</strong></div><img src="${escapeHtml(src)}" alt="${escapeHtml(event.title)}${multi ? ' (foto ' + (i + 1) + ' dari ' + imgs.length + ')' : ''}"${i ? ' loading="lazy"' : ''} onload="cvLoaded(this, ${i === 0})" onerror="this.hidden=true"></div>`).join('');
  const nav = multi ? `<button type="button" class="cv-nav prev" aria-label="Foto sebelumnya" hidden><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="cv-nav next" aria-label="Foto berikutnya"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button><div class="cv-dots">${imgs.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : '';
  return `<div class="cv"><div class="cv-track" tabindex="0" role="group" aria-label="Foto acara">${slides}</div>${nav}</div>`;
}
function cvLoaded(img, first) {
  img.parentNode.classList.add('ok');
  if (first) img.closest('.cv').style.setProperty('--cv-ratio', Math.min(16 / 9, Math.max(3 / 4, img.naturalWidth / img.naturalHeight)));
}
function initCarousel(root) {
  const cv = root.querySelector('.cv'), track = cv?.querySelector('.cv-track'), prev = cv?.querySelector('.prev'), next = cv?.querySelector('.next');
  if (!track || !prev) return;
  const count = track.children.length, dots = [...cv.querySelectorAll('.cv-dots i')];
  const sync = () => {
    const i = Math.min(count - 1, Math.max(0, Math.round(track.scrollLeft / (track.clientWidth || 1))));
    prev.hidden = i === 0; next.hidden = i === count - 1; dots.forEach((d, k) => d.classList.toggle('on', k === i));
  };
  prev.onclick = () => track.scrollBy({ left: -track.clientWidth, behavior: 'smooth' });
  next.onclick = () => track.scrollBy({ left: track.clientWidth, behavior: 'smooth' });
  track.addEventListener('scroll', sync, { passive: true }); sync();
}
function openEvent(id) {
  const event = events[id]; if (!event) return;
  const registration = event.types.length ? `<section style="margin-top:18px"><h3 style="font-size:15px;font-weight:600;margin:0 0 8px">Pendaftaran kegiatan</h3>${event.types.map((type,index) => `<div class="registration-choice"><span><strong>${escapeHtml(type.name)}</strong><small>${escapeHtml(type.note)}</small></span><b>${escapeHtml(type.price)}</b><button class="button-primary button-small" onclick="startRegistration('${id}',${index})">Daftar</button></div>`).join('')}</section>` : '';
  const box = document.getElementById('eventModalContent');
  box.innerHTML = `<div class="modal-head"><strong class="event-modal-category">${escapeHtml(event.category)}</strong><button class="modal-close" onclick="closeModal('eventModal')" aria-label="Tutup"><svg class="material-icon"><use href="#mi-close"/></svg></button></div>${carouselHtml(id, event)}<div class="event-modal-content"><h2 id="eventTitle">${escapeHtml(event.title)}</h2><div class="meta-line"><span>${icon('event')}${escapeHtml(event.date)}</span><span>${icon('location')}${escapeHtml(event.place)}</span></div><p class="event-description">${escapeHtml(event.description)}</p>${registration}</div>`;
  openModal('eventModal'); initCarousel(box);
  const modal = document.querySelector('#eventModal .modal'); if (modal) modal.scrollTop = 0;
}
function startRegistration(eventId, typeIndex) {
  const event = events[eventId], type = event?.types[typeIndex]; if (!type) return;
  closeModal('eventModal');
  document.getElementById('registerContent').innerHTML = `<form id="registrationForm"><p style="font-size:13px;color:var(--muted);margin:0 0 14px">${escapeHtml(event.title)} · ${escapeHtml(type.name)}</p><div class="field"><label for="displayName">Nama yang akan ditampilkan</label><input id="displayName" required placeholder="Nama peserta atau kreator"></div><div class="field"><label for="contact">Kontak</label><input id="contact" required placeholder="Email atau nomor telepon"></div><div class="notice">Tempat ditahan setelah kamu menekan Daftar. Unggah bukti pembayaran dalam 1 jam agar pendaftaran tidak kedaluwarsa.</div><div style="display:flex;justify-content:space-between;padding:11px 0;border-top:1px solid var(--line);font-size:14px"><span>Total pembayaran</span><strong>${escapeHtml(type.price)}</strong></div><button class="button-primary" type="submit" style="width:100%">Lanjut ke pembayaran</button></form>`;
  openModal('registerModal');
  document.getElementById('registrationForm').addEventListener('submit', e => {
    e.preventDefault();
    document.getElementById('registerContent').innerHTML = `<p style="font-size:13px;color:var(--muted);margin:0">${escapeHtml(event.title)} · ${escapeHtml(type.name)}</p><div class="notice">Ini QRIS simulasi untuk dummy design, bukan kode pembayaran aktif. Pembayaran dilakukan di luar sistem dan bukti akan diperiksa manual oleh penyelenggara.</div><div class="qris-demo"><div class="qris-wordmark">QRIS <span>EventArt</span></div><div class="fake-qr" aria-label="Kode QR simulasi, bukan QR pembayaran"></div><small>Contoh tampilan · bukan pembayaran asli</small><strong>${escapeHtml(type.price)}</strong></div><div class="upload-box">Unggah bukti pembayaran<input type="file" accept="image/*" id="paymentProof" aria-label="Bukti pembayaran"></div><div class="form-actions"><button class="button-secondary" onclick="closeModal('registerModal')">Nanti</button><button class="button-primary" onclick="finishPaymentDemo()">Kirim bukti</button></div>`;
  });
}
function finishPaymentDemo() {
  const file = document.getElementById('paymentProof');
  if (!file || !file.files.length) { toast('Pilih foto bukti pembayaran terlebih dahulu'); return; }
  closeModal('registerModal'); toast('Bukti terkirim. Menunggu pemeriksaan penyelenggara (demo)');
}
function openPostModal() { openModal('postModal'); }
function openVerification() { openModal('verificationModal'); }
function closeMenus() {
  document.querySelectorAll('.report-menu.show').forEach(menu => { menu.classList.remove('show'); menu.previousElementSibling?.setAttribute('aria-expanded', 'false'); });
}
function toggleReport(button) {
  const menu = button.nextElementSibling, wasOpen = menu.classList.contains('show');
  closeMenus();
  if (!wasOpen) { menu.classList.add('show'); button.setAttribute('aria-expanded', 'true'); }
}
function reportPost() { closeMenus(); toast('Laporan demo diterima untuk ditinjau admin'); }
function browseCategory(category) {
  activeFilter = category;
  document.querySelectorAll('[data-filter]').forEach(button => button.classList.toggle('selected', button.dataset.filter === category));
  document.getElementById('globalSearch').value = '';
  const mobileSearch = document.getElementById('mobileExploreSearch'); if (mobileSearch) mobileSearch.value = '';
  navigate('explore'); applySearch();
}
function applySearch() {
  const query = document.getElementById('globalSearch').value.toLowerCase().trim();
  let visibleEvents = 0;
  document.querySelectorAll('#exploreEventGrid .event-card').forEach(card => {
    const categories = card.dataset.category.split(' ');
    const categoryOk = activeFilter === 'all' || categories.includes(activeFilter);
    const searchOk = !query || (card.dataset.search + ' ' + card.innerText).toLowerCase().includes(query);
    card.hidden = !(categoryOk && searchOk); if (categoryOk && searchOk) visibleEvents++;
  });
  document.getElementById('eventEmpty').style.display = visibleEvents ? 'none' : 'block';
  document.querySelectorAll('#homePostPreview .post').forEach(post => {
    const searchOk = !query || (post.dataset.search + ' ' + post.innerText).toLowerCase().includes(query);
    post.hidden = !searchOk;
  });
}
document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
  activeFilter = button.dataset.filter;
  document.querySelectorAll('[data-filter]').forEach(item => item.classList.toggle('selected', item === button)); applySearch();
}));
document.getElementById('searchForm').addEventListener('submit', event => {
  event.preventDefault();
  const query = document.getElementById('globalSearch').value.toLowerCase().trim();
  const matchesEvent = Object.values(events).some(item => (item.title + ' ' + item.category + ' ' + item.place + ' ' + item.tags.join(' ')).toLowerCase().includes(query));
  navigate(query && matchesEvent ? 'explore' : 'home'); applySearch();
});
document.getElementById('globalSearch').addEventListener('input', () => {
  const mobileSearch = document.getElementById('mobileExploreSearch'); if (mobileSearch) mobileSearch.value = document.getElementById('globalSearch').value;
  applySearch();
});
document.getElementById('mobileExploreSearch').addEventListener('input', event => {
  document.getElementById('globalSearch').value = event.target.value; applySearch();
});
function toggleTheme() {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#000000' : '#ffffff';
  ['desktopThemeIcon','mobileThemeIcon'].forEach(id => document.querySelector(`#${id} use`)?.setAttribute('href', dark ? '#mi-sun' : '#mi-moon'));
}
document.getElementById('desktopThemeToggle').addEventListener('click', toggleTheme);
document.getElementById('mobileThemeToggle').addEventListener('click', toggleTheme);
document.getElementById('mobileSearchToggle').addEventListener('click', () => {
  navigate('explore');
  const search = document.getElementById('mobileExploreSearch');
  if (search) search.focus();
});
document.getElementById('postPhoto').addEventListener('change', event => {
  const file = event.target.files[0], preview = document.getElementById('postPreview');
  if (!file) { preview.style.display = 'none'; return; }
  preview.src = URL.createObjectURL(file); preview.style.display = 'block';
});
document.getElementById('postForm').addEventListener('submit', event => {
  event.preventDefault();
  const text = document.getElementById('postText').value.trim(), file = document.getElementById('postPhoto').files[0];
  if (!text) return;
  samplePosts.unshift({ id: 'user-' + Date.now(), initials: 'AS', avatar: 'a4', name: 'Ara Saturn', handle: '@ara.saturn', time: 'baru saja', search: text.toLowerCase(), copy: text, image: file ? URL.createObjectURL(file) : '', alt: 'Foto postingan baru', topic: 'Komunitas', minutes: 0, verified: false });
  renderPosts(); event.target.reset(); document.getElementById('postPreview').style.display = 'none'; closeModal('postModal'); navigate('home'); toast('Postingan diterbitkan di tampilan demo');
});
document.getElementById('verificationForm').addEventListener('submit', event => {
  event.preventDefault();
  if (!document.getElementById('verificationProof').files.length) { toast('Pilih gambar bukti kegiatan'); return; }
  closeModal('verificationModal'); event.target.reset(); toast('Pengajuan verifikasi demo berhasil dikirim');
});
document.addEventListener('click', event => { if (!event.target.closest('.more-btn, .report-menu')) closeMenus(); });
document.addEventListener('keydown', event => { if (event.key !== 'Escape') return; if (document.querySelector('.report-menu.show')) return closeMenus(); document.querySelectorAll('.modal-backdrop.open').forEach(modal => modal.classList.remove('open')); });
window.addEventListener('popstate', () => { const view = location.hash.match(/^#\/(home|explore|tickets|profile)/)?.[1] || 'home'; navigate(view, false); });

renderEvents(); renderPosts();
const initialView = location.hash.match(/^#\/(home|explore|tickets|profile)/)?.[1] || 'home';
navigate(initialView, false);

/* ============================================================
   Bagian 2: interaksi demo (like, komentar, simpan, tiket)
   Data disimpan di browser ini saja. Semua akun dan komentar fiktif.
   ============================================================ */

const KEY = 'eventart-demo-v7';
let db = { liked: {}, saved: {}, followed: {}, blocked: {}, comments: {}, cliked: {}, posts: [], regs: [] };
try { Object.assign(db, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Browser ini tidak bisa menyimpan data demo'); } };
const ME = 'Ara Saturn';
const P = {
  heart: 'M12 21s-8-4.9-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.100-8 11-8 11z',
  chat: 'M4 4h16v13H9l-5 4z', share: 'M12 15V3m0 0L8 7m4-4 4 4M5 12v8h14v-8', mark: 'M6 3h12v18l-6-4-6 4z'
};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const seed = {
  nara: [
    { id: 'n1', who: 'Dimas Pratama', text: 'Langitnya juara, kayak jam 5 sore beneran.', likes: 248 },
    { id: 'n2', who: 'Nara Kinasih', to: 'n1', text: 'Makasih! Itu hasil tiga kali ganti warna.', likes: 87 },
    { id: 'n3', who: 'Rani Ayu', text: 'Pakai cat air atau digital?', likes: 12 },
    { id: 'n4', who: 'Sasa Anindya', to: 'n3', text: 'Aku juga penasaran.', likes: 3 }],
  bima: [
    { id: 'b1', who: 'Yoga S.', text: 'Venue-nya yang kemarin?', likes: 9 },
    { id: 'b2', who: 'Bima Kolektif', to: 'b1', text: 'Yang itu. Datang agak awal ya.', likes: 31 },
    { id: 'b3', who: 'Lia Kartika', text: 'Volume nggak kecil, siap bawa penyumbat telinga.', likes: 512 }],
  sasa: [
    { id: 's1', who: 'Kevin R.', text: 'Detail kostumnya niat banget!', likes: 1024 },
    { id: 's2', who: 'Sasa Anindya', to: 's1', text: 'Huhu makasih, lem tembaknya habis dua pak.', likes: 640 },
    { id: 's3', who: 'Nara Kinasih', text: 'Next bikin tutorialnya dong.', likes: 58 }],
  'event-otaku': [
    { id: 'o1', who: 'Rani Ayu', text: 'Penonton perlu daftar nggak?', likes: 41 },
    { id: 'o2', who: 'Panitia Otaku Parade', to: 'o1', text: 'Tidak, bebas datang. Daftar hanya untuk lomba dan stan.', likes: 193 },
    { id: 'o3', who: 'Kevin R.', text: 'Gas ikut cosplay solo!', likes: 22 }]
};
const HANDLE = { 'Dimas Pratama': 'dimaspratama', 'Nara Kinasih': 'naragaris', 'Rani Ayu': 'raniayu', 'Sasa Anindya': 'sasa.png', 'Yoga S.': 'yoga.s', 'Bima Kolektif': 'bimakolektif', 'Lia Kartika': 'liakartika', 'Kevin R.': 'kevin.r', 'Panitia Otaku Parade': 'otakuparade', [ME]: 'ara.saturn' };
const handleOf = n => HANDLE[n] || n.toLowerCase().replace(/[^a-z0-9._]+/g, '');
const AGO = { n1: 180, n2: 95, n3: 60, n4: 20, b1: 300, b2: 240, b3: 45, s1: 1500, s2: 1200, s3: 400, o1: 2900, o2: 2600, o3: 1000 };
const tsOf = c => c.ts || (/^u\d+$/.test(c.id) ? +c.id.slice(1) : 0);
const agoText = c => { const m = tsOf(c) ? Math.max(0, Math.floor((Date.now() - tsOf(c)) / 60000)) : (AGO[c.id] || 0); return m < 1 ? 'baru saja' : m < 60 ? m + ' mnt' : m < 1440 ? Math.floor(m / 60) + ' jam' : Math.floor(m / 1440) + ' hari'; };
const newestFirst = arr => [...arr.filter(tsOf).sort((a, b) => tsOf(b) - tsOf(a)), ...arr.filter(c => !tsOf(c))];
const baseLikes = { nara: 1320, bima: 486, sasa: 2741, 'event-otaku': 905 };
const comments = id => [...(seed[id] || []), ...(db.comments[id] || [])];
const authorOf = el => el.querySelector('.post-user strong').firstChild.textContent.trim();
const mk = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
db.posts.slice().reverse().forEach(p => samplePosts.unshift(p));

let detailId = null, replyOpen = null, replyDraft = '', mainDraft = '';
function decoratePost(post) {
  const id = post.dataset.postId, name = authorOf(post), more = post.querySelector('.more-btn');
  post.querySelectorAll('.s-add').forEach(e => e.remove());
  if (name !== ME) {
    const f = mk('button', 's-add s-follow', db.followed[name] ? 'Mengikuti' : 'Ikuti');
    f.onclick = () => { db.followed[name] ? delete db.followed[name] : db.followed[name] = 1; persist(); refresh(); };
    more.before(f);
    const b = mk('button', 's-add', `<svg class="material-icon small-icon"><use href="#mi-block"/></svg>Blokir akun`);
    b.onclick = () => { closeMenus(); db.blocked[name] = 1; persist(); if (detailId) navigate('home'); refresh(); toast('Akun diblokir. Buka lagi lewat Profil.'); };
    post.querySelector('.report-menu').append(b);
  }
  if (id === 'sasa') { const t = mk('button', 's-add s-tag', 'Di acara: Otaku Parade Fest'); t.onclick = () => openEvent('otaku'); post.querySelector('.post-copy').append(t); }
  const bar = mk('div', 's-add s-bar', '');
  const act = (icon, label, aria, on, fn) => { const b = mk('button', on ? 'on ' + icon : icon, svg(icon) + `<span>${label}</span>`); b.setAttribute('aria-label', aria); b.dataset.act = icon; b.onclick = fn; bar.append(b); };
  const toggle = key => () => { db[key][id] ? delete db[key][id] : db[key][id] = 1; persist(); refresh(); };
  act('heart', ((baseLikes[id] || 0) + (db.liked[id] ? 1 : 0)).toLocaleString('id-ID'), 'Suka', db.liked[id], toggle('liked'));
  act('chat', comments(id).length, 'Komentar', false, () => openPost(id));
  act('share', '', 'Bagikan', false, async () => { try { await navigator.clipboard.writeText(location.href.split('#')[0] + '#/post/' + id); toast('Tautan postingan disalin'); } catch { toast('Browser menolak menyalin tautan'); } });
  act('mark', '', 'Simpan', db.saved[id], toggle('saved'));
  post.append(bar);
  post.onclick = e => { if (!detailId && !e.target.closest('button,a,input,.report-menu,.post-media')) openPost(id); };
  const media = post.querySelector('.post-media');
  if (media && !id.startsWith('event-')) media.onclick = () => openPost(id);
}
function cardFor(id) {
  if (id.startsWith('event-')) return events[id.slice(6)] ? inlineEventCard(id.slice(6)) : null;
  const p = samplePosts.find(x => x.id === id); return p ? postCard(p) : null;
}
function renderDetail() {
  const box = document.getElementById('detail'); const html = cardFor(detailId);
  if (!html) return navigate('home');
  box.innerHTML = `<div class="d-head"><button id="dBack" aria-label="Kembali">←</button><b>Postingan</b></div>${html}<form id="cForm"><input aria-label="Komentar" placeholder="Tulis balasanmu" maxlength="300"><button class="button-primary">Kirim</button></form><div id="cList"></div>`;
  decoratePost(box.querySelector('.post'));
  box.querySelector('#dBack').onclick = () => navigate('home');
  const form = box.querySelector('#cForm'), input = form.querySelector('input');
  input.placeholder = 'Tulis komentar'; input.value = mainDraft; input.oninput = () => mainDraft = input.value;
  const add = (text, parent) => {
    const now = Date.now();
    (db.comments[detailId] ||= []).push({ id: 'u' + now, ts: now, who: ME, to: parent, text, likes: 0 });
    if (parent) { replyOpen = null; replyDraft = ''; } else mainDraft = '';
    persist(); refresh();
  };
  form.onsubmit = e => { e.preventDefault(); const text = input.value.trim(); if (text) add(text, null); };

  const all = comments(detailId), list = box.querySelector('#cList'), ids = new Set(all.map(c => c.id)), kids = {}, MAX = 2;
  all.forEach(c => { if (db.blocked[c.who]) return; (kids[c.to && ids.has(c.to) ? c.to : ''] ||= []).push(c); });
  Object.keys(kids).forEach(k => kids[k] = newestFirst(kids[k]));
  const cnt = id => (kids[id] || []).reduce((s, r) => s + 1 + cnt(r.id), 0);
  const closeReply = () => { replyOpen = null; replyDraft = ''; refresh(); };

  const rowEl = (c, parent, stem, open) => {
    const h = handleOf(c.who), likes = c.likes + (db.cliked[c.id] ? 1 : 0), replies = cnt(c.id);
    const n = mk('div', 'c-row' + (open ? ' is-target' : ''), `<div class="c-av"><span class="avatar small">${escapeHtml(c.who.split(' ').map(w => w[0]).slice(0, 2).join(''))}</span>${stem ? '<i class="c-stem"></i>' : ''}</div><div class="c-body"><div class="c-head"><b>${escapeHtml(h)}</b><span class="c-time">${agoText(c)}</span></div><p>${parent ? `<span class="c-mention">@${escapeHtml(handleOf(parent.who))}</span> ` : ''}${escapeHtml(c.text)}</p><div class="c-actions"><button class="c-like${db.cliked[c.id] ? ' on' : ''}" aria-label="Suka komentar">${svg('heart')}<span>${likes ? likes.toLocaleString('id-ID') : ''}</span></button><button class="c-reply${open ? ' on' : ''}" aria-label="Balas @${escapeHtml(h)}">${svg('chat')}<span>${replies || ''}</span></button></div></div>`);
    n.querySelector('.c-like').onclick = () => { db.cliked[c.id] ? delete db.cliked[c.id] : db.cliked[c.id] = 1; persist(); refresh(); };
    n.querySelector('.c-reply').onclick = () => {
      replyOpen = replyOpen === c.id ? null : c.id; replyDraft = ''; refresh();
      const f = document.querySelector('.c-field input');
      if (f) { f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    };
    return n;
  };
  const fieldNode = c => {
    const h = escapeHtml(handleOf(c.who));
    const n = mk('div', 'c-node c-field-node', `<div class="c-field"><div class="c-field-row"><span class="c-mention">@${h}</span><input aria-label="Balasan untuk @${h}" placeholder="Tulis balasan" maxlength="300"><button type="button" class="button-primary">Kirim</button></div><button type="button" class="c-cancel">Batal</button></div>`);
    const i = n.querySelector('input'), send = () => { const text = i.value.trim(); if (text) add(text, c.id); };
    i.value = replyDraft; i.oninput = () => replyDraft = i.value;
    i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); send(); } else if (e.key === 'Escape') closeReply(); };
    n.querySelector('.button-primary').onclick = send;
    n.querySelector('.c-cancel').onclick = closeReply;
    return n;
  };
  const node = (c, depth, host, parent) => {
    const open = replyOpen === c.id, ch = kids[c.id] || [], nest = depth < MAX, wrap = mk('div', 'c-node', '');
    host.append(wrap); wrap.append(rowEl(c, parent, nest && (open || ch.length), open));
    if (nest) {
      if (!(open || ch.length)) return;
      const box = mk('div', 'c-kids', ''); wrap.append(box);
      if (open) box.append(fieldNode(c));
      ch.forEach(r => node(r, depth + 1, box, c));
    } else {
      if (open) host.append(fieldNode(c));
      ch.forEach(r => node(r, depth, host, c));
    }
  };
  const roots = kids[''] || [];
  if (!roots.length) list.append(mk('p', 'muted c-empty', 'Belum ada komentar.'));
  roots.forEach(c => { const th = mk('div', 'c-thread', ''); list.append(th); node(c, 0, th, null); });
}
function showPanel(name) { document.querySelectorAll('[data-view-panel]').forEach(p => p.hidden = p.dataset.viewPanel !== name); }
function openPost(id, push = true) { if (detailId !== id) { replyOpen = null; replyDraft = ''; mainDraft = ''; } detailId = id; showPanel('post'); if (push) history.pushState({}, '', '#/post/' + id); renderDetail(); window.scrollTo(0, 0); }

function renderExtras() {
  const box = document.getElementById('profileExtras'); box.innerHTML = '';
  const section = (title, items, empty) => { box.append(mk('h3', '', title)); if (!items.length) box.append(mk('p', 'muted', empty)); items.forEach(i => box.append(i)); };
  section('Tersimpan', Object.keys(db.saved).filter(cardFor).map(id => { const t = document.createElement('div'); t.innerHTML = cardFor(id); const b = mk('button', 'row-btn', escapeHtml(authorOf(t) + ': ' + t.querySelector('.post-copy').innerText.trim().slice(0, 60))); b.onclick = () => openPost(id); return b; }), 'Belum ada postingan tersimpan.');
  section('Akun diblokir', Object.keys(db.blocked).map(n => { const b = mk('button', 'row-btn', escapeHtml('Buka blokir ' + n)); b.onclick = () => { delete db.blocked[n]; persist(); refresh(); }; return b; }), 'Tidak ada.');
  const stats = document.querySelectorAll('.profile-stats strong');
  stats[0].textContent = db.posts.length; stats[2].textContent = db.regs.filter(r => r.code).length;
}

function renderTickets() {
  const panel = document.querySelector('[data-view-panel="tickets"]');
  panel.querySelector('.ticket-list')?.remove();
  
  const emptyState = panel.querySelector('.ticket-empty');
  if (emptyState) emptyState.hidden = db.regs.length > 0;

  if (!db.regs.length) return;

  const list = document.createElement('div'); 
  list.className = 'ticket-list';

  db.regs.forEach(r => {
    const eventData = Object.values(events).find(e => e.title === r.event);
    const isApproved = !!r.code;
    
    const card = document.createElement('div');
    card.className = 'ticket-card';
    card.innerHTML = `
      <div class="ticket-head">
        <div class="ticket-badge ${isApproved ? 'approved' : 'pending'}">
          ${isApproved ? '✓ Disetujui' : '⏳ Menunggu Verifikasi'}
        </div>
        <h3>${escapeHtml(r.event)}</h3>
        <p>${escapeHtml(r.type)}</p>
      </div>
      <div class="ticket-body">
        ${isApproved 
          ? `<span class="ticket-code-label">Kode Tiket</span>
             <strong class="ticket-code">${r.code}</strong>`
          : `<p style="font-size:13px; margin-bottom:12px;">Bukti pembayaran sedang diperiksa oleh penyelenggara.</p>
             <button class="button-secondary" onclick="approveDemo('${r.event.replace(/'/g, "\\'")}', '${r.type.replace(/'/g, "\\'")}')">Demo: Setujui</button>`
        }
      </div>
    `;
    list.append(card);
  });
  
  panel.append(list);
}

window.approveDemo = function(eventName, typeName) {
  const reg = db.regs.find(r => r.event === eventName && r.type === typeName);
  if (reg) {
    reg.code = Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.random() * 31 | 0]).join('');
    persist(); 
    refresh(); 
  }
};

let pending = null;
const baseStart = startRegistration;
startRegistration = function (eventId, i) {
  const e = events[eventId], t = e?.types[i]; if (!t) return;
  if (db.regs.some(r => r.event === e.title && r.type === t.name)) { closeModal('eventModal'); navigate('tickets'); return toast('Kamu sudah mendaftar ini'); }
  pending = { event: e.title, type: t.name }; baseStart(eventId, i);
};
finishPaymentDemo = function () {
  if (!document.getElementById('paymentProof')?.files.length) return toast('Pilih foto bukti pembayaran terlebih dahulu');
  db.regs.push({ ...pending }); persist(); closeModal('registerModal'); refresh(); navigate('tickets');
};
const basePosts = renderPosts, baseSearch = applySearch, baseNav = navigate;
function filterFeed() {
  document.querySelectorAll('#homePostPreview .post').forEach(p => { const n = authorOf(p); if (db.blocked[n] || (activeFeedTab === 'following' && !db.followed[n] && n !== ME)) p.hidden = true; });
  document.getElementById('feedEmpty').hidden = !!document.querySelector('#homePostPreview .post:not([hidden])');
}
applySearch = function () { baseSearch(); filterFeed(); };
renderPosts = function () { basePosts(); document.querySelectorAll('#homePostPreview .post').forEach(decoratePost); applySearch(); };
navigate = function (view, h) { detailId = null; baseNav(view, h); };
function refresh() { const y = scrollY; renderPosts(); renderExtras(); renderTickets(); if (detailId) renderDetail(); scrollTo(0, y); }
document.getElementById('postForm').addEventListener('submit', () => {
  const p = samplePosts[0];
  if (p && p.id.startsWith('user-') && !db.posts.some(x => x.id === p.id)) { db.posts.unshift({ ...p, image: '' }); persist(); renderExtras(); }
});
function route() { const m = location.hash.match(/^#\/post\/([\w-]+)/); if (m) openPost(m[1], false); }
addEventListener('popstate', route);
refresh(); route();

/* Skala tampilan mengikuti ukuran monitor */
function fitScreen() {
  const z = innerWidth < 1280 ? 1 : Math.max(1, Math.min(innerWidth / 1366, innerHeight / 700));
  document.documentElement.style.setProperty('--z', z.toFixed(3));
}
addEventListener('resize', fitScreen);
fitScreen();

/* === Tiket saya: kartu mendatar + popup QR === */
function fakeQr(seed) {
  // Gambar contoh, BUKAN QR asli
  const n = 21;
  let h = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), cells = '';
  const finder = (x, y) => [[0, 0], [n - 7, 0], [0, n - 7]].find(([a, b]) => x >= a - 1 && x <= a + 7 && y >= b - 1 && y <= b + 7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0;
    const f = finder(x, y);
    let on = (h >>> 16) & 1;
    if (f) { const d = Math.max(Math.abs(x - f[0] - 3), Math.abs(y - f[1] - 3)); on = d <= 3 && d !== 2; }
    if (on) cells += `M${x} ${y}h1v1h-1z`;
  }
  return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-label="QR contoh"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${cells}" fill="#000"/></svg>`;
}

function ticketEvent(r) { return Object.values(events).find(e => e.title === r.event) || {}; }
function ticketStatus(r) { return `<span class="tk-status ${r.code ? 'ok' : 'wait'}">${r.code ? 'Disetujui' : 'Menunggu verifikasi'}</span>`; }

function renderTickets() {
  const panel = document.querySelector('[data-view-panel="tickets"]');
  panel.querySelector('.ticket-list')?.remove();
  const empty = panel.querySelector('.ticket-empty');
  if (empty) empty.hidden = db.regs.length > 0;
  if (!db.regs.length) return;

  const list = document.createElement('div');
  list.className = 'ticket-list';
  db.regs.forEach(r => {
    const e = ticketEvent(r);
    const item = document.createElement('div');
    item.className = 'tk-item';
    item.innerHTML = `
      <button type="button" class="tk">
        <span class="tk-date"><small>${e.month || ''}</small><strong>${e.day || '-'}</strong></span>
        <span class="tk-info">
          <strong>${escapeHtml(r.event)}</strong>
          <span>${escapeHtml(r.type)}</span>
          <span>${escapeHtml(e.place || '')}</span>
          ${ticketStatus(r)}
        </span>
        <span class="tk-stub">${r.code ? fakeQr(r.code) + `<code>${escapeHtml(r.code)}</code>` : '<span>QR belum tersedia</span>'}</span>
      </button>
      ${r.code ? '' : '<button type="button" class="tk-demo">Demo: setujui</button>'}`;
    item.querySelector('.tk').onclick = () => openTicket(r);
    const demo = item.querySelector('.tk-demo');
    if (demo) demo.onclick = () => approveDemo(r.event, r.type);
    list.append(item);
  });
  panel.append(list);
}

function openTicket(r) {
  const e = ticketEvent(r);
  document.getElementById('ticketModal')?.remove();
  const back = document.createElement('div');
  back.id = 'ticketModal';
  back.className = 'modal-backdrop open';
  back.innerHTML = `
    <div class="modal tk-full" role="dialog" aria-modal="true" aria-label="Detail tiket">
      <button type="button" class="tk-close" aria-label="Tutup">✕</button>
      <h3>${escapeHtml(r.event)}</h3>
      <p>${escapeHtml(r.type)}</p>
      ${r.code
        ? `${fakeQr(r.code)}<code>${escapeHtml(r.code)}</code><p class="tk-note">QR contoh, belum bisa di-scan</p>`
        : '<div class="tk-wait">QR muncul setelah pendaftaran disetujui</div>'}
      <dl>
        <dt>Nama</dt><dd>${escapeHtml(ME)}</dd>
        <dt>Tanggal</dt><dd>${escapeHtml(e.date || '-')}</dd>
        <dt>Tempat</dt><dd>${escapeHtml(e.place || '-')}</dd>
        <dt>Status</dt><dd>${ticketStatus(r)}</dd>
      </dl>
    </div>`;
  back.onclick = ev => { if (ev.target === back || ev.target.closest('.tk-close')) back.remove(); };
  document.body.append(back);
  back.querySelector('.tk-close').focus();
}
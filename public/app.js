const state = {
  user: null, csrf: '', page: 'home', posts: [], events: [], categories: [],
  tickets: [], organizer: null, admin: null, query: '', category: '', activeEvent: null
};
const app = document.getElementById('app');
const dialog = document.getElementById('dialog');
const toastBox = document.getElementById('toast');

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function money(value) {
  return value == null ? 'Gratis' : new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(value));
}
function date(value) {
  if (!value) return 'Waktu belum tersedia';
  const parsed = new Date(String(value).replace(' ','T'));
  return Number.isNaN(parsed.getTime()) ? esc(value) : parsed.toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});
}
function notify(message) {
  toastBox.textContent = message;
  toastBox.classList.add('show');
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => toastBox.classList.remove('show'), 2800);
}
async function api(url, options = {}) {
  const opts = {...options, headers: {...(options.headers || {})}};
  if (opts.body && !(opts.body instanceof FormData) && typeof opts.body !== 'string') {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(opts.body);
  }
  if (opts.method && opts.method.toUpperCase() !== 'GET') opts.headers['X-CSRF-Token'] = state.csrf;
  const response = await fetch(url, {...opts, credentials: 'same-origin'});
  let data = {};
  try { data = await response.json(); } catch {}
  if (data.csrfToken) state.csrf = data.csrfToken;
  if (!response.ok) {
    const error = new Error(data.error || 'Permintaan gagal.');
    error.status = response.status;
    error.mustChangePassword = Boolean(data.mustChangePassword);
    throw error;
  }
  return data;
}
function closeDialog() {
  dialog.hidden = true;
  dialog.innerHTML = '';
}
function openDialog(content, wide = false) {
  dialog.innerHTML = '<div class="dialog-shade" data-close-dialog></div><section class="dialog-card' + (wide?' dialog-wide':'') + '" role="dialog" aria-modal="true">' +
    '<button class="dialog-close" type="button" data-action="close-dialog" aria-label="Tutup">×</button>' + content + '</section>';
  dialog.hidden = false;
}
function role(name) {
  return Boolean(state.user?.roles?.includes(name));
}
function canManage() {
  return role('penyelenggara');
}
function isAdmin() {
  return role('admin') || role('super_admin');
}
function labelStatus(status) {
  return ({
    menunggu_bayar:'Menunggu pembayaran',menunggu_approval:'Menunggu persetujuan',
    disetujui:'Disetujui',ditolak:'Ditolak',kedaluwarsa:'Kedaluwarsa',
    dibatalkan:'Dibatalkan',diblokir:'Diblokir',valid:'Valid',terpakai:'Sudah digunakan',hangus:'Hangus'
  })[status] || status;
}
function navItem(page, label, icon) {
  const active = state.page===page?'active':'';
  if (page==='admin') return '<a class="nav-link ' + active + '" href="/admin"><span class="nav-icon">' + icon + '</span><span>' + label + '</span></a>';
  return '<button class="nav-link ' + active + '" data-go="' + page + '"><span class="nav-icon">' + icon + '</span><span>' + label + '</span></button>';
}
function shell(content) {
  const name = state.user ? esc(state.user.name) : 'Tamu';
  const initials = state.user ? esc(state.user.name.split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()) : 'EA';
  const nav = navItem('home','Beranda','⌂') + navItem('explore','Jelajahi','⌕') +
    (state.user ? navItem('tickets','Tiket saya','▤') + navItem('profile','Profil','○') : '') +
    (canManage() ? navItem('organizer','Penyelenggara','▣') : '') +
    (isAdmin() ? navItem('admin','Administrasi','⚙') : '');
  app.innerHTML = '<div class="layout"><aside class="sidebar"><a class="brand" href="/" data-go="home"><span class="brand-mark">E</span><span>event<span class="brand-soft">art</span></span></a>' +
    '<nav class="main-nav">' + nav + '</nav><div class="sidebar-bottom"><button class="nav-link" data-action="theme"><span class="nav-icon">◐</span><span>Ganti tema</span></button>' +
    (state.user ? '<div class="signed-user"><span class="avatar">' + initials + '</span><div class="user-meta"><b>' + name + '</b><small>@' + esc(state.user.username) + '</small></div></div><button class="text-button" data-action="logout">Keluar</button>' :
    '<button class="primary-button full" data-action="open-login">Masuk</button><button class="text-button" data-action="open-register">Buat akun</button>') +
    '</div></aside><main class="main-column"><header class="mobile-header"><a class="brand" href="/" data-go="home"><span class="brand-mark">E</span><span>event<span class="brand-soft">art</span></span></a><button class="icon-button" data-action="theme" aria-label="Ganti tema">◐</button></header>' +
    '<div class="page-content">' + content + '</div></main><aside class="right-column"><form class="search-box" data-form="search"><span>⌕</span><input name="q" value="' + esc(state.query) + '" placeholder="Cari nama acara atau lokasi"><button aria-label="Cari">↵</button></form>' +
    '<section class="side-card"><div class="side-heading"><h3>Acara mendatang</h3><button data-go="explore">Lihat semua</button></div>' + (state.events.slice(0,4).map(e=>'<button class="upcoming-item" data-action="open-event" data-id="' + e.id + '"><b>' + esc(e.title) + '</b><small>' + esc(e.city) + ' · ' + date(e.startsAt) + '</small></button>').join('') || '<p class="muted">Belum ada acara.</p>') + '</section>' +
    '<section class="side-card"><div class="side-heading"><h3>Jelajahi</h3></div><p class="muted">Temukan komunitas musik, seni, pop culture, dan pasar kreatif.</p><button class="outline-button full" data-go="explore">Jelajahi acara</button></section>' +
    '<footer class="side-footer">Tentang EventArt · Panduan komunitas · Privasi<br>© 2026 EventArt</footer></aside></div>';
}
function pageTitle(title, description, action = '') {
  return '<header class="page-heading"><div><p class="eyebrow">EVENTART / COMMUNITY</p><h1>' + title + '</h1><p>' + description + '</p></div>' + action + '</header>';
}
function renderFeed() {
  const list = state.posts.map(post => {
    const avatar = esc(post.userName.split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase());
    return '<article class="post-card" id="post-' + post.id + '"><div class="post-top"><span class="avatar">' + avatar + '</span><div class="post-author"><b>' + esc(post.userName) + '</b><small>@' + esc(post.username) + ' · ' + date(post.createdAt) + '</small></div><button class="more-button" data-action="report" data-type="post" data-id="' + post.id + '">•••</button></div>' +
      (post.eventId ? '<button class="post-event" data-action="open-event" data-id="' + post.eventId + '">Acara · ' + esc(post.eventTitle || 'Lihat acara') + (post.eventCancelledAt?' · Dibatalkan':'') + '</button>' : '') +
      (post.text ? '<p class="post-text">' + esc(post.text).replace(/\n/g,'<br>') + '</p>' : '') +
      (post.image ? '<img class="post-image" src="' + esc(post.image) + '" alt="Foto postingan" loading="lazy">' : '') +
      '<div class="post-actions"><button data-action="like" data-id="' + post.id + '" class="' + (post.liked?'selected':'') + '">♡ <span>' + Number(post.likeCount) + '</span></button><button data-action="comments" data-id="' + post.id + '">◌ <span>' + Number(post.commentCount) + '</span></button><button data-action="save" data-id="' + post.id + '" class="' + (post.saved?'selected':'') + '">▱ <span>' + (post.saved?'Tersimpan':'Simpan') + '</span></button></div></article>';
  }).join('');
  return pageTitle('Ruang komunitas','Cerita, karya, dan acara dari komunitas kreatif.') +
    (state.user ? '<form class="composer" data-form="post"><span class="avatar">' + esc(state.user.name.slice(0,1).toUpperCase()) + '</span><textarea name="text" maxlength="3000" placeholder="Apa yang ingin kamu bagikan?" aria-label="Isi postingan"></textarea><div class="composer-bottom"><label class="file-label">＋ Foto<input type="file" name="image" accept="image/jpeg,image/png,image/webp"></label><button class="primary-button" type="submit">Posting</button></div></form>' :
      '<div class="guest-prompt"><p>Masuk untuk membagikan cerita, menyukai, dan berkomentar.</p><button class="primary-button" data-action="open-login">Masuk / Daftar</button></div>') +
    '<div class="feed-tabs"><span class="active">Postingan terbaru</span></div>' +
    (list || '<div class="empty-state"><h3>Belum ada postingan</h3><p>Konten komunitas akan muncul di sini.</p></div>');
}
function eventCard(event) {
  const types = (event.registrationTypes || []);
  const label = types.length ? types.map(t=>t.paid?money(t.price):'Gratis').join(' · ') : 'Bebas datang';
  return '<article class="event-card"><button class="event-cover" data-action="open-event" data-id="' + event.id + '">' +
    (event.poster ? '<img src="' + esc(event.poster) + '" alt="Poster ' + esc(event.title) + '">' : '<span>EVENTART</span>') +
    (event.cancelledAt?'<em>Dibatalkan</em>':'') + '</button><div class="event-card-body"><small class="eyebrow">' + esc(event.category) + '</small><h3><button data-action="open-event" data-id="' + event.id + '">' + esc(event.title) + '</button></h3><p>' + esc(event.city) + ', ' + esc(event.province) + '</p><p class="event-date">' + date(event.startsAt) + '</p><div class="event-card-bottom"><span>' + esc(label) + '</span><button data-action="open-event" data-id="' + event.id + '">Detail →</button></div></div></article>';
}
function renderExplore() {
  const categories = '<button class="chip ' + (!state.category?'active':'') + '" data-category="">Semua</button>' + state.categories.map(c=>'<button class="chip ' + (String(state.category)===String(c.id)?'active':'') + '" data-category="' + c.id + '">' + esc(c.name) + '</button>').join('');
  return pageTitle('Jelajahi acara','Temukan kegiatan kreatif di kampus dan kota-kota Indonesia.') +
    '<form class="explore-search" data-form="search"><span>⌕</span><input name="q" value="' + esc(state.query) + '" placeholder="Cari nama acara atau lokasi"><button class="primary-button">Cari</button></form>' +
    '<div class="chip-row">' + categories + '</div><div class="event-grid">' + (state.events.map(eventCard).join('') || '<div class="empty-state"><h3>Belum ada acara yang cocok</h3><p>Coba kata kunci atau kategori lain.</p></div>') + '</div>';
}
function renderTickets() {
  return pageTitle('Tiket saya','Tiket akan muncul setelah penyelenggara menyetujui pendaftaranmu.') +
    (state.tickets.length ? '<div class="ticket-list">' + state.tickets.map(ticket=>
      '<article class="ticket-card"><div><small class="eyebrow">' + esc(ticket.registrationType) + '</small><h3>' + esc(ticket.eventTitle) + '</h3><p>' + date(ticket.startsAt) + '</p><p>' + esc(ticket.venue) + ', ' + esc(ticket.city) + '</p><div class="ticket-code">' + esc(ticket.code) + '</div><span class="status status-' + esc(ticket.status) + '">' + labelStatus(ticket.status) + '</span></div><button class="outline-button" data-action="ticket-qr" data-id="' + ticket.id + '">Lihat QR</button></article>'
    ).join('') + '</div>' : '<div class="empty-state"><h3>Belum ada tiket</h3><p>Daftar ke acara yang membuka pendaftaran. Tiket akan dibuat setelah disetujui.</p><button class="primary-button" data-go="explore">Jelajahi acara</button></div>');
}
function renderProfile() {
  if (!state.user) return '<div class="empty-state"><h3>Masuk untuk melihat profil</h3><button class="primary-button" data-action="open-login">Masuk</button></div>';
  const posts = state.posts.filter(p=>p.userId===state.user.id);
  return pageTitle('Profil','Kelola informasi akun dan postinganmu.','<button class="outline-button" data-action="edit-profile">Edit profil</button>') +
    '<section class="profile-card"><span class="profile-avatar">' + esc(state.user.name.slice(0,1).toUpperCase()) + '</span><h2>' + esc(state.user.name) + '</h2><p>@' + esc(state.user.username) + '</p><p>' + esc(state.user.bio) + '</p><div class="role-chips">' + (state.user.roles||[]).map(r=>'<span class="chip">' + esc(r.replace('_',' ')) + '</span>').join('') + '</div></section>' +
    '<div class="profile-tools"><button class="outline-button" data-action="verification">Ajukan verifikasi penyelenggara</button><button class="outline-button" data-action="change-password">Ganti kata sandi</button></div>' +
    '<h2 class="section-title">Postinganmu</h2>' + (posts.length?posts.map(p=>'<article class="simple-post"><small>' + date(p.createdAt) + '</small><p>' + esc(p.text) + '</p>' + (p.image?'<img src="' + esc(p.image) + '" alt="Foto postingan">':'') + '</article>').join(''):'<p class="muted">Belum ada postingan.</p>');
}
function renderOrganizer() {
  if (!state.organizer) return '<div class="empty-state">Memuat…</div>';
  const events = state.organizer.events || [];
  const regs = state.organizer.registrations || [];
  return pageTitle('Ruang penyelenggara','Kelola acara, pendaftar, tiket, dan check-in.','<button class="primary-button" data-action="create-event">Buat acara</button>') +
    (events.map(event=>{
      const people=regs.filter(r=>String(r.eventId)===String(event.id));
      return '<section class="manage-card"><div class="manage-heading"><div><small class="eyebrow">' + esc(event.city) + ' · ' + date(event.startsAt) + '</small><h2>' + esc(event.title) + '</h2></div><span class="status">' + people.length + ' pendaftar</span></div>' +
        '<form class="checkin-form" data-form="checkin" data-event="' + event.id + '"><label>Kode tiket<input name="code" placeholder="6 karakter" maxlength="10" required></label><button class="outline-button">Check-in</button></form>' +
        (people.length?people.map(reg=>{
          return '<div class="registration-row"><div><b>' + esc(reg.displayName) + '</b><small>@' + esc(reg.username) + ' · ' + esc(reg.registrationType) + '</small><span class="status">' + labelStatus(reg.status) + '</span>' +
            (reg.proof?'<a href="' + esc(reg.proof) + '" target="_blank" rel="noopener">Lihat bukti bayar</a>':'') +
            (reg.alasan?'<small>Alasan: ' + esc(reg.alasan) + '</small>':'') +
            ((reg.answers||[]).length?'<div class="registration-answers">'+reg.answers.map(answer=>'<small><b>'+esc(answer.label)+':</b> '+esc(answer.selectedOptions||answer.value||'—')+'</small>').join('')+'</div>':'') + '</div>' +
            (reg.status==='menunggu_approval'?'<div class="row-actions"><button class="small-button approve" data-action="decision" data-id="' + reg.id + '" data-decision="approve">Setujui</button><button class="small-button danger" data-action="decision" data-id="' + reg.id + '" data-decision="reject">Tolak</button></div>':'') + '</div>';
        }).join(''):'<p class="muted">Belum ada pendaftar.</p>') +
        (event.cancelledAt?'':'<button class="text-button danger-text" data-action="cancel-event" data-id="' + event.id + '">Batalkan acara</button>') +
      '</section>';
    }).join('') || '<div class="empty-state"><h3>Belum ada acara</h3><p>Buat acara pertamamu.</p></div>');
}
function renderAdmin() {
  if (!state.admin) return '<div class="empty-state">Memuat…</div>';
  const v=state.admin.verifications||[], r=state.admin.reports||[];
  return pageTitle('Administrasi','Verifikasi penyelenggara dan moderasi komunitas.') +
    '<div class="stats-grid"><div><b>' + state.admin.counts.activeUsers + '</b><span>Akun aktif</span></div><div><b>' + state.admin.counts.events + '</b><span>Acara</span></div><div><b>' + state.admin.counts.visiblePosts + '</b><span>Postingan</span></div></div>' +
    (role('super_admin')?'<section class="manage-card"><h2>Tambah Admin</h2><form class="stack-form" data-form="admin-user"><input name="name" placeholder="Nama admin" required><input name="username" placeholder="Username" required><input name="email" type="email" placeholder="Email" required><input name="password" type="password" placeholder="Kata sandi awal (min. 12 karakter)" minlength="12" required><button class="primary-button">Tambahkan admin</button></form></section>':'') +
    '<section class="manage-card"><h2>Pengajuan penyelenggara <span class="count">' + v.length + '</span></h2>' +
    (v.map(item=>'<div class="admin-row"><div><b>' + esc(item.userName) + ' <small>@' + esc(item.username) + '</small></b><p>' + esc(item.description) + '</p><a href="' + esc(item.proof) + '" target="_blank" rel="noopener">Lihat bukti</a></div><div class="row-actions"><button class="small-button approve" data-action="verification-review" data-id="' + item.id + '" data-decision="approve">Setujui</button><button class="small-button danger" data-action="verification-review" data-id="' + item.id + '" data-decision="reject">Tolak</button></div></div>').join('')||'<p class="muted">Tidak ada pengajuan baru.</p>') +
    '</section><section class="manage-card"><h2>Laporan <span class="count">' + r.length + '</span></h2>' +
    (r.map(item=>'<div class="admin-row"><div><b>Laporan #' + item.id + '</b><p>' + esc(item.reason) + '</p><small>Pelapor: ' + esc(item.reporterName) + '</small></div><div class="row-actions">' +
      (item.postId?'<button class="small-button danger" data-action="moderate" data-kind="post" data-id="' + item.postId + '">Sembunyikan postingan</button>':'') +
      (item.targetUserId?'<button class="small-button danger" data-action="moderate" data-kind="user" data-id="' + item.targetUserId + '">Nonaktifkan akun</button>':'') +
      (item.eventId?'<button class="small-button" data-action="close-report" data-id="' + item.id + '">Tutup laporan</button>':'') +
    '</div></div>').join('')||'<p class="muted">Tidak ada laporan baru.</p>') +
    '</section><section class="manage-card"><h2>Log moderasi</h2>' +
    (state.admin.logs||[]).map(item=>'<div class="log-row"><b>' + esc(item.action) + '</b><small>' + esc(item.adminName) + ' · ' + date(item.createdAt) + '</small><p>' + esc(item.reason) + '</p></div>').join('') + '</section>';
}
function contentForPage() {
  if (state.page==='home') return renderFeed();
  if (state.page==='explore') return renderExplore();
  if (state.page==='tickets') return renderTickets();
  if (state.page==='profile') return renderProfile();
  if (state.page==='organizer') return renderOrganizer();
  if (state.page==='admin') return renderAdmin();
  return renderFeed();
}
function render() {
  app.innerHTML = '';
  shell(contentForPage());
  if (state.user?.mustChangePassword) changePasswordDialog(true);
}
async function loadCommon() {
  const [posts,events,categories] = await Promise.all([
    api('/api/posts'), api('/api/events'), api('/api/categories')
  ]);
  state.posts=posts; state.events=events; state.categories=categories;
}
async function navigate(page) {
  if (['tickets','profile'].includes(page) && !state.user) return openAuth('login');
  if (page==='organizer' && !canManage()) return notify('Akunmu belum diverifikasi sebagai Penyelenggara.');
  if (page==='admin' && !isAdmin()) return notify('Akses admin tidak tersedia.');
  state.page=page;
  try {
    if (page==='tickets') state.tickets=await api('/api/tickets');
    if (page==='organizer') state.organizer=await api('/api/organizer');
    if (page==='admin') state.admin=await api('/api/admin/overview');
    render();
    window.scrollTo({top:0,behavior:'instant'});
  } catch (error) { handleError(error); }
}
async function refresh() {
  try { await loadCommon(); render(); }
  catch (error) { handleError(error); }
}
function handleError(error) {
  notify(error.message);
  if (error.mustChangePassword) changePasswordDialog(true);
  if (error.status===401) { state.user=null; render(); }
}
function openAuth(tab='login') {
  openDialog('<div class="eyebrow">EVENTART ACCOUNT</div><h2>' + (tab==='login'?'Selamat datang kembali':'Buat akun EventArt') + '</h2><div class="auth-tabs"><button class="' + (tab==='login'?'active':'') + '" data-action="auth-tab" data-tab="login">Masuk</button><button class="' + (tab==='register'?'active':'') + '" data-action="auth-tab" data-tab="register">Daftar</button></div>' +
    (tab==='login' ?
    '<form class="stack-form" data-form="login"><label>Email atau username<input name="identity" autocomplete="username" required></label><label>Kata sandi<input name="password" type="password" autocomplete="current-password" required></label><button class="primary-button full">Masuk</button></form>' :
    '<form class="stack-form" data-form="register"><label>Nama<input name="name" maxlength="60" required></label><label>Username<input name="username" maxlength="24" pattern="[a-z0-9._]{3,24}" required></label><label>Email<input name="email" type="email" required></label><label>Kata sandi<input name="password" type="password" minlength="10" maxlength="72" autocomplete="new-password" required></label><small class="muted">Gunakan minimal 10 karakter. Akun baru dimulai sebagai Pengguna.</small><button class="primary-button full">Buat akun</button></form>'));
}
function openPostModal() {
  if (!state.user) return openAuth();
  openDialog('<h2>Bagikan sesuatu</h2><form class="stack-form" data-form="post"><textarea name="text" rows="5" maxlength="3000" placeholder="Cerita, karya, atau momen hari ini…"></textarea><label>Foto (JPG, PNG, WebP · maks. 5 MB)<input type="file" name="image" accept="image/jpeg,image/png,image/webp"></label><button class="primary-button full">Posting</button></form>');
}
async function openEvent(id) {
  try {
    const e=await api('/api/events/'+id);
    state.activeEvent=e;
    const typeHtml=e.registrationTypes.length ? e.registrationTypes.map(t=>
      '<div class="registration-type"><div><b>' + esc(t.name) + '</b><small>' + (t.paid?money(t.price):'Gratis') + ' · ' + (t.quota?Number(t.taken)+' / '+Number(t.quota)+' terisi':'Tanpa batas kuota') + '</small></div>' +
      (e.cancelledAt||t.closed?' <span class="status">Ditutup</span>':state.user?'<button class="small-button" data-action="register-type" data-id="' + t.id + '">' + (t.paid?'Daftar':'Ikut') + '</button>':'<button class="small-button" data-action="open-login">Masuk untuk daftar</button>') +
      '</div>').join('') : '<p class="muted">Acara ini bebas didatangi. Tidak perlu pendaftaran atau tiket.</p>';
    openDialog('<div class="eyebrow">' + esc(e.category) + '</div><h2>' + esc(e.title) + '</h2>' +
      (e.poster?'<img class="dialog-poster" src="' + esc(e.poster) + '" alt="Poster acara">':'') +
      '<p class="event-description">' + esc(e.description).replace(/\n/g,'<br>') + '</p>' +
      '<div class="detail-list"><span>◷ ' + date(e.startsAt) + ' (' + esc(e.timezone) + ')</span><span>⌖ ' + esc(e.venue) + ', ' + esc(e.city) + ', ' + esc(e.province) + '</span><span>Oleh @' + esc(e.organizerUsername) + '</span></div>' +
      (e.cancelledAt?'<p class="notice danger-notice">Acara ini dibatalkan.</p>':'') +
      '<h3>Jenis pendaftaran</h3>' + typeHtml +
      (e.refundPolicy?'<p class="muted"><b>Aturan refund:</b> ' + esc(e.refundPolicy) + '</p>':'') +
      '<button class="text-button" data-action="report" data-type="event" data-id="' + e.id + '">Laporkan acara</button>');
  } catch(error) { handleError(error); }
}
async function openComments(id) {
  try {
    const comments=await api('/api/posts/'+id+'/comments');
    openDialog('<h2>Komentar</h2><div class="comment-list">' + (comments.map(c=>'<div><b>' + esc(c.userName) + ' <small>@' + esc(c.username) + '</small></b><p>' + esc(c.text) + '</p></div>').join('')||'<p class="muted">Belum ada komentar.</p>') + '</div>' +
      (state.user?'<form class="stack-form" data-form="comment" data-id="' + id + '"><input name="text" maxlength="300" placeholder="Tulis komentar…" required><button class="primary-button">Kirim</button></form>':'<button class="primary-button" data-action="open-login">Masuk untuk berkomentar</button>'));
  } catch(error) { handleError(error); }
}
async function showTicketQr(id) {
  try {
    const result=await api('/api/tickets/'+id+'/qr');
    openDialog('<h2>Tiket EventArt</h2><div class="qr-box"><img src="' + result.dataUrl + '" alt="QR tiket"><b>' + esc(result.code) + '</b><small>' + labelStatus(result.status) + '</small></div><p class="muted">Tunjukkan kode atau QR ini kepada penyelenggara saat check-in.</p>');
  } catch(error) { handleError(error); }
}
function createEventDialog() {
  const categoryOptions=state.categories.map(c=>'<option value="' + c.id + '">' + esc(c.name) + '</option>').join('');
  openDialog('<h2>Buat acara</h2><form class="stack-form" data-form="create-event"><label>Nama acara<input name="title" maxlength="80" required></label><label>Deskripsi<textarea name="description" rows="3" maxlength="10000"></textarea></label><label>Kategori<select name="categoryId" required>' + categoryOptions + '</select></label><label>Mulai pada<input name="startAt" type="datetime-local" required></label><label>Zona waktu<select name="timezone"><option>WIB</option><option>WITA</option><option>WIT</option></select></label><div class="form-grid"><label>Provinsi<input name="province" required></label><label>Kota<input name="city" required></label></div><label>Tempat acara<input name="venue" required></label><label>Aturan refund (opsional)<textarea name="refundPolicy" maxlength="500" rows="2"></textarea></label><label class="check-line"><input name="hasRegistration" type="checkbox" value="1"> Acara ini memiliki pendaftaran / tiket</label><div class="registration-builder" id="registration-builder" hidden><h3>Jenis pendaftaran</h3><label>Nama jenis<input name="typeName" value="Pendaftaran umum"></label><label class="check-line"><input name="paid" type="checkbox" value="1"> Berbayar</label><label>Harga (Rupiah)<input name="price" type="number" min="1" disabled></label><label>QRIS penyelenggara (JPG, PNG, WebP)<input name="qrisImage" type="file" accept="image/jpeg,image/png,image/webp" disabled></label><label>Kuota (kosong = tanpa batas)<input name="quota" type="number" min="1"></label><label>Batas tutup pendaftaran berbayar<input name="closeHours" type="number" min="1" max="720" value="12"></label><div class="question-heading"><h3>Pertanyaan pendaftaran</h3><button type="button" class="small-button" data-action="add-question">＋ Tambah pertanyaan</button></div><div id="question-list"></div><p class="muted">Jenis jawaban: teks, angka, pilih satu, atau pilih beberapa.</p></div><button class="primary-button full">Terbitkan acara</button></form>');
}
function addQuestionRow() {
  const list=document.getElementById('question-list');
  if (!list) return;
  if (list.children.length>=20) return notify('Maksimal 20 pertanyaan.');
  const row=document.createElement('section');
  row.className='question-builder';
  row.dataset.question='1';
  row.innerHTML='<div class="question-heading"><b>Pertanyaan tambahan</b><button type="button" class="text-button danger-text" data-action="remove-question">Hapus</button></div><label>Label pertanyaan<input name="fieldLabel" maxlength="60" required placeholder="Contoh: Nama komunitas"></label><div class="form-grid"><label>Jenis jawaban<select name="fieldType"><option value="teks">Teks</option><option value="angka">Angka</option><option value="pilihan">Pilih satu</option><option value="checkbox">Pilih beberapa</option></select></label><label class="check-line"><input name="fieldRequired" type="checkbox" checked> Wajib diisi</label></div><label data-options hidden>Daftar opsi (satu opsi per baris)<textarea name="fieldOptions" rows="3" placeholder="Opsi pertama&#10;Opsi kedua"></textarea></label>';
  list.append(row);
}
function registrationFieldsHtml(fields) {
  return (fields||[]).map(field=>{
    const id=Number(field.id), label=esc(field.label), required=field.required?'required':'';
    if (field.type==='pilihan') {
      return '<label>'+label+(field.required?' *':'')+'<select data-answer-field data-field-id="'+id+'" data-field-type="pilihan" '+required+'><option value="">Pilih salah satu</option>'+(field.options||[]).map(option=>'<option value="'+Number(option.id)+'">'+esc(option.label)+'</option>').join('')+'</select></label>';
    }
    if (field.type==='checkbox') {
      return '<fieldset class="answer-group" data-answer-field data-field-id="'+id+'" data-field-type="checkbox" data-required="'+(field.required?'1':'0')+'"><legend>'+label+(field.required?' *':'')+'</legend>'+(field.options||[]).map(option=>'<label><input type="checkbox" value="'+Number(option.id)+'"> '+esc(option.label)+'</label>').join('')+'</fieldset>';
    }
    const inputType=field.type==='angka'?'number':'text';
    return '<label>'+label+(field.required?' *':'')+'<input data-answer-field data-field-id="'+id+'" data-field-type="'+field.type+'" type="'+inputType+'" '+required+' maxlength="2000"></label>';
  }).join('');
}
function verificationDialog() {
  if (!state.user) return openAuth();
  openDialog('<h2>Ajukan verifikasi</h2><p class="muted">Akun baru dimulai sebagai Pengguna. Jelaskan aktivitas komunitasmu dan unggah bukti yang relevan.</p><form class="stack-form" data-form="verification"><label>Deskripsi kegiatan<textarea name="description" minlength="20" maxlength="2000" rows="4" required></textarea></label><label>Bukti kegiatan (JPG, PNG, WebP · maks. 5 MB)<input type="file" name="proof" accept="image/jpeg,image/png,image/webp" required></label><button class="primary-button full">Kirim pengajuan</button></form>');
}
function changePasswordDialog(required=false) {
  openDialog('<h2>' + (required?'Ganti kata sandi awal':'Ganti kata sandi') + '</h2><p class="muted">Gunakan kata sandi baru minimal 10 karakter.</p><form class="stack-form" data-form="password"><label>Kata sandi saat ini<input name="oldPassword" type="password" required></label><label>Kata sandi baru<input name="newPassword" type="password" minlength="10" maxlength="72" required></label><button class="primary-button full">Simpan kata sandi</button></form>',false);
}
function reportDialog(type,id) {
  if (!state.user) return openAuth();
  openDialog('<h2>Laporkan konten</h2><form class="stack-form" data-form="report" data-type="' + esc(type) + '" data-id="' + id + '"><label>Alasan laporan<textarea name="reason" minlength="5" maxlength="300" rows="3" required></textarea></label><button class="primary-button full">Kirim laporan</button></form>');
}
async function reloadActivePage() {
  await loadCommon();
  if (state.page==='tickets') state.tickets=await api('/api/tickets');
  if (state.page==='organizer') state.organizer=await api('/api/organizer');
  if (state.page==='admin') state.admin=await api('/api/admin/overview');
  render();
}
document.addEventListener('click', async event => {
  const category=event.target.closest('[data-category]');
  if (category) { state.category=category.dataset.category; try { state.events=await api('/api/events?category='+encodeURIComponent(state.category)); render(); } catch(e){handleError(e);} return; }
  if (event.target.closest('[data-close-dialog]')) { closeDialog(); return; }
  const go=event.target.closest('[data-go]');
  if (go) { event.preventDefault(); navigate(go.dataset.go); return; }
  const control=event.target.closest('[data-action]');
  if (!control) return;
  const action=control.dataset.action, id=control.dataset.id;
  try {
    if (action==='close-dialog') closeDialog();
    else if (action==='reload') location.reload();
    else if (action==='open-login') openAuth('login');
    else if (action==='open-register') openAuth('register');
    else if (action==='auth-tab') openAuth(control.dataset.tab);
    else if (action==='theme') { const root=document.documentElement; root.dataset.theme=root.dataset.theme==='dark'?'light':'dark'; localStorage.setItem('eventart-theme',root.dataset.theme); }
    else if (action==='logout') { await api('/api/auth/logout',{method:'POST',body:{}}); state.user=null; state.csrf=''; state.page='home'; await refresh(); }
    else if (action==='open-post') openPostModal();
    else if (action==='create-event') createEventDialog();
    else if (action==='add-question') addQuestionRow();
    else if (action==='remove-question') control.closest('[data-question]')?.remove();
    else if (action==='verification') verificationDialog();
    else if (action==='change-password') changePasswordDialog();
    else if (action==='edit-profile') openDialog('<h2>Edit profil</h2><form class="stack-form" data-form="profile"><label>Nama<input name="name" value="' + esc(state.user.name) + '" required></label><label>Bio<input name="bio" maxlength="160" value="' + esc(state.user.bio||'') + '"></label><button class="primary-button">Simpan</button></form>');
    else if (action==='open-event') openEvent(id);
    else if (action==='register-type') {
      const type=state.activeEvent?.registrationTypes.find(t=>String(t.id)===String(id));
      if (!type) return;
      openDialog('<h2>Daftar acara</h2><p>' + esc(state.activeEvent.title) + ' · ' + esc(type.name) + '</p><p class="muted">' + (type.paid?money(type.price):'Gratis') + '</p><form class="stack-form" data-form="registration" data-type="' + type.id + '"><label>Nama tampil di pendaftaran<input name="displayName" value="' + esc(state.user.name) + '" required></label>' + registrationFieldsHtml(type.fields) + '<button class="primary-button full">Lanjutkan</button></form>');
    }
    else if (action==='like' || action==='save') {
      if (!state.user) return openAuth();
      await api('/api/posts/'+id+'/'+action,{method:'POST',body:{}});
      await reloadActivePage();
    }
    else if (action==='comments') openComments(id);
    else if (action==='report') reportDialog(control.dataset.type,id);
    else if (action==='ticket-qr') showTicketQr(id);
    else if (action==='decision') {
      const reason=control.dataset.decision==='reject'?prompt('Alasan penolakan wajib diisi:'):'';
      if (control.dataset.decision==='reject' && !reason?.trim()) return;
      await api('/api/registrations/'+id+'/decision',{method:'POST',body:{decision:control.dataset.decision,reason}});
      notify('Pendaftaran diperbarui.'); await reloadActivePage();
    }
    else if (action==='verification-review') {
      const reason=control.dataset.decision==='approve'?'':prompt('Alasan keputusan wajib diisi:');
      if (control.dataset.decision!=='approve' && !reason?.trim()) return;
      await api('/api/admin/verification/'+id+'/review',{method:'POST',body:{decision:control.dataset.decision,reason}});
      notify('Pengajuan ditinjau.'); await reloadActivePage();
    }
    else if (action==='moderate') {
      const reason=prompt('Alasan moderasi wajib diisi:');
      if (!reason?.trim()) return;
      await api('/api/admin/moderate',{method:'POST',body:{action:control.dataset.kind==='post'?'hide_post':'deactivate_user',targetType:control.dataset.kind,targetId:id,reason}});
      notify('Tindakan moderasi dicatat.'); await reloadActivePage();
    }
    else if (action==='close-report') {
      const reason=prompt('Alasan penutupan laporan:');
      if (!reason?.trim()) return;
      await api('/api/admin/reports/'+id+'/close',{method:'POST',body:{reason}});
      await reloadActivePage();
    }
    else if (action==='cancel-event') {
      const reason=prompt('Alasan pembatalan acara:');
      if (!reason?.trim()) return;
      await api('/api/events/'+id+'/cancel',{method:'POST',body:{reason}});
      notify('Acara dibatalkan.'); await reloadActivePage();
    }
  } catch(error) { handleError(error); }
});
document.addEventListener('change', event => {
  if (event.target.name==='hasRegistration') document.getElementById('registration-builder').hidden=!event.target.checked;
  if (event.target.name==='fieldType') { const row=event.target.closest('[data-question]'); const options=row?.querySelector('[data-options]'); if(options) options.hidden=!['pilihan','checkbox'].includes(event.target.value); }
  if (event.target.name==='paid') {
    const form=event.target.closest('form');
    const price=form.querySelector('[name=price]');
    const qris=form.querySelector('[name=qrisImage]');
    price.disabled=!event.target.checked; price.required=event.target.checked;
    qris.disabled=!event.target.checked; qris.required=event.target.checked;
  }
});
document.addEventListener('submit', async event => {
  const form=event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  const type=form.dataset.form;
  const values=Object.fromEntries(new FormData(form).entries());
  const button=form.querySelector('button[type=submit],button:not([type])');
  if (button) { button.disabled=true; button.dataset.oldText=button.textContent; button.textContent='Memproses…'; }
  try {
    if (type==='search') {
      state.query=values.q||'';
      state.events=await api('/api/events?q='+encodeURIComponent(state.query)+(state.category?'&category='+state.category:''));
      state.page='explore'; render();
    } else if (type==='login') {
      await api('/api/auth/login',{method:'POST',body:values});
      const session=await api('/api/session'); state.user=session.user; state.csrf=session.csrfToken;
      closeDialog(); await refresh(); notify('Berhasil masuk.');
    } else if (type==='register') {
      await api('/api/auth/register',{method:'POST',body:values});
      const session=await api('/api/session'); state.user=session.user; state.csrf=session.csrfToken;
      closeDialog(); await refresh(); notify('Akun berhasil dibuat.');
    } else if (type==='post') {
      const data=new FormData(form);
      await api('/api/posts',{method:'POST',body:data});
      closeDialog(); await reloadActivePage(); notify('Postingan diterbitkan.');
    } else if (type==='comment') {
      await api('/api/posts/'+form.dataset.id+'/comments',{method:'POST',body:{text:values.text}});
      await openComments(form.dataset.id);
    } else if (type==='registration') {
      const answers=Array.from(form.querySelectorAll('[data-answer-field]')).map(field=>{
        const fieldId=Number(field.dataset.fieldId);
        if (field.dataset.fieldType==='checkbox') return {fieldId,optionIds:Array.from(field.querySelectorAll('input:checked')).map(input=>Number(input.value))};
        return {fieldId,value:field.value};
      });
      const result=await api('/api/registrations',{method:'POST',body:{typeId:Number(form.dataset.type),displayName:values.displayName,answers}});
      const activeType=state.activeEvent.registrationTypes.find(t=>String(t.id)===String(form.dataset.type));
      if (activeType?.paid) {
        openDialog('<h2>Unggah bukti pembayaran</h2><p class="muted">Slot sudah ditahan. Selesaikan pembayaran dan unggah bukti dalam 1 jam.</p>' + (activeType.qrisPath?'<img class="dialog-poster qris-image" src="'+esc(activeType.qrisPath)+'" alt="QRIS pembayaran">':'<p class="notice">Minta QRIS langsung kepada penyelenggara.</p>') + '<form class="stack-form" data-form="proof" data-id="' + result.id + '"><label>Bukti pembayaran<input type="file" name="proof" accept="image/jpeg,image/png,image/webp" required></label><button class="primary-button">Kirim bukti</button></form>');
      } else {
        closeDialog(); notify('Pendaftaran menunggu persetujuan penyelenggara.'); await refresh();
      }
    } else if (type==='proof') {
      await api('/api/registrations/'+form.dataset.id+'/proof',{method:'POST',body:new FormData(form)});
      closeDialog(); notify('Bukti pembayaran dikirim.'); await refresh();
    } else if (type==='verification') {
      await api('/api/verification',{method:'POST',body:new FormData(form)});
      closeDialog(); notify('Pengajuan verifikasi dikirim.'); await refresh();
    } else if (type==='create-event') {
      const hasRegistration=form.querySelector('[name=hasRegistration]').checked;
      const paid=hasRegistration && form.querySelector('[name=paid]').checked;
      const qrisFile=form.querySelector('[name=qrisImage]').files[0];
      if (paid && !qrisFile) throw new Error('QRIS wajib diunggah untuk jenis pendaftaran berbayar.');
      const fields=hasRegistration?Array.from(form.querySelectorAll('[data-question]')).map(row=>{
        const type=row.querySelector('[name=fieldType]').value;
        const options=row.querySelector('[name=fieldOptions]').value.split(String.fromCharCode(10)).map(value=>value.trim()).filter(Boolean);
        return {label:row.querySelector('[name=fieldLabel]').value,type,required:row.querySelector('[name=fieldRequired]').checked,options};
      }):[];
      const registrationTypes=hasRegistration?[{
        name:values.typeName||'Pendaftaran umum',
        paid:form.querySelector('[name=paid]').checked,
        price:values.price||null, quota:values.quota||null, closeHours:values.closeHours||12, fields
      }]:[];
      delete values.qrisImage;
      const created=await api('/api/events',{method:'POST',body:{...values,registrationTypes}});
      if (paid && created.registrationTypeIds?.[0]) { const uploadData=new FormData(); uploadData.append('proof',qrisFile); await api('/api/registration-types/'+created.registrationTypeIds[0]+'/qris',{method:'POST',body:uploadData}); }
      closeDialog(); notify('Acara berhasil diterbitkan.'); state.page='organizer'; await reloadActivePage();
    } else if (type==='checkin') {
      const result=await api('/api/events/'+form.dataset.event+'/check-in',{method:'POST',body:{code:values.code}});
      notify(result.message); await reloadActivePage();
    } else if (type==='report') {
      await api('/api/reports',{method:'POST',body:{targetType:form.dataset.type,targetId:Number(form.dataset.id),reason:values.reason}});
      closeDialog(); notify('Laporan dikirim ke admin.');
    } else if (type==='profile') {
      await api('/api/profile',{method:'PATCH',body:values});
      const session=await api('/api/session'); state.user=session.user; closeDialog(); await refresh();
    } else if (type==='password') {
      await api('/api/auth/change-password',{method:'POST',body:values});
      const session=await api('/api/session'); state.user=session.user; closeDialog(); notify('Kata sandi diperbarui.');
    } else if (type==='admin-user') {
      await api('/api/admin/users',{method:'POST',body:values});
      closeDialog(); notify('Admin ditambahkan. Akun wajib mengganti kata sandi saat login pertama.'); await reloadActivePage();
    }
  } catch(error) { handleError(error); }
  finally { if (button && button.isConnected) { button.disabled=false; button.textContent=button.dataset.oldText||'Kirim'; } }
});

async function init() {
  const savedTheme=localStorage.getItem('eventart-theme');
  if (savedTheme==='light' || savedTheme==='dark') document.documentElement.dataset.theme=savedTheme;
  try {
    const session=await api('/api/session');
    state.user=session.user; state.csrf=session.csrfToken;
    await loadCommon();
    render();
  } catch(error) {
    app.innerHTML='<div class="boot"><span class="brand-mark">E</span><h2>EventArt tidak dapat terhubung</h2><p>' + esc(error.message) + '</p><button class="primary-button" data-action="reload">Coba lagi</button></div>';
  }
}
init();

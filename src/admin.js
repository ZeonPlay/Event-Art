/** Area admin (dummy). Setiap tindakan wajib beralasan dan dicatat di log moderasi. */
import { samplePosts } from './data/posts.js';
import { db, persist, newId, logModeration, restoreUserPosts, ROLE_LABEL } from './core/store.js';
import { escapeHtml, toast, askReason } from './core/dom.js';

restoreUserPosts(samplePosts);

const root = document.getElementById('adminRoot');
let tab = 'verifikasi';

const when = ts => new Date(ts).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const actor = () => ROLE_LABEL[db.adminRole];
const button = (action, id, label, style = 'button-secondary') =>
  `<button type="button" class="${style} button-small" data-action="${action}" data-id="${escapeHtml(id)}">${label}</button>`;

const STATUS = { menunggu: 'Menunggu', disetujui: 'Disetujui', ditolak: 'Ditolak', ditolak_permanen: 'Ditolak permanen' };

function verifikasiHtml() {
  if (!db.verifRequests.length) return '<p class="muted">Belum ada pengajuan. Kirim dari halaman Profil dalam mode Pengguna.</p>';
  return [...db.verifRequests].reverse().map(request => `<article class="org-reg">
    <div class="org-reg-head"><div><strong>${escapeHtml(request.name)}</strong><small class="muted">${escapeHtml(request.handle)} · ${when(request.ts)}</small></div><span class="org-badge">${STATUS[request.status]}</span></div>
    <p>${escapeHtml(request.description)}</p>
    <div class="org-proof"><img src="${escapeHtml(request.proofImage)}" alt="Bukti kegiatan"></div>
    ${request.status === 'menunggu' ? `<div class="org-actions">${button('verif-ok', request.id, 'Setujui', 'button-primary')}${button('verif-no', request.id, 'Tolak')}${button('verif-ban', request.id, 'Tolak permanen')}</div>` : ''}
  </article>`).join('');
}

function laporanHtml() {
  if (!db.reports.length) return '<p class="muted">Belum ada laporan.</p>';
  return [...db.reports].reverse().map(report => {
    const open = report.status === 'baru' && !db.hiddenPosts[report.postId];
    const state = db.hiddenPosts[report.postId] ? 'Postingan disembunyikan' : report.status === 'baru' ? 'Baru' : 'Ditutup';
    return `<article class="org-reg">
      <div class="org-reg-head"><div><strong>${escapeHtml(report.author)}</strong><small class="muted">${when(report.ts)}</small></div><span class="org-badge">${state}</span></div>
      <p>${escapeHtml(report.excerpt)}</p><p class="muted">Alasan pelapor: ${escapeHtml(report.reason)}</p>
      ${open ? `<div class="org-actions">${button('hide', report.id, 'Sembunyikan postingan', 'button-primary')}${button('dismiss', report.id, 'Tutup tanpa tindakan')}</div>` : ''}
    </article>`;
  }).join('');
}

function accountNames() {
  return [...new Set([db.profile.name, ...samplePosts.map(post => post.name)])];
}

function akunHtml() {
  return accountNames().map(name => {
    const off = db.deactivated[name];
    return `<div class="org-type"><div><strong>${escapeHtml(name)}</strong><small class="muted">${off ? 'Nonaktif · ' + escapeHtml(off.reason) : 'Aktif'}</small></div>${off ? button('activate', name, 'Aktifkan lagi') : button('deactivate', name, 'Nonaktifkan')}</div>`;
  }).join('') + '<p class="muted org-note">Akun nonaktif tidak bisa melakukan apa pun. Di dummy, ini hanya terasa pada akun lokal.</p>';
}

function logHtml() {
  if (!db.modLog.length) return '<p class="muted">Belum ada tindakan.</p>';
  return [...db.modLog].reverse().map(entry => `<article class="org-reg"><strong>${escapeHtml(entry.action)}: ${escapeHtml(entry.target)}</strong><small class="muted">${escapeHtml(entry.actor)} · ${when(entry.ts)}</small><p>Alasan: ${escapeHtml(entry.reason)}</p></article>`).join('');
}

function adminHtml() {
  const list = db.admins.map(admin => `<div class="org-type"><div><strong>${escapeHtml(admin.name)}</strong><small class="muted">${escapeHtml(admin.email)}</small></div></div>`).join('');
  return `<div class="org-type"><div><strong>Zeon</strong><small class="muted">zeonplaychannel@gmail.com · Super Admin</small></div></div>${list}
    <form id="addAdmin"><div class="field"><label for="adminName">Nama</label><input id="adminName" required maxlength="60"></div><div class="field"><label for="adminEmail">Email</label><input id="adminEmail" type="email" required maxlength="120"></div><button class="button-primary" type="submit">Tambah admin</button></form>`;
}

const TABS = {
  verifikasi: ['Verifikasi', verifikasiHtml],
  laporan: ['Laporan', laporanHtml],
  akun: ['Akun', akunHtml],
  log: ['Log moderasi', logHtml],
  admin: ['Tambah admin', adminHtml]
};

function render() {
  if (!db.adminRole) {
    root.innerHTML = '<div class="org-empty"><p>Area khusus admin.</p><button type="button" class="button-primary" data-action="enter">Masuk sebagai Super Admin (dummy)</button></div>';
    return;
  }
  if (tab === 'admin' && db.adminRole !== 'super_admin') tab = 'verifikasi';
  const tabs = Object.entries(TABS)
    .filter(([key]) => key !== 'admin' || db.adminRole === 'super_admin')
    .map(([key, [label]]) => `<button type="button" class="org-tab${tab === key ? ' active' : ''}" data-action="tab" data-id="${key}">${label}</button>`).join('');
  root.innerHTML = `<div class="org-manage"><p class="muted">Masuk sebagai ${actor()}</p><div class="org-tabs">${tabs}</div>${TABS[tab][1]()}</div>`;
}

function record(action, target, reason) {
  logModeration({ actor: actor(), action, target, reason });
  persist();
  render();
  toast(action);
}

root.addEventListener('click', async event => {
  const element = event.target.closest('[data-action]');
  if (!element) return;
  const { action, id } = element.dataset;
  if (action === 'enter') { db.adminRole = 'super_admin'; db.verified = false; persist(); return render(); }
  if (action === 'tab') { tab = id; return render(); }
  if (!db.adminRole) return;

  const reason = await askReason({ title: element.textContent, confirmLabel: element.textContent });
  if (!reason) return;

  if (action.startsWith('verif-')) {
    const request = db.verifRequests.find(item => item.id === id);
    if (!request || request.status !== 'menunggu') return;
    request.status = action === 'verif-ok' ? 'disetujui' : action === 'verif-no' ? 'ditolak' : 'ditolak_permanen';
    request.reviewReason = reason;
    if (action === 'verif-ok' && request.mine) db.verified = true;
    record(`Verifikasi: ${STATUS[request.status]}`, request.name, reason);
  } else if (action === 'hide' || action === 'dismiss') {
    const report = db.reports.find(item => item.id === id);
    if (!report || report.status !== 'baru') return;
    if (action === 'hide') db.hiddenPosts[report.postId] = { reason, ts: Date.now(), by: actor() };
    report.status = 'ditutup';
    record(action === 'hide' ? 'Postingan disembunyikan' : 'Laporan ditutup', report.author, reason);
  } else if (action === 'activate') {
    if (!db.deactivated[id]) return;
    delete db.deactivated[id];
    record('Akun diaktifkan lagi', id, reason);
  } else if (action === 'deactivate') {
    if (db.deactivated[id]) return;
    db.deactivated[id] = { reason, ts: Date.now(), by: actor() };
    record('Akun dinonaktifkan', id, reason);
  }
});

root.addEventListener('submit', async event => {
  event.preventDefault();
  if (db.adminRole !== 'super_admin') return;
  const name = document.getElementById('adminName').value.trim();
  const email = document.getElementById('adminEmail').value.trim().toLowerCase();
  if (!name || !email) return toast('Nama dan email wajib diisi');
  if (email === 'zeonplaychannel@gmail.com' || db.admins.some(admin => admin.email === email)) return toast('Email itu sudah menjadi admin');
  const reason = await askReason({ title: 'Tambah admin', confirmLabel: 'Tambah' });
  if (!reason) return;
  db.admins.push({ id: newId('ad'), name, email, ts: Date.now() });
  record('Admin ditambahkan', email, reason);
});

window.addEventListener('storage', () => location.reload());
render();

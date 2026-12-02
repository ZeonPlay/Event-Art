/** Area admin. Setiap tindakan wajib beralasan dan dicatat di log moderasi (di server). */
import { api, kirim, aturPenanganSesi } from './core/api.js';
import { sesi, muatSesi, ROLE_LABEL, adalahAdmin } from './core/store.js';
import { escapeHtml, toast, askReason } from './core/dom.js';
import { tanggalJam } from './core/waktu.js';
import { openAuth, openGantiSandi, handleSessionError, logout } from './features/auth.js';

aturPenanganSesi(handleSessionError);
try {
  const tema = localStorage.getItem('eventart-tema');
  if (tema) document.documentElement.dataset.theme = tema;
} catch { /* abaikan */ }

const root = document.getElementById('adminRoot');
let tab = 'verifikasi';
let cariAkun = '';

const button = (action, id, label, style = 'button-secondary', extra = '') =>
  `<button type="button" class="${style} button-small" data-action="${action}" data-id="${escapeHtml(id)}"${extra}>${label}</button>`;

const STATUS_VERIF = { menunggu: 'Menunggu', disetujui: 'Disetujui', ditolak: 'Ditolak', ditolak_permanen: 'Ditolak permanen' };
const STATUS_LAPORAN = { baru: 'Baru', ditutup: 'Ditutup' };
const TINDAKAN = {
  verifikasi_disetujui: 'Verifikasi disetujui', verifikasi_ditolak: 'Verifikasi ditolak',
  verifikasi_ditolak_permanen: 'Verifikasi ditolak permanen', postingan_disembunyikan: 'Postingan disembunyikan',
  laporan_ditutup: 'Laporan ditutup', akun_dinonaktifkan: 'Akun dinonaktifkan', akun_diaktifkan: 'Akun diaktifkan',
  admin_ditambahkan: 'Admin ditambahkan'
};

async function verifikasiHtml() {
  const { pengajuan } = await api('/admin/verifikasi');
  if (!pengajuan.length) return '<p class="muted">Belum ada pengajuan.</p>';
  return pengajuan.map(v => `<article class="org-reg">
    <div class="org-reg-head"><div><strong>${escapeHtml(v.nama)}</strong><small class="muted">@${escapeHtml(v.username)} · ${tanggalJam(v.dibuat_pada)}</small></div><span class="org-badge">${STATUS_VERIF[v.status]}</span></div>
    <p>${escapeHtml(v.deskripsi)}</p>
    <div class="org-proof"><a href="${escapeHtml(v.bukti)}" target="_blank" rel="noopener"><img src="${escapeHtml(v.bukti)}" alt="Bukti kegiatan"></a></div>
    ${v.status === 'menunggu'
      ? `<div class="org-actions">${button('verif', v.id, 'Setujui', 'button-primary', ' data-keputusan="disetujui"')}${button('verif', v.id, 'Tolak', 'button-secondary', ' data-keputusan="ditolak"')}${button('verif', v.id, 'Tolak permanen', 'button-secondary', ' data-keputusan="ditolak_permanen"')}</div>`
      : `<p class="muted">Ditinjau ${escapeHtml(v.peninjau || '-')}: ${escapeHtml(v.alasan_tinjauan || '')}</p>`}
  </article>`).join('');
}

async function laporanHtml() {
  const { laporan } = await api('/admin/laporan');
  if (!laporan.length) return '<p class="muted">Belum ada laporan.</p>';
  return laporan.map(l => `<article class="org-reg">
    <div class="org-reg-head"><div><strong>${escapeHtml(l.penulis_nama)} (@${escapeHtml(l.penulis_username)})</strong><small class="muted">Dilaporkan @${escapeHtml(l.pelapor)} · ${tanggalJam(l.dibuat_pada)}</small></div><span class="org-badge">${l.disembunyikan ? 'Postingan disembunyikan' : STATUS_LAPORAN[l.status]}</span></div>
    <p>${escapeHtml(l.cuplikan)}</p><p class="muted">Alasan pelapor: ${escapeHtml(l.alasan)}</p>
    <p><a class="profile-link" href="../#/post/${l.postingan_id}" target="_blank" rel="noopener">Buka postingan</a></p>
    ${l.status === 'baru' ? `<div class="org-actions">${button('laporan', l.id, 'Sembunyikan postingan', 'button-primary', ' data-tindakan="sembunyikan"')}${button('laporan', l.id, 'Tutup tanpa tindakan', 'button-secondary', ' data-tindakan="tutup"')}</div>` : ''}
  </article>`).join('');
}

async function akunHtml() {
  const { pengguna } = await api('/admin/pengguna?q=' + encodeURIComponent(cariAkun));
  const rows = pengguna.map(p => {
    const bisa = p.id !== sesi.pengguna.id && p.peran !== 'super_admin' && (p.peran !== 'admin' || sesi.pengguna.peran === 'super_admin');
    const aksi = !bisa ? '' : p.aktif ? button('status', p.id, 'Nonaktifkan', 'button-secondary', ' data-aktif="0"') : button('status', p.id, 'Aktifkan lagi', 'button-secondary', ' data-aktif="1"');
    return `<div class="org-type"><div><strong>${escapeHtml(p.nama)} <small class="muted" style="display:inline">@${escapeHtml(p.username)}</small></strong><small class="muted">${escapeHtml(p.email)} · ${ROLE_LABEL[p.peran]} · ${p.aktif ? 'Aktif' : 'Nonaktif'}</small></div>${aksi}</div>`;
  }).join('');
  return `<form id="cariAkun" class="org-checkin"><div class="field"><label for="cariAkunInput">Cari nama, username, atau email</label><input id="cariAkunInput" value="${escapeHtml(cariAkun)}"></div><button class="button-secondary" type="submit">Cari</button></form>${rows || '<p class="muted">Tidak ada akun.</p>'}<p class="muted org-note">Akun nonaktif tidak bisa masuk atau melakukan apa pun, dan postingannya disembunyikan.</p>`;
}

async function logHtml() {
  const { log } = await api('/admin/log');
  if (!log.length) return '<p class="muted">Belum ada tindakan.</p>';
  return log.map(g => `<article class="org-reg"><strong>${TINDAKAN[g.tindakan]}${g.sasaran_username ? ': @' + escapeHtml(g.sasaran_username) : ''}</strong><small class="muted" style="display:block">${escapeHtml(g.admin_nama)} (${ROLE_LABEL[g.admin_peran]}) · ${tanggalJam(g.dibuat_pada)}</small><p>Alasan: ${escapeHtml(g.alasan)}</p></article>`).join('');
}

async function adminHtml() {
  const { admin } = await api('/admin/admin');
  const list = admin.map(a => `<div class="org-type"><div><strong>${escapeHtml(a.nama)}</strong><small class="muted">@${escapeHtml(a.username)} · ${escapeHtml(a.email)} · ${ROLE_LABEL[a.peran]}${a.aktif ? '' : ' · nonaktif'}</small></div></div>`).join('');
  return `${list}<h4>Tambah admin</h4><form id="addAdmin"><div class="field"><label for="adminName">Nama</label><input id="adminName" required maxlength="60"></div><div class="field"><label for="adminUsername">Username</label><input id="adminUsername" required maxlength="24" pattern="[A-Za-z0-9._]{3,24}"></div><div class="field"><label for="adminEmail">Email</label><input id="adminEmail" type="email" required maxlength="120"></div><button class="button-primary" type="submit">Tambah admin</button></form><p class="muted org-note">Admin baru mendapat kata sandi sementara yang wajib diganti saat login pertama. Admin memakai akun terpisah untuk ikut acara.</p>`;
}

const TABS = {
  verifikasi: ['Verifikasi', verifikasiHtml],
  laporan: ['Laporan', laporanHtml],
  akun: ['Akun', akunHtml],
  log: ['Log moderasi', logHtml],
  admin: ['Admin', adminHtml]
};

async function render() {
  if (!sesi.pengguna) {
    root.innerHTML = '<div class="org-empty"><p>Area khusus admin. Masuk dengan akun admin.</p><button type="button" class="button-primary" data-action="masuk">Masuk</button></div>';
    return;
  }
  if (!adalahAdmin()) {
    root.innerHTML = '<div class="org-empty"><p>Akun ini bukan admin.</p><a class="profile-link" href="../">Kembali ke EventArt</a></div>';
    return;
  }
  if (sesi.pengguna.wajib_ganti_sandi) return openGantiSandi(true);
  if (tab === 'admin' && sesi.pengguna.peran !== 'super_admin') tab = 'verifikasi';
  const tabs = Object.entries(TABS)
    .filter(([key]) => key !== 'admin' || sesi.pengguna.peran === 'super_admin')
    .map(([key, [label]]) => `<button type="button" class="org-tab${tab === key ? ' active' : ''}" data-action="tab" data-id="${key}">${label}</button>`).join('');
  let body;
  try {
    body = await TABS[tab][1]();
  } catch (error) {
    body = `<p class="muted">${escapeHtml(error.message)}</p>`;
  }
  root.innerHTML = `<div class="org-manage"><p class="muted">Masuk sebagai ${escapeHtml(sesi.pengguna.nama)} (${ROLE_LABEL[sesi.pengguna.peran]}) · <button type="button" class="org-back" data-action="keluar">Keluar</button></p><div class="org-tabs">${tabs}</div>${body}</div>`;
}

root.addEventListener('click', async event => {
  const element = event.target.closest('[data-action]');
  if (!element) return;
  const { action, id } = element.dataset;
  if (action === 'masuk') return openAuth('masuk');
  if (action === 'keluar') return logout();
  if (action === 'tab') { tab = id; return render(); }

  const reason = await askReason({ title: element.textContent, confirmLabel: element.textContent });
  if (!reason) return;
  try {
    if (action === 'verif') await kirim(`/admin/verifikasi/${id}`, { keputusan: element.dataset.keputusan, alasan: reason });
    if (action === 'laporan') await kirim(`/admin/laporan/${id}`, { tindakan: element.dataset.tindakan, alasan: reason });
    if (action === 'status') await kirim(`/admin/pengguna/${id}/status`, { aktif: element.dataset.aktif === '1', alasan: reason });
    toast('Tindakan dicatat di log moderasi');
  } catch (error) {
    toast(error.message);
  }
  render();
});

root.addEventListener('submit', async event => {
  event.preventDefault();
  if (event.target.id === 'cariAkun') {
    cariAkun = document.getElementById('cariAkunInput').value.trim();
    return render();
  }
  if (event.target.id !== 'addAdmin') return;
  const body = {
    nama: document.getElementById('adminName').value.trim(),
    username: document.getElementById('adminUsername').value.trim().toLowerCase(),
    email: document.getElementById('adminEmail').value.trim()
  };
  const alasan = await askReason({ title: 'Tambah admin', confirmLabel: 'Tambah' });
  if (!alasan) return;
  try {
    const hasil = await kirim('/admin/admin', { ...body, alasan });
    await render();
    root.insertAdjacentHTML('afterbegin', `<div class="notice">Admin @${escapeHtml(body.username)} dibuat. Kata sandi sementara: <code>${escapeHtml(hasil.kata_sandi_sementara)}</code>. Berikan secara pribadi; ini hanya tampil sekali.</div>`);
  } catch (error) {
    toast(error.message);
  }
});

try {
  await muatSesi();
} catch (error) {
  toast(error.message);
}
render();

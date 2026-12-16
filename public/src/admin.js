/** Area admin. Setiap tindakan wajib beralasan dan dicatat di log moderasi (di server). */
import { api, kirim, aturPenanganSesi } from './core/api.js';
import { sesi, muatSesi, ROLE_LABEL, adalahAdmin } from './core/store.js';
import { escapeHtml, toast, askReason, icon, LOGO, lencana, avatarHtml, fitScreen } from './core/dom.js';
import { kerangka } from './core/kerangka.js';
import { tanggalJam } from './core/waktu.js';
import { openAuth, openGantiSandi, handleSessionError } from './features/auth.js';
import { pasangTutorialAdmin } from './features/tutorial-admin.js';

aturPenanganSesi(handleSessionError);
try {
  const tema = localStorage.getItem('eventart-tema');
  if (tema) document.documentElement.dataset.theme = tema;
} catch { /* abaikan */ }

/* Skala sama dengan situs utama. */
fitScreen();
window.addEventListener('resize', fitScreen);


const root = document.getElementById('adminRoot');
let tab = 'verifikasi';
let cariAkun = '';
let cariCalon = '';

/** Nama ikon di sprite assets/ikon.svg untuk tiap kunci admin. */
const IKON_ADMIN = {
  verifikasi: 'check-circle', laporan: 'report', akun: 'group', log: 'history', admin: 'shield',
  kembali: 'arrow-back', cari: 'search', buka: 'open-new'
};
const ikon = nama => icon(IKON_ADMIN[nama] || nama, 'material-icon ico');
const button = (action, id, label, style = 'button-secondary', extra = '') =>
  `<button type="button" class="${style}" data-action="${action}" data-id="${escapeHtml(id)}"${extra}>${label}</button>`;
const status = (label, nada = '') => `<span class="adm-status${nada ? ' is-' + nada : ''}">${escapeHtml(label)}</span>`;
const alasan = (judul, teks) => `<div class="adm-reason"><span class="adm-meta">${escapeHtml(judul)}</span><p>${escapeHtml(teks || '-')}</p></div>`;
const kosong = teks => `<div class="adm-empty">${teks}</div>`;

const STATUS_VERIF = {
  menunggu: ['Menunggu', 'wait'], disetujui: ['Disetujui', 'ok'],
  ditolak: ['Ditolak', 'bad'], ditolak_permanen: ['Ditolak permanen', 'bad']
};
const TINDAKAN = {
  verifikasi_disetujui: 'Verifikasi disetujui', verifikasi_ditolak: 'Verifikasi ditolak',
  verifikasi_ditolak_permanen: 'Verifikasi ditolak permanen', postingan_disembunyikan: 'Postingan disembunyikan', postingan_ditampilkan: 'Postingan ditampilkan lagi', postingan_dihapus: 'Postingan dihapus',
  laporan_ditutup: 'Laporan ditutup', akun_dinonaktifkan: 'Akun dinonaktifkan', akun_diaktifkan: 'Akun diaktifkan',
  admin_ditambahkan: 'Dijadikan admin', admin_dicabut: 'Admin dicabut'
};

/** Jumlah antrean yang belum ditangani, untuk sidebar. Dimuat ulang setelah setiap tindakan. */
const antrean = { verifikasi: 0, laporan: 0 };
let antreanDimuat = false;
async function muatAntrean() {
  antreanDimuat = true;
  try {
    const [{ pengajuan }, { laporan }] = await Promise.all([api('/admin/verifikasi'), api('/admin/laporan')]);
    antrean.verifikasi = pengajuan.filter(v => v.status === 'menunggu').length;
    antrean.laporan = laporan.filter(l => l.status === 'baru').length;
  } catch { /* jumlah hanya pelengkap */ }
}

/** Teks aman dengan tautan yang bisa diklik (mis. akun media sosial di deskripsi pengajuan). */
const POLA_TAUTAN = /\b(?:https?:\/\/|www\.)[^\s<]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|id|net|org|io|me|art|xyz)\/[^\s<]*/gi;
const tautkan = teks => escapeHtml(teks || '').replace(POLA_TAUTAN, cocok => {
  const sisa = cocok.match(/[.,)!?]+$/)?.[0] || '';
  const url = sisa ? cocok.slice(0, -sisa.length) : cocok;
  const href = /^https?:/i.test(url) ? url : 'https://' + url;
  return `<a href="${href}" target="_blank" rel="noopener noreferrer">${url}</a>${sisa}`;
});

const kelompok = (judul, isi) => isi.length ? `<h2 class="adm-section-label">${judul}</h2><div class="adm-stack">${isi.join('')}</div>` : '';

async function verifikasiHtml() {
  const { pengajuan } = await api('/admin/verifikasi');
  const kartu = v => {
    const [label, nada] = STATUS_VERIF[v.status];
    const tunggu = v.status === 'menunggu';
    const ditinjau = `Ditinjau ${v.peninjau || '-'}${v.ditinjau_pada ? ' · ' + tanggalJam(v.ditinjau_pada) : ''}`;
    return `<article class="adm-case${tunggu ? '' : ' is-selesai'}">
    <div class="adm-case-main">
      <div class="adm-case-head"><div><strong>${escapeHtml(v.nama)}</strong><span class="adm-meta">@${escapeHtml(v.username)} · diajukan ${tanggalJam(v.dibuat_pada)}</span></div>${status(label, nada)}</div>
      <p class="adm-case-text">${tautkan(v.deskripsi)}</p>
      ${tunggu
        ? `<div class="adm-actions">${button('verif', v.id, 'Setujui', 'button-primary', ' data-keputusan="disetujui"')}${button('verif', v.id, 'Tolak', 'button-secondary', ' data-keputusan="ditolak"')}${button('verif', v.id, 'Tolak permanen', 'adm-danger', ' data-keputusan="ditolak_permanen"')}</div>`
        : alasan(ditinjau, v.alasan_tinjauan)}
    </div>
    <a class="adm-proof" href="${escapeHtml(v.bukti)}" target="_blank" rel="noopener" title="Buka bukti kegiatan"><img src="${escapeHtml(v.bukti)}" alt="Bukti kegiatan dari @${escapeHtml(v.username)}"><span>Bukti kegiatan ${ikon('buka')}</span></a>
  </article>`;
  };
  const menunggu = pengajuan.filter(v => v.status === 'menunggu');
  const selesai = pengajuan.filter(v => v.status !== 'menunggu');
  return {
    sub: `${menunggu.length} menunggu tinjauan · ${selesai.length} sudah ditinjau`,
    html: pengajuan.length
      ? kelompok('Menunggu', menunggu.map(kartu)) + kelompok('Sudah ditinjau', selesai.map(kartu))
      : kosong('Belum ada pengajuan')
  };
}

async function laporanHtml() {
  const { laporan } = await api('/admin/laporan');
  const kartu = l => {
    const st = l.postingan_dihapus ? status('Postingan dihapus', 'bad') : l.disembunyikan ? status('Postingan disembunyikan', 'bad') : l.status === 'baru' ? status('Baru', 'wait') : status('Ditutup');
    const siapa = l.postingan_dihapus ? 'Postingan sudah dihapus' : `${escapeHtml(l.penulis_nama)} <span class="adm-meta">@${escapeHtml(l.penulis_username)}</span>`;
    const kutipan = l.postingan_dihapus
      ? '<div class="adm-quote"><p class="adm-meta">Isi postingan sudah tidak ada. Laporan ini disimpan sebagai riwayat.</p></div>'
      : `<div class="adm-quote"><p class="adm-case-text">${escapeHtml(l.cuplikan)}</p>${l.gambar ? `<img class="adm-quote-foto" src="${escapeHtml(l.gambar)}" alt="Foto di postingan yang dilaporkan" loading="lazy">` : ''}<a href="/post/${l.postingan_id}" target="_blank" rel="noopener">Buka postingan ${ikon('buka')}</a></div>`;
    return `<article class="adm-case no-side">
    <div class="adm-case-main">
      <div class="adm-case-head"><div><strong>${siapa}</strong><span class="adm-meta">Dilaporkan @${escapeHtml(l.pelapor)} · ${tanggalJam(l.dibuat_pada)}</span></div>${st}</div>
      ${kutipan}
      ${alasan('Alasan pelapor', l.alasan)}
      ${l.status === 'baru' ? `<div class="adm-actions">${l.postingan_dihapus ? '' : button('laporan', l.id, 'Sembunyikan postingan', 'button-primary', ' data-tindakan="sembunyikan"')}${button('laporan', l.id, 'Tutup tanpa tindakan', 'button-secondary', ' data-tindakan="tutup"')}</div>` : ''}
      ${l.bisa_ditampilkan ? `<div class="adm-actions">${button('laporan', l.id, 'Tampilkan lagi', 'button-secondary', ' data-tindakan="tampilkan"')}</div>` : ''}
    </div>
  </article>`;
  };
  const baru = laporan.filter(l => l.status === 'baru');
  const selesai = laporan.filter(l => l.status !== 'baru');
  return {
    sub: `${baru.length} laporan baru · ${selesai.length} sudah ditangani`,
    html: laporan.length
      ? kelompok('Baru', baru.map(kartu)) + kelompok('Sudah ditangani', selesai.map(kartu))
      : kosong('Belum ada laporan')
  };
}

async function akunHtml() {
  const { pengguna } = await api('/admin/pengguna?q=' + encodeURIComponent(cariAkun));
  const rows = pengguna.map(p => {
    const bisa = p.id !== sesi.pengguna.id && p.peran !== 'super_admin' && (p.peran !== 'admin' || sesi.pengguna.peran === 'super_admin');
    const ubahStatus = !bisa ? '' : p.aktif
      ? button('status', p.id, 'Nonaktifkan', 'adm-danger button-small', ' data-aktif="0"')
      : button('status', p.id, 'Aktifkan lagi', 'button-secondary button-small', ' data-aktif="1"');
    const jadikan = sesi.pengguna.peran === 'super_admin' && p.peran === 'pengguna' && p.aktif
      ? button('jadikan-admin', p.id, 'Jadikan admin', 'button-secondary button-small') : '';
    const aksi = jadikan || ubahStatus ? `<div class="adm-row-actions">${jadikan}${ubahStatus}</div>` : '';
    return `<tr><td class="c-nama"><strong>${escapeHtml(p.nama)}</strong><span class="adm-meta">@${escapeHtml(p.username)}</span></td><td class="c-email">${escapeHtml(p.email)}</td><td class="c-peran">${ROLE_LABEL[p.peran]}</td><td class="c-status">${p.aktif ? status('Aktif', 'ok') : status('Nonaktif', 'bad')}</td><td class="end">${aksi}</td></tr>`;
  }).join('');
  const form = `<form id="cariAkun" class="adm-search" role="search"><div class="adm-search-field">${ikon('cari')}<input id="cariAkunInput" value="${escapeHtml(cariAkun)}" placeholder="Nama, username, atau email" aria-label="Cari akun"></div><button class="button-secondary" type="submit">Cari</button></form>`;
  return {
    sub: 'Akun nonaktif tidak bisa masuk atau melakukan apa pun, dan postingannya disembunyikan',
    html: form + (rows
      ? `<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th><span class="visually-hidden">Aksi</span></th></tr></thead><tbody>${rows}</tbody></table></div>`
      : kosong('Tidak ada akun yang cocok'))
  };
}

async function logHtml() {
  const { log } = await api('/admin/log');
  const rows = log.map(g => `<tr><td class="num">${tanggalJam(g.dibuat_pada)}</td><td><strong>${TINDAKAN[g.tindakan]}</strong>${g.sasaran_username ? `<span class="adm-meta">@${escapeHtml(g.sasaran_username)}</span>` : ''}</td><td>${escapeHtml(g.admin_nama)}<span class="adm-meta" style="display:block">${ROLE_LABEL[g.admin_peran]}</span></td><td><div class="adm-reason"><p>${escapeHtml(g.alasan)}</p></div></td></tr>`).join('');
  return {
    sub: 'Setiap tindakan admin beserta alasannya, terbaru di atas',
    html: rows
      ? `<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Waktu</th><th>Tindakan</th><th>Oleh</th><th>Alasan</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : kosong('Belum ada tindakan')
  };
}

async function adminHtml() {
  const [{ admin }, calon] = await Promise.all([
    api('/admin/admin'),
    cariCalon ? api('/admin/pengguna?q=' + encodeURIComponent(cariCalon)) : Promise.resolve(null)
  ]);
  const rows = admin.map(a => {
    const cabut = a.peran === 'admin' && a.id !== sesi.pengguna.id ? button('cabut-admin', a.id, 'Cabut admin', 'adm-danger button-small') : '';
    return `<tr><td class="c-nama"><strong>${escapeHtml(a.nama)}</strong><span class="adm-meta">@${escapeHtml(a.username)}</span></td><td class="c-email">${escapeHtml(a.email)}</td><td class="c-peran">${ROLE_LABEL[a.peran]}</td><td class="c-status">${a.aktif ? status('Aktif', 'ok') : status('Nonaktif', 'bad')}</td><td class="end">${cabut ? `<div class="adm-row-actions">${cabut}</div>` : ''}</td></tr>`;
  }).join('');

  // Hasil pencarian: hanya akun pengguna biasa yang aktif yang bisa dijadikan admin.
  let hasil = '';
  if (calon) {
    const cocok = calon.pengguna.filter(p => p.peran === 'pengguna' && p.aktif);
    const lain = calon.pengguna.length - cocok.length;
    hasil = cocok.length
      ? `<ul class="adm-pick">${cocok.slice(0, 8).map(p => `<li><div><strong>${escapeHtml(p.nama)}</strong><span class="adm-meta">@${escapeHtml(p.username)} · ${escapeHtml(p.email)}</span></div>${button('jadikan-admin', p.id, 'Jadikan admin', 'button-primary button-small')}</li>`).join('')}</ul>`
      : '<p class="adm-meta adm-pick-empty">Tidak ada akun pengguna biasa yang cocok</p>';
    if (lain) hasil += `<p class="adm-meta">${lain} akun lain cocok tapi sudah admin, penyelenggara, atau nonaktif</p>`;
  }
  const form = `<div class="adm-form"><h2>Tambah admin</h2><form id="cariCalon" class="adm-search" role="search"><div class="adm-search-field">${ikon('cari')}<input id="cariCalonInput" value="${escapeHtml(cariCalon)}" placeholder="Nama, username, atau email" aria-label="Cari akun untuk dijadikan admin"></div><button class="button-secondary" type="submit">Cari</button></form>${hasil}<p class="adm-meta">Pilih akun yang sudah terdaftar. Penyelenggara tidak bisa dijadikan admin, dan akun admin tidak bisa mendaftar acara.</p></div>`;
  return {
    sub: `${admin.length} akun admin`,
    html: `<div class="adm-split"><div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th><span class="visually-hidden">Aksi</span></th></tr></thead><tbody>${rows}</tbody></table></div>${form}</div>`
  };
}

const TABS = {
  verifikasi: ['Verifikasi', 'Verifikasi penyelenggara', verifikasiHtml],
  laporan: ['Laporan', 'Laporan postingan', laporanHtml],
  akun: ['Akun', 'Akun', akunHtml],
  log: ['Log moderasi', 'Log moderasi', logHtml, 'Log'],
  admin: ['Admin', 'Admin', adminHtml]
};

const gerbang = (judul, teks, aksi) =>
  `<div class="adm"><main class="adm-gate" style="grid-column:1/-1"><div class="adm-gate-card"><h1>${judul}</h1><p>${teks}</p>${aksi}</div></main></div>`;

let tabTampil = null;   // tab yang sedang ada di layar
let permintaan = 0;   // hanya jawaban permintaan terakhir yang digambar

/** Gambar kerangka halaman admin (menu samping dan judul) dengan `isi` { sub, html }. */
function gambar(isi) {
  const nav = Object.entries(TABS)
    .filter(([key]) => key !== 'admin' || sesi.pengguna.peran === 'super_admin')
    .map(([key, [label, , , pendek]]) => `<button type="button" class="nav-item${tab === key ? ' active' : ''}" data-action="tab" data-id="${key}"${tab === key ? ' aria-current="page"' : ''}>${ikon(key)}<span>${label}</span>${pendek ? `<span class="adm-nav-pendek" aria-hidden="true">${pendek}</span>` : ''}${antrean[key] ? `<small class="adm-count" aria-label="${antrean[key]} belum ditangani">${antrean[key]}</small>` : ''}</button>`).join('');
  const tautanKembali = `<a class="nav-item" href="../">${ikon('kembali')}<span>Kembali ke EventArt</span></a>`;
  root.innerHTML = `<div class="adm">
    <aside class="adm-side">
      <a class="brand" href="../" aria-label="EventArt, halaman utama"><img class="logo" src="${LOGO}" alt="" width="30" height="30"><span class="brand-word" aria-hidden="true">vent<span>art</span></span></a>
      <p class="adm-area-label">Area admin</p>
      <a class="adm-back" href="../">${ikon('kembali')}<span>EventArt</span></a>
      <nav class="nav-list adm-nav" aria-label="Area admin">${nav}</nav>
      <div class="adm-side-foot">${tautanKembali}<div class="profile-chip adm-me">${avatarHtml(sesi.pengguna)}<span><strong><span class="chip-name">${escapeHtml(sesi.pengguna.nama)}</span>${lencana(sesi.pengguna.peran)}</strong><small>${ROLE_LABEL[sesi.pengguna.peran]}</small></span></div></div>
    </aside>
    <main class="adm-main"><div class="adm-main-inner" id="adminMain">
      <header class="adm-page-head"><div><h1>${TABS[tab][1]}</h1>${isi.sub ? `<p>${escapeHtml(isi.sub)}</p>` : ''}</div></header>
      ${isi.html}
    </div></main>
  </div>`;
}

async function render() {
  const nomor = ++permintaan;
  if (!adalahAdmin()) tabTampil = null;
  if (!sesi.pengguna) {
    root.innerHTML = gerbang('Area admin', 'Khusus admin EventArt. Masuk dengan akun admin untuk meninjau pengajuan dan laporan.', '<button type="button" class="button-primary" data-action="masuk">Masuk</button>');
    return;
  }
  if (!adalahAdmin()) {
    root.innerHTML = gerbang('Area admin', 'Akun ini bukan admin.', '<a class="button-secondary" href="../">Kembali ke EventArt</a>');
    return;
  }
  if (sesi.pengguna.wajib_ganti_sandi) return openGantiSandi(true);
  if (tab === 'admin' && sesi.pengguna.peran !== 'super_admin') tab = 'verifikasi';
  if (tabTampil !== tab) { tabTampil = tab; gambar({ sub: '', html: kerangka('kasus') }); }
  if (!antreanDimuat) await muatAntrean();
  if (nomor !== permintaan) return;
  let isi;
  try {
    isi = await TABS[tab][2]();
  } catch (error) {
    isi = { sub: '', html: kosong(escapeHtml(error.message)) };
  }
  if (nomor !== permintaan) return;   // sudah pindah tab selagi menunggu
  gambar(isi);
}

root.addEventListener('click', async event => {
  const element = event.target.closest('[data-action]');
  if (!element) return;
  const { action, id } = element.dataset;
  if (action === 'masuk') return openAuth('masuk');
  if (action === 'tab') { tab = id; await render(); return window.scrollTo(0, 0); }

  const reason = await askReason({ title: element.textContent, confirmLabel: element.textContent });
  if (!reason) return;
  try {
    if (action === 'verif') await kirim(`/admin/verifikasi/${id}`, { keputusan: element.dataset.keputusan, alasan: reason });
    if (action === 'laporan') await kirim(`/admin/laporan/${id}`, { tindakan: element.dataset.tindakan, alasan: reason });
    if (action === 'status') await kirim(`/admin/pengguna/${id}/status`, { aktif: element.dataset.aktif === '1', alasan: reason });
    if (action === 'jadikan-admin') await kirim(`/admin/admin/${id}`, { alasan: reason });
    if (action === 'cabut-admin') await kirim(`/admin/admin/${id}/cabut`, { alasan: reason });
    toast('Tindakan dicatat di log moderasi');
  } catch (error) {
    toast(error.message);
  }
  await muatAntrean();
  render();
});

root.addEventListener('submit', async event => {
  event.preventDefault();
  if (event.target.id === 'cariAkun') {
    cariAkun = document.getElementById('cariAkunInput').value.trim();
    return render();
  }
  if (event.target.id === 'cariCalon') {
    cariCalon = document.getElementById('cariCalonInput').value.trim();
    return render();
  }
});

try {
  await muatSesi();
} catch (error) {
  toast(error.message);
}
await render();
if (adalahAdmin() && !sesi.pengguna.wajib_ganti_sandi) {
  pasangTutorialAdmin(() => {
    cariAkun = cariCalon = '';
    antrean.verifikasi = antrean.laporan = 0;
    antreanDimuat = false;
    tabTampil = null;
    return render();
  });
}

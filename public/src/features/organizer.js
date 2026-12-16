/** Halaman Penyelenggara: daftar acara, pendaftar, cek-in (scan QR), pengaturan, buat dan edit acara. */
import { api, kirim, ubah, ganti, hapus } from '../core/api.js';
import { sesi, muatKategori, NAMA_TIKET } from '../core/store.js';
import { escapeHtml, icon, openModal, closeModal, toast, askReason, compactImageData, confirmDialog, avatarHtml, simpanGulir, tambahRiwayat, tandaHasil } from '../core/dom.js';
import { formatAcaraPendek, nilaiInput, rupiah, jam, relatif, rentangJam } from '../core/waktu.js';

import { kerangka, gagalMuat } from '../core/kerangka.js';

const ZONES = ['WIB', 'WITA', 'WIT'];
/** Tipe jawaban: [nilai di database, label di formulir, penjelasan singkat untuk penyelenggara]. */
const KINDS = [
  ['teks', 'Jawaban singkat', 'Peserta mengetik jawaban, misalnya judul karya.'],
  ['angka', 'Angka', 'Peserta mengisi angka, misalnya umur atau jumlah anggota tim.'],
  ['pilihan', 'Pilih salah satu', 'Peserta memilih satu dari daftar pilihan yang kamu tulis.'],
  ['checkbox', 'Centang persetujuan', 'Peserta mencentang satu kotak, misalnya "Saya setuju dengan aturan lomba".'],
  ['file', 'Unggah file', 'Peserta mengunggah gambar atau PDF, maksimal 5 MB.']
];
/** Pertanyaan siap pakai, supaya penyelenggara tidak perlu memikirkan dari nol. */
const SARAN_PERTANYAAN = [
  { label: 'Judul karya', kind: 'teks' },
  { label: 'No. WhatsApp', kind: 'teks' },
  { label: 'Nama tim', kind: 'teks' },
  { label: 'Jumlah anggota', kind: 'angka' },
  { label: 'Ukuran kaos', kind: 'pilihan', options: 'S, M, L, XL' },
  { label: 'Portofolio', kind: 'file', required: false },
  { label: 'Saya setuju dengan aturan lomba', kind: 'checkbox' }
];
const MAKS_PERTANYAAN = 20;
const JAM_KUNCI_EDIT = 48;

let myEvents = [];
let manageId = null;
let manageTab = 'pendaftar';
let manageData = null;      // { jenis, pendaftar }
let checkinResult = null;
let regFilter = 'semua';
let editJamId = null;

const TAB_KELOLA = ['pendaftar', 'cekin', 'pengaturan'];
/** Simpan posisi di alamat (/organizer, /organizer/12, /organizer/12/cekin) supaya bertahan saat refresh. */
function syncAlamat(push = true) {
  const alamat = manageId ? `/organizer/${manageId}${manageTab !== 'pendaftar' ? '/' + manageTab : ''}` : '/organizer';
  if (location.pathname === alamat) return;
  if (push) { simpanGulir(); tambahRiwayat({}, alamat); }
  else history.replaceState({}, '', alamat);
}

/** Dipanggil router saat halaman Kelola acara dibuka dari alamat. */
export function setOrganizerRoute(id = null, tab = 'pendaftar') {
  const nextId = id ? Number(id) : null;
  if (nextId !== manageId) { regFilter = 'semua'; checkinResult = null; }
  manageId = nextId;
  manageTab = TAB_KELOLA.includes(tab) ? tab : 'pendaftar';
}

const pill = (text, tone = '') => `<span class="og-pill ${tone}">${escapeHtml(text)}</span>`;
const tempat = acara => [acara.tempat, acara.kota, acara.provinsi].filter(Boolean).join(', ');
const sudahLewat = acara => new Date(acara.mulai_pada).getTime() < Date.now();

/** Poster kecil; kalau tidak ada poster, kotak kalender berisi tanggal. */
function thumbHtml(acara, className = 'og-thumb') {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const muted = acara.dibatalkan || sudahLewat(acara) ? ' is-muted' : '';
  return acara.poster
    ? `<span class="${className}${muted}"><img src="${escapeHtml(acara.poster)}" alt="" loading="lazy"></span>`
    : `<span class="${className} is-date${muted}" aria-hidden="true"><small>${w.bulan}</small><strong>${w.tanggal}</strong></span>`;
}

function statusAcara(acara) {
  if (acara.dibatalkan) return pill('Dibatalkan', 'bad');
  if (sudahLewat(acara)) return pill('Selesai');
  return pill(acara.pakai_tiket ? 'Pakai tiket' : 'Bebas datang');
}

/* ---------- Daftar acara (Kelola acara) ---------- */

function cardHtml(acara) {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const menunggu = acara.jumlah_menunggu
    ? `<span class="og-wait" title="Pendaftar menunggu persetujuan">${acara.jumlah_menunggu} menunggu persetujuan</span>` : '';
  return `<button type="button" class="og-card" data-org="manage" data-id="${acara.id}">
    ${thumbHtml(acara)}
    <span class="og-card-main"><strong>${escapeHtml(acara.judul)}</strong><span class="og-line">${icon('event')}${escapeHtml(w.teks)}</span><span class="og-line">${icon('location')}${escapeHtml([acara.tempat, acara.kota].filter(Boolean).join(', '))}</span><span class="og-tags">${menunggu}${statusAcara(acara)}</span></span>
    <span class="og-card-side">${icon('chevron', 'material-icon og-chev')}</span>
  </button>`;
}

function listHtml() {
  const akanDatang = myEvents.filter(acara => !acara.dibatalkan && !sudahLewat(acara))
    .sort((a, b) => new Date(a.mulai_pada) - new Date(b.mulai_pada));
  const lainnya = myEvents.filter(acara => !akanDatang.includes(acara));
  const menunggu = myEvents.reduce((jumlah, acara) => jumlah + (acara.jumlah_menunggu || 0), 0);
  const create = `<button class="button-primary og-create" type="button" data-org="create">${icon('add', 'material-icon')}<span>Buat acara</span></button>`;
  if (!myEvents.length) {
    return `<div class="og-wrap"><div class="og-empty"><span class="og-empty-icon">${icon('event', 'material-icon')}</span><h3>Belum ada acara</h3><p>Acara yang kamu buat muncul di sini dan di halaman Acara.</p>${create}</div></div>`;
  }
  const stat = (angka, label, tone = '') => `<div class="og-stat ${tone}"><strong>${angka}</strong><span>${label}</span></div>`;
  const section = (judul, items) => items.length ? `<h2 class="og-section">${judul}<span>${items.length}</span></h2><div class="og-list">${items.map(cardHtml).join('')}</div>` : '';
  return `<div class="og-wrap">
    <div class="og-top"><div class="og-stats">${stat(akanDatang.length, 'Akan datang')}${stat(menunggu, 'Menunggu persetujuan', menunggu ? 'is-wait' : '')}${stat(myEvents.length, 'Total acara')}</div>${create}</div>
    ${section('Akan datang', akanDatang)}${section('Selesai dan dibatalkan', lainnya)}
  </div>`;
}

/* ---------- Kelola satu acara ---------- */

const STATUS_DAFTAR = {
  menunggu_approval: ['Menunggu', 'wait'],
  disetujui: ['Disetujui', 'ok'],
  ditolak: ['Ditolak', 'bad']
};

function regRowHtml(reg, acara) {
  const paid = reg.harga != null;
  const answers = reg.jawaban.map(answer => {
    const value = answer.berkas
      ? `<a href="${escapeHtml(answer.berkas)}" target="_blank" rel="noopener">Lihat berkas</a>`
      : escapeHtml(answer.nilai ?? '-');
    return `<div><dt>${escapeHtml(answer.label)}</dt><dd>${value}</dd></div>`;
  }).join('');
  const proof = paid
    ? (reg.bukti_bayar
      ? `<a class="og-proof" href="${escapeHtml(reg.bukti_bayar)}" target="_blank" rel="noopener" title="Buka bukti pembayaran"><img src="${escapeHtml(reg.bukti_bayar)}" alt="Bukti pembayaran ${escapeHtml(reg.nama_tampil)}"><span>Bukti bayar</span></a>`
      : `<span class="og-proof is-missing"><span>Tanpa bukti</span></span>`)
    : '';
  const [label, tone] = STATUS_DAFTAR[reg.status] || [reg.status, ''];
  let ticket = '';
  if (reg.status === 'disetujui' && reg.kode) {
    ticket = `<div class="og-ticket"><code>${escapeHtml(reg.kode)}</code>${reg.cekin_pada ? pill(`Cek-in ${jam(reg.cekin_pada)}`, 'ok') : '<span class="muted">Belum cek-in</span>'}</div>`;
  }
  const reason = reg.alasan_penolakan ? `<p class="og-reason">Alasan: ${escapeHtml(reg.alasan_penolakan)}</p>` : '';
  const actions = reg.status === 'menunggu_approval' && !acara.dibatalkan   // acara batal: tidak bisa disetujui atau ditolak lagi
    ? `<div class="og-reg-actions">${paid ? '<small class="muted">Cek dulu uangnya sudah masuk sebelum menyetujui.</small>' : ''}<button class="button-secondary button-small" type="button" data-org="reject" data-reg="${reg.id}">Tolak</button><button class="button-primary button-small" type="button" data-org="approve" data-reg="${reg.id}" data-paid="${paid ? 1 : 0}">Setujui</button></div>`
    : '';
  return `<article class="og-reg${reg.status === 'menunggu_approval' ? ' is-wait' : ''}">
    <div class="og-reg-head">${avatarHtml({ id: reg.pengguna_id ?? reg.id, nama: reg.nama_tampil, foto: reg.foto }, { kelas: 'small' })}<div class="og-reg-who"><strong>${escapeHtml(reg.nama_tampil)}</strong><small>@${escapeHtml(reg.username)} · ${relatif(reg.dibuat_pada, true)}</small></div>${pill(label, tone)}</div>
    <div class="og-reg-body"><div class="og-reg-info"><p class="og-reg-type">${escapeHtml(reg.jenis_nama)} · ${paid ? rupiah(reg.harga) : 'Gratis'}</p>${answers ? `<dl class="og-answers">${answers}</dl>` : ''}${ticket}${reason}</div>${proof}</div>
    ${actions}
  </article>`;
}

function pendaftarHtml(acara) {
  if (!acara.jumlah_jenis) return emptyHtml('group', 'Acara bebas datang', 'Pengunjung tidak mendaftar, tidak mendapat tiket, dan tidak dicatat.');
  const semua = manageData.pendaftar;
  if (!semua.length) return emptyHtml('group', 'Belum ada pendaftar', 'Pendaftar baru akan muncul di sini untuk kamu setujui.');
  const hitung = status => semua.filter(reg => reg.status === status).length;
  const filters = [['semua', 'Semua', semua.length], ['menunggu_approval', 'Menunggu', hitung('menunggu_approval')], ['disetujui', 'Disetujui', hitung('disetujui')], ['ditolak', 'Ditolak', hitung('ditolak')]];
  const chips = `<div class="og-chips" role="group" aria-label="Saring pendaftar">${filters.map(([key, label, n]) => `<button type="button" class="og-chip${regFilter === key ? ' active' : ''}" aria-pressed="${regFilter === key}" data-org="filter" data-filter="${key}">${label}<span>${n}</span></button>`).join('')}</div>`;
  const urut = [...semua].sort((a, b) => (a.status === 'menunggu_approval' ? 0 : 1) - (b.status === 'menunggu_approval' ? 0 : 1));
  const shown = regFilter === 'semua' ? urut : urut.filter(reg => reg.status === regFilter);
  return chips + (shown.length ? `<div class="og-regs">${shown.map(reg => regRowHtml(reg, acara)).join('')}</div>` : '<p class="og-none">Tidak ada pendaftar dengan status ini.</p>');
}

const emptyHtml = (ikon, judul, teks) => `<div class="og-empty is-small"><span class="og-empty-icon">${icon(ikon, 'material-icon')}</span><h3>${judul}</h3><p>${teks}</p></div>`;

const isiHasil = () => `${tandaHasil(checkinResult.tone)}<span><strong>${escapeHtml(checkinResult.title)}</strong><span>${escapeHtml(checkinResult.detail)}</span></span>`;

function resultHtml() {
  if (!checkinResult) return '';
  return `<div class="og-result ${checkinResult.tone}" role="status">${isiHasil()}</div>`;
}

/** Hasil cek-in besar di atas gambar kamera, supaya langsung terlihat tanpa melihat ke bawah. */
let jedaHasil;
function hasilDiKamera() {
  const box = document.querySelector('.og-viewfinder');
  if (!box || !checkinResult) return;
  box.querySelector('.og-hasil')?.remove();
  const el = document.createElement('div');
  el.className = `og-hasil ${checkinResult.tone}`;
  el.innerHTML = isiHasil();
  box.append(el);
  clearTimeout(jedaHasil);
  jedaHasil = setTimeout(() => { el.classList.add('is-pergi'); setTimeout(() => el.remove(), 250); }, 2200);
}

function progressHtml() {
  const approved = manageData.pendaftar.filter(reg => reg.status === 'disetujui');
  const done = approved.filter(reg => reg.cekin_pada).length;
  const persen = approved.length ? Math.round(done / approved.length * 100) : 0;
  return `<div class="og-progress"><div class="og-progress-head"><strong>${done}<span> / ${approved.length}</span></strong><span>tiket sudah cek-in</span></div><div class="og-bar"><i style="width:${persen}%"></i></div></div>`;
}

function cekinHtml(acara) {
  if (!acara.jumlah_jenis) return emptyHtml('ticket', 'Tidak ada cek-in', 'Acara ini bebas datang, jadi tidak ada tiket yang perlu dipindai.');
  const approved = manageData.pendaftar.filter(reg => reg.status === 'disetujui');
  const done = approved.filter(reg => reg.cekin_pada).sort((a, b) => new Date(b.cekin_pada) - new Date(a.cekin_pada));
  const recent = done.slice(0, 8).map(reg => `<li>${avatarHtml({ id: reg.pengguna_id ?? reg.id, nama: reg.nama_tampil, foto: reg.foto }, { kelas: 'small' })}<span><strong>${escapeHtml(reg.nama_tampil)}</strong><small>${escapeHtml(reg.jenis_nama)}</small></span><b>${jam(reg.cekin_pada)}</b></li>`).join('');
  return `<div class="og-checkin">
    ${progressHtml()}
    <div class="og-scan">
      <button class="og-scan-btn" type="button" data-org="scan">${icon('camera', 'material-icon')}<span><strong>Scan QR tiket</strong><small>Arahkan kamera ke QR di tiket peserta</small></span></button>
      <div class="org-video" hidden>
        <div class="og-viewfinder"><video playsinline muted autoplay></video><i class="og-frame" aria-hidden="true"></i><span class="og-scan-status" role="status">Membuka kamera…</span></div>
        <button class="button-secondary" type="button" data-org="scan-stop">Tutup kamera</button>
      </div>
      <label class="og-photo-btn">${icon('photo', 'material-icon')}<span>Pindai dari foto</span><input class="visually-hidden" type="file" accept="image/*" data-org-file="qr"></label>
      <form class="og-code" data-org-form="checkin"><label for="checkinCode" class="visually-hidden">Kode tiket</label><input id="checkinCode" autocomplete="off" autocapitalize="characters" maxlength="12" placeholder="Atau ketik kode tiket" required><button class="button-primary" type="submit">Cek-in</button></form>
      ${window.isSecureContext ? '' : '<p class="muted org-note">Kamera langsung butuh HTTPS. Di sini pakai "Pindai dari foto" atau ketik kodenya.</p>'}
      ${resultHtml()}
    </div>
    ${recent ? `<h3 class="og-sub">Baru cek-in</h3><ul class="og-recent">${recent}</ul>` : ''}
  </div>`;
}

function editLocked(acara) {
  return Date.now() >= new Date(acara.mulai_pada).getTime() - JAM_KUNCI_EDIT * 3600000;
}

/** Jam kegiatan di Pengaturan: baris ringkas, atau formulir kecil saat sedang diubah. */
function jamJenisHtml(acara, jenis) {
  if (editJamId === jenis.id) {
    return `<form class="og-jam-form" data-org-form="jam" data-type="${jenis.id}">
      <div class="ce-time-row">
        <div class="field"><label for="jamMulai${jenis.id}">Mulai</label><input id="jamMulai${jenis.id}" name="mulai" type="time" value="${jenis.jam_mulai || ''}"></div>
        <span class="ce-time-sep" aria-hidden="true">sampai</span>
        <div class="field"><label for="jamSelesai${jenis.id}">Selesai <span class="ce-opt">(opsional)</span></label><input id="jamSelesai${jenis.id}" name="selesai" type="time" value="${jenis.jam_selesai || ''}"></div>
      </div>
      <small class="ce-help">Di hari acara, zona ${escapeHtml(acara.zona_waktu)}. Kosongkan jam mulai untuk menghapus jam kegiatan.</small>
      <div class="og-jam-actions"><button class="button-secondary button-small" type="button" data-org="jam-batal">Batal</button><button class="button-primary button-small" type="submit">Simpan jam</button></div>
    </form>`;
  }
  const jadwal = rentangJam(jenis.jam_mulai, jenis.jam_selesai, acara.zona_waktu);
  const ubahBtn = acara.dibatalkan ? '' : `<button class="og-link" type="button" data-org="jam-ubah" data-type="${jenis.id}">${jadwal ? 'Ubah' : 'Atur jam'}</button>`;
  return `<div class="og-jam${jadwal ? '' : ' is-empty'}">${icon('schedule')}<span>${jadwal ? escapeHtml(jadwal) : 'Jam kegiatan belum diatur'}</span>${ubahBtn}</div>`;
}

function pengaturanHtml(acara) {
  const bisaBebas = !acara.dibatalkan && !sudahLewat(acara) && !manageData.pendaftar.some(reg => reg.jenis_nama === NAMA_TIKET);
  const types = manageData.jenis.length
    ? manageData.jenis.map(jenis => {
      const tiket = jenis.nama === NAMA_TIKET;
      const persen = jenis.kuota ? Math.min(100, Math.round(jenis.terisi / jenis.kuota * 100)) : 0;
      const bar = jenis.kuota ? `<div class="og-bar"><i style="width:${persen}%"></i></div>` : '';
      return `<div class="og-type"><div class="og-type-head"><div><strong>${escapeHtml(jenis.nama)}</strong><small>${tiket ? 'Untuk pengunjung' : 'Untuk peserta'} · ${jenis.harga ? rupiah(jenis.harga) : 'Gratis'} · ${jenis.terisi}${jenis.kuota ? ' dari ' + jenis.kuota : ''} pendaftar</small></div>${jenis.ditutup ? pill('Ditutup', 'bad') : pill('Dibuka', 'ok')}</div>${bar}${tiket ? '' : jamJenisHtml(acara, jenis)}<button class="button-secondary button-small" type="button" data-org="toggle-type" data-type="${jenis.id}" data-closed="${jenis.ditutup ? 1 : 0}"${acara.dibatalkan ? ' disabled' : ''}>${jenis.ditutup ? 'Buka' : 'Tutup'} ${tiket ? 'tiket' : 'pendaftaran'}</button>${tiket && bisaBebas ? '<div class="og-bebas"><small class="ce-help">Pengunjung sebenarnya boleh langsung datang? Hapus tiketnya. Lomba dan stan tidak berubah.</small><button class="button-secondary button-small" type="button" data-org="bebas-datang">Jadikan bebas datang</button></div>' : ''}</div>`;
    }).join('')
    : '<p class="muted">Acara ini bebas datang, tanpa tiket dan tanpa pendaftaran.</p>';
  const refund = acara.aturan_refund ? `<section class="og-panel"><h3>Aturan refund</h3><p class="muted">${escapeHtml(acara.aturan_refund)}</p></section>` : '';
  const edit = acara.dibatalkan ? ''
    : editLocked(acara)
      ? `<section class="og-panel"><h3>Informasi acara</h3><p class="muted">Edit dikunci ${JAM_KUNCI_EDIT} jam sebelum acara mulai.</p></section>`
      : `<section class="og-panel"><h3>Informasi acara</h3><p class="muted">Judul, waktu, tempat, poster, dan deskripsi. Lomba dan stan tidak bisa ditambah atau diubah setelah acara terbit.</p><button class="button-secondary" type="button" data-org="edit">${icon('edit')}<span>Edit acara</span></button></section>`;
  const cancel = acara.dibatalkan
    ? '<p class="muted">Acara ini sudah dibatalkan dan tiketnya hangus. Kamu bertanggung jawab mengembalikan uang peserta yang sudah membayar.</p><button class="button-danger" type="button" data-org="delete">Hapus acara</button>'
    : '<p class="muted">Tiket yang terbit akan hangus, dan kamu wajib mengembalikan uang peserta. Acara bisa dihapus setelah dibatalkan.</p><button class="button-danger" type="button" data-org="cancel">Batalkan acara</button>';
  return `<section class="og-panel"><h3>${acara.pakai_tiket ? 'Tiket dan pendaftaran' : 'Pendaftaran'}</h3><div class="og-types">${types}</div></section>${edit}${refund}<section class="og-panel is-danger"><h3>Zona berbahaya</h3>${cancel}</section>`;
}

const BAR_KELOLA = `<div class="og-bar-top"><button class="og-back" type="button" data-org="back" aria-label="Kembali ke semua acara">${icon('arrow-back', 'material-icon')}</button><span>Kelola acara</span></div>`;

function manageHtml(acara) {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const semua = manageData.pendaftar;
  const menunggu = semua.filter(reg => reg.status === 'menunggu_approval').length;
  const disetujui = semua.filter(reg => reg.status === 'disetujui');
  const cekin = disetujui.filter(reg => reg.cekin_pada).length;
  const tabs = [['pendaftar', 'Pendaftar', acara.dibatalkan ? 0 : menunggu], ['cekin', 'Cek-in', 0], ['pengaturan', 'Pengaturan', 0]];
  const body = manageTab === 'cekin' ? cekinHtml(acara) : manageTab === 'pengaturan' ? pengaturanHtml(acara) : pendaftarHtml(acara);
  const stats = acara.jumlah_jenis
    ? `<div class="og-mini"><span><b>${semua.length}</b> pendaftar</span><span class="${menunggu && !acara.dibatalkan ? 'is-wait' : ''}"><b>${menunggu}</b> menunggu</span><span><b>${disetujui.length}</b> disetujui</span><span><b>${cekin}</b> cek-in</span></div>`
    : '';
  return `<div class="og-manage">
    ${BAR_KELOLA}
    <div class="og-hero">${thumbHtml(acara, 'og-hero-thumb')}<div class="og-hero-main"><h2>${escapeHtml(acara.judul)}</h2><span class="og-line">${icon('event')}${escapeHtml(w.teks)}</span><span class="og-line">${icon('location')}${escapeHtml(tempat(acara))}</span><span class="og-tags">${statusAcara(acara)}</span></div></div>
    ${acara.dibatalkan ? '<div class="notice notice-danger og-notice">Acara ini dibatalkan. Tiket yang sudah terbit hangus.</div>' : ''}
    ${stats}
    <div class="og-tabs" role="tablist">${tabs.map(([key, label, n]) => `<button type="button" role="tab" class="og-tab${manageTab === key ? ' active' : ''}" aria-selected="${manageTab === key}" data-org="tab" data-tab="${key}">${label}${n ? `<span class="og-tab-count">${n}</span>` : ''}</button>`).join('')}</div>
    <div class="og-body">${body}</div>
  </div>`;
}

let pemilikDaftar = null;   // akun pemilik isi myEvents
let permintaanAcaraku = 0;   // hanya jawaban permintaan terakhir yang dipakai

export async function renderOrganizer() {
  const root = document.getElementById('organizerRoot');
  if (!root || sesi.pengguna?.peran !== 'penyelenggara') return;
  stopScan();
  const permintaan = ++permintaanAcaraku;
  const heading = root.parentElement.querySelector('.page-heading');
  const tampil = `${sesi.pengguna.id}/${manageId ?? 'daftar'}`;
  if (root.dataset.tampil !== tampil) {
    if (heading) heading.hidden = !!manageId;
    // Kembali ke daftar: yang sudah pernah dimuat langsung tampil, lalu diperbarui.
    root.innerHTML = !manageId && pemilikDaftar === sesi.pengguna.id ? listHtml() : manageId ? BAR_KELOLA + kerangka('kelola') : kerangka('acaraku');
    root.dataset.tampil = tampil;
  }
  try {
    const { acara } = await api('/penyelenggara/acara');
    if (permintaan !== permintaanAcaraku) return;
    myEvents = acara;
    pemilikDaftar = sesi.pengguna.id;
    const selected = myEvents.find(item => item.id === manageId);
    if (!selected) {
      if (manageId) { manageId = null; syncAlamat(false); }
      if (heading) heading.hidden = false;
      root.innerHTML = listHtml();
      root.dataset.tampil = `${sesi.pengguna.id}/daftar`;
      return;
    }
    const data = await api(`/acara/${selected.id}/pendaftar`);
    if (permintaan !== permintaanAcaraku || manageId !== selected.id) return;   // sudah kembali atau membuka acara lain
    manageData = data;
    if (heading) heading.hidden = true;
    root.innerHTML = manageHtml(selected);
  } catch (error) {
    if (permintaan === permintaanAcaraku && root.querySelector(':scope > .kerangka')) gagalMuat(root, 'Acaramu belum bisa dimuat.', () => { delete root.dataset.tampil; renderOrganizer(); });
    toast(error.message);
  }
}

/** Buang acara yang sedang tampil (data latihan tutorial) dan kembali ke daftar. */
export function lupakanAcaraku() {
  myEvents = [];
  manageData = pemilikDaftar = null;
  const root = document.getElementById('organizerRoot'), tampil = root && !root.closest('[data-view-panel]').hidden;
  if (manageId) { setOrganizerRoute(null); if (tampil) syncAlamat(false); }
  delete root?.dataset.tampil;
  if (!tampil) root?.replaceChildren();
}

const selectedEvent = () => myEvents.find(item => item.id === manageId) || null;

/* ---------- Cek-in ---------- */

const HASIL = {
  sah: ['ok', 'Sah'],
  sudah_dipakai: ['warn', 'Sudah dipakai'],
  hangus: ['bad', 'Hangus'],
  tidak_dikenal: ['bad', 'Tidak dikenal']
};

let checking = false;
async function doCheckin(code) {
  const acara = selectedEvent();
  if (!acara || checking) return;
  checking = true;
  try {
    const { hasil, tiket } = await kirim(`/acara/${acara.id}/cekin`, { kode: code });
    const [tone, title] = HASIL[hasil];
    let detail = 'Kode ini tidak ada untuk acara ini.';
    if (tiket) detail = `${tiket.nama_tampil} · ${tiket.jenis}` + (hasil === 'sudah_dipakai' ? ` · cek-in ${jam(tiket.cekin_pada)}` : '');
    if (hasil === 'hangus') detail = 'Tiket hangus karena acara dibatalkan.';
    checkinResult = { tone, title, detail };
    // QR yang baru sah biasanya masih di depan kamera: jangan langsung dibaca ulang jadi "Sudah dipakai".
    if (scanState && hasil === 'sah') scanState.sah = code;
    navigator.vibrate?.(hasil === 'sah' ? 80 : [60, 60, 60]);
  } catch (error) {
    // Jangan biarkan hasil tiket sebelumnya ("Sah") tetap tampil untuk tiket yang gagal diperiksa.
    checkinResult = { tone: 'bad', title: 'Belum diperiksa', detail: `${error.message}. Coba lagi.` };
    navigator.vibrate?.([60, 60, 60]);
  } finally {
    checking = false;
  }
  const data = await api(`/acara/${acara.id}/pendaftar`).catch(() => null);
  if (manageId !== acara.id || manageTab !== 'cekin') return;   // sudah pindah acara atau tab selagi menunggu
  if (data) manageData = data;
  const scanning = !!scanState;
  if (!scanning) {
    document.getElementById('organizerRoot').innerHTML = manageHtml(acara);
    document.getElementById('checkinCode')?.focus();
  } else {
    // Perbarui hasil tanpa mematikan kamera.
    const holder = document.querySelector('.og-result') || document.createElement('div');
    holder.className = `og-result ${checkinResult.tone}`;
    holder.setAttribute('role', 'status');
    holder.innerHTML = isiHasil();
    if (!holder.isConnected) document.querySelector('.og-code')?.after(holder);
    hasilDiKamera();
    const progress = document.querySelector('.og-progress');
    if (progress) progress.outerHTML = progressHtml();
  }
}

let scanState = null;
let scanStarting = false;
let nomorScan = 0;   // naik setiap kamera dihentikan atau halaman berganti, termasuk saat izin kamera masih ditanyakan

/** Sama dengan HURUF_KODE di server/aturan.js: 6 karakter tanpa O/0, I/1/L. */
const POLA_KODE = /^[A-HJKMNP-Z2-9]{6}$/;

function loadJsQR() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/vendor/jsQR.js';
    script.onload = () => resolve(window.jsQR);
    script.onerror = () => reject(new Error('Pemindai QR gagal dimuat'));
    document.head.append(script);
  });
}

/**
 * Pembaca QR: BarcodeDetector bawaan browser kalau ada (Chrome Android, cepat dan tahan silau),
 * selain itu jsQR. Untuk jsQR gambar diperkecil dulu: frame kamera penuh terlalu lambat di HP.
 * crop = true: ambil kotak tengah saja, sama dengan yang terlihat di jendela kamera.
 */
async function buatPembaca() {
  if ('BarcodeDetector' in window) {
    try {
      if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
        const detector = new BarcodeDetector({ formats: ['qr_code'] });
        return async source => (await detector.detect(source))[0]?.rawValue || '';
      }
    } catch { /* jatuh ke jsQR */ }
  }
  const jsQR = await loadJsQR();
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  let balik = false;
  return async (source, { crop = true, maks = 640, inversi } = {}) => {
    const w = source.videoWidth || source.naturalWidth || source.width;
    const h = source.videoHeight || source.naturalHeight || source.height;
    const sw = crop ? Math.min(w, h) : w;
    const sh = crop ? Math.min(w, h) : h;
    const skala = Math.min(1, maks / Math.max(sw, sh));
    canvas.width = Math.round(sw * skala);
    canvas.height = Math.round(sh * skala);
    context.drawImage(source, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
    // Bergantian biasa / terbalik tiap frame, supaya QR putih-di-atas-hitam juga terbaca tanpa memperlambat.
    balik = !balik;
    const hasil = jsQR(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height,
      { inversionAttempts: inversi || (balik ? 'dontInvert' : 'onlyInvert') });
    return hasil?.data || '';
  };
}

function scanStatus(text, tone = '') {
  const el = document.querySelector('.og-scan-status');
  if (!el) return;
  el.textContent = text;
  el.dataset.tone = tone;
}

/** Proses satu hasil baca. Kode yang sama tidak diproses ulang dalam 3 detik. */
function terimaKode(raw) {
  const code = raw.trim().toUpperCase();
  if (!code || !scanState) return;
  const jeda = code === scanState.sah ? 10000 : 3000;
  if (code === scanState.last && Date.now() - scanState.lastAt < jeda) return;
  scanState.last = code;
  scanState.lastAt = Date.now();
  if (!POLA_KODE.test(code)) {
    scanStatus('QR terbaca, tapi bukan tiket EventArt', 'bad');
    navigator.vibrate?.([40, 40, 40]);
    return;
  }
  const box = document.querySelector('.og-viewfinder');
  box?.classList.remove('is-hit');
  void box?.offsetWidth;
  box?.classList.add('is-hit');
  scanStatus(`Kode ${code} terbaca`, 'ok');
  doCheckin(code);
}

async function startScan() {
  if (scanState || scanStarting) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    return toast(window.isSecureContext ? 'Browser ini tidak bisa membuka kamera. Pakai "Pindai dari foto".' : 'Kamera butuh HTTPS. Pakai "Pindai dari foto" atau ketik kodenya.');
  }
  let stream;
  scanStarting = true;
  const nomor = nomorScan;
  try {
    const baca = await buatPembaca();
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    const [track] = stream.getVideoTracks();
    // Fokus otomatis terus-menerus kalau kamera mendukung; abaikan kalau tidak.
    track?.applyConstraints?.({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    const box = document.querySelector('.org-video');
    // Penyelenggara sudah pindah tab/halaman selagi izin kamera diproses: matikan lagi kameranya.
    if (!box || nomor !== nomorScan) { stream.getTracks().forEach(track => track.stop()); return; }
    const video = box.querySelector('video');
    video.srcObject = stream;
    await video.play();
    if (nomor !== nomorScan) { stream.getTracks().forEach(track => track.stop()); video.srcObject = null; return; }
    box.hidden = false;
    document.querySelector('[data-org="scan"]')?.setAttribute('hidden', '');
    // Kamera ditaruh di atas layar (bukan sekadar "terlihat"), karena di HP menu bawah menutupi bagian bawahnya.
    box.scrollIntoView({ block: 'start', behavior: 'smooth' });
    scanState = { stream, last: '', lastAt: 0, timer: 0 };
    scanStatus('Arahkan QR ke dalam kotak');
    const loop = async () => {
      if (!scanState || scanState.stream !== stream) return;
      if (video.readyState >= 2 && !checking) {
        try { terimaKode(await baca(video)); } catch { /* frame rusak, lanjut */ }
      }
      if (scanState?.stream === stream) scanState.timer = setTimeout(loop, 90);
    };
    loop();
  } catch (error) {
    stream?.getTracks().forEach(track => track.stop());
    const pesan = error.name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera di pengaturan browser.'
      : error.name === 'NotFoundError' ? 'Kamera tidak ditemukan. Pakai "Pindai dari foto".'
      : error.name === 'NotReadableError' ? 'Kamera sedang dipakai aplikasi lain'
      : (error.message || 'Kamera tidak bisa dibuka');
    toast(pesan);
  } finally {
    scanStarting = false;
  }
}

function stopScan() {
  nomorScan += 1;
  if (!scanState) return;
  clearTimeout(scanState.timer);
  scanState.stream.getTracks().forEach(track => track.stop());
  scanState = null;
  const box = document.querySelector('.org-video');
  if (box) box.hidden = true;
  document.querySelector('[data-org="scan"]')?.removeAttribute('hidden');
}
export { stopScan };

/** Baca QR dari foto (galeri atau kamera HP), untuk browser tanpa akses kamera langsung. */
async function scanFromPhoto(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const baca = await buatPembaca();
    // Foto: seluruh gambar dipakai (QR belum tentu di tengah), dicoba di dua ukuran.
    let raw = await baca(img, { crop: false, maks: 1000, inversi: 'attemptBoth' });
    if (!raw) raw = await baca(img, { crop: false, maks: 500, inversi: 'attemptBoth' });
    const code = raw.trim().toUpperCase();
    if (!code) return toast('QR tidak ditemukan di foto. Coba foto lebih dekat dan tidak buram.');
    if (!POLA_KODE.test(code)) return toast('QR terbaca, tapi bukan tiket EventArt');
    await doCheckin(code);
  } catch {
    toast('Foto tidak bisa dibaca');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------- Aksi ---------- */

async function onOrganizerClick(event) {
  const target = event.target.closest('[data-org]');
  if (!target) return;
  const action = target.dataset.org;
  const acara = selectedEvent();

  if (action === 'create') return openEventForm();
  if (action === 'manage') { setOrganizerRoute(target.dataset.id); syncAlamat(); window.scrollTo({ top: 0, behavior: 'instant' }); return renderOrganizer(); }
  if (action === 'filter') { regFilter = target.dataset.filter; document.getElementById('organizerRoot').innerHTML = manageHtml(acara); return; }
  if (action === 'back') { setOrganizerRoute(null); syncAlamat(); window.scrollTo({ top: 0, behavior: 'instant' }); return renderOrganizer(); }
  if (action === 'tab') { manageTab = target.dataset.tab; checkinResult = null; editJamId = null; syncAlamat(false); stopScan(); document.getElementById('organizerRoot').innerHTML = manageHtml(acara); return; }
  if (action === 'scan') return startScan();
  if (action === 'scan-stop') return stopScan();
  if (!acara) return;
  if (action === 'jam-ubah' || action === 'jam-batal') {
    editJamId = action === 'jam-ubah' ? Number(target.dataset.type) : null;
    document.getElementById('organizerRoot').innerHTML = manageHtml(acara);
    if (editJamId) document.getElementById(`jamMulai${editJamId}`)?.focus();
    return;
  }

  try {
    if (action === 'approve') {
      if (target.dataset.paid === '1') {
        const ok = await confirmDialog({ title: 'Setujui pendaftaran', message: 'Pastikan pembayaran benar-benar sudah kamu terima. Setujui pendaftaran ini?', confirmLabel: 'Setujui' });
        if (!ok) return;
      }
      await kirim(`/pendaftaran/${target.dataset.reg}/setujui`);
      toast('Pendaftaran disetujui. Tiket terbit.');
    } else if (action === 'reject') {
      const reason = await askReason({ title: 'Tolak pendaftaran', confirmLabel: 'Tolak', placeholder: 'Contoh: bukti pembayaran tidak valid' });
      if (!reason) return;
      await kirim(`/pendaftaran/${target.dataset.reg}/tolak`, { alasan: reason });
      toast('Pendaftaran ditolak');
    } else if (action === 'toggle-type') {
      const tutup = target.dataset.closed !== '1';
      await ubah(`/jenis/${target.dataset.type}`, { ditutup: tutup });
      toast(tutup ? 'Sudah ditutup' : 'Sudah dibuka');
    } else if (action === 'bebas-datang') {
      const ok = await confirmDialog({ title: 'Jadikan bebas datang', message: 'Tiket masuk dihapus dan pengunjung boleh langsung datang. Tiketnya tidak bisa ditambahkan lagi ke acara ini.', confirmLabel: 'Hapus tiket masuk' });
      if (!ok) return;
      await kirim(`/acara/${acara.id}/bebas-datang`);
      toast('Acaramu sekarang bebas datang');
    } else if (action === 'edit') {
      return openEventForm(acara);
    } else if (action === 'cancel') {
      const ok = await confirmDialog({ title: 'Batalkan acara', message: 'Tiket yang sudah terbit menjadi hangus, dan kamu bertanggung jawab mengembalikan uang peserta yang sudah membayar. Lanjutkan?', confirmLabel: 'Batalkan acara', danger: true });
      if (!ok) return;
      await kirim(`/acara/${acara.id}/batal`);
      toast('Acara dibatalkan');
    } else if (action === 'delete') {
      const ok = await confirmDialog({ title: 'Hapus acara', message: 'Hapus acara ini dari EventArt? Kalau sudah ada pendaftar, data pendaftaran tetap disimpan.', confirmLabel: 'Hapus', danger: true });
      if (!ok) return;
      const { hasil } = await hapus(`/acara/${acara.id}`);
      manageId = null;
      toast(hasil === 'dihapus' ? 'Acara dihapus' : 'Acara disembunyikan; data pendaftar tetap tersimpan');
    } else return;
  } catch (error) {
    return toast(error.message);
  }
  window.EventArt.refresh();
}

async function simpanJam(form) {
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    await ubah(`/jenis/${form.dataset.type}`, { jam_mulai: form.elements.mulai.value, jam_selesai: form.elements.selesai.value });
    editJamId = null;
    toast('Jam kegiatan disimpan');
    window.EventArt.refresh();
  } catch (error) {
    toast(error.message);
    button.disabled = false;
  }
}

function onOrganizerSubmit(event) {
  const jamForm = event.target.closest('[data-org-form="jam"]');
  if (jamForm) { event.preventDefault(); return simpanJam(jamForm); }
  const form = event.target.closest('[data-org-form="checkin"]');
  if (!form) return;
  event.preventDefault();
  const input = form.querySelector('#checkinCode');
  doCheckin(input.value).then(() => { const next = document.getElementById('checkinCode'); if (next) next.value = ''; });
}

/* ---------- Form buat / edit acara ---------- */

let draft = null;
let provinsiList = [];
const blankType = () => ({ name: '', quota: '', hasQuota: false, fee: null, schedule: null, fields: [] });
const blankField = (preset = {}) => ({ label: '', kind: 'teks', required: true, options: '', ...preset });
const todayValue = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const nilaiForm = id => document.getElementById(id)?.value || '';
/** Tiket masuk ('tiket') atau lomba/stan ke-n, dari atribut data-ti. */
const jenisDari = ti => ti === 'tiket' ? draft?.tiket : draft?.types[Number(ti)];

/** "Sab, 5 Des · mulai 09.00 WIB" dari tanggal dan jam acara di formulir. */
function jamAcaraTeks() {
  const tanggal = nilaiForm('ceDate'), jamMulai = nilaiForm('ceTime'), zona = nilaiForm('ceZone') || 'WIB';
  if (!jamMulai) return 'Ikut tanggal dan jam acara di atas';
  const hari = tanggal ? new Date(tanggal + 'T00:00').toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' : '';
  return `${hari}mulai ${jamMulai.replace(':', '.')} ${zona}`;
}
const perbaruiJamAcara = () => document.querySelectorAll('[data-jam-acara]').forEach(el => { el.textContent = jamAcaraTeks(); });

const tombolX = (aksi, label, index) => `<button type="button" class="ce-x" data-ce="${aksi}"${index == null ? '' : ` data-ti="${index}"`} aria-label="${label}">${icon('close')}</button>`;

/** Panel opsional di dalam jenis pendaftaran (jam, biaya, kuota): judul + tombol hapus + isi. */
const panel = (judul, aksiHapus, labelHapus, index, isi) =>
  `<div class="ce-panel"><div class="ce-panel-head"><strong>${judul}</strong>${tombolX(aksiHapus, labelHapus, index)}</div>${isi}</div>`;

function scheduleHtml(type, index) {
  const zona = nilaiForm('ceZone') || 'WIB';
  return panel('Jam kegiatan', 'remove-schedule', 'Hapus jam kegiatan', index, `
    <div class="ce-time-row">
      <div class="field"><label>Mulai</label><input data-t="start" type="time" required value="${escapeHtml(type.schedule.start)}"></div>
      <span class="ce-time-sep" aria-hidden="true">sampai</span>
      <div class="field"><label>Selesai <span class="ce-opt">(opsional)</span></label><input data-t="end" type="time" value="${escapeHtml(type.schedule.end)}"></div>
    </div>
    <small class="ce-help">Di hari acara, zona ${escapeHtml(zona)}. Ditampilkan ke peserta di halaman acara dan di tiket.</small>`);
}

function feeIsi(fee, labelTutup = 'Tutup pendaftaran') {
  return `
    <div class="field-grid two">
      <div class="field"><label>Biaya (Rp)</label><input data-t="price" type="number" inputmode="numeric" min="1" max="1000000000" step="1" required placeholder="Contoh: 35000" value="${escapeHtml(fee.price)}"></div>
      <div class="field"><label>${labelTutup}</label><div class="ce-suffix"><input data-t="closeHours" type="number" inputmode="numeric" min="1" max="720" step="1" required value="${escapeHtml(fee.closeHours)}"><span>jam sebelum acara</span></div></div>
    </div>
    <div class="field"><label>Gambar QRIS untuk pembayaran</label><input data-t="qris" type="file" accept="image/*" required><div class="ce-qris" hidden><img alt="Pratinjau QRIS"><span></span></div><small class="ce-help">Peserta membayar lewat QRIS ini di luar EventArt, lalu mengunggah buktinya.</small></div>`;
}

const alamatQris = new WeakMap();   // alamat pratinjau tiap berkas, dipakai lagi setiap formulirnya digambar ulang

/** Samakan kolom QRIS dengan berkas di draf: isi kolomnya (yang kosong setelah digambar ulang) dan pratinjaunya. */
function tampilkanQris(input, file) {
  if (file && !input.files.length) {
    const isi = new DataTransfer();
    isi.items.add(file);
    input.files = isi.files;
  }
  const kotak = input.parentElement.querySelector('.ce-qris'), gambar = kotak.querySelector('img'), teks = kotak.querySelector('span');
  kotak.hidden = !file;
  if (!file) return gambar.removeAttribute('src');
  if (!alamatQris.has(file)) alamatQris.set(file, URL.createObjectURL(file));
  gambar.hidden = false;
  gambar.onerror = () => { gambar.hidden = true; teks.textContent = 'Gambar ini tidak bisa dibuka. Pilih gambar lain.'; };
  teks.textContent = 'QRIS ini yang akan dilihat peserta. Pastikan kodenya jelas.';
  gambar.src = alamatQris.get(file);
}

const feeHtml = (type, index) => panel('Biaya pendaftaran', 'remove-fee', 'Hapus biaya, jadikan gratis', index, feeIsi(type.fee));

const tombolPilih = (aksi, label, aktif) =>
  `<button type="button" class="ce-seg-btn${aktif ? ' on' : ''}" data-ce="${aksi}" aria-pressed="${aktif}">${label}</button>`;

/** Bagian "Cara masuk": bebas datang, atau pakai tiket yang berlaku di jam acara. */
function tiketHtml() {
  const tiket = draft.tiket;
  const pilihan = `<div class="ce-seg" role="group" aria-label="Cara masuk pengunjung">${tombolPilih('masuk-bebas', 'Bebas datang', !tiket)}${tombolPilih('masuk-tiket', 'Pakai tiket', !!tiket)}</div>`;
  if (!tiket) return `${pilihan}<small class="ce-help">Orang yang mau menonton tinggal datang, tanpa mendaftar. Peserta lomba atau stan tetap mendaftar lewat bagian di bawah.</small>`;
  const kuota = tiket.hasQuota ? quotaHtml(tiket, 'tiket')
    : `<div class="ce-addons"><div><button type="button" class="ce-chip" data-ce="add-quota" data-ti="tiket">${icon('add')}Batas kuota</button></div><small class="ce-help">Tanpa batas kuota.</small></div>`;
  return `${pilihan}<small class="ce-help">Semua orang harus punya tiket, termasuk yang cuma menonton. Peserta lomba atau stan mendaftar terpisah di bawah.</small>
  <div class="ce-type ce-tiket" data-ti="tiket">
    <p class="ce-berlaku">${icon('event')}<span><strong data-jam-acara>${escapeHtml(jamAcaraTeks())}</strong><small>Berlaku di hari acara, ikut tanggal dan jam acara di atas</small></span></p>
    <div class="field"><label>Harga tiket</label><div class="ce-seg" role="group" aria-label="Harga tiket">${tombolPilih('remove-fee', 'Gratis', !tiket.fee)}${tombolPilih('add-fee', 'Berbayar', !!tiket.fee)}</div></div>
    ${tiket.fee ? `<div class="ce-panel">${feeIsi(tiket.fee, 'Tutup penjualan')}</div>` : '<small class="ce-help">Tiket gratis tetap perlu diambil lewat EventArt, paling lambat 24 jam sebelum acara.</small>'}
    ${kuota}
  </div>`;
}

function quotaHtml(type, index) {
  return panel('Batas kuota', 'remove-quota', 'Hapus batas kuota', index, `
    <div class="field"><label>Jumlah tempat</label><input data-t="quota" type="number" inputmode="numeric" min="1" max="1000000" step="1" required placeholder="Contoh: 40" value="${escapeHtml(type.quota)}"></div>`);
}

function fieldRowHtml(field, fieldIndex) {
  const kinds = KINDS.map(([value, label]) => `<option value="${value}"${field.kind === value ? ' selected' : ''}>${label}</option>`).join('');
  const hint = KINDS.find(([value]) => value === field.kind)?.[2] || '';
  const options = field.kind === 'pilihan'
    ? `<div class="field"><label>Pilihan jawaban</label><input data-f="options" required placeholder="Contoh: S, M, L, XL" value="${escapeHtml(field.options)}"><small class="ce-help">Pisahkan dengan koma. Minimal 2 pilihan.</small></div>` : '';
  return `<div class="ce-q" data-fi="${fieldIndex}">
    <div class="ce-q-top"><span class="ce-q-num">Pertanyaan ${fieldIndex + 1}</span>${tombolX('remove-field', 'Hapus pertanyaan')}</div>
    <div class="field"><label>Pertanyaan</label><input data-f="label" required maxlength="60" placeholder="Tulis pertanyaannya di sini" value="${escapeHtml(field.label)}"></div>
    <div class="ce-q-row">
      <div class="field"><label>Jenis jawaban</label><select data-f="kind">${kinds}</select></div>
      <label class="ce-required"><input type="checkbox" data-f="required"${field.required ? ' checked' : ''}><span>Wajib diisi</span></label>
    </div>
    <small class="ce-help">${hint}</small>
    ${options}
  </div>`;
}

function questionsHtml(type, index) {
  const ada = new Set(type.fields.map(field => field.label.trim().toLowerCase()));
  const penuh = type.fields.length >= MAKS_PERTANYAAN;
  const saran = penuh ? '' : SARAN_PERTANYAAN
    .map((item, i) => ada.has(item.label.toLowerCase()) ? '' : `<button type="button" class="ce-chip" data-ce="suggest" data-s="${i}" data-ti="${index}">${icon('add')}${escapeHtml(item.label)}</button>`)
    .join('');
  return `<div class="ce-questions">
    <div class="ce-section-head"><strong>Pertanyaan untuk pendaftar</strong><small class="ce-help">Nama peserta sudah ditanyakan otomatis. Tambahkan hal lain yang perlu kamu ketahui. Boleh dilewati.</small></div>
    ${type.fields.map(fieldRowHtml).join('')}
    ${saran ? `<div class="ce-suggest"><span>Contoh cepat</span><div>${saran}</div></div>` : ''}
    ${penuh ? `<small class="ce-help">Maksimal ${MAKS_PERTANYAAN} pertanyaan.</small>` : `<button type="button" class="ce-add" data-ce="add-field" data-ti="${index}">${icon('add')}<span>Tulis pertanyaan sendiri</span></button>`}
  </div>`;
}

function typeHtml(type, index) {
  const addons = [
    !type.schedule && `<button type="button" class="ce-chip" data-ce="add-schedule" data-ti="${index}">${icon('add')}Jam kegiatan</button>`,
    !type.fee && `<button type="button" class="ce-chip" data-ce="add-fee" data-ti="${index}">${icon('add')}Biaya</button>`,
    !type.hasQuota && `<button type="button" class="ce-chip" data-ce="add-quota" data-ti="${index}">${icon('add')}Batas kuota</button>`
  ].filter(Boolean).join('');
  const ringkas = [
    type.schedule ? '' : `ikut jam acara (<span data-jam-acara>${escapeHtml(jamAcaraTeks())}</span>)`,
    type.fee ? '' : 'gratis, ditutup 24 jam sebelum acara',
    type.hasQuota ? '' : 'tanpa batas kuota'
  ].filter(Boolean).join(', ');
  return `<div class="ce-type" data-ti="${index}">
    <div class="ce-type-head"><strong>Lomba atau stan ${index + 1}</strong>${tombolX('remove-type', 'Hapus lomba atau stan', index)}</div>
    <div class="field"><label>Nama</label><input data-t="name" required maxlength="60" placeholder="Contoh: Lomba Menggambar, Daftar Stan" value="${escapeHtml(type.name)}"></div>
    ${type.schedule ? scheduleHtml(type, index) : ''}${type.fee ? feeHtml(type, index) : ''}${type.hasQuota ? quotaHtml(type, index) : ''}
    ${addons ? `<div class="ce-addons"><div>${addons}</div>${ringkas ? `<small class="ce-help">${ringkas.charAt(0).toUpperCase() + ringkas.slice(1)}</small>` : ''}</div>` : ''}
    ${questionsHtml(type, index)}
  </div>`;
}

function renderTypes() {
  const box = document.getElementById('ceTypes');
  if (!box || !draft) return;
  box.innerHTML = draft.types.map(typeHtml).join('');
  document.getElementById('ceTiket').innerHTML = tiketHtml();
  document.querySelectorAll('#createEventForm [data-t="qris"]').forEach(input => tampilkanQris(input, jenisDari(input.closest('[data-ti]').dataset.ti).fee.qrisFile));
  const hasFee = draft.types.some(type => type.fee) || !!draft.tiket?.fee || draft.editHasFee;
  document.getElementById('ceRefundWrap').hidden = !hasFee;
  document.getElementById('ceRefund').required = hasFee;
}

function createFormHtml(acara) {
  const categories = sesi.kategori.map(k => `<option value="${escapeHtml(k.kode)}"${acara?.kategori.kode === k.kode ? ' selected' : ''}>${escapeHtml(k.nama)}</option>`).join('');
  const zones = ZONES.map(zone => `<option${acara?.zona_waktu === zone ? ' selected' : ''}>${zone}</option>`).join('');
  const provinces = provinsiList.map(p => `<option value="${p.id}"${acara?.provinsi_id === p.id ? ' selected' : ''}>${escapeHtml(p.nama)}</option>`).join('');
  const waktu = acara ? nilaiInput(acara.mulai_pada, acara.zona_waktu) : { tanggal: '', jam: '' };
  const registration = acara ? '' : `<section class="ce-registration"><h4>Cara masuk pengunjung</h4><div id="ceTiket"></div></section>
<section class="ce-registration"><h4>Lomba atau stan <span class="ce-opt">(opsional)</span></h4><p class="muted">Untuk peserta yang ikut kegiatan, bukan penonton. Masing-masing boleh punya jam, biaya, kuota, dan pertanyaan sendiri.</p><div id="ceTypes"></div><button type="button" class="button-secondary" data-ce="add-type">Tambah lomba atau stan</button></section>`;
  return `<div class="field"><label for="ceTitle">Nama acara</label><input id="ceTitle" required maxlength="80" value="${escapeHtml(acara?.judul || '')}"></div>
<div class="field"><label for="ceCategory">Kategori</label><select id="ceCategory" required>${categories}</select></div>
<div class="field-grid"><div class="field"><label for="ceDate">Tanggal</label><input id="ceDate" type="date" required min="${todayValue()}" value="${waktu.tanggal}"></div><div class="field"><label for="ceTime">Jam mulai</label><input id="ceTime" type="time" required value="${waktu.jam}"></div><div class="field"><label for="ceZone">Zona waktu</label><select id="ceZone">${zones}</select></div></div>
<div class="field-grid two"><div class="field"><label for="ceProvince">Provinsi</label><select id="ceProvince" required><option value="">Pilih provinsi…</option>${provinces}</select></div><div class="field"><label for="ceCity">Kota / kabupaten</label><input id="ceCity" required maxlength="60" list="ceCityList" value="${escapeHtml(acara?.kota || '')}"><datalist id="ceCityList"></datalist></div></div>
<div class="field"><label for="ceVenue">Tempat</label><input id="ceVenue" required maxlength="100" placeholder="Nama gedung atau lokasi" value="${escapeHtml(acara?.tempat || '')}"></div>
<div class="field"><label for="ceDesc">Deskripsi</label><textarea id="ceDesc" maxlength="1000" placeholder="Ceritakan acaranya">${escapeHtml(acara?.deskripsi || '')}</textarea></div>
<div class="field"><label for="cePoster">Poster ${acara?.poster ? '(kosongkan untuk tetap memakai poster lama)' : '(opsional)'}</label><input id="cePoster" type="file" accept="image/*"></div>
${registration}
<div class="field" id="ceRefundWrap" hidden><label for="ceRefund">Aturan refund</label><textarea id="ceRefund" maxlength="500" placeholder="Contoh: Jika acara dibatalkan, biaya dikembalikan penuh dalam 7 hari.">${escapeHtml(acara?.aturan_refund || '')}</textarea><small class="muted">Ditampilkan di halaman acara.</small></div>
<div class="form-actions"><button type="button" class="button-secondary" data-ce="cancel">Batal</button><button class="button-primary" type="submit">${acara ? 'Simpan perubahan' : 'Terbitkan acara'}</button></div>`;
}

async function loadCities() {
  const id = document.getElementById('ceProvince')?.value;
  const list = document.getElementById('ceCityList');
  if (!list) return;
  list.innerHTML = '';
  if (!id) return;
  try {
    const { kota } = await api(`/provinsi/${id}/kota`);
    list.innerHTML = kota.map(k => `<option value="${escapeHtml(k.nama)}">`).join('');
  } catch { /* datalist hanya bantuan */ }
}

async function openEventForm(acara = null) {
  const form = document.getElementById('createEventForm');
  if (!form) return;
  try {
    await muatKategori();
    if (!provinsiList.length) provinsiList = (await api('/provinsi')).provinsi;
  } catch (error) {
    return toast(error.message);
  }
  draft = { types: [], tiket: null, editId: acara?.id || null, editHasFee: !!acara?.aturan_refund };
  form.innerHTML = createFormHtml(acara);
  document.getElementById('createEventTitle').textContent = acara ? 'Edit acara' : 'Buat acara';
  if (acara) {
    document.getElementById('ceRefundWrap').hidden = !draft.editHasFee;
    document.getElementById('ceRefund').required = draft.editHasFee;
  } else renderTypes();
  document.getElementById('ceProvince').addEventListener('change', loadCities);
  // Catatan zona di panel "Jam kegiatan" ikut berubah kalau zona acara diganti.
  document.getElementById('ceZone').addEventListener('change', () => { if (draft?.types.some(type => type.schedule)) renderTypes(); });
  loadCities();
  openModal('createEventModal');
}

function onDraftInput(event) {
  if (!draft) return;
  const input = event.target;
  if (['ceDate', 'ceTime', 'ceZone'].includes(input.id)) return perbaruiJamAcara();
  const typeEl = input.closest('[data-ti]');
  if (!typeEl) return;
  const type = jenisDari(typeEl.dataset.ti);
  if (!type) return;

  if (input.dataset.t) {
    const key = input.dataset.t;
    if (key === 'qris') { if (type.fee) { type.fee.qrisFile = input.files?.[0] || null; tampilkanQris(input, type.fee.qrisFile); } }
    else if ((key === 'price' || key === 'closeHours') && type.fee) type.fee[key] = input.value;
    else if ((key === 'start' || key === 'end') && type.schedule) type.schedule[key] = input.value;
    else if (key === 'name' || key === 'quota') type[key] = input.value;
    return;
  }
  if (input.dataset.f) {
    const field = type.fields[Number(input.closest('[data-fi]')?.dataset.fi)];
    if (!field) return;
    const key = input.dataset.f;
    if (key === 'required') field.required = input.checked;
    else {
      field[key] = input.value;
      if (key === 'kind' && event.type === 'change') renderTypes();
    }
  }
}

/** Fokus ke isian yang baru muncul, supaya penyelenggara langsung tahu harus mengisi di mana. */
function focusIn(typeIndex, selector) {
  const el = document.querySelector(`.ce-type[data-ti="${typeIndex}"] ${selector}`);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function onDraftClick(event) {
  const button = event.target.closest('[data-ce]');
  if (!button || !draft) return;
  const typeIndex = button.dataset.ti ?? button.closest('.ce-type')?.dataset.ti;
  const type = jenisDari(typeIndex);
  switch (button.dataset.ce) {
    case 'masuk-bebas': draft.tiket = null; renderTypes(); break;
    case 'masuk-tiket': if (!draft.tiket) { draft.tiket = { ...blankType(), name: NAMA_TIKET }; renderTypes(); } break;
    case 'add-type': draft.types.push(blankType()); renderTypes(); focusIn(draft.types.length - 1, '[data-t="name"]'); break;
    case 'remove-type': draft.types.splice(typeIndex, 1); renderTypes(); break;
    case 'add-schedule': if (type) { type.schedule = { start: nilaiForm('ceTime'), end: '' }; renderTypes(); focusIn(typeIndex, '[data-t="start"]'); } break;
    case 'remove-schedule': if (type) { type.schedule = null; renderTypes(); } break;
    case 'add-fee': if (type && !type.fee) { type.fee = { price: '', closeHours: '12', qrisFile: null }; renderTypes(); focusIn(typeIndex, '[data-t="price"]'); } break;
    case 'remove-fee': if (type) { type.fee = null; renderTypes(); } break;
    case 'add-quota': if (type) { type.hasQuota = true; renderTypes(); focusIn(typeIndex, '[data-t="quota"]'); } break;
    case 'remove-quota': if (type) { type.hasQuota = false; type.quota = ''; renderTypes(); } break;
    case 'add-field':
      if (type && type.fields.length < MAKS_PERTANYAAN) { type.fields.push(blankField()); renderTypes(); focusIn(typeIndex, `.ce-q[data-fi="${type.fields.length - 1}"] [data-f="label"]`); }
      break;
    case 'suggest': {
      const preset = SARAN_PERTANYAAN[Number(button.dataset.s)];
      if (type && preset && type.fields.length < MAKS_PERTANYAAN) { type.fields.push(blankField(preset)); renderTypes(); }
      break;
    }
    case 'remove-field': {
      const index = Number(button.closest('[data-fi]')?.dataset.fi);
      if (type && Number.isInteger(index)) { type.fields.splice(index, 1); renderTypes(); }
      break;
    }
    case 'cancel': draft = null; closeModal('createEventModal'); break;
    default: break;
  }
}

async function buildTypes() {
  const result = [];
  for (const type of draft.types) {
    if (type.name.trim().toLowerCase() === NAMA_TIKET.toLowerCase()) {
      throw new Error(`Nama "${NAMA_TIKET}" dipakai untuk tiket. Pilih "Pakai tiket" di Cara masuk pengunjung.`);
    }
  }
  // Tiket masuk disimpan lebih dulu, jadi tampil paling atas di halaman acara.
  for (const type of [draft.tiket, ...draft.types].filter(Boolean)) {
    const jenis = {
      nama: type.name.trim(), kuota: type.hasQuota ? type.quota : null, harga: null, pertanyaan: [],
      jam_mulai: type.schedule?.start || null, jam_selesai: type.schedule?.end || null
    };
    if (jenis.jam_selesai && jenis.jam_mulai && jenis.jam_selesai <= jenis.jam_mulai) {
      throw new Error(`Jam selesai "${jenis.nama}" harus setelah jam mulai`);
    }
    if (type.fee) {
      jenis.harga = Number(type.fee.price);
      jenis.tutup_jam_sebelum = Number(type.fee.closeHours);
      if (!type.fee.qrisFile) throw new Error(`Unggah gambar QRIS untuk "${jenis.nama || 'jenis berbayar'}"`);
      jenis.qris = await compactImageData(type.fee.qrisFile, 900, 0.9);
    }
    jenis.pertanyaan = type.fields.map(field => ({
      label: field.label.trim(), tipe: field.kind, wajib: !!field.required,
      opsi: field.kind === 'pilihan' ? String(field.options).split(',').map(item => item.trim()).filter(Boolean) : []
    }));
    result.push(jenis);
  }
  return result;
}

async function onCreateSubmit(event) {
  event.preventDefault();
  if (!draft) return;
  const form = event.currentTarget;
  const submit = form.querySelector('button[type="submit"]');
  const value = id => document.getElementById(id).value.trim();
  submit.disabled = true;
  try {
    const posterFile = document.getElementById('cePoster').files?.[0];
    const body = {
      judul: value('ceTitle'), kategori: value('ceCategory'),
      tanggal: value('ceDate'), jam: value('ceTime'), zona: value('ceZone'),
      provinsi_id: Number(value('ceProvince')), kota: value('ceCity'), tempat: value('ceVenue'),
      deskripsi: value('ceDesc'), aturan_refund: value('ceRefund'),
      poster: posterFile ? await compactImageData(posterFile, 1600, 0.85) : null
    };
    if (draft.editId) {
      await ganti(`/acara/${draft.editId}`, body);
      toast('Perubahan acara disimpan');
    } else {
      body.jenis = await buildTypes();
      const { id } = await kirim('/acara', body);
      const diAcaraku = !document.querySelector('[data-view-panel="organizer"]').hidden;
      closeModal('createEventModal');
      setOrganizerRoute(id, 'pengaturan');
      if (diAcaraku) syncAlamat();   // alamatnya ikut, supaya muat ulang dan Kembali membuka halaman yang benar
      toast('Acara diterbitkan. Sekarang muncul di halaman Acara.');
    }
    draft = null;
    closeModal('createEventModal');
    window.EventArt.refresh();
  } catch (error) {
    toast(error.message);
  } finally {
    submit.disabled = false;
  }
}

export function initOrganizer() {
  const root = document.getElementById('organizerRoot');
  root?.addEventListener('click', onOrganizerClick);
  root?.addEventListener('submit', onOrganizerSubmit);
  root?.addEventListener('change', event => {
    const input = event.target.closest('[data-org-file="qr"]');
    if (!input) return;
    scanFromPhoto(input.files?.[0]);
    input.value = '';
  });
  const form = document.getElementById('createEventForm');
  form?.addEventListener('click', onDraftClick);
  form?.addEventListener('input', onDraftInput);
  form?.addEventListener('change', onDraftInput);
  form?.addEventListener('submit', onCreateSubmit);
}

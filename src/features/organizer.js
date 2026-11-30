import { events } from '../data/events.js';
import { db, persist, newId, getCurrentUser } from '../core/store.js';
import { regStatus, takenCount } from '../core/rules.js';
import { escapeHtml, openModal, closeModal, toast, askReason, compactImageData } from '../core/dom.js';
import { generateTicketCode } from './tickets.js';

const CATEGORIES = [['musik', 'Musik'], ['seni', 'Seni'], ['pop', 'Pop culture'], ['komunitas', 'Komunitas'], ['pasar', 'Pasar kreatif']];
const ZONES = ['WIB', 'WITA', 'WIT'];
const KINDS = [['teks', 'Teks'], ['angka', 'Angka'], ['pilihan', 'Pilihan'], ['checkbox', 'Checkbox'], ['file', 'Unggah file']];
const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const rupiah = value => 'Rp' + Number(value).toLocaleString('id-ID');
const clock = ts => new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

/* ---------- Acara buatan Penyelenggara -> katalog acara yang dipakai Jelajahi ---------- */

function toCatalogEvent(mine) {
  const [year, month, day] = mine.startsAt.slice(0, 10).split('-').map(Number);
  const time = mine.startsAt.slice(11, 16).replace(':', '.');
  const weekday = DAYS[new Date(year, month - 1, day).getDay()];
  const category = CATEGORIES.find(([key]) => key === mine.categoryKey);
  const categoryLabel = category ? category[1] : 'Acara';
  return {
    id: mine.id, organizer: true, deleted: !!mine.deleted, cancelled: !!mine.cancelled, startsAt: mine.startsAt, refundRule: mine.refundRule || '',
    title: mine.title, category: categoryLabel, filters: [mine.categoryKey],
    day: String(day).padStart(2, '0'), month: MONTHS_SHORT[month - 1],
    date: `${weekday}, ${day} ${MONTHS[month - 1]} ${year} · ${time} ${mine.tz}`,
    place: [mine.venue, mine.city, mine.province].filter(Boolean).join(', '),
    image: mine.image || '', description: mine.description || '', tags: [categoryLabel],
    types: mine.types.map(type => ({
      id: type.id, name: type.name, gratis: type.gratis, price: type.gratis ? 'Gratis' : rupiah(type.price),
      quota: type.quota, closeHours: type.closeHours, closed: !!type.closed, qris: type.qris || '',
      fields: type.fields.map(field => ({ ...field, options: field.options || [] })),
      note: `${type.gratis ? 'Gratis' : 'Berbayar'} · ${type.quota ? 'Kuota ' + type.quota : 'Tanpa batas kuota'}`
    }))
  };
}

export function syncOrganizerEvents() {
  Object.keys(events).filter(key => key.startsWith('org-')).forEach(key => delete events[key]);
  db.myEvents.forEach(mine => { events[mine.id] = toCatalogEvent(mine); });
}

/* ---------- Halaman Penyelenggara ---------- */

let manageId = null;
let manageTab = 'pendaftar';
let checkinResult = null;

const badge = (text, tone = '') => `<span class="org-badge ${tone}">${escapeHtml(text)}</span>`;

function regsOf(mine) {
  return db.regs.filter(registration => registration.event === mine.title);
}

function cardHtml(mine) {
  const catalog = events[mine.id] || toCatalogEvent(mine);
  const pending = regsOf(mine).filter(registration => regStatus(registration) === 'menunggu_approval').length;
  const badges = [
    mine.cancelled ? badge('Dibatalkan', 'bad') : '',
    mine.types.length ? badge(`${mine.types.length} jenis pendaftaran`) : badge('Bebas datang'),
    pending ? badge(`${pending} menunggu`, 'wait') : ''
  ].join('');
  return `<article class="org-card"><div><h3>${escapeHtml(mine.title)}</h3><p class="muted">${escapeHtml(catalog.date)} · ${escapeHtml(catalog.place)}</p><div class="org-badges">${badges}</div></div><button class="button-secondary" type="button" data-org="manage" data-id="${escapeHtml(mine.id)}">Kelola</button></article>`;
}

function listHtml() {
  const head = '<div class="org-toolbar"><button class="button-primary" type="button" data-org="create">Buat acara</button></div>';
  const visible = db.myEvents.filter(item => !item.deleted);
  if (!visible.length) {
    return head + '<div class="org-empty"><h3>Belum ada acara</h3><p>Acara yang kamu buat muncul di sini dan di halaman Jelajahi.</p></div>';
  }
  return head + `<div class="org-list">${visible.reverse().map(cardHtml).join('')}</div>`;
}

function regRowHtml(mine, registration) {
  const status = regStatus(registration);
  const type = mine.types.find(item => item.name === registration.type);
  const paid = !!type && !type.gratis;
  const lines = [];
  (registration.answers || []).forEach(answer => lines.push([answer.label, answer.value || '-']));
  if (registration.contact) lines.push(['Kontak', registration.contact]);
  const details = lines.map(([label, value]) => `<li><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></li>`).join('');
  const proof = paid
    ? (registration.proofImage
      ? `<div class="org-proof"><img src="${escapeHtml(registration.proofImage)}" alt="Bukti pembayaran ${escapeHtml(registration.displayName || '')}"><small>${escapeHtml(registration.proofName || '')}</small></div>`
      : '<p class="muted">Bukti pembayaran belum ada.</p>')
    : '';
  let state;
  if (status === 'disetujui') {
    state = badge('Disetujui', 'ok') + (registration.code ? ` <code>${escapeHtml(registration.code)}</code>` : '')
      + (registration.checkedInAt ? ' ' + badge(`Cek-in ${clock(registration.checkedInAt)}`, 'ok') : '');
  } else if (status === 'ditolak') {
    state = badge('Ditolak', 'bad') + (registration.rejectReason ? `<p class="muted">Alasan: ${escapeHtml(registration.rejectReason)}</p>` : '');
  } else {
    state = badge('Menunggu persetujuan', 'wait');
  }
  const actions = status === 'menunggu_approval'
    ? `<div class="org-actions">${paid ? '<small class="muted">Pastikan uang benar-benar sudah diterima sebelum menyetujui.</small>' : ''}<button class="button-primary button-small" type="button" data-org="approve" data-reg="${escapeHtml(registration.id)}">Setujui</button><button class="button-secondary button-small" type="button" data-org="reject" data-reg="${escapeHtml(registration.id)}">Tolak</button></div>`
    : '';
  return `<article class="org-reg"><div class="org-reg-head"><div><strong>${escapeHtml(registration.displayName || '(tanpa nama)')}</strong><small class="muted">${escapeHtml(registration.type)}${paid ? ' · berbayar' : ' · gratis'}</small></div><div>${state}</div></div>${details ? `<ul class="org-answers">${details}</ul>` : ''}${proof}${actions}</article>`;
}

function pendaftarHtml(mine) {
  if (!mine.types.length) {
    return '<p class="muted">Acara ini bebas datang: pengunjung tidak mendaftar, tidak mendapat tiket, dan tidak dicatat.</p>';
  }
  const regs = regsOf(mine).sort((a, b) => (b.ts || 0) - (a.ts || 0));
  if (!regs.length) return '<p class="muted">Belum ada pendaftar.</p>';
  return regs.map(registration => regRowHtml(mine, registration)).join('');
}

function cekinHtml(mine) {
  if (!mine.types.length) return '<p class="muted">Acara bebas datang tidak memakai tiket, jadi tidak ada cek-in.</p>';
  const approved = regsOf(mine).filter(registration => regStatus(registration) === 'disetujui');
  const done = approved.filter(registration => registration.checkedInAt).sort((a, b) => b.checkedInAt - a.checkedInAt);
  const result = checkinResult
    ? `<div class="org-result ${checkinResult.tone}"><strong>${escapeHtml(checkinResult.title)}</strong><span>${escapeHtml(checkinResult.detail)}</span></div>`
    : '';
  const recent = done.slice(0, 8).map(registration => `<li><span>${escapeHtml(registration.displayName || '-')} · ${escapeHtml(registration.type)}</span><b>${clock(registration.checkedInAt)}</b></li>`).join('');
  return `<form class="org-checkin" data-org-form="checkin"><div class="field"><label for="checkinCode">Kode tiket</label><input id="checkinCode" autocomplete="off" autocapitalize="characters" maxlength="12" placeholder="Contoh: K7M2QX" required></div><button class="button-primary" type="submit">Cek-in</button></form><p class="muted org-note">Scan QR lewat kamera baru ada di versi nyata (kamera browser butuh HTTPS). Di dummy, ketik kode tiket.</p>${result}<p class="muted">${done.length} dari ${approved.length} tiket disetujui sudah cek-in.</p>${recent ? `<ul class="org-answers">${recent}</ul>` : ''}`;
}

function pengaturanHtml(mine) {
  const types = mine.types.length
    ? mine.types.map(type => {
      const taken = takenCount(mine, type);
      return `<div class="org-type"><div><strong>${escapeHtml(type.name)}</strong><small class="muted">${type.gratis ? 'Gratis' : rupiah(type.price)} · ${taken}${type.quota ? ' / ' + type.quota : ''} pendaftar${type.closed ? ' · ditutup' : ''}</small></div><button class="button-secondary button-small" type="button" data-org="toggle-type" data-type="${escapeHtml(type.id)}"${mine.cancelled ? ' disabled' : ''}>${type.closed ? 'Buka pendaftaran' : 'Tutup pendaftaran'}</button></div>`;
    }).join('')
    : '<p class="muted">Acara ini tidak memakai jenis pendaftaran.</p>';
  const refund = mine.refundRule ? `<h4>Aturan refund</h4><p class="muted">${escapeHtml(mine.refundRule)}</p>` : '';
  const cancel = mine.cancelled
    ? '<p class="muted">Acara ini sudah dibatalkan. Tiket yang terbit menjadi hangus. Kamu bertanggung jawab mengembalikan uang peserta yang sudah membayar.</p><button class="button-danger" type="button" data-org="delete">Hapus acara</button>'
    : '<button class="button-danger" type="button" data-org="cancel">Batalkan acara</button><p class="muted org-note">Acara bisa dihapus setelah dibatalkan. Edit acara belum tersedia di dummy ini.</p>';
  return `<h4>Jenis pendaftaran</h4>${types}${refund}<h4>Pembatalan</h4>${cancel}`;
}

function manageHtml(mine) {
  const catalog = events[mine.id] || toCatalogEvent(mine);
  const tabs = [['pendaftar', 'Pendaftar'], ['cekin', 'Cek-in'], ['pengaturan', 'Pengaturan']];
  const body = manageTab === 'cekin' ? cekinHtml(mine) : manageTab === 'pengaturan' ? pengaturanHtml(mine) : pendaftarHtml(mine);
  return `<div class="org-manage"><button class="org-back" type="button" data-org="back">← Semua acara</button><h2>${escapeHtml(mine.title)}</h2><p class="muted">${escapeHtml(catalog.date)} · ${escapeHtml(catalog.place)}</p>${mine.cancelled ? '<div class="notice notice-danger">Acara ini dibatalkan.</div>' : ''}<div class="org-tabs" role="tablist">${tabs.map(([key, label]) => `<button type="button" role="tab" class="org-tab${manageTab === key ? ' active' : ''}" aria-selected="${manageTab === key}" data-org="tab" data-tab="${key}">${label}</button>`).join('')}</div><div class="org-body">${body}</div></div>`;
}

export function renderOrganizer() {
  const root = document.getElementById('organizerRoot');
  if (!root) return;
  const selected = db.myEvents.find(item => item.id === manageId);
  if (!selected) manageId = null;
  root.innerHTML = selected ? manageHtml(selected) : listHtml();
}

function selectedEvent() {
  return db.myEvents.find(item => item.id === manageId) || null;
}

function doCheckin(code) {
  const mine = selectedEvent();
  if (!mine) return;
  const value = code.trim().toUpperCase();
  const registration = regsOf(mine).find(item => item.code && item.code === value);
  if (!registration) {
    checkinResult = { tone: 'bad', title: 'Tidak dikenal', detail: 'Kode ini tidak ada untuk acara ini.' };
  } else if (mine.cancelled) {
    checkinResult = { tone: 'bad', title: 'Hangus', detail: 'Acara dibatalkan, tiket tidak bisa dipakai.' };
  } else if (registration.checkedInAt) {
    checkinResult = { tone: 'warn', title: 'Sudah dipakai', detail: `Cek-in pada ${clock(registration.checkedInAt)} · ${registration.displayName || ''}` };
  } else {
    registration.checkedInAt = Date.now();
    registration.checkedInBy = getCurrentUser();
    persist();
    checkinResult = { tone: 'ok', title: 'Sah', detail: `${registration.displayName || '-'} · ${registration.type}` };
  }
  window.EventArt.refresh();
  document.getElementById('checkinCode')?.focus();
}

async function onOrganizerClick(event) {
  const target = event.target.closest('[data-org]');
  if (!target) return;
  const action = target.dataset.org;
  const mine = selectedEvent();

  if (action === 'create') return openCreateEvent();
  if (action === 'manage') { manageId = target.dataset.id; manageTab = 'pendaftar'; checkinResult = null; return renderOrganizer(); }
  if (action === 'back') { manageId = null; checkinResult = null; return renderOrganizer(); }
  if (action === 'tab') { manageTab = target.dataset.tab; checkinResult = null; return renderOrganizer(); }
  if (!mine) return;

  if (action === 'approve' || action === 'reject') {
    const registration = db.regs.find(item => item.id === target.dataset.reg);
    if (!registration || regStatus(registration) !== 'menunggu_approval') return;
    const type = mine.types.find(item => item.name === registration.type);
    if (action === 'approve') {
      if (type && !type.gratis && !confirm('Pastikan pembayaran benar-benar sudah kamu terima. Setujui pendaftaran ini?')) return;
      registration.status = 'disetujui';
      registration.code = generateTicketCode();
      persist();
      window.EventArt.refresh();
      toast('Pendaftaran disetujui. Tiket terbit.');
      return;
    }
    const reason = await askReason({ title: 'Tolak pendaftaran', confirmLabel: 'Tolak', placeholder: 'Contoh: bukti pembayaran tidak valid' });
    if (!reason || regStatus(registration) !== 'menunggu_approval') return;
    registration.status = 'ditolak';
    registration.rejectReason = reason;
    persist();
    window.EventArt.refresh();
    toast('Pendaftaran ditolak');
    return;
  }

  if (action === 'toggle-type') {
    const type = mine.types.find(item => item.id === target.dataset.type);
    if (!type || mine.cancelled) return;
    type.closed = !type.closed;
    persist();
    window.EventArt.refresh();
    toast(type.closed ? 'Pendaftaran ditutup' : 'Pendaftaran dibuka');
    return;
  }

  if (action === 'delete') {
    if (!mine.cancelled || !confirm('Hapus acara ini dari EventArt?')) return;
    // Sudah ada pendaftar: hanya disembunyikan supaya datanya tetap tersimpan.
    if (regsOf(mine).length) mine.deleted = true;
    else db.myEvents.splice(db.myEvents.indexOf(mine), 1);
    manageId = null;
    persist();
    window.EventArt.refresh();
    toast('Acara dihapus');
    return;
  }

  if (action === 'cancel') {
    if (mine.cancelled) return;
    if (!confirm('Batalkan acara ini? Tiket yang sudah terbit menjadi hangus, dan kamu bertanggung jawab mengembalikan uang peserta yang sudah membayar.')) return;
    mine.cancelled = true;
    mine.cancelledAt = Date.now();
    persist();
    window.EventArt.refresh();
    toast('Acara dibatalkan');
  }
}

function onOrganizerSubmit(event) {
  const form = event.target.closest('[data-org-form="checkin"]');
  if (!form) return;
  event.preventDefault();
  doCheckin(form.querySelector('#checkinCode').value);
}

/* ---------- Form buat acara ---------- */

let draft = null;
const blankType = () => ({ name: '', quota: '', hasQuota: false, fee: null, fields: [] });
const blankField = () => ({ label: '', kind: 'teks', required: true, options: '' });
const todayValue = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

function feeHtml(type, index) {
  const fee = type.fee;
  return `<div class="ce-fee"><div class="ce-type-head"><strong>Biaya pendaftaran</strong><button type="button" class="ce-x" data-ce="remove-fee" data-ti="${index}" aria-label="Hapus biaya, jadikan gratis">✕</button></div><div class="field"><label>Biaya (Rp)</label><input data-t="price" type="number" min="1" step="1" required value="${escapeHtml(fee.price)}"></div><div class="field"><label>Pendaftaran berbayar ditutup (jam sebelum acara)</label><input data-t="closeHours" type="number" min="1" step="1" required value="${escapeHtml(fee.closeHours)}"></div><div class="field"><label>Gambar QRIS (opsional di dummy)</label><input data-t="qris" type="file" accept="image/*"><small class="muted">${fee.qrisFile ? 'Dipilih: ' + escapeHtml(fee.qrisFile.name) : 'Kalau kosong, peserta melihat QRIS contoh.'}</small></div></div>`;
}

function fieldRowHtml(field, fieldIndex) {
  const kinds = KINDS.map(([value, label]) => `<option value="${value}"${field.kind === value ? ' selected' : ''}>${label}</option>`).join('');
  const options = field.kind === 'pilihan'
    ? `<input data-f="options" placeholder="Pilihan dipisah koma, mis. S, M, L" required value="${escapeHtml(field.options)}">` : '';
  return `<div class="ce-field" data-fi="${fieldIndex}"><input data-f="label" placeholder="Pertanyaan, mis. Judul karya" required maxlength="60" value="${escapeHtml(field.label)}"><select data-f="kind" aria-label="Tipe jawaban">${kinds}</select>${options}<label class="check-row"><input type="checkbox" data-f="required"${field.required ? ' checked' : ''}><span>Wajib</span></label><button type="button" class="ce-x" data-ce="remove-field" aria-label="Hapus pertanyaan">✕</button></div>`;
}

function typeHtml(type, index) {
  const fee = type.fee
    ? feeHtml(type, index)
    : `<div class="ce-fee-add"><button type="button" class="button-secondary button-small" data-ce="add-fee" data-ti="${index}">Tambah Biaya Pendaftaran</button><small class="muted">Tanpa biaya, pendaftaran ini gratis.</small></div>`;
  const quota = type.hasQuota
    ? `<div class="ce-fee"><div class="ce-type-head"><strong>Kuota</strong><button type="button" class="ce-x" data-ce="remove-quota" data-ti="${index}" aria-label="Hapus batas kuota">✕</button></div><div class="field"><label>Jumlah tempat</label><input data-t="quota" type="number" min="1" step="1" required value="${escapeHtml(type.quota)}"></div></div>`
    : `<div class="ce-fee-add"><button type="button" class="button-secondary button-small" data-ce="add-quota" data-ti="${index}">Batasi Kuota</button></div>`;
  return `<div class="ce-type" data-ti="${index}"><div class="ce-type-head"><strong>Jenis pendaftaran ${index + 1}</strong><button type="button" class="ce-x" data-ce="remove-type" data-ti="${index}" aria-label="Hapus jenis pendaftaran">✕</button></div><div class="field"><label>Nama (mis. Lomba Menggambar, Daftar Stan)</label><input data-t="name" required maxlength="60" value="${escapeHtml(type.name)}"></div>${fee}${quota}<div class="ce-fields">${type.fields.map(fieldRowHtml).join('')}<button type="button" class="button-secondary button-small" data-ce="add-field" data-ti="${index}">Tambah Pertanyaan</button></div></div>`;
}

function renderTypes() {
  const box = document.getElementById('ceTypes');
  if (!box || !draft) return;
  box.innerHTML = draft.types.map(typeHtml).join('');
  const hasFee = draft.types.some(type => type.fee);
  document.getElementById('ceRefundWrap').hidden = !hasFee;
  document.getElementById('ceRefund').required = hasFee;
}

function createFormHtml() {
  const categories = CATEGORIES.map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
  const zones = ZONES.map(zone => `<option>${zone}</option>`).join('');
  return `<div class="field"><label for="ceTitle">Nama acara</label><input id="ceTitle" required maxlength="80"></div>
<div class="field"><label for="ceCategory">Kategori</label><select id="ceCategory" required>${categories}</select></div>
<div class="field-grid"><div class="field"><label for="ceDate">Tanggal</label><input id="ceDate" type="date" required min="${todayValue()}"></div><div class="field"><label for="ceTime">Jam mulai</label><input id="ceTime" type="time" required></div><div class="field"><label for="ceZone">Zona waktu</label><select id="ceZone">${zones}</select></div></div>
<div class="field-grid two"><div class="field"><label for="ceProvince">Provinsi</label><input id="ceProvince" required maxlength="60"></div><div class="field"><label for="ceCity">Kota</label><input id="ceCity" required maxlength="60"></div></div>
<div class="field"><label for="ceVenue">Tempat</label><input id="ceVenue" required maxlength="100" placeholder="Nama gedung atau lokasi"></div>
<div class="field"><label for="ceDesc">Deskripsi</label><textarea id="ceDesc" maxlength="1000" placeholder="Ceritakan acaranya"></textarea></div>
<div class="field"><label for="cePoster">Poster (opsional)</label><input id="cePoster" type="file" accept="image/*"></div>
<section class="ce-registration"><h4>Pendaftaran</h4><p class="muted">Secara bawaan pengunjung bebas datang tanpa tiket dan tidak dicatat. Tambahkan jenis pendaftaran kalau ada lomba atau stan.</p><div id="ceTypes"></div><button type="button" class="button-secondary" data-ce="add-type">Tambah Jenis Pendaftaran</button></section>
<div class="field" id="ceRefundWrap" hidden><label for="ceRefund">Aturan refund</label><textarea id="ceRefund" maxlength="500" placeholder="Contoh: Jika acara dibatalkan, biaya dikembalikan penuh dalam 7 hari."></textarea><small class="muted">Ditampilkan di halaman acara.</small></div>
<div class="form-actions"><button type="button" class="button-secondary" data-ce="cancel">Batal</button><button class="button-primary" type="submit">Terbitkan acara</button></div>`;
}

export function openCreateEvent() {
  const form = document.getElementById('createEventForm');
  if (!form) return;
  draft = { types: [] };
  form.innerHTML = createFormHtml();
  renderTypes();
  openModal('createEventModal');
}

function onDraftInput(event) {
  if (!draft) return;
  const input = event.target;
  const typeEl = input.closest('[data-ti]');
  if (!typeEl) return;
  const type = draft.types[Number(typeEl.dataset.ti)];
  if (!type) return;

  if (input.dataset.t) {
    const key = input.dataset.t;
    if (key === 'qris') { if (type.fee) type.fee.qrisFile = input.files?.[0] || null; }
    else if ((key === 'price' || key === 'closeHours') && type.fee) type.fee[key] = input.value;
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

function onDraftClick(event) {
  const button = event.target.closest('[data-ce]');
  if (!button || !draft) return;
  const typeIndex = Number(button.dataset.ti ?? button.closest('.ce-type')?.dataset.ti);
  const type = draft.types[typeIndex];
  switch (button.dataset.ce) {
    case 'add-type': draft.types.push(blankType()); renderTypes(); break;
    case 'remove-type': draft.types.splice(typeIndex, 1); renderTypes(); break;
    case 'add-fee': if (type) { type.fee = { price: '', closeHours: '12', qrisFile: null }; renderTypes(); } break;
    case 'remove-fee': if (type) { type.fee = null; renderTypes(); } break;
    case 'add-quota': if (type) { type.hasQuota = true; renderTypes(); } break;
    case 'remove-quota': if (type) { type.hasQuota = false; type.quota = ''; renderTypes(); } break;
    case 'add-field': if (type) { type.fields.push(blankField()); renderTypes(); } break;
    case 'remove-field': {
      const index = Number(button.closest('[data-fi]')?.dataset.fi);
      if (type && Number.isInteger(index)) { type.fields.splice(index, 1); renderTypes(); }
      break;
    }
    case 'cancel': draft = null; closeModal('createEventModal'); break;
    default: break;
  }
}

/** Mengembalikan daftar jenis pendaftaran yang sudah divalidasi, atau null (dengan toast) kalau ada yang salah. */
async function buildTypes() {
  const names = new Set();
  const result = [];
  for (const type of draft.types) {
    const name = type.name.trim();
    if (!name) { toast('Nama jenis pendaftaran wajib diisi'); return null; }
    if (names.has(name.toLowerCase())) { toast('Nama jenis pendaftaran tidak boleh sama dalam satu acara'); return null; }
    names.add(name.toLowerCase());

    const quota = String(type.quota).trim() === '' ? null : Number(type.quota);
    if (quota !== null && (!Number.isInteger(quota) || quota < 1)) { toast('Kuota harus bilangan bulat minimal 1, atau dikosongkan'); return null; }

    let price = 0;
    let closeHours = 12;
    let qris = '';
    if (type.fee) {
      price = Number(type.fee.price);
      closeHours = Number(type.fee.closeHours);
      if (!Number.isInteger(price) || price < 1) { toast('Biaya harus bilangan bulat minimal 1'); return null; }
      if (!Number.isInteger(closeHours) || closeHours < 1) { toast('Batas tutup pendaftaran berbayar minimal 1 jam'); return null; }
      if (type.fee.qrisFile) qris = await compactImageData(type.fee.qrisFile, 640, 0.85);
    }

    const fields = [];
    for (const field of type.fields) {
      const label = field.label.trim();
      if (!label) { toast('Pertanyaan tidak boleh kosong'); return null; }
      let options = [];
      if (field.kind === 'pilihan') {
        options = String(field.options).split(',').map(item => item.trim()).filter(Boolean);
        if (options.length < 2) { toast(`Pertanyaan "${label}" butuh minimal 2 pilihan`); return null; }
      }
      fields.push({ label, kind: field.kind, required: !!field.required, options });
    }
    result.push({ id: newId('t'), name, gratis: !type.fee, price, quota, closeHours, closed: false, qris, fields });
  }
  return result;
}

async function onCreateSubmit(event) {
  event.preventDefault();
  if (!draft) return;
  const form = event.currentTarget;
  const submit = form.querySelector('button[type="submit"]');
  const value = id => document.getElementById(id).value.trim();

  const title = value('ceTitle');
  if (Object.values(events).some(item => item.title.toLowerCase() === title.toLowerCase())) {
    toast('Sudah ada acara dengan nama itu. Pakai nama lain.');
    return;
  }

  submit.disabled = true;
  try {
    const types = await buildTypes();
    if (!types) return;
    const hasFee = types.some(type => !type.gratis);
    const posterFile = document.getElementById('cePoster').files?.[0];
    const image = posterFile ? await compactImageData(posterFile) : '';
    const mine = {
      id: newId('org-'), title, categoryKey: value('ceCategory'),
      startsAt: `${value('ceDate')}T${value('ceTime')}`, tz: value('ceZone'),
      province: value('ceProvince'), city: value('ceCity'), venue: value('ceVenue'),
      description: value('ceDesc'), image, refundRule: hasFee ? value('ceRefund') : '',
      cancelled: false, createdAt: Date.now(), types
    };
    db.myEvents.push(mine);
    persist();
    draft = null;
    closeModal('createEventModal');
    manageId = null;
    window.EventArt.refresh();
    toast('Acara diterbitkan. Sekarang muncul di Jelajahi.');
  } finally {
    submit.disabled = false;
  }
}

export function initOrganizer() {
  const root = document.getElementById('organizerRoot');
  root?.addEventListener('click', onOrganizerClick);
  root?.addEventListener('submit', onOrganizerSubmit);
  const form = document.getElementById('createEventForm');
  form?.addEventListener('click', onDraftClick);
  form?.addEventListener('input', onDraftInput);
  form?.addEventListener('change', onDraftInput);
  form?.addEventListener('submit', onCreateSubmit);
}

/** Halaman Penyelenggara: daftar acara, pendaftar, cek-in (scan QR), pengaturan, buat dan edit acara. */
import { api, kirim, ubah, ganti, hapus } from '../core/api.js';
import { sesi, muatKategori } from '../core/store.js';
import { escapeHtml, openModal, closeModal, toast, askReason, compactImageData, confirmDialog } from '../core/dom.js';
import { formatAcara, nilaiInput, rupiah, jam } from '../core/waktu.js';

const ZONES = ['WIB', 'WITA', 'WIT'];
const KINDS = [['teks', 'Teks'], ['angka', 'Angka'], ['pilihan', 'Pilihan (pilih satu)'], ['checkbox', 'Checkbox'], ['file', 'Unggah file']];
const JAM_KUNCI_EDIT = 48;

let myEvents = [];
let manageId = null;
let manageTab = 'pendaftar';
let manageData = null;      // { jenis, pendaftar }
let checkinResult = null;

const badge = (text, tone = '') => `<span class="org-badge ${tone}">${escapeHtml(text)}</span>`;
const tempat = acara => [acara.tempat, acara.kota, acara.provinsi].filter(Boolean).join(', ');

/* ---------- Daftar acara ---------- */

function cardHtml(acara) {
  const waktu = formatAcara(acara.mulai_pada, acara.zona_waktu);
  const badges = [
    acara.dibatalkan ? badge('Dibatalkan', 'bad') : '',
    acara.jumlah_jenis ? badge(`${acara.jumlah_jenis} jenis pendaftaran`) : badge('Bebas datang'),
    acara.jumlah_menunggu ? badge(`${acara.jumlah_menunggu} menunggu`, 'wait') : ''
  ].join('');
  return `<article class="org-card"><div><h3>${escapeHtml(acara.judul)}</h3><p class="muted">${escapeHtml(waktu.full)} · ${escapeHtml(tempat(acara))}</p><div class="org-badges">${badges}</div></div><button class="button-secondary" type="button" data-org="manage" data-id="${acara.id}">Kelola</button></article>`;
}

function listHtml() {
  const head = '<div class="org-toolbar"><button class="button-primary" type="button" data-org="create">Buat acara</button></div>';
  if (!myEvents.length) {
    return head + '<div class="org-empty"><h3>Belum ada acara</h3><p>Acara yang kamu buat muncul di sini, di Jelajahi, dan di beranda.</p></div>';
  }
  return head + `<div class="org-list">${myEvents.map(cardHtml).join('')}</div>`;
}

/* ---------- Kelola satu acara ---------- */

function regRowHtml(reg) {
  const paid = reg.harga_saat_daftar != null;
  const lines = reg.jawaban.map(answer => {
    const value = answer.berkas
      ? `<a href="${escapeHtml(answer.berkas)}" target="_blank" rel="noopener">Lihat berkas</a>`
      : escapeHtml(answer.nilai ?? '-');
    return `<li><span>${escapeHtml(answer.label)}</span><b>${value}</b></li>`;
  }).join('');
  const proof = paid
    ? (reg.bukti_bayar
      ? `<div class="org-proof"><a href="${escapeHtml(reg.bukti_bayar)}" target="_blank" rel="noopener"><img src="${escapeHtml(reg.bukti_bayar)}" alt="Bukti pembayaran ${escapeHtml(reg.nama_tampil)}"></a><small class="muted">${rupiah(reg.harga_saat_daftar)}</small></div>`
      : `<p class="muted">Bukti pembayaran belum ada${reg.status === 'menunggu_bayar' ? ` (batas ${jam(reg.batas_bayar)})` : ''}.</p>`)
    : '';
  const STATE = {
    menunggu_bayar: badge('Menunggu pembayaran', 'wait'),
    menunggu_approval: badge('Menunggu persetujuan', 'wait'),
    ditolak: badge('Ditolak', 'bad'),
    kedaluwarsa: badge('Kedaluwarsa', 'bad'),
    dibatalkan: badge('Dibatalkan peserta', 'bad'),
    diblokir: badge('Diblokir', 'bad')
  };
  let state = STATE[reg.status] || '';
  if (reg.status === 'disetujui') {
    state = badge('Disetujui', 'ok') + (reg.kode ? ` <code>${escapeHtml(reg.kode)}</code>` : '')
      + (reg.cekin_pada ? ' ' + badge(`Cek-in ${jam(reg.cekin_pada)}`, 'ok') : '');
  }
  if (reg.alasan_penolakan) state += `<p class="muted">Alasan: ${escapeHtml(reg.alasan_penolakan)}</p>`;
  const actions = reg.status === 'menunggu_approval'
    ? `<div class="org-actions">${paid ? '<small class="muted">Pastikan uang benar-benar sudah diterima sebelum menyetujui.</small>' : ''}<button class="button-primary button-small" type="button" data-org="approve" data-reg="${reg.id}" data-paid="${paid ? 1 : 0}">Setujui</button><button class="button-secondary button-small" type="button" data-org="reject" data-reg="${reg.id}">Tolak</button></div>`
    : '';
  return `<article class="org-reg"><div class="org-reg-head"><div><strong>${escapeHtml(reg.nama_tampil)}</strong><small class="muted">@${escapeHtml(reg.username)} · ${escapeHtml(reg.jenis_nama)}${paid ? ' · berbayar' : ' · gratis'}</small></div><div>${state}</div></div>${lines ? `<ul class="org-answers">${lines}</ul>` : ''}${proof}${actions}</article>`;
}

function pendaftarHtml(acara) {
  if (!acara.jumlah_jenis) return '<p class="muted">Acara ini bebas datang: pengunjung tidak mendaftar, tidak mendapat tiket, dan tidak dicatat.</p>';
  if (!manageData.pendaftar.length) return '<p class="muted">Belum ada pendaftar.</p>';
  const waiting = manageData.pendaftar.filter(reg => reg.status === 'menunggu_approval');
  const others = manageData.pendaftar.filter(reg => reg.status !== 'menunggu_approval');
  return [...waiting, ...others].map(regRowHtml).join('');
}

function cekinHtml(acara) {
  if (!acara.jumlah_jenis) return '<p class="muted">Acara bebas datang tidak memakai tiket, jadi tidak ada cek-in.</p>';
  const approved = manageData.pendaftar.filter(reg => reg.status === 'disetujui');
  const done = approved.filter(reg => reg.cekin_pada).sort((a, b) => new Date(b.cekin_pada) - new Date(a.cekin_pada));
  const result = checkinResult
    ? `<div class="org-result ${checkinResult.tone}"><strong>${escapeHtml(checkinResult.title)}</strong><span>${escapeHtml(checkinResult.detail)}</span></div>`
    : '';
  const recent = done.slice(0, 8).map(reg => `<li><span>${escapeHtml(reg.nama_tampil)} · ${escapeHtml(reg.jenis_nama)}</span><b>${jam(reg.cekin_pada)}</b></li>`).join('');
  return `<div class="org-scan"><button class="button-primary" type="button" data-org="scan">Scan QR dengan kamera</button><div class="org-video" hidden><video playsinline muted></video><button class="button-secondary button-small" type="button" data-org="scan-stop">Tutup kamera</button></div></div>
  <form class="org-checkin" data-org-form="checkin"><div class="field"><label for="checkinCode">Atau ketik kode tiket</label><input id="checkinCode" autocomplete="off" autocapitalize="characters" maxlength="12" placeholder="Contoh: K7M2QX" required></div><button class="button-primary" type="submit">Cek-in</button></form>
  <p class="muted org-note">Kamera di browser butuh HTTPS (atau localhost).</p>${result}<p class="muted">${done.length} dari ${approved.length} tiket disetujui sudah cek-in.</p>${recent ? `<ul class="org-answers">${recent}</ul>` : ''}`;
}

function editLocked(acara) {
  return Date.now() >= new Date(acara.mulai_pada).getTime() - JAM_KUNCI_EDIT * 3600000;
}

function pengaturanHtml(acara) {
  const types = manageData.jenis.length
    ? manageData.jenis.map(jenis => `<div class="org-type"><div><strong>${escapeHtml(jenis.nama)}</strong><small class="muted">${jenis.harga ? rupiah(jenis.harga) : 'Gratis'} · ${jenis.terisi}${jenis.kuota ? ' / ' + jenis.kuota : ''} tempat terisi${jenis.ditutup ? ' · ditutup' : ''}</small></div><button class="button-secondary button-small" type="button" data-org="toggle-type" data-type="${jenis.id}" data-closed="${jenis.ditutup ? 1 : 0}"${acara.dibatalkan ? ' disabled' : ''}>${jenis.ditutup ? 'Buka pendaftaran' : 'Tutup pendaftaran'}</button></div>`).join('')
    : '<p class="muted">Acara ini tidak memakai jenis pendaftaran.</p>';
  const refund = acara.aturan_refund ? `<h4>Aturan refund</h4><p class="muted">${escapeHtml(acara.aturan_refund)}</p>` : '';
  const edit = acara.dibatalkan ? ''
    : editLocked(acara)
      ? `<h4>Edit acara</h4><p class="muted">Edit dikunci ${JAM_KUNCI_EDIT} jam sebelum acara mulai.</p>`
      : `<h4>Edit acara</h4><button class="button-secondary" type="button" data-org="edit">Edit informasi acara</button><p class="muted org-note">Jenis pendaftaran tidak bisa diubah setelah terbit. Pendaftar lama tetap memakai data dan harga lama.</p>`;
  const cancel = acara.dibatalkan
    ? '<p class="muted">Acara ini sudah dibatalkan. Tiket yang terbit menjadi hangus. Kamu bertanggung jawab mengembalikan uang peserta yang sudah membayar.</p><button class="button-danger" type="button" data-org="delete">Hapus acara</button>'
    : '<button class="button-danger" type="button" data-org="cancel">Batalkan acara</button><p class="muted org-note">Acara bisa dihapus setelah dibatalkan.</p>';
  return `<h4>Jenis pendaftaran</h4>${types}${refund}${edit}<h4>Pembatalan</h4>${cancel}`;
}

function manageHtml(acara) {
  const waktu = formatAcara(acara.mulai_pada, acara.zona_waktu);
  const tabs = [['pendaftar', 'Pendaftar'], ['cekin', 'Cek-in'], ['pengaturan', 'Pengaturan']];
  const body = manageTab === 'cekin' ? cekinHtml(acara) : manageTab === 'pengaturan' ? pengaturanHtml(acara) : pendaftarHtml(acara);
  return `<div class="org-manage"><button class="org-back" type="button" data-org="back">← Semua acara</button><h2>${escapeHtml(acara.judul)}</h2><p class="muted">${escapeHtml(waktu.full)} · ${escapeHtml(tempat(acara))}</p>${acara.dibatalkan ? '<div class="notice notice-danger">Acara ini dibatalkan.</div>' : ''}<div class="org-tabs" role="tablist">${tabs.map(([key, label]) => `<button type="button" role="tab" class="org-tab${manageTab === key ? ' active' : ''}" aria-selected="${manageTab === key}" data-org="tab" data-tab="${key}">${label}</button>`).join('')}</div><div class="org-body">${body}</div></div>`;
}

export async function renderOrganizer() {
  const root = document.getElementById('organizerRoot');
  if (!root || sesi.pengguna?.peran !== 'penyelenggara') return;
  stopScan();
  try {
    myEvents = (await api('/penyelenggara/acara')).acara;
    const selected = myEvents.find(item => item.id === manageId);
    if (!selected) {
      manageId = null;
      root.innerHTML = listHtml();
      return;
    }
    manageData = await api(`/acara/${selected.id}/pendaftar`);
    root.innerHTML = manageHtml(selected);
  } catch (error) {
    toast(error.message);
  }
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
    if (hasil === 'hangus') detail = 'Tiket hangus (acara dibatalkan atau peserta diblokir).';
    checkinResult = { tone, title, detail };
    navigator.vibrate?.(hasil === 'sah' ? 80 : [60, 60, 60]);
  } catch (error) {
    toast(error.message);
  } finally {
    checking = false;
  }
  const scanning = !!scanState;
  manageData = await api(`/acara/${acara.id}/pendaftar`).catch(() => manageData);
  if (!scanning) {
    document.getElementById('organizerRoot').innerHTML = manageHtml(acara);
    document.getElementById('checkinCode')?.focus();
  } else {
    // Perbarui hasil tanpa mematikan kamera.
    const holder = document.querySelector('.org-result') || document.createElement('div');
    holder.className = `org-result ${checkinResult.tone}`;
    holder.innerHTML = `<strong>${escapeHtml(checkinResult.title)}</strong><span>${escapeHtml(checkinResult.detail)}</span>`;
    if (!holder.isConnected) document.querySelector('.org-note')?.after(holder);
  }
}

let scanState = null;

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

async function startScan() {
  if (scanState) return;
  if (!navigator.mediaDevices?.getUserMedia) return toast('Kamera butuh HTTPS atau browser yang mendukung');
  let stream;
  try {
    const jsQR = await loadJsQR();
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const box = document.querySelector('.org-video');
    const video = box.querySelector('video');
    video.srcObject = stream;
    await video.play();
    box.hidden = false;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    scanState = { stream, last: '', lastAt: 0, frame: 0 };
    const tick = () => {
      if (!scanState) return;
      if (video.readyState >= 2) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0);
        const found = jsQR(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' });
        const code = found?.data?.trim().toUpperCase();
        // Kode yang sama tidak diproses ulang dalam 3 detik.
        if (code && (code !== scanState.last || Date.now() - scanState.lastAt > 3000)) {
          scanState.last = code;
          scanState.lastAt = Date.now();
          doCheckin(code);
        }
      }
      scanState.frame = requestAnimationFrame(tick);
    };
    tick();
  } catch (error) {
    stream?.getTracks().forEach(track => track.stop());
    toast(error.name === 'NotAllowedError' ? 'Izin kamera ditolak' : (error.message || 'Kamera tidak bisa dibuka'));
  }
}

function stopScan() {
  if (!scanState) return;
  cancelAnimationFrame(scanState.frame);
  scanState.stream.getTracks().forEach(track => track.stop());
  scanState = null;
  const box = document.querySelector('.org-video');
  if (box) box.hidden = true;
}
export { stopScan };

/* ---------- Aksi ---------- */

async function onOrganizerClick(event) {
  const target = event.target.closest('[data-org]');
  if (!target) return;
  const action = target.dataset.org;
  const acara = selectedEvent();

  if (action === 'create') return openEventForm();
  if (action === 'manage') { manageId = Number(target.dataset.id); manageTab = 'pendaftar'; checkinResult = null; return renderOrganizer(); }
  if (action === 'back') { manageId = null; checkinResult = null; return renderOrganizer(); }
  if (action === 'tab') { manageTab = target.dataset.tab; checkinResult = null; stopScan(); document.getElementById('organizerRoot').innerHTML = manageHtml(acara); return; }
  if (action === 'scan') return startScan();
  if (action === 'scan-stop') return stopScan();
  if (!acara) return;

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
      if (tutup) {
        const ok = await confirmDialog({ title: 'Tutup pendaftaran', message: 'Pendaftar yang belum mengunggah bukti bayar akan kedaluwarsa. Lanjutkan?', confirmLabel: 'Tutup' });
        if (!ok) return;
      }
      await ubah(`/jenis/${target.dataset.type}`, { ditutup: tutup });
      toast(tutup ? 'Pendaftaran ditutup' : 'Pendaftaran dibuka');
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

function onOrganizerSubmit(event) {
  const form = event.target.closest('[data-org-form="checkin"]');
  if (!form) return;
  event.preventDefault();
  const input = form.querySelector('#checkinCode');
  doCheckin(input.value).then(() => { const next = document.getElementById('checkinCode'); if (next) next.value = ''; });
}

/* ---------- Form buat / edit acara ---------- */

let draft = null;
let provinsiList = [];
const blankType = () => ({ name: '', quota: '', hasQuota: false, fee: null, fields: [] });
const blankField = () => ({ label: '', kind: 'teks', required: true, options: '' });
const todayValue = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

function feeHtml(type, index) {
  const fee = type.fee;
  return `<div class="ce-fee"><div class="ce-type-head"><strong>Biaya pendaftaran</strong><button type="button" class="ce-x" data-ce="remove-fee" data-ti="${index}" aria-label="Hapus biaya, jadikan gratis">✕</button></div><div class="field"><label>Biaya (Rp)</label><input data-t="price" type="number" min="1" step="1" required value="${escapeHtml(fee.price)}"></div><div class="field"><label>Pendaftaran berbayar ditutup (jam sebelum acara)</label><input data-t="closeHours" type="number" min="1" max="720" step="1" required value="${escapeHtml(fee.closeHours)}"></div><div class="field"><label>Gambar QRIS untuk pembayaran</label><input data-t="qris" type="file" accept="image/*"${fee.qrisFile ? '' : ' required'}><small class="muted">${fee.qrisFile ? 'Dipilih: ' + escapeHtml(fee.qrisFile.name) : 'Peserta membayar lewat QRIS ini, di luar EventArt.'}</small></div></div>`;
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
    : `<div class="ce-fee-add"><button type="button" class="button-secondary button-small" data-ce="add-fee" data-ti="${index}">Tambah Biaya Pendaftaran</button><small class="muted">Tanpa biaya, pendaftaran ini gratis (ditutup 24 jam sebelum acara).</small></div>`;
  const quota = type.hasQuota
    ? `<div class="ce-fee"><div class="ce-type-head"><strong>Kuota</strong><button type="button" class="ce-x" data-ce="remove-quota" data-ti="${index}" aria-label="Hapus batas kuota">✕</button></div><div class="field"><label>Jumlah tempat</label><input data-t="quota" type="number" min="1" step="1" required value="${escapeHtml(type.quota)}"></div></div>`
    : `<div class="ce-fee-add"><button type="button" class="button-secondary button-small" data-ce="add-quota" data-ti="${index}">Batasi Kuota</button></div>`;
  return `<div class="ce-type" data-ti="${index}"><div class="ce-type-head"><strong>Jenis pendaftaran ${index + 1}</strong><button type="button" class="ce-x" data-ce="remove-type" data-ti="${index}" aria-label="Hapus jenis pendaftaran">✕</button></div><div class="field"><label>Nama (mis. Lomba Menggambar, Daftar Stan)</label><input data-t="name" required maxlength="60" value="${escapeHtml(type.name)}"></div>${fee}${quota}<div class="ce-fields">${type.fields.map(fieldRowHtml).join('')}<button type="button" class="button-secondary button-small" data-ce="add-field" data-ti="${index}">Tambah Pertanyaan</button></div></div>`;
}

function renderTypes() {
  const box = document.getElementById('ceTypes');
  if (!box || !draft) return;
  box.innerHTML = draft.types.map(typeHtml).join('');
  const hasFee = draft.types.some(type => type.fee) || draft.editHasFee;
  document.getElementById('ceRefundWrap').hidden = !hasFee;
  document.getElementById('ceRefund').required = hasFee;
}

function createFormHtml(acara) {
  const categories = sesi.kategori.map(k => `<option value="${escapeHtml(k.kode)}"${acara?.kategori.kode === k.kode ? ' selected' : ''}>${escapeHtml(k.nama)}</option>`).join('');
  const zones = ZONES.map(zone => `<option${acara?.zona_waktu === zone ? ' selected' : ''}>${zone}</option>`).join('');
  const provinces = provinsiList.map(p => `<option value="${p.id}"${acara?.provinsi_id === p.id ? ' selected' : ''}>${escapeHtml(p.nama)}</option>`).join('');
  const waktu = acara ? nilaiInput(acara.mulai_pada, acara.zona_waktu) : { tanggal: '', jam: '' };
  const registration = acara ? '' : `<section class="ce-registration"><h4>Pendaftaran</h4><p class="muted">Secara bawaan pengunjung bebas datang tanpa tiket dan tidak dicatat. Tambahkan jenis pendaftaran kalau ada lomba atau stan.</p><div id="ceTypes"></div><button type="button" class="button-secondary" data-ce="add-type">Tambah Jenis Pendaftaran</button></section>`;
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

export async function openEventForm(acara = null) {
  const form = document.getElementById('createEventForm');
  if (!form) return;
  try {
    await muatKategori();
    if (!provinsiList.length) provinsiList = (await api('/provinsi')).provinsi;
  } catch (error) {
    return toast(error.message);
  }
  draft = { types: [], editId: acara?.id || null, editHasFee: !!acara?.aturan_refund };
  form.innerHTML = createFormHtml(acara);
  document.getElementById('createEventTitle').textContent = acara ? 'Edit acara' : 'Buat acara';
  if (acara) {
    document.getElementById('ceRefundWrap').hidden = !draft.editHasFee;
    document.getElementById('ceRefund').required = draft.editHasFee;
  } else renderTypes();
  document.getElementById('ceProvince').addEventListener('change', loadCities);
  loadCities();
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

async function buildTypes() {
  const result = [];
  for (const type of draft.types) {
    const jenis = { nama: type.name.trim(), kuota: type.hasQuota ? type.quota : null, harga: null, pertanyaan: [] };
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
      manageId = id;
      manageTab = 'pengaturan';
      toast('Acara diterbitkan. Sekarang muncul di Jelajahi dan beranda.');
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
  const form = document.getElementById('createEventForm');
  form?.addEventListener('click', onDraftClick);
  form?.addEventListener('input', onDraftInput);
  form?.addEventListener('change', onDraftInput);
  form?.addEventListener('submit', onCreateSubmit);
}

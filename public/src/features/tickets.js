/** Halaman "Tiket saya": semua pendaftaran akun ini beserta tiketnya. */
import { api } from '../core/api.js';
import { sesi } from '../core/store.js';
import { escapeHtml, createElement, toast, icon, tutupDenganKembali, tandaHasil } from '../core/dom.js';
import { formatAcara, rupiah, tanggalJam, rentangJam, jam } from '../core/waktu.js';
import { kerangka, gagalMuat } from '../core/kerangka.js';

/** Label dan warna status, digabung dari status pendaftaran dan status tiket. */
function keadaan(item) {
  if (item.tiket) {
    if (item.tiket.status === 'hangus') return ['Hangus', 'bad'];
    if (item.tiket.status === 'terpakai') return ['Sudah dipakai', 'ok'];
    return ['Disetujui', 'ok'];
  }
  return ({
    menunggu_approval: ['Menunggu persetujuan', 'wait'],
    ditolak: ['Ditolak', 'bad']
  })[item.status] || [item.status, 'wait'];
}

const statusHtml = item => {
  const [label, tone] = keadaan(item);
  return `<span class="tk-status ${tone}">${escapeHtml(label)}</span>`;
};

const qrSrc = tiket => tiket.qr || `/api/tiket/${encodeURIComponent(tiket.kode)}/qr.svg`;   // tiket.qr: hanya tiket latihan di tutorial
const qrImg = tiket => `<img class="qr" src="${qrSrc(tiket)}" alt="QR tiket ${escapeHtml(tiket.kode)}">`;

/** QR yang bisa diketuk untuk diperbesar. Di dalam tombol tiket dipakai span (tombol tidak boleh bersarang). */
function qrZoomable(item, tag = 'button') {
  const dead = item.tiket.status !== 'valid' ? ' is-dead' : '';
  const attrs = tag === 'button' ? 'type="button"' : 'role="button" tabindex="-1"';
  return `<${tag} ${attrs} class="tk-qrwrap${dead}" data-tk="zoom" data-id="${item.id}" aria-label="Perbesar QR tiket">${qrImg(item.tiket)}<span class="tk-zoom-hint">${icon('zoom-in', 'material-icon')}</span></${tag}>`;
}

function stubHtml(item) {
  if (!item.tiket) return '<span>QR belum tersedia</span>';
  return `${qrZoomable(item, 'span')}<code>${escapeHtml(item.tiket.kode)}</code>`;
}

let items = [];

/** Buang tiket yang sedang tampil (data latihan tutorial). */
export function lupakanTiket() {
  items = [];
  document.querySelector('[data-view-panel="tickets"] .ticket-isi')?.remove();
  ['ticketModal', 'qrZoom'].forEach(id => document.getElementById(id)?.remove());
}

export async function renderTickets() {
  const panel = document.querySelector('[data-view-panel="tickets"]');
  if (!panel) return;
  const empty = panel.querySelector('.ticket-empty');
  let wadah = panel.querySelector('.ticket-isi');
  if (!wadah) panel.append(wadah = createElement('div', 'ticket-isi'));
  // Daftar yang sudah tampil dibiarkan sampai yang baru datang, kecuali milik akun lain.
  const pemilik = String(sesi.pengguna?.id ?? '');
  if (wadah.dataset.pemilik !== pemilik) wadah.replaceChildren();
  wadah.dataset.pemilik = pemilik;
  if (!sesi.pengguna) {
    items = [];
    if (empty) {
      empty.hidden = false;
      empty.querySelector('h2').textContent = 'Masuk untuk melihat tiket';
      empty.querySelector('p').textContent = 'Tiket dan status pendaftaranmu tersimpan di akunmu.';
    }
    return;
  }
  if (!wadah.querySelector('.tk-item')) {
    wadah.innerHTML = kerangka('tiket');
    if (empty) empty.hidden = true;
  }
  let data;
  try {
    data = (await api('/saya/pendaftaran')).pendaftaran;
  } catch (error) {
    if (wadah.dataset.pemilik === pemilik && wadah.querySelector('.kerangka')) gagalMuat(wadah, 'Tiket belum bisa dimuat.', renderTickets);
    return toast(error.message);
  }
  if (wadah.dataset.pemilik !== pemilik) return;   // sudah ganti akun
  items = data;
  wadah.replaceChildren();
  if (empty) empty.hidden = items.length > 0;
  if (!items.length) return;

  const list = document.createElement('div');
  list.className = 'ticket-list';
  items.forEach(item => {
    const waktu = formatAcara(item.acara.mulai_pada, item.acara.zona_waktu);
    const extra = [];
    if (item.alasan_penolakan) extra.push(`<span>Alasan: ${escapeHtml(item.alasan_penolakan)}</span>`);
    if (item.acara.dibatalkan) extra.push('<span>Acara dibatalkan</span>');
    const row = document.createElement('div');
    row.className = 'tk-item';
    row.innerHTML = `
      <button type="button" class="tk" data-tk="buka" data-id="${item.id}">
        <span class="tk-date"><small>${waktu.month}</small><strong>${waktu.day}</strong></span>
        <span class="tk-info"><strong>${escapeHtml(item.acara.judul)}</strong><span>${escapeHtml(item.jenis)}${item.jam_mulai ? ` · ${escapeHtml(rentangJam(item.jam_mulai, item.jam_selesai, item.acara.zona_waktu))}` : ''}</span><span>${escapeHtml(item.acara.tempat)}, ${escapeHtml(item.acara.kota)}</span>${extra.join('')}${statusHtml(item)}</span>
        <span class="tk-stub">${stubHtml(item)}</span>
      </button>`;
    list.append(row);
  });
  list.addEventListener('click', onTicketClick);
  wadah.append(list);
}

function onTicketClick(event) {
  const target = event.target.closest('[data-tk]');
  if (!target) return;
  const item = items.find(entry => entry.id === Number(target.dataset.id));
  if (!item) return;
  if (target.dataset.tk === 'zoom') { event.stopPropagation(); return openQrZoom(item); }
  openTicket(item);
}

/** QR layar penuh berlatar putih: mudah dipindai dari layar HP. Ketuk di mana saja atau Esc untuk menutup. */
function openQrZoom(item) {
  if (!item.tiket) return;
  document.getElementById('qrZoom')?.remove();
  const opener = document.activeElement;
  const dead = item.tiket.status !== 'valid';
  const overlay = document.createElement('div');
  overlay.id = 'qrZoom';
  overlay.className = 'qr-zoom';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'QR tiket diperbesar');
  overlay.innerHTML = `
    <button type="button" class="qr-zoom-close" aria-label="Tutup">${icon('close', 'material-icon')}</button>
    <div class="qr-zoom-card${dead ? ' is-dead' : ''}">
      <strong>${escapeHtml(item.acara.judul)}</strong>
      <span>${escapeHtml(item.nama_tampil)} · ${escapeHtml(item.jenis)}</span>
      <span class="qr-zoom-qr"><img src="${qrSrc(item.tiket)}" alt="QR tiket ${escapeHtml(item.tiket.kode)}"></span>
      <code>${escapeHtml(item.tiket.kode)}</code>
      ${dead ? `<em>${item.tiket.status === 'hangus' ? 'Tiket hangus' : 'Tiket sudah dipakai'}</em>` : ''}
    </div>
    <p class="qr-zoom-hint">Naikkan kecerahan layar agar QR mudah dipindai. Ketuk di mana saja untuk menutup.</p>`;
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey, true);
    opener?.focus?.({ preventScroll: true });
    lepas();
  };
  const lepas = tutupDenganKembali(close);
  // Esc hanya menutup zoom, modal tiket di belakangnya tetap terbuka.
  const onKey = event => { if (event.key === 'Escape') { event.stopImmediatePropagation(); close(); } };
  overlay.addEventListener('click', close);
  document.addEventListener('keydown', onKey, true);
  document.body.append(overlay);
  overlay.querySelector('.qr-zoom-close').focus();
  pantauCekin(item);
}

function openTicket(item) {
  const waktu = formatAcara(item.acara.mulai_pada, item.acara.zona_waktu);
  document.getElementById('ticketModal')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'ticketModal';
  backdrop.className = 'modal-backdrop open';
  let visual;
  if (item.tiket) {
    const note = item.tiket.status === 'hangus' ? 'Tiket hangus dan tidak bisa dipakai'
      : item.tiket.status === 'terpakai' ? `Sudah dipakai untuk cek-in ${tanggalJam(item.tiket.cekin_pada)}`
      : 'Tunjukkan QR ini ke penyelenggara saat cek-in';
    visual = `${qrZoomable(item)}<code>${escapeHtml(item.tiket.kode)}</code><p class="tk-note">${note}</p>`;
  } else if (item.status === 'ditolak') {
    visual = `<div class="tk-wait">Pendaftaran ditolak${item.alasan_penolakan ? `<br>Alasan: ${escapeHtml(item.alasan_penolakan)}` : ''}</div>`;
  } else {
    visual = '<div class="tk-wait">QR muncul setelah pendaftaran disetujui</div>';
  }
  backdrop.innerHTML = `
    <div class="modal tk-full" role="dialog" aria-modal="true" aria-label="Detail tiket">
      <button type="button" class="tk-close" aria-label="Tutup">${icon('close', 'material-icon')}</button>
      <h3>${escapeHtml(item.acara.judul)}</h3><p>${escapeHtml(item.jenis)}</p>
      ${visual}
      <dl><dt>Nama</dt><dd>${escapeHtml(item.nama_tampil)}</dd><dt>Tanggal</dt><dd>${escapeHtml(waktu.full)}</dd>${item.jam_mulai ? `<dt>Jam kegiatan</dt><dd>${escapeHtml(rentangJam(item.jam_mulai, item.jam_selesai, item.acara.zona_waktu))}</dd>` : ''}<dt>Tempat</dt><dd>${escapeHtml(item.acara.tempat)}, ${escapeHtml(item.acara.kota)}</dd>${item.harga ? `<dt>Biaya</dt><dd>${rupiah(item.harga)}</dd>` : ''}<dt>Status</dt><dd>${statusHtml(item)}</dd></dl>
    </div>`;
  backdrop.querySelector('.tk-close').addEventListener('click', () => backdrop.remove());
  backdrop.querySelector('[data-tk="zoom"]')?.addEventListener('click', () => openQrZoom(item));
  backdrop.addEventListener('click', event => { if (event.target === backdrop) backdrop.remove(); });
  document.body.append(backdrop);
  backdrop.querySelector('.tk-close').focus();
  pantauCekin(item);
}

/* ---------- Realtime: QR yang sedang ditunjukkan langsung berubah saat dipindai ---------- */

let pantauan = null;   // { id, timer }

/**
 * Selama QR tiket yang masih berlaku terbuka (detail tiket atau QR besar), tanyakan statusnya
 * ke server tiap 3 detik. Begitu penyelenggara memindainya, tanda centang muncul di atas QR.
 * Berhenti sendiri saat QR ditutup.
 */
function pantauCekin(item) {
  if (item.tiket?.status !== 'valid' || pantauan?.id === item.id) return;
  clearInterval(pantauan?.timer);
  const masihTerbuka = () => document.querySelector(`#ticketModal [data-id="${item.id}"], #qrZoom`);
  const cek = async () => {
    if (!masihTerbuka()) { clearInterval(pantauan?.timer); pantauan = null; return; }
    if (document.hidden) return;
    try {
      const baru = (await api('/saya/pendaftaran')).pendaftaran.find(entry => entry.id === item.id);
      if (!baru?.tiket || baru.tiket.status === 'valid') return;
      clearInterval(pantauan?.timer);
      pantauan = null;
      item.tiket = baru.tiket;
      tandaiTerpakai(item);
      renderTickets();   // daftar di belakangnya ikut berubah
    } catch { /* coba lagi di putaran berikutnya */ }
  };
  pantauan = { id: item.id, timer: setInterval(cek, 3000) };
}

/** Tampilkan hasil cek-in di atas QR yang sedang terbuka. */
function tandaiTerpakai(item) {
  const sudah = item.tiket.status === 'terpakai';
  const tone = sudah ? 'ok' : 'bad';
  const judul = sudah ? 'Cek-in berhasil' : 'Tiket hangus';
  const keterangan = sudah && item.tiket.cekin_pada ? `Pukul ${jam(item.tiket.cekin_pada)}` : '';
  const sampul = `<span class="tk-cekin">${tandaHasil(tone)}<strong>${judul}</strong>${keterangan ? `<small>${keterangan}</small>` : ''}</span>`;
  document.querySelectorAll('#ticketModal .tk-qrwrap, #qrZoom .qr-zoom-qr').forEach(wadah => {
    wadah.classList.add('is-dead');
    wadah.querySelector('.tk-cekin')?.remove();
    wadah.insertAdjacentHTML('beforeend', sampul);
  });
  const catatan = document.querySelector('#ticketModal .tk-note');
  if (catatan) catatan.textContent = sudah ? `Sudah dipakai untuk cek-in ${tanggalJam(item.tiket.cekin_pada)}` : 'Tiket hangus dan tidak bisa dipakai';
  const status = document.querySelector('#ticketModal dd .tk-status');
  if (status) status.outerHTML = statusHtml(item);
  navigator.vibrate?.(sudah ? 120 : [60, 60, 60]);
}

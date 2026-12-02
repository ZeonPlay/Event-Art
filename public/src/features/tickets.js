/** Halaman "Tiket saya": semua pendaftaran akun ini beserta tiketnya. */
import { api } from '../core/api.js';
import { sesi } from '../core/store.js';
import { escapeHtml, toast } from '../core/dom.js';
import { formatAcara, rupiah, tanggalJam } from '../core/waktu.js';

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

const qrImg = kode => `<img class="qr" src="/api/tiket/${encodeURIComponent(kode)}/qr.svg" alt="QR tiket ${escapeHtml(kode)}">`;

function stubHtml(item) {
  if (!item.tiket) return '<span>QR belum tersedia</span>';
  const dead = item.tiket.status !== 'valid' ? ' is-dead' : '';
  return `<span class="tk-qrwrap${dead}">${qrImg(item.tiket.kode)}</span><code>${escapeHtml(item.tiket.kode)}</code>`;
}

let items = [];

export async function renderTickets() {
  const panel = document.querySelector('[data-view-panel="tickets"]');
  if (!panel) return;
  panel.querySelector('.ticket-list')?.remove();
  const empty = panel.querySelector('.ticket-empty');
  if (!sesi.pengguna) {
    items = [];
    if (empty) {
      empty.hidden = false;
      empty.querySelector('h2').textContent = 'Masuk untuk melihat tiket';
      empty.querySelector('p').textContent = 'Tiket dan status pendaftaranmu tersimpan di akunmu.';
    }
    return;
  }
  try {
    items = (await api('/saya/pendaftaran')).pendaftaran;
  } catch (error) {
    return toast(error.message);
  }
  panel.querySelector('.ticket-list')?.remove();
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
        <span class="tk-info"><strong>${escapeHtml(item.acara.judul)}</strong><span>${escapeHtml(item.jenis)}</span><span>${escapeHtml(item.acara.tempat)}, ${escapeHtml(item.acara.kota)}</span>${extra.join('')}${statusHtml(item)}</span>
        <span class="tk-stub">${stubHtml(item)}</span>
      </button>`;
    list.append(row);
  });
  list.addEventListener('click', onTicketClick);
  panel.append(list);
}

function onTicketClick(event) {
  const target = event.target.closest('[data-tk]');
  if (!target) return;
  const item = items.find(entry => entry.id === Number(target.dataset.id));
  if (item) openTicket(item);
}

export function openTicket(item) {
  const waktu = formatAcara(item.acara.mulai_pada, item.acara.zona_waktu);
  document.getElementById('ticketModal')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'ticketModal';
  backdrop.className = 'modal-backdrop open';
  let visual;
  if (item.tiket) {
    const dead = item.tiket.status !== 'valid' ? ' is-dead' : '';
    const note = item.tiket.status === 'hangus' ? 'Tiket hangus dan tidak bisa dipakai'
      : item.tiket.status === 'terpakai' ? `Sudah dipakai untuk cek-in ${tanggalJam(item.tiket.cekin_pada)}`
      : 'Tunjukkan QR ini ke penyelenggara saat cek-in';
    visual = `<span class="tk-qrwrap${dead}">${qrImg(item.tiket.kode)}</span><code>${escapeHtml(item.tiket.kode)}</code><p class="tk-note">${note}</p>`;
  } else if (item.status === 'ditolak') {
    visual = `<div class="tk-wait">Pendaftaran ditolak${item.alasan_penolakan ? `<br>Alasan: ${escapeHtml(item.alasan_penolakan)}` : ''}</div>`;
  } else {
    visual = '<div class="tk-wait">QR muncul setelah pendaftaran disetujui</div>';
  }
  backdrop.innerHTML = `
    <div class="modal tk-full" role="dialog" aria-modal="true" aria-label="Detail tiket">
      <button type="button" class="tk-close" aria-label="Tutup">✕</button>
      <h3>${escapeHtml(item.acara.judul)}</h3><p>${escapeHtml(item.jenis)}</p>
      ${visual}
      <dl><dt>Nama</dt><dd>${escapeHtml(item.nama_tampil)}</dd><dt>Tanggal</dt><dd>${escapeHtml(waktu.full)}</dd><dt>Tempat</dt><dd>${escapeHtml(item.acara.tempat)}, ${escapeHtml(item.acara.kota)}</dd>${item.harga ? `<dt>Biaya</dt><dd>${rupiah(item.harga)}</dd>` : ''}<dt>Status</dt><dd>${statusHtml(item)}</dd></dl>
    </div>`;
  backdrop.querySelector('.tk-close').addEventListener('click', () => backdrop.remove());
  backdrop.addEventListener('click', event => { if (event.target === backdrop) backdrop.remove(); });
  document.body.append(backdrop);
  backdrop.querySelector('.tk-close').focus();
}

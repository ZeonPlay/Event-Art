import { findEventByTitle } from '../data/events.js';
import { db, getCurrentUser, persist } from '../core/store.js';
import { regStatus } from '../core/rules.js';
import { escapeHtml } from '../core/dom.js';

function fakeQr(seed) {
  // Pola visual deterministik untuk demo. Ini BUKAN QR yang dapat dipindai.
  const size = 21;
  let hash = [...seed].reduce((value, character) => (value * 31 + character.charCodeAt(0)) >>> 0, 7);
  let cells = '';
  const finder = (x, y) => [[0, 0], [size - 7, 0], [0, size - 7]]
    .find(([left, top]) => x >= left - 1 && x <= left + 7 && y >= top - 1 && y <= top + 7);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      hash = (Math.imul(hash, 1103515245) + 12345) >>> 0;
      const finderPosition = finder(x, y);
      let on = (hash >>> 16) & 1;
      if (finderPosition) {
        const distance = Math.max(Math.abs(x - finderPosition[0] - 3), Math.abs(y - finderPosition[1] - 3));
        on = distance <= 3 && distance !== 2;
      }
      if (on) cells += `M${x} ${y}h1v1h-1z`;
    }
  }
  return `<svg class="qr" viewBox="-2 -2 ${size + 4} ${size + 4}" shape-rendering="crispEdges" role="img" aria-label="QR contoh"><rect x="-2" y="-2" width="${size + 4}" height="${size + 4}" fill="#fff"></rect><path d="${cells}" fill="#000"></path></svg>`;
}

/** Kode tiket 6 karakter tanpa karakter mirip (tanpa O/0, I/1/L). Unik di seluruh pendaftaran. */
export function generateTicketCode() {
  const characters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from({ length: 6 }, () => characters[Math.random() * characters.length | 0]).join('');
  } while (db.regs.some(registration => registration.code === code));
  return code;
}

const STATE_LABEL = {
  menunggu: 'Menunggu persetujuan', valid: 'Disetujui', terpakai: 'Sudah dipakai', hangus: 'Hangus', ditolak: 'Ditolak'
};
const STATE_CLASS = { menunggu: 'wait', valid: 'ok', terpakai: 'ok', hangus: 'bad', ditolak: 'bad' };

function ticketState(registration) {
  const status = regStatus(registration);
  if (status === 'ditolak') return 'ditolak';
  if (status !== 'disetujui') return 'menunggu';
  if (findEventByTitle(registration.event)?.cancelled) return 'hangus';
  if (registration.checkedInAt) return 'terpakai';
  return 'valid';
}

function ticketStatus(registration) {
  const state = ticketState(registration);
  return `<span class="tk-status ${STATE_CLASS[state]}">${STATE_LABEL[state]}</span>`;
}

function stubHtml(registration, state) {
  if (state === 'ditolak') return '<span>QR tidak tersedia</span>';
  if (!registration.code) return '<span>QR belum tersedia</span>';
  const dead = state === 'hangus' || state === 'terpakai' ? ' is-dead' : '';
  return `<span class="tk-qrwrap${dead}">${fakeQr(registration.code)}</span><code>${escapeHtml(registration.code)}</code>`;
}

export function renderTickets() {
  const panel = document.querySelector('[data-view-panel="tickets"]');
  if (!panel) return;
  panel.querySelector('.ticket-list')?.remove();
  const empty = panel.querySelector('.ticket-empty');
  if (empty) empty.hidden = db.regs.length > 0;
  if (!db.regs.length) return;

  const list = document.createElement('div');
  list.className = 'ticket-list';
  db.regs.forEach(registration => {
    const event = findEventByTitle(registration.event) || {};
    const state = ticketState(registration);
    const item = document.createElement('div');
    item.className = 'tk-item';
    const reason = state === 'ditolak' && registration.rejectReason
      ? `<span>Alasan: ${escapeHtml(registration.rejectReason)}</span>` : '';
    // Tombol demo hanya untuk acara contoh bawaan; acara buatan Penyelenggara disetujui lewat halaman Penyelenggara.
    const demoApprovable = state === 'menunggu' && !event.organizer;
    item.innerHTML = `
      <button type="button" class="tk">
        <span class="tk-date"><small>${escapeHtml(event.month || '')}</small><strong>${escapeHtml(event.day || '-')}</strong></span>
        <span class="tk-info"><strong>${escapeHtml(registration.event)}</strong><span>${escapeHtml(registration.type)}</span><span>${escapeHtml(event.place || '')}</span>${reason}${ticketStatus(registration)}</span>
        <span class="tk-stub">${stubHtml(registration, state)}</span>
      </button>
      ${demoApprovable ? '<button type="button" class="tk-demo">Demo: setujui</button>' : ''}`;
    item.querySelector('.tk').addEventListener('click', () => openTicket(registration));
    const demoButton = item.querySelector('.tk-demo');
    if (demoButton) demoButton.addEventListener('click', () => approveDemo(registration.event, registration.type));
    list.append(item);
  });
  panel.append(list);
}

export function approveDemo(eventName, typeName) {
  const registration = db.regs.find(item =>
    item.event === eventName && item.type === typeName && regStatus(item) === 'menunggu_approval'
  );
  if (!registration) return;
  registration.status = 'disetujui';
  registration.code = generateTicketCode();
  persist();
  window.EventArt.refresh();
}

export function openTicket(registration) {
  const event = findEventByTitle(registration.event) || {};
  const state = ticketState(registration);
  document.getElementById('ticketModal')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'ticketModal';
  backdrop.className = 'modal-backdrop open';
  let visual;
  if (state === 'ditolak') {
    visual = `<div class="tk-wait">Pendaftaran ditolak${registration.rejectReason ? `<br>Alasan: ${escapeHtml(registration.rejectReason)}` : ''}</div>`;
  } else if (registration.code) {
    const dead = state === 'hangus' || state === 'terpakai' ? ' is-dead' : '';
    const note = state === 'hangus' ? 'Tiket hangus dan tidak bisa dipakai'
      : state === 'terpakai' ? 'Tiket sudah dipakai untuk cek-in'
      : 'QR contoh, belum bisa di-scan';
    visual = `<span class="tk-qrwrap${dead}">${fakeQr(registration.code)}</span><code>${escapeHtml(registration.code)}</code><p class="tk-note">${note}</p>`;
  } else {
    visual = '<div class="tk-wait">QR muncul setelah pendaftaran disetujui</div>';
  }
  backdrop.innerHTML = `
    <div class="modal tk-full" role="dialog" aria-modal="true" aria-label="Detail tiket">
      <button type="button" class="tk-close" aria-label="Tutup">✕</button>
      <h3>${escapeHtml(registration.event)}</h3><p>${escapeHtml(registration.type)}</p>
      ${visual}
      <dl><dt>Nama</dt><dd>${escapeHtml(registration.displayName || getCurrentUser())}</dd><dt>Tanggal</dt><dd>${escapeHtml(event.date || '-')}</dd><dt>Tempat</dt><dd>${escapeHtml(event.place || '-')}</dd><dt>Status</dt><dd>${ticketStatus(registration)}</dd></dl>
    </div>`;
  backdrop.querySelector('.tk-close').addEventListener('click', () => backdrop.remove());
  document.body.append(backdrop);
  backdrop.querySelector('.tk-close').focus();
}

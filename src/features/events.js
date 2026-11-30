import { events, upcomingEventIds } from '../data/events.js';
import { escapeHtml, icon, openModal, closeModal, toast, compactImageData } from '../core/dom.js';
import { db, persist, newId, getCurrentUser, profileInitials } from '../core/store.js';
import { registrationBlock, regStatus } from '../core/rules.js';

function posterClass(id) {
  if (events[id]?.organizer) return 'poster-own';
  return ({
    'ruang-tengah': 'poster-ruang-tengah', otaku: 'poster-otaku',
    'ruang-rupa': 'poster-ruang-rupa', sketch: 'poster-sketch'
  })[id] || '';
}

function posterTitle(id) {
  if (events[id]?.organizer) return events[id].title;
  return ({
    'ruang-tengah': 'Ruang Tengah', otaku: 'Otaku Parade',
    'ruang-rupa': 'Ruang Rupa', sketch: 'Sketch & Sip'
  })[id] || 'EventArt';
}

function statusLabel(event) {
  if (event.cancelled) return 'Dibatalkan';
  return event.types.length ? 'Pendaftaran tersedia' : 'Bebas datang';
}

export function eventCard(id) {
  const event = events[id];
  if (!event) return '';
  const search = (event.title + ' ' + event.category + ' ' + event.place + ' ' + event.tags.join(' ')).toLowerCase();
  const image = event.image ? `<img src="${escapeHtml(event.image)}" alt="${escapeHtml(event.title)}" loading="lazy" onerror="this.hidden=true">` : '';
  return `<button class="event-card" type="button" data-event-card="${id}" data-category="${event.filters.join(' ')}" data-search="${escapeHtml(search)}" onclick="window.EventArt.openEvent('${id}')" aria-label="Lihat ${escapeHtml(event.title)}">
    <div class="event-cover"><div class="event-poster-fallback ${posterClass(id)}"><small>${escapeHtml(event.category)}</small><strong>${escapeHtml(posterTitle(id))}</strong></div>${image}</div>
    <div class="event-info"><span class="date-ticket"><small>${escapeHtml(event.month)}</small><strong>${escapeHtml(event.day)}</strong></span><span><h3>${escapeHtml(event.title)}</h3><span class="event-location">${escapeHtml(event.date)} · ${escapeHtml(event.place)}</span><span class="event-status-text${event.types.length && !event.cancelled ? ' is-registration' : ''}">${statusLabel(event)}</span></span></div>
  </button>`;
}

export function inlineEventCard(id) {
  const event = events[id];
  if (!event) return '';
  const title = posterTitle(id);
  // Dummy hanya punya satu akun lokal, jadi acara buatan sendiri memakai nama profil itu.
  const organizer = event.organizer ? getCurrentUser() : 'Panitia ' + title;
  const initials = event.organizer ? profileInitials(organizer) : title.slice(0, 2).toUpperCase();
  const media = event.image
    ? `<div class="post-media" data-fallback="${escapeHtml(title)}" onclick="window.EventArt.openEvent('${id}')"><img src="${escapeHtml(event.image)}" alt="Poster ${escapeHtml(event.title)}" onload="window.EventArt.fitMedia(this)" onerror="this.parentElement.classList.add('is-empty');this.remove()"></div>`
    : '';
  const search = escapeHtml((organizer + ' ' + event.title + ' ' + event.place + ' ' + event.tags.join(' ')).toLowerCase());
  return `<article class="post" data-post-id="event-${id}" data-search="${search}">
    <div class="post-top"><span class="avatar a6">${escapeHtml(initials)}</span><div class="post-user"><strong>${escapeHtml(organizer)} <span class="verified" title="Penyelenggara terverifikasi">${icon('check-circle')}</span></strong><small>Acara · ${escapeHtml(event.category)}</small></div>${moreMenuMarkup()}</div>
    <div class="post-copy"><p><b>${escapeHtml(event.title)}</b><br>${escapeHtml(event.date)} · ${escapeHtml(event.place)}</p></div>
    ${media}
    <div class="event-line"><span>${statusLabel(event)}</span><button class="button-primary" type="button" onclick="window.EventArt.openEvent('${id}')">${event.types.length ? 'Lihat & Daftar' : 'Lihat acara'}</button></div>
  </article>`;
}

function moreMenuMarkup() {
  return `<button class="more-btn" type="button" aria-label="Opsi postingan" aria-haspopup="menu" aria-expanded="false" onclick="window.EventArt.toggleReport(this)"><svg class="material-icon"><use href="#mi-more"></use></svg></button><div class="report-menu" role="menu"><button type="button" role="menuitem" onclick="window.EventArt.reportPost(this)">${icon('report')}Laporkan postingan</button></div>`;
}

export function renderEvents() {
  const grid = document.getElementById('exploreEventGrid');
  const upcoming = document.getElementById('upcomingEvents');
  if (grid) grid.innerHTML = Object.keys(events).filter(id => !events[id].deleted).map(eventCard).join('');
  if (upcoming) {
    upcoming.innerHTML = upcomingEventIds.map(id => {
      const event = events[id];
      return `<button class="event-mini" type="button" onclick="window.EventArt.openEvent('${id}')"><span class="date-ticket"><small>${escapeHtml(event.month)}</small><strong>${escapeHtml(event.day)}</strong></span><span><strong>${escapeHtml(event.title)}</strong><span>${escapeHtml(event.place)}</span><em>${statusLabel(event)}</em></span></button>`;
    }).join('');
  }
}

function carouselHtml(id, event) {
  const images = (event.images?.length ? event.images : [event.image]).filter(Boolean);
  const sources = images.length ? images : [''];
  const multi = images.length > 1;
  const slides = sources.map((src, index) => `<div class="cv-slide"><div class="event-poster-fallback ${posterClass(id)}"><small>${escapeHtml(event.category)}</small><strong>${escapeHtml(posterTitle(id))}</strong></div>${src ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(event.title)}${multi ? ` (foto ${index + 1} dari ${images.length})` : ''}"${index ? ' loading="lazy"' : ''} onload="window.EventArt.cvLoaded(this, ${index === 0})" onerror="this.hidden=true">` : ''}</div>`).join('');
  const nav = multi ? `<button type="button" class="cv-nav prev" aria-label="Foto sebelumnya" hidden><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"></path></svg></button><button type="button" class="cv-nav next" aria-label="Foto berikutnya"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"></path></svg></button><div class="cv-dots">${images.map((_, index) => `<i class="${index ? '' : 'on'}"></i>`).join('')}</div>` : '';
  return `<div class="cv"><div class="cv-track" tabindex="0" role="group" aria-label="Foto acara">${slides}</div>${nav}</div>`;
}

export function cvLoaded(image, first) {
  image.parentNode?.classList.add('ok');
  if (first && image.naturalWidth && image.naturalHeight) {
    image.closest('.cv')?.style.setProperty('--cv-ratio', Math.min(16 / 9, Math.max(3 / 4, image.naturalWidth / image.naturalHeight)));
  }
}

function initCarousel(root) {
  const carousel = root.querySelector('.cv');
  const track = carousel?.querySelector('.cv-track');
  const previous = carousel?.querySelector('.prev');
  const next = carousel?.querySelector('.next');
  if (!track || !previous || !next) return;
  const count = track.children.length;
  const dots = [...carousel.querySelectorAll('.cv-dots i')];
  const sync = () => {
    const index = Math.min(count - 1, Math.max(0, Math.round(track.scrollLeft / (track.clientWidth || 1))));
    previous.hidden = index === 0;
    next.hidden = index === count - 1;
    dots.forEach((dot, dotIndex) => dot.classList.toggle('on', dotIndex === index));
  };
  previous.addEventListener('click', () => track.scrollBy({ left: -track.clientWidth, behavior: 'smooth' }));
  next.addEventListener('click', () => track.scrollBy({ left: track.clientWidth, behavior: 'smooth' }));
  track.addEventListener('scroll', sync, { passive: true });
  sync();
}

function registrationButton(id, event, type, index) {
  const block = registrationBlock(event, type);
  if (block) return `<button class="button-secondary button-small" type="button" disabled>${escapeHtml(block)}</button>`;
  return `<button class="button-primary button-small" type="button" onclick="window.EventArt.startRegistration('${id}',${index})">Daftar</button>`;
}

export function openEvent(id) {
  const event = events[id];
  if (!event) return;
  const cancelled = event.cancelled
    ? `<div class="notice notice-danger">Acara ini dibatalkan. Penyelenggara bertanggung jawab mengembalikan uang peserta yang sudah membayar. Jika refund tidak diterima, peserta dapat melaporkan Penyelenggara.</div>`
    : '';
  const registration = event.types.length && !event.cancelled
    ? `<section class="event-registration"><h3>Pendaftaran kegiatan</h3>${event.types.map((type, index) => `<div class="registration-choice"><span><strong>${escapeHtml(type.name)}</strong><small>${escapeHtml(type.note)}</small></span><b>${escapeHtml(type.price)}</b>${registrationButton(id, event, type, index)}</div>`).join('')}</section>`
    : '';
  const refund = event.refundRule
    ? `<section class="event-registration"><h3>Aturan refund</h3><p class="event-description">${escapeHtml(event.refundRule)}</p></section>`
    : '';
  const content = document.getElementById('eventModalContent');
  content.innerHTML = `<div class="modal-head"><strong class="event-modal-category">${escapeHtml(event.category)}</strong><button class="modal-close" type="button" onclick="window.EventArt.closeModal('eventModal')" aria-label="Tutup">${icon('close')}</button></div>${carouselHtml(id, event)}<div class="event-modal-content"><h2 id="eventTitle">${escapeHtml(event.title)}</h2><div class="meta-line"><span>${icon('event')}${escapeHtml(event.date)}</span><span>${icon('location')}${escapeHtml(event.place)}</span></div>${cancelled}<p class="event-description">${escapeHtml(event.description)}</p>${registration}${refund}</div>`;
  openModal('eventModal');
  initCarousel(content);
  const modal = document.querySelector('#eventModal .modal');
  if (modal) modal.scrollTop = 0;
}

let pendingRegistration = null;

function fieldHtml(field, index) {
  const id = `regField${index}`;
  const label = escapeHtml(field.label);
  const required = field.required ? ' required' : '';
  const suffix = field.required ? '' : ' (opsional)';
  if (field.kind === 'checkbox') {
    return `<div class="field"><label class="check-row" for="${id}"><input id="${id}" type="checkbox" data-field="${index}"${required}><span>${label}${suffix}</span></label></div>`;
  }
  if (field.kind === 'pilihan') {
    const options = (field.options || []).map(option => `<option>${escapeHtml(option)}</option>`).join('');
    return `<div class="field"><label for="${id}">${label}${suffix}</label><select id="${id}" data-field="${index}"${required}><option value="">Pilih…</option>${options}</select></div>`;
  }
  if (field.kind === 'file') {
    return `<div class="field"><label for="${id}">${label}${suffix}</label><input id="${id}" type="file" data-field="${index}"${required}></div>`;
  }
  const type = field.kind === 'angka' ? 'number' : 'text';
  return `<div class="field"><label for="${id}">${label}${suffix}</label><input id="${id}" type="${type}" data-field="${index}" maxlength="200"${required}></div>`;
}

export function startRegistration(eventId, typeIndex) {
  const event = events[eventId];
  const type = event?.types[typeIndex];
  if (!type) return;

  if (db.adminRole === 'admin') {
    toast('Akun admin tidak bisa mendaftar acara');
    return;
  }

  const block = registrationBlock(event, type);
  if (block) {
    toast(block === 'Penuh' ? 'Kuota pendaftaran sudah penuh' : block === 'Dibatalkan' ? 'Acara ini dibatalkan' : 'Pendaftaran ini sudah ditutup');
    return;
  }

  // Ditolak biasa boleh daftar ulang (dokumen §7), jadi tidak dihitung sebagai pendaftaran yang sudah ada.
  if (db.regs.some(registration => registration.event === event.title && registration.type === type.name && regStatus(registration) !== 'ditolak')) {
    closeModal('eventModal');
    window.EventArt.navigate('tickets');
    toast('Kamu sudah mendaftar ini');
    return;
  }

  pendingRegistration = { event: event.title, type: type.name };
  closeModal('eventModal');
  const gratis = !!type.gratis;
  const extra = Array.isArray(type.fields)
    ? type.fields.map(fieldHtml).join('')
    : '<div class="field"><label for="contact">Kontak</label><input id="contact" required placeholder="Email atau nomor telepon"></div>';
  const paymentNotice = gratis
    ? '<div class="notice">Pendaftaran ini gratis. Penyelenggara akan memeriksa lalu menyetujui; tiket terbit setelah disetujui.</div>'
    : `<div class="notice">Tempat ditahan setelah kamu menekan Daftar. Unggah bukti pembayaran dalam 1 jam agar pendaftaran tidak kedaluwarsa.</div><div class="registration-total"><span>Total pembayaran</span><strong>${escapeHtml(type.price)}</strong></div>`;
  const content = document.getElementById('registerContent');
  content.innerHTML = `<form id="registrationForm"><p class="form-intro">${escapeHtml(event.title)} · ${escapeHtml(type.name)}</p><div class="field"><label for="displayName">Nama yang akan ditampilkan</label><input id="displayName" required maxlength="60" placeholder="Nama peserta atau kreator"></div>${extra}${paymentNotice}<button class="button-primary button-block" type="submit">${gratis ? 'Daftar' : 'Lanjut ke pembayaran'}</button></form>`;
  openModal('registerModal');

  document.getElementById('registrationForm').addEventListener('submit', submitEventRegistration);
}

function saveRegistration(registration, extra = {}) {
  db.regs.push({ id: newId('r'), ...registration, status: 'menunggu_approval', ts: Date.now(), ...extra });
  persist();
  closeModal('registerModal');
  window.EventArt.refresh();
  window.EventArt.navigate('tickets');
}

function submitEventRegistration(submitEvent) {
  submitEvent.preventDefault();
  const form = submitEvent.currentTarget;
  const registration = pendingRegistration;
  if (!registration) return;
  const eventInfo = Object.values(events).find(item => item.title === registration.event);
  const type = eventInfo?.types.find(item => item.name === registration.type);
  if (!eventInfo || !type) return;

  const block = registrationBlock(eventInfo, type);
  if (block) {
    pendingRegistration = null;
    closeModal('registerModal');
    toast(block === 'Penuh' ? 'Kuota pendaftaran sudah penuh' : 'Pendaftaran ini sudah ditutup');
    return;
  }

  registration.displayName = form.querySelector('#displayName').value.trim();
  if (Array.isArray(type.fields)) {
    registration.answers = type.fields.map((field, index) => {
      const input = form.querySelector(`[data-field="${index}"]`);
      let value = '';
      if (field.kind === 'checkbox') value = input.checked ? 'Ya' : 'Tidak';
      else if (field.kind === 'file') value = input.files?.[0]?.name || '';
      else value = input.value.trim();
      return { label: field.label, value };
    });
  } else {
    registration.contact = form.querySelector('#contact').value.trim();
  }

  if (type.gratis) {
    pendingRegistration = null;
    saveRegistration(registration);
    toast('Pendaftaran terkirim. Menunggu persetujuan Penyelenggara.');
    return;
  }

  const qris = type.qris
    ? `<div class="qris-demo"><div class="qris-wordmark">QRIS</div><img class="qris-img" src="${escapeHtml(type.qris)}" alt="QRIS pembayaran"><strong>${escapeHtml(type.price)}</strong></div><div class="notice">Pembayaran dilakukan di luar sistem EventArt. Bukti diperiksa manual oleh Penyelenggara.</div>`
    : `<div class="notice">Ini QRIS simulasi untuk dummy design, bukan kode pembayaran aktif. Pembayaran dilakukan di luar sistem dan bukti akan diperiksa manual oleh penyelenggara.</div><div class="qris-demo"><div class="qris-wordmark">QRIS <span>EventArt</span></div><div class="fake-qr" role="img" aria-label="Kode QR simulasi, bukan QR pembayaran"></div><small>Contoh tampilan · bukan pembayaran asli</small><strong>${escapeHtml(type.price)}</strong></div>`;
  document.getElementById('registerContent').innerHTML = `<p class="form-intro">${escapeHtml(eventInfo.title)} · ${escapeHtml(type.name)}</p>${qris}<div class="upload-box">Unggah bukti pembayaran<input type="file" accept="image/*" id="paymentProof" aria-label="Bukti pembayaran"></div><div class="form-actions"><button class="button-secondary" type="button" onclick="window.EventArt.closeModal('registerModal')">Nanti</button><button class="button-primary" type="button" onclick="window.EventArt.finishPaymentDemo()">Kirim bukti</button></div>`;
}

export async function finishPaymentDemo() {
  const proof = document.getElementById('paymentProof');
  const file = proof?.files?.[0];
  if (!file) return toast('Pilih foto bukti pembayaran terlebih dahulu');
  if (!pendingRegistration) return toast('Sesi pendaftaran tidak ditemukan');
  const registration = pendingRegistration;
  pendingRegistration = null;
  const proofImage = await compactImageData(file, 480, 0.6);
  saveRegistration(registration, { proofName: file.name, proofImage });
  toast('Bukti terkirim. Menunggu pemeriksaan Penyelenggara.');
}

export { events };

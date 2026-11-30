import { events, upcomingEventIds } from '../data/events.js';
import { escapeHtml, icon, openModal, closeModal, toast } from '../core/dom.js';
import { db, persist } from '../core/store.js';

function posterClass(id) {
  return ({
    'ruang-tengah': 'poster-ruang-tengah', otaku: 'poster-otaku',
    'ruang-rupa': 'poster-ruang-rupa', sketch: 'poster-sketch'
  })[id] || '';
}

function posterTitle(id) {
  return ({
    'ruang-tengah': 'Ruang Tengah', otaku: 'Otaku Parade',
    'ruang-rupa': 'Ruang Rupa', sketch: 'Sketch & Sip'
  })[id] || 'EventArt';
}

export function eventCard(id) {
  const event = events[id];
  if (!event) return '';
  const search = (event.title + ' ' + event.category + ' ' + event.place + ' ' + event.tags.join(' ')).toLowerCase();
  return `<button class="event-card" type="button" data-event-card="${id}" data-category="${event.filters.join(' ')}" data-search="${escapeHtml(search)}" onclick="window.EventArt.openEvent('${id}')" aria-label="Lihat ${escapeHtml(event.title)}">
    <div class="event-cover"><div class="event-poster-fallback ${posterClass(id)}"><small>${escapeHtml(event.category)}</small><strong>${escapeHtml(posterTitle(id))}</strong></div><img src="${escapeHtml(event.image)}" alt="${escapeHtml(event.title)}" loading="lazy" onerror="this.hidden=true"></div>
    <div class="event-info"><span class="date-ticket"><small>${escapeHtml(event.month)}</small><strong>${escapeHtml(event.day)}</strong></span><span><h3>${escapeHtml(event.title)}</h3><span class="event-location">${escapeHtml(event.date)} · ${escapeHtml(event.place)}</span><span class="event-status-text${event.types.length ? ' is-registration' : ''}">${event.types.length ? 'Pendaftaran tersedia' : 'Bebas datang'}</span></span></div>
  </button>`;
}

export function inlineEventCard(id) {
  const event = events[id];
  if (!event) return '';
  const title = posterTitle(id);
  const organizer = 'Panitia ' + title;
  const search = escapeHtml((organizer + ' ' + event.title + ' ' + event.place + ' ' + event.tags.join(' ')).toLowerCase());
  return `<article class="post" data-post-id="event-${id}" data-search="${search}">
    <div class="post-top"><span class="avatar a6">${escapeHtml(title.slice(0, 2).toUpperCase())}</span><div class="post-user"><strong>${escapeHtml(organizer)} <span class="verified" title="Penyelenggara terverifikasi">${icon('check-circle')}</span></strong><small>Acara · ${escapeHtml(event.category)}</small></div>${moreMenuMarkup()}</div>
    <div class="post-copy"><p><b>${escapeHtml(event.title)}</b><br>${escapeHtml(event.date)} · ${escapeHtml(event.place)}</p></div>
    <div class="post-media" data-fallback="${escapeHtml(title)}" onclick="window.EventArt.openEvent('${id}')"><img src="${escapeHtml(event.image)}" alt="Poster ${escapeHtml(event.title)}" onload="window.EventArt.fitMedia(this)" onerror="this.parentElement.classList.add('is-empty');this.remove()"></div>
    <div class="event-line"><span>${event.types.length ? 'Pendaftaran tersedia' : 'Bebas datang'}</span><button class="button-primary" type="button" onclick="window.EventArt.openEvent('${id}')">${event.types.length ? 'Lihat & Daftar' : 'Lihat acara'}</button></div>
  </article>`;
}

function moreMenuMarkup() {
  return `<button class="more-btn" type="button" aria-label="Opsi postingan" aria-haspopup="menu" aria-expanded="false" onclick="window.EventArt.toggleReport(this)"><svg class="material-icon"><use href="#mi-more"></use></svg></button><div class="report-menu" role="menu"><button type="button" role="menuitem" onclick="window.EventArt.reportPost()">${icon('report')}Laporkan postingan</button></div>`;
}

export function renderEvents() {
  const grid = document.getElementById('exploreEventGrid');
  const upcoming = document.getElementById('upcomingEvents');
  if (grid) grid.innerHTML = Object.keys(events).map(eventCard).join('');
  if (upcoming) {
    upcoming.innerHTML = upcomingEventIds.map(id => {
      const event = events[id];
      return `<button class="event-mini" type="button" onclick="window.EventArt.openEvent('${id}')"><span class="date-ticket"><small>${escapeHtml(event.month)}</small><strong>${escapeHtml(event.day)}</strong></span><span><strong>${escapeHtml(event.title)}</strong><span>${escapeHtml(event.place)}</span><em>${event.types.length ? 'Pendaftaran tersedia' : 'Bebas datang'}</em></span></button>`;
    }).join('');
  }
}

function carouselHtml(id, event) {
  const images = (event.images?.length ? event.images : [event.image]).filter(Boolean);
  const multi = images.length > 1;
  const slides = images.map((src, index) => `<div class="cv-slide"><div class="event-poster-fallback ${posterClass(id)}"><small>${escapeHtml(event.category)}</small><strong>${escapeHtml(posterTitle(id))}</strong></div><img src="${escapeHtml(src)}" alt="${escapeHtml(event.title)}${multi ? ` (foto ${index + 1} dari ${images.length})` : ''}"${index ? ' loading="lazy"' : ''} onload="window.EventArt.cvLoaded(this, ${index === 0})" onerror="this.hidden=true"></div>`).join('');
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

export function openEvent(id) {
  const event = events[id];
  if (!event) return;
  const registration = event.types.length ? `<section class="event-registration"><h3>Pendaftaran kegiatan</h3>${event.types.map((type, index) => `<div class="registration-choice"><span><strong>${escapeHtml(type.name)}</strong><small>${escapeHtml(type.note)}</small></span><b>${escapeHtml(type.price)}</b><button class="button-primary button-small" type="button" onclick="window.EventArt.startRegistration('${id}',${index})">Daftar</button></div>`).join('')}</section>` : '';
  const content = document.getElementById('eventModalContent');
  content.innerHTML = `<div class="modal-head"><strong class="event-modal-category">${escapeHtml(event.category)}</strong><button class="modal-close" type="button" onclick="window.EventArt.closeModal('eventModal')" aria-label="Tutup">${icon('close')}</button></div>${carouselHtml(id, event)}<div class="event-modal-content"><h2 id="eventTitle">${escapeHtml(event.title)}</h2><div class="meta-line"><span>${icon('event')}${escapeHtml(event.date)}</span><span>${icon('location')}${escapeHtml(event.place)}</span></div><p class="event-description">${escapeHtml(event.description)}</p>${registration}</div>`;
  openModal('eventModal');
  initCarousel(content);
  const modal = document.querySelector('#eventModal .modal');
  if (modal) modal.scrollTop = 0;
}

let pendingRegistration = null;

export function startRegistration(eventId, typeIndex) {
  const event = events[eventId];
  const type = event?.types[typeIndex];
  if (!type) return;

  if (db.regs.some(registration => registration.event === event.title && registration.type === type.name)) {
    closeModal('eventModal');
    window.EventArt.navigate('tickets');
    toast('Kamu sudah mendaftar ini');
    return;
  }

  pendingRegistration = { event: event.title, type: type.name };
  closeModal('eventModal');
  const content = document.getElementById('registerContent');
  content.innerHTML = `<form id="registrationForm"><p class="form-intro">${escapeHtml(event.title)} · ${escapeHtml(type.name)}</p><div class="field"><label for="displayName">Nama yang akan ditampilkan</label><input id="displayName" required placeholder="Nama peserta atau kreator"></div><div class="field"><label for="contact">Kontak</label><input id="contact" required placeholder="Email atau nomor telepon"></div><div class="notice">Tempat ditahan setelah kamu menekan Daftar. Unggah bukti pembayaran dalam 1 jam agar pendaftaran tidak kedaluwarsa.</div><div class="registration-total"><span>Total pembayaran</span><strong>${escapeHtml(type.price)}</strong></div><button class="button-primary button-block" type="submit">Lanjut ke pembayaran</button></form>`;
  openModal('registerModal');

  document.getElementById('registrationForm').addEventListener('submit', submitEventRegistration);
}

function submitEventRegistration(event) {
  event.preventDefault();
  const registration = pendingRegistration;
  if (!registration) return;
  const eventInfo = Object.values(events).find(item => item.title === registration.event);
  const type = eventInfo?.types.find(item => item.name === registration.type);
  if (!eventInfo || !type) return;

  document.getElementById('registerContent').innerHTML = `<p class="form-intro">${escapeHtml(eventInfo.title)} · ${escapeHtml(type.name)}</p><div class="notice">Ini QRIS simulasi untuk dummy design, bukan kode pembayaran aktif. Pembayaran dilakukan di luar sistem dan bukti akan diperiksa manual oleh penyelenggara.</div><div class="qris-demo"><div class="qris-wordmark">QRIS <span>EventArt</span></div><div class="fake-qr" role="img" aria-label="Kode QR simulasi, bukan QR pembayaran"></div><small>Contoh tampilan · bukan pembayaran asli</small><strong>${escapeHtml(type.price)}</strong></div><div class="upload-box">Unggah bukti pembayaran<input type="file" accept="image/*" id="paymentProof" aria-label="Bukti pembayaran"></div><div class="form-actions"><button class="button-secondary" type="button" onclick="window.EventArt.closeModal('registerModal')">Nanti</button><button class="button-primary" type="button" onclick="window.EventArt.finishPaymentDemo()">Kirim bukti</button></div>`;
}

export function finishPaymentDemo() {
  const proof = document.getElementById('paymentProof');
  if (!proof?.files.length) return toast('Pilih foto bukti pembayaran terlebih dahulu');
  if (!pendingRegistration) return toast('Sesi pendaftaran tidak ditemukan');
  db.regs.push({ ...pendingRegistration });
  pendingRegistration = null;
  persist();
  closeModal('registerModal');
  window.EventArt.refresh();
  window.EventArt.navigate('tickets');
}

export { events };

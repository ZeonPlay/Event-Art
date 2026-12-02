/** Acara: kartu Jelajahi, kartu acara di beranda, detail acara, pendaftaran, pembayaran. */
import { api, kirim } from '../core/api.js';
import { sesi, currentMode, profileInitials, avatarClass } from '../core/store.js';
import { escapeHtml, icon, openModal, closeModal, toast, compactImageData, readFileData } from '../core/dom.js';
import { formatAcara, rupiah, jam } from '../core/waktu.js';
import { requireLogin } from './auth.js';

let acaraList = [];
export const getEvents = () => acaraList;

export async function loadEvents() {
  try {
    acaraList = (await api('/acara')).acara;
  } catch (error) {
    acaraList = [];
    toast(error.message);
  }
  renderEvents();
}

const posterClass = acara => `poster-${escapeHtml(acara.kategori.kode)}`;
const tempatLengkap = acara => [acara.tempat, acara.kota].filter(Boolean).join(', ');

function statusLabel(acara) {
  if (acara.dibatalkan) return 'Dibatalkan';
  return acara.jumlah_jenis ? 'Pendaftaran tersedia' : 'Bebas datang';
}

function searchText(acara) {
  return [acara.judul, acara.kategori.nama, acara.tempat, acara.kota, acara.provinsi, acara.penyelenggara.nama, acara.deskripsi]
    .join(' ').toLowerCase();
}

export function eventCard(acara) {
  const waktu = formatAcara(acara.mulai_pada, acara.zona_waktu);
  const image = acara.poster ? `<img src="${escapeHtml(acara.poster)}" alt="${escapeHtml(acara.judul)}" loading="lazy" onerror="this.hidden=true">` : '';
  return `<button class="event-card" type="button" data-event-card="${acara.id}" data-category="${escapeHtml(acara.kategori.kode)}" data-search="${escapeHtml(searchText(acara))}" onclick="window.EventArt.openEvent(${acara.id})" aria-label="Lihat ${escapeHtml(acara.judul)}">
    <div class="event-cover"><div class="event-poster-fallback ${posterClass(acara)}"><small>${escapeHtml(acara.kategori.nama)}</small><strong>${escapeHtml(acara.judul)}</strong></div>${image}</div>
    <div class="event-info"><span class="date-ticket"><small>${waktu.month}</small><strong>${waktu.day}</strong></span><span><h3>${escapeHtml(acara.judul)}</h3><span class="event-location">${escapeHtml(waktu.full)} · ${escapeHtml(tempatLengkap(acara))}</span><span class="event-status-text${acara.jumlah_jenis && !acara.dibatalkan ? ' is-registration' : ''}">${statusLabel(acara)}</span></span></div>
  </button>`;
}

/** Kartu postingan acara di beranda. `post` berasal dari /api/postingan (post.acara terisi). */
export function inlineEventCard(post, moreMenu) {
  const acara = post.acara;
  const waktu = formatAcara(acara.mulai_pada, acara.zona_waktu);
  const pemilik = acara.penyelenggara;
  const media = acara.poster
    ? `<div class="post-media" data-fallback="${escapeHtml(acara.judul)}" onclick="window.EventArt.openEvent(${acara.id})"><img src="${escapeHtml(acara.poster)}" alt="Poster ${escapeHtml(acara.judul)}" onload="window.EventArt.fitMedia(this)" onerror="this.parentElement.classList.add('is-empty');this.remove()"></div>`
    : '';
  return `<article class="post" data-post-id="${post.id}" data-author-id="${pemilik.id}" data-search="${escapeHtml(searchText(acara) + ' ' + pemilik.username)}">
    <div class="post-top"><a class="avatar ${avatarClass(pemilik.id)}" href="#/u/${escapeHtml(pemilik.username)}">${escapeHtml(profileInitials(pemilik.nama))}</a><div class="post-user"><strong><a href="#/u/${escapeHtml(pemilik.username)}">${escapeHtml(pemilik.nama)}</a> <span class="verified" title="Penyelenggara terverifikasi">${icon('check-circle')}</span></strong><small>Acara · ${escapeHtml(acara.kategori.nama)}</small></div>${moreMenu}</div>
    <div class="post-copy"><p><b>${escapeHtml(acara.judul)}</b><br>${escapeHtml(waktu.full)} · ${escapeHtml(tempatLengkap(acara))}</p></div>
    ${media}
    <div class="event-line"><span>${statusLabel(acara)}</span><button class="button-primary" type="button" onclick="window.EventArt.openEvent(${acara.id})">${acara.jumlah_jenis && !acara.dibatalkan ? 'Lihat & Daftar' : 'Lihat acara'}</button></div>
  </article>`;
}

export function renderEvents() {
  const grid = document.getElementById('exploreEventGrid');
  const upcoming = document.getElementById('upcomingEvents');
  if (grid) grid.innerHTML = acaraList.map(eventCard).join('');
  if (upcoming) {
    const next = acaraList.filter(acara => !acara.dibatalkan && new Date(acara.mulai_pada) > new Date()).slice(0, 3);
    upcoming.innerHTML = next.length
      ? next.map(acara => {
        const waktu = formatAcara(acara.mulai_pada, acara.zona_waktu);
        return `<button class="event-mini" type="button" onclick="window.EventArt.openEvent(${acara.id})"><span class="date-ticket"><small>${waktu.month}</small><strong>${waktu.day}</strong></span><span><strong>${escapeHtml(acara.judul)}</strong><span>${escapeHtml(tempatLengkap(acara))}</span><em>${statusLabel(acara)}</em></span></button>`;
      }).join('')
      : '<p class="muted" style="font-size:13px">Belum ada acara mendatang.</p>';
  }
  window.EventArt?.applySearch?.();
}

/* ---------- Detail acara ---------- */

export function cvLoaded(image) {
  image.parentNode?.classList.add('ok');
  if (image.naturalWidth && image.naturalHeight) {
    image.closest('.cv')?.style.setProperty('--cv-ratio', Math.min(16 / 9, Math.max(3 / 4, image.naturalWidth / image.naturalHeight)));
  }
}

function posterHtml(acara) {
  const img = acara.poster ? `<img src="${escapeHtml(acara.poster)}" alt="${escapeHtml(acara.judul)}" onload="window.EventArt.cvLoaded(this)" onerror="this.hidden=true">` : '';
  return `<div class="cv"><div class="cv-track" role="group" aria-label="Poster acara"><div class="cv-slide"><div class="event-poster-fallback ${posterClass(acara)}"><small>${escapeHtml(acara.kategori.nama)}</small><strong>${escapeHtml(acara.judul)}</strong></div>${img}</div></div></div>`;
}

const STATUS_SAYA = {
  menunggu_bayar: 'Menunggu pembayaran',
  menunggu_approval: 'Menunggu persetujuan',
  disetujui: 'Terdaftar',
  diblokir: 'Tidak bisa daftar'
};

function jenisNote(jenis) {
  const kuota = jenis.kuota ? `Sisa ${Math.max(0, jenis.kuota - jenis.terisi)} dari ${jenis.kuota}` : 'Tanpa batas kuota';
  const tutup = new Date(jenis.tutup_pada).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  return `${jenis.harga ? 'Berbayar' : 'Gratis'} · ${kuota} · Ditutup ${tutup}`;
}

function registrationButton(acara, jenis) {
  if (jenis.status_saya) {
    return `<button class="button-secondary button-small" type="button" onclick="window.EventArt.navigate('tickets')">${STATUS_SAYA[jenis.status_saya]}</button>`;
  }
  if (jenis.alasan_tutup) return `<button class="button-secondary button-small" type="button" disabled>${escapeHtml(jenis.alasan_tutup)}</button>`;
  if (acara.milik_saya || currentMode() === 'admin') return '';
  return `<button class="button-primary button-small" type="button" onclick="window.EventArt.startRegistration(${jenis.id})">Daftar</button>`;
}

let currentEvent = null;

export async function openEvent(id) {
  let acara;
  try {
    acara = (await api('/acara/' + Number(id))).acara;
  } catch (error) {
    return toast(error.message);
  }
  currentEvent = acara;
  const waktu = formatAcara(acara.mulai_pada, acara.zona_waktu);
  const cancelled = acara.dibatalkan
    ? '<div class="notice notice-danger">Acara ini dibatalkan. Penyelenggara bertanggung jawab mengembalikan uang peserta yang sudah membayar. Jika refund tidak diterima, peserta dapat melaporkan postingan acara ini.</div>'
    : '';
  const freeEntry = !acara.jenis.length && !acara.dibatalkan
    ? '<div class="notice">Pengunjung bebas datang tanpa pendaftaran dan tanpa tiket.</div>' : '';
  const registration = acara.jenis.length && !acara.dibatalkan
    ? `<section class="event-registration"><h3>Pendaftaran kegiatan</h3>${acara.jenis.map(jenis => `<div class="registration-choice"><span><strong>${escapeHtml(jenis.nama)}</strong><small>${escapeHtml(jenisNote(jenis))}</small></span><b>${jenis.harga ? rupiah(jenis.harga) : 'Gratis'}</b>${registrationButton(acara, jenis)}</div>`).join('')}</section>`
    : '';
  const refund = acara.aturan_refund
    ? `<section class="event-registration"><h3>Aturan refund</h3><p class="event-description">${escapeHtml(acara.aturan_refund)}</p></section>`
    : '';
  const organizer = `<p class="event-description">Diselenggarakan oleh <a href="#/u/${escapeHtml(acara.penyelenggara.username)}" onclick="window.EventArt.closeModal('eventModal')">${escapeHtml(acara.penyelenggara.nama)}</a></p>`;
  const content = document.getElementById('eventModalContent');
  content.innerHTML = `<div class="modal-head"><strong class="event-modal-category">${escapeHtml(acara.kategori.nama)}</strong><button class="modal-close" type="button" onclick="window.EventArt.closeModal('eventModal')" aria-label="Tutup">${icon('close')}</button></div>${posterHtml(acara)}<div class="event-modal-content"><h2 id="eventTitle">${escapeHtml(acara.judul)}</h2><div class="meta-line"><span>${icon('event')}${escapeHtml(waktu.full)}</span><span>${icon('location')}${escapeHtml([acara.tempat, acara.kota, acara.provinsi].join(', '))}</span></div>${cancelled}${freeEntry}${acara.deskripsi ? `<p class="event-description">${escapeHtml(acara.deskripsi)}</p>` : ''}${organizer}${registration}${refund}${acara.postingan_id ? `<p><button class="profile-link" type="button" onclick="window.EventArt.closeModal('eventModal');window.EventArt.openPost(${acara.postingan_id})">Lihat komentar</button></p>` : ''}</div>`;
  openModal('eventModal');
  const modal = document.querySelector('#eventModal .modal');
  if (modal) modal.scrollTop = 0;
}

/* ---------- Formulir pendaftaran ---------- */

function fieldHtml(q) {
  const id = `regField${q.id}`;
  const label = escapeHtml(q.label);
  const required = q.wajib ? ' required' : '';
  const suffix = q.wajib ? '' : ' (opsional)';
  if (q.tipe === 'checkbox') {
    return `<div class="field"><label class="check-row" for="${id}"><input id="${id}" type="checkbox" data-q="${q.id}"${required}><span>${label}${suffix}</span></label></div>`;
  }
  if (q.tipe === 'pilihan') {
    const options = q.opsi.map(o => `<option value="${o.id}">${escapeHtml(o.teks)}</option>`).join('');
    return `<div class="field"><label for="${id}">${label}${suffix}</label><select id="${id}" data-q="${q.id}"${required}><option value="">Pilih…</option>${options}</select></div>`;
  }
  if (q.tipe === 'file') {
    return `<div class="field"><label for="${id}">${label}${suffix}</label><input id="${id}" type="file" accept="image/*,application/pdf" data-q="${q.id}"${required}><small class="profile-field-hint">Gambar atau PDF, maksimal 5 MB.</small></div>`;
  }
  const type = q.tipe === 'angka' ? 'number' : 'text';
  return `<div class="field"><label for="${id}">${label}${suffix}</label><input id="${id}" type="${type}" step="any" data-q="${q.id}" maxlength="500"${required}></div>`;
}

export function startRegistration(jenisId) {
  if (!requireLogin('Masuk dulu untuk mendaftar.')) return;
  const acara = currentEvent;
  const jenis = acara?.jenis.find(item => item.id === jenisId);
  if (!jenis) return;
  if (currentMode() === 'admin') return toast('Akun admin tidak bisa mendaftar acara');

  closeModal('eventModal');
  const paymentNotice = jenis.harga
    ? `<div class="notice">Tempat langsung ditahan setelah kamu menekan Daftar. Unggah bukti pembayaran dalam 1 jam agar pendaftaran tidak kedaluwarsa.</div><div class="registration-total"><span>Total pembayaran</span><strong>${rupiah(jenis.harga)}</strong></div>`
    : '<div class="notice">Pendaftaran ini gratis. Penyelenggara akan memeriksa lalu menyetujui; tiket terbit setelah disetujui.</div>';
  const content = document.getElementById('registerContent');
  content.innerHTML = `<form id="registrationForm"><p class="form-intro">${escapeHtml(acara.judul)} · ${escapeHtml(jenis.nama)}</p><div class="field"><label for="displayName">Nama yang akan ditampilkan</label><input id="displayName" required maxlength="60" placeholder="Nama peserta atau kreator" value="${escapeHtml(sesi.pengguna.nama)}"></div>${jenis.pertanyaan.map(fieldHtml).join('')}${paymentNotice}<button class="button-primary button-block" type="submit">${jenis.harga ? 'Daftar dan lanjut ke pembayaran' : 'Daftar'}</button></form>`;
  openModal('registerModal');
  document.getElementById('registrationForm').addEventListener('submit', event => submitRegistration(event, acara, jenis));
}

async function submitRegistration(event, acara, jenis) {
  event.preventDefault();
  const form = event.currentTarget;
  const tombol = form.querySelector('[type="submit"]');
  tombol.disabled = true;
  try {
    const jawaban = [];
    for (const q of jenis.pertanyaan) {
      const input = form.querySelector(`[data-q="${q.id}"]`);
      if (q.tipe === 'checkbox') jawaban.push({ pertanyaan_id: q.id, nilai: input.checked });
      else if (q.tipe === 'pilihan') jawaban.push({ pertanyaan_id: q.id, opsi_id: input.value ? Number(input.value) : null });
      else if (q.tipe === 'file') {
        const file = input.files?.[0];
        if (file) {
          if (file.size > 5 * 1024 * 1024) throw new Error(`Berkas "${q.label}" maksimal 5 MB`);
          const data = file.type.startsWith('image/') ? await compactImageData(file) : await readFileData(file);
          jawaban.push({ pertanyaan_id: q.id, berkas: data });
        }
      } else jawaban.push({ pertanyaan_id: q.id, nilai: input.value });
    }
    const { pendaftaran } = await kirim(`/jenis/${jenis.id}/daftar`, {
      nama_tampil: form.querySelector('#displayName').value, jawaban
    });
    if (pendaftaran.status === 'menunggu_bayar') {
      showPayment({ id: pendaftaran.id, judul: acara.judul, jenis: jenis.nama, harga: pendaftaran.harga_saat_daftar, batas_bayar: pendaftaran.batas_bayar, qris: pendaftaran.qris });
      return;
    }
    closeModal('registerModal');
    toast('Pendaftaran terkirim. Menunggu persetujuan Penyelenggara.');
    window.EventArt.navigate('tickets');
  } catch (error) {
    toast(error.message);
    if (error.kode === 'SUDAH_DAFTAR') { closeModal('registerModal'); window.EventArt.navigate('tickets'); }
  } finally {
    tombol.disabled = false;
  }
}

/**
 * Langkah bayar: tampilkan QRIS dan unggah bukti.
 * Dipakai setelah daftar, dan dari halaman Tiket saya ("Unggah bukti").
 */
export function showPayment(item) {
  const qris = item.qris
    ? `<div class="qris-demo"><div class="qris-wordmark">QRIS</div><img class="qris-img" src="${escapeHtml(item.qris)}" alt="QRIS pembayaran"><strong>${rupiah(item.harga)}</strong></div>`
    : `<div class="qris-demo"><div class="qris-wordmark">QRIS <span>EventArt</span></div><div class="fake-qr" role="img" aria-label="QRIS simulasi"></div><small>QRIS simulasi · penyelenggara belum mengunggah QRIS</small><strong>${rupiah(item.harga)}</strong></div>`;
  document.getElementById('registerContent').innerHTML = `<p class="form-intro">${escapeHtml(item.judul)} · ${escapeHtml(item.jenis)}</p>${qris}<div class="notice">Pembayaran dilakukan di luar EventArt. Bukti diperiksa manual oleh Penyelenggara. Batas unggah bukti: <b>${jam(item.batas_bayar)}</b>.</div><div class="upload-box">Unggah bukti pembayaran<input type="file" accept="image/*" id="paymentProof" aria-label="Bukti pembayaran"></div><div class="form-actions"><button class="button-secondary" type="button" id="payLater">Nanti</button><button class="button-primary" type="button" id="paySend">Kirim bukti</button></div>`;
  openModal('registerModal');
  document.getElementById('payLater').addEventListener('click', () => {
    closeModal('registerModal');
    toast('Bukti bisa diunggah dari halaman Tiket saya');
    window.EventArt.navigate('tickets');
  });
  document.getElementById('paySend').addEventListener('click', async event => {
    const file = document.getElementById('paymentProof').files?.[0];
    if (!file) return toast('Pilih foto bukti pembayaran terlebih dahulu');
    event.target.disabled = true;
    try {
      const bukti = await compactImageData(file, 1280, 0.8);
      if (!bukti) throw new Error('Gambar bukti tidak bisa dibaca');
      await kirim(`/pendaftaran/${item.id}/bukti`, { bukti });
      closeModal('registerModal');
      toast('Bukti terkirim. Menunggu pemeriksaan Penyelenggara.');
      window.EventArt.navigate('tickets');
      window.EventArt.renderTickets();
    } catch (error) {
      toast(error.message);
      event.target.disabled = false;
    }
  });
}

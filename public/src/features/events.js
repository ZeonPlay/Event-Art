/** Acara: kartu Jelajahi, kartu acara di beranda, detail acara, pendaftaran, pembayaran. */
import { api, kirim } from '../core/api.js';
import { sesi, currentMode, profileInitials, avatarClass } from '../core/store.js';
import { escapeHtml, icon, lencana, openModal, closeModal, toast, compactImageData, readFileData } from '../core/dom.js';
import { formatAcara, formatAcaraPendek, relatif, rupiah, rentangJam } from '../core/waktu.js';
import { requireLogin } from './auth.js';

let acaraList = [];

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

/** Kartu acara di Jelajahi: poster yang diupload jadi wajah kartu. */
export function eventCard(acara) {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const batal = acara.dibatalkan;
  // Kotak warna kategori hanya dipakai kalau tidak ada poster (atau posternya gagal dimuat).
  const cadangan = `<span class="xp-fallback ${posterClass(acara)}"><small>${escapeHtml(acara.kategori.nama)}</small><strong>${escapeHtml(acara.judul)}</strong></span>`;
  const poster = acara.poster
    ? `<img src="${escapeHtml(acara.poster)}" alt="Poster ${escapeHtml(acara.judul)}" loading="lazy" onerror="this.insertAdjacentHTML('afterend', this.dataset.cadangan);this.remove()" data-cadangan="${escapeHtml(cadangan)}">`
    : cadangan;
  const status = batal
    ? '<span class="xp-flag is-bad">Dibatalkan</span>'
    : acara.jumlah_jenis ? '<span class="xp-flag is-open">Pendaftaran dibuka</span>' : '';
  const pemilik = acara.penyelenggara;
  return `<button class="xp-card${batal ? ' is-cancelled' : ''}" type="button" data-event-card="${acara.id}" data-category="${escapeHtml(acara.kategori.kode)}" data-search="${escapeHtml(searchText(acara))}" onclick="window.EventArt.openEvent(${acara.id})" aria-label="Lihat ${escapeHtml(acara.judul)}">
    <span class="xp-cover">${poster}<span class="xp-date" aria-hidden="true"><strong>${w.tanggal}</strong><small>${w.bulan}</small></span>${status}</span>
    <span class="xp-info">
      <span class="xp-cat">${escapeHtml(acara.kategori.nama)}</span>
      <strong class="xp-title">${escapeHtml(acara.judul)}</strong>
      <span class="xp-line">${icon('event')}<span>${escapeHtml(w.teks)}</span></span>
      <span class="xp-line">${icon('location')}<span>${escapeHtml(tempatLengkap(acara))}</span></span>
      <span class="xp-org"><span class="avatar ${avatarClass(pemilik.id)}">${escapeHtml(profileInitials(pemilik.nama))}</span><span>${escapeHtml(pemilik.nama)}</span>${lencana(pemilik.peran || 'penyelenggara')}</span>
    </span>
  </button>`;
}

/** Kartu postingan acara di beranda. `post` berasal dari /api/postingan (post.acara terisi). */
/** Postingan acara: kepala seperti postingan biasa, lalu kartu acara yang bisa diklik. */
export function inlineEventCard(post, moreMenu) {
  const acara = post.acara;
  const waktu = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const pemilik = acara.penyelenggara;
  const batal = acara.dibatalkan;
  const buka = `window.EventArt.openEvent(${acara.id})`;
  // Poster kalau ada; kalau tidak, kotak kalender berisi tanggal acara.
  const poster = acara.poster
    ? `<img src="${escapeHtml(acara.poster)}" alt="Poster ${escapeHtml(acara.judul)}" loading="lazy" onerror="this.parentElement.classList.add('is-date');this.remove()">`
    : '';
  const kalender = `<span class="ev-cal" aria-hidden="true"><small>${waktu.hari}</small><strong>${waktu.tanggal}</strong><small>${waktu.bulan}</small></span>`;
  const status = batal
    ? '<span class="ev-status is-bad">Dibatalkan</span>'
    : `<span class="ev-status${acara.jumlah_jenis ? ' is-open' : ''}">${statusLabel(acara)}</span>`;
  const tombol = batal || !acara.jumlah_jenis
    ? `<button class="button-secondary button-small" type="button" onclick="event.stopPropagation();${buka}">Lihat acara</button>`
    : `<button class="button-primary button-small" type="button" onclick="event.stopPropagation();${buka}">Lihat &amp; daftar</button>`;
  return `<article class="post post-event" data-post-id="${post.id}" data-author-id="${pemilik.id}" data-search="${escapeHtml(searchText(acara) + ' ' + pemilik.username)}">
    <div class="post-top"><a class="avatar ${avatarClass(pemilik.id)}" href="#/u/${escapeHtml(pemilik.username)}">${escapeHtml(profileInitials(pemilik.nama))}</a><div class="post-user"><strong><a href="#/u/${escapeHtml(pemilik.username)}">${escapeHtml(pemilik.nama)}</a> ${lencana(pemilik.peran || 'penyelenggara')}</strong><small>@${escapeHtml(pemilik.username)} · ${relatif(post.dibuat_pada, true)}</small></div>${moreMenu}</div>
    <p class="ev-lead">Membagikan acara${acara.kategori?.nama ? ` di <span>${escapeHtml(acara.kategori.nama)}</span>` : ''}</p>
    <div class="ev-card${batal ? ' is-cancelled' : ''}" role="link" tabindex="0" aria-label="Buka acara ${escapeHtml(acara.judul)}" onclick="${buka}" onkeydown="if(event.key==='Enter'){${buka}}">
      <div class="ev-poster${acara.poster ? '' : ' is-date'}">${poster}${kalender}${batal ? '<span class="ev-flag">Dibatalkan</span>' : ''}</div>
      <div class="ev-info">
        <span class="ev-date">${escapeHtml(waktu.teks)}</span>
        <strong class="ev-title">${escapeHtml(acara.judul)}</strong>
        <span class="ev-place">${icon('location')}<span>${escapeHtml(tempatLengkap(acara))}</span></span>
        <div class="ev-foot">${status}${tombol}</div>
      </div>
    </div>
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
  menunggu_approval: 'Menunggu persetujuan',
  disetujui: 'Terdaftar'
};

function jenisNote(jenis, zona) {
  const jadwal = rentangJam(jenis.jam_mulai, jenis.jam_selesai, zona);
  const kuota = jenis.kuota ? `Sisa ${Math.max(0, jenis.kuota - jenis.terisi)} dari ${jenis.kuota}` : 'Tanpa batas kuota';
  const tutup = new Date(jenis.tutup_pada).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  return `${jadwal ? jadwal + ' · ' : ''}${jenis.harga ? 'Berbayar' : 'Gratis'} · ${kuota} · Ditutup ${tutup}`;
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
    ? `<section class="event-registration"><h3>Pendaftaran kegiatan</h3>${acara.jenis.map(jenis => `<div class="registration-choice"><span><strong>${escapeHtml(jenis.nama)}</strong><small>${escapeHtml(jenisNote(jenis, acara.zona_waktu))}</small></span><b>${jenis.harga ? rupiah(jenis.harga) : 'Gratis'}</b>${registrationButton(acara, jenis)}</div>`).join('')}</section>`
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
    ? `<div class="notice">Setelah mengisi formulir, bayar lewat QRIS lalu unggah buktinya. Pendaftaran baru terkirim bersama bukti pembayaran.</div><div class="registration-total"><span>Total pembayaran</span><strong>${rupiah(jenis.harga)}</strong></div>`
    : '<div class="notice">Pendaftaran ini gratis. Penyelenggara akan memeriksa lalu menyetujui; tiket terbit setelah disetujui.</div>';
  const content = document.getElementById('registerContent');
  content.innerHTML = `<form id="registrationForm"><p class="form-intro">${escapeHtml(acara.judul)} · ${escapeHtml(jenis.nama)}${jenis.jam_mulai ? ` · ${escapeHtml(rentangJam(jenis.jam_mulai, jenis.jam_selesai, acara.zona_waktu))}` : ''}</p><div class="field"><label for="displayName">Nama yang akan ditampilkan</label><input id="displayName" required maxlength="60" placeholder="Nama peserta atau kreator" value="${escapeHtml(sesi.pengguna.nama)}"></div>${jenis.pertanyaan.map(fieldHtml).join('')}${paymentNotice}<button class="button-primary button-block" type="submit">${jenis.harga ? 'Daftar dan lanjut ke pembayaran' : 'Daftar'}</button></form>`;
  openModal('registerModal');
  document.getElementById('registrationForm').addEventListener('submit', event => submitRegistration(event, acara, jenis));
}

/** Kumpulkan jawaban formulir (berkas dibaca sebagai data URL). */
async function bacaFormulir(form, jenis) {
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
  return { nama_tampil: form.querySelector('#displayName').value, jawaban };
}

async function kirimPendaftaran(jenis, data) {
  try {
    await kirim(`/jenis/${jenis.id}/daftar`, data);
    closeModal('registerModal');
    toast(data.bukti ? 'Bukti terkirim. Menunggu pemeriksaan Penyelenggara.' : 'Pendaftaran terkirim. Menunggu persetujuan Penyelenggara.');
    window.EventArt.navigate('tickets');
    return true;
  } catch (error) {
    toast(error.message);
    if (error.kode === 'SUDAH_DAFTAR') { closeModal('registerModal'); window.EventArt.navigate('tickets'); }
    return false;
  }
}

async function submitRegistration(event, acara, jenis) {
  event.preventDefault();
  const form = event.currentTarget;
  const tombol = form.querySelector('[type="submit"]');
  tombol.disabled = true;
  try {
    const data = await bacaFormulir(form, jenis);
    if (jenis.harga) return showPayment(acara, jenis, data);
    await kirimPendaftaran(jenis, data);
  } catch (error) {
    toast(error.message);
  } finally {
    tombol.disabled = false;
  }
}

/** Langkah bayar: tampilkan QRIS penyelenggara, lalu kirim formulir bersama bukti. */
function showPayment(acara, jenis, data) {
  const qris = `<div class="qris-demo"><div class="qris-wordmark">QRIS</div><img class="qris-img" src="${escapeHtml(jenis.qris || '')}" alt="QRIS pembayaran"><strong>${rupiah(jenis.harga)}</strong></div>`;
  document.getElementById('registerContent').innerHTML = `<p class="form-intro">${escapeHtml(acara.judul)} · ${escapeHtml(jenis.nama)}</p>${qris}<div class="notice">Pembayaran dilakukan di luar EventArt. Bukti diperiksa manual oleh Penyelenggara.</div><div class="upload-box">Unggah bukti pembayaran<input type="file" accept="image/*" id="paymentProof" aria-label="Bukti pembayaran"></div><button class="button-primary button-block" type="button" id="paySend">Kirim bukti dan daftar</button>`;
  document.getElementById('paySend').addEventListener('click', async event => {
    const file = document.getElementById('paymentProof').files?.[0];
    if (!file) return toast('Pilih foto bukti pembayaran terlebih dahulu');
    event.target.disabled = true;
    const bukti = await compactImageData(file, 1280, 0.8);
    if (!bukti) { event.target.disabled = false; return toast('Gambar bukti tidak bisa dibaca'); }
    if (!(await kirimPendaftaran(jenis, { ...data, bukti }))) event.target.disabled = false;
  });
}

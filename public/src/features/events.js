/** Acara: halaman Acara, postingan acara, detail acara, pendaftaran, pembayaran. */
import { api, kirim } from '../core/api.js';
import { sesi, bolehIkutAcara, NAMA_TIKET } from '../core/store.js';
import { escapeHtml, icon, lencana, openModal, closeModal, toast, compactImageData, readFileData, avatarHtml, rasioFoto, mediaStyle } from '../core/dom.js';
import { formatAcara, formatAcaraPendek, relatif, rupiah, rentangJam } from '../core/waktu.js';
import { kerangka, gagalMuat } from '../core/kerangka.js';
import { requireLogin } from './auth.js';

let acaraList = [];
let acaraDimuat = false;

/** Kerangka halaman Acara, sampai daftarnya pertama kali dimuat. */
export function kerangkaAcara() {
  if (acaraDimuat) return;
  document.getElementById('acaraUtama').replaceChildren();
  document.getElementById('exploreEventGrid').innerHTML = kerangka('kartu');
  window.EventArt?.applySearch?.();
}

export async function loadEvents() {
  kerangkaAcara();
  try {
    acaraList = (await api('/acara')).acara;
  } catch (error) {
    toast(error.message);
    if (acaraDimuat) return;   // daftar yang sudah tampil dibiarkan
    gagalMuat(document.getElementById('exploreEventGrid'), 'Acara belum bisa dimuat.', loadEvents);
    return;
  }
  acaraDimuat = true;
  renderEvents();
}

/** Buang daftar yang sedang tampil (data latihan tutorial), supaya tidak tersisa walau muat ulangnya gagal. */
export function lupakanAcara() { acaraList = []; acaraDimuat = false; }

const posterClass = acara => `poster-${escapeHtml(acara.kategori.kode)}`;
const tempatLengkap = acara => [acara.tempat, acara.kota].filter(Boolean).join(', ');

function searchText(acara) {
  return [acara.judul, acara.kategori.nama, acara.tempat, acara.kota, acara.provinsi, acara.penyelenggara.nama, acara.deskripsi]
    .join(' ').toLowerCase();
}

/**
 * Poster acara, atau kotak warna kategori berisi judul kalau tidak ada poster.
 * Kalau poster gagal dimuat, gambarnya diganti kotak warna yang sama.
 */
function posterAtauCadangan(acara, alt) {
  const cadangan = `<span class="xp-fallback ${posterClass(acara)}"><small>${escapeHtml(acara.kategori.nama)}</small><strong>${escapeHtml(acara.judul)}</strong></span>`;
  if (!acara.poster) return cadangan;
  return `<img src="${escapeHtml(acara.poster)}" alt="${escapeHtml(alt)}" loading="lazy" onerror="this.insertAdjacentHTML('afterend', this.dataset.cadangan);this.remove()" data-cadangan="${escapeHtml(cadangan)}">`;
}

/** Yang perlu diketahui sebelum membuka acaranya: perlu daftar atau tidak, dan biayanya. */
function labelDaftar(acara) {
  if (!acara.jumlah_jenis) return 'Bebas datang';
  if (!acara.pendaftaran_dibuka) return 'Pendaftaran ditutup';
  return `Daftar ${labelHarga(acara.harga).replace('Gratis', 'gratis')}`;
}

/** Kartu acara di halaman Acara: poster yang diupload jadi wajah kartu. */
function eventCard(acara) {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const batal = acara.dibatalkan;
  return `<button class="xp-card${batal ? ' is-cancelled' : acara.pendaftaran_dibuka ? ' is-open' : ''}" type="button" data-event-card="${acara.id}" data-category="${escapeHtml(acara.kategori.kode)}" data-search="${escapeHtml(searchText(acara))}" onclick="window.EventArt.openEvent(${acara.id})">
    <span class="xp-cover">${posterAtauCadangan(acara, '')}<span class="xp-date" aria-hidden="true"><strong>${w.tanggal}</strong><small>${w.bulan}</small></span>${batal ? '<span class="xp-flag is-bad">Dibatalkan</span>' : ''}</span>
    <span class="xp-info">
      <strong class="xp-title">${escapeHtml(acara.judul)}</strong>
      <span class="xp-line">${escapeHtml(w.teks)}</span>
      <span class="xp-line">${escapeHtml(tempatLengkap(acara))}</span>
      ${batal ? '' : `<span class="xp-daftar">${escapeHtml(labelDaftar(acara))}</span>`}
    </span>
  </button>`;
}

/** "Hari ini", "Besok", atau "5 hari lagi", menurut tanggal di perangkat pengguna. */
function hitungMundur(mulai) {
  const tengahMalam = waktu => new Date(waktu).setHours(0, 0, 0, 0);
  const hari = Math.round((tengahMalam(mulai) - tengahMalam(Date.now())) / 86400000);
  return hari <= 0 ? 'Hari ini' : hari === 1 ? 'Besok' : `${hari} hari lagi`;
}

/** Acara yang paling dekat waktunya, ditampilkan besar di atas daftar. */
function utamaHtml(acara) {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const buram = acara.poster ? `<img class="ev-blur" src="${escapeHtml(acara.poster)}" alt="" aria-hidden="true">` : '';
  return `<button class="ut" type="button" onclick="window.EventArt.openEvent(${acara.id})">
    <span class="ut-poster">${buram}${posterAtauCadangan(acara, '')}</span>
    <span class="ut-info">
      <span class="ut-kapan">${hitungMundur(acara.mulai_pada)}</span>
      <strong class="ut-judul">${escapeHtml(acara.judul)}</strong>
      <span class="ut-baris">${icon('event')}<span>${escapeHtml(w.teks)}</span></span>
      <span class="ut-baris">${icon('location')}<span>${escapeHtml(tempatLengkap(acara))}</span></span>
      ${acara.deskripsi ? `<span class="ut-ket">${escapeHtml(acara.deskripsi)}</span>` : ''}
      <span class="ut-bawah"><span class="button-primary">${acara.pendaftaran_dibuka ? 'Lihat dan daftar' : 'Lihat acara'}</span><span class="xp-daftar">${escapeHtml(labelDaftar(acara))}</span></span>
    </span>
  </button>`;
}

/** "Gratis", "Rp35.000", atau "Gratis – Rp50.000" dari rentang harga jenis yang dibuka. */
function labelHarga(harga) {
  if (!harga) return '';
  const satu = nilai => nilai ? rupiah(nilai) : 'Gratis';
  return harga.min === harga.maks ? satu(harga.min) : `${satu(harga.min)} – ${rupiah(harga.maks)}`;
}

/**
 * Postingan resmi acara (dibuka dari detail acara, atau dari Tersimpan): kepala seperti postingan biasa, lalu kartu acara besar.
 * Poster tampil selebar kartu (utuh, sisi kosong diisi versi buram poster), lencana tanggal
 * di pojok, lalu judul, waktu, tempat, harga, dan tombol daftar selebar kartu.
 */
export function inlineEventCard(post, moreMenu) {
  const acara = post.acara;
  const waktu = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const pemilik = acara.penyelenggara;
  const batal = acara.dibatalkan;
  const buka = `window.EventArt.openEvent(${acara.id})`;
  const judul = escapeHtml(acara.judul);
  // Tanpa poster (atau poster gagal dimuat): bidang warna kategori. Judul sudah ada di bawahnya.
  const cadangan = `<span class="ev-fallback ${posterClass(acara)}">${icon('event', 'material-icon')}<strong>${escapeHtml(acara.kategori.nama)}</strong></span>`;
  const poster = acara.poster
    ? `<img class="ev-blur" src="${escapeHtml(acara.poster)}" alt="" aria-hidden="true" loading="lazy"><img class="ev-img" src="${escapeHtml(acara.poster)}" alt="Poster ${judul}" loading="lazy" onload="window.EventArt.fitMedia(this)" onerror="this.parentElement.classList.add('is-empty');this.parentElement.insertAdjacentHTML('beforeend', this.dataset.cadangan);this.previousElementSibling.remove();this.remove()" data-cadangan="${escapeHtml(cadangan)}">`
    : cadangan;
  const harga = labelHarga(acara.harga);
  const lewat = new Date(acara.mulai_pada) < new Date();
  const info = batal
    ? '<span class="ev-chip is-bad">Dibatalkan</span>'
    : lewat ? '<span class="ev-chip">Acara sudah lewat</span>'
    : acara.jumlah_jenis
      ? `${harga ? `<span class="ev-chip is-price">${escapeHtml(harga)}</span>` : ''}<span class="ev-chip ${acara.pendaftaran_dibuka ? 'is-open' : ''}">${acara.pendaftaran_dibuka ? 'Pendaftaran dibuka' : 'Pendaftaran ditutup'}</span>`
      : '<span class="ev-chip is-open">Bebas datang</span>';
  const bisaDaftar = !batal && !lewat && acara.pendaftaran_dibuka;
  const tombol = `<button class="${bisaDaftar ? 'button-primary' : 'button-secondary'} ev-cta" type="button" onclick="event.stopPropagation();${buka}">${bisaDaftar ? 'Lihat &amp; daftar' : 'Lihat acara'}</button>`;
  return `<article class="post post-event" data-post-id="${post.id}" data-author-id="${pemilik.id}" data-search="${escapeHtml(searchText(acara) + ' ' + pemilik.username)}">
    <div class="post-top">${avatarHtml(pemilik, { href: `/@${pemilik.username}` })}<div class="post-user"><strong><a href="/@${escapeHtml(pemilik.username)}">${escapeHtml(pemilik.nama)}</a> ${lencana(pemilik.peran || 'penyelenggara')}</strong><small>@${escapeHtml(pemilik.username)} · ${relatif(post.dibuat_pada, true)}</small></div>${moreMenu}</div>
    <p class="ev-lead">${icon('event')}Membagikan acara${acara.kategori?.nama ? ` di <span>${escapeHtml(acara.kategori.nama)}</span>` : ''}</p>
    <div class="ev-card${batal ? ' is-cancelled' : ''}" role="link" tabindex="0" aria-label="Buka acara ${judul}" onclick="${buka}" onkeydown="if(event.key==='Enter'){${buka}}">
      <div class="ev-poster${acara.poster ? '' : ' is-empty'}"${acara.poster ? mediaStyle(acara.poster) : ''}>${poster}<span class="xp-date" aria-hidden="true"><strong>${waktu.tanggal}</strong><small>${waktu.bulan}</small></span></div>
      <div class="ev-info">
        <strong class="ev-title">${judul}</strong>
        <span class="ev-line">${icon('event')}<span>${escapeHtml(waktu.teks)}</span></span>
        <span class="ev-line">${icon('location')}<span>${escapeHtml(tempatLengkap(acara))}</span></span>
        <div class="ev-chips">${info}</div>
        ${tombol}
      </div>
    </div>
  </article>`;
}

function renderEvents() {
  document.getElementById('exploreEventGrid').innerHTML = acaraList.map(eventCard).join('');
  // Daftar dari server sudah urut dari yang paling dekat.
  const terdekat = acaraList.find(acara => !acara.dibatalkan && new Date(acara.mulai_pada) > new Date());
  const utama = document.getElementById('acaraUtama');
  utama.dataset.id = terdekat?.id ?? '';
  utama.innerHTML = terdekat ? utamaHtml(terdekat) : '';
  window.EventArt?.applySearch?.();
}

/** Acara yang dibahas sebuah postingan Obrolan: poster mini, judul, dan waktunya. Menekannya membuka acara. */
export function bahasHtml(acara) {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const cadangan = `<span class="bahas-cadangan ${posterClass(acara)}">${icon('event')}</span>`;
  const poster = acara.poster
    ? `<img src="${escapeHtml(acara.poster)}" alt="" loading="lazy" onerror="this.insertAdjacentHTML('afterend', this.dataset.cadangan);this.remove()" data-cadangan="${escapeHtml(cadangan)}">`
    : cadangan;
  return `<button class="bahas" type="button" onclick="window.EventArt.openEvent(${acara.id})">
    <span class="bahas-poster">${poster}</span>
    <span class="bahas-teks"><strong>${escapeHtml(acara.judul)}</strong><small>${acara.dibatalkan ? 'Dibatalkan' : escapeHtml(w.teks)}</small></span>${icon('chevron', 'material-icon')}
  </button>`;
}

/* ---------- Detail acara ---------- */

export function cvLoaded(image) {
  image.parentNode?.classList.add('ok');
  if (image.naturalWidth && image.naturalHeight) {
    image.closest('.cv')?.style.setProperty('--cv-ratio', rasioFoto(image));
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
  const tutup = formatAcaraPendek(jenis.tutup_pada, zona).teks;   // di zona acara, sama dengan jam acaranya
  return `${jadwal ? jadwal + ' · ' : ''}${jenis.harga ? 'Berbayar' : 'Gratis'} · ${kuota} · Ditutup ${tutup}`;
}

function registrationButton(acara, jenis) {
  if (jenis.status_saya) {
    return `<button class="button-secondary button-small" type="button" onclick="window.EventArt.navigate('tickets')">${STATUS_SAYA[jenis.status_saya]}</button>`;
  }
  if (jenis.alasan_tutup) return `<button class="button-secondary button-small" type="button" disabled>${escapeHtml(jenis.alasan_tutup)}</button>`;
  if (acara.milik_saya || !bolehIkutAcara()) return '';
  return `<button class="button-primary button-small" type="button" onclick="window.EventArt.startRegistration(${jenis.id})">Daftar</button>`;
}

let currentEvent = null;
let permintaanAcara = 0;   // hanya acara yang terakhir dibuka yang ditampilkan

export async function openEvent(id) {
  const nomor = ++permintaanAcara;
  const content = document.getElementById('eventModalContent');
  content.innerHTML = `<div class="modal-head"><span></span><button class="modal-close" type="button" onclick="window.EventArt.closeModal('eventModal')" aria-label="Tutup">${icon('close')}</button></div>${kerangka('acara')}`;
  openModal('eventModal');
  // Ditutup, atau acara lain dibuka, selagi menunggu: jawabannya tidak dipakai.
  const batal = () => nomor !== permintaanAcara || !document.getElementById('eventModal').classList.contains('open');
  let acara;
  try {
    acara = (await api('/acara/' + Number(id))).acara;
  } catch (error) {
    if (batal()) return;
    closeModal('eventModal');
    return toast(error.message);
  }
  if (batal()) return;
  currentEvent = acara;
  const waktu = formatAcara(acara.mulai_pada, acara.zona_waktu);
  const cancelled = acara.dibatalkan
    ? '<div class="notice notice-danger">Acara ini dibatalkan. Penyelenggara bertanggung jawab mengembalikan uang peserta yang sudah membayar. Jika refund tidak diterima, peserta dapat melaporkan postingan acara ini.</div>'
    : '';
  // Tanpa jenis "Tiket masuk", pengunjung bebas datang; jenis lain adalah lomba atau stan.
  const pakaiTiket = acara.jenis.some(jenis => jenis.nama === NAMA_TIKET);
  const freeEntry = !pakaiTiket && !acara.dibatalkan
    ? `<div class="notice">Pengunjung bebas datang tanpa tiket.${acara.jenis.length ? ' Lomba atau stan di bawah perlu daftar dulu.' : ''}</div>` : '';
  const registration = acara.jenis.length && !acara.dibatalkan
    ? `<section class="event-registration"><h3>${pakaiTiket ? 'Tiket dan pendaftaran' : 'Pendaftaran kegiatan'}</h3>${acara.jenis.map(jenis => `<div class="registration-choice"><span><strong>${escapeHtml(jenis.nama)}</strong><small>${escapeHtml(jenisNote(jenis, acara.zona_waktu))}</small></span><b>${jenis.harga ? rupiah(jenis.harga) : 'Gratis'}</b>${registrationButton(acara, jenis)}</div>`).join('')}</section>`
    : '';
  const refund = acara.aturan_refund
    ? `<section class="event-registration"><h3>Aturan refund</h3><p class="event-description">${escapeHtml(acara.aturan_refund)}</p></section>`
    : '';
  const organizer = `<p class="event-description">Diselenggarakan oleh <a href="/@${escapeHtml(acara.penyelenggara.username)}" onclick="window.EventArt.closeModal('eventModal')">${escapeHtml(acara.penyelenggara.nama)}</a></p>`;
  content.innerHTML = `<div class="modal-head"><strong class="event-modal-category">${escapeHtml(acara.kategori.nama)}</strong><button class="modal-close" type="button" onclick="window.EventArt.closeModal('eventModal')" aria-label="Tutup">${icon('close')}</button></div>${posterHtml(acara)}<div class="event-modal-content"><h2 id="eventTitle">${escapeHtml(acara.judul)}</h2><div class="meta-line"><span>${icon('event')}${escapeHtml(waktu.full)}</span><span>${icon('location')}${escapeHtml([acara.tempat, acara.kota, acara.provinsi].join(', '))}</span></div>${cancelled}${freeEntry}${acara.deskripsi ? `<p class="event-description">${escapeHtml(acara.deskripsi)}</p>` : ''}${organizer}${registration}${refund}<section class="event-registration"><h3>Obrolan</h3><div id="eventObrolan">${kerangka('komentar', 1)}</div><button class="button-secondary" type="button" id="eventTanya">Tanya atau ceritakan acara ini</button></section>${acara.postingan_id ? `<p><button class="profile-link" type="button" onclick="window.EventArt.closeModal('eventModal');window.EventArt.openPost(${acara.postingan_id})">Komentari, simpan, atau laporkan acara ini</button></p>` : ''}</div>`;
  const modal = document.querySelector('#eventModal .modal');
  if (modal) modal.scrollTop = 0;
  document.getElementById('eventTanya').addEventListener('click', () => {
    closeModal('eventModal');
    window.EventArt.openPostModal(acara);
  });
  muatObrolan(acara, batal);
}

const OBROLAN_TAMPIL = 3;

/** Postingan Obrolan terbaru yang membahas acara ini. */
async function muatObrolan(acara, batal) {
  const wadah = document.getElementById('eventObrolan');
  let hasil;
  try {
    hasil = await api(`/postingan?tab=terbaru&acara=${acara.id}`);
  } catch {
    if (!batal()) gagalMuat(wadah, 'Obrolannya belum bisa dimuat.', () => muatObrolan(acara, batal));
    return;
  }
  if (batal() || !wadah.isConnected) return;
  const { postingan } = hasil;
  if (!postingan.length) { wadah.innerHTML = '<p class="event-description">Belum ada yang membahas acara ini.</p>'; return; }
  wadah.innerHTML = postingan.slice(0, OBROLAN_TAMPIL).map(p => `<button class="ob-baris" type="button" data-post="${p.id}">${avatarHtml(p.penulis)}<span><strong>${escapeHtml(p.penulis.nama)}</strong> <small>${relatif(p.dibuat_pada, true)}${p.jumlah_komentar ? ` · ${p.jumlah_komentar} komentar` : ''}</small><span class="ob-isi">${escapeHtml(p.isi)}</span></span></button>`).join('')
    + (postingan.length > OBROLAN_TAMPIL ? '<button class="profile-link" type="button" data-semua>Lihat semua obrolan</button>' : '');
  wadah.onclick = event => {
    const baris = event.target.closest('[data-post]');
    if (!baris && !event.target.closest('[data-semua]')) return;
    closeModal('eventModal');
    if (baris) window.EventArt.openPost(Number(baris.dataset.post));
    else window.EventArt.bukaObrolan(acara);
  };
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
  if (!bolehIkutAcara()) return toast('Akun admin tidak bisa mendaftar acara');

  closeModal('eventModal');
  const paymentNotice = jenis.harga
    ? `<div class="notice">Setelah mengisi formulir, bayar lewat QRIS lalu unggah buktinya. Pendaftaran baru terkirim bersama bukti pembayaran.</div><div class="registration-total"><span>Total pembayaran</span><strong>${rupiah(jenis.harga)}</strong></div>`
    : '<div class="notice">Pendaftaran ini gratis. Penyelenggara akan memeriksa lalu menyetujui; tiket terbit setelah disetujui.</div>';
  const content = document.getElementById('registerContent');
  content.innerHTML = `<form id="registrationForm"><p class="form-intro">${escapeHtml(acara.judul)} · ${escapeHtml(jenis.nama)}${jenis.jam_mulai ? ` · ${escapeHtml(rentangJam(jenis.jam_mulai, jenis.jam_selesai, acara.zona_waktu))}` : ''}</p><div class="field"><label for="displayName">Nama yang akan ditampilkan</label><input id="displayName" required maxlength="60" placeholder="Nama peserta atau kreator" value="${escapeHtml(sesi.pengguna.nama)}"></div>${jenis.pertanyaan.map(fieldHtml).join('')}${paymentNotice}<button class="button-primary button-block" type="submit">${jenis.harga ? 'Daftar dan lanjut ke pembayaran' : 'Daftar'}</button></form>`;
  openModal('registerModal');
  document.getElementById('registrationForm').addEventListener('submit', event => submitRegistration(event, acara, jenis));
}

const MAKS_TOTAL_MB = 20;   // semua berkas dalam satu formulir; sisa batas 30 MB di server untuk base64 dan bukti bayar
const adalahPdf = file => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

/** Kumpulkan jawaban formulir (berkas dibaca sebagai data URL). Semua masalah berkas ketahuan di sini, sebelum membayar. */
async function bacaFormulir(form, jenis) {
  const jawaban = [];
  let total = 0;
  for (const q of jenis.pertanyaan) {
    const input = form.querySelector(`[data-q="${q.id}"]`);
    if (q.tipe === 'checkbox') jawaban.push({ pertanyaan_id: q.id, nilai: input.checked });
    else if (q.tipe === 'pilihan') jawaban.push({ pertanyaan_id: q.id, opsi_id: input.value ? Number(input.value) : null });
    else if (q.tipe === 'file') {
      const file = input.files?.[0];
      if (file) {
        if (file.size > 5 * 1024 * 1024) throw new Error(`Berkas "${q.label}" maksimal 5 MB`);
        const data = adalahPdf(file) ? await readFileData(file) : await compactImageData(file);
        total += Math.floor((data.length - data.indexOf(',') - 1) / 4) * 3 - 2;   // base64 -> byte
        if (total > MAKS_TOTAL_MB * 1024 * 1024) throw new Error(`Total semua berkas maksimal ${MAKS_TOTAL_MB} MB. Perkecil salah satunya.`);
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
  } catch (error) {
    toast(error.message);
    if (error.kode === 'SUDAH_DAFTAR') { closeModal('registerModal'); window.EventArt.navigate('tickets'); }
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
    const tombol = event.target;
    try {
      const bukti = await compactImageData(file, 1280, 0.8);
      await kirimPendaftaran(jenis, { ...data, bukti });
    } catch (error) {
      toast(error.message);
    } finally {
      tombol.disabled = false;
    }
  });
}

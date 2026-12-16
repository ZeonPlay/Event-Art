/** Acara: daftar di halaman Acara, halaman satu acara, pendaftaran, pembayaran. */
import { api, kirim, sedangLatihan } from '../core/api.js';
import { sesi, bolehIkutAcara, NAMA_TIKET } from '../core/store.js';
import { escapeHtml, icon, actionIcon, lencana, openModal, closeModal, toast, compactImageData, readFileData, avatarHtml, isiAvatar, mediaStyle, warnaDominan } from '../core/dom.js';
import { formatAcara, formatAcaraPendek, relatif, rupiah, rentangJam } from '../core/waktu.js';
import { kerangka, gagalMuat } from '../core/kerangka.js';
import { requireLogin } from './auth.js';
import { cocokKata } from './search.js';

let acaraList = [];
let acaraDimuat = false;
let provinsiDekat = [];   // id provinsi yang didahulukan, perkiraan dari server (server/lokasi.js)

/** 0 = di provinsi tempat pengguna berada; makin besar makin belakangan. */
const jauhnya = acara => { const i = provinsiDekat.indexOf(acara.provinsi_id); return i < 0 ? provinsiDekat.length : i; };

/** Kerangka halaman Acara, sampai daftarnya pertama kali dimuat. */
export function kerangkaAcara() {
  if (acaraDimuat) return;
  document.getElementById('acaraUtama').innerHTML = '<div class="sp-rel kerangka"><i class="hantu sp sp-hantu"></i></div>';
  document.getElementById('exploreEventGrid').innerHTML = kerangka('kartu');
  window.EventArt?.applySearch?.();
}

export async function loadEvents() {
  kerangkaAcara();
  try {
    const { acara, dekat = [] } = await api('/acara');
    provinsiDekat = dekat;
    acaraList = acara.sort((a, b) => jauhnya(a) - jauhnya(b));   // di provinsi yang sama tetap urut tanggal
  } catch (error) {
    toast(error.message);
    if (acaraDimuat) return;   // daftar yang sudah tampil dibiarkan
    document.getElementById('acaraUtama').replaceChildren();
    window.EventArt?.applySearch?.();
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

/** Acara mendatang yang cocok; yang judulnya cocok lebih dulu. Kata kosong = semuanya. */
export const cariAcara = kata => acaraList.filter(acara => cocokKata(searchText(acara), kata))
  .sort((a, b) => cocokKata(b.judul.toLowerCase(), kata) - cocokKata(a.judul.toLowerCase(), kata));

/** Rekomendasi: yang di dekat pengguna dulu, lalu yang paling banyak disukai, lalu yang tanggalnya paling dekat. */
export const acaraRekomendasi = () => acaraList
  .filter(acara => !acara.dibatalkan && new Date(acara.mulai_pada) > new Date())
  .sort((a, b) => jauhnya(a) - jauhnya(b) || b.jumlah_suka - a.jumlah_suka);

const RAMAI_MIN = 3;   // suka paling sedikit untuk disebut "Lagi ramai"

const sukaHtml = jumlah => jumlah ? `${actionIcon('heart')}${jumlah.toLocaleString('id-ID')}` : '';
/** Jumlah suka berubah di halaman acara: samakan angka di kartunya. */
export function sukaAcaraBerubah(id, jumlah) {
  const acara = ringkasanAcara(id);
  if (acara) acara.jumlah_suka = jumlah;
  const angka = document.querySelector(`[data-event-card="${id}"] .xp-suka`);
  if (angka) angka.innerHTML = sukaHtml(jumlah);
}

/**
 * Di daftar, semua poster memenuhi bingkai 4:5 supaya kartunya sejajar apa pun ukuran gambar yang diunggah.
 * Di halaman acara poster tampil utuh memakai rasio aslinya (--r), yang diingat di sini supaya langsung berukuran benar.
 */
const rasioPoster = new Map();
export function posterDimuat(image) {
  if (!image.naturalWidth) return;
  const rasio = Math.min(2, Math.max(9 / 16, image.naturalWidth / image.naturalHeight)).toFixed(4);
  rasioPoster.set(image.getAttribute('src'), rasio);
  image.closest('.ac-poster')?.style.setProperty('--r', rasio);
}
const gayaPoster = acara => rasioPoster.has(acara.poster) ? ` style="--r:${rasioPoster.get(acara.poster)}"` : '';

/** Isi bingkai poster. Tanpa poster (atau gagal dimuat): bidang berwarna kategorinya, berisi judul dan tanggal. */
function posterAtauCadangan(acara, alt = '') {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const cadangan = `<span class="cetak ${posterClass(acara)}"><small>${escapeHtml(acara.kategori.nama)}</small><strong>${escapeHtml(acara.judul)}</strong><span class="cetak-kapan"><b>${w.tanggal}</b>${w.bulan}</span></span>`;
  if (!acara.poster) return cadangan;
  return `<img src="${escapeHtml(acara.poster)}" alt="${escapeHtml(alt)}" decoding="async" onload="window.EventArt.posterDimuat(this)" onerror="this.insertAdjacentHTML('afterend', this.dataset.cadangan);this.remove()" data-cadangan="${escapeHtml(cadangan)}">`;
}

/** Biaya di kaki kartu: "Bebas datang", "Mulai gratis", "Mulai Rp35.000", atau "Rp35.000". */
function labelBiaya(acara) {
  if (!acara.jumlah_jenis) return 'Bebas datang';
  if (!acara.pendaftaran_dibuka) return 'Pendaftaran ditutup';
  if (!acara.harga) return 'Pendaftaran dibuka';
  const { min, maks } = acara.harga;
  if (min === maks) return min ? rupiah(min) : 'Gratis';
  return `Mulai ${min ? rupiah(min) : 'gratis'}`;
}

const bukaAcara = acara => `window.EventArt.openEvent(${acara.id}, ${acara.postingan_id}, this)`;

/** "Sab, 26 Des · 16.00"; tahunnya ada di halaman acara. */
const waktuKartu = w => `${w.hari}, ${w.tanggal} ${w.bulan} · ${w.jam}`;

/** Kartu acara. Isinya menjawab yang dicari orang: kapan, acara apa, di mana, bayar atau tidak. */
function eventCard(acara) {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const batal = acara.dibatalkan;
  return `<button class="xp-card${batal ? ' is-cancelled' : acara.pendaftaran_dibuka ? ' is-open' : ''}" type="button" data-event-card="${acara.id}" data-category="${escapeHtml(acara.kategori.kode)}" data-search="${escapeHtml(searchText(acara))}" onclick="${bukaAcara(acara)}">
    <span class="xp-cover">${posterAtauCadangan(acara)}<span class="xp-suka" title="Suka">${sukaHtml(acara.jumlah_suka)}</span></span>
    <span class="xp-isi">
      <strong class="xp-title">${escapeHtml(acara.judul)}</strong>
      <span class="xp-line">${icon('event')}<span>${escapeHtml(waktuKartu(w))}</span></span>
      <span class="xp-line">${icon('location')}<span>${escapeHtml(acara.kota || acara.tempat)}</span></span>
    </span>
    <span class="xp-kaki">${batal ? '<b class="is-batal">Dibatalkan</b>' : `<b>${escapeHtml(labelBiaya(acara))}</b>`}<span class="xp-tombol">${!batal && acara.pendaftaran_dibuka ? 'Daftar' : 'Lihat'}</span></span>
  </button>`;
}

/** "Hari ini", "Besok", "5 hari lagi", atau "Sudah lewat", menurut tanggal di perangkat pengguna. */
function hitungMundur(mulai) {
  const tengahMalam = waktu => new Date(waktu).setHours(0, 0, 0, 0);
  const hari = Math.round((tengahMalam(mulai) - tengahMalam(Date.now())) / 86400000);
  return hari < 0 ? 'Sudah lewat' : hari === 0 ? 'Hari ini' : hari === 1 ? 'Besok' : `${hari} hari lagi`;
}

/* ---------- Spanduk rekomendasi ---------- */
const SPANDUK_MAKS = 4;
const JEDA_GESER = 6000;

/** Satu spanduk. Penyelenggara mengunggah poster tegak, jadi latarnya diwarnai dari posternya. */
function spandukHtml(acara) {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  return `<button class="sp ${posterClass(acara)}" type="button" data-poster="${escapeHtml(acara.poster || '')}" onclick="${bukaAcara(acara)}">
    <span class="sp-isi">
      <span class="sp-kapan">${acara.jumlah_suka >= RAMAI_MIN ? 'Lagi ramai · ' : ''}${hitungMundur(acara.mulai_pada)}</span>
      <strong class="sp-judul">${escapeHtml(acara.judul)}</strong>
      <span class="sp-baris">${icon('event')}<span>${escapeHtml(waktuKartu(w))}</span></span>
      <span class="sp-baris">${icon('location')}<span>${escapeHtml(tempatLengkap(acara))}</span></span>
      <span class="sp-tombol">${acara.pendaftaran_dibuka ? 'Lihat dan daftar' : 'Lihat acara'}</span>
    </span>
    <span class="xp-cover">${posterAtauCadangan(acara)}</span>
  </button>`;
}

let hentikanGeser = () => {};

/**
 * Deretan spanduk dengan panah di kiri dan kanannya. Bergeser sendiri, dan berhenti selama disorot,
 * difokus, atau tidak terlihat; setelah digeser sendiri oleh pengguna, tidak bergerak lagi.
 */
function pasangSpanduk(wadah, acara) {
  hentikanGeser();
  if (!acara.length) return wadah.replaceChildren();
  const banyak = acara.length > 1;
  const panah = (arah, label) => `<button class="sp-panah" type="button" data-geser="${arah}" aria-label="${label}">${icon('chevron', 'material-icon')}</button>`;
  wadah.innerHTML = `<div class="sp-bingkai"><div class="sp-rel${banyak ? ' is-banyak' : ''}">${acara.map(spandukHtml).join('')}</div>${banyak ? panah(-1, 'Acara sebelumnya') + panah(1, 'Acara berikutnya') : ''}</div>${banyak ? `<div class="sp-titik" aria-hidden="true">${'<i></i>'.repeat(acara.length)}</div>` : ''}`;
  wadah.querySelectorAll('.sp').forEach(async sp => {
    const rgb = await warnaDominan(sp.dataset.poster, true);
    if (rgb) sp.style.setProperty('--st', `rgb(${rgb})`);
  });
  if (!banyak) return;
  const bingkai = wadah.querySelector('.sp-bingkai');
  const rel = wadah.querySelector('.sp-rel');
  const spanduk = [...rel.children];
  const titik = [...wadah.querySelectorAll('.sp-titik i')];
  const lebar = () => spanduk[1].offsetLeft - spanduk[0].offsetLeft;
  const diUjung = () => rel.scrollLeft + rel.clientWidth >= rel.scrollWidth - 2;
  const kini = () => diUjung() ? spanduk.length - 1 : Math.round(rel.scrollLeft / (lebar() || 1));
  const tandai = () => {
    if (!rel.clientWidth) return;   // halamannya sedang tertutup
    const i = kini();
    titik.forEach((t, n) => { t.classList.toggle('on', n === i); t.classList.toggle('lewat', n < i); });
  };
  const geser = arah => rel.scrollTo({ left: ((kini() + arah + spanduk.length) % spanduk.length) * lebar(), behavior: 'smooth' });
  rel.addEventListener('scroll', tandai, { passive: true });
  const ukur = new ResizeObserver(tandai);
  ukur.observe(rel);   // juga saat pertama kali tampil

  let terlihat = false;
  const pantau = new IntersectionObserver(isi => { terlihat = isi.at(-1).intersectionRatio >= .5; }, { threshold: [0, .5] });
  pantau.observe(bingkai);
  // Titik yang aktif terisi selama JEDA_GESER; begitu penuh, spanduknya bergeser. Jedanya juga terlihat di titiknya.
  const jejak = wadah.querySelector('.sp-titik');
  jejak.style.setProperty('--jeda', `${JEDA_GESER}ms`);
  const boleh = () => terlihat && !document.hidden && !sedangLatihan() && !bingkai.matches(':hover, :focus-within') && !document.querySelector('.modal-backdrop.open, .cr-hasil:not([hidden])');
  const jalan = setInterval(() => jejak.classList.toggle('is-diam', !boleh()), 200);
  const berhenti = () => { clearInterval(jalan); jejak.classList.remove('is-jalan', 'is-diam'); };
  jejak.classList.add('is-jalan', 'is-diam');
  jejak.addEventListener('animationend', () => geser(1));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) berhenti();
  bingkai.querySelectorAll('[data-geser]').forEach(tombol => tombol.addEventListener('click', () => { berhenti(); geser(Number(tombol.dataset.geser)); }));
  rel.addEventListener('touchstart', berhenti, { passive: true });
  rel.addEventListener('wheel', event => { if (event.deltaX) berhenti(); }, { passive: true });
  hentikanGeser = () => { berhenti(); ukur.disconnect(); pantau.disconnect(); };
}

/** "Gratis", "Rp35.000", atau "Gratis – Rp50.000" dari rentang harga jenis yang dibuka. */
function labelHarga(harga) {
  if (!harga) return '';
  const satu = nilai => nilai ? rupiah(nilai) : 'Gratis';
  return harga.min === harga.maks ? satu(harga.min) : `${satu(harga.min)} – ${rupiah(harga.maks)}`;
}

/**
 * Postingan resmi acara di daftar postingan (Tersimpan dan profil): kepala seperti postingan biasa, lalu kartu acara besar.
 * Poster tampil selebar kartu (utuh, sisi kosong diisi versi buram poster), lencana tanggal
 * di pojok, lalu judul, waktu, tempat, harga, dan tombol daftar selebar kartu. Menekannya membuka halaman acara.
 */
export function inlineEventCard(post, moreMenu) {
  const acara = post.acara;
  const waktu = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  const pemilik = acara.penyelenggara;
  const batal = acara.dibatalkan;
  const buka = `window.EventArt.openEvent(${acara.id}, ${post.id})`;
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
  pasangSpanduk(document.getElementById('acaraUtama'), acaraRekomendasi().slice(0, SPANDUK_MAKS));
  window.EventArt?.applySearch?.();
}

/** Poster kecil untuk baris daftar (acara yang dibahas, hasil pencarian). */
export function posterMini(acara) {
  const cadangan = `<span class="bahas-cadangan ${posterClass(acara)}">${icon('event')}</span>`;
  return `<span class="bahas-poster">${acara.poster
    ? `<img src="${escapeHtml(acara.poster)}" alt="" loading="lazy" onerror="this.insertAdjacentHTML('afterend', this.dataset.cadangan);this.remove()" data-cadangan="${escapeHtml(cadangan)}">`
    : cadangan}</span>`;
}

/** Acara yang dibahas sebuah postingan Obrolan: poster mini, judul, dan waktunya. Menekannya membuka acara. */
export function bahasHtml(acara) {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  return `<button class="bahas" type="button" onclick="${bukaAcara(acara)}">
    ${posterMini(acara)}
    <span class="bahas-teks"><strong>${escapeHtml(acara.judul)}</strong><small>${acara.dibatalkan ? 'Dibatalkan' : escapeHtml(w.teks)}</small></span>${icon('chevron', 'material-icon')}
  </button>`;
}

/* ---------- Halaman satu acara ---------- */
/* Alamat dan datanya satu dengan postingan resminya (feed.js yang memuat); di sini hanya isinya. */

const STATUS_SAYA = { menunggu_approval: 'Menunggu', disetujui: 'Terdaftar' };

/** "13.00–15.00 WIB · Sisa 13 tempat" dan "Daftar sampai Sab, 2 Jan, 09.00"; hanya yang ada isinya. */
function jenisNote(acara, jenis) {
  const buka = !jenis.alasan_tutup;
  const kapan = formatAcaraPendek(jenis.tutup_pada, acara.zona_waktu);   // di zona acara, sama dengan jam acaranya
  return [
    [rentangJam(jenis.jam_mulai, jenis.jam_selesai, acara.zona_waktu), buka && jenis.kuota ? `Sisa ${Math.max(0, jenis.kuota - jenis.terisi)} tempat` : ''].filter(Boolean).join(' · '),
    buka ? `Daftar sampai ${kapan.hari}, ${kapan.tanggal} ${kapan.bulan}, ${kapan.jam}` : ''
  ].filter(Boolean).map(teks => `<small>${escapeHtml(teks)}</small>`).join('');
}

function registrationButton(acara, jenis) {
  if (jenis.status_saya) {
    return `<button class="button-secondary button-small" type="button" onclick="window.EventArt.navigate('tickets')">${STATUS_SAYA[jenis.status_saya]}</button>`;
  }
  if (jenis.alasan_tutup) return `<button class="button-secondary button-small" type="button" disabled>${escapeHtml(jenis.alasan_tutup)}</button>`;
  if (acara.milik_saya || !bolehIkutAcara()) return '';
  return `<button class="button-primary button-small" type="button" onclick="window.EventArt.startRegistration(${jenis.id})">Daftar</button>`;
}

/** Satu jenis pendaftaran berbentuk karcis: keterangan di badan, harga dan tombol di sobekannya. */
const karcis = (acara, jenis) => `<li class="karcis"><span class="karcis-isi"><strong>${escapeHtml(jenis.nama)}</strong>${jenisNote(acara, jenis)}</span><span class="karcis-sobek"><b>${jenis.harga ? rupiah(jenis.harga) : 'Gratis'}</b>${registrationButton(acara, jenis)}</span></li>`;

let currentEvent = null;

/** Data acara yang sudah ada di daftar, supaya halamannya langsung terisi selagi lengkapnya dimuat. */
export const ringkasanAcara = id => acaraList.find(acara => acara.id === Number(id)) || null;

/**
 * Buka halaman acara. `asal`: kartu yang ditekan; posternya bergerak menjadi poster di halaman acara
 * (hanya kalau browser mendukung dan pengguna tidak mematikan animasi).
 */
export function openEvent(id, postinganId, asal = null) {
  const buka = () => window.EventArt.openPost(postinganId, true, { id });
  const poster = asal?.querySelector('.xp-cover');
  if (!poster || !ringkasanAcara(id) || sedangLatihan() || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return buka();
  poster.style.viewTransitionName = 'poster';
  let tujuan;
  document.startViewTransition(() => {
    poster.style.viewTransitionName = '';
    buka();
    tujuan = document.querySelector('.ac-poster');
    if (tujuan) tujuan.style.viewTransitionName = 'poster';
  }).finished.finally(() => { poster.style.viewTransitionName = ''; if (tujuan) tujuan.style.viewTransitionName = ''; });
}

const baris = (ikon, utama, kecil = '') => `<li>${ikon}<span><strong>${utama}</strong>${kecil ? `<small>${kecil}</small>` : ''}</span></li>`;

/** Penanda isi bagian atas, untuk tahu apakah yang sudah tampil masih cocok. */
const sidikKepala = a => JSON.stringify([a.id, a.poster, a.judul, a.mulai_pada, a.zona_waktu, a.tempat, a.kota, a.dibatalkan]);

/** Bagian atas: poster, judul, waktu, tempat. Cukup dari data ringkas, jadi langsung tampil. */
function kepalaAcara(acara) {
  const [tanggal, jam] = formatAcara(acara.mulai_pada, acara.zona_waktu).full.split(' · ');
  return `<button class="ac-poster" type="button" aria-label="Perbesar poster"${gayaPoster(acara)}${acara.poster ? '' : ' disabled'}>${posterAtauCadangan(acara, `Poster ${acara.judul}`)}</button>
    <div class="ac-info">
      <p class="ac-kapan${acara.dibatalkan ? ' is-batal' : ''}">${acara.dibatalkan ? 'Dibatalkan' : hitungMundur(acara.mulai_pada)}</p>
      <h1 id="acJudul">${escapeHtml(acara.judul)}</h1>
      <div class="ac-aksi"></div>
      <ul class="ac-baris">${baris(icon('event'), escapeHtml(tanggal), escapeHtml(jam))}${baris(icon('location'), escapeHtml(acara.tempat), escapeHtml([acara.kota, acara.provinsi].filter(Boolean).join(', ')))}</ul>
      <div class="ac-isi">${kerangka('acara')}</div>
    </div>`;
}

/** Kerangka halaman acara. `acara` boleh baru berisi id (dibuka lewat tautan): semuanya berupa kerangka dulu. */
export function bangunHalamanAcara(box, acara) {
  const lengkap = !!acara?.penyelenggara;
  box.innerHTML = `<article class="post ac"><div class="ac-atas"><button type="button" id="dBack">${icon('arrow-back', 'material-icon')}Kembali</button></div><div class="ac-tata">${lengkap ? kepalaAcara(acara) : `<i class="hantu ac-hantu"></i><div class="ac-info"><div class="ac-isi">${kerangka('halaman')}</div></div>`}</div></article>`;
  if (lengkap) box.querySelector('.ac-tata').dataset.sidik = sidikKepala(acara);
}

/** Isi halaman acara dengan data lengkap. Poster dan judul yang sudah tampil tidak dibuat ulang, supaya tidak berkedip. */
export function isiHalamanAcara(box, acara, bukaFoto, pasangForm) {
  const tata = box.querySelector('.ac-tata');
  if (tata.dataset.sidik !== sidikKepala(acara)) {
    tata.innerHTML = kepalaAcara(acara);
    tata.dataset.sidik = sidikKepala(acara);
  }
  currentEvent = acara;
  // Tanpa jenis "Tiket masuk", pengunjung bebas datang; jenis lain adalah lomba atau stan.
  const pakaiTiket = acara.jenis.some(jenis => jenis.nama === NAMA_TIKET);
  const o = acara.penyelenggara;
  const isi = box.querySelector('.ac-isi');
  isi.innerHTML = `
    ${acara.dibatalkan ? '<p class="notice notice-danger">Uang peserta yang sudah membayar dikembalikan oleh penyelenggara. Kalau tidak kunjung kembali, laporkan acara ini.</p>' : ''}
    <ul class="ac-baris">${!pakaiTiket && !acara.dibatalkan ? baris(icon('ticket'), 'Bebas datang', 'Masuk tanpa tiket') : ''}${baris(avatarHtml(o), `<a href="/@${escapeHtml(o.username)}">${escapeHtml(o.nama)}</a>`, 'Penyelenggara')}</ul>
    ${acara.deskripsi ? `<p class="ac-ket">${escapeHtml(acara.deskripsi)}</p>` : ''}
    ${acara.jenis.length && !acara.dibatalkan ? `<section class="ac-daftar"><h2>${pakaiTiket ? 'Tiket dan pendaftaran' : 'Ikut kegiatannya'}</h2><ul>${acara.jenis.map(jenis => karcis(acara, jenis)).join('')}</ul></section>` : ''}
    ${acara.aturan_refund ? `<section><h2>Aturan refund</h2><p class="ac-ket">${escapeHtml(acara.aturan_refund)}</p></section>` : ''}
    <section class="ac-komentar"><h2>Komentar</h2><div id="cList"></div><form id="cForm">${avatarHtml(sesi.pengguna || {})}<input aria-label="Komentar" placeholder="${sesi.pengguna ? 'Tulis komentar' : 'Masuk untuk berkomentar'}" maxlength="300"><button class="button-primary" type="submit">Kirim</button></form></section>
    <section class="ac-obrolan" hidden><h2>Dibahas di Obrolan</h2><div id="acObrolan"></div></section>`;
  const form = isi.querySelector('#cForm');
  if (!sesi.pengguna) isiAvatar(form.querySelector('.avatar'), null);
  pasangForm(form);
  const poster = tata.querySelector('.ac-poster');
  poster.onclick = () => { const img = poster.querySelector('img'); if (img) bukaFoto(img.currentSrc || img.src, img.alt); };
  muatObrolan(acara, isi.querySelector('#acObrolan'));
}

const OBROLAN_TAMPIL = 3;

/** Postingan Obrolan terbaru yang membahas acara ini. Bagiannya hanya tampil kalau ada isinya. */
async function muatObrolan(acara, wadah) {
  let postingan;
  try {
    ({ postingan } = await api(`/postingan?tab=terbaru&acara=${acara.id}`));
  } catch { return; }   // hanya tambahan; rincian acara dan komentarnya tetap tampil
  wadah.parentElement.hidden = !postingan.length;
  wadah.innerHTML = postingan.slice(0, OBROLAN_TAMPIL).map(p => `<button class="ob-baris" type="button" data-post="${p.id}">${avatarHtml(p.penulis)}<span><strong>${escapeHtml(p.penulis.nama)}</strong> <small>${relatif(p.dibuat_pada, true)}${p.jumlah_komentar ? ` · ${p.jumlah_komentar} komentar` : ''}</small><span class="ob-isi">${escapeHtml(p.isi)}</span></span></button>`).join('')
    + (postingan.length > OBROLAN_TAMPIL ? '<button class="profile-link" type="button" data-semua>Lihat semua obrolan</button>' : '');
  wadah.onclick = event => {
    const baris = event.target.closest('[data-post]');
    if (baris) window.EventArt.openPost(Number(baris.dataset.post));
    else if (event.target.closest('[data-semua]')) window.EventArt.bukaObrolan(acara);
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

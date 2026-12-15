/**
 * Tutorial yang dipandu maskot, seperti tutorial awal game: layar digelapkan, hanya bagian yang dibahas
 * yang tetap terang, dan di langkah "tekan" hanya tombol yang ditunjuk yang bisa ditekan.
 * Berjalan sendiri sekali: di Beranda (umum) dan di Acaraku (penyelenggara). Diulang dari Pengaturan,
 * atau dibuka paksa lewat /?tutorial dan /?tutorial=penyelenggara.
 */
import { sesi, currentMode } from '../core/store.js';
import { createElement, escapeHtml, skalaLayar, toast, tutupModalHalaman } from '../core/dom.js';
import { navigate } from './navigation.js';
import { openAuth } from './auth.js';
import { buatMaskot } from './maskot.js';

const cari = pemilih => document.querySelector(pemilih);
const semua = pemilih => [...document.querySelectorAll(pemilih)];
const terlihat = el => !!el?.isConnected && el.getClientRects().length > 0;
/** Elemen pertama yang sedang tampil. Menu kiri (laptop) dan menu bawah (HP) punya tombol yang sama. */
const tampak = pemilih => semua(pemilih).find(terlihat) || null;
const jeda = ms => new Promise(selesai => setTimeout(selesai, ms));
const jepit = (nilai, min, maks) => Math.max(min, Math.min(maks, nilai));
const kurangGerak = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Isi tutorial ----------
 * teks     dialog maskot                        emosi    lihat EMOSI di maskot.js (bawaan: tunjuk kalau ada sasaran)
 * sasaran  fungsi pencari elemen yang disorot; langkah dilewati kalau elemennya tidak ada
 * tekan    pengguna harus menekan sasarannya    kalau    langkah hanya tampil kalau fungsi ini benar
 * sebelum  dijalankan dulu, mis. pindah halaman tunggu   batas menunggu sasaran (ms), untuk isi yang masih dimuat
 * aksi     maskot menggerakkan halaman sendiri; boleh mengembalikan fungsi untuk memulihkan keadaannya
 * pilihan  tombol di dialog: [label, fungsi setelah tutorial ditutup]
 */
const modalBuka = id => () => document.getElementById(id).classList.contains('open');
const diAcara = modalBuka('eventModal');
const diFormAcara = modalBuka('createEventModal');

/** Kartu yang paling berguna untuk dicontohkan: acara yang pendaftarannya dibuka, selain itu yang pertama. */
function kartuContoh() {
  const kartu = semua('#exploreEventGrid .xp-card').filter(terlihat);
  return kartu.find(k => k.querySelector('.xp-flag.is-open')) || kartu.find(k => !k.classList.contains('is-cancelled')) || kartu[0] || null;
}

const langkahUmum = () => {
  const tamu = !sesi.pengguna;
  const depan = sesi.pengguna?.nama.trim().split(/\s+/)[0];
  return [
    { emosi: 'sapa', teks: `Halo${depan ? `, ${depan}` : ''}! Selamat datang di EventArt!`, sebelum: () => { navigate('home'); window.scrollTo({ top: 0, behavior: 'instant' }); } },
    { emosi: 'senang', teks: 'Di sini kamu bisa menemukan acara seru, ikut lomba, menyewa stan, sampai dapat tiketnya.' },
    { emosi: 'semangat', teks: 'Yuk, aku ajak keliling sebentar! Kalau ada tombol yang kutunjuk, tekan ya.' },
    {
      sasaran: () => tampak('.feed-tabs'), teks: 'Ini Beranda. Kabar dan acara baru muncul di sini. Lihat, aku pindahkan ke Terbaru!',
      async aksi(bantu) {
        const semula = cari('.feed-tab.active');
        await bantu.jeda(1500);
        await bantu.ketuk(cari('[data-feed-tab="latest"]'));
        return () => { if (semula && !semula.classList.contains('active')) semula.click(); };
      }
    },
    { sasaran: () => tampak('.composer'), emosi: 'ide', teks: `Punya karya atau cerita? Bagikan dari sini${tamu ? ' setelah kamu punya akun' : ''}.` },
    { sasaran: () => tampak('#homeEventStrip') || (cari('#upcomingEvents .event-mini') && tampak('.right-block')), emosi: 'senang', teks: 'Acara yang paling dekat waktunya selalu ada di sini.' },
    { sasaran: () => tampak('[data-nav="explore"]'), tekan: true, teks: 'Mau lihat semua acara? Tekan Jelajahi!' },
    {
      sasaran: () => tampak('#categories'), teks: 'Bingung mau ke mana? Saring dari kategorinya. Sini, aku contohkan.', tunggu: 4000,
      async aksi(bantu) {
        const kembali = () => cari('[data-filter="all"]').click();
        const kartu = semua('#exploreEventGrid .xp-card').find(terlihat);
        await bantu.jeda(1500);
        if (kartu) await bantu.ketuk(cari(`[data-filter="${kartu.dataset.category}"]`));
        return kembali;
      }
    },
    { sasaran: kartuContoh, tekan: true, tunggu: 4000, teks: 'Yang ini kelihatannya seru. Coba buka!' },
    { kalau: diAcara, sasaran: () => cari('#eventModalContent #eventTitle') && tampak('#eventModalContent .meta-line'), tunggu: 8000, teks: 'Tanggal, jam, dan tempatnya ada di sini. Cek dulu sebelum berangkat.' },
    { kalau: () => diAcara() && cari('#eventModalContent .registration-choice'), sasaran: () => tampak('#eventModalContent .event-registration'), teks: 'Mau ikut lomba, buka stan, atau beli tiket? Daftarnya dari sini.' },
    { kalau: () => diAcara() && !cari('#eventModalContent .registration-choice'), sasaran: () => tampak('#eventModalContent .notice'), emosi: 'senang', teks: 'Acara ini bebas datang. Kalau ada lomba, stan, atau tiket, tombol Daftar muncul di jendela ini.' },
    { kalau: diAcara, emosi: 'mikir', teks: 'Kalau berbayar, kamu bayar lewat QRIS lalu unggah buktinya. Penyelenggara memeriksanya dulu, baru tiketmu terbit.' },
    { kalau: diAcara, sasaran: () => tampak('#eventModal .modal-close'), tekan: true, teks: 'Sekarang tutup dulu jendelanya.' },
    { sasaran: () => tampak('[data-nav="tickets"]'), tekan: true, teks: 'Lalu tiketnya ke mana? Tekan yang ini!' },
    { sasaran: () => tampak('[data-view-panel="tickets"] .tk-item') || tampak('[data-view-panel="tickets"] .ticket-empty'), tunggu: 5000, emosi: 'senang', teks: 'Status pendaftaran dan tiket QR-mu tersimpan di sini. Tunjukkan QR-nya saat cek-in di acara.' },
    { sasaran: () => tampak('.mobile-bottom [data-nav="profile"], .left-rail [data-nav="profile"]'), tekan: true, teks: 'Terakhir, tekan profilmu.' },
    tamu
      ? { sasaran: () => tampak('.profile-guest'), tunggu: 4000, teks: 'Buat akun atau masuk dari sini, supaya kamu bisa mendaftar acara dan memposting.' }
      : { sasaran: () => tampak('.profile-overview:not(.is-memuat)'), tunggu: 5000, teks: 'Ini profilmu. Ganti foto dan bio, atau lihat lagi postinganmu dari sini.' },
    {
      emosi: 'sayang', pesta: true, sebelum: () => { navigate('home'); window.scrollTo({ top: 0, behavior: 'instant' }); },
      teks: 'Selesai! Kalau mau mengulang, aku ada di Pengaturan. Sampai ketemu di acara!',
      pilihan: tamu ? [['Nanti saja'], ['Buat akun', () => openAuth('daftar')]] : [['Mulai jelajah']]
    }
  ];
};

const langkahPenyelenggara = () => [
  { emosi: 'semangat', teks: 'Wah, kamu penyelenggara! Aku tunjukkan cara mengelola acaramu, ya.', sebelum: () => navigate('organizer') },
  { sasaran: () => tampak('.og-stats'), tunggu: 6000, teks: 'Ringkasannya di sini: acara yang akan datang dan pendaftar yang menunggu persetujuanmu.' },
  { sasaran: () => tampak('.og-create'), tunggu: 6000, tekan: true, teks: 'Mau bikin acara? Tekan Buat acara. Tenang, belum ada yang diterbitkan.' },
  { kalau: diFormAcara, sasaran: () => tampak('#createEventForm'), emosi: 'ide', teks: 'Isi judul, waktu, tempat, dan posternya di formulir ini. Tiket, lomba, dan stan juga diatur dari sini.' },
  { kalau: diFormAcara, sasaran: () => tampak('#createEventModal .modal-close'), tekan: true, teks: 'Kita tutup dulu. Kamu bisa membuatnya nanti.' },
  { kalau: () => cari('.og-card'), sasaran: () => tampak('.og-card'), tekan: true, teks: 'Sekarang buka salah satu acaramu.' },
  { kalau: () => !cari('#organizerRoot .og-create'), sasaran: () => tampak('.og-tabs [data-tab="pendaftar"]'), tunggu: 6000, teks: 'Pendaftar baru masuk ke sini. Untuk yang berbayar, pastikan uangnya sudah masuk sebelum kamu setujui.' },
  { kalau: () => cari('.og-tabs'), sasaran: () => tampak('.og-tabs [data-tab="cekin"]'), emosi: 'ide', teks: 'Di hari acara, buka Cek-in untuk memindai QR tiket peserta.' },
  { emosi: 'senang', pesta: true, teks: 'Itu saja! Semoga acaramu ramai!', pilihan: [['Siap']] }
];

const TUTORIAL = { umum: langkahUmum, penyelenggara: langkahPenyelenggara };

/* ---------- Sudah pernah dilihat ---------- */
const kunci = nama => `eventart-tutorial-${nama}`;
const dilihat = new Set();   // cadangan kalau penyimpanan browser dimatikan
function sudahLihat(nama) {
  try { return dilihat.has(nama) || localStorage.getItem(kunci(nama)) === '1'; } catch { return dilihat.has(nama); }
}
function tandaiLihat(nama) {
  dilihat.add(nama);
  try { localStorage.setItem(kunci(nama), '1'); } catch { /* abaikan */ }
}

/* ---------- Panggung: lapisan gelap, sorotan, maskot, dan dialog ---------- */
const SISA = 6;             // jarak tepi sorotan dari elemennya
const TEPI_LAYAR = 12;

function buatPanggung(jumlah) {
  const el = createElement('div', 'tur', `
    <div class="tur-lubang"><button class="tur-tekan" type="button" hidden></button></div>
    <section class="tur-dialog">
      <b class="tur-nama">EventArt</b>
      <button class="tur-lewati" type="button">Lewati</button>
      <p class="tur-teks" aria-hidden="true"><span></span><span class="tur-sisa"></span></p>
      <p class="visually-hidden" aria-live="polite"></p>
      <div class="tur-kaki"><span class="tur-progres" aria-hidden="true"><i></i></span><span class="tur-tombol"></span></div>
    </section>`);
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Tutorial EventArt');
  // Isi halaman tidak bisa difokus atau ditekan sama sekali; tombol yang ditunjuk ditekan lewat .tur-tekan.
  const terkunci = [...document.body.children].filter(n => !n.inert && n.id !== 'toast' && !['SCRIPT', 'NOSCRIPT'].includes(n.tagName));
  terkunci.forEach(n => { n.inert = true; });
  document.body.append(el);

  const lubang = el.querySelector('.tur-lubang'), tekan = el.querySelector('.tur-tekan');
  const dialog = el.querySelector('.tur-dialog'), tombol = el.querySelector('.tur-tombol');
  const [ketikan, sisa] = el.querySelectorAll('.tur-teks span');
  const maskot = buatMaskot(el);
  dialog.before(maskot.el);

  let sasaran = null, emosi = 'tenang', bingkai = 0, lalu = performance.now(), ketik = 0, hilangSejak = 0;
  let sorot = null, tertata = '', dialogTampil = false;
  const layar = () => ({ w: el.clientWidth, h: el.clientHeight });
  const awal = layar();
  maskot.ke(awal.w / 2, awal.h + 160, true);

  /** Kotak sorotan dalam px CSS, dipotong ke layar. Elemen tinggi cukup disorot bagian atasnya. */
  function kotakSasaran() {
    if (!terlihat(sasaran)) return null;
    const z = skalaLayar(), r = sasaran.getBoundingClientRect(), { w, h } = layar();
    const kiri = Math.max(4, r.left / z - SISA), atas = Math.max(4, r.top / z - SISA);
    const kanan = Math.min(w - 4, r.right / z + SISA), bawah = Math.min(h - 4, r.bottom / z + SISA, atas + h * .46);
    if (kanan - kiri < 8 || bawah - atas < 8) return null;
    const sudut = parseFloat(getComputedStyle(sasaran).borderTopLeftRadius) || 8;
    return { x: kiri, y: atas, w: kanan - kiri, h: bawah - atas, r: Math.min(sudut + SISA, (kanan - kiri) / 2, (bawah - atas) / 2) };
  }

  const irisan = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

  /** Susun dialog dan maskot supaya tidak menutupi sorotan, di ukuran layar mana pun. */
  function tata() {
    const { w, h } = layar(), k = kotakSasaran();
    const ukuran = k ? jepit(Math.min(w * .42, h * .24), 96, 200) : jepit(Math.min(w * .6, h * .36), 130, 290);
    el.style.setProperty('--maskot', `${ukuran}px`);
    const dw = dialog.offsetWidth, dh = dialog.offsetHeight;
    const bawah = { x: (w - dw) / 2, y: h - dh - TEPI_LAYAR, w: dw, h: dh };
    const atas = { ...bawah, y: TEPI_LAYAR + 16 };   // 16: label nama menonjol di atas dialog
    const letak = k && irisan(atas, k) < irisan(bawah, k) ? atas : bawah;
    dialog.style.transform = `translate(${letak.x}px, ${letak.y}px)`;

    if (!k) {
      maskot.ke(w / 2, dialogTampil ? Math.max(ukuran * .5, (letak.y - 16) * .56) : h / 2).emosi(emosi);
      return;
    }
    // Coba titik-titik di seluruh layar, pilih yang paling dekat ke sorotan tanpa menutupi apa pun.
    let terbaik = null;
    for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) {
      const x = w * i / 24, y = h * j / 24;
      const badan = { x: x - ukuran * .36, y: y - ukuran * .42, w: ukuran * .72, h: ukuran * .8 };
      const utuh = { x: x - ukuran * .43, y: badan.y, w: ukuran * .86, h: badan.h };   // termasuk kedua tangan
      const luar = utuh.w * utuh.h - irisan(utuh, { x: 0, y: 0, w, h });
      const dx = Math.max(k.x - x, 0, x - k.x - k.w), dy = Math.max(k.y - y, 0, y - k.y - k.h);
      const biaya = (luar * 3 + irisan(badan, k) * 3 + irisan(badan, { ...letak, y: letak.y - 16, h: letak.h + 16 }) * 2.5) / ukuran
        + Math.abs(Math.hypot(dx, dy) - ukuran * .56) * .5;
      if (!terbaik || biaya < terbaik.biaya) terbaik = { x, y, biaya };
    }
    const { x, y } = terbaik;
    const tx = jepit(x, k.x + Math.min(24, k.w / 2), k.x + k.w - Math.min(24, k.w / 2));
    const ty = jepit(y, k.y + Math.min(16, k.h / 2), k.y + k.h - Math.min(16, k.h / 2));
    maskot.ke(x, y).emosi(emosi, { arah: Math.atan2(ty - y, tx - x) });
  }

  /** Tiap frame: sorotan mengejar elemennya, jadi tetap pas selagi halaman digulir. */
  function langkah(sekarang) {
    const dt = Math.min(.05, (sekarang - lalu) / 1000);
    lalu = sekarang;
    const k = kotakSasaran();
    if (k || !sasaran) hilangSejak = 0; else hilangSejak ||= sekarang;
    const { w, h } = layar();
    const tujuan = k || (sorot ? { x: sorot.x + sorot.w / 2, y: sorot.y + sorot.h / 2, w: 0, h: 0, r: 0 } : { x: w / 2, y: h / 2, w: 0, h: 0, r: 0 });
    if (!sorot || (k && sorot.w < 1)) sorot = k ? { x: k.x + k.w / 2, y: k.y + k.h / 2, w: 1, h: 1, r: k.r } : { ...tujuan };
    const laju = kurangGerak() ? 1 : 1 - Math.exp(-dt * 13);
    let berubah = false;
    for (const p in tujuan) {
      const beda = tujuan[p] - sorot[p];
      if (beda) berubah = true;
      sorot[p] = Math.abs(beda) < .3 ? tujuan[p] : sorot[p] + beda * laju;
    }
    if (berubah || !lubang.style.width) {
      lubang.style.transform = `translate(${sorot.x}px, ${sorot.y}px)`;
      lubang.style.width = `${sorot.w}px`;
      lubang.style.height = `${sorot.h}px`;
      lubang.style.borderRadius = `${sorot.r}px`;
    }
    // Elemen, dialog, atau layarnya bergeser: susun ulang.
    const jejak = [w, h, dialog.offsetHeight, dialogTampil, ...(k ? [k.x, k.y, k.w, k.h] : [])].map(n => Math.round(n / 3)).join();
    if (jejak !== tertata) { tertata = jejak; tata(); }
    bingkai = requestAnimationFrame(langkah);
  }
  bingkai = requestAnimationFrame(langkah);

  return {
    el, maskot, tekan, tombol,
    hilang: () => hilangSejak && performance.now() - hilangSejak > 900,
    mengetik: () => !!sisa.textContent,
    selesaikanKetikan() { clearInterval(ketik); ketikan.textContent += sisa.textContent; sisa.textContent = ''; },
    tulis(teks, seketika = false) {
      clearInterval(ketik);
      el.querySelector('[aria-live]').textContent = teks;
      // Sisa teks tetap memakan tempat (tak terlihat), jadi ukuran dialog tidak berubah selagi diketik.
      let n = seketika || kurangGerak() ? teks.length : 0;
      const tampilkan = () => { ketikan.textContent = teks.slice(0, n); sisa.textContent = teks.slice(n); };
      tampilkan();
      if (n < teks.length) ketik = setInterval(() => { n += 1; tampilkan(); if (n >= teks.length) clearInterval(ketik); }, 24);
    },
    dialog(tampil) { dialogTampil = tampil; dialog.classList.toggle('is-tampil', tampil); dialog.inert = !tampil; },
    progres(ke) { el.querySelector('.tur-progres i').style.transform = `scaleX(${ke / jumlah})`; },
    sorot(elemen, bisaTekan = false) {
      sasaran = elemen;
      hilangSejak = 0;
      tekan.hidden = !bisaTekan;
      lubang.classList.toggle('is-tekan', bisaTekan);
      lubang.classList.toggle('is-sorot', !!elemen);
      tertata = '';
      if (!elemen) return;
      const z = skalaLayar(), r = elemen.getBoundingClientRect(), { h } = layar();
      const atas = r.top / z, bawah = r.bottom / z, ruang = h * .1;
      const tinggi = bawah - atas > h * .46;
      if (atas >= ruang * .4 && (tinggi ? atas <= ruang * 1.5 : bawah <= h - 4)) return;   // sudah terlihat
      elemen.style.scrollMarginTop = tinggi ? `${ruang}px` : '';
      elemen.scrollIntoView({ block: tinggi ? 'start' : 'center', inline: 'nearest', behavior: kurangGerak() ? 'instant' : 'smooth' });
      elemen.style.scrollMarginTop = '';
    },
    /** Ganti emosi dan susun ulang di frame berikutnya. */
    rasa(baru) { emosi = baru; tertata = ''; },
    riak(elemen) {
      const z = skalaLayar(), r = elemen.getBoundingClientRect(), titik = createElement('i', 'tur-riak');
      titik.style.left = `${(r.left + r.width / 2) / z}px`;
      titik.style.top = `${(r.top + r.height / 2) / z}px`;
      titik.addEventListener('animationend', () => titik.remove());
      el.append(titik);
    },
    pesta() {
      if (kurangGerak()) return;
      const { w, h } = layar(), warna = ['musik', 'seni', 'pop', 'komunitas', 'pasar'];
      for (let i = 0; i < 44; i++) {
        const k = createElement('i', 'tur-kertas');
        k.style.background = `var(--st-${warna[i % 5]})`;
        el.prepend(k);
        const sudut = Math.random() * Math.PI * 2, jauh = (.2 + Math.random() * .5) * Math.min(w, 700);
        const x = w / 2 + Math.cos(sudut) * jauh, y = h * .35 + Math.sin(sudut) * jauh * .6, putar = Math.random() * 900 - 450;
        k.animate([
          { transform: `translate(${w / 2}px, ${h * .4}px) scale(0)` },
          { transform: `translate(${x}px, ${y}px) rotate(${putar}deg)`, offset: .3, easing: 'ease-in' },
          { transform: `translate(${x + Math.random() * 80 - 40}px, ${h + 30}px) rotate(${putar * 2}deg)` }
        ], { duration: 2200 + Math.random() * 1400, easing: 'cubic-bezier(.1, .8, .3, 1)' }).finished.then(() => k.remove(), () => k.remove());
      }
    },
    async tutup() {
      terkunci.forEach(n => { n.inert = false; });
      clearInterval(ketik);
      el.classList.add('is-pergi');
      if (!kurangGerak()) await jeda(260);
      cancelAnimationFrame(bingkai);
      maskot.hapus();
      el.remove();
    }
  };
}

/* ---------- Jalannya tutorial ---------- */
let berjalan = false;

const OMELAN = [
  ['kaget', 'Eh, bukan yang itu! Tekan yang aku tunjuk, ya.'],
  ['bingung', 'Hmm, yang menyala itu, lho. Coba tekan yang terang.'],
  ['marah', 'Hei! Yang ini! Tekan yang ini!']
];

export async function mulaiTutorial(nama = 'umum') {
  if (berjalan || !TUTORIAL[nama]) return;
  berjalan = true;
  tutupModalHalaman();
  // Penutupan modal membuang entri riwayatnya sesudah ini; tunggu dulu sebelum pindah halaman.
  await jeda(60);
  const langkah = TUTORIAL[nama]();
  const p = buatPanggung(langkah.length);
  let berhenti = false, jawab = null, setelahTutup = null;

  const lewati = () => { if (berhenti) return; berhenti = true; jawab?.('lewati'); };
  p.el.querySelector('.tur-lewati').addEventListener('click', event => { event.stopPropagation(); lewati(); });
  const saatTombol = event => {
    p.el.classList.add('is-papan');   // dipakai dengan keyboard: garis fokus ditampilkan
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopImmediatePropagation();   // Esc milik halaman (menutup modal) tidak ikut jalan
    lewati();
  };
  window.addEventListener('keydown', saatTombol, true);

  async function tunggu(pencari, batas) {
    const mulai = performance.now();
    let el = pencari(), mikir = false;
    while (!el && !berhenti && performance.now() - mulai < batas) {
      if (!mikir && performance.now() - mulai > 350) { mikir = true; p.dialog(false); p.sorot(null); p.rasa('mikir'); }
      await jeda(60);
      el = pencari();
    }
    return el;
  }

  /** Tampilkan satu langkah dan tunggu pengguna (menekan sasaran, mengetuk layar, atau memilih tombol). */
  async function tampilkan(l) {
    const sasaran = l.sasaran ? await tunggu(l.sasaran, l.tunggu ?? 1200) : null;
    if (berhenti || (l.sasaran && !sasaran)) return;
    const rasa = l.emosi || (l.sasaran ? 'tunjuk' : 'senang');
    let elemen = sasaran, salah = 0, redaOmelan, masih = true, pulihkan, diamSejak = performance.now();

    p.tombol.innerHTML = l.tekan ? '' : (l.pilihan || [['Lanjut']])
      .map(([label], i, daftar) => `<button type="button" class="${i === daftar.length - 1 ? 'is-utama' : ''}" data-pilih="${i}">${escapeHtml(label)}</button>`).join('');
    p.tulis(l.teks);
    p.dialog(true);
    p.rasa(rasa);
    p.sorot(elemen, !!l.tekan);
    if (l.pesta) p.pesta();
    if (l.tekan) p.tekan.setAttribute('aria-label', `Tekan ${(elemen.getAttribute('aria-label') || elemen.textContent).trim().replace(/\s+/g, ' ').slice(0, 60)}`);
    (l.tekan ? p.tekan : p.tombol.lastElementChild).focus({ preventScroll: true });

    const selesai = new Promise(resolve => { jawab = resolve; });
    const bantu = {
      jeda: ms => jeda(kurangGerak() ? ms / 2 : ms),
      async ketuk(el) { if (!masih || berhenti || !terlihat(el)) return; p.riak(el); await jeda(160); if (masih && !berhenti) el.click(); }
    };
    const aksi = l.aksi?.(bantu).then(f => { pulihkan = f; });

    p.el.onclick = event => {
      diamSejak = performance.now();
      const pilih = event.target.closest('[data-pilih]');
      if (event.target.closest('.tur-tekan')) return jawab('tekan');
      if (p.mengetik() && !l.pilihan) return p.selesaikanKetikan();   // ketukan pertama: tampilkan seluruh teks
      if (pilih) { setelahTutup = l.pilihan?.[pilih.dataset.pilih]?.[1] || null; return jawab('lanjut'); }
      if (l.pilihan) return;
      if (!l.tekan) return jawab('lanjut');
      const [marah, teks] = OMELAN[Math.min(salah++, OMELAN.length - 1)];
      p.rasa(marah);
      p.tulis(teks);
      clearTimeout(redaOmelan);
      redaOmelan = setTimeout(() => { p.rasa(rasa); p.tulis(l.teks, true); }, 2400);
    };

    const pantau = setInterval(() => {
      if (l.sasaran && !terlihat(elemen)) {   // digambar ulang, atau layar diputar (menu kiri <-> menu bawah)
        const baru = l.sasaran();
        if (baru) { elemen = baru; p.sorot(baru, !!l.tekan); }
      }
      if (l.sasaran && p.hilang()) jawab('hilang');   // mis. jendelanya ditutup dengan tombol Kembali
      if (!l.tekan && !l.pilihan && performance.now() - diamSejak > 25000) { diamSejak = Infinity; p.rasa('ngantuk'); }
    }, 120);

    const hasil = await selesai;
    masih = false;
    jawab = null;
    clearInterval(pantau);
    clearTimeout(redaOmelan);
    p.el.onclick = null;
    // Aksi yang sudah selesai dipulihkan sebelum langkah berikutnya mencari sasarannya; yang belum, menyusul.
    if (aksi) await Promise.race([aksi.then(() => pulihkan?.()), jeda(0)]);
    if (hasil === 'tekan') {
      p.riak(elemen);
      p.sorot(null);
      p.dialog(false);
      p.rasa('senang');
      elemen.click();
      await jeda(kurangGerak() ? 0 : 420);
    }
  }

  try {
    for (let i = 0; i < langkah.length && !berhenti; i++) {
      const l = langkah[i];
      if (l.kalau && !l.kalau()) continue;
      p.progres(i + 1);
      l.sebelum?.();
      await tampilkan(l);
    }
    tandaiLihat(nama);
    if (berhenti) {
      setelahTutup = null;
      tutupModalHalaman();
      p.sorot(null);
      p.tombol.innerHTML = '';
      p.el.querySelector('.tur-lewati').hidden = true;
      p.dialog(true);
      p.rasa('sapa');
      p.tulis('Oke! Kalau butuh aku lagi, buka Pengaturan lalu Ulangi tutorial.', true);
      await Promise.race([jeda(2800), new Promise(resolve => { p.el.onclick = resolve; })]);
    }
  } finally {
    window.removeEventListener('keydown', saatTombol, true);
    await p.tutup();
    berjalan = false;
  }
  setelahTutup?.();
}

/* ---------- Kapan tutorial muncul sendiri ---------- */
const BOT = /bot|crawl|spider|slurp|lighthouse|preview|facebookexternalhit/i;

function cobaOtomatis(halaman) {
  const nama = halaman === 'home' ? 'umum' : halaman === 'organizer' && location.pathname === '/organizer' ? 'penyelenggara' : null;
  if (!nama || berjalan || sudahLihat(nama) || BOT.test(navigator.userAgent)) return;
  if (sesi.pengguna?.wajib_ganti_sandi || cari('.modal-backdrop.open')) return;
  mulaiTutorial(nama);
}

/** Dipanggil sekali dari app.js setelah halaman pertama selesai dimuat. */
export function pasangTutorial() {
  document.addEventListener('eventart:halaman', event => cobaOtomatis(event.detail));
  const alamat = new URL(location.href);
  if (alamat.searchParams.has('tutorial')) {
    const nama = alamat.searchParams.get('tutorial') || 'umum';
    alamat.searchParams.delete('tutorial');
    history.replaceState(history.state, '', alamat.pathname + alamat.search);
    if (nama === 'penyelenggara' && currentMode() !== 'penyelenggara') return toast('Masuk dengan akun penyelenggara dulu');
    if (!cari('.modal-backdrop.open')) return void mulaiTutorial(nama);
  }
  cobaOtomatis(cari('[data-view-panel]:not([hidden])')?.dataset.viewPanel);
}

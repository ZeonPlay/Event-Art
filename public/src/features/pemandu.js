/**
 * Mesin tutorial yang dipandu maskot, seperti tutorial awal game: layar digelapkan, hanya bagian yang dibahas
 * yang tetap terang, dan di langkah "tekan" hanya tombol yang ditunjuk yang bisa ditekan.
 * Tombol Auto menjalankannya sendiri: setelah kalimatnya sempat dibaca, maskot yang melanjutkan dan menekan tombolnya.
 * Isi tutorialnya di tutorial.js (situs utama) dan tutorial-admin.js (Area admin).
 */
import { createElement, escapeHtml, skalaLayar, tutupModalHalaman } from '../core/dom.js';
import { buatMaskot } from './maskot.js';
import { aturSuara, bukaSuara, bunyi, bunyiBicara, mulaiSuara, selesaiSuara, suaraNyala } from './suara.js';

export const cari = pemilih => document.querySelector(pemilih);
export const semua = pemilih => [...document.querySelectorAll(pemilih)];
export const terlihat = el => !!el?.isConnected && el.getClientRects().length > 0;
/** Elemen pertama yang sedang tampil. Menu kiri (laptop) dan menu bawah (HP) punya tombol yang sama. */
export const tampak = pemilih => semua(pemilih).find(terlihat) || null;
const jeda = ms => new Promise(selesai => setTimeout(selesai, ms));
const jepit = (nilai, min, maks) => Math.max(min, Math.min(maks, nilai));
const kurangGerak = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Bentuk satu langkah ----------
 * teks     dialog maskot                        emosi    lihat EMOSI di maskot.js (bawaan: tunjuk kalau ada sasaran)
 * sasaran  fungsi pencari elemen yang disorot; langkah dilewati kalau elemennya tidak ada
 * serta    fungsi; elemen lain yang ikut masuk ke sorotan, mis. hasil dari tombol yang ditunjuk
 * usai     ditunggu benar dulu (maksimal 8 detik) sebelum kalau dan sasaran diperiksa
 * tekan    pengguna harus menekan sasarannya    kalau    langkah hanya tampil kalau fungsi ini benar
 * sebelum  dijalankan dulu, mis. pindah halaman tunggu   batas menunggu sasaran (ms), untuk isi yang masih dimuat
 * aksi     maskot menggerakkan halaman sendiri; boleh mengembalikan fungsi untuk memulihkan keadaannya
 * pilihan  tombol di dialog: [label, fungsi setelah tutorial ditutup]
 */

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
const ATAS_BEBAS = 76;      // ruang di atas sasaran, untuk bilah yang menempel di atas layar
const LEBAR_SAMPING = 300;  // lebar terkecil dialog di samping sasaran

function buatPanggung() {
  const el = createElement('div', 'tur', `
    <div class="tur-lubang"><button class="tur-tekan" type="button" hidden></button></div>
    <section class="tur-dialog">
      <b class="tur-nama">EventArt</b>
      <button class="tur-auto" type="button" aria-pressed="false" title="Jalan sendiri tanpa ditekan"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="tur-auto-mulai" d="M8 5.5v13l10.5-6.5z"/><path class="tur-auto-jeda" d="M8 6v12M16 6v12"/></svg>Auto</button>
      <button class="tur-suara" type="button" aria-label="Suara" title="Suara"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path class="tur-suara-nyala" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="tur-suara-mati" d="M16 9.5l5 5m0-5l-5 5"/></svg></button>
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
  // Dialog yang muncul di tengah tutorial (mis. konfirmasi) ikut dikunci.
  const penjaga = new MutationObserver(daftar => daftar.forEach(({ addedNodes }) => addedNodes.forEach(n => {
    if (n.nodeType === 1 && n !== el && !n.inert) { n.inert = true; terkunci.push(n); }
  })));
  penjaga.observe(document.body, { childList: true });

  const lubang = el.querySelector('.tur-lubang'), tekan = el.querySelector('.tur-tekan');
  const dialog = el.querySelector('.tur-dialog'), tombol = el.querySelector('.tur-tombol');
  const [ketikan, sisa] = el.querySelectorAll('.tur-teks span');
  const maskot = buatMaskot(el);

  const tombolSuara = el.querySelector('.tur-suara');
  tombolSuara.setAttribute('aria-pressed', String(suaraNyala()));
  tombolSuara.addEventListener('click', event => {
    event.stopPropagation();   // bukan ketukan untuk lanjut
    aturSuara(!suaraNyala());
    tombolSuara.setAttribute('aria-pressed', String(suaraNyala()));
    bunyi('lanjut');
  });
  el.addEventListener('click', bukaSuara, true);
  el.addEventListener('click', event => event.stopPropagation());   // halaman tidak menganggapnya klik di luar menu, lalu menutup menunya
  mulaiSuara();
  dialog.before(maskot.el);

  let sasaran = null, emosi = 'tenang', bingkai = 0, lalu = performance.now(), ketik = 0, hilangSejak = 0;
  let sorot = null, tertata = '', dialogTampil = false, melihat = false, pasangan = null, pembungkus = [], batas = { atas: 4, bawah: 4 };
  const layar = () => ({ w: el.clientWidth, h: el.clientHeight });
  const awal = layar();
  maskot.ke(awal.w / 2, awal.h + 160, true);

  /** Kotak elemennya dalam px CSS, tanpa bagian yang tersembunyi di wadah yang bisa digulir. */
  function kotakElemen(elemen, pembungkus = []) {
    const z = skalaLayar();
    let { left, top, right, bottom } = elemen.getBoundingClientRect();
    for (const n of pembungkus) {
      const b = n.getBoundingClientRect();
      left = Math.max(left, b.left); top = Math.max(top, b.top); right = Math.min(right, b.right); bottom = Math.min(bottom, b.bottom);
    }
    return { kiri: left / z, atas: top / z, kanan: right / z, bawah: bottom / z };
  }
  /** Sasaran beserta pasangannya (`serta`), belum dipotong ke layar. */
  function kotakUtuh() {
    if (!terlihat(sasaran)) return null;
    const k = kotakElemen(sasaran, pembungkus);
    for (const n of pasangan?.() || []) {
      if (!terlihat(n)) continue;
      const p = kotakElemen(n);
      k.kiri = Math.min(k.kiri, p.kiri); k.atas = Math.min(k.atas, p.atas); k.kanan = Math.max(k.kanan, p.kanan); k.bawah = Math.max(k.bawah, p.bawah);
    }
    return k;
  }
  /** Kotak sorotan: seluruh sasarannya, dipotong hanya oleh tepi layar dan dialog yang terpaksa menutupinya. */
  function kotakSasaran(bebas = false) {
    const u = kotakUtuh();
    if (!u) return null;
    const { w, h } = layar();
    const kiri = Math.max(4, u.kiri - SISA), atas = Math.max(bebas ? 4 : batas.atas, u.atas - SISA);
    const kanan = Math.min(w - 4, u.kanan + SISA), bawah = Math.min(bebas ? h - 4 : h - batas.bawah, u.bawah + SISA);
    if (kanan - kiri < 8 || bawah - atas < 8) return null;
    const sudut = pasangan ? 10 : parseFloat(getComputedStyle(sasaran).borderTopLeftRadius) || 8;
    return { x: kiri, y: atas, w: kanan - kiri, h: bawah - atas, r: Math.min(sudut + SISA, (kanan - kiri) / 2, (bawah - atas) / 2) };
  }

  const irisan = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

  /** Susun dialog dan maskot supaya tidak menutupi sorotan, di ukuran layar mana pun. */
  function tata() {
    if (melihat) return void maskot.emosi(emosi);   // hasil tekanannya jangan ditutupi maskot yang terbang ke tengah
    const { w, h } = layar();
    let k = kotakSasaran(true);
    const ukuran = k ? jepit(Math.min(w * .42, h * .24), 96, 200) : jepit(Math.min(w * .6, h * .36), 130, 290);
    el.style.setProperty('--maskot', `${ukuran}px`);
    dialog.style.width = '';
    const dw = dialog.offsetWidth, dh = dialog.offsetHeight;
    const bawah = { x: (w - dw) / 2, y: h - dh - TEPI_LAYAR, w: dw, h: dh };
    const atas = { ...bawah, y: TEPI_LAYAR + 16 };   // 16: label nama menonjol di atas dialog
    const menutup = d => k && irisan({ ...d, y: d.y - 20, h: d.h + 24 }, k) > 0;
    let letak = [bawah, atas].find(d => !menutup(d));
    batas = { atas: 4, bawah: 4 };
    if (!letak) {
      // Sasarannya tinggi: di laptop dialognya pindah ke samping, di HP sorotannya berhenti tepat sebelum dialog.
      const kanan = w - k.x - k.w, lebar = Math.min(dw, Math.max(k.x, kanan) - 2 * TEPI_LAYAR);
      if (lebar >= LEBAR_SAMPING) {
        dialog.style.width = `${lebar}px`;
        const tinggi = dialog.offsetHeight;
        letak = { x: kanan > k.x ? w - lebar - TEPI_LAYAR : TEPI_LAYAR, y: h - tinggi - TEPI_LAYAR, w: lebar, h: tinggi };
      } else {
        letak = irisan(atas, k) < irisan(bawah, k) ? atas : bawah;
        batas = letak === atas ? { atas: atas.y + dh + 8, bawah: 4 } : { atas: 4, bawah: h - bawah.y + 24 };
        k = kotakSasaran() || k;
      }
    }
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

  /** Gulir sampai seluruh sasaran terlihat dan tidak tertutup bilah atas maupun dialog. */
  function gulirKe(elemen) {
    const { w, h } = layar(), behavior = kurangGerak() ? 'instant' : 'smooth';
    if (elemen.closest('.modal-backdrop')) {
      const r = kotakElemen(elemen), p = kotakElemen(elemen, pembungkus);
      if (p.atas - r.atas > 1 || r.bawah - p.bawah > 1 || r.atas < 4 || r.bawah > h - 4) elemen.scrollIntoView({ block: 'center', inline: 'nearest', behavior });
      return;
    }
    if (elemen.closest('.left-rail, .mobile-bottom, .feed-tabs, .d-head, .ac-atas, #cForm')) return;   // selalu di layar
    const u = kotakUtuh();
    if (!u) return;
    const tinggi = u.bawah - u.atas, diBawah = h - dialog.offsetHeight - TEPI_LAYAR - 24 - SISA;
    const muat = tinggi <= diBawah - ATAS_BEBAS;
    const samping = Math.max(u.kiri, w - u.kanan) - 2 * TEPI_LAYAR - SISA >= LEBAR_SAMPING;
    const dasar = muat || !samping ? diBawah : h - 16;
    if ((u.atas >= ATAS_BEBAS || scrollY < 1) && u.bawah <= dasar) return;
    const teratas = [elemen, ...(pasangan?.() || [])].filter(terlihat).reduce((a, b) => b.getBoundingClientRect().top < a.getBoundingClientRect().top ? b : a);
    teratas.style.scrollMarginTop = `${ATAS_BEBAS + Math.max(0, (dasar - ATAS_BEBAS - tinggi) / 2)}px`;
    teratas.scrollIntoView({ block: 'start', inline: 'nearest', behavior });
    teratas.style.scrollMarginTop = '';
  }

  /** Tiap frame: sorotan mengejar elemennya, jadi tetap pas selagi halaman digulir. */
  function langkah(sekarang) {
    const dt = Math.min(.05, (sekarang - lalu) / 1000);
    lalu = sekarang;
    const k = kotakSasaran();
    lubang.classList.toggle('is-kosong', !k);
    if (k || !sasaran) hilangSejak = 0; else hilangSejak ||= sekarang;
    const { w, h } = layar();
    const sekejap = hilangSejak && sekarang - hilangSejak < 250 && sorot;   // elemennya sedang digambar ulang: sorotannya ditahan
    const tujuan = k || (sekejap ? { ...sorot } : sorot ? { x: sorot.x + sorot.w / 2, y: sorot.y + sorot.h / 2, w: 0, h: 0, r: 0 } : { x: w / 2, y: h / 2, w: 0, h: 0, r: 0 });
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
    const jejak = [w, h, dialog.offsetHeight, dialogTampil, ...(k ? [k.x, k.y, k.w, k.h] : []), ...Object.values(kotakUtuh() || {})].map(n => Math.round(n / 3)).join();
    if (jejak !== tertata && !sekejap) { tertata = jejak; tata(); }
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
      if (n < teks.length) ketik = setInterval(() => { n += 1; tampilkan(); if (n % 3 === 1 && /[\p{L}\d]/u.test(teks[n - 1])) bunyiBicara(emosi); if (n >= teks.length) clearInterval(ketik); }, 24);
    },
    dialog(tampil) { dialogTampil = tampil; dialog.classList.toggle('is-tampil', tampil); dialog.inert = !tampil; },
    progres(ke, jumlah) { el.querySelector('.tur-progres i').style.transform = `scaleX(${ke / jumlah})`; },
    /** Elemen yang sama, digambar ulang oleh halaman: sorotannya pindah tanpa bunyi dan tanpa menggulir. */
    ganti(elemen) {
      sasaran = elemen;
      pembungkus = [];
      for (let n = elemen.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).overflow !== 'visible') pembungkus.push(n);
    },
    /** Sudah ditekan: denyutnya berhenti dan tidak bisa ditekan lagi, garisnya tetap. */
    redam() { tekan.hidden = true; lubang.classList.remove('is-tekan'); },
    sorot(elemen, bisaTekan = false, serta = null) {
      if (elemen && elemen !== sasaran) bunyi('sorot');
      sasaran = elemen;
      pasangan = serta;
      pembungkus = [];
      for (let n = elemen?.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).overflow !== 'visible') pembungkus.push(n);
      hilangSejak = 0;
      tekan.hidden = !bisaTekan;
      lubang.classList.toggle('is-tekan', bisaTekan);
      lubang.classList.toggle('is-sorot', !!elemen);
      tertata = '';
      if (elemen) gulirKe(elemen);
    },
    /** Ganti emosi dan susun ulang di frame berikutnya. */
    rasa(baru, bersuara = true) { emosi = baru; tertata = ''; if (bersuara) bunyi(baru); },
    /** Sorotannya ikut tertekan selama tombolnya ditahan. */
    pencet(ya) { lubang.classList.toggle('is-pencet', ya); },
    /** Terangkan layar sebentar untuk memperlihatkan hasil tekanan. */
    terang(ya) { melihat = ya; tertata = ''; lubang.classList.toggle('is-terang', ya); },
    riak(elemen) {
      const z = skalaLayar(), r = elemen.getBoundingClientRect(), titik = createElement('i', 'tur-riak');
      titik.style.left = `${(r.left + r.width / 2) / z}px`;
      titik.style.top = `${(r.top + r.height / 2) / z}px`;
      titik.addEventListener('animationend', () => titik.remove());
      el.append(titik);
    },
    pesta() {
      bunyi('pesta');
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
      selesaiSuara();
      penjaga.disconnect();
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
/** Jeda di sekitar satu tekanan (ms), supaya kelihatan apa yang ditekan dan apa yang terjadi setelahnya. */
const AYUN = 340;      // maskot menarik tangannya sebelum menekan
const TAHAN = 260;     // sorotannya mengecil saat ditekan maskot, halamannya belum berubah
const LIHAT = 950;     // paling sebentar memperlihatkan hasilnya sebelum maskot bicara lagi

/** Tanda pengenal elemen, supaya tetap dikenali setelah halaman menggambarnya ulang (mis. tombol suka komentar). */
const kelasTetap = el => [...el.classList].find(k => k !== 'on' && k !== 'active' && !k.startsWith('is-')) || '';   // tanpa kelas keadaan
const tandaElemen = el => {
  const induk = el.parentElement?.closest('[data-cid], [data-post-id], [data-reg], [data-type], [data-ti]');
  return JSON.stringify([el.tagName, kelasTetap(el), { ...el.dataset }, induk && { ...induk.dataset }]);
};
const kembaran = (el, tanda) => semua(el.tagName).find(n => terlihat(n) && tandaElemen(n) === tanda);
/** Tampil dan tidak tertutup jendela yang baru terbuka di atasnya. */
const tidakTertutup = el => terlihat(el) && (semua('.modal-backdrop').filter(terlihat).at(-1)?.contains(el) ?? true);
/** Sisa waktu (ms) animasi milik elemennya sendiri; yang berulang terus tidak dihitung. */
const sisaAnimasi = el => Math.max(0, ...el.getAnimations({ subtree: true })
  .map(a => a.playState === 'running' ? a.effect.getComputedTiming().endTime - a.currentTime : 0).filter(Number.isFinite));

/** Setelah `el` ditekan: layar diterangkan dan sorotannya tetap di situ sampai animasinya selesai. Dilepas kalau elemennya sudah tidak ada. */
async function lihatHasil(p, el, tanda, lanjut) {
  const mulai = performance.now(), lewat = () => performance.now() - mulai;
  let batas = LIHAT, lepas = false;
  while (lewat() < batas && lanjut()) {
    await jeda(40);
    if (lepas) continue;
    const kini = tidakTertutup(el) ? el : !el.isConnected && kembaran(el, tanda);
    if (!kini || !tidakTertutup(kini)) { lepas = true; p.sorot(null); batas = Math.max(batas, lewat() + 700); continue; }
    if (kini !== el) p.ganti(el = kini);
    const sisa = sisaAnimasi(el);
    if (sisa) batas = Math.min(2000, Math.max(batas, lewat() + sisa + 350));
  }
}

let berjalan = false;

/** Mode Auto: jeda (ms) setelah kalimatnya selesai ditulis, supaya sempat dibaca. Maskot yang sudah selesai mengisi contoh cukup sebentar. */
const jedaBaca = l => l.aksi ? 1400 : (l.tekan ? 900 : 1200) + l.teks.length * (kurangGerak() ? 45 : 20);

const OMELAN = [
  ['kaget', 'Eh, bukan yang itu! Tekan yang aku tunjuk, ya.'],
  ['bingung', 'Hmm, yang menyala itu, lho. Coba tekan yang terang.'],
  ['marah', 'Hei! Yang ini! Tekan yang ini!']
];

/**
 * Jalankan tutorial. `susun` mengembalikan daftar langkahnya; `nama` dipakai untuk mencatat bahwa
 * tutorialnya sudah dilihat; `ulang` memberi tahu di mana tutorial ini bisa dibuka lagi.
 * `siapkan` mengisi halaman dengan data latihan dan `bereskan` mengembalikan data asli; keduanya
 * dijalankan di balik layar gelap.
 */
export async function jalankanTutorial(nama, susun, { siapkan, bereskan, ulang = 'buka Pengaturan lalu Ulangi tutorial' } = {}) {
  if (berjalan) return;
  berjalan = true;
  tutupModalHalaman();
  // Penutupan modal membuang entri riwayatnya sesudah ini; tunggu dulu sebelum pindah halaman.
  await jeda(60);
  const p = buatPanggung();
  let berhenti = false, jawab = null, setelahTutup = null, auto = false;

  const tombolAuto = p.el.querySelector('.tur-auto');
  tombolAuto.addEventListener('click', event => {
    event.stopPropagation();   // bukan ketukan untuk lanjut
    auto = !auto;
    tombolAuto.setAttribute('aria-pressed', String(auto));
    bunyi('lanjut');
  });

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
    let elemen = sasaran, salah = 0, redaOmelan, masih = true, pulihkan, olehMaskot = false, segar = null, diamSejak = performance.now(), siapSejak = 0;

    p.tombol.innerHTML = l.tekan ? '' : (l.pilihan || [['Lanjut']])
      .map(([label], i, daftar) => `<button type="button" class="${i === daftar.length - 1 ? 'is-utama' : ''}" data-pilih="${i}">${escapeHtml(label)}</button>`).join('');
    p.tulis(l.teks);
    p.dialog(true);
    p.rasa(rasa, !l.pesta);   // pesta punya bunyinya sendiri
    p.sorot(elemen, !!l.tekan, l.serta);
    if (l.pesta) p.pesta();
    if (l.tekan) p.tekan.setAttribute('aria-label', `Tekan ${(elemen.getAttribute('aria-label') || elemen.textContent).trim().replace(/\s+/g, ' ').slice(0, 60)}`);
    (l.tekan ? p.tekan : p.tombol.lastElementChild).focus({ preventScroll: true });

    const selesai = new Promise(resolve => { jawab = resolve; });
    // Selama maskot mengisi contoh, tombolnya "Percepat": sisanya langsung terisi, tapi langkahnya belum berganti.
    let sibuk = !!l.aksi, ngebut = false, percepat;
    const dipercepat = new Promise(resolve => { percepat = () => { ngebut = true; resolve(); }; });
    const santai = () => masih && !ngebut;
    const tombolLanjut = p.tombol.lastElementChild;
    if (sibuk) tombolLanjut.textContent = 'Percepat';
    tombolLanjut?.classList.toggle('is-utama', !sibuk);
    const bantu = {
      /** Menunggu, kecuali pengguna menekan Percepat atau langkahnya sudah berganti. */
      jeda: ms => Promise.race([jeda(kurangGerak() ? ms / 2 : ms), selesai, dipercepat]),
      /** Menunggu elemen yang baru muncul setelah halaman selesai memproses. */
      async tunggu(pemilih) { for (let i = 0; i < 60 && !berhenti && !cari(pemilih); i++) await jeda(50); },
      /** Isi formulir pelan-pelan seperti diketik, sorotannya mengikuti. */
      async isi(pemilih, nilai) {
        const el = cari(pemilih);
        if (!el || berhenti) return;
        segar = () => cari(pemilih)?.closest('.field') || cari(pemilih);
        if (santai()) { elemen = el.closest('.field') || el; p.sorot(elemen); await bantu.jeda(900); }
        const beri = isi => { if (el.type === 'checkbox') el.checked = isi; else el.value = isi; el.dispatchEvent(new Event('input', { bubbles: true })); };
        if (el.matches('textarea, input:not([type]), input[type="text"], input[type="number"]')) {
          for (let n = 1; n < nilai.length && santai() && !kurangGerak(); n++) { beri(nilai.slice(0, n)); if (n % 2) bunyi('ketik'); await bantu.jeda(55); }
        }
        beri(nilai);
        el.dispatchEvent(new Event('change', { bubbles: true }));
        await bantu.jeda(1000);   // sempat dibaca dulu
      },
      /** Tekan tombol yang dibutuhkan isian berikutnya. Tetap ditekan walau pengguna sudah lanjut, supaya formulirnya lengkap. */
      async klik(pemilih) {
        if (!cari(pemilih) || berhenti) return;
        segar = null;
        if (santai()) { elemen = cari(pemilih); p.sorot(elemen); await bantu.jeda(1100); }
        if (santai() && !berhenti) { p.rasa('tekan', false); await bantu.jeda(AYUN); }
        if (santai() && !berhenti) { p.pencet(true); bunyi('tekan'); await bantu.jeda(TAHAN); }
        p.pencet(false);
        const tombol = cari(pemilih), tanda = tombol && tandaElemen(tombol);
        if (!berhenti) tombol?.click();
        if (!santai() || berhenti || !tombol) return;
        p.rasa(rasa, false);
        p.terang(true);
        await lihatHasil(p, tombol, tanda, () => santai() && !berhenti);
        p.terang(false);
      },
      /** Pasang berkas contoh ke kolom unggah. */
      async berkas(pemilih, file) {
        const el = cari(pemilih);
        if (!el || berhenti) return;
        if (santai()) { elemen = el.closest('.field, .upload-box, .pc') || el; p.sorot(elemen); await bantu.jeda(1000); }
        const isi = new DataTransfer();
        isi.items.add(file);
        el.files = isi.files;
        for (const jenis of ['input', 'change']) el.dispatchEvent(new Event(jenis, { bubbles: true }));
        bunyi('tekan');
        await bantu.jeda(1200);
      },
      async ketuk(el) { if (!masih || berhenti || !terlihat(el)) return; p.riak(el); bunyi('tekan'); await bantu.jeda(TAHAN); if (masih && !berhenti) el.click(); }
    };
    const jalankanAksi = async () => {
      while (p.mengetik() && masih) await jeda(80);   // kalimatnya dibaca dulu, baru contohnya
      try { pulihkan = await l.aksi(bantu); } finally {
        sibuk = false;
        diamSejak = performance.now();
        if (masih) { tombolLanjut.textContent = 'Lanjut'; tombolLanjut.classList.add('is-utama'); if (l.serta) p.sorot(elemen, false, l.serta); }
      }
    };
    const aksi = l.aksi && jalankanAksi();

    p.el.onclick = event => {
      diamSejak = performance.now();
      const pilih = event.target.closest('[data-pilih]');
      if (event.target.closest('.tur-tekan')) { bunyi('tekan'); return jawab('tekan'); }
      if (p.mengetik() && !l.pilihan) return p.selesaikanKetikan();   // ketukan pertama: tampilkan seluruh teks
      if (sibuk) { if (pilih) { bunyi('lanjut'); percepat(); } return; }
      if (pilih) { setelahTutup = l.pilihan?.[pilih.dataset.pilih]?.[1] || null; bunyi('lanjut'); return jawab('lanjut'); }
      if (l.pilihan) return;
      if (!l.tekan) { bunyi('lanjut'); return jawab('lanjut'); }
      if (auto) return;   // maskot yang akan menekannya
      const [marah, teks] = OMELAN[Math.min(salah++, OMELAN.length - 1)];
      p.rasa(marah);
      p.tulis(teks);
      clearTimeout(redaOmelan);
      redaOmelan = setTimeout(() => { p.rasa(rasa, false); p.tulis(l.teks, true); }, 2400);
    };

    const pantau = setInterval(() => {
      if (l.sasaran && !terlihat(elemen)) {   // digambar ulang, atau layar diputar (menu kiri <-> menu bawah)
        const baru = sibuk ? segar?.() : l.sasaran();   // selagi mengisi, sorotannya tidak kembali ke awal langkah
        if (baru && terlihat(baru)) { elemen = baru; if (sibuk) p.ganti(baru); else p.sorot(baru, !!l.tekan, l.serta); }
      }
      if (l.sasaran && p.hilang()) jawab('hilang');   // mis. jendelanya ditutup dengan tombol Kembali
      // Auto berhenti di langkah yang punya pilihan, dan menunggu selama tabnya tidak dilihat.
      if (!auto || document.hidden || sibuk || l.pilihan || p.mengetik()) siapSejak = 0;
      else if (performance.now() - (siapSejak ||= performance.now()) > jedaBaca(l)) {
        if (l.tekan) { olehMaskot = true; return jawab('tekan'); }
        bunyi('lanjut');
        return jawab('lanjut');
      }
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
      p.redam();
      if (olehMaskot) {   // maskot mengayun dan menekan; kalau pengguna yang menekan, langsung jalan
        p.rasa('tekan', false);
        await jeda(AYUN);
        bunyi('tekan');
        p.pencet(true);
        await jeda(TAHAN);
        p.pencet(false);
      }
      if (berhenti) return;   // dilewati selagi tombolnya ditahan
      if (!elemen.isConnected) elemen = l.sasaran?.() || elemen;
      const tanda = tandaElemen(elemen);
      p.dialog(false);
      p.terang(true);
      p.rasa('senang', false);
      elemen.click();
      await lihatHasil(p, elemen, tanda, () => !berhenti);
      p.sorot(null);
      p.terang(false);
    }
  }

  try {
    await siapkan?.();
    const langkah = susun();
    for (let i = 0; i < langkah.length && !berhenti; i++) {
      const l = langkah[i];
      // Tombol sebelumnya mungkin masih diproses halaman (mengirim, memuat): syaratnya dicek setelah itu selesai.
      for (let t = 0; l.usai && !l.usai() && t < 8000 && !berhenti; t += 60) await jeda(60);
      if (berhenti) break;
      if (l.kalau && !l.kalau()) continue;
      p.progres(i + 1, langkah.length);
      l.sebelum?.();
      await tampilkan(l);
    }
    tandaiLihat(nama);
    if (berhenti) {
      setelahTutup = null;
      tutupModalHalaman();
      p.sorot(null);
      p.tombol.innerHTML = '';
      p.el.querySelector('.tur-lewati').hidden = tombolAuto.hidden = true;
      p.dialog(true);
      p.rasa('sapa', false);
      bunyi('pamit');
      p.tulis(`Oke! Kalau butuh aku lagi, ${ulang}.`, true);
      await Promise.race([jeda(2800), new Promise(resolve => { p.el.onclick = resolve; })]);
    }
  } finally {
    if (bereskan) {
      tutupModalHalaman();
      // Dialog yang masih menunggu jawaban dibatalkan, supaya tidak tertinggal di layar.
      semua('body > .modal-backdrop [data-cancel], body > .modal-backdrop [data-no]').forEach(n => n.click());
      p.dialog(false);
      p.sorot(null);
      await jeda(60);
      // Internet lambat: jangan menahan pengguna, sisanya dimuat dengan kerangka seperti biasa.
      await Promise.race([bereskan(), jeda(1500)]).catch(() => {});
    }
    window.removeEventListener('keydown', saatTombol, true);
    await p.tutup();
    berjalan = false;
  }
  setelahTutup?.();
}

/* ---------- Langkah yang dipakai di beberapa tutorial ---------- */
const dialogAlasan = () => cari('#reasonText');
/** Dua langkah setelah tombol yang meminta alasan: alasannya diisikan maskot, lalu pengguna menekan konfirmasinya. */
export const isiAlasan = (alasan, teks, tombol) => [
  {
    kalau: dialogAlasan, sasaran: () => dialogAlasan()?.closest('.modal'), emosi: 'ide', teks,
    async aksi(bantu) { await bantu.jeda(500); await bantu.isi('#reasonText', alasan); }
  },
  { kalau: () => dialogAlasan()?.value, sasaran: () => dialogAlasan()?.closest('form').querySelector('[type="submit"]'), tekan: true, teks: tombol }
];

/* ---------- Kapan tutorial muncul sendiri ---------- */
const BOT = /bot|crawl|spider|slurp|lighthouse|preview|facebookexternalhit/i;

/** Boleh muncul tanpa diminta: belum pernah dilihat, dan tidak ada yang sedang terbuka. */
export const bolehOtomatis = nama => !berjalan && !sudahLihat(nama) && !BOT.test(navigator.userAgent) && !cari('.modal-backdrop.open');

/** Nilai ?tutorial di alamat ('' kalau tanpa nilai), atau null. Dibuang dari alamat supaya tidak terulang saat dimuat ulang. */
export function permintaanTutorial() {
  const alamat = new URL(location.href), nilai = alamat.searchParams.get('tutorial');
  if (nilai === null) return null;
  alamat.searchParams.delete('tutorial');
  history.replaceState(history.state, '', alamat.pathname + alamat.search);
  return nilai;
}

/**
 * Efek suara tutorial dan pemutar musik latarnya (musik.js). Semuanya dibuat langsung oleh browser,
 * jadi tidak ada berkas suara yang diunduh.
 *
 * Browser baru mengizinkan suara setelah layar disentuh atau tombol ditekan. Kalau tutorial muncul sendiri,
 * kalimat pertamanya bisu dan suaranya mulai dari ketukan pertama.
 */
import { desir, lonceng, nada } from './suara-bahan.js';
import { buatLagu } from './musik.js';

const KUNCI = 'eventart-tutorial-suara';
let nyala = true;
try { nyala = localStorage.getItem(KUNCI) !== '0'; } catch { /* abaikan */ }

let ctx = null, utama = null, dipakai = false;
let lagu = null, musik = null;   // rekaman lagunya (Promise), dan yang sedang diputar { sumber, volume }

/* ---------- Bunyi ---------- */
const DO = 523.25, RE = 587.33, MI = 659.25, SOL = 783.99, LA = 880, DO2 = 1046.5, MI2 = 1318.5, SOL2 = 1568;

/** Diekspor untuk diuji. Yang namanya sama dengan EMOSI di maskot.js berbunyi saat emosinya berganti. */
export const BUNYI = {
  // Emosi maskot
  sapa(k) { [SOL, DO2, MI2].forEach((hz, i) => lonceng(k, hz, .4, .16, i * .1)); },
  senang(k) { nada(k, MI, MI * 1.02, .13, .2, { bentuk: 'triangle' }); nada(k, LA, LA * 1.03, .2, .2, { bentuk: 'triangle', tunda: .1 }); },
  kaget(k) { nada(k, 420, 1250, .16, .24, { bentuk: 'triangle' }); desir(k, 2600, 4200, .05, .16, { masuk: .003 }); lonceng(k, SOL2, .28, .12, .13); },
  marah(k) { for (const tunda of [0, .13]) { nada(k, 250, 165, .13, .13, { bentuk: 'sawtooth', tunda }); nada(k, 500, 330, .12, .13, { bentuk: 'triangle', tunda }); } desir(k, 900, 300, .22, .12, { tunda: .26 }); },
  bingung(k) { nada(k, 440, 400, .14, .18, { bentuk: 'triangle' }); nada(k, 480, 760, .22, .18, { bentuk: 'triangle', tunda: .16 }); },
  mikir(k) { [0, .2, .4].forEach((tunda, i) => nada(k, 520 + i * 60, 470 + i * 60, .08, .15, { tunda })); },
  ide(k) { lonceng(k, DO2, .25, .16); lonceng(k, SOL2, .5, .18, .09); },
  sayang(k) { [DO, MI, SOL, DO2].forEach((hz, i) => nada(k, hz, hz * 1.01, .28, .15, { tunda: i * .07, masuk: .02 })); },
  semangat(k) { [DO, MI, SOL].forEach((hz, i) => nada(k, hz, hz * 1.01, .09, .18, { bentuk: 'triangle', tunda: i * .07 })); nada(k, DO2, DO2 * 1.01, .26, .2, { bentuk: 'triangle', tunda: .21 }); },
  ngantuk(k) { nada(k, 420, 260, .55, .14, { masuk: .12 }); nada(k, 380, 235, .6, .11, { tunda: .6, masuk: .14 }); },

  // Panggung
  sorot(k) { desir(k, 500, 2600, .2, .28, { q: 1.4 }); },
  tekan(k) { desir(k, 2200, 1800, .04, .6, { q: 2, masuk: .002 }); nada(k, 620, 1080, .11, .5, { masuk: .003 }); },
  lanjut(k) { desir(k, 1500, 1200, .035, .5, { q: 1.5, masuk: .002 }); nada(k, 760, 520, .06, .34, { masuk: .003 }); },
  ketik(k) { desir(k, 3200 + Math.random() * 900, 3000, .025, .75, { q: 5, masuk: .002 }); },
  pesta(k) {
    [DO, MI, SOL].forEach((hz, i) => nada(k, hz, hz * 1.005, .12, .16, { bentuk: 'triangle', tunda: i * .1 }));
    [DO, MI, SOL, DO2].forEach(hz => nada(k, hz, hz * 1.003, .75, .1, { bentuk: 'triangle', tunda: .32, masuk: .012 }));
    [SOL2, MI2, DO2 * 2, SOL2].forEach((hz, i) => lonceng(k, hz, .4, .08, .42 + i * .09));
    desir(k, 1500, 6500, .4, .08, { tunda: .28 });
  },
  pamit(k) { nada(k, SOL, SOL, .14, .16, { bentuk: 'triangle' }); nada(k, DO, DO, .26, .16, { bentuk: 'triangle', tunda: .13 }); }
};

/** Suara bicara maskot: satu bunyi pendek per beberapa huruf, tingginya mengikuti emosi. */
const TINGGI = { marah: 330, kaget: 660, semangat: 600, senang: 580, sayang: 560, sapa: 560, ide: 570, mikir: 430, bingung: 450, ngantuk: 320 };
export const bicara = (k, emosi) => {
  const hz = (TINGGI[emosi] || 510) * (1 + (Math.random() - .5) * .22);
  nada(k, hz, hz * 1.12, .055, .2, { bentuk: 'triangle', masuk: .004 });
};

/** Penguat akhir: suaranya dikeraskan, lalu puncaknya dilengkungkan supaya yang bertumpuk tidak pecah. */
const PENGUAT = 2.6, BATAS = .92;
const LENGKUNG = Float32Array.from({ length: 2049 }, (_, i) => {
  const x = (i / 1024 - 1) * 4, a = Math.abs(x);   // sampai .5 apa adanya, di atasnya mendekati BATAS
  return Math.sign(x) * (a < .5 ? a : .5 + (BATAS - .5) * Math.tanh((a - .5) / (BATAS - .5)));
});
export function buatKeluaran(ctx) {
  const volume = ctx.createGain(), batas = ctx.createWaveShaper();
  volume.gain.value = PENGUAT / 4;   // lengkungnya menerima masukan sampai 4
  batas.curve = LENGKUNG;
  volume.connect(batas).connect(ctx.destination);
  return volume;
}

/* ---------- Pemakaian ---------- */

/** Panggil dari sentuhan atau tombol: baru di situ browser mengizinkan suara. */
export function bukaSuara() {
  if (!nyala || !dipakai) return;
  const Konteks = window.AudioContext || window.webkitAudioContext;
  if (!Konteks) return;
  try {
    if (!ctx) { ctx = new Konteks(); utama = buatKeluaran(ctx); }
    if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => { /* tetap bisu */ });
    mulaiMusik();
  } catch { ctx = null; }   // tanpa suara pun tutorialnya tetap jalan
}

const VOLUME_MUSIK = .65;

/** Musik latar, berulang sampai tutorial selesai. Masuk pelan-pelan supaya tidak mengagetkan. */
async function mulaiMusik() {
  if (musik) return;
  const ini = musik = {};
  try {
    const isi = await (lagu ||= buatLagu());
    if (musik !== ini) return;   // tutorialnya keburu selesai
    ini.sumber = ctx.createBufferSource();
    ini.volume = ctx.createGain();
    ini.sumber.buffer = isi;
    ini.sumber.loop = true;
    ini.volume.gain.setValueAtTime(.001, ctx.currentTime);
    ini.volume.gain.exponentialRampToValueAtTime(VOLUME_MUSIK, ctx.currentTime + 2);
    ini.sumber.connect(ini.volume).connect(utama);
    ini.sumber.start();
  } catch { lagu = null; }   // tanpa musik pun tutorialnya tetap jalan
}
function hentikanMusik() {
  const { sumber, volume } = musik || {};
  musik = null;
  if (!sumber) return;
  volume.gain.cancelScheduledValues(ctx.currentTime);
  volume.gain.setTargetAtTime(.0001, ctx.currentTime, .25);
  sumber.stop(ctx.currentTime + 1.1);
  sumber.onended = () => volume.disconnect();
}
// Pindah tab atau mengunci HP: musiknya ikut berhenti, lalu lanjut saat kembali.
document.addEventListener('visibilitychange', () => {
  if (!ctx || !dipakai || !nyala) return;
  if (document.hidden) ctx.suspend(); else ctx.resume().catch(() => { /* lanjut di ketukan berikutnya */ });
});

function mainkan(buat) {
  if (!nyala || !dipakai || !ctx || document.hidden) return;
  try { buat({ ctx, keluar: utama, t: ctx.currentTime + .005 }); } catch { /* suara hanya pelengkap */ }
}
export const bunyi = nama => { if (BUNYI[nama]) mainkan(BUNYI[nama]); };
export const bunyiBicara = emosi => mainkan(k => bicara(k, emosi));

export const suaraNyala = () => nyala;
export function aturSuara(baru) {
  nyala = baru;
  try { localStorage.setItem(KUNCI, baru ? '1' : '0'); } catch { /* abaikan */ }
  if (baru) bukaSuara(); else ctx?.suspend();
}

/** Dipanggil saat tutorial mulai dan selesai. Di luar tutorial suaranya diistirahatkan. */
export function mulaiSuara() {
  dipakai = true;
  if (navigator.userActivation?.hasBeenActive) bukaSuara();
}
export function selesaiSuara() {
  setTimeout(() => { if (!dipakai) ctx?.suspend(); }, 1200);   // ekor bunyi terakhir dihabiskan dulu
  dipakai = false;
  hentikanMusik();
}

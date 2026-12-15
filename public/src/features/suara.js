/**
 * Efek suara tutorial, dibuat langsung oleh browser (Web Audio), jadi tidak ada berkas suara yang diunduh.
 * Resep klik, lonceng FM, dan desir diadaptasi dari ui-sound-design-skill oleh dannyjpwilliams (lisensi MIT).
 *
 * Browser baru mengizinkan suara setelah layar disentuh atau tombol ditekan. Kalau tutorial muncul sendiri,
 * kalimat pertamanya bisu dan suaranya mulai dari ketukan pertama.
 */
const KUNCI = 'eventart-tutorial-suara';
let nyala = true;
try { nyala = localStorage.getItem(KUNCI) !== '0'; } catch { /* abaikan */ }

let ctx = null, utama = null, dipakai = false;

/* ---------- Bahan ----------
 * Semua memakai `k` = { ctx, keluar, t }: konteks, tujuan, dan waktu mulainya.
 * Volume turun ke .001 (bukan 0) karena ramp eksponensial tidak bisa ke nol.
 */
function selubung({ ctx, keluar }, t, lama, volume, masuk = .006) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(.001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + masuk);
  g.gain.exponentialRampToValueAtTime(.001, t + lama);
  g.connect(keluar);
  return g;
}
/** Nada yang meluncur dari `dari` ke `ke` Hz. */
function nada(k, dari, ke, lama, volume, { tunda = 0, bentuk = 'sine', masuk } = {}) {
  const t = k.t + tunda, o = k.ctx.createOscillator(), g = selubung(k, t, lama, volume, masuk);
  o.type = bentuk;
  o.frequency.setValueAtTime(dari, t);
  o.frequency.exponentialRampToValueAtTime(ke, t + lama * .8);
  o.connect(g);
  o.start(t);
  o.stop(t + lama + .02);
  o.onended = () => g.disconnect();
}
/** Lonceng: satu nada menggetarkan nada lain (FM). */
function lonceng(k, hz, lama, volume, tunda = 0) {
  const t = k.t + tunda, o = k.ctx.createOscillator(), m = k.ctx.createOscillator(), dalam = k.ctx.createGain(), g = selubung(k, t, lama, volume, .004);
  o.frequency.value = hz;
  m.frequency.value = hz * 2;
  dalam.gain.setValueAtTime(hz * .9, t);
  dalam.gain.exponentialRampToValueAtTime(.001, t + lama * .6);
  m.connect(dalam).connect(o.frequency);
  o.connect(g);
  for (const x of [o, m]) { x.start(t); x.stop(t + lama + .02); }
  o.onended = () => { g.disconnect(); dalam.disconnect(); };
}
/** Desir: derau yang saringannya menyapu dari `dari` ke `ke` Hz. Pendek sekali = bunyi klik. */
function desir(k, dari, ke, lama, volume, { tunda = 0, q = 1, masuk = lama * .3 } = {}) {
  const t = k.t + tunda, isi = k.ctx.createBuffer(1, Math.ceil(k.ctx.sampleRate * lama), k.ctx.sampleRate), d = isi.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = k.ctx.createBufferSource(), f = k.ctx.createBiquadFilter(), g = selubung(k, t, lama, volume, masuk);
  s.buffer = isi;
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(dari, t);
  f.frequency.exponentialRampToValueAtTime(ke, t + lama);
  s.connect(f).connect(g);
  s.start(t);
  s.onended = () => { f.disconnect(); g.disconnect(); };
}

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

/** Penguat akhir: volume seluruhnya, lalu peredam supaya bunyi yang bertumpuk tidak pecah. */
export function buatKeluaran(ctx) {
  const volume = ctx.createGain(), peredam = ctx.createDynamicsCompressor();
  volume.gain.value = .8;
  volume.connect(peredam).connect(ctx.destination);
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
    if (ctx.state !== 'running') ctx.resume().catch(() => { /* tetap bisu */ });
  } catch { ctx = null; }   // tanpa suara pun tutorialnya tetap jalan
}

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
}

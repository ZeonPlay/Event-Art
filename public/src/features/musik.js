/**
 * Musik latar tutorial: lagu santai delapan birama yang disusun dari not di bawah ini, bukan berkas audio.
 * Direkam sekali oleh browser ke memori (OfflineAudioContext), lalu diputar berulang, jadi ringan di HP.
 */
import { desir, nada } from './suara-bahan.js';

const KETUK = 60 / 104;            // panjang satu ketuk (104 ketuk per menit)
const BIRAMA = 4 * KETUK;
const LAJU = 32000;
const hz = not => 440 * 2 ** ((not - 69) / 12);   // nomor not MIDI, 60 = C4

/** Per birama: bas, akor, dan melodi (delapan not seperdelapan, 0 = diam). */
const BIRAMA_LAGU = [
  { bas: 48, akor: [60, 64, 67, 71], melodi: [76, 0, 79, 0, 0, 81, 79, 0] },   // C
  { bas: 45, akor: [60, 64, 67, 69], melodi: [76, 0, 72, 0, 0, 74, 76, 0] },   // Am
  { bas: 53, akor: [60, 64, 65, 69], melodi: [81, 0, 79, 0, 0, 76, 72, 0] },   // F
  { bas: 43, akor: [59, 62, 65, 67], melodi: [74, 0, 0, 0, 67, 69, 71, 0] },   // G
  { bas: 52, akor: [59, 62, 64, 67], melodi: [79, 0, 76, 0, 0, 74, 76, 0] },   // Em
  { bas: 45, akor: [60, 64, 67, 69], melodi: [72, 0, 76, 0, 0, 79, 81, 0] },   // Am
  { bas: 50, akor: [60, 62, 65, 69], melodi: [77, 0, 81, 0, 0, 79, 77, 0] },   // Dm
  { bas: 43, akor: [59, 62, 65, 67], melodi: [74, 0, 79, 0, 0, 0, 0, 0] }      // G
];
/** Waktu seperdelapan ke-n, sedikit berayun supaya tidak kaku. */
const perdelapan = n => (Math.floor(n / 2) + (n % 2 ? .57 : 0)) * KETUK;

function mainkanBirama(k, { bas, akor, melodi }) {
  for (const [n, lama, volume] of [[0, .6, .24], [3, .3, .16], [5, .35, .18]]) {
    nada(k, hz(bas), hz(bas), lama, volume, { tunda: perdelapan(n), bentuk: 'triangle', masuk: .012 });
  }
  akor.forEach(not => {
    nada(k, hz(not), hz(not), 1.5, .07, { masuk: .03 });
    for (const n of [2, 6]) nada(k, hz(not), hz(not), .28, .05, { tunda: perdelapan(n), bentuk: 'triangle', masuk: .01 });
  });
  melodi.forEach((not, n) => {
    if (!not) return;
    nada(k, hz(not), hz(not), .55, .17, { tunda: perdelapan(n), masuk: .006 });
    nada(k, hz(not + 12), hz(not + 12), .16, .035, { tunda: perdelapan(n), masuk: .004 });   // kilau di awal not, seperti marimba
  });
  for (const n of [0, 4]) nada(k, 150, 62, .16, .24, { tunda: perdelapan(n), masuk: .004 });
  for (const n of [2, 6]) desir(k, 1900, 1500, .07, .12, { tunda: perdelapan(n), q: 1.2, masuk: .003 });
  for (const n of [1, 3, 5, 7]) desir(k, 6500, 7500, .04, .06, { tunda: perdelapan(n), masuk: .006 });
}

/** Rekam lagunya. Mengembalikan AudioBuffer yang sambungannya mulus saat diulang. */
export async function buatLagu() {
  const Rekam = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const panjang = Math.round(BIRAMA * BIRAMA_LAGU.length * LAJU), ekor = 2 * LAJU;
  const ctx = new Rekam(1, panjang + ekor, LAJU);
  BIRAMA_LAGU.forEach((birama, i) => mainkanBirama({ ctx, keluar: ctx.destination, t: i * BIRAMA }, birama));
  const hasil = await ctx.startRendering(), semua = hasil.getChannelData(0);
  // Gema not terakhir ditumpuk ke awal lagu, jadi tidak terpotong di sambungannya.
  const lagu = ctx.createBuffer(1, panjang, LAJU), isi = lagu.getChannelData(0);
  isi.set(semua.subarray(0, panjang));
  for (let i = 0; i < ekor; i++) isi[i] += semua[panjang + i];
  return lagu;
}

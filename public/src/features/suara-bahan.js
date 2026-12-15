/**
 * Bahan pembuat suara (Web Audio) untuk efek suara dan musik latar tutorial.
 * Resep klik, lonceng FM, dan desir diadaptasi dari ui-sound-design-skill oleh dannyjpwilliams (lisensi MIT).
 *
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
export function nada(k, dari, ke, lama, volume, { tunda = 0, bentuk = 'sine', masuk } = {}) {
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
export function lonceng(k, hz, lama, volume, tunda = 0) {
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
export function desir(k, dari, ke, lama, volume, { tunda = 0, q = 1, masuk = lama * .3 } = {}) {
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

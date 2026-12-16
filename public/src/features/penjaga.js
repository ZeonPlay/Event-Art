/** Pintu Area admin untuk tamu dan akun yang bukan admin: maskotnya marah dan melarang masuk lewat dialog. */
import { skalaLayar, LOGO } from '../core/dom.js';
import { buatMaskot } from './maskot.js';

/** Jawaban saat maskotnya dicolek, berurutan. Yang terakhir dipakai terus. */
const COLEK = [
  ['kaget', 'Hei! Jangan colek-colek!'],
  ['marah', 'Malah dicolek lagi. Aku lagi jaga pintu, nih!'],
  ['marah', 'Mau dicolek sejuta kali juga pintunya tetap kukunci!'],
  ['sedih', 'Udah, dong. Capek marah-marah terus.'],
  ['marah', 'Tapi tetap nggak boleh masuk!']
];
const HURUF_MS = 24;   // sama dengan dialog tutorial
const kurangGerak = matchMedia('(prefers-reduced-motion: reduce)');
const pita = `<span>${'Khusus admin<i></i>'.repeat(14)}</span>`;

/**
 * Pasang di `root`. `pengguna` null berarti tamu; `masuk` membuka jendela masuk.
 * Mengembalikan fungsi untuk membersihkannya sebelum halamannya digambar ulang.
 */
export function pasangPenjaga(root, { pengguna, masuk }) {
  root.innerHTML = `<main class="jaga">
    <h1 class="visually-hidden">Area admin</h1>
    <a class="brand jaga-brand" href="../" aria-label="EventArt, halaman utama"><img class="logo" src="${LOGO}" alt="" width="30" height="30"><span class="brand-word" aria-hidden="true">vent<span>art</span></span></a>
    <div class="jaga-isi">
      <button class="jaga-maskot" type="button" aria-label="Colek maskot"><span class="jaga-pita" aria-hidden="true">${pita}${pita}</span></button>
      <section class="jaga-dialog" aria-label="Maskot EventArt">
        <b class="jaga-nama">EventArt</b>
        <p class="jaga-teks" aria-hidden="true"><span></span><span class="jaga-sisa"></span></p>
        <p class="visually-hidden" aria-live="polite"></p>
        <div class="jaga-tombol">${pengguna
          ? '<a class="is-utama" href="../">Iya, aku pergi</a>'
          : '<a href="../">Iya, aku pergi</a><button class="is-utama" type="button" data-jaga="masuk">Aku admin, kok</button>'}</div>
      </section>
    </div>
  </main>`;

  const panggung = root.querySelector('.jaga-maskot'), dialog = root.querySelector('.jaga-dialog');
  const [ketikan, sisa] = root.querySelectorAll('.jaga-teks span'), pembaca = root.querySelector('[aria-live]');
  const maskot = buatMaskot(panggung);
  let ketik = 0, colek = 0;

  const letakkan = () => {
    const { width, height } = panggung.getBoundingClientRect(), z = skalaLayar();
    maskot.ke(width / z / 2, height / z / 2, true);
  };
  const pengamat = new ResizeObserver(letakkan);
  pengamat.observe(panggung);

  function bicara(emosi, teks) {
    clearInterval(ketik);
    maskot.emosi(emosi);
    pembaca.textContent = teks;
    let n = kurangGerak.matches ? teks.length : 0;
    // Sisa teks tetap memakan tempat (tak terlihat), jadi ukuran dialog tidak berubah selagi diketik.
    const tampilkan = () => { ketikan.textContent = teks.slice(0, n); sisa.textContent = teks.slice(n); };
    tampilkan();
    if (n < teks.length) ketik = setInterval(() => { n += 1; tampilkan(); if (n >= teks.length) clearInterval(ketik); }, HURUF_MS);
  }

  panggung.addEventListener('click', () => {
    bicara(...COLEK[Math.min(colek, COLEK.length - 1)]);
    colek += 1;
  });
  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-jaga="masuk"]')) {
      bicara('mikir', 'Hmm, masa? Coba buktikan, masuk pakai akun adminmu.');
      return masuk();
    }
    // Ketuk dialognya untuk menampilkan seluruh kalimatnya.
    clearInterval(ketik);
    ketikan.textContent += sisa.textContent;
    sisa.textContent = '';
  });

  bicara('marah', pengguna
    ? `Heh, @${pengguna.username}! Namamu nggak ada di daftar admin. Dilarang masuk!`
    : 'Heh, berhenti! Ini ruang admin. Yang bukan admin dilarang masuk!');

  return () => {
    clearInterval(ketik);
    pengamat.disconnect();
    maskot.hapus();
  };
}

/**
 * Cari akun dari kolom cari di halaman Acara dan Obrolan. Kata kunci yang diawali @ mencari akun;
 * tanpa @ kolomnya mencari acara atau postingan, jadi keduanya tidak bercampur. Hasilnya muncul
 * sebagai daftar di bawah kolom cari dan membuka profil akun itu saat dipilih.
 */
import { api } from '../core/api.js';
import { escapeHtml, lencana, avatarHtml } from '../core/dom.js';
import { kerangka } from '../core/kerangka.js';

const hasilTersimpan = new Map();   // kata kunci -> daftar akun, dipakai ulang paling lama 1 menit
/** Lupakan hasil lama, mis. setelah memblokir akun atau mengubah profil. */
export const lupakanHasilAkun = () => hasilTersimpan.clear();

const angka = n => Number(n || 0).toLocaleString('id-ID');

function barisAkun(akun, i, awalanId) {
  const bio = akun.bio ? `<span class="ak-bio">${escapeHtml(akun.bio)}</span>` : '';
  return `<a class="ak-row" id="${awalanId}-${i}" role="option" href="/@${escapeHtml(akun.username)}">
    ${avatarHtml(akun)}
    <span class="ak-text">
      <strong><span class="ak-name">${escapeHtml(akun.nama)}</span>${lencana(akun.peran)}</strong>
      <span class="ak-meta">@${escapeHtml(akun.username)} · ${angka(akun.jumlah_pengikut)} pengikut</span>
      ${bio}
    </span>
  </a>`;
}

async function cari(kata) {
  if (hasilTersimpan.has(kata)) return hasilTersimpan.get(kata);
  const { akun } = await api(`/pengguna?q=${encodeURIComponent(kata)}`);
  hasilTersimpan.set(kata, akun);
  setTimeout(() => { if (hasilTersimpan.get(kata) === akun) hasilTersimpan.delete(kata); }, 60000);
  if (hasilTersimpan.size > 50) hasilTersimpan.delete(hasilTersimpan.keys().next().value);
  return akun;
}

/** True kalau isi kolom cari adalah pencarian akun (diawali @). */
export const modeAkun = teks => String(teks || '').trim().startsWith('@');

/** Pasang pencarian akun di satu kolom cari (`[data-cari-akun]`). */
function pasang(wadah) {
  const kolom = wadah.querySelector('input'), pop = wadah.querySelector('.ak-pop'), daftar = wadah.querySelector('.ak-list');
  let urutan = 0;   // hanya jawaban permintaan terakhir yang dipakai
  let jeda;

  const buka = nyala => {
    pop.hidden = !nyala || !modeAkun(kolom.value);
    kolom.setAttribute('aria-expanded', String(!pop.hidden));
  };
  /** `kata` kosong = baru mengetik "@"; `akun` null = sedang mencari. */
  const tampilkan = (kata, akun) => {
    pop.dataset.kata = kata;
    daftar.innerHTML = !kata ? '<p class="ak-info">Ketik username setelah @</p>'
      : akun === null ? kerangka('akun', 3)
      : akun.length ? akun.map((a, i) => barisAkun(a, i, daftar.id)).join('') : `<p class="ak-info">Tidak ada akun @${escapeHtml(kata)}</p>`;
    kolom.removeAttribute('aria-activedescendant');
  };
  const perbarui = () => {
    clearTimeout(jeda);
    const nomor = ++urutan;
    buka(true);
    if (!modeAkun(kolom.value)) return;
    const kata = kolom.value.trim().slice(1).trim().toLowerCase();
    if (!kata) return tampilkan('', []);
    if (hasilTersimpan.has(kata)) return tampilkan(kata, hasilTersimpan.get(kata));
    if (pop.dataset.kata !== kata) tampilkan(kata, null);
    jeda = setTimeout(async () => {
      const akun = await cari(kata).catch(() => []);
      if (nomor === urutan) tampilkan(kata, akun);
    }, 200);
  };
  /** Panah atas/bawah memilih hasil. */
  const geser = arah => {
    const baris = [...daftar.querySelectorAll('.ak-row')];
    if (!baris.length) return;
    const kini = baris.findIndex(b => b.classList.contains('active'));
    const baru = kini < 0 ? (arah > 0 ? 0 : baris.length - 1) : (kini + arah + baris.length) % baris.length;
    baris.forEach((b, i) => b.classList.toggle('active', i === baru));
    baris[baru].scrollIntoView({ block: 'nearest' });
    kolom.setAttribute('aria-activedescendant', baris[baru].id);
  };

  kolom.addEventListener('focus', perbarui);
  kolom.addEventListener('input', perbarui);
  kolom.addEventListener('blur', () => buka(false));
  kolom.addEventListener('keydown', event => {
    if (pop.hidden) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      geser(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      buka(false);
    } else if (event.key === 'Enter') {
      event.preventDefault();   // membuka akun yang dipilih, atau hasil teratas
      (daftar.querySelector('.ak-row.active') || daftar.querySelector('.ak-row'))?.click();
    }
  });
  wadah.addEventListener('submit', event => { event.preventDefault(); kolom.blur(); });   // hasilnya sudah tampil; tutup papan ketik HP
  // Klik di daftar tidak boleh membuat kolom kehilangan fokus sebelum tautan terbuka.
  pop.addEventListener('mousedown', event => event.preventDefault());
  pop.addEventListener('click', event => { if (event.target.closest('.ak-row')) kolom.blur(); });
}

export const initialiseCariAkun = () => document.querySelectorAll('[data-cari-akun]').forEach(pasang);

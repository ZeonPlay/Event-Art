/**
 * Cari akun dari kolom cari. Kata kunci yang diawali @ mencari akun; tanpa @ kolom
 * yang sama mencari acara dan postingan (lihat search.js), jadi keduanya tidak bercampur.
 * Di PC hasil akun muncul sebagai daftar di bawah kolom cari di kolom kanan; di HP
 * muncul di atas daftar acara pada halaman Jelajahi. Tiap hasil menampilkan ringkasan
 * profil dan membuka profil akun itu saat dipilih.
 */
import { api } from '../core/api.js';
import { escapeHtml, lencana, avatarHtml } from '../core/dom.js';
import { kerangka } from '../core/kerangka.js';

const hasilTersimpan = new Map();   // kata kunci -> daftar akun, dipakai ulang paling lama 1 menit
/** Lupakan hasil lama, mis. setelah memblokir akun atau mengubah profil. */
export const lupakanHasilAkun = () => hasilTersimpan.clear();

let urutan = 0;                      // hanya jawaban permintaan terakhir yang dipakai
let jeda;

const angka = n => Number(n || 0).toLocaleString('id-ID');

function barisAkun(akun, i, awalanId) {
  const bio = akun.bio ? `<span class="ak-bio">${escapeHtml(akun.bio)}</span>` : '';
  return `<a class="ak-row" id="${awalanId}-${i}" role="option" href="#/u/${escapeHtml(akun.username)}">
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

/**
 * Isi semua wadah hasil (`[data-akun-hasil]`). `kata` kosong + aktif = baru mengetik "@";
 * `akun` null = sedang mencari.
 */
function tampilkan(aktif, kata = '', akun = []) {
  document.querySelectorAll('[data-akun-hasil]').forEach(wadah => {
    const pilihan = wadah.querySelector('.ak-list');
    wadah.dataset.kata = aktif ? '@' + kata : '';
    wadah.hidden = !aktif;
    if (!aktif) return;
    pilihan.innerHTML = !kata
      ? '<p class="ak-info">Ketik username setelah @</p>'
      : akun === null
        ? kerangka('akun', 3)
        : akun.length ? akun.map((a, i) => barisAkun(a, i, `ak-${wadah.dataset.akunHasil}`)).join('') : `<p class="ak-info">Tidak ada akun @${escapeHtml(kata)}</p>`;
  });
  input()?.removeAttribute('aria-activedescendant');
  // HP: selama mode akun, daftar acara di Jelajahi disembunyikan (lihat explore.css).
  document.querySelector('[data-view-panel="explore"]')?.classList.toggle('is-cari-akun', aktif);
}

/** Dipanggil setiap isi kolom cari berubah. */
export function cariAkun(teks) {
  clearTimeout(jeda);
  const nomor = ++urutan;
  if (!modeAkun(teks)) return tampilkan(false);
  const kata = String(teks).trim().slice(1).trim().toLowerCase();
  if (!kata) return tampilkan(true);
  if (hasilTersimpan.has(kata)) return tampilkan(true, kata, hasilTersimpan.get(kata));
  if (pop()?.dataset.kata !== '@' + kata) tampilkan(true, kata, null);
  jeda = setTimeout(async () => {
    try {
      const akun = await cari(kata);
      if (nomor === urutan) tampilkan(true, kata, akun);
    } catch {
      if (nomor === urutan) tampilkan(true, kata, []);
    }
  }, 200);
}

const pop = () => document.getElementById('akunPop');
const input = () => document.getElementById('globalSearch');

function bukaPop(buka) {
  const p = pop();
  if (!p) return;
  p.classList.toggle('open', buka && !!p.dataset.kata);
  input()?.setAttribute('aria-expanded', String(p.classList.contains('open')));
}

/** Panah atas/bawah memilih hasil, Enter membuka profil yang dipilih, Esc menutup daftar. */
function geser(arah) {
  const baris = [...pop().querySelectorAll('.ak-row')];
  if (!baris.length) return;
  const kini = baris.findIndex(b => b.classList.contains('active'));
  const baru = kini < 0 ? (arah > 0 ? 0 : baris.length - 1) : (kini + arah + baris.length) % baris.length;
  baris.forEach((b, i) => b.classList.toggle('active', i === baru));
  baris[baru].scrollIntoView({ block: 'nearest' });
  input().setAttribute('aria-activedescendant', baris[baru].id);
}

export function initialiseCariAkun() {
  const kolom = input();
  const p = pop();
  if (!kolom || !p) return;

  kolom.addEventListener('focus', () => bukaPop(true));
  kolom.addEventListener('input', () => bukaPop(true));
  kolom.addEventListener('blur', () => bukaPop(false));
  kolom.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!p.classList.contains('open')) return;
      event.preventDefault();
      geser(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Escape' && p.classList.contains('open')) {
      event.preventDefault();
      bukaPop(false);
    } else if (event.key === 'Enter' && modeAkun(kolom.value)) {
      // Mode akun: Enter membuka akun yang dipilih (atau hasil teratas), bukan mencari acara.
      event.preventDefault();
      (p.querySelector('.ak-row.active') || p.querySelector('.ak-row'))?.click();
    }
  });
  // Klik di daftar tidak boleh membuat kolom kehilangan fokus sebelum tautan terbuka.
  p.addEventListener('mousedown', event => event.preventDefault());
  p.addEventListener('click', event => {
    if (!event.target.closest('.ak-row')) return;
    bukaPop(false);
    kolom.blur();
  });
}

/** Bersihkan semua hasil, misalnya saat kolom cari dikosongkan dari kode. */
export const kosongkanCariAkun = () => cariAkun('');

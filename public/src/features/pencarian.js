/**
 * Kolom cari di halaman Acara dan Obrolan. Keduanya sama persis: satu kata kunci mencari acara,
 * orang, dan obrolan sekaligus, dan hasilnya dikelompokkan di bawah kolom. Menekan Enter menampilkan
 * semua hasil di halaman yang sedang dibuka (acara atau obrolan).
 */
import { api } from '../core/api.js';
import { escapeHtml, icon, lencana, avatarHtml } from '../core/dom.js';
import { kerangka } from '../core/kerangka.js';
import { formatAcaraPendek } from '../core/waktu.js';
import { cariAcara, acaraRekomendasi, openEvent, posterMini } from './events.js';

const ACARA_TAMPIL = 4, ORANG_TAMPIL = 3;
const hasilTersimpan = new Map();   // kata kunci -> daftar akun, dipakai ulang paling lama 1 menit
/** Lupakan hasil lama, mis. setelah memblokir akun atau mengubah profil. */
export const lupakanHasilAkun = () => hasilTersimpan.clear();

const angka = n => Number(n || 0).toLocaleString('id-ID');

async function cariOrang(kata) {
  if (hasilTersimpan.has(kata)) return hasilTersimpan.get(kata);
  const { akun } = await api(`/pengguna?q=${encodeURIComponent(kata)}`);
  hasilTersimpan.set(kata, akun);
  setTimeout(() => { if (hasilTersimpan.get(kata) === akun) hasilTersimpan.delete(kata); }, 60000);
  if (hasilTersimpan.size > 50) hasilTersimpan.delete(hasilTersimpan.keys().next().value);
  return akun;
}

const barisAcara = acara => {
  const w = formatAcaraPendek(acara.mulai_pada, acara.zona_waktu);
  return `<button class="cr-baris" type="button" role="option" tabindex="-1" data-acara="${acara.id}">${posterMini(acara)}<span class="cr-teks"><strong>${escapeHtml(acara.judul)}</strong><small>${escapeHtml(`${w.hari}, ${w.tanggal} ${w.bulan} · ${acara.kota || acara.tempat}`)}</small></span></button>`;
};
const barisOrang = akun => `<a class="cr-baris" role="option" tabindex="-1" href="/@${escapeHtml(akun.username)}">${avatarHtml(akun)}<span class="cr-teks"><strong><span>${escapeHtml(akun.nama)}</span>${lencana(akun.peran)}</strong><small>@${escapeHtml(akun.username)} · ${angka(akun.jumlah_pengikut)} pengikut</small></span></a>`;
const barisAksi = (aksi, ikon, teks) => `<button class="cr-baris cr-aksi" type="button" role="option" tabindex="-1" data-aksi="${aksi}">${icon(ikon, 'material-icon')}<span class="cr-teks">${teks}</span></button>`;
const bagian = (judul, isi) => `<section role="group" aria-label="${judul}"><h3>${judul}</h3>${isi}</section>`;

/** Pasang satu kolom cari (`[data-cari]`). `terapkan[halaman](kata)` menampilkan semua hasil; kata kosong menghapusnya. */
function pasang(wadah, terapkan) {
  const halaman = wadah.dataset.cari;
  const kolom = wadah.querySelector('input'), hasil = wadah.querySelector('.cr-hasil'), hapus = wadah.querySelector('.cr-hapus');
  let diterapkan = '';   // kata kunci yang hasilnya sedang tampil di halaman
  let urutan = 0;        // hanya jawaban permintaan terakhir yang dipakai
  let jeda;

  const kata = () => kolom.value.trim().replace(/^@/, '').trim();
  const buka = nyala => {
    hasil.hidden = !nyala || !hasil.firstChild;
    kolom.setAttribute('aria-expanded', String(!hasil.hidden));
  };
  /** `orang` null = masih dicari. */
  const tampilkan = orang => {
    const k = kata();
    kolom.removeAttribute('aria-activedescendant');
    if (!k) {
      const saran = acaraRekomendasi().slice(0, 3);
      hasil.innerHTML = saran.length ? bagian('Rekomendasi acara', saran.map(barisAcara).join('')) : '';
    } else {
      const aman = escapeHtml(k);
      const akunSaja = kolom.value.trim().startsWith('@');   // kebiasaan lama: @ berarti mencari orang
      const acara = akunSaja ? [] : cariAcara(k);
      hasil.innerHTML = [
        acara.length ? bagian('Acara', acara.slice(0, ACARA_TAMPIL).map(barisAcara).join('')) : '',
        orang === null ? bagian('Orang', kerangka('akun', 1)) : orang.length ? bagian('Orang', orang.slice(0, akunSaja ? 8 : ORANG_TAMPIL).map(barisOrang).join('')) : '',
        !acara.length && orang && !orang.length ? `<p class="cr-kosong">Tidak ada ${akunSaja ? 'orang' : 'acara atau orang'} bernama “${aman}”</p>` : '',
        `<div class="cr-semua">${acara.length > ACARA_TAMPIL ? barisAksi('acara', 'event', `Lihat semua ${acara.length} acara`) : ''}${barisAksi('obrolan', 'forum', `Cari “${aman}” di Obrolan`)}</div>`
      ].join('');
    }
    hasil.querySelectorAll('.cr-baris').forEach((baris, i) => { baris.id = `${hasil.id}-${i}`; });
  };
  const perbarui = () => {
    clearTimeout(jeda);
    const nomor = ++urutan;
    const k = kata().toLowerCase();
    hapus.hidden = !kolom.value;
    if (!kolom.value && diterapkan) pakai(halaman, '');
    if (!k || hasilTersimpan.has(k)) tampilkan(k ? hasilTersimpan.get(k) : []);
    else {
      tampilkan(null);
      jeda = setTimeout(async () => {
        const orang = await cariOrang(k).catch(() => []);
        if (nomor === urutan) { tampilkan(orang); buka(document.activeElement === kolom); }
      }, 200);
    }
    buka(true);
  };
  /** Tampilkan semua hasil di halaman `tujuan`, dan samakan isi kolom di sana. */
  function pakai(tujuan, k) {
    const sana = document.querySelector(`[data-cari="${tujuan}"]`);
    sana.dispatchEvent(new CustomEvent('terapkan', { detail: k }));
    if (tujuan !== halaman) { kolom.value = diterapkan; hapus.hidden = !kolom.value; }
    terapkan[tujuan](k);
  }
  const tutup = () => { clearTimeout(jeda); urutan++; buka(false); kolom.blur(); };
  /** Panah atas/bawah memilih hasil. */
  const geser = arah => {
    const baris = [...hasil.querySelectorAll('.cr-baris')];
    if (!baris.length) return;
    const kini = baris.findIndex(b => b.classList.contains('active'));
    const baru = kini < 0 ? (arah > 0 ? 0 : baris.length - 1) : (kini + arah + baris.length) % baris.length;
    baris.forEach((b, i) => { b.classList.toggle('active', i === baru); b.setAttribute('aria-selected', String(i === baru)); });
    baris[baru].scrollIntoView({ block: 'nearest' });
    kolom.setAttribute('aria-activedescendant', baris[baru].id);
  };

  wadah.addEventListener('terapkan', event => { diterapkan = kolom.value = event.detail; hapus.hidden = !diterapkan; });
  kolom.addEventListener('focus', perbarui);
  kolom.addEventListener('input', perbarui);
  kolom.addEventListener('blur', () => buka(false));
  kolom.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (hasil.hidden) perbarui(); else geser(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Escape' && !hasil.hidden) {
      event.preventDefault();
      buka(false);
    }
  });
  wadah.addEventListener('submit', event => {
    event.preventDefault();
    const dipilih = !hasil.hidden && (hasil.querySelector('.cr-baris.active')
      || (kolom.value.trim().startsWith('@') && hasil.querySelector('a.cr-baris')));
    if (dipilih) return dipilih.click();
    const k = kata();
    if (k || diterapkan) pakai(halaman, k);
    tutup();
  });
  hapus.addEventListener('click', () => { kolom.value = ''; kolom.focus(); perbarui(); });
  // Klik di daftar tidak boleh membuat kolom kehilangan fokus sebelum pilihannya terbuka.
  wadah.addEventListener('mousedown', event => { if (event.target !== kolom) event.preventDefault(); });
  hasil.addEventListener('click', event => {
    const baris = event.target.closest('.cr-baris');
    if (!baris) return;
    const k = kata();
    if (baris.dataset.aksi) { tutup(); return pakai(baris.dataset.aksi, k); }
    kolom.value = diterapkan;
    hapus.hidden = !kolom.value;
    tutup();
    if (baris.dataset.acara) {
      const acara = cariAcara('').find(a => a.id === Number(baris.dataset.acara));
      if (acara) openEvent(acara.id, acara.postingan_id);
    }
  });
}

export const initialisePencarian = terapkan => document.querySelectorAll('[data-cari]').forEach(wadah => pasang(wadah, terapkan));

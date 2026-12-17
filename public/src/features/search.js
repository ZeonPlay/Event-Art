/** Hasil pencarian dan saringan kategori di daftar "Semua acara" (disaring di browser). Kolom carinya di pencarian.js. */
import { namaKota } from '../core/alamat.js';

let activeFilter = 'all';
let kataCari = '';
let kota = null;   // halaman satu kota (/acara/bandar-lampung), bentuk slug

export const kotaAktif = () => kota;
export function setKota(slugKota) { kota = slugKota; }

/** Semua kata harus ada, urutannya bebas. */
export const cocokKata = (teks, kata) => kata.toLowerCase().split(/\s+/).filter(Boolean).every(k => teks.includes(k));

export function applySearch() {
  const utama = document.getElementById('acaraUtama');
  // Rekomendasi tetap tampil saat kategori dipilih; hanya pencarian dan halaman kota yang menggantikannya.
  utama.hidden = !!kataCari || !!kota || !utama.firstElementChild;
  document.getElementById('kepalaDaftar').textContent = kataCari ? `Hasil untuk “${kataCari}”` : kota ? `Acara di ${namaKota(kota)}` : 'Semua acara';
  const hapus = document.getElementById('hapusCari');
  hapus.hidden = !kataCari && !kota;
  hapus.textContent = kataCari ? 'Hapus pencarian' : 'Lihat semua kota';
  let jumlah = 0;

  document.querySelectorAll('#exploreEventGrid .xp-card').forEach(card => {
    const cocok = (activeFilter === 'all' || card.dataset.category === activeFilter) && cocokKata(card.dataset.search, kataCari)
      && (!kota || !!kataCari || card.dataset.kota === kota);   // pencarian selalu mencari di semua kota
    card.hidden = !cocok;
    if (cocok) jumlah++;
  });

  const empty = document.getElementById('eventEmpty');
  const total = document.querySelectorAll('#exploreEventGrid .xp-card').length;
  // Daftar acara belum ada (kerangka atau gagal dimuat): belum bisa dibilang kosong.
  empty.hidden = !!jumlah || !!document.querySelector('#exploreEventGrid :is(.kerangka, .feed-gagal)');
  empty.querySelector('h3').textContent = !total ? 'Belum ada acara mendatang' : kataCari ? 'Tidak ada acara yang cocok' : kota && activeFilter === 'all' ? `Belum ada acara mendatang di ${namaKota(kota)}` : 'Belum ada acara di kategori ini';
  empty.querySelector('p').textContent = !total ? 'Acara baru dari penyelenggara akan muncul di sini.' : kataCari ? 'Coba kata kunci lain atau pilih kategori Semua.' : kota ? (activeFilter === 'all' ? 'Coba lihat acara di semua kota.' : 'Coba kategori lain, atau lihat acara di semua kota.') : 'Coba kategori lain, atau lihat rekomendasi di atas.';
  document.getElementById('exploreCount').textContent = jumlah ? `${jumlah} acara` : '';
}

export function setActiveFilter(filter) {
  activeFilter = filter;
  document.querySelectorAll('[data-filter]').forEach(button => {
    button.classList.toggle('selected', button.dataset.filter === filter);
  });
  applySearch();
}

export function setKataCari(kata) {
  kataCari = kata.trim();
  // Kategori yang masih terpilih bisa menyembunyikan hasilnya, jadi pencarian mulai dari Semua.
  setActiveFilter('all');
}

/** Pencarian dan saringan kategori di halaman Acara (disaring di browser). Postingan dicari di server (feed.js), akun di cari-akun.js. */
import { modeAkun } from './cari-akun.js';

let activeFilter = 'all';

export function applySearch() {
  const teks = document.getElementById('cariAcara').value;
  // Kata kunci diawali @ adalah pencarian akun; daftar acara tidak ikut disaring.
  const query = modeAkun(teks) ? '' : teks.toLowerCase().trim();
  const utama = document.getElementById('acaraUtama');
  // Acara utama hanya tampil selama tidak ada saringan. Selama itu kartunya tidak diulang di daftar.
  const polos = activeFilter === 'all' && !query && !!utama.firstElementChild;
  utama.hidden = !polos;
  let jumlah = 0;

  document.querySelectorAll('#exploreEventGrid .xp-card').forEach(card => {
    const cocok = (activeFilter === 'all' || card.dataset.category === activeFilter) && (!query || card.dataset.search.includes(query));
    card.hidden = !cocok || (polos && card.dataset.eventCard === utama.dataset.id);
    if (cocok) jumlah++;
  });

  const empty = document.getElementById('eventEmpty');
  const total = document.querySelectorAll('#exploreEventGrid .xp-card').length;
  // Daftar acara belum ada (kerangka atau gagal dimuat): belum bisa dibilang kosong.
  empty.hidden = !!jumlah || !!document.querySelector('#exploreEventGrid :is(.kerangka, .feed-gagal)');
  empty.querySelector('h3').textContent = total ? 'Tidak ada acara yang cocok' : 'Belum ada acara mendatang';
  empty.querySelector('p').textContent = total ? 'Coba kata kunci lain atau pilih kategori Semua.' : 'Acara baru dari penyelenggara akan muncul di sini.';
  document.getElementById('exploreCount').textContent = jumlah ? `${jumlah} acara` : '';
}

export function setActiveFilter(filter) {
  activeFilter = filter;
  document.querySelectorAll('[data-filter]').forEach(button => {
    button.classList.toggle('selected', button.dataset.filter === filter);
  });
  applySearch();
}

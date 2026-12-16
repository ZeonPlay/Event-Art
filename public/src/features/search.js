/** Hasil pencarian dan saringan kategori di daftar "Semua acara" (disaring di browser). Kolom carinya di pencarian.js. */
let activeFilter = 'all';
let kataCari = '';

/** Semua kata harus ada, urutannya bebas. */
export const cocokKata = (teks, kata) => kata.toLowerCase().split(/\s+/).filter(Boolean).every(k => teks.includes(k));

export function applySearch() {
  const utama = document.getElementById('acaraUtama');
  // Rekomendasi tetap tampil saat kategori dipilih; hanya pencarian yang menggantikannya dengan hasil.
  utama.hidden = !!kataCari || !utama.firstElementChild;
  document.getElementById('kepalaDaftar').textContent = kataCari ? `Hasil untuk “${kataCari}”` : 'Semua acara';
  document.getElementById('hapusCari').hidden = !kataCari;
  let jumlah = 0;

  document.querySelectorAll('#exploreEventGrid .xp-card').forEach(card => {
    const cocok = (activeFilter === 'all' || card.dataset.category === activeFilter) && cocokKata(card.dataset.search, kataCari);
    card.hidden = !cocok;
    if (cocok) jumlah++;
  });

  const empty = document.getElementById('eventEmpty');
  const total = document.querySelectorAll('#exploreEventGrid .xp-card').length;
  // Daftar acara belum ada (kerangka atau gagal dimuat): belum bisa dibilang kosong.
  empty.hidden = !!jumlah || !!document.querySelector('#exploreEventGrid :is(.kerangka, .feed-gagal)');
  empty.querySelector('h3').textContent = !total ? 'Belum ada acara mendatang' : kataCari ? 'Tidak ada acara yang cocok' : 'Belum ada acara di kategori ini';
  empty.querySelector('p').textContent = !total ? 'Acara baru dari penyelenggara akan muncul di sini.' : kataCari ? 'Coba kata kunci lain atau pilih kategori Semua.' : 'Coba kategori lain, atau lihat rekomendasi di atas.';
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

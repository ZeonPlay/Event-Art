/** Pencarian: acara difilter di browser, postingan dicari di server; akun (diawali @) di cari-akun.js. */
import { setFeedQuery } from './feed.js';
import { kosongkanCariAkun, modeAkun } from './cari-akun.js';

let activeFilter = 'all';

export function applySearch() {
  const searchInput = document.getElementById('globalSearch');
  // Kata kunci diawali @ adalah pencarian akun (cari-akun.js); acara dan postingan tidak ikut difilter.
  const query = modeAkun(searchInput?.value) ? '' : (searchInput?.value || '').toLowerCase().trim();
  let visibleEvents = 0;

  document.querySelectorAll('#exploreEventGrid .xp-card').forEach(card => {
    const categoryMatches = activeFilter === 'all' || card.dataset.category === activeFilter;
    const textMatches = !query || (card.dataset.search || '').includes(query);
    card.hidden = !(categoryMatches && textMatches);
    if (!card.hidden) visibleEvents++;
  });

  const empty = document.getElementById('eventEmpty');
  const total = document.querySelectorAll('#exploreEventGrid .xp-card').length;
  if (empty) {
    // Daftar acara belum ada (kerangka atau gagal dimuat): belum bisa dibilang kosong.
    empty.hidden = !!visibleEvents || !!document.querySelector('#exploreEventGrid :is(.kerangka, .feed-gagal)');
    const judul = empty.querySelector('h3'), teks = empty.querySelector('p');
    if (judul) judul.textContent = total ? 'Tidak ada acara yang cocok' : 'Belum ada acara mendatang';
    if (teks) teks.textContent = total ? 'Coba kata kunci lain atau pilih kategori Semua.' : 'Acara baru dari penyelenggara akan muncul di sini.';
  }
  const count = document.getElementById('exploreCount');
  if (count) count.textContent = visibleEvents ? `${visibleEvents} acara` : '';
  // Beranda ikut difilter hanya kalau kolom cari di sampingnya terlihat (PC). Di HP, teks di Jelajahi
  // tidak boleh diam-diam menyaring Beranda yang tidak punya kolom cari.
  setFeedQuery(searchInput?.getClientRects().length ? query : '');
}

export function setActiveFilter(filter) {
  activeFilter = filter;
  document.querySelectorAll('[data-filter]').forEach(button => {
    button.classList.toggle('selected', button.dataset.filter === filter);
  });
  applySearch();
}

export function browseCategory(category) {
  const globalSearch = document.getElementById('globalSearch');
  const mobileSearch = document.getElementById('mobileExploreSearch');
  if (globalSearch) globalSearch.value = '';
  if (mobileSearch) mobileSearch.value = '';
  kosongkanCariAkun();
  setActiveFilter(category);
  window.EventArt.navigate('explore');
}

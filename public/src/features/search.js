/** Pencarian: acara difilter di browser, postingan dicari di server. */
import { setFeedQuery } from './feed.js';

let activeFilter = 'all';
export const getActiveFilter = () => activeFilter;

export function applySearch() {
  const searchInput = document.getElementById('globalSearch');
  const query = (searchInput?.value || '').toLowerCase().trim();
  let visibleEvents = 0;

  document.querySelectorAll('#exploreEventGrid .event-card').forEach(card => {
    const categoryMatches = activeFilter === 'all' || card.dataset.category === activeFilter;
    const textMatches = !query || (card.dataset.search || '').includes(query);
    card.hidden = !(categoryMatches && textMatches);
    if (!card.hidden) visibleEvents++;
  });

  const empty = document.getElementById('eventEmpty');
  if (empty) empty.style.display = visibleEvents ? 'none' : 'block';
  setFeedQuery(query);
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
  setActiveFilter(category);
  window.EventArt.navigate('explore');
}

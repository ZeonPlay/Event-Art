import { db, getCurrentUser } from '../core/store.js';

let activeFilter = 'all';
export const getActiveFilter = () => activeFilter;

export function applySearch() {
  const searchInput = document.getElementById('globalSearch');
  const query = (searchInput?.value || '').toLowerCase().trim();
  let visibleEvents = 0;

  document.querySelectorAll('#exploreEventGrid .event-card').forEach(card => {
    const categories = (card.dataset.category || '').split(' ');
    const categoryMatches = activeFilter === 'all' || categories.includes(activeFilter);
    const textMatches = !query || ((card.dataset.search || '') + ' ' + card.innerText).toLowerCase().includes(query);
    card.hidden = !(categoryMatches && textMatches);
    if (!card.hidden) visibleEvents++;
  });

  const empty = document.getElementById('eventEmpty');
  if (empty) empty.style.display = visibleEvents ? 'none' : 'block';

  document.querySelectorAll('#homePostPreview .post').forEach(post => {
    const textMatches = !query || ((post.dataset.search || '') + ' ' + post.innerText).toLowerCase().includes(query);
    const author = post.querySelector('.post-user strong')?.childNodes[0]?.textContent?.trim() || '';
    const hiddenByBlock = !!db.blocked[author];
    const hiddenByFollowing = window.EventArt.getActiveFeedTab() === 'following'
      && author !== getCurrentUser() && !db.followed[author];
    post.hidden = !(textMatches && !hiddenByBlock && !hiddenByFollowing);
  });

  const feedEmpty = document.getElementById('feedEmpty');
  if (feedEmpty) feedEmpty.hidden = !!document.querySelector('#homePostPreview .post:not([hidden])');
}

export function setActiveFilter(filter) {
  activeFilter = filter;
  document.querySelectorAll('[data-filter]').forEach(button => {
    button.classList.toggle('selected', button.dataset.filter === filter);
  });
  applySearch();
}

export function browseCategory(category) {
  setActiveFilter(category);
  const globalSearch = document.getElementById('globalSearch');
  const mobileSearch = document.getElementById('mobileExploreSearch');
  if (globalSearch) globalSearch.value = '';
  if (mobileSearch) mobileSearch.value = '';
  applySearch();
  window.EventArt.navigate('explore');
}

/**
 * Browser demo store.
 * Later, replace the persistence adapter with API calls; feature modules should
 * continue to work with the same db shape as much as practical.
 */
const STORAGE_KEY = 'eventart-demo-v7';
const DEFAULT_PROFILE = {
  name: 'Ara Saturn',
  handle: 'ara.saturn',
  bio: 'Suka datang ke acara kreatif, mengoleksi zine, dan mengabadikan momen lewat foto.'
};

const emptyDb = () => ({
  liked: {}, saved: {}, followed: {}, blocked: {}, comments: {},
  commentLiked: {}, posts: [], regs: [], profile: { ...DEFAULT_PROFILE }
});

function loadDb() {
  const base = emptyDb();
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return base;

    Object.assign(base, stored);
    base.profile = { ...DEFAULT_PROFILE, ...(stored.profile || {}) };

    // v7 previously misspelled this property as `cliked`; migrate without losing data.
    base.commentLiked = stored.commentLiked || stored.cliked || {};
    delete base.cliked;

    for (const key of ['liked', 'saved', 'followed', 'blocked', 'comments', 'posts', 'regs']) {
      if (base[key] == null) base[key] = emptyDb()[key];
    }
  } catch (error) {
    console.warn('[EventArt] Data demo tidak bisa dibaca dari localStorage:', error);
  }
  return base;
}

export const db = loadDb();
export const getCurrentUser = () => db.profile.name;
export const getCurrentHandle = () => '@' + db.profile.handle;

export function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (error) {
    console.warn('[EventArt] Data demo tidak bisa disimpan:', error);
    window.EventArt?.toast('Browser ini tidak bisa menyimpan data demo');
  }
}

export function profileInitials(name) {
  return String(name || 'A').trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map(part => part[0]).join('').toUpperCase();
}

export function restoreUserPosts(samplePosts) {
  const knownIds = new Set(samplePosts.map(post => post.id));
  db.posts.forEach(post => {
    if (!knownIds.has(post.id)) {
      samplePosts.unshift(post);
      knownIds.add(post.id);
    }
  });
}

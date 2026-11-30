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

export const ROLE_LABEL = {
  pengguna: 'Pengguna',
  penyelenggara: 'Penyelenggara',
  admin: 'Admin',
  super_admin: 'Super Admin'
};

const emptyDb = () => ({
  liked: {}, saved: {}, followed: {}, blocked: {}, comments: {},
  commentLiked: {}, posts: [], regs: [], profile: { ...DEFAULT_PROFILE },
  // Khusus dummy: peran dipilih lewat tombol. Di versi nyata, peran dibaca dari tabel user_roles.
  verified: false,      // akun Penyelenggara (sudah diverifikasi admin)
  adminRole: null,      // null | 'admin' | 'super_admin' (mode dummy)
  myEvents: [],         // acara yang dibuat Penyelenggara
  verifRequests: [],    // pengajuan verifikasi Penyelenggara
  reports: [],          // laporan postingan
  hiddenPosts: {},      // postId -> { reason, ts, by }
  deactivated: {},      // nama akun -> { reason, ts, by }
  admins: [],           // admin yang ditambahkan Super Admin
  modLog: []            // log moderasi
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

    const defaults = emptyDb();
    for (const key of Object.keys(defaults)) {
      if (key === 'profile' || key === 'adminRole' || key === 'verified') continue;
      const wantsArray = Array.isArray(defaults[key]);
      if (base[key] == null || typeof base[key] !== 'object' || Array.isArray(base[key]) !== wantsArray) {
        base[key] = defaults[key];
      }
    }
    base.verified = base.verified === true;
    if (base.adminRole !== 'admin' && base.adminRole !== 'super_admin') base.adminRole = null;

    // Pendaftaran lama belum punya id; beri id supaya bisa dirujuk Penyelenggara.
    base.regs.forEach((registration, index) => {
      if (registration && !registration.id) registration.id = 'r' + Date.now().toString(36) + index;
    });
  } catch (error) {
    console.warn('[EventArt] Data demo tidak bisa dibaca dari localStorage:', error);
  }
  return base;
}

export const db = loadDb();
export const getCurrentUser = () => db.profile.name;
export const getCurrentHandle = () => '@' + db.profile.handle;
export const currentMode = () => db.adminRole || (db.verified ? 'penyelenggara' : 'pengguna');
export const newId = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (error) {
    console.warn('[EventArt] Data demo tidak bisa disimpan:', error);
    window.EventArt?.toast('Browser ini tidak bisa menyimpan data demo');
  }
}

/** Setiap tindakan admin wajib punya alasan dan dicatat di sini. */
export function logModeration({ actor, action, target, reason }) {
  db.modLog.push({ id: newId('lg'), ts: Date.now(), actor, action, target, reason });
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

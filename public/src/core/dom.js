import { avatarClass, profileInitials } from './store.js';

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

/*
 * Tombol Kembali (HP atau browser) menutup lapisan yang sedang terbuka di atas halaman
 * (foto diperbesar, QR tiket, atur foto), bukan mengubah halaman di belakangnya.
 * Listener ini terpasang sebelum router di app.js, jadi bisa menahan popstate.
 */
const lapisan = [];
const menungguPop = [];   // lapisan yang ditutup lewat kode: popstate dari history.back() miliknya diabaikan
window.addEventListener('popstate', event => {
  if (menungguPop.length) { menungguPop.shift()(); event.stopImmediatePropagation(); return; }
  const tutup = lapisan.pop();
  if (tutup) { event.stopImmediatePropagation(); tutup(); }
});

/**
 * Daftarkan lapisan yang baru dibuka. `tutup` dipanggil kalau pengguna menekan Kembali.
 * Kembalikan fungsi yang wajib dipanggil saat lapisan ditutup dengan cara lain
 * (tombol tutup, Esc, klik di luar) supaya entri riwayatnya ikut dibuang. Fungsi itu
 * mengembalikan Promise yang selesai setelah entri riwayatnya benar-benar dibuang;
 * tunggu dulu sebelum pindah halaman, kalau tidak history.back() ikut membatalkan pindahnya.
 */
export function tutupDenganKembali(tutup) {
  simpanGulir();
  history.pushState({ lapisan: true }, '', location.href);
  lapisan.push(tutup);
  return () => {
    const i = lapisan.indexOf(tutup);
    if (i === -1) return Promise.resolve();   // sudah ditutup lewat tombol Kembali
    lapisan.splice(i, 1);
    return new Promise(resolve => { menungguPop.push(resolve); history.back(); });
  };
}

/* ---------- Posisi gulir per entri riwayat ----------
 * Pemulihan bawaan browser saat Kembali terjadi sebelum halaman tujuan tampil lagi, dan ikut
 * scroll-behavior: smooth. Akibatnya di PC halaman terpotong ke atas, di HP bergulir dari atas.
 * Jadi posisi gulir disimpan di history.state dan dipulihkan sendiri (pulihkanGulir).
 */
history.scrollRestoration = 'manual';
let jedaGulir;

/** Catat posisi gulir ke entri riwayat saat ini. Panggil tepat sebelum history.pushState. */
export function simpanGulir() {
  clearTimeout(jedaGulir);
  history.replaceState({ ...history.state, gulir: window.scrollY }, '');
}
// Juga dicatat setelah berhenti menggulir, supaya Muat ulang dan Maju/Kembali browser ikut benar.
window.addEventListener('scroll', () => { clearTimeout(jedaGulir); jedaGulir = setTimeout(simpanGulir, 150); }, { passive: true });

/**
 * Langsung (tanpa animasi) ke posisi `y`. Kalau isi halaman belum cukup panjang (masih dimuat),
 * dicoba lagi tiap frame sampai 1,5 detik, dan berhenti begitu pengguna menggulir sendiri.
 */
export function pulihkanGulir(y = 0) {
  const batas = performance.now() + 1500;
  const peristiwa = ['wheel', 'touchstart', 'keydown'];
  let batal = false;
  const henti = () => { batal = true; };
  peristiwa.forEach(nama => window.addEventListener(nama, henti, { passive: true, once: true }));
  const coba = () => {
    if (!batal) window.scrollTo({ top: y, behavior: 'instant' });
    if (!batal && Math.abs(window.scrollY - y) > 1 && performance.now() < batas) return requestAnimationFrame(coba);
    peristiwa.forEach(nama => window.removeEventListener(nama, henti));
  };
  coba();
}

/** Skala tampilan desktop: layar lebar diperbesar seperti 1366x700 (variabel --z, dipakai html { zoom }). */
export function fitScreen() {
  const zoom = window.innerWidth < 1280
    ? 1
    : Math.max(1, Math.min(window.innerWidth / 1366, window.innerHeight / 700));
  document.documentElement.style.setProperty('--z', zoom.toFixed(3));
}

/** Skala zoom halaman saat ini. Jarak di layar (clientX/Y) dibagi nilai ini agar sama dengan px CSS. */
export const skalaLayar = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--z')) || 1;

/** Alamat sprite ikon (public/assets/ikon.svg), benar dari halaman mana pun. */
export const IKON = new URL('../../assets/ikon.svg', import.meta.url).pathname;
export const LOGO = new URL('../../assets/logo.svg', import.meta.url).pathname;

/** Ikon Material terisi dari sprite. */
export const icon = (name, className = 'material-icon small-icon') =>
  `<svg class="${className}" aria-hidden="true"><use href="${IKON}#mi-${name}"></use></svg>`;
/** Ikon garis untuk aksi postingan (suka, komentar, bagikan, simpan). */
export const actionIcon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="${IKON}#act-${name}"></use></svg>`;

export function createElement(tag, className = '', html = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.innerHTML = html;
  return element;
}

let toastTimer;
export function toast(message) {
  const element = document.getElementById('toast');
  if (!element) return;
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), 2500);
}

export function openModal(id) {
  document.getElementById(id)?.classList.add('open');
}
export function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
}
export function closeAllModals() {
  document.querySelectorAll('.modal-backdrop.open:not([data-persistent])').forEach(modal => modal.classList.remove('open'));
}

/**
 * Avatar akun: foto profil kalau ada, selain itu inisial di atas warna tetap per akun.
 * Kalau foto gagal dimuat, kembali ke inisial.
 */
export function avatarHtml(user = {}, { kelas = '', href = '' } = {}) {
  const tag = href ? 'a' : 'span';
  const inisial = escapeHtml(profileInitials(user.nama));
  const attr = `class="avatar ${avatarClass(user.id)}${kelas ? ' ' + kelas : ''}${user.foto ? ' has-foto' : ''}" data-inisial="${inisial}"${href ? ` href="${escapeHtml(href)}"` : ''}`;
  return `<${tag} ${attr}>${avatarIsi(user)}</${tag}>`;
}

const FOTO_GAGAL = "this.parentElement.classList.remove('has-foto');this.parentElement.textContent=this.parentElement.dataset.inisial";
const avatarIsi = user => user?.foto
  ? `<img src="${escapeHtml(user.foto)}" alt="" loading="lazy" decoding="async" onerror="${FOTO_GAGAL}">`
  : escapeHtml(profileInitials(user?.nama));

/** Isi ulang elemen avatar yang sudah ada di halaman (rail kiri, header profil, pratinjau). */
export function isiAvatar(node, user) {
  if (!node) return;
  node.className = node.className.replace(/\ba[1-6]\b/, avatarClass(user?.id)).replace(/\s*\bhas-foto\b/g, '') + (user?.foto ? ' has-foto' : '');
  node.dataset.inisial = profileInitials(user?.nama);
  node.innerHTML = user ? avatarIsi(user) : '?';
}

/**
 * Warna dominan sebuah gambar, "r, g, b". Gambar diperkecil ke 40x40, warnanya dikelompokkan,
 * lalu kelompok terbesar dipilih. Warna kusam (hampir putih/hitam/abu) diberi bobot kecil
 * supaya sampul tidak jadi abu-abu kalau fotonya berlatar polos.
 */
const cacheWarna = new Map();
function warnaDominan(src) {
  if (!src) return Promise.resolve(null);
  if (cacheWarna.has(src)) return cacheWarna.get(src);
  const janji = new Promise(resolve => {
    const image = new Image();
    image.onerror = () => resolve(null);
    image.onload = () => {
      try {
        const N = 40;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = N;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, N, N);
        const data = context.getImageData(0, 0, N, N).data;
        const kelompok = new Map();
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
          const maks = Math.max(r, g, b), min = Math.min(r, g, b);
          const saturasi = maks ? (maks - min) / maks : 0;
          const bobot = 0.15 + saturasi * (maks > 30 && maks < 245 ? 1 : 0.3);
          const kunci = (r >> 5) << 6 | (g >> 5) << 3 | (b >> 5);
          const k = kelompok.get(kunci) || { r: 0, g: 0, b: 0, n: 0, skor: 0 };
          k.r += r; k.g += g; k.b += b; k.n += 1; k.skor += bobot;
          kelompok.set(kunci, k);
        }
        let terbaik = null;
        for (const k of kelompok.values()) if (!terbaik || k.skor > terbaik.skor) terbaik = k;
        resolve(terbaik ? `${Math.round(terbaik.r / terbaik.n)}, ${Math.round(terbaik.g / terbaik.n)}, ${Math.round(terbaik.b / terbaik.n)}` : null);
      } catch {
        resolve(null);   // gambar dari domain lain tidak bisa dibaca canvas
      }
    };
    image.src = src;
  });
  cacheWarna.set(src, janji);
  return janji;
}

/** Warnai sampul profil dari foto (gradasi dari warna dominan ke versi gelapnya). Tanpa foto: warna bawaan. */
export async function warnaiSampul(node, foto) {
  if (!node) return;
  node.dataset.foto = foto || '';
  const rgb = await warnaDominan(foto);
  if (node.dataset.foto !== (foto || '')) return;   // foto sudah berganti selagi warna dihitung
  node.style.background = rgb ? `linear-gradient(135deg, rgb(${rgb}) 0%, color-mix(in srgb, rgb(${rgb}) 55%, #000) 100%)` : '';
}

export function compactImageData(file, maxSide = 1280, quality = 0.78) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onerror = () => resolve('');
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => resolve('');
      image.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) return resolve('');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const webp = canvas.toDataURL('image/webp', quality);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** Dialog alasan (wajib). Mengembalikan teks alasan, atau null kalau dibatalkan. */
export function askReason({ title, confirmLabel = 'Kirim', placeholder = 'Tulis alasan', danger = false } = {}) {
  return new Promise(resolve => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop open';
    backdrop.innerHTML = `<form class="modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}"><div class="modal-head"><h3>${escapeHtml(title)}</h3></div><div class="modal-body"><div class="field"><label for="reasonText">Alasan (wajib)</label><textarea id="reasonText" required maxlength="300" placeholder="${escapeHtml(placeholder)}"></textarea></div><div class="form-actions"><button class="button-secondary" type="button" data-cancel>Batal</button><button class="${danger ? 'button-danger' : 'button-primary'}" type="submit">${escapeHtml(confirmLabel)}</button></div></div></form>`;
    const onKey = event => { if (event.key === 'Escape') finish(null); };
    const finish = value => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
      resolve(value);
    };
    backdrop.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      const value = backdrop.querySelector('textarea').value.trim();
      if (value) finish(value);
    });
    backdrop.querySelector('[data-cancel]').addEventListener('click', () => finish(null));
    backdrop.addEventListener('click', event => { if (event.target === backdrop) finish(null); });
    document.addEventListener('keydown', onKey);
    document.body.append(backdrop);
    backdrop.querySelector('textarea').focus();
  });
}

/**
 * Ukuran foto di seluruh situs: rasio foto asli dibatasi antara potret 3:4 dan lanskap 16:9,
 * tinggi maksimal tetap (--media-tinggi di CSS), lebar mengikuti layar. Jadi bentuknya sama
 * di HP dan PC; di HP hanya mengecil. Rasio disimpan di variabel --r pada kotaknya.
 */
export const rasioFoto = image => Math.min(16 / 9, Math.max(3 / 4, image.naturalWidth / image.naturalHeight));

/** Rasio foto yang sudah pernah dimuat, supaya render berikutnya langsung berukuran benar (tanpa lompatan). */
const rasioMedia = new Map();

export function fitMedia(image) {
  if (!image?.naturalWidth || !image?.naturalHeight) return;
  const ratio = rasioFoto(image);
  rasioMedia.set(image.getAttribute('src'), ratio);
  image.parentElement?.style.setProperty('--r', ratio.toFixed(4));
}

/** Atribut style untuk kotak foto postingan kalau rasionya sudah diketahui. */
export const mediaStyle = src => rasioMedia.has(src) ? ` style="--r:${rasioMedia.get(src).toFixed(4)}"` : '';

/** Baca berkas apa adanya sebagai data URL (untuk PDF atau berkas non-gambar). */
export function readFileData(file) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onerror = () => resolve('');
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

/** Dialog konfirmasi sederhana. Mengembalikan true/false. */
export function confirmDialog({ title, message, confirmLabel = 'Ya', danger = false }) {
  return new Promise(resolve => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop open';
    backdrop.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true" aria-label="${escapeHtml(title)}"><div class="modal-head"><h3>${escapeHtml(title)}</h3></div><div class="modal-body"><p class="form-intro">${escapeHtml(message)}</p><div class="form-actions"><button class="button-secondary" type="button" data-no>Batal</button><button class="${danger ? 'button-danger' : 'button-primary'}" type="button" data-yes>${escapeHtml(confirmLabel)}</button></div></div></div>`;
    const finish = value => { document.removeEventListener('keydown', onKey); backdrop.remove(); resolve(value); };
    const onKey = event => { if (event.key === 'Escape') finish(false); };
    backdrop.querySelector('[data-no]').addEventListener('click', () => finish(false));
    backdrop.querySelector('[data-yes]').addEventListener('click', () => finish(true));
    backdrop.addEventListener('click', event => { if (event.target === backdrop) finish(false); });
    document.addEventListener('keydown', onKey);
    document.body.append(backdrop);
    backdrop.querySelector('[data-yes]').focus();
  });
}

/**
 * Centang peran: penyelenggara terverifikasi, admin, dan super admin.
 * Warnanya sengaja di luar palet tema (biru) supaya langsung terlihat.
 */
const LENCANA = {
  penyelenggara: 'Penyelenggara terverifikasi',
  admin: 'Admin EventArt',
  super_admin: 'Super Admin EventArt'
};
export function lencana(peran) {
  const judul = LENCANA[peran];
  if (!judul) return '';
  return `<span class="lencana is-${peran}" title="${judul}" role="img" aria-label="${judul}"><svg aria-hidden="true" viewBox="0 0 24 24"><use class="lencana-gerigi" href="${IKON}#lencana-gerigi"></use><use href="${IKON}#lencana-centang"></use></svg></span>`;
}

/**
 * Animasi "burst" di tombol aksi (suka, komentar, bagikan, simpan): ikon memantul,
 * cincin dan percikan menyebar dari tengah ikon. Gayanya di feed.css (.is-burst).
 */
export function semburkan(tombol) {
  if (!tombol) return;
  tombol.classList.remove('is-burst');
  void tombol.offsetWidth;   // mulai ulang animasi kalau diklik beruntun
  tombol.classList.add('is-burst');
  clearTimeout(tombol._burst);
  tombol._burst = setTimeout(() => tombol.classList.remove('is-burst'), 700);
}

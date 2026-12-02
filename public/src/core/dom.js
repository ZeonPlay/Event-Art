export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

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

/** Rasio foto yang sudah pernah dimuat, supaya render berikutnya langsung berukuran benar (tanpa lompatan). */
const rasioMedia = new Map();
const gayaMedia = ratio => `aspect-ratio:${ratio};width:${Math.round(510 * ratio)}px`;

export function fitMedia(image) {
  if (!image?.naturalWidth || !image?.naturalHeight) return;
  const ratio = Math.min(16 / 9, Math.max(3 / 4, image.naturalWidth / image.naturalHeight));
  rasioMedia.set(image.getAttribute('src'), ratio);
  image.style.cssText += ';' + gayaMedia(ratio);
}

/** Atribut style untuk <img> postingan kalau rasionya sudah diketahui. */
export const mediaStyle = src => rasioMedia.has(src) ? ` style="${gayaMedia(rasioMedia.get(src))}"` : '';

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
  return `<span class="lencana is-${peran}" title="${judul}" role="img" aria-label="${judul}"><svg aria-hidden="true"><use href="${IKON}#lencana"></use></svg></span>`;
}

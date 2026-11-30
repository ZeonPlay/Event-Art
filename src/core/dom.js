export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

export const icon = name => `<svg class="material-icon small-icon" aria-hidden="true"><use href="#mi-${name}"></use></svg>`;

const SVG_PATHS = {
  heart: 'M12 21s-8-4.9-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.100-8 11-8 11z',
  chat: 'M4 4h16v13H9l-5 4z',
  share: 'M12 15V3m0 0L8 7m4-4 4 4M5 12v8h14v-8',
  mark: 'M6 3h12v18l-6-4-6 4z'
};
export const actionIcon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SVG_PATHS[name] || ''}"></path></svg>`;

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
  document.querySelectorAll('.modal-backdrop.open').forEach(modal => modal.classList.remove('open'));
}

export function compactImageData(file) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onerror = () => resolve('');
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => resolve('');
      image.onload = () => {
        const maxSide = 1280;
        const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) return resolve('');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const webp = canvas.toDataURL('image/webp', 0.78);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.78));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function fitMedia(image) {
  if (!image?.naturalWidth || !image?.naturalHeight) return;
  const ratio = Math.min(16 / 9, Math.max(3 / 4, image.naturalWidth / image.naturalHeight));
  image.style.aspectRatio = String(ratio);
  image.style.width = Math.round(510 * ratio) + 'px';
}

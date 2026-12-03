/**
 * Atur foto profil sebelum disimpan: geser foto dan perbesar (slider, cubit dua jari,
 * atau roda mouse) di dalam bingkai persegi. Lingkaran menunjukkan bagian yang tampil
 * di avatar. Hasilnya data URL persegi 640x640 (atau lebih kecil kalau fotonya kecil).
 */
import { icon, tutupDenganKembali, skalaLayar } from '../core/dom.js';

const SISI_HASIL = 640;
const MAKS_ZOOM = 4;

const bacaGambar = file => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => resolve({ img, url });
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak bisa dibaca')); };
  img.src = url;
});

/** Buka editor. Selesai dengan data URL, atau null kalau dibatalkan. */
export async function aturFoto(file) {
  const { img: sumber, url } = await bacaGambar(file);
  const w = sumber.naturalWidth, h = sumber.naturalHeight;

  const box = document.createElement('div');
  box.className = 'crop';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Atur foto profil');
  box.innerHTML = `
    <div class="crop-panel">
      <div class="crop-head">
        <button type="button" class="crop-batal" aria-label="Batal">${icon('close', 'material-icon')}</button>
        <h3>Atur foto</h3>
        <button type="button" class="button-primary crop-pakai">Pakai</button>
      </div>
      <div class="crop-stage"><img src="${url}" alt="" draggable="false"><span class="crop-ring" aria-hidden="true"></span></div>
      <p class="crop-hint">Geser foto untuk mengatur posisi</p>
      <label class="crop-zoom">${icon('zoom-in', 'material-icon')}<span class="visually-hidden">Perbesar</span>
        <input type="range" min="1" max="${MAKS_ZOOM}" step="0.01" value="1"></label>
    </div>`;
  document.body.append(box);

  const stage = box.querySelector('.crop-stage');
  const gambar = stage.querySelector('img');
  const slider = box.querySelector('input[type=range]');
  const z = skalaLayar;   // html memakai zoom di desktop

  // Keadaan: k = zoom (1 = foto pas menutupi bingkai), ox/oy = posisi pojok kiri atas foto dalam bingkai (px CSS).
  let F = stage.offsetWidth, k = 1, ox = 0, oy = 0;
  const skala = () => (F / Math.min(w, h)) * k;
  const batasi = () => {
    const s = skala();
    ox = Math.min(0, Math.max(F - w * s, ox));
    oy = Math.min(0, Math.max(F - h * s, oy));
  };
  const gambarUlang = () => {
    batasi();
    const s = skala();
    gambar.style.width = `${w * s}px`;
    gambar.style.height = `${h * s}px`;
    gambar.style.transform = `translate(${ox}px, ${oy}px)`;
    slider.value = String(k);
  };
  /** Zoom ke k baru dengan titik (px, py) dalam bingkai tetap di tempatnya. */
  const zoomKe = (kBaru, px = F / 2, py = F / 2) => {
    const sLama = skala();
    const fx = (px - ox) / sLama, fy = (py - oy) / sLama;
    k = Math.min(MAKS_ZOOM, Math.max(1, kBaru));
    const s = skala();
    ox = px - fx * s;
    oy = py - fy * s;
    gambarUlang();
  };
  const titik = event => {
    const kotak = stage.getBoundingClientRect();
    return { x: (event.clientX - kotak.left) / z(), y: (event.clientY - kotak.top) / z() };
  };

  ox = (F - w * skala()) / 2;
  oy = (F - h * skala()) / 2;
  gambarUlang();

  // Geser satu jari / mouse; cubit dua jari.
  const jari = new Map();
  let cubit = null;
  stage.addEventListener('pointerdown', event => {
    stage.setPointerCapture(event.pointerId);
    jari.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (jari.size === 2) {
      const [a, b] = [...jari.values()];
      cubit = { jarak: Math.hypot(a.x - b.x, a.y - b.y), k };
    }
    stage.classList.add('is-dragging');
  });
  stage.addEventListener('pointermove', event => {
    const lama = jari.get(event.pointerId);
    if (!lama) return;
    jari.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (jari.size === 1) {
      ox += (event.clientX - lama.x) / z();
      oy += (event.clientY - lama.y) / z();
      gambarUlang();
    } else if (jari.size === 2 && cubit) {
      const [a, b] = [...jari.values()];
      const kotak = stage.getBoundingClientRect();
      const tengah = { x: ((a.x + b.x) / 2 - kotak.left) / z(), y: ((a.y + b.y) / 2 - kotak.top) / z() };
      zoomKe(cubit.k * Math.hypot(a.x - b.x, a.y - b.y) / cubit.jarak, tengah.x, tengah.y);
    }
  });
  const jariLepas = event => {
    jari.delete(event.pointerId);
    if (jari.size < 2) cubit = null;
    if (!jari.size) stage.classList.remove('is-dragging');
  };
  stage.addEventListener('pointerup', jariLepas);
  stage.addEventListener('pointercancel', jariLepas);
  stage.addEventListener('wheel', event => {
    event.preventDefault();
    const t = titik(event);
    zoomKe(k * Math.exp(-event.deltaY / 400), t.x, t.y);
  }, { passive: false });
  slider.addEventListener('input', () => zoomKe(Number(slider.value)));

  // Ukuran bingkai bisa berubah (layar diputar / jendela diubah).
  const ro = new ResizeObserver(() => {
    const Fbaru = stage.offsetWidth;
    if (!Fbaru || Fbaru === F) return;
    const r = Fbaru / F;
    ox *= r; oy *= r; F = Fbaru;
    gambarUlang();
  });
  ro.observe(stage);

  const hasil = () => {
    const s = skala();
    const potong = F / s;                       // sisi potongan dalam px foto asli
    const N = Math.max(1, Math.min(SISI_HASIL, Math.round(potong)));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = N;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sumber, -ox / s, -oy / s, potong, potong, 0, 0, N, N);
    const webp = canvas.toDataURL('image/webp', 0.88);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.88);
  };

  return new Promise(resolve => {
    let selesai = false;
    const tutup = nilai => {
      if (selesai) return;
      selesai = true;
      document.removeEventListener('keydown', onKey, true);
      ro.disconnect();
      box.remove();
      URL.revokeObjectURL(url);
      lepasRiwayat();
      resolve(nilai);
    };
    // Tombol Kembali = Batal.
    const lepasRiwayat = tutupDenganKembali(() => tutup(null));
    // Fase capture: Esc tidak ikut menutup modal Edit profil di belakangnya.
    const onKey = event => {
      const geser = { ArrowLeft: [8, 0], ArrowRight: [-8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[event.key];
      if (event.key === 'Escape') tutup(null);
      else if (event.key === 'Enter' && event.target.tagName !== 'BUTTON') tutup(hasil());
      else if (geser && event.target !== slider) { ox += geser[0]; oy += geser[1]; gambarUlang(); }
      else return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    document.addEventListener('keydown', onKey, true);
    box.querySelector('.crop-batal').addEventListener('click', () => tutup(null));
    box.querySelector('.crop-pakai').addEventListener('click', () => tutup(hasil()));
    box.addEventListener('click', event => { if (event.target === box) tutup(null); });
    box.querySelector('.crop-pakai').focus();
  });
}

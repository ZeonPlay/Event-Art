/**
 * Daftar akun yang diikuti, dibuka dari angka "Mengikuti" di profil.
 * Tiap baris membuka profil akun itu; tombol di kanan untuk ikuti / berhenti mengikuti.
 */
import { api, kirim, hapus } from '../core/api.js';
import { sesi } from '../core/store.js';
import { escapeHtml, icon, lencana, avatarHtml, toast, tutupDenganKembali } from '../core/dom.js';
import { kerangka } from '../core/kerangka.js';
import { requireLogin } from './auth.js';

const tombolIkuti = akun => akun.diikuti
  ? `<button type="button" class="fl-follow" data-fl-ikuti="${akun.id}">Mengikuti</button>`
  : `<button type="button" class="fl-follow is-primary" data-fl-ikuti="${akun.id}">Ikuti</button>`;

function barisAkun(akun) {
  const diriSendiri = sesi.pengguna?.id === akun.id;
  return `<li class="fl-row">
    <a class="fl-user" href="#/u/${escapeHtml(akun.username)}" data-fl-buka="${escapeHtml(akun.username)}">
      ${avatarHtml(akun)}
      <span class="fl-text"><strong><span class="fl-name">${escapeHtml(akun.nama)}</span>${lencana(akun.peran)}</strong><small>@${escapeHtml(akun.username)}</small></span>
    </a>
    ${diriSendiri ? '' : tombolIkuti(akun)}
  </li>`;
}

/**
 * Buka daftar akun yang diikuti `pemilik` ({ username, nama }).
 * `diTutup(berubah)` dipanggil saat daftar ditutup; berubah = ada yang diikuti / berhenti diikuti.
 */
export async function bukaDaftarMengikuti(pemilik, diTutup = () => {}) {
  document.getElementById('followModal')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'followModal';
  backdrop.className = 'modal-backdrop open';
  backdrop.dataset.persistent = '1';   // ditutup oleh modul ini sendiri, bukan oleh closeAllModals
  const milikSaya = sesi.pengguna?.username === pemilik.username;
  backdrop.innerHTML = `
    <div class="modal fl-modal" role="dialog" aria-modal="true" aria-labelledby="flTitle">
      <div class="fl-head">
        <h3 id="flTitle">Mengikuti</h3>
        <button type="button" class="tk-close" aria-label="Tutup">${icon('close', 'material-icon')}</button>
      </div>
      <p class="fl-sub">${milikSaya ? 'Akun yang kamu ikuti' : `Akun yang diikuti @${escapeHtml(pemilik.username)}`}</p>
      <div class="fl-body">${kerangka('akun')}</div>
    </div>`;
  document.body.append(backdrop);
  const body = backdrop.querySelector('.fl-body');

  let berubah = false;
  let selesai = false;
  const tutup = async () => {
    if (selesai) return;
    selesai = true;
    document.removeEventListener('keydown', onKey, true);
    backdrop.remove();
    await lepasRiwayat();
    diTutup(berubah);
  };
  const lepasRiwayat = tutupDenganKembali(() => tutup());   // tombol Kembali menutup daftar
  // Fase capture: Esc ditangani di sini saja, tidak ikut menutup modal lain.
  const onKey = event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    tutup();
  };
  document.addEventListener('keydown', onKey, true);
  backdrop.querySelector('.tk-close').addEventListener('click', tutup);
  backdrop.querySelector('.tk-close').focus();

  backdrop.addEventListener('click', async event => {
    if (event.target === backdrop) return tutup();

    const buka = event.target.closest('[data-fl-buka]');
    if (buka) {
      event.preventDefault();
      // Buang dulu entri riwayat daftar ini, baru pindah ke profil akun yang dipilih.
      await tutup();
      window.EventArt.navigate('profile', true, buka.dataset.flBuka);
      return;
    }

    const tombol = event.target.closest('[data-fl-ikuti]');
    if (!tombol || !requireLogin('Masuk dulu untuk mengikuti akun.')) return;
    const akun = daftar.find(a => a.id === Number(tombol.dataset.flIkuti));
    tombol.disabled = true;
    try {
      await (akun.diikuti ? hapus : kirim)(`/pengguna/${akun.id}/ikuti`);
      akun.diikuti = !akun.diikuti;
      berubah = true;
      tombol.outerHTML = tombolIkuti(akun);
    } catch (error) {
      toast(error.message);
      tombol.disabled = false;
    }
  });

  let daftar = [];
  try {
    daftar = (await api(`/pengguna/${encodeURIComponent(pemilik.username)}/mengikuti`)).akun;
  } catch (error) {
    body.innerHTML = `<p class="fl-info">${escapeHtml(error.message)}</p>`;
    return;
  }
  if (selesai) return;
  body.innerHTML = daftar.length
    ? `<ul class="fl-list">${daftar.map(barisAkun).join('')}</ul>`
    : `<p class="fl-info">${milikSaya ? 'Kamu belum mengikuti siapa pun.' : 'Belum mengikuti siapa pun.'}</p>`;
}

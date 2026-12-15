/** Masuk, daftar akun, ganti kata sandi, dan keluar. */
import { kirim } from '../core/api.js';
import { sesi } from '../core/store.js';
import { escapeHtml, icon, toast } from '../core/dom.js';

function modal(id, title, bodyHtml, { closable = true } = {}) {
  document.getElementById(id)?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = id;
  backdrop.className = 'modal-backdrop open';
  backdrop.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="${id}Title"><div class="modal-head"><h3 id="${id}Title">${escapeHtml(title)}</h3>${closable ? `<button class="modal-close" type="button" data-close aria-label="Tutup">${icon('close')}</button>` : ''}</div><div class="modal-body">${bodyHtml}</div></div>`;
  backdrop.querySelector('[data-close]')?.addEventListener('click', () => backdrop.remove());
  if (!closable) backdrop.dataset.persistent = '1';
  document.body.append(backdrop);
  return backdrop;
}

const formMasuk = `<form data-auth="masuk">
  <div class="field"><label for="authLogin">Email atau username</label><input id="authLogin" required maxlength="120" autocomplete="username"></div>
  <div class="field"><label for="authSandi">Kata sandi</label><input id="authSandi" type="password" required autocomplete="current-password"></div>
  <button class="button-primary button-block" type="submit">Masuk</button>
  <p class="auth-switch">Belum punya akun? <button type="button" data-switch="daftar">Daftar</button></p>
</form>`;

const formDaftar = `<form data-auth="daftar">
  <div class="field"><label for="authNama">Nama</label><input id="authNama" required maxlength="60" autocomplete="name"></div>
  <div class="field"><label for="authUsername">Username</label><input id="authUsername" required maxlength="24" pattern="[A-Za-z0-9._]{3,24}" autocomplete="username"><small class="profile-field-hint">3–24 karakter: huruf, angka, titik, atau garis bawah.</small></div>
  <div class="field"><label for="authEmail">Email</label><input id="authEmail" type="email" required maxlength="120" autocomplete="email"></div>
  <div class="field"><label for="authSandiBaru">Kata sandi</label><input id="authSandiBaru" type="password" required minlength="8" autocomplete="new-password"><small class="profile-field-hint">Minimal 8 karakter.</small></div>
  <button class="button-primary button-block" type="submit">Buat akun</button>
  <p class="auth-setuju">Dengan mendaftar, kamu menyetujui <a href="#/panduan" target="_blank" rel="noopener">Panduan komunitas</a> dan <a href="#/privasi" target="_blank" rel="noopener">Kebijakan privasi</a>.</p>
  <p class="auth-switch">Sudah punya akun? <button type="button" data-switch="masuk">Masuk</button></p>
</form>`;

export function openAuth(mode = 'masuk', pesan = '') {
  const box = modal('authModal', mode === 'daftar' ? 'Buat akun EventArt' : 'Masuk ke EventArt',
    (pesan ? `<div class="notice">${escapeHtml(pesan)}</div>` : '') + (mode === 'daftar' ? formDaftar : formMasuk));
  box.querySelector('[data-switch]').addEventListener('click', event => openAuth(event.target.dataset.switch));
  const form = box.querySelector('form');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const tombol = form.querySelector('[type="submit"]');
    tombol.disabled = true;
    try {
      if (mode === 'daftar') {
        await kirim('/auth/daftar', {
          nama: form.querySelector('#authNama').value,
          username: form.querySelector('#authUsername').value,
          email: form.querySelector('#authEmail').value,
          kata_sandi: form.querySelector('#authSandiBaru').value
        });
      } else {
        await kirim('/auth/masuk', {
          login: form.querySelector('#authLogin').value,
          kata_sandi: form.querySelector('#authSandi').value
        });
      }
      location.reload();
    } catch (error) {
      toast(error.message);
      tombol.disabled = false;
    }
  });
  box.querySelector('input')?.focus();
}

export function openGantiSandi(wajib = false) {
  const box = modal('passwordModal', wajib ? 'Ganti kata sandi sementara' : 'Ganti kata sandi', `<form>
    ${wajib ? '<div class="notice">Akun ini memakai kata sandi sementara. Ganti dulu sebelum melanjutkan.</div>' : ''}
    <div class="field"><label for="pwLama">Kata sandi saat ini</label><input id="pwLama" type="password" required autocomplete="current-password"></div>
    <div class="field"><label for="pwBaru">Kata sandi baru</label><input id="pwBaru" type="password" required minlength="8" autocomplete="new-password"></div>
    <div class="field"><label for="pwUlang">Ulangi kata sandi baru</label><input id="pwUlang" type="password" required minlength="8" autocomplete="new-password"></div>
    <div class="form-actions">${wajib ? '<button class="button-secondary" type="button" data-logout>Keluar</button>' : ''}<button class="button-primary" type="submit">Simpan</button></div>
  </form>`, { closable: !wajib });
  box.querySelector('[data-logout]')?.addEventListener('click', logout);
  const form = box.querySelector('form');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const baru = form.querySelector('#pwBaru').value;
    if (baru !== form.querySelector('#pwUlang').value) return toast('Kata sandi baru tidak sama');
    try {
      await kirim('/auth/ganti-sandi', { sandi_lama: form.querySelector('#pwLama').value, sandi_baru: baru });
      toast('Kata sandi diganti');
      if (wajib) location.reload();
      else box.remove();
    } catch (error) {
      toast(error.message);
    }
  });
  box.querySelector('input')?.focus();
}

export async function logout() {
  await kirim('/auth/keluar').catch(() => {});
  location.href = location.pathname;
}

/** Dipanggil oleh api.js ketika server menolak karena status sesi. */
export function handleSessionError(error) {
  if (error.kode === 'BELUM_MASUK') openAuth('masuk', 'Masuk dulu untuk melanjutkan.');
  else if (error.kode === 'GANTI_SANDI') openGantiSandi(true);
  else if (error.kode === 'NONAKTIF') toast('Akunmu dinonaktifkan');
}

/** Tamu hanya boleh melihat. Kembalikan true kalau sudah masuk; kalau belum, buka form masuk. */
export function requireLogin(pesan = 'Masuk dulu untuk melanjutkan.') {
  if (sesi.pengguna) return true;
  openAuth('masuk', pesan);
  return false;
}

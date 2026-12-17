/** Masuk, daftar akun, ganti kata sandi, dan keluar. */
import { kirim } from '../core/api.js';
import { sesi } from '../core/store.js';
import { tombolGoogle } from './google.js';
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

/* ---------- Formulir dengan pesan salah di bawah kolomnya ---------- */

/** Satu kolom. Baris pesannya selalu ada, jadi formulir tidak bergeser saat pesannya muncul. */
const kolom = (nama, label, atribut, petunjuk = '') => {
  const sandi = atribut.includes('type="password"');
  return `<div class="field" data-kolom="${nama}"><label for="au-${nama}">${label}</label><div class="field-isi"><input id="au-${nama}" name="${nama}" aria-describedby="au-${nama}-pesan" ${atribut}>${sandi ? '<button type="button" class="field-lihat" aria-label="Lihat kata sandi" aria-pressed="false">Lihat</button>' : ''}</div><small class="field-pesan" id="au-${nama}-pesan" aria-live="polite" data-petunjuk="${petunjuk}">${petunjuk}</small></div>`;
};

const wajib = pesan => nilai => nilai ? '' : pesan;
const sandiBaru = nilai => !nilai ? 'Buat kata sandinya dulu' : nilai.length < 8 ? `Kurang ${8 - nilai.length} karakter lagi` : '';
/** Pesan salah tiap kolom; '' = sudah benar. Server tetap memeriksa ulang semuanya. */
const ATURAN = {
  login: wajib('Isi email atau username dulu'),
  kata_sandi: wajib('Isi kata sandinya dulu'),
  nama: wajib('Isi namamu dulu'),
  username(nilai) {
    const username = nilai.replace(/^@/, '');
    if (!username) return 'Isi username dulu';
    if (/\s/.test(username)) return 'Username tidak boleh pakai spasi';
    if (/[^a-z0-9._]/i.test(username)) return 'Hanya huruf, angka, titik, dan garis bawah';
    return username.length < 3 ? 'Minimal 3 karakter' : username.length > 16 ? 'Maksimal 16 karakter' : '';
  },
  email: nilai => !nilai ? 'Isi emailmu dulu' : !nilai.includes('@') ? 'Emailnya belum ada tanda @' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nilai) ? '' : 'Emailnya belum lengkap, contoh: nama@gmail.com',
  sandi_lama: wajib('Isi kata sandi yang sekarang dulu'),
  sandi_baru: sandiBaru
};

function tandaiKolom(form, nama, pesan) {
  const wadah = form.querySelector(`[data-kolom="${nama}"]`);
  if (!wadah) return false;
  const tulisan = wadah.querySelector('.field-pesan');
  wadah.classList.toggle('is-salah', !!pesan);
  wadah.querySelector('input').setAttribute('aria-invalid', String(!!pesan));
  tulisan.textContent = pesan || tulisan.dataset.petunjuk;
  return true;
}

/**
 * Pasang pemeriksaan ke formulir. `aturan` = { kolom: nilai => pesan }, `kirimkan(isi)` mengirim ke server.
 * Kolom diperiksa saat ditinggalkan, lalu pesannya hilang begitu isinya benar.
 */
function pasangFormulir(form, aturan, kirimkan) {
  form.noValidate = true;
  const tombol = form.querySelector('[type="submit"]');
  const umum = form.querySelector('.form-salah');
  const nilai = nama => { const input = form.elements[nama]; return input.autocomplete.includes('password') ? input.value : input.value.trim(); };
  const periksa = nama => { const pesan = aturan[nama](nilai(nama)); tandaiKolom(form, nama, pesan); return !pesan; };
  const fokusSalah = () => form.querySelector('.is-salah input')?.focus();
  form.addEventListener('focusout', event => { if (aturan[event.target.name] && event.target.value) periksa(event.target.name); });
  form.addEventListener('input', event => {
    umum.textContent = '';
    if (event.target.closest('.is-salah')) periksa(event.target.name);
  });
  form.addEventListener('click', event => {
    const lihat = event.target.closest('.field-lihat');
    if (!lihat) return;
    const input = lihat.previousElementSibling, buka = input.type === 'password';
    input.type = buka ? 'text' : 'password';
    lihat.textContent = buka ? 'Tutup' : 'Lihat';
    lihat.setAttribute('aria-pressed', String(buka));
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    umum.textContent = '';
    if (Object.keys(aturan).map(periksa).includes(false)) return fokusSalah();
    const label = tombol.textContent;
    tombol.disabled = true;
    tombol.textContent = 'Tunggu sebentar…';
    try {
      await kirimkan(Object.fromEntries(Object.keys(aturan).map(nama => [nama, nilai(nama)])));
    } catch (error) {
      tombol.disabled = false;
      tombol.textContent = label;
      const ditandai = Object.entries(error.isian || {}).filter(([nama, pesan]) => tandaiKolom(form, nama, pesan));
      if (ditandai.length) fokusSalah(); else umum.textContent = error.message;
    }
  });
}
const pilihAturan = (...nama) => Object.fromEntries(nama.map(n => [n, ATURAN[n]]));
const SALAH_UMUM = '<p class="form-salah" role="alert"></p>';

const FORM = {
  masuk: {
    judul: 'Masuk ke EventArt', alamat: '/auth/masuk', aturan: pilihAturan('login', 'kata_sandi'),
    isi: `${kolom('login', 'Email atau username', 'maxlength="120" autocomplete="username" autocapitalize="none" spellcheck="false"')}
      ${kolom('kata_sandi', 'Kata sandi', 'type="password" autocomplete="current-password"')}
      ${SALAH_UMUM}<button class="button-primary button-block" type="submit">Masuk</button>
      <p class="auth-switch">Belum punya akun? <button type="button" data-switch="daftar">Daftar</button></p>`
  },
  daftar: {
    judul: 'Buat akun EventArt', alamat: '/auth/daftar', aturan: { ...pilihAturan('nama', 'username', 'email'), kata_sandi: sandiBaru },
    isi: `${kolom('nama', 'Nama', 'maxlength="60" autocomplete="name"')}
      ${kolom('username', 'Username', 'maxlength="17" autocomplete="username" autocapitalize="none" spellcheck="false"', '3–16 karakter: huruf, angka, titik, atau garis bawah')}
      ${kolom('email', 'Email', 'type="email" maxlength="120" autocomplete="email"')}
      ${kolom('kata_sandi', 'Kata sandi', 'type="password" maxlength="200" autocomplete="new-password"', 'Minimal 8 karakter')}
      ${SALAH_UMUM}<button class="button-primary button-block" type="submit">Buat akun</button>
      <p class="auth-setuju">Dengan mendaftar, kamu menyetujui <a href="/syarat" target="_blank" rel="noopener">Syarat penggunaan</a>, <a href="/panduan" target="_blank" rel="noopener">Panduan komunitas</a>, dan <a href="/privasi" target="_blank" rel="noopener">Kebijakan privasi</a>.</p>
      <p class="auth-switch">Sudah punya akun? <button type="button" data-switch="masuk">Masuk</button></p>`
  }
};

export function openAuth(mode = 'masuk', pesan = '') {
  const { judul, alamat, aturan, isi } = FORM[mode] || FORM.masuk;
  const box = modal('authModal', judul, `${pesan ? `<p class="auth-pesan">${escapeHtml(pesan)}</p>` : ''}${tombolGoogle()}<form>${isi}</form>`);
  box.querySelector('.modal').classList.add('is-auth');
  box.querySelector('.modal-head').insertAdjacentHTML('afterbegin', '<img src="/assets/logo.svg" alt="" width="32" height="32">');
  box.querySelector('[data-switch]').addEventListener('click', event => openAuth(event.target.dataset.switch));
  pasangFormulir(box.querySelector('form'), aturan, async data => { await kirim(alamat, data); location.reload(); });
  box.querySelector('input').focus();
}

export function openGantiSandi(wajibGanti = false) {
  const punya = sesi.pengguna?.punya_sandi !== false;   // akun dari Google belum tentu punya
  const box = modal('passwordModal', wajibGanti ? 'Ganti kata sandi sementara' : punya ? 'Ganti kata sandi' : 'Buat kata sandi', `<form>
    ${wajibGanti ? '<div class="notice">Akun ini memakai kata sandi sementara. Ganti dulu sebelum melanjutkan.</div>' : ''}
    ${punya ? kolom('sandi_lama', 'Kata sandi saat ini', 'type="password" autocomplete="current-password"') : ''}
    ${kolom('sandi_baru', 'Kata sandi baru', 'type="password" maxlength="200" autocomplete="new-password"', 'Minimal 8 karakter')}
    ${kolom('ulang', 'Ulangi kata sandi baru', 'type="password" maxlength="200" autocomplete="new-password"')}
    ${SALAH_UMUM}<div class="form-actions">${wajibGanti ? '<button class="button-secondary" type="button" data-logout>Keluar</button>' : ''}<button class="button-primary" type="submit">Simpan</button></div>
  </form>`, { closable: !wajibGanti });
  box.querySelector('[data-logout]')?.addEventListener('click', logout);
  const form = box.querySelector('form');
  const ulang = nilai => !nilai ? 'Ketik sekali lagi kata sandi barunya' : nilai !== form.elements.sandi_baru.value ? 'Belum sama dengan kata sandi baru' : '';
  pasangFormulir(form, { ...pilihAturan(...(punya ? ['sandi_lama'] : []), 'sandi_baru'), ulang }, async ({ sandi_lama, sandi_baru }) => {
    await kirim('/auth/ganti-sandi', { sandi_lama, sandi_baru });
    toast(punya ? 'Kata sandi diganti' : 'Kata sandi dibuat');
    if (wajibGanti) return location.reload();
    sesi.pengguna.punya_sandi = true;
    box.remove();
    document.dispatchEvent(new CustomEvent('eventart:akun'));
  });
  box.querySelector('input').focus();
}

export async function logout() {
  await kirim('/auth/keluar').catch(() => {});
  location.href = '/';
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

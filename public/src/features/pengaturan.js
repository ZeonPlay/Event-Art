/** Halaman Pengaturan (/settings) dan daftar akun yang diblokir (/blokir). */
import { api, hapus } from '../core/api.js';
import { sesi, adalahAdmin } from '../core/store.js';
import { escapeHtml, icon, createElement, toast, confirmDialog, isiAvatar } from '../core/dom.js';
import { kerangka, gagalMuat } from '../core/kerangka.js';
import { openProfileEdit } from './profile.js';
import { logout, openGantiSandi, requireLogin } from './auth.js';
import { sambungkanGoogle } from './google.js';
import { aturTema, kepalaHalaman } from './navigation.js';
import { mulaiTutorial } from './tutorial.js';

const panah = icon('chevron', 'material-icon st-panah');
const ikon = nama => icon(nama, 'material-icon st-ikon');
const tautan = (halaman, gambar, label, isi = '') => `<li><a class="st-row" href="/${halaman}" data-buka="${halaman}">${ikon(gambar)}<span class="st-label">${label}</span>${isi}${panah}</a></li>`;
const aksi = (nama, gambar, label, nilai = '') => `<li><button class="st-row" type="button" data-aksi="${nama}">${ikon(gambar)}<span class="st-label">${label}</span>${nilai && `<span class="st-nilai">${nilai}</span>`}${panah}</button></li>`;
const grup = (judul, isi) => `<section class="st-grup" aria-label="${judul}"><h2>${judul}</h2><ul>${isi}</ul></section>`;

const AKSI = {
  edit: openProfileEdit,
  sandi: () => openGantiSandi(false),
  google: async () => {
    if (!sesi.pengguna.google) return sambungkanGoogle();
    if (!sesi.pengguna.punya_sandi) return toast('Buat kata sandi dulu, supaya kamu tetap bisa masuk');
    if (!await confirmDialog({ title: 'Putuskan Google', message: 'Setelah ini kamu masuk dengan email dan kata sandi.', confirmLabel: 'Putuskan' })) return;
    try { await hapus('/auth/google'); } catch (error) { return toast(error.message); }
    sesi.pengguna.google = false;
    renderPengaturan();
    toast('Google diputuskan');
  },
  verifikasi: () => window.EventArt.openVerification(),
  tutorial: () => mulaiTutorial('umum'),
  tutorialAcaraku: () => mulaiTutorial('penyelenggara'),
  tutorialAdmin: () => { location.href = '/admin/?tutorial'; },
  keluar: logout
};

// Kata sandi pertama baru dibuat: labelnya ikut berubah.
document.addEventListener('eventart:akun', () => renderPengaturan());

export function renderPengaturan() {
  const root = document.querySelector('[data-view-panel="settings"]');
  const p = sesi.pengguna;
  const tema = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  const pilihan = (nilai, label) => `<label><input class="visually-hidden" type="radio" name="tema" value="${nilai}" ${tema === nilai ? 'checked' : ''}><span>${label}</span></label>`;
  root.innerHTML = kepalaHalaman('Pengaturan', 'profile')
    + (p ? grup('Akun', aksi('edit', 'edit', 'Edit profil') + aksi('sandi', 'lock', p.punya_sandi ? 'Ganti kata sandi' : 'Buat kata sandi')
        + (sesi.google ? aksi('google', 'person', 'Masuk dengan Google', p.google ? 'Tersambung' : 'Sambungkan') : '')
        + tautan('blokir', 'block', 'Akun yang diblokir', '<span class="st-nilai" id="stBlokir"></span>')
        + (p.peran === 'pengguna' ? aksi('verifikasi', 'check-circle', 'Jadi penyelenggara') : '')) : '')
    + grup('Tampilan', `<li class="st-row">${ikon('moon')}<span class="st-label" id="stTema">Tema</span><div class="st-pilih" role="radiogroup" aria-labelledby="stTema">${pilihan('dark', 'Gelap')}${pilihan('light', 'Terang')}</div></li>`)
    + grup('Bantuan', aksi('tutorial', 'explore', 'Ulangi tutorial')
        + (p?.peran === 'penyelenggara' ? aksi('tutorialAcaraku', 'event', 'Tutorial penyelenggara') : '')
        + (adalahAdmin() ? aksi('tutorialAdmin', 'shield', 'Tutorial admin') : ''))
    + grup('Tentang', tautan('tentang', 'info', 'Tentang EventArt') + tautan('panduan', 'group', 'Panduan komunitas') + tautan('syarat', 'check-circle', 'Syarat penggunaan') + tautan('privasi', 'shield', 'Kebijakan privasi'))
    + (p ? `<div class="st-akhir"><button class="st-keluar" type="button" data-aksi="keluar">${icon('logout')}Keluar</button></div>`
      : '<div class="st-akhir st-tamu"><button class="button-secondary" type="button" data-auth-open="daftar">Daftar</button><button class="button-primary" type="button" data-auth-open="masuk">Masuk</button></div>');
  root.onclick = event => AKSI[event.target.closest('[data-aksi]')?.dataset.aksi]?.();
  root.onchange = event => { if (event.target.name === 'tema') aturTema(event.target.value); };
  if (p) {
    api('/saya/blokir').then(({ akun }) => {
      const jumlah = document.getElementById('stBlokir');
      if (jumlah) jumlah.textContent = akun.length || '';
    }).catch(() => { /* jumlahnya saja yang tidak tampil */ });
  }
}

export async function renderBlokir() {
  const root = document.querySelector('[data-view-panel="blokir"]');
  // Setelah membuka satu blokir, daftar lama dibiarkan sampai yang baru datang.
  const pemilik = String(sesi.pengguna?.id ?? '');
  if (root.dataset.pemilik !== pemilik || !root.querySelector('.st-blokir li')) {
    root.innerHTML = `${kepalaHalaman('Akun yang diblokir', 'settings')}<p class="st-ket">Kamu dan akun ini tidak bisa melihat postingan, komentar, dan acara satu sama lain.</p><div class="st-isi"></div>`;
  }
  root.dataset.pemilik = pemilik;
  if (!requireLogin()) return;
  const isi = root.querySelector('.st-isi');
  if (!isi.firstChild) isi.innerHTML = kerangka('akun');
  const kosong = pesan => isi.replaceChildren(createElement('p', 'st-kosong', escapeHtml(pesan)));
  let akun;
  try { ({ akun } = await api('/saya/blokir')); } catch (error) {
    if (isi.querySelector('.kerangka')) gagalMuat(isi, 'Daftarnya belum bisa dimuat.', renderBlokir);
    return toast(error.message);
  }
  const daftar = createElement('ul', 'st-blokir');
  if (!akun.length) return kosong('Belum ada akun yang kamu blokir.');
  akun.forEach(item => {
    const baris = createElement('li', '', `<span class="avatar"></span><span class="st-orang"><strong>${escapeHtml(item.nama)}</strong><small>@${escapeHtml(item.username)}</small></span><button class="button-secondary" type="button" aria-label="Buka blokir @${escapeHtml(item.username)}">Buka blokir</button>`);
    isiAvatar(baris.querySelector('.avatar'), item);
    baris.querySelector('button').addEventListener('click', async event => {
      event.currentTarget.disabled = true;
      try {
        await hapus(`/pengguna/${item.id}/blokir`);
        toast(`Blokir @${item.username} dibuka`);
        window.EventArt.refresh();
      } catch (error) { toast(error.message); baris.querySelector('button').disabled = false; }
    });
    daftar.append(baris);
  });
  isi.replaceChildren(daftar);
}

/**
 * Status sesi di browser. Semua data tersimpan di server (MariaDB);
 * di sini hanya akun yang sedang masuk dan data pendukung kecil.
 */
import { api } from './api.js';

export const ROLE_LABEL = {
  tamu: 'Tamu',
  pengguna: 'Pengguna',
  penyelenggara: 'Penyelenggara',
  admin: 'Admin',
  super_admin: 'Super Admin'
};

export const sesi = {
  pengguna: null,   // akun yang sedang masuk, atau null untuk tamu
  kategori: []      // [{ kode, nama }]
};

export async function muatSesi() {
  const { pengguna, google } = await api('/auth/saya');
  sesi.pengguna = pengguna;
  sesi.google = google;   // tombol Google hanya tampil kalau servernya sudah disetel
  return pengguna;
}

export async function muatKategori() {
  if (!sesi.kategori.length) sesi.kategori = (await api('/kategori')).kategori;
  return sesi.kategori;
}

export const currentMode = () => sesi.pengguna?.peran || 'tamu';
export const adalahSaya = id => !!sesi.pengguna && sesi.pengguna.id === id;
/** Akun admin tidak ikut acara; Super Admin boleh (spesifikasi bagian 4). */
export const bolehIkutAcara = () => currentMode() !== 'admin';
export const adalahAdmin = () => ['admin', 'super_admin'].includes(currentMode());

export function profileInitials(name) {
  return String(name || 'A').trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map(part => part[0]).join('').toUpperCase();
}

/** Warna avatar tetap per akun (kelas a1–a6 di feed.css). */
/**
 * Nama jenis pendaftaran untuk tiket masuk acara (bagian "Cara masuk" di formulir acara).
 * Jenis lain adalah lomba atau stan. Tanpa jenis ini, pengunjung bebas datang.
 */
export const NAMA_TIKET = 'Tiket masuk';

export const avatarClass = id => 'a' + ((Number(id) || 0) % 6 + 1);

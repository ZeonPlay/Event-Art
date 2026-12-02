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
  kategori: []      // [{ kode, nama, keterangan }]
};

export async function muatSesi() {
  const { pengguna } = await api('/auth/saya');
  sesi.pengguna = pengguna;
  return pengguna;
}

export async function muatKategori() {
  if (!sesi.kategori.length) sesi.kategori = (await api('/kategori')).kategori;
  return sesi.kategori;
}

export const currentMode = () => sesi.pengguna?.peran || 'tamu';
export const sudahMasuk = () => !!sesi.pengguna;
export const adalahSaya = id => !!sesi.pengguna && sesi.pengguna.id === id;
export const adalahAdmin = () => ['admin', 'super_admin'].includes(currentMode());

export function profileInitials(name) {
  return String(name || 'A').trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map(part => part[0]).join('').toUpperCase();
}

/** Warna avatar tetap per akun (kelas a1–a6 di feed.css). */
export const avatarClass = id => 'a' + ((Number(id) || 0) % 6 + 1);

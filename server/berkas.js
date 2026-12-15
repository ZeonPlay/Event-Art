import { copyFile, mkdir, writeFile, unlink } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { galat } from './galat.js';

/**
 * Berkas unggahan disimpan sebagai file di folder uploads/, database hanya
 * menyimpan path relatifnya (spesifikasi bagian 11).
 *   uploads/publik/...  bisa dibuka siapa saja (foto postingan, poster, QRIS)
 *   uploads/privat/...  hanya lewat /api/berkas dengan pemeriksaan hak akses
 *                       (bukti bayar, bukti verifikasi, jawaban berkas)
 */
export const FOLDER_UNGGAHAN = path.resolve(process.env.UPLOAD_DIR || 'uploads');

const JENIS = {
  jpg:  { mime: 'image/jpeg',      cocok: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png:  { mime: 'image/png',       cocok: b => b.subarray(0, 4).toString('hex') === '89504e47' },
  webp: { mime: 'image/webp',      cocok: b => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' },
  gif:  { mime: 'image/gif',       cocok: b => b.subarray(0, 3).toString() === 'GIF' },
  pdf:  { mime: 'application/pdf', cocok: b => b.subarray(0, 4).toString() === '%PDF' }
};
const GAMBAR = ['jpg', 'png', 'webp', 'gif'];

/**
 * Simpan berkas dari data URL (base64). Jenis berkas ditentukan dari isi
 * berkas (magic bytes), bukan dari nama atau MIME yang dikirim browser.
 */
export async function simpanDataUrl(dataUrl, { folder, privat = false, awalan = '', bolehPdf = false, maksMb = 5, label = 'Berkas' }) {
  const cocok = /^data:[\w/+.-]+;base64,(.+)$/s.exec(String(dataUrl || ''));
  if (!cocok) throw galat(400, `${label} tidak bisa dibaca`);
  const isi = Buffer.from(cocok[1], 'base64');
  if (isi.length > maksMb * 1024 * 1024) throw galat(400, `${label} maksimal ${maksMb} MB`);
  const izinkan = bolehPdf ? [...GAMBAR, 'pdf'] : GAMBAR;
  const ekstensi = izinkan.find(kunci => JENIS[kunci].cocok(isi));
  if (!ekstensi) throw galat(400, `${label} harus berupa gambar${bolehPdf ? ' atau PDF' : ''}`);

  const relatif = path.posix.join(privat ? 'privat' : 'publik', folder, `${awalan}${randomBytes(12).toString('hex')}.${ekstensi}`);
  const tujuan = path.join(FOLDER_UNGGAHAN, relatif);
  await mkdir(path.dirname(tujuan), { recursive: true });
  await writeFile(tujuan, isi);
  return relatif;
}

/** Hapus berkas unggahan dari disk. Berkas yang sudah tidak ada diabaikan. */
export async function hapusBerkas(relatif) {
  if (!relatif) return;
  const tujuan = path.resolve(FOLDER_UNGGAHAN, relatif);
  if (!tujuan.startsWith(FOLDER_UNGGAHAN + path.sep)) return;   // jaga-jaga: hanya di dalam folder unggahan
  await unlink(tujuan).catch(error => { if (error.code !== 'ENOENT') console.error('Gagal menghapus berkas', relatif, error.message); });
}

/**
 * Jalankan `fungsi(simpan)`, dengan `simpan` = simpanDataUrl. Kalau fungsinya gagal,
 * semua berkas yang sudah disimpan lewat `simpan` dihapus lagi, jadi tidak ada berkas yatim.
 */
export async function denganBerkas(fungsi) {
  const tersimpan = [];
  const simpan = async (...argumen) => {
    const relatif = await simpanDataUrl(...argumen);
    tersimpan.push(relatif);
    return relatif;
  };
  try {
    return await fungsi(simpan);
  } catch (error) {
    await Promise.all(tersimpan.map(hapusBerkas));
    throw error;
  }
}

/**
 * Salin berkas ke folder lain ('privat' atau 'publik') dan kembalikan path barunya. Dipakai saat admin
 * menyembunyikan atau menampilkan lagi postingan; berkas lamanya dihapus pemanggil setelah database tersimpan.
 */
export async function salinKe(folder, relatif) {
  if (!relatif || relatif.startsWith(`${folder}/`)) return relatif;
  const baru = relatif.replace(/^(publik|privat)(?=\/)/, folder);
  const tujuan = path.join(FOLDER_UNGGAHAN, baru);
  await mkdir(path.dirname(tujuan), { recursive: true });
  await copyFile(path.join(FOLDER_UNGGAHAN, relatif), tujuan).catch(error => { if (error.code !== 'ENOENT') throw error; });
  return baru;
}

/** Path di database -> URL untuk browser. */
export function urlBerkas(relatif) {
  if (!relatif) return null;
  return relatif.startsWith('privat/') ? `/api/berkas/${relatif}` : `/uploads/${relatif}`;
}

export function mimeDari(relatif) {
  const ekstensi = path.extname(relatif).slice(1);
  return JENIS[ekstensi]?.mime || 'application/octet-stream';
}

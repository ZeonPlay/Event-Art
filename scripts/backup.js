/**
 * Backup database dan folder unggahan menjadi satu berkas .tar.gz.
 *   npm run backup
 * Disimpan di ~/Backup-EventArt (ubah lewat BACKUP_DIR di .env). Isinya data pribadi
 * pengguna, jadi hanya bisa dibaca pemilik laptop dan jangan dimasukkan ke git.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createWriteStream } from 'node:fs';
import { access, mkdir, mkdtemp, rename, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

process.umask(0o077);
const tujuan = path.resolve(process.env.BACKUP_DIR || path.join(homedir(), 'Backup-EventArt'));
const unggahan = path.resolve(process.env.UPLOAD_DIR || 'uploads');
const d = new Date();
const dua = n => String(n).padStart(2, '0');
const cap = `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}_${dua(d.getHours())}${dua(d.getMinutes())}${dua(d.getSeconds())}`;

async function jalankan(perintah, argumen, { env, keluaran, peringatan = [] } = {}) {
  const proses = spawn(perintah, argumen, {
    env: { ...process.env, ...env }, stdio: ['ignore', keluaran ? 'pipe' : 'ignore', 'inherit']
  });
  const selesai = once(proses, 'close');
  if (keluaran) await Promise.all([selesai, pipeline(proses.stdout, createWriteStream(keluaran))]);
  const [kode] = await selesai;
  if (peringatan.includes(kode)) return kode;
  if (kode !== 0) throw new Error(`${perintah} gagal (kode ${kode})`);
}

await mkdir(tujuan, { recursive: true, mode: 0o700 });
const sementara = await mkdtemp(path.join(tujuan, '.proses-'));
try {
  // Kata sandi lewat variabel lingkungan supaya tidak terlihat di daftar proses.
  await jalankan('mariadb-dump', [
    `--host=${process.env.DB_HOST || '127.0.0.1'}`, `--port=${process.env.DB_PORT || 3306}`,
    `--user=${process.env.DB_USER || 'eventart'}`,
    '--single-transaction', '--quick', '--no-tablespaces', '--default-character-set=utf8mb4',
    process.env.DB_NAME || 'eventart'
  ], { env: { MYSQL_PWD: process.env.DB_PASSWORD || '' }, keluaran: path.join(sementara, 'eventart.sql') });

  const isi = ['-C', sementara, 'eventart.sql'];
  if (await access(unggahan).then(() => true, () => false)) {
    isi.push(`--transform=s,^${path.basename(unggahan)},uploads,`, '-C', path.dirname(unggahan), path.basename(unggahan));
  }
  const arsip = path.join(sementara, 'arsip.tar.gz');
  // Kode 1 = ada berkas yang berubah selagi dibaca (mis. seseorang sedang mengunggah). Arsipnya tetap utuh.
  if (await jalankan('tar', ['-czf', arsip, ...isi], { peringatan: [1] }) === 1) {
    console.warn('! Ada unggahan yang berubah selama backup. Jalankan sekali lagi kalau ingin yang paling baru.');
  }

  // Nama akhir baru dipakai setelah arsip utuh, jadi backup setengah jadi tidak pernah tersisa.
  const hasil = path.join(tujuan, `eventart-${cap}.tar.gz`);
  await rename(arsip, hasil);
  console.log(`✓ Backup selesai: ${hasil} (${((await stat(hasil)).size / 1048576).toFixed(1)} MB)`);
  console.log('  Salin juga ke flashdisk atau penyimpanan lain, supaya aman kalau laptop rusak.');
} catch (error) {
  console.error(`Backup GAGAL: ${error.code === 'ENOENT' ? `${error.path || 'berkas'} tidak ditemukan` : error.message}`);
  process.exitCode = 1;
} finally {
  await rm(sementara, { recursive: true, force: true });
}

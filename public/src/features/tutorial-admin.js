/**
 * Isi tutorial Area admin. Mesinnya di pemandu.js. Muncul sendiri sekali, diulang dari Pengaturan di situs
 * utama, atau dibuka paksa lewat /admin/?tutorial. Pengguna hanya disuruh menekan menu: tombol tindakan
 * (Setujui, Nonaktifkan, dst.) cuma disorot dan tidak bisa tertekan selama tutorial.
 */
import { sesi } from '../core/store.js';
import { bolehOtomatis, cari, jalankanTutorial, permintaanTutorial, tampak } from './pemandu.js';

const menu = nama => tampak(`.adm-nav [data-id="${nama}"]`);
const bukaMenu = nama => { if (!cari(`.adm-nav [data-id="${nama}"].active`)) menu(nama)?.click(); };
/** Pencari di dalam menu `nama`, setelah isinya selesai dimuat. Pemilih dicoba berurutan. */
const di = (nama, ...pemilih) => () => {
  if (!cari(`.adm-nav [data-id="${nama}"].active`) || cari('#adminMain .kerangka')) return null;
  for (const p of pemilih) { const el = tampak(`#adminMain ${p}`); if (el) return el; }
  return null;
};
const ANTREAN = '.adm-case:not(.is-selesai)';

const langkahAdmin = () => {
  const superAdmin = sesi.pengguna.peran === 'super_admin';
  return [
    { emosi: 'sapa', sebelum: () => bukaMenu('verifikasi'), teks: `Halo, ${sesi.pengguna.nama.trim().split(/\s+/)[0]}! Selamat datang di Area admin.` },
    { sasaran: () => tampak('.adm-nav'), teks: 'Semua tugasmu ada di menu ini. Kalau ada angkanya, berarti ada yang belum ditangani.' },
    { sasaran: di('verifikasi', ANTREAN, '.adm-case', '.adm-empty'), tunggu: 8000, teks: 'Ini Verifikasi. Akun yang ingin jadi penyelenggara mengajukan diri ke sini. Cek deskripsi dan bukti kegiatannya dulu.' },
    { kalau: () => cari(`#adminMain ${ANTREAN} .adm-actions`), sasaran: di('verifikasi', `${ANTREAN} .adm-actions`), teks: 'Lalu putuskan dari tombol ini. Hati-hati, yang ditolak permanen tidak bisa mengajukan lagi.' },
    { kalau: () => !cari(`#adminMain ${ANTREAN} .adm-actions`), emosi: 'mikir', teks: 'Kalau ada pengajuan baru, kamu bisa menyetujui atau menolaknya. Yang ditolak permanen tidak bisa mengajukan lagi.' },
    { emosi: 'ide', teks: 'Setiap keputusan wajib disertai alasan, dan alasannya tercatat. Jadi tulis yang jelas, ya.' },
    { sasaran: () => menu('laporan'), tekan: true, teks: 'Sekarang tekan Laporan!' },
    { sasaran: di('laporan', ANTREAN, '.adm-case', '.adm-empty'), tunggu: 8000, teks: 'Postingan yang dilaporkan pengguna masuk ke sini. Sembunyikan kalau melanggar, atau tutup laporannya kalau tidak.' },
    { sasaran: () => menu('akun'), tekan: true, teks: 'Berikutnya, tekan Akun.' },
    { sasaran: di('akun', '#cariAkun'), tunggu: 8000, emosi: 'ide', teks: 'Cari siapa pun dari nama, username, atau emailnya.' },
    { sasaran: di('akun', '.adm-table-wrap', '.adm-empty'), teks: 'Akun yang melanggar bisa dinonaktifkan: tidak bisa masuk, dan postingannya disembunyikan. Nanti bisa diaktifkan lagi.' },
    { sasaran: () => menu('log'), tekan: true, teks: 'Lalu tekan Log moderasi.' },
    { sasaran: di('log', '.adm-table-wrap', '.adm-empty'), tunggu: 8000, teks: 'Semua tindakan admin tercatat di sini: siapa, kapan, dan apa alasannya.' },
    ...(superAdmin ? [
      { sasaran: () => menu('admin'), tekan: true, teks: 'Terakhir, menu khusus Super Admin. Tekan Admin!' },
      { sasaran: di('admin', '.adm-form'), tunggu: 8000, teks: 'Angkat admin baru dari sini. Pilih orang yang kamu percaya, ya.' }
    ] : []),
    { emosi: 'semangat', pesta: true, sebelum: () => bukaMenu('verifikasi'), teks: 'Selesai! Terima kasih sudah menjaga EventArt. Selamat bertugas!', pilihan: [['Mulai bertugas']] }
  ];
};

/** Dipanggil sekali dari admin.js, setelah halaman admin tampil untuk akun yang berhak. */
export function pasangTutorialAdmin() {
  const diminta = permintaanTutorial() !== null && !cari('.modal-backdrop.open');
  if (diminta || bolehOtomatis('admin')) jalankanTutorial('admin', langkahAdmin, 'buka Pengaturan di EventArt lalu Tutorial admin');
}

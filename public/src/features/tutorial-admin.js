/**
 * Isi tutorial Area admin. Mesinnya di pemandu.js. Muncul sendiri sekali, diulang dari Pengaturan di situs
 * utama, atau dibuka paksa lewat /admin/?tutorial. Pengguna menyetujui, menyembunyikan, dan menonaktifkan
 * sungguhan, tapi pada data latihan (latihan.js): tidak ada yang dikirim ke server.
 */
import { sesi } from '../core/store.js';
import { mulaiLatihan, selesaiLatihan } from './latihan.js';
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

const dialogAlasan = () => cari('#reasonText');
/** Dua langkah yang selalu mengikuti tombol tindakan: alasan diisikan maskot, lalu pengguna menekan konfirmasinya. */
const isiAlasan = (alasan, teks, tombol) => [
  {
    kalau: dialogAlasan, sasaran: () => dialogAlasan()?.closest('.modal'), emosi: 'ide', teks,
    async aksi(bantu) { await bantu.jeda(1200); await bantu.isi('#reasonText', alasan); }
  },
  { kalau: dialogAlasan, sasaran: () => dialogAlasan()?.closest('form').querySelector('[type="submit"]'), tekan: true, teks: tombol }
];

const langkahAdmin = () => {
  const superAdmin = sesi.pengguna.peran === 'super_admin';
  return [
    { emosi: 'sapa', sebelum: () => bukaMenu('verifikasi'), teks: `Halo, ${sesi.pengguna.nama.trim().split(/\s+/)[0]}! Selamat datang di Area admin.` },
    { emosi: 'semangat', teks: 'Kita latihan dulu, yuk! Semua akun dan laporannya cuma contoh, jadi tekan saja. Data asli tidak berubah.' },
    { sasaran: () => tampak('.adm-nav'), teks: 'Semua tugasmu ada di menu ini. Kalau ada angkanya, berarti ada yang belum ditangani.' },

    { sasaran: di('verifikasi', ANTREAN), tunggu: 8000, teks: 'Ini Verifikasi. Akun yang ingin jadi penyelenggara mengajukan diri ke sini. Cek deskripsi dan bukti kegiatannya dulu.' },
    { sasaran: di('verifikasi', `${ANTREAN} [data-keputusan="disetujui"]`), tekan: true, teks: 'Yang ini meyakinkan, buktinya jelas. Tekan Setujui!' },
    ...isiAlasan('Bukti kegiatannya jelas', 'Setiap keputusan wajib ada alasannya. Aku tuliskan contohnya, ya.', 'Alasannya sudah ada. Tekan Setujui.'),
    { sasaran: di('verifikasi', '.adm-case.is-selesai'), tunggu: 4000, emosi: 'senang', teks: 'Beres! Sekarang akunnya bisa membuat acara. Kalau ragu, kamu bisa menolak. Yang ditolak permanen tidak bisa mengajukan lagi.' },

    { sasaran: () => menu('laporan'), tekan: true, teks: 'Sekarang tekan Laporan!' },
    { sasaran: di('laporan', ANTREAN), tunggu: 8000, emosi: 'marah', teks: 'Lihat ini! Ada yang menipu dan meminta kode OTP. Untung ada yang melapor.' },
    { sasaran: di('laporan', `${ANTREAN} [data-tindakan="sembunyikan"]`), tekan: true, teks: 'Jelas melanggar. Tekan Sembunyikan postingan!' },
    ...isiAlasan('Penipuan, meminta kode OTP', 'Tulis alasannya dengan jelas, supaya admin lain paham.', 'Sekarang konfirmasi.'),
    { sasaran: di('laporan', '.adm-case.is-selesai', '.adm-case'), tunggu: 4000, emosi: 'senang', teks: 'Postingannya sudah tidak tampil. Kalau laporannya keliru, pilih Tutup tanpa tindakan.' },

    { sasaran: () => menu('akun'), tekan: true, teks: 'Akunnya juga perlu ditindak. Tekan Akun.' },
    {
      sasaran: di('akun', '#cariAkun'), tunggu: 8000, emosi: 'ide', teks: 'Cari dari nama, username, atau emailnya. Aku carikan penipu tadi!',
      async aksi(bantu) { await bantu.jeda(1300); await bantu.isi('#cariAkunInput', 'promo'); cari('#cariAkun')?.requestSubmit(); }
    },
    { sasaran: di('akun', '[data-action="status"][data-aktif="0"]'), tunggu: 4000, tekan: true, teks: 'Ketemu! Tekan Nonaktifkan.' },
    ...isiAlasan('Akun dipakai untuk menipu', 'Alasannya lagi. Ini berlaku untuk semua tindakan.', 'Tekan untuk menonaktifkan.'),
    { sasaran: di('akun', '.adm-table-wrap'), tunggu: 4000, teks: 'Akunnya tidak bisa masuk lagi, dan postingannya disembunyikan. Kalau ternyata keliru, bisa diaktifkan lagi.' },

    { sasaran: () => menu('log'), tekan: true, teks: 'Lalu tekan Log moderasi.' },
    { sasaran: di('log', '.adm-table-wrap'), tunggu: 8000, emosi: 'kaget', teks: 'Nah, keputusanmu tadi tercatat semua di sini: siapa, kapan, dan apa alasannya.' },
    ...(superAdmin ? [
      { sasaran: () => menu('admin'), tekan: true, teks: 'Terakhir, menu khusus Super Admin. Tekan Admin!' },
      {
        sasaran: di('admin', '.adm-form'), tunggu: 8000, teks: 'Angkat admin baru dari sini: cari akunnya, lalu tekan Jadikan admin. Pilih orang yang kamu percaya, ya.',
        async aksi(bantu) { await bantu.jeda(1800); await bantu.isi('#cariCalonInput', 'sasa'); cari('#cariCalon')?.requestSubmit(); }
      }
    ] : []),
    { emosi: 'semangat', pesta: true, sebelum: () => bukaMenu('verifikasi'), teks: 'Selesai! Data latihannya aku bereskan, sekarang giliran yang asli. Selamat bertugas!', pilihan: [['Mulai bertugas']] }
  ];
};

/**
 * Dipanggil sekali dari admin.js, setelah halaman admin tampil untuk akun yang berhak.
 * `muatUlang` mengosongkan pencarian, lalu memuat antrean dan menu yang sedang terbuka.
 */
export function pasangTutorialAdmin(muatUlang) {
  const diminta = permintaanTutorial() !== null && !cari('.modal-backdrop.open');
  if (!diminta && !bolehOtomatis('admin')) return;
  jalankanTutorial('admin', langkahAdmin, {
    siapkan: () => { mulaiLatihan(); return muatUlang(); },
    bereskan: () => { selesaiLatihan(); return muatUlang(); },
    ulang: 'buka Pengaturan di EventArt lalu Tutorial admin'
  });
}

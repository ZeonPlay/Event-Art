/**
 * Isi tutorial Area admin. Mesinnya di pemandu.js. Muncul sendiri sekali, diulang dari Pengaturan di situs
 * utama, atau dibuka paksa lewat /admin/?tutorial. Pengguna menyetujui, menyembunyikan, dan menonaktifkan
 * sungguhan, tapi pada data latihan (latihan.js): tidak ada yang dikirim ke server.
 */
import { sesi } from '../core/store.js';
import { mulaiLatihan, selesaiLatihan } from './latihan.js';
import { bolehOtomatis, cari, isiAlasan, jalankanTutorial, permintaanTutorial, semua, tampak } from './pemandu.js';

const menu = nama => tampak(`.adm-nav [data-id="${nama}"]`);
const bukaMenu = nama => { if (!cari(`.adm-nav [data-id="${nama}"].active`)) menu(nama)?.click(); };
/** Pencari di dalam menu `nama`, setelah isinya selesai dimuat. Pemilih dicoba berurutan. */
const di = (nama, ...pemilih) => () => {
  if (!cari(`.adm-nav [data-id="${nama}"].active`) || cari('#adminMain .kerangka')) return null;
  for (const p of pemilih) { const el = tampak(`#adminMain ${p}`); if (el) return el; }
  return null;
};
const ANTREAN = '.adm-case:not(.is-selesai)';

/** Pencari di dalam kartu pengajuan atau laporan yang memuat `teks`. Tanpa pemilih = kartunya. */
const kartu = (nama, teks, pemilih) => () => {
  if (!di(nama, '.adm-case')()) return null;
  const el = semua('#adminMain .adm-case').find(k => k.textContent.includes(teks));
  return (pemilih ? el?.querySelector(pemilih) : el) || null;
};
/** Baris akun di tabel. */
const baris = (nama, teks, pemilih) => () => {
  if (!di(nama, '.adm-table')()) return null;
  const el = semua('#adminMain .adm-table tbody tr').find(k => k.textContent.includes(teks));
  return (pemilih ? el?.querySelector(pemilih) : el) || null;
};
const cariAkun = kata => async bantu => { await bantu.jeda(500); await bantu.isi('#cariAkunInput', kata); cari('#cariAkun')?.requestSubmit(); };

const langkahAdmin = () => {
  const superAdmin = sesi.pengguna.peran === 'super_admin';
  return [
    { emosi: 'sapa', sebelum: () => bukaMenu('verifikasi'), teks: `Halo, ${sesi.pengguna.nama.trim().split(/\s+/)[0]}! Selamat datang di Area admin.` },
    { emosi: 'semangat', teks: 'Kita latihan dulu, yuk! Semua akun dan laporannya cuma contoh, jadi tekan saja. Data asli tidak berubah.' },
    { sasaran: () => tampak('.adm-nav'), teks: 'Semua tugasmu ada di menu ini. Kalau ada angkanya, berarti ada yang belum ditangani.' },

    { sasaran: di('verifikasi', ANTREAN), tunggu: 8000, teks: 'Ini Verifikasi. Akun yang ingin jadi penyelenggara mengajukan diri ke sini. Cek deskripsi dan bukti kegiatannya dulu.' },
    { sasaran: di('verifikasi', `${ANTREAN} [data-keputusan="disetujui"]`), tekan: true, teks: 'Yang ini meyakinkan, buktinya jelas. Tekan Setujui!' },
    ...isiAlasan('Bukti kegiatannya jelas', 'Setiap keputusan wajib ada alasannya. Aku tuliskan contohnya, ya.', 'Alasannya sudah ada. Tekan Setujui.'),
    { sasaran: di('verifikasi', '.adm-case.is-selesai'), tunggu: 4000, emosi: 'senang', teks: 'Beres! Sekarang akunnya bisa membuat acara.' },
    { sasaran: kartu('verifikasi', 'dimaspratama'), emosi: 'bingung', teks: 'Bagaimana kalau buktinya tidak jelas? Yang ini fotonya buram dan ceritanya cuma satu kalimat.' },
    { sasaran: kartu('verifikasi', 'dimaspratama', '[data-keputusan="ditolak"]'), tekan: true, teks: 'Jangan dipaksakan. Tekan Tolak.' },
    ...isiAlasan('Foto buktinya buram, kirim yang lebih jelas', 'Tulis apa yang kurang, karena pemohonnya bisa membaca alasan ini.', 'Tekan Tolak.'),
    { sasaran: kartu('verifikasi', 'dimaspratama', '.adm-reason'), tunggu: 4000, emosi: 'senang', teks: 'Pemohonnya boleh mengajukan lagi setelah buktinya diperbaiki.' },
    { sasaran: kartu('verifikasi', 'promo.kilat'), emosi: 'marah', teks: 'Kalau yang ini? Minta kode OTP ke peserta! Ini jelas penipuan.' },
    { sasaran: kartu('verifikasi', 'promo.kilat', '[data-keputusan="ditolak_permanen"]'), tekan: true, teks: 'Untuk yang seperti ini, tekan Tolak permanen.' },
    ...isiAlasan('Penipuan, meminta kode OTP peserta', 'Alasannya harus kuat, karena akun ini tidak akan bisa mengajukan lagi.', 'Tekan Tolak permanen.'),
    { sasaran: kartu('verifikasi', 'promo.kilat', '.adm-reason'), tunggu: 4000, emosi: 'ide', teks: 'Pengajuan yang sudah ditinjau tidak bisa diubah. Jadi kalau masih ragu, pilih Tolak biasa.' },

    { sasaran: () => menu('laporan'), tekan: true, teks: 'Sekarang tekan Laporan!' },
    { sasaran: kartu('laporan', 'promo.kilat'), tunggu: 8000, emosi: 'marah', teks: 'Lihat ini! Ada yang menipu dan meminta kode OTP. Untung ada yang melapor.' },
    { sasaran: kartu('laporan', 'promo.kilat', '[data-tindakan="sembunyikan"]'), tekan: true, teks: 'Jelas melanggar. Tekan Sembunyikan postingan!' },
    ...isiAlasan('Penipuan, meminta kode OTP', 'Tulis alasannya dengan jelas, supaya admin lain paham.', 'Sekarang konfirmasi.'),
    { sasaran: kartu('laporan', 'promo.kilat'), tunggu: 4000, emosi: 'senang', teks: 'Postingannya sudah tidak tampil lagi untuk umum.' },
    { sasaran: kartu('laporan', 'Gambarnya jelek'), emosi: 'bingung', teks: 'Bagaimana kalau laporannya iseng? Yang ini dilaporkan cuma karena "gambarnya jelek".' },
    { sasaran: kartu('laporan', 'Gambarnya jelek', '[data-tindakan="tutup"]'), tekan: true, teks: 'Selera bukan pelanggaran. Tekan Tutup tanpa tindakan.' },
    ...isiAlasan('Tidak melanggar, hanya soal selera', 'Menutup laporan juga perlu alasan.', 'Tekan untuk menutupnya.'),
    { sasaran: kartu('laporan', 'Membawa senjata'), tunggu: 4000, emosi: 'kaget', teks: 'Yang ini dilaporkan membawa senjata tajam. Bahaya! Sembunyikan dulu, yuk.' },
    { sasaran: kartu('laporan', 'Membawa senjata', '[data-tindakan="sembunyikan"]'), tekan: true, teks: 'Tekan Sembunyikan postingan.' },
    ...isiAlasan('Membawa senjata tajam', 'Aku tuliskan alasannya.', 'Konfirmasi, ya.'),
    { sasaran: kartu('laporan', 'Membawa senjata', '.adm-quote'), tunggu: 4000, emosi: 'kaget', teks: 'Eh, tunggu! Baca lagi: pedangnya dari busa! Kita salah menyembunyikan. Bagaimana, dong?' },
    { sasaran: kartu('laporan', 'Membawa senjata', '[data-tindakan="tampilkan"]'), tekan: true, emosi: 'ide', teks: 'Tenang, bisa dibatalkan. Tekan Tampilkan lagi!' },
    ...isiAlasan('Keliru, ternyata properti dari busa', 'Akui saja kelirunya di alasan.', 'Tekan Tampilkan lagi.'),
    { sasaran: kartu('laporan', 'Membawa senjata'), tunggu: 4000, emosi: 'senang', teks: 'Postingannya tampil lagi seperti semula. Pelajarannya: baca sampai habis sebelum bertindak, ya.' },

    { sasaran: () => menu('akun'), tekan: true, teks: 'Akunnya juga perlu ditindak. Tekan Akun.' },
    {
      sasaran: di('akun', '#cariAkun'), tunggu: 8000, emosi: 'ide', teks: 'Cari dari nama, username, atau emailnya. Aku carikan penipu tadi!',
      aksi: cariAkun('promo')
    },
    { sasaran: di('akun', '[data-action="status"][data-aktif="0"]'), tunggu: 4000, tekan: true, teks: 'Ketemu! Tekan Nonaktifkan.' },
    ...isiAlasan('Akun dipakai untuk menipu', 'Alasannya lagi. Ini berlaku untuk semua tindakan.', 'Tekan untuk menonaktifkan.'),
    { sasaran: di('akun', '.adm-table-wrap'), tunggu: 4000, teks: 'Akunnya tidak bisa masuk lagi, dan postingannya disembunyikan.' },
    { sasaran: di('akun', '#cariAkun'), emosi: 'bingung', teks: 'Bagaimana kalau ada yang keliru dinonaktifkan? Lala protes karena akunnya mati padahal tidak salah. Kita cari.', aksi: cariAkun('lala') },
    { sasaran: baris('akun', 'lalakirana', '[data-aktif="1"]'), tunggu: 4000, tekan: true, teks: 'Ini dia. Tekan Aktifkan lagi!' },
    ...isiAlasan('Salah orang, akunnya tidak melanggar', 'Tulis alasannya.', 'Tekan Aktifkan lagi.'),
    { sasaran: baris('akun', 'lalakirana'), tunggu: 4000, emosi: 'senang', teks: 'Lala bisa masuk lagi, dan postingannya kembali tampil.' },
    { sasaran: di('akun', '#cariAkun'), emosi: 'mikir', teks: 'Kalau yang bermasalah sesama admin? Coba kita cari Tari.', aksi: cariAkun('tari') },
    { sasaran: baris('akun', 'tarilestari'), tunggu: 4000, teks: superAdmin ? 'Sebagai Super Admin, kamu bisa menonaktifkan akun admin. Admin biasa tidak punya tombol ini.' : 'Tidak ada tombolnya. Akun admin hanya bisa diubah Super Admin, jadi laporkan ke sana.' },

    { sasaran: () => menu('log'), tekan: true, teks: 'Lalu tekan Log moderasi.' },
    { sasaran: di('log', '.adm-table-wrap'), tunggu: 8000, emosi: 'kaget', teks: 'Nah, keputusanmu tadi tercatat semua di sini: siapa, kapan, dan apa alasannya.' },
    ...(superAdmin ? [
      { sasaran: () => menu('admin'), tekan: true, teks: 'Terakhir, menu khusus Super Admin. Tekan Admin!' },
      {
        sasaran: di('admin', '.adm-form'), tunggu: 8000, teks: 'Butuh bantuan? Angkat admin baru dari sini. Aku carikan Sasa.',
        async aksi(bantu) { await bantu.jeda(500); await bantu.isi('#cariCalonInput', 'sasa'); cari('#cariCalon')?.requestSubmit(); }
      },
      { sasaran: di('admin', '.adm-pick [data-action="jadikan-admin"]'), tunggu: 4000, tekan: true, teks: 'Pilih orang yang kamu percaya, ya. Tekan Jadikan admin!' },
      ...isiAlasan('Aktif membantu komunitas', 'Alasannya juga dicatat.', 'Tekan Jadikan admin.'),
      { sasaran: baris('admin', 'sasa.png'), tunggu: 4000, emosi: 'senang', teks: 'Sasa sekarang admin. Selama jadi admin, akunnya tidak bisa mendaftar acara.' },
      { sasaran: baris('admin', 'sasa.png', '[data-action="cabut-admin"]'), tekan: true, emosi: 'bingung', teks: 'Bagaimana kalau dia berhenti membantu? Tekan Cabut admin.' },
      ...isiAlasan('Sudah tidak aktif membantu', 'Aku tuliskan alasannya.', 'Tekan Cabut admin.'),
      { sasaran: di('admin', '.adm-table-wrap'), tunggu: 4000, emosi: 'senang', teks: 'Akunnya kembali jadi pengguna biasa, tidak ada yang terhapus.' }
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

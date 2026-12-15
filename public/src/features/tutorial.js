/**
 * Isi tutorial situs utama: umum (Beranda) dan penyelenggara (Acaraku). Mesinnya di pemandu.js.
 * Masing-masing muncul sendiri sekali, diulang dari Pengaturan, atau dibuka paksa lewat
 * /?tutorial dan /?tutorial=penyelenggara.
 */
import { sesi, currentMode, adalahAdmin, bolehIkutAcara } from '../core/store.js';
import { toast } from '../core/dom.js';
import { navigate } from './navigation.js';
import { openAuth } from './auth.js';
import { bolehOtomatis, cari, jalankanTutorial, permintaanTutorial, semua, tampak, terlihat } from './pemandu.js';

const modalBuka = id => () => document.getElementById(id).classList.contains('open');
const diAcara = modalBuka('eventModal');
const diFormAcara = modalBuka('createEventModal');

/** Kartu yang paling berguna untuk dicontohkan: acara yang pendaftarannya dibuka, selain itu yang pertama. */
function kartuContoh() {
  const kartu = semua('#exploreEventGrid .xp-card').filter(terlihat);
  return kartu.find(k => k.querySelector('.xp-flag.is-open')) || kartu.find(k => !k.classList.contains('is-cancelled')) || kartu[0] || null;
}

const langkahUmum = () => {
  const tamu = !sesi.pengguna;
  const depan = sesi.pengguna?.nama.trim().split(/\s+/)[0];
  return [
    { emosi: 'sapa', teks: `Halo${depan ? `, ${depan}` : ''}! Selamat datang di EventArt!`, sebelum: () => { navigate('home'); window.scrollTo({ top: 0, behavior: 'instant' }); } },
    { emosi: 'senang', teks: 'Di sini kamu bisa menemukan acara seru, ikut lomba, menyewa stan, sampai dapat tiketnya.' },
    { emosi: 'semangat', teks: 'Yuk, aku ajak keliling sebentar! Kalau ada tombol yang kutunjuk, tekan ya.' },
    {
      sasaran: () => tampak('.feed-tabs'), teks: 'Ini Beranda. Kabar dan acara baru muncul di sini. Lihat, aku pindahkan ke Terbaru!',
      async aksi(bantu) {
        const semula = cari('.feed-tab.active');
        await bantu.jeda(1500);
        await bantu.ketuk(cari('[data-feed-tab="latest"]'));
        return () => { if (semula && !semula.classList.contains('active')) semula.click(); };
      }
    },
    { sasaran: () => tampak('.composer'), emosi: 'ide', teks: `Punya karya atau cerita? Bagikan dari sini${tamu ? ' setelah kamu punya akun' : ''}.` },
    { sasaran: () => tampak('#homeEventStrip') || (cari('#upcomingEvents .event-mini') && tampak('.right-block')), emosi: 'senang', teks: 'Acara yang paling dekat waktunya selalu ada di sini.' },
    { sasaran: () => tampak('[data-nav="explore"]'), tekan: true, teks: 'Mau lihat semua acara? Tekan Jelajahi!' },
    {
      sasaran: () => tampak('#categories'), teks: 'Bingung mau ke mana? Saring dari kategorinya. Sini, aku contohkan.', tunggu: 4000,
      async aksi(bantu) {
        const kembali = () => cari('[data-filter="all"]').click();
        const kartu = semua('#exploreEventGrid .xp-card').find(terlihat);
        await bantu.jeda(1500);
        if (kartu) await bantu.ketuk(cari(`[data-filter="${kartu.dataset.category}"]`));
        return kembali;
      }
    },
    { sasaran: kartuContoh, tekan: true, tunggu: 4000, teks: 'Yang ini kelihatannya seru. Coba buka!' },
    { kalau: diAcara, sasaran: () => cari('#eventModalContent #eventTitle') && tampak('#eventModalContent .meta-line'), tunggu: 8000, teks: 'Tanggal, jam, dan tempatnya ada di sini. Cek dulu sebelum berangkat.' },
    { kalau: () => diAcara() && cari('#eventModalContent .registration-choice'), sasaran: () => tampak('#eventModalContent .event-registration'), teks: bolehIkutAcara() ? 'Mau ikut lomba, buka stan, atau beli tiket? Daftarnya dari sini.' : 'Peserta mendaftar lomba, stan, dan tiket dari sini. Akun admin tidak bisa ikut mendaftar.' },
    { kalau: () => diAcara() && !cari('#eventModalContent .registration-choice'), sasaran: () => tampak('#eventModalContent .notice'), emosi: 'senang', teks: 'Acara ini bebas datang. Kalau ada lomba, stan, atau tiket, tombol Daftar muncul di jendela ini.' },
    { kalau: diAcara, emosi: 'mikir', teks: bolehIkutAcara() ? 'Kalau berbayar, kamu bayar lewat QRIS lalu unggah buktinya. Penyelenggara memeriksanya dulu, baru tiketmu terbit.' : 'Kalau berbayar, peserta bayar lewat QRIS lalu mengunggah buktinya. Penyelenggara memeriksanya dulu, baru tiketnya terbit.' },
    { kalau: diAcara, sasaran: () => tampak('#eventModal .modal-close'), tekan: true, teks: 'Sekarang tutup dulu jendelanya.' },
    { sasaran: () => tampak('[data-nav="tickets"]'), tekan: true, teks: 'Lalu tiketnya ke mana? Tekan yang ini!' },
    { sasaran: () => tampak('[data-view-panel="tickets"] .tk-item') || tampak('[data-view-panel="tickets"] .ticket-empty'), tunggu: 5000, emosi: 'senang', teks: 'Status pendaftaran dan tiket QR-mu tersimpan di sini. Tunjukkan QR-nya saat cek-in di acara.' },
    { sasaran: () => tampak('.mobile-bottom [data-nav="profile"], .left-rail [data-nav="profile"]'), tekan: true, teks: 'Terakhir, tekan profilmu.' },
    tamu
      ? { sasaran: () => tampak('.profile-guest'), tunggu: 4000, teks: 'Buat akun atau masuk dari sini, supaya kamu bisa mendaftar acara dan memposting.' }
      : { sasaran: () => tampak('.profile-overview:not(.is-memuat)'), tunggu: 5000, teks: 'Ini profilmu. Ganti foto dan bio, atau lihat lagi postinganmu dari sini.' },
    { kalau: adalahAdmin, sasaran: () => tampak('[data-role-admin]'), emosi: 'ide', teks: 'Kamu juga admin! Area admin dibuka dari sini. Nanti aku pandu juga di sana.' },
    {
      emosi: 'sayang', pesta: true, sebelum: () => { navigate('home'); window.scrollTo({ top: 0, behavior: 'instant' }); },
      teks: 'Selesai! Kalau mau mengulang, aku ada di Pengaturan. Sampai ketemu di acara!',
      pilihan: tamu ? [['Nanti saja'], ['Buat akun', () => openAuth('daftar')]] : [['Mulai jelajah']]
    }
  ];
};

const langkahPenyelenggara = () => [
  { emosi: 'semangat', teks: 'Wah, kamu penyelenggara! Aku tunjukkan cara mengelola acaramu, ya.', sebelum: () => navigate('organizer') },
  { sasaran: () => tampak('.og-stats'), tunggu: 6000, teks: 'Ringkasannya di sini: acara yang akan datang dan pendaftar yang menunggu persetujuanmu.' },
  { sasaran: () => tampak('.og-create'), tunggu: 6000, tekan: true, teks: 'Mau bikin acara? Tekan Buat acara. Tenang, belum ada yang diterbitkan.' },
  { kalau: diFormAcara, sasaran: () => tampak('#createEventForm'), emosi: 'ide', teks: 'Isi judul, waktu, tempat, dan posternya di formulir ini. Tiket, lomba, dan stan juga diatur dari sini.' },
  { kalau: diFormAcara, sasaran: () => tampak('#createEventModal .modal-close'), tekan: true, teks: 'Kita tutup dulu. Kamu bisa membuatnya nanti.' },
  { kalau: () => cari('.og-card'), sasaran: () => tampak('.og-card'), tekan: true, teks: 'Sekarang buka salah satu acaramu.' },
  { kalau: () => !cari('#organizerRoot .og-create'), sasaran: () => tampak('.og-tabs [data-tab="pendaftar"]'), tunggu: 6000, teks: 'Pendaftar baru masuk ke sini. Untuk yang berbayar, pastikan uangnya sudah masuk sebelum kamu setujui.' },
  { kalau: () => cari('.og-tabs'), sasaran: () => tampak('.og-tabs [data-tab="cekin"]'), emosi: 'ide', teks: 'Di hari acara, buka Cek-in untuk memindai QR tiket peserta.' },
  { emosi: 'senang', pesta: true, teks: 'Itu saja! Semoga acaramu ramai!', pilihan: [['Siap']] }
];

const TUTORIAL = { umum: langkahUmum, penyelenggara: langkahPenyelenggara };

export const mulaiTutorial = (nama = 'umum') => jalankanTutorial(nama, TUTORIAL[nama]);

function cobaOtomatis(halaman) {
  const nama = halaman === 'home' ? 'umum' : halaman === 'organizer' && location.pathname === '/organizer' ? 'penyelenggara' : null;
  if (nama && bolehOtomatis(nama) && !sesi.pengguna?.wajib_ganti_sandi) mulaiTutorial(nama);
}

/** Dipanggil sekali dari app.js setelah halaman pertama selesai dimuat. */
export function pasangTutorial() {
  document.addEventListener('eventart:halaman', event => cobaOtomatis(event.detail));
  const diminta = permintaanTutorial();
  if (diminta === 'penyelenggara' && currentMode() !== 'penyelenggara') return toast('Masuk dengan akun penyelenggara dulu');
  if (diminta !== null && !cari('.modal-backdrop.open')) return void mulaiTutorial(Object.hasOwn(TUTORIAL, diminta) ? diminta : 'umum');
  cobaOtomatis(cari('[data-view-panel]:not([hidden])')?.dataset.viewPanel);
}

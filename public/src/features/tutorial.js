/**
 * Isi tutorial situs utama: umum (Beranda) dan penyelenggara (Acaraku). Mesinnya di pemandu.js.
 * Masing-masing muncul sendiri sekali, diulang dari Pengaturan, atau dibuka paksa lewat
 * /?tutorial dan /?tutorial=penyelenggara.
 * Selama tutorial halaman berisi data latihan (latihan.js), jadi pengguna bisa menekan semuanya sungguhan:
 * menyukai, mendaftar, menyetujui, cek-in, sampai menerbitkan acara, tanpa mengubah apa pun di server.
 */
import { sesi, currentMode, adalahAdmin, bolehIkutAcara } from '../core/store.js';
import { toast } from '../core/dom.js';
import { navigate } from './navigation.js';
import { openAuth } from './auth.js';
import { lupakanAcara } from './events.js';
import { lupakanAcaraku } from './organizer.js';
import { renderTickets, lupakanTiket } from './tickets.js';
import { berkasStruk, kodeTerakhir, latihanTamu, mulaiLatihan, pindaiTiketku, selesaiLatihan, setujuiTiketku } from './latihan.js';
import { bolehOtomatis, cari, jalankanTutorial, permintaanTutorial, semua, tampak, terlihat } from './pemandu.js';

const modalBuka = id => () => document.getElementById(id).classList.contains('open');
const diAcara = modalBuka('eventModal');
const diFormAcara = modalBuka('createEventModal');
const diFormDaftar = modalBuka('registerModal');

/** Kartu yang paling berguna untuk dicontohkan: acara yang pendaftarannya dibuka, selain itu yang pertama. */
function kartuContoh() {
  const kartu = semua('#exploreEventGrid .xp-card').filter(terlihat);
  return kartu.find(k => k.querySelector('.xp-flag.is-open')) || kartu[0] || null;
}
const tombolDaftar = () => tampak('#eventModalContent .registration-choice .button-primary');
const tiketPertama = () => tampak('[data-view-panel="tickets"] .tk');
const tiketTerbuka = () => cari('#ticketModal .tk-qrwrap');
const keBeranda = () => { navigate('home'); window.scrollTo({ top: 0, behavior: 'instant' }); };

const langkahUmum = () => {
  const tamu = latihanTamu();
  const depan = tamu ? '' : sesi.pengguna.nama.trim().split(/\s+/)[0];
  const ikut = bolehIkutAcara();
  return [
    { emosi: 'sapa', teks: `Halo${depan ? `, ${depan}` : ''}! Selamat datang di EventArt!`, sebelum: keBeranda },
    { emosi: 'senang', teks: 'Di sini kamu bisa menemukan acara seru, ikut lomba, menyewa stan, sampai dapat tiketnya.' },
    { emosi: 'semangat', teks: 'Yuk, kita coba langsung! Semua isinya cuma data latihan, jadi tekan saja. Tidak ada yang sungguhan.' },
    {
      sasaran: () => tampak('.feed-tabs'), teks: 'Ini Beranda. Kabar dan acara baru muncul di sini. Lihat, aku pindahkan ke Terbaru!',
      async aksi(bantu) {
        const semula = cari('.feed-tab.active');
        await bantu.jeda(1500);
        await bantu.ketuk(cari('[data-feed-tab="latest"]'));
        return () => { if (semula && !semula.classList.contains('active')) semula.click(); };
      }
    },
    { sasaran: () => tampak('#homePostPreview [data-act="heart"]:not(.on)'), tunggu: 4000, tekan: true, emosi: 'sayang', teks: 'Suka karyanya? Tekan hatinya!' },
    { sasaran: () => tampak('.composer'), emosi: 'ide', teks: `Punya karya atau cerita? Bagikan dari sini${tamu ? ' setelah kamu punya akun' : ''}.` },
    { sasaran: () => tampak('#homeEventStrip') || (cari('#upcomingEvents .event-mini') && tampak('.right-block')), emosi: 'senang', teks: 'Acara yang paling dekat waktunya selalu ada di sini.' },
    { sasaran: () => tampak('[data-nav="explore"]'), tekan: true, teks: 'Mau lihat semua acara? Tekan Jelajahi!' },
    {
      sasaran: () => tampak('#categories'), teks: 'Bingung mau ke mana? Saring dari kategorinya. Sini, aku contohkan.', tunggu: 4000,
      async aksi(bantu) {
        const kembali = () => cari('[data-filter="all"]').click();
        const kartu = kartuContoh();
        await bantu.jeda(1500);
        if (kartu) await bantu.ketuk(cari(`[data-filter="${kartu.dataset.category}"]`));
        return kembali;
      }
    },
    { sasaran: kartuContoh, tekan: true, tunggu: 4000, teks: 'Yang ini kelihatannya seru. Coba buka!' },
    { kalau: diAcara, sasaran: () => cari('#eventModalContent #eventTitle') && tampak('#eventModalContent .meta-line'), tunggu: 8000, teks: 'Tanggal, jam, dan tempatnya ada di sini. Cek dulu sebelum berangkat.' },

    // Mendaftar lomba berbayar sampai bukti bayarnya terkirim.
    { kalau: () => diAcara() && tombolDaftar(), sasaran: tombolDaftar, tekan: true, emosi: 'semangat', teks: 'Ada lomba cosplay! Kita coba ikut, yuk. Tekan Daftar!' },
    {
      kalau: () => cari('#registrationForm'), sasaran: () => tampak('#registrationForm .field'), emosi: 'ide', teks: 'Isi formulir dari penyelenggara. Biar cepat, aku yang isikan contohnya!',
      async aksi(bantu) {
        await bantu.jeda(1200);
        for (const el of semua('#registrationForm [data-q]')) await bantu.isi(`#${el.id}`, el.type === 'checkbox' ? true : el.options ? el.options[1].value : 'Penyihir Bulan');
      }
    },
    { kalau: () => cari('#registrationForm'), sasaran: () => tampak('#registrationForm [type="submit"]'), tekan: true, teks: 'Sudah terisi semua. Sekarang tekan ini!' },
    { kalau: diFormDaftar, sasaran: () => tampak('#registerContent .qris-demo'), tunggu: 3000, teks: 'Kalau berbayar, pindai QRIS penyelenggara dengan aplikasi bank atau dompet digitalmu. Yang ini cuma contoh, jangan dibayar, ya.' },
    {
      kalau: () => cari('#paymentProof'), sasaran: () => tampak('#registerContent .upload-box'), emosi: 'ide', teks: 'Setelah bayar, unggah tangkapan layarnya di sini. Aku pasangkan bukti contoh, ya.',
      async aksi(bantu) {
        await bantu.jeda(1300);
        const berkas = new DataTransfer();
        berkas.items.add(berkasStruk());
        const input = cari('#paymentProof');
        if (input) input.files = berkas.files;
      }
    },
    { kalau: () => cari('#paySend'), sasaran: () => tampak('#paySend'), tekan: true, teks: 'Tinggal kirim! Tekan tombolnya.' },

    // Tanpa mendaftar (akun admin, atau jendelanya ditutup duluan): langsung lihat tiket contoh.
    { kalau: () => diAcara() && !ikut, sasaran: () => tampak('#eventModalContent .event-registration'), teks: 'Peserta mendaftar lomba, stan, dan tiket dari sini. Akun admin tidak bisa ikut mendaftar.' },
    { kalau: diAcara, sasaran: () => tampak('#eventModal .modal-close'), tekan: true, teks: 'Sekarang tutup dulu jendelanya.' },
    { kalau: () => cari('[data-view-panel="tickets"]').hidden && !diFormDaftar(), sasaran: () => tampak('[data-nav="tickets"]'), tekan: true, teks: 'Lalu tiketnya ke mana? Tekan yang ini!' },

    { kalau: () => ikut, sasaran: () => tampak('[data-view-panel="tickets"] .tk-item .tk-status.wait'), tunggu: 8000, emosi: 'mikir', teks: 'Terkirim! Sekarang penyelenggara memeriksa pembayaranmu dulu. Statusnya bisa kamu pantau di sini.' },
    { sasaran: tiketPertama, tunggu: 5000, tekan: true, emosi: 'kaget', sebelum: () => { setujuiTiketku(); renderTickets(); }, teks: ikut ? 'Wah, sudah disetujui! Tiketmu terbit. Tekan untuk membukanya!' : 'Tiket yang sudah disetujui muncul di sini. Tekan untuk membukanya!' },
    {
      kalau: tiketTerbuka, sasaran: () => tampak('#ticketModal .tk-qrwrap'), emosi: 'semangat', teks: 'Ini QR tiketmu. Di lokasi, tunjukkan ke penyelenggara. Pura-puranya sekarang sedang dipindai...',
      async aksi(bantu) { await bantu.jeda(2200); pindaiTiketku(); }
    },
    { kalau: tiketTerbuka, sebelum: pindaiTiketku, sasaran: () => cari('#ticketModal .tk-cekin') && tampak('#ticketModal .tk-qrwrap'), tunggu: 5000, emosi: 'senang', pesta: true, teks: 'Cek-in berhasil! Tandanya langsung muncul di tiketmu, dan kamu boleh masuk.' },
    { kalau: () => cari('#ticketModal'), sasaran: () => tampak('#ticketModal .tk-close'), tekan: true, teks: 'Oke, tutup tiketnya.' },

    { sasaran: () => tampak('.mobile-bottom [data-nav="profile"], .left-rail [data-nav="profile"]'), tekan: true, teks: 'Terakhir, tekan profilmu.' },
    { sasaran: () => tampak('.profile-overview:not(.is-memuat)'), tunggu: 5000, teks: `Ini profilmu${tamu ? ' nanti' : ''}. Ganti foto dan bio, atau lihat lagi postinganmu dari sini.` },
    { kalau: adalahAdmin, sasaran: () => tampak('[data-role-admin]'), emosi: 'ide', teks: 'Kamu juga admin! Area admin dibuka dari sini. Nanti aku pandu juga di sana.' },
    {
      emosi: 'sayang', pesta: true, sebelum: keBeranda,
      teks: tamu ? 'Selesai! Data latihannya aku bereskan. Buat akun dulu, yuk, supaya bisa daftar acara yang sungguhan!' : 'Selesai! Data latihannya aku bereskan. Kalau mau mengulang, aku ada di Pengaturan. Sampai ketemu di acara!',
      pilihan: tamu ? [['Nanti saja'], ['Buat akun', () => openAuth('daftar')]] : [['Mulai jelajah']]
    }
  ];
};

const diKelola = () => cari('#organizerRoot .og-tabs');
const tabKelola = nama => () => tampak(`.og-tabs [data-tab="${nama}"]`);
/** Baris pendaftar yang tadi disetujui, dikenali dari kode tiketnya. */
const barisDisetujui = () => semua('#organizerRoot .og-reg').find(el => kodeTerakhir() && el.querySelector('.og-ticket code')?.textContent === kodeTerakhir());
const tigaMingguLagi = () => new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10);

const langkahPenyelenggara = () => [
  { emosi: 'semangat', teks: 'Wah, kamu penyelenggara! Yuk, latihan mengelola acara.', sebelum: () => navigate('organizer') },
  { emosi: 'senang', teks: 'Acara dan pesertanya cuma data latihan. Acaramu yang asli aman, jadi tekan saja.' },
  { sasaran: () => tampak('.og-stats'), tunggu: 6000, teks: 'Ringkasannya di sini: acara yang akan datang dan pendaftar yang menunggu persetujuanmu.' },

  // Memeriksa pendaftar.
  { sasaran: () => semua('.og-card').find(el => el.querySelector('.og-wait')), tekan: true, emosi: 'kaget', teks: 'Eh, ada yang menunggu persetujuan! Buka acaranya.' },
  { sasaran: () => tampak('#organizerRoot .og-reg.is-wait'), tunggu: 6000, teks: 'Ini pendaftar barunya: jawaban formulir dan bukti bayarnya. Cek dulu uangnya benar-benar masuk ke rekeningmu.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot [data-org="approve"]'), tekan: true, teks: 'Yang ini sudah beres. Tekan Setujui!' },
  { kalau: () => cari('[data-yes]'), sasaran: () => tampak('[data-yes]'), tekan: true, teks: 'Karena berbayar, kamu ditanya sekali lagi. Tekan Setujui.' },
  { kalau: diKelola, sasaran: barisDisetujui, tunggu: 4000, emosi: 'senang', teks: 'Tiketnya langsung terbit, lengkap dengan kodenya. Pesertanya bisa melihat QR-nya di akun mereka.' },

  // Cek-in di hari acara.
  { kalau: diKelola, sasaran: tabKelola('cekin'), tekan: true, teks: 'Sekarang bayangkan hari acaranya tiba. Tekan Cek-in!' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot [data-org="scan"]'), tunggu: 3000, emosi: 'ide', teks: 'Di lokasi, pindai QR peserta dengan kamera dari sini.' },
  {
    kalau: () => cari('#checkinCode') && kodeTerakhir(), sasaran: () => tampak('#organizerRoot .og-code'), teks: 'Kameranya bermasalah? Ketik saja kode tiketnya. Aku isikan kode yang tadi, ya.',
    async aksi(bantu) { await bantu.jeda(1300); await bantu.isi('#checkinCode', kodeTerakhir()); }
  },
  { kalau: () => cari('#checkinCode')?.value, sasaran: () => tampak('#organizerRoot .og-code [type="submit"]'), tekan: true, teks: 'Tekan Cek-in!' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot .og-result'), tunggu: 3000, emosi: 'senang', teks: 'Sah! Satu tiket hanya bisa dipakai sekali, jadi tidak bisa dipinjamkan ke teman.' },
  { kalau: diKelola, sasaran: () => tampak('.og-back'), tekan: true, teks: 'Kembali ke daftar acaramu dulu.' },

  // Membuat acara.
  { sasaran: () => tampak('.og-create'), tunggu: 6000, tekan: true, emosi: 'semangat', teks: 'Sekarang bikin acara sendiri. Tekan Buat acara!' },
  {
    kalau: diFormAcara, sasaran: () => tampak('#createEventForm .field'), tunggu: 4000, emosi: 'ide', teks: 'Isi judul, waktu, dan tempatnya. Aku contohkan, ya!',
    async aksi(bantu) {
      await bantu.jeda(1000);
      const provinsi = [...cari('#ceProvince').options].find(o => o.textContent === 'Lampung') || cari('#ceProvince').options[1];
      for (const [pemilih, nilai] of [
        ['#ceTitle', 'Malam Lampion Kota'], ['#ceCategory', 'seni'], ['#ceDate', tigaMingguLagi()], ['#ceTime', '18:00'],
        ['#ceProvince', provinsi.value], ['#ceCity', 'Bandar Lampung'], ['#ceVenue', 'Taman Gajah'], ['#ceDesc', 'Merakit lampion, lalu menyalakannya bersama.']
      ]) await bantu.isi(pemilih, nilai);
    }
  },
  { kalau: diFormAcara, sasaran: () => tampak('#ceTiket'), teks: 'Pengunjung boleh bebas datang, atau pakai tiket. Lomba dan stan berbayar ditambahkan di bawahnya.' },
  { kalau: diFormAcara, sasaran: () => tampak('#createEventForm [type="submit"]'), tekan: true, teks: 'Formulirnya sudah lengkap. Terbitkan!' },
  { kalau: () => !diFormAcara(), sasaran: () => cari('.og-hero')?.textContent.includes('Malam Lampion') && tampak('.og-hero'), tunggu: 6000, emosi: 'senang', teks: 'Terbit! Kalau sungguhan, acaranya langsung muncul di Jelajahi dan beranda.' },
  { emosi: 'sayang', pesta: true, sebelum: () => navigate('organizer'), teks: 'Kamu sudah siap! Data latihannya aku bereskan. Semoga acaramu ramai!', pilihan: [['Siap']] }
];

const TUTORIAL = { umum: langkahUmum, penyelenggara: langkahPenyelenggara };

/** Kosongkan semua yang sedang tampil, lalu muat ulang dari sumber yang sedang aktif: data latihan atau server. */
function gantiData() {
  lupakanAcara();
  lupakanAcaraku();
  lupakanTiket();
  ['homePostPreview', 'eventModalContent', 'registerContent', 'createEventForm'].forEach(id => document.getElementById(id)?.replaceChildren());
  return window.EventArt.refresh();
}

export const mulaiTutorial = (nama = 'umum') => jalankanTutorial(nama, TUTORIAL[nama], {
  siapkan: () => { mulaiLatihan(); return gantiData(); },
  bereskan: () => { selesaiLatihan(); return gantiData(); }
});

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

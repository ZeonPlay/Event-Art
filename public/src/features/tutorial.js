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
import { getDetailId } from './feed.js';
import { lupakanAcaraku } from './organizer.js';
import { lupakanProfil } from './profile.js';
import { renderTickets, lupakanTiket } from './tickets.js';
import { berkasFoto, berkasPoster, berkasQris, berkasStruk, kodeTerakhir, komentarTerakhir, postinganTerakhir, latihanTamu, mulaiLatihan, pindaiTiketku, selesaiLatihan, setujuiTiketku } from './latihan.js';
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
const diDetail = () => !!cari('[data-view-panel="post"]:not([hidden]) .d-post .post');
const komentarku = () => komentarTerakhir() && tampak(`#cList [data-cid="${komentarTerakhir()}"]`);
/** Komentar pertama yang bukan milik pengguna. */
const komentarOrang = () => semua('#cList .c-row:not(.is-reply)').find(el => Number(el.dataset.cid) !== komentarTerakhir() && terlihat(el));
const modalPosting = modalBuka('postModal');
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

    // Di dalam postingan: komentar, balas, simpan, bagikan, ikuti.
    { sasaran: () => tampak('#homePostPreview [data-act="chat"]'), tekan: true, teks: 'Mau ikut mengobrol? Tekan ikon komentar untuk membuka postingannya!' },
    { kalau: diDetail, sasaran: komentarOrang, tunggu: 5000, teks: 'Semua komentar ada di sini. Yang terbaru paling atas.' },
    { kalau: diDetail, sasaran: () => { const el = komentarOrang()?.querySelector('.c-like:not(.on)'); return el && terlihat(el) ? el : null; }, tekan: true, emosi: 'sayang', teks: 'Komentar juga bisa disukai. Coba tekan hatinya!' },
    {
      kalau: diDetail, sasaran: () => tampak('#cForm'), emosi: 'ide', teks: 'Sekarang giliranmu berkomentar. Aku tuliskan contohnya, ya!',
      async aksi(bantu) { await bantu.jeda(1200); await bantu.isi('#cForm input', 'Keren banget! Atap lapaknya detail sekali.'); }
    },
    { kalau: () => cari('#cForm input')?.value, sasaran: () => tampak('#cForm [type="submit"]'), tekan: true, teks: 'Tekan Kirim!' },
    { kalau: diDetail, sasaran: komentarku, tunggu: 4000, emosi: 'senang', teks: 'Komentarmu langsung muncul! Kalau salah tulis, tekan Hapus di bawahnya.' },
    { kalau: diDetail, sasaran: () => komentarOrang()?.querySelector('.c-reply'), tekan: true, teks: 'Mau menanggapi komentar orang? Tekan ini untuk membalas.' },
    {
      kalau: () => cari('#cList .c-field'), sasaran: () => tampak('#cList .c-field'), emosi: 'ide', teks: 'Balasanmu otomatis menyebut namanya. Aku tuliskan, ya.',
      async aksi(bantu) { await bantu.jeda(1200); await bantu.isi('#cList .c-field input', 'Setuju, aku juga penasaran!'); }
    },
    { kalau: () => cari('#cList .c-field input')?.value, sasaran: () => tampak('#cList .c-field .button-primary'), tekan: true, teks: 'Kirim balasannya!' },
    { kalau: () => diDetail() && cari('#cList .is-reply'), sasaran: komentarku, tunggu: 4000, emosi: 'senang', teks: 'Balasanmu masuk tepat di bawah komentarnya, jadi obrolannya tidak tercampur.' },
    { kalau: diDetail, sasaran: () => tampak('#detail .d-post [data-act="mark"]:not(.on)'), tekan: true, teks: 'Mau lihat lagi nanti? Tekan Simpan!' },
    { kalau: diDetail, sasaran: () => tampak('#detail .d-post [data-act="share"]'), tekan: true, teks: 'Mau kasih lihat teman? Tekan Bagikan!' },
    { kalau: diDetail, sasaran: () => tampak('#detail .d-post [data-act="share"]'), emosi: 'senang', teks: 'Di HP kamu bisa langsung memilih WhatsApp atau aplikasi lain. Di laptop, tautannya disalin dan tinggal ditempel.' },
    { kalau: diDetail, sasaran: () => tampak('#detail .d-post .s-follow'), tekan: true, emosi: 'semangat', teks: 'Suka karya-karyanya? Ikuti orangnya, dan kabarnya muncul di tab Mengikuti.' },
    { kalau: diDetail, sasaran: () => tampak('#detail .d-post .more-btn'), teks: 'Ada postingan yang mengganggu? Laporkan atau blokir akunnya dari titik tiga ini.' },
    { kalau: diDetail, sasaran: () => tampak('#dBack'), tekan: true, teks: 'Oke, kembali ke Beranda.' },

    // Membuat postingan.
    { sasaran: () => tampak('.composer'), tunggu: 4000, tekan: true, emosi: 'ide', teks: 'Punya karya atau cerita? Coba buat postingan dari sini!' },
    {
      kalau: modalPosting, sasaran: () => tampak('#postText'), emosi: 'semangat', teks: 'Tulis ceritamu, lalu tambahkan foto dan topiknya. Aku contohkan!',
      async aksi(bantu) {
        await bantu.jeda(1200);
        await bantu.isi('#postText', 'Jalan-jalan ke pasar kreatif hari ini. Seru banget!');
        await bantu.berkas('#postPhoto', berkasFoto());
        await bantu.isi('#postTopic', 'pasar');
      }
    },
    { kalau: () => modalPosting() && cari('#postText').value, sasaran: () => tampak('.pc-submit'), tekan: true, teks: 'Sudah siap. Tekan Posting!' },
    { kalau: () => !modalPosting(), sasaran: () => postinganTerakhir() && tampak(`#homePostPreview .post[data-post-id="${postinganTerakhir()}"]`), tunggu: 5000, emosi: 'senang', teks: 'Terbit! Postinganmu bisa disukai, dikomentari, dan dibagikan juga.' },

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
        await bantu.berkas('#paymentProof', berkasStruk());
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
    { sasaran: () => tampak('[data-profile-tab="saved"]'), tekan: true, teks: 'Ingat postingan yang kamu simpan tadi? Tekan Tersimpan!' },
    { kalau: () => cari('[data-profile-tab="saved"].active'), sasaran: () => tampak('#profileContent .post'), tunggu: 4000, emosi: 'senang', teks: 'Nah, ini dia! Cuma kamu yang bisa melihat daftar ini.' },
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
const diFormLomba = () => diFormAcara() && cari('#ceTypes .ce-type');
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
    kalau: diFormAcara, sasaran: () => tampak('#createEventForm .field'), tunggu: 4000, emosi: 'ide', teks: 'Mulai dari nama, kategori, dan jadwalnya. Aku contohkan, ya!',
    async aksi(bantu) {
      await bantu.jeda(1200);
      for (const [pemilih, nilai] of [['#ceTitle', 'Malam Lampion Kota'], ['#ceCategory', 'seni'], ['#ceDate', tigaMingguLagi()], ['#ceTime', '18:00']]) await bantu.isi(pemilih, nilai);
    }
  },
  {
    kalau: diFormAcara, sasaran: () => cari('#ceProvince')?.closest('.field'), teks: 'Lalu tempatnya. Tulis yang jelas supaya pengunjung tidak nyasar.',
    async aksi(bantu) {
      await bantu.jeda(1000);
      const provinsi = [...cari('#ceProvince').options].find(o => o.textContent === 'Lampung') || cari('#ceProvince').options[1];
      for (const [pemilih, nilai] of [['#ceProvince', provinsi.value], ['#ceCity', 'Bandar Lampung'], ['#ceVenue', 'Taman Gajah'], ['#ceDesc', 'Merakit lampion, lalu menyalakannya bersama.']]) await bantu.isi(pemilih, nilai);
    }
  },
  {
    kalau: diFormAcara, sasaran: () => cari('#cePoster')?.closest('.field'), emosi: 'senang', teks: 'Pasang poster biar acaramu menarik di Jelajahi. Ini aku pilihkan satu.',
    async aksi(bantu) { await bantu.jeda(900); await bantu.berkas('#cePoster', berkasPoster()); }
  },

  // Cara masuk: tiket dan kuotanya.
  { kalau: diFormAcara, sasaran: () => tampak('#ceTiket'), teks: 'Bebas datang artinya pengunjung tinggal datang. Kalau mau mendata orangnya, pakai tiket.' },
  { kalau: diFormAcara, sasaran: () => tampak('[data-ce="masuk-tiket"]'), tekan: true, teks: 'Kita coba pakai tiket. Tekan ini!' },
  {
    kalau: () => cari('#ceTiket .ce-tiket'), sasaran: () => tampak('#ceTiket .ce-tiket'), emosi: 'ide', teks: 'Tiketnya bisa gratis atau berbayar, dan jumlahnya bisa dibatasi. Aku batasi 100 orang, ya.',
    async aksi(bantu) {
      await bantu.jeda(1500);
      await bantu.klik('#ceTiket [data-ce="add-quota"]');
      await bantu.isi('#ceTiket [data-t="quota"]', '100');
    }
  },

  // Lomba: jam, kuota, biaya dengan QRIS, dan pertanyaan.
  { kalau: diFormAcara, sasaran: () => tampak('[data-ce="add-type"]'), tekan: true, emosi: 'semangat', teks: 'Ada lomba atau stan juga? Tekan Tambah lomba atau stan!' },
  {
    kalau: diFormLomba, sasaran: () => tampak('#ceTypes .field'), emosi: 'ide', teks: 'Beri nama lombanya, lalu atur jam dan jumlah pesertanya.',
    async aksi(bantu) {
      await bantu.jeda(1000);
      await bantu.isi('#ceTypes [data-t="name"]', 'Lomba Merakit Lampion');
      await bantu.klik('#ceTypes [data-ce="add-schedule"]');
      await bantu.isi('#ceTypes [data-t="start"]', '19:00');
      await bantu.isi('#ceTypes [data-t="end"]', '20:30');
      await bantu.klik('#ceTypes [data-ce="add-quota"]');
      await bantu.isi('#ceTypes [data-t="quota"]', '30');
    }
  },
  {
    kalau: diFormLomba, sasaran: () => tampak('#ceTypes [data-ce="add-fee"]'), teks: 'Lombanya berbayar? Isi biayanya dan unggah QRIS-mu. Uangnya langsung masuk ke rekeningmu, bukan lewat EventArt.',
    async aksi(bantu) {
      const qris = await berkasQris();
      await bantu.jeda(1500);
      await bantu.klik('#ceTypes [data-ce="add-fee"]');
      await bantu.isi('#ceTypes [data-t="price"]', '25000');
      await bantu.berkas('#ceTypes [data-t="qris"]', qris);
    }
  },
  {
    kalau: diFormLomba, sasaran: () => tampak('#ceTypes .ce-suggest'), emosi: 'mikir', teks: 'Perlu data lain dari peserta? Pilih contoh cepat, atau tulis pertanyaanmu sendiri.',
    async aksi(bantu) {
      await bantu.jeda(1500);
      await bantu.klik('#ceTypes [data-ce="suggest"][data-s="1"]');
      await bantu.klik('#ceTypes [data-ce="add-field"]');
      await bantu.isi('#ceTypes [data-fi="1"] [data-f="label"]', 'Ukuran lampion');
      await bantu.isi('#ceTypes [data-fi="1"] [data-f="kind"]', 'pilihan');
      await bantu.isi('#ceTypes [data-fi="1"] [data-f="options"]', 'Kecil, Sedang, Besar');
    }
  },
  {
    kalau: () => cari('#ceRefundWrap:not([hidden])'), sasaran: () => tampak('#ceRefundWrap'), teks: 'Karena ada yang berbayar, tulis juga aturan pengembalian uangnya.',
    async aksi(bantu) { await bantu.jeda(1000); await bantu.isi('#ceRefund', 'Jika acara dibatalkan, biaya dikembalikan penuh dalam 7 hari.'); }
  },
  { kalau: diFormAcara, sasaran: () => tampak('#createEventForm [type="submit"]'), tekan: true, emosi: 'semangat', teks: 'Formulirnya sudah lengkap. Terbitkan!' },
  { kalau: () => !diFormAcara(), sasaran: () => cari('.og-hero')?.textContent.includes('Malam Lampion') && tampak('.og-hero'), tunggu: 6000, emosi: 'senang', teks: 'Terbit! Kalau sungguhan, acaranya langsung muncul di Jelajahi dan beranda.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot .og-types'), teks: 'Tiket dan lombamu sudah siap menerima pendaftar. Kalau perlu, jam kegiatannya masih bisa diubah di sini.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot [data-org="edit"]'), teks: 'Ada yang salah tulis? Edit acaranya dari sini, paling lambat 48 jam sebelum mulai.' },
  { emosi: 'sayang', pesta: true, sebelum: () => navigate('organizer'), teks: 'Kamu sudah siap! Data latihannya aku bereskan. Semoga acaramu ramai!', pilihan: [['Siap']] }
];

const TUTORIAL = { umum: langkahUmum, penyelenggara: langkahPenyelenggara };

/** Kosongkan semua yang sedang tampil, lalu muat ulang dari sumber yang sedang aktif: data latihan atau server. */
function gantiData() {
  lupakanAcara();
  lupakanAcaraku();
  lupakanTiket();
  lupakanProfil();
  ['homePostPreview', 'eventModalContent', 'registerContent', 'createEventForm', 'detail'].forEach(id => document.getElementById(id)?.replaceChildren());
  return window.EventArt.refresh();
}

export const mulaiTutorial = (nama = 'umum') => {
  const teks = document.getElementById('postText'), draf = teks.value;   // tulisan pengguna yang belum diposting
  return jalankanTutorial(nama, TUTORIAL[nama], {
    siapkan: () => { mulaiLatihan(); return gantiData(); },
    bereskan: () => {
      // Dilewati saat postingan latihan terbuka: alamatnya tidak ada di server.
      if (getDetailId()) { history.replaceState({ view: 'home' }, '', '/'); navigate('home', false); }
      selesaiLatihan();
      document.getElementById('postForm').reset();
      document.getElementById('postPhotoRemove').click();
      document.getElementById('postTopicChip').classList.remove('is-set');
      teks.value = draf;
      return gantiData();
    }
  });
};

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

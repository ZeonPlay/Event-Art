/**
 * Isi tutorial situs utama: umum (Acara, pendaftaran, lalu Obrolan) dan penyelenggara (Kelola acara). Mesinnya di pemandu.js.
 * Masing-masing muncul sendiri sekali, diulang dari Pengaturan, atau dibuka paksa lewat
 * /?tutorial dan /?tutorial=penyelenggara.
 * Selama tutorial halaman berisi data latihan (latihan.js), jadi pengguna bisa menekan semuanya sungguhan:
 * menyukai, mendaftar, menyetujui, cek-in, sampai menerbitkan acara, tanpa mengubah apa pun di server.
 */
import { kotaAktif } from './search.js';
import { sesi, currentMode, adalahAdmin, bolehIkutAcara } from '../core/store.js';
import { toast } from '../core/dom.js';
import { navigate } from './navigation.js';
import { openAuth } from './auth.js';
import { lupakanAcara } from './events.js';
import { getDetailId } from './feed.js';
import { lupakanAcaraku } from './organizer.js';
import { lupakanProfil } from './profile.js';
import { renderTickets, lupakanTiket } from './tickets.js';
import { berkasFoto, berkasPoster, berkasQris, berkasStruk, kodeTerakhir, komentarTerakhir, postinganTerakhir, latihanTamu, mulaiLatihan, pindaiTiketku, selesaiLatihan, setujuiTiketku, tolakTiketku } from './latihan.js';
import { bolehOtomatis, cari, isiAlasan, jalankanTutorial, permintaanTutorial, semua, tampak, terlihat } from './pemandu.js';

const modalBuka = id => () => document.getElementById(id).classList.contains('open');
const diAcara = () => !!cari('#detail:not([hidden]) .ac');
const diFormAcara = modalBuka('createEventModal');
const diFormDaftar = modalBuka('registerModal');

/** Kartu yang paling berguna untuk dicontohkan: acara yang pendaftarannya dibuka, selain itu yang pertama. */
function kartuContoh() {
  const kartu = semua('#exploreEventGrid .xp-card').filter(terlihat);
  return kartu.find(k => k.classList.contains('is-open')) || kartu[0] || null;
}
/** Baris pertama daftar acara, supaya hasil saringan kategori ikut terlihat. */
function barisPertama() {
  const kartu = semua('#exploreEventGrid .xp-card').filter(terlihat);
  return kartu.filter(k => k.offsetTop === kartu[0].offsetTop);
}
const tombolDaftar = () => tampak('#detail .karcis .button-primary');
const tiketPertama = () => tampak('[data-view-panel="tickets"] .tk');
const tiketTerbuka = () => cari('#ticketModal .tk-qrwrap');
const diDetail = () => !!cari('[data-view-panel="post"]:not([hidden]) .d-post .post');
const komentarku = () => komentarTerakhir() && tampak(`#cList [data-cid="${komentarTerakhir()}"]`);
/** Komentar pertama yang bukan milik pengguna. */
const komentarOrang = () => semua('#cList .c-row:not(.is-reply)').find(el => Number(el.dataset.cid) !== komentarTerakhir() && terlihat(el));
const postinganPenipu = () => semua('#obrolanList .post').find(el => el.textContent.includes('HADIAH GRATIS')) || null;
const menuPenipu = pemilih => () => postinganPenipu()?.querySelector(`.report-menu.show ${pemilih}`) || null;
const diFormLagi = () => cari('#registrationForm');
const modalPosting = modalBuka('postModal');
const keAcara = () => { navigate('home'); window.scrollTo({ top: 0, behavior: 'instant' }); };

const langkahUmum = () => {
  const tamu = latihanTamu();
  const depan = tamu ? '' : sesi.pengguna.nama.trim().split(/\s+/)[0];
  const ikut = bolehIkutAcara();
  return [
    { emosi: 'sapa', teks: `Halo${depan ? `, ${depan}` : ''}! Selamat datang di EventArt!`, sebelum: keAcara },
    { emosi: 'senang', teks: 'Di sini kamu bisa menemukan acara seru, ikut lomba, menyewa stan, sampai dapat tiketnya.' },
    { emosi: 'semangat', teks: 'Yuk, kita coba langsung! Semua isinya cuma data latihan, jadi tekan saja. Tidak ada yang sungguhan.' },
    { sasaran: () => tampak('#acaraUtama .sp'), tunggu: 4000, emosi: 'senang', teks: 'Ini halaman Acara. Yang paling atas rekomendasi: acara yang sedang banyak disukai.' },
    {
      sasaran: () => tampak('#categories'), serta: barisPertama, teks: 'Bingung mau ke mana? Saring dari kategorinya. Sini, aku contohkan.', tunggu: 4000,
      async aksi(bantu) {
        const kembali = () => cari('[data-filter="all"]').click();
        const kartu = kartuContoh();
        await bantu.jeda(500);
        if (kartu) await bantu.ketuk(cari(`[data-filter="${kartu.dataset.category}"]`));
        return kembali;
      }
    },
    { sasaran: kartuContoh, tekan: true, tunggu: 4000, teks: 'Yang ini kelihatannya seru. Coba buka!' },
    { kalau: diAcara, sasaran: () => cari('#detail .ac-komentar') && tampak('#detail .ac-baris'), tunggu: 8000, teks: 'Tanggal, jam, dan tempatnya ada di sini. Cek dulu sebelum berangkat.' },

    // Mendaftar lomba berbayar sampai bukti bayarnya terkirim.
    { kalau: () => diAcara() && ikut, sasaran: () => semua('#detail .karcis').find(el => el.querySelector('button:disabled')), emosi: 'bingung', teks: 'Bagaimana kalau tempatnya habis? Tombolnya mati seperti ini. Makanya daftar lebih awal, ya!' },
    { kalau: () => diAcara() && tombolDaftar(), sasaran: tombolDaftar, tekan: true, emosi: 'semangat', teks: 'Ada lomba cosplay! Kita coba ikut, yuk. Tekan Daftar!' },
    {
      kalau: () => cari('#registrationForm'), sasaran: () => tampak('#registrationForm .field'), emosi: 'ide', teks: 'Isi formulir dari penyelenggara. Biar cepat, aku yang isikan contohnya!',
      async aksi(bantu) {
        await bantu.jeda(500);
        for (const el of semua('#registrationForm [data-q]')) await bantu.isi(`#${el.id}`, el.type === 'checkbox' ? true : el.options ? el.options[1].value : 'Penyihir Bulan');
      }
    },
    { kalau: () => cari('#registrationForm'), sasaran: () => tampak('#registrationForm [type="submit"]'), tekan: true, teks: 'Sudah terisi semua. Sekarang tekan ini!' },
    { kalau: diFormDaftar, sasaran: () => tampak('#registerContent .qris-demo'), tunggu: 3000, teks: 'Kalau berbayar, pindai QRIS penyelenggara dengan aplikasi bank atau dompet digitalmu. Yang ini cuma contoh, jangan dibayar, ya.' },
    {
      kalau: () => cari('#paymentProof'), sasaran: () => tampak('#registerContent .upload-box'), emosi: 'ide', teks: 'Setelah bayar, unggah tangkapan layarnya di sini. Aku pasangkan bukti contoh, ya.',
      async aksi(bantu) {
        await bantu.jeda(500);
        await bantu.berkas('#paymentProof', berkasStruk());
      }
    },
    { kalau: () => cari('#paySend'), sasaran: () => tampak('#paySend'), tekan: true, teks: 'Tinggal kirim! Tekan tombolnya.' },

    // Tanpa mendaftar (akun admin, atau kembali duluan): langsung lihat tiket contoh.
    { kalau: () => diAcara() && !ikut, sasaran: () => tampak('#detail .ac-daftar'), teks: 'Peserta mendaftar lomba, stan, dan tiket dari sini. Akun admin tidak bisa ikut mendaftar.' },
    { kalau: () => diAcara() && !diFormDaftar() && !ikut, sasaran: () => tampak('#dBack'), tekan: true, teks: 'Sekarang kembali dulu ke daftar acaranya.' },
    { kalau: () => cari('[data-view-panel="tickets"]').hidden && !diFormDaftar(), sasaran: () => tampak('[data-nav="tickets"]'), tekan: true, teks: 'Lalu tiketnya ke mana? Tekan yang ini!' },

    { usai: () => !diFormDaftar(), kalau: () => ikut, sasaran: () => tampak('[data-view-panel="tickets"] .tk-item .tk-status.wait'), tunggu: 8000, emosi: 'mikir', teks: 'Terkirim! Sekarang penyelenggara memeriksa pembayaranmu dulu. Statusnya bisa kamu pantau di sini.' },
    // Ditolak, lalu mendaftar lagi.
    { kalau: () => ikut, sebelum: () => { tolakTiketku(); renderTickets(); }, sasaran: () => tampak('[data-view-panel="tickets"] .tk-status.bad')?.closest('.tk'), tunggu: 4000, emosi: 'kaget', teks: 'Yah, ditolak! Bagaimana kalau begini? Tenang, baca dulu alasannya: bukti bayarnya tidak terbaca.' },
    { kalau: () => ikut, sasaran: () => tampak('[data-nav="home"]'), tekan: true, emosi: 'semangat', teks: 'Kamu boleh mendaftar lagi. Tekan Acara!' },
    { kalau: () => ikut, sasaran: kartuContoh, tunggu: 4000, tekan: true, teks: 'Buka lagi acaranya.' },
    { kalau: () => diAcara() && ikut, sasaran: tombolDaftar, tunggu: 6000, tekan: true, teks: 'Tombol Daftarnya masih ada. Tekan!' },
    {
      kalau: diFormLagi, sasaran: () => tampak('#registrationForm .field'), emosi: 'ide', teks: 'Isinya sama seperti tadi, tapi bukti bayarnya kita ganti dengan yang jelas.',
      async aksi(bantu) {
        await bantu.jeda(500);
        for (const el of semua('#registrationForm [data-q]')) await bantu.isi(`#${el.id}`, el.type === 'checkbox' ? true : el.options ? el.options[1].value : 'Penyihir Bulan');
        await bantu.klik('#registrationForm [type="submit"]');
        await bantu.tunggu('#paymentProof');
        await bantu.berkas('#paymentProof', berkasStruk());
      }
    },
    { kalau: () => cari('#paySend'), sasaran: () => tampak('#paySend'), tekan: true, teks: 'Kirim ulang!' },

    { usai: () => !diFormDaftar(), kalau: () => !diFormDaftar() && !diAcara(), sasaran: tiketPertama, tunggu: 5000, tekan: true, emosi: 'kaget', sebelum: () => { setujuiTiketku(); renderTickets(); }, teks: ikut ? 'Wah, kali ini disetujui! Tiketmu terbit. Tekan untuk membukanya!' : 'Tiket yang sudah disetujui muncul di sini. Tekan untuk membukanya!' },
    {
      kalau: tiketTerbuka, sasaran: () => tampak('#ticketModal .tk-qrwrap'), emosi: 'semangat', teks: 'Ini QR tiketmu. Di lokasi, tunjukkan ke penyelenggara. Pura-puranya sekarang sedang dipindai...',
      async aksi(bantu) { await bantu.jeda(2200); pindaiTiketku(); }
    },
    { kalau: tiketTerbuka, sebelum: pindaiTiketku, sasaran: () => cari('#ticketModal .tk-cekin') && tampak('#ticketModal .tk-qrwrap'), tunggu: 5000, emosi: 'senang', pesta: true, teks: 'Cek-in berhasil! Tandanya langsung muncul di tiketmu, dan kamu boleh masuk.' },
    { kalau: () => cari('#ticketModal'), sasaran: () => tampak('#ticketModal .tk-close'), tekan: true, teks: 'Oke, tutup tiketnya.' },
    { sasaran: () => semua('[data-view-panel="tickets"] .tk').find(el => el.textContent.includes('Acara dibatalkan')), emosi: 'bingung', teks: 'Bagaimana kalau acaranya batal? Tiketnya jadi Hangus dan tidak bisa dipakai, seperti yang ini.' },
    { kalau: () => cari('[data-view-panel="tickets"] .tk-item'), emosi: 'ide', teks: 'Uangnya dikembalikan penyelenggara sesuai aturan refund. Kalau tidak kunjung kembali, buka acaranya, tekan titik tiga, lalu laporkan.' },

    // Obrolan: bertanya dan berbagi pengalaman soal acara.
    { sasaran: () => tampak('[data-nav="obrolan"]'), tekan: true, emosi: 'ide', teks: 'Masih ragu acaranya bagus atau tidak? Tanya saja di Obrolan. Tekan ini!' },
    {
      sasaran: () => tampak('.feed-tabs'), teks: 'Di sini orang bertanya soal acara dan berbagi pengalamannya. Lihat, aku pindahkan ke Terbaru!',
      async aksi(bantu) {
        const semula = cari('.feed-tab.active');
        await bantu.jeda(500);
        await bantu.ketuk(cari('[data-feed-tab="latest"]'));
        return () => { if (semula && !semula.classList.contains('active')) semula.click(); };
      }
    },
    { sasaran: () => tampak('#obrolanList .bahas'), tunggu: 4000, teks: 'Kotak ini acara yang sedang dibahas. Kalau penasaran, tekan saja untuk melihat acaranya.' },
    { sasaran: () => tampak('#obrolanList [data-act="heart"]:not(.on)'), tunggu: 4000, tekan: true, emosi: 'sayang', teks: 'Ceritanya membantu? Tekan hatinya!' },

    // Di dalam postingan: komentar, balas, simpan, bagikan, ikuti.
    { sasaran: () => tampak('#obrolanList [data-act="chat"]'), tekan: true, teks: 'Mau ikut mengobrol? Tekan ikon komentar untuk membuka postingannya!' },
    { usai: diDetail, kalau: diDetail, sasaran: komentarOrang, tunggu: 5000, teks: 'Semua komentar ada di sini. Yang terbaru paling atas.' },
    { kalau: diDetail, sasaran: () => { const el = komentarOrang()?.querySelector('.c-like:not(.on)'); return el && terlihat(el) ? el : null; }, tekan: true, emosi: 'sayang', teks: 'Komentar juga bisa disukai. Coba tekan hatinya!' },
    {
      kalau: diDetail, sasaran: () => tampak('#cForm'), emosi: 'ide', teks: 'Sekarang giliranmu berkomentar. Aku tuliskan contohnya, ya!',
      async aksi(bantu) { await bantu.jeda(500); await bantu.isi('#cForm input', 'Wah, lebih enak datang pagi atau sore?'); }
    },
    { kalau: () => cari('#cForm input')?.value, sasaran: () => tampak('#cForm [type="submit"]'), tekan: true, teks: 'Tekan Kirim!' },
    { kalau: diDetail, sasaran: komentarku, tunggu: 4000, emosi: 'senang', teks: 'Komentarmu langsung muncul!' },
    { kalau: diDetail, sasaran: () => komentarOrang()?.querySelector('.c-reply'), tekan: true, teks: 'Mau menanggapi komentar orang? Tekan ini untuk membalas.' },
    {
      kalau: () => cari('#cList .c-field'), sasaran: () => tampak('#cList .c-field'), emosi: 'ide', teks: 'Balasanmu otomatis menyebut namanya. Aku tuliskan, ya.',
      async aksi(bantu) { await bantu.jeda(500); await bantu.isi('#cList .c-field input', 'Asyik, sampai ketemu di sana!'); }
    },
    { kalau: () => cari('#cList .c-field input')?.value, sasaran: () => tampak('#cList .c-field .button-primary'), tekan: true, teks: 'Kirim balasannya!' },
    { usai: () => !cari('#cList .c-field'), kalau: () => diDetail() && cari('#cList .is-reply'), sasaran: komentarku, tunggu: 4000, emosi: 'senang', teks: 'Balasanmu masuk tepat di bawah komentarnya, jadi obrolannya tidak tercampur.' },
    { kalau: diDetail, sasaran: () => komentarku()?.querySelector('.c-delete'), tekan: true, emosi: 'bingung', teks: 'Bagaimana kalau salah tulis? Hapus saja komentarmu. Tekan Hapus!' },
    { kalau: () => cari('[data-yes]'), sasaran: () => tampak('[data-yes]'), tekan: true, teks: 'Yang dihapus tidak bisa kembali, makanya ditanya dulu. Tekan Hapus.' },
    { usai: () => !komentarku(), kalau: () => diDetail() && !komentarku(), sasaran: komentarOrang, tunggu: 3000, emosi: 'senang', teks: 'Sudah bersih! Komentar orang lain tidak ikut terhapus.' },
    { kalau: diDetail, sasaran: () => tampak('#detail .d-post [data-act="mark"]:not(.on)'), tekan: true, teks: 'Mau lihat lagi nanti? Tekan Simpan!' },
    { kalau: diDetail, sasaran: () => tampak('#detail .d-post [data-act="share"]'), tekan: true, teks: 'Mau kasih lihat teman? Tekan Bagikan!' },
    { kalau: diDetail, sasaran: () => tampak('#detail .d-post [data-act="share"]'), emosi: 'senang', teks: 'Di HP kamu bisa langsung memilih WhatsApp atau aplikasi lain. Di laptop, tautannya disalin dan tinggal ditempel.' },
    { kalau: diDetail, sasaran: () => tampak('#detail .d-post .s-follow'), tekan: true, emosi: 'semangat', teks: 'Ceritanya sering berguna? Ikuti orangnya, dan kabarnya muncul di tab Mengikuti.' },
    { kalau: diDetail, sasaran: () => tampak('#dBack'), tekan: true, teks: 'Oke, kembali ke Obrolan.' },

    // Kalau ketemu penipu: laporkan, lalu blokir.
    { sasaran: postinganPenipu, tunggu: 4000, emosi: 'kaget', teks: 'Eh, postingan ini minta kode OTP! Bagaimana kalau ketemu yang begini? Jangan diikuti, ya.' },
    { sasaran: () => postinganPenipu()?.querySelector('.more-btn'), tekan: true, teks: 'Laporkan saja. Tekan titik tiganya!' },
    { kalau: menuPenipu('button'), sasaran: menuPenipu('button'), tekan: true, teks: 'Tekan Laporkan postingan.' },
    ...isiAlasan('Penipuan, meminta kode OTP', 'Ceritakan masalahnya, supaya admin cepat paham. Aku tuliskan, ya.', 'Tekan Laporkan!'),
    { sasaran: postinganPenipu, tunggu: 3000, emosi: 'senang', teks: 'Laporannya sampai ke admin. Kalau terbukti melanggar, postingannya disembunyikan.' },
    { sasaran: () => postinganPenipu()?.querySelector('.more-btn'), tekan: true, emosi: 'marah', teks: 'Masih malas melihatnya? Blokir juga akunnya. Tekan titik tiganya lagi.' },
    { kalau: menuPenipu('[data-block]'), sasaran: menuPenipu('[data-block]'), tekan: true, teks: 'Sekarang tekan Blokir akun.' },
    { kalau: () => cari('[data-yes]'), sasaran: () => tampak('[data-yes]'), tekan: true, teks: 'Tekan Blokir untuk memastikan.' },
    { kalau: () => !cari('[data-yes]'), emosi: 'senang', teks: 'Hilang! Kalian tidak bisa saling melihat lagi. Berubah pikiran? Buka blokirnya di Pengaturan.' },

    // Membuat postingan.
    { sasaran: () => tampak('.composer'), tunggu: 4000, tekan: true, emosi: 'ide', teks: 'Punya pertanyaan atau cerita soal acara? Tulis dari sini!' },
    {
      kalau: modalPosting, sasaran: () => tampak('#postText'), emosi: 'semangat', teks: 'Tulis ceritamu, pilih acaranya, lalu tambahkan foto kalau ada. Aku contohkan!',
      async aksi(bantu) {
        await bantu.jeda(500);
        await bantu.isi('#postText', 'Ada yang mau ke Zine Market juga? Berangkat bareng, yuk!');
        await bantu.berkas('#postPhoto', berkasFoto());
        await bantu.tunggu('#postAcara option:nth-child(2)');
        const zine = [...cari('#postAcara').options].find(o => o.text.includes('Zine Market'));
        if (zine) await bantu.isi('#postAcara', zine.value);
      }
    },
    { kalau: () => modalPosting() && cari('#postText').value, sasaran: () => tampak('.pc-submit'), tekan: true, teks: 'Sudah siap. Tekan Posting!' },
    { usai: () => !modalPosting(), kalau: () => !modalPosting(), sasaran: () => postinganTerakhir() && tampak(`#obrolanList .post[data-post-id="${postinganTerakhir()}"]`), tunggu: 5000, emosi: 'senang', teks: 'Terbit! Postinganmu juga muncul di halaman acaranya, jadi orang yang melihat acara itu bisa ikut menjawab.' },

    { sasaran: () => tampak('.mobile-bottom [data-nav="profile"], .left-rail [data-nav="profile"]'), tekan: true, teks: 'Terakhir, tekan profilmu.' },
    { sasaran: () => tampak('.profile-overview:not(.is-memuat)'), serta: () => [cari('#profileAvatar')], tunggu: 5000, teks: `Ini profilmu${tamu ? ' nanti' : ''}. Ganti foto dan bio, atau lihat lagi postinganmu dari sini.` },
    { sasaran: () => tampak('[data-profile-tab="saved"]'), tekan: true, teks: 'Ingat postingan yang kamu simpan tadi? Tekan Tersimpan!' },
    { kalau: () => cari('[data-profile-tab="saved"].active'), sasaran: () => tampak('#profileContent .post'), tunggu: 4000, emosi: 'senang', teks: 'Nah, ini dia! Cuma kamu yang bisa melihat daftar ini.' },
    { kalau: adalahAdmin, sasaran: () => tampak('[data-role-admin]'), emosi: 'ide', teks: 'Kamu juga admin! Area admin dibuka dari sini. Nanti aku pandu juga di sana.' },
    {
      emosi: 'sayang', pesta: true, sebelum: keAcara,
      teks: tamu ? 'Selesai! Data latihannya aku bereskan. Buat akun dulu, yuk, supaya bisa daftar acara yang sungguhan!' : 'Selesai! Data latihannya aku bereskan. Kalau mau mengulang, aku ada di Pengaturan. Sampai ketemu di acara!',
      pilihan: tamu ? [['Nanti saja'], ['Buat akun', () => openAuth('daftar')]] : [['Mulai jelajah']]
    }
  ];
};

const diKelola = () => cari('#organizerRoot .og-tabs');
const tabKelola = nama => () => tampak(`.og-tabs [data-tab="${nama}"]`);
/** Baris pendaftar yang tadi disetujui, dikenali dari kode tiketnya. */
const barisDisetujui = () => semua('#organizerRoot .og-reg').find(el => kodeTerakhir() && el.querySelector('.og-ticket code')?.textContent === kodeTerakhir());
const kartuLampion = () => semua('.og-card, .xp-card').find(el => terlihat(el) && el.textContent.includes('Malam Lampion')) || null;
/** Kotak lomba di Pengaturan (yang pertama tiket masuk). */
const kotakLomba = isi => () => semua('#organizerRoot .og-type').find(el => el.textContent.includes('Lomba Merakit'))?.querySelector(isi) || null;
const hasilCekin = tanda => () => tampak(`#organizerRoot .og-result.${tanda}`);
const diFormLomba = () => diFormAcara() && cari('#ceTypes .ce-type');
const tigaMingguLagi = () => new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10);

const langkahPenyelenggara = () => [
  { emosi: 'semangat', teks: 'Wah, kamu penyelenggara! Yuk, latihan mengelola acara.', sebelum: () => navigate('organizer') },
  { emosi: 'senang', teks: 'Acara dan pesertanya cuma data latihan. Acaramu yang asli aman, jadi tekan saja.' },
  { sasaran: () => tampak('.og-stats'), tunggu: 6000, teks: 'Ringkasannya di sini: acara yang akan datang dan pendaftar yang menunggu persetujuanmu.' },

  { sasaran: () => tampak('.og-list'), teks: 'Di bawahnya semua acaramu. Yang sudah selesai atau dibatalkan dikumpulkan di bagian terpisah.' },

  // Memeriksa pendaftar.
  { sasaran: () => semua('.og-card').find(el => el.querySelector('.og-wait')), tekan: true, emosi: 'kaget', teks: 'Eh, ada yang menunggu persetujuan! Buka acaranya.' },
  { sasaran: () => tampak('#organizerRoot .og-mini'), tunggu: 6000, teks: 'Ini halaman Kelola. Jumlah pendaftar, yang menunggu, yang disetujui, dan yang sudah datang terlihat di sini.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot .og-reg.is-wait'), teks: 'Ini pendaftar barunya, lengkap dengan jawaban formulir yang kamu buat.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot .og-reg.is-wait .og-proof'), emosi: 'mikir', teks: 'Yang ini bukti bayarnya, tekan untuk memperbesar. Cocokkan dulu dengan uang yang masuk ke rekeningmu, ya.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot [data-org="approve"]'), tekan: true, teks: 'Yang ini sudah beres. Tekan Setujui!' },
  { kalau: () => cari('[data-yes]'), sasaran: () => tampak('[data-yes]'), tekan: true, teks: 'Karena berbayar, kamu ditanya sekali lagi. Tekan Setujui.' },
  { kalau: diKelola, sasaran: barisDisetujui, tunggu: 4000, emosi: 'senang', teks: 'Tiketnya langsung terbit, lengkap dengan kodenya. Pesertanya bisa melihat QR-nya di akun mereka.' },

  { kalau: diKelola, sasaran: () => tampak('#organizerRoot [data-org="reject"]'), tekan: true, emosi: 'mikir', teks: 'Pendaftar berikutnya buktinya buram. Kalau ada yang tidak beres, tekan Tolak.' },
  {
    kalau: () => cari('#reasonText'), sasaran: () => tampak('#reasonText'), emosi: 'ide', teks: 'Alasannya wajib diisi, dan pesertanya bisa membacanya. Aku tuliskan contohnya.',
    async aksi(bantu) { await bantu.jeda(500); await bantu.isi('#reasonText', 'Bukti pembayaran tidak terbaca'); }
  },
  { kalau: () => cari('#reasonText')?.value, sasaran: () => tampak('.modal-backdrop.open form:has(#reasonText) [type="submit"]'), tekan: true, teks: 'Sekarang tekan Tolak.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot [data-filter="ditolak"]'), tunggu: 3000, tekan: true, teks: 'Pendaftarnya sudah banyak? Saring menurut statusnya. Coba tekan Ditolak!' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot .og-reg'), teks: 'Nah, yang ditolak terkumpul di sini beserta alasannya. Pesertanya masih boleh mendaftar lagi.' },

  // Cek-in di hari acara.
  { kalau: diKelola, sasaran: tabKelola('cekin'), tekan: true, teks: 'Sekarang bayangkan hari acaranya tiba. Tekan Cek-in!' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot .og-progress'), tunggu: 3000, teks: 'Berapa orang yang sudah datang? Hitungannya bergerak sendiri setiap ada yang cek-in.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot [data-org="scan"]'), emosi: 'ide', teks: 'Di lokasi, pindai QR peserta dengan kamera dari sini.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot .og-photo-btn'), teks: 'Kameranya bermasalah? Foto dulu QR-nya, lalu pilih fotonya lewat tombol ini.' },
  {
    kalau: () => cari('#checkinCode') && kodeTerakhir(), sasaran: () => tampak('#organizerRoot .og-code'), teks: 'Atau ketik kode tiketnya. Aku isikan kode yang tadi, ya.',
    async aksi(bantu) { await bantu.jeda(500); await bantu.isi('#checkinCode', kodeTerakhir()); }
  },
  { kalau: () => cari('#checkinCode')?.value, sasaran: () => tampak('#organizerRoot .og-code [type="submit"]'), tekan: true, teks: 'Tekan Cek-in!' },
  { kalau: diKelola, sasaran: hasilCekin('ok'), tunggu: 3000, emosi: 'senang', teks: 'Sah! Nama dan jenis tiketnya muncul, jadi kamu bisa mencocokkan orangnya.' },
  {
    kalau: () => cari('#checkinCode') && kodeTerakhir(), sasaran: () => tampak('#organizerRoot .og-code'), emosi: 'mikir', teks: 'Bagaimana kalau tiketnya dipinjamkan ke teman? Kita coba masukkan kode yang sama.',
    async aksi(bantu) { await bantu.jeda(500); await bantu.isi('#checkinCode', kodeTerakhir()); }
  },
  { kalau: () => cari('#checkinCode')?.value, sasaran: () => tampak('#organizerRoot .og-code [type="submit"]'), tekan: true, teks: 'Tekan Cek-in lagi!' },
  { kalau: diKelola, sasaran: hasilCekin('warn'), tunggu: 3000, emosi: 'marah', teks: 'Ketahuan! Tiket yang sudah dipakai langsung ditandai, lengkap dengan jam masuknya.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot .og-recent'), teks: 'Yang baru datang tercatat di sini, jadi gampang dicek kalau ada yang bertanya.' },
  { kalau: diKelola, sasaran: () => tampak('.og-back'), tekan: true, teks: 'Kembali ke daftar acaramu dulu.' },

  // Membuat acara.
  { sasaran: () => tampak('.og-create'), tunggu: 6000, tekan: true, emosi: 'semangat', teks: 'Sekarang bikin acara sendiri. Tekan Buat acara!' },
  {
    usai: diFormAcara, kalau: diFormAcara, sasaran: () => tampak('#createEventForm .field'), tunggu: 4000, emosi: 'ide', teks: 'Mulai dari nama, kategori, dan jadwalnya. Aku contohkan, ya!',
    async aksi(bantu) {
      await bantu.jeda(500);
      for (const [pemilih, nilai] of [['#ceTitle', 'Malam Lampion Kota'], ['#ceCategory', 'seni'], ['#ceDate', tigaMingguLagi()], ['#ceTime', '18:00']]) await bantu.isi(pemilih, nilai);
    }
  },
  {
    kalau: diFormAcara, sasaran: () => cari('#ceProvince')?.closest('.field'), teks: 'Lalu tempatnya. Tulis yang jelas supaya pengunjung tidak nyasar.',
    async aksi(bantu) {
      await bantu.jeda(500);
      const provinsi = [...cari('#ceProvince').options].find(o => o.textContent === 'Lampung') || cari('#ceProvince').options[1];
      for (const [pemilih, nilai] of [['#ceProvince', provinsi.value], ['#ceCity', 'Bandar Lampung'], ['#ceVenue', 'Taman Gajah'], ['#ceDesc', 'Merakit lampion, lalu menyalakannya bersama.']]) await bantu.isi(pemilih, nilai);
    }
  },
  {
    kalau: diFormAcara, sasaran: () => cari('#cePoster')?.closest('.field'), emosi: 'senang', teks: 'Pasang poster biar acaramu menarik di halaman Acara. Ini aku pilihkan satu.',
    async aksi(bantu) { await bantu.jeda(500); await bantu.berkas('#cePoster', berkasPoster()); }
  },

  // Cara masuk: tiket dan kuotanya.
  { kalau: diFormAcara, sasaran: () => tampak('#ceTiket'), teks: 'Ini untuk penonton. Bebas datang artinya mereka tinggal datang. Kalau mau mendata mereka, pakai tiket.' },
  { kalau: diFormAcara, sasaran: () => tampak('[data-ce="masuk-tiket"]'), tekan: true, teks: 'Kita coba pakai tiket. Tekan ini!' },
  {
    kalau: () => cari('#ceTiket .ce-tiket'), sasaran: () => tampak('#ceTiket .ce-tiket'), emosi: 'ide', teks: 'Tiketnya bisa gratis atau berbayar, dan jumlahnya bisa dibatasi. Aku batasi 100 orang, ya.',
    async aksi(bantu) {
      await bantu.jeda(500);
      await bantu.klik('#ceTiket [data-ce="add-quota"]');
      await bantu.isi('#ceTiket [data-t="quota"]', '100');
    }
  },

  // Lomba: jam, kuota, biaya dengan QRIS, dan pertanyaan.
  { kalau: diFormAcara, sasaran: () => tampak('[data-ce="add-type"]'), tekan: true, emosi: 'semangat', teks: 'Ada lomba atau stan juga? Tekan Tambah lomba atau stan!' },
  {
    kalau: diFormLomba, sasaran: () => tampak('#ceTypes .field'), emosi: 'ide', teks: 'Beri nama lombanya, lalu atur jam dan jumlah pesertanya. Semuanya boleh beda dari jam acara.',
    async aksi(bantu) {
      await bantu.jeda(500);
      await bantu.isi('#ceTypes [data-t="name"]', 'Lomba Merakit Lampion');
      await bantu.klik('#ceTypes [data-ce="add-schedule"]');
      await bantu.isi('#ceTypes [data-t="start"]', '19:00');
      await bantu.isi('#ceTypes [data-t="end"]', '20:30');
      await bantu.klik('#ceTypes [data-ce="add-quota"]');
      await bantu.isi('#ceTypes [data-t="quota"]', '30');
    }
  },
  {
    kalau: diFormLomba, sasaran: () => tampak('#ceTypes [data-ce="add-fee"]'), teks: 'Berbayar? Isi biayanya, kapan pendaftaran ditutup, dan QRIS-mu. Uangnya langsung masuk ke rekeningmu.',
    async aksi(bantu) {
      const qris = await berkasQris();
      await bantu.jeda(500);
      await bantu.klik('#ceTypes [data-ce="add-fee"]');
      await bantu.isi('#ceTypes [data-t="price"]', '25000');
      await bantu.isi('#ceTypes [data-t="closeHours"]', '24');
      await bantu.berkas('#ceTypes [data-t="qris"]', qris);
    }
  },
  {
    kalau: diFormLomba, sasaran: () => tampak('#ceTypes .ce-suggest'), emosi: 'mikir', teks: 'Perlu data lain dari peserta? Pilih contoh cepat, atau tulis pertanyaanmu sendiri.',
    async aksi(bantu) {
      await bantu.jeda(500);
      await bantu.klik('#ceTypes [data-ce="suggest"][data-s="1"]');
      await bantu.klik('#ceTypes [data-ce="add-field"]');
      await bantu.isi('#ceTypes [data-fi="1"] [data-f="label"]', 'Ukuran lampion');
      await bantu.isi('#ceTypes [data-fi="1"] [data-f="kind"]', 'pilihan');
      await bantu.isi('#ceTypes [data-fi="1"] [data-f="options"]', 'Kecil, Sedang, Besar');
    }
  },
  { kalau: diFormLomba, sasaran: () => tampak('#ceTypes [data-fi="1"] .ce-q-row') || tampak('#ceTypes .ce-q-row'), teks: 'Jawabannya bisa berupa teks, angka, pilihan, centang persetujuan, atau unggahan berkas. Kamu juga yang menentukan wajib atau tidaknya.' },
  {
    kalau: () => cari('#ceRefundWrap:not([hidden])'), sasaran: () => tampak('#ceRefundWrap'), teks: 'Karena ada yang berbayar, tulis juga aturan pengembalian uangnya.',
    async aksi(bantu) { await bantu.jeda(500); await bantu.isi('#ceRefund', 'Jika acara dibatalkan, biaya dikembalikan penuh dalam 7 hari.'); }
  },
  { kalau: diFormAcara, sasaran: () => tampak('#createEventForm [type="submit"]'), tekan: true, emosi: 'semangat', teks: 'Formulirnya sudah lengkap. Terbitkan!' },
  { usai: () => !diFormAcara(), kalau: () => !diFormAcara(), sasaran: () => cari('.og-hero')?.textContent.includes('Malam Lampion') && tampak('.og-hero'), tunggu: 6000, emosi: 'senang', teks: 'Terbit! Sekarang kita intip dari sisi pengunjung, yuk.' },
  { sebelum: () => navigate('home'), sasaran: kartuLampion, tunggu: 5000, emosi: 'senang', teks: 'Acaramu langsung muncul di halaman Acara, lengkap dengan posternya. Orang juga bisa membahasnya di Obrolan.' },
  { sasaran: () => tampak('[data-nav="organizer"]'), tekan: true, teks: 'Kembali ke Kelola acara untuk mengaturnya.' },
  { sasaran: kartuLampion, tunggu: 6000, tekan: true, teks: 'Buka acara yang baru kamu buat!' },

  // Mengatur acara yang sudah terbit.
  { usai: () => cari('#organizerRoot .og-bar-top'), kalau: () => cari('#organizerRoot .og-bar-top'), sasaran: tabKelola('pengaturan'), tunggu: 6000, tekan: true, teks: 'Semua yang bisa diubah ada di Pengaturan. Tekan!' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot .og-types'), teks: 'Di sini terlihat berapa tempat yang sudah terisi, untuk tiket dan setiap lomba.' },
  { kalau: diKelola, sasaran: kotakLomba('[data-org="jam-ubah"]'), tekan: true, teks: 'Jam lombanya mundur? Tekan Ubah!' },
  {
    kalau: () => cari('.og-jam-form'), sasaran: () => tampak('.og-jam-form'), emosi: 'ide', teks: 'Jam baru langsung tampil di halaman acara dan tiket peserta. Aku mundurkan sedikit, ya.',
    async aksi(bantu) {
      await bantu.jeda(500);
      await bantu.isi('.og-jam-form [name="mulai"]', '19:30');
      await bantu.isi('.og-jam-form [name="selesai"]', '21:00');
    }
  },
  { kalau: () => cari('.og-jam-form'), sasaran: () => tampak('.og-jam-form [type="submit"]'), tekan: true, teks: 'Tekan Simpan jam!' },
  { kalau: diKelola, sasaran: kotakLomba('[data-org="toggle-type"]'), tunggu: 3000, tekan: true, teks: 'Pesertanya sudah cukup sebelum kuota penuh? Tekan Tutup pendaftaran.' },
  { kalau: diKelola, sasaran: () => kotakLomba('[data-closed="1"]')()?.closest('.og-type'), tunggu: 3000, emosi: 'senang', teks: 'Sudah ditutup, dan yang lain tetap berjalan. Mau dibuka lagi? Tekan tombol yang sama.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot [data-org="edit"]'), tekan: true, teks: 'Tempat atau jadwalnya berubah? Tekan Edit acara! Batasnya 48 jam sebelum mulai.' },
  {
    usai: diFormAcara, kalau: diFormAcara, sasaran: () => cari('#ceVenue')?.closest('.field'), tunggu: 4000, emosi: 'ide', teks: 'Info acara dan posternya bisa diganti. Lomba dan stan tidak bisa, jadi cek baik-baik sebelum terbit.',
    async aksi(bantu) { await bantu.jeda(500); await bantu.isi('#ceVenue', 'Lapangan Saburai'); }
  },
  { kalau: diFormAcara, sasaran: () => tampak('#createEventForm [type="submit"]'), tekan: true, teks: 'Tekan Simpan perubahan!' },
  { usai: () => !diFormAcara() && diKelola(), kalau: () => !diFormAcara() && diKelola(), sasaran: () => cari('.og-hero')?.textContent.includes('Saburai') && tampak('.og-hero'), tunggu: 5000, emosi: 'senang', teks: 'Tempatnya sudah berganti. Kabari juga pesertamu supaya tidak salah datang, ya.' },

  // Membatalkan dan menghapus.
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot [data-org="cancel"]'), tekan: true, emosi: 'kaget', teks: 'Terpaksa batal? Ini cuma latihan, jadi coba tekan Batalkan acara.' },
  { kalau: () => cari('[data-yes]'), sasaran: () => tampak('.modal-backdrop.open [role="alertdialog"]'), emosi: 'marah', teks: 'Baca dulu! Semua tiket hangus, dan kamu wajib mengembalikan uang peserta. Acara yang dibatalkan tidak bisa dipulihkan.' },
  { kalau: () => cari('[data-yes]'), sasaran: () => tampak('[data-yes]'), tekan: true, teks: 'Karena cuma latihan, tekan Batalkan acara.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot .og-notice'), tunggu: 4000, teks: 'Acaranya ditandai batal, dan pendaftarannya berhenti.' },
  { kalau: diKelola, sasaran: () => tampak('#organizerRoot [data-org="delete"]'), tekan: true, teks: 'Setelah dibatalkan, barulah acaranya bisa dihapus. Tekan Hapus acara.' },
  { kalau: () => cari('[data-yes]'), sasaran: () => tampak('[data-yes]'), tekan: true, teks: 'Kalau sudah ada pendaftar, data mereka tetap tersimpan. Tekan Hapus.' },
  { usai: () => !diKelola(), kalau: () => !diKelola(), sasaran: () => tampak('.og-list'), tunggu: 5000, emosi: 'senang', teks: 'Acaranya sudah hilang dari daftarmu. Kamu sudah mencoba semuanya!' },
  { emosi: 'sayang', pesta: true, sebelum: () => navigate('organizer'), teks: 'Kamu sudah siap! Data latihannya aku bereskan. Semoga acaramu ramai!', pilihan: [['Siap']] }
];

const TUTORIAL = { umum: langkahUmum, penyelenggara: langkahPenyelenggara };

/** Kosongkan semua yang sedang tampil, lalu muat ulang dari sumber yang sedang aktif: data latihan atau server. */
function gantiData() {
  lupakanAcara();
  lupakanAcaraku();
  lupakanTiket();
  lupakanProfil();
  ['obrolanList', 'acaraUtama', 'registerContent', 'createEventForm', 'detail'].forEach(id => document.getElementById(id)?.replaceChildren());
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
      ['postTopicChip', 'postAcaraChip'].forEach(id => document.getElementById(id).classList.remove('is-set'));
      document.getElementById('postAcara').length = 1;   // buang acara latihan dari pilihan
      teks.value = draf;
      return gantiData();
    }
  });
};

/** Mesin pencari selalu dianggap pengunjung baru. Tanpa ini, yang tercatat di Google adalah acara latihan, bukan yang asli. */
const PERAYAP = /bot|crawl|spider|slurp|lighthouse|google-inspectiontool|facebookexternalhit/i.test(navigator.userAgent);

function cobaOtomatis(halaman) {
  if (PERAYAP) return;
  // Halaman kota biasanya dibuka dari Google: biarkan orangnya melihat acara yang ia cari dulu.
  const nama = halaman === 'home' && !kotaAktif() ? 'umum' : halaman === 'organizer' && location.pathname === '/organizer' ? 'penyelenggara' : null;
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

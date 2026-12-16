/**
 * Halaman Tentang EventArt (/tentang), Panduan komunitas (/panduan), dan Kebijakan privasi (/privasi).
 * Isi Kebijakan privasi harus sesuai cara kerja server. Ubah di sini kalau data yang disimpan,
 * yang boleh melihatnya (server/rute/berkas.js), atau layanan pihak lain berubah.
 */
import { kepalaHalaman } from './navigation.js';

const QR_CONTOH = new URL('../../assets/qr-contoh.svg', import.meta.url).pathname;   // benar dari alamat halaman mana pun

// TODO: isi dengan kontak yang boleh dilihat umum, mis. '<a href="mailto:…">…</a>'.
const KONTAK = '';

const daftar = baris => `<ul class="if-baris">${baris.map(isi => `<li>${isi}</li>`).join('')}</ul>`;
const stiker = (warna, judul) => `<h2 class="if-stiker st-${warna}"><span>${judul}</span></h2>`;

const TENTANG = `
<p class="if-buka">Cari acaranya, daftar, lalu datang bawa ini</p>
<figure class="if-contoh">
  <div class="if-tiket">
    <div class="if-tiket-isi">
      <strong>Lomba Gambar 2&nbsp;Jam</strong>
      <span>Sab, 16 Jan 2027<br>13.00 WIB</span>
      <span>Bandar Lampung</span>
      <span class="if-tiket-nama"><small>Peserta</small>Rani Ayu</span>
    </div>
    <div class="if-tiket-qr"><img src="${QR_CONTOH}" width="96" height="96" alt="QR contoh berisi tautan ke EventArt"><code>CONTOH</code></div>
  </div>
  <figcaption>Tiket contoh. QR-nya bisa dipindai dan membuka EventArt.</figcaption>
</figure>
<h2>Dari lihat poster sampai cek-in</h2>
<ol class="if-langkah">
  <li><strong>Ketemu acaranya</strong><span>Di halaman Acara: musik, seni, pop culture, komunitas, sampai pasar kreatif.</span></li>
  <li><strong>Isi formulirnya</strong><span>Masih ragu? Tanya dulu di kolom komentar acaranya. Pertanyaan di formulirnya dibuat penyelenggara. Kalau acaranya bebas datang, kamu hanya perlu mendaftar untuk ikut lomba atau stannya.</span></li>
  <li><strong>Bayar kalau ada biayanya</strong><span>Scan QRIS penyelenggara, lalu unggah bukti bayarnya.</span></li>
  <li><strong>Tunggu dicek</strong><span>Penyelenggara memeriksa pendaftar satu per satu, jadi tidak langsung disetujui.</span></li>
  <li><strong>Tunjukkan QR-nya</strong><span>Tiketmu muncul di Tiket saya. Satu tiket untuk sekali cek-in.</span></li>
</ol>
<h2>Uangnya tidak lewat EventArt</h2>
<p>Pembayaran langsung masuk ke penyelenggara. EventArt tidak menampung, memeriksa, atau mengembalikannya, jadi baca aturan refund di halaman acara sebelum membayar.</p>
<h2>Mau buka pendaftaran sendiri?</h2>
<p>Pilih Jadi penyelenggara di <a href="/settings" data-buka="settings">Pengaturan</a>. Ceritakan kegiatanmu dan lampirkan satu gambar bukti, nanti admin yang meninjau.</p>`;

const PANDUAN = `
<p class="if-buka">Aturan main sebelum posting, komentar, atau buka pendaftaran</p>
${stiker('seni', 'Boleh banget')}
${daftar([
    'Pamer gambar, cosplay, atau stan yang baru jadi',
    'Repost fanart, asal nama pembuatnya ditulis',
    'Unggah foto orang dari dekat, asal sudah izin. Untuk anak-anak, izin orang tuanya'
  ])}
${stiker('pasar', 'Jangan')}
${daftar([
    'Menghina, mengancam, atau mengajak menyerang orang',
    'Konten seksual, kekerasan sadis, atau yang melanggar hukum',
    'Menyebar alamat, nomor HP, atau data pribadi orang lain',
    'Mengaku gambar orang sebagai karyamu',
    'Bukti bayar editan, acara fiktif, dan spam',
    'Menyamar jadi orang atau penyelenggara lain'
  ])}
${stiker('komunitas', 'Kalau kamu penyelenggara')}
${daftar([
    'Tulis jam, tempat, biaya, dan aturan refund sesuai kenyataan',
    'Cek pendaftar secepatnya, dan tulis alasan yang jelas kalau menolak',
    'Acara batal? Kembalikan uang peserta sesuai aturan refund yang kamu tulis',
    'Pakai jawaban dan berkas peserta untuk acara itu saja'
  ])}
<h2>Lihat yang melanggar?</h2>
<p>Ketuk titik tiga di postingannya, pilih <strong>Laporkan postingan</strong>, lalu tulis alasannya. Acara juga begitu: titik tiganya ada di halaman acaranya. Kalau cuma tidak mau melihat seseorang, blokir dari profilnya.</p>
<p>Admin bisa menyembunyikan atau menghapus postingan, dan menonaktifkan akun. Setiap tindakan admin dicatat beserta alasannya.</p>`;

const privasi = () => `
<p class="if-buka">Siapa yang bisa melihat datamu</p>
<dl class="if-siapa">
  <div><dt>Semua orang</dt><dd>Nama, username, foto, bio, postingan, komentar, dan akun yang kamu ikuti. Yang belum punya akun juga bisa melihatnya.</dd></div>
  <div><dt>Penyelenggara acaramu</dt><dd>Nama pendaftar, username, jawaban formulir, berkas, bukti bayar, dan waktu cek-in. Hanya untuk acaranya sendiri.</dd></div>
  <div><dt>Admin</dt><dd>Email, laporan yang kamu kirim, dan bukti pengajuan penyelenggara.</dd></div>
  <div><dt>Hanya kamu</dt><dd>Postingan yang kamu simpan dan akun yang kamu blokir.</dd></div>
</dl>
<p>Kata sandi disimpan dalam bentuk teracak (hash), jadi kami pun tidak bisa membacanya. Pengelola server secara teknis bisa membuka database untuk perawatan dan backup. Data tidak dijual.</p>
<h2>Yang tersimpan di browsermu</h2>
<p>Satu cookie supaya kamu tetap masuk, paling lama 30 hari, pilihan tema gelap atau terang, catatan bahwa tutorialnya sudah pernah kamu lihat, dan pilihan suaranya.</p>
<h2>Layanan lain yang ikut terlibat</h2>
<p>Situs ini lewat jaringan Cloudflare dan memakai huruf dari Google Fonts. Keduanya menerima alamat IP-mu saat halaman dibuka. Dari situ Cloudflare memperkirakan provinsimu, dan kami memakainya bersama lokasi acara yang pernah kamu ikuti untuk mendahulukan acara terdekat. Perkiraan itu tidak disimpan. Kalau kamu masuk dengan Google, kami menerima nama, email, dan id akun Google-mu. Cloudflare juga menghitung kunjungan, halaman yang dibuka, dan jenis perangkat, tanpa cookie.${window.dataLayer ? ' Google Analytics menghitung kunjungan dan memasang cookie-nya sendiri.' : ''}</p>
<h2>Berapa lama disimpan</h2>
<p>Selama akunmu ada. Postingan yang kamu hapus hilang beserta fotonya, tapi salinannya bisa tertinggal di backup. Data pendaftaran dan bukti bayar tetap disimpan setelah acara selesai, untuk jaga-jaga kalau ada masalah pembayaran.</p>
<h2>Mengubah atau menghapus datamu</h2>
<p>Profil bisa diubah lewat Edit profil, dan postingan serta komentar bisa kamu hapus sendiri. Tombol hapus akun belum ada. Untuk itu, atau untuk meminta salinan datamu, ${KONTAK ? `hubungi ${KONTAK}.` : 'hubungi kontak resmi EventArt. Kontaknya sedang disiapkan dan akan ditulis di sini.'}</p>
<p class="if-tanggal">Berlaku sejak 16 Desember 2026</p>`;

const HALAMAN = {
  tentang: ['Tentang EventArt', () => TENTANG],
  panduan: ['Panduan komunitas', () => PANDUAN],
  privasi: ['Kebijakan privasi', privasi]
};

export function renderInfo(nama) {
  const [judul, isi] = HALAMAN[nama];
  document.querySelector('[data-view-panel="info"]').innerHTML = `${kepalaHalaman(judul, 'settings')}<article class="if-isi">${isi()}</article>`;
}

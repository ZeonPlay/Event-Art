/**
 * Data latihan untuk tutorial: acara, pendaftar, tiket, postingan, dan antrean admin buatan.
 * Semuanya hanya hidup di memori browser selama tutorial. Tidak ada yang dikirim ke server atau masuk
 * database, jadi pengguna bebas mendaftar, menyetujui, atau menonaktifkan akun contoh.
 * Bentuk jawabannya sama dengan server/rute/*.js.
 */
import { aturLatihan, ApiError } from '../core/api.js';
import { sesi, NAMA_TIKET } from '../core/store.js';

const MENIT = 60000, HARI = 1440 * MENIT;
const lalu = menit => new Date(Date.now() - menit * MENIT).toISOString();
/** Jam tertentu (WIB) pada n hari lagi. */
const pada = (n, jam) => { const d = new Date(Date.now() + n * HARI); d.setUTCHours(jam - 7, 0, 0, 0); return d.toISOString(); };

/* ---------- Gambar ---------- */
const QR = new URL('../../assets/qr-contoh.svg', import.meta.url).pathname;
const svg = (w, h, isi) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="sans-serif">${isi}</svg>`;
const alamatGambar = isi => 'data:image/svg+xml,' + encodeURIComponent(isi);
const STRUK = svg(300, 400, `<path fill="#e8edf1" d="M0 0h300v400H0z"/><path fill="#fff" d="M30 30h240v330l-20 14-20-14-20 14-20-14-20 14-20-14-20 14-20-14-20 14-20-14-20 14-20-14z"/><circle cx="150" cy="90" r="30" fill="#1f9d61"/><path d="M136 91l10 10 19-21" fill="none" stroke="#fff" stroke-width="6"/><g text-anchor="middle" fill="#14181d"><text x="150" y="156" font-size="19" font-weight="700">Pembayaran berhasil</text><text x="150" y="200" font-size="28" font-weight="700">Rp35.000</text><text x="150" y="246" font-size="15" fill="#59616b">QRIS · Otaku Parade Fest</text><text x="150" y="310" font-size="22" font-weight="700" fill="#c9401c">CONTOH</text></g>`);
const PANGGUNG = svg(400, 300, '<path fill="#252b4d" d="M0 0h400v300H0z"/><path fill="#ffd24d" opacity=".35" d="M90 0l-70 210h130zM310 0l-60 210h130zM200 0l-65 210h130z"/><path fill="#e2552b" d="M40 190h320v34H40z"/><g fill="#12152a"><path d="M0 300v-40q20-30 40 0 18-34 38 0 20-28 42 0 18-36 40 0 20-30 42 0 18-34 40 0 20-28 40 0 18-36 40 0 20-30 40 0 18-24 38 0 20-20 40 0v40z"/><circle cx="200" cy="146" r="14"/><path d="M182 190v-16q18-18 36 0v16z"/></g>');
const PASAR = svg(640, 420, '<path fill="#f7c98b" d="M0 0h640v420H0z"/><circle cx="500" cy="110" r="52" fill="#f2743f"/><path fill="#d99a5b" d="M0 300h640v120H0z"/><g><path fill="#7a3b2e" d="M60 190h12v150H60zM248 190h12v150h-12z"/><path fill="#fff" d="M44 130h232l16 66H28z"/><path fill="#c9401c" d="M44 130h46l-8 66H28zM137 130h46v66h-54zM230 130h46l16 66h-54z"/><path fill="#8d5a3b" d="M60 270h200v70H60z"/><path fill="#1f5fd6" d="M84 236h30v34H84z"/><path fill="#ffd24d" d="M130 226h34v44h-34z"/><path fill="#1f9d61" d="M184 242h44v28h-44z"/></g><g transform="translate(330 10)"><path fill="#7a3b2e" d="M60 190h12v150H60zM248 190h12v150h-12z"/><path fill="#fff" d="M44 130h232l16 66H28z"/><path fill="#1f5fd6" d="M44 130h46l-8 66H28zM137 130h46v66h-54zM230 130h46l16 66h-54z"/><path fill="#8d5a3b" d="M60 270h200v70H60z"/><path fill="#e2552b" d="M90 232h44v38H90z"/><path fill="#fff" d="M160 240h52v30h-52z"/></g>');

const POSTER = svg(600, 800, '<path fill="#171a3a" d="M0 0h600v800H0z"/><g fill="#fff" opacity=".7"><circle cx="70" cy="90" r="3"/><circle cx="180" cy="40" r="2"/><circle cx="330" cy="80" r="3"/><circle cx="520" cy="60" r="2"/><circle cx="560" cy="210" r="3"/><circle cx="40" cy="260" r="2"/></g><g stroke="#f7c98b" stroke-width="3"><path d="M150 0v170M310 0v270M470 0v140"/></g><g fill="#f2743f"><ellipse cx="150" cy="225" rx="62" ry="55"/><ellipse cx="470" cy="195" rx="62" ry="55"/></g><ellipse cx="310" cy="335" rx="76" ry="66" fill="#ffd24d"/><g fill="none" stroke="#171a3a" stroke-width="3" opacity=".35"><ellipse cx="150" cy="225" rx="28" ry="55"/><ellipse cx="470" cy="195" rx="28" ry="55"/><ellipse cx="310" cy="335" rx="36" ry="66"/></g><path fill="#0d0f24" d="M0 800V610q80-50 150-10 70-60 160-10 90-60 150 0 80-40 140 10v200z"/><g text-anchor="middle" fill="#fff" font-weight="700"><text x="300" y="490" font-size="58">Malam Lampion</text><text x="300" y="545" font-size="42" fill="#ffd24d">Kota</text></g>');

/** Berkas contoh untuk kolom unggah. */
const berkasGambar = (isi, nama) => new File([isi], nama, { type: 'image/svg+xml' });
export const berkasStruk = () => berkasGambar(STRUK, 'bukti-bayar-contoh.svg');
export const berkasPoster = () => berkasGambar(POSTER, 'poster-contoh.svg');
export const berkasFoto = () => berkasGambar(PASAR, 'foto-contoh.svg');
export const berkasQris = async () => berkasGambar((await (await fetch(QR)).text()).replace('<svg', '<svg width="580" height="580"'), 'qris-contoh.svg');

/* ---------- Isi ---------- */
const PENIPUAN = 'HADIAH GRATIS!!! Klik tautan di bio dan kirim kode OTP kamu ke admin kami sekarang juga!';
const BURAM = isi => isi.replace('<svg', '<svg style="filter:blur(14px)"');
const KATEGORI = { musik: 'Musik', seni: 'Seni', pop: 'Pop culture', komunitas: 'Komunitas', pasar: 'Pasar kreatif' };
const DASAR = 900000000;   // jauh di atas id sungguhan, supaya tidak pernah tertukar
let nomor = DASAR;
const id = () => ++nomor;

const AKUN_TAMU = { id: DASAR, nama: 'Kamu', username: 'kamu', email: 'kamu@contoh.id', peran: 'pengguna', bio: 'Akun latihan', foto: null, wajib_ganti_sandi: false };

let data = null, tamu = false;

function susunData() {
  nomor = DASAR;
  const saya = sesi.pengguna;
  const orang = (nama, username, peran = 'pengguna', aktif = true) =>
    ({ id: id(), nama, username, peran, aktif, foto: null, terverifikasi: peran === 'penyelenggara', email: `${username}@contoh.id`, dibuat_pada: lalu(90000) });
  const nara = orang('Nara Kinasih', 'naragaris', 'penyelenggara'), otaku = orang('Panitia Otaku Parade', 'otakuparade', 'penyelenggara');
  const bima = orang('Bima Kolektif', 'bimakolektif', 'penyelenggara'), sasa = orang('Sasa Anindya', 'sasa.png'), dimas = orang('Dimas Pratama', 'dimaspratama');
  const rani = orang('Rani Ayu', 'raniayu'), ara = orang('Ara Saturn', 'ara.saturn'), kevin = orang('Kevin R.', 'kevin.r');
  const promo = orang('Promo Kilat', 'promo.kilat'), tari = orang('Tari Lestari', 'tarilestari', 'admin'), lala = orang('Lala Kirana', 'lalakirana', 'pengguna', false);

  const acara = (penyelenggara, kode, judul, deskripsi, tempat, mulai, jenis = [], lain = {}) => ({
    id: id(), postingan_id: id(), judul, deskripsi, poster: null, tempat, kota: 'Bandar Lampung', provinsi_id: 0, provinsi: 'Lampung',
    mulai_pada: mulai, zona_waktu: 'WIB', aturan_refund: null, dibatalkan: false, kategori: { kode, nama: KATEGORI[kode] }, penyelenggara, jenis, ...lain
  });
  const jenis = (nama, harga, kuota, terisi, lain = {}) =>
    ({ id: id(), nama, harga, kuota, terisi, tutup_jam_sebelum: 24, jam_mulai: null, jam_selesai: null, ditutup: false, qris: harga ? QR : null, pertanyaan: [], ...lain });
  const tanya = (label, tipe, opsi = []) => ({ id: id(), label, tipe, wajib: true, opsi: opsi.map(teks => ({ id: id(), teks })) });
  const lomba = () => jenis('Lomba cosplay', 35000, 40, 27, {
    jam_mulai: '13:00', jam_selesai: '15:00',
    pertanyaan: [tanya('Nama karakter', 'teks'), tanya('Kategori lomba', 'pilihan', ['Solo', 'Tim']), tanya('Saya setuju dengan aturan lomba', 'checkbox')]
  });
  const REFUND = { aturan_refund: 'Jika acara dibatalkan, biaya pendaftaran dikembalikan penuh dalam 7 hari.' };

  const parade = acara(otaku, 'pop', 'Otaku Parade Fest', 'Sehari penuh untuk cosplay, ilustrasi, dan pertunjukan komunitas. Pengunjung bebas datang, yang ikut lomba atau buka stan mendaftar dulu.', 'PKOR Way Halim', pada(12, 9),
    [lomba(), jenis('Stan komunitas', null, 20, 20)], REFUND);
  const pameran = acara(nara, 'seni', 'Pameran Cat Air', 'Karya cat air dari dua belas perupa muda.', 'Taman Budaya Lampung', pada(-20, 10), [jenis('Tiket masuk', null, 100, 81)]);
  const batal = acara(bima, 'musik', 'Konser Senja', 'Konser kecil di tepi pantai.', 'Pantai Mutun', pada(5, 16), [jenis('Tiket masuk', 40000, 80, 46)], { ...REFUND, dibatalkan: true });
  const daftarAcara = [
    parade,
    acara(bima, 'musik', 'Ruang Tengah Festival', 'Ruang temu untuk musik lokal, instalasi, dan komunitas kreatif.', 'Taman Budaya Lampung', pada(7, 16)),
    acara(nara, 'pasar', 'Zine Market', 'Pasar kecil untuk zine, print, dan ilustrasi.', 'Kedai Sore', pada(19, 13), [jenis('Stan kreator', 50000, 15, 9)], REFUND),
    acara(nara, 'komunitas', 'Sketch & Sip', 'Sesi gambar santai di ruang terbuka. Bawa sketchbook sendiri, ya.', 'Taman Gajah', pada(24, 15), [jenis('Tiket masuk', null, 30, 11)]),
    acara(nara, 'seni', 'Kelas Cetak Cukil', 'Belajar mencetak dari papan kayu, cocok untuk pemula.', 'Studio Garis', pada(30, 10), [jenis('Tiket masuk', null, 20, 6)])
  ];

  // Acara milik penyelenggara yang sedang menjalani tutorial.
  const punyaku = saya.peran === 'penyelenggara' ? [
    acara(saya, 'pop', 'Festival Kostum Kota', 'Parade kostum, lomba cosplay, dan panggung komunitas.', 'PKOR Way Halim', pada(9, 9), [lomba(), jenis('Tiket masuk', null, 200, 3)], REFUND),
    acara(saya, 'komunitas', 'Piknik Sketsa', 'Menggambar bareng di taman, bebas datang.', 'Taman Gajah', pada(21, 15)),
    acara(saya, 'seni', 'Pameran Poster', 'Poster pilihan dari kreator lokal.', 'Studio Garis', pada(-14, 10))
  ] : [];

  const pendaftaran = [];
  const daftar = (a, j, pengguna, menit, lain = {}) =>
    pendaftaran.push({ id: id(), acara: a, jenis: j, pengguna, nama_tampil: pengguna.nama, status: 'menunggu_approval', alasan_penolakan: null, kode: null, cekin_pada: null, bukti: j.harga ? alamatGambar(STRUK) : null, jawaban: [], dibuat_pada: lalu(menit), ...lain });
  if (punyaku.length) {
    const [a] = punyaku, [cosplay, masuk] = a.jenis;
    const jawab = (karakter, kelas) => cosplay.pertanyaan.map((q, i) => ({ label: q.label, tipe: q.tipe, nilai: [karakter, kelas, 'Ya'][i], berkas: null }));
    daftar(a, cosplay, sasa, 8, { jawaban: jawab('Penyihir Bulan', 'Solo') });
    daftar(a, cosplay, dimas, 35, { bukti: alamatGambar(BURAM(STRUK)), jawaban: jawab('Naga Laut', 'Tim') });
    daftar(a, cosplay, kevin, 300, { status: 'ditolak', alasan_penolakan: 'Pembayaran belum masuk', jawaban: jawab('Ksatria Besi', 'Tim') });
    daftar(a, masuk, rani, 600, { status: 'disetujui', kode: 'RAN7YU', cekin_pada: lalu(22) });
    daftar(a, masuk, ara, 900, { status: 'disetujui', kode: 'ARA5TN', cekin_pada: lalu(40) });
  }
  daftar(pameran, pameran.jenis[0], saya, 40000, { status: 'disetujui', kode: 'CAT8AR', cekin_pada: pada(-20, 11) });
  daftar(batal, batal.jenis[0], saya, 41000, { status: 'disetujui', kode: 'SNJ4KP' });
  // Akun admin tidak bisa mendaftar, jadi tiketnya sudah disediakan untuk dilihat.
  if (saya.peran === 'admin') daftar(parade, parade.jenis[0], saya, 60, { status: 'disetujui', kode: 'CNT6HX' });

  const postingan = [];
  const pos = (penulis, isi, menit, suka, komentar, lain = {}) =>
    postingan.push({ id: id(), isi, gambar: null, dibuat_pada: lalu(menit), penulis, topik: null, jumlah_suka: suka, jumlah_komentar: komentar, disukai: false, disimpan: false, mengikuti_penulis: false, acara: null, bahas: null, ...lain });
  const zine = daftarAcara.find(a => a.judul === 'Zine Market');
  pos(rani, 'Zine Market tahun lalu ramai banget, dan bisa mengobrol langsung dengan pembuatnya. Tahun ini aku datang lagi!', 12, 48, 3, { gambar: alamatGambar(PASAR), topik: 'Pasar kreatif', bahas: zine });
  pos(promo, PENIPUAN, 25, 0, 0);
  pos(otaku, null, 45, 32, 4, { id: parade.postingan_id, acara: parade });
  pos(sasa, 'Kostum buat Otaku Parade akhirnya jadi. Tiga minggu menjahit, semoga juri suka.', 90, 27, 9, { topik: 'Pop culture', bahas: parade });
  pos(ara, 'Ada yang mau bareng ke Zine Market? Aku bawa beberapa zine buat ditukar.', 200, 15, 3, { topik: 'Komunitas', bahas: zine });

  const komentar = [
    [sasa, 'Seru nggak kalau datang sendirian?', 9, 5],
    [dimas, 'Parkirnya gampang, Kak?', 7, 2],
    [ara, 'Aku juga datang! Tahun lalu pulang bawa tujuh zine.', 4, 3]
  ].map(([penulis, isi, menit, suka]) => ({ id: id(), postingan_id: postingan[0].id, induk_id: null, isi, dibuat_pada: lalu(menit), penulis, jumlah_suka: suka, disukai: false }));

  /* Antrean admin */
  const pengajuan = [
    [rani, 'Aku mengelola Komunitas Gambar Sore, rutin bikin sesi sketsa tiap bulan. Dokumentasinya ada di foto ini.', 50, 'menunggu'],
    [dimas, 'Mau bikin acara di kampus.', 400, 'menunggu', null, BURAM(PANGGUNG)],
    [promo, 'Bagi-bagi hadiah jutaan rupiah! Peserta cukup kirim kode OTP ke kami.', 500, 'menunggu', null, PASAR],
    [bima, 'Kolektif musik lokal, sudah lima tahun mengadakan festival.', 9000, 'disetujui', 'Bukti kegiatannya jelas dan konsisten']
  ].map(([p, deskripsi, menit, status, alasan, bukti]) => ({
    id: id(), deskripsi, status, dibuat_pada: lalu(menit), pengguna_id: p.id, nama: p.nama, username: p.username, bukti: alamatGambar(bukti || PANGGUNG),
    peninjau: alasan ? tari.nama : null, alasan_tinjauan: alasan || null, ditinjau_pada: alasan ? lalu(menit - 300) : null
  }));
  const laporan = [
    [sasa, promo, PENIPUAN, 'Penipuan, meminta kode OTP', 25, 'baru'],
    [kevin, nara, 'Sketsa suasana pasar sore tadi. Paling suka bagian atap lapaknya! #sketsa', 'Gambarnya jelek', 60, 'baru'],
    [dimas, sasa, 'Kostum buat Otaku Parade akhirnya jadi. Pedangnya dari busa, tenang saja!', 'Membawa senjata tajam', 80, 'baru'],
    [kevin, ara, 'Ada yang mau bareng ke Zine Market? Aku bawa beberapa zine buat ditukar.', 'Salah tekan', 5000, 'ditutup']
  ].map(([pelapor, p, cuplikan, alasan, menit, status]) => ({
    id: id(), alasan, status, dibuat_pada: lalu(menit), postingan_id: id(), pelapor: pelapor.username, penulis_id: p.id, penulis_nama: p.nama, penulis_username: p.username,
    cuplikan, gambar: null, disembunyikan: false, postingan_dihapus: false
  }));
  const log = [
    ['laporan_ditutup', 'ara.saturn', 'Postingannya tidak melanggar, pelapor salah tekan', 4900],
    ['verifikasi_disetujui', 'bimakolektif', 'Bukti kegiatannya jelas dan konsisten', 8700]
  ].map(([tindakan, sasaran_username, alasan, menit]) => ({ id: id(), tindakan, alasan, dibuat_pada: lalu(menit), admin_nama: tari.nama, admin_peran: tari.peran, sasaran_username }));
  const akun = [promo, lala, sasa, dimas, rani, ara, kevin, nara, otaku, bima, tari, { ...saya, aktif: true, dibuat_pada: lalu(200000) }];

  return { acara: daftarAcara, punyaku, pendaftaran, postingan, komentar, pengajuan, laporan, log, akun };
}

/* ---------- Jawaban, dengan bentuk yang sama seperti server ---------- */
const tutupPada = (a, j) => new Date(new Date(a.mulai_pada) - j.tutup_jam_sebelum * 60 * MENIT).toISOString();
const bisaDaftar = (a, j) => !j.ditutup && tutupPada(a, j) > new Date().toISOString() && (j.kuota == null || j.terisi < j.kuota);
const ringkas = a => {
  const tiket = a.jenis.find(j => j.nama === NAMA_TIKET);
  return { ...a, jumlah_suka: data.postingan.find(p => p.acara === a)?.jumlah_suka || 0, jenis: undefined, jumlah_jenis: a.jenis.length, pakai_tiket: !!tiket, harga_tiket: tiket && !tiket.ditutup ? tiket.harga || 0 : null, pendaftaran_dibuka: a.jenis.some(j => bisaDaftar(a, j)) };
};
const pos = p => ({ ...p, acara: p.acara && ringkas(p.acara), bahas: p.bahas && ringkas(p.bahas) });
const punyaSaya = p => p.pengguna.id === sesi.pengguna.id;
const rinci = a => ({
  ...ringkas(a), milik_saya: a.penyelenggara.id === sesi.pengguna.id,
  jenis: a.jenis.map(j => ({ ...j, tutup_pada: tutupPada(a, j), alasan_tutup: bisaDaftar(a, j) ? '' : j.terisi >= j.kuota ? 'Penuh' : 'Ditutup', status_saya: data.pendaftaran.find(p => p.jenis === j && punyaSaya(p) && p.status !== 'ditolak')?.status || null }))
});
const tiketSaya = p => ({
  id: p.id, nama_tampil: p.nama_tampil, status: p.status, harga: p.jenis.harga, alasan_penolakan: p.alasan_penolakan, dibuat_pada: p.dibuat_pada, jenis: p.jenis.nama,
  jam_mulai: p.jenis.jam_mulai, jam_selesai: p.jenis.jam_selesai, acara: p.acara,
  tiket: p.kode ? { kode: p.kode, status: p.acara.dibatalkan ? 'hangus' : p.cekin_pada ? 'terpakai' : 'valid', cekin_pada: p.cekin_pada, qr: QR } : null
});
const barisPendaftar = p => ({
  id: p.id, jenis_pendaftaran_id: p.jenis.id, nama_tampil: p.nama_tampil, status: p.status, harga: p.jenis.harga, alasan_penolakan: p.alasan_penolakan, dibuat_pada: p.dibuat_pada,
  jenis_nama: p.jenis.nama, pengguna_id: p.pengguna.id, username: p.pengguna.username, foto: null, kode: p.kode, cekin_pada: p.cekin_pada, bukti_bayar: p.bukti, jawaban: p.jawaban
});

const HURUF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const kodeBaru = () => Array.from({ length: 6 }, () => HURUF[Math.floor(Math.random() * HURUF.length)]).join('');
const terbitkan = p => { p.status = 'disetujui'; p.kode = kodeBaru(); data.terakhir = p; };
const dari = (daftar, nilai) => {
  const hasil = daftar.find(x => x.id === Number(nilai));
  if (!hasil) throw new ApiError(404, 'Data latihan tidak ditemukan');
  return hasil;
};
const catat = (tindakan, sasaran_username, alasan) =>
  data.log.unshift({ id: id(), tindakan, alasan, dibuat_pada: lalu(0), admin_nama: sesi.pengguna.nama, admin_peran: sesi.pengguna.peran, sasaran_username });
const OK = { ok: true };
/** Isi formulir acara -> data acara, dipakai saat membuat dan mengedit. */
const infoAcara = body => ({
  judul: body.judul, deskripsi: body.deskripsi, tempat: body.tempat, kota: body.kota, provinsi_id: body.provinsi_id, provinsi: '',
  mulai_pada: new Date(Date.parse(`${body.tanggal}T${body.jam}:00Z`) - ({ WIB: 7, WITA: 8, WIT: 9 }[body.zona] ?? 7) * 60 * MENIT).toISOString(),
  zona_waktu: body.zona, aturan_refund: body.aturan_refund || null, kategori: { kode: body.kategori, nama: KATEGORI[body.kategori] || body.kategori }
});

/** [cara, pola alamat, jawaban]. Yang tidak ada di sini dibaca dari server kalau GET, dan ditolak kalau mengubah data. */
const RUTE = [
  /* Pengguna */
  ['GET', /^\/postingan$/, ({ q }) => {
    const kata = (q.get('q') || '').toLowerCase();
    const acara = Number(q.get('acara'));
    return { postingan: data.postingan.filter(p => !p.acara && (!acara || p.bahas?.id === acara) && (!kata || JSON.stringify([p.isi, p.penulis.nama, p.bahas?.judul]).toLowerCase().includes(kata))).map(pos), ada_lagi: false };
  }],
  ['POST', /^\/postingan$/, ({ body }) => {
    const baru = { id: id(), isi: body.isi, gambar: body.gambar, dibuat_pada: lalu(0), penulis: sesi.pengguna, topik: KATEGORI[body.topik] || null, jumlah_suka: 0, jumlah_komentar: 0, disukai: false, disimpan: false, mengikuti_penulis: false, acara: null, bahas: data.acara.find(a => a.id === body.acara_id) || null };
    data.postingan.unshift(baru);
    data.postinganTerakhir = baru.id;
    return { id: baru.id };
  }],
  ['GET', /^\/postingan\/(\d+)$/, ({ nilai }) => {
    const p = dari(data.postingan, nilai);
    return { postingan: pos(p), komentar: data.komentar.filter(k => k.postingan_id === p.id).sort((a, b) => b.dibuat_pada.localeCompare(a.dibuat_pada)) };
  }],
  ['POST', /^\/postingan\/(\d+)\/komentar$/, ({ nilai, body }) => {
    const p = dari(data.postingan, nilai);
    const baru = { id: id(), postingan_id: p.id, induk_id: body.induk_id || null, isi: body.isi, dibuat_pada: lalu(0), penulis: sesi.pengguna, jumlah_suka: 0, disukai: false };
    p.jumlah_komentar += 1;
    data.komentar.push(baru);
    data.komentarTerakhir = baru.id;
    return { id: baru.id };
  }],
  ['DELETE', /^\/komentar\/(\d+)$/, ({ nilai }) => {
    const k = dari(data.komentar, nilai);
    data.komentar.splice(data.komentar.indexOf(k), 1);
    dari(data.postingan, k.postingan_id).jumlah_komentar -= 1;
    return OK;
  }],
  ['POST', /^\/postingan\/(\d+)\/laporan$/, () => OK],
  ['POST', /^\/pengguna\/(\d+)\/blokir$/, ({ nilai }) => { data.postingan = data.postingan.filter(p => p.penulis.id !== Number(nilai)); return OK; }],
  ['POST', /^\/komentar\/(\d+)\/suka$/, ({ nilai }) => { const k = dari(data.komentar, nilai); k.disukai = true; k.jumlah_suka += 1; return OK; }],
  ['POST', /^\/postingan\/(\d+)\/simpan$/, ({ nilai }) => { dari(data.postingan, nilai).disimpan = true; return OK; }],
  ['GET', /^\/saya\/simpanan$/, () => ({ postingan: data.postingan.filter(p => p.disimpan).map(pos), ada_lagi: false })],
  ['POST', /^\/pengguna\/(\d+)\/ikuti$/, ({ nilai }) => { data.postingan.forEach(p => { if (p.penulis.id === Number(nilai)) p.mengikuti_penulis = true; }); return OK; }],
  ['POST', /^\/postingan\/(\d+)\/suka$/, ({ nilai }) => { const p = dari(data.postingan, nilai); p.disukai = true; p.jumlah_suka += 1; return OK; }],
  ['DELETE', /^\/postingan\/(\d+)\/suka$/, ({ nilai }) => { const p = dari(data.postingan, nilai); p.disukai = false; p.jumlah_suka -= 1; return OK; }],
  ['GET', /^\/acara$/, () => ({ acara: data.acara.map(ringkas).sort((a, b) => a.mulai_pada.localeCompare(b.mulai_pada)) })],
  ['GET', /^\/acara\/pilihan$/, () => ({ acara: data.acara.map(ringkas) })],
  ['GET', /^\/acara\/(\d+)$/, ({ nilai }) => ({ acara: rinci(dari([...data.acara, ...data.punyaku], nilai)) })],
  ['POST', /^\/jenis\/(\d+)\/daftar$/, ({ nilai, body }) => {
    const acara = data.acara.find(a => a.jenis.some(j => j.id === Number(nilai))), jenis = dari(acara?.jenis || [], nilai);
    jenis.terisi += 1;
    data.pendaftaran.unshift({ id: id(), acara, jenis, pengguna: sesi.pengguna, nama_tampil: body.nama_tampil, status: 'menunggu_approval', alasan_penolakan: null, kode: null, cekin_pada: null, bukti: body.bukti, jawaban: [], dibuat_pada: lalu(0) });
    return { pendaftaran: { id: data.pendaftaran[0].id, status: 'menunggu_approval' } };
  }],
  ['GET', /^\/saya\/pendaftaran$/, () => ({ pendaftaran: data.pendaftaran.filter(punyaSaya).sort((a, b) => b.dibuat_pada.localeCompare(a.dibuat_pada)).map(tiketSaya) })],
  ['GET', /^\/pengguna\/kamu$/, () => tamu ? { pengguna: { ...AKUN_TAMU, terverifikasi: false, diikuti: false, diblokir: false, jumlah_postingan: 0, jumlah_mengikuti: 0, jumlah_pengikut: 0, jumlah_pendaftaran: data.pendaftaran.filter(punyaSaya).length } } : undefined],
  ['GET', /^\/pengguna\/kamu\/postingan$/, () => tamu ? { postingan: [], ada_lagi: false } : undefined],
  ['GET', /^\/saya\/blokir$/, () => tamu ? { akun: [] } : undefined],

  /* Penyelenggara */
  ['GET', /^\/penyelenggara\/acara$/, () => ({ acara: data.punyaku.map(a => ({ ...ringkas(a), jumlah_menunggu: data.pendaftaran.filter(p => p.acara === a && p.status === 'menunggu_approval').length })) })],
  ['GET', /^\/acara\/(\d+)\/pendaftar$/, ({ nilai }) => { const a = dari(data.punyaku, nilai); return { jenis: a.jenis, pendaftar: data.pendaftaran.filter(p => p.acara === a).map(barisPendaftar) }; }],
  ['POST', /^\/pendaftaran\/(\d+)\/setujui$/, ({ nilai }) => { terbitkan(dari(data.pendaftaran, nilai)); return OK; }],
  ['POST', /^\/pendaftaran\/(\d+)\/tolak$/, ({ nilai, body }) => { Object.assign(dari(data.pendaftaran, nilai), { status: 'ditolak', alasan_penolakan: body.alasan }); return OK; }],
  ['PATCH', /^\/jenis\/(\d+)$/, ({ nilai, body }) => {
    const jenis = dari(data.punyaku.flatMap(a => a.jenis), nilai);
    Object.assign(jenis, 'jam_mulai' in body ? { jam_mulai: body.jam_mulai || null, jam_selesai: body.jam_selesai || null } : { ditutup: body.ditutup });
    return OK;
  }],
  ['PUT', /^\/acara\/(\d+)$/, ({ nilai, body }) => {
    const a = dari(data.punyaku, nilai);
    Object.assign(a, { ...infoAcara(body), poster: body.poster || a.poster });
    return OK;
  }],
  ['POST', /^\/acara\/(\d+)\/batal$/, ({ nilai }) => { dari(data.punyaku, nilai).dibatalkan = true; return OK; }],
  ['DELETE', /^\/acara\/(\d+)$/, ({ nilai }) => {
    const a = dari(data.punyaku, nilai);
    for (const daftar of [data.punyaku, data.acara]) if (daftar.includes(a)) daftar.splice(daftar.indexOf(a), 1);
    return { ok: true, hasil: data.pendaftaran.some(p => p.acara === a) ? 'disembunyikan' : 'dihapus' };
  }],
  ['POST', /^\/acara\/(\d+)\/cekin$/, ({ nilai, body }) => {
    const p = data.pendaftaran.find(x => x.acara.id === Number(nilai) && x.kode === String(body.kode).trim().toUpperCase());
    if (!p) return { hasil: 'tidak_dikenal', tiket: null };
    const hasil = p.cekin_pada ? 'sudah_dipakai' : 'sah';
    p.cekin_pada ||= lalu(0);
    return { hasil, tiket: { nama_tampil: p.nama_tampil, jenis: p.jenis.nama, cekin_pada: p.cekin_pada } };
  }],
  ['POST', /^\/acara$/, ({ body }) => {
    const baru = {
      id: id(), postingan_id: id(), ...infoAcara(body), poster: body.poster, dibatalkan: false, penyelenggara: { ...sesi.pengguna, terverifikasi: true },
      jenis: body.jenis.map(j => ({ ...j, id: id(), kuota: j.kuota ? Number(j.kuota) : null, terisi: 0, tutup_jam_sebelum: j.tutup_jam_sebelum ?? 24, ditutup: false, pertanyaan: j.pertanyaan.map(q => ({ ...q, id: id(), opsi: q.opsi.map(teks => ({ id: id(), teks })) })) }))
    };
    data.punyaku.push(baru);
    data.acara.unshift(baru);
    return { id: baru.id };
  }],

  /* Admin */
  ['GET', /^\/admin\/verifikasi$/, () => ({ pengajuan: data.pengajuan })],
  ['POST', /^\/admin\/verifikasi\/(\d+)$/, ({ nilai, body }) => {
    const v = dari(data.pengajuan, nilai);
    Object.assign(v, { status: body.keputusan, peninjau: sesi.pengguna.nama, alasan_tinjauan: body.alasan, ditinjau_pada: lalu(0) });
    if (body.keputusan === 'disetujui') dari(data.akun, v.pengguna_id).peran = 'penyelenggara';
    catat(`verifikasi_${body.keputusan}`, v.username, body.alasan);
    return OK;
  }],
  ['GET', /^\/admin\/laporan$/, () => ({ laporan: data.laporan })],
  ['POST', /^\/admin\/laporan\/(\d+)$/, ({ nilai, body }) => {
    const l = dari(data.laporan, nilai), sembunyi = body.tindakan === 'sembunyikan';
    Object.assign(l, { status: 'ditutup', disembunyikan: sembunyi, bisa_ditampilkan: sembunyi });
    catat({ sembunyikan: 'postingan_disembunyikan', tampilkan: 'postingan_ditampilkan' }[body.tindakan] || 'laporan_ditutup', l.penulis_username, body.alasan);
    return OK;
  }],
  ['GET', /^\/admin\/pengguna$/, ({ q }) => {
    const kata = (q.get('q') || '').toLowerCase();
    return { pengguna: data.akun.filter(p => [p.nama, p.username, p.email].some(x => String(x || '').toLowerCase().includes(kata))) };
  }],
  ['POST', /^\/admin\/pengguna\/(\d+)\/status$/, ({ nilai, body }) => {
    const p = dari(data.akun, nilai);
    p.aktif = body.aktif;
    catat(p.aktif ? 'akun_diaktifkan' : 'akun_dinonaktifkan', p.username, body.alasan);
    return OK;
  }],
  ['GET', /^\/admin\/log$/, () => ({ log: data.log })],
  ['GET', /^\/admin\/admin$/, () => ({ admin: data.akun.filter(p => ['admin', 'super_admin'].includes(p.peran)) })],
  ['POST', /^\/admin\/admin\/(\d+)$/, ({ nilai, body }) => { const p = dari(data.akun, nilai); p.peran = 'admin'; catat('admin_ditambahkan', p.username, body.alasan); return OK; }],
  ['POST', /^\/admin\/admin\/(\d+)\/cabut$/, ({ nilai, body }) => { const p = dari(data.akun, nilai); p.peran = 'pengguna'; catat('admin_dicabut', p.username, body.alasan); return OK; }]
];

async function jawab(method, path, body) {
  const alamat = new URL(path, 'http://latihan');
  for (const [cara, pola, isi] of RUTE) {
    const cocok = cara === method && pola.exec(alamat.pathname);
    if (!cocok) continue;
    await new Promise(selesai => setTimeout(selesai, 90));
    if (!data) throw new ApiError(0, 'Latihan sudah selesai');
    const hasil = isi({ nilai: cocok[1], q: alamat.searchParams, body });
    // Disalin, supaya halaman tidak memegang data latihannya langsung (di server pun selalu salinan).
    return hasil === undefined ? undefined : JSON.parse(JSON.stringify(hasil));
  }
}

/* ---------- Nyala dan mati ---------- */

/** Mulai memakai data latihan. Tamu meminjam akun latihan, supaya ikut bisa mendaftar dan punya tiket. */
export function mulaiLatihan() {
  tamu = !sesi.pengguna;
  if (tamu) sesi.pengguna = AKUN_TAMU;
  data = susunData();
  aturLatihan(jawab);
}

export function selesaiLatihan() {
  aturLatihan(null);
  if (tamu) sesi.pengguna = null;
  tamu = false;
  data = null;
}

/** Yang sedang tutorial sebenarnya belum masuk. */
export const latihanTamu = () => tamu;

/** Id komentar dan postingan yang baru dibuat pengguna selama latihan. */
export const komentarTerakhir = () => data?.komentarTerakhir;
export const postinganTerakhir = () => data?.postinganTerakhir;

/* Peran "pihak lain" di dalam cerita, dimainkan maskot. */
const tiketku = () => data?.pendaftaran.find(p => punyaSaya(p) && !p.cekin_pada && !p.acara.dibatalkan);
/** Penyelenggara menyetujui pendaftaran yang baru dikirim. */
export function setujuiTiketku() { const p = tiketku(); if (p?.status === 'menunggu_approval') terbitkan(p); }
/** Penyelenggara menolak pendaftaran yang baru dikirim. */
export function tolakTiketku() { const p = tiketku(); if (p?.status === 'menunggu_approval') Object.assign(p, { status: 'ditolak', alasan_penolakan: 'Bukti pembayaran tidak terbaca' }); }
/** Penyelenggara memindai tiketnya. */
export function pindaiTiketku() { const p = tiketku(); if (p?.kode) p.cekin_pada = lalu(0); }
/** Kode tiket peserta yang terakhir disetujui. */
export const kodeTerakhir = () => data?.terakhir?.kode || '';

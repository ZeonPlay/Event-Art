/**
 * Data contoh OPSIONAL untuk uji coba (dari tampilan dummy lama).
 * Semua akun contoh memakai kata sandi: contoh123
 * Jangan dijalankan di database yang dipakai orang sungguhan.
 */
import { sambung } from './koneksi.js';
import { hashSandi } from '../server/sandi.js';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import QRCode from 'qrcode';

const SANDI = 'contoh123';
const hari = n => new Date(Date.now() + n * 86400000);
/** Jam tertentu (WIB) pada n hari lagi -> Date UTC. */
const jamWib = (n, jam) => { const d = hari(n); d.setUTCHours(jam - 7, 0, 0, 0); return d; };
const lalu = menit => new Date(Date.now() - menit * 60000);

const AKUN = [
  ['Nara Kinasih', 'naragaris', 'penyelenggara', 'Ilustrator, suka menggambar suasana pasar.'],
  ['Bima Kolektif', 'bimakolektif', 'penyelenggara', 'Kolektif musik lokal.'],
  ['Panitia Otaku Parade', 'otakuparade', 'penyelenggara', 'Akun resmi Otaku Parade Fest.'],
  ['Sasa Anindya', 'sasa.png', 'pengguna', 'Cosplayer pemula.'],
  ['Dimas Pratama', 'dimaspratama', 'pengguna', null],
  ['Rani Ayu', 'raniayu', 'pengguna', null],
  ['Kevin R.', 'kevin.r', 'pengguna', null],
  ['Ara Saturn', 'ara.saturn', 'pengguna', 'Suka datang ke acara kreatif, mengoleksi zine, dan mengabadikan momen lewat foto.']
];

const conn = await sambung();
try {
  if ((await conn.query("SELECT 1 FROM pengguna WHERE username = 'naragaris'")).length) {
    console.error('Data contoh sudah pernah dimasukkan.');
    process.exit(1);
  }
  await conn.beginTransaction();
  const hash = await hashSandi(SANDI);
  const id = {};
  for (const [nama, username, peran, bio] of AKUN) {
    const r = await conn.query('INSERT INTO pengguna (nama, username, email, kata_sandi_hash, peran, bio) VALUES (?, ?, ?, ?, ?, ?)',
      [nama, username, `${username.replace('.', '')}@contoh.eventart`, hash, peran, bio]);
    id[username] = r.insertId;
  }
  const kategori = Object.fromEntries((await conn.query('SELECT id, kode FROM kategori')).map(k => [k.kode, k.id]));
  const [lampung] = await conn.query("SELECT id FROM provinsi WHERE nama = 'Lampung'");
  await conn.query("INSERT INTO kota (provinsi_id, nama) VALUES (?, 'Bandar Lampung')", [lampung.id]);
  const [kota] = await conn.query("SELECT id FROM kota WHERE nama = 'Bandar Lampung'");

  const acara = async (pemilik, kat, judul, deskripsi, tempat, mulai, dibuat) => {
    const r = await conn.query(
      `INSERT INTO acara (penyelenggara_id, kategori_id, kota_id, judul, deskripsi, tempat, mulai_pada, zona_waktu, aturan_refund, dibuat_pada)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'WIB', ?, ?)`,
      [id[pemilik], kategori[kat], kota.id, judul, deskripsi, tempat, mulai,
        kat === 'pop' ? 'Jika acara dibatalkan, biaya pendaftaran dikembalikan penuh dalam 7 hari.' : null, dibuat]);
    const p = await conn.query('INSERT INTO postingan (pengguna_id, acara_id, dibuat_pada) VALUES (?, ?, ?)', [id[pemilik], r.insertId, dibuat]);
    return { acara: r.insertId, postingan: p.insertId };
  };

  await acara('bimakolektif', 'musik', 'Ruang Tengah Festival',
    'Ruang temu untuk musik lokal, visual art, instalasi, dan komunitas kreatif. Pengunjung bebas datang dan menikmati area acara tanpa pendaftaran.',
    'Taman Budaya Lampung', jamWib(10, 16), lalu(600));
  const otaku = await acara('otakuparade', 'pop', 'Otaku Parade Fest',
    'Sehari penuh untuk cosplay, ilustrasi, pop culture, dan pertunjukan komunitas. Pengunjung bebas datang. Pendaftaran hanya dibutuhkan untuk mengikuti lomba atau menyewa stan.',
    'PKOR Way Halim', jamWib(18, 9), lalu(300));
  await acara('naragaris', 'pasar', 'Ruang Rupa: Zine Market',
    'Pasar kecil untuk zine, print, ilustrasi, merchandise independen, dan obrolan santai. Pengunjung bebas datang; tidak perlu tiket masuk.',
    'Kedai Sore', jamWib(25, 13), lalu(2000));
  await acara('naragaris', 'komunitas', 'Sketch & Sip',
    'Sesi gambar santai di ruang terbuka. Bawa sketchbook sendiri, gambar apa pun yang menarik perhatian, lalu ngobrol dengan peserta lain.',
    'Taman Gajah', jamWib(32, 15), lalu(3000));

  // Gambar QRIS contoh (bukan kode pembayaran sungguhan) untuk jenis berbayar.
  const qris = 'publik/qris/contoh-qris.svg';
  const folderUnggahan = path.resolve(process.env.UPLOAD_DIR || 'uploads');
  await mkdir(path.join(folderUnggahan, 'publik/qris'), { recursive: true });
  await writeFile(path.join(folderUnggahan, qris),
    await QRCode.toString('CONTOH QRIS EVENTART - BUKAN PEMBAYARAN SUNGGUHAN', { type: 'svg', margin: 2 }));

  const cosplay = await conn.query(
    'INSERT INTO jenis_pendaftaran (acara_id, nama, harga, kuota, tutup_jam_sebelum, jam_mulai, jam_selesai, qris_path) VALUES (?, ?, 35000, 40, 12, \'13:00\', \'15:30\', ?)', [otaku.acara, 'Lomba Cosplay Solo', qris]);
  await conn.query("INSERT INTO pertanyaan (jenis_pendaftaran_id, label, tipe, wajib, urutan) VALUES (?, 'Karakter yang dibawakan', 'teks', TRUE, 1)", [cosplay.insertId]);
  const ukuran = await conn.query("INSERT INTO pertanyaan (jenis_pendaftaran_id, label, tipe, wajib, urutan) VALUES (?, 'Kategori', 'pilihan', TRUE, 2)", [cosplay.insertId]);
  for (const [i, t] of ['Anime', 'Game', 'Original'].entries()) {
    await conn.query('INSERT INTO opsi_pertanyaan (pertanyaan_id, teks, urutan) VALUES (?, ?, ?)', [ukuran.insertId, t, i + 1]);
  }
  await conn.query('INSERT INTO jenis_pendaftaran (acara_id, nama, harga, kuota, tutup_jam_sebelum, qris_path) VALUES (?, ?, 100000, 20, 24, ?)', [otaku.acara, 'Daftar Stan Kreator', qris]);
  await conn.query("INSERT INTO jenis_pendaftaran (acara_id, nama, kuota, jam_mulai) VALUES (?, ?, 30, '10:00')", [otaku.acara, 'Lomba Menggambar (gratis)']);

  const pos = async (penulis, isi, kat, menit) =>
    (await conn.query('INSERT INTO postingan (pengguna_id, kategori_id, isi, dibuat_pada) VALUES (?, ?, ?, ?)',
      [id[penulis], kategori[kat], isi, lalu(menit)])).insertId;
  const nara = await pos('naragaris', 'Nyoba gambar suasana pasar minggu pakai palet yang lebih berani. Ternyata yang bikin lama justru memilih warna langitnya.', 'seni', 24);
  const bima = await pos('bimakolektif', 'Soundcheck sore ini. Lineup kecil, volume nggak kecil. Ketemu di venue nanti. #MusikLokal', 'musik', 120);
  const sasa = await pos('sasa.png', 'Akhirnya berani bawa kostum buatan sendiri ke acara. Masih banyak yang perlu dibenahi, tapi senang bisa ketemu orang-orang yang satu frekuensi.', 'pop', 1440);

  const komentar = async (postingan, penulis, isi, menit, induk = null) =>
    (await conn.query('INSERT INTO komentar (postingan_id, pengguna_id, induk_id, isi, dibuat_pada) VALUES (?, ?, ?, ?, ?)',
      [postingan, id[penulis], induk, isi, lalu(menit)])).insertId;
  const n1 = await komentar(nara, 'dimaspratama', 'Langitnya juara, kayak jam 5 sore beneran.', 20);
  await komentar(nara, 'naragaris', 'Makasih! Itu hasil tiga kali ganti warna.', 15, n1);
  await komentar(nara, 'raniayu', 'Pakai cat air atau digital?', 10);
  await komentar(bima, 'raniayu', 'Venue-nya yang kemarin?', 90);
  const s1 = await komentar(sasa, 'kevin.r', 'Detail kostumnya niat banget!', 1200);
  await komentar(sasa, 'sasa.png', 'Huhu makasih, lem tembaknya habis dua pak.', 1100, s1);
  const o1 = await komentar(otaku.postingan, 'raniayu', 'Penonton perlu daftar nggak?', 200);
  await komentar(otaku.postingan, 'otakuparade', 'Tidak, bebas datang. Daftar hanya untuk lomba dan stan.', 180, o1);

  for (const [postingan, penyuka] of [[nara, ['dimaspratama', 'raniayu', 'sasa.png', 'kevin.r']], [sasa, ['kevin.r', 'naragaris', 'raniayu']], [bima, ['raniayu']], [otaku.postingan, ['kevin.r', 'sasa.png']]]) {
    for (const u of penyuka) await conn.query('INSERT INTO suka_postingan (pengguna_id, postingan_id) VALUES (?, ?)', [id[u], postingan]);
  }
  await conn.query('INSERT INTO mengikuti (pengikut_id, diikuti_id) VALUES (?, ?), (?, ?)',
    [id['ara.saturn'], id.naragaris, id['ara.saturn'], id['sasa.png']]);

  await conn.commit();
  console.log(`✓ Data contoh dimasukkan: ${AKUN.length} akun, 4 acara, 3 postingan.`);
  console.log(`  Semua akun contoh memakai kata sandi: ${SANDI}`);
  console.log('  Contoh: masuk sebagai ara.saturn (Pengguna) atau otakuparade (Penyelenggara).');
} catch (error) {
  await conn.rollback().catch(() => {});
  throw error;
} finally {
  await conn.end();
}

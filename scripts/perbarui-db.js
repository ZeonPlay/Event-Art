/**
 * Sesuaikan database yang sudah berisi data dengan database/skema.sql versi terbaru, tanpa menghapus apa pun.
 *   npm run db:perbarui
 * Aman dijalankan berkali-kali: yang sudah sesuai dilewati.
 */
import { sambung } from './koneksi.js';

const conn = await sambung();
try {
  // 16 Desember 2026: admin bisa menampilkan lagi postingan yang keliru disembunyikan.
  const [kolom] = await conn.query("SHOW COLUMNS FROM log_moderasi LIKE 'tindakan'");
  if (kolom.Type.includes("'postingan_ditampilkan'")) {
    console.log('✓ Database sudah sesuai, tidak ada yang diubah.');
  } else {
    // Nilai baru ditaruh tepat setelah 'postingan_disembunyikan', sama seperti di skema.sql.
    const baru = kolom.Type.replace("'postingan_disembunyikan'", "'postingan_disembunyikan','postingan_ditampilkan'");
    if (baru === kolom.Type) throw new Error('Isi kolom log_moderasi.tindakan tidak dikenali, jadi tidak diubah.');
    await conn.query(`ALTER TABLE log_moderasi MODIFY tindakan ${baru} NOT NULL`);
    console.log('✓ Database diperbarui: log_moderasi.tindakan sekarang mengenal "postingan_ditampilkan".');
  }
} finally {
  await conn.end();
}

/**
 * Sesuaikan database yang sudah berisi data dengan database/skema.sql versi terbaru, tanpa menghapus apa pun.
 *   npm run db:perbarui
 * Aman dijalankan berkali-kali: yang sudah sesuai dilewati.
 */
import { sambung } from './koneksi.js';

const conn = await sambung();
try {
  let berubah = false;

  // 16 Desember 2026: admin bisa menampilkan lagi postingan yang keliru disembunyikan.
  const [kolom] = await conn.query("SHOW COLUMNS FROM log_moderasi LIKE 'tindakan'");
  if (!kolom.Type.includes("'postingan_ditampilkan'")) {
    // Nilai baru ditaruh tepat setelah 'postingan_disembunyikan', sama seperti di skema.sql.
    const baru = kolom.Type.replace("'postingan_disembunyikan'", "'postingan_disembunyikan','postingan_ditampilkan'");
    if (baru === kolom.Type) throw new Error('Isi kolom log_moderasi.tindakan tidak dikenali, jadi tidak diubah.');
    await conn.query(`ALTER TABLE log_moderasi MODIFY tindakan ${baru} NOT NULL`);
    console.log('✓ log_moderasi.tindakan sekarang mengenal "postingan_ditampilkan".');
    berubah = true;
  }

  // 16 Desember 2026: postingan Obrolan bisa ditautkan ke acara yang dibahas.
  if (!(await conn.query("SHOW COLUMNS FROM postingan LIKE 'bahas_acara_id'")).length) {
    await conn.query(`ALTER TABLE postingan
      ADD COLUMN bahas_acara_id INT UNSIGNED NULL AFTER acara_id,
      ADD CONSTRAINT fk_postingan_bahas FOREIGN KEY (bahas_acara_id) REFERENCES acara(id) ON DELETE SET NULL`);
    console.log('✓ postingan sekarang punya kolom bahas_acara_id.');
    berubah = true;
  }

  // 16 Desember 2026: masuk dengan Google.
  if (!(await conn.query("SHOW COLUMNS FROM pengguna LIKE 'google_id'")).length) {
    await conn.query(`ALTER TABLE pengguna
      MODIFY kata_sandi_hash VARCHAR(255) NULL,
      ADD COLUMN google_id VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER kata_sandi_hash,
      ADD CONSTRAINT uq_pengguna_google UNIQUE (google_id),
      ADD CONSTRAINT ck_pengguna_masuk CHECK (kata_sandi_hash IS NOT NULL OR google_id IS NOT NULL)`);
    console.log('✓ pengguna sekarang punya kolom google_id.');
    berubah = true;
  }

  // 18 Desember 2026: username maksimal 16 karakter.
  const [username] = await conn.query("SHOW COLUMNS FROM pengguna LIKE 'username'");
  if (username.Type !== 'varchar(16)') {
    const panjang = await conn.query('SELECT username FROM pengguna WHERE CHAR_LENGTH(username) > 16');
    if (panjang.length) throw new Error(`Username lebih dari 16 karakter, ganti dulu: ${panjang.map(p => p.username).join(', ')}`);
    await conn.query(`ALTER TABLE pengguna
      DROP CONSTRAINT ck_pengguna_username,
      MODIFY username VARCHAR(16) NOT NULL,
      ADD CONSTRAINT ck_pengguna_username CHECK (username REGEXP '^[a-z0-9._]{3,16}$')`);
    console.log('✓ pengguna.username sekarang maksimal 16 karakter.');
    berubah = true;
  }

  console.log(berubah ? 'Database sudah diperbarui. Nyalakan ulang servernya.' : '✓ Database sudah sesuai, tidak ada yang diubah.');
} finally {
  await conn.end();
}

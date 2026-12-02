import mariadb from 'mariadb';

// Driver mariadb membaca/menulis DATETIME memakai zona waktu proses Node.
// Proses dipaksa UTC supaya cocok dengan UTC_TIMESTAMP() di database.
process.env.TZ = 'UTC';

export const pool = mariadb.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'eventart',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'eventart',
  connectionLimit: Number(process.env.DB_POOL || 10),
  // Semua DATETIME disimpan dan dibaca sebagai UTC.
  initSql: "SET time_zone = '+00:00'",
  bigIntAsNumber: true,
  insertIdAsNumber: true,
  decimalAsNumber: true,
  charset: 'utf8mb4'
});

/** Satu query, langsung lewat pool. */
export function query(sql, params = []) {
  return pool.query(sql, params);
}

export async function satu(sql, params = []) {
  const rows = await pool.query(sql, params);
  return rows[0] || null;
}

/**
 * Menjalankan fungsi di dalam transaksi. Kalau fungsi melempar error,
 * semua perubahan dibatalkan (ROLLBACK).
 */
export async function transaksi(fungsi) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const hasil = await fungsi(conn);
    await conn.commit();
    return hasil;
  } catch (error) {
    await conn.rollback().catch(() => {});
    throw error;
  } finally {
    conn.release();
  }
}

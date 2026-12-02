import mariadb from 'mariadb';

// Driver mariadb membaca/menulis DATETIME memakai zona waktu proses Node.
// Proses dipaksa UTC supaya cocok dengan UTC_TIMESTAMP() di database.
process.env.TZ = 'UTC';

/** Koneksi tunggal untuk skrip baris perintah. */
export function sambung(opsi = {}) {
  return mariadb.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'eventart',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'eventart',
    initSql: "SET time_zone = '+00:00'",
    bigIntAsNumber: true,
    insertIdAsNumber: true,
    ...opsi
  });
}

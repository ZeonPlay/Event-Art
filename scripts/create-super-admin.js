import 'dotenv/config';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

const name = String(process.env.SUPER_ADMIN_NAME || 'Zeon').trim();
const username = String(process.env.SUPER_ADMIN_USERNAME || 'zeon').trim().toLowerCase();
const email = String(process.env.SUPER_ADMIN_EMAIL || 'zeonplaychannel@gmail.com').trim().toLowerCase();
const password = String(process.env.SUPER_ADMIN_PASSWORD || '');

if (!process.env.DB_NAME || !process.env.DB_USER) {
  throw new Error('Lengkapi konfigurasi database di .env terlebih dahulu.');
}
if (!password || password.length < 12 || password.length > 72) {
  throw new Error('Isi SUPER_ADMIN_PASSWORD di .env dengan kata sandi 12–72 karakter. Nilai ini tidak pernah ditampilkan.');
}
if (!/^[a-z0-9._]{3,24}$/.test(username) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('SUPER_ADMIN_USERNAME atau SUPER_ADMIN_EMAIL tidak valid.');
}

const db = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
  charset: 'utf8mb4'
});

try {
  await db.beginTransaction();
  const [existing] = await db.execute('SELECT id,email,username FROM pengguna WHERE email=? OR username=? LIMIT 1', [email, username]);
  let userId;
  if (existing[0]) {
    if (existing[0].email !== email || existing[0].username !== username) {
      throw new Error('Email atau username Super Admin sudah dipakai akun lain. Periksa konfigurasi .env.');
    }
    userId = existing[0].id;
  } else {
    const hash = await bcrypt.hash(password, 12);
    const [result] = await db.execute(
      'INSERT INTO pengguna (nama,username,email,password_hash,wajib_ganti_sandi) VALUES (?,?,?,?,1)',
      [name, username, email, hash]
    );
    userId = result.insertId;
  }
  const [roles] = await db.execute("SELECT id,nama FROM peran WHERE nama IN ('pengguna','super_admin')");
  for (const role of roles) {
    await db.execute('INSERT IGNORE INTO pengguna_peran (user_id,role_id) VALUES (?,?)', [userId, role.id]);
  }
  await db.commit();
  process.stdout.write('Super Admin siap. Login memakai email/username yang dikonfigurasi.\n');
  process.stdout.write('Kata sandi wajib diganti saat login pertama.\n');
} catch (error) {
  await db.rollback();
  throw error;
} finally {
  await db.end();
}

import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import session from 'express-session';
import MySQLStoreFactory from 'express-mysql-session';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { fileTypeFromFile } from 'file-type';
import QRCode from 'qrcode';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdir, unlink, access } from 'node:fs/promises';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const UPLOADS = path.join(ROOT, 'storage', 'uploads');
const PRIVATE_UPLOADS = path.join(ROOT, 'storage', 'private');
const PORT = Number(process.env.PORT || 3000);
const MAX_UPLOAD = 5 * 1024 * 1024;
const app = express();

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error('SESSION_SECRET wajib diisi dengan string acak minimal 32 karakter.');
}
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

const dbOptions = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'eventart_app',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'eventart'
};
const db = mysql.createPool({
  ...dbOptions, waitForConnections: true, connectionLimit: 10,
  queueLimit: 0, charset: 'utf8mb4', dateStrings: true
});
const MySQLStore = MySQLStoreFactory(session);
const sessionStore = new MySQLStore({
  ...dbOptions, clearExpired: true, checkExpirationInterval: 900000,
  expiration: 86400000, createDatabaseTable: true
});

app.use(helmet({
  contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"],
    imgSrc: ["'self'", 'data:', 'https:'], connectSrc: ["'self'"],
    fontSrc: ["'self'", 'https://fonts.gstatic.com'], objectSrc: ["'none'"],
    baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"]
  } },
  crossOriginEmbedderPolicy: false
}));
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(session({
  name: 'eventart.sid', secret: process.env.SESSION_SECRET, store: sessionStore,
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 86400000 }
}));

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new HttpError(status, message); };
const route = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const clean = (value, max = 300) => String(value ?? '').trim().slice(0, max);
const sqlDateTime = value => { const p=n=>String(n).padStart(2,'0'); return value.getFullYear()+'-'+p(value.getMonth()+1)+'-'+p(value.getDate())+' '+p(value.getHours())+':'+p(value.getMinutes())+':'+p(value.getSeconds()); };
const number = value => Number.isSafeInteger(Number(value)) ? Number(value) : null;
const emailOk = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const userView = user => user ? {
  id: user.id, name: user.nama, username: user.username, email: user.email,
  bio: user.bio || '', roles: user.roles || [],
  mustChangePassword: Boolean(user.wajib_ganti_sandi)
} : null;

app.use('/api', route(async (req, res, next) => {
  if (!req.session.userId) return next();
  const [rows] = await db.execute(
    'SELECT u.id,u.nama,u.username,u.email,u.bio,u.aktif,u.wajib_ganti_sandi,GROUP_CONCAT(r.nama SEPARATOR \',\') AS role_list FROM pengguna u LEFT JOIN pengguna_peran ur ON ur.user_id=u.id LEFT JOIN peran r ON r.id=ur.role_id WHERE u.id=? GROUP BY u.id',
    [req.session.userId]
  );
  const row = rows[0];
  if (!row || !row.aktif) { req.session.destroy(() => {}); return next(); }
  req.user = {
    id: row.id, nama: row.nama, username: row.username, email: row.email,
    bio: row.bio, wajib_ganti_sandi: row.wajib_ganti_sandi,
    roles: row.role_list ? row.role_list.split(',') : []
  };
  next();
}));

const signedIn = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
  if (req.user.wajib_ganti_sandi && req.path !== '/auth/change-password') {
    return res.status(428).json({ error: 'Ganti kata sandi awal sebelum menggunakan EventArt.', mustChangePassword: true });
  }
  next();
};
const roles = (...allowed) => (req, res, next) => {
  if (!req.user || !allowed.some(role => req.user.roles.includes(role))) {
    return res.status(403).json({ error: 'Kamu tidak memiliki izin untuk tindakan ini.' });
  }
  next();
};
const csrf = (req, res, next) => {
  const supplied = req.get('x-csrf-token') || '';
  const expected = req.session?.csrfToken || '';
  const valid = supplied.length > 0 && supplied.length === expected.length &&
    timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
  if (!valid) return res.status(403).json({ error: 'Sesi formulir tidak valid. Muat ulang halaman.' });
  next();
};

const storage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, UPLOADS),
  filename: (req, file, callback) => callback(null, randomUUID() + ({'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[file.mimetype] || '.bin'))
});
const privateStorage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, PRIVATE_UPLOADS),
  filename: (req, file, callback) => callback(null, randomUUID() + ({'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[file.mimetype] || '.bin'))
});
const upload = multer({
  storage, limits: { fileSize: MAX_UPLOAD, files: 1 },
  fileFilter: (req, file, callback) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype);
    callback(ok ? null : new HttpError(415, 'Unggah gambar JPG, PNG, atau WebP saja.'), ok);
  }
});
async function checkImage(req, res, next) {
  if (!req.file) return next();
  try {
    const kind = await fileTypeFromFile(req.file.path);
    if (!kind || !['image/jpeg', 'image/png', 'image/webp'].includes(kind.mime) || kind.mime !== req.file.mimetype) {
      await unlink(req.file.path).catch(() => {});
      return next(new HttpError(415, 'File bukan gambar JPG, PNG, atau WebP yang valid.'));
    }
    next();
  } catch (error) { next(error); }
}
const privateUpload = multer({
  storage: privateStorage, limits: { fileSize: MAX_UPLOAD, files: 1 },
  fileFilter: (req, file, callback) => {
    const ok = ['image/jpeg','image/png','image/webp'].includes(file.mimetype);
    callback(ok ? null : new HttpError(415,'Unggah gambar JPG, PNG, atau WebP saja.'), ok);
  }
});
const imageUpload = [upload.single('image'), checkImage];
const proofUpload = [privateUpload.single('proof'), checkImage];
const qrisUpload = [upload.single('proof'), checkImage];
const mediaPath = file => file ? '/uploads/' + path.basename(file.path) : null;
const privatePath = file => file ? '/api/private-files/' + path.basename(file.path) : null;
const removeUpload = file => file?.path ? unlink(file.path).catch(() => {}) : Promise.resolve();

async function createSession(req, id) {
  await new Promise((resolve, reject) => req.session.regenerate(error => error ? reject(error) : resolve()));
  req.session.userId = id;
  req.session.csrfToken = randomBytes(32).toString('hex');
  await new Promise((resolve, reject) => req.session.save(error => error ? reject(error) : resolve()));
}
async function roleId(conn, name) {
  const [rows] = await conn.execute('SELECT id FROM peran WHERE nama=?', [name]);
  if (!rows[0]) throw new Error('Role tidak ditemukan. Import database/schema.sql terlebih dahulu.');
  return rows[0].id;
}
async function grantRole(conn, userId, name) {
  await conn.execute('INSERT IGNORE INTO pengguna_peran (user_id,role_id) VALUES (?,?)', [userId, await roleId(conn, name)]);
}
async function ticketCode(conn, registrationId) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = Array.from(randomBytes(6), byte => alphabet[byte % alphabet.length]).join('');
    try {
      await conn.execute('INSERT INTO tiket (pendaftaran_id,kode) VALUES (?,?)', [registrationId, code]);
      return code;
    } catch (error) { if (error.code !== 'ER_DUP_ENTRY') throw error; }
  }
  throw new Error('Tidak bisa membuat kode tiket unik.');
}
async function expireUnpaid(conn, typeId = null) {
  const sql = 'UPDATE pendaftaran SET status=\'kedaluwarsa\' WHERE status=\'menunggu_bayar\' AND batas_bayar<=NOW()' +
    (typeId ? ' AND jenis_id=?' : '');
  await conn.execute(sql, typeId ? [typeId] : []);
}
async function ownerOfEvent(eventId) {
  const [rows] = await db.execute('SELECT pemilik_id FROM acara WHERE id=? AND dihapus_pada IS NULL', [eventId]);
  return rows[0]?.pemilik_id || null;
}
function registrationTypes(input) {
  if (!Array.isArray(input)) return [];
  if (input.length > 12) fail(400, 'Maksimal 12 jenis pendaftaran per acara.');
  return input.map((raw, i) => {
    const name = clean(raw?.name, 60);
    const paid = Boolean(raw?.paid);
    const price = paid ? number(raw?.price) : null;
    const quota = raw?.quota === '' || raw?.quota == null ? null : number(raw.quota);
    const closeHours = number(raw?.closeHours ?? 12);
    if (!name) fail(400, 'Nama jenis pendaftaran ke-' + (i + 1) + ' wajib diisi.');
    if (paid && (!price || price < 1)) fail(400, 'Harga pendaftaran harus lebih dari nol.');
    if (quota !== null && (!quota || quota < 1)) fail(400, 'Kuota harus angka positif.');
    if (!closeHours || closeHours < 1 || closeHours > 720) fail(400, 'Batas penutupan harus 1–720 jam.');
    const fields = Array.isArray(raw.fields) ? raw.fields.slice(0, 20) : [];
    return {
      name, paid, price, quota, closeHours,
      fields: fields.map((field, index) => {
        const label = clean(field.label, 60);
        const type = ['teks', 'angka', 'pilihan', 'checkbox'].includes(field.type) ? field.type : 'teks';
        const options = Array.isArray(field.options) ? field.options.map(x => clean(x, 80)).filter(Boolean).slice(0, 20) : [];
        if (!label) fail(400, 'Label pertanyaan ke-' + (index + 1) + ' wajib diisi.');
        if (['pilihan','checkbox'].includes(type) && options.length < 2) fail(400, 'Pertanyaan pilihan perlu minimal dua opsi.');
        return { label, type, required: field.required !== false, options };
      })
    };
  });
}
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 12,
  standardHeaders: 'draft-8', legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan. Coba lagi setelah 15 menit.' }
});

app.get('/api/health', route(async (req, res) => {
  await db.query('SELECT 1');
  res.json({ ok: true, database: 'connected' });
}));
app.get('/api/session', route(async (req, res) => {
  if (!req.session.csrfToken) req.session.csrfToken = randomBytes(32).toString('hex');
  res.json({ user: userView(req.user), csrfToken: req.session.csrfToken });
}));

app.post('/api/auth/register', authLimiter, csrf, route(async (req, res) => {
  const name = clean(req.body.name, 60);
  const username = clean(req.body.username, 24).toLowerCase();
  const email = clean(req.body.email, 190).toLowerCase();
  const password = String(req.body.password || '');
  if (name.length < 2 || !/^[a-z0-9._]{3,24}$/.test(username) || !emailOk(email)) fail(400, 'Nama, username, atau email tidak valid.');
  if (password.length < 10 || password.length > 72) fail(400, 'Kata sandi harus 10–72 karakter.');
  const hash = await bcrypt.hash(password, 12);
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.execute('INSERT INTO pengguna (nama,username,email,password_hash) VALUES (?,?,?,?)', [name, username, email, hash]);
    await grantRole(conn, result.insertId, 'pengguna');
    await conn.commit();
    await createSession(req, result.insertId);
    res.status(201).json({ ok: true, csrfToken: req.session.csrfToken });
  } catch (error) {
    await conn.rollback();
    if (error.code === 'ER_DUP_ENTRY') fail(409, 'Email atau username sudah digunakan.');
    throw error;
  } finally { conn.release(); }
}));
app.post('/api/auth/login', authLimiter, csrf, route(async (req, res) => {
  const identity = clean(req.body.identity, 190).toLowerCase();
  const [rows] = await db.execute('SELECT id,password_hash,aktif FROM pengguna WHERE email=? OR username=? LIMIT 1', [identity, identity]);
  const row = rows[0];
  if (!row || !row.aktif || !(await bcrypt.compare(String(req.body.password || ''), row.password_hash))) {
    fail(401, 'Email/username atau kata sandi tidak cocok.');
  }
  await createSession(req, row.id);
  res.json({ ok: true, csrfToken: req.session.csrfToken });
}));
app.post('/api/auth/logout', csrf, route(async (req, res) => {
  await new Promise(resolve => req.session.destroy(() => resolve()));
  res.clearCookie('eventart.sid', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });
  res.json({ ok: true });
}));
app.post('/api/auth/change-password', signedIn, csrf, route(async (req, res) => {
  const oldPassword = String(req.body.oldPassword || '');
  const newPassword = String(req.body.newPassword || '');
  if (newPassword.length < 10 || newPassword.length > 72) fail(400, 'Kata sandi baru harus 10–72 karakter.');
  const [rows] = await db.execute('SELECT password_hash FROM pengguna WHERE id=?', [req.user.id]);
  if (!rows[0] || !(await bcrypt.compare(oldPassword, rows[0].password_hash))) fail(400, 'Kata sandi lama tidak cocok.');
  await db.execute('UPDATE pengguna SET password_hash=?,wajib_ganti_sandi=0 WHERE id=?', [await bcrypt.hash(newPassword, 12), req.user.id]);
  res.json({ ok: true });
}));

app.get('/api/categories', route(async (req, res) => {
  const [rows] = await db.execute('SELECT id,nama AS name FROM kategori_acara ORDER BY nama');
  res.json(rows);
}));
app.get('/api/events', route(async (req, res) => {
  await expireUnpaid(db);
  const q = clean(req.query.q, 100);
  const category = number(req.query.category);
  const where = ['e.dihapus_pada IS NULL','u.aktif=1'];
  const args = [];
  if (q) { where.push('(e.judul LIKE ? OR e.deskripsi LIKE ? OR e.kota LIKE ? OR e.provinsi LIKE ?)'); args.push('%'+q+'%','%'+q+'%','%'+q+'%','%'+q+'%'); }
  if (category) { where.push('e.kategori_id=?'); args.push(category); }
  const [events] = await db.execute(
    'SELECT e.id,e.judul AS title,e.deskripsi AS description,e.poster_path AS poster,e.mulai_pada AS startsAt,e.zona_waktu AS timezone,e.provinsi AS province,e.kota AS city,e.tempat AS venue,e.dibatalkan_pada AS cancelledAt,c.nama AS category,u.nama AS organizerName,u.username AS organizerUsername FROM acara e JOIN kategori_acara c ON c.id=e.kategori_id JOIN pengguna u ON u.id=e.pemilik_id WHERE '+where.join(' AND ')+' ORDER BY e.mulai_pada ASC LIMIT 100',
    args
  );
  if (events.length) {
    const ids = events.map(x => x.id);
    const marks = ids.map(() => '?').join(',');
    const [types] = await db.query(
      'SELECT jt.id,jt.event_id AS eventId,jt.nama AS name,jt.berbayar AS paid,jt.harga AS price,jt.kuota AS quota,jt.tutup_jam_sebelum AS closeHours,jt.ditutup AS closed,jt.qris_path AS qrisPath,SUM(CASE WHEN p.status IN (\'menunggu_bayar\',\'menunggu_approval\',\'disetujui\') THEN 1 ELSE 0 END) AS taken FROM jenis_pendaftaran jt LEFT JOIN pendaftaran p ON p.jenis_id=jt.id WHERE jt.event_id IN ('+marks+') GROUP BY jt.id ORDER BY jt.id',
      ids
    );
    const map = new Map(events.map(x => [x.id, []]));
    for (const type of types) map.get(type.eventId)?.push({ ...type, paid: Boolean(type.paid), closed: Boolean(type.closed) });
    for (const event of events) event.registrationTypes = map.get(event.id);
  }
  res.json(events);
}));
app.get('/api/events/:id', route(async (req, res) => {
  await expireUnpaid(db);
  const id = number(req.params.id);
  const [rows] = await db.execute(
    'SELECT e.id,e.pemilik_id AS ownerId,e.judul AS title,e.deskripsi AS description,e.poster_path AS poster,e.mulai_pada AS startsAt,e.zona_waktu AS timezone,e.provinsi AS province,e.kota AS city,e.tempat AS venue,e.aturan_refund AS refundPolicy,e.dibatalkan_pada AS cancelledAt,c.id AS categoryId,c.nama AS category,u.nama AS organizerName,u.username AS organizerUsername FROM acara e JOIN kategori_acara c ON c.id=e.kategori_id JOIN pengguna u ON u.id=e.pemilik_id AND u.aktif=1 WHERE e.id=? AND e.dihapus_pada IS NULL',
    [id]
  );
  const event = rows[0];
  if (!event) fail(404, 'Acara tidak ditemukan.');
  const [types] = await db.execute(
    'SELECT jt.id,jt.nama AS name,jt.berbayar AS paid,jt.harga AS price,jt.kuota AS quota,jt.tutup_jam_sebelum AS closeHours,jt.ditutup AS closed,SUM(CASE WHEN p.status IN (\'menunggu_bayar\',\'menunggu_approval\',\'disetujui\') THEN 1 ELSE 0 END) AS taken FROM jenis_pendaftaran jt LEFT JOIN pendaftaran p ON p.jenis_id=jt.id WHERE jt.event_id=? GROUP BY jt.id ORDER BY jt.id',
    [id]
  );
  for (const type of types) {
    type.paid = Boolean(type.paid); type.closed = Boolean(type.closed);
    const [fields] = await db.execute('SELECT id,label,tipe AS type,wajib AS required,urutan FROM pertanyaan_pendaftaran WHERE jenis_id=? ORDER BY urutan', [type.id]);
    for (const field of fields) {
      field.required = Boolean(field.required);
      const [options] = await db.execute('SELECT id,teks AS label FROM opsi_pertanyaan WHERE field_id=? ORDER BY id', [field.id]);
      field.options = options;
    }
    type.fields = fields;
  }
  event.registrationTypes = types;
  res.json(event);
}));

app.post('/api/events', signedIn, roles('penyelenggara'), csrf, route(async (req, res) => {
  if (req.user.roles.includes('admin')) fail(403,'Admin biasa tidak dapat membuat acara.');
  const title = clean(req.body.title, 80);
  const description = clean(req.body.description, 10000);
  const categoryId = number(req.body.categoryId);
  const startAt = clean(req.body.startAt, 19).replace('T', ' ');
  const timezone = ['WIB','WITA','WIT'].includes(req.body.timezone) ? req.body.timezone : 'WIB';
  const province = clean(req.body.province, 60);
  const city = clean(req.body.city, 60);
  const venue = clean(req.body.venue, 100);
  const refund = clean(req.body.refundPolicy, 500);
  if (title.length < 3 || !categoryId || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(startAt) || !province || !city || !venue) {
    fail(400, 'Lengkapi judul, kategori, waktu, provinsi, kota, dan tempat.');
  }
  const types = registrationTypes(req.body.registrationTypes);
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [cats] = await conn.execute('SELECT id FROM kategori_acara WHERE id=?', [categoryId]);
    if (!cats[0]) fail(400, 'Kategori tidak ditemukan.');
    const [result] = await conn.execute(
      'INSERT INTO acara (pemilik_id,kategori_id,judul,deskripsi,mulai_pada,zona_waktu,provinsi,kota,tempat,aturan_refund) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [req.user.id,categoryId,title,description,startAt,timezone,province,city,venue,refund || null]
    );
    const registrationTypeIds = [];
    for (const type of types) {
      const [typeResult] = await conn.execute(
        'INSERT INTO jenis_pendaftaran (event_id,nama,berbayar,harga,kuota,tutup_jam_sebelum) VALUES (?,?,?,?,?,?)',
        [result.insertId,type.name,type.paid?1:0,type.price,type.quota,type.closeHours]
      );
      registrationTypeIds.push(typeResult.insertId);
      for (let i = 0; i < type.fields.length; i++) {
        const field = type.fields[i];
        const [fieldResult] = await conn.execute(
          'INSERT INTO pertanyaan_pendaftaran (jenis_id,label,tipe,wajib,urutan) VALUES (?,?,?,?,?)',
          [typeResult.insertId,field.label,field.type,field.required?1:0,i+1]
        );
        for (const option of field.options) await conn.execute('INSERT INTO opsi_pertanyaan (field_id,teks) VALUES (?,?)', [fieldResult.insertId,option]);
      }
    }
    await conn.execute('INSERT INTO postingan (user_id,event_id,isi) VALUES (?,?,?)', [req.user.id,result.insertId,'Acara baru: '+title]);
    await conn.commit();
    res.status(201).json({ id: result.insertId, registrationTypeIds });
  } catch (error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
}));
app.post('/api/registration-types/:id/qris', signedIn, csrf, qrisUpload, route(async (req,res)=>{
  if (!req.file) fail(400,'Pilih gambar QRIS.');
  const id=number(req.params.id);
  const [rows]=await db.execute('SELECT jt.berbayar,e.pemilik_id FROM jenis_pendaftaran jt JOIN acara e ON e.id=jt.event_id WHERE jt.id=?',[id]);
  if (!rows[0]) { await removeUpload(req.file); fail(404,'Jenis pendaftaran tidak ditemukan.'); }
  if (rows[0].pemilik_id!==req.user.id || !rows[0].berbayar) { await removeUpload(req.file); fail(403,'QRIS hanya dapat diatur pemilik pada jenis berbayar.'); }
  await db.execute('UPDATE jenis_pendaftaran SET qris_path=? WHERE id=?',[mediaPath(req.file),id]);
  res.json({ok:true});
}));

app.post('/api/events/:id/cancel', signedIn, csrf, route(async (req, res) => {
  const id = number(req.params.id);
  const reason = clean(req.body.reason, 300);
  if (!reason) fail(400, 'Alasan pembatalan wajib diisi.');
  if (await ownerOfEvent(id) !== req.user.id) fail(403, 'Hanya pemilik acara yang bisa membatalkannya.');
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute('UPDATE acara SET dibatalkan_pada=NOW(),alasan_pembatalan=? WHERE id=? AND dibatalkan_pada IS NULL', [reason,id]);
    await conn.execute('UPDATE tiket t JOIN pendaftaran p ON p.id=t.pendaftaran_id JOIN jenis_pendaftaran jt ON jt.id=p.jenis_id SET t.status=\'hangus\' WHERE jt.event_id=? AND t.status=\'valid\'', [id]);
    await conn.commit(); res.json({ ok: true });
  } catch (error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
}));

app.get('/api/posts', route(async (req, res) => {
  const uid = req.user?.id || 0;
  const [rows] = await db.execute(
    'SELECT p.id,p.isi AS text,p.dibuat_pada AS createdAt,u.id AS userId,u.nama AS userName,u.username,ev.id AS eventId,ev.judul AS eventTitle,ev.dibatalkan_pada AS eventCancelledAt,(SELECT COUNT(*) FROM suka_postingan s WHERE s.postingan_id=p.id) AS likeCount,(SELECT COUNT(*) FROM komentar c WHERE c.postingan_id=p.id) AS commentCount,EXISTS(SELECT 1 FROM suka_postingan s WHERE s.postingan_id=p.id AND s.user_id=?) AS liked,EXISTS(SELECT 1 FROM simpan_postingan b WHERE b.postingan_id=p.id AND b.user_id=?) AS saved,(SELECT pm.path FROM media_postingan pm WHERE pm.postingan_id=p.id ORDER BY pm.urutan LIMIT 1) AS image FROM postingan p JOIN pengguna u ON u.id=p.user_id LEFT JOIN acara ev ON ev.id=p.event_id WHERE p.tersembunyi=0 AND u.aktif=1 ORDER BY p.dibuat_pada DESC LIMIT 80',
    [uid,uid]
  );
  res.json(rows.map(row => ({ ...row, liked: Boolean(row.liked), saved: Boolean(row.saved) })));
}));
app.post('/api/posts', signedIn, csrf, imageUpload, route(async (req, res) => {
  const body = clean(req.body.text, 3000);
  if (!body && !req.file) fail(400, 'Tulis sesuatu atau pilih gambar.');
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.execute('INSERT INTO postingan (user_id,isi) VALUES (?,?)', [req.user.id,body]);
    if (req.file) await conn.execute('INSERT INTO media_postingan (postingan_id,path) VALUES (?,?)', [result.insertId,mediaPath(req.file)]);
    await conn.commit(); res.status(201).json({ id: result.insertId });
  } catch (error) { await conn.rollback(); await removeUpload(req.file); throw error; }
  finally { conn.release(); }
}));
app.post('/api/posts/:id/like', signedIn, csrf, route(async (req, res) => {
  const id = number(req.params.id);
  const [existing] = await db.execute('SELECT 1 FROM suka_postingan WHERE postingan_id=? AND user_id=?', [id,req.user.id]);
  if (existing.length) await db.execute('DELETE FROM suka_postingan WHERE postingan_id=? AND user_id=?', [id,req.user.id]);
  else await db.execute('INSERT IGNORE INTO suka_postingan (postingan_id,user_id) VALUES (?,?)', [id,req.user.id]);
  res.json({ liked: !existing.length });
}));
app.post('/api/posts/:id/save', signedIn, csrf, route(async (req, res) => {
  const id = number(req.params.id);
  const [existing] = await db.execute('SELECT 1 FROM simpan_postingan WHERE postingan_id=? AND user_id=?', [id,req.user.id]);
  if (existing.length) await db.execute('DELETE FROM simpan_postingan WHERE postingan_id=? AND user_id=?', [id,req.user.id]);
  else await db.execute('INSERT IGNORE INTO simpan_postingan (postingan_id,user_id) VALUES (?,?)', [id,req.user.id]);
  res.json({ saved: !existing.length });
}));
app.get('/api/posts/:id/comments', route(async (req, res) => {
  const [rows] = await db.execute(
    'SELECT c.id,c.isi AS text,c.dibuat_pada AS createdAt,u.nama AS userName,u.username FROM komentar c JOIN pengguna u ON u.id=c.user_id WHERE c.postingan_id=? AND u.aktif=1 ORDER BY c.dibuat_pada ASC LIMIT 100',
    [number(req.params.id)]
  ); res.json(rows);
}));
app.post('/api/posts/:id/comments', signedIn, csrf, route(async (req, res) => {
  const value = clean(req.body.text, 300);
  if (!value) fail(400, 'Komentar tidak boleh kosong.');
  const [posts] = await db.execute('SELECT id FROM postingan WHERE id=? AND tersembunyi=0', [number(req.params.id)]);
  if (!posts[0]) fail(404, 'Postingan tidak ditemukan.');
  await db.execute('INSERT INTO komentar (postingan_id,user_id,isi) VALUES (?,?,?)', [number(req.params.id),req.user.id,value]);
  res.status(201).json({ ok: true });
}));
app.patch('/api/profile', signedIn, csrf, route(async (req, res) => {
  const name = clean(req.body.name, 60), bio = clean(req.body.bio, 160);
  if (name.length < 2) fail(400, 'Nama minimal dua karakter.');
  await db.execute('UPDATE pengguna SET nama=?,bio=? WHERE id=?', [name,bio,req.user.id]);
  res.json({ ok: true });
}));
app.get('/api/profile/:username/posts', route(async (req, res) => {
  const [rows] = await db.execute(
    'SELECT p.id,p.isi AS text,p.dibuat_pada AS createdAt,u.nama AS userName,u.username,(SELECT pm.path FROM media_postingan pm WHERE pm.postingan_id=p.id ORDER BY pm.urutan LIMIT 1) AS image FROM postingan p JOIN pengguna u ON u.id=p.user_id WHERE u.username=? AND u.aktif=1 AND p.tersembunyi=0 ORDER BY p.dibuat_pada DESC LIMIT 50',
    [clean(req.params.username,24).toLowerCase()]
  ); res.json(rows);
}));

app.post('/api/registrations', signedIn, csrf, route(async (req, res) => {
  const typeId = number(req.body.typeId);
  if (req.user.roles.includes('admin') && !req.user.roles.includes('super_admin')) fail(403,'Admin biasa menggunakan akun Pengguna terpisah untuk mendaftar acara.');
  const displayName = clean(req.body.displayName || req.user.nama,60);
  if (!typeId || !displayName) fail(400, 'Jenis pendaftaran dan nama tampil wajib diisi.');
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute(
      'SELECT jt.id,jt.event_id,jt.berbayar,jt.harga,jt.kuota,jt.tutup_jam_sebelum,jt.ditutup,jt.qris_path,e.mulai_pada,e.zona_waktu,e.dibatalkan_pada FROM jenis_pendaftaran jt JOIN acara e ON e.id=jt.event_id WHERE jt.id=? AND e.dihapus_pada IS NULL FOR UPDATE',
      [typeId]
    );
    const type = rows[0];
    if (!type) fail(404, 'Jenis pendaftaran tidak ditemukan.');
    if (type.dibatalkan_pada || type.ditutup) fail(409, 'Pendaftaran sudah ditutup atau acara dibatalkan.');
    if (type.berbayar && !type.qris_path) fail(409, 'Penyelenggara belum mengunggah QRIS untuk jenis pendaftaran ini.');
    await expireUnpaid(conn,typeId);
    const zoneOffset = ({WIB:'+07:00',WITA:'+08:00',WIT:'+09:00'})[type.zona_waktu] || '+07:00';
    const start = new Date(String(type.mulai_pada).replace(' ','T') + zoneOffset);
    const cutoff = type.berbayar ? Number(type.tutup_jam_sebelum) : 24;
    if (Number.isNaN(start.getTime()) || Date.now() >= start.getTime()-cutoff*3600000) fail(409, 'Batas waktu pendaftaran sudah lewat.');
    const [blocked] = await conn.execute('SELECT id FROM pendaftaran WHERE jenis_id=? AND user_id=? AND status=\'diblokir\' LIMIT 1', [typeId,req.user.id]);
    if (blocked.length) fail(403, 'Pendaftaran akunmu untuk jenis ini telah diblokir.');
    const [active] = await conn.execute('SELECT id FROM pendaftaran WHERE jenis_id=? AND user_id=? AND status IN (\'menunggu_bayar\',\'menunggu_approval\',\'disetujui\') LIMIT 1', [typeId,req.user.id]);
    if (active.length) fail(409, 'Kamu sudah memiliki pendaftaran aktif untuk jenis ini.');
    const [count] = await conn.execute('SELECT COUNT(*) AS total FROM pendaftaran WHERE jenis_id=? AND status IN (\'menunggu_bayar\',\'menunggu_approval\',\'disetujui\')', [typeId]);
    if (type.kuota !== null && Number(count[0].total)>=Number(type.kuota)) fail(409, 'Kuota pendaftaran sudah penuh.');
    const status = type.berbayar ? 'menunggu_bayar' : 'menunggu_approval';
    const due = type.berbayar ? sqlDateTime(new Date(Date.now()+3600000)) : null;
    const [result] = await conn.execute('INSERT INTO pendaftaran (jenis_id,user_id,nama_tampil,status,harga_saat_daftar,batas_bayar) VALUES (?,?,?,?,?,?)', [typeId,req.user.id,displayName,status,type.berbayar?type.harga:null,due]);
    const [fields] = await conn.execute('SELECT id,tipe,wajib FROM pertanyaan_pendaftaran WHERE jenis_id=? ORDER BY urutan',[typeId]);
    const submitted = Array.isArray(req.body.answers) ? req.body.answers : [];
    if (submitted.length > 20) fail(400,'Maksimal 20 jawaban tambahan.');
    const answerMap = new Map();
    for (const item of submitted) {
      const fieldId = number(item?.fieldId);
      if (!fieldId || answerMap.has(fieldId) || !fields.some(field => field.id===fieldId)) fail(400,'Jawaban formulir tidak valid.');
      answerMap.set(fieldId,item);
    }
    for (const field of fields) {
      const answer = answerMap.get(field.id);
      if (field.tipe==='teks' || field.tipe==='angka') {
        const value = clean(answer?.value,2000);
        if (field.wajib && !value) fail(400,'Pertanyaan wajib belum dijawab.');
        if (field.tipe==='angka' && value && !/^-?\d+(?:[.,]\d+)?$/.test(value)) fail(400,'Jawaban angka tidak valid.');
        if (value) await conn.execute('INSERT INTO jawaban_pendaftaran (pendaftaran_id,field_id,nilai) VALUES (?,?,?)',[result.insertId,field.id,value]);
      } else if (field.tipe==='pilihan' || field.tipe==='checkbox') {
        const rawOptions = field.tipe==='pilihan' ? (answer?.value ? [answer.value] : []) : (Array.isArray(answer?.optionIds) ? answer.optionIds : []);
        const optionIds = [...new Set(rawOptions.map(number).filter(Boolean))];
        if (field.wajib && !optionIds.length) fail(400,'Pertanyaan wajib belum dijawab.');
        if (field.tipe==='pilihan' && optionIds.length>1) fail(400,'Pilih satu opsi saja.');
        if (optionIds.length) {
          const marks=optionIds.map(()=>'?').join(',');
          const [validOptions]=await conn.query('SELECT id FROM opsi_pertanyaan WHERE field_id=? AND id IN ('+marks+')',[field.id,...optionIds]);
          if (validOptions.length!==optionIds.length) fail(400,'Opsi jawaban tidak sesuai dengan pertanyaan.');
          const [answerResult]=await conn.execute('INSERT INTO jawaban_pendaftaran (pendaftaran_id,field_id,nilai) VALUES (?,?,NULL)',[result.insertId,field.id]);
          for (const optionId of optionIds) await conn.execute('INSERT INTO jawaban_opsi (jawaban_id,opsi_id) VALUES (?,?)',[answerResult.insertId,optionId]);
        }
      }
    }
    await conn.commit(); res.status(201).json({ id: result.insertId,status,paymentDueAt: due });
  } catch (error) {
    await conn.rollback();
    if (error.code==='ER_DUP_ENTRY') fail(409,'Kamu sudah memiliki pendaftaran aktif untuk jenis ini.');
    throw error;
  } finally { conn.release(); }
}));
app.post('/api/registrations/:id/proof', signedIn, csrf, proofUpload, route(async (req, res) => {
  if (!req.file) fail(400, 'Pilih gambar bukti pembayaran.');
  const id = number(req.params.id), conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute('SELECT id,status,batas_bayar FROM pendaftaran WHERE id=? AND user_id=? FOR UPDATE', [id,req.user.id]);
    const reg = rows[0];
    if (!reg || reg.status!=='menunggu_bayar') fail(409,'Pendaftaran tidak sedang menunggu pembayaran.');
    if (!reg.batas_bayar || new Date(String(reg.batas_bayar).replace(' ','T'))<=new Date()) {
      await conn.execute('UPDATE pendaftaran SET status=\'kedaluwarsa\' WHERE id=?',[id]);
      await conn.commit(); fail(409,'Batas unggah bukti pembayaran sudah lewat.');
    }
    await conn.execute('INSERT INTO bukti_pembayaran (pendaftaran_id,gambar_path) VALUES (?,?)',[id,privatePath(req.file)]);
    await conn.execute('UPDATE pendaftaran SET status=\'menunggu_approval\' WHERE id=?',[id]);
    await conn.commit(); res.status(201).json({ok:true});
  } catch(error) { await conn.rollback(); await removeUpload(req.file); throw error; }
  finally { conn.release(); }
}));
app.post('/api/registrations/:id/cancel', signedIn, csrf, route(async (req, res) => {
  const conn=await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows]=await conn.execute('SELECT p.id,p.status,EXISTS(SELECT 1 FROM bukti_pembayaran b WHERE b.pendaftaran_id=p.id) AS hasProof FROM pendaftaran p WHERE p.id=? AND p.user_id=? FOR UPDATE',[number(req.params.id),req.user.id]);
    const reg=rows[0];
    if (!reg || reg.status!=='menunggu_bayar' || reg.hasProof) fail(409,'Pendaftaran hanya bisa dibatalkan sebelum bukti pembayaran diunggah.');
    await conn.execute('UPDATE pendaftaran SET status=? WHERE id=?',['dibatalkan',reg.id]);
    await conn.commit(); res.json({ok:true});
  } catch(error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
}));

app.get('/api/tickets', signedIn, route(async (req, res) => {
  await expireUnpaid(db);
  const [rows] = await db.execute(
    'SELECT t.id,t.kode AS code,CASE WHEN e.dibatalkan_pada IS NOT NULL OR p.status<>\'disetujui\' THEN \'hangus\' WHEN t.cekin_pada IS NOT NULL THEN \'terpakai\' ELSE \'valid\' END AS status,t.cekin_pada AS checkedInAt,p.nama_tampil AS displayName,jt.nama AS registrationType,e.id AS eventId,e.judul AS eventTitle,e.mulai_pada AS startsAt,e.kota AS city,e.tempat AS venue FROM tiket t JOIN pendaftaran p ON p.id=t.pendaftaran_id JOIN jenis_pendaftaran jt ON jt.id=p.jenis_id JOIN acara e ON e.id=jt.event_id WHERE p.user_id=? ORDER BY e.mulai_pada ASC',
    [req.user.id]
  ); res.json(rows);
}));
app.get('/api/tickets/:id/qr', signedIn, route(async (req, res) => {
  const [rows] = await db.execute(
    'SELECT t.kode,CASE WHEN e.dibatalkan_pada IS NOT NULL OR p.status<>\'disetujui\' THEN \'hangus\' WHEN t.cekin_pada IS NOT NULL THEN \'terpakai\' ELSE \'valid\' END AS status,p.user_id,e.pemilik_id FROM tiket t JOIN pendaftaran p ON p.id=t.pendaftaran_id JOIN jenis_pendaftaran jt ON jt.id=p.jenis_id JOIN acara e ON e.id=jt.event_id WHERE t.id=?',
    [number(req.params.id)]
  );
  const ticket=rows[0];
  if (!ticket) fail(404,'Tiket tidak ditemukan.');
  if (ticket.user_id!==req.user.id && ticket.pemilik_id!==req.user.id && !req.user.roles.some(r=>['admin','super_admin'].includes(r))) fail(403,'Tidak memiliki akses ke tiket ini.');
  res.json({code:ticket.kode,status:ticket.status,dataUrl:await QRCode.toDataURL(ticket.kode,{errorCorrectionLevel:'M',margin:1,width:240})});
}));

app.get('/api/organizer', signedIn, route(async (req,res)=>{
  await expireUnpaid(db);
  if (!req.user.roles.includes('penyelenggara')) fail(403,'Akun belum diverifikasi sebagai Penyelenggara.');
  const [events]=await db.execute(
    'SELECT e.id,e.judul AS title,e.mulai_pada AS startsAt,e.kota AS city,e.dibatalkan_pada AS cancelledAt,(SELECT COUNT(*) FROM pendaftaran p JOIN jenis_pendaftaran jt ON jt.id=p.jenis_id WHERE jt.event_id=e.id AND p.status IN (\'menunggu_bayar\',\'menunggu_approval\',\'disetujui\')) AS occupied FROM acara e WHERE e.pemilik_id=? AND e.dihapus_pada IS NULL ORDER BY e.mulai_pada DESC',
    [req.user.id]
  );
  const [registrations]=await db.execute(
    'SELECT p.id,p.nama_tampil AS displayName,p.status,p.harga_saat_daftar AS price,p.alasan,jt.event_id AS eventId,jt.nama AS registrationType,u.nama AS userName,u.username,b.gambar_path AS proof FROM pendaftaran p JOIN jenis_pendaftaran jt ON jt.id=p.jenis_id JOIN acara e ON e.id=jt.event_id JOIN pengguna u ON u.id=p.user_id LEFT JOIN bukti_pembayaran b ON b.id=(SELECT MAX(b2.id) FROM bukti_pembayaran b2 WHERE b2.pendaftaran_id=p.id) WHERE e.pemilik_id=? ORDER BY p.dibuat_pada DESC LIMIT 300',
    [req.user.id]
  );
  for (const registration of registrations) registration.answers=[];
  if (registrations.length) {
    const ids=registrations.map(item=>item.id), marks=ids.map(()=>'?').join(',');
    const [answers]=await db.query(
      `SELECT a.pendaftaran_id AS registrationId,f.label,a.nilai AS value,
       GROUP_CONCAT(o.teks ORDER BY o.id SEPARATOR ', ') AS selectedOptions
       FROM jawaban_pendaftaran a
       JOIN pertanyaan_pendaftaran f ON f.id=a.field_id
       LEFT JOIN jawaban_opsi ao ON ao.jawaban_id=a.id
       LEFT JOIN opsi_pertanyaan o ON o.id=ao.opsi_id
       WHERE a.pendaftaran_id IN (${marks})
       GROUP BY a.id`,
      ids
    );
    const byRegistration=new Map(registrations.map(item=>[item.id,item]));
    for (const answer of answers) byRegistration.get(answer.registrationId)?.answers.push(answer);
  }
  res.json({events,registrations});
}));
app.post('/api/registrations/:id/decision', signedIn, csrf, route(async (req,res)=>{
  const id=number(req.params.id), decision=req.body.decision==='approve'?'approve':'reject', reason=clean(req.body.reason,300);
  if (decision==='reject' && !reason) fail(400,'Alasan penolakan wajib diisi.');
  const conn=await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows]=await conn.execute(
      'SELECT p.id,p.status,p.user_id,jt.event_id,jt.berbayar,e.pemilik_id FROM pendaftaran p JOIN jenis_pendaftaran jt ON jt.id=p.jenis_id JOIN acara e ON e.id=jt.event_id WHERE p.id=? FOR UPDATE',[id]
    );
    const reg=rows[0];
    if (!reg) fail(404,'Pendaftaran tidak ditemukan.');
    if (reg.pemilik_id!==req.user.id) fail(403,'Kamu bukan pemilik acara ini.');
    if (reg.status!=='menunggu_approval') fail(409,'Pendaftaran tidak sedang menunggu persetujuan.');
    if (decision==='approve') {
      if (reg.berbayar) {
        const [proof]=await conn.execute('SELECT id FROM bukti_pembayaran WHERE pendaftaran_id=? LIMIT 1',[id]);
        if (!proof[0]) fail(409,'Belum ada bukti pembayaran yang perlu diperiksa.');
      }
      await conn.execute('UPDATE pendaftaran SET status=\'disetujui\',alasan=NULL WHERE id=?',[id]);
      await ticketCode(conn,id);
    } else {
      await conn.execute('UPDATE pendaftaran SET status=\'ditolak\',alasan=? WHERE id=?',[reason,id]);
    }
    await conn.commit(); res.json({ok:true});
  } catch(error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
}));
app.post('/api/events/:id/check-in', signedIn, csrf, route(async (req,res)=>{
  const eventId=number(req.params.id), code=clean(req.body.code,20).toUpperCase();
  if (!code) fail(400,'Masukkan kode tiket.');
  if (await ownerOfEvent(eventId)!==req.user.id) fail(403,'Hanya pemilik acara yang bisa check-in.');
  const [result]=await db.execute(
    'UPDATE tiket t JOIN pendaftaran p ON p.id=t.pendaftaran_id JOIN jenis_pendaftaran jt ON jt.id=p.jenis_id JOIN acara e ON e.id=jt.event_id SET t.cekin_pada=NOW(),t.cekin_oleh=? WHERE t.kode=? AND jt.event_id=? AND t.cekin_pada IS NULL AND p.status=\'disetujui\' AND e.dibatalkan_pada IS NULL',
    [req.user.id,code,eventId]
  );
  if (result.affectedRows===1) return res.json({result:'valid',message:'Tiket valid. Check-in berhasil.'});
  const [rows]=await db.execute(
    'SELECT CASE WHEN e.dibatalkan_pada IS NOT NULL OR p.status<>\'disetujui\' THEN \'hangus\' WHEN t.cekin_pada IS NOT NULL THEN \'terpakai\' ELSE \'valid\' END AS status,t.cekin_pada,p.status AS registrationStatus FROM tiket t JOIN pendaftaran p ON p.id=t.pendaftaran_id JOIN jenis_pendaftaran jt ON jt.id=p.jenis_id JOIN acara e ON e.id=jt.event_id WHERE t.kode=? AND jt.event_id=?',
    [code,eventId]
  );
  if (!rows[0]) return res.status(404).json({result:'unknown',error:'Kode tiket tidak dikenal.'});
  if (rows[0].status==='terpakai') return res.status(409).json({result:'used',error:'Tiket sudah dipakai pada '+rows[0].cekin_pada+'.'});
  if (rows[0].status==='hangus' || rows[0].registrationStatus!=='disetujui') return res.status(409).json({result:'void',error:'Tiket sudah hangus atau tidak berlaku.'});
  res.status(409).json({result:'invalid',error:'Tiket tidak dapat digunakan.'});
}));

app.post('/api/verification', signedIn, csrf, proofUpload, route(async (req,res)=>{
  if (!req.file) fail(400,'Unggah gambar bukti kegiatan.');
  const description=clean(req.body.description,2000);
  if (description.length<20) fail(400,'Jelaskan kegiatanmu minimal 20 karakter.');
  if (req.user.roles.includes('penyelenggara')) { await removeUpload(req.file); fail(409,'Akun sudah menjadi Penyelenggara.'); }
  const [pending]=await db.execute('SELECT id FROM verifikasi_penyelenggara WHERE user_id=? AND status=\'menunggu\' LIMIT 1',[req.user.id]);
  if (pending.length) { await removeUpload(req.file); fail(409,'Pengajuan masih menunggu pemeriksaan.'); }
  await db.execute('INSERT INTO verifikasi_penyelenggara (user_id,deskripsi,bukti_path) VALUES (?,?,?)',[req.user.id,description,privatePath(req.file)]);
  res.status(201).json({ok:true});
}));
app.post('/api/reports', signedIn, csrf, route(async (req,res)=>{
  const kind=req.body.targetType, id=number(req.body.targetId), reason=clean(req.body.reason,300);
  const column={post:'postingan_id',user:'user_id',event:'event_id'}[kind];
  if (!column || !id || !reason) fail(400,'Target dan alasan laporan wajib diisi.');
  await db.execute('INSERT INTO laporan (pelapor_id,'+column+',alasan) VALUES (?,?,?)',[req.user.id,id,reason]);
  res.status(201).json({ok:true});
}));

app.post('/api/admin/registrations/:id/block', signedIn, roles('admin','super_admin'), csrf, route(async (req,res)=>{
  const id=number(req.params.id), reason=clean(req.body.reason,300);
  if (!reason) fail(400,'Alasan blokir wajib diisi.');
  const conn=await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows]=await conn.execute('SELECT p.id,p.user_id,jt.event_id,e.pemilik_id FROM pendaftaran p JOIN jenis_pendaftaran jt ON jt.id=p.jenis_id JOIN acara e ON e.id=jt.event_id WHERE p.id=? FOR UPDATE',[id]);
    const reg=rows[0];
    if (!reg) fail(404,'Pendaftaran tidak ditemukan.');
    if (reg.user_id===req.user.id || reg.pemilik_id===req.user.id) fail(403,'Admin tidak boleh memblokir pendaftaran milik atau acara sendiri.');
    await conn.execute('UPDATE pendaftaran SET status=\'diblokir\',alasan=? WHERE id=?',[reason,id]);
    await conn.execute('INSERT INTO log_moderasi (admin_id,tindakan,sasaran_tipe,sasaran_id,alasan) VALUES (?,?,?,?,?)',[req.user.id,'block_registration','registration',id,reason]);
    await conn.commit(); res.json({ok:true});
  } catch(error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
}));

app.get('/api/admin/overview', signedIn, roles('admin','super_admin'), route(async (req,res)=>{
  const [verifications]=await db.execute('SELECT v.id,v.user_id AS userId,v.deskripsi AS description,v.bukti_path AS proof,v.dibuat_pada AS createdAt,u.nama AS userName,u.username FROM verifikasi_penyelenggara v JOIN pengguna u ON u.id=v.user_id WHERE v.status=\'menunggu\' ORDER BY v.dibuat_pada ASC');
  const [reports]=await db.execute('SELECT l.id,l.postingan_id AS postId,l.user_id AS targetUserId,l.event_id AS eventId,l.alasan AS reason,l.dibuat_pada AS createdAt,u.nama AS reporterName FROM laporan l JOIN pengguna u ON u.id=l.pelapor_id WHERE l.status=\'baru\' ORDER BY l.dibuat_pada ASC LIMIT 200');
  const [logs]=await db.execute('SELECT m.id,m.tindakan AS action,m.sasaran_tipe AS targetType,m.sasaran_id AS targetId,m.alasan AS reason,m.dibuat_pada AS createdAt,u.nama AS adminName FROM log_moderasi m JOIN pengguna u ON u.id=m.admin_id ORDER BY m.dibuat_pada DESC LIMIT 100');
  const [counts]=await db.execute('SELECT (SELECT COUNT(*) FROM pengguna WHERE aktif=1) AS activeUsers,(SELECT COUNT(*) FROM acara WHERE dihapus_pada IS NULL) AS acara,(SELECT COUNT(*) FROM postingan WHERE tersembunyi=0) AS visiblePosts');
  res.json({verifications,reports,logs,counts:counts[0]});
}));
app.post('/api/admin/verification/:id/review', signedIn, roles('admin','super_admin'), csrf, route(async (req,res)=>{
  const id=number(req.params.id), choice=req.body.decision, reason=clean(req.body.reason,300);
  if (!['approve','reject','permanent_reject'].includes(choice)) fail(400,'Keputusan tidak valid.');
  if (choice!=='approve' && !reason) fail(400,'Alasan penolakan wajib diisi.');
  const conn=await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows]=await conn.execute('SELECT * FROM verifikasi_penyelenggara WHERE id=? FOR UPDATE',[id]);
    const item=rows[0];
    if (!item || item.status!=='menunggu') fail(404,'Pengajuan tidak ditemukan atau sudah ditinjau.');
    if (item.user_id===req.user.id) fail(403,'Admin tidak boleh meninjau pengajuannya sendiri.');
    const status=choice==='approve'?'disetujui':choice==='permanent_reject'?'ditolak_permanen':'ditolak';
    await conn.execute('UPDATE verifikasi_penyelenggara SET status=?,peninjau_id=?,alasan=?,ditinjau_pada=NOW() WHERE id=?',[status,req.user.id,reason||null,id]);
    if (choice==='approve') await grantRole(conn,item.user_id,'penyelenggara');
    await conn.execute('INSERT INTO log_moderasi (admin_id,tindakan,sasaran_tipe,sasaran_id,alasan) VALUES (?,?,?,?,?)',[req.user.id,'verification_'+choice,'verification',id,reason||'Pengajuan memenuhi persyaratan.']);
    await conn.commit(); res.json({ok:true});
  } catch(error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
}));
app.post('/api/admin/moderate', signedIn, roles('admin','super_admin'), csrf, route(async (req,res)=>{
  const action=req.body.action, kind=req.body.targetType, id=number(req.body.targetId), reason=clean(req.body.reason,300);
  if (!id || !reason) fail(400,'Target dan alasan wajib diisi.');
  if (!((action==='hide_post' && kind==='post') || (action==='deactivate_user' && kind==='user'))) fail(400,'Tindakan moderasi tidak valid.');
  const conn=await db.getConnection();
  try {
    await conn.beginTransaction();
    if (action==='hide_post') {
      const [rows]=await conn.execute('SELECT user_id FROM postingan WHERE id=? FOR UPDATE',[id]);
      if (!rows[0]) fail(404,'Postingan tidak ditemukan.');
      if (rows[0].user_id===req.user.id) fail(403,'Admin tidak boleh memoderasi kontennya sendiri.');
      await conn.execute('UPDATE postingan SET tersembunyi=1 WHERE id=?',[id]);
    } else {
      if (id===req.user.id) fail(403,'Admin tidak boleh menonaktifkan akunnya sendiri.');
      const [rows]=await conn.execute('SELECT id FROM pengguna WHERE id=? FOR UPDATE',[id]);
      if (!rows[0]) fail(404,'Akun tidak ditemukan.');
      await conn.execute('UPDATE pengguna SET aktif=0 WHERE id=?',[id]);
    }
    await conn.execute('INSERT INTO log_moderasi (admin_id,tindakan,sasaran_tipe,sasaran_id,alasan) VALUES (?,?,?,?,?)',[req.user.id,action,kind,id,reason]);
    await conn.commit(); res.json({ok:true});
  } catch(error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
}));
app.post('/api/admin/reports/:id/close', signedIn, roles('admin','super_admin'), csrf, route(async (req,res)=>{
  const id=number(req.params.id), reason=clean(req.body.reason,300);
  if (!reason) fail(400,'Alasan penutupan laporan wajib diisi.');
  const conn=await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows]=await conn.execute('SELECT id FROM laporan WHERE id=? AND status=\'baru\' FOR UPDATE',[id]);
    if (!rows[0]) fail(404,'Laporan tidak ditemukan atau sudah ditutup.');
    await conn.execute('UPDATE laporan SET status=\'ditutup\' WHERE id=?',[id]);
    await conn.execute('INSERT INTO log_moderasi (admin_id,tindakan,sasaran_tipe,sasaran_id,alasan) VALUES (?,?,?,?,?)',[req.user.id,'close_report','report',id,reason]);
    await conn.commit(); res.json({ok:true});
  } catch(error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
}));
app.post('/api/admin/users', signedIn, roles('super_admin'), csrf, route(async (req,res)=>{
  const name=clean(req.body.name,60), username=clean(req.body.username,24).toLowerCase(), email=clean(req.body.email,190).toLowerCase(), password=String(req.body.password||'');
  if (name.length<2 || !/^[a-z0-9._]{3,24}$/.test(username) || !emailOk(email) || password.length<12 || password.length>72) fail(400,'Isi semua data admin dengan benar. Kata sandi minimal 12 karakter.');
  const conn=await db.getConnection();
  try {
    await conn.beginTransaction();
    const [result]=await conn.execute('INSERT INTO pengguna (nama,username,email,password_hash,wajib_ganti_sandi) VALUES (?,?,?,?,1)',[name,username,email,await bcrypt.hash(password,12)]);
    await grantRole(conn,result.insertId,'pengguna'); await grantRole(conn,result.insertId,'admin');
    await conn.execute('INSERT INTO log_moderasi (admin_id,tindakan,sasaran_tipe,sasaran_id,alasan) VALUES (?,?,?,?,?)',[req.user.id,'add_admin','user',result.insertId,'Admin ditambahkan oleh Super Admin.']);
    await conn.commit(); res.status(201).json({id:result.insertId});
  } catch(error) { await conn.rollback(); if(error.code==='ER_DUP_ENTRY') fail(409,'Email atau username sudah digunakan.'); throw error; }
  finally { conn.release(); }
}));

app.get('/api/private-files/:filename', signedIn, route(async (req,res)=>{
  const filename = path.basename(req.params.filename);
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(filename)) fail(404,'File tidak ditemukan.');
  const stored = '/api/private-files/' + filename;
  const isAdmin = req.user.roles.some(role => ['admin','super_admin'].includes(role));
  const [paymentRows] = await db.execute(
    'SELECT b.id FROM bukti_pembayaran b JOIN pendaftaran p ON p.id=b.pendaftaran_id JOIN jenis_pendaftaran jt ON jt.id=p.jenis_id JOIN acara e ON e.id=jt.event_id WHERE b.gambar_path=? AND (p.user_id=? OR e.pemilik_id=? OR ?=1) LIMIT 1',
    [stored,req.user.id,req.user.id,isAdmin?1:0]
  );
  const [verificationRows] = await db.execute(
    'SELECT id FROM verifikasi_penyelenggara WHERE bukti_path=? AND (user_id=? OR ?=1) LIMIT 1',
    [stored,req.user.id,isAdmin?1:0]
  );
  if (!paymentRows.length && !verificationRows.length) fail(404,'File tidak ditemukan.');
  const filePath = path.join(PRIVATE_UPLOADS,filename);
  await access(filePath).catch(()=>fail(404,'File tidak ditemukan.'));
  const kind = await fileTypeFromFile(filePath);
  if (!kind || !['image/jpeg','image/png','image/webp'].includes(kind.mime)) fail(415,'File tidak valid.');
  res.setHeader('Content-Type',kind.mime);
  res.setHeader('Content-Disposition','inline; filename="eventart-proof"');
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.sendFile(filePath);
}));
app.get('/admin', (req,res)=>res.sendFile(path.join(PUBLIC,'admin','index.html')));
app.use('/uploads',express.static(UPLOADS,{dotfiles:'deny',index:false,fallthrough:false,setHeaders:(res)=>{
  res.setHeader('X-Content-Type-Options','nosniff'); res.setHeader('Cache-Control','private, max-age=3600');
}}));
app.use(express.static(PUBLIC,{dotfiles:'deny',index:'index.html',setHeaders:(res,file)=>{
  if(file.endsWith('.html')) res.setHeader('Cache-Control','no-cache');
}}));
app.use('/api',(req,res)=>res.status(404).json({error:'Endpoint tidak ditemukan.'}));
app.use((error,req,res,next)=>{
  if(res.headersSent) return next(error);
  if(error instanceof multer.MulterError) return res.status(400).json({error:error.code==='LIMIT_FILE_SIZE'?'Ukuran gambar maksimal 5 MB.':'Unggahan tidak valid.'});
  const status=error.status||500;
  if(status>=500) console.error('[EventArt]',error);
  res.status(status).json({error:status>=500?'Terjadi kesalahan server. Periksa log aplikasi.':error.message});
});

await mkdir(UPLOADS,{recursive:true});
await mkdir(PRIVATE_UPLOADS,{recursive:true});
await db.query('SELECT 1');
const server=app.listen(PORT,'0.0.0.0',()=>console.log('EventArt berjalan di http://localhost:'+PORT));
async function shutdown(){
  server.close();
  sessionStore.close?.();
  await db.end();
  process.exit(0);
}
process.on('SIGINT',shutdown);
process.on('SIGTERM',shutdown);

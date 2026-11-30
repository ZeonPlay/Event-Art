import { db } from './store.js';

/** Status pendaftaran yang menahan tempat (kuota). Sesuai dokumen §7: tempat ditahan sejak Daftar. */
const HOLDING = ['menunggu_approval', 'disetujui'];

/** Pendaftaran lama tidak punya `status`; turunkan dari ada-tidaknya kode tiket. */
export const regStatus = registration => registration.status || (registration.code ? 'disetujui' : 'menunggu_approval');

export function takenCount(event, type) {
  return db.regs.filter(registration =>
    registration.event === event.title && registration.type === type.name && HOLDING.includes(regStatus(registration))
  ).length;
}

/**
 * Alasan pendaftaran tidak bisa dilakukan, atau '' kalau bisa.
 * Catatan: di dummy, jumlah terisi hanya menghitung pendaftaran di browser ini.
 */
export function registrationBlock(event, type, now = Date.now()) {
  if (event.cancelled) return 'Dibatalkan';
  if (type.closed) return 'Ditutup';
  if (event.startsAt) {
    const start = new Date(event.startsAt).getTime();
    // Gratis ditutup 24 jam sebelum acara; berbayar bawaan 12 jam, bisa diatur Penyelenggara.
    const hours = type.gratis ? 24 : type.closeHours ?? 12;
    if (!Number.isNaN(start) && now > start - hours * 3600000) return 'Ditutup';
  }
  if (type.quota && takenCount(event, type) >= type.quota) return 'Penuh';
  return '';
}
